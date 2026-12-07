"""Bug review of 2026-12-05 (round 10), the Low findings fixed in the backend.

Each section names its finding. The Medium ones and the High one are in
``test_bug_review_2026_12_05.py``.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from unittest.mock import patch

import pytest
from freezegun import freeze_time
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import (
    CONF_OBJECT,
    CONF_PARTS,
    CONF_QUIET_HOURS_ENABLED,
    CONF_QUIET_HOURS_END,
    CONF_QUIET_HOURS_START,
    CONF_QUIET_HOURS_WEEKEND_DAYS,
    CONF_QUIET_HOURS_WEEKEND_ENABLED,
    CONF_QUIET_HOURS_WEEKEND_END,
    CONF_QUIET_HOURS_WEEKEND_START,
    CONF_TASKS,
    DOMAIN,
    EVENT_PART_EXPIRED,
    EVENT_PART_EXPIRING,
    STORES_CACHE_KEY,
)
from custom_components.maintenance_supporter.entity.triggers import trigger_runtime_stale
from custom_components.maintenance_supporter.helpers import template_updates as tu
from custom_components.maintenance_supporter.helpers import voice_undo
from custom_components.maintenance_supporter.helpers.battery_fleet import excluded_battery_name
from custom_components.maintenance_supporter.helpers.catalog_heal import heal_catalog_triggers
from custom_components.maintenance_supporter.helpers.csv_handler import _weekday_cell, export_objects_csv, import_objects_csv
from custom_components.maintenance_supporter.helpers.notification_manager import NotificationManager
from custom_components.maintenance_supporter.helpers.parts import portable_stock
from custom_components.maintenance_supporter.helpers.rotation_turns import upcoming_turns
from custom_components.maintenance_supporter.helpers.task_origin import ORIGIN_KEY, template_origin
from custom_components.maintenance_supporter.helpers.task_persist import async_delete_task
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceStatus
from custom_components.maintenance_supporter.parts_runtime import SIGNAL_PARTS_UPDATED, async_check_part_expiry, async_part_purchase
from custom_components.maintenance_supporter.websocket.battery_fleet import (
    ws_battery_fleet_overview,
    ws_battery_fleet_set_excluded,
    ws_battery_fleet_setup,
)
from custom_components.maintenance_supporter.websocket.parts import ws_update_part
from custom_components.maintenance_supporter.websocket.tasks_history import ws_update_history_entry

from .conftest import (
    TASK_ID_1,
    assert_ws_success,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)
from .test_bug_audit_2026_11_08 import _entries, _status
from .test_github_round_2026_11_19 import _at
from .test_github_round_2026_12_02 import _native_battery
from .test_part_expiry import JUNE, MARCH, B, _kit, _state, _stocked
from .test_template_round_2026_11_27 import KITCHEN, NORTH, _kitchen_made

CURRENT_MINOR = MaintenanceSupporterConfigFlow.MINOR_VERSION


def _live(hass: HomeAssistant, entry: MockConfigEntry) -> MockConfigEntry:
    return hass.config_entries.async_get_entry(entry.entry_id)


# ─── P10-5: undo while the object reloads ───────────────────────────────────


@freeze_time("2026-12-05 10:00:00")
async def test_p10_5_undo_puts_the_dates_back_while_the_object_reloads(hass: HomeAssistant) -> None:
    """Two wipes good until March, three until June; three more are bought
    and the purchase is undone. The stock went back through the Store the
    reload keeps, the dates did not: the three were taken off the earliest
    batches and the March wipes carried later dates."""
    entry = await _stocked(hass)
    before = voice_undo.capture(hass, entry.entry_id, None)
    await async_part_purchase(hass, entry, "wipes", quantity=3, expires=date(2027, 12, 5))
    await hass.async_block_till_done()
    entry = _live(hass, entry)
    assert _state(hass, entry) == (8, [B(2, MARCH), B(3, JUNE), B(3, "2027-12-05")])
    record = voice_undo.UndoRecord(kind="bought", at=dt_util.utcnow(), before=before, after=voice_undo.capture(hass, entry.entry_id, None), speech={})
    store = entry.runtime_data.store
    assert hass.data[STORES_CACHE_KEY][entry.entry_id] is store

    with patch.object(entry, "runtime_data", None):  # between the unload and the next setup
        await voice_undo.async_restore(hass, record)
        await hass.async_block_till_done()

    assert (store.get_part_stock("wipes"), store.get_part_batches("wipes")) == (5, [B(2, MARCH), B(3, JUNE)])


@freeze_time("2026-12-05 10:00:00")
async def test_p10_5_the_order_comes_back_while_the_object_reloads(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    store = entry.runtime_data.store
    order = {"quantity": 2, "expected": None, "ordered_at": "2026-12-01T09:00:00+00:00", "note": ""}
    store.set_part_order("wipes", order)
    before = voice_undo.capture(hass, entry.entry_id, None)
    store.set_part_order("wipes", None)  # what a completed buy reminder does
    record = voice_undo.UndoRecord(kind="completed", at=dt_util.utcnow(), before=before, after=voice_undo.capture(hass, entry.entry_id, None), speech={})

    with patch.object(entry, "runtime_data", None):
        await voice_undo.async_restore(hass, record)
        await hass.async_block_till_done()

    assert store.get_part_order("wipes") == order


# ─── P10-6: a reusable part has no expiry dates ─────────────────────────────


async def _update_wipes(hass: HomeAssistant, entry: MockConfigEntry, **fields: Any) -> None:
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/part/update", "entry_id": entry.entry_id, "part_id": "wipes", "name": "Antiseptic wipes", **fields}
    await call_ws_handler(ws_update_part, hass, conn, ws_update_part._ws_schema(msg))
    await hass.async_block_till_done()
    assert_ws_success(conn)


@freeze_time("2026-12-05 10:00:00")
async def test_p10_6_a_part_made_reusable_loses_its_dates(hass: HomeAssistant) -> None:
    """Filter pads that turn out to be washable: the dates of what was bought
    stayed, and the morning after the first one the pass took them off."""
    entry = await _stocked(hass)
    await _update_wipes(hass, entry, reorder_threshold=1)
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)]), "another edit leaves the dates alone"

    await _update_wipes(hass, entry, reuse="clean", shelf_life_days=None)

    assert _state(hass, entry) == (5, [])
    assert await async_check_part_expiry(hass, [_live(hass, entry)], today=date(2027, 7, 1)) == ([], [])
    assert _state(hass, entry) == (5, []), "nothing is booked off a reusable part"


@freeze_time("2026-12-05 10:00:00")
async def test_p10_6_the_dates_are_off_the_disk_at_once(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """Not with the next debounced save: a restart in between brought them back."""
    entry = await _stocked(hass)
    key = f"{DOMAIN}.{entry.entry_id}"
    assert hass_storage[key]["data"]["parts"]["wipes"]["batches"], "precondition: the purchases were written"
    await _update_wipes(hass, entry, reuse="clean", shelf_life_days=None)
    written = hass_storage[key]["data"]["parts"]["wipes"]
    assert written["stock"] == 5 and "batches" not in written


def test_p10_6_a_backup_row_of_a_reusable_part_carries_no_dates() -> None:
    row = {"stock": 5, "restoring": 1, "batches": [B(2, MARCH), B(3, JUNE)]}
    assert portable_stock({"reuse": "clean"}, row) == {"stock": 5, "restoring": 1}
    assert portable_stock({"reuse": None}, row) == {"stock": 5, "batches": [B(2, MARCH), B(3, JUNE)]}


async def _reusable_wipes_with_dates(hass: HomeAssistant) -> MockConfigEntry:
    """Wipes that are washed and used again, still holding the dates of
    what was bought before: what 2.126.0 left behind when a part was made
    reusable, and what the battery fleet's part merge leaves. The gloves
    beside them are used up, and four of them are good until March."""
    g = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data={CONF_QUIET_HOURS_ENABLED: False})
    entry = _kit(hass, reuse="clean", shelf_life_days=None)
    await setup_integration(hass, g, entry)
    entry = _live(hass, entry)
    store = entry.runtime_data.store
    for part_id, stock, batches in (("wipes", 5, [B(2, MARCH), B(3, JUNE)]), ("gloves", 4, [B(4, MARCH)])):
        store.set_part_stock(part_id, stock)
        store.set_part_batches(part_id, batches)
    await store.async_save()
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)]), "precondition: a reusable part with dates"
    return entry


@pytest.mark.parametrize(
    ("today", "gloves"),
    [
        (date(2027, 2, 1), "kept"),  # nothing is due yet
        (date(2027, 2, 20), "announced"),  # nine days before the first date
        (date(2027, 3, 2), "booked off"),  # the day after it
        (date(2027, 7, 1), "booked off"),  # after the last one
    ],
)
async def test_p10_6_the_morning_pass_takes_the_dates_off_a_reusable_part(hass: HomeAssistant, today: date, gloves: str) -> None:
    """The remainder: the dates that are already there. The pass announced
    them and took the wipes off the stock, although used ones keep coming
    back through "Ready again"."""
    entry = await _reusable_wipes_with_dates(hass)
    expired_events = async_capture_events(hass, EVENT_PART_EXPIRED)
    expiring_events = async_capture_events(hass, EVENT_PART_EXPIRING)

    expiring, expired = await async_check_part_expiry(hass, [entry], today=today)
    await hass.async_block_till_done()

    assert _state(hass, entry) == (5, []), "the stock stays, the dates are gone"
    for rows, events in ((expiring, expiring_events), (expired, expired_events)):
        assert "wipes" not in [r["part_id"] for r in rows], "nothing is said of them"
        assert "wipes" not in [e.data["part_id"] for e in events]
    # a part that is used up is treated as before
    assert [(r["part_id"], r["quantity"]) for r in expiring] == ([("gloves", 4)] if gloves == "announced" else [])
    assert [(r["part_id"], r["quantity"]) for r in expired] == ([("gloves", 4)] if gloves == "booked off" else [])
    assert _state(hass, entry, "gloves") == {
        "kept": (4, [B(4, MARCH)]),
        "announced": (4, [B(4, MARCH, warned=True)]),
        "booked off": (0, []),
    }[gloves]


async def test_p10_6_the_pass_writes_it_and_tells_the_panel(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """Off the disk at once, as when a part is made reusable, and the date
    chip goes from an open panel."""
    entry = await _reusable_wipes_with_dates(hass)
    key = f"{DOMAIN}.{entry.entry_id}"
    assert hass_storage[key]["data"]["parts"]["wipes"]["batches"], "precondition: the dates were written"
    told: list[str] = []

    @callback
    def heard(entry_id: str) -> None:
        told.append(entry_id)

    unsub = async_dispatcher_connect(hass, SIGNAL_PARTS_UPDATED, heard)

    await async_check_part_expiry(hass, [entry], today=date(2027, 2, 1))
    await hass.async_block_till_done()

    written = hass_storage[key]["data"]["parts"]["wipes"]
    assert written["stock"] == 5 and "batches" not in written
    assert told == [entry.entry_id]
    # the next morning finds nothing to do
    told.clear()
    assert await async_check_part_expiry(hass, [entry], today=date(2027, 2, 2)) == ([], [])
    await hass.async_block_till_done()
    unsub()
    assert told == []


# ─── R10-2: an overdue rotating task and today ──────────────────────────────


def _rota(strategy: str, last: date, **more: Any) -> dict[str, Any]:
    task = build_task_data(interval_days=1, warning_days=0, last_performed=last.isoformat())
    task.update({"assignee_pool": ["anna", "mum", "lena"], "rotation_strategy": strategy, "responsible_user_id": "anna", **more})
    return task


def test_r10_2_today_is_no_turn_of_an_overdue_task() -> None:
    """Daily, Anna's occurrence was due yesterday. Done today, the next due
    date is tomorrow and it is Mum's: "today: Mum, tomorrow: Lena" was one
    person off from tomorrow on."""
    today = date(2026, 12, 7)
    day = lambda n: (today + timedelta(days=n)).isoformat()  # noqa: E731
    turns = upcoming_turns(_rota("round_robin", today - timedelta(days=2)), today=today, count=4)
    assert turns == [
        {"date": day(-1), "user_id": "anna"},
        {"date": day(1), "user_id": "mum"},
        {"date": day(2), "user_id": "lena"},
        {"date": day(3), "user_id": "anna"},
    ]
    # overdue for longer: the steps before today were always left out
    late = upcoming_turns(_rota("round_robin", today - timedelta(days=5)), today=today, count=3)
    assert [(t["date"], t["user_id"]) for t in late] == [(day(-4), "anna"), (day(1), "mum"), (day(2), "lena")]


def test_r10_2_by_weekday_shows_no_chip_for_today() -> None:
    today = date(2026, 12, 7)  # a Monday
    days: list[str | None] = ["mum", "lena", "anna", None, None, None, "anna"]
    turns = upcoming_turns(_rota("by_weekday", today - timedelta(days=2), weekday_assignees=days), today=today, count=3)
    assert [(t["date"], t["user_id"]) for t in turns] == [("2026-12-06", "anna"), ("2026-12-08", "lena"), ("2026-12-09", "anna")]


def test_r10_2_a_task_due_today_keeps_today() -> None:
    today = date(2026, 12, 7)
    turns = upcoming_turns(_rota("round_robin", today - timedelta(days=1)), today=today, count=3)
    assert [(t["date"], t["user_id"]) for t in turns] == [("2026-12-07", "anna"), ("2026-12-08", "mum"), ("2026-12-09", "lena")]


# ─── R10-5 (D10-9): a CSV keeps the weekdays of a rotation ──────────────────


async def test_r10_5_a_rotation_by_weekday_keeps_its_days_through_a_csv(hass: HomeAssistant) -> None:
    anna = (await hass.auth.async_create_user("Anna")).id
    ben = (await hass.auth.async_create_user("Ben")).id
    bins_days = [anna, None, None, ben, None, None, None]
    glass_days = [None, None, None, None, None, None, ben]
    tasks = {}
    for task_id, name, days in (("bins", "Bins", bins_days), ("glass", "Glass", glass_days)):
        task = build_task_data(task_id=task_id, name=name, interval_days=1)
        task.update({"assignee_pool": [anna, ben], "rotation_strategy": "by_weekday", "weekday_assignees": days})
        tasks[task_id] = task
    obj = make_object_entry(hass, tasks=tasks, name="Kitchen", minor_version=CURRENT_MINOR)
    await setup_integration(hass, make_global_entry(hass), obj)

    (kitchen,) = import_objects_csv(export_objects_csv(hass))

    back = {task["name"]: task for task in kitchen["tasks"].values()}
    assert back["Bins"]["rotation_strategy"] == "by_weekday"
    assert back["Bins"]["weekday_assignees"] == bins_days
    assert back["Glass"]["weekday_assignees"] == glass_days, "a week that starts with days nobody has"
    assert "responsible_user_id" not in back["Bins"]


def test_r10_5_the_cell_and_a_file_without_the_column() -> None:
    assert _weekday_cell(["anna", None, None, "ben", None, None, None]) == "anna\n\n\nben\n\n\n"
    assert _weekday_cell([None] * 7) == "" and _weekday_cell(None) == ""
    head = "object_name,task_name,schedule_type,interval_days,assignee_pool,rotation_strategy"
    # an export of 2.126.0: the rotation without its days, as before
    (old,) = import_objects_csv(head + '\nKitchen,Bins,time_based,1,"anna\nben",by_weekday\n')
    (bins,) = old["tasks"].values()
    assert bins["weekday_assignees"] == [None] * 7
    # somebody outside the pool is nobody; a short cell is filled up
    (new,) = import_objects_csv(head + ',weekday_assignees\nKitchen,Bins,time_based,1,"anna\nben",by_weekday,"\n carl\n\tben"\n')
    (bins,) = new["tasks"].values()
    assert bins["weekday_assignees"] == [None, None, "ben", None, None, None, None]


# ─── R10-6: a corrected "Completed by" ──────────────────────────────────────

STAMP = "2026-12-01T18:00:00+00:00"


async def _corrected(hass: HomeAssistant, entry: dict[str, Any], completed_by: str | None) -> dict[str, Any]:
    """The history entry after *Completed by* was set in the history editor."""
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(last_performed="2026-12-01", history=[{"type": "completed", "timestamp": STAMP, **entry}])})
    await setup_integration(hass, make_global_entry(hass), obj)
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/task/history/update", "entry_id": obj.entry_id, "task_id": TASK_ID_1, "original_timestamp": STAMP, "completed_by": completed_by}
    await call_ws_handler(ws_update_history_entry, hass, conn, ws_update_history_entry._ws_schema(msg))
    await hass.async_block_till_done()
    assert_ws_success(conn)
    (done,) = _entries(hass, obj, "completed")
    return done


async def test_r10_6_nobody_stands_in_for_themselves(hass: HomeAssistant) -> None:
    """Mum forgot to tap Anna's chip: "Mum (stood in for Anna)". Corrected to
    Anna, the entry read "Anna (stood in for Anna)"."""
    anna, mum = (await hass.auth.async_create_user("Anna")).id, (await hass.auth.async_create_user("Mum")).id
    done = await _corrected(hass, {"completed_by": mum, "stood_in_for": anna}, anna)
    assert done["completed_by"] == anna and "stood_in_for" not in done


async def test_r10_6_nobody_enters_it_through_themselves(hass: HomeAssistant) -> None:
    anna, mum = (await hass.auth.async_create_user("Anna")).id, (await hass.auth.async_create_user("Mum")).id
    done = await _corrected(hass, {"completed_by": anna, "completed_via": mum}, mum)
    assert done["completed_by"] == mum and "completed_via" not in done


async def test_r10_6_another_person_keeps_both(hass: HomeAssistant) -> None:
    anna, mum, lena = [(await hass.auth.async_create_user(name)).id for name in ("Anna", "Mum", "Lena")]
    done = await _corrected(hass, {"completed_by": mum, "stood_in_for": anna, "completed_via": "tablet"}, lena)
    assert (done["completed_by"], done["stood_in_for"], done["completed_via"]) == (lena, anna, "tablet"), "Lena stood in for Anna, on the tablet"


async def test_r10_6_a_cleared_person_keeps_both(hass: HomeAssistant) -> None:
    anna, mum = (await hass.auth.async_create_user("Anna")).id, (await hass.auth.async_create_user("Mum")).id
    done = await _corrected(hass, {"completed_by": mum, "stood_in_for": anna}, None)
    assert "completed_by" not in done and done["stood_in_for"] == anna


# ─── N10-4: the idle rule's start after its kind changed ────────────────────

LATCH = "binary_sensor.shed_latch"
IDLE = {"type": "idle", "entity_id": LATCH, "entity_ids": [LATCH], "trigger_idle_days": 7}
OUTAGE = {**IDLE, "trigger_idle_mode": "unavailable"}


def test_n10_4_the_other_kind_of_quiet_starts_its_count_over() -> None:
    assert trigger_runtime_stale(IDLE, OUTAGE) is True
    assert trigger_runtime_stale(OUTAGE, IDLE) is True
    assert trigger_runtime_stale(IDLE, {**IDLE, "trigger_idle_mode": "no_change"}) is False, "the default, spelled out by the dialog"
    assert trigger_runtime_stale(OUTAGE, {**OUTAGE, "trigger_idle_days": 14}) is False, "more days keep the start"
    threshold = {"type": "threshold", "entity_id": LATCH, "entity_ids": [LATCH], "trigger_below": 3}
    assert trigger_runtime_stale(threshold, {**threshold, "trigger_idle_mode": "unavailable"}) is False, "no idle rule, no kind"


async def test_n10_4_a_device_that_reports_takes_the_old_start_off_the_record(hass: HomeAssistant) -> None:
    """An outage rule whose record still holds a start (the outage ended
    while Home Assistant was down). The start stayed in the Store, and a
    later restart that set the task up before the device had a state took
    it for the start of an outage a month long: triggered at once."""
    hass.states.async_set(LATCH, "off")
    task = build_task_data(name="Check the shed", schedule_type="sensor_based", interval_days=None, trigger_config=dict(OUTAGE))
    obj = make_object_entry(hass, tasks={TASK_ID_1: task})
    await setup_integration(hass, make_global_entry(hass), obj)
    await hass.async_block_till_done()
    store = _live(hass, obj).runtime_data.store
    store.set_trigger_runtime(TASK_ID_1, LATCH, {"idle_since": (dt_util.utcnow() - timedelta(days=30)).isoformat()})
    await store.async_save()

    # a start with the device reporting: the outage on record is over
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    assert "idle_since" not in _live(hass, obj).runtime_data.store.get_trigger_runtime(TASK_ID_1, LATCH)

    # the next start is faster than the device's integration
    hass.states.async_remove(LATCH)
    await hass.config_entries.async_reload(obj.entry_id)
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK
    assert _entries(hass, obj, "triggered") == []


# ─── N10-6: other quiet hours on some days, starting after midnight ─────────


def _quiet_settings(hass: HomeAssistant, **weekend: Any) -> NotificationManager:
    """Quiet from 22:00 to 08:00; Saturday and Sunday have their own hours."""
    make_global_entry(
        hass,
        notifications_enabled=True,
        notify_service="notify.test",
        extra_data={CONF_QUIET_HOURS_ENABLED: True, CONF_QUIET_HOURS_START: "22:00", CONF_QUIET_HOURS_END: "08:00", **weekend},
    )
    return NotificationManager(hass)


@pytest.mark.parametrize(
    ("moment", "quiet"),
    [
        ((20, 22, 30), True),  # Friday night, a working day's evening
        ((21, 0, 30), True),  # Saturday, before its own 01:00: Friday's night is not over
        ((21, 5, 0), True),
        ((21, 9, 30), True),  # past Friday's 08:00, inside Saturday's own hours
        ((21, 10, 30), False),
        ((21, 23, 30), False),  # hours within one day have no evening
        ((22, 0, 30), False),  # so nothing of Saturday runs into Sunday
        ((22, 5, 0), True),  # Sunday's own hours
        ((23, 0, 30), True),  # Monday: a working day's night, as before
        ((23, 8, 30), False),
    ],
)
async def test_n10_6_the_night_before_runs_to_its_own_end(hass: HomeAssistant, freezer: Any, moment: tuple[int, int, int], quiet: bool) -> None:
    """Weekend hours 01:00 to 10:00 ("we go to bed later"). From Saturday
    00:00 only Saturday's hours were read: 00:00 to 01:00 was open, and the
    refresh just after midnight sent what Friday evening had held."""
    mgr = _quiet_settings(
        hass,
        **{
            CONF_QUIET_HOURS_WEEKEND_ENABLED: True,
            CONF_QUIET_HOURS_WEEKEND_START: "01:00",
            CONF_QUIET_HOURS_WEEKEND_END: "10:00",
            CONF_QUIET_HOURS_WEEKEND_DAYS: [5, 6],
        },
    )
    freezer.move_to(_at(*moment))
    assert mgr._is_quiet_hours() is quiet


async def test_n10_6_the_night_before_ends_where_it_always_ended(hass: HomeAssistant, freezer: Any) -> None:
    """Saturday's own hours start after Friday's night is over: the time
    between the two is open."""
    mgr = _quiet_settings(
        hass,
        **{
            CONF_QUIET_HOURS_WEEKEND_ENABLED: True,
            CONF_QUIET_HOURS_WEEKEND_START: "09:00",
            CONF_QUIET_HOURS_WEEKEND_END: "11:00",
            CONF_QUIET_HOURS_WEEKEND_DAYS: [5],
        },
    )
    for moment, quiet in (((21, 7, 30), True), ((21, 8, 30), False), ((21, 9, 30), True), ((21, 11, 30), False)):
        freezer.move_to(_at(*moment))
        assert mgr._is_quiet_hours() is quiet, moment


async def test_n10_6_hours_within_one_day_on_every_day_stay_what_they_were(hass: HomeAssistant, freezer: Any) -> None:
    """A nap from 13:00 to 15:00, every day: the day before has no night
    that could run into this one."""
    make_global_entry(
        hass,
        notifications_enabled=True,
        notify_service="notify.test",
        extra_data={CONF_QUIET_HOURS_ENABLED: True, CONF_QUIET_HOURS_START: "13:00", CONF_QUIET_HOURS_END: "15:00"},
    )
    mgr = NotificationManager(hass)
    for moment, quiet in (((21, 0, 30), False), ((21, 12, 30), False), ((21, 14, 0), True), ((21, 16, 0), False)):
        freezer.move_to(_at(*moment))
        assert mgr._is_quiet_hours() is quiet, moment


# ─── D10-4: a template task that was taken and deleted ──────────────────────

MICROWAVE = "Clean Microwave"


def _kitchen_with(*more: dict[str, Any], template_id: str | None = KITCHEN) -> dict[str, Any]:
    """A kitchen made on 28 November 2026, before the microwave task came."""
    data = _kitchen_made("2026-11-28")
    if template_id is None:
        data[CONF_OBJECT].pop("template_id")
    for task in more:
        data[CONF_TASKS][task["id"]] = task
    data[CONF_OBJECT]["task_ids"] = list(data[CONF_TASKS])
    return data


def _template_task(task_id: str, key: str, template_id: str = KITCHEN) -> dict[str, Any]:
    task = build_task_data(task_id=task_id, name=key, interval_days=30)
    task.update({"object_id": "o1", "created_at": "2026-12-06", ORIGIN_KEY: template_origin(template_id, key, lang="en")})
    return task


def _kitchen_entry(hass: HomeAssistant, data: dict[str, Any]) -> MockConfigEntry:
    entry = MockConfigEntry(version=1, minor_version=CURRENT_MINOR, domain=DOMAIN, title="Kitchen", data=data, source="user", unique_id="maintenance_supporter_d10_4")
    entry.add_to_hass(hass)
    return entry


def _offered(hass: HomeAssistant, entry: MockConfigEntry) -> list[str]:
    return [tt.key for tt in tu.new_tasks(_live(hass, entry).data, NORTH)]


async def test_d10_4_a_template_task_taken_and_deleted_is_not_offered_again(hass: HomeAssistant) -> None:
    """The review offered *Clean Microwave*, the user took it and deleted it
    a week later: the banner was back, and the task ticked in the review."""
    entry = _kitchen_entry(hass, _kitchen_with(_template_task("micro", MICROWAVE)))
    await setup_integration(hass, make_global_entry(hass), entry)
    assert MICROWAVE not in _offered(hass, entry), "it has the task"
    assert "Quick-Clean Freezer" in _offered(hass, entry), "others of that release are still open"

    assert await async_delete_task(hass, _live(hass, entry), "micro")
    await hass.async_block_till_done()

    assert MICROWAVE not in _offered(hass, entry)
    assert _live(hass, entry).data[CONF_OBJECT][tu.DECLINED_TASKS_KEY] == [MICROWAVE]
    assert "Quick-Clean Freezer" in _offered(hass, entry)


async def test_d10_4_only_tasks_of_the_objects_template_are_remembered(hass: HomeAssistant) -> None:
    own = build_task_data(task_id="own", name="Wipe the shelf")
    foreign = _template_task("foreign", "Clean Shoes", template_id="household_shoes_clothing")
    entry = _kitchen_entry(hass, _kitchen_with(own, foreign))
    await setup_integration(hass, make_global_entry(hass), entry)
    for task_id in ("own", "foreign"):
        assert await async_delete_task(hass, _live(hass, entry), task_id)
        await hass.async_block_till_done()
    assert tu.DECLINED_TASKS_KEY not in _live(hass, entry).data[CONF_OBJECT]


# ─── D10-6: the lead-time heal reads the threshold in the sensor's unit ─────


def _countdown(hass: HomeAssistant, uid: str, unit: str | None) -> str:
    """Roborock's "sensor time left" of one robot, shown in ``unit``."""
    src = MockConfigEntry(domain="roborock", title="roborock")
    src.add_to_hass(hass)
    dev = dr.async_get(hass).async_get_or_create(config_entry_id=src.entry_id, identifiers={("roborock", uid)}, name="Robot")
    entity_id = er.async_get(hass).async_get_or_create(
        "sensor", "roborock", f"{uid}_sensor_time_left", config_entry=src, device_id=dev.id, translation_key="sensor_time_left", unit_of_measurement=unit
    ).entity_id
    return entity_id


