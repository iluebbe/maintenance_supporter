"""Bug review of 2026-12-05 (round 10), the fixes of 2.126.1.

Each section names its finding. The frontend halves are in
``frontend-src/__tests__`` (``typed-value``, ``date-parse``, ...).
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from freezegun import freeze_time
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
    async_fire_time_changed,
    async_mock_service,
)

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import (
    CONF_NOTIFY_DUE_SOON_ENABLED,
    CONF_OBJECT,
    CONF_PARTS,
    CONF_QUIET_HOURS_ENABLED,
    CONF_SHARED_DEVICE_USER_IDS,
    CONF_TASKS,
    DOMAIN,
    EVENT_PART_EXPIRED,
    EVENT_PART_EXPIRING,
)
from custom_components.maintenance_supporter.helpers.csv_handler import _cell_is_false, _cell_is_true, _sheet_date, import_objects_csv
from custom_components.maintenance_supporter.helpers.notification_manager import NotificationManager
from custom_components.maintenance_supporter.helpers.parts import PART_EXPIRY_WARNING_DAYS, PART_REF_FIELD, batch_expiry
from custom_components.maintenance_supporter.parts_runtime import (
    async_check_part_expiry,
    async_part_purchase,
    async_reconcile_buy_tasks,
)
from custom_components.maintenance_supporter.helpers.rotation_turns import without_stored_weekday_turns
from custom_components.maintenance_supporter.helpers.sanitize import normalize_people
from custom_components.maintenance_supporter.helpers.trigger_fallback import evaluate_idle
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceStatus
from custom_components.maintenance_supporter.websocket.objects import ws_replace_object
from custom_components.maintenance_supporter.websocket.tasks_actions import ws_complete_task

from .conftest import (
    TASK_ID_1,
    assert_ws_error,
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)
from .test_bug_audit_2026_11_08 import NO_QUIET_HOURS, PHONE, _entries, _refresh, _status
from .test_github_round_2026_11_19 import _at, _days_ago, _notify_setup, _remind, _sent
from .test_part_expiry import JUNE, MARCH, B, _purchase, _setup, _state, _stocked

FRONTEND = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter" / "frontend-src"


def _live(hass: HomeAssistant, entry: MockConfigEntry) -> MockConfigEntry:
    return hass.config_entries.async_get_entry(entry.entry_id)


# ─── U10-2: number fields are bound through typed() ─────────────────────────


def _input_tags(text: str) -> list[str]:
    """Each ``<input ...>`` of a Lit template, expressions and all."""
    tags = []
    for start in (m.start() for m in re.finditer(r"<input\b", text)):
        i, depth = start, 0
        while i < len(text):
            if text.startswith("${", i):
                depth += 1
                i += 2
                continue
            if depth and text[i] == "{":
                depth += 1
            elif depth and text[i] == "}":
                depth -= 1
            elif not depth and text[i] == ">":
                break
            i += 1
        tags.append(text[start : i + 1])
    return tags


def test_u10_2_no_number_field_writes_its_value_back_while_it_is_typed_in() -> None:
    """A plain ``.value=${state}`` on a number field takes "." and "-" away
    under the user's hands (".5" was booked as 5). Every such field binds
    through ``typed()``; a field whose type is set at run time does too."""
    plain = []
    for path in sorted(FRONTEND.rglob("*.ts")):
        if {"node_modules", "__tests__"} & set(path.parts) or path.name == "ds-host-stubs.ts":
            continue
        for tag in _input_tags(path.read_text(encoding="utf-8")):
            if ".value=${" not in tag:
                continue
            if 'type="number"' not in tag and "type=${" not in tag:
                continue
            if ".value=${typed(" not in tag:
                plain.append(f"{path.name}: {' '.join(tag.split())[:90]}")
    assert plain == []


def test_u10_2_the_tag_reader_sees_a_plain_binding() -> None:
    plain, bound = _input_tags('html`<input type="number" .value=${this._qty} @input=${(e) => { this.x = e.target.value; }} /> <input type="number" .value=${typed(a)} />`')
    assert ".value=${this._qty}" in plain and plain.endswith("/>")
    assert ".value=${typed(" in bound


# ─── P10-1: the morning pass walks only shelves still in use ────────────────


async def test_p10_1_an_archived_objects_dated_stock_is_left_alone(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    obj = {**entry.data[CONF_OBJECT], "archived_at": "2026-12-01T10:00:00+00:00"}
    hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_OBJECT: obj})
    await hass.async_block_till_done()
    entry = _live(hass, entry)
    soon = async_capture_events(hass, EVENT_PART_EXPIRING)
    gone = async_capture_events(hass, EVENT_PART_EXPIRED)
    warn_day = date(2027, 3, 1) - timedelta(days=PART_EXPIRY_WARNING_DAYS)
    assert await async_check_part_expiry(hass, [entry], today=warn_day) == ([], [])
    assert await async_check_part_expiry(hass, [entry], today=date(2027, 7, 1)) == ([], [])
    await hass.async_block_till_done()
    assert soon == [] and gone == []
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)])


async def test_p10_1_after_a_replace_each_batch_is_announced_and_booked_once(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    conn = make_ws_connection()
    await call_ws_handler(ws_replace_object, hass, conn, {"id": 1, "type": "maintenance_supporter/object/replace", "entry_id": entry.entry_id, "name": "First-aid kit"})
    await hass.async_block_till_done()
    successor = hass.config_entries.async_get_entry(conn.send_result.call_args[0][1]["entry_id"])
    new_wipes = next(pid for pid, part in successor.data[CONF_PARTS].items() if part["name"] == "Antiseptic wipes")
    assert _state(hass, successor, new_wipes) == (5, [B(2, MARCH), B(3, JUNE)]), "precondition: the successor got copies"
    both = [_live(hass, entry), successor]

    warn_day = date(2027, 3, 1) - timedelta(days=PART_EXPIRY_WARNING_DAYS)
    expiring, expired = await async_check_part_expiry(hass, both, today=warn_day)
    assert [(r["entry_id"], r["quantity"], r["expires"]) for r in expiring] == [(successor.entry_id, 2, MARCH)]
    assert expired == []

    gone = async_capture_events(hass, EVENT_PART_EXPIRED)
    _expiring, expired = await async_check_part_expiry(hass, both, today=date(2027, 3, 2))
    await hass.async_block_till_done()
    assert [(r["entry_id"], r["quantity"]) for r in expired] == [(successor.entry_id, 2)]
    assert len(gone) == 1
    assert _state(hass, successor, new_wipes) == (3, [B(3, JUNE)])


# ─── P10-2: a buy task's completion checks the date as Bought does ──────────


async def _buy_task(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    """The buy reminder of the kit's wipes (the shelf is empty)."""
    entry = _live(hass, entry)
    entry.runtime_data.store.set_part_stock("wipes", 0)
    await async_reconcile_buy_tasks(hass, entry)
    await hass.async_block_till_done()
    (task_id,) = [tid for tid, task in _live(hass, entry).data[CONF_TASKS].items() if (task.get(PART_REF_FIELD) or {}).get("part_id") == "wipes"]
    return task_id


