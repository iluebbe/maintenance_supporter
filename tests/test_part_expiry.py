"""Shelf life and expiry dates of spare parts (discussion #292).

"Maybe I bought a part that has an expiration date. There should be an
option to add an expiration date to a part and the inventory is updated.
You could have two identical parts with different expiration dates."

The stock stays one number. Beside it the Store keeps the part of it that
has a date (``batches``); what is left has none.

- A purchase dates what it brings in: the date on the package, or the day
  it was bought plus the part's ``shelf_life_days``.
- Use takes what expires first, at the one place every stock write passes
  (``storage.set_part_stock``): nobody says which box was opened.
- The morning pass takes what is past its date off the stock, so the low
  mark and the buy reminder follow, and announces once what reaches its
  date within two weeks.
- The dates travel with the stock: export and import, a part moved to
  another object, an undo.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from unittest.mock import AsyncMock

import pytest
from freezegun import freeze_time
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.maintenance_supporter.const import (
    CONF_PARTS,
    CONF_QUIET_HOURS_ENABLED,
    DOMAIN,
    EVENT_PART_EXPIRED,
    EVENT_PART_EXPIRING,
    EVENT_PART_STOCK_LOW,
    EVENT_PART_STOCK_OUT,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.daily_jobs import async_check_part_expiry_and_notify
from custom_components.maintenance_supporter.helpers import voice_undo
from custom_components.maintenance_supporter.helpers.parts import (
    MAX_PART_BATCHES,
    PART_EXPIRY_WARNING_DAYS,
    PartValidationError,
    batch_expiry,
    clean_batches,
    expired_quantity,
    next_expiry,
    normalize_part,
    part_quantity_text,
    portable_stock,
    short_for_tasks,
    take_from_batches,
    usable_on,
    valid_expiry,
)
from custom_components.maintenance_supporter.helpers.shared_parts import async_move_part
from custom_components.maintenance_supporter.parts_runtime import (
    async_change_part_stock,
    async_check_part_expiry,
    async_part_purchase,
    async_part_use,
)
from custom_components.maintenance_supporter.storage import MaintenanceStore
from custom_components.maintenance_supporter.websocket.objects import ws_get_objects
from custom_components.maintenance_supporter.websocket.parts import ws_part_purchase, ws_parts_overview, ws_update_part

from .conftest import (
    TASK_ID_1,
    assert_ws_error,
    assert_ws_success,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_ws_connection,
    setup_integration,
)

MARCH, JUNE, NOVEMBER = "2027-03-01", "2027-06-30", "2027-11-15"


def B(quantity: float, expires: str, **more: Any) -> dict[str, Any]:
    return {"quantity": quantity, "expires": expires, **more}


# ─── the batches themselves ────────────────────────────────────────────────


def test_batches_are_kept_one_per_day_the_earliest_first() -> None:
    raw = [B(2, JUNE), B(1, MARCH), B(1.5, JUNE), {"quantity": 0, "expires": MARCH}, B(1, "soon"), "junk", B(True, MARCH)]
    assert clean_batches(raw, 10) == [B(1, MARCH), B(3.5, JUNE)]
    assert clean_batches(None, 10) == [] and clean_batches(raw, None) == [] and clean_batches(raw, 0) == []


def test_the_batches_never_hold_more_than_the_stock() -> None:
    """What is missing was used, and use takes the earliest first."""
    assert clean_batches([B(2, MARCH), B(3, JUNE)], 4) == [B(1, MARCH), B(3, JUNE)]
    assert clean_batches([B(2, MARCH), B(3, JUNE)], 3) == [B(3, JUNE)]
    assert clean_batches([B(2, MARCH), B(3, JUNE)], 1) == [B(1, JUNE)]


def test_a_date_that_was_announced_stays_announced() -> None:
    assert clean_batches([B(1, MARCH, warned=True), B(2, MARCH)], 5) == [B(3, MARCH, warned=True)]


def test_use_takes_what_expires_first() -> None:
    batches = [B(2, MARCH), B(3, JUNE)]
    assert take_from_batches(batches, 1) == [B(1, MARCH), B(3, JUNE)]
    assert take_from_batches(batches, 2) == [B(3, JUNE)]
    assert take_from_batches(batches, 2.5) == [B(2.5, JUNE)]
    assert take_from_batches(batches, 9) == []
    assert take_from_batches(batches, 0) == batches and take_from_batches(batches, -1) == batches


def test_when_a_purchase_expires() -> None:
    bought = date(2026, 11, 28)
    assert batch_expiry({"shelf_life_days": 365}, bought) == date(2027, 11, 28)
    # the date on the package beats the rule of thumb
    assert batch_expiry({"shelf_life_days": 365}, bought, date(2027, 3, 1)) == date(2027, 3, 1)
    assert batch_expiry({}, bought, date(2027, 3, 1)) == date(2027, 3, 1)
    assert batch_expiry({}, bought) is None, "a filter does not go off"
    # charged, sharpened and used again: no such date
    assert batch_expiry({"reuse": "charge", "shelf_life_days": 365}, bought, date(2027, 3, 1)) is None


def test_the_date_on_the_package_is_the_last_good_day() -> None:
    batches = [B(2, MARCH), B(3, JUNE)]
    assert expired_quantity(batches, date(2027, 3, 1)) == 0
    assert expired_quantity(batches, date(2027, 3, 2)) == 2
    assert expired_quantity(batches, date(2027, 7, 1)) == 5
    assert next_expiry(batches) == MARCH and next_expiry([]) is None
    # five on the shelf, of them two only good until March
    assert usable_on(5, batches, date(2027, 3, 1)) == 5
    assert usable_on(5, batches, date(2027, 4, 1)) == 3
    assert usable_on(None, batches, date(2027, 4, 1)) is None


def test_a_purchase_may_not_expire_before_it_was_bought() -> None:
    bought = date(2026, 11, 28)
    assert valid_expiry(bought, bought) and valid_expiry(date(2031, 1, 1), bought)
    assert not valid_expiry(bought - timedelta(days=1), bought)
    assert not valid_expiry(date(9999, 12, 31), bought)


def test_the_shelf_life_of_a_part() -> None:
    assert normalize_part({"name": "Wipes", "shelf_life_days": "730"})["shelf_life_days"] == 730
    for none in (None, "", 0):
        assert normalize_part({"name": "Filter", "shelf_life_days": none})["shelf_life_days"] is None
    assert normalize_part({"name": "Filter"})["shelf_life_days"] is None
    for bad in (-1, 40_000, "long"):
        with pytest.raises(PartValidationError):
            normalize_part({"name": "Wipes", "shelf_life_days": bad})


def test_an_amount_as_a_notification_says_it() -> None:
    assert part_quantity_text(2, "pcs") == "2 pcs"
    assert part_quantity_text(0.5, "l") == "0.5 l"
    assert part_quantity_text(3.0, None) == "3×"


def test_a_backup_row_carries_the_dates() -> None:
    assert portable_stock({}, {"stock": 5, "batches": [B(2, MARCH), B(3, JUNE)]}) == {"stock": 5, "batches": [B(2, MARCH), B(3, JUNE)]}
    # a file that dates more than it counts: the earliest give way, as in use
    assert portable_stock({}, {"stock": 5, "batches": [B(2, MARCH), B(9, JUNE)]}) == {"stock": 5, "batches": [B(5, JUNE)]}
    assert portable_stock({}, {"stock": 5, "batches": []}) == {"stock": 5}
    assert portable_stock({}, {"stock": 5}) == {"stock": 5}


# ─── "about to expire right before I need it" ──────────────────────────────


def _task(tid: str, due: str | None, quantity: float = 1, **more: Any) -> dict[str, Any]:
    return {"id": tid, "name": f"Task {tid}", "next_due": due, "enabled": True, "consumes_parts": [{"part_id": "epoxy", "quantity": quantity}], **more}


def test_a_part_that_will_have_expired_when_a_task_needs_it() -> None:
    batches = [B(1, MARCH)]  # the one tube is good until 1 March
    assert short_for_tasks("epoxy", 1, batches, [_task("a", "2027-02-20")]) == [], "still good then"
    assert short_for_tasks("epoxy", 1, batches, [_task("a", MARCH)]) == [], "its date is its last good day"
    assert short_for_tasks("epoxy", 1, batches, [_task("a", "2027-03-20")]) == [
        {"task_id": "a", "task_name": "Task a", "due": "2027-03-20", "needed": 1, "usable": 0}
    ]


def test_only_what_the_dates_cause_is_named() -> None:
    batches = [B(2, MARCH), B(3, JUNE)]
    late = "2027-04-10"
    # four needed, three good in April: short
    assert [r["usable"] for r in short_for_tasks("epoxy", 5, batches, [_task("a", late, 4)])] == [3]
    # three needed: enough
    assert short_for_tasks("epoxy", 5, batches, [_task("a", late, 3)]) == []
    # six needed and five there: short today already, that is the low mark's business
    assert short_for_tasks("epoxy", 5, batches, [_task("a", late, 6)]) == []
    # stock without dates, a part that is not counted, another part's task
    assert short_for_tasks("epoxy", 5, [], [_task("a", "2099-01-01", 4)]) == []
    assert short_for_tasks("epoxy", None, batches, [_task("a", late, 4)]) == []
    assert short_for_tasks("glue", 5, batches, [_task("a", late, 4)]) == []


def test_tasks_that_do_not_count_and_the_order_of_those_that_do() -> None:
    batches = [B(2, MARCH)]
    tasks = [
        _task("late", "2027-06-01"),
        _task("early", "2027-03-05", 2),
        _task("archived", "2027-04-01", archived=True),
        _task("off", "2027-04-01", enabled=False),
        _task("sensor", None),
        {"id": "pooled", "name": "Other object's pool", "next_due": "2027-04-01", "consumes_parts": [{"part_id": "epoxy", "quantity": 1, "entry_id": "other"}]},
    ]
    assert [r["task_id"] for r in short_for_tasks("epoxy", 2, batches, tasks)] == ["early", "late"]


async def test_the_objects_parts_name_the_task_they_will_be_short_for(hass: HomeAssistant) -> None:
    with freeze_time("2026-11-28 10:00:00"):
        g = make_global_entry(hass)
        # the kit is checked every 30 days, the next time on 20 December
        entry = _kit(hass, uid="kit_short", last_performed="2026-11-20")
        await setup_integration(hass, g, entry)
        await async_part_purchase(hass, entry, "wipes", quantity=1, expires=date(2026, 12, 5))
        await hass.async_block_till_done()
        entry = hass.config_entries.async_get_entry(entry.entry_id)
        conn = make_ws_connection()
        await call_ws_handler(ws_get_objects, hass, conn, {"id": 1, "type": "maintenance_supporter/objects"})
        obj = next(o for o in assert_ws_success(conn)["objects"] if o["entry_id"] == entry.entry_id)
    wipes = next(p for p in obj["parts"] if p["id"] == "wipes")
    (short,) = wipes["short_for"]
    assert (short["task_id"], short["due"], short["needed"], short["usable"]) == (TASK_ID_1, "2026-12-20", 1, 0)
    assert next(p for p in obj["parts"] if p["id"] == "gloves")["short_for"] == []


def test_the_panel_warns_as_many_days_ahead_as_the_morning_pass() -> None:
    import re
    from pathlib import Path

    src = (Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter" / "frontend-src" / "helpers" / "part-expiry.ts").read_text(encoding="utf-8")
    found = re.search(r"export const PART_EXPIRY_WARNING_DAYS = (\d+);", src)
    assert found and int(found.group(1)) == PART_EXPIRY_WARNING_DAYS, "part-expiry.ts PART_EXPIRY_WARNING_DAYS drifted from helpers/parts.py"


# ─── the Store: every stock write keeps the two in step ────────────────────


def _store(hass: HomeAssistant, stock: float, batches: list[dict[str, Any]]) -> MaintenanceStore:
    store = MaintenanceStore(hass, "entry")
    store.set_part_stock("wipes", stock)
    store.set_part_batches("wipes", batches)
    return store


async def test_the_store_takes_use_from_the_earliest_date(hass: HomeAssistant) -> None:
    store = _store(hass, 6, [B(2, MARCH), B(3, JUNE)])  # one of the six has no date
    assert store.get_part_batches("wipes") == [B(2, MARCH), B(3, JUNE)]
    store.set_part_stock("wipes", 5)
    assert store.get_part_batches("wipes") == [B(1, MARCH), B(3, JUNE)]
    store.set_part_stock("wipes", 2)
    assert store.get_part_batches("wipes") == [B(1, JUNE)], "the dated ones go before the one without a date"
    store.set_part_stock("wipes", 0)
    assert store.get_part_batches("wipes") == []


async def test_what_comes_in_has_no_date_until_a_purchase_names_one(hass: HomeAssistant) -> None:
    store = _store(hass, 2, [B(2, MARCH)])
    store.set_part_stock("wipes", 5)
    assert store.get_part_batches("wipes") == [B(2, MARCH)]
    store.add_part_batch("wipes", 3, JUNE)
    assert store.get_part_batches("wipes") == [B(2, MARCH), B(3, JUNE)]
    # the same date again is one batch
    store.set_part_stock("wipes", 6)
    store.add_part_batch("wipes", 1, JUNE)
    assert store.get_part_batches("wipes") == [B(2, MARCH), B(4, JUNE)]


async def test_a_part_that_is_no_longer_counted_has_no_dates(hass: HomeAssistant) -> None:
    store = _store(hass, 2, [B(2, MARCH)])
    store.set_part_stock("wipes", None)
    assert store.get_part_stock("wipes") is None and store.get_part_batches("wipes") == []
    store.set_part_batches("wipes", [B(2, MARCH)])
    assert store.get_part_batches("wipes") == [], "nothing to date"


async def test_the_store_holds_a_limited_number_of_dates(hass: HomeAssistant) -> None:
    days = [(date(2027, 1, 1) + timedelta(days=i)).isoformat() for i in range(MAX_PART_BATCHES + 5)]
    store = _store(hass, 1000, [B(1, day) for day in days])
    kept = store.get_part_batches("wipes")
    assert len(kept) == MAX_PART_BATCHES and kept[-1]["expires"] == days[-1]


# ─── a household with a first-aid kit ──────────────────────────────────────

WIPES = {"id": "wipes", "name": "Antiseptic wipes", "unit": "pcs", "reorder_threshold": 2, "shelf_life_days": 730}
GLOVES = {"id": "gloves", "name": "Gloves"}


def _kit(hass: HomeAssistant, *, uid: str = "kit", last_performed: str = "2026-06-01", **wipes: Any) -> MockConfigEntry:
    task = build_task_data(name="Check the first-aid kit", last_performed=last_performed, interval_days=30)
    task["consumes_parts"] = [{"part_id": "wipes", "quantity": 1}]
    data = build_object_entry_data(object_data=build_object_data(name="First-aid kit"), tasks={TASK_ID_1: task})
    data[CONF_PARTS] = {"wipes": normalize_part({**WIPES, **wipes}), "gloves": normalize_part(GLOVES)}
    entry = MockConfigEntry(version=1, minor_version=1, domain=DOMAIN, title="First-aid kit", data=data, source="user", unique_id=f"maintenance_supporter_{uid}")
    entry.add_to_hass(hass)
    return entry


async def _setup(hass: HomeAssistant, **options: Any) -> MockConfigEntry:
    g = make_global_entry(hass, notifications_enabled=True, notify_service="notify.test", extra_data={CONF_QUIET_HOURS_ENABLED: False, **options})
    entry = _kit(hass)
    await setup_integration(hass, g, entry)
    return entry


def _state(hass: HomeAssistant, entry: MockConfigEntry, part_id: str = "wipes") -> tuple[float | None, list[dict[str, Any]]]:
    store = hass.config_entries.async_get_entry(entry.entry_id).runtime_data.store
    return store.get_part_stock(part_id), store.get_part_batches(part_id)


@freeze_time("2026-11-28 10:00:00")
async def test_a_purchase_is_dated_by_the_parts_shelf_life(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_part_purchase(hass, entry, "wipes", quantity=4)
    await hass.async_block_till_done()
    assert _state(hass, entry) == (4, [B(4, "2028-11-27")]), "two years from the day it was bought"


@freeze_time("2026-11-28 10:00:00")
async def test_a_receipt_from_last_week_counts_from_that_day(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_part_purchase(hass, entry, "wipes", quantity=1, day=date(2026, 11, 21))
    await hass.async_block_till_done()
    assert _state(hass, entry)[1] == [B(1, "2028-11-20")]


@freeze_time("2026-11-28 10:00:00")
async def test_the_date_on_the_package_beats_the_shelf_life(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_part_purchase(hass, entry, "wipes", quantity=2, expires=date(2027, 3, 1))
    await hass.async_block_till_done()
    await async_part_purchase(hass, entry, "wipes", quantity=3, expires=date(2027, 6, 30))
    await hass.async_block_till_done()
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)]), "two identical parts with different dates"


@freeze_time("2026-11-28 10:00:00")
async def test_a_part_without_a_shelf_life_gets_no_date_unless_one_is_named(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    hass.config_entries.async_get_entry(entry.entry_id).runtime_data.store.set_part_stock("gloves", 0)
    await async_part_purchase(hass, entry, "gloves", quantity=10)
    await hass.async_block_till_done()
    assert _state(hass, entry, "gloves") == (10, [])
    await async_part_purchase(hass, entry, "gloves", quantity=5, expires=date(2029, 1, 31))
    await hass.async_block_till_done()
    assert _state(hass, entry, "gloves") == (15, [B(5, "2029-01-31")])


@freeze_time("2026-11-28 10:00:00")
async def test_a_task_uses_the_one_that_expires_first(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_part_purchase(hass, entry, "wipes", quantity=3, expires=date(2027, 6, 30))
    await async_part_purchase(hass, entry, "wipes", quantity=2, expires=date(2027, 3, 1))
    await hass.async_block_till_done()
    entry = hass.config_entries.async_get_entry(entry.entry_id)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, source="panel")
    await hass.async_block_till_done()
    assert _state(hass, entry) == (4, [B(1, MARCH), B(3, JUNE)])
    # and so does a use outside a task
    await async_part_use(hass, entry, "wipes", quantity=2)
    await hass.async_block_till_done()
    assert _state(hass, entry) == (2, [B(2, JUNE)])


@freeze_time("2026-11-28 10:00:00")
async def test_undo_puts_the_dates_back(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_part_purchase(hass, entry, "wipes", quantity=2, expires=date(2027, 3, 1))
    await async_part_purchase(hass, entry, "wipes", quantity=3, expires=date(2027, 6, 30))
    await hass.async_block_till_done()
    entry = hass.config_entries.async_get_entry(entry.entry_id)
    before = voice_undo.capture(hass, entry.entry_id, TASK_ID_1)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, source="panel")
    await hass.async_block_till_done()
    assert _state(hass, entry) == (4, [B(1, MARCH), B(3, JUNE)])
    assert voice_undo.remember_as(hass, voice_undo.user_actor("u1"), "completed", before, task="Check", object="Kit")
    record = voice_undo.peek_as(hass, voice_undo.user_actor("u1"))
    assert record is not None
    await voice_undo.async_restore(hass, record)
    await hass.async_block_till_done()
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)]), "the one given back is the March one again"


# ─── the morning pass ──────────────────────────────────────────────────────


async def _stocked(hass: HomeAssistant, **options: Any) -> MockConfigEntry:
    """Five wipes: two good until 1 March 2027, three until 30 June."""
    entry = await _setup(hass, **options)
    with freeze_time("2026-11-28 10:00:00"):
        await async_part_purchase(hass, entry, "wipes", quantity=2, expires=date(2027, 3, 1))
        await async_part_purchase(hass, entry, "wipes", quantity=3, expires=date(2027, 6, 30))
        await hass.async_block_till_done()
    return hass.config_entries.async_get_entry(entry.entry_id)


def _expiry_messages(notify: AsyncMock) -> list[dict[str, Any]]:
    """The household's service also gets the reminders of the kit's task."""
    return [call.args[0].data for call in notify.call_args_list if call.args[0].data.get("title") == "Parts expiring"]


async def test_nothing_happens_while_everything_keeps(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    assert await async_check_part_expiry(hass, [entry], today=date(2027, 2, 1)) == ([], [])
    assert _state(hass, entry) == (5, [B(2, MARCH), B(3, JUNE)])


async def test_two_weeks_before_its_date_a_batch_is_announced_once(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    soon = async_capture_events(hass, EVENT_PART_EXPIRING)
    day = date(2027, 3, 1) - timedelta(days=PART_EXPIRY_WARNING_DAYS)
    expiring, expired = await async_check_part_expiry(hass, [entry], today=day)
    await hass.async_block_till_done()
    assert expired == []
    (row,) = expiring
    assert (row["part_name"], row["object_name"], row["quantity"], row["expires"], row["unit"]) == ("Antiseptic wipes", "First-aid kit", 2, MARCH, "pcs")
    assert len(soon) == 1 and soon[0].data["expires"] == MARCH and soon[0].data["stock"] == 5
    assert _state(hass, entry) == (5, [B(2, MARCH, warned=True), B(3, JUNE)]), "nothing left the stock yet"
    # the next mornings say nothing more about it
    assert await async_check_part_expiry(hass, [entry], today=day + timedelta(days=1)) == ([], [])
    assert await async_check_part_expiry(hass, [entry], today=date(2027, 3, 1)) == ([], []), "its date is its last good day"


async def test_past_its_date_a_batch_leaves_the_stock_and_the_reminder_follows(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    gone = async_capture_events(hass, EVENT_PART_EXPIRED)
    out = async_capture_events(hass, EVENT_PART_STOCK_OUT)
    with freeze_time("2027-07-01 08:00:00"):
        expiring, expired = await async_check_part_expiry(hass, [entry], today=date(2027, 7, 1))
        await hass.async_block_till_done()
    assert [(r["quantity"], r["expires"]) for r in expired] == [(2, MARCH), (3, JUNE)]
    assert expiring == []
    assert _state(hass, entry) == (0, [])
    assert len(gone) == 2 and gone[-1].data["stock"] == 0
    assert len(out) == 1, "the shelf is empty: the usual edge, so the buy reminder is planned"


async def test_only_what_is_past_its_date_leaves(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    low = async_capture_events(hass, EVENT_PART_STOCK_LOW)
    _expiring, expired = await async_check_part_expiry(hass, [entry], today=date(2027, 3, 2))
    await hass.async_block_till_done()
    assert [(r["quantity"], r["expires"]) for r in expired] == [(2, MARCH)]
    assert _state(hass, entry) == (3, [B(3, JUNE)])
    assert low == [], "three are above the reorder mark of two"


async def test_stock_without_a_date_never_expires(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    await async_change_part_stock(hass, entry, "wipes", absolute=5)
    assert await async_check_part_expiry(hass, [entry], today=date(2099, 1, 1)) == ([], [])
    assert _state(hass, entry) == (5, [])


async def test_the_morning_pass_tells_the_household(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    notify = AsyncMock()
    hass.services.async_register("notify", "test", notify)
    events = async_capture_events(hass, "maintenance_supporter_notification")
    with freeze_time("2027-03-02 08:00:00"):
        await async_check_part_expiry_and_notify(hass)
        await hass.async_block_till_done()
    assert _state(hass, entry) == (3, [B(3, JUNE)])
    (payload,) = _expiry_messages(notify)
    assert payload["message"] == "Expired and taken off the stock: 2 pcs Antiseptic wipes (First-aid kit)"
    (event,) = events
    assert (event.data["kind"], event.data["category"]) == ("part_expiry", "alert")
    assert event.data["expired"] == ["2 pcs Antiseptic wipes (First-aid kit)"] and event.data["expiring"] == [] and event.data["days"] == PART_EXPIRY_WARNING_DAYS
    # the next morning: nothing new, nothing sent
    with freeze_time("2027-03-03 08:00:00"):
        await async_check_part_expiry_and_notify(hass)
        await hass.async_block_till_done()
    assert len(_expiry_messages(notify)) == 1


async def test_one_message_names_what_is_gone_and_what_goes_soon(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    notify = AsyncMock()
    hass.services.async_register("notify", "test", notify)
    with freeze_time("2027-06-20 08:00:00"):
        await async_check_part_expiry_and_notify(hass)
        await hass.async_block_till_done()
    (payload,) = _expiry_messages(notify)
    assert payload["message"] == (
        "Expired and taken off the stock: 2 pcs Antiseptic wipes (First-aid kit)\n"
        f"Expiring within {PART_EXPIRY_WARNING_DAYS} days: 3 pcs Antiseptic wipes (First-aid kit)"
    )
    assert _state(hass, entry) == (3, [B(3, JUNE, warned=True)])


async def test_expired_stock_leaves_with_notifications_off_too(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, notifications_enabled=False)
    entry = _kit(hass, uid="kit_quiet")
    await setup_integration(hass, g, entry)
    with freeze_time("2026-11-28 10:00:00"):
        await async_part_purchase(hass, entry, "wipes", quantity=2, expires=date(2027, 3, 1))
        await hass.async_block_till_done()
    assert hass.data[DOMAIN].get(NOTIFICATION_MANAGER_KEY) is not None
    with freeze_time("2027-03-02 08:00:00"):
        await async_check_part_expiry_and_notify(hass)
        await hass.async_block_till_done()
    assert _state(hass, entry) == (0, [])


# ─── the dates travel with the stock ───────────────────────────────────────


async def test_a_part_moved_to_another_object_keeps_its_dates(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    data = build_object_entry_data(object_data=build_object_data(name="Car"), tasks={})
    car = MockConfigEntry(version=1, minor_version=1, domain=DOMAIN, title="Car", data=data, source="user", unique_id="maintenance_supporter_car_kit")
    car.add_to_hass(hass)
    assert await hass.config_entries.async_setup(car.entry_id)
    await hass.async_block_till_done()
    await async_move_part(hass, entry, car, "wipes")
    await hass.async_block_till_done()
    car = hass.config_entries.async_get_entry(car.entry_id)
    assert _state(hass, car) == (5, [B(2, MARCH), B(3, JUNE)])


# ─── what the panel sends and reads ────────────────────────────────────────


async def _purchase(hass: HomeAssistant, entry: MockConfigEntry, **fields: Any):
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/part/purchase", "entry_id": entry.entry_id, "part_id": "wipes", **fields}
    await call_ws_handler(ws_part_purchase, hass, conn, ws_part_purchase._ws_schema(msg))
    await hass.async_block_till_done()
    return conn


@freeze_time("2026-11-28 10:00:00")
async def test_bought_takes_the_date_on_the_package(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    assert_ws_success(await _purchase(hass, entry, quantity=2, expires=MARCH))
    assert _state(hass, entry) == (2, [B(2, MARCH)])


@freeze_time("2026-11-28 10:00:00")
@pytest.mark.parametrize("expires", ["2026-11-27", "9999-12-31", "March"])
async def test_bought_refuses_a_date_that_cannot_be(hass: HomeAssistant, expires: str) -> None:
    entry = await _setup(hass)
    assert_ws_error(await _purchase(hass, entry, quantity=2, expires=expires), "invalid_date")
    assert _state(hass, entry) == (None, []), "nothing was booked"


@freeze_time("2026-11-28 10:00:00")
async def test_the_panel_reads_the_dates_with_the_stock(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    conn = make_ws_connection()
    await call_ws_handler(ws_parts_overview, hass, conn, {"id": 1, "type": "maintenance_supporter/parts/overview"})
    row = next(r for r in assert_ws_success(conn)["parts"] if r["part_id"] == "wipes")
    assert (row["stock"], row["batches"], row["shelf_life_days"]) == (5, [B(2, MARCH), B(3, JUNE)], 730)
    conn = make_ws_connection()
    await call_ws_handler(ws_get_objects, hass, conn, {"id": 1, "type": "maintenance_supporter/objects"})
    obj = next(o for o in assert_ws_success(conn)["objects"] if o["entry_id"] == entry.entry_id)
    part = next(p for p in obj["parts"] if p["id"] == "wipes")
    assert part["batches"] == [B(2, MARCH), B(3, JUNE)]
    gloves = next(p for p in obj["parts"] if p["id"] == "gloves")
    assert gloves["batches"] == []


async def test_the_part_form_sets_the_shelf_life(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/part/update", "entry_id": entry.entry_id, "part_id": "gloves", "name": "Gloves", "shelf_life_days": 1825}
    await call_ws_handler(ws_update_part, hass, conn, ws_update_part._ws_schema(msg))
    await hass.async_block_till_done()
    assert_ws_success(conn)
    assert hass.config_entries.async_get_entry(entry.entry_id).data[CONF_PARTS]["gloves"]["shelf_life_days"] == 1825


@freeze_time("2026-11-28 10:00:00")
async def test_the_stock_sensor_says_the_next_date(hass: HomeAssistant) -> None:
    entry = await _stocked(hass)
    states = [s for s in hass.states.async_all("sensor") if s.attributes.get("part_name") == "Antiseptic wipes"]
    (state,) = states
    assert (state.state, state.attributes["next_expiry"], state.attributes["next_expiry_quantity"]) == ("5", MARCH, 2)
    gloves = [s for s in hass.states.async_all("sensor") if s.attributes.get("part_name") == "Gloves"]
    assert all("next_expiry" not in s.attributes for s in gloves)
    assert entry is not None
