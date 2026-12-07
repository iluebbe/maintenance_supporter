"""Review 2026-12-06, the reviewer's follow-up on the fixes (section 7).

- B1 (H8): `update_task` with an interval alone on a one-time task that has
  a sensor rule kept the date and dropped the interval
- B2 (H4): a rotation by weekday, completed late: the push of the new cycle
  went to the next person, the old one stayed with the one who did the work
- T1 (M3): the timer at 08:00 and the catch-up after a start could each find
  the day unmarked while the other waited for the disk
- B5 (H12): a counted entity that reports no number does not report
- B6 (H3/M5): a part link's quantity that rounds to nothing
"""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_mock_service

from custom_components.maintenance_supporter import daily_jobs
from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN, NOTIFICATION_MANAGER_KEY
from custom_components.maintenance_supporter.entity.triggers.counter import CounterTrigger
from custom_components.maintenance_supporter.helpers.notification_ids import task_tag
from custom_components.maintenance_supporter.helpers.parts import link_quantity
from custom_components.maintenance_supporter.helpers.rotation_turns import BY_WEEKDAY
from custom_components.maintenance_supporter.helpers.schedule import normalize_task_storage

from .conftest import TASK_ID_1, build_task_data, make_global_entry, make_object_entry, setup_integration
from .test_bug_audit_2026_11_14 import NM_MODULE, _coordinator, _late_weekly
from .test_review_2026_12_06_a1 import _TRIGGER, _day
from .test_review_2026_12_06_a2 import ODOMETER, _delta, _mock_host

TODAY_ENTRY = MaintenanceSupporterConfigFlow.MINOR_VERSION


# ─── B1: an interval alone ends the one-time reading ───────────────────────


def test_b1_an_interval_without_a_type_makes_the_task_an_interval_task() -> None:
    """With a sensor rule the task reads as sensor-based, and `interval_days`
    alone gave it that interval before the one-time rule (H8). The first
    version of the rule kept the date and dropped the interval."""
    due = _day(30)
    stored = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": due}, "trigger_config": dict(_TRIGGER)}
    made = normalize_task_storage({**stored, "interval_days": 30})
    assert made["schedule"] == {"kind": "interval", "every": 30}
    assert made["trigger_config"] == _TRIGGER
    # What the rule is for stays: no interval, no type, and the task is one-time.
    assert normalize_task_storage({**stored, "due_date": _day(45)})["schedule"] == {"kind": "one_time", "due_date": _day(45)}
    assert normalize_task_storage({**stored, "interval_unit": "weeks"})["schedule"] == {"kind": "one_time", "due_date": due}
    assert normalize_task_storage({**stored, "interval_days": 0})["schedule"] == {"kind": "one_time", "due_date": due}
    # A plain one-time task keeps its date with an interval alone, as ever.
    plain = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": due}}
    assert normalize_task_storage({**plain, "interval_days": 30})["schedule"] == {"kind": "one_time", "due_date": due}


async def test_b1_the_update_task_action_sets_an_interval_on_a_one_time_task_with_a_rule(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.level", "50")
    task = build_task_data(name="Inspect", interval_days=None, trigger_config=dict(_TRIGGER))
    task.pop("schedule_type", None)
    task["schedule"] = {"kind": "one_time", "due_date": _day(30)}
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, minor_version=TODAY_ENTRY)
    await setup_integration(hass, make_global_entry(hass), entry)

    await hass.services.async_call(DOMAIN, "update_task", {"entry_id": entry.entry_id, "task_id": TASK_ID_1, "interval_days": 30}, blocking=True)
    await hass.async_block_till_done()
    live = hass.config_entries.async_get_entry(entry.entry_id)
    assert live is not None
    stored = live.data[CONF_TASKS][TASK_ID_1]
    assert stored["schedule"] == {"kind": "interval", "every": 30}, "the interval asked for was dropped"
    assert stored["trigger_config"]["trigger_below"] == 10


# ─── B2: the old push of a rotation by weekday ─────────────────────────────


