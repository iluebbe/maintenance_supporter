"""Tripwire: the panel task-dialog and the HA config-flow must stay at parity.

A maintenance task can be edited in two UIs — the custom panel's
``task-dialog.ts`` and Home Assistant's options config-flow
(``config_flow_options_task.py`` + trigger/checklist sub-steps). Every
user-facing task field should be editable in both, otherwise a task created in
one UI silently can't be maintained in the other (the class of bug behind the
2.12.0 recovery-flag preserve-hack).

This test extracts the set of task storage-keys each surface writes and asserts
their symmetric difference is exactly the *known, intentional* divergences —
so **adding a new field to one UI without the other fails the build**. When a
divergence is deliberate, add it to the allowlist here with a reason.
"""

from __future__ import annotations

import re
from pathlib import Path

from custom_components.maintenance_supporter import const

ROOT = Path(__file__).resolve().parent.parent / "custom_components" / "maintenance_supporter"
DIALOG_TS = ROOT / "frontend-src" / "components" / "task-dialog.ts"
# The dialog's save payload and its sibling WS messages (the element is split
# into frontend-src/task-dialog/*.ts; _savePayload returns buildSavePayload).
DIALOG_SAVE_TS = ROOT / "frontend-src" / "task-dialog" / "save-payload.ts"
CONFIG_FLOW_SOURCES = [
    # config_flow_options_task.py was split into sibling mixin modules; scan them
    # all (the glob keeps this correct if the split grows further).
    *sorted(ROOT.glob("config_flow_options_task*.py")),
    ROOT / "config_flow.py",
    ROOT / "config_flow_trigger.py",
    # DRY review 2026-09-12: the flow persists a new task through the shared
    # sync core (the legacy last_performed/history write lives there now).
    ROOT / "helpers" / "entry_tasks.py",
]

# Keys that appear in the dialog payload but are WS transport, not task fields.
_TRANSPORT_KEYS = {"type", "entry_id", "task_id"}
# Config-flow-side form-transport keys held on ``_current_task`` but parsed into
# a real storage key before persisting (the config-flow twin of _PANEL_KEY_ALIASES).
# ``labels_text`` is the free-text field parsed into the ``labels`` list.
_CONFIG_FLOW_TRANSPORT_KEYS = {"labels_text"}
# Server-managed, non-user-editable keys a surface may assign internally
# (e.g. the config-flow initializes an empty history on task creation). Not a
# parity concern — neither UI "edits" them.
_INTERNAL_KEYS = {"history"}
# The dialog sends the task's type under `task_type`; the WS handler maps it to
# the `type` storage key the config-flow writes directly. Compare at storage level.
_PANEL_KEY_ALIASES = {"task_type": "type"}
# Some task fields the dialog edits through a *sibling* WS call rather than the
# main task/update payload (same capability, different transport). Map that
# endpoint to the storage key it maintains so the field still counts as
# panel-editable — otherwise it looks like a config-flow-only divergence.
_PANEL_SIBLING_WS = {
    "task/set_environmental_entity": "adaptive_config",
}
# The config-flow twin: fields a flow step persists through a SHARED writer
# instead of a direct ``updated_task[...] =`` assignment. The adaptive step
# writes through helpers.task_persist's ``async_persist_adaptive_config`` since the bug
# audit of 2026-09-26 (one write path: immediate save + refresh).
_CONFIG_FLOW_SIBLING_WRITERS = {
    "async_persist_adaptive_config": "adaptive_config",
}

# ─── Intentional divergences (each needs a reason) ──────────────────────────
# Panel-only: advanced completion features the legacy config-flow never grew.
PANEL_ONLY = {
    # D#321: the result question and what a failed result does. The rule
    # picks tasks of the object from a list the panel dialog has (the
    # object's tasks); the legacy flow edits one task without the others
    # around it. The question without the rule would be half the feature.
    "ask_result",
    "on_fail",
    "on_complete_action",  # service call fired on completion (v1.3.0)
    "quick_complete_defaults",  # prefilled notes/cost/duration/feedback
    # Spare-parts consumption links (2.23): parts themselves are managed in the
    # panel's object-detail section only (the documents precedent), so the
    # task-side link selector lives panel-only too — a config-flow multi-select
    # of parts+quantities without the parts CRUD around it would be a stub.
    "consumes_parts",
    # Required completion details (2.44): the same class as the two above —
    # an advanced completion feature the legacy config-flow never grew. It is
    # also the one field whose ENFORCEMENT is surface-independent (the
    # coordinator rejects a completion missing them no matter where it came
    # from), so a config-flow editor would only duplicate the picker, not
    # close a behavioural gap.
    "required_completion_fields",
    # Task phases (#139): the flow DOES edit these — the edit_phases step's
    # minimal textarea editor (names + checklists + sequence) writes both via
    # the shared helpers.phases.apply_phase_fields, which this extractor cannot
    # see (it only reads direct `updated_task[...] = ` assignments in the
    # CONFIG_FLOW_SOURCES). Allowlisted so the indirection doesn't fail the
    # gate; per-phase parts/required-fields overrides remain panel-only like
    # their task-level twins. Coverage: tests/test_options_flow_phases.py.
    "phases",
    "phase_sequence",
    # Per-task skip lock (#150): enforcement is surface-independent (the
    # coordinator refuses a skip no matter where it came from), so a
    # config-flow toggle would only duplicate the checkbox - same class as
    # required_completion_fields above.
    "allow_skip",
    # #173: per-task notification mute — a panel-dialog checkbox next to the
    # skip lock; same reasoning as allow_skip.
    "notify_enabled",
    # D#183: external to-do lists the due task is mirrored into — an advanced
    # integration field the legacy config-flow never grew (the consumes_parts
    # class): the panel's entity multi-picker is the editor, enforcement
    # (helpers/todo_mirror.py) is surface-independent.
    "mirror_todo_entities",
    # D#284: the person per weekday of a rotation by weekday — a grid of
    # weekday chips per person in the panel; the options flow offers the
    # rotation itself and keeps the days of a task it edits.
    "weekday_assignees",
    # #231: the opt-out of the default to-do lists — the same class; the panel
    # dialog's choice is the editor, an options-flow task edit keeps it.
    "mirror_todo_use_default",
    # D#229: the entity and state that complete the due task — the same
    # class: an entity picker plus the entity's state picker in the panel
    # dialog, enforced surface-independently (helpers/complete_when.py); an
    # options-flow task edit keeps it (the flow never rebuilds the task).
    "complete_when",
    # #252: the task's own notification texts — four kinds with a title and
    # a message each and the placeholders beside them; the panel dialog is
    # the editor, the notification manager reads them on every surface, and
    # an options-flow task edit keeps them (the flow never rebuilds the task).
    "notification_texts",
}
# Config-flow-only: none at the top-level task-field layer. Compound triggers
# and per-entity trigger removal are *within* trigger_config and are covered by
# the separate trigger-parity roadmap item, not a top-level task field.
CONFIG_FLOW_ONLY: set[str] = set()