def _lead(entity_id: str, below: float) -> dict[str, Any]:
    task = build_task_data(name="Clean Sensors")
    task["trigger_config"] = {"type": "threshold", "entity_ids": [entity_id], "entity_logic": "any", "auto_complete_on_recovery": True, "trigger_below": below}
    return task


def _healed_leads(hass: HomeAssistant, tasks: dict[str, dict[str, Any]]) -> dict[str, float]:
    data = build_object_entry_data(object_data=build_object_data(name="Robots"), tasks=tasks)
    healed = heal_catalog_triggers(hass, data) or data
    return {task_id: task["trigger_config"]["trigger_below"] for task_id, task in healed[CONF_TASKS].items()}


async def test_d10_6_one_hour_on_a_sensor_in_hours_is_the_users(hass: HomeAssistant) -> None:
    """24 hours were too early, the user set 1. One is "24 hours, written in
    days", so the heal made it 0.25 at the next start."""
    hours = _countdown(hass, "r1", "h")
    days = _countdown(hass, "r2", "d")
    live = _countdown(hass, "r3", None)
    hass.states.async_set(live, "1700", {"unit_of_measurement": "min"})
    leads = _healed_leads(
        hass,
        {
            "mine": _lead(hours, 1.0),
            "catalog": _lead(hours, 24.0),
            "in_days": _lead(days, 1.0),  # here 1 is the catalog's 24 hours
            "minutes_as_hours": _lead(live, 24.0),  # shown in minutes: 24 is not the catalog's 1440
            "in_minutes": _lead(live, 1440.0),
        },
    )
    assert leads == {"mine": 1.0, "catalog": 6.0, "in_days": 0.25, "minutes_as_hours": 24.0, "in_minutes": 360.0}


