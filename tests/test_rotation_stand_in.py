"""Standing in on a rotation (#293).

"All members of the family are assigned and the rotation is round-robin.
Today was my daughter's turn, she is out, so my wife completed the task. My
daughter has effectively skipped: the next person is my other daughter."

The rule (helpers/assignees.keeps_turn_for): on a rotation that hands the
task on (round-robin, random), the person on duty keeps the turn when
somebody else did it.

- Another person of the rotation did it: the turn stays, by default.
- An account outside the rotation did it (a parent who ticks off the
  children's chores, a wall tablet): it acts for the person on duty and the
  turn moves on, as it always did.
- The completion dialog can say both things itself: who did it (``done_by``,
  somebody the task is shared with) and whether the turn stays
  (``keep_turn``).

least_completed and by_weekday derive the person on duty (from who did it
how often, from the due date) and are left alone.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from freezegun import freeze_time
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import CONF_SHARED_DEVICE_USER_IDS
from custom_components.maintenance_supporter.helpers.assignees import credited_user, keeps_turn_for
from custom_components.maintenance_supporter.helpers.import_mapping import remap_task_users
from custom_components.maintenance_supporter.models.maintenance_task import MaintenanceTask
from custom_components.maintenance_supporter.websocket.tasks import ws_complete_task
from custom_components.maintenance_supporter.websocket.users import ws_list_users

from .conftest import (
    TASK_ID_1,
    assert_ws_error,
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    get_task_store_state,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

_VECTORS = (
    Path(__file__).resolve().parents[1]
    / "custom_components"
    / "maintenance_supporter"
    / "frontend-src"
    / "__tests__"
    / "fixtures"
    / "stand-in-vectors.json"
)

ANNA, MUM, LENA, DAD = "anna", "mum", "lena", "dad"
BINS = {"assignee_pool": [ANNA, MUM, LENA], "rotation_strategy": "round_robin", "responsible_user_id": ANNA}


# ─── the rule ──────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("completed_by", "keep_turn", "stays_with"),
    [
        (ANNA, None, None),  # she did her own turn
        (MUM, None, ANNA),  # somebody of the rotation stood in
        (LENA, None, ANNA),
        (DAD, None, None),  # an account outside the rotation acts for her
        (None, None, None),  # nobody named (an automation without a user)
        (MUM, False, None),  # the dialog: the turn moves on all the same
        (DAD, True, ANNA),  # the dialog: he stood in, although he takes no turn
        (ANNA, True, None),  # her own turn is never "kept"
    ],
)
def test_who_keeps_the_turn(completed_by: str | None, keep_turn: bool | None, stays_with: str | None) -> None:
    assert keeps_turn_for(BINS, completed_by, keep_turn) == stays_with


def test_the_rule_gives_what_the_dialog_shows() -> None:
    """frontend-src/__tests__/stand-in.test.ts checks the same vectors
    against keepsTurnFor, which fills the dialog before the tap."""
    vectors = json.loads(_VECTORS.read_text(encoding="utf-8"))["vectors"]
    assert len(vectors) > 12
    for v in vectors:
        assert keeps_turn_for(v["task"], v["completed_by"], v["keep_turn"], v.get("away", ())) == v["expected"], v["note"]


def test_a_random_rotation_keeps_the_turn_too() -> None:
    assert keeps_turn_for({**BINS, "rotation_strategy": "random"}, MUM) == ANNA


@pytest.mark.parametrize("strategy", ["least_completed", "by_weekday", None, ""])
def test_rotations_that_derive_the_person_are_left_alone(strategy: str | None) -> None:
    """least_completed counts who did it, by_weekday reads the due date:
    neither has a turn to keep, and a task without a rotation has none."""
    assert keeps_turn_for({**BINS, "rotation_strategy": strategy}, MUM) is None
    assert keeps_turn_for({**BINS, "rotation_strategy": strategy}, MUM, True) is None


@pytest.mark.parametrize(
    "task",
    [
        {**BINS, "assignee_pool": [ANNA]},  # nobody to hand on to
        {**BINS, "responsible_user_id": None},  # nobody on duty
        {**BINS, "responsible_user_id": DAD},  # on duty, but not of the rotation
    ],
)
def test_no_turn_to_keep(task: dict[str, Any]) -> None:
    assert keeps_turn_for(task, MUM) is None


async def test_the_dialog_names_who_did_it(hass: HomeAssistant) -> None:
    make_global_entry(hass, extra_data={CONF_SHARED_DEVICE_USER_IDS: ["tablet"]})
    # entered on mum's phone for Anna: counts for Anna, the history keeps mum
    assert credited_user(hass, BINS, MUM, ANNA) == (ANNA, MUM)
    # "I did it" is the account itself, on a shared tablet as well
    assert credited_user(hass, BINS, MUM, MUM) == (MUM, None)
    assert credited_user(hass, BINS, "tablet", MUM) == (MUM, "tablet")
    assert credited_user(hass, BINS, None, MUM) == (MUM, None)
    # nothing named: as before
    assert credited_user(hass, BINS, MUM) == (MUM, None)
    assert credited_user(hass, BINS, "tablet") == (ANNA, "tablet")


# ─── the task model ────────────────────────────────────────────────────────


def _bins() -> MaintenanceTask:
    return MaintenanceTask(name="Empty the recycling bin", **BINS)


def test_a_stand_in_leaves_the_rotation_where_it_is() -> None:
    task = _bins()
    task.complete(completed_by=MUM, keep_turn=True)
    assert task.responsible_user_id == ANNA
    assert (task.history[-1]["completed_by"], task.history[-1]["stood_in_for"]) == (MUM, ANNA)
    # Anna does her turn the next time: now it moves on, to the next after HER
    task.complete(completed_by=ANNA)
    assert task.responsible_user_id == MUM
    assert "stood_in_for" not in task.history[-1]


def test_an_ordinary_completion_says_nothing_of_a_stand_in() -> None:
    task = _bins()
    task.complete(completed_by=ANNA)
    assert task.responsible_user_id == MUM and "stood_in_for" not in task.history[-1]


def test_an_automatic_completion_is_nobodys_stand_in() -> None:
    task = _bins()
    task.complete(auto=True, keep_turn=True)
    assert task.responsible_user_id == ANNA and "stood_in_for" not in task.history[-1]


def test_a_backfill_is_no_stand_in() -> None:
    """A completion older than the latest one moves nothing of the live
    cycle; it records no stand-in either."""
    from datetime import timedelta

    from homeassistant.util import dt as dt_util

    task = _bins()
    task.complete(completed_by=ANNA)
    task.complete(completed_by=LENA, keep_turn=True, completed_at=dt_util.now() - timedelta(days=30))
    assert task.responsible_user_id == MUM
    assert "stood_in_for" not in task.history[-1]


def test_an_import_remaps_the_person_stood_in_for() -> None:
    task = {"history": [{"type": "completed", "completed_by": "old-mum", "stood_in_for": "old-anna"}]}
    remap_task_users(task, {"old-mum": "mum", "old-anna": "anna"})
    assert task["history"][0] == {"type": "completed", "completed_by": "mum", "stood_in_for": "anna"}


# ─── through the coordinator, as every surface completes ───────────────────


async def _family(hass: HomeAssistant) -> dict[str, str]:
    """Real users: the setup prunes ids Home Assistant does not know."""
    return {name: (await hass.auth.async_create_user(name)).id for name in ("Anna", "Mum", "Lena", "Dad", "Tablet")}


async def _household(hass: HomeAssistant, who: dict[str, str], strategy: str = "round_robin", **task: Any):
    g = make_global_entry(hass, extra_data={CONF_SHARED_DEVICE_USER_IDS: [who["Tablet"]]})
    data = build_task_data(interval_days=7, last_performed="2026-01-01")
    data.update(
        assignee_pool=[who["Anna"], who["Mum"], who["Lena"]], rotation_strategy=strategy, responsible_user_id=who["Anna"]
    )
    data.update(task)
    entry = make_object_entry(hass, tasks={TASK_ID_1: data}, name="Recycling bin", uid="bin", object_id="objid_bin")
    await setup_integration(hass, g, entry)
    return entry


def _last(hass: HomeAssistant, entry) -> dict[str, Any]:
    return (get_task_store_state(hass, entry.entry_id, TASK_ID_1).get("history") or [])[-1]


def _on_duty(entry) -> str | None:
    return entry.data["tasks"][TASK_ID_1].get("responsible_user_id")


async def test_the_issue_mum_completes_annas_turn(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], source="notification_action")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["stood_in_for"]) == (who["Mum"], who["Anna"])
    assert _on_duty(entry) == who["Anna"], "Anna still has her turn; it was Lena's before"
    assert entry.runtime_data.coordinator.merged_task(TASK_ID_1)["responsible_user_id"] == who["Anna"]


async def test_anna_does_her_own_turn(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Anna"], source="panel")
    await hass.async_block_till_done()
    assert "stood_in_for" not in _last(hass, entry)
    assert _on_duty(entry) == who["Mum"]


async def test_an_account_outside_the_rotation_acts_for_the_person_on_duty(hass: HomeAssistant) -> None:
    """Dad takes no turn; he ticks the chores off. The rotation moves on as
    it always did, or a household run from one parent's account would be
    stuck on the first child."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Dad"], source="button")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert done["completed_by"] == who["Dad"] and "stood_in_for" not in done
    assert _on_duty(entry) == who["Mum"]


