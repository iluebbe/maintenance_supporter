"""Bug review 2026-12-05, the behaviour questions the owner decided.

- R10-4: a person a surface named (the action's ``completed_by``, the owner
  of a ticked to-do list) is who did it when the task is shared with them,
  also when their account is listed as a shared device.
- R10-7: a deactivated account takes no turn in a rotation: it keeps none
  when somebody else did the task, and is passed by when the task is handed
  on. Nothing is removed from the task.
- D10-7: a template task moved to another object is a guest there and does
  not make that object look made from the template.
- D10-5: an import's links to an object it skipped because one of that
  name is there already follow that object; what is lost is named.
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from typing import Any
from unittest.mock import patch

import pytest
from freezegun import freeze_time
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import (
    CONF_OBJECT,
    CONF_SHARED_DEVICE_USER_IDS,
    CONF_TASKS,
    CONF_TODO_PERSON_LISTS,
    DOMAIN,
)
from custom_components.maintenance_supporter.helpers import template_updates as tu
from custom_components.maintenance_supporter.helpers.assignees import (
    async_refresh_away_users,
    away_user_ids,
    keeps_turn_for,
    named_person,
)
from custom_components.maintenance_supporter.helpers.object_names import object_named
from custom_components.maintenance_supporter.helpers.rotation_turns import present, upcoming_turns
from custom_components.maintenance_supporter.helpers.task_origin import (
    MOVED_FROM,
    ORIGIN_KEY,
    is_guest,
    mark_moved,
    sanitize_origin,
    template_origin,
)
from custom_components.maintenance_supporter.helpers.task_persist import async_move_task
from custom_components.maintenance_supporter.helpers.todo_mirror import TodoMirror
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceTask
from custom_components.maintenance_supporter.websocket.io import _parts_by_name, ws_import_csv, ws_import_json
from custom_components.maintenance_supporter.websocket.objects import ws_get_objects
from custom_components.maintenance_supporter.websocket.template_updates import ws_template_updates

from .conftest import (
    TASK_ID_1,
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)
from .test_template_round_2026_11_27 import KITCHEN, NORTH, _kitchen_made

ANNA, MUM, LENA, DAD = "anna", "mum", "lena", "dad"
BINS = {"assignee_pool": [ANNA, MUM, LENA], "rotation_strategy": "round_robin", "responsible_user_id": ANNA}


async def _family(hass: HomeAssistant) -> dict[str, str]:
    """Real users: the setup prunes ids Home Assistant does not know. The
    first account is the owner, which cannot be deactivated."""
    return {name: (await hass.auth.async_create_user(name)).id for name in ("Owner", "Anna", "Mum", "Lena", "Dad", "Tablet")}


async def _household(hass: HomeAssistant, who: dict[str, str], strategy: str = "round_robin", devices: tuple[str, ...] = ("Tablet",), **options: Any):
    g = make_global_entry(hass, extra_data={CONF_SHARED_DEVICE_USER_IDS: [who[d] for d in devices], **options})
    data = build_task_data(interval_days=7, last_performed="2026-01-01")
    data.update(assignee_pool=[who["Anna"], who["Mum"], who["Lena"]], rotation_strategy=strategy, responsible_user_id=who["Anna"])
    entry = make_object_entry(hass, tasks={TASK_ID_1: data}, name="Recycling bin", uid="bin", object_id="objid_bin")
    await setup_integration(hass, g, entry)
    return entry


def _last(hass: HomeAssistant, entry) -> dict[str, Any]:
    return (get_task_store_state(hass, entry.entry_id, TASK_ID_1).get("history") or [])[-1]


def _on_duty(entry) -> str | None:
    return entry.data["tasks"][TASK_ID_1].get("responsible_user_id")


async def _deactivate(hass: HomeAssistant, user_id: str, *, active: bool = False) -> None:
    """As the user settings page does it."""
    user = await hass.auth.async_get_user(user_id)
    assert user is not None
    await hass.auth.async_update_user(user, is_active=active)
    await hass.async_block_till_done()


# ─── R10-4: a named person and the shared-device rule ──────────────────────


def test_r10_4_a_named_person_is_one_the_task_is_shared_with() -> None:
    assert named_person(BINS, MUM) == MUM
    assert named_person(BINS, ANNA) == ANNA
    assert named_person(BINS, DAD) is None, "nobody of the task: the account, as before"
    assert named_person(BINS, None) is None
    assert named_person({"responsible_user_id": MUM}, MUM) is None, "no people it is shared with"


async def test_r10_4_the_account_alone_still_follows_the_device_rule(hass: HomeAssistant) -> None:
    """Mum's account runs the wall tablet and is listed as a shared device:
    a tap there says nothing about who did it."""
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",))
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], source="button")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Anna"], who["Mum"])
    assert _on_duty(entry) == who["Mum"]


async def test_r10_4_a_named_person_of_the_task_did_it(hass: HomeAssistant) -> None:
    """The same household, and somebody said "Mum did it": she did, standing
    in for Anna, who keeps the turn."""
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",))
    await entry.runtime_data.coordinator.complete_maintenance(
        TASK_ID_1, completed_by=who["Mum"], completed_by_named=True, source="service"
    )
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert done["completed_by"] == who["Mum"] and "completed_via" not in done
    assert done["stood_in_for"] == who["Anna"]
    assert _on_duty(entry) == who["Anna"]


async def test_r10_4_a_named_account_outside_the_task_stays_the_account(hass: HomeAssistant) -> None:
    """Naming the tablet's own account names nobody who could have done it:
    the device rule credits the person on duty, as it did."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(
        TASK_ID_1, completed_by=who["Tablet"], completed_by_named=True, source="service"
    )
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Anna"], who["Tablet"])
    assert _on_duty(entry) == who["Mum"]


