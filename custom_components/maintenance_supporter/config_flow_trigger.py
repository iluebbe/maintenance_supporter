"""Shared trigger configuration mixin for config flow and options flow.

This mixin provides the sensor trigger configuration steps that are shared
between MaintenanceSupporterConfigFlow and MaintenanceOptionsFlow. Each
consuming class provides thin async_step_* wrappers that delegate to the
mixin methods with the appropriate step_id and completion callback.

Consuming classes must provide:
    - self._trigger_entity_id: str | None
    - self._trigger_entity_state: Any (HA State object or None)
    - self._current_task: dict[str, Any]
    - self.hass: HomeAssistant
    - self.async_show_form(): from ConfigFlow / OptionsFlow
"""

from __future__ import annotations

import inspect
from collections.abc import Awaitable, Callable
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Mapping

    from homeassistant.core import HomeAssistant, State

import voluptuous as vol
from homeassistant.config_entries import ConfigFlowResult
from homeassistant.helpers import selector

from .config_flow_helpers import (
    apply_interval_unit,
    async_get_threshold_suggestions,
    format_threshold_placeholders,
    interval_unit_selector,
)
from .const import (
    CONF_COMPOUND_CONDITIONS,
    CONF_COMPOUND_LOGIC,
    CONF_TASK_INTERVAL_DAYS,
    CONF_TASK_INTERVAL_UNIT,
    CONF_TASK_SCHEDULE_TYPE,
    CONF_TASK_WARNING_DAYS,
    CONF_TRIGGER_ABOVE,
    CONF_TRIGGER_ATTRIBUTE,
    CONF_TRIGGER_BELOW,
    CONF_TRIGGER_COMBINATOR,
    CONF_TRIGGER_DAYS_BEFORE,
    CONF_TRIGGER_DELTA_MODE,
    CONF_TRIGGER_ENTITY,
    CONF_TRIGGER_ENTITY_LOGIC,
    CONF_TRIGGER_EQUALS,
    CONF_TRIGGER_FOR_MINUTES,
    CONF_TRIGGER_FROM_STATE,
    CONF_TRIGGER_HOLD_UNTIL_DONE,
    CONF_TRIGGER_IDLE_DAYS,
    CONF_TRIGGER_IDLE_MODE,
    CONF_TRIGGER_NOT_EQUALS,
    CONF_TRIGGER_ON_STATES,
    CONF_TRIGGER_RUNTIME_HOURS,
    CONF_TRIGGER_TARGET_CHANGES,
    CONF_TRIGGER_TARGET_VALUE,
    CONF_TRIGGER_TO_STATE,
    CONF_TRIGGER_TYPE,
    CONF_TRIGGER_VALUE_TEMPLATE,
    DEFAULT_ENTITY_LOGIC,
    IDLE_MODES,
    IDLE_NO_CHANGE,
    IDLE_UNAVAILABLE,
    MAX_COMPLETE_WHEN_STATE_LENGTH,
    MAX_TRIGGER_STATES,
    TRIGGER_FIELD_RANGES,
    TRIGGER_RUNTIME_HOURS_MAX,
    ScheduleType,
    TriggerType,
)
from .entity.triggers import normalize_entity_ids
from .helpers.completes_itself import holds_until_done
from .helpers.entity_attributes import get_entity_attributes
from .helpers.global_options import get_default_warning_days
from .helpers.numbers import is_number
from .helpers.state_match import state_list, stored_states
from .helpers.task_fields import (
    COMPOUND_FLOW_CARRIED_TRIGGER_KEYS,
    INTERVAL_DAYS_RANGE,
    WARNING_DAYS_RANGE,
    carried_trigger_keys,
)
from .helpers.template_rule import MAX_VALUE_TEMPLATE_LENGTH, check_value_template, template_text
from .helpers.trigger_fallback import threshold_limits_overlap

# Domains allowed for trigger entity selection.
# Includes all domains from entity_attributes.DOMAIN_ATTRIBUTE_MAP plus
# input helpers and switches that are commonly used as trigger sources.
TRIGGER_ENTITY_DOMAINS = [
    "sensor",
    "binary_sensor",
    "number",
    "input_number",
    "input_boolean",
    # #215: a counter helper counts prints, cycles or uses; its state is the
    # number. Missing from this list since it was written, and from the
    # task dialog since its entity picker replaced the free text (2.56.0).
    "counter",
    "switch",
    "climate",
    "vacuum",
    "cover",
    "fan",
    "light",
    "water_heater",
    "humidifier",
    "media_player",
    "weather",
    "air_quality",
    "valve",
    "lawn_mower",
    "lock",
    # #204: Plant Monitor (HACS) sums a plant up as ok / problem.
    "plant",
    # Typed in freely before the task dialog's picker (2.56.0) and handled by
    # the triggers all along (audit after #215): a selection for a state
    # change (a wash programme), a date for the due-date trigger (an
    # input_datetime / date / datetime state is an ISO date), a timer's
    # active time, an update that is available.
    "input_select",
    "select",
    "input_datetime",
    "date",
    "datetime",
    "timer",
    "update",
]


# The example the template step shows (a placeholder: braces in a
# translated text would be read as one).
TEMPLATE_RULE_EXAMPLE = "{{ states('sensor.filter_hours') | float(0) > 500 }}"


def _apply_recovery_flag(tc: dict[str, Any], user_input: dict[str, Any]) -> None:
    """Write the #53 auto-complete-on-recovery flag from a form submission.

    Editable since the dialog/flow parity round — before that the flow only
    carried a previously stored value. Absence in trigger_config means off.
    """
    if user_input.get("auto_complete_on_recovery"):
        tc["auto_complete_on_recovery"] = True
        # D#229: completing on recovery and holding until done exclude each
        # other; the tick is the newer choice.
        tc.pop(CONF_TRIGGER_HOLD_UNTIL_DONE, None)
    else:
        tc.pop("auto_complete_on_recovery", None)


def _recovery_default(tc: dict[str, Any] | None) -> bool:
    return bool((tc or {}).get("auto_complete_on_recovery"))


def _recovery_field(tc: dict[str, Any] | None) -> dict[Any, Any]:
    """The #53 recovery checkbox — one schema entry, six call sites."""
    return {
        vol.Optional(
            "auto_complete_on_recovery",
            default=_recovery_default(tc),
        ): selector.BooleanSelector()
    }