async def _complete(hass: HomeAssistant, entry: MockConfigEntry, task_id: str, **fields: Any):
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/task/complete", "entry_id": entry.entry_id, "task_id": task_id, **fields}
    await call_ws_handler(ws_complete_task, hass, conn, ws_complete_task._ws_schema(msg))
    await hass.async_block_till_done()
    return conn


async def _auto_kit(hass: HomeAssistant) -> MockConfigEntry:
    entry = await _setup(hass)
    parts = {**entry.data[CONF_PARTS], "wipes": {**entry.data[CONF_PARTS]["wipes"], "auto_buy_task": True}}
    hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_PARTS: parts})
    await hass.async_block_till_done()
    return _live(hass, entry)


@freeze_time("2026-12-05 10:00:00")
@pytest.mark.parametrize("expires", ["2026-03-31", "2026-12-04", "9999-12-31"])
async def test_p10_2_a_buy_task_refuses_a_date_that_cannot_be(hass: HomeAssistant, expires: str) -> None:
    entry = await _auto_kit(hass)
    task_id = await _buy_task(hass, entry)
    assert_ws_error(await _complete(hass, entry, task_id, restock_quantity=5, restock_expires=expires), "invalid_date")
    assert _state(hass, entry) == (0, []), "nothing was booked"
    assert task_id in _live(hass, entry).data[CONF_TASKS], "and the reminder is still open"
    assert (_live(hass, entry).data[CONF_TASKS][task_id].get(PART_REF_FIELD) or {}).get("part_id") == "wipes"