async def test_r10_4_the_dialogs_answer_is_not_overruled(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",))
    await entry.runtime_data.coordinator.complete_maintenance(
        TASK_ID_1, completed_by=who["Mum"], done_by=who["Lena"], completed_by_named=True, source="panel"
    )
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Lena"], who["Mum"])


async def test_r10_4_the_complete_action_names_the_person(hass: HomeAssistant) -> None:
    """The finding: a dashboard button calls the action with ``completed_by:
    person.mum`` while it is Anna's turn. It read "Anna (via Mum)" and the
    rotation moved on."""
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",))
    hass.states.async_set("person.mum", "home", {"user_id": who["Mum"], "friendly_name": "Mum"})
    sensor = next(e.entity_id for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id) if e.domain == "sensor")
    await hass.services.async_call(DOMAIN, "complete", {"entity_id": sensor, "completed_by": "person.mum"}, blocking=True)
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert done["completed_by"] == who["Mum"] and "completed_via" not in done
    assert done["stood_in_for"] == who["Anna"]
    assert _on_duty(entry) == who["Anna"]


async def test_r10_4_the_action_without_a_name_is_the_calling_account(hass: HomeAssistant) -> None:
    """Nothing named: the account that called, and for a shared device the
    person on duty."""
    from homeassistant.core import Context

    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",))
    sensor = next(e.entity_id for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id) if e.domain == "sensor")
    await hass.services.async_call(DOMAIN, "complete", {"entity_id": sensor}, blocking=True, context=Context(user_id=who["Mum"]))
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Anna"], who["Mum"])


async def test_r10_4_a_tick_on_her_own_list_is_hers(hass: HomeAssistant) -> None:
    """Mum's own to-do list holds the task (it is the task's list). She ticks
    it off while it is Anna's turn: Mum did it, also with her account listed
    as a shared device."""
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",), **{CONF_TODO_PERSON_LISTS: {who["Mum"]: "todo.mum"}})
    await TodoMirror(hass)._complete(entry, entry.runtime_data.coordinator, TASK_ID_1, "todo.mum")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert done["completed_by"] == who["Mum"] and "completed_via" not in done
    assert done["stood_in_for"] == who["Anna"]
    assert _on_duty(entry) == who["Anna"]


async def test_r10_4_a_tick_on_a_list_nobody_owns_names_nobody(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who, devices=("Mum",), **{CONF_TODO_PERSON_LISTS: {who["Mum"]: "todo.mum"}})
    await TodoMirror(hass)._complete(entry, entry.runtime_data.coordinator, TASK_ID_1, "todo.family")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert done.get("completed_by") is None and "stood_in_for" not in done
    assert _on_duty(entry) == who["Mum"], "handed on as before"


# ─── R10-7: a deactivated account takes no turn ────────────────────────────


def test_r10_7_who_is_there() -> None:
    pool = [ANNA, MUM, LENA]
    assert present(pool, ()) == pool
    assert present(pool, {MUM}) == [ANNA, LENA]
    assert present(pool, {DAD}) == pool
    assert present(pool, {ANNA, MUM, LENA}) == pool, "somebody has to hold the task"