def _entity_logic_field(entity_ids: list[Any], stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """The any/all selector, shown only with 2+ entities — identical on every
    trigger-type step (and per compound condition)."""
    if len(entity_ids) < 2:
        return {}
    current = (stored or {}).get(CONF_TRIGGER_ENTITY_LOGIC)
    return {
        vol.Optional(CONF_TRIGGER_ENTITY_LOGIC, default=current if current in ("any", "all") else DEFAULT_ENTITY_LOGIC): selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=[
                    selector.SelectOptionDict(value="any", label="Any entity triggers"),
                    selector.SelectOptionDict(value="all", label="All entities must trigger"),
                ],
                mode=selector.SelectSelectorMode.LIST,
                translation_key="entity_logic",
            )
        )
    }


def _interval_warning_fields(
    hass: HomeAssistant, tc: dict[str, Any] | None = None, stored: dict[str, Any] | None = None
) -> dict[Any, Any]:
    """The safety-interval + warning-days tail shared by all four type steps.

    ``stored``: when editing an existing trigger, the task's current interval,
    unit and warning days — without them the form showed "days" and the
    global warning default and saved them over the task (bug audit
    2026-09-26).
    """
    stored = stored or {}
    interval_key = (
        vol.Optional(CONF_TASK_INTERVAL_DAYS, description={"suggested_value": stored["interval_days"]})
        if stored.get("interval_days")
        else vol.Optional(CONF_TASK_INTERVAL_DAYS)
    )
    return {
        interval_key: selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=INTERVAL_DAYS_RANGE[0],
                max=INTERVAL_DAYS_RANGE[1],
                step=1,
                mode=selector.NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(CONF_TASK_INTERVAL_UNIT, default=stored.get("interval_unit") or "days"): interval_unit_selector(),
        vol.Optional(
            CONF_TRIGGER_COMBINATOR,
            default=(tc or {}).get(CONF_TRIGGER_COMBINATOR, DEFAULT_ENTITY_LOGIC),
        ): selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=[
                    selector.SelectOptionDict(value="any", label="Trigger or interval (whichever first)"),
                    selector.SelectOptionDict(value="all", label="Trigger and interval (both required)"),
                ],
                mode=selector.SelectSelectorMode.DROPDOWN,
                translation_key="trigger_combinator",
            )
        ),
        vol.Optional(
            CONF_TASK_WARNING_DAYS,
            default=stored["warning_days"] if stored.get("warning_days") is not None else get_default_warning_days(hass),
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=WARNING_DAYS_RANGE[0], max=WARNING_DAYS_RANGE[1], step=1, mode=selector.NumberSelectorMode.BOX
            )
        ),
    }


def _apply_combinator(tc: dict[str, Any], user_input: dict[str, Any]) -> None:
    """Store the trigger∧interval combinator; absence means the default "any"."""
    if user_input.get(CONF_TRIGGER_COMBINATOR) == "all":
        tc[CONF_TRIGGER_COMBINATOR] = "all"
    else:
        tc.pop(CONF_TRIGGER_COMBINATOR, None)


def _state_selector(entity_id: str | None, *, multiple: bool = False) -> Any:
    """State field bound to the trigger entity (#129 follow-up).

    Suggests the entity's known states instead of free text — typo'd states
    were a real failure mode. Falls back to a plain text field when no entity
    is available (defensive; the entity step always runs first).
    """
    if entity_id:
        return selector.StateSelector(
            selector.StateSelectorConfig(entity_id=entity_id, multiple=multiple)
        )
    return selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT))


def _states_selector(entity_id: str | None) -> Any:
    """The From / To field of a state rule: one state or several (#167
    follow-up). The entity's known states to pick from, or a text field per
    state when no entity is available."""
    if entity_id:
        return selector.StateSelector(selector.StateSelectorConfig(entity_id=entity_id, multiple=True))
    return selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT, multiple=True))


def _delta_target_invalid(user_input: dict[str, Any]) -> bool:
    """A delta counter fires every N units of use — N must be positive.

    The WS validator (``_validate_trigger_config``) refuses a target ≤ 0 in
    delta mode, but the flow-built trigger never went through it: a flow
    could save a counter that fired on every reading (bug audit 2026-09-26).
    """
    if not user_input.get(CONF_TRIGGER_DELTA_MODE):
        return False
    target = user_input.get(CONF_TRIGGER_TARGET_VALUE)
    return target is None or target <= 0


def _parse_states(raw: Any) -> list[str]:
    """Normalize an on-states submission — list from the state selector,
    comma string from the legacy text fallback."""
    if isinstance(raw, list):
        return [s.strip().lower() for s in raw if isinstance(s, str) and s.strip()]
    if isinstance(raw, str):
        return [s.strip().lower() for s in raw.split(",") if s.strip()]
    return []


# ─── Field builders shared by the plain type steps and the compound
# conditions (DRY audit 2026-09-26 B): every selector below was spelled out
# once per surface; the bounds come from const.TRIGGER_FIELD_RANGES — the
# ranges the WS trigger validator enforces.


def _decimal_selector() -> selector.NumberSelector:
    """A free decimal box. step="any": the default step of 1 made the browser
    refuse a limit such as 0.5 bar (bug audit 2026-09-26)."""
    return selector.NumberSelector(selector.NumberSelectorConfig(mode=selector.NumberSelectorMode.BOX, step="any"))


def _stored_number(stored: Mapping[str, Any] | None, key: str, low: float | None = None, high: float | None = None) -> float | None:
    """A number of the trigger being edited (``stored``) to pre-fill a field
    with — ``None`` when absent, not a number or outside the field's range
    (a default the form would refuse to submit)."""
    value = (stored or {}).get(key)
    if not is_number(value):
        return None
    if (low is not None and value < low) or (high is not None and value > high):
        return None
    return value


def _suggested(value: Any) -> dict[str, Any]:
    """``vol.Optional`` kwargs pre-filling a field that stays clearable."""
    return {"description": {"suggested_value": value}} if value not in (None, "") else {}


def _limit_fields(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """The four optional threshold limits (above / below / = / ≠). ``stored``
    — the trigger being edited — pre-fills them; a cleared field removes the
    limit."""
    return {
        vol.Optional(key, **_suggested(_stored_number(stored, key))): _decimal_selector()
        for key in (CONF_TRIGGER_ABOVE, CONF_TRIGGER_BELOW, CONF_TRIGGER_EQUALS, CONF_TRIGGER_NOT_EQUALS)
    }


def _for_minutes_field(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """#136 hold time: the limit / new state must persist this long (0 = at once)."""
    low, high = TRIGGER_FIELD_RANGES[CONF_TRIGGER_FOR_MINUTES]
    current = _stored_number(stored, CONF_TRIGGER_FOR_MINUTES, low, high)
    return {
        vol.Optional(CONF_TRIGGER_FOR_MINUTES, default=current if current is not None else 0): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=low, max=high, step=1, mode=selector.NumberSelectorMode.BOX, unit_of_measurement="min"
            )
        )
    }