def _resolve_conf(name: str) -> str | None:
    """Resolve a CONF_* constant name to its storage-key string value."""
    value = getattr(const, name, None)
    return value if isinstance(value, str) else None


def _panel_fields() -> set[str]:
    # _save sends what _savePayload returns (DRY round 4 split it out), and
    # that is buildSavePayload of task-dialog/save-payload.ts.
    dialog = DIALOG_TS.read_text(encoding="utf-8")
    delegate = dialog[dialog.index("private _savePayload(") :]
    assert "return buildSavePayload(this);" in delegate[: delegate.index("}")], "the dialog's _savePayload is buildSavePayload"
    assert "(this._savePayload())" in dialog, "the dialog's _save sends _savePayload()"
    src = DIALOG_SAVE_TS.read_text(encoding="utf-8")
    # Isolate the save payload builder so unrelated `data.` uses elsewhere
    # don't leak in.
    start = src.index("export function buildSavePayload(")
    end = src.index("return data;", start)
    body = src[start:end]

    fields: set[str] = set()
    # `data.<key> = ...`
    fields.update(re.findall(r"\bdata\.([a-z_][a-z0-9_]*)\s*=", body))
    # keys in the initial `const data: ... = { key: ..., }` literal
    literal = body[body.index("= {") : body.index("};")]
    fields.update(re.findall(r"^\s*([a-z_][a-z0-9_]*)\s*:", literal, re.MULTILINE))

    fields -= _TRANSPORT_KEYS | _INTERNAL_KEYS
    result = {_PANEL_KEY_ALIASES.get(f, f) for f in fields}

    # Fields the dialog maintains via a sibling WS endpoint (whole-file scan,
    # since these messages are built outside the payload builder; the dialog's
    # _save sends them).
    for endpoint, storage_key in _PANEL_SIBLING_WS.items():
        if f'"maintenance_supporter/{endpoint}"' in src + dialog:
            result.add(storage_key)
    return result


def _config_flow_fields() -> set[str]:
    fields: set[str] = set()
    for path in CONFIG_FLOW_SOURCES:
        src = path.read_text(encoding="utf-8")
        # `<dict>[ "literal" ] = ...`  — the storage key is the literal
        for key in re.findall(
            r'(?:updated_task|new_task|task_data|_current_task)\[\s*"([a-z_][a-z0-9_]*)"\s*\]\s*=',
            src,
        ):
            fields.add(key)
        # `<dict>[ CONF_* ] = ...` — resolve the constant to its storage key
        for conf_name in re.findall(
            r"(?:updated_task|new_task|task_data|_current_task)\[\s*(CONF_[A-Z_]+)\s*\]\s*=",
            src,
        ):
            resolved = _resolve_conf(conf_name)
            if resolved:
                fields.add(resolved)
        for writer, storage_key in _CONFIG_FLOW_SIBLING_WRITERS.items():
            if f"await {writer}(" in src:
                fields.add(storage_key)
    return fields - _INTERNAL_KEYS - _CONFIG_FLOW_TRANSPORT_KEYS


def test_panel_and_config_flow_task_fields_are_at_parity() -> None:
    panel = _panel_fields()
    config_flow = _config_flow_fields()

    # Sanity: both extractors found a substantial, overlapping core. If a
    # refactor moves the save-site and the regex silently matches nothing,
    # this guards against a false green.
    core = {"name", "type", "interval_days", "warning_days", "enabled", "notes"}
    assert core <= panel, f"panel extractor missed core fields: {core - panel}"
    assert core <= config_flow, f"config-flow extractor missed core fields: {core - config_flow}"

    panel_only = panel - config_flow
    config_flow_only = config_flow - panel

    unexpected_panel_only = panel_only - PANEL_ONLY
    unexpected_config_flow_only = config_flow_only - CONFIG_FLOW_ONLY

    assert not unexpected_panel_only, (
        "Task field(s) editable in the panel but NOT in the config-flow "
        f"(add to config_flow_options_task.py, or allowlist as PANEL_ONLY with a "
        f"reason): {sorted(unexpected_panel_only)}"
    )
    assert not unexpected_config_flow_only, (
        "Task field(s) editable in the config-flow but NOT in the panel "
        f"(add to task-dialog.ts _savePayload, or allowlist as CONFIG_FLOW_ONLY with a "
        f"reason): {sorted(unexpected_config_flow_only)}"
    )
