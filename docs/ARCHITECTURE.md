# Maintenance Supporter — Architecture & Design

A Home Assistant custom integration for tracking, scheduling, and predicting maintenance of household objects and devices. Combines time-based scheduling, sensor-driven triggers, adaptive ML algorithms, and environmental correlation for intelligent maintenance management.

**Version:** 2.129.0 | 487 source files (230 Python + 257 TypeScript) | **98% test coverage** (8,633 backend tests + 2,879 frontend tests)

This document is the map: what exists and where. The reasons behind the rules a change has to keep are in the design notes:

- [design/architecture.md](design/architecture.md): the layers and what may import what, where a rule lives so that every surface keeps it, and why task mutations need no lock.
- [design/frontend-architecture.md](design/frontend-architecture.md): one element out of many modules, a `render()` without effects, the redraw gate, state shared across bundles.
- [design/security.md](design/security.md): who may do what (the three tiers), the HTTP views, uploads, links and what the diagnostics leave out.
- [design/mutation-testing.md](design/mutation-testing.md): the mutation check and its job in CI.

---

## High-Level Architecture

```
                          +-----------------+
                          |   Config Flow   |  (create objects, add tasks, configure triggers,
                          |                 |   trigger summary, user dropdown, templates)
                          +--------+--------+
                                   |
                          writes config entries
                                   v
+-------------------+    +-------------------+    +-------------------+
|   Services API    |--->|   Coordinator     |--->|   Sensor Entities |
| (27 services:     |    | (per object)      |    | (status/next-due/ |
|  complete, skip,  |    | - status compute  |    |  days-until-due   |
|  reset, snooze,   |    | - trigger mgmt    |    |  per task; parts, |
|  postpone; pause  |    | - predictions     |    |  summary, fleet,  |
|  and resume; add, |    |                   |    |  doc storage)     |
|  update, delete   |    |                   |    +-------------------+
|  and list objects |    |                   |    +-------------------+
|  and tasks; the   |    |                   +--->| Binary Sensor     |
|  vacation; the    |    |                   |    | (per task)        |
|  spare-part       |    |                   |    | - is_on = problem |
|  actions and      |    |                   |    |                   |
|  orders;          |    |                   |    +-------------------+
|  export_data.     |    |                   |
|  services.yaml)   |    |                   |
+-------------------+    |                   |
                         |                   |
+-------------------+    | - history         |    +-------------------+
|   WebSocket API   |--->|                   +--->|  Button Entities  |
| (120 commands)    |    +--------+----------+    | (complete / skip /|
| - CRUD objects    |             |          |    |  reset, per task) |
| - statistics      |             |          |    +-------------------+
| - subscribe       |             |          |    +-------------------+
| - battery fleet   |             |          +--->|  Calendar Entity  |
| - documents/parts |             |          |    | (global, all tasks)|
| - saved views     |             |          |    +-------------------+
| - discovery       |             |          |    +-------------------+
+-------------------+             |          +--->|  To-do List       |
                                  |               | (global, all tasks)|
+-------------------+             v               +-------------------+
|   Frontend Panel  |    +-------------------+
| (LitElement + TS) |    |  Trigger System   |    +-------------------+
| - today           |    | (threshold,       |    |  Notification Mgr |
| - overview        |    |  counter,         |    | - per-status      |
| - calendar        |    |  state_change,    |    | - quiet hours     |
| - settings        |    |  runtime,         |    | - mobile actions  |
| - object detail   |    |  compound)        |    | - user-specific   |
| - task detail     |    | - multi-entity    |    +-------------------+
| - dialogs         |    | - per-entity state|
+-------------------+    +-------------------+    +-------------------+
                                                  | Assist / Voice    |
+-------------------+    +-------------------+    | (15 intents)      |
|  Lovelace Cards   |    |   Helpers         |    | + Logbook         |
|  + dashboard      |    |                   |    +-------------------+
|    strategy       |    | - interval_analyzer (EWA + Weibull)
+-------------------+    | - sensor_predictor (degradation + env)
                         | - entity_analyzer (stats + discovery)
                         | - signatures/ (298 integrations, 642 signals)
                         | - battery_fleet, documents, parts, saved_views
                         | - notification_manager, csv_handler, qr_generator
                         +-------------------+
```

---

## Core Design Decisions

### Two-Entry Model
- **Global entry** (`GLOBAL_UNIQUE_ID`): Integration-wide settings, panel toggle, notification config, currency (1.4.9+ in General Settings, was under Budget), budgets
- **Per-object entries**: One config entry per maintenance object, each with its own coordinator

This enables per-object lifecycle management (add/remove objects independently) while sharing resources like the NotificationManager and panel registration.

### Two-Tier Storage (ConfigEntry + Store)
Static task configuration (name, type, interval, trigger thresholds, `created_at`) lives in `ConfigEntry.data` and is only written on explicit user edits or via `async_migrate_entry` on schema bumps (e.g. minor_version 1 → 2 backfilled `created_at`). Frequently-changing dynamic state (history, last_performed, adaptive_config, trigger_runtime) lives in per-entry Store files (`.storage/maintenance_supporter.<entry_id>`), using debounced 60-second writes to minimize SD-card wear on Raspberry Pi.

One-time idempotent migration on first load extracts dynamic fields from ConfigEntry.data into the Store. All consumers use `store.merge_all_tasks()` to recombine static + dynamic data at read time.

Two **global** Store files complement the per-entry ones: `.storage/maintenance_supporter.documents` (document metadata + the content-addressed blob registry) and, since 2.67, `.storage/maintenance_supporter.shopping_sync` — the uid mapping between buy tasks and the rows the shopping-list sync created in the user's `todo.*` list, which is what lets the sync touch only its own rows.

`async_migrate_entry` is currently at **`MINOR_VERSION = 4`** (`config_flow.py`), applying every pending step in order on load:

| Step | What it does |
|---|---|
| 1 → 2 (issue #30) | Backfills `created_at` from the earliest history timestamp (or today), so `next_due` has a real anchor instead of always resolving to "today" |
| 2 → 3 (schedule-model v2) | Rewrites the flat recurrence fields into the nested `schedule` object via `normalize_task_storage()` |
| 3 → 4 (discussion #49) | Seeds `responsible_user_id` on **rotation** tasks that were configured without an initial assignee, via `helpers/sanitize.py::seed_rotation_assignee` — those tasks were invisible to every user filter (panel, card, calendar card, saved views, per-user notifications) until their first completion ran `advance_rotation` |

### Coordinator as Central Hub
All data flows through `MaintenanceCoordinator` (one per object):
- Periodic refresh every 5 minutes
- Computes task status (OK / DUE_SOON / OVERDUE / TRIGGERED)
- Manages trigger state preservation between refreshes
- Runs adaptive interval analysis and sensor predictions
- Tracks entity availability with grace periods
- Checks budget thresholds and sends notifications
- Writes dynamic state to Store (debounced), static config to ConfigEntry

### Single-Source Status Aggregation (2.4.0+)
Cross-object KPI counts (overdue / due_soon / triggered / needs_attention / ok / total_tasks) are computed in exactly one place — `helpers/aggregate.py::compute_status_counts`. That single function feeds three surfaces so they can never disagree:
- the `maintenance_supporter/statistics` WebSocket endpoint (panel KPI chips + Lovelace card header — it projects the historical subset of keys),
- the six global **summary sensors** (`sensor.maintenance_supporter_*`) via a no-poll `MaintenanceSummaryCoordinator` on the global entry, and
- the dashboard-strategy Overview headline (which renders the summary entities through a markdown template).

The summary coordinator never polls: it recomputes when any object coordinator updates, when a new object entry appears (`SIGNAL_NEW_OBJECT_ENTRY`), or when a trigger flips (`EVENT_TRIGGER_ACTIVATED` / `EVENT_TRIGGER_DEACTIVATED`) — mirroring the live-update path of `maintenance_supporter/subscribe`. Counts read each task's coordinator-computed `TaskResult.status` (disabled tasks are already forced to `ok`), so the entities, panel chips, and strategy headline always show identical numbers.

### Archive & Retention (2.10.0+)
Tasks and objects can be **archived** — retired without deleting, so the long-term record (cost/budget, warranty, completion history, adaptive learning) survives. `archived` is a status with **highest precedence**: it's checked first in both `MaintenanceTask.status` and its twin `helpers/status.py::compute_live_status`, so an archived item reads `archived` regardless of due/trigger state. That single status change makes it inert at most consumers *for free* — `archived` isn't in `_PROBLEM_STATUSES` (binary_sensor off), `notify_statuses` (no notifications), or `_COUNTED_STATUSES` (excluded from KPI counts). The rest filter explicitly: the coordinator short-circuits archived tasks (no trigger eval / adaptive / issue checks), the calendar and the `compute_status_counts` *total* skip them, action buttons go unavailable, and sensor trigger setup is skipped on reload. **Budget is the deliberate exception** — cost totals read completion *history*, not status, so already-spent costs keep counting.

State lives in `entry.data` (`archived_at` ISO timestamp + `archived_reason` ∈ `manual`/`auto`/`object`) — not a `_DYNAMIC_TASK_FIELDS` field, so it survives the Store merge with no storage migration. Archiving an **object** cascades `archived_reason=object` to its active tasks; unarchiving the object reverts exactly those, while unarchiving a recurring task re-anchors `last_performed=today` for a fresh cycle. A daily **retention sweep** (`helpers/retention.py`, a 24 h `async_track_time_interval` with `cancel_on_shutdown`) auto-archives completed one-offs past `archive_oneoff_days` and auto-deletes auto-archived one-offs past `delete_archived_oneoff_days` — pure decisions `should_auto_archive` / `should_auto_delete`; manual archives are never auto-deleted. WS: `task|object/archive|unarchive` (`@require_write`).

### Action Buttons (single action layer)
Per-task `button.*` entities (complete / skip / reset) live on each object device. The **global hub deliberately has no buttons** — `button.py::async_setup_entry` returns early for the global entry, because export belongs to the `export_data` service (a button entity can't trigger a browser download). The buttons add **no new logic**: `async_press` calls the same `coordinator.complete_/skip_/reset_maintenance` methods used by the `maintenance_supporter.*` services, the mobile-notification actions, the to-do list, and the voice intents — one action layer behind every front-end. Task-deletion cleanup removes every per-task entity (sensor / binary_sensor / buttons) by matching the task UUID inside the `unique_id`, so no platform-specific list needs maintaining.

### Event-Driven + Periodic Hybrid
Trigger sensors update immediately via HA state_change events, but the coordinator still refreshes periodically to:
- Catch time-based status transitions
- Run complex predictions (Weibull, seasonal, sensor degradation)
- Detect missing entities and create repair issues
- Evaluate fallback trigger conditions for missed events

### Config Flow UX
- Entity selector pre-populates existing entity_ids when editing a trigger
- All 8 compound trigger steps have proper translations in both config and options flows
- Go-back navigation on all forms for non-linear editing
- 98 object templates in 10 categories (vehicle, home, building, household, appliance, garden, pool, tech, pets, health) with pre-configured tasks and triggers; their display strings live in `templates_i18n.py`. Seasons are written for the northern hemisphere and resolved at creation by `build_template_task` (mirrored south of the equator, dropped where there is no winter); `country_notes` add a legal hint for one country at creation (French boiler duty, Polish chimney inspection …) and `country_intervals` its cycle (the UK's yearly MOT) — keys may also be regions (ISO 3166-2, `US-NY`; the region's entry wins over its country's), and an interval of `NOT_DUE` (0) leaves the task out where no such duty exists (no vehicle inspection in Florida); `winter_only` tasks are left out where there is no winter (`template_tasks`, shared by the config flow, the panel and the gallery read); `recommend_template` matches each template's `dwellings` / `starter` / `traits` / `countries` / `requires` / `only_countries` against the home profile (`helpers/home_profile.py`, climate from `helpers/climate.py` + `data/climate/`, state / province / region from `helpers/region.py` + `data/regions/` or the `home_region` setting)

### Pure Python Helpers
`interval_analyzer` has zero HA dependencies, enabling isolated unit testing and reuse outside HA. `sensor_predictor` and `entity_analyzer` depend on the HA recorder and state machine for data access, but their core algorithms (linear regression, Pearson correlation, Weibull analysis) are pure Python.

### Time & Date Handling
All time/date code uses `homeassistant.util.dt` (`dt_util`) — never `datetime.now()`, `datetime.utcnow()`, or `date.today()` from stdlib. This ensures consistency between the running HA timezone and the values written/compared in code, regardless of what the host system clock reports.

| Use case | Helper |
|---|---|
| "Now" in HA timezone | `dt_util.now()` (returns aware `datetime`) |
| "Now" in UTC for storage | `dt_util.utcnow()` |
| Today's date in HA timezone | `dt_util.now().date()` |
| Convert aware → HA-local | `dt_util.as_local(dt)` |

**Reads from history/storage** must defensively reattach a timezone to naive ISO strings (legacy data may exist). The pattern used throughout the codebase:
```python
dt = datetime.fromisoformat(ts)
if dt.tzinfo is None:
    dt = dt.replace(tzinfo=dt_util.DEFAULT_TIME_ZONE)
```
**Writes** always produce TZ-aware ISO strings via `dt_util.now().isoformat()` so subsequent reads get a `tzinfo`.

**`next_due` anchor chain** (in priority order):
1. `last_performed` — when the task was actually performed
2. `created_at` — when the task was created (added in v1.0.34, schema-migrated for legacy entries)
3. `dt_util.now().date()` — defensive fallback only

This order ensures a task without history schedules from creation date instead of "today" on every refresh.

### The Schedule model: discriminated-union recurrence

A task's recurrence is one value object — `helpers/schedule.py::Schedule`, a frozen dataclass that is a **discriminated union** keyed by `kind`:

| kind | fields | next due |
|---|---|---|
| `interval` | `every`, `unit` (days/weeks/months/years), `anchor` (completion/planned) | `add_interval()` from the anchor — calendar-aware (months/years clamp to month length, leap years); a clamped planned anchor carries the day it stands for in the dynamic `planned_day` (`Schedule.carry_planned_day`), so the series returns to the 31st |
| `weekdays` | `weekdays[]` (0=Mon … 6=Sun) | the next selected weekday |
| `nth_weekday` | `nth` (1–5, or -1 = last), `weekday`, optional `months[]` | e.g. "1st Saturday"; `helpers/dates.py::next_nth_weekday` |
| `day_of_month` | `day` (1–31, clamped), optional `months[]` | e.g. "the 15th"; `next_day_of_month` |
| `calendar` | `entity_id` (a `calendar.*`), optional `offset`, `months[]`, `ends` | the first event start date strictly after the reference; occurrences come from a **provider hook** (`set_calendar_occurrence_provider`) fed by `helpers/calendar_source.py` (2.89, #187) |
| `one_time` | `due_date` | the date, until completed → done (`is_done`, no re-arm) |
| `manual` | — | none (`next_due` is `None` → always OK) |

**The boundary rule (the actual point).** No consumer reads `every` / `unit` / `weekdays` / … directly; callers ask the Schedule for `next_due(...)` and `span_days()`. The recurrence math lives in exactly one place, so the unit-leak bug class — a consumer doing `timedelta(days=interval_days)` on a count that means "6 **months**" (issues #58/#59) — becomes structurally impossible. The calendar date math (nth-weekday, day-of-month clamping, month restriction) is pure and dependency-free in `helpers/dates.py`.

**Storage is the nested `schedule` object** (canonical). `async_migrate_entry` (`minor_version 2 → 3`) rewrites the old flat fields (`schedule_type` / `interval_days` / `interval_unit` / `interval_anchor` / `due_date`) into it via `normalize_task_storage()` — the single flat→nested writer every persist path runs through (merge-on-overlay, so editing only `interval_days` keeps the stored unit). The calendar kinds *only* exist in this nested form.

**Back-compat is permanent.** `Schedule.parse(task)` reads either shape (nested first, flat fallback), so old `.storage` data and old export files load forever. The WebSocket payload, export, CSV, and the edit-form prefill still speak the flat view via `read_legacy_fields()` (one translation point) **and** carry the nested `schedule` alongside it, so the frontend was not churned. In the CSV the nested schedule is the `schedule` column (JSON): the import reads it back, keeps a calendar kind authoritative and lets edited flat interval cells win over an interval schedule (keeping its season / series end); a CSV without the column falls back to the flat cells. For a calendar kind the derived `schedule_type` is the kind itself (`nth_weekday`, …): flat-only consumers get a coarse-but-honest label, nested-aware ones read `schedule`.

**Sensors stay orthogonal.** A trigger (`trigger_config`) is *not* a schedule kind — a task has a recurrence (any kind, including `manual`) **and** optionally a trigger; `schedule_type == "sensor_based"` is derived from trigger presence, and status precedence (trigger active → TRIGGERED) is unchanged. `schedule_time` likewise stays a separate field (a time-of-day refinement on any kind that yields a due date — interval, calendar kinds, one-time; #168), not part of the `schedule` object.

---

## File Structure

Every figure in this tree — lines, files, the WebSocket modules' command lists, the intent lists — and the
list of modules itself is derived from the code by `scripts/sync_architecture_doc.py`, which runs on every
commit (`.githooks/pre-commit`; enable once per clone with `git config core.hooksPath .githooks`). A new
module appears with its own docstring as the description; CI fails when a module is missing or a figure
drifted. The descriptions are hand-written.

```
custom_components/maintenance_supporter/
├── __init__.py                  (1,111 lines)  Setup / unload / removal of the entries, async_migrate_entry, the shared runtime
├── services.py                  (1,339 lines)  The service actions: schemas and handlers, registered from async_setup
├── listeners.py                   (420 lines)  Integration-wide event listeners: notification buttons, NFC tags, registry changes,
│                                               deleted users
├── daily_jobs.py                  (360 lines)  Timers: retention sweep, the 08:00 digest / warranty / lead-time reminders (made up after a later start), noon retry
├── const.py                     (1,174 lines)  Constants, enums, defaults, PLATFORMS
├── coordinator.py                  (63 lines)  DataUpdateCoordinator per object: the class, put together from the four parts below
├── coordinator_base.py            (375 lines)  What every part of the object coordinator shares: its state and the task accessors
├── coordinator_lifecycle.py     (1,176 lines)  What a person or an automation does to a task: complete, skip, reset, postpone, undo
├── coordinator_refresh.py       (1,094 lines)  The object coordinator's refresh and status engine
├── coordinator_triggers.py        (254 lines)  The object coordinator's bridge to the trigger entities
├── storage.py                     (899 lines)  Per-entry Store (dynamic state, migration, part stock)
├── parts_runtime.py             (1,247 lines)  Spare-parts driver: consume/restock, declarative buy-task reconcile
├── shopping_sync.py               (402 lines)  2.67: mirrors auto buy tasks into a user-picked todo.* list (own-rows uid map)
│
├── config_flow.py                 (922 lines)  Initial setup flow + templates
├── config_flow_helpers.py         (372 lines)  Shared config flow utilities
├── config_flow_options.py          (13 lines)  Options dispatcher
├── config_flow_options_global.py (1,944 lines)  Global settings (general incl. currency, notifications, budgets, panel access)
├── config_flow_options_task.py     (30 lines)  Per-object task options flow — a dispatcher assembled from the mixins below
│   ├── …_task_base.py             (243 lines)  Shared state + threshold-floor (B1) helpers
│   ├── …_task_add.py               (96 lines)  Add-task steps of the options flow, on the shared config_flow_schedule.py
│   ├── …_task_crud.py             (767 lines)  Manage / edit / delete / checklist steps
│   ├── …_task_trigger.py          (571 lines)  Trigger edit / summary / remove steps
│   ├── …_task_adaptive.py         (195 lines)  Adaptive-scheduling step + schema
│   └── …_task_object.py           (165 lines)  Object-settings (metadata) step
├── config_flow_trigger.py       (1,439 lines)  TriggerConfigMixin for trigger UI
├── config_flow_schedule.py        (442 lines)  Add-task + schedule-kind steps shared by BOTH task-creation flows
├── trigger.py                      (56 lines)  Purpose-specific automation triggers (HA 2026.7+, import-guarded)
├── condition.py                    (46 lines)  Purpose-specific automation conditions (HA 2026.7+, import-guarded)
│
│                                               Five platforms (const.PLATFORMS):
├── sensor.py                    (1,183 lines)  MaintenanceSensor (enum, per task), MaintenanceNextDueSensor,
│                                               MaintenanceDaysUntilDueSensor (numeric countdown, disabled by default),
│                                               MaintenanceSummarySensor, PartStockSensor, PartsToReorderSensor,
│                                               BatteryFleetLowSensor, DocumentStorageSensor (per-area cost: entity/area_cost.py)
├── binary_sensor.py               (165 lines)  MaintenanceBinarySensor (problem, per task)
├── button.py                      (132 lines)  Complete / Skip / Reset buttons per task (no global buttons)
├── calendar.py                    (540 lines)  MaintenanceCalendar (global, all tasks)
├── todo.py                        (179 lines)  Global to-do list aggregating every active task
├── entity/                      (4,217 lines)  15 files — Entity bases shared by the platforms, the per-area cost sensors, the trigger engine
│   ├── entity_base.py             (136 lines)  CoordinatorEntity base class
│   ├── summary_coordinator.py     (123 lines)  No-poll coordinator behind the global summary sensors
│   ├── area_cost.py               (281 lines)  Maintenance cost per Home Assistant area as sensors (#191)
│   ├── id_change.py                (27 lines)  In-place entity_id changes (Home Assistant 2026.11, #214)
│   └── triggers/                (3,643 lines)  10 files — The trigger engine: one class per trigger type
│       ├── __init__.py            (283 lines)  Factory: create_triggers(), multi-entity
│       ├── base_trigger.py        (674 lines)  Abstract base with availability tracking
│       ├── threshold.py           (183 lines)  Value above/below trigger
│       ├── counter.py             (277 lines)  Accumulated value trigger
│       ├── state_change.py        (644 lines)  State transition counter
│       ├── runtime.py             (442 lines)  Accumulated operating hours trigger
│       ├── compound.py            (560 lines)  AND/OR compound trigger
│       ├── due_date.py            (100 lines)  Due-date trigger: the device reports WHEN the maintenance is due
│       ├── idle.py                (254 lines)  Idle trigger (D#275): nothing happened for N days
│       └── template.py            (226 lines)  Template trigger: active while a template is true
│
├── websocket/                  (12,471 lines)  120 commands, 27 files — split by domain; tasks.py re-exports the task modules drawn under it
│   ├── __init__.py                (996 lines)  Shared helpers + registration
│   ├── objects.py                 (996 lines)  14 commands: objects, object, object/create, object/update, object/delete,
│   │                                           object/delete_preview, object/duplicate, object/from_template, object/archive,
│   │                                           object/unarchive, object/pause, object/resume, object/replace, entity/attributes
│   ├── tasks.py                    (78 lines)  Backward-compat re-export shim (no handlers of its own)
│   │   ├── tasks_actions.py       (662 lines)  9 commands: task/complete, task/quick_complete, task/undo, task/skip, task/reset,
│   │   │                                       task/set_phase, task/postpone, task/snooze, task/checklist_progress
│   │   ├── tasks_crud.py        (1,236 lines)  5 commands: task/create, task/update, task/delete, task/duplicate, task/move
│   │   ├── tasks_history.py       (380 lines)  2 commands: task/history/update, task/history/delete
│   │   ├── tasks_lifecycle.py     (344 lines)  7 commands: task/archive, task/pause, task/resume, task/unarchive, task/list,
│   │   │                                       task/history, task/trace
│   │   └── tasks_validation.py    (543 lines)  Shared task-payload validation (no handlers)
│   ├── groups.py                  (176 lines)  4 commands: groups, group/create, group/update, group/delete
│   ├── analysis.py                (280 lines)  5 commands: task/analyze_interval, task/apply_suggestion, task/seasonal_overrides,
│   │                                           task/set_environmental_entity, task/set_adaptive
│   ├── users.py                   (178 lines)  3 commands: users/list, task/assign_user, tasks/by_user
│   ├── io.py                      (915 lines)  11 commands: version, templates, export, csv/export, csv/history, objects/csv, csv/import,
│   │                                           settings/export, json/import, qr/generate, qr/batch_generate
│   ├── dashboard.py               (856 lines)  8 commands: settings, statistics, subscribe, schedule/preview, budget_status,
│   │                                           global/update, global/test_notification, notify/user_targets
│   ├── vacation.py                (149 lines)  4 commands: vacation/state, vacation/update, vacation/preview, vacation/end_now
│   ├── parts.py                   (702 lines)  12 commands: part/create, part/update, part/delete, part/move, part/restock, part/use,
│   │                                           part/purchase, part/ready_again, part/dispose, part/order, part/order_cancel,
│   │                                           parts/overview
│   ├── documents.py               (492 lines)  8 commands: documents/list, documents/storage, documents/add_link, documents/update,
│   │                                           documents/delete, documents/discard_upload, documents/search, search
│   ├── problem_sensors.py         (249 lines)  3 commands: problem_sensors/discover, problem_sensors/preview, problem_sensors/adopt
│   ├── saved_views.py             (101 lines)  3 commands: views/list, views/save, views/delete
│   ├── battery_fleet.py           (331 lines)  11 commands: battery_fleet/overview, battery_fleet/status, battery_fleet/overview_history,
│   │                                           battery_fleet/setup, battery_fleet/set_excluded, battery_fleet/set_included,
│   │                                           battery_fleet/set_track_self_charging, battery_fleet/set_due_without_sensor,
│   │                                           battery_fleet/set_ask_cells, battery_fleet/mark_replaced, battery_fleet/record_replacement
│   ├── integration_setups.py      (281 lines)  5 commands: integration_setups/discover, integration_setups/preview,
│   │                                           integration_setups/adopt, integration_setups/reset_offers, integration_setups/wire_resets
│   ├── tags.py                     (52 lines)  1 command: tags/list
│   ├── adopt_batch.py             (149 lines)  Batch scaffolding shared by the two adopt endpoints (DRY audit 2026-09-26 B)
│   ├── reference_numbers.py        (46 lines)  1 command: reference_numbers/compact
│   ├── tasks_bulk.py              (184 lines)  1 command: tasks/update_many
│   ├── template_updates.py        (270 lines)  2 commands: template_updates, template_updates/apply
│   ├── print_pages.py              (70 lines)  1 command: print/stash
│   └── io_import.py             (1,755 lines)  What an import does with a file (the JSON/YAML backup and the CSV)
│
├── views.py                       (541 lines)  Four authenticated HTTP views: DocumentUploadView,
│                                               DocumentServeView, DocumentExcerptView, DocumentsArchiveView
├── intent.py                    (1,041 lines)  8 intents: ListTasks, CompleteTask, TaskInstructions, TaskDue, SnoozeTask, PartStock,
│                                               PostponeTask, SkipTask
├── intent_household.py            (585 lines)  7 intents: RecordReading, AddNote, WhoseTurn, ShoppingList, BoughtPart, LowBatteries, Undo
├── logbook.py                     (337 lines)  Localized activity-timeline descriptions for lifecycle events
├── panel.py                       (144 lines)  Sidebar panel registration
├── frontend/                                  Built esbuild output (committed)
│   ├── __init__.py                (141 lines)  Registers card + strategy shim + code-split strategy dir +
│   │                                           calendar card + locales/ + pdf.js vendor static paths
│   ├── maintenance-panel.js                   Built panel
│   ├── maintenance-card.js                    Built Lovelace card
│   ├── maintenance-calendar-card.js           Built calendar card
│   ├── maintenance-strategy-shim.js           Strategy registration + self-heal shim (extra_module_url)
│   ├── strategy/                              Code-split dashboard strategy + content-hashed chunks/
│   ├── locales/{22 non-EN}.json               Runtime-fetched UI translations
│   └── vendor/pdf.min.mjs, pdf.worker.min.mjs pdf.js for the work sheet's manual excerpt
├── frontend-src/               (65,389 lines)  257 files — TypeScript sources, built into frontend/ by `node esbuild.mjs` (not automatic)
│   ├── maintenance-panel.ts     (2,657 lines)  Panel shell: today / dashboard / calendar / settings tabs,
│   │                                           object detail, task detail, all-objects, deep-link router
│   ├── maintenance-dashboard-strategy.ts (1,287 lines)  Auto-generated dashboard strategy + 4 section strategies
│   ├── maintenance-card.ts        (982 lines)  Lovelace card
│   ├── maintenance-calendar-card.ts (855 lines)  Calendar card (object filter, #83)
│   ├── maintenance-card-editor.ts (544 lines)  Visual editor of the Lovelace card
│   ├── maintenance-strategy-shim.ts (453 lines)  Zero-import boot shim: defines the dashboard AND the four
│   │                                           section strategy tags synchronously (lazy-loads the bundle on
│   │                                           first generate(); v2.73.0), picker entries, scoped-registry self-heal
│   ├── panel-styles.ts          (2,731 lines)  Panel-specific CSS
│   ├── calendar-styles.ts         (304 lines)  Calendar-card CSS
│   ├── styles.ts                (2,279 lines)  Shared CSS, i18n runtime loader (bundled EN + on-demand fetch
│   │                                           of the other 21) + shared helpers; the ONLY module that formats
│   │                                           dates, times and numbers (HA profile date_format/time_format/
│   │                                           number_format via the __msDateTimePrefs singleton) — tripwired
│   │                                           by __tests__/profile-format-single-source.test.ts (#163);
│   │                                           chart-utils px() is the one sanctioned toFixed (SVG geometry)
│   ├── types.ts                   (882 lines)  TypeScript interfaces
│   ├── statistics-service.ts      (382 lines)  WS statistics cache
│   ├── user-service.ts            (131 lines)  HA user list cache
│   ├── dialog-mount.ts            (379 lines)  Lazy dialog mounting (open*Dialog helpers)
│   ├── ws-errors.ts               (286 lines)  WS error → localized message mapping
│   ├── ds-entry.ts                 (58 lines)  Design-sync bundle entry
│   ├── ds-host-stubs.ts           (287 lines)  Design-sync host-element fallbacks
│   ├── ds-mdi-map.ts              (204 lines)  Design-sync previews: mdi icon paths for every `mdi:*` name the frontend uses
│   ├── ds-preview-kit.ts          (231 lines)  Design-sync preview kit: a demo household behind a mock `hass`
│   ├── maintenance-panel-card.ts  (369 lines)  The whole panel as a Lovelace card (#174)
│   ├── status-constants.ts        (110 lines)  Status colors + icons — THE single source for every renderer
│   ├── helpers/                (12,420 lines)  116 files — Pure functions and small services shared by the panel, the cards and the dialogs
│   │   ├── calendar-bucket.ts     (511 lines)  Pure 7/14/30/365-day projection, 5 occurrences max per task, no projection for sensor-based
│   │   ├── notes-markdown.ts      (230 lines)  Notes rendering (ha-markdown hand-off)
│   │   ├── bundle-version.ts       (55 lines)  Stale-bundle guard; the versions of our bundles running in the window
│   │   ├── history-photos.ts       (33 lines)  #161: photo_doc_ids ∪ legacy photo_doc_id, cap 10
│   │   ├── photo-upload.ts        (130 lines)  Multipart upload + orphan cleanup
│   │   ├── reading-slots.ts       (130 lines)  #161 phase 2: entry snapshot, last value per slot, per-slot delta
│   │   ├── area-history.ts        (428 lines)  Area history and costs (#191): every object of an area merged into one lifecycle history
│   │   ├── area-record.ts         (206 lines)  Printable area report (#191): period, key figures, cost per object
│   │   ├── backend-errors.ts       (63 lines)  Backend error texts in the user's language (i18n audit 2026-09-27)
│   │   ├── companion.ts            (23 lines)  Which Home Assistant Companion app hosts the panel, when any
│   │   ├── complete-dialog-args.ts (255 lines)  Everything <maintenance-complete-dialog> needs for ONE task, derived once
│   │   ├── confirm.ts              (44 lines)  The panel's <maintenance-confirm-dialog> for surfaces OUTSIDE the panel
│   │   ├── date-parse.ts           (72 lines)  Typed date entry (forum #23): what a person types → `YYYY-MM-DD`
│   │   ├── document-categories.ts  (44 lines)  Document category tags + icons for the documents section and the task-documents card
│   │   ├── document-filter.ts      (72 lines)  Local filter for a loaded document list (#171) — the object page's documents section and a task's linked documents
│   │   ├── document-url.ts        (203 lines)  Signed URLs for the document API — the one `auth/sign_path` implementation
│   │   ├── download.ts             (50 lines)  Download a text payload as a file — Companion-app safe
│   │   ├── duration.ts             (18 lines)  Minutes typed into a duration field → what the server stores
│   │   ├── event-titles.ts         (61 lines)  #189: titles of the calendar events behind a calendar-driven task's next due date
│   │   ├── format-bytes.ts          (9 lines)  Human-readable byte size (B / KB / MB) for document storage figures
│   │   ├── full-history.ts        (150 lines)  Full task histories for the cross-object views (#191)
│   │   ├── history-draft.ts        (96 lines)  The history-edit dialog's draft, built from a history entry + its task
│   │   ├── history-note.ts         (95 lines)  Backend-written history notes ("Completed from dashboard button" …) in the user's language
│   │   ├── home-profile.ts        (112 lines)  Home profile (v2.93): house vs apartment, climate and country as the backend guessed them
│   │   ├── html-escape.ts          (10 lines)  HTML-escaping for the printable sheets (object report, service record, area report)
│   │   ├── hydrate-objects.ts      (61 lines)  Hydration for compact WS payloads (perf wave 2, item 3)
│   │   ├── import-format.ts        (93 lines)  Which importer a pasted export belongs to (Settings → Import)
│   │   ├── interval.ts             (57 lines)  Unit-aware interval math (issue #59) for the frontend's progress bars and calendar projection stepping; a calendar schedule's cycle (#274)
│   │   ├── locale-core.ts         (209 lines)  Locale store + lookup without Lit and without the English table (the dashboard strategy translates too), tables per bundle version
│   │   ├── modal-shell.ts         (118 lines)  Modal frame of the dialogs that are not <ha-dialog> (history-entry editor, object / task dialogs)
│   │   ├── notify-icons.ts         (20 lines)  #185: default push-notification icon per maintenance type (twin of helpers/notify_icons.py)
│   │   ├── object-columns.ts       (67 lines)  (#67) Objects-table column catalog
│   │   ├── object-history.ts      (221 lines)  Object lifecycle history (#138): every task's history merged into one chronological record
│   │   ├── objects-cache.ts        (63 lines)  Skeleton-from-cache: the last known objects payload in localStorage
│   │   ├── overview-tabs.ts         (7 lines)  The overview's tabs — one list for the sidebar panel and the panel-as-card editor
│   │   ├── parts-cost.ts           (88 lines)  What spare parts cost, and when that counts (#104, #98 follow-up)
│   │   ├── permissions.ts          (54 lines)  Who may do what — the frontend twin of the three backend tiers (helpers/permissions.py)
│   │   ├── person.ts               (78 lines)  Household member avatars — initials in a coloured circle (#169 follow-up)
│   │   ├── phases.ts               (70 lines)  Task phases (#139) — frontend twin of helpers/phases.py
│   │   ├── photo-upload-controller.ts (262 lines)  #161: completion-photo state machine (ReactiveController) of the complete and history-edit dialogs
│   │   ├── picker-i18n.ts          (69 lines)  Names and descriptions of our entries in HA's card, dashboard and section pickers
│   │   ├── reference.ts            (43 lines)  Reference numbers (#170) — the panel side of helpers/reference_numbers.py
│   │   ├── register-card.ts        (30 lines)  Register a card in HA's Lovelace card picker (`window.customCards`)
│   │   ├── registry-heal.ts        (73 lines)  Self-heal for the Lovelace card bundles after HA's registry swap
│   │   ├── report.ts              (116 lines)  Self-contained printable maintenance report for one object
│   │   ├── search-match.ts        (196 lines)  Tolerant text matching (#171) — the TypeScript twin of helpers/search_match.py
│   │   ├── service-record.ts      (349 lines)  Printable object service record (#138, #170): every completed maintenance of all tasks
│   │   ├── setting-ranges.ts       (77 lines)  Bounds of the integer global settings — mirror of helpers/settings_registry.py
│   │   ├── settings-cache.ts      (207 lines)  Household settings the surfaces outside the panel read once per page (`window.__msSettingsCache`)
│   │   ├── shared-parts.ts        (140 lines)  Rendering task→part links when the pool may belong to ANOTHER object (#111)
│   │   ├── snooze.ts               (30 lines)  What a snooze did, in words (#193)
│   │   ├── sticky-pane.ts         (108 lines)  Scroll-aware docking for the master-detail task pane (split view)
│   │   ├── storage-keys.ts         (71 lines)  localStorage keys for panel UI preferences — single source of truth
│   │   ├── subscription-merge.ts   (51 lines)  Merge logic for the 2.52 delta subscription protocol
│   │   ├── toast.ts                (48 lines)  Toast timing — one set for every surface that shows a transient message
│   │   ├── trigger-domains.ts      (44 lines)  Domains offered by the trigger entity pickers (#129)
│   │   ├── url.ts                  (68 lines)  Shared URL-safety guard for rendering user-supplied links
│   │   ├── virtual-window.ts      (144 lines)  Windowing math for the virtualized dashboard task table (500+ tasks)
│   │   ├── warranty.ts             (41 lines)  (#67) Warranty status computation for object asset tracking
│   │   ├── worksheet.ts           (191 lines)  Task work sheet (v2.21) — a printable one-pager for a single task
│   │   ├── ws-run.ts              (154 lines)  One WS round-trip with its error routed to the surface's own feedback (toast / error line)
│   │   ├── ha-time.ts             (258 lines)  Home Assistant's clock: the time zone behind every date the UI computes or shows
│   │   ├── undo-completion.ts      (99 lines)  Undo a completion the current person just made — the panel's and the dashboard card's toast action (2026-10)
│   │   ├── trigger-entities.ts    (112 lines)  The entities a stored trigger watches, in either stored shape
│   │   ├── assignees.ts            (30 lines)  Who a task is meant for: the one rule every person filter reads
│   │   ├── vacation-phase.ts       (25 lines)  Where a vacation stands — one rule for the panel's settings and the Lovelace vacation card
│   │   ├── budget-level.ts         (23 lines)  How full a budget is and how loudly to say it — the panel's budget tiles and the dashboard's budget card
│   │   ├── part-reuse.ts            (9 lines)  A reusable part's waiting pile in words (#208): "2 charging", "1 to sharpen" — the parts list and the battery fleet's charging row share it
│   │   ├── task-choices.ts         (19 lines)  The fixed choice lists of a task — one copy for every dialog, filter and editor
│   │   ├── task-history-fetch.ts   (29 lines)  THE `task/history` call: one task's full history (the list payloads carry only the most recent window)
│   │   ├── keyboard.ts             (59 lines)  Keyboard activation for elements that are not native buttons
│   │   ├── object-tree.ts         (157 lines)  #225: objects inside other objects
│   │   ├── quick-complete.ts       (68 lines)  #233: *Quick complete*, a task that completes without a dialog
│   │   ├── mirror-lists.ts         (76 lines)  The to-do lists a task can be mirrored into (D#183, #231): the rule both pickers apply, Settings' default lists and the …
│   │   ├── task-rules.ts          (547 lines)  Task editor: the dialog's state as rule rows (one sentence each), the add picker's choices, device suggestions
│   │   ├── task-trace.ts          (773 lines)  Task trace: the journal and the history merged and split into due cycles
│   │   ├── top-layer.ts            (71 lines)  Lifts the panel's own overlays into the top layer, above HA 2026.11's docked sidebar
│   │   ├── check-field.ts          (70 lines)  A checkbox with its label: Home Assistant's ha-checkbox, or a plain `<label><input type="checkbox">` where HA has not registered it
│   │   ├── collapsible.ts          (34 lines)  A section that folds: Home Assistant's ha-expansion-panel, or a plain `<details>` where HA has not registered it
│   │   ├── menu.ts                 (64 lines)  A popup menu listed once: Home Assistant's ha-dropdown, or our own `.popup-menu` where HA has not registered it
│   │   ├── notice.ts               (20 lines)  A message in a form or dialog (error, warning): Home Assistant's ha-alert, or our `.error` box where HA has not registered it
│   │   ├── select-field.ts         (54 lines)  A dropdown whose `<option>` template is written once: Home Assistant's ha-select (through ms-ha-select), or a native `<select>` where HA has not registered it
│   │   ├── tab-bar.ts              (46 lines)  A row of tabs: Home Assistant's ha-tab-group, or our `.tab-bar` of `.tab`s where HA has not registered it
│   │   ├── ha-has.ts               (16 lines)  `haHas(tag)`: whether Home Assistant has registered an element; what each field wrapper asks before it draws HA's component or its own plain markup
│   │   ├── delete-task.ts          (32 lines)  The question before a task is deleted, the same in the panel and in the card's quick actions
│   │   ├── hass-changes.ts        (146 lines)  Which `hass` changes a surface has to redraw for
│   │   ├── trigger-value.ts       (103 lines)  A trigger firing's value, as the history and the trace show it
│   │   ├── objects-fetch.ts        (72 lines)  The first `objects` and `statistics` requests of the surfaces on a dashboard, shared
│   │   ├── objects-hub.ts         (169 lines)  One objects subscription per connection, shared by the cards on a page
│   │   ├── completes-itself.ts     (70 lines)  Whether only its sensor completes a task right now (D#250): its rows say so, its reminders drop Complete and Skip
│   │   ├── notification-languages.ts (43 lines)  The languages the notifications can speak, each by its own name (#251)
│   │   ├── notification-texts.ts   (64 lines)  A task's own notification texts: kinds, placeholders, cleaning (#252)
│   │   ├── trigger-fields.ts      (133 lines)  The per-type fields of one sensor rule as the task dialog edits them: string-typed like the form inputs, coerced on save
│   │   ├── live-subscription.ts   (141 lines)  A subscription that outlasts Home Assistant restarts (#258)
│   │   ├── delete-object-message.ts (39 lines)  The delete-object confirmation text, with what the delete hands on (D#256)
│   │   ├── span-text.ts            (15 lines)  A span of time as people say it
│   │   ├── state-timeline.ts      (439 lines)  A rule as a timeline: when each sensor, each AND/OR condition and the result were in their alert state, when a sensor could not be reached, and when the task was done
│   │   ├── runtime-days.ts         (86 lines)  A runtime rule's hours per day, booked as entity/triggers/runtime.py books them
│   │   ├── order-mail.ts           (84 lines)  Several parts ordered by e-mail in one message, one per supplier address (#265)
│   │   ├── rotation-turns.ts       (72 lines)  D#284: a rotation by weekday, and whose turn the coming dates are
│   │   ├── weekday-chips.ts        (76 lines)  A row of weekday chips (0 = Monday … 6 = Sunday), each a toggle button
│   │   ├── stand-in.ts             (92 lines)  Standing in on a rotation (#293): what the completion dialog shows
│   │   ├── part-codes.ts          (114 lines)  A part's barcodes, and finding a part by one (#294)
│   │   ├── part-expiry.ts          (96 lines)  Expiry dates of a part's stock (discussion #292)
│   │   ├── document-link.ts       (127 lines)  The link a person uses where code cannot open a new tab (#299)
│   │   ├── typed-value.ts          (47 lines)  `.value=${typed(state)}`: the value binding of a field the user types into
│   │   ├── date-fields.ts          (24 lines)  The date fields of a form, asked before it saves
│   │   ├── controller-state.ts     (47 lines)  Reactive state for a Lit ReactiveController
│   │   ├── state-list.ts           (52 lines)  A state rule's From and To side each name one state or several (#167 follow-up): `"off"` or `["off", "standby"]`
│   │   ├── dialog-title.ts         (82 lines)  A dialog title that ends in an ellipsis when it does not fit
│   │   ├── task-revision.ts        (11 lines)  What makes a view of a task's record load again: its trigger state or its history changed
│   │   ├── state-text.ts           (43 lines)  A state in words, as Home Assistant shows it: "Off", "Update available", "Due soon"
│   │   ├── part-order.ts           (95 lines)  #323: the order of a part, recorded where its reminder is
│   │   ├── state-rule-start.ts    (112 lines)  Whether a state rule in the task editor starts due when it is saved (discussion #325)
│   │   ├── result-check.ts        (169 lines)  Passed or failed: a completion that says how the work went (D#321)
│   │   └── card-refresh.ts         (48 lines)  When a section card asks the server for its numbers again
│   ├── renderers/               (3,003 lines)  11 files — Pure lit-html render functions of the task views and the charts
│   │   ├── task-detail.ts         (676 lines)  The task detail view (header, ⋮ menu, sections) as a function of its context
│   │   ├── chart-utils.ts         (133 lines)  Shared chart helpers: nice axis ticks and consistent number/date formats
│   │   ├── charts.ts              (167 lines)  Cost/duration chart renderers (task detail)
│   │   ├── history.ts             (286 lines)  Task history sub-view: filter chips + search + the timeline of entries
│   │   ├── prediction.ts           (70 lines)  Sensor prediction section renderer
│   │   ├── progress.ts            (410 lines)  Progress renderers shared by the dashboard rows, the object-detail view and the task-detail overview tab
│   │   ├── recommendation.ts       (49 lines)  Shared recommendation-card visuals (bars + confidence badge)
│   │   ├── seasonal.ts            (118 lines)  Seasonal factor chart renderers
│   │   ├── sparkline.ts           (803 lines)  Trigger section renderer (task detail)
│   │   ├── status.ts              (103 lines)  A task's status as the user sees it — THE derivation for every surface
│   │   └── weibull.ts             (188 lines)  Weibull reliability analysis renderers
│   ├── components/             (22,571 lines)  51 files — Lit elements: dialogs, sections, views, cards
│   │   ├── task-dialog.ts       (1,424 lines)  Add/edit task (schedule kinds, triggers, checklist, assignees)
│   │   ├── settings-view.ts     (1,100 lines)  In-panel global settings editor
│   │   ├── task-quick-actions-dialog.ts (1,024 lines)  Task ⋮ menu
│   │   ├── documents-section.ts   (761 lines)  Object-detail documents/manuals section
│   │   ├── parts-section.ts     (1,439 lines)  Object-detail spare-parts section; ticks parts for one order e-mail
│   │   ├── complete-dialog.ts   (1,262 lines)  Mark task complete
│   │   ├── qr-dialog.ts           (525 lines)  QR code generation
│   │   ├── adopt-problem-sensors-dialog.ts (630 lines)  Adopt HA problem sensors
│   │   ├── battery-fleet-section.ts (1,451 lines)  Task-detail battery-fleet section
│   │   ├── trigger-chart.ts       (423 lines)  Responsive sensor-history chart of the task detail
│   │   ├── storage-section-card.ts (397 lines)  Document-storage overview card (panel overview)
│   │   ├── task-documents.ts      (402 lines)  Documents linked to a task — or (v2.26) to a spare part
│   │   ├── suggested-setups-dialog.ts (507 lines)  Signature-catalog discovery UI
│   │   ├── groups-section-card.ts (350 lines)  Interactive groups section card (dashboard strategy)
│   │   ├── vacation-section-card.ts (378 lines)  Interactive vacation section card (dashboard strategy)
│   │   ├── object-quick-actions-dialog.ts (395 lines)  Object ⋮ menu
│   │   ├── object-dialog.ts       (566 lines)  Add/edit object
│   │   ├── budget-section-card.ts (305 lines)  Interactive budget section card (dashboard strategy)
│   │   ├── history-edit-dialog.ts (735 lines)  Timestamp / notes / cost / duration / parts / photos (#161)
│   │   ├── saved-views-dialog.ts  (219 lines)  Named panel filter/sort/group views
│   │   ├── group-dialog.ts        (252 lines)  Create / edit a maintenance group
│   │   ├── seasonal-overrides-dialog.ts (197 lines)  Manual seasonal factors (12 months)
│   │   ├── confirm-dialog.ts      (250 lines)  Generic confirmation dialog
│   │   ├── ms-date-field.ts       (501 lines)  Date/time/datetime input over <ha-selector> — follows the HA profile format (#163)
│   │   ├── ms-textfield.ts        (177 lines)  Drop-in for <ha-textfield> that renders even where HA has not loaded it yet (#50)
│   │   ├── section-card-shared-styles.ts (77 lines)  Shared CSS of the vacation / budget / groups section cards
│   │   ├── history-photo.ts       (100 lines)  Thumbnail of a completion photo in the task history
│   │   ├── task-detail-view.ts     (37 lines)  Thin host element over renderers/task-detail.ts
│   │   ├── area-view.ts           (484 lines)  <maintenance-area-view> (#191): one Home Assistant area across all its objects
│   │   ├── areas-view.ts          (203 lines)  <maintenance-areas-view> (#191): the areas page, one row per Home Assistant area
│   │   ├── battery-fleet-card.ts   (92 lines)  Battery-fleet Lovelace card (#135 follow-up)
│   │   ├── camera-capture.ts      (628 lines)  In-app camera (#161 follow-up)
│   │   ├── ms-photo-picker.ts     (172 lines)  <ms-photo-picker> — the "Take photo" / "Choose photos" pair (#161)
│   │   ├── object-history-section.ts (516 lines)  Object lifecycle history section (#138): the object's cross-task service booklet
│   │   ├── required-completion-labels.ts (27 lines)  Labels of the details a task can demand on completion (mirror of helpers/completion_requirements.py)
│   │   ├── bulk-edit-dialog.ts    (274 lines)  Several tasks changed at once (discussion #199): who is assigned, their labels, and the few settings that make sense in bulk
│   │   ├── ms-cost-input.ts       (111 lines)  A cost that may be a credit (#200): a Cost | Credit switch and the amount
│   │   ├── ms-part-use.ts         (216 lines)  #226: the Use pill, for some of a part used outside a task
│   │   ├── ms-part-purchase.ts    (361 lines)  #238: the Bought… pill, for a purchase recorded at any time
│   │   ├── task-rules-styles.ts   (378 lines)  Task editor styles: rule rows, sidebar, add picker, new-task start screen
│   │   ├── task-trace-view.ts     (576 lines)  <maintenance-task-trace>: the task page's Trace tab, one due cycle at a time
│   │   ├── ms-ha-select.ts         (81 lines)  ms-ha-select: Home Assistant's ha-select fed by `<option>` children, so one options template serves HA's dropdown and the native select standing in for it
│   │   ├── template-updates.ts    (255 lines)  What an object's template has learned since (D#85, 2.118): a line on the object page when the template changed a task …
│   │   ├── part-pill-styles.ts    (149 lines)  The small rounded action of a part row (*Used*, *Bought*): one look for both, which each kept a copy of it (DRY audit 2026-10-30, FE6-B10)
│   │   ├── state-timeline.ts      (698 lines)  A state, code or AND/OR rule as a timeline: the result, its conditions and sensors, the newest report in words, a magnifier for short alerts
│   │   ├── runtime-bars.ts        (184 lines)  A runtime rule's chart: hours run per day as bars, the services marked, the mean and the time to the target
│   │   ├── parts-card.ts          (218 lines)  Parts card (#294): the spare parts of a household, or of a few objects, on a dashboard
│   │   ├── parts-list.ts          (536 lines)  Spare parts as a short list: the body of the parts card (#294)
│   │   ├── ms-part-quick-form.ts  (208 lines)  The small form behind a part's other actions on the parts shelf: *Ordered…* (#261), *Dispose* (#218) and *Adjust stock*
│   │   ├── ms-state-chips.ts      (193 lines)  ms-state-chips — one state or several, typed (#167 follow-up)
│   │   └── part-order-dialog.ts   (127 lines)  #323: *Ordered...* on a buy reminder
│   ├── __tests__/              (60,713 lines)  326 files — Web Test Runner specs in real Chromium (`npm test`); fixtures/ holds the task-summary contract
│   ├── panel/                   (4,825 lines)  20 files — The panel's views and controllers, one module each: overview, object and task pages, list toolbar, deep links
│   ├── settings/                (2,670 lines)  20 files — The settings view's sections, one module each
│   └── task-dialog/             (4,489 lines)  19 files — The task dialog's sections, its form state and its save payload
│
├── helpers/                    (43,996 lines)  130 files — Rules and services in plain Python behind the coordinator, the WebSocket API and the flows
│   ├── notification_manager.py  (2,478 lines)  Multi-channel notification system
│   ├── notify_hooks.py            (438 lines)  The one send hook (#165): event `maintenance_supporter_notification`, extra-data template, event-only delivery
│   ├── notify_icons.py             (98 lines)  Notification icons (#185): defaults per maintenance type / kind / fleet, `notify_icon_for`, `is_valid_icon`
│   ├── qrcodegen.py               (702 lines)  Vendored QR library (Nayuki, MIT) — excluded from coverage
│   ├── interval_analyzer.py       (714 lines)  EWA + Weibull + seasonal analysis (pure Python)
│   ├── schedule.py              (1,223 lines)  Schedule value object (discriminated-union recurrence) + adapters
│   ├── calendar_source.py         (270 lines)  Calendar-entity occurrences (#187): `calendar.get_events` prefetch, 15-min cache in hass.data, provider for the pure engine
│   ├── sensor_predictor.py        (942 lines)  Degradation + environmental correlation
│   ├── documents.py             (1,193 lines)  Content-addressed manual/PDF storage + web links
│   ├── document_text.py           (696 lines)  Full-text index over the blobs: pypdf text layer → sidecar + inverted index (#171)
│   ├── search_match.py            (325 lines)  Tolerant matcher (fold, digraph variants, one-edit typos, AND rule) — TS twin in the panel
│   ├── reference_numbers.py       (317 lines)  Object / task / completion reference numbers (#170): counters, creation-order assignment
│   ├── battery_fleet.py         (1,995 lines)  Battery Notes aggregation, native-battery fallback, forecast
│   ├── parts.py                 (1,259 lines)  Spare-parts rules: GTIN, stock transitions, buy-task reconciler
│   ├── shared_parts.py            (471 lines)  Pools shared across objects (#111): borrower lookup, owner-deletion transfer
│   ├── todo_mirror.py             (780 lines)  TodoMirror (2.87, D#183): per-task `mirror_todo_entities`, else the global
│   │                                           `mirror_todo_default_entities` unless `mirror_todo_use_default` is false (#231), rows kept
│   │                                           in sync from the coordinator refresh, with the next due date on lists that take one; a
│   │                                           state-change listener + 2 s debounce completes the task through the chokepoint with
│   │                                           source `todo_mirror` (Store task state `todo_mirror`)
│   ├── intent_speech.py           (228 lines)  What the voice intents SAY, per language (assist_sentences/responses/)
│   ├── assist_sentences.py        (184 lines)  Installs the shipped Assist sentence files into <config>/custom_sentences/
│   ├── sanitize.py                (792 lines)  Defensive config-flow input sanitization (incl. rotation seeding)
│   ├── csv_handler.py             (714 lines)  CSV import/export
│   ├── vacation.py                (396 lines)  Vacation mode
│   ├── battery_fleet_setup.py   (1,488 lines)  One-click fleet object + parts + single aggregate task
│   ├── doc_archive.py             (647 lines)  Documents ZIP archive (the export that carries file contents)
│   ├── problem_sensors.py         (312 lines)  Adopt HA `device_class: problem` sensors as triggered tasks
│   ├── entity_attributes.py       (239 lines)  Domain→attribute mapping for trigger setup
│   ├── entity_analyzer.py         (211 lines)  Entity discovery + recorder stats
│   ├── retention.py               (250 lines)  Archive & auto-delete retention sweep
│   ├── trigger_fallback.py        (484 lines)  Per-type fallback evaluators for the coordinator refresh
│   ├── settings_registry.py       (333 lines)  Single source of truth for global-setting validation
│   ├── dates.py                   (380 lines)  Pure calendar math: add_interval, nth-weekday, day-of-month clamping
│   ├── entity_rename.py           (297 lines)  Rewrites entity_id references when HA renames an entity
│   ├── workday.py                 (182 lines)  Business-day provider bridging HA's Workday integration
│   ├── qr_generator.py            (173 lines)  QR code URL builder + SVG generator
│   ├── saved_views.py             (182 lines)  Named, shared panel-filter views
│   ├── threshold_calculator.py    (131 lines)  Threshold suggestion engine
│   ├── action_listener.py         (281 lines)  On-complete action listener
│   ├── permissions.py             (125 lines)  @require_write / @require_admin authorization; `service_tier` holds service callers to the same tiers
│   ├── object_names.py            (123 lines)  One object-name rule (by slug, current names) + a free config-entry unique id
│   ├── url_safety.py              (111 lines)  Which stored links are safe (http/https, path-relative) — shared by WS, flows, imports
│   ├── aggregate.py               (336 lines)  compute_status_counts — the single KPI source; merged_tasks, stores, object ids
│   ├── i18n.py                    (129 lines)  normalize_language_code (pt-br is its own table key)
│   ├── integration_signatures.py   (28 lines)  Compatibility shim → signatures/
│   ├── catalog_heal.py            (298 lines)  Repairs catalog-adopted triggers a later signature fix invalidated (AC runtime states, hOn filters, Dreame tank filter, robot sensor lead)
│   ├── climate.py                 (236 lines)  Offline climate of the home location: Köppen class + coldest/warmest month → traits (freeze, snow, hot_humid, termites, cyclone …), hemisphere flip
│   ├── home_profile.py            (403 lines)  House vs apartment from floors/areas/entities, `home_type` override, country, region (`home_region` override), radon countries, earthquake / Gulf-coast freeze boxes, Australia-wide bushfire/termites, equipment from integrations (UPS: NUT/apcupsd)
│   ├── region.py                  (171 lines)  Offline state / province / region of the home location (ISO 3166-2): two-level grid from Natural Earth admin-1, nearest region on the coast
│   ├── reading_slots.py           (239 lines)  #161 phase 2: reading slots — sanitize [{id,name,unit}], textarea form, resolve {id: value} / {name: value} into the entry snapshot, sensor attrs
│   ├── reset_wiring.py            (220 lines)  Completion presses the integration's counter reset (2.95); offers + wiring for existing tasks
│   ├── task_origin.py             (222 lines)  Task fingerprint `origin` (2.95): catalog duty / problem sensor / template task; setup backfill
│   ├── adopt_match.py             (214 lines)  Adoption without duplicates (2.94)
│   ├── area_costs.py               (54 lines)  What maintenance cost per Home Assistant area (#191) — behind entity/area_cost.py
│   ├── area_leftovers.py           (99 lines)  Areas an object's device created by mistake before 2.96 — and the way out
│   ├── battery_lifetime.py        (563 lines)  Battery lifetimes: the type table, the user's overrides and what the fleet has learned from its own replacements (D#162 follow-up)
│   ├── budget.py                  (102 lines)  Booked spending, one walk (`completed_spend`): the budget and the per-area cost sensors
│   ├── completion_photos.py        (47 lines)  Completion photos: the ids of the documents a history entry points at
│   ├── completion_requirements.py (222 lines)  Per-task "you must record this when you finish" rules
│   ├── coordinator_data.py         (28 lines)  Whether a coordinator has run its first refresh
│   ├── device_link.py             (370 lines)  Keep a stored `ha_device_id` pointing at a device that still exists
│   ├── device_swap.py             (211 lines)  Move an object's device-bound wiring to another Home Assistant device
│   ├── entry_tasks.py             (126 lines)  Single write chokepoint for task dicts in ConfigEntry.data
│   ├── global_options.py          (198 lines)  Cross-entry lookups for the global config entry's options, the one merge-and-save
│   │                                           write, the group clean-up
│   ├── history.py                 (166 lines)  Tiny history-entry helpers shared by everything that reads a task's log
│   ├── import_mapping.py          (442 lines)  Moving a backup to another instance: what ids cannot carry, names do
│   ├── intent_match.py            (356 lines)  Matching a spoken name to a task or a spare part
│   ├── issues.py                  (130 lines)  Repair-issue ids: ONE spelling per kind, and the purge that keeps them from outliving what they are about
│   ├── least_squares.py            (36 lines)  Ordinary least-squares line fit — the one used by the analysers
│   ├── managed_timer.py           (219 lines)  ManagedTimer — the one-shot / interval / retry / task plumbing every timer-owning class used to hand-roll (DRY audit 2026-09)
│   ├── member_display.py          (117 lines)  Household member display: initials + colour per HA user (#169 follow-up)
│   ├── notification_gates.py      (174 lines)  The per-task notification gates, in one place
│   ├── notification_ids.py        (124 lines)  The wire formats of a notification — one builder (and parser) each
│   ├── notify_targets.py           (71 lines)  Canonical notify-target discovery and the notify-service validation
│   ├── parts_cost.py              (248 lines)  What the spare parts of a completion cost — and when that counts (#104)
│   ├── pause.py                   (318 lines)  Object and single-task pause (seasonal mode, #193): markers, auto-resume, fresh-cycle re-anchoring
│   ├── phases.py                  (311 lines)  Task phases (#139): a cyclic sequence of different activities on ONE shared cadence
│   ├── status.py                  (170 lines)  The task-status ladder — ONE implementation for the model and the dict twin
│   ├── task_fields.py             (153 lines)  Single source of truth for task-field enums + numeric ranges
│   ├── template_usage.py          (121 lines)  Which templates this home already uses — "already set up" (v2.94)
│   ├── voice_undo.py              (525 lines)  Undo the last thing somebody did by voice
│   ├── ws_errors.py               (107 lines)  WS refusals the panel shows in the user's language (i18n audit 2026-09-27)
│   ├── places.py                  (289 lines)  Places: where an object is maintained — an HA zone, home by default
│   ├── assignees.py               (217 lines)  Who a task is meant for: the one rule every per-person surface reads
│   ├── update_state.py             (58 lines)  An update installed on disk that Home Assistant does not run yet
│   ├── prediction_cache.py         (80 lines)  Hourly cache for the recorder half of the sensor prediction
│   ├── trigger_detail.py          (116 lines)  The trigger detail (#228): what a triggered task is about, in its own words
│   ├── complete_when.py           (143 lines)  Complete a task when another entity changes to a state (D#229)
│   ├── user_orphans.py            (152 lines)  Deleted HA users still named: task assignments pruned, admin-panel allowlist as repairs
│   ├── object_create.py            (98 lines)  Create an object's config entry (object/create, add_object, adoption, battery hub)
│   ├── settings_sanitize.py       (353 lines)  A settings write checked against the registry (global/update, settings import, options flow)
│   ├── task_persist.py            (730 lines)  Task writes: create / persist / update / move / delete with side-state, adaptive config
│   ├── rounding.py                 (26 lines)  Two decimals the way the panel rounds them
│   ├── task_trace.py              (203 lines)  Task traces: what happened to a task, cycle by cycle
│   ├── template_fingerprint.py     (59 lines)  The fields a template manages on a task, and their fingerprints (2.118)
│   ├── template_updates.py        (366 lines)  What a template has learned since a task was made from it (D#85)
│   ├── task_apply.py              (255 lines)  Making a task edit take effect, without reloading the object where it can
│   ├── completes_itself.py         (83 lines)  Backend twin of completes-itself.ts: a task its sensor completes gets no Complete and Skip buttons on its reminders (D#250)
│   ├── state_match.py              (89 lines)  How a state rule compares an entity's state with the one it names: case and the blanks around it do not count ("Finished " is "finished")
│   ├── object_ready.py             (43 lines)  Waiting out an object's reload before acting on one of its tasks
│   ├── rotation_turns.py          (233 lines)  Whose turn a shared task is, now and next (D#284)
│   ├── upload_form.py             (195 lines)  An upload's form, read piece by piece
│   ├── file_kind.py               (110 lines)  What an uploaded file is, by its first bytes
│   ├── new_object_payload.py       (72 lines)  What the ``websocket`` flow step stores for a new object
│   ├── print_pages.py             (172 lines)  Pages to print, kept for a few minutes for whoever cannot open a tab
│   ├── numbers.py                 (127 lines)  What counts as a number, in one place
│   ├── notification_walk.py       (146 lines)  The walk: after a reminder's button, the next task at once
│   ├── string_tables.py           (108 lines)  The texts the integration writes itself, per language, shipped as JSON
│   ├── template_rule.py           (212 lines)  The template rule (trigger type ``template``): what a render means
│   ├── plain_notes.py              (90 lines)  Notes as one line of plain text: what a spoken answer or a line of the activity log can carry
│   ├── state_rule_start.py        (131 lines)  What a state rule starts from when its sensor already reads the state it waits for (discussion #325)
│   ├── result_check.py            (258 lines)  Passed or failed: a completion that says how the work went (D#321)
│   ├── rule_edit.py               (141 lines)  What an edited sensor rule keeps of the progress the old one had
│   └── signatures/              (8,170 lines)  19 files — Suggested-setups catalog: 298 integrations / 642 signatures
│       ├── _model.py              (516 lines)  IntegrationSignature / ConsumableSignature + matcher mechanics
│       ├── _discovery.py          (391 lines)  Entity-registry scan → per-duty setup proposals
│       ├── _registry.py            (30 lines)  Merge + duplicate-domain guard
│       ├── _shared.py             (294 lines)  Signatures shared verbatim by several integrations (DRY audit 2026-09-26 B)
│       ├── air.py               (1,073 lines)  Air treatment — purifiers, ACs and HRV/ventilation filters
│       ├── cars.py                (744 lines)  Cars and EVs — odometer-driven service duties
│       ├── garden.py              (666 lines)  Robot lawn mowers, irrigation and pool/spa water care
│       ├── heating.py             (747 lines)  Boilers, heating & water treatment
│       ├── home_it.py             (221 lines)  NAS, home IT & safety detectors
│       ├── kitchen.py           (1,160 lines)  Kitchen & household appliances incl. espresso machines
│       ├── locks.py               (298 lines)  Smart locks — cycle-count lubrication duties
│       ├── personal.py             (95 lines)  Personal-care devices
│       ├── pets.py                (209 lines)  Pet tech — feeders, fountains, litter boxes
│       ├── printers.py            (471 lines)  2D and 3D printers incl. Klipper via Moonraker
│       ├── transports.py          (165 lines)  Protocol/hub transports whose duties are entity-domain-gated
│       ├── vacuums.py             (801 lines)  Cleaning robots — vacuums, mops and the Dolphin pool robot
│       ├── wallboxes.py           (196 lines)  EV chargers — cable/plug inspection by delivered energy
│       └── xiaomi.py               (66 lines)  Xiaomi ecosystem integrations (MIoT / Xiaomi Home) — multi-category
│
├── models/                      (1,553 lines)  7 files — Task, object and maintenance-type models, the typed data shapes, the coordinator's task result,
│   │                                           an entry's runtime data
│   ├── maintenance_task.py        (883 lines)  Task: schedule, triggers, history, status, on_complete_action,
│   │                                           quick_complete_defaults, assignee_pool + rotation_strategy
│   ├── maintenance_object.py      (118 lines)  Object: name, area, manufacturer, model, serial_number,
│   │                                           installation_date, warranty_expiry (#67), documentation_url, notes
│   ├── maintenance_type.py         (86 lines)  Predefined maintenance categories
│   ├── shapes.py                  (331 lines)  The JSON shapes the integration stores and serves, as TypedDicts
│   ├── task_result.py              (93 lines)  What the coordinator publishes per task: the task, plus what one refresh computed
│   └── runtime_data.py             (28 lines)  entry.runtime_data (MaintenanceSupporterData) and the typed ConfigEntry
├── domain/                        (645 lines)  5 files — The changes a user can make, each written once
│
├── templates.py                 (3,331 lines)  98 object templates in 10 categories (vehicle, home, building, household,
│                                               appliance, garden, pool, tech, pets, health)
├── templates_i18n.py           (25,559 lines)  Translations for the template catalog (largest module)
├── repairs.py                     (839 lines)  Repair flows: missing trigger entity, orphan admin-panel-user,
│                                               stale on_complete_action entity
├── diagnostics.py                 (278 lines)  Integration diagnostics with PII redaction
├── export.py                      (442 lines)  JSON/YAML data export
├── templates_history.py         (2,689 lines)  What the built-in templates used to say, generated by scripts/build_template_history.py from the git history and frozen (2.118)
├── coordinator_follow_up.py       (154 lines)  What follows a task's result: the tasks that wait for it, and what a failed one makes due (D#321)
│
├── manifest.json                            Integration metadata
├── services.yaml                            13 service definitions
├── triggers.yaml / conditions.yaml          Purpose-specific automation building blocks
├── strings.json                             Localization keys
├── icons.json                               State-based icon mappings
└── translations/{en,de,nl,fr,it,es,pt,pt-BR,ru,uk,pl,cs,sk,sl,sv,da,fi,nb,ja,hi,hu,ko,tr,zh-Hans,zh-Hant}.json  25 languages (HA config flow + Repairs UI), all fully translated. Panel/card UI strings live in frontend-src/locales/<lang>.json (same 25 languages; keyed 2-letter, Chinese as `zh`, Brazilian Portuguese as `pt-br`) — only en.json is bundled into the JS, the others are served from frontend/locales/ and fetched at runtime in the user's language.
```

---

## Data Flow

### Task Status Computation
```
Coordinator refresh (every 5 min)
  └─> For each task:
      ├─ If disabled → OK (skip further evaluation)
      ├─ If archived_at set → ARCHIVED (highest precedence; inert, skip evaluation)
      ├─ If trigger_active → TRIGGERED
      ├─ Compute days_until_due = next_due - today
      │   (next_due comes from the task's Schedule value object — anchor =
      │    last_performed if set, else created_at, else today; interval kinds
      │    via add_interval() (days/weeks/months/years, calendar-aware);
      │    weekdays / nth_weekday / day_of_month → next matching date;
      │    one_time → due_date until completed, then done (is_done))
      │   ├─ days < 0 → OVERDUE
      │   ├─ days <= warning_days → DUE_SOON
      │   └─ else → OK
      ├─ Run _evaluate_trigger_fallback() for periodic re-check
      ├─ Run interval_analyzer (if adaptive enabled, 5+ history entries)
      │   ├─ EWA smoothing of intervals
      │   ├─ Weibull reliability (if 5+ completions)
      │   └─ Seasonal adjustment (if 6+ months of data)
      ├─ Run sensor_predictor (if sensor trigger configured)
      │   ├─ Degradation rate from recorder statistics (cached per statistics hour)
      │   ├─ Threshold prediction (days until trigger)
      │   └─ Environmental correlation (adjust interval by factor)
      ├─ Check entity availability → create/clear repair issues
      ├─ Send notifications for DUE_SOON / OVERDUE / TRIGGERED
      └─ Check budget thresholds → send budget alerts
```

### Trigger Lifecycle
```
Task has trigger_config with entity_id(s) (a template rule: with value_template, see Trigger System)
  └─> sensor.async_added_to_hass()
      ├─ Merge trigger_config with Store runtime (_trigger_state)
      └─> create_triggers(type, entity_ids) → list of trigger instances
          ├─ Single entity → 1 trigger (per-entity state injected)
          ├─ Multi-entity → N triggers (one per entity_id)
          │   ├─ Per-entity state from _trigger_state dict
          │   └─ Aggregated via entity_logic (any/all)
          └─ Compound → 1 CompoundTrigger with sub-triggers
              ├─ Each condition → create_triggers() for condition's entities
              ├─ CompoundSubEntity proxies aggregate per-condition
              ├─ compound_logic (AND/OR) aggregates across conditions
              └─ Flat _compound_N_entity keys restructured to conditions[] on read

For each trigger:
  └─> async_setup()
      ├─ Register async_track_state_change_event listener
      ├─ If entity unavailable at setup → schedule retry (30s)
      ├─ RuntimeTrigger: restore accumulated_seconds + on_since, start periodic timer
      ├─ CounterTrigger: restore baseline from _trigger_state, then initialize if needed
      └─ Initial evaluation

Entity state changes → _handle_state_change_event()
  ├─ Entity appeared (old_state=None) → initialize, register state
  ├─ Entity unavailable/unknown → log once, pause (runtime: accumulate & pause)
  ├─ Entity recovered → clear unavailable flag, resume tracking
  └─> _evaluate_and_update()
      └─> If triggered: sensor.async_update_trigger_state(True, value)
          └─> Recompute _status immediately
              └─> async_write_ha_state()

Entity unavailable for 6+ refreshes (~30 min):
  └─> Mark TriggerEntityState.MISSING
      └─> Create repair issue (replace / remove / dismiss)
          ├─ Works for flat triggers AND compound trigger sub-entities
          ├─ Replace updates entity_id inside conditions (top-level or
          │  nested trigger_config sub-dict)
          └─ Remove from compound: <2 conditions left → demoted to flat
```

### Service/WS Action Flow
```
Service call or WebSocket command
  └─> Find coordinator for entry
      └─> coordinator.complete_maintenance(task_id, notes, cost, duration)
          ├─ Read merged task data (ConfigEntry static + Store dynamic)
          ├─ Append history entry (timestamp, type, notes, cost, duration, feedback)
          ├─ Update last_performed
          ├─ Reset trigger baseline (if counter trigger)
          ├─ Reset change count (if state_change trigger)
          ├─ Reset accumulated hours (if runtime trigger)
          ├─ Update adaptive config (if adaptive enabled)
          ├─ Write dynamic state → Store (debounced 60s)
          └─> coordinator.async_request_refresh()
              └─> All entities update via CoordinatorEntity
```

---

## Trigger System

Abstract factory pattern with eight implementations:

| Type | Trigger Condition | Config |
|------|-------------------|--------|
| **Threshold** | Value crosses above/below limit, or =/≠ a discrete level | `trigger_above`, `trigger_below`, `trigger_equals`, `trigger_not_equals`, `trigger_for_minutes` |
| **Counter** | Accumulated delta reaches target | `trigger_target_value`, `trigger_delta_mode` |
| **State Change** | N transitions between from→to states | `trigger_from_state`, `trigger_to_state`, `trigger_target_changes` |
| **Runtime** | Accumulated ON-time reaches target hours | `trigger_runtime_hours`, `on_states` |
| **Due date** | The date the entity reports comes within N days (a point-in-time timer, no state change needed) | `trigger_days_before` |
| **Idle** (D#275) | No change, or unavailable, for N days (a timer from when the quiet began, kept across restarts) | `trigger_idle_days`, `trigger_idle_mode` |
| **Template** | A template the user wrote gives true (only a real boolean is an answer; no entity of its own) | `value_template` |
| **Compound** | Multiple conditions combined with AND/OR | `compound_logic`, `conditions[]` |

All triggers share:
- Entity availability tracking with startup grace period (5 min)
- Automatic recovery when entity reappears
- Retry logic when entity is unavailable at setup (30s delay)
- Debounce via `trigger_for_minutes` (threshold only)
- Threshold triggers with `trigger_for_minutes` persist their `exceeded_since` timestamp to the Store. On HA restart, the recovery path in `ThresholdTrigger.__init__` computes elapsed time and either triggers immediately or starts a timer with the remaining duration
- Fallback evaluation in coordinator during periodic refresh
- Attribute-based triggering (monitor an entity attribute instead of state)

TemplateTrigger differs from the entity-bound kinds:
- No entity of its own: the factory builds one trigger without `entity_id`, there is no availability tracking, no repair issue and no chart
- Home Assistant's template tracker (`async_track_template_result`, strict) does the listening; the result is classified by `helpers/template_rule.py`, which the check at save, the live trigger and the coordinator's fallback share
- A result that is no boolean, a render error, or a false while an entity the template read has no state moves nothing: the rule keeps its state and the reason is published as `trigger_problem`
- The tracker reports a result only when it differs from the one before (compared with `==`, so `1` equals `True`): while there is no answer the trigger listens to the entities the template read itself, and after a completion it looks again once the cooldown is over
- A new or changed template needs an administrator on the WebSocket paths (`tasks_crud._refuse_template_writer`)

RuntimeTrigger additionally:
- Persists `accumulated_seconds` + `on_since` to Store for restart recovery
- Periodic persistence every 5 minutes (debounced, minimizes data loss on crash)
- Pauses accumulation when entity becomes unavailable
- Configurable `on_states` (default: `["on"]`, customizable to `["running", "active"]` etc.)
- Reset clears hours but keeps tracking if entity is still ON

### Multi-Entity Support

All trigger types support multiple `entity_ids` with configurable `entity_logic`:
- **any** (default): Trigger activates when *any* entity meets the condition
- **all**: Trigger activates only when *all* entities meet the condition

Implementation: `create_triggers()` creates one trigger instance per entity_id. Per-entity runtime state (baselines, accumulated seconds, change counts) is persisted in the Store's `trigger_runtime` dict, keyed by entity_id. At read time, `merge_task_data()` injects this back into `trigger_config._trigger_state` for compatibility. Legacy flat keys in ConfigEntry are auto-migrated to Store on first load.

### Compound Triggers

Two-level aggregation for combining multiple trigger types per task:
1. **Within each condition**: Multi-entity `entity_logic` (any/all) — reuses standard per-entity logic
2. **Across conditions**: `compound_logic` (AND/OR)

Architecture:
- `CompoundTrigger(BaseTrigger)`: Main class, creates sub-triggers for each condition
- `CompoundSubEntity`: Proxy entity that intercepts sub-trigger callbacks and aggregates per-condition
- `_CompoundCoordinatorProxy`: Routes persistence to correct condition index in `_trigger_state.conditions[idx]`
- Nested compound triggers are rejected at validation time

---

## Adaptive Scheduling

Three-layer interval prediction:

1. **EWA (Exponential Weighted Average)** — Always active after 2+ completions
   - `smoothed = alpha * current + (1-alpha) * previous`
   - Incorporates user feedback (NEEDED / NOT_NEEDED / NOT_SURE)

2. **Weibull Distribution** — Activates after 5+ completions
   - Shape parameter beta: <0.8 early failures, 0.8–1.2 random, 1.2–3.5 wear-out, >3.5 highly predictable
   - Targets 90% reliability for interval recommendation

3. **Seasonal Adjustment** — Activates after 6+ months of history
   - Per-month multiplier (0.3x–3.0x)
   - Hemisphere-aware season mapping
   - Manual override per month

### Sensor Prediction (sensor_predictor.py)

When a task has a sensor-based trigger, the predictor analyzes recorder statistics to forecast:
- **Degradation rate**: Linear regression on historical sensor values (X-normalized to avoid catastrophic cancellation with Unix timestamps), classified as stable/rising/falling: rising or falling once the trend would move the reading by at least 5 % of its mean within 30 days (`DEFAULT_DEGRADATION_SIGNIFICANCE` over `DEGRADATION_TREND_HORIZON_DAYS`; until 2.103.4 it was 5 % per day, so nearly every real degradation read "stable")
- **Threshold prediction**: Days until the sensor value reaches the trigger threshold
- **Environmental correlation**: Pearson correlation between an environmental sensor (temperature, humidity) and maintenance intervals, producing an adjustment factor

All predictions are pure-Python with no external ML dependencies. The predictor uses binary search (`_find_closest_value`) to correlate environmental sensor readings with maintenance completion timestamps.

The recorder half is cached per coordinator in `helpers/prediction_cache.py`: the degradation fit (keyed by sensor and cycle direction) and the environmental series are kept for one statistics hour, which turns 15 minutes past the hour because the recorder compiles an hour a few minutes after it ends. Thresholds, the counter baseline, the environmental sensor's live value and the completion history are applied on every refresh. A refresh started by `async_refresh_now` (a click) may use the previous hour's values; the periodic refresh fetches the new hour. An empty series is not cached, and keys unused for two hours are dropped.

---

## Signature Catalog & Suggested Setups

Popular integrations already expose the wear signals a maintenance task wants — a Roborock reports *filter time left*, a Brother printer its *drum remaining life*. `helpers/signatures/` turns that into a curated catalog so discovery can propose an object **with its trigger pre-wired** instead of a bare calendar interval. It currently holds **298 integrations / 642 verified signatures** across 14 category data modules (air, cars, garden, heating, home_it, kitchen, locks, personal, pets, printers, transports, vacuums, wallboxes, xiaomi); `_registry.py` merges them and raises on a duplicate domain, `_model.py` holds the dataclasses and matcher mechanics, `_discovery.py` does the entity-registry scan. The generated human-readable table is `docs/INTEGRATIONS.md`.

**Per-duty, not per-device.** A signature describes one *duty* (`ConsumableSignature`) — replace filter, replace main brush, descale — and each duty carries its own direction semantics, which decide the trigger the adoption builds:

| Direction | Signal | Trigger built |
|---|---|---|
| `percent_left` | remaining life in % | threshold below N % |
| `duration_left` | countdown (device_class duration) | threshold below N, converted into the entity's *display* unit |
| `usage_above` | counter that counts up since the device's own reset | delta counter from an explicit 0 baseline; a device-side reset re-baselines *and* auto-completes |
| `usage_delta` | lifetime counter that never resets (odometer, burner hours) | counter trigger in delta mode; completing re-baselines |
| `event_present` | ENUM event sensor (`present` vs `off`/`confirmed`) | state_change latch; the task auto-completes when the event clears |
| `runtime_hours` | no counter at all, only a state entity | the engine's own runtime trigger accumulates the time spent in the given states |
| `due_date` | the device reports the due DATE itself (timestamp/date sensor) | due_date trigger N days before that date; the device's own "done" button moves the date and auto-completes the task |

Matching keys off the entity registry's `translation_key` (stable across renames) with an entity_id-suffix fallback for custom integrations that don't set one, and thresholds are **unit-aware** — the stored default is converted into whatever unit the entity actually displays. Claims are made **per duty, not per entity**: a watcher task named as *this* duty (in any language) blocks it, watchers named as *other* catalog duties leave the remaining duties adoptable, and a custom/renamed watcher claims the whole entity — so one source entity can back several duties (a mower's hours counter drives blades *and* undercarriage) and a deselected duty stays proposable after its sibling was adopted. Verdicts follow the direct → derived → engine-derived ladder in `docs/design/signature-evaluation-scheme.md`; a "no usable signal" verdict is only recorded after every rung has been checked.

Surface: `integration_setups/discover` + `integration_setups/preview` + `integration_setups/adopt` (WS), rendered by `components/suggested-setups-dialog.ts`.

## Battery Fleet

Battery Notes-style setups have 30–70+ battery devices. One maintenance task per battery would bury the task list, so `helpers/battery_fleet.py` aggregates them into **one** fleet view instead: which batteries are low now, grouped by battery *type* (so you know what to buy), plus a deterministic forecast of what will be needed soon (so you can order in time).

- **Two detection paths.** Preferred: the Battery Notes integration's single `battery_plus` sensor, which carries everything needed as attributes (`battery_type`, `battery_quantity`, `battery_low`, `battery_low_threshold`, `battery_last_replaced`) — no dependency on its optional, often-disabled low binary. Fallback: plain HA `device_class: battery` percentage sensors, where a heuristic supplies what the attributes would have: `NATIVE_LOW_PERCENT = 20 %` is the fleet-wide low floor, and the battery type is inferred from the device.
- **When the hub counts.** The low-count sensor recounts on the Battery Notes events, its 30-s poll and `SIGNAL_BATTERY_FLEET_CHANGED`: sent by a fleet object's setup between `runtime_data` (its Store with the low latch becomes reachable) and the first refresh, so the fleet task's first refresh and trigger read the real count (a stale 0 was taken for a recovery and re-announced the same low battery after a move, 2026-10-05), and by the global options listener (the low/recovered percentages).
- **48 h native retention.** A dead battery often takes its device offline, which would make the entity vanish exactly when it matters most. For the native path a battery last seen *low* stays in the fleet from its last-known snapshot for `_NATIVE_RETENTION = 48 h` before it drops out. A Battery Notes note up to 3.7.1 reads `unknown` and keeps its attributes while its source is offline; from 3.7.2 it reads `unavailable` without them (unless it retains its state), so `_offline_note_attributes` rebuilds type, quantity and the replacement date from the note's type and last-replaced sensors (registry siblings by unique_id suffix), and the #180 low latch keeps a battery that was low counted low. Battery Notes low binaries (#121) are latched only to bridge such an outage; their `off` is the all-clear.
- **Forecast.** `TYPICAL_LIFETIME_MONTHS` holds editorial service-life estimates per type (AA 12, D 24, CR2032 18, …; `DEFAULT_LIFETIME_MONTHS = 12` for unknown types); predicted replacement is `battery_last_replaced + lifetime`, and "needed soon" looks `DEFAULT_HORIZON_DAYS = 28` ahead. `build_overview` is a pure builder taking plain dicts plus an injected `today`, so the forecast is unit-testable against synthetic dates; `read_batteries` is the thin HA-reading adapter.
- **Setup is one click and idempotent.** `helpers/battery_fleet_setup.py` creates ONE object whose **parts** are the battery types present (so the existing stock/reorder machinery handles ordering) and ONE task, "Replace low batteries", hanging off the fixed aggregate sensor `sensor.maintenance_supporter_batteries_to_replace` via an ordinary threshold trigger. `OBJECT_FLAG` / `TASK_FLAG` markers make the panel render the fleet section and guarantee a second fleet is never created.
- Self-charging devices (vacuums, mowers, `mobile_app` phones/tablets — `_is_self_charging`, #107) are skipped entirely — in BOTH passes: a Battery Notes note no longer overrides the skip, because Battery Notes auto-discovers such devices from its library. Rechargeable battery TYPES (`is_rechargeable_type`: Rechargeable/Li-ion/NiMH/power- and battery-packs) stay in the roster for low tracking but never enter `needs_now`/`needs_soon`, never become a type-part at setup (`discover_battery_types` skips them, and the typeless UNKNOWN bucket with them — an "UNKNOWN battery" part with an Amazon-search buy link helps no one), and get no type-lifetime date — only a trend-earned one. Any battery can be manually excluded (`battery_fleet/set_excluded`). WS: `battery_fleet/overview | overview_history | setup | mark_replaced | set_excluded`; UI: `components/battery-fleet-section.ts`, rendered **first** inside the task detail view. The roster draws per-battery **sparklines** from `battery_fleet/overview_history` (30 d downsampled level series + the battery's own `low_threshold` — ONE `Battery` field feeds the trend regression, the sparkline threshold line and the level-bar colors alike; fetched lazily on roster expand, recorder work 6 h-cached like the trend): a solid level line, a faint threshold line, and — on trend-dated rows — a dotted projection from the last reading down to the threshold, ending exactly where the ~date comes from. The roster sorts by urgency by default (#123: lows by level ascending, then days-until; toggle to name, choice persisted in localStorage); low rechargeable rows label the mark action "recharged"; the shopping-line type chips filter the roster; rows carry a small level bar and the percentage beside it, both colored against the row's own threshold by one `_levelTone` (red at/below it, amber in a 20-point approach band, a healthy number plain). A forecast that passed on a still-healthy battery stays in `soon` with `days_until` clamped to 0 for the sort; the row's `forecast_days` keeps it unclamped and the ~date is drawn from that, so it shows the day the forecast ran out rather than today. The history response also flags **unrecorded swaps** (`_detect_unrecorded_jump`: a ≥25-point upward step whose date is not within ±2 days of `battery_last_replaced`; rechargeables exempt — they jump on every charge) with the source `device_id`, and the panel offers a one-click `battery_notes.set_battery_replaced` at the detected time — re-anchoring the forecast on the real replacement instead of the dead battery's date.

### Object ↔ device attachment

An object with `ha_device_id` puts its task entities on an existing device owned by another integration. `entity/entity_base.py` resolves that device **once** in the entity constructor and assigns it to `self.device_entry`; `device_info` then returns `None`, because describing a device there would create one of our own. This is [Home Assistant's documented pattern for helper integrations](https://developers.home-assistant.io/blog/2025/07/18/updated-pattern-for-helpers-linking-to-devices/) and it works on 2026.7 as well — `entity_platform` uses a pre-set `device_entry` when `device_info` yields nothing.

The earlier shape returned the foreign device's own identifiers, which made the registry add our config entry to it. HA 2026.8 scopes identifiers per config entry, so that no longer merges: it creates a second device, nameless (we deliberately omit name/manufacturer so a merge cannot overwrite the owner's metadata), holding our entities while the appliance's page shows none. The `minor_version` 4 → 5 migration hands the stored link to `shed_owned_devices` (HA's `async_remove_helper_devices` where it exists, the older `…_config_entry_from_source_device` on 2026.7) so existing installs shed the association before 2026.8's upgrade can split anything — except for self-links, which it skips (see below).

Two consequences worth knowing: the reverse area sync (`_object_entries_for_device`) must find a linked object through `obj["ha_device_id"]`, since our entry is no longer listed on the device; and a linked device that has disappeared falls back to the object's own device rather than leaving entities device-less — a deliberate departure from core helpers, which drop to no device at all.

**Surviving the 2026.8 upgrade** (`helpers/device_link.py`). The split renumbers devices, so a link stored before it points at a *pre-migration composite id* that names no registered device — HA then refuses to attach anything to it and logs a line asking the user to file a bug against us. At setup the stored id is resolved through `async_is_composite_device_id` / `async_get_devices_for_composite_device_id` to the split that is **not** ours, and written back once. The trap: `async_get()` still ANSWERS for a composite id — it synthesises a read-only device carrying that same composite id, so using it as the liveness test looks correct and silently does nothing. This applies to **every** consumer of the stored id, which is why the entity constructor also goes through the resolver rather than a raw `async_get`. An id that resolves to nothing is deliberately **left alone**: clearing gains nothing (the render-time fallback already covers it) and would destroy a link that a JSON restore or a re-added integration can make meaningful again. Devices we should not own go to HA's own `async_remove_helper_devices`, which also relinks the entities; `async_remove_helper_config_entry_from_source_device` is the 2026.7 fallback, reached through `getattr` because 2026.8 deprecates it.

Three refinements from the critical re-review: when a device was shared by **several** integrations, the resolver prefers the split of the composite's former *primary* config entry — the integration that actually provides the appliance — over list order; every read of a device's owners goes through `helpers/device_link.device_owner_ids`, which uses `DeviceEntry.config_entry_id` wherever it exists and the plural `config_entries` only on 2026.7 — 2026.8/2026.9 keep the plural as a **silently** deprecated shim, 2026.10 reports it (a log line asking users to file a bug with us; it stops working in 2027.10); and after platform setup, a live-linked object drops any own device with no entities on it, because the unlinked→linked transition otherwise leaves the old own device behind as an empty duplicate on both HA versions.

**Self-links** (prod finding 2026-08). An unlinked object's own device carries the object's name — the appliance's exact name — and the device picker cannot exclude it, so three production objects spent months "linked" to their own doppelgänger without anyone noticing (entities, name and area all looked right). Every layer now handles it: the WS write path rejects any device of our domain (`self_link_device` — hierarchy has `parent_entry_id`), the resolver treats a device our entry **solely owns** as unlinked (a legacy CO-owned appliance device is deliberately not a self-link — that one migration must still clean up), setup raises the distinct `device_link_self` notice instead of the misleading "device no longer exists", and the 4→5 migration skips shedding a self-linked device — its "source" is the very device the entities live on, and shedding deleted-and-restored it in a single boot, which is what surfaced the whole story. Both device-link notices are **fixable** (`repairs.py::DeviceLinkRepairFlow`): relink to a picker pre-filled with the best name/manufacturer match among non-maintenance devices, or unlink.

`e2e/migration-scenarios.sh` replays every update order against a base state built by the last released version, and `tests/test_no_ha_deprecation_reports.py` fails the suite whenever Home Assistant reports deprecated usage naming this integration.
- **The overview carries a full roster** (`BatteryOverview.all`): every tracked battery tagged `low` / `soon` / `ok`, device-name sorted. `low` and `soon` answer *what needs doing*; without the roster a healthy device appeared in **neither**, and since the exclude control only rendered on low rows it could be dismissed solely while it was already nagging — and not at all after the fleet task auto-completed and dropped it from that list (discussion #113). Excluded entities are filtered out in `read_batteries`, so the roster only ever offers what is still tracked.
- **Discharge-trend forecast** (2.50, #114 follow-up): the panel's overview goes through `async_compute_overview`, which enriches the ~dates with `async_trend_predictions` — `SensorPredictor.async_predict_below` (the sensor-trigger regression, given an entity + threshold instead of a task) asks *"when does this level fall below the low threshold?"* (Battery Notes' own threshold or the fleet-wide 20 % floor, whichever crosses first). `build_overview` blends: trend beats the type-lifetime table where present; rows carry `predicted_source` + `prediction_confidence`. Three guards, tuned against real production data: medium/high confidence only; extrapolations beyond 365 days dropped (a 30 d window stretched 12× produced "empty in 1142 d" for a barely-draining sensor); and a series recovering by >10 % after a window minimum is rejected — real discharges are monotone-ish, big bounces mean the voltage-derived percentage tracks temperature or a self-charging device (a +3.6 % CR2032 relaxation bounce on a real LYWSD03MMC stays under it). Per-entity 6 h cache including misses — the overview is fetched per panel visit, and a prematurely-cached miss is also why anything importing statistics must settle before the first overview call. The summary sensors keep the sync, table-only `compute_overview` deliberately. Read-only evaluation harness against any live instance: `e2e/prod-battery-trend-eval.mjs` (mirrors every shipped guard).

## Native Home Assistant Surfaces

The coordinator's action methods are the single action layer; each of these is a thin front-end onto it, adding no logic of its own.

- **Voice / Assist (`intent.py`, `intent_household.py`)** — 15 intents registered through HA's integration intent platform (picked up automatically when the `intent` component loads, same mechanism as `shopping_list`): `ListTasks` ("what maintenance is due?"), `CompleteTask` (fuzzy-matches by spoken task *or* object name and records a **real** completion — history, rotation, part consumption and on-complete actions all fire), `TaskInstructions`, `TaskDue`, `SnoozeTask`, `PartStock`, `PostponeTask` (defers this occurrence only — counted from today when the task is already overdue, so "by three days" cannot land in the past) and `SkipTask`; since 2.96 in `intent_household.py` also `RecordReading`, `AddNote`, `WhoseTurn`, `ShoppingList`, `BoughtPart`, `LowBatteries` and `Undo` (per speaker, 10 minutes, one level: `helpers/voice_undo.py` snapshots exactly the Store fields, entry fields, part stocks and snoozes a voice action changes and refuses when they changed since; trigger progress, the reference-number counter and to-do mirror rows are deliberately not restored). Spoken names go through `helpers/intent_match.py` (folding, per-language filler words, inflection stems, "task on object"); dates, number forms (incl. the Slavic 2-4 / 21 forms as optional `_few` / `_one_n` keys) and refusals (the coordinator's `ServiceValidationError` rendered from our `exceptions` translations in the SPOKEN language — `str(err)` is always English) go through `helpers/intent_speech.py`. `ListTasks` takes a `scope` slot (`mine`/`here`/`all`) resolved from `Intent.context.user_id` and `Intent.device_id`/`satellite_id`; an unresolvable scope is an explicit error rather than a silent widening. LLM-based Assist pipelines expose every registered handler as a tool automatically, in any language; the classic sentence-matching agent additionally needs sentence files in `config/custom_sentences/<lang>/`, which the opt-in `install_assist_sentences` setting installs from `assist_sentences/<lang>/` inside the integration (checksum-stamped, so a file the user edited is never overwritten). **Sentence patterns and response texts are deliberately decoupled**: the texts the assistant SAYS live in `assist_sentences/responses/<lang>.json` and follow the UI's language list, while the patterns it UNDERSTANDS are grammar rather than translation (a wildcard cannot inflect an inserted task name) and ship only for languages verified against a live agent. Sentences must never reference the list `{name}` — that is Home Assistant's built-in ENTITY-name list, which the default agent resolves before the handler runs; use the `{task_name:name}` alias (tripwire: `tests/test_assist_sentences.py`). **Custom sentences outrank the built-in ones** in the default agent's `recognize_best`, so a verb HA also uses plus a wildcard hijacks HA's own commands ("skip this song"); such sentences carry a maintenance anchor, and `tests/test_assist_sentence_collisions.py` speaks every alternative of every built-in template of the installed `home-assistant-intents` against our files (CI installs hassil/intents at the conversation manifest's pins; the sweep runs on hassil ≥ 3.10). Our list and expansion-rule names are prefixed (`ms_…`) because HA merges them into its own dictionaries. Regional variants with their own built-in intents read their own directory — the installer writes `de-CH/` too. **`TaskInstructions` is grounded by design**: it answers strictly from what is stored on the task (notes, checklist, linked documents incl. per-task page hints, required spare parts, documentation link) and, when nothing is stored, says so and *asks* before offering unverified general advice.
- **To-do list (`todo.py`)** — one global `todo` entity aggregating every active task across all objects, so maintenance appears in HA's native To-do card. Item status mirrors due state (due_soon / overdue / triggered → `needs_action`, up-to-date → `completed`); checking a `needs_action` item off routes to `complete_maintenance`.
- **Logbook (`logbook.py`)** — without it the integration's bus events render as raw `event maintenance_supporter_task_completed` rows in the activity timeline. With it they read as localized entries ("*Oil Change (Family Car) was completed — 95 €, 45 min*"), attached to the task's sensor entity so they also show up on the object's device page.
- **Purpose-specific triggers & conditions (`trigger.py` / `condition.py`, HA 2026.7+)** — building blocks like *"A maintenance task became overdue"* for the intent-based automation editor, state-based on the per-task ENUM sensors, with `triggers.yaml` / `conditions.yaml` narrowing the entity picker. Trigger platforms are imported **eagerly** even by old cores, so both modules sit behind an import guard that degrades to zero registered building blocks instead of an ImportError on every boot.

## Assignees, Rotation & Business Days

**Rotation.** A task can carry an `assignee_pool` plus a `rotation_strategy`; `MaintenanceTask.advance_rotation()` runs on completion and writes the next member into `responsible_user_id` — the one field every user filter reads (panel, Lovelace card, calendar card, saved views, per-user notifications). Strategies: `round_robin` (next after the current pointer, wrapping), `least_completed` (fewest `completed_by` credits in history, tie-break by pool order), `random` (a random *other* member). It is a no-op below two pool members. Because the pointer is only advanced on completion, a rotation configured without an initial assignee was invisible to all of those filters until its first completion — hence the `minor_version 3 → 4` seeding migration and `helpers/sanitize.py::seed_rotation_assignee`, which also re-seeds when the pool is edited out from under the current assignee.

**Business days.** The `day_of_month` schedule kind's `business` flag rolls a weekend date back to the previous business day. Out of the box that is a plain Mon–Fri rule, but when HA's **Workday** integration is configured, `helpers/workday.py` installs a process-global predicate built from its first config entry during setup — so "last business day" honours the configured country/region holidays, custom working weekdays, and add/remove-holiday overrides. `helpers/dates.py` and `helpers/schedule.py` stay hass-free: they consult `is_business_day()`, which falls back to `weekday < 5` when no provider is installed. Workday edits are picked up on the next reload (holiday calendars change rarely enough that a live listener isn't worth the coupling).

---

## Frontend Architecture

**Build:** esbuild (TypeScript → ESM, minified)
**Framework:** LitElement 3 with decorators
**Three code-split entries and a shim.** `maintenance-panel.js` (~620 KB, plus ~950 KB of chunks in `panel-chunks/` that load when a view or dialog first needs them), `maintenance-card.js` (~38 KB) and `maintenance-calendar-card.js` (~33 KB), which share the chunks in `card-chunks/` (~820 KB; the card entry also carries the panel-card wrapper, #174), the `maintenance-dashboard-strategy.js` entry (~16 KB, in `strategy/` with content-hashed chunks) and `maintenance-strategy-shim.js` (~5 KB, the dashboard-strategy self-heal shim). A build clears the three chunk folders before it writes them, so a commit after a build adds the new chunk files and removes the old ones. UI translations are not bundled (only `en.json` is); the other 24 languages load at runtime from `frontend/locales/`.

**Stale-bundle handshake.** HA serves the panel JS with cache headers, so after an upgrade a browser can hold a bundle that is older than the backend it talks to — the failure mode is a silent one (a call whose new field the old bundle never sends). esbuild stamps the integration version it built from into `__MS_BUNDLE_VERSION__` (`helpers/bundle-version.ts`); on connect the panel asks the backend for its manifest version via the `maintenance_supporter/version` WS command and compares. A mismatch sets `_staleBundle`, which renders a reload banner. The comparison is deliberately conservative: dev builds (`"dev"`) and a missing server version never flag.

**One version per window.** A window keeps the code it loaded until it reloads, and restarting Home Assistant does not change that: after an update, the card (loaded on every page) can still be the older version while the panel, opened later, is the newer one. Both share window-scoped state (the locale store, because the card's dialogs run inside the panel), so that state is kept per version: `window.__msLocales.byVersion` holds each version's tables and `t()` reads its own first. Every bundle adds its version to `window.__msBundleVersions`; bundles from before 2.123.1 do not, but leave a shared table without a `storeFrom` entry. `windowMixesVersions()` reads both, and the panel shows a reload banner (`_mixedVersions`) after the version check, unless an update waits for the restart.

**Language normalization.** HA emits regional codes (`zh-Hans`, `pt-BR`), while the integration's tables — calendar/notification/config-flow string dicts, the `name_<lang>` template fields, and the panel's `styles.ts` strings — are keyed by the bare two-letter prefix. `helpers/i18n.py::normalize_language_code` is the single normalizer every consumer runs through instead of truncating with `[:2]` itself, because **Brazilian Portuguese is the one regional variant with its own tables** (`pt-br`) and a bare truncation would silently collapse it into European `pt`. The frontend mirrors the rule in `langToLocale` (and keys Chinese as `zh`).

**The panel as a card (2.84, #174).** `maintenance-panel-card.ts` (in the card bundle) defines `maintenance-supporter-panel-card`: a plain custom element that lazy-imports the panel bundle from the URL HA registered for the sidebar panel (`hass.panels["maintenance-supporter"].config._panel_custom.module_url`) — the same module instance, so `maintenance-supporter-panel` is defined once whichever surface loads first — and mounts one panel element with `embedded = true`, `presets` (`tab` / `view` from the card config) and `narrow` derived from the card's width (870 px, HA's own breakpoint). The panel keeps its bounded box with `.content` as the scroller, so the card gives it a definite height: the viewport below the card's top edge (measured on mount / resize, never on scroll) or the configured `height`. Embedded mode in the panel: no `ha-menu-button`, no safe-area padding on `.panel`, `_onLocationChanged` accepts the dashboard's path, and the presets open a tab / saved view once without persisting the choice.

### Panel Views
Since 2.127.0 there is one look. The lists are Home Assistant's list page: search, *Filters*, *Group by* and *Sort by* sit in one toolbar (`panel/list-toolbar.ts`), menus, dialogs, dropdowns and folding sections are Home Assistant's own elements, each behind a wrapper that falls back to a plain element where Home Assistant has not registered its one (`helpers/ha-has.ts`). The views are render modules under `panel/` (see [design/frontend-architecture.md](design/frontend-architecture.md)).

1. **Overview (Today tab)**: The default-adjacent triage view — overdue-or-triggered, due today, and the next seven days, each row claimed by exactly one section so nothing appears twice; renders an "all caught up" empty state.
2. **Overview (Dashboard tab, default)**: Statistics dashboard, group list, budget status, sparklines, user filter
3. **Overview (Calendar tab, 1.5.0+)**: Rolling-list view of upcoming maintenance with a window-chip toggle (7 / 14 / 30 / **365** days, the year view collapses empty days). Pure client-side bucketing via `helpers/calendar-bucket.ts` reading the existing `maintenance_supporter/subscribe` payload — no backend WS endpoint. Time-based tasks project up to 5 occurrences per task per window at 55 % opacity; sensor-based tasks show only their current `next_due` (no projection). Per-event source icon (`mdi:clock-outline` time-based, `mdi:trending-up` sensor-based; 1.5.1+) and a *"predicted · {high|medium|low} confidence"* pill (1.5.1+) sourced from `threshold_prediction_confidence`. Visible in operator mode (read-only).
4. **Overview (Settings tab)**: In-panel global settings editor — feature toggles, general settings, notification config, mobile actions, budget, JSON/CSV import/export. Writes via `maintenance_supporter/global/update` WS command (same storage as config flow options). Hidden when Operator mode is on.
5. **Object Detail**: Metadata, task list with status indicators, action buttons, responsible user badges — plus the **Documents** section (`components/documents-section.ts`: manuals/PDFs and web links) and the **Spare parts** section (`components/parts-section.ts`: stock, reorder thresholds, buy-task reconciliation). Since 2.39 the header carries only the two primary actions; everything else moved into a ⋮ menu.
6. **Task Detail**: Full info, history table, trigger status, adaptive recommendations, sparkline charts, responsible user display. For the battery-fleet task the **Battery Fleet** section (`components/battery-fleet-section.ts`) renders *first*. The view is a thin host element over `renderers/task-detail.ts`.
7. **All Objects**: Card grid with per-object overdue indicator (red dot + left border), sort dropdown (alphabetical / due-soonest / task-count), and group-by-area collapsible sections (1.0.44+). A **cards / table view toggle** (#67, desktop only — narrow viewports fall back to cards) renders an asset table whose columns are configurable via the global `objects_table_columns` setting (an ordered subset of `KNOWN_OBJECT_TABLE_COLUMNS`, sanitised server-side in `ws_update_global_settings`, defaulting to `DEFAULT_OBJECTS_TABLE_COLUMNS`). Per-object **CSV export** via the `objects/csv` WS command. Archived objects are hidden here by default behind the *Show archived* toggle.

The active overview tab persists in `localStorage`; **saved views** (`components/saved-views-dialog.ts`, `views/list|save|delete`) store named filter/sort/group combinations server-side, so they are shared across users and devices rather than living in one browser.

### Sort & Group-By (1.0.44+)
- **Tasks view sort modes:** `due_date / object / type / task_name / area / assigned_user / group`. Comparator built in `_taskRows` getter; reuses TaskRow's `area_id`, `responsible_user_id`, and `group_names` fields populated by 1.0.42's chip work — no extra server data plumbing.
- **Objects view sort modes:** `alphabetical (default) / due_soonest / task_count`.
- **Group-by:** `none (default) / area / group / user / object`. Each group has a header row with icon and count that folds its rows (`_collapsedGroups`), all open by default; a long task list draws only the rows in view (`panel/virtual-list-controller.ts`). Empty/unassigned items collected into a trailing "Unassigned" / "No area" section. Selection persists in `localStorage`.

### Operator Mode + Per-User Panel Access (1.0.44+; server-enforced + opt-in 2.8.4)
Read-only end-user view derived from HA user role, an explicit per-user allowlist, and a master write-delegation switch. The same rule is mirrored on client and server:

```
// frontend (maintenance-panel.ts) and server (helpers/permissions.py)
isOperator     = !user.is_admin && !(operator_write_enabled && admin_panel_user_ids.includes(user.id))
user_may_write =  user.is_admin || (operator_write_enabled && user.id in admin_panel_user_ids)
```

| User class | `operator_write_enabled` | Result |
|---|---|---|
| Admin / Owner | any | Full panel + write, always |
| Non-admin **listed** in `admin_panel_user_ids` | **on** | Full panel (create / edit / delete) |
| Non-admin **listed** | **off** (default) | Operator mode (read-only) |
| Non-admin **not** listed | any | Operator mode (read-only) |

`operator_write_enabled` defaults **off**, so out of the box every non-admin is read-only. When operator mode is active the panel hides every create/edit/delete control (Settings tab, both `+ New Object` buttons, `New Maintenance Task`, object Edit / Add Task / Delete, the NFC-link affordance, and the write entries of the per-task more-menu); the household actions — `Complete`, `Skip`, `Reset`, `Postpone`, `Snooze` (read tier on the server) — plus `QR Code` and the work sheet remain. The Lovelace quick-action dialogs, the card header and the groups card apply the same rule (`helpers/permissions.ts canWrite()`, tied to the WS tiers by `tests/test_frontend_permission_parity.py`).

**Enforcement is server-side, not just UI gating** (since the v2.8.3 security follow-up): content-CRUD WS commands carry `@require_write` (`helpers/permissions.py`), which authorises admins plus delegated operators and raises `Unauthorized` otherwise. Global config, bulk import and vacation keep `@require_admin`, and both write-delegation controls (the allowlist and the switch) are admin-only — so an operator can never edit the allowlist or flip the switch to self-grant write (no privilege escalation). The panel Settings tab is gated on real `is_admin` to match.

**Storage:** `admin_panel_user_ids: list[str]` (default `[]`, validated as ≤50 strings ≤64 chars each) and `operator_write_enabled: bool` (default `false`) live in the global ConfigEntry options. Editable via:

1. **Panel Settings tab → Panel Access section** — multi-checkbox listing all non-admin HA users (filtered to `is_active=True, system_generated=False`).
2. **HA Settings → Devices & services → Maintenance Supporter → Configure → Panel Access** — same data, exposed through the config flow's options menu (`async_step_panel_access` in `config_flow_options_global.py`).

**Repair flow for orphaned ids:** if a user listed in `admin_panel_user_ids` is later deleted from HA, the integration creates a fixable repair issue (`orphan_admin_panel_user_<uuid>`) via `homeassistant.helpers.issue_registry`. The fix flow (`OrphanAdminPanelUserRepairFlow` in `repairs.py`) offers `remove_user_id` (drops the orphaned id from the list and persists) or `dismiss`. Issues are auto-cleaned when the id is removed or the user is recreated. The check runs once at boot (`async_setup_entry` for the global entry) and on every options update (`add_update_listener` callback).

**Implementation:** single derived getter `_isOperator` on `MaintenanceSupporterPanel` reads `this.hass?.user?.is_admin` plus `this._adminPanelUserIds` (loaded from `maintenance_supporter/settings` WS response). Five render call-sites use the getter for conditional rendering.

### Real-Time Updates
- WebSocket subscription (`maintenance_supporter/subscribe`)
- Frontend caches object list, updates on delta events
- No polling needed

### Dialogs

Fourteen dialog components live in `frontend-src/components/`. Most are mounted lazily through `dialog-mount.ts` (an `open*Dialog()` helper per dialog) so they stay out of the panel's first paint and, where code-split, out of the initial bundle.

| Dialog | Purpose |
|---|---|
| `object-dialog` | Object create/edit |
| `task-dialog` | Task create/edit as a list of rule rows (task, schedule, sensor rule, completion, people, notifications, to-do lists), each opening its section beside or below the list; the sections, the form state and the save payload are modules under `task-dialog/`. Since 1.0.44 it accepts an optional list of objects; with no `entry_id` preset it renders an Object selector, so a task can be created from the Tasks view without navigating into an object first |
| `complete-dialog` | Mark task complete (notes, cost, duration, checklist, feedback) |
| `confirm-dialog` | Generic confirmation |
| `qr-dialog` | QR code generation (print, download SVG) |
| `group-dialog` | Group CRUD with a multi-checkbox task selector grouped by object |
| `history-edit-dialog` | Edit an existing history entry |
| `seasonal-overrides-dialog` | 12-month seasonal factor editor (0.1–5.0 per month, empty = learned) |
| `saved-views-dialog` | Manage named panel filter/sort/group views |
| `bulk-edit-dialog` | Change several selected tasks at once |
| `adopt-problem-sensors-dialog` | Adopt HA `device_class: problem` sensors as triggered tasks |
| `suggested-setups-dialog` | Signature-catalog discovery → one-click adoption |
| `task-quick-actions-dialog` | The per-task ⋮ menu |
| `object-quick-actions-dialog` | The per-object ⋮ menu |

---

## Notification System

Multi-channel notification with:
- **Per-status intervals**: Configurable repeat frequency for due_soon, overdue, triggered
- **Quiet hours**: Suppress during configured time window
- **Bundling**: Combine N+ pending tasks into single notification
- **Daily limits**: Cap maximum notifications per day
- **Snooze**: Per-task temporary suppression
- **Mobile actions**: Complete / Skip / Snooze buttons via Companion App
  - Action format: `MS_{ACTION}_{entry_id}_{task_id}`
  - Parsed by `_handle_notification_action()` in `listeners.py`
- **User-specific notifications**: Tasks assigned to a responsible user trigger separate notifications to that user's registered notification services, with fallback to global notification service
- **Budget alerts**: Monthly/yearly budget threshold alerts with 24h rate limiting
- **NFC tag linking**: Tasks can be linked to NFC tags via `nfc_tag_id`. Scanning a tag fires HA's `tag_scanned` event, which the integration listens for in `async_setup()` and auto-completes the matching task
- **Test notification**: Available via Options Flow and `global/test_notification` WS command to verify service config
- **Your own notification rule** (2.80, #165): every send — status change, repeat, lead-time reminder, bundle, digest, warranty, budget alert and the test — goes through `helpers/notify_hooks.async_emit_and_dispatch`. It renders the `notify_extra_data` template (HA `Template`, JSON or YAML result, must be a mapping; a failure is logged once and ignored) into the payload's `data`, fires `maintenance_supporter_notification` with the notification context (`notification_context`: kind, status, object/task refs, priority, due data, deep link, target, title, message, data) and then either sends via `async_dispatch_notify` or — with `notify_event_only` — stops after the event, reporting success so the rate limiting still counts the send. The manager's gating (intervals, quiet hours, daily cap) sits BEFORE the hook, so the event inherits it. Event-only needs no notify service: `_resolve_and_send` hands the hook an empty target (2.81, #173)
- **Per-task mute** (2.81, #173): `notify_enabled: false` on a task (stored only when false, like `allow_skip`) is filtered in `coordinator._async_notify_status_changes` — after the status/snooze filter and before the bundle threshold, so a muted task neither rides in a bundle nor forces one — and skipped by the lead-time reminders. The flag lives in `entry.data`, which the computed task result (model dict) drops, hence the lookup by task id
- **Completion notifications** (2.83, #173 follow-up): the `completed` kind — an *activity* notification (household news, nothing to do). `coordinator.complete_maintenance` names its `source` (every surface passes one: panel, qr, nfc, button, todo, voice, notification_action, shopping_list, todo_mirror, service, auto_recovery, auto_entity — the event `maintenance_supporter_task_completed` carries it too) and, for the latest completion only (a backfill is bookkeeping), calls `NotificationManager.async_task_completed`. Setting `notify_completed`: `off` (default) / `automatic` (only sources with no person acting on the spot: shopping_list, service, auto_recovery, auto_entity) / `all`. Routed to the household service and, with `notify_completed_people` (2.127, D#298: `household` default / `others` / `everyone`), also to the own notify services of the task's people (`helpers/assignees.task_people`: the pool and the responsible person, the same before and after a rotation is handed on; `others` leaves out `completed_by`, `everyone` adds them where they are none of the task's people, deactivated accounts get nothing, a service the household message reaches anyway is skipped). Those are copies of one notification: `async_emit_and_dispatch(…, emit=False)` sends them without a second event (and sends nothing in event-only mode), and the completion counts once against the daily cap. Without a household service the people's phones are a target of their own. Gated by the per-task mute, the scope view, quiet hours and the daily cap; no repeat, no snooze. The message names the reason and, when known, the actor; the event adds `reason`, `completed_by`, `completed_by_name`, `completed_at`
- **Trigger flips reach the notifier now** (2.81, #175): `BaseTrigger._on_trigger_activated/_deactivated` (and the compound twin) call `coordinator.async_request_refresh()` — debounced by HA's ten-second cooldown — because the status-change notification is decided in the coordinator refresh; before, a flip waited for the next 5-minute tick (0–5 min latency). A real activation edge also calls `coordinator.note_trigger_edge()`, lifting the 10-minute post-completion cooldown (which guards only the fallback sweep) so the refresh keeps the fresh latch. A state-change trigger reports a counted transition as such an edge too (D#229, 2.110): it never ran the base trigger's recovery path, so a new episode right after a completion stayed hidden for the cooldown's ten minutes
- **Done when** (2.110, D#229): `helpers/complete_when.async_track_complete_when` keeps one state listener per object entry (set up after its first refresh, removed with it; a task edit reloads the entry) on the tasks' `complete_when` entities. It matches only a real change INTO the state (not an appearance, not a return from unavailable/unknown) and hands it to `coordinator.async_auto_complete_from_entity`, which completes only a due task (`NOTIFIABLE_STATUSES`) through the shared automatic path `_async_auto_complete` (inert gate, 120-s guard) with `source="auto_entity"`. `trigger_hold_until_done` keeps a single-shot state-change latch through the entity leaving its alert state, live and at the restart reconcile; only `reset()` ends it

### Notification model

Every notification is one **kind**, and every kind belongs to a **category** that fixes what it is for, who gets it and which gates apply. The matrix lives in code (`helpers/notify_hooks.NOTIFICATION_KINDS`, a `KindSpec` per kind) and `tests/test_notify_completed.py` keeps this table in step with it, so a new kind cannot ship undocumented or ungated. The event `maintenance_supporter_notification` carries the `category` next to the `kind`.

| Category | What it is | Routing | Actions |
|----------|------------|---------|---------|
| **reminder** | Personal and actionable: something is (about to be) due | the responsible person's devices, else the household service | Complete / Skip / Snooze buttons |
| **summary** | A household overview of several tasks | household service | open the panel |
| **alert** | Household, informational with urgency (money, warranty) | household service | — |
| **activity** | Household news: something happened, nothing to do | household service; the task's people on their own phones when `notify_completed_people` says so | — |
| **test** | The Settings *Send test* button | whatever the user picked | — |

| Kind | Category | Routing | Switched on by | Gates |
|------|----------|---------|----------------|-------|
| `status` | reminder | personal | notify_<status>_enabled + interval | `enabled`, `target`, `kind_enabled`, `task_mute`, `snooze`, `vacation`, `on_site`, `scope`, `quiet_hours`, `daily_cap`, `repeat` |
| `lead_time` | reminder | personal | reminder_lead_days | `enabled`, `target`, `task_mute`, `snooze`, `vacation`, `on_site`, `quiet_hours`, `daily_cap` |
| `bundle` | summary | household | notification_bundling_enabled + threshold | `enabled`, `target`, `task_mute`, `snooze`, `vacation`, `on_site`, `scope`, `quiet_hours`, `daily_cap` |
| `digest` | summary | household | weekly_digest_enabled | `enabled`, `target` |
| `warranty` | alert | household | warranty_reminder_enabled + days | `enabled`, `target` |
| `part_expiry` | alert | household | a part's expiry date | `enabled`, `target` |
| `budget` | alert | household | budget_alerts_enabled + threshold | `enabled`, `target`, `quiet_hours`, `daily_cap` |
| `quiet_end` | summary | personal | quiet_hours_enabled | `enabled`, `target`, `daily_cap` |
| `completed` | activity | household | notify_completed (off / automatic / all); notify_completed_people adds the task's people | `enabled`, `target`, `kind_enabled`, `task_mute`, `scope`, `quiet_hours`, `daily_cap` |
| `place_arrival` | reminder | personal | an object's place (advanced_places_visible) | `enabled`, `target`, `task_mute`, `snooze`, `quiet_hours` |
| `test` | test | household | — | `target` |

**Icons (#185).** The send hook stamps `data.notification_icon` on every outgoing payload unless the caller or the user's extra-data template already set it: task `notify_icon` override → `completed` kind → battery-fleet flag → maintenance-type default → kind default → `mdi:wrench-clock` (`helpers/notify_icons.py::notify_icon_for`; the panel keeps a tripwired copy of the type map in `frontend-src/helpers/notify-icons.ts`).

Gates: `enabled` = notifications on at all; `target` = a notify service or event-only mode; `kind_enabled` = the kind's own switch (per-status toggles, the completion mode); `task_mute` = the task's *No notifications*; `snooze` = the per-task snooze; `vacation` = the vacation mode's silence (not for an object whose place away from home has somebody there right now); `on_site` = the object's reminders wait until somebody has stayed at its place for two minutes (*Remind only on site*, helpers/places.py; the zone's count, unchanged for the arrival dwell); `scope` = the saved-view scope; `quiet_hours`; `daily_cap` = max notifications per day; `repeat` = the per-status repeat interval. The digest and the warranty reminder deliberately ignore quiet hours and the cap (both are scheduled once at the 08:00 tick and would otherwise be lost), and the test ignores everything but the target (it exists to verify the target). Lead-time reminders are sent at most once per task, lead and day (the 08:00 tick and the noon retry share that stamp), and a bundle announces only the tasks whose own status reminder is due, stamping each of them like the per-task path. The arrival message (`place_arrival`, 2026-10) goes to the arriving person's own phones only, never the household service, after a two-minute stay and at most once per place in six hours; it is skipped, not held, in quiet hours (the place's reminders follow when they end). The quiet-hours summary (`quiet_end`) is routed like the reminders it holds: each person gets one for their own reminders on their phones, the household service one for the rest. For an object that reminds only on site a sent arrival message stamps its tasks' status reminders: it is the visit's reminder, and the held ones do not follow it to the household.

### Notification event fields

Every `maintenance_supporter_notification` event — and the `notify_extra_data` template — carries the fields below (`helpers/notify_hooks.notification_context`; `tests/test_notify_event_fields.py` keeps this table in step with the code). Fields that describe a task or an object are `null` / `[]` for kinds that have none (digest, warranty, budget, test — the Settings *Send test* fills sample values so a template can be verified). A bundle's `tasks` list carries the same per-task fields for every task in it.

| Field | Kinds | Meaning |
|-------|-------|---------|
| `kind` | all | status, lead_time, bundle, digest, warranty, part_expiry, budget, completed, quiet_end, place_arrival, test |
| `category` | all | reminder, summary, alert, activity, test (see the matrix above) |
| `status` | status, lead_time, test | due_soon, overdue, triggered (lead_time is always due_soon) |
| `entry_id` | task/object kinds | the object's config-entry id (deep links, WS calls) |
| `object_id` | task/object kinds | the object's own id |
| `object_name`, `object_ref` | task/object kinds | name and reference number ("8") |
| `area_id`, `area_name` | task/object kinds | the object's Home Assistant area (2.84, #178) |
| `ha_device_id` | task/object kinds | the linked Home Assistant device, if any (2.84) |
| `task_id`, `task_name`, `task_ref` | task kinds | id, name, reference ("8.3") |
| `task_type`, `schedule_type` | task kinds | maintenance type (cleaning, inspection …) and schedule kind (2.84) |
| `priority` | task kinds | low, normal, high |
| `labels` | task kinds | the task's labels (2.84, #178) |
| `notes` | task kinds | the task's notes, or null (2.84, #178) |
| `documentation_url`, `interval_days` | task kinds | the task's manual link and interval (2.84) |
| `last_performed` | task kinds | ISO date of the last completion, or null (2.84) |
| `days_until_due`, `next_due` | status, lead_time, test | due data |
| `responsible_user_id` | status, lead_time | the responsible person's user id |
| `sensor_entity_id` | task kinds | the task's status sensor (`sensor.<object>_<task>`), for automations that read more (2.84) |
| `trigger_entity_id` | task kinds | the sensor a sensor-based task watches, or null (2.84) |
| `trigger_detail` | task kinds | the current value of the trigger's *Show with the task* attribute (which medicine runs low) on a *triggered* reminder (a bundle's task likewise), else null (2.109, #228). A number in it is rounded as in the reminder and written with a decimal point, whatever the notification language (2.121) |
| `url` | all | in-app deep link |
| `tasks` | bundle, place_arrival | `[{task_id, task_name, status, task_ref, priority, labels, notes, …}]` (place_arrival: each with its `entry_id`) |
| `place`, `place_name` | place_arrival | the zone the person arrived at and its name (2026-10) |
| `reason`, `completed_by`, `completed_by_name`, `completed_at` | completed | how, by whom, when |
| `overdue`, `due_soon` | digest | counts |
| `names`, `days` | warranty | objects whose warranty ends in `days` |
| `expiring`, `expired` | part_expiry | spare parts that reach their expiry date within `days`, and those past it that were taken off the stock: "2 pcs Wipes (First-aid kit)" each (2.126, D#292) |
| `period`, `spent`, `budget`, `percent` | budget | the exceeded budget; the amounts to the cent (the currency's decimals when it has more), whatever the message shows (2.121) |
| `target`, `title`, `message`, `data` | all | the notify target (null in event-only mode without a service), the text, the payload's `data` |

---

## WebSocket API

120 commands organized by function. The authoritative inventory (command → permission tier) is `tests/test_ws_permission_matrix.py`, which fails if a handler is added without a tier.

**History payload diet (perf):** task summaries in `objects`/`task/list` carry only the most recent `_HISTORY_WINDOW` (20) history entries plus `history_count` — full histories made the list payload scale with history depth (906 KB at 40 entries/task, store cap 500). The detail view fetches the complete record lazily via `task/history` when a task is opened; a data refresh while a task is open refetches. Benchmarked by the committed harness `e2e/perf-seed.mjs` (prod-scale seed via `json/import`, real history entries) + `e2e/perf-panel.mjs` (cold-load timeline, per-WS payload bytes, long tasks; one subprocess per run and a single in-page evaluate per page — the remote playwright run-server wedges on more, see the script headers).

| Category | Commands |
|----------|----------|
| **Read** | `objects`, `object`, `statistics`, `subscribe`, `templates`, `budget_status`, `groups`, `settings`, `tasks/by_user`, `version` |
| **Schedule preview** | `schedule/preview` (#83) — next-dates preview for a candidate recurrence, without persisting anything |
| **Object CRUD** | `object/create`, `object/update`, `object/delete`, `object/delete_preview` (what the delete hands on: shared parts and their new owner), `object/duplicate`, `object/from_template`, `object/archive`, `object/unarchive`, `object/pause`, `object/resume`, `object/replace` |
| **Task CRUD** | `task/list`, `task/create`, `task/update`, `task/delete`, `task/duplicate`, `task/move` (2.82) |
| **Task Actions** | `task/complete`, `task/quick_complete`, `task/skip`, `task/reset`, `task/snooze`, `task/postpone` (2.22+), `task/archive`, `task/unarchive`, `task/pause`, `task/resume` (2.96, #193), `task/history/update`, `task/history/delete` (2.84+, #170) |
| **Bulk** (D#199) | `tasks/update_many` *(write)* — several tasks changed at once (assignee, labels, priority, warning days, reminders), one write per object, live like a task edit (a refresh where it can); returns the replaced values for an undo |
| **Group CRUD** | `group/create`, `group/update`, `group/delete` |
| **Parts** (2.23) | `part/create`, `part/update`, `part/delete`, `part/restock`, `part/use` (#226: some used outside a task), `part/purchase` (#238: bought, booked as the completion of the part's buy task), `part/ready_again` (#208: used ones of a reusable part ready again), `part/dispose` (#218: used ones gone for good), `part/move` (#262: to another object, with stock, links and history), `part/order` / `part/order_cancel` (#261: ordered, not here yet) — spare-parts inventory; parts ride the objects payload |
| **Global Settings** | `global/update` *(admin)*, `global/test_notification` *(admin)* |
| **User Assignment** | `task/assign_user`, `users/list` |
| **Analysis** | `task/analyze_interval`, `task/apply_suggestion`, `task/seasonal_overrides`, `task/set_environmental_entity` |
| **Vacation** | `vacation/state`, `vacation/preview`, `vacation/update` *(admin)*, `vacation/end_now` *(admin)* |
| **Import/Export** | `export` *(admin)*, `csv/export` *(admin)*, `csv/history` *(admin, one row per history entry)*, `objects/csv` (#67, per-object), `csv/import` *(admin)*, `json/import` *(admin)* |
| **QR** | `qr/generate`, `qr/batch_generate` |
| **Entity Introspection** | `entity/attributes` |
| **NFC Tags** | `tags/list` |
| **Problem sensors** (2.24) | `problem_sensors/discover`, `problem_sensors/preview`, `problem_sensors/adopt` *(write)* — discover + adopt HA `device_class: problem` sensors as triggered tasks |
| **Saved views** (2.24) | `views/list`, `views/save` *(write)*, `views/delete` *(write)* — shared named panel-list filter/sort/group combinations |
| **Suggested setups** | `integration_setups/discover`, `integration_setups/preview`, `integration_setups/adopt` *(write)* — signature-catalog discovery → objects with triggers pre-wired |
| **Battery fleet** | `battery_fleet/overview`, `battery_fleet/setup` *(write)*, `battery_fleet/mark_replaced` *(write)*, `battery_fleet/set_excluded` *(write)* |
| **Documents** (2.11.0) | `documents/list`, `documents/storage`, `documents/add_link`, `documents/update`, `documents/delete`, `documents/search`, `documents/discard_upload` (read tier: removes an unattached completion photo — tagged exactly `photo`, referenced by no history entry, part or task link; the daily retention sweep removes such photos after 24 h and a non-writer may keep at most 20 per object waiting) — file binaries never travel over WS; they go through four authenticated HTTP views in `views.py` |
| **Search** (2.78, #171) | `search` — the server half of the panel's global search: document metadata + content hits (page, snippet) from the full-text index, history-note hits; objects / tasks / parts are matched in the panel |

File binaries are handled by `views.py`, outside the WS API:

| View | Route |
|---|---|
| `DocumentUploadView` | `POST /api/maintenance_supporter/document/upload` (multipart, ≤ `MAX_DOC_BYTES` = 100 MB; the view reads the form itself through `helpers/upload_form.py`: a text field over 16 KiB, a form of more than 64 parts, a second file or an encoded part is refused while it is read, and whoever may not write is refused before the file's first byte unless it is an image whose tag `photo` came before it in the form; the one file is spooled to disk in pieces and `DocumentStore._store_stream_sync` copies and hashes it in 1 MB pieces, so no upload is held in memory whole. The archive restore reads its form the same way) |
| `DocumentServeView` | `GET /api/maintenance_supporter/document/{doc_id}` (`FileResponse`: streamed from disk with range requests; the Content-Type is set by the view, never guessed from the extension-less blob name) |
| `DocumentExcerptView` | `GET /api/maintenance_supporter/document/{doc_id}/excerpt` (pdf.js-backed page range for the work sheet) |
| `DocumentsArchiveView` | `GET /api/maintenance_supporter/documents/archive` (ZIP of all document contents) |

All write commands fire events for subscription updates.

### Frontend Coverage

The backend exposes 120 WS commands; most are consumed by the Lit panel. A couple (`task/list`, `templates`) are genuinely obsolete for the panel but kept as public API.

| Endpoint | Status | Linked Feature Flag | UI Location |
|---|---|---|---|
| `task/analyze_interval` | Wired | `advanced_adaptive_visible` | "Re-analyze" button in the recommendation card (task detail) — shows fresh analysis as a toast. |
| `task/seasonal_overrides` | Wired | `advanced_seasonal_visible` | "Edit seasonal factors" button under the expanded seasonal chart — opens a 12-month editor dialog with validation (0.1–5.0 per month, empty = learned). |
| `task/set_environmental_entity` | Wired | `advanced_environmental_visible` | Environmental sensor + optional attribute fields in the task dialog (only shown for `schedule_type == "sensor_based"`). Saved via dedicated endpoint after the main task update. |
| `group/create`, `group/update`, `group/delete` | Wired | `advanced_groups_visible` | Full CRUD in the groups section of the panel: "New group" header button, per-card edit/delete icons, unified group dialog with multi-checkbox task selector grouped by object. |
| `global/test_notification` | Wired | — (part of Settings) | "Send test" button next to the notify_service field in Settings (disabled while no service is set, unless event-only delivery is on — 2.96). Shared helper `send_test_notification()` guarantees the payload (including action buttons) matches the Integration-Options test step. |
| Task `checklist` field | Wired | `advanced_checklists_visible` | Textarea editor in the task dialog (one step per line, trimmed, max 100 items, max 500 chars per item). Previously Config-Flow-only; panel ↔ config flow now at parity. |
| Task `schedule_time` field | Wired | `advanced_schedule_time_visible` | `<ha-textfield type="time">` in the task dialog (every kind with a due date since 2.77 — intervals, calendar kinds, one-time). Coordinator strips the field when the flag is off so tasks revert to midnight semantics; calendar events become 30-min timed blocks when the flag is on. Config-Flow edit_task exposes the same field when the flag is on. |
| `task/list` | **Obsolete** | — | Superseded by `objects`, which already returns each object's tasks nested. Left in place for legacy tests / external consumers; nothing in the panel or the config flow calls it. |
| `templates` | Wired | — | The panel's template gallery and Settings → Template gallery / Home profile read it; since 2.93 it also carries the home `profile` and per template `recommended`, `reasons` and `dwelling_mismatch`. The config flow imports `templates.py` directly. |

None of these are **missing/broken** — every frontend call has a matching backend handler, and every advanced-feature flag now has a working UI binding. Before deleting `task/list`, check whether any automation/script relies on it.

No Config-Flow-only task surfaces remain: the **adaptive tuning knobs** (`adaptive_enabled`, `ewa_alpha`, `min/max_interval_days`, `seasonal_enabled`, `sensor_prediction_enabled`) and **compound triggers** are edited in the panel task dialog as well (dialog/flow parity round). Since 2.96 the dialog offers the adaptive section, the seasonal option and the environmental sensor only with their Advanced Features switch on — a task that already uses one keeps showing it.

### Global search and the document text index (2.78, #171)

One tolerant matcher, two copies kept in step: `helpers/search_match.py` (server) and `frontend-src/helpers/search-match.ts` (panel) — tests pin the same examples on both sides. Folding is length-preserving (an offset into the folded text is an offset into the original, so snippets are cut from the original), German digraph spellings become query *variants* (`spuel` → also `spul`; the original is always kept so `bauer` never turns into a miss), words match by exact / prefix / substring / one edit (optimal string alignment, tokens ≥ 5 chars), and the AND rule makes every query word find *something* in the candidate. Scores are per-token bests times a per-field weight (name 3 · model/serial/labels 2 · notes 1), so a name hit outranks a notes hit.

**Split by where the data lives.** Objects, tasks and spare parts are matched in the panel from `_objects` (already loaded, a few thousand words — instant per keystroke). Documents and history notes are not in the browser, so `maintenance_supporter/search` answers those after a 250 ms debounce; stale answers are dropped by sequence number. Results are grouped (Objects · Tasks · Spare parts · Documents · In documents · History notes), capped per group, and the keyboard walks the flat list.

**Content index** (`helpers/document_text.py`): blobs are content-addressed, so extraction happens once per SHA-256 — `pypdf` (already a manifest requirement for the page-range view) pulls the text layer of a PDF (≤ 150 pages / 120 K chars, `\f` between pages), `text/*` files are read as they are, everything else is `unsupported`; a PDF with no words is `empty` (a scan). There is deliberately **no OCR** — no engine ships in an HA container. The text lands in a sidecar `docs/text/<sha256>.txt` next to the blobs (same backup scope, dies with the blob in `_delete_blob_sync`), the per-blob status in `.storage/maintenance_supporter.document_text` (versioned by `EXTRACT_VERSION`, so an improved extractor re-runs everything). In memory only an inverted index (word → blob → count) exists, built lazily from the sidecars on the first search; a hit's snippet is cut from the sidecar of the top results only, the page from the count of page breaks before the offset (`#page=N` on the signed serve URL opens the PDF there). Extraction is executor work and never inline with an upload: `DocumentStore.notify_blob_added` schedules a background task; the existing library is backfilled by `async_at_started` + 120 s, one blob at a time with a pause, one log line at the end. `documents/storage` reports `search_index` counts so the UI can say why a scan is not found.

### Reference numbers (2.79, #170)

Object `8`, task `8.3`, completion `8.3-2` — short numbers a printed booklet, a photo caption or a note can carry, unlike the UUIDs the storage is keyed by. The rules that make them trustworthy on paper, all in `helpers/reference_numbers.py`:

- **Assigned once, never reused, never renumbered.** Each level keeps a high-water counter: `next_object_ref` in a small Store (`.storage/maintenance_supporter.reference_numbers`), `object.next_task_ref` on the object, `next_history_ref` in the task's dynamic Store state. A deleted 8.2 does not turn 8.3 into 8.2; the next task is 8.4. Counters are also lifted by numbers found in the data (an import carrying higher numbers moves the mark up), so a restore never hands out a number twice.
- **Creation order, lazily.** Objects are numbered in `async_setup_entry` — all unnumbered entries in one pass sorted by `ConfigEntry.created_at`, under a lock, so concurrent setup at boot cannot decide who is 1 and who is 2. Tasks are numbered at the top of the coordinator refresh (`_assign_task_refs`; every creation path — panel, options flow, import, template, adopt, fleet setup — ends in a refresh, so this is the one hook). Completions are numbered in `complete_maintenance` right after `task.complete()`, the choke point every completion surface passes; backdated completions get the next number (they are ids, not ranks). Copies and successors drop the number (`strip_task_runtime_state`, `strip_object_reference`).
- **Surfaces.** `object`/`objects` and the task summaries carry `ref_no`; history entries carry theirs inline. The panel formats in `helpers/reference.ts` (twin of the Python formatter), shows muted `.ref-chip`s on the object page, task page, history entries and an optional objects-table column, prints them on the booklet and the work sheet, and the global search treats a typed reference as exact: `8` / `8.3` from the loaded data, `8.3-2` through `maintenance_supporter/search` (which answers with that one completion). JSON export/import round-trips `ref_no` + `next_task_ref`; CSV deliberately does not (a sheet must not renumber).

### Time-of-day scheduling (v1.0.41)

The `schedule_time` field on `MaintenanceTask` (`HH:MM` in HA's configured TZ) is a sub-day refinement of the OVERDUE transition. Key architectural decisions:

- **`next_due` stays a `date`, not a `datetime`.** A new helper `_is_past_schedule_time()` is invoked from the `status` property only when `days_until_due == 0`. This keeps every consumer of `next_due` (calendar, sensors, websocket) untouched — no migration of downstream code required.
- **Feature-flag gating happens in the coordinator, not in the model.** The model is pure: given a `schedule_time`, it honours it. When the global flag is off, `_async_update_data()` mutates the in-memory task instance to `schedule_time = None` before calling `task.status`. Disk state is unaffected. The trade-off: enabling or disabling the feature takes effect on the next coordinator refresh (≤ 5 min), which is acceptable for maintenance scheduling.
- **Calendar renders timed events only when both the flag is on AND a value is set.** `_create_event_for_task` gates via `self._is_schedule_time_feature_enabled()` (helper that reads the global entry's options). All-day events are the default and the fallback for malformed values.
- **No `async_track_point_in_time` timers** per task — the 5-minute coordinator poll is the transition mechanism. Simpler lifecycle management, and the latency is well below any notification-interval setting anyway.
- **Kind-agnostic.** The model, the calendar and the WS layer never looked at the schedule kind — `schedule_time` refines whatever `next_due` the schedule produced. Both editors nevertheless gated the field to the interval kind until 2.77 (#168); `SCHEDULE_TIME_KINDS` (`config_flow_helpers.py`, mirrored in `task-dialog.ts`) now names the date-producing kinds — interval, `weekdays`, `nth_weekday`, `day_of_month`, `one_time` — and "every Tuesday at 19:00" is simply the native **Weekdays** kind plus a time. `manual` and `sensor_based` have no due date and never see the field; the dialog omits (not nulls) `schedule_time` for them so a no-op edit cannot wipe a stored value.

---

## Quality Scale Compliance

The per-rule self-assessment against Home Assistant's
[integration quality scale](https://developers.home-assistant.io/docs/core/integration-quality-scale/)
lives in [`quality_scale.yaml`](../custom_components/maintenance_supporter/quality_scale.yaml) —
one entry per rule, with the reason for every exemption. It follows the rule
list in core's `script/hassfest/quality_scale.py` (52 rules). All Bronze,
Silver, Gold and Platinum rules are done or exempt, which makes the
self-assessed tier **Platinum** (as a HACS custom integration the tier is
informational — hassfest does not validate the file).

The rules that are easiest to regress are tripwired:

| Rule | Guard |
|------|-------|
| exception-translations | `tests/test_exception_translations.py` — every user-facing raise carries a translation key that exists in `strings.json` with matching placeholders, and no exception string goes unused |
| entity-translations | `tests/test_i18n.py` — 23 translation files in key, placeholder and value parity with `strings.json` |
| test-coverage | CI `--cov-fail-under=98` |
| strict-typing | CI `mypy --strict` over the whole component |
| docs-supported-devices | `docs/INTEGRATIONS.md` is generated from the signature catalog and byte-compared in CI |

---

## Test Coverage

**8,633 tests** across **467 test files** with **98% code coverage** (plus a 2,879-test frontend suite in real Chromium across 322 spec files, the 34-scenario journey suite, and the live e2e scripts under `e2e/`).

### Coverage policy

Coverage is enforced in CI at **≥ 98%** (`--cov-fail-under=98`). The pytest
matrix is **Python 3.14 only** (`.github/workflows/tests.yaml`): HA 2026.7
requires ≥ 3.14.2, and a 3.13 leg silently resolved an *older* homeassistant
via pip's `python_requires` filtering and then type-checked against stale
stubs. The vendored QR library (`helpers/qrcodegen.py`, Project Nayuki, MIT)
is excluded from the metric via `[tool.coverage.run]` in `pyproject.toml`.
Genuinely-unreachable defensive branches are marked `# pragma: no cover` with a
reason. Regenerate the live per-module / per-file breakdown any time with:

```bash
docker exec ha-maint sh -c 'cd /config && python -m pytest tests/ \
  --cov=custom_components/maintenance_supporter --cov-report=term-missing'
```

---

## Extensibility

- **New trigger type**: Subclass `BaseTrigger`, implement `evaluate()` and `_handle_state_change_event()`, register in factory (`entity/triggers/__init__.py`)
- **New helper**: Add module to `helpers/`, integrate in coordinator
- **New platform**: Add entity module, register in `const.PLATFORMS`
- **New WS command**: Add handler in the appropriate `websocket/*.py` module, import and register in `websocket/__init__.py`
- **New template**: Add `ObjectTemplate` to `templates.py` and its display strings to `templates_i18n.py`
- **New integration signature**: Add an `IntegrationSignature` to the matching `helpers/signatures/<category>.py`, verify it against the integration's source per `docs/design/signature-evaluation-scheme.md`, then regenerate `docs/INTEGRATIONS.md` (`scripts/generate_integrations_doc.py`)
- **New language**: add its code to `_EXPECTED_LANGUAGES` in `tests/test_i18n.py` and follow the failing tests: `tests/test_language_coverage.py` finds every table, list and folder that names languages and holds it to that list. `CONTRIBUTING.md` (*Adding a language*) says what they ask for. The backend uses `zh-Hans`, `zh-Hant` and `pt-BR`, the frontend tables are keyed `zh`, `zh-hant` and `pt-br` (see `helpers/i18n.py::normalize_language_code`)
- **New frontend UI string**: use `py -X utf8 scripts/add_locale_key.py <key> <values.json>` — it inserts the key into **all 25** locale files at once and refuses partial or untranslated values, then rebuild (`node esbuild.mjs`). Never add a key to `en.json` by hand "to translate later": CI enforces key parity (`test_frontend_locale_key_parity`), that every statically-used `t("key")` exists (`test_frontend_t_usage_coverage`), **and** that values are actually translated — English-identical values in Latin-script languages and Latin-only values in ru/uk/zh/ja/hi fail `test_frontend_locale_value_completeness` unless the (key, language) pair is a reviewed cognate in its `_VALUE_OK` allowlist

---

## Development & Testing Infrastructure

### Docker Compose Environment

Three services in `compose.yaml`:

```
┌──────────────────────────────────────────────────────────────┐
│  ha-maint (:8125)       │  ha-maint-fresh      │  playwright │
│  HA 2026.10.4           │  (:8126)             │  v1.64.1    │
│  + libfaketime          │  HA 2026.10.4 stock  │  run-server │
│  custom_components r/w  │  read-only mounts    │  :3000      │
│  config-dev/ volume     │  profile: testing    │             │
└──────────────────────────────────────────────────────────────┘
                    ↕ ha-net (bridge) ↕
```

| Service | Purpose | Profile |
|---------|---------|---------|
| `homeassistant-dev` | Primary dev instance with faketime time manipulation | default (always runs) |
| `homeassistant-fresh` | Clean HA instance for fresh-install testing | `testing` |
| `playwright` | Browser automation for E2E tests | `testing` |

The Playwright **client and server versions must match exactly** — the image is `mcr.microsoft.com/playwright:v1.65.0-noble` and the container runs `npx playwright@1.65.0 run-server`; a mismatched `@playwright/test` in `e2e/` fails the handshake.

### Faketime (Time Manipulation)

The integration's scheduling and predictions are time-dependent. `libfaketime` allows shifting HA's perceived time without waiting.

**Build** (`Dockerfile.ha-faketime`):
1. Alpine stage compiles `libfaketime.so.1` from source
2. Copies into the HA image (pinned, currently 2026.10.4) at `/usr/local/lib/faketime/`
3. Replaces HA's s6 run script with `ha-run-faketime.sh`

**Run script** (`ha-run-faketime.sh`):
- When `FAKETIME_ENABLED=true`: sets `LD_PRELOAD` to libfaketime only
- When disabled: uses standard jemalloc allocator
- **Cannot use both** — libfaketime + jemalloc deadlock under HA's async workload

**Time offset** (`faketime.txt`):
- Read by libfaketime at runtime via `FAKETIME_TIMESTAMP_FILE`
- Format: `+0` (real time), `+7d` (7 days ahead), `-3h` (3 hours back)
- Changes take effect without restart (`FAKETIME_NO_CACHE=1`)
- `DONT_FAKE_MONOTONIC=1` prevents async event loop issues

### Environment Configuration (`.env`)

```
TZ=Europe/Berlin
HA_MAINT_PORT=8125
HA_FRESH_PORT=8126
FAKETIME_ENABLED=true
HA_TOKEN=<long-lived access token>
```

### Volume Mounts

```
./config-dev           → /config          (persistent HA config + database)
./custom_components    → /config/custom_components  (live code, r/w)
./faketime.txt         → /config/faketime.txt  (time offset, read-only)
```

Code changes in `custom_components/` are reflected immediately after `docker restart ha-maint`.

### Running Tests

**Unit tests** (via pytest inside container):
```bash
docker exec ha-maint sh -c "cd /config && python -m pytest tests/ -v"
```

**With coverage**:
```bash
docker exec ha-maint sh -c "cd /config && python -m pytest tests/ --cov=custom_components.maintenance_supporter --cov-report=term-missing -q"
```

**CI tests** (GitHub Actions):
```bash
pip install pytest pytest-homeassistant-custom-component
pytest tests/ -v
```

### Typical Development Workflow

1. Edit code in `custom_components/` or `frontend-src/`
2. If frontend changed: `npm run build` (esbuild)
3. `docker restart ha-maint`
4. Browser: `http://localhost:8125` (Ctrl+Shift+F5 for cache bust)
5. To test time-dependent features: edit `faketime.txt` (e.g., `+7d`)
6. Run tests: `docker exec ha-maint sh -c "cd /config && python -m pytest tests/ -v"`

### Demo Data Setup

**`scripts/setup_demo.py`** — Creates 9 maintenance objects (18 tasks) via HA's REST Config Flow API, covering five trigger types (all but the due date) and 3 schedule types. Also configures global options (panel, advanced features, budget).

| # | Object | Manufacturer / Model | Tasks | Trigger Types | Key Entities |
|---|--------|---------------------|-------|---------------|--------------|
| 1 | HVAC System | Daikin FTXM35R | Filter Replacement | threshold (< 60%) | `input_number.hvac_filter_airflow` |
| 2 | Family Car | VW Golf VIII | Oil Change, Tire Rotation | counter (15k km delta), time-based | `input_number.car_odometer` |
| 3 | Washing Machine | Bosch WAX32M92 | Drum Cleaning | state_change (50 on→off) | `input_boolean.washing_machine_running` |
| 4 | Water Softener | BWT Perla Silk M | Refill Salt | threshold (< 20%) | `input_number.water_softener_salt_level` |
| 5 | Workshop Compressor | Atlas Copco GA5 | Oil Change, Air Filter | runtime (500h), time-based | `input_boolean.workshop_compressor` |
| 6 | Water Filter System | BWT AQA Life S | Cartridge Replacement | compound OR (threshold + counter) | `input_number.water_filter_flow_rate`, `water_filter_total_liters` |
| 7 | Swimming Pool | — | pH Test, Water Treatment | manual, time-based (7d) | — |
| 8 | 3D Printer | Prusa MK4S | Nozzle Replacement, Lubrication | counter (500h abs), time-based | `input_number.printer_print_hours` |
| 9 | Electric Car | Tesla Model 3 | 6 tasks (tire pressure, brake pads, cabin filter, wipers, battery, charging) | multi-entity threshold (4 tire sensors, any-logic), threshold, time-based, runtime | `input_number.ev_tire_pressure_*`, `ev_brake_pad_thickness`, `ev_battery_soh`, `input_boolean.ev_charging` |

Usage: `python scripts/setup_demo.py` (requires HA running with valid token)

**`scripts/seed_new_features.mjs`** — Companion Node-WS seeder for the features
the config-flow API can't express: spare parts (a stocked consumable wired to a
consuming task, a part already at its reorder threshold so an open "Buy …"
reminder exists out of the box, and a catalog-only part) plus the 2.22
scheduling extras (seasonal window, finite series, a postponed occurrence).
Wired into `init-dev.sh` after `setup_demo.py`; idempotent by object name.

Usage: `node scripts/seed_new_features.mjs` (HA_TOKEN env or docker/.env; HA_URL overrides the default :8125)

**`scripts/seed_history.py`** — Injects realistic historical maintenance data into Store files:

- 70 history entries across all 9 objects (~12 months of data, 69 completed + 1 skipped)
- Costs totaling ~€1,180, durations 5–45 min, feedback values
- Includes `completed`, `skipped`, and `triggered` entry types
- Sets `last_performed` dates for time-based schedule calculation

Must run after `setup_demo.py` with HA running (reads Store files from container):

**`scripts/seed_recorder.py`** — Populates the HA recorder SQLite database with 13 months of hourly statistics data for all test entities. This provides smooth, continuous sparkline charts in the frontend.

- 9,480 hourly statistics rows per numeric entity (395 days × 24h)
- Realistic data generators: degrading sensors (airflow, salt level), monotonic counters (odometer, print hours), seasonal patterns (temperature, humidity), sawtooth refills
- Reset events aligned with `seed_history.py` maintenance dates (same day offsets)
- Boolean entity state histories (washing machine cycles, compressor on/off, charging sessions)
- Maintenance sensor state histories matching Store history entries
- Auto-updates `config-dev/configuration.yaml` initial values to match the last generated value per entity, preventing sparkline discontinuities on HA restart
- Deterministic output via `random.seed(42)`

Must run after `seed_history.py` with HA **stopped** (writes directly to SQLite):

```bash
python scripts/setup_demo.py          # HA running
python scripts/seed_history.py         # HA running (restart needed after)
docker compose stop homeassistant-dev  # Stop HA
python scripts/seed_recorder.py        # Seeds DB + updates configuration.yaml
docker compose up -d homeassistant-dev # Start with seeded data
```

All three scripts are orchestrated by `scripts/init-dev.sh` which handles the full lifecycle automatically.

### Test Entity Reference

The `docker/config-dev/configuration.yaml` defines test entities grouped by trigger type:

**Threshold triggers** (`input_number`):

| Entity | Purpose | Initial | Unit |
|--------|---------|---------|------|
| `hvac_filter_airflow` | HVAC filter degradation | 72 | % |
| `water_softener_salt_level` | Salt level monitoring | 55 | % |
| `pool_ph_level` | Pool water quality | 7.4 | pH |
| `freezer_temperature` | Freezer monitoring | -20 | °C |
| `solar_panel_output` | Solar efficiency | 92 | % |
| `ev_tire_pressure_fl/fr/rl/rr` | Multi-entity tire pressure (4 sensors) | 2.3–2.5 | bar |
| `ev_brake_pad_thickness` | Brake wear | 8.2 | mm |
| `ev_battery_soh` | Battery state of health | 95.5 | % |

**Counter triggers** (`input_number`):

| Entity | Purpose | Initial | Unit |
|--------|---------|---------|------|
| `car_odometer` | Oil change by mileage | 55700 | km |
| `printer_print_hours` | Nozzle wear tracking | 1800 | h |
| `generator_run_cycles` | Generator maintenance | 1250 | cycles |
| `water_filter_total_liters` | Filter capacity | 16500 | L |
| `ev_odometer` | EV mileage tracking | 33000 | km |
| `hvac_energy_kwh` | Energy consumption | 1250 | kWh |

**State change / runtime triggers** (`input_boolean`):

| Entity | Purpose |
|--------|---------|
| `washing_machine_running` | Wash cycle counting (state_change) |
| `dishwasher_running` | Dishwasher cycles |
| `workshop_compressor` | Compressor runtime tracking |
| `server_rack_fan` | Server fan runtime |
| `garage_door_motor` | Door cycle counting |
| `heat_pump_active` | Heat pump runtime |
| `pool_pump_active` | Pool pump runtime |
| `ev_charging` | EV charging cycle log (runtime) |

**Compound trigger** (`input_number`):

| Entity | Purpose | Initial | Unit |
|--------|---------|---------|------|
| `water_filter_flow_rate` | Flow rate threshold condition | 3.5 | L/min |
| `water_filter_total_liters` | Volume counter condition | 16500 | L |

**Environmental correlation** (`input_number`):

| Entity | Purpose | Initial | Unit |
|--------|---------|---------|------|
| `outdoor_temperature` | Outdoor temp | 12 | °C |
| `outdoor_humidity` | Outdoor humidity | 55 | % |
| `indoor_temperature` | Indoor temp | 22 | °C |
| `indoor_humidity` | Indoor humidity | 45 | % |

**Template sensors**:

| Entity | Purpose |
|--------|---------|
| `sensor.hvac_efficiency` | Derived from airflow + temperature delta |
| `sensor.compressor_load` | Derived from energy consumption |
| `binary_sensor.water_filter_alert` | Flow rate < 2.0 L/min alert |

### Screenshot Capture

The documentation imagery is **scripted and committed**. The current tooling is the `e2e/shots-*.mjs` family, driven by the dockerised Playwright server against a throwaway HA instance (`ha-shots`, port 8131) rather than the dev instance — so a run never depends on whatever state `ha-maint` happens to be in.

- `e2e/shots-demo.mjs` is the main entry: it onboards a fresh HA, adds the integration, seeds a realistic English demo dataset (mixed statuses, rich history with costs, priorities, labels, checklists, warranties, calendar kinds, sensor triggers with 30 days of imported statistics, two demo users with a rotation, an uploaded PDF manual), switches to the dark theme, and captures the desktop + mobile documentation set into `docs/images/` (44 captures; `docs/images/` currently holds 94 PNGs across all scripts, plus 21 GIFs in `docs/images/gifs/`).
- `e2e/demo-history.mjs` runs before it, on the wiped `ha-shots` config: a throwaway container with libfaketime, its clock five weeks back and running 2880 times faster, where `docker/demo_history_fixture` writes the demo's sensors along the curves the pictures show (the template sensors, the battery fleet's states, the pool pump going on and off, the robots wearing down). The recorder then holds real single states, as a real home would, and not only the imported hourly statistics; the curves end at the seeded values, and the container stops half a fake day before its clock would reach the real one. `ha-shots` itself runs without the fake clock (it broke the login there).
- Focused companions refresh single areas without a full reseed: `shots-adopt-problem.mjs`, `shots-schedule-preview.mjs`, `shots-trigger-hint.mjs`, `shots-mobile-dashboard.mjs`, `shots-docs-under-tasks.mjs`, `shots-ux-viewports.mjs`, `shots-theme-qa.mjs`, … Some of them (`shots-2-98.mjs`, `shots-2-99.mjs`, `shots-groups-mobile.mjs`, `shots-2-108.mjs`) add what their pictures need before the browser opens and remove it afterwards, so the demo stays as `shots-demo.mjs` seeded it; `e2e/demo-sub-objects.mjs` lends the sub-objects and the washer fluid to `shots-2-108.mjs` and to the sub-objects clip.
- `e2e/gifs-demo.mjs` records the animated GIFs used in the README and FEATURES docs.
- Two demo integrations stand in for catalogued ones, mounted into `ha-shots` only and never shipped: `docker/demo_roborock_fixture` (two robots keyed like core Roborock, for Suggested setups and the counter resets) and `docker/demo_plant_fixture` (two Plant Monitor plants, one reporting a problem, for the plant setups picture). A third, `docker/demo_history_fixture`, is mounted into the history container only. Their mount points under `custom_components/` are gitignored.

The older standalone script still exists and captures 17 screenshots against the dev instance:

```bash
cd docker
docker compose --profile testing up -d   # Start Playwright server
cd ../custom_components/maintenance_supporter/frontend-src
node capture-readme-screenshots.mjs      # Outputs to docs/images/
```

It requires demo data to be set up first and covers dashboard, object detail, task detail, history, dialogs, config, Lovelace card, calendar, entity attributes, and mobile views.
