"""WebSocket handlers for export, import, CSV, QR, and templates."""

from __future__ import annotations

import csv
import json as json_mod
import logging
from collections.abc import Callable, Mapping
from functools import lru_cache, partial
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from ..const import (
    CONF_OBJECT,
    CONF_OBJECT_MANUFACTURER,
    CONF_OBJECT_MODEL,
    CONF_PARTS,
    CONF_TASKS,
    DOMAIN,
    MAX_IMPORT_PAYLOAD_BYTES,
    MAX_JSON_IMPORT_PAYLOAD_BYTES,
)
from ..export import build_settings_export
from ..helpers.aggregate import object_name
from ..helpers.completion_requirements import quick_complete_on
from ..helpers.csv_handler import async_export_history_csv, export_object_records_csv, export_objects_csv
from ..helpers.dates import parse_iso_date
from ..helpers.home_profile import async_home_profile
from ..helpers.i18n import request_language
from ..helpers.import_mapping import TASK_NAMES_KEY, async_attach_move_hints
from ..helpers.object_names import object_named
from ..helpers.parts import MAX_CONSUMES_PER_TASK, link_quantity
from ..helpers.qr_generator import (
    _ACTION_ICON_MAP,
    build_qr_url,
    generate_qr_svg,
    generate_qr_svg_data_uri,
)
from ..helpers.template_usage import templates_in_use
from ..helpers.update_state import async_version_state
from ..helpers.user_orphans import async_prune_task_user_orphans
from ..helpers.ws_errors import send_translated_error
from . import ID_FIELD, _get_object_entries, _load_object_entry, _load_object_task
from .io_import import (
    _LINEAGE_KEYS,
    _LINEAGE_WORDS,
    _apply_settings_import,
    _as_dry_run,
    _create_or_plan,
    _finish_import,
    _import_answer,
    _import_object,
    _import_order,
    _import_problems,
    _ImportRun,
    _nfc_duplicate,
    _parts_by_name,
    _PlannedObjects,
    _read_import_file,
    _report_lost_lineage,
    _Where,
)

# Names that moved to io_import.py and are still imported from here (tests).
from .io_import import _TASK_FIELD_TYPES as _TASK_FIELD_TYPES
from .io_import import _TRIGGER_CHANGE_KEYS as _TRIGGER_CHANGE_KEYS
from .io_import import _iso_marker as _iso_marker
from .io_import import _links_fell_together as _links_fell_together
from .io_import import _sanitize_history as _sanitize_history

_LOGGER = logging.getLogger(__name__)