@freeze_time("2026-12-05 10:00:00")
async def test_p10_2_the_day_it_was_bought_is_the_completions_day(hass: HomeAssistant) -> None:
    """Bought on 1 December, good until the 3rd, entered on the 5th: a date
    after the purchase, so it is taken (and the pass books it off)."""
    entry = await _auto_kit(hass)
    task_id = await _buy_task(hass, entry)
    conn = await _complete(hass, entry, task_id, restock_quantity=5, restock_expires="2026-12-03", completed_at="2026-12-01T09:00:00")
    assert_ws_success(conn)
    assert _state(hass, entry) == (5, [B(5, "2026-12-03")])


@freeze_time("2026-12-05 10:00:00")
async def test_p10_2_a_date_from_today_on_is_taken(hass: HomeAssistant) -> None:
    entry = await _auto_kit(hass)
    task_id = await _buy_task(hass, entry)
    assert_ws_success(await _complete(hass, entry, task_id, restock_quantity=5, restock_expires="2026-12-05"))
    assert _state(hass, entry) == (5, [B(5, "2026-12-05")])


# ─── U10-4: an emptied date field is "no date" ──────────────────────────────


def test_u10_4_an_undated_purchase_has_no_date_whatever_the_shelf_life() -> None:
    part = {"shelf_life_days": 90}
    assert batch_expiry(part, date(2026, 12, 5)) == date(2027, 3, 5)
    assert batch_expiry(part, date(2026, 12, 5), undated=True) is None
    assert batch_expiry(part, date(2026, 12, 5), date(2027, 1, 1), undated=False) == date(2027, 1, 1)


