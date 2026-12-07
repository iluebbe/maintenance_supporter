"""WebSocket handlers for export, import, CSV, QR, and templates."""

from __future__ import annotations

import csv
import json as json_mod
import logging
import re
from collections.abc import Callable, Mapping
from datetime import UTC, datetime, timedelta
from functools import lru_cache, partial
from typing import Any
from uuid import uuid4
from uuid import uuid4 as _uuid4

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, valid_entity_id
from homeassistant.util import dt as dt_util

from ..const import (
    ARCHIVE_REASON_OBJECT,
    BATTERY_FLEET_ASK_CELLS,
    BATTERY_FLEET_DUE_WITHOUT_SENSOR,
    BATTERY_FLEET_EXCLUDED,
    BATTERY_FLEET_INCLUDED,
    BATTERY_FLEET_OBJECT_FLAG,
    BATTERY_FLEET_REMOVED_PARTS,
    BATTERY_FLEET_TASK_FLAG,
    BATTERY_FLEET_TRACK_SELF_CHARGING,
    CONF_GROUPS,
    CONF_OBJECT,
    CONF_OBJECT_MANUFACTURER,
    CONF_OBJECT_MODEL,
    CONF_PARTS,
    CONF_SAVED_FILTER_VIEWS,
    CONF_TASKS,
    CONF_VACATION_BUFFER_DAYS,
    CONF_VACATION_ENABLED,
    CONF_VACATION_END,
    CONF_VACATION_EXEMPT_TASK_IDS,
    CONF_VACATION_START,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    HISTORY_DETAIL_CHARS,
    MAX_COST,
    MAX_DOCS_PER_OBJECT,
    MAX_ENTITY_SLUG_LENGTH,
    MAX_ID_LENGTH,
    MAX_IMPORT_PAYLOAD_BYTES,
    MAX_INTERVAL_DAYS,
    MAX_JSON_IMPORT_PAYLOAD_BYTES,
    MAX_SAVED_VIEWS,
    MIN_COST,
    PARTS_COST_MODES,
)
from ..export import _NON_PORTABLE_SETTINGS, build_settings_export
from ..helpers.aggregate import check_nfc_tag_duplicate, object_name
from ..helpers.battery_fleet import LOW_LATCH_KEY, sanitize_low_latch
from ..helpers.battery_fleet_setup import FLEET_LIST_CAP, INSTALLED_CELLS_KEY, find_fleet_entry, sanitize_installed_cells
from ..helpers.battery_lifetime import REPLACEMENT_LOG_KEY, sanitize_replacement_log
from ..helpers.completion_photos import history_photo_ids
from ..helpers.completion_requirements import quick_complete_on
from ..helpers.csv_handler import async_export_history_csv, export_object_records_csv, export_objects_csv
from ..helpers.dates import canonical_iso_date, import_day, normalize_hhmm, parse_iso_date
from ..helpers.global_options import get_default_warning_days, get_global_entry, get_global_options, merge_global_options
from ..helpers.history import finite_amount, strict_amount
from ..helpers.home_profile import async_home_profile
from ..helpers.i18n import request_language
from ..helpers.import_mapping import (
    DEVICES_KEY,
    TASK_NAMES_KEY,
    USERS_KEY,
    async_attach_move_hints,
    async_user_map,
    device_map,
    remap_task_device,
    remap_task_users,
    remap_view_users,
    repair_task_refs,
    resolve_task_refs_by_name,
)
from ..helpers.notify_icons import normalize_icon
from ..helpers.object_names import object_named
from ..helpers.parts import (
    MAX_CONSUMES_PER_TASK,
    PartValidationError,
    is_part_url,
    iter_part_links,
    link_quantity,
    map_part_link_lists,
    map_part_links,
    normalize_part,
    portable_order,
    portable_stock,
    sanitize_consumes_parts,
)
from ..helpers.pause import pause_end_day
from ..helpers.phases import clamp_phase_cursor, sanitize_phase_defs, sanitize_phase_sequence
from ..helpers.qr_generator import (
    _ACTION_ICON_MAP,
    build_qr_url,
    generate_qr_svg,
    generate_qr_svg_data_uri,
)
from ..helpers.reading_slots import history_reading_values
from ..helpers.sanitize import ACTION_OWNER_KEY, sanitize_group, sanitize_mirror_todo_entities, seed_rotation_assignee
from ..helpers.saved_views import sanitize_view
from ..helpers.settings_registry import ALLOWED_SETTING_KEYS
from ..helpers.settings_sanitize import settings_write_refusal
from ..helpers.task_fields import import_due_date, import_interval_days, import_warning_days
from ..helpers.task_origin import ORIGIN_KEY, sanitize_origin
from ..helpers.template_usage import templates_in_use
from ..helpers.todo_mirror import own_lists
from ..helpers.update_state import async_version_state
from ..helpers.user_orphans import async_prune_task_user_orphans
from ..helpers.vacation import clean_exempt_task_ids, valid_buffer_days
from ..helpers.ws_errors import send_translated_error
from ..websocket.tasks import _validate_trigger_config
from . import ID_FIELD, _get_object_entries, _load_object_entry, _load_object_task

_LOGGER = logging.getLogger(__name__)


def _ref_or_none(value: Any) -> int | None:
    """#170: a reference number / counter from a backup — positive int or nothing."""
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None


def _iso_marker(value: Any) -> str | None:
    """Keep ``value`` only if it parses as an ISO date/datetime, else drop it.

    ``paused_at`` is a *marker* whose mere presence means "paused"; a garbage
    value imported from a hand-edited/foreign backup would otherwise freeze the
    object as paused forever (and a malformed ``paused_until`` means auto-resume
    never fires). Validate on import so only a real timestamp restores the state.
    """
    if not isinstance(value, str) or not value.strip():
        return None
    s = value.strip()
    try:
        datetime.fromisoformat(s.replace("Z", "+00:00"))
        return s
    except ValueError:
        return s if parse_iso_date(s) is not None else None


# The type each of these imported task fields must have (see the import loop).
_TASK_FIELD_TYPES: dict[str, type | tuple[type, ...]] = {
    "responsible_user_id": str,
    "assignee_pool": list,
    "weekday_assignees": list,
    "adaptive_config": dict,
    "schedule": dict,
    "on_complete_action": dict,
    "quick_complete_defaults": dict,
    "checklist": list,
    "labels": list,
    "required_completion_fields": list,
    "mirror_todo_entities": list,
    "mirror_todo_use_default": bool,
    "complete_when": dict,
    "notification_texts": dict,
}


_TRIGGER_CHANGE_KEYS = frozenset({"from", "to", "installed", "latest", "entity", "state"})


