"""Passed or failed: a completion that says how the work went (D#321).

Testing a smoke alarm, tripping the RCD, the yearly look at the fire
extinguisher: such a task is done either way, but the two outcomes are not
the same thing. A task can ask for the result when it is completed
(``ask_result``); the history entry keeps the answer (``result``).

For a failed one the task says what follows (``on_fail``):

* ``due``: one task of the same object becomes due at once (the replacement
  of the device that failed its test);
* ``pause`` / ``pause_self``: tasks of the object, and the task itself, that
  pause until that task is done (nobody tests and cleans a device that is
  to be replaced). Each carries ``paused_for``: the id of every task it waits
  for, with the day the test failed (two tests of one object can each name
  another task to be done). Completing such a task (or skipping it) ends that
  wait, and with the last one the task starts again with a fresh cycle. A
  pause somebody set by hand has no such marker and stays.

The failed completion counts as done like any other: the next test comes
after the task's interval, there are not two reminders for one device.

Where nobody can be asked (a reminder's button, a tag, a to-do list, voice)
the completion is recorded without a result, and nothing follows.

The rules live in ``coordinator.complete_maintenance`` (the one point every
completion passes); this module holds the shapes and the pure parts.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date, timedelta
from typing import TYPE_CHECKING, Any

from ..const import MAX_TASKS_PER_OBJECT, CompletionResult
from .dates import parse_iso_date

if TYPE_CHECKING:
    # The pause helper imports this module, and the models import the
    # helpers: the shape is for the type checker only.
    from ..models.shapes import OnFail

ASK_RESULT_KEY = "ask_result"
ON_FAIL_KEY = "on_fail"
#: On a paused task: the tasks whose completion ends the pause, each with the
#: day its test failed (``{id: "YYYY-MM-DD"}``).
PAUSED_FOR_KEY = "paused_for"

#: The answers, in the order they are asked.
COMPLETION_RESULTS: tuple[str, ...] = tuple(str(result) for result in CompletionResult)

#: An id is a uuid4 hex; anything longer is not one of ours.
_MAX_ID_LENGTH = 64


def asks_result(task: Mapping[str, Any] | None) -> bool:
    """Does completing *task* ask whether it passed or failed?"""
    return task is not None and task.get(ASK_RESULT_KEY) is True


def clean_result(value: object) -> str | None:
    """A completion's result as it is stored: one of the answers, or None."""
    return value if isinstance(value, str) and value in COMPLETION_RESULTS else None


def _clean_id(value: object) -> str | None:
    return value if isinstance(value, str) and 0 < len(value) <= _MAX_ID_LENGTH else None


def sanitize_on_fail(
    value: object,
    *,
    own_id: str | None = None,
    known_ids: frozenset[str] | set[str] | None = None,
) -> OnFail | None:
    """Clean an ``on_fail`` rule; None when it names no task to make due.

    ``known_ids``: the object's task ids. Given, a task of another object (a
    copied form, a hand-edited backup) is dropped; None checks the shape
    only, for the callers that do not know the object. ``own_id``: the task
    the rule is on, which neither follows itself nor is listed among the
    others (``pause_self`` says that).
    """
    if not isinstance(value, Mapping):
        return None

    def known(task_id: str | None) -> bool:
        return task_id is not None and task_id != own_id and (known_ids is None or task_id in known_ids)

    due = _clean_id(value.get("due"))
    if not known(due):
        return None
    assert due is not None
    rule: OnFail = {"due": due}
    raw_pause = value.get("pause")
    pause: list[str] = []
    for item in raw_pause if isinstance(raw_pause, list) else []:
        task_id = _clean_id(item)
        if known(task_id) and task_id != due and task_id not in pause:
            assert task_id is not None
            pause.append(task_id)
    if pause:
        rule["pause"] = pause[:MAX_TASKS_PER_OBJECT]
    if value.get("pause_self") is True:
        rule["pause_self"] = True
    return rule


def cap_result_fields(
    task_data: dict[str, Any],
    *,
    own_id: str | None = None,
    known_ids: frozenset[str] | set[str] | None = None,
) -> None:
    """Clean ``ask_result`` and ``on_fail`` on a task dict, in place.

    Only a True is stored for the question (absence is "does not ask"), and
    what follows a failed result needs the question: without it nobody says
    that it failed.
    """
    if task_data.get(ASK_RESULT_KEY) is not True:
        task_data.pop(ASK_RESULT_KEY, None)
        task_data.pop(ON_FAIL_KEY, None)
        return
    if ON_FAIL_KEY not in task_data:
        return
    rule = sanitize_on_fail(task_data[ON_FAIL_KEY], own_id=own_id or _clean_id(task_data.get("id")), known_ids=known_ids)
    if rule is None:
        task_data.pop(ON_FAIL_KEY)
    else:
        task_data[ON_FAIL_KEY] = rule


def on_fail_of(task: Mapping[str, Any] | None, *, own_id: str | None = None) -> OnFail | None:
    """What follows a failed result of *task* (None: nothing, or it does not ask)."""
    if not asks_result(task):
        return None
    assert task is not None
    return sanitize_on_fail(task.get(ON_FAIL_KEY), own_id=own_id)