@freeze_time("2026-12-05 10:00:00")
async def test_u10_4_bought_with_the_date_emptied_books_no_date(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    assert_ws_success(await _purchase(hass, entry, quantity=2, expires=None))
    assert _state(hass, entry) == (2, []), "the wipes have a shelf life of 730 days, this box has no date"
    # left out, the shelf life dates it as before (voice, a service, the to-do list)
    assert_ws_success(await _purchase(hass, entry, quantity=3))
    assert _state(hass, entry) == (5, [B(3, "2028-12-04")])


@freeze_time("2026-12-05 10:00:00")
async def test_u10_4_a_buy_task_with_the_date_emptied_books_no_date(hass: HomeAssistant) -> None:
    entry = await _auto_kit(hass)
    task_id = await _buy_task(hass, entry)
    assert_ws_success(await _complete(hass, entry, task_id, restock_quantity=4, restock_expires=None))
    assert _state(hass, entry) == (4, [])


@freeze_time("2026-12-05 10:00:00")
async def test_u10_4_a_buy_task_without_a_word_on_the_date_follows_the_shelf_life(hass: HomeAssistant) -> None:
    entry = await _auto_kit(hass)
    task_id = await _buy_task(hass, entry)
    assert_ws_success(await _complete(hass, entry, task_id, restock_quantity=4))
    assert _state(hass, entry) == (4, [B(4, "2028-12-04")])


async def test_u10_4_the_function_itself_takes_the_word(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    with freeze_time("2026-12-05 10:00:00"):
        await async_part_purchase(hass, entry, "wipes", quantity=2, undated=True)
        await hass.async_block_till_done()
    assert _state(hass, entry) == (2, [])


# ─── N10-1: {days_since} counts from the day the Store has ──────────────────


async def _set_up_bins(hass: HomeAssistant, texts: dict[str, Any], last: str) -> tuple[MockConfigEntry, Any]:
    obj, calls = _notify_setup(hass, texts, last=last)
    (g,) = [e for e in hass.config_entries.async_entries(DOMAIN) if e.entry_id != obj.entry_id]
    await setup_integration(hass, g, obj)
    return _live(hass, obj), calls


async def test_n10_1_days_since_follows_a_completion(hass: HomeAssistant) -> None:
    """The dialog saved "last done 20 days ago" into the entry; the task was
    done 3 days ago. The reminder counted on from the dialog's copy."""
    texts = {"overdue": {"message": "{days_since} days since"}, "due_soon": {"message": "soon, {days_since} days since"}}
    obj, calls = await _set_up_bins(hass, texts, last=_days_ago(20))
    with freeze_time(dt_util.now() - timedelta(days=3)):
        await obj.runtime_data.coordinator.complete_maintenance(TASK_ID_1)
        await hass.async_block_till_done()
    assert obj.runtime_data.store.get_last_performed(TASK_ID_1) == _days_ago(3)
    calls.reset_mock()

    mgr = NotificationManager(hass)
    await _remind(hass, mgr, obj, MaintenanceStatus.OVERDUE, -2)
    assert [message for _title, message in _sent(calls)] == ["3 days since"]

    calls.reset_mock()
    await mgr.async_send_lead_reminder(obj.entry_id, TASK_ID_1, "Bins", "Kitchen", days=3, next_due="2026-12-20")
    await hass.async_block_till_done()
    assert [message for _title, message in _sent(calls)] == ["soon, 3 days since"], "the lead-time reminder too"


async def test_n10_1_a_task_whose_entry_never_held_the_day_counts_too(hass: HomeAssistant) -> None:
    """Made in the panel and never opened in the dialog again: "?" for good."""
    obj, calls = await _set_up_bins(hass, {"overdue": {"message": "{days_since} days since"}}, last=_days_ago(40))
    tasks = {**obj.data[CONF_TASKS], TASK_ID_1: {k: v for k, v in obj.data[CONF_TASKS][TASK_ID_1].items() if k != "last_performed"}}
    obj.runtime_data.store.set_last_performed(TASK_ID_1, _days_ago(5))
    hass.config_entries.async_update_entry(obj, data={**obj.data, CONF_TASKS: tasks})
    await hass.async_block_till_done()
    obj = _live(hass, obj)
    obj.runtime_data.store.set_last_performed(TASK_ID_1, _days_ago(5))
    calls.reset_mock()
    await _remind(hass, NotificationManager(hass), obj, MaintenanceStatus.OVERDUE, -2)
    assert [message for _title, message in _sent(calls)] == ["5 days since"]


def test_n10_1_an_entry_that_is_not_loaded_keeps_its_own_day(hass: HomeAssistant) -> None:
    obj, _calls = _notify_setup(hass, None, last=_days_ago(8))
    task = obj.data[CONF_TASKS][TASK_ID_1]
    assert NotificationManager(hass)._with_last_done(obj.entry_id, TASK_ID_1, task) is task
    assert NotificationManager(hass)._with_last_done("gone", TASK_ID_1, task) is task


# ─── N10-2: one ping on the due day at the end of the quiet hours ───────────


async def test_n10_2_the_summary_and_the_lead_of_zero_days_ping_once(hass: HomeAssistant, freezer: Any) -> None:
    """Quiet until 08:00 (the default), a lead reminder of 0 days: the
    morning pass at 08:00:00 sent the night's summary and then the lead."""
    obj, calls = _notify_setup(hass, **{CONF_QUIET_HOURS_ENABLED: True, CONF_NOTIFY_DUE_SOON_ENABLED: True})
    mgr = NotificationManager(hass)
    freezer.move_to(_at(20, 7, 0))
    await _remind(hass, mgr, obj, MaintenanceStatus.DUE_SOON, 0)
    assert _sent(calls) == [], "held for the summary"
    freezer.move_to(_at(20, 8, 0).replace(second=1))
    await mgr.async_send_lead_reminder(obj.entry_id, TASK_ID_1, "Bins", "Kitchen", days=0, next_due="2026-11-20")
    await hass.async_block_till_done()
    assert len(_sent(calls)) == 1, _sent(calls)

    # nothing held: the lead goes out as before
    calls.reset_mock()
    other = NotificationManager(hass)
    await other.async_send_lead_reminder(obj.entry_id, TASK_ID_1, "Bins", "Kitchen", days=0, next_due="2026-11-20")
    await hass.async_block_till_done()
    assert [title for title, _ in _sent(calls)] == ["Maintenance Due Today"]


# ─── N10-3: a quiet-for-N-days rule over a restart ──────────────────────────

LATCH = "binary_sensor.shed_latch"


def _idle_config(since_days: float | None, **more: Any) -> dict[str, Any]:
    state = {} if since_days is None else {LATCH: {"idle_since": (dt_util.utcnow() - timedelta(days=since_days)).isoformat()}}
    return {"type": "idle", "entity_id": LATCH, "entity_ids": [LATCH], "trigger_idle_days": 7, "_trigger_state": state, **more}


def test_n10_3_the_quiet_so_far_is_read_from_the_record(hass: HomeAssistant) -> None:
    get = hass.states.get
    long = evaluate_idle(get, _idle_config(10), [LATCH])
    assert long.active is True and long.current_value == pytest.approx(10, abs=0.01)
    short = evaluate_idle(get, _idle_config(3), [LATCH])
    assert short.active is False and short.current_value == pytest.approx(3, abs=0.01)
    unknown = evaluate_idle(get, _idle_config(None), [LATCH])
    assert unknown.active is None and unknown.current_value is None, "the live trigger learns the start at setup"
    assert evaluate_idle(get, _idle_config(10, trigger_idle_days=14), [LATCH]).active is False
    assert evaluate_idle(get, _idle_config(10, trigger_idle_days=None), [LATCH]).active is True, "seven days, as the live trigger reads a missing number"


def test_n10_3_an_outage_rule_looks_at_the_entity_first(hass: HomeAssistant) -> None:
    get = hass.states.get
    outage = {"trigger_idle_mode": "unavailable", "trigger_idle_days": 2}
    assert evaluate_idle(get, _idle_config(5, **outage), [LATCH]).active is True, "gone, and for long enough"
    hass.states.async_set(LATCH, "unavailable")
    assert evaluate_idle(get, _idle_config(5, **outage), [LATCH]).active is True
    assert evaluate_idle(get, _idle_config(None, **outage), [LATCH]).active is None
    hass.states.async_set(LATCH, "off")
    back = evaluate_idle(get, _idle_config(5, **outage), [LATCH])
    assert back.active is False and back.current_value == 0, "it reports: whatever is on record is over"
    assert evaluate_idle(get, _idle_config(10), [LATCH]).active is True, "the no-change kind does not ask whether it reports"


async def test_n10_3_a_reload_keeps_the_push_of_a_quiet_task(hass: HomeAssistant, freezer: Any) -> None:
    phone = async_mock_service(hass, "notify", "mobile_app_phone")
    hass.states.async_set(LATCH, "off")
    g = make_global_entry(hass, notifications_enabled=True, notify_service=PHONE, extra_data=NO_QUIET_HOURS)
    task = build_task_data(
        name="Check the shed",
        schedule_type="sensor_based",
        interval_days=None,
        trigger_config={"type": "idle", "entity_id": LATCH, "entity_ids": [LATCH], "trigger_idle_days": 7},
    )
    obj = make_object_entry(hass, tasks={TASK_ID_1: task})
    await setup_integration(hass, g, obj)
    await hass.async_block_till_done()
    assert _status(hass, obj) == MaintenanceStatus.OK
    later = dt_util.utcnow() + timedelta(days=7, minutes=5)
    freezer.move_to(later)
    async_fire_time_changed(hass, later)
    await hass.async_block_till_done()
    await _refresh(hass, obj)
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    assert len(_entries(hass, obj, "triggered")) == 1
    before = len(phone)
    assert before and "clear_notification" not in [c.data.get("message") for c in phone]

    seen: list[str] = []
    coordinator_type = type(obj.runtime_data.coordinator)
    first_refresh = coordinator_type.async_config_entry_first_refresh

    async def watched(self: Any) -> None:
        await first_refresh(self)
        seen.append(str(self.data[CONF_TASKS][TASK_ID_1].status))

    # patch.object takes the name off the class again: the method is inherited,
    # and one assigned back would stay behind as the class's own.
    with patch.object(coordinator_type, "async_config_entry_first_refresh", watched):
        await hass.config_entries.async_reload(obj.entry_id)
        await hass.async_block_till_done()
    assert "async_config_entry_first_refresh" not in vars(coordinator_type)
    assert seen == [MaintenanceStatus.TRIGGERED], "the first refresh, before the live trigger is back"
    await _refresh(hass, obj)
    assert _status(hass, obj) == MaintenanceStatus.TRIGGERED
    assert "clear_notification" not in [c.data.get("message") for c in phone], "the reload took the push off the phone"
    assert len(_entries(hass, obj, "triggered")) == 1, "repainted, not announced again"


# ─── R10-1: a rotation by weekday keeps no stored person ────────────────────


def _weekday_task(today_is: str | None, stored: str | None = "ben", people: tuple[str, str] = ("anna", "ben"), **more: Any) -> dict[str, Any]:
    """Due today, Anna and Ben take turns by weekday; ``today_is`` has today."""
    days: list[str | None] = [None] * 7
    days[dt_util.now().date().weekday()] = today_is
    task = build_task_data(task_id=TASK_ID_1, name="Bins", interval_days=1, warning_days=0, last_performed=_days_ago(1))
    task.update({"assignee_pool": list(people), "rotation_strategy": "by_weekday", "weekday_assignees": days, **more})
    if stored:
        task["responsible_user_id"] = stored
    return task


async def _people(hass: HomeAssistant) -> tuple[str, str]:
    """Anna and Ben as accounts: a person without one is swept out of a task."""
    return (await hass.auth.async_create_user("Anna")).id, (await hass.auth.async_create_user("Ben")).id


def test_r10_1_the_people_sanitiser_drops_the_stored_person() -> None:
    task = _weekday_task(None)
    normalize_people(task)
    assert "responsible_user_id" not in task
    kept = {**_weekday_task(None), "rotation_strategy": "round_robin"}
    normalize_people(kept)
    assert kept["responsible_user_id"] == "ben", "a round robin keeps its pointer"


def test_r10_1_the_heal_touches_only_what_holds_one() -> None:
    weekday, plain = _weekday_task(None), build_task_data(name="Filter")
    plain["responsible_user_id"] = "anna"
    healed = without_stored_weekday_turns({"a": weekday, "b": plain})
    assert healed is not None and "responsible_user_id" not in healed["a"] and healed["b"] is plain
    assert healed["a"]["weekday_assignees"] == weekday["weekday_assignees"]
    assert "responsible_user_id" in weekday, "the stored dict itself is not changed"
    assert without_stored_weekday_turns({"a": healed["a"], "b": plain}) is None


async def test_r10_1_setup_takes_a_stale_person_out_of_the_entry(hass: HomeAssistant) -> None:
    anna, ben = await _people(hass)
    g = make_global_entry(hass)
    # an entry of today's format: no migration step looks at it any more
    obj = make_object_entry(hass, tasks={TASK_ID_1: _weekday_task(None, stored=ben, people=(anna, ben))}, minor_version=MaintenanceSupporterConfigFlow.MINOR_VERSION)
    await setup_integration(hass, g, obj)
    stored = _live(hass, obj).data[CONF_TASKS][TASK_ID_1]
    assert "responsible_user_id" not in stored
    assert stored["rotation_strategy"] == "by_weekday"


async def test_r10_1_on_nobodys_day_the_reminder_reaches_everyone_it_is_shared_with(hass: HomeAssistant) -> None:
    """Ben's name stood in the entry from an earlier completion: only his
    phone rang on a day the rule gives to nobody."""
    from unittest.mock import patch as mock_patch

    g = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data={CONF_QUIET_HOURS_ENABLED: False})
    anna, ben = await _people(hass)
    obj = make_object_entry(
        hass, tasks={TASK_ID_1: _weekday_task(None, stored=ben, people=(anna, ben))}, name="Kitchen", minor_version=MaintenanceSupporterConfigFlow.MINOR_VERSION
    )
    await setup_integration(hass, g, obj)
    asked: list[list[str]] = []

    async def services_of(_hass: HomeAssistant, user_id: str) -> list[str]:
        asked[-1].append(user_id)
        return [f"notify.mobile_app_{user_id}"]

    for user in (anna, ben):
        async_mock_service(hass, "notify", f"mobile_app_{user}")
    mgr = NotificationManager(hass)
    with mock_patch("custom_components.maintenance_supporter.helpers.notification_manager.get_user_notify_services", services_of):
        asked.append([])
        await mgr.async_task_status_changed(
            entry_id=obj.entry_id, task_id=TASK_ID_1, task_name="Bins", object_name="Kitchen", new_status=MaintenanceStatus.OVERDUE, days_until_due=-1,
            next_due="2026-12-04", responsible_user_id=None,
        )
        await hass.async_block_till_done()
    assert sorted(set(asked[-1])) == sorted([anna, ben])


async def test_r10_1_a_completion_writes_no_person_into_the_entry(hass: HomeAssistant) -> None:
    anna, ben = await _people(hass)
    g = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TASK_ID_1: _weekday_task(anna, stored=None, people=(anna, ben))})
    await setup_integration(hass, g, obj)
    await _live(hass, obj).runtime_data.coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    assert "responsible_user_id" not in _live(hass, obj).data[CONF_TASKS][TASK_ID_1], "tomorrow is nobody's: derived, not stored"

    # a round robin still moves its pointer in the entry
    other = build_task_data(task_id=TASK_ID_1, name="Dishes", interval_days=1, last_performed=_days_ago(1))
    other.update({"assignee_pool": [anna, ben], "rotation_strategy": "round_robin", "responsible_user_id": anna})
    robin = make_object_entry(hass, tasks={TASK_ID_1: other}, name="Sink", unique_id="ms_r10_1_robin")
    await hass.config_entries.async_setup(robin.entry_id)
    await hass.async_block_till_done()
    await _live(hass, robin).runtime_data.coordinator.complete_maintenance(TASK_ID_1)
    await hass.async_block_till_done()
    assert _live(hass, robin).data[CONF_TASKS][TASK_ID_1]["responsible_user_id"] == ben