def _sanitize_history(history: Any) -> list[dict[str, Any]]:
    """Scrub imported history entries: drop a non-finite or out-of-range ``cost``
    (a credit — #200 — is negative and stays).

    Every live write path range-guards cost, but import copied history verbatim
    and ``json.loads``/``yaml.safe_load`` both accept ``NaN``/``Infinity``. Such
    a value would poison budget aggregation (a `+inf` fake "budget exceeded"
    alert, or `nan` silently disabling all alerts). The completion still counts;
    only the bad cost is removed.
    """
    if not isinstance(history, list):
        return []
    out: list[dict[str, Any]] = []
    dropped = 0
    for entry in history:
        if not isinstance(entry, dict):
            continue
        clean = dict(entry)
        # The timestamp is what every reader sorts, compares and parses as an
        # ISO string: a number (epoch) or junk from a hand-edited backup made
        # the next completion raise TypeError (bug audit 2026-09-27). A
        # numeric epoch is converted; an entry whose moment cannot be read at
        # all is dropped — junk text would also sort above every real date
        # and erase the anchor. An ABSENT timestamp stays as it was (readers
        # treat it as the empty string).
        if clean.get("timestamp") is not None:
            stamp = _history_timestamp(clean["timestamp"])
            if stamp is None:
                dropped += 1
                continue
            clean["timestamp"] = stamp
        # The type decides how every reader treats the entry; one that is no
        # text at all stopped the object's coordinator (bug audit
        # 2026-09-29). completed_by is looked up as a user id.
        if "type" in clean and not isinstance(clean["type"], str):
            dropped += 1
            continue
        if "completed_by" in clean and not isinstance(clean["completed_by"], str):
            clean.pop("completed_by")
        cost = clean.get("cost")
        if "cost" in clean and ((amount := strict_amount(cost)) is None or not MIN_COST <= amount <= MAX_COST):
            clean.pop("cost", None)
        # #104 bookkeeping: the parts value is money too (same NaN hole), the
        # two markers are exact values or nothing.
        parts_cost = clean.get("parts_cost")
        if "parts_cost" in clean and ((parts_amount := strict_amount(parts_cost)) is None or parts_amount < 0):
            clean.pop("parts_cost", None)
        if "purchase" in clean and clean["purchase"] is not True:
            clean.pop("purchase", None)
        if "cost_basis" in clean and clean["cost_basis"] != "use":
            clean.pop("cost_basis", None)
        # The day a reset restarted the cycle on (anchors the history edit).
        if "reset_date" in clean and (not isinstance(clean["reset_date"], str) or parse_iso_date(clean["reset_date"]) is None):
            clean.pop("reset_date", None)
        # A state rule's firing: short texts under known keys, or nothing.
        if "trigger_change" in clean:
            change = clean["trigger_change"]
            kept = (
                {k: v[:HISTORY_DETAIL_CHARS] for k, v in change.items() if k in _TRIGGER_CHANGE_KEYS and isinstance(v, str)}
                if isinstance(change, dict)
                else {}
            )
            if kept:
                clean["trigger_change"] = kept
            else:
                clean.pop("trigger_change")
        # Readings (#83 / #161 phase 2): same NaN/Infinity hole — a poisoned
        # value would break every delta after it. Malformed slot snapshots
        # are dropped item-wise, the completion itself is kept.
        rv = clean.get("reading_value")
        if rv is not None and strict_amount(rv) is None:
            clean.pop("reading_value", None)
        # Duration: text or NaN made the object's average-duration sum raise
        # on every refresh (bug audit 2026-09-26) — numeric text is kept as a
        # number, anything else dropped.
        if "duration" in clean:
            minutes = finite_amount(clean["duration"])
            if minutes is None:
                clean.pop("duration", None)
            else:
                clean["duration"] = int(minutes) if minutes.is_integer() else minutes
        if "reading_values" in clean:
            snapshot = history_reading_values(clean)
            if snapshot:
                clean["reading_values"] = snapshot
            else:
                clean.pop("reading_values", None)
        out.append(clean)
    if dropped:
        _LOGGER.warning("Import: dropped %d history entr(y/ies) without a readable timestamp or type", dropped)
    return out


def _history_timestamp(value: Any) -> str | None:
    """An imported history ``timestamp`` as an ISO string, or None.

    ISO datetime / date strings are kept verbatim (live history mixes aware
    and naive values, and readers compare them as strings); an int / float
    is taken as a Unix epoch (seconds, or milliseconds when that large) and
    converted to UTC ISO; anything else is unreadable.
    """
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
        return text
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    seconds = float(value)
    if seconds > 1e11:  # milliseconds
        seconds /= 1000
    try:
        return datetime.fromtimestamp(seconds, tz=UTC).isoformat()
    except (OverflowError, OSError, ValueError):
        return None


# ── Replace lineage + shared pools across an import (bug audit 2026-09-27) ──
#
# An import mints NEW entry ids, but objects refer to each other by entry id:
# a replacement's ``predecessor_entry_id`` (which also exempts it from the
# name rule — the successor usually keeps the old name), the retired object's
# ``replaced_by_entry_id``, a ``parent_entry_id`` and a task's part link into
# another object's pool (#111). Copied verbatim, every one of them pointed at
# the SOURCE instance's objects: a replaced pair restored onto a clean
# instance failed with "already_configured" for the active successor, and
# every shared-pool link was dropped. Objects are therefore created in
# dependency order and these ids remapped through an old→new map.

_LINEAGE_KEYS = ("predecessor_entry_id", "replaced_by_entry_id", "parent_entry_id")
#: How an import warning calls a lineage link that could not be kept.
_LINEAGE_WORDS = {
    "predecessor_entry_id": "link to the object it replaced",
    "replaced_by_entry_id": "link to its replacement",
    "parent_entry_id": "parent object",
}


def _parts_by_name(payload_parts: Any, existing_parts: Any) -> dict[str, str]:
    """Payload part id → the id of the part of the same name on an object
    that is there already. A name that two parts there carry maps to
    neither: a link must not land on a guess."""

    def key(part: Any) -> str:
        return " ".join(str(part.get("name") or "").casefold().split()) if isinstance(part, dict) else ""

    there: dict[str, list[str]] = {}
    for part_id, part in (existing_parts if isinstance(existing_parts, dict) else {}).items():
        if key(part):
            there.setdefault(key(part), []).append(str(part_id))
    return {
        str(part["id"]): there[key(part)][0]
        for part in (payload_parts if isinstance(payload_parts, list) else [])
        if isinstance(part, dict) and part.get("id") and len(there.get(key(part), ())) == 1
    }


def _links_as_stored(links: list[Any]) -> list[Any]:
    """The part links an import keeps, as a live write stores a list of them:
    at most MAX_CONSUMES_PER_TASK, one per part, the known keys, a quantity
    that is a number. The file's quantity was copied as it was, "nan"
    included (review 2026-12-06, H3), and a list as long as the file made it
    (M5). Which links are kept is the lineage's decision
    (:meth:`_ImportLineage.link_rewriter`), so the sanitizer is told that
    their parts exist."""
    known = {str(link.get("part_id") or "").strip() for link in links if isinstance(link, dict)}
    return sanitize_consumes_parts(links, foreign_part_ids=lambda _owner: known)


def _history_pool_owners(obj_entry: Any) -> set[str]:
    """Old entry ids of the pools an object's HISTORY names (the parts its
    past completions used), its own aside."""
    owners: set[str] = set()
    tasks = obj_entry.get("tasks") if isinstance(obj_entry, dict) else None
    for task in tasks if isinstance(tasks, list) else []:
        history = task.get("history") if isinstance(task, dict) else None
        for hist_entry in history if isinstance(history, list) else []:
            used = hist_entry.get("used_parts") if isinstance(hist_entry, dict) else None
            for link in used if isinstance(used, list) else []:
                if isinstance(link, dict) and isinstance(link.get("entry_id"), str) and link["entry_id"]:
                    owners.add(link["entry_id"])
    owners.discard(str(obj_entry.get("entry_id") or "") if isinstance(obj_entry, dict) else "")
    return owners


def _object_dependencies(obj_entry: Any) -> set[str]:
    """Old entry ids an import payload object needs created BEFORE it: the
    object it replaced and the owners of the pools its tasks draw on."""
    deps: set[str] = set()
    if not isinstance(obj_entry, dict):
        return deps
    obj_data = obj_entry.get("object")
    pred = obj_data.get("predecessor_entry_id") if isinstance(obj_data, dict) else None
    if isinstance(pred, str) and pred:
        deps.add(pred)
    tasks = obj_entry.get("tasks")
    for task in tasks if isinstance(tasks, list) else []:
        if isinstance(task, dict):
            deps.update(str(link["entry_id"]) for link in iter_part_links(task) if link.get("entry_id"))
    deps.discard(str(obj_entry.get("entry_id") or ""))
    return deps