async def _own_phones(hass: HomeAssistant, user_id: str | None) -> list[str]:
    user = await hass.auth.async_get_user(user_id) if user_id else None
    return [f"notify.mobile_app_{user.name.lower()}"] if user is not None and user.name else []


async def _rota_by_weekday(hass: HomeAssistant, *, next_is_bens: bool) -> tuple[Any, list[Any], list[Any]]:
    """A task every eight days on its planned grid, a day late, that rotates
    by weekday, each person with a phone of their own. The due date is Ann's
    day; done today, the next one is due in seven days, on the weekday after:
    a day of Ben's (or again one of Ann's), inside the warning window at
    once."""
    ann_phone = async_mock_service(hass, "notify", "mobile_app_ann")
    ben_phone = async_mock_service(hass, "notify", "mobile_app_ben")
    ann = await hass.auth.async_create_user("Ann")
    ben = await hass.auth.async_create_user("Ben")
    due = dt_util.now().date() - timedelta(days=1)
    days = [ann.id if day == due.weekday() or not next_is_bens else ben.id for day in range(7)]
    obj, _household = await _late_weekly(
        hass,
        assignee_pool=[ann.id, ben.id],
        rotation_strategy=BY_WEEKDAY,
        weekday_assignees=days,
        interval_days=8,
        last_performed=(due - timedelta(days=8)).isoformat(),
    )
    return obj, ann_phone, ben_phone


def _said(phone: list[Any]) -> list[Any]:
    return [call.data.get("message") for call in phone]


async def test_b2_the_old_push_leaves_the_phone_of_the_one_who_did_the_work(hass: HomeAssistant) -> None:
    with patch(f"{NM_MODULE}.get_user_notify_services", _own_phones):
        obj, ann_phone, ben_phone = await _rota_by_weekday(hass, next_is_bens=True)
        nm = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
        # The first refresh after a start takes the overdue push to be on
        # the phones (sent by the run before): Ann's, whose day it was.
        assert nm.was_reminded(obj.entry_id, TASK_ID_1) and ann_phone == [] and ben_phone == []

        await _coordinator(hass, obj).complete_maintenance(TASK_ID_1, notes="done")
        await hass.async_block_till_done()

    assert len(ben_phone) == 1 and "clear_notification" not in _said(ben_phone), f"Ben keeps the push of the new cycle: {_said(ben_phone)}"
    assert _said(ann_phone)[-1] == "clear_notification", f"the overdue push stayed on Ann's phone: {_said(ann_phone)}"
    assert ann_phone[-1].data["data"]["tag"] == task_tag(TASK_ID_1)
    assert nm.was_reminded(obj.entry_id, TASK_ID_1), "what Ben was told is still on record"


async def test_b2_a_push_that_went_to_the_same_person_stays(hass: HomeAssistant) -> None:
    """The next due date is Ann's day again: her phone has the new push
    under the same tag, and it is not taken off."""
    with patch(f"{NM_MODULE}.get_user_notify_services", _own_phones):
        obj, ann_phone, ben_phone = await _rota_by_weekday(hass, next_is_bens=False)
        await _coordinator(hass, obj).complete_maintenance(TASK_ID_1, notes="done")
        await hass.async_block_till_done()
    assert len(ann_phone) == 1 and "clear_notification" not in _said(ann_phone), _said(ann_phone)
    assert all(message == "clear_notification" for message in _said(ben_phone)), "Ben was told nothing"


async def test_b2_a_task_without_such_a_rotation_sends_no_clear_at_all(hass: HomeAssistant) -> None:
    """Only a rotation by weekday changes its person without a hand-over:
    for every other task the new push replaced the old one where it stood,
    and no phone is sent a clear."""
    ann_phone = async_mock_service(hass, "notify", "mobile_app_ann")
    ann = await hass.auth.async_create_user("Ann")
    with patch(f"{NM_MODULE}.get_user_notify_services", _own_phones):
        obj, household = await _late_weekly(hass, responsible_user_id=ann.id)
        await _coordinator(hass, obj).complete_maintenance(TASK_ID_1, notes="done")
        await hass.async_block_till_done()
    assert len(ann_phone) == 1 and "clear_notification" not in _said(ann_phone), _said(ann_phone)
    assert _said(household) == [], f"the household phone was sent {_said(household)}"


