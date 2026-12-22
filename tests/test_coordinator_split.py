"""The object coordinator is one class cut into parts (structure tripwire).

``coordinator.py`` was one class of 2,733 lines. It is now assembled from a
shared base and three parts, each in its own module:

- ``coordinator_base.py``: ``CoordinatorBase``, the state and the accessors
  every part needs,
- ``coordinator_refresh.py``: ``RefreshMixin``, the refresh and status engine,
- ``coordinator_lifecycle.py``: ``LifecycleMixin``, complete / skip / reset /
  postpone / undo,
- ``coordinator_follow_up.py``: ``FollowUpMixin``, what follows a failed result
  (the base of the lifecycle part),
- ``coordinator_triggers.py``: ``TriggerBridgeMixin``, the bridge to the
  trigger entities.

Pinned here: the assembly, one definition per method, the direction of the
imports between the parts, a size limit per module (growth is a conscious
edit of this file) and the names ``coordinator`` has always exported.
"""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

from custom_components.maintenance_supporter import (
    coordinator,
    coordinator_base,
    coordinator_follow_up,
    coordinator_lifecycle,
    coordinator_refresh,
    coordinator_triggers,
)
from custom_components.maintenance_supporter.coordinator import MaintenanceCoordinator
from custom_components.maintenance_supporter.coordinator_base import CoordinatorBase
from custom_components.maintenance_supporter.coordinator_follow_up import FollowUpMixin
from custom_components.maintenance_supporter.coordinator_lifecycle import LifecycleMixin
from custom_components.maintenance_supporter.coordinator_refresh import RefreshMixin
from custom_components.maintenance_supporter.coordinator_triggers import TriggerBridgeMixin

PACKAGE = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"

# module → (its class, the line limit: set just above the module's size)
PARTS: dict[str, tuple[str, int]] = {
    "coordinator": ("MaintenanceCoordinator", 250),
    "coordinator_base": ("CoordinatorBase", 400),
    "coordinator_refresh": ("RefreshMixin", 1100),
    "coordinator_lifecycle": ("LifecycleMixin", 1190),
    # 2.129 (D#321): what follows a failed result; its rules are in
    # helpers/result_check.
    "coordinator_follow_up": ("FollowUpMixin", 160),
    "coordinator_triggers": ("TriggerBridgeMixin", 280),
}

# What a part may import from its siblings. The refresh engine reads the
# trigger bridge; nothing else crosses, and nothing imports ``coordinator``.
SIBLING_IMPORTS: dict[str, set[str]] = {
    "coordinator": {"coordinator_base", "coordinator_refresh", "coordinator_lifecycle", "coordinator_triggers"},
    "coordinator_base": set(),
    "coordinator_refresh": {"coordinator_base", "coordinator_triggers"},
    "coordinator_lifecycle": {"coordinator_base", "coordinator_follow_up"},
    "coordinator_follow_up": {"coordinator_base"},
    "coordinator_triggers": {"coordinator_base"},
}

# Every module-level name ``coordinator`` defined before the split.
MODULE_NAMES = [
    "MaintenanceCoordinator",
    "TriggerRebuildHost",
    "_LIFECYCLE_TYPES",
    "_LOGGER",
    "_STATE_READING_TRIGGER_TYPES",
    "_TRIGGER_EPOCH_TYPES",
    "_degraded_task_result",
    "_double_tap_age",
    "_inert_task_result",
    "_notify_task_label",
    "_recorded_tap_age",
    "_takes_day_suggestion",
]

# Every method and property the class had before the split.
CLASS_MEMBERS = [
    "__init__",
    "_assign_task_refs",
    "_async_auto_complete",
    "_async_check_budget",
    "_async_check_for_issues",
    "_async_dismiss_outdated_reminder",
    "_async_maybe_auto_resume",
    "_async_maybe_auto_resume_tasks",
    "_async_notify_completed",
    "_async_notify_status_changes",
    "_async_prefetch_calendar_occurrences",
    "_async_sync_todo_mirror",
    "_async_task_result",
    "_async_update_data",
    "_check_stale_action_entities",
    "_clear_notification_state",
    "_evaluate_trigger_fallback",
    "_get_merged_tasks_data",
    "_in_startup_grace_period",
    "_is_inert",
    "_is_schedule_time_feature_enabled",
    "_lifecycle_event_payload",
    "_log_analysis_failure",
    "_overlay_live_trigger_flips",
    "_persist_and_signal_task_change",
    "_persist_dynamic_state",
    "_publish_combined_due",
    "_record_purchase_price",
    "_require_active",
    "_seed_cooldown_from_history",
    "_seen_clear_since_done",
    "_sent_marks",
    "_trigger_has_reading",
    "_window_open",
    "announced_activation",
    "async_add_trigger_history_entry",
    "async_apply_suggested_interval",
    "async_auto_complete_from_entity",
    "async_auto_complete_on_recovery",
    "async_link_completion_photo",
    "async_persist_trigger_runtime",
    "async_postpone_task",
    "async_rebuild_triggers",
    "async_refresh_now",
    "async_restore_task_fields",
    "complete_maintenance",
    "completion_blocked",
    "completion_cooldown_left",
    "double_tap_age",
    "holds_trigger_seed",
    "in_completion_cooldown",
    "maintenance_object",
    "merged_task",
    "note_live_trigger_state",
    "note_trigger_cleared",
    "note_trigger_edge",
    "note_trigger_recovered",
    "recalculate_budget_cache",
    "register_calendar_entity",
    "register_todo_entity",
    "register_trigger_host",
    "reset_maintenance",
    "skip_maintenance",
    "task_result",
    "task_results",
    "task_sensor_entity_id",
    "tasks",
    "trigger_already_announced",
    "unattended_refusal",
]


