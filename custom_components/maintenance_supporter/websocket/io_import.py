"""What an import does with a file (the JSON/YAML backup and the CSV).

``websocket/io.py`` holds the two import commands. This module holds what
they are made of: the cleaning of imported values, the order objects are
created in, what a dry run has to remember about the objects it would have
made, the settings import, and the steps of the JSON import
(``_read_import_file`` … ``_import_answer``, at the end), which
``ws_import_json`` calls one after the other.

Nothing here registers a command.
"""

from __future__ import annotations

import json as json_mod
import logging
import re
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any
from uuid import uuid4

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
    CONF_OBJECT_NAME,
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
    MAX_INTERVAL_DAYS,
    MAX_SAVED_VIEWS,
    MIN_COST,
    PARTS_COST_MODES,
)
from ..export import _NON_PORTABLE_SETTINGS
from ..helpers.aggregate import check_nfc_tag_duplicate
from ..helpers.battery_fleet import LOW_LATCH_KEY, sanitize_low_latch
from ..helpers.battery_fleet_setup import FLEET_LIST_CAP, INSTALLED_CELLS_KEY, find_fleet_entry, sanitize_installed_cells
from ..helpers.battery_lifetime import REPLACEMENT_LOG_KEY, sanitize_replacement_log
from ..helpers.completion_photos import history_photo_ids
from ..helpers.dates import canonical_iso_date, import_day, normalize_hhmm, parse_iso_date
from ..helpers.documents import counts_toward_cap
from ..helpers.global_options import get_default_warning_days, get_global_entry, get_global_options, merge_global_options
from ..helpers.history import finite_amount, strict_amount
from ..helpers.import_mapping import (
    DEVICES_KEY,
    USERS_KEY,
    async_user_map,
    device_map,
    remap_task_device,
    remap_task_users,
    remap_view_users,
    repair_task_refs,
    resolve_task_refs_by_name,
)
from ..helpers.new_object_payload import shaped_object, shaped_tasks_and_parts
from ..helpers.notify_icons import normalize_icon
from ..helpers.numbers import is_number, is_whole
from ..helpers.object_names import name_key, name_taken
from ..helpers.parts import (
    MAX_CONSUMES_PER_TASK,
    PartValidationError,
    is_part_url,
    iter_part_links,
    map_part_link_lists,
    map_part_links,
    normalize_part,
    portable_order,
    portable_stock,
    sanitize_consumes_parts,
)
from ..helpers.parts_cost import parts_value, refresh_parts_cost
from ..helpers.pause import pause_end_day
from ..helpers.phases import clamp_phase_cursor, sanitize_phase_defs, sanitize_phase_sequence
from ..helpers.reading_slots import history_reading_values
from ..helpers.result_check import PAUSED_FOR_KEY, clean_result, clean_waits, remap_references
from ..helpers.sanitize import ACTION_OWNER_KEY, sanitize_group, sanitize_mirror_todo_entities, seed_rotation_assignee
from ..helpers.saved_views import sanitize_view
from ..helpers.settings_registry import ALLOWED_SETTING_KEYS
from ..helpers.settings_sanitize import settings_write_refusal
from ..helpers.task_fields import import_due_date, import_interval_days, import_warning_days
from ..helpers.task_origin import ORIGIN_KEY, sanitize_origin
from ..helpers.todo_mirror import own_lists
from ..helpers.user_orphans import async_prune_task_user_orphans
from ..helpers.vacation import clean_exempt_task_ids, valid_buffer_days
from ..helpers.ws_errors import send_translated_error
from .tasks import _validate_trigger_config

if TYPE_CHECKING:
    # The lineage writes config entries itself and stays with the commands
    # (see the note at its class): the steps here are handed the one of
    # their run.
    from .io import _ImportLineage

# The import's lines keep the logger they have always had (``websocket.io``):
# a log filter by name, and a reader of the log, see no difference.
_LOGGER = logging.getLogger(__name__.removesuffix("_import"))


def _ref_or_none(value: Any) -> int | None:
    """#170: a reference number / counter from a backup — positive int or nothing."""
    return value if is_whole(value) and value > 0 else None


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
    "ask_result": bool,
    "on_fail": dict,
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
        # D#321: passed or failed, or nothing.
        if "result" in clean and clean_result(clean["result"]) is None:
            clean.pop("result", None)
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
    if not is_number(value):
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