def _import_order(objects: list[Any]) -> list[int]:
    """Indexes of ``objects``, each after the payload objects it depends on
    (:func:`_object_dependencies`); otherwise the payload order. A cycle is
    broken where it closes (those references then fall back per key)."""
    by_old: dict[str, int] = {}
    for idx, obj_entry in enumerate(objects):
        old = obj_entry.get("entry_id") if isinstance(obj_entry, dict) else None
        if isinstance(old, str) and old:
            by_old.setdefault(old, idx)
    needs = [{by_old[d] for d in _object_dependencies(o) if d in by_old} for o in objects]
    # A pool that only the history names (the task draws on another part by
    # now) is created first as well, so the entries that used it can follow
    # its new ids (review 2026-12-06, M5). Only a pool owner that needs
    # nothing itself: such an edge can close no circle with a real
    # dependency, so none of those is ever the one that gets broken.
    deps = [
        sorted(need | {by_old[d] for d in _history_pool_owners(o) if d in by_old and not needs[by_old[d]]} - {idx})
        for idx, (o, need) in enumerate(zip(objects, needs, strict=True))
    ]
    order: list[int] = []
    done: set[int] = set()
    for root in range(len(objects)):
        if root in done:
            continue
        on_stack = {root}
        stack = [(root, iter(deps[root]))]
        while stack:
            node, pending = stack[-1]
            nxt = next(pending, None)
            if nxt is None:
                stack.pop()
                on_stack.discard(node)
                done.add(node)
                order.append(node)
            elif nxt not in done and nxt not in on_stack:
                on_stack.add(nxt)
                stack.append((nxt, iter(deps[nxt])))
    return order


class _ImportLineage:
    """Old→new entry ids (and part ids) of one import run."""

    def __init__(self, hass: HomeAssistant, objects: list[Any]) -> None:
        self._hass = hass
        self.payload_ids = {
            str(o["entry_id"]) for o in objects if isinstance(o, dict) and isinstance(o.get("entry_id"), str) and o["entry_id"]
        }
        self.entry_ids: dict[str, str] = {}
        self.part_ids: dict[str, dict[str, str]] = {}
        self._pending: list[tuple[str, dict[str, str]]] = []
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
        if found is None:
            return
        self.entry_ids[old] = found.entry_id
        self.part_ids[old] = _parts_by_name(obj_entry.get("parts"), found.data.get(CONF_PARTS))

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

    def finish(self) -> dict[str, list[str]]:
        """Point the references to objects created LATER at their new ids.
        Returns, per created object, the references that reach nothing: the
        object they name was neither imported nor found here."""
        lost: dict[str, list[str]] = {}
        for new_entry_id, refs in self._pending:
            entry = self._hass.config_entries.async_get_entry(new_entry_id)
            if entry is None:
                continue
            for key, old in refs.items():
                if old not in self.entry_ids and not self._live(old):
                    whom = self._names.get(old) or "the object it names"
                    lost.setdefault(new_entry_id, []).append(f"{_LINEAGE_WORDS[key]} dropped — {whom!r} was not imported")
            obj = dict(entry.data.get(CONF_OBJECT) or {})
            changed = {key: self.entry_ids[old] for key, old in refs.items() if old in self.entry_ids}
            if not changed:
                continue
            obj.update(changed)
            self._hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_OBJECT: obj})
            if "parent_entry_id" in changed:
                # The via_device hierarchy is built when entities are added.
                self._hass.config_entries.async_schedule_reload(new_entry_id)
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


def _report_lost_lineage(created: list[dict[str, Any]], lost: dict[str, list[str]]) -> None:
    """Add :meth:`_ImportLineage.finish`'s losses to the objects' warnings."""
    for info in created:
        if words := lost.get(info["entry_id"]):
            info["warnings"] = [*info.get("warnings", []), *words]
            for warning in words:
                _LOGGER.warning("Import of %s: %s", info.get("name"), warning)


def _stamp_imported_action_owner(task_data: dict[str, Any], user_id: str | None) -> None:
    """A completion action restored from a file runs as the IMPORTING admin.

    The file's ``configured_by`` is never trusted — it could name any user,
    an admin included (json/import is admin-only, but the file may come from
    anywhere). Stamping the admin who imported it keeps the SEC-2 model
    ("every action runs as a real user") instead of silently falling back to
    system rights, and records who authorised it (bug audit 2026-09-27;
    docs/CONFIGURATION.md "Who the action runs as").
    """
    action = task_data.get("on_complete_action")
    if not isinstance(action, dict):
        return
    action = {k: v for k, v in action.items() if k != ACTION_OWNER_KEY}
    if user_id:
        action[ACTION_OWNER_KEY] = user_id
    task_data["on_complete_action"] = action


def _future_last_performed(value: Any) -> bool:
    """A last-performed date after today — dropped on import with a warning
    (bug audit 2026-09-27: a year-9999 anchor overflowed the schedule math
    inside every refresh and kept the object in setup-retry)."""
    parsed = parse_iso_date(value) if isinstance(value, str) else None
    return parsed is not None and parsed > dt_util.now().date()


def _remap_document_refs(
    import_tasks: dict[str, dict[str, Any]],
    import_parts: dict[str, dict[str, Any]],
    doc_id_map: dict[str, str],
) -> None:
    """Re-point document references at the freshly minted doc ids.

    History entries carry completion photos (``photo_doc_ids``, or the
    pre-2.75 ``photo_doc_id`` scalar — folded into the list here) and spare
    parts carry a ``doc_id``. Ids the export did not carry (a hand-written
    file, a doc that vanished before the export) stay verbatim: a dangling
    reference renders as a missing picture, which is what it is.
    """
    for task_data in import_tasks.values():
        for hist_entry in task_data.get("history") or []:
            if not isinstance(hist_entry, dict):
                continue
            photos = history_photo_ids(hist_entry)
            if not photos:
                continue
            hist_entry.pop("photo_doc_id", None)
            hist_entry["photo_doc_ids"] = [doc_id_map.get(p, p) for p in photos]
    for part in import_parts.values():
        old = part.get("doc_id")
        if isinstance(old, str) and old in doc_id_map:
            part["doc_id"] = doc_id_map[old]


async def _drop_imported_documents(doc_store: Any, object_id: str) -> None:
    """Undo a pre-flow document import when the object never came to be.

    Documents are recreated BEFORE the entry flow (their fresh ids must be
    known to remap history photos and part doc_ids); if the flow then
    fails they would linger as orphans nobody can reach. ``object_id`` is
    freshly minted per import, so every doc under it is ours to drop.
    """
    if doc_store is None:
        return
    for orphan in list(doc_store.for_object(object_id)):
        await doc_store.async_remove(orphan["id"])


def _import_fleet_identity(
    hass: HomeAssistant,
    obj_data: dict[str, Any],
    import_obj: dict[str, Any],
    obj_name: str,
) -> bool:
    """Restore the battery-fleet markers onto ``import_obj``; True if it is the fleet.

    The exported flag is honoured only while this instance has NO fleet yet
    (``find_fleet_entry`` returns the FIRST flagged entry, so a second flagged
    object would silently shadow or be shadowed by the existing one). The
    exclude/include lists are re-validated like the live WS writes: entity
    ids only, deduped + sorted, capped at ``FLEET_LIST_CAP``.
    """
    if obj_data.get(BATTERY_FLEET_OBJECT_FLAG) is not True:
        return False

    if find_fleet_entry(hass) is not None:
        _LOGGER.warning(
            "JSON import: %r is flagged as the Battery Fleet but this instance already has one — importing it as a plain object",
            obj_name,
        )
        return False

    import_obj[BATTERY_FLEET_OBJECT_FLAG] = True
    for key in (BATTERY_FLEET_EXCLUDED, BATTERY_FLEET_INCLUDED):
        raw_list = obj_data.get(key)
        if not isinstance(raw_list, list):
            continue
        cleaned = sorted({e.strip() for e in raw_list if isinstance(e, str) and valid_entity_id(e.strip())})
        if cleaned:
            import_obj[key] = cleaned[:FLEET_LIST_CAP]
    if obj_data.get(BATTERY_FLEET_TRACK_SELF_CHARGING) is True:
        import_obj[BATTERY_FLEET_TRACK_SELF_CHARGING] = True
    if obj_data.get(BATTERY_FLEET_DUE_WITHOUT_SENSOR) is False:
        import_obj[BATTERY_FLEET_DUE_WITHOUT_SENSOR] = False
    if obj_data.get(BATTERY_FLEET_ASK_CELLS) is True:
        import_obj[BATTERY_FLEET_ASK_CELLS] = True
    # Deleted type-parts stay deleted after a restore too — same id rule as
    # _keep_fleet_part_id, so nothing but ``batt_<type>`` ids get through.
    raw_removed = obj_data.get(BATTERY_FLEET_REMOVED_PARTS)
    if isinstance(raw_removed, list):
        removed = sorted({p.strip() for p in raw_removed if isinstance(p, str) and _keep_fleet_part_id(True, p.strip())})
        if removed:
            import_obj[BATTERY_FLEET_REMOVED_PARTS] = removed[:FLEET_LIST_CAP]
    return True