def _target_value_field(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """The counter's target (absolute, or the delta per cycle)."""
    current = _stored_number(stored, CONF_TRIGGER_TARGET_VALUE)
    key = vol.Required(CONF_TRIGGER_TARGET_VALUE, default=current) if current is not None else vol.Required(CONF_TRIGGER_TARGET_VALUE)
    return {key: _decimal_selector()}


def _target_changes_field(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """How many matching state changes fire the trigger."""
    low, high = TRIGGER_FIELD_RANGES[CONF_TRIGGER_TARGET_CHANGES]
    current = _stored_number(stored, CONF_TRIGGER_TARGET_CHANGES, low, high)
    return {
        vol.Required(CONF_TRIGGER_TARGET_CHANGES, default=current if current is not None else 1): selector.NumberSelector(
            selector.NumberSelectorConfig(min=low, max=high, step=1, mode=selector.NumberSelectorMode.BOX)
        )
    }


def _runtime_hours_field(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """The runtime target in hours."""
    current = _stored_number(stored, CONF_TRIGGER_RUNTIME_HOURS, 1, TRIGGER_RUNTIME_HOURS_MAX)
    key = vol.Required(CONF_TRIGGER_RUNTIME_HOURS, default=current) if current is not None else vol.Required(CONF_TRIGGER_RUNTIME_HOURS)
    return {
        key: selector.NumberSelector(
            selector.NumberSelectorConfig(
                mode=selector.NumberSelectorMode.BOX,
                step=1,
                min=1,
                max=TRIGGER_RUNTIME_HOURS_MAX,
                unit_of_measurement="h",
            )
        )
    }


def _days_before_field(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """due_date: how many days before the reported date the task fires."""
    low, high = TRIGGER_FIELD_RANGES[CONF_TRIGGER_DAYS_BEFORE]
    current = _stored_number(stored, CONF_TRIGGER_DAYS_BEFORE, low, high)
    return {
        vol.Optional(CONF_TRIGGER_DAYS_BEFORE, default=current if current is not None else 0): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=low, max=high, step=1, mode=selector.NumberSelectorMode.BOX, unit_of_measurement="d"
            )
        )
    }


def _idle_fields(stored: Mapping[str, Any] | None = None) -> dict[Any, Any]:
    """D#275: how many quiet days, and whether quiet means no change or unavailable."""
    low, high = TRIGGER_FIELD_RANGES[CONF_TRIGGER_IDLE_DAYS]
    current = _stored_number(stored, CONF_TRIGGER_IDLE_DAYS, low, high)
    mode = (stored or {}).get(CONF_TRIGGER_IDLE_MODE)
    return {
        vol.Required(CONF_TRIGGER_IDLE_DAYS, default=current if current is not None else 7): selector.NumberSelector(
            selector.NumberSelectorConfig(min=low, max=high, step=1, mode=selector.NumberSelectorMode.BOX, unit_of_measurement="d")
        ),
        vol.Required(CONF_TRIGGER_IDLE_MODE, default=mode if mode in IDLE_MODES else IDLE_NO_CHANGE): selector.SelectSelector(
            selector.SelectSelectorConfig(options=list(IDLE_MODES), mode=selector.SelectSelectorMode.LIST, translation_key="trigger_idle_mode")
        ),
    }


def _states_from_input(user_input: dict[str, Any]) -> tuple[str | list[str] | None, str | list[str] | None]:
    """(from, to) of a state-change submission, trimmed and lowercased — HA
    states are lowercase, so "ON"/"OFF" must match the state machine.

    Each side as it is stored (helpers/state_match.py): one state as the
    plain string, several as a list, none as ``None``. The limits are the WS
    validation's: at most ``MAX_TRIGGER_STATES`` states, none longer than a
    state can be."""

    def side(key: str) -> str | list[str] | None:
        states = [s.lower() for s in state_list(user_input.get(key)) if len(s) <= MAX_COMPLETE_WHEN_STATE_LENGTH]
        return stored_states(states[:MAX_TRIGGER_STATES])

    return side(CONF_TRIGGER_FROM_STATE), side(CONF_TRIGGER_TO_STATE)


class TriggerConfigMixin:
    """Shared sensor trigger configuration logic for ConfigFlow and OptionsFlow.

    Consuming classes may set ``_on_cancel`` to a callable returning
    ``ConfigFlowResult`` to enable a *go back* toggle on every mixin form.
    When ``_on_cancel`` is ``None`` (the default), no toggle is shown.
    """

    # -- attributes provided by the consuming ConfigFlow / OptionsFlow class --
    if TYPE_CHECKING:
        hass: HomeAssistant
        _current_task: dict[str, Any]
        _trigger_entity_id: str | None
        _trigger_entity_state: State | None
        _trigger_entity_ids: list[str]
        _compound_conditions: list[dict[str, Any]]
        _compound_logic: str
        _current_compound_condition: dict[str, Any]

        def async_show_form(
            self,
            *,
            step_id: str | None = None,
            data_schema: vol.Schema | None = None,
            errors: dict[str, str] | None = None,
            description_placeholders: Mapping[str, str] | None = None,
            last_step: bool | None = None,
            preview: str | None = None,
        ) -> ConfigFlowResult: ...

        def async_abort(
            self,
            *,
            reason: str,
            description_placeholders: Mapping[str, str] | None = None,
            **kwargs: Any,
        ) -> ConfigFlowResult: ...

    _on_cancel: Callable[[], ConfigFlowResult | Awaitable[ConfigFlowResult]] | None = None

    async def _mixin_check_go_back(self, user_input: dict[str, Any] | None) -> ConfigFlowResult | None:
        """Return cancel result when user checked go_back, else None.

        Handles both sync callbacks (options flow) and async callbacks
        (config flow step methods).
        """
        if user_input and user_input.get("go_back") and self._on_cancel is not None:
            result = self._on_cancel()
            if inspect.isawaitable(result):
                return await result
            return result
        return None

    def _mixin_add_go_back(self, schema_dict: dict[Any, Any]) -> dict[Any, Any]:
        """Append go_back toggle to schema dict when cancelling is enabled."""
        if self._on_cancel is not None:
            schema_dict[vol.Optional("go_back", default=False)] = selector.BooleanSelector()
        return schema_dict

    def _selected_entities(self, raw: Any) -> list[str] | None:
        """The submitted trigger entities (a list from the multi-select, a
        bare id from older forms), or None when empty or one of them does not
        exist. Shared by the trigger's and a compound condition's entity step."""
        entity_ids = raw if isinstance(raw, list) else [raw]
        if not entity_ids or any(self.hass.states.get(eid) is None for eid in entity_ids):
            return None
        return entity_ids

    def _stored_trigger(self, trigger_type: str | None = None) -> dict[str, Any]:
        """The trigger being edited, as stored (options flow; ``{}`` when
        adding one) — or ``{}`` when the edit picked another type, whose
        settings do not apply. The steps pre-fill their fields from it: they
        showed blank or default values, and saving the form unchanged reset
        the limits, hold time, from/to states, on-states, days before, the
        attribute and the entity logic (bug audit 2026-10-16, G2)."""
        stored: dict[str, Any] = (self._current_task.get("_edit_defaults") or {}).get("trigger_config") or {}
        if trigger_type is not None and stored.get("type") != trigger_type:
            return {}
        return stored

    def _apply_type_step_tail(self, tc: dict[str, Any], user_input: dict[str, Any]) -> None:
        """Persist what the four plain type steps share (DRY audit 2026-09-26 B):
        the #53 recovery flag, the trigger∧interval combinator, the any/all
        entity logic (2+ entities), the sensor schedule type and the optional
        safety interval + warning days."""
        _apply_recovery_flag(tc, user_input)
        # D#229: a single-shot state change, a threshold and a date from a
        # sensor hold until done (the rebuild carried the flag over whatever
        # type the edit chose).
        if not holds_until_done(tc):
            tc.pop(CONF_TRIGGER_HOLD_UNTIL_DONE, None)
        _apply_combinator(tc, user_input)
        if len(tc.get("entity_ids", [])) > 1:
            tc[CONF_TRIGGER_ENTITY_LOGIC] = user_input.get(CONF_TRIGGER_ENTITY_LOGIC, DEFAULT_ENTITY_LOGIC)
        self._current_task[CONF_TASK_SCHEDULE_TYPE] = ScheduleType.SENSOR_BASED
        interval = user_input.get(CONF_TASK_INTERVAL_DAYS)
        if interval and interval > 0:
            self._current_task[CONF_TASK_INTERVAL_DAYS] = interval
            apply_interval_unit(self._current_task, user_input)
        self._current_task[CONF_TASK_WARNING_DAYS] = user_input.get(CONF_TASK_WARNING_DAYS, get_default_warning_days(self.hass))

    def _type_step_tail_fields(self) -> dict[Any, Any]:
        """The form twin of ``_apply_type_step_tail``: recovery checkbox, entity
        logic, safety interval + unit, combinator and warning days — in this
        order at the end of every plain type step."""
        tc = self._current_task.get("trigger_config") or {}
        return {
            **_recovery_field(tc),
            **_entity_logic_field(tc.get("entity_ids", []), self._stored_trigger(tc.get("type"))),
            **_interval_warning_fields(self.hass, tc, self._current_task.get("_edit_defaults")),
        }

    async def _trigger_sensor_select(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        next_step: Callable[[], Awaitable[ConfigFlowResult]],
        default_entities: list[str] | None = None,
    ) -> ConfigFlowResult:
        """Core logic for sensor entity selection.

        Accepts a single entity_id or a list of entity_ids.  When multiple
        entities are selected, uses the first one for attribute discovery.
        """
        errors: dict[str, str] = {}

        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            # Validates all entities, not just the first.
            entity_ids = self._selected_entities(user_input[CONF_TRIGGER_ENTITY])
            if entity_ids is None:
                errors[CONF_TRIGGER_ENTITY] = "invalid_entity"
            else:
                self._trigger_entity_id = entity_ids[0]
                self._trigger_entity_state = self.hass.states.get(entity_ids[0])
                # Store all selected entity_ids for multi-entity support
                self._trigger_entity_ids = entity_ids
                return await next_step()

        entity_key = (
            vol.Required(CONF_TRIGGER_ENTITY, default=default_entities) if default_entities else vol.Required(CONF_TRIGGER_ENTITY)
        )
        schema_dict: dict[Any, Any] = {
            entity_key: selector.EntitySelector(
                selector.EntitySelectorConfig(
                    domain=TRIGGER_ENTITY_DOMAINS,
                    multiple=True,
                )
            ),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            errors=errors,
        )

    async def _trigger_sensor_attribute(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        next_step: Callable[[], Awaitable[ConfigFlowResult]],
        error_step_id: str,
    ) -> ConfigFlowResult:
        """Core logic for attribute selection."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            attr = user_input.get(CONF_TRIGGER_ATTRIBUTE, "_state")
            entity_ids = getattr(self, "_trigger_entity_ids", [self._trigger_entity_id])
            # Rebuilding from form fields — carry over panel-managed keys the
            # flow has no fields for, so an options-flow trigger edit doesn't
            # silently drop them (#103 class; the combinator too: the type
            # steps default their field from it, and rebuilt without it every
            # edit turned "all" back into "any").
            prev_tc = self._current_task.get("trigger_config") or {}
            self._current_task["trigger_config"] = {
                "entity_id": entity_ids[0] if entity_ids else self._trigger_entity_id,
                "entity_ids": entity_ids,
                "attribute": None if attr == "_state" else attr,
                **carried_trigger_keys(prev_tc),
            }
            return await next_step()

        # Build attribute options from entity
        state = self._trigger_entity_state
        if state is None:
            return self.async_abort(reason="entity_unavailable")
        options: list[selector.SelectOptionDict] = []

        # Add state value — always offer _state so that state_change and
        # runtime triggers work with non-numeric entities (e.g. input_boolean).
        unit = state.attributes.get("unit_of_measurement", "")
        options.append(
            selector.SelectOptionDict(
                value="_state",
                label=f"State: {state.state} {unit}".strip(),
            )
        )

        # Add the numeric attributes, the ones the panel suggests for this kind
        # of entity (hvac_action is a text) and the one the edited rule reads,
        # whatever it says now. A stored one that was not offered fell back to
        # the state, and the rule never fired again (bug round 2026-12-22, G1).
        edited = self._stored_trigger()
        stored_attr = edited.get("attribute") if self._trigger_entity_id in normalize_entity_ids(edited) else None
        offered = {*get_entity_attributes(self.hass, self._trigger_entity_id or "")["suggested_attributes"], stored_attr}
        for attr_name, attr_value in state.attributes.items():
            if attr_name.startswith("_") and attr_name != stored_attr:
                continue
            try:
                float(attr_value)
            except (ValueError, TypeError):
                if attr_name not in offered or isinstance(attr_value, (list, dict)):
                    continue
            options.append(selector.SelectOptionDict(value=attr_name, label=f"{attr_name}: {attr_value}"))
        if stored_attr and all(o["value"] != stored_attr for o in options):
            # Not reported at the moment (a device that is off leaves it out).
            options.append(selector.SelectOptionDict(value=stored_attr, label=stored_attr))

        if not options:
            # No numeric data available - show error on entity select step
            return self.async_show_form(
                step_id=error_step_id,
                data_schema=vol.Schema(
                    {
                        vol.Required(CONF_TRIGGER_ENTITY): selector.EntitySelector(
                            selector.EntitySelectorConfig(
                                domain=TRIGGER_ENTITY_DOMAINS,
                            )
                        ),
                    }
                ),
                errors={CONF_TRIGGER_ENTITY: "invalid_entity"},
            )

        current_state = state.state
        unit = state.attributes.get("unit_of_measurement", "")

        attr_default = edited.get("attribute") or "_state"
        if all(o["value"] != attr_default for o in options):
            attr_default = "_state"
        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_TRIGGER_ATTRIBUTE, default=attr_default): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=options,
                    mode=selector.SelectSelectorMode.LIST,
                )
            ),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
                "current_state": str(current_state),
                "unit": unit,
            },
        )

    async def _trigger_type_select(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        threshold_step: Callable[[], Awaitable[ConfigFlowResult]],
        counter_step: Callable[[], Awaitable[ConfigFlowResult]],
        state_change_step: Callable[[], Awaitable[ConfigFlowResult]],
        runtime_step: Callable[[], Awaitable[ConfigFlowResult]],
        due_date_step: Callable[[], Awaitable[ConfigFlowResult]],
        compound_step: Callable[[], Awaitable[ConfigFlowResult]] | None = None,
        idle_step: Callable[[], Awaitable[ConfigFlowResult]] | None = None,
        template_step: Callable[[], Awaitable[ConfigFlowResult]] | None = None,
    ) -> ConfigFlowResult:
        """Core logic for trigger type selection."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            trigger_type = user_input[CONF_TRIGGER_TYPE]
            self._current_task["trigger_config"]["type"] = trigger_type

            if trigger_type == TriggerType.THRESHOLD:
                return await threshold_step()
            if trigger_type == TriggerType.COUNTER:
                return await counter_step()
            if trigger_type == TriggerType.RUNTIME:
                return await runtime_step()
            if trigger_type == TriggerType.DUE_DATE:
                return await due_date_step()
            if trigger_type == TriggerType.IDLE and idle_step:
                return await idle_step()
            if trigger_type == TriggerType.TEMPLATE and template_step:
                return await template_step()
            if trigger_type == TriggerType.COMPOUND and compound_step:
                return await compound_step()
            return await state_change_step()

        # D#275: the idle kind only where the flow has its step, and the
        # template kind likewise.
        without = {
            kind
            for kind, step in ((TriggerType.IDLE, idle_step), (TriggerType.TEMPLATE, template_step))
            if step is None
        }
        trigger_options = [t.value for t in TriggerType if t not in without]
        stored_type = self._stored_trigger().get("type")
        type_default = stored_type if stored_type in trigger_options else TriggerType.THRESHOLD

        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_TRIGGER_TYPE, default=type_default): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=trigger_options,
                    mode=selector.SelectSelectorMode.LIST,
                    translation_key="trigger_type",
                )
            ),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
        )

    async def _trigger_threshold_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Core logic for threshold trigger configuration."""
        errors: dict[str, str] = {}

        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            above = user_input.get(CONF_TRIGGER_ABOVE)
            below = user_input.get(CONF_TRIGGER_BELOW)
            equals = user_input.get(CONF_TRIGGER_EQUALS)
            not_equals = user_input.get(CONF_TRIGGER_NOT_EQUALS)

            tc = self._current_task["trigger_config"]
            if above is None and below is None and equals is None and not_equals is None:
                errors["base"] = "invalid_threshold"
            elif threshold_limits_overlap(
                # Blank fields keep the stored value — judge the merged pair (#156).
                above if above is not None else tc.get(CONF_TRIGGER_ABOVE),
                below if below is not None else tc.get(CONF_TRIGGER_BELOW),
            ):
                errors["base"] = "overlapping_threshold"
            else:
                if above is not None:
                    tc[CONF_TRIGGER_ABOVE] = above
                if below is not None:
                    tc[CONF_TRIGGER_BELOW] = below
                if equals is not None:
                    tc[CONF_TRIGGER_EQUALS] = equals
                if not_equals is not None:
                    tc[CONF_TRIGGER_NOT_EQUALS] = not_equals
                tc[CONF_TRIGGER_FOR_MINUTES] = user_input.get(CONF_TRIGGER_FOR_MINUTES, 0)
                self._apply_type_step_tail(tc, user_input)
                return on_complete()

        # Get statistics-based suggestions
        attribute = self._current_task.get("trigger_config", {}).get("attribute", "state")
        suggestions = await async_get_threshold_suggestions(self.hass, self._trigger_entity_id, self._current_task)

        stored = self._stored_trigger(TriggerType.THRESHOLD)
        schema_fields: dict[Any, Any] = {
            **_limit_fields(stored),
            **_for_minutes_field(stored),
            **self._type_step_tail_fields(),
        }

        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_fields)),
            errors=errors,
            description_placeholders=format_threshold_placeholders(self._trigger_entity_id, attribute, suggestions),
        )

    async def _trigger_counter_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Core logic for counter trigger configuration."""
        errors: dict[str, str] = {}
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel
            if _delta_target_invalid(user_input):
                errors[CONF_TRIGGER_TARGET_VALUE] = "invalid_delta_target"

        if user_input is not None and not errors:
            tc = self._current_task["trigger_config"]
            tc[CONF_TRIGGER_TARGET_VALUE] = user_input[CONF_TRIGGER_TARGET_VALUE]
            tc[CONF_TRIGGER_DELTA_MODE] = user_input.get(CONF_TRIGGER_DELTA_MODE, False)
            # Counting start value (#102/#103): editable here since the parity
            # round — an omitted field keeps the value the attribute step
            # carried over; the backend clears stale Store state on change.
            baseline = user_input.get("trigger_baseline_value")
            if baseline is not None and baseline >= 0:
                tc["trigger_baseline_value"] = baseline
            self._apply_type_step_tail(tc, user_input)
            return on_complete()

        current_value = ""
        unit = ""
        attribute = self._current_task.get("trigger_config", {}).get("attribute", "state")

        if self._trigger_entity_state:
            state = self._trigger_entity_state
            unit = state.attributes.get("unit_of_measurement", "")
            attr = self._current_task.get("trigger_config", {}).get("attribute")
            if attr:
                current_value = str(state.attributes.get(attr, ""))
            else:
                current_value = state.state

        prev_tc = self._current_task.get("trigger_config") or {}
        # Only a start value the field accepts: a negative one stored by the
        # API came back as the default, and the form refused every save, even
        # with the field cleared (bug audit 2026-10-17, N-18).
        stored_baseline = _stored_number(prev_tc, "trigger_baseline_value", 0)
        baseline_key = (
            vol.Optional("trigger_baseline_value", default=stored_baseline)
            if stored_baseline is not None
            else vol.Optional("trigger_baseline_value")
        )
        schema_fields: dict[Any, Any] = {
            **_target_value_field(self._stored_trigger(TriggerType.COUNTER)),
            vol.Optional(
                CONF_TRIGGER_DELTA_MODE,
                default=bool(
                    ((self._current_task.get("_edit_defaults") or {}).get("trigger_config") or prev_tc).get(CONF_TRIGGER_DELTA_MODE, False)
                ),
            ): selector.BooleanSelector(),
            baseline_key: selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0,
                    mode=selector.NumberSelectorMode.BOX,
                    step="any",
                )
            ),
            **self._type_step_tail_fields(),
        }

        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_fields)),
            errors=errors,
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
                "attribute": attribute or "state",
                "current_value": current_value,
                "unit": unit,
            },
        )

    async def _trigger_state_change_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Core logic for state change trigger configuration."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            tc = self._current_task["trigger_config"]
            from_state, to_state = _states_from_input(user_input)
            if from_state:
                tc[CONF_TRIGGER_FROM_STATE] = from_state
            if to_state:
                tc[CONF_TRIGGER_TO_STATE] = to_state
            tc[CONF_TRIGGER_TARGET_CHANGES] = user_input.get(CONF_TRIGGER_TARGET_CHANGES, 1)
            # #136: the new state must HOLD this long before a change counts
            # (0 = count immediately — some sensors pulse only briefly).
            tc[CONF_TRIGGER_FOR_MINUTES] = user_input.get(CONF_TRIGGER_FOR_MINUTES, 0)
            self._apply_type_step_tail(tc, user_input)
            return on_complete()

        stored = self._stored_trigger(TriggerType.STATE_CHANGE)
        schema_fields: dict[Any, Any] = {
            vol.Optional(CONF_TRIGGER_FROM_STATE, **_suggested(state_list(stored.get(CONF_TRIGGER_FROM_STATE)) or None)): _states_selector(
                self._trigger_entity_id
            ),
            vol.Optional(CONF_TRIGGER_TO_STATE, **_suggested(state_list(stored.get(CONF_TRIGGER_TO_STATE)) or None)): _states_selector(
                self._trigger_entity_id
            ),
            **_target_changes_field(stored),
            **_for_minutes_field(stored),
            **self._type_step_tail_fields(),
        }

        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_fields)),
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
            },
        )

    async def _trigger_runtime_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Core logic for runtime trigger configuration."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            tc = self._current_task["trigger_config"]
            tc[CONF_TRIGGER_RUNTIME_HOURS] = user_input[CONF_TRIGGER_RUNTIME_HOURS]

            states = _parse_states(user_input.get(CONF_TRIGGER_ON_STATES))
            if states:
                tc[CONF_TRIGGER_ON_STATES] = states
            else:
                tc.pop(CONF_TRIGGER_ON_STATES, None)
            self._apply_type_step_tail(tc, user_input)
            return on_complete()

        # Pre-fill existing custom states for editing
        current_tc = self._current_task.get("trigger_config", {})
        stored = self._stored_trigger(TriggerType.RUNTIME)
        existing_states = current_tc.get(CONF_TRIGGER_ON_STATES) or stored.get(CONF_TRIGGER_ON_STATES) or []
        # The state selector takes/returns a LIST; the text fallback a comma string.
        default_states: Any = list(existing_states) if self._trigger_entity_id else ", ".join(existing_states)

        schema_fields: dict[Any, Any] = {
            **_runtime_hours_field(stored),
            vol.Optional(CONF_TRIGGER_ON_STATES, default=default_states): _state_selector(
                self._trigger_entity_id, multiple=True
            ),
            **self._type_step_tail_fields(),
        }

        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_fields)),
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
            },
        )

    async def _trigger_due_date_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Core logic for due-date trigger configuration."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            tc = self._current_task["trigger_config"]
            tc[CONF_TRIGGER_DAYS_BEFORE] = int(user_input.get(CONF_TRIGGER_DAYS_BEFORE) or 0)
            self._apply_type_step_tail(tc, user_input)
            return on_complete()

        state = self._trigger_entity_state
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(
                self._mixin_add_go_back({**_days_before_field(self._stored_trigger(TriggerType.DUE_DATE)), **self._type_step_tail_fields()})
            ),
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
                "current_state": state.state if state is not None else "",
            },
        )

    async def _trigger_idle_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """D#275: quiet for N days, no change or unavailable."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel
            tc = self._current_task["trigger_config"]
            tc[CONF_TRIGGER_IDLE_DAYS] = int(user_input.get(CONF_TRIGGER_IDLE_DAYS) or 7)
            if user_input.get(CONF_TRIGGER_IDLE_MODE) == IDLE_UNAVAILABLE:
                tc[CONF_TRIGGER_IDLE_MODE] = IDLE_UNAVAILABLE
            else:
                tc.pop(CONF_TRIGGER_IDLE_MODE, None)
            self._apply_type_step_tail(tc, user_input)
            return on_complete()

        state = self._trigger_entity_state
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(
                self._mixin_add_go_back({**_idle_fields(self._stored_trigger(TriggerType.IDLE)), **self._type_step_tail_fields()})
            ),
            description_placeholders={
                "entity_id": self._trigger_entity_id or "",
                "current_state": state.state if state is not None else "",
            },
        )

    async def _trigger_template_config(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """A template that gives true or false. It watches no entity: the
        entity and the attribute the steps before asked for are dropped.
        The template passes the one check every way of saving a rule uses
        (helpers/template_rule.check_value_template)."""
        errors: dict[str, str] = {}
        placeholders = {
            "example": TEMPLATE_RULE_EXAMPLE,
            "max": str(MAX_VALUE_TEMPLATE_LENGTH),
            "reason": "",
            "result": "",
        }
        stored = self._stored_trigger(TriggerType.TEMPLATE)
        shown = template_text(stored) or ""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel
            raw = user_input.get(CONF_TRIGGER_VALUE_TEMPLATE)
            check = check_value_template(self.hass, raw, stored=template_text(stored))
            if check.error is None:
                prev = self._current_task.get("trigger_config") or {}
                tc: dict[str, Any] = {"type": TriggerType.TEMPLATE, CONF_TRIGGER_VALUE_TEMPLATE: check.text}
                # The panel's choice to hold until done has no field here.
                if stored.get(CONF_TRIGGER_HOLD_UNTIL_DONE) or prev.get(CONF_TRIGGER_HOLD_UNTIL_DONE):
                    tc[CONF_TRIGGER_HOLD_UNTIL_DONE] = True
                self._current_task["trigger_config"] = tc
                self._apply_type_step_tail(tc, user_input)
                return on_complete()
            errors[CONF_TRIGGER_VALUE_TEMPLATE] = check.error.translation_key
            placeholders.update(check.error.placeholders)
            shown = raw if isinstance(raw, str) else shown

        tc_now = self._current_task.get("trigger_config") or {}
        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_TRIGGER_VALUE_TEMPLATE, **_suggested(shown)): selector.TemplateSelector(),
            # Without the any/all choice of several entities: there is none.
            **_recovery_field(tc_now),
            **_interval_warning_fields(self.hass, tc_now, self._current_task.get("_edit_defaults")),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            errors=errors,
            description_placeholders=placeholders,
        )

    # ------------------------------------------------------------------
    # Compound trigger configuration steps
    # ------------------------------------------------------------------

    async def _trigger_compound_logic(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        next_step: Callable[[], Awaitable[ConfigFlowResult]],
    ) -> ConfigFlowResult:
        """Select compound trigger logic (AND/OR)."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            logic = user_input.get(CONF_COMPOUND_LOGIC, "AND").upper()
            self._current_task["trigger_config"] = {
                "type": TriggerType.COMPOUND,
                CONF_COMPOUND_LOGIC: logic,
                CONF_COMPOUND_CONDITIONS: [],
            }
            # How the trigger and the kept safety interval combine (no
            # compound step asks: an edit reset "both required" to "whichever
            # first", audit 2026-10-17), and the detail shown with the
            # triggered task (#228): the stored choices stay.
            edited = (self._current_task.get("_edit_defaults") or {}).get("trigger_config") or {}
            self._current_task["trigger_config"].update(carried_trigger_keys(edited, COMPOUND_FLOW_CARRIED_TRIGGER_KEYS))
            _apply_recovery_flag(self._current_task["trigger_config"], user_input)
            if not hasattr(self, "_compound_conditions"):
                self._compound_conditions: list[dict[str, Any]] = []
            self._compound_conditions = []
            self._compound_logic = logic
            return await next_step()

        # An edit shows the stored logic: always "AND", a saved OR flipped.
        stored_logic = str(self._stored_trigger(TriggerType.COMPOUND).get(CONF_COMPOUND_LOGIC) or "and").lower()
        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_COMPOUND_LOGIC, default=stored_logic if stored_logic in ("and", "or") else "and"): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=[
                        selector.SelectOptionDict(
                            value="and",
                            label="AND (all conditions must trigger)",
                        ),
                        selector.SelectOptionDict(
                            value="or",
                            label="OR (any condition triggers)",
                        ),
                    ],
                    mode=selector.SelectSelectorMode.LIST,
                    translation_key="compound_logic",
                )
            ),
            **_recovery_field(self._current_task.get("trigger_config")),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
        )

    async def _trigger_compound_condition_entity(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        next_step: Callable[[], Awaitable[ConfigFlowResult]],
    ) -> ConfigFlowResult:
        """Select entity for a compound condition."""
        errors: dict[str, str] = {}

        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            entity_ids = self._selected_entities(user_input[CONF_TRIGGER_ENTITY])
            if entity_ids is None:
                errors[CONF_TRIGGER_ENTITY] = "invalid_entity"
            else:
                self._trigger_entity_id = entity_ids[0]
                self._trigger_entity_state = self.hass.states.get(entity_ids[0])
                self._trigger_entity_ids = entity_ids
                self._current_compound_condition = {
                    "entity_id": entity_ids[0],
                    "entity_ids": entity_ids,
                }
                return await next_step()

        cond_num = len(getattr(self, "_compound_conditions", [])) + 1
        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_TRIGGER_ENTITY): selector.EntitySelector(
                selector.EntitySelectorConfig(
                    domain=TRIGGER_ENTITY_DOMAINS,
                    multiple=True,
                )
            ),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            errors=errors,
            description_placeholders={"condition_num": str(cond_num)},
        )

    async def _trigger_compound_condition_type(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        threshold_step: Callable[[], Awaitable[ConfigFlowResult]],
        counter_step: Callable[[], Awaitable[ConfigFlowResult]],
        state_change_step: Callable[[], Awaitable[ConfigFlowResult]],
        runtime_step: Callable[[], Awaitable[ConfigFlowResult]],
        due_date_step: Callable[[], Awaitable[ConfigFlowResult]],
    ) -> ConfigFlowResult:
        """Select trigger type for a compound condition."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            trigger_type = user_input[CONF_TRIGGER_TYPE]
            self._current_compound_condition["type"] = trigger_type

            if trigger_type == TriggerType.THRESHOLD:
                return await threshold_step()
            if trigger_type == TriggerType.COUNTER:
                return await counter_step()
            if trigger_type == TriggerType.RUNTIME:
                return await runtime_step()
            if trigger_type == TriggerType.DUE_DATE:
                return await due_date_step()
            return await state_change_step()

        # A compound condition offers no idle kind here (the panel's does),
        # and a template is no condition of a compound anywhere.
        trigger_options = [
            t.value for t in TriggerType if t not in (TriggerType.COMPOUND, TriggerType.IDLE, TriggerType.TEMPLATE)
        ]

        schema_dict: dict[Any, Any] = {
            vol.Required(CONF_TRIGGER_TYPE, default=TriggerType.THRESHOLD): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=trigger_options,
                    mode=selector.SelectSelectorMode.LIST,
                    translation_key="trigger_type",
                )
            ),
        }
        # The title numbers the condition like the entity step before it; it
        # read "Translation Error" without the value (bug audit 2026-10-17, N-13).
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            description_placeholders={"condition_num": str(len(getattr(self, "_compound_conditions", [])) + 1)},
        )

    async def _trigger_compound_condition_config(
        self,
        user_input: dict[str, Any] | None,
        condition_type: str,
        *,
        step_id: str,
        on_complete: Callable[[], Awaitable[ConfigFlowResult]],
    ) -> ConfigFlowResult:
        """Configure a compound condition's type-specific settings."""
        cond = self._current_compound_condition
        errors: dict[str, str] = {}

        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            if condition_type == TriggerType.THRESHOLD:
                above = user_input.get(CONF_TRIGGER_ABOVE)
                below = user_input.get(CONF_TRIGGER_BELOW)
                limits = (above, below, user_input.get(CONF_TRIGGER_EQUALS), user_input.get(CONF_TRIGGER_NOT_EQUALS))
                if all(limit is None for limit in limits):
                    # A condition without any limit can never trigger; the
                    # plain threshold step refused it, the compound one saved
                    # it and the WS validator then rejected the task on its
                    # next edit (bug audit 2026-09-26).
                    errors["base"] = "invalid_threshold"
                elif threshold_limits_overlap(above, below):
                    # Store nothing from the refused attempt: a field left
                    # blank on the retry must not inherit its value (#156).
                    errors["base"] = "overlapping_threshold"
                else:
                    if above is not None:
                        cond["trigger_above"] = above
                    if below is not None:
                        cond["trigger_below"] = below
                    equals = user_input.get(CONF_TRIGGER_EQUALS)
                    if equals is not None:
                        cond["trigger_equals"] = equals
                    not_equals = user_input.get(CONF_TRIGGER_NOT_EQUALS)
                    if not_equals is not None:
                        cond["trigger_not_equals"] = not_equals
                    for_min = user_input.get(CONF_TRIGGER_FOR_MINUTES)
                    if for_min:
                        cond["trigger_for_minutes"] = for_min
            elif condition_type == TriggerType.COUNTER:
                if _delta_target_invalid(user_input):
                    errors[CONF_TRIGGER_TARGET_VALUE] = "invalid_delta_target"
                else:
                    cond["trigger_target_value"] = user_input.get(CONF_TRIGGER_TARGET_VALUE, 0)
                    cond["trigger_delta_mode"] = user_input.get(CONF_TRIGGER_DELTA_MODE, False)
            elif condition_type == TriggerType.STATE_CHANGE:
                from_state, to_state = _states_from_input(user_input)
                if from_state:
                    cond["trigger_from_state"] = from_state
                if to_state:
                    cond["trigger_to_state"] = to_state
                cond["trigger_target_changes"] = user_input.get(CONF_TRIGGER_TARGET_CHANGES, 1)
            elif condition_type == TriggerType.RUNTIME:
                cond["trigger_runtime_hours"] = user_input[CONF_TRIGGER_RUNTIME_HOURS]
                states = _parse_states(user_input.get(CONF_TRIGGER_ON_STATES))
                if states:
                    cond["trigger_on_states"] = states
            elif condition_type == TriggerType.DUE_DATE:
                cond["trigger_days_before"] = int(user_input.get(CONF_TRIGGER_DAYS_BEFORE) or 0)

            entity_ids = cond.get("entity_ids", [])
            if len(entity_ids) > 1 and user_input.get(CONF_TRIGGER_ENTITY_LOGIC):
                cond["entity_logic"] = user_input[CONF_TRIGGER_ENTITY_LOGIC]

            if not errors:
                self._compound_conditions.append(cond)
                self._current_compound_condition = {}
                return await on_complete()

        # The same field builders as the plain type steps (DRY audit
        # 2026-09-26 B) — step="any" limits included.
        schema_fields: dict[Any, Any] = {}
        if condition_type == TriggerType.THRESHOLD:
            schema_fields = {**_limit_fields(), **_for_minutes_field()}
        elif condition_type == TriggerType.COUNTER:
            schema_fields = {
                **_target_value_field(),
                vol.Optional(CONF_TRIGGER_DELTA_MODE, default=False): selector.BooleanSelector(),
            }
        elif condition_type == TriggerType.STATE_CHANGE:
            cond_entity = cond.get("entity_id")
            schema_fields = {
                vol.Optional(CONF_TRIGGER_FROM_STATE): _states_selector(cond_entity),
                vol.Optional(CONF_TRIGGER_TO_STATE): _states_selector(cond_entity),
                **_target_changes_field(),
            }
        elif condition_type == TriggerType.RUNTIME:
            schema_fields = {
                **_runtime_hours_field(),
                vol.Optional(
                    CONF_TRIGGER_ON_STATES,
                    default=[] if cond.get("entity_id") else "",
                ): _state_selector(cond.get("entity_id"), multiple=True),
            }
        elif condition_type == TriggerType.DUE_DATE:
            schema_fields = _days_before_field()

        schema_fields.update(_entity_logic_field(cond.get("entity_ids", [])))

        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_fields)),
            errors=errors,
        )

    async def _trigger_compound_review(
        self,
        user_input: dict[str, Any] | None,
        *,
        step_id: str,
        add_condition_step: Callable[[], Awaitable[ConfigFlowResult]],
        on_complete: Callable[[], ConfigFlowResult],
    ) -> ConfigFlowResult:
        """Review compound trigger conditions and optionally add more."""
        if user_input is not None:
            cancel = await self._mixin_check_go_back(user_input)
            if cancel is not None:
                return cancel

            action = user_input.get("compound_action", "finish")
            # A compound needs two conditions (the WS validator's rule); with
            # one, "finish" saved a trigger every later panel edit refused
            # (bug audit 2026-09-26) — go on to the second condition instead.
            if action == "add" or len(self._compound_conditions) < 2:
                return await add_condition_step()

            tc = self._current_task["trigger_config"]
            tc[CONF_COMPOUND_CONDITIONS] = list(self._compound_conditions)
            tc[CONF_COMPOUND_LOGIC] = self._compound_logic
            self._current_task[CONF_TASK_SCHEDULE_TYPE] = ScheduleType.SENSOR_BASED
            return on_complete()

        condition_count = len(self._compound_conditions)
        logic = getattr(self, "_compound_logic", "AND")

        options = (
            [
                # the count and logic are in the step description
                selector.SelectOptionDict(value="finish", label="Finish"),
            ]
            if condition_count >= 2
            else []
        )
        if condition_count < 5:
            options.append(
                selector.SelectOptionDict(
                    value="add",
                    label="Add another condition",
                ),
            )

        schema_dict: dict[Any, Any] = {
            vol.Required("compound_action", default="finish" if condition_count >= 2 else "add"): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=options,
                    mode=selector.SelectSelectorMode.LIST,
                    translation_key="compound_action",
                )
            ),
        }
        return self.async_show_form(
            step_id=step_id,
            data_schema=vol.Schema(self._mixin_add_go_back(schema_dict)),
            description_placeholders={
                "condition_count": str(condition_count),
                "compound_logic": logic,
            },
        )
