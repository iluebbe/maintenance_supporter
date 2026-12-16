"""The changes a user can make, each written once.

A change to an object, a task, a part or the vacation can be asked for from
several surfaces: a WebSocket command of the panel, an action in an
automation, a voice sentence. Each surface parses what it was sent and checks
who is asking; what the change *is* (what is validated, what is written, what
is reloaded) lives here, so a rule fixed for one surface is fixed for all.

The functions take ``hass`` and the entry they act on, raise
:class:`~.errors.DomainError` when they refuse, and return what the caller
reports back. They know nothing about connections, message ids or service
calls, and import no surface (``tests/test_architecture_layers.py``).

What lives here: object update, delete, pause and resume (:mod:`.objects`),
task pause and resume (:mod:`.tasks`), the vacation (:mod:`.vacation`).

The older changes have their one home elsewhere and are not copied here:

* completing, skipping, resetting and postponing a task:
  ``MaintenanceCoordinator`` (``complete_maintenance`` and its siblings);
* creating, updating and deleting a task: ``helpers/task_persist.py``;
* creating an object: ``helpers/object_create.py``;
* every stock booking and part order: ``parts_runtime.py``;
* snoozing reminders: ``NotificationManager.snooze_task``.

``docs/design/architecture.md`` has the whole picture.
"""

from __future__ import annotations

from .errors import DomainError

__all__ = ["DomainError"]