def test_r10_7_no_turn_is_kept_for_a_deactivated_account() -> None:
    assert keeps_turn_for(BINS, MUM) == ANNA
    assert keeps_turn_for(BINS, MUM, None, {ANNA}) is None
    assert keeps_turn_for(BINS, MUM, True, {ANNA}) is None, "whatever the dialog of an old page said"
    assert keeps_turn_for(BINS, MUM, None, {LENA}) == ANNA, "somebody else's account"


def _bins(strategy: str = "round_robin", on_duty: str = ANNA) -> MaintenanceTask:
    return MaintenanceTask(name="Empty the recycling bin", **{**BINS, "rotation_strategy": strategy, "responsible_user_id": on_duty})


def test_r10_7_round_robin_passes_a_deactivated_account_by() -> None:
    task = _bins()
    task.advance_rotation({MUM})
    assert task.responsible_user_id == LENA, "Mum is next in line and away"
    task.advance_rotation({MUM})
    assert task.responsible_user_id == ANNA
    task.advance_rotation({MUM, LENA})
    assert task.responsible_user_id == ANNA, "the only one there keeps it"
    task.advance_rotation(())
    assert task.responsible_user_id == MUM, "back in the rotation where she stands"


def test_r10_7_with_everybody_away_the_rotation_goes_on_as_it_is() -> None:
    task = _bins()
    task.advance_rotation({ANNA, MUM, LENA})
    assert task.responsible_user_id == MUM


def test_r10_7_a_random_rotation_never_draws_a_deactivated_account() -> None:
    for _ in range(40):
        task = _bins("random")
        task.advance_rotation({MUM})
        assert task.responsible_user_id == LENA
    task = _bins("random", on_duty=LENA)
    task.advance_rotation({MUM, ANNA})
    assert task.responsible_user_id == LENA, "nobody else is there"


def test_r10_7_least_completed_counts_only_who_is_there() -> None:
    """Mum never did it and is deactivated: she had the fewest for good."""
    task = _bins("least_completed")
    task.history = [{"type": "completed", "completed_by": ANNA}, {"type": "completed", "completed_by": LENA}, {"type": "completed", "completed_by": LENA}]
    task.advance_rotation(())
    assert task.responsible_user_id == MUM
    task.advance_rotation({MUM})
    assert task.responsible_user_id == ANNA


def test_r10_7_the_completion_hands_on_past_a_deactivated_account() -> None:
    task = _bins()
    task.complete(completed_by=ANNA, away={MUM})
    assert task.responsible_user_id == LENA


def _rota(strategy: str, **extra: Any) -> dict[str, Any]:
    today = dt_util.now().date()
    return {
        **build_task_data(interval_days=7, last_performed=(today - timedelta(days=3)).isoformat()),
        **BINS,
        "rotation_strategy": strategy,
        **extra,
    }


def test_r10_7_the_coming_turns_pass_a_deactivated_account_by() -> None:
    today = dt_util.now().date()
    people = lambda turns: [turn["user_id"] for turn in turns]  # noqa: E731
    assert people(upcoming_turns(_rota("round_robin"), today=today, count=5)) == [ANNA, MUM, LENA, ANNA, MUM]
    assert people(upcoming_turns(_rota("round_robin"), today=today, count=5, away={MUM})) == [ANNA, LENA, ANNA, LENA, ANNA]
    # The current turn is whose it is, also when that account is the one away.
    assert people(upcoming_turns(_rota("round_robin"), today=today, count=4, away={ANNA})) == [ANNA, MUM, LENA, MUM]
    assert people(upcoming_turns(_rota("round_robin"), today=today, count=3, away={ANNA, MUM, LENA})) == [ANNA, MUM, LENA]
    history = [{"type": "completed", "completed_by": ANNA}, {"type": "completed", "completed_by": LENA}]
    least = _rota("least_completed", history=history)
    assert people(upcoming_turns(least, today=today, count=4)) == [ANNA, MUM, MUM, LENA]
    assert MUM not in people(upcoming_turns(least, today=today, count=6, away={MUM}))


def test_r10_7_each_persons_own_dates_do_not_wait_for_a_deactivated_account() -> None:
    """The calendar's *My tasks* asks for five dates per person: a person who
    gets no date must not stretch the list to its end."""
    today = dt_util.now().date()
    turns = upcoming_turns(_rota("round_robin", responsible_user_id=LENA), today=today, count=2, per_person=2, away={MUM})
    assert [turn["user_id"] for turn in turns] == [LENA, ANNA, LENA, ANNA]
    assert isinstance(date.fromisoformat(turns[0]["date"]), date)


