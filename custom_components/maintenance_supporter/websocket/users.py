"""WebSocket handlers for user management."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from ..const import (
    CONF_SHARED_DEVICE_USER_IDS,
    CONF_TASKS,
    DOMAIN,
    MAX_META_LENGTH,
)
from ..helpers.aggregate import get_runtime_data, get_task_results, object_name
from ..helpers.assignees import task_is_for
from ..helpers.entry_tasks import write_task
from ..helpers.global_options import get_global_options
from ..helpers.member_display import member_display
from ..helpers.permissions import require_write, user_may_write
from ..helpers.rotation_turns import with_current_assignee
from ..helpers.sanitize import normalize_people
from ..helpers.task_apply import note_task_edit
from . import (
    ID_FIELD,
    _build_task_summary,
    _get_merged_tasks,
    _get_object_entries,
    _load_object_task,
)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/users/list"})
@websocket_api.async_response
async def ws_list_users(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return list of HA users for task assignment.

    Returns users with their basic info for frontend selector.
    Filters out system users (is_active=False, system_generated=True).
    """
    users_data = []
    # Only admins receive the is_admin / is_owner flags. A non-admin caller gets
    # just id + name (needed for the assignee selector and name display) so they
    # cannot enumerate who is an admin/owner via this command.
    caller_is_admin = connection.user is not None and connection.user.is_admin
    # #169 follow-up: every caller gets the avatar (initials + colour) — the
    # resolved value, i.e. the admin override or the name/id-derived default.
    options = get_global_options(hass)
    # #293: the completion dialog offers "done by" and must not offer an
    # account several people use (Settings → Shared devices) as a person.
    shared_devices = set(options.get(CONF_SHARED_DEVICE_USER_IDS) or [])

    for user in await hass.auth.async_get_users():
        # Filter out system users and inactive users
        if not user.is_active or user.system_generated:
            continue

        entry: dict[str, Any] = {"id": user.id, "name": user.name, **member_display(options, user.id, user.name)}
        if user.id in shared_devices:
            entry["is_shared_device"] = True
        if caller_is_admin:
            entry["is_admin"] = user.is_admin
            entry["is_owner"] = user.is_owner
        users_data.append(entry)

    connection.send_result(msg["id"], {"users": users_data})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/task/assign_user",
        vol.Required("entry_id"): ID_FIELD,
        vol.Required("task_id"): ID_FIELD,
        vol.Optional("user_id"): vol.Any(vol.All(str, vol.Length(max=MAX_META_LENGTH)), None),  # None = unassign
    }
)
@require_write
@websocket_api.async_response
async def ws_assign_user(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Assign or unassign a user to a task."""
    ctx = _load_object_task(hass, connection, msg)
    if ctx is None:
        return
    entry, _rd, _task = ctx
    task_id = msg["task_id"]

    user_id = msg.get("user_id")

    # Validate user exists if provided — BEFORE touching entry.data. This is
    # the handler's only await; reading the tasks after it means a concurrent
    # writer landing during the auth lookup (e.g. a completing task persisting
    # its rotation) can't be reverted by a stale whole-map write (the
    # migration-race class, bug audit 2026-07-11).
    if user_id:
        user = await hass.auth.async_get_user(user_id)
        if user is None:
            connection.send_error(msg["id"], "invalid_user", "User not found")
            return

    # Fresh read AFTER the await (see above) — the task may have vanished.
    fresh = entry.data.get(CONF_TASKS, {}).get(task_id)
    if fresh is None:
        connection.send_error(msg["id"], "not_found", "Task not found")
        return
    task = dict(fresh)
    task["responsible_user_id"] = user_id
    # The rule of every write (normalize_people): nobody (None or "") is
    # absence, and a rotation keeps someone of its pool on duty (unassigning,
    # or a user outside the pool, picks its first).
    normalize_people(task)
    user_id = task.get("responsible_user_id")
    # The one note of an edit (helpers/task_apply): the trace's "Responsible"
    # line, and the reminder handed to the new person (bug audit 2026-11-08,
    # N8-2).
    note_task_edit(hass, entry.entry_id, task_id, fresh, task)

    # Patch only this task's key onto a fresh read — never write back a map
    # snapshot from before an await.
    write_task(hass, entry, task_id, task)

    # Refresh coordinator
    rd = get_runtime_data(hass, entry.entry_id)
    if rd and rd.coordinator:
        await rd.coordinator.async_refresh_now()

    connection.send_result(msg["id"], {"success": True, "user_id": user_id})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/tasks/by_user",
        vol.Required("user_id"): vol.All(str, vol.Length(max=MAX_META_LENGTH)),
    }
)
@websocket_api.async_response
async def ws_tasks_by_user(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return all tasks meant for a user across all objects: theirs, and
    shared ones nobody is responsible for (helpers/assignees)."""
    user_id = msg["user_id"]
    # Authorization: a user may query their OWN assignments; querying another
    # user's requires write access (admin or operator) — prevents a plain user
    # from enumerating another user's task assignments.
    if connection.user is None or (user_id != connection.user.id and not user_may_write(hass, connection)):
        connection.send_error(msg["id"], "unauthorized", "Not authorized to view another user's tasks")
        return
    entries = _get_object_entries(hass)
    result = []

    for entry in entries:
        ct_tasks = get_task_results(hass, entry.entry_id)
        tasks_data = _get_merged_tasks(entry)
        obj_name = object_name(entry)

        for tid, tdata in tasks_data.items():
            # A rotation by weekday is for the person of the due date, which
            # only the published result knows (review 2026-12-06, H4).
            ct = ct_tasks.get(tid)
            if task_is_for(with_current_assignee(tdata, ct.next_due if ct is not None else None), user_id):
                task_summary = _build_task_summary(hass, tid, tdata, ct_tasks.get(tid))
                task_summary["object_name"] = obj_name
                task_summary["entry_id"] = entry.entry_id
                result.append(task_summary)

    connection.send_result(msg["id"], {"tasks": result})