async def test_r10_1_a_shared_device_credits_the_person_the_weekday_names(hass: HomeAssistant) -> None:
    """The kitchen tablet completed on Anna's day; the stored Ben got it."""
    anna, ben = await _people(hass)
    tablet = (await hass.auth.async_create_user("Kitchen tablet")).id
    g = make_global_entry(hass, extra_data={CONF_SHARED_DEVICE_USER_IDS: [tablet]})
    # the entry of 2.126.0 named Ben, from a completion some days ago
    obj = make_object_entry(
        hass, tasks={TASK_ID_1: _weekday_task(anna, stored=ben, people=(anna, ben))}, minor_version=MaintenanceSupporterConfigFlow.MINOR_VERSION
    )
    await setup_integration(hass, g, obj)
    coordinator = _live(hass, obj).runtime_data.coordinator
    await coordinator.complete_maintenance(TASK_ID_1, completed_by=tablet)
    await hass.async_block_till_done()
    (done,) = _entries(hass, obj, "completed")
    assert (done.get("completed_by"), done.get("completed_via")) == (anna, tablet)


# ─── D10-3: a CSV that went through a spreadsheet ───────────────────────────

_SHEET_HEAD = "object_name,object_remind_on_site,object_installation_date,task_name,schedule_type,interval_days,last_performed,enabled,due_date,task_paused_at,task_paused_until\n"