async def test_r10_7_the_deactivated_accounts_are_read_at_setup_and_when_one_changes(hass: HomeAssistant) -> None:
    who = await _family(hass)
    lena = await hass.auth.async_get_user(who["Lena"])
    await hass.auth.async_deactivate_user(lena)
    await _household(hass, who)
    assert away_user_ids(hass) == {who["Lena"]}, "deactivated before the start"

    await _deactivate(hass, who["Anna"])
    assert away_user_ids(hass) == {who["Lena"], who["Anna"]}
    await _deactivate(hass, who["Anna"], active=True)
    assert away_user_ids(hass) == {who["Lena"]}, "activated again: back in the rotation"
    assert await async_refresh_away_users(hass) == {who["Lena"]}


async def test_r10_7_the_finding_a_deactivated_account_on_duty(hass: HomeAssistant) -> None:
    """Anna's account is deactivated while it is her turn. The others' taps
    were stand-ins for good: the task never left her."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await _deactivate(hass, who["Anna"])
    coordinator = entry.runtime_data.coordinator

    async def done_by(person: str, day: str) -> str | None:
        with freeze_time(f"{day} 18:00:00"):
            await coordinator.complete_maintenance(TASK_ID_1, completed_by=who[person], source="button")
            await hass.async_block_till_done()
        return _on_duty(entry)

    assert await done_by("Mum", "2026-03-02") == who["Mum"], "handed on, to the next one who is there"
    assert "stood_in_for" not in _last(hass, entry)
    assert await done_by("Mum", "2026-03-09") == who["Lena"]
    assert await done_by("Lena", "2026-03-16") == who["Mum"], "Anna is passed by"
    assert entry.data["tasks"][TASK_ID_1]["assignee_pool"] == [who["Anna"], who["Mum"], who["Lena"]], "nothing is removed"

    # Activated again she is back where she stands in the order.
    await _deactivate(hass, who["Anna"], active=True)
    assert await done_by("Mum", "2026-03-23") == who["Lena"]
    assert await done_by("Lena", "2026-03-30") == who["Anna"]


async def test_r10_7_an_old_page_cannot_keep_the_turn_for_a_deactivated_account(hass: HomeAssistant) -> None:
    """The dialog of a page loaded before the update shows the box ticked
    and sends it."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await _deactivate(hass, who["Anna"])
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], keep_turn=True, source="panel")
    await hass.async_block_till_done()
    assert "stood_in_for" not in _last(hass, entry)
    assert _on_duty(entry) == who["Mum"]


async def test_r10_7_the_completion_reads_the_accounts_itself(hass: HomeAssistant) -> None:
    """Deactivated in a way that tells nobody (no user_updated event): the
    completion still knows."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await hass.auth.async_deactivate_user(await hass.auth.async_get_user(who["Anna"]))
    assert away_user_ids(hass) == frozenset(), "nothing announced it"
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], source="button")
    await hass.async_block_till_done()
    assert _on_duty(entry) == who["Mum"]
    assert away_user_ids(hass) == {who["Anna"]}


async def test_r10_7_an_active_rotation_is_as_it_was(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await _deactivate(hass, who["Dad"])
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], source="button")
    await hass.async_block_till_done()
    assert _last(hass, entry)["stood_in_for"] == who["Anna"]
    assert _on_duty(entry) == who["Anna"]


@pytest.mark.parametrize("away", ["Mum", None])
async def test_r10_7_the_panel_is_told_the_same_turns(hass: HomeAssistant, away: str | None) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    if away:
        await _deactivate(hass, who[away])
    conn = make_ws_connection()
    await call_ws_handler(ws_get_objects, hass, conn, {"id": 1, "type": "maintenance_supporter/objects"})
    result = assert_ws_success(conn)
    task = next(o for o in result["objects"] if o["entry_id"] == entry.entry_id)["tasks"][0]
    people = [turn["user_id"] for turn in task["upcoming_turns"]][:4]
    expected = ["Anna", "Lena", "Anna", "Lena"] if away else ["Anna", "Mum", "Lena", "Anna"]
    assert people == [who[name] for name in expected]


# ─── D10-7: a template task moved to another object is a guest there ───────

HOOD_FILTER = "Range Hood Filter"


def _hood_filter(task_id: str = "hood", created: str = "2026-10-01", **origin: str) -> dict[str, Any]:
    """A task made from the kitchen template on 1 October 2026, before the
    template gained its later tasks."""
    task = build_task_data(task_id=task_id, name=HOOD_FILTER, interval_days=30)
    task.update({"object_id": "o1", "created_at": created, ORIGIN_KEY: {**template_origin(KITCHEN, HOOD_FILTER, lang="en"), **origin}})
    return task


def _hand_made(*tasks: dict[str, Any]) -> dict[str, Any]:
    return {CONF_OBJECT: {"id": "o2", "name": "Range hood"}, CONF_TASKS: {task["id"]: task for task in tasks}}


def test_d10_7_a_move_notes_where_a_template_task_came_from() -> None:
    task = _hood_filter()
    mark_moved(task, "kitchen-entry", "hood-entry")
    assert task[ORIGIN_KEY][MOVED_FROM] == "kitchen-entry" and is_guest(task)
    mark_moved(task, "hood-entry", "garage-entry")
    assert task[ORIGIN_KEY][MOVED_FROM] == "kitchen-entry", "the first object it left"
    mark_moved(task, "garage-entry", "kitchen-entry")
    assert MOVED_FROM not in task[ORIGIN_KEY] and not is_guest(task), "at home again"


def test_d10_7_only_a_template_task_is_noted() -> None:
    own = build_task_data(task_id="own", name="Wipe the shelf")
    mark_moved(own, "a", "b")
    assert ORIGIN_KEY not in own and not is_guest(own)
    duty = {**own, ORIGIN_KEY: {"kind": "integration", "integration": "roborock", "duty": "Replace Filter", "direction": "duration_left"}}
    mark_moved(duty, "a", "b")
    assert MOVED_FROM not in duty[ORIGIN_KEY]


def test_d10_7_the_note_survives_what_reads_an_origin() -> None:
    """An export and import, the review's own bookkeeping."""
    task = _hood_filter(moved_from="kitchen-entry")
    assert sanitize_origin(task[ORIGIN_KEY])[MOVED_FROM] == "kitchen-entry"
    assert sanitize_origin({**task[ORIGIN_KEY], MOVED_FROM: 7}).get(MOVED_FROM) is None, "an id, nothing else"