class _PlannedObjects:
    """The objects a dry run would create.

    Nothing of them exists, so what a real run reads back from Home Assistant
    while it goes through a file (is this name taken, which object carries
    it, is there a battery fleet by now) is kept here: the answer for the
    fifth object of a file depends on the four before it.
    """

    def __init__(self) -> None:
        self._objects: list[dict[str, Any]] = []
        self.fleet = False

    def plan(self, hass: HomeAssistant, payload: dict[str, Any]) -> tuple[str | None, str | None]:
        """What ``config_flow.async_step_websocket`` would do with
        ``payload``: ``(id, None)`` when it would create the object (the id
        it stands under in this run; no entry id looks like it), ``(None,
        reason)`` when it would refuse. The step's own shaping
        (helpers/new_object_payload) and its rule for names, asked of the
        objects that are there and of the ones noted here. Whatever the
        shaping raises, the step would raise too."""
        obj = shaped_object(payload)
        name = obj.get(CONF_OBJECT_NAME, "Unknown")
        # A replacement may reuse the name of the object it retires.
        retired = obj.get("predecessor_entry_id")
        if name_taken(hass, name, exclude_entry_id=retired) or self.name_taken(name, exclude_entry_id=retired):
            return None, "already_configured"
        tasks, parts = shaped_tasks_and_parts(payload, dt_util.now().date().isoformat())
        entry_id = f"planned-{len(self._objects) + 1}"
        self._objects.append(
            {
                "entry_id": entry_id,
                "name": str(name),
                "key": name_key(str(name)),
                "archived": bool(obj.get("archived_at")),
                "object": obj,
                "tasks": tasks,
                "parts": parts,
            }
        )
        self.fleet = self.fleet or obj.get(BATTERY_FLEET_OBJECT_FLAG) is True
        return entry_id, None

    def nfc_duplicate(self, nfc_tag_id: str) -> str | None:
        """helpers.aggregate.check_nfc_tag_duplicate, for the objects noted
        here: a tag two objects of one file carry is named by a real run,
        which has created the first by the time it reads the second."""
        from ..helpers.pause import is_task_inert

        for planned in self._objects:
            for task_id, task in planned["tasks"].items():
                if not isinstance(task, dict) or is_task_inert(task, planned["object"]):
                    continue
                if task.get("nfc_tag_id") == nfc_tag_id:
                    return f"NFC tag '{nfc_tag_id}' is already linked to task '{task.get('name', task_id)}' on object '{planned['name']}'"
        return None

    def name_taken(self, name: str, *, exclude_entry_id: Any = None) -> bool:
        """helpers.object_names.name_taken, for the objects noted here."""
        key = name_key(name)
        return any(o["key"] == key and o["entry_id"] != exclude_entry_id for o in self._objects)

    def named(self, name: str, *, archived: bool) -> dict[str, Any] | None:
        """helpers.object_names.object_named, for the objects noted here."""
        key = name_key(name)
        found = [o for o in self._objects if o["key"] == key]
        if len(found) > 1:
            found = [o for o in found if o["archived"] == archived]
        return found[0] if len(found) == 1 else None


def _links_fell_together(written: list[Any], kept: list[dict[str, Any]]) -> bool:
    """Whether :meth:`_ImportLineage.used_parts_rewriter` made fewer links
    of a history entry's parts than the file names (two of them reach the
    same part), within what an entry keeps."""
    named = sum(1 for link in written[:MAX_CONSUMES_PER_TASK] if isinstance(link, dict) and str(link.get("part_id") or "").strip())
    return len(kept) < named


def _nfc_duplicate(hass: HomeAssistant, nfc_tag_id: Any, planned: _PlannedObjects | None) -> str | None:
    """The warning for a tag another active task carries already: on an
    object that is there, or (a dry run) on one this run would have made."""
    return check_nfc_tag_duplicate(hass, nfc_tag_id) or (planned.nfc_duplicate(nfc_tag_id) if planned is not None else None)


def _documents_over_cap(import_docs: list[Any], task_id_map: dict[str, str]) -> int:
    """How many of a new object's documents a real import would leave out
    for the cap. A dry run creates no document: it counts the records the
    way the store counts them (a completion's photo, which keeps a task of
    this object, does not count). It does not judge each record; one the
    store would skip as malformed is counted here."""
    counted = 0
    for meta in import_docs:
        if not isinstance(meta, dict):
            continue
        tasks = meta.get("task_ids")
        linked = [t for t in tasks if isinstance(t, str) and t in task_id_map] if isinstance(tasks, list) else []
        try:
            counted += counts_toward_cap({**meta, "task_ids": linked})
        except TypeError:
            continue
    return max(0, counted - MAX_DOCS_PER_OBJECT)


class _Where:
    """Which place of the file each warning about one object is about.

    The warnings are sentences, collected where a value is dropped or
    changed. A dry run names the place besides: ``objects[3].tasks[1]
    .trigger_config``, counted from 0 as the file has them. Noted when the
    sentence is made, looked up when the list of problems is built (the
    same sentence twice, for two tasks of one name, keeps its order).
    """

    def __init__(self, at: int) -> None:
        self.at = at
        self.base = f"objects[{at}]"
        self._paths: dict[str, list[str]] = {}

    def note(self, path: str, text: str) -> str:
        """Remember that ``text`` is about ``path`` (below the object);
        gives ``text`` back, to be collected as before."""
        self._paths.setdefault(text, []).append(f"{self.base}{path}")
        return text

    def of(self, text: str) -> str:
        """The place of ``text``; the object itself when none was noted."""
        noted = self._paths.get(text)
        return noted.pop(0) if noted else self.base