@pytest.mark.parametrize("cell", ["false", "False", "FALSE", "FALSCH", "FAUX", "FALSO", "ONWAAR", "0", " Falskt ", "ЛОЖЬ"])
def test_d10_3_a_disabled_task_stays_disabled(cell: str) -> None:
    (boiler,) = import_objects_csv(_SHEET_HEAD + f"Boiler,,,Service,time_based,365,2026-10-01,{cell},,,\n")
    (service,) = boiler["tasks"].values()
    assert service["enabled"] is False


@pytest.mark.parametrize("cell", ["true", "True", "WAHR", "VRAI", "", "maybe"])
def test_d10_3_anything_else_leaves_a_task_on(cell: str) -> None:
    (boiler,) = import_objects_csv(_SHEET_HEAD + f"Boiler,,,Service,time_based,365,2026-10-01,{cell},,,\n")
    (service,) = boiler["tasks"].values()
    assert service.get("enabled", True) is True


def test_d10_3_true_and_false_in_the_languages_of_a_spreadsheet() -> None:
    assert all(_cell_is_true(cell) for cell in ("true", "TRUE", "WAHR", "Vrai", "VERDADERO", "WAAR", "1", "ИСТИНА"))
    assert not any(_cell_is_true(cell) for cell in ("", "false", "FALSCH", "x", None, True))
    assert not any(_cell_is_false(cell) for cell in ("", "true", "WAHR", "x", None, False))
    (shed,) = import_objects_csv(_SHEET_HEAD + "Shed,WAHR,,Check,time_based,30,,,,,\n")
    assert shed["object"]["remind_on_site"] is True
    (other,) = import_objects_csv(_SHEET_HEAD + "Shed,FALSCH,,Check,time_based,30,,,,,\n")
    assert other["object"]["remind_on_site"] is False