def test_d10_7_the_finding_one_moved_task_does_not_make_a_kitchen() -> None:
    """*Clean Range Hood Filter* is moved to the hand-made *Range hood*. The
    review took that object for a kitchen of 1 October and offered every
    task the template gained since, all ticked."""
    hood = _hand_made(_hood_filter(moved_from="kitchen-entry"), build_task_data(task_id="own", name="Check the lamp"))
    assert tu.object_template(hood) is None
    assert tu.made_on(hood, KITCHEN) is None
    assert tu.new_tasks(hood, NORTH) == []
    assert tu.review_template(hood) == KITCHEN, "the guest's own fields are still reviewed"


def test_d10_7_an_object_whose_own_tasks_name_the_template_is_as_before() -> None:
    """The fallback's reason: an object without a stored template whose
    tasks were made from one."""
    old = _hand_made(_hood_filter())
    assert tu.object_template(old) == KITCHEN and tu.review_template(old) == KITCHEN
    assert tu.made_on(old, KITCHEN) == "2026-10-01"
    assert "Clean Microwave" in [tt.key for tt in tu.new_tasks(old, NORTH)]


def test_d10_7_a_guest_in_a_kitchen_counts_as_there_but_not_as_its_age() -> None:
    """A kitchen made on 28 November takes a task from an older kitchen: its
    review still starts on 28 November, and the task is not offered again."""
    kitchen = _kitchen_made("2026-11-28")
    guest = _hood_filter("guest", created="2026-01-05", moved_from="other-kitchen")
    guest[ORIGIN_KEY]["task"] = "Clean Microwave"
    kitchen[CONF_TASKS]["guest"] = guest
    assert tu.made_on(kitchen, KITCHEN) == "2026-11-28"
    offered = [tt.key for tt in tu.new_tasks(kitchen, NORTH)]
    assert "Clean Microwave" not in offered and "Quick-Clean Freezer" in offered


