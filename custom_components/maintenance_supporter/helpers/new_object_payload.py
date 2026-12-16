"""What the ``websocket`` flow step stores for a new object.

Every object that does not come from a form (an import, a duplicate, a
replacement, a template) is created through ``config_flow.async_step_websocket``
with the object, its tasks and its parts as data. The step shapes them before
it stores them: strings capped, the schedule in its stored form, parts through
the rules of the part commands.

That shaping lives here, apart from the step, so that an import's dry run
(``websocket/io_import.py``) runs the very same code and can say what the step would
do without creating anything.
"""

from __future__ import annotations

from typing import Any

from ..const import CONF_OBJECT, CONF_TASKS
from .parts import PartValidationError, normalize_part, portable_order, portable_stock
from .sanitize import cap_object_fields, cap_task_fields
from .schedule import normalize_task_storage


def shaped_object(user_input: dict[str, Any]) -> dict[str, Any]:
    """The object record of a new entry: a copy, its strings capped."""
    obj_data = dict(user_input.get(CONF_OBJECT, {}))
    cap_object_fields(obj_data)
    return obj_data


def shaped_tasks_and_parts(user_input: dict[str, Any], today_iso: str) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    """The tasks and parts of a new entry, as they are stored.

    Stamp ``created_at`` on tasks that lack it so next_due has a stable
    anchor (issue #30). Imports from CSV/JSON go through this chokepoint
    regardless of format. Cap every task's strings so imports can't bypass
    the WS-schema length limits.
    """
    tasks = dict(user_input.get(CONF_TASKS, {}))
    for task_id, td in list(tasks.items()):
        if not isinstance(td, dict):
            continue
        new_td = dict(td)
        if "created_at" not in new_td:
            new_td["created_at"] = today_iso
        # The completion action's owner survives: this step only receives
        # server-built task dicts — object duplicate / replace copy stored
        # tasks, and the JSON import stamps the importing admin itself
        # (a file-supplied owner is never kept). Stripping it here made a
        # copied operator action run with system rights (bug audit
        # 2026-09-27).
        cap_task_fields(new_td, keep_action_owner=True)
        # Store recurrence in the canonical nested `schedule` shape — this is
        # the CSV/JSON import chokepoint (schedule-model v2).
        tasks[task_id] = normalize_task_storage(new_td)

    # Spare parts: re-validate each imported definition through the same
    # normalizer the WS CRUD uses (bad entries are dropped, not fatal).
    parts_in = user_input.get("parts")
    parts: dict[str, dict[str, Any]] = {}
    if isinstance(parts_in, dict):
        for pid, praw in parts_in.items():
            try:
                part = normalize_part({**praw, "id": pid})
            except (PartValidationError, TypeError):
                continue
            # A backup's stock rides along; the entry's first setup moves
            # it into the Store.
            part.update(portable_stock(part, praw))
            part.update(portable_order(praw))
            parts[part["id"]] = part
    return tasks, parts