def test_d10_3_a_date_that_reads_one_way_only_is_read() -> None:
    assert _sheet_date("01.12.2026") == "2026-12-01"
    assert _sheet_date("1.2.2026") == "2026-02-01"
    assert _sheet_date("01. 12. 2026") == "2026-12-01"
    assert _sheet_date("2026/12/01") == "2026-12-01"
    assert _sheet_date("2026. 12. 01.") == "2026-12-01"
    assert _sheet_date("2026-12-01") == "2026-12-01", "ISO passes through"
    assert _sheet_date("12/1/2026") == "12/1/2026", "day and month with slashes: not told apart by looking"
    assert _sheet_date("31.02.2026") == "31.02.2026", "no such day"
    assert _sheet_date("soon") == "soon" and _sheet_date("") == "" and _sheet_date(None) is None


def test_d10_3_a_pause_keeps_its_end_and_the_dates_arrive() -> None:
    row = "Boiler,,01.03.2020,Service,time_based,365,01.10.2026,,,2026-11-20T08:00:00+00:00,01.12.2026\n"
    (boiler,) = import_objects_csv(_SHEET_HEAD + row)
    (service,) = boiler["tasks"].values()
    assert service["paused_until"] == "2026-12-01"
    assert service["paused_at"] == "2026-11-20T08:00:00+00:00"
    assert "2026-10-01" in str(service), "last performed arrived"
    assert boiler["object"]["installation_date"] == "2020-03-01"
    assert boiler.get("warnings", []) == []