def _import_problems(
    errors: list[dict[str, str]], error_at: list[tuple[int, str]], created: list[dict[str, Any]], created_at: list[_Where]
) -> list[dict[str, str]]:
    """A dry run's findings as one list, in the order of the file: where
    (``objects[n]`` and, where it is known, the field below it; counted from
    0 as the file has them), which object, how bad (``error``: the object
    would not be created; ``warning``: created, with something dropped or
    changed) and why."""
    rows: list[tuple[int, int, dict[str, str]]] = [
        (idx, 0, {"path": path, "object": error["name"], "severity": "error", "reason": error["reason"]})
        for error, (idx, path) in zip(errors, error_at, strict=True)
    ]
    rows += [
        (where.at, 1, {"path": where.of(str(warning)), "object": str(info.get("name") or ""), "severity": "warning", "reason": str(warning)})
        for info, where in zip(created, created_at, strict=True)
        for warning in info.get("warnings") or []
    ]
    return [row for _idx, _rank, row in sorted(rows, key=lambda row: (row[0], row[1]))]


def _report_lost_lineage(created: list[dict[str, Any]], lost: dict[str, list[str]], *, log: bool = True) -> None:
    """Add :meth:`_ImportLineage.finish`'s losses to the objects' warnings
    (``log=False``: a dry run lost nothing, it only says what would be)."""
    for info in created:
        if words := lost.get(info["entry_id"]):
            info["warnings"] = [*info.get("warnings", []), *words]
            for warning in words if log else ():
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
    *,
    planned: _PlannedObjects | None = None,
) -> bool:
    """Restore the battery-fleet markers onto ``import_obj``; True if it is the fleet.

    ``planned`` (a dry run): the fleet may be an object the run would have
    created by now.

    The exported flag is honoured only while this instance has NO fleet yet
    (``find_fleet_entry`` returns the FIRST flagged entry, so a second flagged
    object would silently shadow or be shadowed by the existing one). The
    exclude/include lists are re-validated like the live WS writes: entity
    ids only, deduped + sorted, capped at ``FLEET_LIST_CAP``.
    """
    if obj_data.get(BATTERY_FLEET_OBJECT_FLAG) is not True:
        return False

    if planned is not None and planned.fleet:
        return False
    if find_fleet_entry(hass) is not None:
        if planned is None:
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


async def _create_or_plan(hass: HomeAssistant, payload: dict[str, Any], planned: _PlannedObjects | None) -> tuple[str | None, str | None]:
    """Create one imported object through the flow step, or (``planned``, a
    dry run) say what the step would do. ``(entry id, None)`` when the
    object is (or would be) created, ``(None, reason)`` when not. Raises
    what the step raises."""
    if planned is not None:
        return planned.plan(hass, payload)
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "websocket"}, data=payload)
    if result["type"] == "create_entry":
        return result["result"].entry_id, None
    return None, str(result.get("reason", "unknown"))


def _as_dry_run(resp: dict[str, Any], problems: list[dict[str, str]]) -> None:
    """Mark an import's answer as a dry run's: the same fields, ``created``
    counting what would be created, the findings as one list besides, and no
    entry ids (no entry was made; the ones the run worked with stand for
    nothing)."""
    resp["dry_run"] = True
    resp["problems"] = problems
    for info in resp["imported"]:
        info.pop("entry_id", None)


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


