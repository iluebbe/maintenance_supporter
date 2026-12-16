"""Changing an object: its details, its pause, its removal."""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

from ..const import (
    CONF_OBJECT,
    CONF_OBJECT_AREA,
    CONF_OBJECT_DOCUMENTATION_URL,
    CONF_OBJECT_INSTALLATION_DATE,
    CONF_OBJECT_MANUFACTURER,
    CONF_OBJECT_MIRROR_TODO,
    CONF_OBJECT_MODEL,
    CONF_OBJECT_NAME,
    CONF_OBJECT_NOTES,
    CONF_OBJECT_PLACE,
    CONF_OBJECT_REMIND_ON_SITE,
    CONF_OBJECT_SERIAL_NUMBER,
    CONF_OBJECT_WARRANTY_EXPIRY,
    CONF_TASKS,
)
from ..helpers import todo_mirror
from ..helpers.aggregate import get_runtime_data, get_store, is_object_entry, name_or_title
from ..helpers.device_link import is_maintenance_device
from ..helpers.device_swap import move_tasks_to_device, old_device_ids, predecessor_device_ids
from ..helpers.entity_rename import migrate_object_unique_ids
from ..helpers.global_options import cleanup_group_refs
from ..helpers.object_names import name_changed_onto_taken
from ..helpers.pause import build_resumed_entry_data
from ..helpers.sanitize import cap_object_fields, sanitize_mirror_todo_entities
from ..helpers.url_safety import is_safe_url
from ..helpers.ws_errors import UNSAFE_URL_MESSAGE
from .errors import DomainError, parse_day, pause_until

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

# The details of an object that are stored as sent (after the checks below),
# by the name a caller sends them under.
_PLAIN_FIELDS: dict[str, str] = {
    "area_id": CONF_OBJECT_AREA,
    "place": CONF_OBJECT_PLACE,
    "remind_on_site": CONF_OBJECT_REMIND_ON_SITE,
    "manufacturer": CONF_OBJECT_MANUFACTURER,
    "model": CONF_OBJECT_MODEL,
    "serial_number": CONF_OBJECT_SERIAL_NUMBER,
    "installation_date": CONF_OBJECT_INSTALLATION_DATE,
    "warranty_expiry": CONF_OBJECT_WARRANTY_EXPIRY,
    "documentation_url": CONF_OBJECT_DOCUMENTATION_URL,
    "notes": CONF_OBJECT_NOTES,
}


def object_entry(hass: HomeAssistant, entry_id: str) -> ConfigEntry:
    """The entry of an object (not the global one, not another integration's)."""
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or not is_object_entry(entry):
        raise DomainError(
            "not_found",
            f"No maintenance object found for entry_id {entry_id}.",
            translation_key="object_not_found",
            translation_placeholders={"entry_id": entry_id},
        )
    return entry


# ─── checks shared by creating and updating ──────────────────────────────


def clean_object_dates(fields: dict[str, Any]) -> None:
    """A present ``installation_date`` / ``warranty_expiry`` (#67) as
    ``YYYY-MM-DD``, in place: a compact "20261001" was kept as typed."""
    for field in ("installation_date", "warranty_expiry"):
        if fields.get(field):
            fields[field] = parse_day(fields[field], field=field).isoformat()


def object_mirror_lists(hass: HomeAssistant, fields: Mapping[str, Any]) -> list[str]:
    """#273: the object's to-do lists, cleaned like a task's (todo.* ids,
    deduped, capped). One of our own lists is refused."""
    mirrors = sanitize_mirror_todo_entities(fields.get("mirror_todo_entities"))
    error = todo_mirror.mirror_todo_error(hass, mirrors)
    if error:
        raise DomainError("invalid_mirror_todo", error)
    return mirrors


