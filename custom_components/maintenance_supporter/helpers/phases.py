"""Task phases (#139): a cyclic sequence of different activities on ONE
shared cadence.

Some maintenance is a fixed cycle of distinct steps on one clock — the
robot-mower blade protocol (swap disks → flip blades → swap disks → REPLACE
blades), "every 4th car service is the big one", and friends. One task keeps
the scheduling correct (the cadence resets on completion, so a late step
pushes everything); the phases carry the differing CONTENT: name, checklist,
consumed parts, required completion fields.

Model:
- ``phases``  — dict of phase DEFINITIONS keyed by a slug id. Definitions +
  sequence are separate so a step used twice (both "swap" occurrences) is
  edited once and pools its statistics by id.
- ``phase_sequence`` — the ordered cycle of def ids (repeats allowed).
- ``phase_cursor`` — DYNAMIC (Store, like the rotation pointer): the index
  of the phase currently due. Advances only on a latest completion; skip,
  missed, reset and pure backfills leave it untouched (the physical state
  did not change — the same step stays due, only the clock restarts).

A phase field that is SET overrides the task-level field; unset falls
through to the task (override, never merge — predictable).
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from typing import TYPE_CHECKING, Any

from ..const import CONF_PARTS
from .calendar_source import with_event_titles  # calendar_source imports schedule
from .completion_requirements import sanitize_required_completion_fields
from .parts import sanitize_consumes_parts

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

MAX_PHASE_DEFS = 10
MAX_PHASE_SEQUENCE = 12
MAX_PHASE_NAME_LENGTH = 100
MAX_PHASE_NOTES_LENGTH = 500

_PHASE_ID_RX = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")

# Fields a phase definition may override on the task. Kept as a tuple so the
# sanitizer, the effective-value reader and the TS dialog agree by
# construction.
PHASE_OVERRIDE_FIELDS: tuple[str, ...] = ("checklist", "consumes_parts", "required_completion_fields")


def sanitize_phase_defs(value: object) -> dict[str, dict[str, Any]]:
    """Clean the phase-definition map: slug ids, capped names/notes, known
    override fields only. ``consumes_parts`` gets its full part validation at
    the write path (the caller has the part registry); here it is shape-only.
    """
    if not isinstance(value, dict):
        return {}
    out: dict[str, dict[str, Any]] = {}
    for raw_id, raw_def in value.items():
        if len(out) >= MAX_PHASE_DEFS:
            break
        if not isinstance(raw_id, str) or not _PHASE_ID_RX.match(raw_id):
            continue
        if not isinstance(raw_def, dict):
            continue
        name = raw_def.get("name")
        if not isinstance(name, str) or not name.strip():
            continue
        clean: dict[str, Any] = {"name": name.strip()[:MAX_PHASE_NAME_LENGTH]}
        notes = raw_def.get("notes")
        if isinstance(notes, str) and notes.strip():
            clean["notes"] = notes.strip()[:MAX_PHASE_NOTES_LENGTH]
        checklist = raw_def.get("checklist")
        if isinstance(checklist, list):
            items = [str(i).strip()[:200] for i in checklist if isinstance(i, str) and i.strip()]
            if items:
                clean["checklist"] = items[:20]
        rcf = raw_def.get("required_completion_fields")
        if isinstance(rcf, list):
            # Phase fields OVERRIDE the task's — an explicit empty list is a
            # meaningful override ("this phase demands nothing") and must
            # survive, unlike on the task level where [] and absent coincide.
            clean["required_completion_fields"] = sanitize_required_completion_fields(rcf)
        cp = raw_def.get("consumes_parts")
        if isinstance(cp, list) and cp:
            clean["consumes_parts"] = cp  # per-part validation at the write path
        out[raw_id] = clean
    return out


def sanitize_phase_sequence(value: object, defs: dict[str, Any]) -> list[str]:
    """Clean the cycle: known def ids only, capped length."""
    if not isinstance(value, list) or not defs:
        return []
    seq = [item for item in value if isinstance(item, str) and item in defs]
    return seq[:MAX_PHASE_SEQUENCE]


def apply_phase_fields(
    hass: HomeAssistant,
    entry: ConfigEntry,
    task_data: dict[str, Any],
    raw_defs: object,
    raw_sequence: object,
) -> None:
    """Sanitize + store the phase config (#139) — shared by the WS create and
    update and the options flow's phases step.

    Empty/invalid defs or sequence remove BOTH fields (a task either has a
    usable cycle or none). Per-phase consumes_parts get the same part-registry
    validation the task-level field gets.
    """
    from .shared_parts import foreign_part_resolver

    defs = sanitize_phase_defs(raw_defs)
    for definition in defs.values():
        if "consumes_parts" in definition:
            links = sanitize_consumes_parts(
                definition["consumes_parts"],
                set(entry.data.get(CONF_PARTS) or {}),
                foreign_part_ids=foreign_part_resolver(hass),
            )
            if links:
                definition["consumes_parts"] = links
            else:
                del definition["consumes_parts"]
    sequence = sanitize_phase_sequence(raw_sequence, defs)
    if defs and sequence:
        task_data["phases"] = defs
        task_data["phase_sequence"] = sequence
    else:
        task_data.pop("phases", None)
        task_data.pop("phase_sequence", None)


def has_phases(task: Mapping[str, Any] | None) -> bool:
    return bool(task and task.get("phases") and task.get("phase_sequence"))


def clamp_phase_cursor(cursor: object, sequence_len: int) -> int:
    """A cursor from the Store against the CURRENT sequence (which an edit
    may have shortened) — the Store wins on restore, but never out of range."""
    if sequence_len <= 0:
        return 0
    if isinstance(cursor, bool) or not isinstance(cursor, (int, float, str)):
        return 0
    try:
        value = int(cursor)
    except (ValueError, OverflowError):
        return 0
    if value < 0:
        return 0
    return value % sequence_len


def current_phase(task: Mapping[str, Any] | None) -> dict[str, Any] | None:
    """The phase definition currently due, or None for a phase-less task.

    Returns ``{id, name, index, count, ...def fields}``.
    """
    if not task or not has_phases(task):
        return None
    defs: dict[str, Any] = task.get("phases") or {}
    seq: list[str] = task.get("phase_sequence") or []
    cursor = clamp_phase_cursor(task.get("phase_cursor", 0), len(seq))
    phase_id = seq[cursor]
    definition = defs.get(phase_id)
    if not isinstance(definition, dict):
        return None
    return {"id": phase_id, "index": cursor, "count": len(seq), **definition}


def current_phase_summary(task: Mapping[str, Any] | None) -> dict[str, Any] | None:
    """``{id, name, index, count}`` of the phase currently due, or None (#139)
    — the compact shape the task sensor's attributes and the WS task summary
    expose. Each built its own copy (DRY audit 2026-09-26 B)."""
    phase = current_phase(task)
    if phase is None:
        return None
    return {"id": phase["id"], "name": phase["name"], "index": phase["index"], "count": phase["count"]}


def task_label(task: Mapping[str, Any] | None, event_titles: Iterable[str] | None = None) -> str:
    """THE display label of a task: its name, the cycle phase currently due
    (#139: "Mower blades · Replace blades" says what the work IS) and, for a
    calendar-driven task, the titles of the next events (#189: "Put the bins
    out · Residual waste, Paper").

    Every surface that names a task to a person goes through here — the
    status notifications had it, while lead reminders, the completion
    notification and the to-do rows sent the bare name (bug audit
    2026-09-26, DRY BR-A5). *event_titles* are the next events' titles a
    task result carries (``TaskResult.next_event_titles``; ``None`` = none).
    """
    data: Mapping[str, Any] = task or {}
    name = str(data.get("name") or data.get("id") or "")
    phase = current_phase(dict(data))
    return with_event_titles(f"{name} · {phase['name']}" if phase else name, event_titles)


def effective_field(task: Mapping[str, Any] | None, field: str) -> Any:
    """The value *field* effectively has for the phase currently due:
    set on the phase → the phase's value; else the task's value."""
    phase = current_phase(task)
    if phase is not None and field in PHASE_OVERRIDE_FIELDS and field in phase:
        return phase[field]
    return (task or {}).get(field)


# ── Options-flow text format ────────────────────────────────────────────────
#
# The config-flow's minimal phase editor is a single textarea (the
# edit_checklist precedent): one line per SEQUENCE step, repeats by repeating
# the name, and an optional checklist for a phase on the first line that
# names it — "Replace blades: new blades; torque screws". Per-phase parts
# and required-fields overrides stay panel-only (their task-level twins are
# not flow-editable either) and are PRESERVED across a flow edit.

_SLUG_RX = re.compile(r"[^a-z0-9_-]+")


def _slug_for(name: str, taken: set[str]) -> str:
    base = _SLUG_RX.sub("-", name.lower()).strip("-")[:24] or "phase"
    if not _PHASE_ID_RX.match(base):
        base = "phase"
    slug, n = base, 2
    while slug in taken:
        slug = f"{base}-{n}"
        n += 1
    return slug


def phases_to_text(defs: dict[str, Any], sequence: list[str]) -> str:
    """Serialize a phase config for the options-flow textarea."""
    lines: list[str] = []
    seen: set[str] = set()
    for pid in sequence:
        definition = defs.get(pid) or {}
        name = str(definition.get("name") or pid)
        checklist = definition.get("checklist")
        if pid not in seen and isinstance(checklist, list) and checklist:
            lines.append(f"{name}: " + "; ".join(str(item) for item in checklist))
        else:
            lines.append(name)
        seen.add(pid)
    return "\n".join(lines)


def _split_phase_line(line: str, known: Mapping[str, str]) -> tuple[str, str]:
    """A line's step name and its checklist part. A name may hold a colon
    itself ("Swap: disks"): the whole line or its longest start that names a
    step in *known* comes first, then the first colon (bug round 2026-12-22,
    G4: two such steps became one, and their parts and history were gone)."""
    if line.lower() in known:
        return line, ""
    cuts = [i for i, char in enumerate(line) if char == ":"]
    cut = next((i for i in reversed(cuts) if line[:i].strip().lower() in known), cuts[0] if cuts else len(line))
    return line[:cut].strip(), line[cut + 1 :]


def parse_phases_text(
    text: str, existing_defs: dict[str, Any] | None
) -> tuple[dict[str, dict[str, Any]], list[str]]:
    """Inverse of :func:`phases_to_text` — RAW defs + sequence for the
    canonical sanitizers (callers run sanitize_phase_defs/_sequence, or
    the shared :func:`apply_phase_fields`, on the result).

    Names match existing definitions case-insensitively so their ids stay
    stable (history ``phase_id`` and the Store cursor key off them) and
    their panel-only overrides (parts, required fields, notes) survive the
    flow edit. A ``Name: item; item`` line sets that phase's checklist
    (first such line wins); a name-only line of a phase that previously
    had a checklist keeps it unless another line rewrote it. Empty text
    clears the cycle.
    """
    existing = existing_defs or {}
    by_name = {str(d.get("name", "")).strip().lower(): pid for pid, d in existing.items() if isinstance(d, dict)}
    defs: dict[str, dict[str, Any]] = {}
    sequence: list[str] = []
    checklist_set: set[str] = set()
    for line in (text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        name, checklist_raw = _split_phase_line(line, by_name)
        if not name:
            continue
        pid = by_name.get(name.lower())
        if pid is None:
            pid = _slug_for(name, set(defs) | set(existing))
            by_name[name.lower()] = pid
        if pid not in defs:
            base = existing.get(pid)
            defs[pid] = dict(base) if isinstance(base, dict) else {}
            defs[pid]["name"] = name
        if checklist_raw.strip() and pid not in checklist_set:
            items = [item.strip() for item in checklist_raw.split(";") if item.strip()]
            # A list left as it was written keeps its items: one with a
            # semicolon in it was cut in two.
            kept = defs[pid].get("checklist")
            if isinstance(kept, list) and checklist_raw.strip() == "; ".join(str(item) for item in kept).strip():
                items = kept
            if items:
                defs[pid]["checklist"] = items
                checklist_set.add(pid)
        sequence.append(pid)
    # Drop defs that never made it into the sequence (defensive; every line
    # that defines also sequences) and let the canonical sanitizers cap.
    return defs, sequence