# ─── T1: one morning pass at a time ────────────────────────────────────────


def _counted_jobs() -> tuple[AsyncMock, Any]:
    job = AsyncMock()
    return job, patch.multiple(
        daily_jobs,
        async_maybe_send_weekly_digest=job,
        async_maybe_send_warranty_reminders=job,
        async_check_part_expiry_and_notify=job,
        async_maybe_send_lead_reminders=job,
    )


async def test_t1_the_timer_waits_for_a_catch_up_that_reads_the_record(hass: HomeAssistant, freezer: Any) -> None:
    """Started at 07:58: the catch-up reads the record as 08:00 strikes. The
    timer's pass ran and marked the day, the read then put yesterday back
    and the catch-up ran the pass once more."""
    freezer.move_to("2026-07-06 15:00:01+00:00")  # Monday 08:00:01 Pacific
    record = daily_jobs._pass_record(hass)
    read = asyncio.Event()

    async def slow_load() -> dict[str, Any]:
        await read.wait()
        return {"morning_pass": "2026-07-05"}

    job, jobs = _counted_jobs()
    with jobs, patch.object(record._store, "async_load", slow_load):
        catch_up = hass.async_create_task(daily_jobs.async_catch_up_morning_pass(hass))
        await asyncio.sleep(0)
        timer = hass.async_create_task(daily_jobs._weekly_digest_tick(hass, None))
        await asyncio.sleep(0)
        await asyncio.sleep(0)
        read.set()
        await asyncio.gather(catch_up, timer)
    assert job.await_count == 4, f"the pass ran {job.await_count / 4:g} times"
    assert await record.async_last_day() == "2026-07-06"


async def test_t1_a_catch_up_waits_for_the_timers_pass(hass: HomeAssistant, freezer: Any) -> None:
    """The other order: the timer's pass waits for the disk in one of its
    jobs when the catch-up comes."""
    freezer.move_to("2026-07-06 15:00:01+00:00")
    record = daily_jobs._pass_record(hass)
    await record._store.async_save({"morning_pass": "2026-07-05"})
    saved = asyncio.Event()
    calls = 0

    async def job(_hass: HomeAssistant) -> None:
        nonlocal calls
        calls += 1
        await saved.wait()

    with patch.multiple(
        daily_jobs,
        async_maybe_send_weekly_digest=job,
        async_maybe_send_warranty_reminders=job,
        async_check_part_expiry_and_notify=job,
        async_maybe_send_lead_reminders=job,
    ):
        timer = hass.async_create_task(daily_jobs._weekly_digest_tick(hass, None))
        for _ in range(5):
            await asyncio.sleep(0)
        catch_up = hass.async_create_task(daily_jobs.async_catch_up_morning_pass(hass))
        for _ in range(5):
            await asyncio.sleep(0)
        saved.set()
        await asyncio.gather(timer, catch_up)
    assert calls == 4, f"the pass ran {calls / 4:g} times"


async def test_t1_a_mark_made_while_the_record_is_read_stays(hass: HomeAssistant) -> None:
    record = daily_jobs._pass_record(hass)
    read = asyncio.Event()

    async def slow_load() -> dict[str, Any]:
        await read.wait()
        return {"morning_pass": "2026-07-05"}

    with patch.object(record._store, "async_load", slow_load):
        reading = hass.async_create_task(record.async_last_day())
        await asyncio.sleep(0)
        await record.async_mark("2026-07-06")
        read.set()
        assert await reading == "2026-07-06", "the file's older day replaced the mark"


async def test_t1_the_timer_runs_on_a_morning_of_its_own(hass: HomeAssistant, freezer: Any) -> None:
    freezer.move_to("2026-07-06 15:00:00+00:00")
    record = daily_jobs._pass_record(hass)
    await record.async_mark("2026-07-05")
    job, jobs = _counted_jobs()
    with jobs:
        await daily_jobs._weekly_digest_tick(hass, None)
    assert job.await_count == 4
    assert await record.async_last_day() == "2026-07-06"