def _apply_settings_import(
    hass: HomeAssistant,
    raw: dict[str, Any],
    *,
    user_map: dict[str, str] | None = None,
    task_names: Any = None,
    write: bool = True,
) -> list[str]:
    """Apply an imported ``global_settings`` payload; returns the applied keys.

    ``write=False`` (a dry run): the keys that would be applied, and nothing
    is stored.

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

    if not write:
        return sorted(filtered)
    resolve_task_refs_by_name(hass, filtered, task_names)
    merge_global_options(hass, entry, filtered)
    _LOGGER.info("Settings import applied %d key(s)", len(filtered))
    return sorted(filtered)


# ── The JSON import, step by step ───────────────────────────────────────────
#
# ``websocket/io.ws_import_json`` reads as a sequence: read the file
# (:func:`_read_import_file`), apply its settings
# (:func:`_apply_settings_import`), then object after object in dependency
# order (:func:`_import_object`), and wrap up (:func:`_finish_import`,
# :func:`_import_answer`). One object goes through its own sequence: the
# object itself, its parts, its tasks (each through :func:`_shape_task`), the
# tag check, its documents, and the flow step that creates it. What the steps
# share travels in three small records: the file, the run and the object in
# the making.


@dataclass
class _ImportFile:
    """An import file, read and with its shape checked."""

    data: dict[str, Any]
    objects: list[Any]
    has_settings: bool
    # old user id → the person here; the names that match nobody.
    user_map: dict[str, str]
    unmatched_users: list[str]
    # old device id → the device here.
    dev_map: dict[str, str]


async def _read_import_file(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int, raw: str) -> _ImportFile | None:
    """Parse the content and check its shape. None: it was refused, and the
    error is sent."""
    try:
        # Off the event loop: up to 10 MB, and YAML parses in pure Python
        # (seconds on a Raspberry Pi; bug audit 2026-09-29).
        data = await hass.async_add_executor_job(_parse_structured, raw)
    except ValueError:
        send_translated_error(connection, msg_id, "invalid_format", "Content is not valid JSON or YAML", translation_key="import_not_json_yaml")
        return None

    has_settings = isinstance(data, dict) and isinstance(data.get("global_settings"), dict)
    if not isinstance(data, dict) or ("objects" not in data and not has_settings):
        send_translated_error(connection, msg_id, "invalid_format", "JSON must contain an 'objects' array", translation_key="import_no_objects_list")
        return None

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
        send_translated_error(connection, msg_id, "invalid_format", "'objects' must be an array", translation_key="import_no_objects_list")
        return None

    if len(objects) > 1000:
        send_translated_error(connection, msg_id, "too_many", "JSON contains more than 1000 objects", translation_key="import_too_many", translation_placeholders={"max": "1000"})
        return None

    return _ImportFile(data, objects, has_settings, user_map, unmatched_users, dev_map)


@dataclass
class _ImportRun:
    """One run through a file's objects: what every step needs, and what the
    steps collect for the answer."""

    hass: HomeAssistant
    file: _ImportFile
    # The admin who sent the file.
    user_id: str | None
    # A dry run: the objects it would have created (see _PlannedObjects).
    planned: _PlannedObjects | None
    lineage: _ImportLineage
    known_templates: frozenset[str]
    created: list[dict[str, Any]] = field(default_factory=list)
    errors: list[dict[str, str]] = field(default_factory=list)
    # Where in the file each error and each created object stands, for a dry
    # run's list of problems.
    error_at: list[tuple[int, str]] = field(default_factory=list)
    created_at: list[_Where] = field(default_factory=list)
    # old task id → (new entry id, new task id), for the group members and
    # vacation exemptions that pointed at the exported tasks.
    moved_tasks: dict[str, tuple[str, str]] = field(default_factory=dict)

    @property
    def dry_run(self) -> bool:
        return self.planned is not None

    def refuse(self, at: int, name: str, reason: str, below: str = "") -> None:
        self.errors.append({"name": name, "reason": reason})
        self.error_at.append((at, f"objects[{at}]{below}"))


@dataclass
class _ObjectDraft:
    """One object of the file while it is shaped into what the flow step
    takes (``import_obj``, ``import_tasks``, ``import_parts``)."""

    idx: int
    entry: dict[str, Any]
    data: dict[str, Any]
    name: str
    obj_id: str
    # The place in the file of each warning about this object.
    where: _Where
    import_obj: dict[str, Any] = field(default_factory=dict)
    lineage_pending: dict[str, str] = field(default_factory=dict)
    own_old_entry_id: str = ""
    is_fleet: bool = False
    fleet_task_seen: bool = False
    part_id_map: dict[str, str] = field(default_factory=dict)
    import_parts: dict[str, dict[str, Any]] = field(default_factory=dict)
    # Losses while importing parts, reported with the task warnings.
    part_warnings: list[str] = field(default_factory=list)
    import_tasks: dict[str, dict[str, Any]] = field(default_factory=dict)
    # old task id → new id, so document task-links (task_ids) can be
    # remapped onto the freshly generated tasks (mirrors part_id_map).
    task_id_map: dict[str, str] = field(default_factory=dict)
    # Per-task import losses (an invalid trigger is dropped, not fatal) —
    # reported next to the NFC warnings instead of vanishing silently. The
    # warnings about the object's own dates come first.
    task_warnings: list[str] = field(default_factory=list)
    # The place of each task that is taken, for the warnings about it.
    task_paths: dict[str, str] = field(default_factory=dict)
    nfc_warnings: list[str] = field(default_factory=list)
    # Set once documents are made for the object, so that they can be dropped
    # again when the object does not come to be.
    doc_store: Any = None


@dataclass
class _TaskDraft:
    """One task of the object while it is shaped: as the file has it
    (``entry``), as it will be stored (``data``), and its place below the
    object for the warnings about it (``path``)."""

    entry: dict[str, Any]
    name: str
    path: str
    data: dict[str, Any]


async def _import_object(run: _ImportRun, idx: int) -> None:
    """Import (or, a dry run, plan) the object at ``idx`` of the file. Its
    outcome is noted on the run: created, or refused and why."""
    obj_entry = run.file.objects[idx]
    # Guard against malformed-but-schema-valid input (the schema only checks
    # json_content is a str): a non-dict entry / non-dict object would raise
    # AttributeError and escape the per-object try/except below.
    if not isinstance(obj_entry, dict):
        run.refuse(idx, f"object {idx + 1}", "not an object")
        return
    obj_data = obj_entry.get("object", {})
    if not isinstance(obj_data, dict):
        run.refuse(idx, f"object {idx + 1}", "invalid object data", ".object")
        return
    # A number for a name ran .strip() on it before the per-object try:
    # the whole import aborted, its earlier objects already created (bug
    # audit 2026-10-17, W-6).
    raw_name = obj_data.get("name")
    obj_name = raw_name.strip() if isinstance(raw_name, str) else ""
    if not obj_name:
        run.refuse(idx, f"object {idx + 1}", "missing name", ".object.name")
        return

    draft = _ObjectDraft(idx=idx, entry=obj_entry, data=obj_data, name=obj_name, obj_id=uuid4().hex, where=_Where(idx))
    # Everything read from the file for this object is shaped below; a
    # value of a type nothing expects (a list where an id belongs, a date
    # that does not exist) used to escape this loop and abort the whole
    # import after the first objects were created (bug audit 2026-09-29).
    # Such an object is reported and skipped; the others still import.
    try:
        _shape_object(run, draft)
        _shape_parts(draft)
        _shape_tasks(run, draft)
        _note_nfc_duplicates(run, draft)
        await _import_documents(run, draft)
    except Exception:  # one malformed object must not sink the import
        _LOGGER.exception("JSON import of %s: object skipped — malformed data", obj_name)
        run.refuse(idx, obj_name, "malformed data")
        await _drop_imported_documents(draft.doc_store, draft.obj_id)
        return

    await _create_object(run, draft)


def _shape_object(run: _ImportRun, draft: _ObjectDraft) -> None:
    """The object itself: its fields, the template it came from, its lineage
    (the NEW entry ids) and whether it is the battery fleet."""
    hass, dev_map, where = run.hass, run.file.dev_map, draft.where
    obj_data, obj_name, obj_id = draft.data, draft.name, draft.obj_id
    install_warnings: list[str] = []
    warranty_warnings: list[str] = []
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
        "installation_date": import_day(obj_data.get("installation_date"), f"{obj_name}: installation date", install_warnings),
        "warranty_expiry": import_day(obj_data.get("warranty_expiry"), f"{obj_name}: warranty expiry", warranty_warnings),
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
    draft.import_obj = import_obj
    draft.task_warnings.extend(where.note(".object.installation_date", text) for text in install_warnings)
    draft.task_warnings.extend(where.note(".object.warranty_expiry", text) for text in warranty_warnings)
    # 2.94: the source template, when the backup names one we know.
    if obj_data.get("template_id") in run.known_templates:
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
    draft.lineage_pending = run.lineage.apply(import_obj, obj_data)
    draft.own_old_entry_id = str(draft.entry.get("entry_id") or "")

    # Battery fleet identity (object flag + exclude/include lists + the
    # self-charging opt-in). The fleet is ONE object by invariant
    # (find_fleet_entry returns the first flagged entry), so the flag is
    # only restored when this instance has no fleet yet — otherwise the
    # payload imports as a plain object (fresh part ids, no task flag).
    draft.is_fleet = _import_fleet_identity(hass, obj_data, import_obj, obj_name, planned=run.planned)


def _shape_parts(draft: _ObjectDraft) -> None:
    """The object's spare parts, each under a fresh id."""
    # Spare parts: regenerate ids (like tasks) and remember the mapping so
    # task-side links (consumes_parts / part_ref) can be rewritten below.
    # Stock is dynamic Store state — collected here, written after setup.
    # Fleet type-parts keep their deterministic ``batt_<type>`` ids: the
    # fleet reconcile / mark-replaced paths key on them, so a re-minted
    # uuid would orphan the whole battery-type ↔ part mapping.
    where, is_fleet = draft.where, draft.is_fleet
    part_id_map, import_parts, part_warnings = draft.part_id_map, draft.import_parts, draft.part_warnings
    parts_list = draft.entry.get("parts", [])
    if isinstance(parts_list, list):
        for part_idx, part_entry in enumerate(parts_list):
            # A name that is no text (a number in a file edited by
            # hand) raised here and took the whole object with it
            # (review 2026-12-06, L5).
            part_name = part_entry.get("name") if isinstance(part_entry, dict) else None
            if not isinstance(part_name, str) or not part_name.strip():
                continue
            old_id = str(part_entry.get("id") or "")
            new_id = old_id if _keep_fleet_part_id(is_fleet, old_id) else uuid4().hex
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
                part_warnings.append(where.note(f".parts[{part_idx}]", f"part {raw_part.get('name')!r} dropped — {err}"))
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