def check_device_link(
    hass: HomeAssistant,
    fields: dict[str, Any],
    *,
    self_entry_id: str | None,
    stored: Mapping[str, Any] | None = None,
) -> None:
    """Check ``ha_device_id`` / ``parent_entry_id``.

    The parent chain is walked upwards so an A->B->A cycle (which would make
    the via_device hierarchy unresolvable) is refused at write time.

    ``stored`` is the object being updated: a value it already holds was
    checked when it was written and is not checked again. The edit dialog
    re-sends both on every save, and an object whose parent had been deleted
    could not be saved at all (``invalid_parent``, bug audit 2026-10-16, W3);
    a parent that is gone by now is cleared in ``fields`` instead.
    """
    stored = stored or {}
    if (device_id := fields.get("ha_device_id")) and device_id != stored.get("ha_device_id"):
        device = dr.async_get(hass).async_get(device_id)
        if device is None:
            raise DomainError("invalid_device", f"No HA device {device_id!r}")
        # A device of our own domain is never a valid link target: it is this
        # object's own maintenance device (or a sibling object's). The picker
        # cannot exclude them, and ours carries the SAME NAME as the appliance
        # — three prod objects spent months linked to their own doppelgänger
        # before anyone noticed. For object hierarchy there is parent_entry_id.
        if is_maintenance_device(hass, device):
            raise DomainError(
                "self_link_device",
                "That device belongs to Maintenance Supporter itself (the object's "
                "maintenance twin, not the appliance) — pick the device owned by the "
                "appliance's integration; it usually carries the same name",
            )

    parent_id = fields.get("parent_entry_id")
    if parent_id and parent_id == stored.get("parent_entry_id"):
        if not is_object_entry(hass.config_entries.async_get_entry(parent_id)):
            fields["parent_entry_id"] = None
        return
    if parent_id:
        parent = hass.config_entries.async_get_entry(parent_id)
        if not is_object_entry(parent):
            raise DomainError("invalid_parent", f"No maintenance object {parent_id!r}")
        if self_entry_id is not None:
            cursor: str | None = parent_id
            for _ in range(20):
                if cursor == self_entry_id:
                    raise DomainError("invalid_parent", "Parent chain would form a cycle")
                cur = hass.config_entries.async_get_entry(cursor) if cursor else None
                cursor = (cur.data.get(CONF_OBJECT, {}) or {}).get("parent_entry_id") if cur else None
                if not cursor:
                    break


# ─── update ──────────────────────────────────────────────────────────────


async def async_update_object(
    hass: HomeAssistant,
    entry: ConfigEntry,
    changes: Mapping[str, Any],
    *,
    user_id: str | None,
) -> dict[str, Any]:
    """Change the details of an object; only the fields in ``changes``.

    Returns ``{"device_swap": …}`` when the object moved to another device
    and its tasks' sensors followed, else ``{}``.

    ``user_id`` is who asks: completion actions that follow the object to a
    new device are stamped with it.
    """
    fields = dict(changes)

    if "name" in fields:
        fields["name"] = fields["name"].strip()
        if not fields["name"]:
            raise DomainError("invalid_input", "Name must not be empty", translation_key="name_empty")
        # The same name rule as every create path (helpers.object_names): a
        # rename onto another object's name went through, and the next
        # create of that name — or a replace under it — failed confusingly
        # (bug audit 2026-09-27). Only a CHANGED name is checked: the dialog
        # re-sends the name on every save, and the successor of a replace
        # legitimately shares its archived predecessor's name.
        if name_changed_onto_taken(hass, entry, fields["name"]):
            raise DomainError("invalid_input", "Another object already has this name", translation_key="object_name_taken")

    for key in ("manufacturer", "model", "serial_number"):
        if fields.get(key):
            fields[key] = fields[key].strip() or None

    clean_object_dates(fields)

    # v1.4.0 (#43): documentation_url
    if "documentation_url" in fields:
        if fields["documentation_url"] is not None:
            fields["documentation_url"] = (fields["documentation_url"] or "").strip() or None
        if fields["documentation_url"] and not is_safe_url(fields["documentation_url"]):
            raise DomainError("invalid_url", UNSAFE_URL_MESSAGE, translation_key="unsafe_url")

    # v1.4.10 (#46): notes — strip but keep newlines, empty -> None
    if fields.get("notes") is not None and "notes" in fields:
        fields["notes"] = fields["notes"].strip() or None

    # 2.19: device link / parent hierarchy
    check_device_link(hass, fields, self_entry_id=entry.entry_id, stored=entry.data.get(CONF_OBJECT) or {})

    # Every check is done before the first thing is written: a refused list
    # used to leave the entity ids of a rename migrated and the name not.
    mirrors = object_mirror_lists(hass, fields) if "mirror_todo_entities" in fields else None

    new_data = dict(entry.data)
    obj = dict(new_data.get(CONF_OBJECT, {}))

    if "name" in fields:
        # Per-task unique_ids embed the object's name slug — migrate the
        # entity registry on rename or the next reload orphans every entity.
        migrate_object_unique_ids(hass, entry, obj.get(CONF_OBJECT_NAME), fields["name"])
        obj[CONF_OBJECT_NAME] = fields["name"]
    for field, key in _PLAIN_FIELDS.items():
        if field in fields:
            obj[key] = fields[field]
    mirror_changed = False
    if mirrors is not None:
        mirror_changed = mirrors != (obj.get(CONF_OBJECT_MIRROR_TODO) or [])
        if mirrors:
            obj[CONF_OBJECT_MIRROR_TODO] = mirrors
        else:
            obj.pop(CONF_OBJECT_MIRROR_TODO, None)

    # 2.19: entity->device attachment only changes on entity re-add, so a
    # changed link/parent needs an entry reload (scheduled below).
    device_link_changed = False
    swap_report = None
    new_device = fields.get("ha_device_id")
    if new_device and new_device != obj.get("ha_device_id"):
        # A new device for this object (the appliance was replaced, or
        # re-paired and came back under a new id): its sensor triggers,
        # completion actions and adopted-task fingerprints follow it.
        tasks = dict(new_data.get(CONF_TASKS) or {})
        away_from = old_device_ids(obj, tasks.values(), new_device) | predecessor_device_ids(hass, obj, new_device)
        moved_tasks, swap_report = move_tasks_to_device(hass, tasks, away_from, new_device, user_id=user_id)
        new_data[CONF_TASKS] = moved_tasks
    for key in ("ha_device_id", "parent_entry_id"):
        if key in fields and fields[key] != obj.get(key):
            obj[key] = fields[key]
            device_link_changed = True

    # Safety net: cap user strings on persist so this write path matches the
    # create path (which caps via the config flow) and tasks (cap_task_fields).
    cap_object_fields(obj)
    new_data[CONF_OBJECT] = obj
    hass.config_entries.async_update_entry(entry, data=new_data, title=name_or_title(obj, entry.title))
    if device_link_changed:
        hass.config_entries.async_schedule_reload(entry.entry_id)
    else:
        # The other open panels and cards: their subscription pushes on a
        # coordinator update, and this write is none — a rename showed there
        # after the next 5-minute refresh (bug audit 2026-10-16, W5).
        rd = get_runtime_data(hass, entry.entry_id)
        if rd is not None and rd.coordinator is not None:
            rd.coordinator.async_update_listeners()
    if mirror_changed:
        # #273: the tasks' rows move to the object's new lists on the next pass.
        todo_mirror.schedule_rearm(hass)
        todo_mirror.schedule_check(hass)

    return {"device_swap": swap_report.as_dict()} if swap_report is not None else {}