def _tree(module: str) -> ast.Module:
    return ast.parse((PACKAGE / f"{module}.py").read_text(encoding="utf-8"))


def _definitions(module: str) -> tuple[list[str], list[str]]:
    """``(methods of the part's class, module-level functions and classes)``."""
    class_name = PARTS[module][0]
    methods: list[str] = []
    top: list[str] = []
    for node in _tree(module).body:
        if isinstance(node, ast.ClassDef) and node.name == class_name:
            methods += [member.name for member in node.body if isinstance(member, (ast.FunctionDef, ast.AsyncFunctionDef))]
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            top.append(node.name)
    return methods, top


def test_the_coordinator_is_assembled_from_the_three_parts() -> None:
    assert MaintenanceCoordinator.__bases__ == (RefreshMixin, LifecycleMixin, TriggerBridgeMixin)
    assert MaintenanceCoordinator.__mro__[:6] == (
        MaintenanceCoordinator,
        RefreshMixin,
        LifecycleMixin,
        TriggerBridgeMixin,  # the refresh part's base too, so before the lifecycle's
        FollowUpMixin,
        CoordinatorBase,
    )
    for part, module in ((RefreshMixin, "refresh"), (LifecycleMixin, "lifecycle"), (FollowUpMixin, "follow_up"), (TriggerBridgeMixin, "triggers"), (CoordinatorBase, "base")):
        assert issubclass(part, CoordinatorBase)
        assert part.__module__ == f"custom_components.maintenance_supporter.coordinator_{module}"
    # The parts hold the behaviour; the assembled class adds the two entity
    # registrations and nothing else.
    own = {name for name, value in vars(MaintenanceCoordinator).items() if callable(value) or isinstance(value, property)}
    assert own == {"register_calendar_entity", "register_todo_entity"}


def test_no_method_is_defined_in_two_parts() -> None:
    """A method defined in two parts would be decided by the order of the
    bases: one of the two silently never runs."""
    homes: dict[str, list[str]] = {}
    top_homes: dict[str, list[str]] = {}
    for module in PARTS:
        methods, top = _definitions(module)
        assert methods, f"{module}.py: class {PARTS[module][0]} not found"
        assert len(methods) == len(set(methods)), f"{module}.py defines a method twice"
        for name in methods:
            homes.setdefault(name, []).append(module)
        for name in top:
            top_homes.setdefault(name, []).append(module)
    assert {name: where for name, where in homes.items() if len(where) > 1} == {}
    assert {name: where for name, where in top_homes.items() if len(where) > 1} == {}


def test_the_parts_import_each_other_in_one_direction() -> None:
    """Lifecycle and trigger bridge know only the base, the refresh engine
    also reads the trigger bridge, and no part imports the assembled class:
    what two parts need lives in the base."""
    for module, allowed in SIBLING_IMPORTS.items():
        found = set()
        for node in ast.walk(_tree(module)):
            if isinstance(node, ast.ImportFrom) and node.level == 1:
                names = [node.module] if node.module else [alias.name for alias in node.names]
                found |= {name for name in names if name == "coordinator" or name.startswith("coordinator_")}
        assert found == allowed, module


@pytest.mark.parametrize("module", sorted(PARTS))
def test_a_module_stays_within_its_size(module: str) -> None:
    """Raise a limit on purpose, or cut again: ``coordinator.py`` itself only
    assembles the class."""
    limit = PARTS[module][1]
    lines = len((PACKAGE / f"{module}.py").read_text(encoding="utf-8").splitlines())
    assert lines < limit, f"{module}.py has {lines} lines (limit {limit})"


def test_every_part_is_listed_here() -> None:
    assert sorted(path.stem for path in PACKAGE.glob("coordinator*.py")) == sorted(PARTS)


def test_what_was_importable_from_the_coordinator_still_is() -> None:
    missing = [name for name in MODULE_NAMES if not hasattr(coordinator, name)]
    assert missing == []
    assert sorted(coordinator.__all__) == sorted(MODULE_NAMES)
    assert [name for name in CLASS_MEMBERS if not hasattr(MaintenanceCoordinator, name)] == []


def test_the_parts_log_under_the_coordinator_s_name() -> None:
    """One logger, named as before the split: a logger level set for
    ``custom_components.maintenance_supporter.coordinator`` keeps working."""
    assert coordinator._LOGGER.name == "custom_components.maintenance_supporter.coordinator"
    for part in (coordinator_base, coordinator_refresh, coordinator_lifecycle, coordinator_follow_up, coordinator_triggers):
        assert part._LOGGER is coordinator._LOGGER, part.__name__
