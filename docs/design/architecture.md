# Architecture: the layers and where a change lives

`docs/ARCHITECTURE.md` is the map: every module with a line on what it does,
the data model, the WebSocket commands. This page is the reasoning behind
the map: which module may know about which, where a rule has its one home,
and which tests hold that. Where this page and a test disagree, the test is
right.

## Three layers

Innermost first. A module may import from its own layer and from the layers
inside it, never outward.

| Layer | What | May use Home Assistant |
|---|---|---|
| **Core** | Rules and arithmetic: schedules, status, dates, parts, rotation, search, number checks | No, apart from the clock and time zone in a few named modules |
| **Domain** | Everything else below the surfaces: `helpers/`, `domain/`, `models/`, `entity/`, the coordinator, the stores | Yes |
| **Surfaces** | WebSocket commands, services, voice intents, HTTP views, entity platforms, config flows | Yes |

- **The core is a closed set.** A core module imports only other core
  modules. The list is derived from the imports, not kept by hand: a module
  that starts importing Home Assistant drops out of the core and the test
  says so. That closedness is what makes the core testable without fixtures
  and worth mutation testing (`docs/design/mutation-testing.md`).
- **Reading the clock** is allowed only in the clock-bound core modules
  (`helpers/dates`, `helpers/status`, `helpers/trigger_fallback`,
  `helpers/interval_analyzer`, `helpers/prediction_cache`). Everything else
  in the core is handed its "today".
- **Nothing below the surfaces imports a surface.** A helper that needs
  something a WebSocket module has means the thing is in the wrong place.
- **Surfaces do not import each other.** A service does not call a WebSocket
  handler, a voice intent does not call a service. They meet one layer down.
  `__init__.py` wires them all and is no surface itself.

Held by `tests/test_architecture_layers.py`, which reads the imports with
`ast` and runs nothing. Run the file directly to see what the rules find.

## Where a change lives

A change to an object, a task, a part or the vacation can be asked for from
the panel (a WebSocket command), an automation (a service) and a voice
sentence. Each surface does three things and no more: parse what it was
sent, check who is asking, report the result in its own format. What the
change *is* has one home:

| Change | Home |
|---|---|
| Complete, skip, reset, postpone a task | `MaintenanceCoordinator` (`complete_maintenance` and its siblings) |
| Create, update, delete, move a task | `helpers/task_persist.py` |
| Create an object | `helpers/object_create.py` |
| Update, delete, pause, resume an object | `domain/objects.py` |
| Pause, resume a task | `domain/tasks.py` |
| Snooze a task's reminders | `NotificationManager.snooze_task` (the panel and the service reach it through `domain/tasks.py`, which adds the refusal) |
| The vacation | `domain/vacation.py` |
| Every stock booking and part order | `parts_runtime.py` |

The `domain/` package is the newest of these homes and the pattern for the
next one: its functions take `hass` and the entry they act on, know nothing
about connections or service calls, and refuse by raising `DomainError`.

### One refusal, two ways to say it

`DomainError` carries a machine code (`not_found`, `invalid_date`,
`already_paused`), an English message, and a key into the integration's
translated exceptions. It is a `ServiceValidationError`, so:

- a **service** lets it propagate, and Home Assistant shows the translated
  text in the automation editor and the trace;
- a **WebSocket handler** answers `send_domain_error`, which sends the code
  and the message the panel has always received.

The voice intents call the older homes (the coordinator, the notification
manager) and speak their own sentences; none of them uses `domain/` yet.

A rule added to a domain function is therefore refused the same way on every
surface, and `tests/test_curated_services.py` holds a service and its
WebSocket command to the same stored result.

Held by `tests/test_domain_layer.py`: the domain knows no connection and no
service call, every translation key it names exists, the handlers
that were moved write nothing themselves, and the number of direct writes to
a config entry in the surfaces may only go down.

## The coordinator: no lock, one rule

Each object has one coordinator. Its lifecycle methods (complete, skip,
reset, postpone, restore) are coroutines, and two of them can be under way
for the same task: a button and an automation, a double tap.

They are safe without a lock because of one rule: **between reading a
task's stored state and writing it back, a lifecycle method does not
`await`.** Home Assistant runs them on one event loop, so a stretch without
an `await` cannot be interleaved. What comes after the write (firing the
event, booking parts, running the completion action, refreshing) may take
its time: the state is already consistent.

A lock was considered and not built. A completion's tail books spare parts,
and a part pool shared between objects makes the tail of one object's
completion call into another object's coordinator. A lock held across that
tail is a deadlock between two objects completing at once; a lock released
before it protects nothing the rule does not already protect.

Held by `tests/test_task_mutations_atomic.py`: an `ast` check that no
lifecycle method has an `await` between its read and its write, and
concurrency tests that run completions side by side with a slowed store.

### One class, four parts

`MaintenanceCoordinator` is one class to everything that uses it, and it is
put together from five modules, each with one job:

| Module | Holds |
|---|---|
| `coordinator_base.py` | the state every part shares: the constructor with every attribute, reading a task merged from entry and store, writing its dynamic state back |
| `coordinator_refresh.py` | the refresh: a result per task, the trigger fallback, repair issues, what a refresh notifies and dismisses, the budget check |
| `coordinator_lifecycle.py` | what changes a task: complete, skip, reset, postpone, restore, and what a completion sets off |
| `coordinator_follow_up.py` | what follows a failed result: the follow-up task made due, the tasks that wait for it |
| `coordinator_triggers.py` | the bridge to the live triggers: runtime state, the cooldown after a completion, edges |
| `coordinator.py` | the assembly, and the two registrations of the calendar and to-do entities |

The parts import in one direction: lifecycle and trigger bridge know only
the base, the refresh knows the base and the trigger bridge, and no part
imports `coordinator.py`. A method has one definition across the parts, so
the order of the base classes decides nothing. All four log under the name
`...coordinator`, as before the split, so a log level set for it still
applies.

Held by `tests/test_coordinator_split.py` (the assembly, one definition per
name, the import direction, a size limit per part) and by the no-`await`
check above, which reads every `coordinator*.py`.

## Data

- **Config entry data** holds what the user set up: the object, its tasks,
  its parts. A change here is a config entry update; one that adds or removes
  an entity reloads the object.
- **The store** (one file per object) holds what happens: history, last
  performed, trigger runtime, stock counts. It changes often and never
  reloads anything.
- A read surface gets both merged (`helpers/aggregate.py`); nothing else
  merges them by hand.

`tests/test_random_walks.py` walks a household through a few hundred random
actions with time passing in between and checks after every step that the
two stay sound: a known status for every task, no negative stock, a history
that only grows, and nothing changed by an action that was refused.
