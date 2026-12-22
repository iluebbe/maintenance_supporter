"""Sensor platform for the Maintenance Supporter integration."""

from __future__ import annotations

import logging
from datetime import date, datetime, time
from typing import TYPE_CHECKING, Any, cast

from homeassistant.components.sensor import (
    ENTITY_ID_FORMAT,
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.const import EntityCategory, UnitOfInformation, UnitOfTime
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import async_generate_entity_id
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .const import (
    CONF_OBJECT,
    CONF_PARTS,
    CONF_TASKS,
    DEFAULT_ENTITY_LOGIC,
    DEFAULT_TASK_PRIORITY,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    SIGNAL_BATTERY_FLEET_CHANGED,
    SIGNAL_DOCUMENTS_UPDATED,
    SIGNAL_TASK_RESET,
    MaintenanceStatus,
    task_unique_id,
)
from .coordinator import MaintenanceCoordinator
from .entity.area_cost import AreaCostSensorManager
from .entity.entity_base import MaintenanceEntity
from .entity.id_change import entity_id_changed
from .entity.summary_coordinator import MaintenanceSummaryCoordinator
from .entity.triggers import BaseTrigger, create_triggers, normalize_entity_ids
from .helpers.aggregate import object_slug as aggregate_object_slug
from .helpers.aggregate import part_stock_unique_id, store_of
from .helpers.assignees import task_people_attributes
from .helpers.coordinator_data import has_coordinator_data
from .helpers.dates import parse_hhmm
from .helpers.global_options import is_schedule_time_enabled
from .helpers.parts import is_part_low
from .helpers.pause import is_task_inert
from .helpers.phases import current_phase_summary
from .helpers.reading_slots import last_reading_attributes
from .helpers.schedule import read_legacy_fields
from .helpers.shared_parts import live_parts
from .helpers.status import compute_live_status
from .models.task_result import TaskResult
from .parts_runtime import SIGNAL_PARTS_UPDATED

# (metric key in compute_status_counts, mdi icon) for the global summary sensors
SUMMARY_METRICS: list[tuple[str, str]] = [
    ("overdue", "mdi:alert-circle"),
    ("due_soon", "mdi:clock-alert-outline"),
    ("triggered", "mdi:flash"),
    ("needs_attention", "mdi:wrench-clock"),
    ("ok", "mdi:check-circle"),
    ("total_tasks", "mdi:format-list-checks"),
]

if TYPE_CHECKING:
    from .helpers.battery_fleet import BatteryOverview
    from .helpers.documents import DocumentStore
    from .models.runtime_data import MaintenanceSupporterConfigEntry

_LOGGER = logging.getLogger(__name__)


PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: MaintenanceSupporterConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up sensor entities for a maintenance object."""
    # Global entry: expose the aggregate summary sensors instead of per-task ones.
    if entry.unique_id == GLOBAL_UNIQUE_ID:
        runtime_data = entry.runtime_data
        summary = runtime_data.summary_coordinator if runtime_data else None
        entities: list[SensorEntity] = []
        if summary is not None:
            entities.extend(MaintenanceSummarySensor(summary, key, icon) for key, icon in SUMMARY_METRICS)
        # One global storage sensor (total blob bytes = real backup cost).
        doc_store = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
        entities.append(DocumentStorageSensor(hass, doc_store))
        # Spare parts: how many parts across all objects need reordering.
        entities.append(PartsToReorderSensor(hass))
        # Battery fleet: how many batteries (across all Battery Notes devices)
        # need replacing now — the aggregate that backs the single fleet task.
        entities.append(BatteryFleetLowSensor(hass))
        async_add_entities(entities)
        # #191: maintenance cost per Home Assistant area (added as areas
        # appear) — they follow the summary coordinator's refreshes.
        if summary is not None:
            manager = AreaCostSensorManager(hass, entry.entry_id, async_add_entities)
            entry.async_on_unload(manager.async_start(summary))
        return

    runtime_data = entry.runtime_data
    if runtime_data is None or runtime_data.coordinator is None:
        _LOGGER.error("No coordinator found for entry %s", entry.entry_id)
        return

    coordinator = runtime_data.coordinator
    tasks = entry.data.get(CONF_TASKS, {})

    entities = [MaintenanceSensor(coordinator, task_id) for task_id in tasks]
    # Companion timestamp sensor per task (disabled by default): the raw
    # next-due instant for tile/entities cards with the relative time-format
    # display options ("in 2 days"), template automations, etc.
    entities.extend(MaintenanceNextDueSensor(coordinator, task_id) for task_id in tasks)
    # Numeric countdown companion per task (disabled by default): plain
    # days-until-due number for gauge/progress-bar cards, which cannot read
    # the status sensor's attribute.
    entities.extend(MaintenanceDaysUntilDueSensor(coordinator, task_id) for task_id in tasks)
    # Spare parts: one stock sensor per part on the object device (catalog-only
    # parts without a tracked count read unavailable).
    entities.extend(PartStockSensor(coordinator, part_id) for part_id in entry.data.get(CONF_PARTS) or {})

    async_add_entities(entities)
    _LOGGER.debug(
        "Added %d sensor entities for %s",
        len(entities),
        entry.title,
    )


class MaintenanceSensor(MaintenanceEntity, SensorEntity):
    """Sensor entity representing a single maintenance task."""

    _attr_translation_key = "maintenance_task"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = [
        MaintenanceStatus.OK,
        MaintenanceStatus.DUE_SOON,
        MaintenanceStatus.OVERDUE,
        MaintenanceStatus.TRIGGERED,
        MaintenanceStatus.ARCHIVED,
        MaintenanceStatus.PAUSED,
    ]

    def __init__(
        self,
        coordinator: MaintenanceCoordinator,
        task_id: str,
    ) -> None:
        """Initialize the maintenance sensor."""
        super().__init__(coordinator, task_id)

        obj_data = coordinator.entry.data.get(CONF_OBJECT, {})
        task_data = coordinator.entry.data.get(CONF_TASKS, {}).get(task_id, {})

        object_slug = aggregate_object_slug(obj_data)
        self._attr_unique_id = task_unique_id(object_slug, task_id)

        # Use custom entity_slug as the friendly name if provided
        entity_slug = task_data.get("entity_slug")
        if entity_slug:
            self._attr_name = entity_slug
        self._attr_translation_placeholders = {"task_name": task_data.get("name", "")}

        # Instance-level mutable state (class attrs are just defaults)
        self._triggers: list[BaseTrigger] = []
        self._trigger_states: dict[str, bool] = {}
        self._trigger_values: dict[str, Any] = {}

    @property
    def _trigger(self) -> BaseTrigger | None:
        """Backwards-compatible access to the first trigger (or None)."""
        return self._triggers[0] if self._triggers else None

    @property
    def native_value(self) -> str | None:
        """Return the current status of the task."""
        result = self._task_result
        if result is None:
            return None
        return str(result.status)

    @property
    def icon(self) -> str | None:
        """Return custom icon if configured, else fall back to icons.json."""
        task = self._task_data
        if task:
            custom: str | None = task.get("custom_icon")
            if custom:
                return custom
        return None

    @property
    def available(self) -> bool:
        """Return True if entity is available.

        The sensor stays available even when the trigger entity is
        unavailable or missing.  Trigger health is exposed as the
        ``trigger_entity_state`` attribute instead of making the whole
        maintenance sensor disappear from dashboards.
        """
        return super().available

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return extended attributes for the sensor.

        Only stable attributes are exposed here to avoid excessive recorder
        writes.  Fast-changing trigger values (current_value,
        accumulated_hours, change_count, etc.) are served via the WebSocket
        ``subscribe`` endpoint instead.
        """
        result = self._task_result
        if result is None:
            return {}
        task = result.task

        sched = read_legacy_fields(task)
        attrs: dict[str, Any] = {
            "maintenance_type": task.get("type"),
            "schedule_type": sched["schedule_type"],
            "interval_days": sched["interval_days"],
            "interval_unit": sched["interval_unit"],
            "interval_anchor": sched["interval_anchor"],
            "due_date": sched["due_date"],
            "warning_days": task.get("warning_days"),
            "last_performed": task.get("last_performed"),
            "next_due": result.next_due,
            "days_until_due": result.days_until_due,
            "parent_object": self._object_data.get("name"),
            "times_performed": result.times_performed,
            "total_cost": result.total_cost,
            "average_duration": result.average_duration,
            # notes + documentation_url are user-entered reference data (a short
            # note and a manual link), exposed here so dashboards/templates can
            # read them via state_attr(...). They are not secrets and are also
            # served via the WS object read. (v2.8.3 briefly removed these for
            # data-minimisation; restored in v2.8.4 — the manual link in
            # particular is exactly what belongs on the entity.)
            "notes": task.get("notes"),
            "documentation_url": task.get("documentation_url"),
            # #134: the priority level, so automations can route on it
            # (state_attr(..., 'priority') == 'high'). Always present — tasks
            # without an explicit value are "normal", the model default.
            "priority": task.get("priority") or DEFAULT_TASK_PRIORITY,
            # D#316: the task's labels, so a template can pick tasks by one
            # ('vacuum' in state_attr(..., 'labels')). Always a list.
            "labels": [label for label in (task.get("labels") or []) if isinstance(label, str)],
            # #210 / #232: who it is for, the same fields list_tasks rows
            # carry, so an automation or a dashboard template can pick one
            # person's tasks (responsible, shared with, and who it is meant
            # for: the responsible person, else everyone it is shared with).
            **task_people_attributes(self.hass, task),
        }

        # Recorded readings (#83 / #161 phase 2): the newest completion's
        # value(s) — stable between completions, so templates can read a
        # meter without parsing history. Only present once a value exists.
        attrs.update(last_reading_attributes(task.get("history")))

        # #189: the calendar events behind the next due date ("Residual
        # waste", "Paper") — stable until the next occurrence, only present
        # for a calendar-driven task that has them.
        if titles := result.next_event_titles:
            attrs["next_event_titles"] = list(titles)

        # Task phases (#139): which cycle step is due — stable (changes once
        # per completion), so it belongs on the entity for automations
        # ("announce 'replace blades' only when THAT phase comes up").
        phase = current_phase_summary(task)
        if phase is not None:
            attrs["current_phase"] = phase["name"]
            attrs["current_phase_id"] = phase["id"]
            attrs["phase_index"] = phase["index"] + 1
            attrs["phase_count"] = phase["count"]

        # Trigger attributes (static config only — no fast-changing values)
        trigger_config = task.get("trigger_config")
        if trigger_config:
            ttype = trigger_config.get("type")
            attrs["trigger_type"] = ttype
            attrs["trigger_active"] = result.trigger_active
            if trigger_config.get("trigger_combinator") == "all":
                attrs["trigger_combinator"] = "all"

            if ttype == "threshold":
                attrs["trigger_above"] = trigger_config.get("trigger_above")
                attrs["trigger_below"] = trigger_config.get("trigger_below")
                attrs["trigger_equals"] = trigger_config.get("trigger_equals")
                attrs["trigger_not_equals"] = trigger_config.get("trigger_not_equals")
                attrs["trigger_for_minutes"] = trigger_config.get("trigger_for_minutes")
            elif ttype == "counter":
                attrs["trigger_target_value"] = trigger_config.get("trigger_target_value")
                attrs["trigger_delta_mode"] = trigger_config.get("trigger_delta_mode")
            elif ttype == "state_change":
                attrs["trigger_from_state"] = trigger_config.get("trigger_from_state")
                attrs["trigger_to_state"] = trigger_config.get("trigger_to_state")
                attrs["trigger_target_changes"] = trigger_config.get("trigger_target_changes")
            elif ttype == "runtime":
                attrs["trigger_runtime_hours"] = trigger_config.get("trigger_runtime_hours")
            elif ttype == "due_date":
                attrs["trigger_days_before"] = trigger_config.get("trigger_days_before", 0)
            elif ttype == "idle":
                attrs["trigger_idle_days"] = trigger_config.get("trigger_idle_days")
            elif ttype == "template":
                # The template itself stays out of the attributes (it is the
                # user's text, and the recorder would keep every edit).
                attrs["trigger_problem"] = result.trigger_problem
            elif ttype == "compound":
                attrs["compound_logic"] = trigger_config.get("compound_logic") or "AND"
                conditions = trigger_config.get("conditions", [])
                attrs["compound_conditions_count"] = len(conditions)

        # Adaptive scheduling attributes
        if result.suggested_interval is not None:
            attrs["suggested_interval"] = result.suggested_interval
            attrs["interval_confidence"] = result.interval_confidence
        adaptive_cfg = task.get("adaptive_config")
        if adaptive_cfg:
            attrs["adaptive_scheduling_enabled"] = adaptive_cfg.get("enabled", False)

        # Seasonal scheduling attributes
        analysis = result.interval_analysis
        if analysis and analysis.get("seasonal_factor") is not None:
            attrs["seasonal_factor"] = analysis["seasonal_factor"]
            attrs["seasonal_reason"] = analysis.get("seasonal_reason")

        # Weibull advanced statistics
        beta = analysis.get("weibull_beta") if analysis else None
        if analysis and beta is not None:
            attrs["weibull_beta"] = beta
            attrs["weibull_eta"] = analysis.get("weibull_eta")
            attrs["weibull_r_squared"] = analysis.get("weibull_r_squared")
            if beta < 0.8:
                attrs["weibull_beta_interpretation"] = "early_failures"
            elif beta <= 1.2:
                attrs["weibull_beta_interpretation"] = "random_failures"
            elif beta <= 3.5:
                attrs["weibull_beta_interpretation"] = "wear_out"
            else:
                attrs["weibull_beta_interpretation"] = "highly_predictable"
        if analysis and analysis.get("confidence_interval_low") is not None:
            attrs["confidence_interval_low"] = analysis["confidence_interval_low"]
            attrs["confidence_interval_high"] = analysis.get("confidence_interval_high")

        return attrs

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_added_to_hass(self) -> None:
        """When entity is added to hass, set up triggers if configured."""
        await super().async_added_to_hass()

        # Listen for task reset signals (completion/skip/reset) —
        # registered for ALL tasks (not just trigger-based) so that
        # status updates propagate immediately to the UI.
        signal = SIGNAL_TASK_RESET.format(entry_id=self.coordinator.entry.entry_id, task_id=self._task_id)
        self.async_on_remove(async_dispatcher_connect(self.hass, signal, self._handle_task_reset))
        # A changed sensor rule is rebuilt here, without reloading the object.
        self.async_on_remove(self.coordinator.register_trigger_host(self._task_id, self))

        await self._async_setup_triggers()

    async def async_rebuild_triggers(self) -> None:
        """Tear the triggers down and set them up from the stored rule (an
        edit changed it): the latch of the old rule goes, the new one reads
        its sensors afresh."""
        for trigger in self._triggers:
            await trigger.async_teardown()
        self._triggers = []
        self._trigger_states = {}
        self._trigger_values = {}
        self.coordinator.note_live_trigger_state(self._task_id, False, None)
        result = self._task_result
        if result is not None:
            result.trigger_active = False
            result.trigger_current_value = None
            result.status = compute_live_status(result)
        await self._async_setup_triggers()

    def settle_triggers(self) -> None:
        """Let a compound waiting for late condition entities settle (the
        coordinator asks while it keeps the latch on record for it)."""
        for trigger in self._triggers:
            settle = getattr(trigger, "settle", None)
            if callable(settle):
                settle()

    def end_by_trigger(self) -> bool:
        """Have a template trigger that still holds the task render again,
        right after the refresh that found it false (the coordinator asks);
        False when none does."""
        looks = [getattr(trigger, "look_if_holding", None) for trigger in self._triggers]
        return any([look() for look in looks if callable(look)])

    async def _async_setup_triggers(self) -> None:
        """The task's triggers from its rule, unless the task is inert."""
        # Use merged data (static config + Store runtime) so that persisted
        # trigger state (_trigger_state) survives HA restarts.
        task_data = self.coordinator.merged_task(self._task_id) or {}
        trigger_config = task_data.get("trigger_config")

        # An inert task — archived (v2.10.0), disabled, or its object
        # seasonally paused (v2.20, N3) — keeps the status listener above (so
        # unarchive repaints immediately) but never wires up its triggers:
        # every lifecycle change reloads the entry, which wires them again.
        # A DISABLED task used to be wired, and a sensor crossing its limit
        # wrote a TRIGGERED history entry and fired the activation event for
        # a task that reads OK (bug audit 2026-09-26).
        if is_task_inert(task_data, self.coordinator.entry.data.get(CONF_OBJECT, {})):
            return

        if not trigger_config:
            return

        # Compound triggers have entity_ids inside conditions, not at top
        # level, and a template rule has none at all.
        own_entities = trigger_config.get("type") not in ("compound", "template")
        entity_ids = normalize_entity_ids(trigger_config)
        if not entity_ids and own_entities:
            return

        try:
            self._triggers = create_triggers(
                hass=self.hass,
                entity=self,
                # The trigger engine works on (and seeds _trigger_state into)
                # the untyped dict.
                trigger_config=cast("dict[str, Any]", trigger_config),
            )
            # Pre-seed the aggregation map with False for EVERY entity — the
            # same H1 fix compound.py already carries: the map used to start
            # empty and fill only on a trigger's first TRANSITION, so with
            # entity_logic "all" the very first entity to trigger made
            # all({one: True}) pass and falsely activated the task while the
            # sibling sensors were still fine (bug audit 2026-08-22). Setup
            # below overwrites entries for entities that restore triggered.
            self._seed_trigger_states()
            for trigger in self._triggers:
                await trigger.async_setup()
            _LOGGER.debug(
                "Trigger setup for %s monitoring %s",
                self.entity_id,
                entity_ids if own_entities else f"[{trigger_config.get('type')}]",
            )
        except (HomeAssistantError, ValueError, TypeError, KeyError):
            _LOGGER.exception("Failed to set up triggers for %s", self.entity_id)

    async def async_will_remove_from_hass(self) -> None:
        """When entity is removed, clean up triggers."""
        for trigger in self._triggers:
            await trigger.async_teardown()
        self._triggers = []
        self._trigger_states = {}
        self._trigger_values = {}
        await super().async_will_remove_from_hass()

    def _seed_trigger_states(self) -> None:
        """Every entity of a multi-entity trigger starts at False, so
        ``entity_logic == "all"`` quantifies over ALL of them (single-entity
        triggers use the direct assignment and need no map)."""
        self._trigger_states = {t.entity_id: False for t in self._triggers} if len(self._triggers) > 1 else {}

    @callback
    def _handle_task_reset(self) -> None:
        """Reset all trigger instances after task completion/skip/reset."""
        for trigger in self._triggers:
            trigger.reset()
        # Re-seed, not clear: an empty map let the FIRST entity crossing its
        # limit after a completion satisfy all({one: True}) — the "all" task
        # re-triggered (history entry + event) while its sibling sensors were
        # fine (bug audit 2026-09-26, SCH-5).
        self._seed_trigger_states()
        self._trigger_values = {}

        # Tell the coordinator too: a refresh already under way restored the
        # old latch before this reset and would publish it (bug audit
        # 2026-09-27, see MaintenanceCoordinator.note_live_trigger_state).
        self.coordinator.note_live_trigger_state(self._task_id, False, None)
        result = self._task_result
        if result is not None:
            result.trigger_active = False
            result.trigger_current_value = None
            result.status = compute_live_status(result)
            self.async_write_ha_state()

    @callback
    def async_update_trigger_state(
        self,
        is_triggered: bool,
        current_value: float | None = None,
        trigger_entity_id: str | None = None,
    ) -> bool:
        """Update trigger state from trigger callback.

        For multi-entity triggers, aggregates per-entity states using the
        configured entity_logic ("any" or "all").

        Returns True when the TASK-level trigger state went from active to
        inactive — the recovery an ``auto_complete_on_recovery`` task may
        complete on. One entity of several recovering is not that: with
        "any" a sibling still holds the task, with "all" the task may never
        have been triggered (bug audit 2026-09-26, SCH-5).
        """
        if not has_coordinator_data(self.coordinator):
            # No read model yet: nothing to aggregate against — a deactivation
            # keeps the historical per-entity meaning.
            return not is_triggered

        # A task the last refresh did not publish (added since) aggregates
        # into a stand-in; its state lands with the next refresh.
        result = self._task_result or TaskResult(task={})
        prev_active = result.trigger_active

        # Aggregate trigger states
        if len(self._triggers) > 1:
            trigger_config = self.coordinator.entry.data.get(CONF_TASKS, {}).get(self._task_id, {}).get("trigger_config", {})
            entity_logic = trigger_config.get("entity_logic", DEFAULT_ENTITY_LOGIC)
            was_aggregated = self._aggregate(entity_logic)
            # Track per-entity state
            if trigger_entity_id is not None:
                self._trigger_states[trigger_entity_id] = is_triggered
                if current_value is not None:
                    self._trigger_values[trigger_entity_id] = current_value
            aggregated = self._aggregate(entity_logic)
            result.trigger_active = aggregated
            episode_closed = was_aggregated and not aggregated
        else:
            # Single trigger: direct assignment. It only reports False when
            # it was latched (a deactivation, or a persisted latch the live
            # state no longer supports).
            if trigger_entity_id is not None:
                self._trigger_states[trigger_entity_id] = is_triggered
                if current_value is not None:
                    self._trigger_values[trigger_entity_id] = current_value
            result.trigger_active = is_triggered
            episode_closed = not is_triggered

        if current_value is not None:
            result.trigger_current_value = current_value

        # The coordinator keeps the live latch (a refresh under way must not
        # publish the state it restored before this flip — bug audit
        # 2026-09-27) and the end of the trigger episode: without a record of
        # the recovery, a NEW episode that began while Home Assistant was
        # down read as the old one and was only repainted on the next start
        # (R SCH-10).
        self.coordinator.note_live_trigger_state(self._task_id, result.trigger_active, result.trigger_current_value)
        if episode_closed:
            self.coordinator.note_trigger_cleared(self._task_id)

        # Recompute the status immediately so native_value reflects the change
        old_status = result.status
        new_status = compute_live_status(result)
        result.status = new_status

        # Only write HA state when the status — or the latched trigger flag —
        # actually changes, to avoid recorder writes on every value update.
        # With trigger_combinator="all" a latched trigger no longer implies a
        # status change (the interval leg may still be pending), but the
        # trigger_active attribute must repaint regardless.
        if new_status != old_status or result.trigger_active != prev_active:
            self.async_write_ha_state()
        return prev_active and not result.trigger_active

    @callback
    def async_note_trigger_problem(self, problem: str | None) -> None:
        """A template rule gives no answer, and why (None: it answers again).
        Shown at once, like the status the trigger sets; the coordinator's
        next refresh renders the template itself and carries its own."""
        result = self._task_result
        if result is None or result.trigger_problem == problem:
            return
        result.trigger_problem = problem
        self.async_write_ha_state()

    def _aggregate(self, entity_logic: str, states: dict[str, bool] | None = None) -> bool:
        """The task-level latch of a multi-entity trigger ("all" / "any")."""
        states = self._trigger_states if states is None else states
        if entity_logic == "all":
            return bool(states) and all(states.values())
        return any(states.values())

    def flips_task_trigger(self, trigger_entity_id: str, is_triggered: bool) -> bool | None:
        """Whether this entity's new state changes the TASK's trigger state,
        asked before :meth:`async_update_trigger_state` applies it. None
        when the task watches one entity (its state is the task's) or there
        is no read model yet.

        Bug audit 2026-10-17 (T-2): every entity of a multi-entity trigger
        announced its own flip as the task's, so an "all" task wrote a
        TRIGGERED history entry and fired the activation event when ONE of
        its sensors crossed, and "any" wrote one more for every further
        sensor."""
        if len(self._triggers) <= 1 or not has_coordinator_data(self.coordinator):
            return None
        trigger_config = self.coordinator.entry.data.get(CONF_TASKS, {}).get(self._task_id, {}).get("trigger_config", {})
        entity_logic = trigger_config.get("entity_logic", DEFAULT_ENTITY_LOGIC)
        after = {**self._trigger_states, trigger_entity_id: is_triggered}
        return self._aggregate(entity_logic) != self._aggregate(entity_logic, after)


class MaintenanceNextDueSensor(MaintenanceEntity, SensorEntity):
    """Timestamp sensor for a task's next due instant.

    Companion to the per-task status sensor, `disabled by default
    <https://developers.home-assistant.io/docs/core/entity/#registry-properties>`_
    so the extra entity costs nothing unless the user wants it. Once enabled
    it powers HA's relative time-format display options ("in 2 days") on
    tile/entities cards and plain timestamp automations.

    The instant is the task's next-due date at local midnight — or at the
    task's ``schedule_time`` when the time-of-day feature is enabled,
    mirroring the calendar entity's timed events.
    """

    _attr_translation_key = "next_due"
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_entity_registry_enabled_default = False

    def __init__(
        self,
        coordinator: MaintenanceCoordinator,
        task_id: str,
    ) -> None:
        """Initialize the next-due sensor."""
        super().__init__(coordinator, task_id)
        obj_data = coordinator.entry.data.get(CONF_OBJECT, {})
        task_data = coordinator.entry.data.get(CONF_TASKS, {}).get(task_id, {})
        object_slug = aggregate_object_slug(obj_data)
        self._attr_unique_id = task_unique_id(object_slug, task_id, "next_due")
        self._attr_translation_placeholders = {"task_name": task_data.get("name", "")}

    @property
    def native_value(self) -> datetime | None:
        """The next due instant, or None (manual / archived / done tasks)."""
        result = self._task_result
        if result is None:
            return None
        if result.status == MaintenanceStatus.ARCHIVED:
            return None
        task = result.task
        raw = result.next_due
        if not raw:
            return None
        try:
            due = date.fromisoformat(raw)
        except (ValueError, TypeError):
            return None

        at = time(0, 0)
        schedule_time = task.get("schedule_time")
        if schedule_time and self._schedule_time_enabled():
            # "HH:MM" and "HH:MM:SS" alike; malformed -> midnight, like the calendar.
            at = parse_hhmm(schedule_time) or at
        return datetime.combine(due, at, tzinfo=dt_util.DEFAULT_TIME_ZONE)

    def _schedule_time_enabled(self) -> bool:
        """Global advanced flag — same source as the calendar entity."""
        return is_schedule_time_enabled(self.coordinator.hass)


class MaintenanceDaysUntilDueSensor(MaintenanceEntity, SensorEntity):
    """Numeric days-until-due countdown for a task.

    Companion to the per-task status sensor, disabled by default like the
    next-due timestamp twin — always-on would double the entity count for
    large setups. Once enabled its STATE is the plain number of days until
    the task is due (negative once overdue), which is what gauge and
    progress-bar cards need; the status sensor only carries this as an
    attribute. Manual, archived and trigger-only tasks read unknown.

    Its entity_id is pinned language-independently (same reasoning as the
    global summary sensors): with ``has_entity_name`` the slug would
    otherwise derive from the TRANSLATED entity name, so a German install
    would get ``..._tage_bis_faellig`` and the documented gauge recipe would
    only work in English. The friendly name stays localized.
    """

    _attr_translation_key = "days_until_due"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfTime.DAYS
    _attr_suggested_display_precision = 0
    _attr_icon = "mdi:calendar-clock"
    _attr_entity_registry_enabled_default = False

    def __init__(
        self,
        coordinator: MaintenanceCoordinator,
        task_id: str,
    ) -> None:
        """Initialize the days-until-due sensor."""
        super().__init__(coordinator, task_id)
        obj_data = coordinator.entry.data.get(CONF_OBJECT, {})
        task_data = coordinator.entry.data.get(CONF_TASKS, {}).get(task_id, {})
        object_slug = aggregate_object_slug(obj_data)
        self._attr_unique_id = task_unique_id(object_slug, task_id, "days_until_due")
        self._attr_translation_placeholders = {"task_name": task_data.get("name", "")}
        # The id base stays English in every language (the documented gauge
        # recipe) while HA puts the area and the object in front exactly as it
        # does for the task's other entities. A pinned entity_id skipped that
        # prefix: on an object created in an area the countdown alone read
        # sensor.<object>_<task>_days_until_due beside
        # sensor.<area>_<object>_<task> (consistency audit 2026-10-16). Only
        # NEW entities are affected; a registered one keeps its id.
        self._object_id_base = f"{task_data.get('entity_slug') or task_data.get('name', task_id)} days until due"

    @property
    def suggested_object_id(self) -> str | None:
        """The language-independent id base; HA adds area and object (see __init__)."""
        return self._object_id_base

    @property
    def native_value(self) -> int | None:
        """Days until due (negative = overdue), or None without a due date."""
        result = self._task_result
        if result is None:
            return None
        if result.status == MaintenanceStatus.ARCHIVED:
            return None
        days = result.days_until_due
        return int(days) if days is not None else None


class MaintenanceSummarySensor(CoordinatorEntity[MaintenanceSummaryCoordinator], SensorEntity):
    """Aggregate count sensor on the global Maintenance Supporter hub device.

    Counts come from the shared summary coordinator (which uses the same
    ``compute_status_counts`` aggregator as the statistics WebSocket endpoint),
    so these entities, the panel KPI chips, and the dashboard-strategy headline
    always agree.
    """

    _attr_has_entity_name = True
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = "tasks"

    def __init__(
        self,
        coordinator: MaintenanceSummaryCoordinator,
        key: str,
        icon: str,
    ) -> None:
        """Initialize a summary sensor for one metric key."""
        super().__init__(coordinator)
        self._key = key
        self._attr_translation_key = f"summary_{key}"
        self._attr_unique_id = f"{GLOBAL_UNIQUE_ID}_summary_{key}"
        self._attr_icon = icon
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, GLOBAL_UNIQUE_ID)},
            name="Maintenance Supporter",
            entry_type=DeviceEntryType.SERVICE,
        )
        # Pin a stable, language-independent entity_id. With has_entity_name the
        # slug would otherwise derive from the translated name, so a non-English
        # system language would yield e.g. sensor.maintenance_supporter_überfällig
        # and break the documented IDs. The friendly name stays localized.
        self.entity_id = async_generate_entity_id(
            ENTITY_ID_FORMAT,
            f"maintenance_supporter_{key}",
            hass=coordinator.hass,
        )

    @property
    def native_value(self) -> int:
        """Return the current count for this metric."""
        data = self.coordinator.data or {}
        return int(data.get(self._key, 0))


