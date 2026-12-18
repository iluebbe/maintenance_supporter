"""Trigger edit / summary / remove steps + opt_* wrappers (mixin)."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.config_entries import ConfigFlowResult
from homeassistant.helpers import selector

from .config_flow_trigger import TriggerConfigMixin
from .const import (
    CONF_TASK_INTERVAL_DAYS,
    CONF_TASK_SCHEDULE_TYPE,
    CONF_TASK_WARNING_DAYS,
    CONF_TASKS,
    ScheduleType,
    TriggerType,
)
from .entity.triggers import trigger_runtime_stale
from .helpers.aggregate import store_of
from .helpers.schedule import read_legacy_fields
from .helpers.state_match import state_list
from .helpers.state_rule_start import reseed_edited_state_rule, seed_state_rule_start
from .helpers.template_rule import template_text

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry


def _hold_text(minutes: Any) -> str:
    """A hold counted in minutes, for the summary line: "45min",
    "2h 5min", "15d" (#255: up to 30 days read as 43200min)."""
    total = int(minutes)
    day = 24 * 60
    if total < 2 * 60:
        return f"{total}min"
    days, rest = divmod(total, day) if total >= 2 * day else (0, total)
    hours, mins = divmod(rest, 60)
    return " ".join(f"{n}{unit}" for n, unit in ((days, "d"), (hours, "h"), (mins, "min")) if n)


class TriggerStepsMixin(TriggerConfigMixin):
    """Sensor-trigger editing steps; opt_* wrappers delegate to the
    shared TriggerConfigMixin. Owns the compound step aliases."""

    # -- provided by the assembled MaintenanceOptionsFlow --
    if TYPE_CHECKING:
        config_entry: ConfigEntry
        _selected_task_id: str | None

        def _show_task_action_menu(self) -> ConfigFlowResult: ...
        def _task_gone(self) -> ConfigFlowResult | None: ...
        def _update_config_entry(self, new_data: dict[str, Any]) -> None: ...
        def async_show_menu(self, **kwargs: Any) -> ConfigFlowResult: ...

    async def async_step_edit_trigger(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Edit the trigger configuration for an existing task."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})

        if task.get("trigger_config"):
            return await self.async_step_trigger_summary()

        # No existing trigger — go directly to sensor select. The form
        # defaults are the task's own interval, unit and warning days: the
        # steps showed a blank interval and the global warning days, and
        # saved those over the task (bug audit 2026-10-16, G4).
        self._current_task = {"_edit_defaults": self._schedule_defaults(task)}
        self._trigger_on_complete = self._save_edited_trigger
        self._on_cancel = self._show_task_action_menu
        return await self.async_step_opt_sensor_select()

    @staticmethod
    def _condition_parts(cond: dict[str, Any]) -> list[str]:
        """The type-specific detail parts of one trigger or compound condition.

        The ONE formatter behind the condition summary and the summary/remove
        steps' detail list (DRY audit 2026-09-26 B: both carried a verbatim
        copy). Empty for compound and unknown types.
        """
        ctype = cond.get("type")
        parts: list[str] = []
        if ctype == TriggerType.THRESHOLD:
            if cond.get("trigger_above") is not None:
                parts.append(f"above: {cond['trigger_above']}")
            if cond.get("trigger_below") is not None:
                parts.append(f"below: {cond['trigger_below']}")
            if cond.get("trigger_equals") is not None:
                parts.append(f"= {cond['trigger_equals']}")
            if cond.get("trigger_not_equals") is not None:
                parts.append(f"≠ {cond['trigger_not_equals']}")
            if cond.get("trigger_for_minutes"):
                parts.append(f"for: {_hold_text(cond['trigger_for_minutes'])}")
        elif ctype == TriggerType.COUNTER:
            if cond.get("trigger_target_value") is not None:
                parts.append(f"target: {cond['trigger_target_value']}")
            if cond.get("trigger_delta_mode"):
                parts.append("delta mode")
        elif ctype == TriggerType.STATE_CHANGE:
            if cond.get("trigger_target_changes") is not None:
                parts.append(f"changes: {cond['trigger_target_changes']}")
            # One state or several on each side (#167 follow-up).
            from_states = state_list(cond.get("trigger_from_state"))
            if from_states:
                parts.append(f"from: {', '.join(from_states)}")
            to_states = state_list(cond.get("trigger_to_state"))
            if to_states:
                parts.append(f"to: {', '.join(to_states)}")
        elif ctype == TriggerType.RUNTIME:
            if cond.get("trigger_runtime_hours") is not None:
                parts.append(f"hours: {cond['trigger_runtime_hours']}")
        elif ctype == TriggerType.DUE_DATE:
            parts.append(f"days before: {cond.get('trigger_days_before', 0)}")
        elif ctype == TriggerType.TEMPLATE:
            parts.append(f"template: {template_text(cond) or '—'}")
        return parts

    @staticmethod
    def _condition_summary(cond: dict[str, Any]) -> str:
        """Build a short summary string for a single trigger condition."""
        parts = TriggerStepsMixin._condition_parts(cond)
        return ", ".join(parts) if parts else "—"

    @staticmethod
    def _stored_trigger_entities(tc: dict[str, Any]) -> list[str]:
        """The trigger's (or a condition's) entities: ``entity_ids``, else the
        legacy single ``entity_id`` (a string, or a list in old configs).

        The one resolver for the summary line, its state preview, the remove
        step and the sensor-select pre-fill (DRY audit 2026-09-26 B: four
        inline copies, two of which mishandled the legacy shapes).
        """
        entity_ids = tc.get("entity_ids") or []
        if not entity_ids:
            eid = tc.get("entity_id", "")
            entity_ids = [eid] if isinstance(eid, str) and eid else (eid if isinstance(eid, list) else [])
        return list(entity_ids)

    @staticmethod
    def _get_entity_ids_str(tc: dict[str, Any]) -> str:
        """Get display string for entity IDs from trigger config."""
        entity_ids = TriggerStepsMixin._stored_trigger_entities(tc)
        return ", ".join(entity_ids) if entity_ids else "—"

    @staticmethod
    def _build_trigger_config_parts(tc: dict[str, Any]) -> list[str]:
        """Build config detail parts for a trigger config (shared by summary & remove)."""
        if tc.get("type") != TriggerType.COMPOUND:
            return TriggerStepsMixin._condition_parts(tc)
        config_parts = [f"logic: {tc.get('compound_logic', 'AND')}"]
        for i, cond in enumerate(tc.get("conditions", []), 1):
            ctype = cond.get("type", "?")
            c_entities = ", ".join((TriggerStepsMixin._stored_trigger_entities(cond) or ["?"])[:2])
            c_detail = TriggerStepsMixin._condition_summary(cond)
            config_parts.append(f"#{i} {ctype}: {c_entities} ({c_detail})")
        return config_parts

    async def async_step_trigger_summary(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show current trigger configuration summary before editing."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})
        tc = task.get("trigger_config", {})

        entity_ids_str = self._get_entity_ids_str(tc)

        # Current state values
        state_parts: list[str] = []
        for eid in self._stored_trigger_entities(tc)[:3]:
            state = self.hass.states.get(eid)
            if state:
                state_parts.append(f"{eid}: {state.state}")
            else:
                state_parts.append(f"{eid}: unavailable")
        current_states = ", ".join(state_parts) if state_parts else "—"

        trigger_type = tc.get("type", "unknown")
        attribute = tc.get("attribute") or "state"

        config_parts = self._build_trigger_config_parts(tc)
        config_details = "\n".join(config_parts) if config_parts else "—"

        return self.async_show_menu(
            step_id="trigger_summary",
            menu_options=["edit_trigger_proceed", "task_action"],
            description_placeholders={
                "task_name": task.get("name", ""),
                "entity_ids": entity_ids_str,
                "current_states": current_states,
                "trigger_type": trigger_type,
                "attribute": attribute,
                "config_details": config_details,
            },
        )

    async def async_step_edit_trigger_proceed(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Proceed with editing the trigger after reviewing the summary."""
        # Seed the stored trigger so the shared steps see it as ``prev_tc``:
        # the attribute step rebuilds trigger_config from the form and carries
        # over only the panel-managed keys the flow has no field for
        # (#53 recovery flag, #102 baseline, #149 session cap) — with an
        # empty seed those were silently dropped on every options-flow edit
        # (bug review 2026-09-04). The type steps also default their
        # recovery/baseline/combinator fields from it.
        task = self.config_entry.data.get(CONF_TASKS, {}).get(self._selected_task_id or "", {})
        self._current_task = {
            "trigger_config": dict(task.get("trigger_config") or {}),
            # The form defaults of the shared steps: the task's own interval,
            # unit and warning days, and the stored trigger (every type
            # step pre-fills its fields from it).
            "_edit_defaults": {
                **self._schedule_defaults(task),
                "trigger_config": dict(task.get("trigger_config") or {}),
            },
        }
        self._trigger_on_complete = self._save_edited_trigger
        self._on_cancel = self._show_task_action_menu
        # A template rule has no entity to pick first: straight to its
        # template. (Another kind of rule for this task: remove the
        # trigger, then add one.)
        if self._current_task["trigger_config"].get("type") == TriggerType.TEMPLATE:
            return await self.async_step_opt_trigger_template()
        return await self.async_step_opt_sensor_select()

    @staticmethod
    def _schedule_defaults(task: dict[str, Any]) -> dict[str, Any]:
        """The task's interval, unit and warning days as form defaults."""
        flat = read_legacy_fields(task)
        return {
            "interval_days": flat.get("interval_days"),
            "interval_unit": flat.get("interval_unit") or "days",
            "warning_days": task.get("warning_days"),
        }

    def _clear_stale_trigger_runtime(self, old_tc: dict[str, Any], new_tc: dict[str, Any]) -> None:
        """Drop persisted trigger runtime when the trigger fundamentally changed.

        The same rule as the WS update path (trigger_runtime_stale): the
        Store runtime wins over config on restore (#102), so an options-flow
        edit that changes type/entities/baseline must clear it or the old
        counters/anchors silently survive the edit (bug audit 2026-08-22).
        """
        store = store_of(self.config_entry)
        if store is None:
            return
        task_id = self._selected_task_id or ""
        if trigger_runtime_stale(old_tc, new_tc):
            store.clear_trigger_runtime(task_id)
            # #325: as in the panel, the new rule starts due on a sensor
            # that reads its To-state already.
            seed_state_rule_start(self.hass, store, task_id, new_tc)
            store.async_delay_save()
        elif reseed_edited_state_rule(self.hass, store, task_id, old_tc, new_tc):
            store.async_delay_save()

    def _save_edited_trigger(self) -> ConfigFlowResult:
        """Save edited trigger configuration to an existing task."""
        gone = self._task_gone()
        if gone is not None:
            return gone
        new_data = dict(self.config_entry.data)
        new_tasks = dict(new_data.get(CONF_TASKS, {}))
        updated_task = dict(new_tasks.get(self._selected_task_id or "", {}))

        if "trigger_config" in self._current_task:
            self._clear_stale_trigger_runtime(
                updated_task.get("trigger_config") or {},
                self._current_task["trigger_config"] or {},
            )
            updated_task["trigger_config"] = self._current_task["trigger_config"]
        # The schedule changes only with the safety interval: a filled field
        # makes it that interval, one cleared that showed the task's own
        # interval removes it (the trigger alone, G5). A blank field on a
        # task without one leaves its schedule alone: "sensor_based" written
        # here unconditionally turned a one-time task's due date — and any
        # weekly or monthly rule — into no schedule at all (bug audit
        # 2026-10-16, G3). The compound steps show no interval field: the
        # task's own interval stays its safety interval (their finish read
        # as a cleared field and removed it, audit 2026-10-17).
        shown = (self._current_task.get("_edit_defaults") or {}).get("interval_days")
        compound = (self._current_task.get("trigger_config") or {}).get("type") == TriggerType.COMPOUND
        if CONF_TASK_SCHEDULE_TYPE in self._current_task and (CONF_TASK_INTERVAL_DAYS in self._current_task or shown):
            updated_task["schedule_type"] = self._current_task[CONF_TASK_SCHEDULE_TYPE]
            if CONF_TASK_INTERVAL_DAYS not in self._current_task and not compound:
                updated_task["interval_days"] = None
        if CONF_TASK_INTERVAL_DAYS in self._current_task:
            updated_task["interval_days"] = int(self._current_task[CONF_TASK_INTERVAL_DAYS])
            # Always with its unit: normalize_task_storage falls back to the
            # stored unit for an absent flat key, so "10 days" was saved as
            # 10 weeks on a weekly task (bug audit 2026-09-26).
            updated_task["interval_unit"] = self._current_task.get("interval_unit", "days")
        if CONF_TASK_WARNING_DAYS in self._current_task:
            updated_task["warning_days"] = int(self._current_task[CONF_TASK_WARNING_DAYS])

        new_tasks[self._selected_task_id or ""] = updated_task
        new_data[CONF_TASKS] = new_tasks
        self._update_config_entry(new_data)
        self._current_task = {}

        return self._show_task_action_menu()

    async def async_step_remove_trigger(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Confirm and remove trigger configuration from a task."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})
        tc = task.get("trigger_config", {})

        entity_ids = self._stored_trigger_entities(tc)
        has_multiple = len(entity_ids) > 1

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_task_action_menu()

            if user_input.get("confirm"):
                entities_to_remove = user_input.get("entities_to_remove", entity_ids)
                remaining = [e for e in entity_ids if e not in entities_to_remove]

                gone = self._task_gone()
                if gone is not None:
                    return gone
                new_data = dict(self.config_entry.data)
                new_tasks = dict(new_data.get(CONF_TASKS, {}))
                updated_task = dict(new_tasks.get(self._selected_task_id or "", {}))

                old_tc = updated_task.get("trigger_config") or {}
                if remaining:
                    # Partial removal — keep trigger with remaining entities
                    updated_tc = dict(updated_task.get("trigger_config", {}))
                    updated_tc["entity_ids"] = remaining
                    updated_tc.pop("entity_id", None)
                    updated_task["trigger_config"] = updated_tc
                    self._clear_stale_trigger_runtime(old_tc, updated_tc)
                else:
                    # Full removal — remove entire trigger config
                    updated_task.pop("trigger_config", None)
                    if updated_task.get("schedule_type") == ScheduleType.SENSOR_BASED:
                        updated_task["schedule_type"] = ScheduleType.TIME_BASED
                    self._clear_stale_trigger_runtime(old_tc, {})

                new_tasks[self._selected_task_id or ""] = updated_task
                new_data[CONF_TASKS] = new_tasks
                self._update_config_entry(new_data)

            return self._show_task_action_menu()

        # Build rich description from trigger_config
        entity_ids_str = self._get_entity_ids_str(tc)
        trigger_type = tc.get("type", "unknown")

        config_parts = self._build_trigger_config_parts(tc)
        config_details = "\n".join(config_parts) if config_parts else "—"

        # Build schema — add entity selector for multi-entity triggers
        schema_dict: dict[Any, Any] = {}
        if has_multiple:
            schema_dict[vol.Required("entities_to_remove")] = selector.EntitySelector(
                selector.EntitySelectorConfig(
                    include_entities=entity_ids,
                    multiple=True,
                )
            )
        schema_dict[vol.Required("confirm", default=False)] = selector.BooleanSelector()
        schema_dict[vol.Optional("go_back", default=False)] = selector.BooleanSelector()

        return self.async_show_form(
            step_id="remove_trigger",
            data_schema=vol.Schema(schema_dict),
            description_placeholders={
                "task_name": task.get("name", ""),
                "entity_ids": entity_ids_str,
                "trigger_type": trigger_type,
                "config_details": config_details,
            },
        )

    async def async_step_opt_sensor_select(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select sensor entity for trigger."""
        # Pre-populate with existing entity_ids when editing a trigger
        existing = None
        if self._selected_task_id:
            tasks = self.config_entry.data.get(CONF_TASKS, {})
            task = tasks.get(self._selected_task_id, {})
            existing = self._stored_trigger_entities(task.get("trigger_config") or {}) or None

        return await self._trigger_sensor_select(
            user_input,
            step_id="opt_sensor_select",
            next_step=self.async_step_opt_sensor_attribute,
            default_entities=existing,
        )

    async def async_step_opt_sensor_attribute(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select attribute to monitor."""
        return await self._trigger_sensor_attribute(
            user_input,
            step_id="opt_sensor_attribute",
            next_step=self.async_step_opt_trigger_type,
            error_step_id="opt_sensor_select",
        )

    async def async_step_opt_trigger_type(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select trigger type."""
        return await self._trigger_type_select(
            user_input,
            step_id="opt_trigger_type",
            threshold_step=self.async_step_opt_trigger_threshold,
            counter_step=self.async_step_opt_trigger_counter,
            state_change_step=self.async_step_opt_trigger_state_change,
            runtime_step=self.async_step_opt_trigger_runtime,
            due_date_step=self.async_step_opt_trigger_due_date,
            compound_step=self.async_step_opt_compound_logic,
            idle_step=self.async_step_opt_trigger_idle,
            template_step=self.async_step_opt_trigger_template,
        )

    async def async_step_opt_trigger_threshold(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure threshold trigger."""
        return await self._trigger_threshold_config(
            user_input,
            step_id="opt_trigger_threshold",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_counter(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure counter trigger."""
        return await self._trigger_counter_config(
            user_input,
            step_id="opt_trigger_counter",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_state_change(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure state change trigger."""
        return await self._trigger_state_change_config(
            user_input,
            step_id="opt_trigger_state_change",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_runtime(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure runtime trigger."""
        return await self._trigger_runtime_config(
            user_input,
            step_id="opt_trigger_runtime",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_due_date(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure due-date trigger."""
        return await self._trigger_due_date_config(
            user_input,
            step_id="opt_trigger_due_date",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_idle(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure idle trigger (D#275)."""
        return await self._trigger_idle_config(
            user_input,
            step_id="opt_trigger_idle",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_trigger_template(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure a template rule."""
        return await self._trigger_template_config(
            user_input,
            step_id="opt_trigger_template",
            on_complete=self._trigger_on_complete,
        )

    async def async_step_opt_compound_logic(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select compound trigger logic."""
        return await self._trigger_compound_logic(
            user_input,
            step_id="compound_logic",
            next_step=self.async_step_opt_compound_condition_entity,
        )

    async def async_step_opt_compound_condition_entity(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select entity for compound condition."""
        return await self._trigger_compound_condition_entity(
            user_input,
            step_id="compound_condition_entity",
            next_step=self.async_step_opt_compound_condition_type,
        )

    async def async_step_opt_compound_condition_type(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Select trigger type for compound condition."""
        return await self._trigger_compound_condition_type(
            user_input,
            step_id="compound_condition_type",
            threshold_step=self.async_step_opt_compound_condition_threshold,
            counter_step=self.async_step_opt_compound_condition_counter,
            state_change_step=self.async_step_opt_compound_condition_state_change,
            runtime_step=self.async_step_opt_compound_condition_runtime,
            due_date_step=self.async_step_opt_compound_condition_due_date,
        )

    async def async_step_opt_compound_condition_threshold(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure threshold for compound condition."""
        return await self._trigger_compound_condition_config(
            user_input,
            "threshold",
            step_id="compound_condition_threshold",
            on_complete=self.async_step_opt_compound_review,
        )

    async def async_step_opt_compound_condition_counter(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure counter for compound condition."""
        return await self._trigger_compound_condition_config(
            user_input,
            "counter",
            step_id="compound_condition_counter",
            on_complete=self.async_step_opt_compound_review,
        )

    async def async_step_opt_compound_condition_state_change(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure state_change for compound condition."""
        return await self._trigger_compound_condition_config(
            user_input,
            "state_change",
            step_id="compound_condition_state_change",
            on_complete=self.async_step_opt_compound_review,
        )

    async def async_step_opt_compound_condition_runtime(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure runtime for compound condition."""
        return await self._trigger_compound_condition_config(
            user_input,
            "runtime",
            step_id="compound_condition_runtime",
            on_complete=self.async_step_opt_compound_review,
        )

    async def async_step_opt_compound_condition_due_date(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure due_date for compound condition."""
        return await self._trigger_compound_condition_config(
            user_input,
            "due_date",
            step_id="compound_condition_due_date",
            on_complete=self.async_step_opt_compound_review,
        )

    async def async_step_opt_compound_review(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Review compound trigger conditions."""
        return await self._trigger_compound_review(
            user_input,
            step_id="compound_review",
            add_condition_step=self.async_step_opt_compound_condition_entity,
            on_complete=self._trigger_on_complete,
        )

    # Compound step aliases — HA routes by async_step_<step_id>;
    # these expose the opt_* compound steps under their bare names.
    async_step_compound_logic = async_step_opt_compound_logic

    async_step_compound_condition_entity = async_step_opt_compound_condition_entity

    async_step_compound_condition_type = async_step_opt_compound_condition_type

    async_step_compound_condition_threshold = async_step_opt_compound_condition_threshold

    async_step_compound_condition_counter = async_step_opt_compound_condition_counter

    async_step_compound_condition_state_change = async_step_opt_compound_condition_state_change

    async_step_compound_condition_runtime = async_step_opt_compound_condition_runtime

    async_step_compound_condition_due_date = async_step_opt_compound_condition_due_date

    async_step_compound_review = async_step_opt_compound_review