def _keep_fleet_part_id(is_fleet: bool, old_id: str) -> bool:
    """Whether an imported part keeps its id instead of getting a fresh uuid.

    Only the fleet's deterministic type-part ids (``batt_<type>``, minted by
    battery_fleet_setup._type_part) — every other part id is re-minted so an
    import can never collide with or impersonate an existing part.
    """
    return is_fleet and old_id.startswith("batt_") and len(old_id) <= MAX_ID_LENGTH



def _imported_object_lists(hass: HomeAssistant, raw: Any) -> dict[str, list[str]]:
    """#273: an imported object's to-do lists, cleaned like a task's; our own
    lists stay behind (an empty result stores nothing)."""
    lists = sanitize_mirror_todo_entities(raw)
    own = set(own_lists(hass, lists))
    kept = [entity for entity in lists if entity not in own]
    return {"mirror_todo_entities": kept} if kept else {}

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
                    {
                        "name": localize_template_text(tt.name, lang),
                        "type": tt.type,
                        "schedule_type": tt.schedule_type,
                        "interval_days": task_interval(tt, profile.country, profile.region),
                        "warning_days": tt.warning_days,
                    }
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
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_import_csv(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Import maintenance objects from CSV content."""
    from ..helpers.csv_handler import import_objects_csv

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
    # Rows are grouped by the source object (object_entry_id column), so a
    # replaced pair of the same name stays two objects; the pair's lineage
    # is remapped like the JSON import's (bug audit 2026-09-27).
    lineage = _ImportLineage(hass, objects)
    for idx in _import_order(objects):
        obj_data = objects[idx]
        pending = lineage.apply(obj_data["object"], obj_data["object"])
        # Check for NFC tag duplicates in CSV-imported tasks
        nfc_warnings: list[str] = list(obj_data.get("warnings") or [])
        for t_data in obj_data.get("tasks", {}).values():
            nfc_val = t_data.get("nfc_tag_id")
            if nfc_val:
                nfc_warn = check_nfc_tag_duplicate(hass, nfc_val)
                if nfc_warn:
                    nfc_warnings.append(nfc_warn)

        try:
            result = await hass.config_entries.flow.async_init(
                DOMAIN,
                context={"source": "websocket"},
                data={
                    CONF_OBJECT: obj_data["object"],
                    CONF_TASKS: obj_data["tasks"],
                },
            )
        except Exception:
            obj_name = obj_data.get("object", {}).get("name", f"row {idx + 1}")
            _LOGGER.exception("CSV import failed for %s", obj_name)
            errors.append({"name": obj_name, "reason": "unexpected error"})
            continue
        if result["type"] == "create_entry":
            lineage.created(obj_data.get("entry_id"), result["result"].entry_id, {}, pending)
            entry_info: dict[str, Any] = {
                "entry_id": result["result"].entry_id,
                "name": obj_data["object"].get("name", ""),
                "task_count": len(obj_data["tasks"]),
            }
            if nfc_warnings:
                entry_info["warnings"] = nfc_warnings
            created.append(entry_info)
        else:
            obj_name = obj_data.get("object", {}).get("name", f"row {idx + 1}")
            errors.append({"name": obj_name, "reason": result.get("reason", "unknown")})
            if result.get("reason") == "already_configured":
                lineage.existing(obj_data)
    _report_lost_lineage(created, lineage.finish())
    if created:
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
    connection.send_result(msg["id"], resp)


def _parse_structured(raw: str) -> Any:
    """Parse JSON *or* YAML export content into a Python object.

    Both formats are accepted so every structured export (JSON and YAML)
    round-trips back through the importer. Raises ValueError if the content
    parses to neither a mapping nor a list.
    """
    try:
        return json_mod.loads(raw)
    except (json_mod.JSONDecodeError, ValueError):
        pass
    import yaml

    try:
        loaded = yaml.safe_load(raw)
    except yaml.YAMLError as err:
        raise ValueError("not valid JSON or YAML") from err
    # safe_load returns a bare string/scalar for non-structured text (e.g. a
    # CSV blob) — require an object/array so those route elsewhere cleanly.
    if not isinstance(loaded, (dict, list)):
        raise ValueError("not valid JSON or YAML")
    return loaded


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


def _apply_settings_import(
    hass: HomeAssistant,
    raw: dict[str, Any],
    *,
    user_map: dict[str, str] | None = None,
    task_names: Any = None,
) -> list[str]:
    """Apply an imported ``global_settings`` payload; returns the applied keys.

    Scalar settings run through the SAME validation as the ``global/update``
    WS command (``sanitize_settings_input``); an invalid notify_service is
    dropped rather than failing the import. The structured sections reuse
    their own sanitizers: saved views via ``sanitize_view``, groups shape-
    checked here, vacation dates validated like ``vacation/update``. Group
    task_refs and vacation exempt ids may point at objects of the SOURCE
    instance: those that resolve nowhere are re-pointed by object + task
    name (``task_names``, the export's hints) when the objects are already
    here, and by the objects import's id map when they come later
    (helpers.import_mapping). A saved view's person follows ``user_map``.
    """
    entry = get_global_entry(hass)
    if entry is None or not isinstance(raw, dict):
        return []

    scalars = {k: v for k, v in raw.items() if k in ALLOWED_SETTING_KEYS and k not in _NON_PORTABLE_SETTINGS}
    # The sanitizer stops at the FIRST invalid field and hands back what it
    # had so far. The import used to drop only notify_service after any error
    # — an invalid search template (javascript: included) or shopping list was
    # saved as-is and the later checks never ran (found 2026-09-26). Drop the
    # field each error names and validate the rest again.
    filtered: dict[str, Any] = {}
    for _ in range(len(scalars) + 1):
        filtered, refusal = settings_write_refusal(hass, scalars)
        if refusal is None:
            break
        bad, error = refusal
        _LOGGER.warning("Settings import: %s dropped (%s)", bad, error)
        if bad not in scalars:
            filtered = {}
            break
        scalars = {k: v for k, v in scalars.items() if k != bad}

    groups_in = raw.get(CONF_GROUPS)
    if isinstance(groups_in, dict):
        groups: dict[str, dict[str, Any]] = {}
        for gid, g in groups_in.items():
            # The group/create limits (BI5-A9: the import cut a description
            # to a name's 200 characters).
            if (clean := sanitize_group(g)) is not None:
                # An id group/update and group/delete accept (W-14).
                groups[str(gid) if 0 < len(str(gid)) <= MAX_ID_LENGTH else uuid4().hex] = clean
        if groups:
            filtered[CONF_GROUPS] = groups

    views_in = raw.get(CONF_SAVED_FILTER_VIEWS)
    if isinstance(views_in, list):
        views = []
        for v in views_in[:MAX_SAVED_VIEWS]:
            clean = sanitize_view(v)
            if clean is not None:
                views.append(clean)
        if views:
            remap_view_users(views, user_map or {})
            filtered[CONF_SAVED_FILTER_VIEWS] = views

    if isinstance(raw.get(CONF_VACATION_ENABLED), bool):
        filtered[CONF_VACATION_ENABLED] = raw[CONF_VACATION_ENABLED]
    # Same bound as vacation/update: a date more than MAX_INTERVAL_DAYS out
    # is no vacation — 9999-12-31 overflowed the calendar inside every
    # object's refresh (bug audit 2026-09-27). Dropped with a warning.
    latest_vacation_day = dt_util.now().date() + timedelta(days=MAX_INTERVAL_DAYS)
    for key in (CONF_VACATION_START, CONF_VACATION_END):
        val = raw.get(key)
        parsed_day = parse_iso_date(val) if isinstance(val, str) else None
        if parsed_day is None:
            continue
        if parsed_day > latest_vacation_day:
            _LOGGER.warning("Settings import: %s %s is more than %d days away — dropped", key, val, MAX_INTERVAL_DAYS)
            continue
        # Stored YYYY-MM-DD as vacation/update stores it, not as typed (W-14).
        filtered[key] = parsed_day.isoformat()
    # A range that ends before it starts is refused by vacation/update; the
    # import kept it (bug audit 2026-10-17, W-14).
    vacation_start = parse_iso_date(filtered.get(CONF_VACATION_START))
    vacation_end = parse_iso_date(filtered.get(CONF_VACATION_END))
    if vacation_start is not None and vacation_end is not None and vacation_end < vacation_start:
        _LOGGER.warning("Settings import: the vacation ends before it starts, its dates were dropped")
        filtered.pop(CONF_VACATION_START)
        filtered.pop(CONF_VACATION_END)
    # The rules of vacation/update: a buffer within its range, the exempt
    # list trimmed and each task once (the import took any int and kept
    # duplicates, BI5-A9).
    buffer_days = valid_buffer_days(raw.get(CONF_VACATION_BUFFER_DAYS))
    if buffer_days is not None:
        filtered[CONF_VACATION_BUFFER_DAYS] = buffer_days
    exempt = raw.get(CONF_VACATION_EXEMPT_TASK_IDS)
    if isinstance(exempt, list):
        filtered[CONF_VACATION_EXEMPT_TASK_IDS] = clean_exempt_task_ids(exempt)

    if not filtered:
        return []

    resolve_task_refs_by_name(hass, filtered, task_names)
    merge_global_options(hass, entry, filtered)
    _LOGGER.info("Settings import applied %d key(s)", len(filtered))
    return sorted(filtered)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/json/import",
        vol.Required("json_content"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_import_json(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Import maintenance objects from JSON or YAML content (from /export)."""
    from ..templates import KNOWN_TEMPLATE_IDS

    raw = msg["json_content"]
    if len(raw) > MAX_JSON_IMPORT_PAYLOAD_BYTES:
        send_translated_error(connection, msg["id"], "too_large", "Content exceeds 10MB limit", translation_key="import_too_large", translation_placeholders={"limit": "10 MB"})
        return

    try:
        # Off the event loop: up to 10 MB, and YAML parses in pure Python
        # (seconds on a Raspberry Pi; bug audit 2026-09-29).
        data = await hass.async_add_executor_job(_parse_structured, raw)
    except ValueError:
        send_translated_error(connection, msg["id"], "invalid_format", "Content is not valid JSON or YAML", translation_key="import_not_json_yaml")
        return

    has_settings = isinstance(data, dict) and isinstance(data.get("global_settings"), dict)
    if not isinstance(data, dict) or ("objects" not in data and not has_settings):
        send_translated_error(connection, msg["id"], "invalid_format", "JSON must contain an 'objects' array", translation_key="import_no_objects_list")
        return

    # A settings export (see export.build_settings_export) may travel alone or
    # alongside an objects payload — apply it first either way.
    # HA user ids exist only on the instance that made them: the export names
    # them (``users``), and a move maps them onto this instance's people.
    user_map, unmatched_users = await async_user_map(hass, data.get(USERS_KEY))
    # Device ids are minted per instance too: the same appliance, found by its
    # integration identifiers.
    dev_map = device_map(hass, data.get(DEVICES_KEY))

    # The objects' shape is checked BEFORE any setting changes: a refused
    # file had already rewritten the settings (bug audit 2026-10-16).
    objects = data.get("objects", [])
    if not isinstance(objects, list):
        send_translated_error(connection, msg["id"], "invalid_format", "'objects' must be an array", translation_key="import_no_objects_list")
        return

    if len(objects) > 1000:
        send_translated_error(connection, msg["id"], "too_many", "JSON contains more than 1000 objects", translation_key="import_too_many", translation_placeholders={"max": "1000"})
        return

    settings_applied: list[str] = []
    if has_settings:
        settings_applied = _apply_settings_import(
            hass, data["global_settings"], user_map=user_map, task_names=data.get(TASK_NAMES_KEY)
        )

    if not objects and not settings_applied:
        send_translated_error(connection, msg["id"], "empty", "No objects found in JSON", translation_key="import_no_objects")
        return

    created = []
    errors: list[dict[str, str]] = []
    importing_user = connection.user.id if connection.user else None
    lineage = _ImportLineage(hass, objects)
    # old task id → (new entry id, new task id), for the group members and
    # vacation exemptions that pointed at the exported tasks.
    moved_tasks: dict[str, tuple[str, str]] = {}
    for idx in _import_order(objects):
        obj_entry = objects[idx]
        # Guard against malformed-but-schema-valid input (the schema only checks
        # json_content is a str): a non-dict entry / non-dict object would raise
        # AttributeError and escape the per-object try/except below.
        if not isinstance(obj_entry, dict):
            errors.append({"name": f"object {idx + 1}", "reason": "not an object"})
            continue
        obj_data = obj_entry.get("object", {})
        if not isinstance(obj_data, dict):
            errors.append({"name": f"object {idx + 1}", "reason": "invalid object data"})
            continue
        # A number for a name ran .strip() on it before the per-object try:
        # the whole import aborted, its earlier objects already created (bug
        # audit 2026-10-17, W-6).
        raw_name = obj_data.get("name")
        obj_name = raw_name.strip() if isinstance(raw_name, str) else ""
        if not obj_name:
            errors.append({"name": f"object {idx + 1}", "reason": "missing name"})
            continue

        obj_id = uuid4().hex
        doc_store = None
        # Everything read from the file for this object is shaped below; a
        # value of a type nothing expects (a list where an id belongs, a date
        # that does not exist) used to escape this loop and abort the whole
        # import after the first objects were created (bug audit 2026-09-29).
        # Such an object is reported and skipped; the others still import.
        date_warnings: list[str] = []
        try:
            import_obj: dict[str, Any] = {
                "id": obj_id,
                "name": obj_name,
                "manufacturer": obj_data.get("manufacturer"),
                "model": obj_data.get("model"),
                "serial_number": obj_data.get("serial_number"),
                # An id is looked up (device area, area filters): a list here made
                # every entity of the object fail to be added (bug audit 2026-09-29).
                "area_id": obj_data.get("area_id") if isinstance(obj_data.get("area_id"), str) else None,
                # 2026-10 places: normalized (zone id or nothing) by cap_object_fields.
                "place": obj_data.get("place") if isinstance(obj_data.get("place"), str) else None,
                "remind_on_site": obj_data.get("remind_on_site") is True,
                # #273: cleaned like a task's lists; our own lists stay behind.
                **_imported_object_lists(hass, obj_data.get("mirror_todo_entities")),
                "installation_date": import_day(obj_data.get("installation_date"), f"{obj_name}: installation date", date_warnings),
                "warranty_expiry": import_day(obj_data.get("warranty_expiry"), f"{obj_name}: warranty expiry", date_warnings),
                # Imported counterparts of the export fields above; length-capped by
                # cap_object_fields and the frontend only renders http(s) doc URLs.
                "documentation_url": obj_data.get("documentation_url"),
                "notes": obj_data.get("notes"),
                # 2.19: device link. Same-instance restores keep it valid; a
                # stale id degrades gracefully at read time. The parent and the
                # replace lineage are remapped just below (_ImportLineage).
                "ha_device_id": (
                    dev_map.get(raw_dev, raw_dev) if isinstance(raw_dev := obj_data.get("ha_device_id"), str) and raw_dev else None
                ),
                # 2.20: seasonal pause round-trips (a paused pool restored in
                # winter stays paused).
                "paused_at": _iso_marker(obj_data.get("paused_at")),
                "paused_until": pause_end_day(obj_data.get("paused_until")),
                # Object-level archive marker — same presence-means-archived
                # semantics as paused_at, so it gets the same ISO validation. Its
                # tasks carry their own archived_* pair (mirrored below).
                "archived_at": _iso_marker(obj_data.get("archived_at")),
                # #170: keep the numbers a backup carries (collisions are
                # renumbered by the setup pass); bool/negative junk is dropped.
                "ref_no": _ref_or_none(obj_data.get("ref_no")),
                "next_task_ref": _ref_or_none(obj_data.get("next_task_ref")),
                "task_ids": [],
            }
            # 2.94: the source template, when the backup names one we know.
            if obj_data.get("template_id") in KNOWN_TEMPLATE_IDS:
                import_obj["template_id"] = obj_data["template_id"]
                # 2.118: the template's later tasks declined (keys, capped).
                declined = obj_data.get("template_declined")
                if isinstance(declined, list):
                    keys = [k[:255] for k in declined if isinstance(k, str) and k][:200]
                    if keys:
                        import_obj["template_declined"] = keys
            # A copy's review counts from its original's day (L9-1).
            since = obj_data.get("template_since")
            if isinstance(since, str) and parse_iso_date(since[:10]) is not None:
                import_obj["template_since"] = since[:10]
            # parent / predecessor / replaced_by → the NEW entry ids.
            lineage_pending = lineage.apply(import_obj, obj_data)
            own_old_entry_id = str(obj_entry.get("entry_id") or "")

            # Battery fleet identity (object flag + exclude/include lists + the
            # self-charging opt-in). The fleet is ONE object by invariant
            # (find_fleet_entry returns the first flagged entry), so the flag is
            # only restored when this instance has no fleet yet — otherwise the
            # payload imports as a plain object (fresh part ids, no task flag).
            is_fleet = _import_fleet_identity(hass, obj_data, import_obj, obj_name)

            # Spare parts: regenerate ids (like tasks) and remember the mapping so
            # task-side links (consumes_parts / part_ref) can be rewritten below.
            # Stock is dynamic Store state — collected here, written after setup.
            # Fleet type-parts keep their deterministic ``batt_<type>`` ids: the
            # fleet reconcile / mark-replaced paths key on them, so a re-minted
            # uuid would orphan the whole battery-type ↔ part mapping.
            part_id_map: dict[str, str] = {}
            import_parts: dict[str, dict[str, Any]] = {}
            # Losses while importing parts, reported with the task warnings.
            part_warnings: list[str] = []
            parts_list = obj_entry.get("parts", [])
            if isinstance(parts_list, list):
                for part_entry in parts_list:
                    # A name that is no text (a number in a file edited by
                    # hand) raised here and took the whole object with it
                    # (review 2026-12-06, L5).
                    part_name = part_entry.get("name") if isinstance(part_entry, dict) else None
                    if not isinstance(part_name, str) or not part_name.strip():
                        continue
                    old_id = str(part_entry.get("id") or "")
                    new_id = old_id if _keep_fleet_part_id(is_fleet, old_id) else _uuid4().hex
                    raw_part = dict(part_entry)
                    # Drop a product_url the part check would refuse rather than
                    # the whole part — a crafted backup could carry a javascript:
                    # link, an old one an over-long one.
                    _purl = raw_part.get("product_url")
                    if not (isinstance(_purl, str) and is_part_url(_purl.strip())):
                        raw_part.pop("product_url", None)
                    # #222: an unknown cost mode follows the household setting.
                    if raw_part.get("cost_mode") not in PARTS_COST_MODES:
                        raw_part.pop("cost_mode", None)
                    # The same validation as the part/create write path. The flow
                    # step validates parts too, but it drops a bad one without a
                    # word; checked here, the import names it in its result
                    # (round-trip audit 2026-09-29).
                    try:
                        pdata = normalize_part({**raw_part, "id": new_id})
                    except PartValidationError as err:
                        part_warnings.append(f"part {raw_part.get('name')!r} dropped — {err}")
                        continue
                    # The stock rides the part into entry.data and the fresh
                    # entry's first setup moves it into the Store — BEFORE the
                    # buy-task reconcile, which otherwise saw no stock, removed the
                    # imported buy task and made a new one.
                    pdata.update(portable_stock(pdata, part_entry))
                    pdata.update(portable_order(part_entry))
                    import_parts[new_id] = pdata
                    if old_id:
                        part_id_map[old_id] = new_id

            import_tasks: dict[str, dict[str, Any]] = {}
            # old task id → new id, so document task-links (task_ids) can be
            # remapped onto the freshly generated tasks (mirrors part_id_map).
            task_id_map: dict[str, str] = {}
            fleet_task_seen = False
            # Per-task import losses (an invalid trigger is dropped, not fatal) —
            # reported next to the NFC warnings instead of vanishing silently.
            task_warnings: list[str] = list(date_warnings)
            tasks_list = obj_entry.get("tasks", [])
            if not isinstance(tasks_list, list):
                tasks_list = []
            for task_entry in tasks_list:
                if not isinstance(task_entry, dict):
                    continue
                task_name = (task_entry.get("name") or "").strip()
                if not task_name:
                    continue
                task_id = uuid4().hex
                old_task_id = str(task_entry.get("id") or "")
                if old_task_id:
                    task_id_map[old_task_id] = task_id
                task_data: dict[str, Any] = {
                    "id": task_id,
                    "object_id": obj_id,
                    "name": task_name,
                    "type": task_entry.get("type", "custom"),
                    "enabled": task_entry.get("enabled", True),
                    "schedule_type": task_entry.get("schedule_type", "time_based"),
                    "warning_days": task_entry.get("warning_days", get_default_warning_days(hass)),
                    "history": _sanitize_history(task_entry.get("history", [])),
                }
                for key in (
                    # Provenance + lifecycle — mirror the export builder so an
                    # archived task stays archived and created_at (the next_due
                    # fallback anchor) survives the round trip.
                    "created_at",
                    "archived_at",
                    "archived_reason",
                    "interval_days",
                    "interval_unit",
                    "due_date",
                    "interval_anchor",
                    "last_planned_due",
                    "planned_day",
                    # per-occurrence postpone (round-trips like last_planned_due)
                    "due_override",
                    # nested recurrence (calendar kinds) — config-flow normalize
                    # treats it as authoritative when present.
                    "schedule",
                    "last_performed",
                    "notes",
                    "documentation_url",
                    "custom_icon",
                    "nfc_tag_id",
                    "require_tag_scan",
                    "allow_skip",
                    "notify_enabled",
                    # #185: notification icon override (shape-checked below).
                    "notify_icon",
                    # #252: own notification texts (cleaned by cap_task_fields).
                    "notification_texts",
                    "responsible_user_id",
                    "entity_slug",
                    "trigger_config",
                    "adaptive_config",
                    "checklist",
                    "schedule_time",
                    # v2.17+ / #83 fields — mirror the export builder so a JSON
                    # backup round-trips them (validated/clamped just below).
                    "priority",
                    "labels",
                    # D#183: mirror targets (shape-sanitized below).
                    "mirror_todo_entities",
                    # #231: off the default lists (normalised by cap_task_fields).
                    "mirror_todo_use_default",
                    # D#229: completion entity (shape-sanitized below).
                    "complete_when",
                    "earliest_completion_days",
                    "ref_no",
                    "on_complete_action",
                    "quick_complete_defaults",
                    "assignee_pool",
                    "required_completion_fields",
                    "rotation_strategy",
                    "weekday_assignees",
                    "reading_unit",
                    "readings",
                    # spare parts (ids remapped below)
                    "consumes_parts",
                    "part_ref",
                ):
                    val = task_entry.get(key)
                    if val is not None:
                        task_data[key] = val

                # Fields that later code looks up or iterates as they are: a value
                # of another type (a list where a user id belongs, a number for the
                # rotation pool) is dropped and named, instead of skipping the
                # object or breaking it after the import (bug audit 2026-09-29;
                # tests/test_import_fuzz.py feeds every field every type).
                for key, expected in _TASK_FIELD_TYPES.items():
                    if key in task_data and not isinstance(task_data[key], expected):
                        task_data.pop(key)
                        task_warnings.append(f"{task_name}: {key} dropped — wrong type")

                # #193: a task's pause — the object's markers, validated the
                # same way (garbage would freeze the task forever).
                if (marker := _iso_marker(task_entry.get("paused_at"))) is not None:
                    task_data["paused_at"] = marker
                if (end := pause_end_day(task_entry.get("paused_until"))) is not None:
                    task_data["paused_until"] = end

                # The fleet's single aggregate task keeps its marker (detail view
                # renders the battery section; the fleet reconcile repairs its
                # trigger). Only ONE task may carry it, and only on the fleet.
                if is_fleet and task_entry.get(BATTERY_FLEET_TASK_FLAG) is True and not fleet_task_seen:
                    task_data[BATTERY_FLEET_TASK_FLAG] = True
                    fleet_task_seen = True
                    # The replacement log (past swaps, the learned lifetimes and
                    # predicted dates build on it) and the low latch are the
                    # fleet task's Store state; they ride entry.data into the
                    # fresh entry's Store on its first setup (storage.
                    # _SPLIT_ONLY_TASK_FIELDS). A backup used to leave them behind.
                    if log := sanitize_replacement_log(task_entry.get(REPLACEMENT_LOG_KEY)):
                        task_data[REPLACEMENT_LOG_KEY] = log
                    if latch := sanitize_low_latch(task_entry.get(LOW_LATCH_KEY)):
                        task_data[LOW_LATCH_KEY] = latch
                    # D#213: the cells chosen at Replaced.
                    if cells := sanitize_installed_cells(task_entry.get(INSTALLED_CELLS_KEY)):
                        task_data[INSTALLED_CELLS_KEY] = cells

                # 2.95: the task's fingerprint (catalog duty / template task) —
                # shape-checked, it is untrusted input like everything imported.
                if (origin := sanitize_origin(task_entry.get(ORIGIN_KEY))) is not None:
                    task_data[ORIGIN_KEY] = origin

                # In-cycle checklist ticks: keyed by item TEXT so they survive the
                # id regeneration; keys are filtered against the imported checklist
                # exactly like the live checklist_progress WS write. Rides
                # entry.data until the fresh entry's first setup migrates it into
                # the Store (split-only field — storage._SPLIT_ONLY_TASK_FIELDS).
                # The completion-number counter (F11): numbers handed out to
                # entries deleted before the backup are not handed out again.
                next_ref = task_entry.get("next_history_ref")
                if isinstance(next_ref, int) and not isinstance(next_ref, bool) and 1 < next_ref <= 10**9:
                    task_data["next_history_ref"] = next_ref

                raw_progress = task_entry.get("checklist_progress")
                if isinstance(raw_progress, dict):
                    items = set(task_data.get("checklist") or [])
                    progress = {k: bool(v) for k, v in raw_progress.items() if isinstance(k, str) and k in items}
                    if progress:
                        task_data["checklist_progress"] = progress

                # #130: history entries carry used_parts, and since they are
                # editable (stock reconciled by delta), the part ids must follow
                # the regenerated ones: the object's own and those of another
                # object's pool alike (_ImportLineage.used_parts_rewriter). A
                # link whose part is not in this instance stays as written and
                # degrades to the safe recorded-only path, name preserved.
                used_rewrite = lineage.used_parts_rewriter(own_old_entry_id, part_id_map)
                for hist_entry in task_data.get("history") or []:
                    if "used_parts" not in hist_entry:
                        continue
                    used = hist_entry["used_parts"]
                    kept_used = used_rewrite(used) if isinstance(used, list) else []
                    if kept_used:
                        hist_entry["used_parts"] = kept_used
                    else:
                        hist_entry.pop("used_parts")

                # Task phases (#139): sanitize like the live WS write and clamp the
                # cursor to the imported sequence. The cursor rides entry.data
                # until the fresh entry's first setup migrates it into the Store
                # (dynamic field), so a restore resumes mid-cycle.
                raw_defs = task_entry.get("phases")
                raw_seq = task_entry.get("phase_sequence")
                if isinstance(raw_defs, dict) and isinstance(raw_seq, list):
                    defs = sanitize_phase_defs(raw_defs)
                    seq = sanitize_phase_sequence(raw_seq, defs)
                    if defs and seq:
                        task_data["phases"] = defs
                        task_data["phase_sequence"] = seq
                        task_data["phase_cursor"] = clamp_phase_cursor(task_entry.get("phase_cursor"), len(seq))

                # Part links — task level AND per phase (helpers.parts.
                # map_part_links, one rule for both): own links follow the
                # regenerated part ids; a pool of another object (#111) follows
                # that object's new ids when it is part of this import, stays
                # when the object lives in THIS instance, and is dropped rather
                # than restored pointing nowhere.
                if task_data.get("consumes_parts") is not None and not isinstance(task_data["consumes_parts"], list):
                    task_data.pop("consumes_parts", None)
                lost_links: list[str] = []
                task_data, _links_changed = map_part_links(task_data, lineage.link_rewriter(own_old_entry_id, part_id_map, lost_links))
                task_data, _links_changed = map_part_link_lists(task_data, _links_as_stored)
                task_warnings.extend(f"{task_name}: part link dropped — {why}" for why in dict.fromkeys(lost_links))
                ref = task_data.get("part_ref")
                if isinstance(ref, dict) and ref.get("part_id") in part_id_map:
                    task_data["part_ref"] = {"part_id": part_id_map[ref["part_id"]]}
                elif ref is not None:
                    task_data.pop("part_ref", None)

                # A completion action runs as the importing admin — never as the
                # user a file names (bug audit 2026-09-27, SEC-2).
                _stamp_imported_action_owner(task_data, importing_user)

                # Sanitize critical fields from import data — the rules the
                # CSV import applies too (helpers.task_fields, BI5-A10).
                if task_data.get("interval_days") is not None:
                    iv = import_interval_days(task_data["interval_days"])
                    if iv is None:
                        task_data.pop("interval_days", None)
                    else:
                        task_data["interval_days"] = iv
                if task_data.get("due_date") is not None:
                    due = import_due_date(task_data["due_date"])
                    if due is None:
                        task_warnings.append(f"{task_name}: due date {task_data['due_date']!r} is no date — dropped")
                        task_data.pop("due_date", None)
                    else:
                        task_data["due_date"] = due
                lp = task_data.get("last_performed")
                if lp is not None and parse_iso_date(lp) is None:
                    task_data.pop("last_performed", None)
                elif _future_last_performed(lp):
                    task_data.pop("last_performed", None)
                    task_warnings.append(f"{task_name}: last performed date {lp} is in the future — dropped")
                elif lp is not None:
                    # Stored as YYYY-MM-DD: the compact "20261001" was kept as
                    # it was (bug audit 2026-10-17, W-2; WS writes since W6).
                    task_data["last_performed"] = canonical_iso_date(lp)
                task_data["warning_days"] = import_warning_days(task_data.get("warning_days"), get_default_warning_days(hass))
                # A rotation task must carry its effective assignee (imports from
                # pre-seeding exports may lack one) — same rule as create/update.
                seed_rotation_assignee(task_data)
                # checklist (strip + truncate + cap), reading slots and to-do
                # mirror targets are NOT re-sanitized here: the config flow's
                # websocket step runs cap_task_fields on every imported task —
                # the same code, and nothing in between reads them (DRY audit
                # 2026-09-26 B). The rotation seed above stays: it looks at the
                # raw strategy, which cap_task_fields would drop first.
                # Our own to-do lists, though, take no rows: task/create
                # refuses them, a backup kept them (DRY audit 2026-10-30, BI6-A11).
                mirrors = task_data.get("mirror_todo_entities")
                if isinstance(mirrors, list) and (own := own_lists(hass, mirrors)):
                    task_data["mirror_todo_entities"] = [e for e in mirrors if e not in own]
                    task_warnings.append(f"{task_name}: {', '.join(own)} is a Maintenance Supporter list, not mirrored into")

                # #185: notify_icon — same shape rule as the WS write paths; a
                # malformed or empty value drops the override (type default).
                if "notify_icon" in task_data:
                    icon = normalize_icon(task_data["notify_icon"])
                    if icon:
                        task_data["notify_icon"] = icon
                    else:
                        task_data.pop("notify_icon", None)

                # schedule_time: canonical HH:MM. The options flow's TimeSelector
                # stores "HH:MM:SS" and the export writes it verbatim — that used
                # to be DROPPED here (strict HH:MM), so a backup lost the time.
                st = task_data.get("schedule_time")
                if st is not None:
                    normalized = normalize_hhmm(st)
                    if normalized is None:
                        task_data.pop("schedule_time", None)
                    else:
                        task_data["schedule_time"] = normalized

                # entity_slug: the WS create/update paths reject anything but
                # [a-z0-9_]+ (it becomes part of the entity_id); import copied the
                # value verbatim. Normalise to that alphabet (HA's slugify would
                # turn all-junk into "unknown"), drop it when nothing valid
                # remains, and say so — a changed slug changes the entity ids
                # (bug audit 2026-09-12).
                raw_slug = task_data.get("entity_slug")
                if raw_slug is not None:
                    slug = (
                        re.sub(r"[^a-z0-9_]+", "_", raw_slug.strip().lower()).strip("_")[:MAX_ENTITY_SLUG_LENGTH]
                        if isinstance(raw_slug, str)
                        else ""
                    )
                    if not slug:
                        task_data.pop("entity_slug", None)
                        task_warnings.append(f"{task_name}: entity_slug dropped — not [a-z0-9_]+")
                    elif slug != raw_slug:
                        task_data["entity_slug"] = slug
                        task_warnings.append(f"{task_name}: entity_slug normalised to {slug!r}")

                # Validate an imported trigger_config the same way the WS create/update
                # path does — strip unknown keys, normalize entity_ids, and drop it
                # entirely if invalid — so import isn't a hole around trigger validation.
                tc = task_data.get("trigger_config")
                if isinstance(tc, dict):
                    # The export carries the live per-entity trigger state
                    # (accumulated runtime hours, counter baseline, change count)
                    # merged in as ``_trigger_state``. The validator strips it as
                    # an unknown key, so a restore silently started every
                    # sensor trigger from zero (bug review 2026-09-04). Keep it
                    # aside and re-attach it: the fresh entry's first setup
                    # migrates it into the Store like any other dynamic field.
                    trigger_state = tc.pop("_trigger_state", None)
                    tc_errors, _warnings = _validate_trigger_config(hass, tc)
                    if tc_errors:
                        task_data.pop("trigger_config", None)
                        task_warnings.append(f"{task_name}: trigger dropped — {tc_errors[0]}")
                    elif isinstance(trigger_state, dict) and trigger_state:
                        tc["_trigger_state"] = trigger_state
                elif tc is not None:
                    task_data.pop("trigger_config", None)
                    task_warnings.append(f"{task_name}: trigger dropped — not a mapping")

                remap_task_users(task_data, user_map)
                remap_task_device(task_data, dev_map)
                # An archived object's tasks are archived with it (object/archive
                # cascades). A file that archives only the object — hand-written,
                # or from before the cascade — left them active: an "overdue"
                # task of a retired machine on the dashboard (seen on the demo,
                # 2026-09-29).
                if import_obj.get("archived_at") and not task_data.get("archived_at"):
                    task_data["archived_at"] = import_obj["archived_at"]
                    task_data["archived_reason"] = ARCHIVE_REASON_OBJECT
                import_tasks[task_id] = task_data
                import_obj["task_ids"].append(task_id)

            # Check for NFC tag duplicates across imported tasks
            nfc_warnings: list[str] = []
            for t_data in import_tasks.values():
                nfc_val = t_data.get("nfc_tag_id")
                if nfc_val:
                    nfc_warn = check_nfc_tag_duplicate(hass, nfc_val)
                    if nfc_warn:
                        nfc_warnings.append(nfc_warn)

            # (roadmap P6) recreate document metadata + web-links for the object
            # (blobs travel via the /config backup; a JSON-only import leaves
            # file docs dangling, which the storage-hygiene repair issue catches).
            # Done BEFORE the entry is created: the docs get fresh ids, and the
            # history entries (completion photos, #161) and spare parts (doc_id)
            # that point at them by id must be re-pointed before they are
            # persisted — the export carries the old ids for exactly this.
            doc_store = None
            import_docs = obj_entry.get("documents")
            if isinstance(import_docs, list) and import_docs:
                doc_store = hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
                if doc_store is not None:
                    doc_id_map: dict[str, str] = {}
                    # Outside the per-object try below on purpose (the docs must
                    # exist before the entry is created) — so a crash here used to
                    # abort the WHOLE import without a reply. The store skips
                    # malformed records itself; this backstop turns anything it
                    # still raises into a per-object warning (bug audit 2026-09-12).
                    docs_left_out: list[str] = []
                    try:
                        await doc_store.async_import_documents(
                            obj_id,
                            import_docs,
                            task_id_map=task_id_map,
                            part_id_map=part_id_map,
                            id_map=doc_id_map,
                            capped=True,
                            left_out=docs_left_out,
                        )
                    except Exception:  # one object's documents must not sink the import
                        _LOGGER.exception("JSON import of %s: documents skipped", obj_name)
                        task_warnings.append("documents: skipped — malformed document records")
                        await _drop_imported_documents(doc_store, obj_id)
                        doc_id_map = {}
                        docs_left_out = []
                    if docs_left_out:
                        # The cap of an upload (review 2026-12-06, L5b).
                        task_warnings.append(f"documents: {len(docs_left_out)} left out, an object takes at most {MAX_DOCS_PER_OBJECT}")
                    if doc_id_map:
                        _remap_document_refs(import_tasks, import_parts, doc_id_map)

        except Exception:  # one malformed object must not sink the import
            _LOGGER.exception("JSON import of %s: object skipped — malformed data", obj_name)
            errors.append({"name": obj_name, "reason": "malformed data"})
            await _drop_imported_documents(doc_store, obj_id)
            continue

        try:
            result = await hass.config_entries.flow.async_init(
                DOMAIN,
                context={"source": "websocket"},
                data={
                    CONF_OBJECT: import_obj,
                    CONF_TASKS: import_tasks,
                    "parts": import_parts,
                },
            )
        except Exception:
            _LOGGER.exception("JSON import failed for %s", obj_name)
            errors.append({"name": obj_name, "reason": "unexpected error"})
            await _drop_imported_documents(doc_store, obj_id)
            continue
        if result["type"] == "create_entry":
            lineage.created(obj_entry.get("entry_id"), result["result"].entry_id, part_id_map, lineage_pending)
            for old_task_id, new_task_id in task_id_map.items():
                moved_tasks[old_task_id] = (result["result"].entry_id, new_task_id)
            entry_info: dict[str, Any] = {
                "entry_id": result["result"].entry_id,
                "name": obj_name,
                "task_count": len(import_tasks),
            }
            task_warnings = part_warnings + task_warnings
            if nfc_warnings or task_warnings:
                entry_info["warnings"] = nfc_warnings + task_warnings
            for warning in task_warnings:
                _LOGGER.warning("JSON import of %s: %s", obj_name, warning)
            created.append(entry_info)
            # Restored stocks (in the Store from the first setup, see above)
            # can sit below the reorder threshold: the entry's setup runs the
            # buy-task catch-up for every object with parts.
        else:
            errors.append({"name": obj_name, "reason": result.get("reason", "unknown")})
            await _drop_imported_documents(doc_store, obj_id)
            if result.get("reason") == "already_configured":
                lineage.existing(obj_entry)
    _report_lost_lineage(created, lineage.finish())
    if moved_tasks:
        gentry = get_global_entry(hass)
        if gentry is not None and (changed := repair_task_refs(dict(get_global_options(hass)), hass, moved_tasks)):
            merge_global_options(hass, gentry, changed)
    if created:
        # References to people that match nobody here are cleared now, with
        # the rules the boot-time sweep applies (a rotation below two members
        # dissolves) — and named in the result instead of vanishing at the
        # next restart.
        await async_prune_task_user_orphans(hass)

    resp: dict[str, Any] = {
        "imported": created,
        "total": len(objects),
        "created": len(created),
    }
    if settings_applied:
        resp["settings_applied"] = settings_applied
    if errors:
        resp["errors"] = errors
    if unmatched_users:
        resp["unmatched_users"] = unmatched_users
    connection.send_result(msg["id"], resp)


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