async def test_the_shared_tablet_counts_for_the_person_on_duty_and_moves_on(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Tablet"], source="panel")
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Anna"], who["Tablet"])
    assert "stood_in_for" not in done and _on_duty(entry) == who["Mum"]


async def test_on_the_tablet_the_dialog_says_mum_did_it(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(
        TASK_ID_1, completed_by=who["Tablet"], done_by=who["Mum"], source="panel"
    )
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"], done["stood_in_for"]) == (who["Mum"], who["Tablet"], who["Anna"])
    assert _on_duty(entry) == who["Anna"]


async def test_mum_enters_it_for_anna(hass: HomeAssistant) -> None:
    """Anna did it herself and has no phone at hand: it counts for her, the
    history keeps whose account it was, and the turn moves on."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(
        TASK_ID_1, completed_by=who["Mum"], done_by=who["Anna"], source="panel"
    )
    await hass.async_block_till_done()
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"]) == (who["Anna"], who["Mum"])
    assert "stood_in_for" not in done and _on_duty(entry) == who["Mum"]


async def test_the_dialog_can_hand_the_turn_on_all_the_same(hass: HomeAssistant) -> None:
    """Anna is away for weeks: mum does it and unticks "Anna keeps the turn"."""
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], keep_turn=False, source="panel")
    await hass.async_block_till_done()
    assert "stood_in_for" not in _last(hass, entry)
    assert _on_duty(entry) == who["Mum"]


async def test_dad_can_say_he_stood_in(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Dad"], keep_turn=True, source="panel")
    await hass.async_block_till_done()
    assert _last(hass, entry)["stood_in_for"] == who["Anna"] and _on_duty(entry) == who["Anna"]


async def test_least_completed_is_left_to_its_counts(hass: HomeAssistant) -> None:
    """It always was fair to a stand-in: mum's completion counts for mum, so
    Anna, with none, is still the one who did it least."""
    who = await _family(hass)
    entry = await _household(hass, who, "least_completed")
    await entry.runtime_data.coordinator.complete_maintenance(TASK_ID_1, completed_by=who["Mum"], source="panel")
    await hass.async_block_till_done()
    assert "stood_in_for" not in _last(hass, entry)
    assert _on_duty(entry) == who["Anna"]


async def test_the_whole_story(hass: HomeAssistant) -> None:
    """Anna is out, mum stands in; the week after Anna does it; then mum's
    own turn comes, and Lena's after it. Nobody is passed over."""
    who = await _family(hass)
    entry = await _household(hass, who)
    coordinator = entry.runtime_data.coordinator
    seen = []
    for day, person in (("2026-03-02", "Mum"), ("2026-03-09", "Anna"), ("2026-03-16", "Mum"), ("2026-03-23", "Lena")):
        with freeze_time(f"{day} 18:00:00"):
            await coordinator.complete_maintenance(TASK_ID_1, completed_by=who[person], source="panel")
            await hass.async_block_till_done()
        seen.append(next(name for name, uid in who.items() if uid == _on_duty(entry)))
    assert seen == ["Anna", "Mum", "Lena", "Anna"]


# ─── the completion dialog's command ───────────────────────────────────────


async def _ws_complete(hass: HomeAssistant, entry, account: str, **extra: Any):
    conn = make_ws_connection()
    conn.user.id = account
    msg = {"id": 1, "type": "maintenance_supporter/task/complete", "entry_id": entry.entry_id, "task_id": TASK_ID_1, **extra}
    # through the schema: an unknown key would be refused there
    await call_ws_handler(ws_complete_task, hass, conn, ws_complete_task._ws_schema(msg))
    await hass.async_block_till_done()
    return conn


async def test_the_command_takes_both_answers(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    assert_ws_success(await _ws_complete(hass, entry, who["Dad"], done_by=who["Lena"], keep_turn=True))
    done = _last(hass, entry)
    assert (done["completed_by"], done["completed_via"], done["stood_in_for"]) == (who["Lena"], who["Dad"], who["Anna"])
    assert _on_duty(entry) == who["Anna"]


async def test_the_command_alone_follows_the_rule(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    assert_ws_success(await _ws_complete(hass, entry, who["Mum"]))
    assert _last(hass, entry)["stood_in_for"] == who["Anna"] and _on_duty(entry) == who["Anna"]


async def test_nobody_outside_the_task_can_be_named(hass: HomeAssistant) -> None:
    """The dialog offers the people the task is shared with. Dad is not one
    of them, so mum cannot put his name on it; nothing is recorded."""
    who = await _family(hass)
    entry = await _household(hass, who)
    assert_ws_error(await _ws_complete(hass, entry, who["Mum"], done_by=who["Dad"]), "invalid_input")
    assert not get_task_store_state(hass, entry.entry_id, TASK_ID_1).get("history")
    assert _on_duty(entry) == who["Anna"]


async def test_an_account_may_always_name_itself(hass: HomeAssistant) -> None:
    who = await _family(hass)
    entry = await _household(hass, who)
    assert_ws_success(await _ws_complete(hass, entry, who["Dad"], done_by=who["Dad"]))
    done = _last(hass, entry)
    assert done["completed_by"] == who["Dad"] and "completed_via" not in done


async def test_the_members_list_marks_a_shared_device(hass: HomeAssistant) -> None:
    """The dialog must not offer the kitchen tablet as a person."""
    who = await _family(hass)
    await _household(hass, who)
    conn = make_ws_connection()
    await call_ws_handler(ws_list_users, hass, conn, {"id": 1, "type": "maintenance_supporter/users/list"})
    users = {user["id"]: user for user in assert_ws_success(conn)["users"]}
    assert users[who["Tablet"]]["is_shared_device"] is True
    assert "is_shared_device" not in users[who["Mum"]]