# ─── delete ──────────────────────────────────────────────────────────────


async def async_delete_object(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Remove an object with its tasks, parts, documents and history."""
    await hass.config_entries.async_remove(entry.entry_id)
    cleanup_group_refs(hass, entry_id=entry.entry_id)


# ─── pause and resume ────────────────────────────────────────────────────


async def async_pause_object(hass: HomeAssistant, entry: ConfigEntry, until: Any = None) -> dict[str, Any]:
    """Pause an object for a season (journey N3).

    Its tasks stay visible and read ``paused``: schedules freeze, triggers
    tear down, nothing notifies. ``until`` (a day ahead, optional) resumes
    it on that day; without it the pause holds until it is resumed.

    Returns ``{"paused_at": …, "paused_until": …}``.
    """
    obj = dict(entry.data.get(CONF_OBJECT, {}))
    if obj.get("archived_at") is not None:
        raise DomainError("archived", "An archived object cannot be paused", translation_key="archived_cannot_pause")
    if obj.get("paused_at") is not None:
        raise DomainError("already_paused", "Object already paused", translation_key="already_paused")

    last_day = pause_until(until)

    now_iso = dt_util.now().isoformat()
    obj["paused_at"] = now_iso
    obj["paused_until"] = last_day

    new_data = dict(entry.data)
    new_data[CONF_OBJECT] = obj
    hass.config_entries.async_update_entry(entry, data=new_data)

    # Reload so triggers tear down and every entity repaints as paused.
    await hass.config_entries.async_reload(entry.entry_id)
    return {"paused_at": now_iso, "paused_until": last_day or None}


async def async_resume_object(hass: HomeAssistant, entry: ConfigEntry, *, undo: bool = False) -> None:
    """End an object's pause: its recurring tasks start a fresh cycle today.

    The same core as the coordinator's ``paused_until`` resume: the pool pump
    comes back with a clean slate, not five months overdue. With ``undo``
    (taking back a pause just made) the tasks keep their dates.
    """
    obj = entry.data.get(CONF_OBJECT, {})
    if obj.get("paused_at") is None:
        raise DomainError("not_paused", "Object is not paused", translation_key="not_paused")

    store = get_store(hass, entry.entry_id)
    new_data = build_resumed_entry_data(dict(entry.data), store, dt_util.now().date().isoformat(), fresh_cycle=not undo)
    hass.config_entries.async_update_entry(entry, data=new_data)
    if store is not None:
        await store.async_save()

    await hass.config_entries.async_reload(entry.entry_id)
