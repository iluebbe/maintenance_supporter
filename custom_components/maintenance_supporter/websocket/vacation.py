"""WebSocket endpoints for vacation mode (v1.2.0)."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from ..const import (
    CONF_OBJECT,
    DOMAIN,
    MAX_VACATION_EXEMPT_TASKS,
    VACATION_BUFFER_DAYS_RANGE,
)
from ..domain import vacation as domain_vacation
from ..domain.errors import DomainError
from ..helpers.aggregate import object_name
from ..helpers.pause import is_task_inert
from ..helpers.vacation import compute_preview, get_vacation_state
from ..helpers.ws_errors import send_domain_error
from . import ID_FIELD, _get_merged_tasks, _get_object_entries


def _state_payload(hass: HomeAssistant) -> dict[str, Any]:
    """Serialise the current VacationState for the wire."""
    return get_vacation_state(hass).as_wire_dict()


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/vacation/state"})
@websocket_api.async_response
async def ws_vacation_state(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the current vacation configuration + active flag."""
    connection.send_result(msg["id"], _state_payload(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/vacation/update",
        vol.Optional("enabled"): bool,
        vol.Optional("start"): vol.Any(vol.All(str, vol.Length(max=10)), None),
        vol.Optional("end"): vol.Any(vol.All(str, vol.Length(max=10)), None),
        vol.Optional("buffer_days"): vol.All(int, vol.Range(min=VACATION_BUFFER_DAYS_RANGE[0], max=VACATION_BUFFER_DAYS_RANGE[1])),
        vol.Optional("exempt_task_ids"): vol.All(
            [ID_FIELD],
            vol.Length(max=MAX_VACATION_EXEMPT_TASKS),
        ),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_vacation_update(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Patch vacation config on the global entry. Partial updates allowed."""
    changes = {key: value for key, value in msg.items() if key not in ("id", "type")}
    try:
        domain_vacation.update_vacation(hass, changes)
    except DomainError as err:
        send_domain_error(connection, msg["id"], err)
        return
    connection.send_result(msg["id"], _state_payload(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/vacation/preview"})
@websocket_api.async_response
async def ws_vacation_preview(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the projected impact of the currently-configured vacation.

    Even works when the toggle is off — useful for the "Preview impact"
    button before the user enables it. A vacation without start/end returns
    an empty list.
    """
    state = get_vacation_state(hass)

    # If the user is previewing without enabling, still compute against the
    # currently-stored dates. Caller is responsible for passing dates via
    # /update first if they want a live preview during date entry.
    if state.start is None or state.end is None:
        connection.send_result(msg["id"], {"rows": [], "window_end": None})
        return

    # Hand the preview each task's MERGED dict (static + Store) so it builds
    # the real MaintenanceTask — a hand-picked flat subset dropped
    # due_override, the seasonal window, the planned anchor and one-time due
    # dates (bug audit 2026-09-26, DRY BR-A1). Inert tasks (archived,
    # disabled, paused object) fire nothing during the absence either, so
    # they are no preview rows.
    tasks: list[dict[str, Any]] = []
    for entry in _get_object_entries(hass):
        obj_name = object_name(entry)
        obj = entry.data.get(CONF_OBJECT, {})
        for task_id, task_data in _get_merged_tasks(entry).items():
            if is_task_inert(task_data, obj):
                continue
            tasks.append(
                {
                    **task_data,
                    "task_id": task_id,
                    "entry_id": entry.entry_id,
                    "object_name": obj_name,
                    "task_name": task_data.get("name", ""),
                }
            )

    rows = compute_preview(state, tasks)
    connection.send_result(
        msg["id"],
        {
            "rows": rows,
            "window_end": state.window_end.isoformat() if state.window_end else None,
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/vacation/end_now"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_vacation_end_now(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Disable vacation mode immediately, preserve the date config for reuse."""
    try:
        domain_vacation.end_vacation_now(hass)
    except DomainError as err:
        send_domain_error(connection, msg["id"], err)
        return
    connection.send_result(msg["id"], _state_payload(hass))


__all__ = [
    "ws_vacation_end_now",
    "ws_vacation_preview",
    "ws_vacation_state",
    "ws_vacation_update",
]
