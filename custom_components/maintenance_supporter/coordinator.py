"""DataUpdateCoordinator for the Maintenance Supporter integration.

``MaintenanceCoordinator`` is assembled from three parts on a shared base:

- ``coordinator_base.py``: ``CoordinatorBase``, the state and the task
  accessors every part needs,
- ``coordinator_refresh.py``: ``RefreshMixin``, the refresh and status engine,
- ``coordinator_lifecycle.py``: ``LifecycleMixin``, complete / skip / reset /
  postpone / undo,
- ``coordinator_triggers.py``: ``TriggerBridgeMixin``, the bridge to the
  trigger entities.

This module stays the import point: the class, and every module-level name
that lived here before the split. A test that patches a name a method looks
up (``time``, a helper function, a constant) patches it in the part that
holds the method.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from .coordinator_base import _LOGGER, TriggerRebuildHost, _double_tap_age, _takes_day_suggestion
from .coordinator_lifecycle import _LIFECYCLE_TYPES, LifecycleMixin, _recorded_tap_age
from .coordinator_refresh import (
    _STATE_READING_TRIGGER_TYPES,
    RefreshMixin,
    _degraded_task_result,
    _inert_task_result,
    _notify_task_label,
)
from .coordinator_triggers import _TRIGGER_EPOCH_TYPES, TriggerBridgeMixin

if TYPE_CHECKING:
    from .calendar import MaintenanceCalendar
    from .todo import MaintenanceTodoList

__all__ = [
    "_LIFECYCLE_TYPES",
    "_LOGGER",
    "_STATE_READING_TRIGGER_TYPES",
    "_TRIGGER_EPOCH_TYPES",
    "MaintenanceCoordinator",
    "TriggerRebuildHost",
    "_degraded_task_result",
    "_double_tap_age",
    "_inert_task_result",
    "_notify_task_label",
    "_recorded_tap_age",
    "_takes_day_suggestion",
]


class MaintenanceCoordinator(RefreshMixin, LifecycleMixin, TriggerBridgeMixin):
    """Coordinator for a single maintenance object and its tasks."""

    def register_calendar_entity(self, calendar_entity: MaintenanceCalendar) -> None:
        """Register the calendar entity for state updates."""
        self._calendar_entity = calendar_entity

    def register_todo_entity(self, todo_entity: MaintenanceTodoList) -> None:
        """Register the global to-do list entity for state updates."""
        self._todo_entity = todo_entity