async def test_d10_7_moving_the_task_through_the_command(hass: HomeAssistant) -> None:
    kitchen_data = _kitchen_made("2026-10-01")
    kitchen_data[CONF_TASKS]["hood"] = _hood_filter()
    kitchen_data[CONF_OBJECT]["task_ids"] = list(kitchen_data[CONF_TASKS])
    kitchen = MockConfigEntry(
        version=1, minor_version=MaintenanceSupporterConfigFlow.MINOR_VERSION, domain=DOMAIN, title="Kitchen", data=kitchen_data, source="user", unique_id="maintenance_supporter_d10_7"
    )
    kitchen.add_to_hass(hass)
    hood = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(name="Check the lamp")}, name="Range hood", uid="hood", object_id="objid_hood")
    await setup_integration(hass, make_global_entry(hass), kitchen, hood)

    def live(entry: Any) -> Any:
        return hass.config_entries.async_get_entry(entry.entry_id)

    await async_move_task(hass, live(kitchen), live(hood), "hood")
    await hass.async_block_till_done()
    moved = live(hood).data[CONF_TASKS]["hood"]
    assert moved[ORIGIN_KEY][MOVED_FROM] == kitchen.entry_id
    assert tu.new_tasks(live(hood).data, NORTH) == [], "no kitchen tasks for the range hood"

    conn = make_ws_connection()
    await call_ws_handler(ws_template_updates, hass, conn, {"id": 1, "type": "maintenance_supporter/template_updates", "entry_id": hood.entry_id})
    review = assert_ws_success(conn)
    assert review["new_tasks"] == [] and review["template_id"] == KITCHEN

    # The kitchen it left is still a kitchen, and is not offered the task again.
    assert tu.object_template(live(kitchen).data) == KITCHEN
    assert HOOD_FILTER not in [tt.key for tt in tu.new_tasks(live(kitchen).data, NORTH)]

    await async_move_task(hass, live(hood), live(kitchen), "hood")
    await hass.async_block_till_done()
    assert MOVED_FROM not in live(kitchen).data[CONF_TASKS]["hood"][ORIGIN_KEY], "at home again"


# ─── D10-5: links to an object the import skipped as "there already" ───────


def _workshop_file() -> dict[str, Any]:
    """*Workshop* owns a pool of parts and is the parent of *Lathe*, whose
    task draws on that pool."""
    return {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe", "parent_entry_id": "old-workshop"},
                "tasks": [
                    {
                        "name": "Grease spindle",
                        "interval_days": 30,
                        "consumes_parts": [
                            {"entry_id": "old-workshop", "part_id": "p-bearing", "quantity": 2},
                            {"entry_id": "old-workshop", "part_id": "p-belt", "quantity": 1},
                        ],
                    }
                ],
            },
            {
                "entry_id": "old-workshop",
                "object": {"name": "Workshop"},
                "parts": [{"id": "p-bearing", "name": "Bearing 6204"}, {"id": "p-belt", "name": "Drive belt"}],
                "tasks": [{"name": "Sweep", "interval_days": 7}],
            },
        ]
    }


async def _import(hass: HomeAssistant, payload: dict[str, Any]) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": f"{DOMAIN}/json/import", "json_content": json.dumps(payload)})
    await hass.async_block_till_done()
    return assert_ws_success(conn)


def _object_named(hass: HomeAssistant, name: str) -> Any:
    found = object_named(hass, name)
    assert found is not None, name
    return found


def _links(entry: Any) -> list[dict[str, Any]]:
    (task,) = entry.data[CONF_TASKS].values()
    return task.get("consumes_parts") or []


def test_d10_5_parts_are_matched_by_their_name() -> None:
    there = {"a1": {"name": "Bearing 6204"}, "b2": {"name": "drive  BELT"}, "c3": {"name": "Fuse"}, "c4": {"name": "fuse"}}
    file_parts = [{"id": "p1", "name": "bearing 6204"}, {"id": "p2", "name": "Drive belt"}, {"id": "p3", "name": "Fuse"}, {"id": "p4", "name": "Gasket"}, {"name": "No id"}, "junk"]
    assert _parts_by_name(file_parts, there) == {"p1": "a1", "p2": "b2"}, "a name two parts carry is nobody's, an unknown one too"
    assert _parts_by_name(None, there) == {} and _parts_by_name(file_parts, None) == {}


async def test_d10_5_the_object_of_a_name(hass: HomeAssistant) -> None:
    await setup_integration(hass, make_global_entry(hass), make_object_entry(hass, name="Pool Pump", uid="pump", object_id="objid_pump"))
    assert object_named(hass, "pool-pump") is not None, "compared like the name rule"
    assert object_named(hass, "Garage") is None


async def test_d10_5_the_finding_the_pool_owner_is_there_already(hass: HomeAssistant) -> None:
    """*Workshop* exists on the instance the backup moves to. It is skipped;
    *Lathe* came without its parent and without its links into the pool,
    and nothing said so."""
    existing = make_object_entry(hass, name="Workshop", uid="workshop", object_id="objid_workshop")
    hass.config_entries.async_update_entry(existing, data={**existing.data, "parts": {"here-bearing": {"id": "here-bearing", "name": "Bearing 6204"}}})
    await setup_integration(hass, make_global_entry(hass), existing)

    result = await _import(hass, _workshop_file())
    assert result["created"] == 1
    assert result["errors"] == [{"name": "Workshop", "reason": "already_configured"}]
    lathe = _object_named(hass, "Lathe")
    assert lathe.data[CONF_OBJECT]["parent_entry_id"] == existing.entry_id
    assert _links(lathe) == [{"entry_id": existing.entry_id, "part_id": "here-bearing", "quantity": 2}]
    (info,) = result["imported"]
    assert info["warnings"] == ["Grease spindle: part link dropped — 'Workshop' has no part 'Drive belt' here"]