class PartStockSensor(MaintenanceEntity, SensorEntity):
    """On-hand spare count for one part, on the object's device.

    State = the tracked stock (``unavailable`` for catalog-only parts without a
    tracked count); threshold/unit/location ride along as attributes. Refreshes
    off the ``SIGNAL_PARTS_UPDATED`` dispatcher signal fired by parts_runtime
    after every stock change — no polling, no recorder churn beyond real
    stock movements.
    """

    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_icon = "mdi:package-variant-closed"

    def __init__(self, coordinator: MaintenanceCoordinator, part_id: str) -> None:
        """Initialize the stock sensor for one part."""
        super().__init__(coordinator, part_id)
        self._part_id = part_id
        self._attr_unique_id = part_stock_unique_id(coordinator.entry.data.get(CONF_OBJECT, {}), part_id)

    @property
    def name(self) -> str:
        """Read from the part every time: set once, a renamed part kept its
        old sensor name until the next reload (bug audit 2026-10-16)."""
        return f"{self._part.get('name', 'Part')} stock"

    @property
    def _part(self) -> dict[str, Any]:
        parts = self.coordinator.entry.data.get(CONF_PARTS) or {}
        result: dict[str, Any] = parts.get(self._part_id, {})
        return result

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_added_to_hass(self) -> None:
        """Subscribe to stock-change notifications."""
        await super().async_added_to_hass()

        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_PARTS_UPDATED, self._handle_parts_update))

    @callback
    def _handle_parts_update(self, entry_id: str) -> None:
        if entry_id == self.coordinator.entry.entry_id:
            self.async_write_ha_state()

    @property
    def _stock(self) -> float | None:
        store = store_of(self.coordinator.entry)
        return store.get_part_stock(self._part_id) if store else None

    @property
    def _restoring(self) -> float:
        store = store_of(self.coordinator.entry)
        return store.get_part_restoring(self._part_id) if store else 0

    @property
    def available(self) -> bool:
        """Catalog-only parts (no tracked stock) read unavailable."""
        return self._part_id in (self.coordinator.entry.data.get("parts") or {}) and self._stock is not None

    @property
    def native_value(self) -> float | None:
        return self._stock

    @property
    def native_unit_of_measurement(self) -> str | None:
        return self._part.get("unit") or None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        part = self._part
        attrs: dict[str, Any] = {
            "part_name": part.get("name"),
            "reorder_threshold": part.get("reorder_threshold"),
            "storage_location": part.get("storage_location") or None,
            "is_low": is_part_low(part, self._stock, self._restoring),
        }
        # #208: a reusable part says what readies a used one (charge, sharpen,
        # ...) and how many wait for it; the state stays the ready stock.
        if part.get("reuse"):
            attrs["reuse"] = part["reuse"]
            attrs["restoring"] = self._restoring
        # D#292: the earliest date in the stock, and how much carries it.
        store = store_of(self.coordinator.entry)
        batches = store.get_part_batches(self._part_id) if store else []
        if batches:
            attrs["next_expiry"] = batches[0]["expires"]
            attrs["next_expiry_quantity"] = batches[0]["quantity"]
        return attrs


