"""Random walks through a household: whatever is done, in whatever order,
the data stays sound.

The other tests each tell one story. This one does what a household does
over a year, in no order anyone planned: complete, skip, postpone, pause,
resume, reset, restock, use, order, cancel, with hours or days in between.
After every step the same rules are checked, and a step that went through
has the result its action promises.

The walks are seeded, so a failure names its seed and step and runs again
the same way. A refusal (already paused, postponed into the past, no open
order) is an ordinary outcome and changes nothing.

The rules:

* every task has a result with a known status; a paused task or object
  reads ``paused``;
* a stock is never negative and never not a number; the dated part of a
  stock is never more than the stock;
* a task's history only grows, and every entry has a type and a moment;
* what is stored can be written to disk (JSON);
* nothing that was refused changed anything.
"""

from __future__ import annotations

import json
import math
import random
from datetime import datetime, timedelta
from typing import Any

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.maintenance_supporter.const import (
    CONF_OBJECT,
    CONF_PARTS,
    CONF_TASKS,
    HistoryEntryType,
    MaintenanceStatus,
)
from custom_components.maintenance_supporter.domain import objects as domain_objects
from custom_components.maintenance_supporter.domain import tasks as domain_tasks
from custom_components.maintenance_supporter.helpers.aggregate import task_results_of
from custom_components.maintenance_supporter.helpers.parts import normalize_part
from custom_components.maintenance_supporter.parts_runtime import (
    async_change_part_stock,
    async_part_order,
    async_part_order_cancel,
    async_part_use,
)

from .conftest import build_object_data, build_task_data, make_global_entry, make_object_entry, setup_integration

WEEKLY, MONTHLY = "weekly", "monthly"
INTERVALS = {WEEKLY: 7, MONTHLY: 30}
OIL = "oil"
STEPS = 30
STATUSES = {str(status) for status in MaintenanceStatus}
ENTRY_TYPES = {str(kind) for kind in HistoryEntryType}


async def _household(hass: HomeAssistant) -> MockConfigEntry:
    g = make_global_entry(hass)
    start = (dt_util.now().date() - timedelta(days=3)).isoformat()
    tasks = {
        task_id: build_task_data(task_id=task_id, name=f"The {task_id} job", interval_days=days, warning_days=2, last_performed=start, object_id="shed")
        for task_id, days in INTERVALS.items()
    }
    part = normalize_part({"id": OIL, "name": "Oil", "unit": "l", "reorder_threshold": 1, "restock_quantity": 2})
    entry = make_object_entry(
        hass, tasks=tasks, name="Shed", uid="shed", object_data=build_object_data(name="Shed", object_id="shed"), extra_data={CONF_PARTS: {OIL: part}}
    )
    await setup_integration(hass, g, entry)
    entry.runtime_data.store.set_part_stock(OIL, 4)
    await entry.runtime_data.store.async_save()
    return entry