# What an import does with a file lives in ``io_import.py``; the commands
# here call it. The lineage is the one part of an import that writes config
# entries itself (:meth:`_ImportLineage.finish`), and a surface's direct
# entry writes are counted per file (tests/test_domain_layer.py), so it has
# stayed with the commands. Why objects are created in dependency order and
# their ids remapped: see "Replace lineage + shared pools" in io_import.py.
class _ImportLineage:
    """Old→new entry ids (and part ids) of one import run."""

    def __init__(self, hass: HomeAssistant, objects: list[Any], planned: _PlannedObjects | None = None) -> None:
        self._hass = hass
        # A dry run: the objects it would have created (see _PlannedObjects).
        self._planned = planned
        self.payload_ids = {
            str(o["entry_id"]) for o in objects if isinstance(o, dict) and isinstance(o.get("entry_id"), str) and o["entry_id"]
        }
        self.entry_ids: dict[str, str] = {}
        self.part_ids: dict[str, dict[str, str]] = {}
        self._pending: list[tuple[str, dict[str, str]]] = []
        # Per created object: the field of each reference :meth:`finish`
        # found lost, by the sentence it reported (for a dry run's paths).
        self.lost_fields: dict[str, dict[str, str]] = {}
        # What the payload calls its objects and their parts, for the
        # warnings about links that could not be kept.
        self._names: dict[str, str] = {}
        self._part_names: dict[str, dict[str, str]] = {}
        for o in objects:
            if not isinstance(o, dict) or not isinstance(o.get("entry_id"), str) or not o["entry_id"]:
                continue
            obj = o.get("object")
            self._names[o["entry_id"]] = str(obj.get("name") or "").strip() if isinstance(obj, dict) else ""
            parts = o.get("parts")
            self._part_names[o["entry_id"]] = {
                str(p["id"]): str(p.get("name") or "").strip() for p in (parts if isinstance(parts, list) else []) if isinstance(p, dict) and p.get("id")
            }

    def _live(self, entry_id: str) -> bool:
        return self._hass.config_entries.async_get_entry(entry_id) is not None

    def apply(self, import_obj: dict[str, Any], obj_data: dict[str, Any]) -> dict[str, str]:
        """Set the lineage ids on a new object dict; returns the references to
        a payload object that is not created yet (resolved by :meth:`finish`).

        An id outside the payload is kept verbatim (a same-instance partial
        restore keeps it valid; a stale one degrades gracefully at read
        time). A payload id maps to the object's new entry id; until that
        exists it falls back to a live object with the old id, else None.
        """
        pending: dict[str, str] = {}
        for key in _LINEAGE_KEYS:
            old = obj_data.get(key)
            if not isinstance(old, str) or not old:
                import_obj[key] = None
                continue
            if old not in self.payload_ids:
                import_obj[key] = old
                continue
            new = self.entry_ids.get(old)
            if new is None:
                pending[key] = old
                new = old if self._live(old) else None
            import_obj[key] = new
        return pending

    def created(self, old_entry_id: Any, new_entry_id: str, part_id_map: dict[str, str], pending: dict[str, str]) -> None:
        if isinstance(old_entry_id, str) and old_entry_id:
            self.entry_ids[old_entry_id] = new_entry_id
            self.part_ids[old_entry_id] = dict(part_id_map)
        if pending:
            self._pending.append((new_entry_id, pending))

    def existing(self, obj_entry: Any) -> None:
        """A payload object was skipped because an object of its name is
        there already: for the rest of the run its old id means that object,
        and its parts the parts of the same name there.

        The links of the objects that are created then reach it: a child
        keeps its parent, a task its parts in the shared pool, a successor
        the object it replaced. They were dropped without a word, and the
        text sent again (the first send's objects are "there already" in the
        second) could never bring them back (bug review 2026-12-05, D10-5).
        """
        old = obj_entry.get("entry_id") if isinstance(obj_entry, dict) else None
        obj = obj_entry.get("object") if isinstance(obj_entry, dict) else None
        if not isinstance(old, str) or not old or not isinstance(obj, dict) or old in self.entry_ids:
            return
        found = object_named(self._hass, str(obj.get("name") or ""), archived=bool(obj.get("archived_at")))
        if found is not None:
            self.entry_ids[old] = found.entry_id
            self.part_ids[old] = _parts_by_name(obj_entry.get("parts"), found.data.get(CONF_PARTS))
            return
        # In a dry run the object of that name may be one this run would
        # have created: a real run finds it above.
        planned = self._planned.named(str(obj.get("name") or ""), archived=bool(obj.get("archived_at"))) if self._planned is not None else None
        if planned is not None:
            self.entry_ids[old] = planned["entry_id"]
            self.part_ids[old] = _parts_by_name(obj_entry.get("parts"), planned["parts"])

    def link_rewriter(self, own_old_entry_id: str, part_id_map: dict[str, str], lost: list[str] | None = None) -> Any:
        """The rewrite for one object's part links (helpers.parts.map_part_links):
        own links follow the fresh part ids, a pool link to a payload object
        follows that object's new ids (or the object of its name that is
        there already, :meth:`existing`), a link to a live object (a
        same-instance import) stays, the rest is dropped rather than left
        pointing nowhere. ``lost`` collects, in words, each link into
        another object's pool that was dropped. The links come back with the
        file's quantity; the caller stores each list through
        :func:`_links_as_stored`."""

        def _rewrite(link: dict[str, Any]) -> dict[str, Any] | None:
            target = self._target(own_old_entry_id, part_id_map, link)
            if target is None:
                owner = str(link.get("entry_id") or "").strip()
                if lost is not None and owner and owner != own_old_entry_id:
                    lost.append(self._lost_link(owner, str(link.get("part_id") or ""), found=owner in self.entry_ids))
                return None
            new_owner, new_part = target
            if new_owner is None:
                return {"part_id": new_part, "quantity": link.get("quantity", 1)}
            return {**link, "entry_id": new_owner, "part_id": new_part}

        return _rewrite

    def _target(self, own_old_entry_id: str, part_id_map: dict[str, str], link: Mapping[str, Any]) -> tuple[str | None, str] | None:
        """Where a part link of the file points after the import: ``(owner,
        part id)``, the owner None for a part of the object itself. None =
        it reaches nothing here."""
        owner = str(link.get("entry_id") or "").strip()
        part_id = str(link.get("part_id") or "")
        if not owner or owner == own_old_entry_id:
            return (None, part_id_map[part_id]) if part_id in part_id_map else None
        new_owner = self.entry_ids.get(owner)
        owner_parts = self.part_ids.get(owner) or {}
        if new_owner is not None and part_id in owner_parts:
            return new_owner, owner_parts[part_id]
        if self._live(owner):
            return owner, part_id
        return None

    def used_parts_rewriter(self, own_old_entry_id: str, part_id_map: dict[str, str]) -> Callable[[list[Any]], list[dict[str, Any]]]:
        """The rewrite for the parts ONE history entry recorded. The ids follow
        the lineage like a task's links: only the object's own were mapped, so
        after a restore an entry that used a part of another object's pool
        named ids that are gone, and editing or deleting it booked nothing
        back (review 2026-12-06, M5). A link that reaches nothing stays as it
        was written: it is the record of what was used, by name.

        The list is stored the way a completion stores it: at most
        MAX_CONSUMES_PER_TASK links, one per part (the last wins), each with
        a quantity that is a number. What the entry recorded besides (name,
        price) stays."""

        def _rewrite(links: list[Any]) -> list[dict[str, Any]]:
            out: dict[tuple[str | None, str], dict[str, Any]] = {}
            for link in links[:MAX_CONSUMES_PER_TASK]:
                if not isinstance(link, dict):
                    continue
                part_id = str(link.get("part_id") or "").strip()
                if not part_id:
                    continue
                owner: str | None = str(link.get("entry_id") or "").strip()
                if not owner or owner == own_old_entry_id:
                    owner = None
                target = self._target(own_old_entry_id, part_id_map, link)
                if target is not None:
                    owner, part_id = target
                kept = {**link, "part_id": part_id, "quantity": link_quantity(link.get("quantity", 1))}
                kept.pop("entry_id", None)
                if owner is not None:
                    kept["entry_id"] = owner
                out[(owner, part_id)] = kept
            return list(out.values())

        return _rewrite

    def _lost_link(self, owner: str, part_id: str, *, found: bool) -> str:
        """Why a link into another object's pool could not be kept."""
        if owner not in self.payload_ids:
            return "the object that holds the part is not in the file"
        owner_name = self._names.get(owner) or "another object"
        part_name = (self._part_names.get(owner) or {}).get(part_id) or "a part"
        if found:
            return f"{owner_name!r} has no part {part_name!r} here"
        return f"{part_name!r} belongs to {owner_name!r}, which was not imported"

    def finish(self, *, write: bool = True) -> dict[str, list[str]]:
        """Point the references to objects created LATER at their new ids.
        Returns, per created object, the references that reach nothing: the
        object they name was neither imported nor found here.

        ``write=False`` (a dry run): only what would be lost; no object
        exists to be changed."""
        lost: dict[str, list[str]] = {}
        for new_entry_id, refs in self._pending:
            entry = self._hass.config_entries.async_get_entry(new_entry_id) if write else None
            if write and entry is None:
                continue
            for key, old in refs.items():
                if old not in self.entry_ids and not self._live(old):
                    whom = self._names.get(old) or "the object it names"
                    sentence = f"{_LINEAGE_WORDS[key]} dropped — {whom!r} was not imported"
                    lost.setdefault(new_entry_id, []).append(sentence)
                    self.lost_fields.setdefault(new_entry_id, {})[sentence] = key
            if entry is None:
                continue
            obj = dict(entry.data.get(CONF_OBJECT) or {})
            changed = {key: self.entry_ids[old] for key, old in refs.items() if old in self.entry_ids}
            if not changed:
                continue
            obj.update(changed)
            self._hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_OBJECT: obj})
            if "parent_entry_id" in changed:
                # The via_device hierarchy is built when entities are added.
                self._hass.config_entries.async_schedule_reload(new_entry_id)
        if not write:
            return lost
        # A retired object imported without its successor pointer (the CSV
        # carries only the predecessor) gets it back from the successor.
        created = set(self.entry_ids.values())
        for new_entry_id in created:
            successor = self._hass.config_entries.async_get_entry(new_entry_id)
            pred_id = (successor.data.get(CONF_OBJECT) or {}).get("predecessor_entry_id") if successor else None
            if pred_id not in created:
                continue
            pred = self._hass.config_entries.async_get_entry(pred_id)
            pred_obj = dict((pred.data.get(CONF_OBJECT) or {}) if pred else {})
            # Also over a pointer that reaches nothing: the retired object
            # of an earlier send keeps the id its successor had in the file.
            if pred is not None and not self._live(str(pred_obj.get("replaced_by_entry_id") or "")):
                pred_obj["replaced_by_entry_id"] = new_entry_id
                self._hass.config_entries.async_update_entry(pred, data={**pred.data, CONF_OBJECT: pred_obj})
        return lost


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/version"})
@websocket_api.async_response
async def ws_version(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The running integration version, and the installed one while an update waits for a restart.

    Roadmap guard 2 — stale-bundle handshake: the panel compares `version`
    against the version esbuild stamped into its bundle and offers a reload
    when a cached old frontend is talking to a newer backend (HA's service
    worker updates stale-while-revalidate, so this happens routinely after
    updates). `restart_pending` (with `installed_version`, the manifest on
    disk) says the files were updated but Home Assistant still runs the old
    code — the panel then asks for a restart instead (helpers/update_state).
    """
    connection.send_result(msg["id"], await async_version_state(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/templates",
        # v2.21.1: the caller's UI language — template/task names arrive
        # localized. Falls back to the server language.
        vol.Optional("language"): vol.All(str, vol.Length(max=10)),
    }
)
@websocket_api.async_response
async def ws_get_templates(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return all maintenance templates.

    Every template is returned with a ``disabled`` flag (v2.21 gallery
    curation): the pickers hide disabled ones client-side, while the Settings
    section needs the full list to render the toggles. v2.93 adds the home
    ``profile`` (dwelling, climate, country — all derived locally) and per
    template whether the gallery recommends it and why; 2.94 ``set_up`` —
    an active object already stands for it (helpers.template_usage), so it
    is not recommended again.
    """
    from ..templates import (
        TEMPLATE_CATEGORIES,
        TEMPLATES,
        TaskTemplate,
        build_template_task,
        get_disabled_template_ids,
        localize_template_text,
        recommend_template,
        task_interval,
        template_tasks,
    )

    disabled = get_disabled_template_ids(hass)
    profile = await async_home_profile(hass)
    in_use = templates_in_use(hass)
    lang = request_language(hass, msg.get("language"))

    def task_choice(tt: TaskTemplate) -> dict[str, Any]:
        # The task as creating from the template builds it: "from a template"
        # in the task dialog made "every 365 days" of the 1st of September,
        # and dropped the season and the note, because the answer lacked them.
        built = build_template_task(
            tt,
            lang,
            hemisphere=profile.hemisphere,
            has_winter=profile.has_winter,
            country=profile.country,
            region=profile.region,
        )
        return {
            "name": built["name"],
            "type": tt.type,
            "schedule_type": tt.schedule_type,
            "interval_days": task_interval(tt, profile.country, profile.region),
            "schedule": built.get("schedule"),
            "warning_days": tt.warning_days,
            "notes": built.get("notes"),
        }

    result = {
        "categories": {cat_id: {k: v for k, v in cat.items()} for cat_id, cat in TEMPLATE_CATEGORIES.items()},
        "profile": profile.as_dict(lang),
        "templates": [
            {
                "id": t.id,
                "name": localize_template_text(t.name, lang),
                "category": t.category,
                "disabled": t.id in disabled,
                **recommend_template(t, profile, set_up=t.id in in_use),
                "tasks": [
                    task_choice(tt)
                    # What creating it here makes: winter-only tasks left
                    # out without a cold season, the country's cycle.
                    for tt in template_tasks(t, has_winter=profile.has_winter, country=profile.country, region=profile.region)
                ],
            }
            for t in TEMPLATES
        ],
    }
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/export",
        vol.Optional("format", default="json"): vol.In(["json", "yaml"]),
        vol.Optional("include_history", default=True): bool,
        # Selective export: restrict to these object entry_ids (omit = all).
        vol.Optional("entry_ids"): [ID_FIELD],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_export_data(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Export all (or a selection of) maintenance data as JSON or YAML."""
    from ..export import build_export_data, serialize_export

    fmt = msg.get("format", "json")
    include_history = msg.get("include_history", True)
    entry_ids = set(msg["entry_ids"]) if msg.get("entry_ids") else None

    # Phase 1: gather data on the event loop (accesses HA APIs); name the HA
    # users it points at so another instance can map them by name.
    data = await async_attach_move_hints(hass, build_export_data(hass, include_history=include_history, entry_ids=entry_ids))

    # Phase 2: serialize in executor (CPU-bound, no HA API calls)
    result = await hass.async_add_executor_job(serialize_export, data, fmt)

    connection.send_result(msg["id"], {"format": fmt, "data": result})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/csv/export",
        vol.Optional("entry_ids"): [ID_FIELD],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_export_csv(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Export all (or a selection of) maintenance data as CSV."""
    entry_ids = set(msg["entry_ids"]) if msg.get("entry_ids") else None
    csv_data = export_objects_csv(hass, entry_ids=entry_ids)
    connection.send_result(msg["id"], {"csv": csv_data})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/csv/history",
        vol.Optional("entry_ids"): [ID_FIELD],
        # Both inclusive, local days (YYYY-MM-DD).
        vol.Optional("date_from"): vol.Any(str, None),
        vol.Optional("date_to"): vol.Any(str, None),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_export_history_csv(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Export the history as CSV, one row per entry (D#253).

    Admin only, like the full export: it carries costs, notes and who did what.
    """
    bounds: dict[str, Any] = {}
    for field in ("date_from", "date_to"):
        raw = msg.get(field)
        if not raw:
            continue
        day = parse_iso_date(raw)
        if day is None:
            connection.send_error(msg["id"], "invalid_date", f"{field} must be YYYY-MM-DD")
            return
        bounds[field] = day
    entry_ids = set(msg["entry_ids"]) if msg.get("entry_ids") else None
    csv_data = await async_export_history_csv(hass, entry_ids, **bounds)
    connection.send_result(msg["id"], {"csv": csv_data})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/objects/csv",
        vol.Optional("entry_ids"): [ID_FIELD],
    }
)
@websocket_api.async_response
async def ws_export_objects_csv(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Export one row per maintenance object as CSV (#67), all or a selection.

    Not admin-gated: it exposes only the asset fields the panel already sends
    to every user via ``maintenance_supporter/objects`` (no cost/history).
    """
    entry_ids = set(msg["entry_ids"]) if msg.get("entry_ids") else None
    csv_data = export_object_records_csv(hass, entry_ids=entry_ids)
    connection.send_result(msg["id"], {"csv": csv_data})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/csv/import",
        vol.Required("csv_content"): str,
        vol.Optional("dry_run", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_import_csv(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Import maintenance objects from CSV content.

    ``dry_run``: go through the file and answer what an import would do,
    without creating or changing anything (see :func:`ws_import_json`).
    """
    from ..helpers.csv_handler import import_objects_csv

    dry_run = msg.get("dry_run") is True
    planned = _PlannedObjects() if dry_run else None
    csv_content = msg["csv_content"]
    # Guard against oversized payloads (max 1MB / 1000 objects)
    if len(csv_content) > MAX_IMPORT_PAYLOAD_BYTES:
        send_translated_error(connection, msg["id"], "too_large", "CSV content exceeds 1MB limit", translation_key="import_too_large", translation_placeholders={"limit": "1 MB"})
        return

    try:
        objects = import_objects_csv(csv_content, hass=hass)
    except csv.Error:
        # A NUL byte or an oversized cell raised past the handler — an
        # "unknown error" (bug audit 2026-10-16, F6).
        objects = []
    if len(objects) > 1000:
        send_translated_error(connection, msg["id"], "too_many", "CSV contains more than 1000 objects", translation_key="import_too_many", translation_placeholders={"max": "1000"})
        return

    if not objects:
        send_translated_error(connection, msg["id"], "empty_csv", "No valid objects found in CSV", translation_key="import_csv_no_objects")
        return

    created = []
    errors: list[dict[str, str]] = []
    # Where in the file each error and each created object stands, for a dry
    # run's list of problems.
    error_at: list[tuple[int, str]] = []
    created_at: list[_Where] = []
    # Rows are grouped by the source object (object_entry_id column), so a
    # replaced pair of the same name stays two objects; the pair's lineage
    # is remapped like the JSON import's (bug audit 2026-09-27).
    lineage = _ImportLineage(hass, objects, planned)
    for idx in _import_order(objects):
        obj_data = objects[idx]
        pending = lineage.apply(obj_data["object"], obj_data["object"])
        # Check for NFC tag duplicates in CSV-imported tasks
        nfc_warnings: list[str] = list(obj_data.get("warnings") or [])
        for t_data in obj_data.get("tasks", {}).values():
            nfc_val = t_data.get("nfc_tag_id")
            if nfc_val:
                nfc_warn = _nfc_duplicate(hass, nfc_val, planned)
                if nfc_warn:
                    nfc_warnings.append(nfc_warn)

        payload = {CONF_OBJECT: obj_data["object"], CONF_TASKS: obj_data["tasks"]}
        try:
            new_entry_id, refusal = await _create_or_plan(hass, payload, planned)
        except Exception:
            obj_name = obj_data.get("object", {}).get("name", f"row {idx + 1}")
            _LOGGER.exception("CSV import failed for %s", obj_name)
            errors.append({"name": obj_name, "reason": "unexpected error"})
            error_at.append((idx, f"objects[{idx}]"))
            continue
        if new_entry_id is not None:
            lineage.created(obj_data.get("entry_id"), new_entry_id, {}, pending)
            entry_info: dict[str, Any] = {
                "entry_id": new_entry_id,
                "name": obj_data["object"].get("name", ""),
                "task_count": len(obj_data["tasks"]),
            }
            if nfc_warnings:
                entry_info["warnings"] = nfc_warnings
            created.append(entry_info)
            # A CSV's objects are groups of rows: the place is the object,
            # counted in the order the file first names each.
            created_at.append(_Where(idx))
        else:
            obj_name = obj_data.get("object", {}).get("name", f"row {idx + 1}")
            errors.append({"name": obj_name, "reason": refusal or "unknown"})
            error_at.append((idx, f"objects[{idx}]"))
            if refusal == "already_configured":
                lineage.existing(obj_data)
    _report_lost_lineage(created, lineage.finish(write=not dry_run), log=not dry_run)
    if created and not dry_run:
        # The JSON import's sweep: a person no user here is cleared now, not
        # at the next restart (bug audit 2026-10-16).
        await async_prune_task_user_orphans(hass)

    resp: dict[str, Any] = {
        "imported": created,
        "total": len(objects),
        "created": len(created),
    }
    if errors:
        resp["errors"] = errors
    if dry_run:
        _as_dry_run(resp, _import_problems(errors, error_at, created, created_at))
    connection.send_result(msg["id"], resp)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings/export",
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_export_settings(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Export the global entry's settings as JSON.

    The objects export deliberately excludes the global scope (groups, saved
    views, vacation, notification/budget settings, feature toggles) — this is
    its second half. Import goes through the regular json/import command,
    which recognizes the ``global_settings`` section.
    """
    data = await async_attach_move_hints(hass, build_settings_export(hass))
    connection.send_result(msg["id"], {"format": "json", "data": json_mod.dumps(data, indent=2)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/json/import",
        vol.Required("json_content"): str,
        vol.Optional("dry_run", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_import_json(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Import maintenance objects from JSON or YAML content (from /export).

    ``dry_run``: go through the file exactly as an import does and answer
    what it would do, without creating or changing anything. An import
    creates object after object and cannot be taken back as a whole: a file
    that fails halfway leaves the first half behind. The dry run is this
    same function, with every write left out: no setting is stored, no
    document made, and where an object would be created the flow step's own
    shaping and name rule are run instead (:meth:`_PlannedObjects.plan`). The
    answer has the fields of an import's, ``created`` counting what would
    be created, plus ``dry_run`` and ``problems`` (:func:`_import_problems`).
    """
    from ..templates import KNOWN_TEMPLATE_IDS

    dry_run = msg.get("dry_run") is True
    planned = _PlannedObjects() if dry_run else None
    raw = msg["json_content"]
    if len(raw) > MAX_JSON_IMPORT_PAYLOAD_BYTES:
        send_translated_error(connection, msg["id"], "too_large", "Content exceeds 10MB limit", translation_key="import_too_large", translation_placeholders={"limit": "10 MB"})
        return

    # Parsed, and its shape checked BEFORE any setting changes.
    file = await _read_import_file(hass, connection, msg["id"], raw)
    if file is None:
        return

    # A settings export (see export.build_settings_export) may travel alone or
    # alongside an objects payload — apply it first either way.
    settings_applied: list[str] = []
    if file.has_settings:
        settings_applied = _apply_settings_import(
            hass, file.data["global_settings"], user_map=file.user_map, task_names=file.data.get(TASK_NAMES_KEY), write=not dry_run
        )

    if not file.objects and not settings_applied:
        send_translated_error(connection, msg["id"], "empty", "No objects found in JSON", translation_key="import_no_objects")
        return

    run = _ImportRun(
        hass=hass,
        file=file,
        user_id=connection.user.id if connection.user else None,
        planned=planned,
        lineage=_ImportLineage(hass, file.objects, planned),
        known_templates=KNOWN_TEMPLATE_IDS,
    )
    for idx in _import_order(file.objects):
        await _import_object(run, idx)
    problems = await _finish_import(run)
    connection.send_result(msg["id"], _import_answer(run, settings_applied, problems))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/qr/generate",
        vol.Required("entry_id"): ID_FIELD,
        vol.Optional("task_id"): ID_FIELD,
        vol.Optional("action", default="view"): vol.In(["view", "complete", "quick_complete"]),
        vol.Optional("url_mode", default="server"): vol.In(["server", "local", "companion"]),
        vol.Optional("base_url"): vol.All(vol.Url(), vol.Length(max=512)),
    }
)
@websocket_api.async_response
async def ws_generate_qr(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Generate a QR code for a maintenance object or task."""
    task_id = msg.get("task_id")
    task_name = None

    if task_id:
        ctx = _load_object_task(hass, connection, msg)
        if ctx is None:
            return
        entry, _rd, task = ctx
        task_name = task.get("name", "")
    else:
        obj_entry = _load_object_entry(hass, connection, msg)
        if obj_entry is None:
            return
        entry = obj_entry

    obj_data = entry.data.get(CONF_OBJECT, {})

    action = msg.get("action", "view")
    url_mode = msg.get("url_mode", "server")
    base_url = msg.get("base_url")
    try:
        url = build_qr_url(
            hass,
            entry.entry_id,
            task_id=task_id,
            action=action,
            base_url_override=base_url,
            url_mode=url_mode,
        )
    except ValueError as err:
        send_translated_error(connection, msg["id"], "no_url", str(err), translation_key="qr_no_url")
        return

    icon = _ACTION_ICON_MAP.get(action)
    gen_fn = partial(generate_qr_svg_data_uri, url, border=2, icon=icon)
    svg_data_uri = await hass.async_add_executor_job(gen_fn)

    connection.send_result(
        msg["id"],
        {
            "svg_data_uri": svg_data_uri,
            "url": url,
            "label": {
                "object_name": object_name(entry),
                "manufacturer": obj_data.get(CONF_OBJECT_MANUFACTURER, ""),
                "model": obj_data.get(CONF_OBJECT_MODEL, ""),
                "task_name": task_name,
            },
        },
    )


# Batch QR generation — used by the "Print QR codes" panel section.
#
# Typical household: 20-30 tasks × 2 actions = 40-60 QRs. Benchmarked at
# ~40 ms each with icon embed (HIGH ECC) → 2.5 s for 60, 7 s for 200.
# The raw SVG is ~32 KB each, so 200 × 32 KB = ~6 MB over the websocket;
# we cap at 200 to keep the payload bounded and the print layout sane
# (generous 6 QRs/A4 page = 34 pages).
_MAX_BATCH_QRS = 200


# LRU cache keyed on (url, icon). Two users printing the same task twice
# in a session hit this cache; so does re-running the batch after
# narrowing the filter. Bounded size so long-running HA instances with
# thousands of task-action combos can't grow the cache forever.
@lru_cache(maxsize=512)
def _cached_qr_svg(url: str, icon: str | None) -> str:
    return generate_qr_svg(url, border=2, icon=icon)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maintenance_supporter/qr/batch_generate",
        vol.Optional("entry_ids"): vol.All(
            [ID_FIELD],
            vol.Length(max=1000),
        ),
        vol.Optional("task_ids"): vol.All(
            [ID_FIELD],
            vol.Length(max=2000),
        ),
        vol.Required("actions"): vol.All(
            [vol.In(["view", "complete", "skip", "quick_complete"])],
            vol.Length(min=1, max=4),
        ),
        vol.Optional("url_mode", default="server"): vol.In(["server", "local", "companion"]),
        vol.Optional("base_url"): vol.All(vol.Url(), vol.Length(max=512)),
    }
)
@websocket_api.async_response
async def ws_batch_generate_qr(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Generate multiple QR codes in one call for the print-all-QRs page.

    Resolves (entry × task × action) combinations and returns SVG strings
    ready to inline into a printable grid. Empty ``entry_ids`` / ``task_ids``
    filters mean "all" at that level.
    """
    # Resolve target entries (always exclude the global config entry).
    all_entries = _get_object_entries(hass)
    entry_filter = msg.get("entry_ids")
    if entry_filter:
        wanted = set(entry_filter)
        entries = [e for e in all_entries if e.entry_id in wanted]
    else:
        entries = all_entries

    # Build the flat (entry_id, object_name, task_id, task_name) target list,
    # honouring the optional task_ids filter.
    task_filter = set(msg["task_ids"]) if msg.get("task_ids") else None
    targets: list[tuple[str, str, str, str, bool]] = []
    for entry in entries:
        obj_name = object_name(entry)
        tasks_data = entry.data.get(CONF_TASKS, {})
        for task_id, task_data in tasks_data.items():
            if task_filter is not None and task_id not in task_filter:
                continue
            has_quick = quick_complete_on(task_data)
            targets.append((entry.entry_id, obj_name, task_id, task_data.get("name", ""), has_quick))

    actions: list[str] = msg["actions"]
    # A quick-complete code only for tasks with *Quick complete* on — for the
    # others it would just open the complete dialog (#192, #233).
    pairs = [(target, action) for target in targets for action in actions if action != "quick_complete" or target[4]]
    total = len(pairs)
    if total == 0:
        connection.send_result(msg["id"], {"qrs": [], "total": 0})
        return
    if total > _MAX_BATCH_QRS:
        connection.send_error(
            msg["id"],
            "too_many",
            f"Batch would produce {total} QR codes; the per-request cap is "
            f"{_MAX_BATCH_QRS}. Narrow the object/task/action filter.",
        )
        return

    url_mode = msg.get("url_mode", "server")
    base_url = msg.get("base_url")

    # Generate URL first (fast), then offload the SVG encoding to the executor
    # since it's CPU-bound (~30-40 ms/QR). Each SVG passes through the LRU
    # cache so re-runs after a filter change are near-instant.
    results: list[dict[str, Any]] = []
    for (entry_id, obj_name, task_id, task_name, _has_quick), action in pairs:
        try:
            url = build_qr_url(
                hass,
                entry_id,
                task_id=task_id,
                action=action,
                base_url_override=base_url,
                url_mode=url_mode,
            )
        except ValueError:
            # No HA URL configured — skip this row rather than fail the
            # whole batch. "server" mode is the only path that raises;
            # "companion" and "local" always resolve.
            continue
        icon = _ACTION_ICON_MAP.get(action)  # None for "skip" (no icon)
        svg = await hass.async_add_executor_job(_cached_qr_svg, url, icon)
        results.append(
            {
                "entry_id": entry_id,
                "task_id": task_id,
                "object_name": obj_name,
                "task_name": task_name,
                "action": action,
                "svg": svg,
            }
        )

    connection.send_result(msg["id"], {"qrs": results, "total": len(results)})