async def test_d10_6_a_sensor_without_a_unit_is_read_in_any(hass: HomeAssistant) -> None:
    unknown = _countdown(hass, "r4", None)
    assert _healed_leads(hass, {"s": _lead(unknown, 86400.0), "h": _lead(unknown, 24.0)}) == {"s": 21600.0, "h": 6.0}


# ─── D10-11: an excluded battery keeps the roster's name ────────────────────


async def test_d10_11_an_excluded_battery_is_listed_under_its_devices_name(hass: HomeAssistant) -> None:
    """#308 names the row "Mi Pad 5"; excluded, it was to be found as
    "Mi Pad 5 21051182G Battery level"."""
    await setup_integration(hass, make_global_entry(hass))
    pad = _native_battery(hass, "pad", device_name="Mi Pad 5", friendly="Mi Pad 5 21051182G Battery level")
    conn = make_ws_connection()
    await call_ws_handler(ws_battery_fleet_setup, hass, conn, {"id": 1, "type": "x"})
    await hass.async_block_till_done()
    conn = make_ws_connection()
    await call_ws_handler(ws_battery_fleet_set_excluded, hass, conn, {"id": 2, "type": "x", "entity_id": pad, "excluded": True})
    await hass.async_block_till_done()
    assert not conn.send_error.called, conn.send_error.call_args

    conn = make_ws_connection()
    await call_ws_handler(ws_battery_fleet_overview, hass, conn, {"id": 3, "type": "x"})
    await hass.async_block_till_done()

    assert assert_ws_success(conn)["excluded"] == [{"entity_id": pad, "device_name": "Mi Pad 5"}]


async def test_d10_11_the_name_follows_the_roster(hass: HomeAssistant) -> None:
    door = _native_battery(hass, "door", device_name="lumi.sensor_magnet", name_by_user="Terrace door", friendly="lumi.sensor_magnet Battery")
    assert excluded_battery_name(hass, door) == "Terrace door", "the name a person gave the device"
    hass.states.async_remove(door)
    assert excluded_battery_name(hass, door) == "Terrace door", "also while the sensor has no state"
    # Battery Notes says the device's name itself
    hass.states.async_set("sensor.lock_battery_plus", "20", {"device_name": "Hall lock", "friendly_name": "Hall lock Battery+"})
    assert excluded_battery_name(hass, "sensor.lock_battery_plus") == "Hall lock"
    # nothing but the sensor names it
    hass.states.async_set("sensor.shed_battery", "70", {"device_class": "battery", "friendly_name": "Shed Battery"})
    assert excluded_battery_name(hass, "sensor.shed_battery") == "Shed Battery"
    assert excluded_battery_name(hass, "sensor.gone_battery") == "sensor.gone_battery"