def _shape_tasks(run: _ImportRun, draft: _ObjectDraft) -> None:
    """The object's tasks: each that has a name gets a fresh id and goes
    through :func:`_shape_task`."""
    tasks_list = draft.entry.get("tasks", [])
    if not isinstance(tasks_list, list):
        tasks_list = []
    for task_idx, task_entry in enumerate(tasks_list):
        if not isinstance(task_entry, dict):
            continue
        task_name = (task_entry.get("name") or "").strip()
        if not task_name:
            continue
        task_id = uuid4().hex
        tpath = draft.task_paths[task_id] = f".tasks[{task_idx}]"
        old_task_id = str(task_entry.get("id") or "")
        if old_task_id:
            draft.task_id_map[old_task_id] = task_id
        task = _TaskDraft(entry=task_entry, name=task_name, path=tpath, data=_copied_task(run.hass, draft.obj_id, task_entry, task_id, task_name))
        _shape_task(run, draft, task)
        draft.import_tasks[task_id] = task.data
        draft.import_obj["task_ids"].append(task_id)
    # D#321: every task got a fresh id; the rules that name another task of
    # the object, and a pause that waits for one, follow to the new ids.
    remap_references(draft.import_tasks, draft.task_id_map)


def _copied_task(hass: HomeAssistant, obj_id: str, task_entry: dict[str, Any], task_id: str, task_name: str) -> dict[str, Any]:
    """A task as the file has it: the fields an import takes, copied as
    they are. The steps of :func:`_shape_task` check and clean them."""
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
        # D#321 (the ids in on_fail are re-pointed in _shape_tasks).
        "ask_result",
        "on_fail",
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
    return task_data