async def test_t1_a_day_the_catch_up_only_noted_is_no_pass(hass: HomeAssistant, freezer: Any) -> None:
    """A first start with no record: the catch-up notes the day and sends
    nothing. Where it gets there before the timer (its read of the record
    began before 08:00), the timer's pass is still the day's: skipped for
    the note, the first morning had no pass at all."""
    freezer.move_to("2026-07-06 15:00:01+00:00")
    record = daily_jobs._pass_record(hass)
    job, jobs = _counted_jobs()
    with jobs:
        await daily_jobs.async_catch_up_morning_pass(hass)
        assert job.await_count == 0 and await record.async_last_day() == "2026-07-06"
        await daily_jobs._weekly_digest_tick(hass, None)
        assert job.await_count == 4, "the timer took the note for a pass"
        # And the catch-up of a later start that day finds the day done.
        await daily_jobs.async_catch_up_morning_pass(hass)
        await daily_jobs._weekly_digest_tick(hass, None)
    assert job.await_count == 4


# ─── B5: a counted entity that reports no number ───────────────────────────


@pytest.mark.parametrize("state", ["error", "nan", "idle"])
async def test_b5_a_state_that_is_no_number_defers_the_new_start(hass: HomeAssistant, state: str) -> None:
    """Like an outage: the listener keeps the last reading, and a completion
    took that old count for the new start."""
    hass.states.async_set(ODOMETER, "590")
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": None, "trigger_baseline_value": 500})
    await trigger.async_setup()
    hass.states.async_set(ODOMETER, state)
    await hass.async_block_till_done()
    assert trigger._current_value == 590

    trigger.reset()
    assert trigger._reset_pending is True and trigger._baseline_value == 500

    hass.states.async_set(ODOMETER, "700")
    await hass.async_block_till_done()
    assert (trigger._baseline_value, trigger._reset_pending, trigger._triggered) == (700, False, False)
    await trigger.async_teardown()


async def test_b5_a_counted_attribute_that_is_gone_defers_the_new_start(hass: HomeAssistant) -> None:
    hass.states.async_set(ODOMETER, "running", {"cycles": 590})
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": "cycles", "trigger_baseline_value": 500})
    await trigger.async_setup()
    hass.states.async_set(ODOMETER, "idle", {})
    await hass.async_block_till_done()

    trigger.reset()
    assert trigger._reset_pending is True and trigger._baseline_value == 500
    # With the attribute there, the new start is taken at once.
    hass.states.async_set(ODOMETER, "running", {"cycles": 700})
    await hass.async_block_till_done()
    trigger.reset()
    assert (trigger._baseline_value, trigger._reset_pending) == (700, False)
    await trigger.async_teardown()


async def test_b5_a_drop_seen_before_the_outage_is_dropped_with_the_deferred_start(hass: HomeAssistant) -> None:
    hass.states.async_set(ODOMETER, "1000")
    trigger = CounterTrigger(hass, _mock_host(hass), {**_delta(), "attribute": None, "trigger_baseline_value": 1000})
    await trigger.async_setup()
    hass.states.async_set(ODOMETER, "3")
    await hass.async_block_till_done()
    assert trigger._drop_low == 3 and trigger._drop_timer.pending
    hass.states.async_set(ODOMETER, "unavailable")
    await hass.async_block_till_done()

    trigger.reset()
    assert trigger._reset_pending is True
    assert trigger._drop_low is None and not trigger._drop_timer.pending
    await trigger.async_teardown()


# ─── B6: a quantity that rounds to nothing ─────────────────────────────────


def test_b6_a_quantity_too_small_to_keep_is_one() -> None:
    assert link_quantity(0.001) == 1
    assert link_quantity("0.004") == 1
    assert link_quantity(0.01) == 0.01
    assert link_quantity(0.25) == 0.25
    assert link_quantity(2) == 2
    assert link_quantity(0) == 1