def follow_up_day(last_performed: object, today: date) -> date:
    """The day a failed result makes the follow-up task due: today. A task
    done today already is due tomorrow: a date is no later than the
    completion of its own day (``Schedule.next_due`` reads a postponement
    only when it is after the last completion)."""
    return today + timedelta(days=1) if isinstance(last_performed, str) and last_performed[:10] >= today.isoformat() else today


def clean_waits(value: object) -> dict[str, str]:
    """A ``paused_for`` as it is stored: task id to the day the test failed,
    without what is neither (a hand-edited backup)."""
    if not isinstance(value, Mapping):
        return {}
    waits = {tid: day for raw, day in value.items() if (tid := _clean_id(raw)) is not None and isinstance(day, str) and parse_iso_date(day)}
    return dict(list(waits.items())[:MAX_TASKS_PER_OBJECT])


def waits_of(task: Mapping[str, Any]) -> dict[str, str]:
    """What a paused task waits for: task id to the day its test failed.
    Empty for a pause set by hand and for a task that is not paused."""
    return clean_waits(task.get(PAUSED_FOR_KEY)) if task.get("paused_at") is not None else {}


def waiting_for(tasks: Mapping[str, Mapping[str, Any]], task_id: str, *, done: str | None = None) -> list[str]:
    """The tasks paused until *task_id* is done; with ``done`` (the day it
    was, ``YYYY-MM-DD``) those whose test had failed by then: a job done
    before the failure is no answer to it."""
    waiting: list[str] = []
    for tid, task in tasks.items():
        failed = waits_of(task).get(task_id) if isinstance(task, Mapping) else None
        if failed is not None and (done is None or failed <= done):
            waiting.append(tid)
    return waiting


def without_wait(task: Mapping[str, Any], task_id: str) -> dict[str, Any]:
    """*task* no longer waiting for *task_id*. With nothing left to wait for
    the marker goes; whether the pause goes too is the caller's."""
    new_task = dict(task)
    left = {tid: day for tid, day in waits_of(task).items() if tid != task_id}
    if left:
        new_task[PAUSED_FOR_KEY] = left
    else:
        new_task.pop(PAUSED_FOR_KEY, None)
    return new_task


def without_references(task: Mapping[str, Any], gone_id: str) -> dict[str, Any] | None:
    """*task* without what points at the task *gone_id* (deleted, or moved to
    another object), or None when it points at nothing of it.

    A rule that made the gone task due goes as a whole; one that only paused
    it keeps the rest. A task that waited for it alone stays paused, as a
    pause somebody set: it is resumed by hand.
    """
    changed = False
    new_task = dict(task)
    rule = task.get(ON_FAIL_KEY)
    if isinstance(rule, Mapping):
        if rule.get("due") == gone_id:
            new_task.pop(ON_FAIL_KEY)
            changed = True
        elif isinstance(rule.get("pause"), list) and gone_id in rule["pause"]:
            kept = [tid for tid in rule["pause"] if tid != gone_id]
            new_rule = {key: value for key, value in rule.items() if key != "pause"}
            if kept:
                new_rule["pause"] = kept
            new_task[ON_FAIL_KEY] = new_rule
            changed = True
    if gone_id in waits_of(task):
        new_task = without_wait(new_task, gone_id)
        changed = True
    return new_task if changed else None


def scrub_references(tasks: Mapping[str, Mapping[str, Any]], gone_id: str) -> dict[str, dict[str, Any]]:
    """The tasks of *tasks* that pointed at *gone_id*, without the pointer
    (see :func:`without_references`); empty when none did."""
    changed: dict[str, dict[str, Any]] = {}
    for tid, task in tasks.items():
        if tid == gone_id or not isinstance(task, Mapping):
            continue
        cleaned = without_references(task, gone_id)
        if cleaned is not None:
            changed[tid] = cleaned
    return changed


def detach(task: dict[str, Any]) -> dict[str, Any]:
    """*task* as it leaves its object (``task/move``): the tasks its rule
    names stay behind, and so does the one it waited for. In place."""
    task.pop(ON_FAIL_KEY, None)
    task.pop(PAUSED_FOR_KEY, None)
    return task


def remap_references(tasks: dict[str, dict[str, Any]], id_map: Mapping[str, str]) -> None:
    """Point the rules of copied tasks at the copies (an imported backup, a
    duplicated or replaced object: every task got a fresh id). In place;
    *tasks* is keyed by the NEW ids, *id_map* is old → new. A task that did
    not come along is dropped from the rule, and a pause that waited for
    one stays as a plain pause."""
    for new_id, task in tasks.items():
        rule = task.get(ON_FAIL_KEY)
        if isinstance(rule, Mapping):
            mapped: dict[str, Any] = {"due": id_map.get(str(rule.get("due")))}
            if isinstance(rule.get("pause"), list):
                mapped["pause"] = [id_map[tid] for tid in rule["pause"] if isinstance(tid, str) and tid in id_map]
            if rule.get("pause_self") is True:
                mapped["pause_self"] = True
            task[ON_FAIL_KEY] = mapped
        waits = {id_map[tid]: day for tid, day in waits_of(task).items() if tid in id_map}
        task.pop(PAUSED_FOR_KEY, None)
        if waits:
            task[PAUSED_FOR_KEY] = waits
        cap_result_fields(task, own_id=new_id, known_ids=set(tasks))