async def test_d10_5_sending_the_text_again_brings_the_links_back(hass: HomeAssistant) -> None:
    """The first send made *Workshop*; the second finds it "there already"
    and makes *Lathe*: with its parent and both parts."""
    await setup_integration(hass, make_global_entry(hass))
    file = _workshop_file()
    first = await _import(hass, {"objects": [file["objects"][1]]})
    assert first["created"] == 1
    workshop = _object_named(hass, "Workshop")
    parts = {part["name"]: part_id for part_id, part in workshop.data["parts"].items()}

    second = await _import(hass, file)
    assert second["created"] == 1 and [e["name"] for e in second["errors"]] == ["Workshop"]
    lathe = _object_named(hass, "Lathe")
    assert lathe.data[CONF_OBJECT]["parent_entry_id"] == workshop.entry_id
    assert _links(lathe) == [
        {"entry_id": workshop.entry_id, "part_id": parts["Bearing 6204"], "quantity": 2},
        {"entry_id": workshop.entry_id, "part_id": parts["Drive belt"], "quantity": 1},
    ]
    assert "warnings" not in second["imported"][0]


async def test_d10_5_a_replaced_pair_can_be_sent_again(hass: HomeAssistant) -> None:
    """The retired object arrived in the first send. The successor of the
    same name was refused as "there already" on every retry: the name rule
    lets it pass only for the object it replaces, by that object's id here."""
    await setup_integration(hass, make_global_entry(hass))
    retired = {"entry_id": "old-1", "object": {"name": "Washer", "archived_at": "2026-05-01T10:00:00+00:00", "replaced_by_entry_id": "old-2"}, "tasks": []}
    successor = {"entry_id": "old-2", "object": {"name": "Washer", "predecessor_entry_id": "old-1"}, "tasks": [{"name": "Clean filter", "interval_days": 30}]}
    # The first send: the successor's text had a mistake.
    first = await _import(hass, {"objects": [{"entry_id": "old-2", "object": "a mistake"}, retired]})
    assert first["created"] == 1
    old = _object_named(hass, "Washer")
    assert old.data[CONF_OBJECT].get("replaced_by_entry_id") is None

    again = await _import(hass, {"objects": [successor, retired]})
    assert again["created"] == 1, again
    new = hass.config_entries.async_get_entry(again["imported"][0]["entry_id"])
    assert new.data[CONF_OBJECT]["predecessor_entry_id"] == old.entry_id
    assert hass.config_entries.async_get_entry(old.entry_id).data[CONF_OBJECT]["replaced_by_entry_id"] == new.entry_id
    # Both are there now: a name says which of the two only with the archive mark.
    assert object_named(hass, "Washer") is None
    assert object_named(hass, "Washer", archived=True).entry_id == old.entry_id
    assert object_named(hass, "Washer", archived=False).entry_id == new.entry_id


async def test_d10_5_a_successor_pointer_that_reaches_nothing_is_replaced(hass: HomeAssistant) -> None:
    """The retired object was sent alone first: it kept the id its successor
    had in the file, which names nothing here."""
    await setup_integration(hass, make_global_entry(hass))
    retired = {"entry_id": "old-1", "object": {"name": "Washer", "archived_at": "2026-05-01T10:00:00+00:00", "replaced_by_entry_id": "old-2"}, "tasks": []}
    successor = {"entry_id": "old-2", "object": {"name": "Washer", "predecessor_entry_id": "old-1"}, "tasks": []}
    assert (await _import(hass, {"objects": [retired]}))["created"] == 1
    old = _object_named(hass, "Washer")
    assert old.data[CONF_OBJECT]["replaced_by_entry_id"] == "old-2"
    again = await _import(hass, {"objects": [retired, successor]})
    assert again["created"] == 1, again
    new_id = again["imported"][0]["entry_id"]
    assert hass.config_entries.async_get_entry(old.entry_id).data[CONF_OBJECT]["replaced_by_entry_id"] == new_id