class PartsToReorderSensor(SensorEntity):
    """How many spare parts across all objects are at/below their threshold.

    Lives on the global hub device next to the summary sensors; registry-stable
    unique_id (#86 lesson). Dispatcher-driven off SIGNAL_PARTS_UPDATED.
    """

    _attr_has_entity_name = True
    _attr_translation_key = "parts_to_reorder"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_icon = "mdi:cart-arrow-down"
    _attr_native_unit_of_measurement = "parts"

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the global reorder-count sensor."""
        self.hass = hass
        self._attr_unique_id = f"{GLOBAL_UNIQUE_ID}_parts_to_reorder"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, GLOBAL_UNIQUE_ID)},
            name="Maintenance Supporter",
            entry_type=DeviceEntryType.SERVICE,
        )
        self.entity_id = async_generate_entity_id(
            ENTITY_ID_FORMAT,
            "maintenance_supporter_parts_to_reorder",
            hass=hass,
        )

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_added_to_hass(self) -> None:
        """Subscribe to stock-change notifications (any entry)."""
        await super().async_added_to_hass()

        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_PARTS_UPDATED, self._handle_parts_update))

    @callback
    def _handle_parts_update(self, _entry_id: str) -> None:
        self.async_write_ha_state()

    @property
    def native_value(self) -> int:
        count = 0
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if entry.unique_id == GLOBAL_UNIQUE_ID:
                continue
            store = store_of(entry)
            if store is None:
                continue
            for part in live_parts(self.hass, entry).values():
                if is_part_low(part, store.get_part_stock(part["id"]), store.get_part_restoring(part["id"])):
                    count += 1
        return count


class BatteryFleetLowSensor(SensorEntity):
    """How many batteries across all Battery Notes devices are low right now.

    Aggregate over the fleet (not one sensor per battery). Its state is the
    threshold source for the single "Replace low batteries" fleet task; the
    grouped shopping needs + forecast ride along as attributes. Lives on the
    global hub device; refreshes off the Battery Notes lifecycle events.
    """

    _attr_has_entity_name = True
    _attr_translation_key = "batteries_to_replace"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_icon = "mdi:battery-alert"
    _attr_native_unit_of_measurement = "batteries"

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the global battery-fleet low-count sensor."""
        self.hass = hass
        self._attr_unique_id = f"{GLOBAL_UNIQUE_ID}_batteries_to_replace"
        self._sticky_low: dict[str, float] = {}
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, GLOBAL_UNIQUE_ID)},
            name="Maintenance Supporter",
            entry_type=DeviceEntryType.SERVICE,
        )
        self.entity_id = async_generate_entity_id(ENTITY_ID_FORMAT, "maintenance_supporter_batteries_to_replace", hass=hass)

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_added_to_hass(self) -> None:
        """Refresh on Battery Notes threshold/replaced/increased events, and
        when the fleet's inputs change outside this count (between the 30-s
        polls)."""
        await super().async_added_to_hass()
        for event in (
            "battery_notes_battery_threshold",
            "battery_notes_battery_replaced",
            "battery_notes_battery_increased",
        ):
            self.async_on_remove(self.hass.bus.async_listen(event, self._handle_event))
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_BATTERY_FLEET_CHANGED, self._handle_fleet_changed))

    @callback
    def _handle_fleet_changed(self) -> None:
        """A fleet object loaded its Store (restart, reload, import) or the
        low/recovered percentages changed: count now. The fleet task's trigger
        reads this count first; a stale 0 there was taken for a recovery, so
        the count catching up announced the same low battery again (a second
        TRIGGERED entry and activation event after every move to a new
        instance, 2026-10-05)."""
        self.async_write_ha_state()

    # A battery hovering at its threshold (20 %, 21 %, 20 %, ...) flipped the
    # count 1 -> 0 -> 1 and the fleet task - auto-complete-on-recovery - recorded
    # a real completion on every dip (bug audit 2026-08-29). Once low, a cell
    # stays counted until it reads clearly above its threshold again; an
    # unavailable reading is no proof of recovery either. In-memory only: a
    # restart recounts from scratch, which is the correct fresh start.
    _HYSTERESIS_PERCENT = 5.0

    @callback
    def _handle_event(self, event: Any) -> None:
        if getattr(event, "event_type", "") == "battery_notes_battery_replaced":
            # A replacement is the one legitimate way down - forget the memory
            # so the count drops the moment the fresh cell reports.
            self._sticky_low.clear()
        if self.hass is not None:
            self.async_write_ha_state()

    def _overview(self) -> BatteryOverview:
        from .helpers.battery_fleet import compute_overview

        return compute_overview(self.hass)

    def _low_count(self, ov: BatteryOverview) -> int:
        sticky = getattr(self, "_sticky_low", None)
        if sticky is None:
            sticky = self._sticky_low = {}
        low_ids = {row["entity_id"] for row in ov.low if row.get("entity_id")}
        for row in ov.low:
            if row.get("entity_id"):
                sticky[row["entity_id"]] = float(row.get("low_threshold") or 0.0)
        by_id = {row.get("entity_id"): row for row in ov.all}
        for eid in list(sticky):
            if eid in low_ids:
                continue
            current = by_id.get(eid)
            if current is None:
                sticky.pop(eid, None)  # gone from the fleet
                continue
            level = current.get("level")
            # #205: a threshold lowered since this battery went low is a
            # decision, not a hover — judged against the new threshold,
            # without the band (the latch releases it the same way).
            now_threshold = current.get("low_threshold")
            if (
                isinstance(now_threshold, (int, float))
                and now_threshold < sticky[eid]
                and level is not None
                and float(level) > float(now_threshold)
            ):
                sticky.pop(eid, None)
                continue
            # A sensorless note (D#162) has no level to hover — it leaves
            # `low` only when its forecast re-anchors (or the option is
            # switched off), and that is the real all-clear.
            # A row that never carries a level (a low-only Battery Notes
            # binary, a native binary battery) has nothing to hover across the
            # band: its binary saying "not low" IS the all-clear (bug audit
            # 2026-09-12 - such rows stayed low forever). A percentage row
            # that merely went unavailable keeps the memory.
            structurally_levelless = level is None and current.get("available") is True and not current.get("no_sensor")
            if current.get("no_sensor") or structurally_levelless or (level is not None and float(level) >= sticky[eid] + self._HYSTERESIS_PERCENT):
                sticky.pop(eid, None)
        return len(low_ids | set(sticky))

    # The overview native_value read for the attributes Home Assistant reads
    # right after it, in the same write: both used to read the whole fleet
    # (every sensor and binary sensor, twice per write, every 30-s poll).
    _ov_for_attributes: BatteryOverview | None = None

    @property
    def native_value(self) -> int:
        ov = self._overview()
        self._ov_for_attributes = ov
        return self._low_count(ov)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        ov = self._ov_for_attributes or self._overview()
        self._ov_for_attributes = None

        from .helpers.battery_fleet import battery_label

        def _due_label(row: dict[str, Any]) -> str:
            # #135: dashboard-ready per-device lines. Rechargeables are
            # charged, never bought — no type suffix for them.
            if row.get("rechargeable"):
                return f"{battery_label(row)} — recharge"
            return f"{battery_label(row)} — replace ({row['battery_type']})"

        return {
            "total_batteries": ov.total,
            "soon_count": len(ov.soon),
            "needs_now": dict(ov.needs_now),
            "needs_soon": dict(ov.needs_soon),
            "battery_types": ov.types,
            # #135: what is due right now, one readable line per device,
            # capped so a huge neglected fleet can't bloat recorder rows.
            "batteries_due": [_due_label(r) for r in ov.low[:30]],
            "batteries_due_soon": [_due_label(r) for r in ov.soon[:30]],
            # #151/#156: structured rows for automations — name/type/level
            # split out instead of parsing the display line. Same 30-row
            # recorder cap as the label lists above.
            "batteries_due_detailed": [
                {
                    "name": r["device_name"],
                    # D#267: same-named devices are told apart by their area.
                    "area": r.get("area_name") or None,
                    "type": r["battery_type"],
                    "quantity": r["quantity"],
                    "level": r["level"],
                    "rechargeable": bool(r.get("rechargeable")),
                }
                for r in ov.low[:30]
            ],
        }