def _shape_task(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """Check and clean one copied task, step by step (in this order: the
    part links replace ``task.data``, and the later steps read the result)."""
    _check_task_fields(draft, task)
    _rewrite_history_parts(run, draft, task)
    _shape_task_phases(task)
    _rewrite_part_links(run, draft, task)
    _sanitize_task_schedule(run, draft, task)
    _sanitize_task_display(draft, task)
    _validate_task_trigger(run, draft, task)
    _settle_task(run, draft, task)


def _check_task_fields(draft: _ObjectDraft, task: _TaskDraft) -> None:
    """The types of the copied fields, and the state a task carries besides
    them: its pause, the fleet marker with its logs, its origin, the
    completion counter and the ticks of the running cycle."""
    task_entry, task_data, task_name, tpath = task.entry, task.data, task.name, task.path
    where, task_warnings = draft.where, draft.task_warnings
    # Fields that later code looks up or iterates as they are: a value
    # of another type (a list where a user id belongs, a number for the
    # rotation pool) is dropped and named, instead of skipping the
    # object or breaking it after the import (bug audit 2026-09-29;
    # tests/test_import_fuzz.py feeds every field every type).
    for key, expected in _TASK_FIELD_TYPES.items():
        if key in task_data and not isinstance(task_data[key], expected):
            task_data.pop(key)
            task_warnings.append(where.note(f"{tpath}.{key}", f"{task_name}: {key} dropped — wrong type"))

    # #193: a task's pause — the object's markers, validated the
    # same way (garbage would freeze the task forever).
    if (marker := _iso_marker(task_entry.get("paused_at"))) is not None:
        task_data["paused_at"] = marker
    if (end := pause_end_day(task_entry.get("paused_until"))) is not None:
        task_data["paused_until"] = end
    # D#321: the tasks a pause waits for, by their ids in the file.
    if "paused_at" in task_data and (waits := clean_waits(task_entry.get(PAUSED_FOR_KEY))):
        task_data[PAUSED_FOR_KEY] = waits

    # The fleet's single aggregate task keeps its marker (detail view
    # renders the battery section; the fleet reconcile repairs its
    # trigger). Only ONE task may carry it, and only on the fleet.
    if draft.is_fleet and task_entry.get(BATTERY_FLEET_TASK_FLAG) is True and not draft.fleet_task_seen:
        task_data[BATTERY_FLEET_TASK_FLAG] = True
        draft.fleet_task_seen = True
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
    if is_whole(next_ref) and 1 < next_ref <= 10**9:
        task_data["next_history_ref"] = next_ref

    raw_progress = task_entry.get("checklist_progress")
    if isinstance(raw_progress, dict):
        items = set(task_data.get("checklist") or [])
        progress = {k: bool(v) for k, v in raw_progress.items() if isinstance(k, str) and k in items}
        if progress:
            task_data["checklist_progress"] = progress


def _rewrite_history_parts(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """The parts each history entry recorded follow the new ids."""
    task_data = task.data
    # #130: history entries carry used_parts, and since they are
    # editable (stock reconciled by delta), the part ids must follow
    # the regenerated ones: the object's own and those of another
    # object's pool alike (_ImportLineage.used_parts_rewriter). A
    # link whose part is not in this instance stays as written and
    # degrades to the safe recorded-only path, name preserved.
    used_rewrite = run.lineage.used_parts_rewriter(draft.own_old_entry_id, draft.part_id_map)
    for hist_entry in task_data.get("history") or []:
        if "used_parts" not in hist_entry:
            continue
        used = hist_entry["used_parts"]
        kept_used = used_rewrite(used) if isinstance(used, list) else []
        if kept_used:
            hist_entry["used_parts"] = kept_used
            # Two links that fell onto one part are one link now
            # (the last): the entry's parts cost was the sum over
            # both and said more than the entry holds. Counted
            # again from the links that are kept, where they
            # carry a price (a cost without priced links is the
            # file's own word and stays).
            if "parts_cost" in hist_entry and _links_fell_together(used, kept_used) and parts_value(kept_used) is not None:
                refresh_parts_cost(hist_entry)
        else:
            hist_entry.pop("used_parts")


def _shape_task_phases(task: _TaskDraft) -> None:
    """The task's phases and the cursor into them."""
    task_entry, task_data = task.entry, task.data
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


def _rewrite_part_links(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """The parts the task consumes (and its buy marker) follow the new ids."""
    task_data, task_name, tpath = task.data, task.name, task.path
    where, task_warnings, part_id_map = draft.where, draft.task_warnings, draft.part_id_map
    # Part links — task level AND per phase (helpers.parts.
    # map_part_links, one rule for both): own links follow the
    # regenerated part ids; a pool of another object (#111) follows
    # that object's new ids when it is part of this import, stays
    # when the object lives in THIS instance, and is dropped rather
    # than restored pointing nowhere.
    if task_data.get("consumes_parts") is not None and not isinstance(task_data["consumes_parts"], list):
        task_data.pop("consumes_parts", None)
    lost_links: list[str] = []
    task_data, _links_changed = map_part_links(task_data, run.lineage.link_rewriter(draft.own_old_entry_id, part_id_map, lost_links))
    task_data, _links_changed = map_part_link_lists(task_data, _links_as_stored)
    task_warnings.extend(
        where.note(f"{tpath}.consumes_parts", f"{task_name}: part link dropped — {why}") for why in dict.fromkeys(lost_links)
    )
    ref = task_data.get("part_ref")
    if isinstance(ref, dict) and ref.get("part_id") in part_id_map:
        task_data["part_ref"] = {"part_id": part_id_map[ref["part_id"]]}
    elif ref is not None:
        task_data.pop("part_ref", None)
    task.data = task_data


def _sanitize_task_schedule(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """Who the completion action runs as, the dates and intervals, the
    rotation's assignee and the to-do lists the task is mirrored into."""
    hass = run.hass
    task_data, task_name, tpath = task.data, task.name, task.path
    where, task_warnings = draft.where, draft.task_warnings
    # A completion action runs as the importing admin — never as the
    # user a file names (bug audit 2026-09-27, SEC-2).
    _stamp_imported_action_owner(task_data, run.user_id)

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
            task_warnings.append(where.note(f"{tpath}.due_date", f"{task_name}: due date {task_data['due_date']!r} is no date — dropped"))
            task_data.pop("due_date", None)
        else:
            task_data["due_date"] = due
    lp = task_data.get("last_performed")
    if lp is not None and parse_iso_date(lp) is None:
        task_data.pop("last_performed", None)
    elif _future_last_performed(lp):
        task_data.pop("last_performed", None)
        task_warnings.append(where.note(f"{tpath}.last_performed", f"{task_name}: last performed date {lp} is in the future — dropped"))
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
        task_warnings.append(
            where.note(f"{tpath}.mirror_todo_entities", f"{task_name}: {', '.join(own)} is a Maintenance Supporter list, not mirrored into")
        )


def _sanitize_task_display(draft: _ObjectDraft, task: _TaskDraft) -> None:
    """The notification icon, the time of day and the entity slug."""
    task_data, task_name, tpath = task.data, task.name, task.path
    where, task_warnings = draft.where, draft.task_warnings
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
            task_warnings.append(where.note(f"{tpath}.entity_slug", f"{task_name}: entity_slug dropped — not [a-z0-9_]+"))
        elif slug != raw_slug:
            task_data["entity_slug"] = slug
            task_warnings.append(where.note(f"{tpath}.entity_slug", f"{task_name}: entity_slug normalised to {slug!r}"))


def _validate_task_trigger(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """The trigger, checked like a WS write; its live state is kept."""
    hass = run.hass
    task_data, task_name, tpath = task.data, task.name, task.path
    where, task_warnings = draft.where, draft.task_warnings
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
        # render=False: a template rule's template is checked for shape and
        # syntax only; a backup is restored before its devices report.
        tc_errors, _warnings = _validate_trigger_config(hass, tc, render=False)
        if tc_errors:
            task_data.pop("trigger_config", None)
            task_warnings.append(where.note(f"{tpath}.trigger_config", f"{task_name}: trigger dropped — {tc_errors[0]}"))
        elif isinstance(trigger_state, dict) and trigger_state:
            tc["_trigger_state"] = trigger_state
    elif tc is not None:
        task_data.pop("trigger_config", None)
        task_warnings.append(where.note(f"{tpath}.trigger_config", f"{task_name}: trigger dropped — not a mapping"))


def _settle_task(run: _ImportRun, draft: _ObjectDraft, task: _TaskDraft) -> None:
    """This instance's people and devices, and the object's archive."""
    task_data, import_obj = task.data, draft.import_obj
    remap_task_users(task_data, run.file.user_map)
    remap_task_device(task_data, run.file.dev_map)
    # An archived object's tasks are archived with it (object/archive
    # cascades). A file that archives only the object — hand-written,
    # or from before the cascade — left them active: an "overdue"
    # task of a retired machine on the dashboard (seen on the demo,
    # 2026-09-29).
    if import_obj.get("archived_at") and not task_data.get("archived_at"):
        task_data["archived_at"] = import_obj["archived_at"]
        task_data["archived_reason"] = ARCHIVE_REASON_OBJECT


def _note_nfc_duplicates(run: _ImportRun, draft: _ObjectDraft) -> None:
    """Check for NFC tag duplicates across imported tasks."""
    for new_task_id, t_data in draft.import_tasks.items():
        nfc_val = t_data.get("nfc_tag_id")
        if nfc_val:
            nfc_warn = _nfc_duplicate(run.hass, nfc_val, run.planned)
            if nfc_warn:
                draft.nfc_warnings.append(draft.where.note(f"{draft.task_paths[new_task_id]}.nfc_tag_id", nfc_warn))


async def _import_documents(run: _ImportRun, draft: _ObjectDraft) -> None:
    """The object's documents: made (a dry run: counted against the cap), and
    the references to them re-pointed at their new ids."""
    # (roadmap P6) recreate document metadata + web-links for the object
    # (blobs travel via the /config backup; a JSON-only import leaves
    # file docs dangling, which the storage-hygiene repair issue catches).
    # Done BEFORE the entry is created: the docs get fresh ids, and the
    # history entries (completion photos, #161) and spare parts (doc_id)
    # that point at them by id must be re-pointed before they are
    # persisted — the export carries the old ids for exactly this.
    obj_id, obj_name = draft.obj_id, draft.name
    where, task_warnings = draft.where, draft.task_warnings
    task_id_map, part_id_map = draft.task_id_map, draft.part_id_map
    import_docs = draft.entry.get("documents")
    if run.dry_run:
        # No document is made; the cap is the loss a count can tell.
        if isinstance(import_docs, list) and (over := _documents_over_cap(import_docs, task_id_map)):
            task_warnings.append(where.note(".documents", f"documents: {over} left out, an object takes at most {MAX_DOCS_PER_OBJECT}"))
    elif isinstance(import_docs, list) and import_docs:
        doc_store = draft.doc_store = run.hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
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
                _remap_document_refs(draft.import_tasks, draft.import_parts, doc_id_map)


async def _create_object(run: _ImportRun, draft: _ObjectDraft) -> None:
    """Hand the shaped object to the flow step (a dry run: ask what it would
    do) and note the outcome on the run."""
    obj_entry, obj_name, import_tasks = draft.entry, draft.name, draft.import_tasks
    try:
        new_entry_id, refusal = await _create_or_plan(
            run.hass, {CONF_OBJECT: draft.import_obj, CONF_TASKS: import_tasks, "parts": draft.import_parts}, run.planned
        )
    except Exception:
        _LOGGER.exception("JSON import failed for %s", obj_name)
        run.refuse(draft.idx, obj_name, "unexpected error")
        await _drop_imported_documents(draft.doc_store, draft.obj_id)
        return
    if new_entry_id is not None:
        run.lineage.created(obj_entry.get("entry_id"), new_entry_id, draft.part_id_map, draft.lineage_pending)
        for old_task_id, new_task_id in draft.task_id_map.items():
            run.moved_tasks[old_task_id] = (new_entry_id, new_task_id)
        entry_info: dict[str, Any] = {
            "entry_id": new_entry_id,
            "name": obj_name,
            "task_count": len(import_tasks),
        }
        task_warnings = draft.part_warnings + draft.task_warnings
        if draft.nfc_warnings or task_warnings:
            entry_info["warnings"] = draft.nfc_warnings + task_warnings
        # A dry run dropped nothing: it says so in its answer only.
        for warning in () if run.dry_run else task_warnings:
            _LOGGER.warning("JSON import of %s: %s", obj_name, warning)
        run.created.append(entry_info)
        run.created_at.append(draft.where)
        # Restored stocks (in the Store from the first setup, see above)
        # can sit below the reorder threshold: the entry's setup runs the
        # buy-task catch-up for every object with parts.
    else:
        run.refuse(draft.idx, obj_name, refusal or "unknown")
        await _drop_imported_documents(draft.doc_store, draft.obj_id)
        if refusal == "already_configured":
            run.lineage.existing(obj_entry)


async def _finish_import(run: _ImportRun) -> list[dict[str, str]] | None:
    """After the last object: point the lineage at objects created later and
    report what it lost; then (a real run) repair the settings' references
    to the imported tasks and clear the people nobody is here. A dry run
    returns its list of problems instead, a real run None."""
    hass, lineage, created = run.hass, run.lineage, run.created
    _report_lost_lineage(created, lineage.finish(write=not run.dry_run), log=not run.dry_run)
    if run.dry_run:
        for info, where in zip(created, run.created_at, strict=True):
            for sentence, key in lineage.lost_fields.get(info["entry_id"], {}).items():
                where.note(f".object.{key}", sentence)
        return _import_problems(run.errors, run.error_at, created, run.created_at)
    if run.moved_tasks:
        gentry = get_global_entry(hass)
        if gentry is not None and (changed := repair_task_refs(dict(get_global_options(hass)), hass, run.moved_tasks)):
            merge_global_options(hass, gentry, changed)
    if created:
        # References to people that match nobody here are cleared now, with
        # the rules the boot-time sweep applies (a rotation below two members
        # dissolves) — and named in the result instead of vanishing at the
        # next restart.
        await async_prune_task_user_orphans(hass)
    return None


def _import_answer(run: _ImportRun, settings_applied: list[str], problems: list[dict[str, str]] | None) -> dict[str, Any]:
    """The command's result. ``problems``: a dry run's findings
    (:func:`_finish_import`), which mark the answer as a dry run's."""
    resp: dict[str, Any] = {
        "imported": run.created,
        "total": len(run.file.objects),
        "created": len(run.created),
    }
    if settings_applied:
        resp["settings_applied"] = settings_applied
    if run.errors:
        resp["errors"] = run.errors
    if run.file.unmatched_users:
        resp["unmatched_users"] = run.file.unmatched_users
    if problems is not None:
        _as_dry_run(resp, problems)
    return resp