def test_d10_3_what_cannot_be_read_is_named() -> None:
    row = "Boiler,,,Service,time_based,365,,,12/1/2026,2026-11-20T08:00:00+00:00,12/1/2026\n"
    (boiler,) = import_objects_csv(_SHEET_HEAD + row)
    (service,) = boiler["tasks"].values()
    assert "paused_until" not in service and service["paused_at"], "the pause stays, without an end"
    assert "Service: the end of the pause '12/1/2026' is not a date — the pause has no end" in boiler["warnings"]
    assert "Service: due date '12/1/2026' is not a date — dropped" in boiler["warnings"]


# ─── found on the way: the calendar in a language with a region ─────────────


@pytest.mark.parametrize("language", ["pt-BR", "zh-Hant", "de"])
async def test_the_calendar_is_set_up_in_a_language_with_a_region(hass: HomeAssistant, language: str) -> None:
    """The day names are read from babel, which wants ``pt_BR`` and
    ``zh_Hant``: handed our table keys ``pt-br`` and ``zh-hant`` it raised,
    and the calendar platform's setup went with it."""
    from homeassistant.helpers import entity_registry as er

    from custom_components.maintenance_supporter import calendar as cal

    cal._DAY_NAMES_CACHE.clear()
    hass.config.language = language
    g = make_global_entry(hass)
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(task_id=TASK_ID_1, name="Bins")})
    await setup_integration(hass, g, obj)
    calendars = [e for e in er.async_get(hass).entities.values() if e.domain == "calendar" and e.platform == DOMAIN]
    assert len(calendars) == 1
    assert hass.states.get(calendars[0].entity_id) is not None


@pytest.mark.parametrize(("lang", "monday"), [("pt-br", "seg."), ("zh-hant", "週一"), ("de", "Mo."), ("xx-yy", "Mon")])
def test_day_names_in_our_language_keys(lang: str, monday: str) -> None:
    from custom_components.maintenance_supporter import calendar as cal

    cal._DAY_NAMES_CACHE.clear()
    assert cal._day_names("abbreviated", lang)[0] == monday, "a language babel does not know reads English"