class DocumentStorageSensor(SensorEntity):
    """Total on-disk size of stored document blobs — the real per-backup cost.

    The state is the **physical** footprint (unique, deduped blobs); the dedup
    saving and per-category/logical breakdown ride along as attributes. It lives
    on the global "Maintenance Supporter" service device next to the summary
    sensors and refreshes off the ``SIGNAL_DOCUMENTS_UPDATED`` dispatcher signal
    (fired by the DocumentStore after every change) rather than polling.
    """

    _attr_has_entity_name = True
    _attr_translation_key = "document_storage"
    # Quality scale entity-category: storage footprint is system information
    # about the integration itself, not maintenance data.
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_device_class = SensorDeviceClass.DATA_SIZE
    _attr_native_unit_of_measurement = UnitOfInformation.BYTES
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 1
    _attr_icon = "mdi:file-cabinet"

    def __init__(self, hass: HomeAssistant, store: DocumentStore) -> None:
        """Initialize the global document-storage sensor."""
        self.hass = hass
        self._store = store
        self._attr_unique_id = f"{GLOBAL_UNIQUE_ID}_document_storage"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, GLOBAL_UNIQUE_ID)},
            name="Maintenance Supporter",
            entry_type=DeviceEntryType.SERVICE,
        )
        # Stable, language-independent entity_id (has_entity_name would otherwise
        # derive the slug from the translated friendly name).
        self.entity_id = async_generate_entity_id(
            ENTITY_ID_FORMAT,
            "maintenance_supporter_document_storage",
            hass=hass,
        )

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_added_to_hass(self) -> None:
        """Subscribe to document-change notifications."""
        await super().async_added_to_hass()
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_DOCUMENTS_UPDATED, self._handle_update))

    @callback
    def _handle_update(self) -> None:
        """Refresh state after a document mutation."""
        self.async_write_ha_state()

    @property
    def native_value(self) -> int:
        """Physical footprint of all stored blobs, in bytes."""
        return int(self._store.storage_summary()["total_bytes"])

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Dedup saving + logical/per-category breakdown.

        Per-object drill-down is intentionally left to the ``documents/storage``
        WS command (id-keyed and potentially large — not recorder-friendly).
        """
        summ = self._store.storage_summary()
        return {
            "logical_bytes": summ["logical_bytes"],
            "dedup_savings_bytes": summ["dedup_savings_bytes"],
            "blob_count": summ["blob_count"],
            "file_count": summ["file_count"],
            "link_count": summ["link_count"],
            "document_count": summ["document_count"],
            "by_category": summ["by_category"],
        }