def _live(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None and getattr(live, "runtime_data", None) is not None, "the object is loaded"
    return live


def _snapshot(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    """Everything a step could change, as one comparable text."""
    live = _live(hass, entry)
    store = live.runtime_data.store
    return json.dumps(
        {
            "object": {k: v for k, v in live.data[CONF_OBJECT].items() if k.startswith("paused")},
            "tasks": {tid: {k: v for k, v in task.items() if k.startswith("paused")} for tid, task in live.data[CONF_TASKS].items()},
            "store": {tid: store.get_task_state(tid) for tid in INTERVALS},
            "stock": store.get_part_stock(OIL),
            "order": store.get_part_order(OIL),
        },
        sort_keys=True,
        default=str,
    )


def _check_rules(hass: HomeAssistant, entry: MockConfigEntry, histories: dict[str, int], where: str) -> None:
    live = _live(hass, entry)
    store = live.runtime_data.store
    results = task_results_of(live)
    object_paused = live.data[CONF_OBJECT].get("paused_at") is not None

    for task_id in INTERVALS:
        assert task_id in results, f"{where}: {task_id} has no result"
        status = str(results[task_id].status)
        assert status in STATUSES, f"{where}: {task_id} reads {status!r}"
        paused = object_paused or live.data[CONF_TASKS][task_id].get("paused_at") is not None
        assert (status == "paused") is paused, f"{where}: {task_id} reads {status!r}, paused is {paused}"
        if paused:
            # Frozen, not only named so: no due date is worked out for it.
            frozen = results[task_id]
            assert frozen.paused and frozen.days_until_due is None and frozen.next_due is None, f"{where}: {task_id} is paused and still evaluated"

        history = store.get_task_state(task_id).get("history") or []
        assert len(history) >= histories.get(task_id, 0), f"{where}: {task_id} lost history"
        histories[task_id] = len(history)
        for item in history:
            assert item.get("type") in ENTRY_TYPES, f"{where}: {item}"
            datetime.fromisoformat(str(item["timestamp"]))

    stock = store.get_part_stock(OIL)
    assert stock is not None and math.isfinite(stock) and stock >= 0, f"{where}: stock {stock}"
    # What is STORED: reading the batches fits them to the stock, so a
    # writer that left them behind would not show there.
    dated = sum(float(batch["quantity"]) for batch in store._data["parts"][OIL].get("batches") or [])
    assert dated <= stock + 1e-9, f"{where}: {dated} dated of {stock}"
    assert sum(float(batch["quantity"]) for batch in store.get_part_batches(OIL)) == pytest.approx(dated)
    order = store.get_part_order(OIL)
    assert order is None or (math.isfinite(order["quantity"]) and order["quantity"] > 0), f"{where}: {order}"

    json.dumps(store._data)  # what is stored can be written to disk


async def _step(hass: HomeAssistant, entry: MockConfigEntry, rng: random.Random) -> tuple[str, bool]:
    """One random action. Returns its name and whether it went through; a
    step that went through is checked against what its action promises."""
    live = _live(hass, entry)
    coordinator = live.runtime_data.coordinator
    today = dt_util.now().date()
    task_id = rng.choice(list(INTERVALS))
    action = rng.choice(
        ["complete", "complete", "skip", "postpone", "postpone_bad", "reset", "pause_task", "resume_task", "pause_object", "resume_object",
         "restock", "use", "set_stock", "order", "cancel_order", "delivery"]
    )
    try:
        if action == "complete":
            await coordinator.complete_maintenance(task_id, notes=f"walk {rng.randint(0, 999)}")
        elif action == "skip":
            await coordinator.skip_maintenance(task_id, reason="walk")
        elif action == "postpone":
            day = today + timedelta(days=rng.randint(0, 20))
            await coordinator.async_postpone_task(task_id, day)
            await hass.async_block_till_done()
            assert task_results_of(_live(hass, entry))[task_id].next_due == day.isoformat()
        elif action == "postpone_bad":
            await coordinator.async_postpone_task(task_id, today - timedelta(days=rng.randint(1, 9)))
            raise AssertionError("a postponement into the past went through")
        elif action == "reset":
            day = today - timedelta(days=rng.randint(0, 5))
            await coordinator.reset_maintenance(task_id, date=day)
            assert live.runtime_data.store.get_task_state(task_id).get("last_performed") == day.isoformat()
        elif action == "pause_task":
            until = rng.choice([None, (today + timedelta(days=rng.randint(1, 4))).isoformat()])
            await domain_tasks.async_pause_task(hass, live, task_id, until)
        elif action == "resume_task":
            await domain_tasks.async_resume_task(hass, live, task_id)
            await hass.async_block_till_done()
            fresh = _live(hass, entry)
            if fresh.data[CONF_OBJECT].get("paused_at") is None:
                # A fresh cycle from today, not the days it was paused overdue.
                assert task_results_of(fresh)[task_id].days_until_due == INTERVALS[task_id]
        elif action == "pause_object":
            until = rng.choice([None, (today + timedelta(days=rng.randint(1, 4))).isoformat()])
            await domain_objects.async_pause_object(hass, live, until)
        elif action == "resume_object":
            await domain_objects.async_resume_object(hass, live)
        elif action == "restock":
            before = live.runtime_data.store.get_part_stock(OIL)
            delta = rng.choice([1, 2.5, -1, -100])
            after = await async_change_part_stock(hass, live, OIL, delta=delta)
            assert after == pytest.approx(max(0.0, before + delta))
        elif action == "delivery":
            # A dated purchase, booked the way a completed buy task books
            # it: the stock grows and what came in keeps until its date.
            store = live.runtime_data.store
            quantity = rng.choice([1, 2])
            store.set_part_stock(OIL, (store.get_part_stock(OIL) or 0) + quantity)
            store.add_part_batch(OIL, quantity, (today + timedelta(days=rng.randint(5, 60))).isoformat())
        elif action == "use":
            before = live.runtime_data.store.get_part_stock(OIL)
            quantity = rng.choice([None, 0.5, 3])
            await async_part_use(hass, live, OIL, quantity)
            assert live.runtime_data.store.get_part_stock(OIL) <= before
        elif action == "set_stock":
            amount = rng.choice([0, 1, 6])
            assert await async_change_part_stock(hass, live, OIL, absolute=amount) == amount
        elif action == "order":
            expected = rng.choice([None, today + timedelta(days=rng.randint(1, 6))])
            await async_part_order(hass, live, OIL, quantity=rng.choice([None, 1, 3]), expected=expected)
            assert _live(hass, entry).runtime_data.store.get_part_order(OIL) is not None
        elif action == "cancel_order":
            had = live.runtime_data.store.get_part_order(OIL) is not None
            assert await async_part_order_cancel(hass, live, OIL) is had
            assert _live(hass, entry).runtime_data.store.get_part_order(OIL) is None
    except HomeAssistantError:
        await hass.async_block_till_done()
        return action, False
    await hass.async_block_till_done()
    return action, True


@pytest.mark.parametrize("seed", range(8))
async def test_a_random_walk_keeps_the_data_sound(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seed: int) -> None:
    rng = random.Random(seed)
    entry = await _household(hass)
    histories: dict[str, int] = {}
    _check_rules(hass, entry, histories, f"seed {seed} at the start")
    done: list[str] = []
    refused = went_through = 0

    for step in range(STEPS):
        # Hours or days pass: tasks come due, a pause runs out.
        freezer.tick(timedelta(hours=rng.choice([1, 1, 5, 26, 26, 75, 200])))
        async_fire_time_changed(hass)
        await hass.async_block_till_done()
        await _live(hass, entry).runtime_data.coordinator.async_refresh_now()
        await hass.async_block_till_done()
        where = f"seed {seed} step {step} after {done[-6:]}"
        _check_rules(hass, entry, histories, where + " (time passed)")

        before = _snapshot(hass, entry)
        action, ok = await _step(hass, entry, rng)
        done.append(action if ok else f"{action}:refused")
        if ok:
            went_through += 1
        else:
            refused += 1
            assert _snapshot(hass, entry) == before, f"{where}: the refused {action} changed something"
        _check_rules(hass, entry, histories, f"{where} then {done[-1]}")

    assert went_through >= STEPS // 3, f"seed {seed}: the walk mostly ran into refusals: {done}"
    assert sum(histories.values()) > 0, "something was done"