async def test_d10_5_what_reaches_nothing_is_named(hass: HomeAssistant) -> None:
    """The owner is not in the file, or is in it and could not be imported:
    the links go, as before, and the result says which."""
    await setup_integration(hass, make_global_entry(hass))
    payload = {
        "objects": [
            {"entry_id": "old-broken", "object": "not an object", "parts": [{"id": "p-oil", "name": "Oil"}]},
            {
                "entry_id": "old-mower",
                "object": {"name": "Mower", "parent_entry_id": "old-broken"},
                "tasks": [
                    {
                        "name": "Change oil",
                        "interval_days": 90,
                        "consumes_parts": [
                            {"entry_id": "old-broken", "part_id": "p-oil", "quantity": 1},
                            {"entry_id": "somewhere-else", "part_id": "p-x", "quantity": 1},
                        ],
                    }
                ],
            },
        ]
    }
    result = await _import(hass, payload)
    assert result["created"] == 1
    mower = _object_named(hass, "Mower")
    assert _links(mower) == [] and mower.data[CONF_OBJECT].get("parent_entry_id") is None
    assert result["imported"][0]["warnings"] == [
        "Change oil: part link dropped — 'Oil' belongs to 'another object', which was not imported",
        "Change oil: part link dropped — the object that holds the part is not in the file",
        "parent object dropped — 'the object it names' was not imported",
    ]


async def test_d10_5_a_link_to_an_object_that_lives_here_stays_without_a_word(hass: HomeAssistant) -> None:
    """A partial restore on the same instance: the pool's owner is not in
    the file and is still there under its id."""
    owner = make_object_entry(hass, name="Workshop", uid="workshop", object_id="objid_workshop")
    await setup_integration(hass, make_global_entry(hass), owner)
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe", "parent_entry_id": owner.entry_id},
                "tasks": [{"name": "Grease spindle", "interval_days": 30, "consumes_parts": [{"entry_id": owner.entry_id, "part_id": "p1", "quantity": 1}]}],
            }
        ]
    }
    result = await _import(hass, payload)
    lathe = _object_named(hass, "Lathe")
    assert _links(lathe) == [{"entry_id": owner.entry_id, "part_id": "p1", "quantity": 1}]
    assert lathe.data[CONF_OBJECT]["parent_entry_id"] == owner.entry_id
    assert "warnings" not in result["imported"][0]


async def test_d10_5_the_csv_import_finds_the_retired_object_too(hass: HomeAssistant) -> None:
    """The CSV carries the pair's lineage. With the retired object there
    already, the successor is made and names it."""
    await setup_integration(hass, make_global_entry(hass))
    retired = {"entry_id": "old-1", "object": {"name": "Washer", "archived_at": "2026-05-01T10:00:00+00:00"}, "tasks": []}
    assert (await _import(hass, {"objects": [retired]}))["created"] == 1
    old = _object_named(hass, "Washer")
    rows = [
        {"entry_id": "old-1", "object": {"name": "Washer", "archived_at": "2026-05-01T10:00:00+00:00"}, "tasks": {}},
        {"entry_id": "old-2", "object": {"name": "Washer", "predecessor_entry_id": "old-1"}, "tasks": {}},
    ]
    conn = make_ws_connection()
    with patch("custom_components.maintenance_supporter.helpers.csv_handler.import_objects_csv", return_value=rows):
        await call_ws_handler(ws_import_csv, hass, conn, {"id": 1, "type": f"{DOMAIN}/csv/import", "csv_content": "object_name\nWasher\n"})
        await hass.async_block_till_done()
    result = assert_ws_success(conn)
    assert result["created"] == 1, result
    new = hass.config_entries.async_get_entry(result["imported"][0]["entry_id"])
    assert new.data[CONF_OBJECT]["predecessor_entry_id"] == old.entry_id


async def test_d10_5_a_parent_that_could_not_be_read_but_lives_here_is_kept(hass: HomeAssistant) -> None:
    """A restore on the same instance, the parent's text with a mistake: it
    is not imported, and it is still there under its id. Nothing is lost."""
    owner = make_object_entry(hass, name="Workshop", uid="workshop", object_id="objid_workshop")
    await setup_integration(hass, make_global_entry(hass), owner)
    payload = {
        "objects": [
            {"entry_id": "old-lathe", "object": {"name": "Lathe", "parent_entry_id": owner.entry_id}, "tasks": []},
            {"entry_id": owner.entry_id, "object": "a mistake"},
        ]
    }
    result = await _import(hass, payload)
    assert result["created"] == 1
    assert _object_named(hass, "Lathe").data[CONF_OBJECT]["parent_entry_id"] == owner.entry_id
    assert "warnings" not in result["imported"][0]
