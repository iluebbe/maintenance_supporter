"""Task manage / edit / delete / checklist steps (mixin)."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.config_entries import ConfigFlowResult
from homeassistant.helpers import selector

from .config_flow_helpers import (
    CALENDAR_KIND_VALUES,
    ERROR_LAST_PERFORMED_FUTURE,
    SCHEDULE_TIME_KINDS,
    apply_season_ends,
    calendar_current,
    calendar_schema,
    interval_anchor_selector,
    interval_unit_selector,
    is_future_date,
    own_calendar_entity_ids,
    schedule_from_calendar_input,
    season_ends_schema,
    select_default,
)
from .const import (
    CONF_RESPONSIBLE_USER_ID,
    CONF_TASK_ASSIGNEE_POOL,
    CONF_TASK_DOCUMENTATION_URL,
    CONF_TASK_DUE_DATE,
    CONF_TASK_ENABLED,
    CONF_TASK_ICON,
    CONF_TASK_INTERVAL_ANCHOR,
    CONF_TASK_INTERVAL_DAYS,
    CONF_TASK_INTERVAL_UNIT,
    CONF_TASK_LABELS_TEXT,
    CONF_TASK_LAST_PERFORMED,
    CONF_TASK_NAME,
    CONF_TASK_NFC_TAG,
    CONF_TASK_NOTES,
    CONF_TASK_NOTIFY_ICON,
    CONF_TASK_PRIORITY,
    CONF_TASK_READING_UNIT,
    CONF_TASK_ROTATION_STRATEGY,
    CONF_TASK_SCHEDULE_TIME,
    CONF_TASK_TYPE,
    CONF_TASK_WARNING_DAYS,
    CONF_TASKS,
    DEFAULT_INTERVAL_DAYS,
    MAX_CHECKLIST_ITEM_LENGTH,
    MAX_CHECKLIST_ITEMS,
    ROTATION_STRATEGIES,
    MaintenanceTypeEnum,
    ScheduleType,
)
from .helpers.aggregate import check_nfc_tag_duplicate, get_runtime_data, merged_tasks, store_of
from .helpers.dates import normalize_hhmm
from .helpers.global_options import get_default_warning_days, is_schedule_time_enabled
from .helpers.notify_icons import is_valid_icon
from .helpers.pause import write_anchor
from .helpers.phases import apply_phase_fields, clamp_phase_cursor, parse_phases_text, phases_to_text
from .helpers.reading_slots import parse_reading_slots_text, reading_slots_text
from .helpers.sanitize import cap_task_fields, parse_labels_text
from .helpers.schedule import (
    keep_month_filter,
    read_legacy_fields,
)
from .helpers.task_fields import (
    EARLIEST_COMPLETION_RANGE,
    INTERVAL_DAYS_RANGE,
    TASK_PRIORITIES,
    WARNING_DAYS_RANGE,
)
from .helpers.task_persist import async_delete_task

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant


class _OptionalTimeSelector(selector.TimeSelector):
    """TimeSelector that also accepts "".

    The schedule_time field defaults to "" (no time stored) and is cleared by
    submitting "" — a bare TimeSelector rejects both, which 400s every save of
    the untouched form. Wrapping in vol.Any is no option: voluptuous_serialize
    cannot convert it and the form itself would 500. Subclassing keeps the
    serialized schema a plain time selector."""

    def __call__(self, data: Any) -> Any:
        if data == "":
            return ""
        return super().__call__(data)


class TaskCrudMixin:
    """Manage, edit, delete tasks + checklist editing."""

    # -- provided by the assembled MaintenanceOptionsFlow --
    if TYPE_CHECKING:
        hass: HomeAssistant
        config_entry: ConfigEntry

        def _get_global_options(self) -> dict[str, Any]: ...
        def _show_init_menu(self) -> ConfigFlowResult: ...
        def _show_task_action_menu(self) -> ConfigFlowResult: ...
        def _task_gone(self) -> ConfigFlowResult | None: ...
        def _update_config_entry(self, new_data: dict[str, Any]) -> None: ...
        def async_show_form(self, **kwargs: Any) -> ConfigFlowResult: ...

        _flow_reload: bool

    async def async_step_manage_tasks(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """List and manage existing tasks."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_init_menu()
            selected = user_input.get("selected_task")
            if selected and selected in tasks_data:
                self._selected_task_id = selected
                return await self.async_step_task_action()
            return self._show_init_menu()

        task_options = [
            selector.SelectOptionDict(
                value=task_id,
                label=f"{task.get('name', 'Unknown')} ({task.get('type', 'custom')})",
            )
            for task_id, task in tasks_data.items()
        ]

        if not task_options:
            return self._show_init_menu()

        return self.async_show_form(
            step_id="manage_tasks",
            data_schema=vol.Schema(
                {
                    vol.Required("selected_task"): selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=task_options,
                            mode=selector.SelectSelectorMode.LIST,
                        )
                    ),
                    vol.Optional("go_back", default=False): selector.BooleanSelector(),
                }
            ),
        )

    async def async_step_task_action(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show actions for selected task."""
        return self._show_task_action_menu()

    async def async_step_edit_task(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Edit an existing task."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})
        # last_performed is DYNAMIC state: the Store is its system of record.
        # The form used to pre-fill it from the static entry.data copy, which
        # a completion never updates — any later save (a rename) submitted
        # that stale date back and rolled the completion anchor (and its
        # postpone) back (bug audit 2026-09-27). Pre-fill from the merged
        # view and write only a CHANGED date.
        current_lp = (merged_tasks(self.config_entry).get(self._selected_task_id or "") or {}).get(CONF_TASK_LAST_PERFORMED)

        errors: dict[str, str] = {}

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_task_action_menu()

            # Validate NFC tag uniqueness before saving — a CHANGED tag only:
            # the panel allows a shared tag (with a warning), and then every
            # later edit of either task was refused here (bug audit
            # 2026-10-16, G11).
            nfc_val = (user_input.get(CONF_TASK_NFC_TAG) or "").strip()
            stored_nfc = ((self.config_entry.data.get(CONF_TASKS) or {}).get(self._selected_task_id or "") or {}).get(CONF_TASK_NFC_TAG)
            if nfc_val and nfc_val != stored_nfc:
                dup_warn = check_nfc_tag_duplicate(
                    self.hass,
                    nfc_val,
                    exclude_task_id=self._selected_task_id,
                )
                if dup_warn:
                    errors[CONF_TASK_NFC_TAG] = "nfc_tag_duplicate"

            # #185: per-task notification icon — "" clears the override, a
            # malformed value is refused (same rule as the WS write paths).
            notify_icon_val = (user_input.get(CONF_TASK_NOTIFY_ICON) or "").strip()
            if notify_icon_val:
                if not is_valid_icon(notify_icon_val):
                    errors[CONF_TASK_NOTIFY_ICON] = "invalid_notify_icon"

            # A last-performed date is a day the work WAS done (bug audit
            # 2026-09-27: a future one overflowed the schedule math).
            if is_future_date(user_input.get(CONF_TASK_LAST_PERFORMED)):
                errors[CONF_TASK_LAST_PERFORMED] = ERROR_LAST_PERFORMED_FUTURE

            if not errors:
                gone = self._task_gone()
                if gone is not None:
                    return gone
                new_data = dict(self.config_entry.data)
                new_tasks = dict(new_data.get(CONF_TASKS, {}))
                updated_task = dict(new_tasks.get(self._selected_task_id or "", {}))

                # Trimmed; a name of spaces keeps the old one (BI5-A11).
                updated_task["name"] = str(user_input.get(CONF_TASK_NAME) or "").strip() or updated_task.get("name")
                updated_task["type"] = user_input.get(CONF_TASK_TYPE, updated_task.get("type"))
                if user_input.get(CONF_TASK_INTERVAL_DAYS):
                    updated_task["interval_days"] = int(user_input[CONF_TASK_INTERVAL_DAYS])
                if CONF_TASK_INTERVAL_UNIT in user_input:
                    unit = user_input[CONF_TASK_INTERVAL_UNIT]
                    if unit and unit != "days":
                        updated_task["interval_unit"] = unit
                    else:
                        updated_task.pop("interval_unit", None)
                if user_input.get(CONF_TASK_DUE_DATE):
                    updated_task["due_date"] = str(user_input[CONF_TASK_DUE_DATE])
                if CONF_TASK_INTERVAL_ANCHOR in user_input:
                    updated_task["interval_anchor"] = user_input[CONF_TASK_INTERVAL_ANCHOR]
                # Calendar kinds: rebuild the nested schedule from the form fields
                # (normalize, in _update_config_entry, treats it as authoritative).
                edit_kind = read_legacy_fields(task)["schedule_type"]
                if edit_kind in CALENDAR_KIND_VALUES:
                    schedule = schedule_from_calendar_input(edit_kind, user_input)
                    if schedule is not None:
                        # The form has no month field: keep a yearly task yearly.
                        keep_month_filter(schedule, schedule, task.get("schedule"))
                        for key in ("interval_days", "interval_unit", "interval_anchor", "due_date"):
                            updated_task.pop(key, None)
                        updated_task["schedule"] = schedule
                # Seasonal window + finite-series end (recurring kinds). Calendar
                # kinds carry them on their nested schedule; interval tasks get a
                # minimal authoritative nested schedule only when extras are set
                # (the backend carries them onto the flat-derived interval).
                if edit_kind in CALENDAR_KIND_VALUES and isinstance(updated_task.get("schedule"), dict):
                    apply_season_ends(updated_task["schedule"], user_input)
                elif edit_kind == ScheduleType.TIME_BASED:
                    extras: dict[str, Any] = {}
                    apply_season_ends(extras, user_input)
                    if extras:
                        updated_task["schedule"] = {"kind": "interval", **extras}
                    else:
                        updated_task.pop("schedule", None)
                # schedule_time only present when global advanced flag is on. The
                # form carries the stored time as a SUGGESTED value, and the
                # frontend leaves a cleared time field out of the submission —
                # absence of an offered field therefore clears (audit 2026-09-29:
                # with default=<stored> the time could never be removed here).
                time_offered = (
                    is_schedule_time_enabled(self.hass)
                    and read_legacy_fields(task)["schedule_type"] in SCHEDULE_TIME_KINDS
                )
                if CONF_TASK_SCHEDULE_TIME not in user_input and time_offered:
                    updated_task.pop("schedule_time", None)
                if CONF_TASK_SCHEDULE_TIME in user_input:
                    # HA's TimeSelector serialises "HH:MM:SS"; stored form is
                    # the canonical "HH:MM" (helpers.dates.normalize_hhmm).
                    sched_time = normalize_hhmm(user_input.get(CONF_TASK_SCHEDULE_TIME))
                    if sched_time:
                        updated_task["schedule_time"] = sched_time
                    else:
                        updated_task.pop("schedule_time", None)
                updated_task["warning_days"] = int(
                    user_input.get(
                        CONF_TASK_WARNING_DAYS,
                        updated_task.get("warning_days", get_default_warning_days(self.hass)),
                    )
                )
                updated_task[CONF_TASK_ENABLED] = user_input.get(CONF_TASK_ENABLED, updated_task.get(CONF_TASK_ENABLED, True))
                # Notes / link are pre-filled as suggested values, so an
                # emptied field arrives absent — and now clears. Before, the
                # handler only ever SET them and the form's ``default=`` put
                # the stored text back anyway (bug audit 2026-09-26).
                if user_input.get(CONF_TASK_NOTES):
                    updated_task[CONF_TASK_NOTES] = user_input[CONF_TASK_NOTES]
                else:
                    updated_task.pop(CONF_TASK_NOTES, None)
                if user_input.get(CONF_TASK_DOCUMENTATION_URL):
                    updated_task[CONF_TASK_DOCUMENTATION_URL] = user_input[CONF_TASK_DOCUMENTATION_URL]
                else:
                    updated_task.pop(CONF_TASK_DOCUMENTATION_URL, None)
                submitted_lp = str(user_input[CONF_TASK_LAST_PERFORMED]) if user_input.get(CONF_TASK_LAST_PERFORMED) else None
                # Emptied, the task was never done, as the field's help says
                # (bug round 2026-12-22, G6).
                lp_changed = submitted_lp != (current_lp or None)
                if lp_changed:
                    write_anchor(updated_task, submitted_lp)
                # Only when the form showed them (two active users or more):
                # not shown, they read as cleared and every save dissolved
                # the shared list (bug audit 2026-10-16, G12).
                if getattr(self, "_edit_pool_shown", True):
                    pool = user_input.get(CONF_TASK_ASSIGNEE_POOL, [])
                    if pool:
                        updated_task["assignee_pool"] = pool
                    else:
                        updated_task.pop("assignee_pool", None)
                    rot = user_input.get(CONF_TASK_ROTATION_STRATEGY, "")
                    if rot:
                        updated_task["rotation_strategy"] = rot
                    else:
                        updated_task.pop("rotation_strategy", None)
                ecd = user_input.get("earliest_completion_days")
                if ecd is not None and ecd != "":
                    updated_task["earliest_completion_days"] = int(ecd)
                else:
                    updated_task.pop("earliest_completion_days", None)
                resp_user = user_input.get(CONF_RESPONSIBLE_USER_ID, "")
                if resp_user:
                    updated_task[CONF_RESPONSIBLE_USER_ID] = resp_user
                else:
                    updated_task.pop(CONF_RESPONSIBLE_USER_ID, None)
                icon_val = user_input.get(CONF_TASK_ICON, "")
                updated_task[CONF_TASK_PRIORITY] = user_input.get(CONF_TASK_PRIORITY, "normal")
                labels_text = user_input.get(CONF_TASK_LABELS_TEXT, "")
                if labels_text.strip():
                    updated_task["labels"] = parse_labels_text(labels_text)
                else:
                    updated_task.pop("labels", None)
                if icon_val:
                    updated_task[CONF_TASK_ICON] = icon_val
                else:
                    updated_task.pop(CONF_TASK_ICON, None)
                if notify_icon_val:
                    updated_task[CONF_TASK_NOTIFY_ICON] = notify_icon_val
                else:
                    updated_task.pop(CONF_TASK_NOTIFY_ICON, None)
                if nfc_val:
                    updated_task[CONF_TASK_NFC_TAG] = nfc_val
                else:
                    updated_task.pop(CONF_TASK_NFC_TAG, None)
                # Proof of presence: completion only via NFC/QR scan.
                updated_task["require_tag_scan"] = bool(user_input.get("require_tag_scan"))
                # v2.20 (#83): reading unit — an emptied field clears it.
                ru = (user_input.get(CONF_TASK_READING_UNIT) or "").strip()
                if ru:
                    updated_task[CONF_TASK_READING_UNIT] = ru
                else:
                    updated_task.pop(CONF_TASK_READING_UNIT, None)
                # #161 phase 2: reading slots, one "Name | Unit" per line. Ids
                # are kept for lines whose name already exists (delta chain).
                # Absent = the textarea was emptied (suggested value, see the form).
                slots = parse_reading_slots_text(user_input.get("readings_text") or "", task.get("readings"))
                if slots:
                    updated_task["readings"] = slots
                else:
                    updated_task.pop("readings", None)

                # The form has no completion-action fields: the stored action
                # keeps the user it runs as (bug audit 2026-09-27 — stripping
                # it let the action run with system rights after any edit).
                cap_task_fields(updated_task, keep_action_owner=True)
                new_tasks[self._selected_task_id or ""] = updated_task
                new_data[CONF_TASKS] = new_tasks
                self._update_config_entry(new_data)

                # last_performed is DYNAMIC state: the Store's value overlays
                # the static copy in the merge, so the edit above was masked
                # for every task that had ever been completed. Write the
                # Store too — but only a date the user actually CHANGED: the
                # form re-submits the pre-filled one on every save, and
                # writing it (with clear_modifiers) rolled completions and
                # postpones back (bug audit 2026-09-27).
                if lp_changed and self._selected_task_id:
                    lp_store = store_of(self.config_entry)
                    if lp_store is not None:
                        lp_store.set_anchor(
                            self._selected_task_id,
                            submitted_lp,
                            clear_modifiers=submitted_lp != lp_store.get_last_performed(self._selected_task_id),
                        )
                        lp_store.async_delay_save()
                        # D#321: done on that day for the tasks waiting for it.
                        runtime = get_runtime_data(self.hass, self.config_entry.entry_id)
                        if runtime is not None and runtime.coordinator is not None:
                            self.hass.async_create_task(runtime.coordinator.async_done_day_moved(self._selected_task_id))

                return self._show_task_action_menu()

        type_options = [t.value for t in MaintenanceTypeEnum]

        # Clearable text fields carry the stored value as a SUGGESTED value:
        # the frontend leaves an emptied field out of the submission, and a
        # ``default=<stored>`` then re-inserted it — notes, the link, the
        # icons, the NFC tag, the unit and the labels could never be removed
        # here (bug audit 2026-09-26). The handler treats absence as "clear".
        def _suggested(key: str, value: Any) -> vol.Optional:
            return vol.Optional(key, description={"suggested_value": value}) if value else vol.Optional(key)

        last_performed_key = _suggested(CONF_TASK_LAST_PERFORMED, current_lp)
        notes_key = _suggested(CONF_TASK_NOTES, task.get(CONF_TASK_NOTES))
        doc_url_key = _suggested(CONF_TASK_DOCUMENTATION_URL, task.get(CONF_TASK_DOCUMENTATION_URL))
        icon_key = _suggested(CONF_TASK_ICON, task.get(CONF_TASK_ICON))
        # #185: push-notification icon override (empty = the type's default).
        notify_icon_key = _suggested(CONF_TASK_NOTIFY_ICON, task.get(CONF_TASK_NOTIFY_ICON))
        nfc_tag_key = _suggested(CONF_TASK_NFC_TAG, task.get(CONF_TASK_NFC_TAG))
        reading_unit_key = _suggested(CONF_TASK_READING_UNIT, task.get(CONF_TASK_READING_UNIT))
        labels_key = _suggested(CONF_TASK_LABELS_TEXT, ", ".join(task.get("labels") or []))
        # Either storage shape: a one-time task saved as a nested schedule
        # has no flat due_date, and its date was not pre-filled (bug audit
        # 2026-10-16, G6).
        stored_due = read_legacy_fields(task)["due_date"]
        due_date_key = vol.Required(CONF_TASK_DUE_DATE, default=stored_due) if stored_due else vol.Required(CONF_TASK_DUE_DATE)
        # Build user dropdown options
        users = await self.hass.auth.async_get_users()
        user_options = [selector.SelectOptionDict(value="", label="\u2014")]
        # Somebody on the task whose account is switched off stays on it, as
        # the panel has it: not offered, any save here took them off for good
        # (bug round 2026-12-22, G3).
        on_task = {task.get(CONF_RESPONSIBLE_USER_ID), *(task.get("assignee_pool") or []), *(task.get("weekday_assignees") or {})}
        for user in users:
            if user.system_generated or not (user.is_active or user.id in on_task):
                continue
            user_options.append(selector.SelectOptionDict(value=user.id, label=user.name or user.id))

        # Guard every select default (config_flow_helpers.select_default): a
        # stored None, or a user since deleted (hence no longer in the
        # dropdown), would fail the select's own validation and 400 the whole
        # form on save.
        # suggested, not default: choosing "—" leaves the field out of the
        # submission and a default put the stored person back — nobody could
        # be unassigned here (bug audit 2026-10-16, G7). Absence = cleared.
        user_id_key = vol.Optional(
            CONF_RESPONSIBLE_USER_ID,
            description={"suggested_value": select_default(task.get(CONF_RESPONSIBLE_USER_ID), user_options)},
        )
        # Rotation pool options = the real users (no empty sentinel).
        pool_options = [o for o in user_options if o["value"]]
        self._edit_pool_shown = sum(user.is_active and not user.system_generated for user in users) >= 2
        pool_default = select_default(task.get("assignee_pool") or [], pool_options)
        rotation_default = select_default(task.get("rotation_strategy"), ["", *ROTATION_STRATEGIES])
        # A task created over the WS API may carry a free-text type the
        # dropdown does not list — offer it, or the form could never be saved
        # without silently retyping the task.
        stored_type = task.get("type")
        if isinstance(stored_type, str) and stored_type and stored_type not in type_options:
            type_options.append(stored_type)
        # Completion window (optional): only carry a default when one is stored,
        # so the NumberSelector renders empty for the "no restriction" case.
        ecd_stored = task.get("earliest_completion_days")
        ecd_key = (
            vol.Optional("earliest_completion_days")
            if ecd_stored is None
            # suggested, not default: an emptied number field is left out of
            # the submission and a default re-inserted the stored window
            # (audit 2026-09-29) — the handler reads absence as "no window".
            else vol.Optional("earliest_completion_days", description={"suggested_value": ecd_stored})
        )

        # Prefill the recurrence from whichever storage shape this task uses
        # (flat v2.6.x or nested `schedule`). Reading raw flat keys here would
        # silently reset a migrated task's interval on the next save (issue #58).
        sched = read_legacy_fields(task)

        return self.async_show_form(
            step_id="edit_task",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_TASK_NAME, default=task.get("name", "")): selector.TextSelector(
                        selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT)
                    ),
                    vol.Required(CONF_TASK_TYPE, default=task.get("type", MaintenanceTypeEnum.CLEANING)): selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=type_options,
                            mode=selector.SelectSelectorMode.DROPDOWN,
                            translation_key="maintenance_type",
                        )
                    ),
                    **(
                        {
                            vol.Optional(
                                CONF_TASK_INTERVAL_DAYS,
                                default=sched["interval_days"] or DEFAULT_INTERVAL_DAYS,
                            ): selector.NumberSelector(
                                selector.NumberSelectorConfig(
                                    min=INTERVAL_DAYS_RANGE[0],
                                    max=INTERVAL_DAYS_RANGE[1],
                                    step=1,
                                    mode=selector.NumberSelectorMode.BOX,
                                )
                            ),
                            vol.Optional(
                                CONF_TASK_INTERVAL_UNIT,
                                default=sched["interval_unit"],
                            ): interval_unit_selector(),
                            vol.Optional(
                                CONF_TASK_INTERVAL_ANCHOR,
                                default=sched["interval_anchor"],
                            ): interval_anchor_selector(),
                        }
                        if sched["schedule_type"] == ScheduleType.TIME_BASED
                        else dict[Any, Any]()
                    ),
                    **(
                        {due_date_key: selector.DateSelector()}
                        if sched["schedule_type"] == ScheduleType.ONE_TIME
                        else dict[Any, Any]()
                    ),
                    # Calendar kinds (Phase 4): per-kind fields, prefilled from
                    # the task's nested schedule.
                    **(
                        calendar_schema(sched["schedule_type"], calendar_current(task), exclude=own_calendar_entity_ids(self.hass)).schema
                        if sched["schedule_type"] in CALENDAR_KIND_VALUES
                        else dict[Any, Any]()
                    ),
                    # Seasonal window + finite-series end — recurring kinds only.
                    **(
                        season_ends_schema(task.get("schedule"))
                        if sched["schedule_type"] == ScheduleType.TIME_BASED or sched["schedule_type"] in CALENDAR_KIND_VALUES
                        else dict[Any, Any]()
                    ),
                    # Time of day (#168): every date-driven kind — "each Sunday at
                    # 21:00" needs it as much as a 7-day interval does. Only present
                    # while the global advanced flag is on; clear by submitting "".
                    **(
                        {
                            (
                                vol.Optional(CONF_TASK_SCHEDULE_TIME, description={"suggested_value": task["schedule_time"]})
                                if task.get("schedule_time")
                                else vol.Optional(CONF_TASK_SCHEDULE_TIME)
                            ): _OptionalTimeSelector(),
                        }
                        if is_schedule_time_enabled(self.hass)
                        and sched["schedule_type"] in SCHEDULE_TIME_KINDS
                        else dict[Any, Any]()
                    ),
                    vol.Optional(
                        CONF_TASK_WARNING_DAYS,
                        default=task.get("warning_days", get_default_warning_days(self.hass)),
                    ): selector.NumberSelector(
                        selector.NumberSelectorConfig(
                            min=WARNING_DAYS_RANGE[0], max=WARNING_DAYS_RANGE[1], step=1, mode=selector.NumberSelectorMode.BOX
                        )
                    ),
                    ecd_key: selector.NumberSelector(
                        selector.NumberSelectorConfig(
                            min=EARLIEST_COMPLETION_RANGE[0],
                            max=EARLIEST_COMPLETION_RANGE[1],
                            step=1,
                            mode=selector.NumberSelectorMode.BOX,
                        )
                    ),
                    vol.Optional(
                        CONF_TASK_ENABLED,
                        default=task.get(CONF_TASK_ENABLED, True),
                    ): selector.BooleanSelector(),
                    notes_key: selector.TextSelector(
                        selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT, multiline=True)
                    ),
                    doc_url_key: selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.URL)),
                    last_performed_key: selector.DateSelector(),
                    user_id_key: selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=user_options,
                            mode=selector.SelectSelectorMode.DROPDOWN,
                        )
                    ),
                    **(
                        {
                            vol.Optional(CONF_TASK_ASSIGNEE_POOL, description={"suggested_value": pool_default}): selector.SelectSelector(
                                selector.SelectSelectorConfig(
                                    options=pool_options,
                                    mode=selector.SelectSelectorMode.LIST,
                                    multiple=True,
                                )
                            ),
                            vol.Optional(CONF_TASK_ROTATION_STRATEGY, description={"suggested_value": rotation_default}): selector.SelectSelector(
                                selector.SelectSelectorConfig(
                                    options=["", *ROTATION_STRATEGIES],
                                    mode=selector.SelectSelectorMode.DROPDOWN,
                                    translation_key="rotation_strategy",
                                )
                            ),
                        }
                        if self._edit_pool_shown
                        else dict[Any, Any]()
                    ),
                    icon_key: selector.IconSelector(),
                    notify_icon_key: selector.IconSelector(),
                    # Guarded: an imported value outside the three made the
                    # form unsaveable (bug audit 2026-10-16).
                    vol.Optional(
                        CONF_TASK_PRIORITY, default=select_default(task.get(CONF_TASK_PRIORITY), list(TASK_PRIORITIES), "normal")
                    ): selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=list(TASK_PRIORITIES),
                            mode=selector.SelectSelectorMode.DROPDOWN,
                            translation_key="task_priority",
                        )
                    ),
                    labels_key: selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT)),
                    nfc_tag_key: selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT)),
                    vol.Optional("require_tag_scan", default=bool(task.get("require_tag_scan"))): selector.BooleanSelector(),
                    reading_unit_key: selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT)),
                    _suggested("readings_text", reading_slots_text(task.get("readings"))): selector.TextSelector(
                        selector.TextSelectorConfig(type=selector.TextSelectorType.TEXT, multiline=True)
                    ),
                    vol.Optional("go_back", default=False): selector.BooleanSelector(),
                }
            ),
            errors=errors,
            description_placeholders={
                "task_name": task.get("name", ""),
            },
        )

    async def async_step_edit_checklist(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Edit the checklist for a task."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_task_action_menu()

            # Parse textarea: one step per line, strip empty lines.
            # Per-item length and total-count caps mirror the WS schema so
            # neither path can grow ConfigEntry.data without bound.
            raw = user_input.get("checklist_text", "")
            items = [line.strip()[:MAX_CHECKLIST_ITEM_LENGTH] for line in raw.splitlines() if line.strip()][:MAX_CHECKLIST_ITEMS]

            gone = self._task_gone()
            if gone is not None:
                return gone
            new_data = dict(self.config_entry.data)
            new_tasks = dict(new_data.get(CONF_TASKS, {}))
            updated_task = dict(new_tasks.get(self._selected_task_id or "", {}))
            updated_task["checklist"] = items
            new_tasks[self._selected_task_id or ""] = updated_task
            new_data[CONF_TASKS] = new_tasks
            self._update_config_entry(new_data)

            return self._show_task_action_menu()

        current_checklist = task.get("checklist", [])
        default_text = "\n".join(current_checklist)

        return self.async_show_form(
            step_id="edit_checklist",
            data_schema=vol.Schema(
                {
                    (
                        vol.Optional("checklist_text", description={"suggested_value": default_text})
                        if default_text
                        else vol.Optional("checklist_text")
                    ): selector.TextSelector(
                        selector.TextSelectorConfig(
                            type=selector.TextSelectorType.TEXT,
                            multiline=True,
                        )
                    ),
                    vol.Optional("go_back", default=False): selector.BooleanSelector(),
                }
            ),
            description_placeholders={
                "task_name": task.get("name", ""),
            },
        )

    async def async_step_edit_phases(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Minimal cycle-phase editor (#139): one textarea, one line per
        sequence step, optional per-phase checklist as "Name: item; item".

        Names matching existing phases keep their ids (history phase_id and
        the Store cursor stay stable) AND their panel-only overrides (parts /
        required fields). Sanitizing + storage go through the SAME
        ``apply_phase_fields`` as the WS write path, and the Store cursor is
        clamped the same way ws_update_task clamps it.
        """
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_task_action_menu()

            raw_defs, raw_seq = parse_phases_text(
                user_input.get("phases_text", ""), task.get("phases") or {}
            )
            gone = self._task_gone()
            if gone is not None:
                return gone
            new_data = dict(self.config_entry.data)
            new_tasks = dict(new_data.get(CONF_TASKS, {}))
            updated_task = dict(new_tasks.get(self._selected_task_id or "", {}))
            apply_phase_fields(self.hass, self.config_entry, updated_task, raw_defs, raw_seq)
            new_tasks[self._selected_task_id or ""] = updated_task
            new_data[CONF_TASKS] = new_tasks
            self._update_config_entry(new_data)

            # Clamp/clear the Store cursor against the edited sequence —
            # the Store wins on restore, so an out-of-range cursor would
            # otherwise survive this edit forever (same block as ws_update).
            store = store_of(self.config_entry)
            if store is not None and self._selected_task_id:
                seq = updated_task.get("phase_sequence") or []
                if seq:
                    cur = store.get_task_state(self._selected_task_id).get("phase_cursor", 0)
                    store.set_phase_cursor(self._selected_task_id, clamp_phase_cursor(cur, len(seq)))
                else:
                    store.get_task_state(self._selected_task_id).pop("phase_cursor", None)
                store.async_delay_save()

            return self._show_task_action_menu()

        default_text = phases_to_text(task.get("phases") or {}, task.get("phase_sequence") or [])

        return self.async_show_form(
            step_id="edit_phases",
            data_schema=vol.Schema(
                {
                    (
                        vol.Optional("phases_text", description={"suggested_value": default_text})
                        if default_text
                        else vol.Optional("phases_text")
                    ): selector.TextSelector(
                        selector.TextSelectorConfig(
                            type=selector.TextSelectorType.TEXT,
                            multiline=True,
                        )
                    ),
                    vol.Optional("go_back", default=False): selector.BooleanSelector(),
                }
            ),
            description_placeholders={
                "task_name": task.get("name", ""),
            },
        )

    async def async_step_delete_task(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Confirm and delete a task."""
        tasks_data = self.config_entry.data.get(CONF_TASKS, {})
        task = tasks_data.get(self._selected_task_id or "", {})

        if user_input is not None:
            if user_input.get("go_back"):
                return self._show_task_action_menu()

            if user_input.get("confirm"):
                # Delegate to the shared delete helper so this surface gets
                # the SAME side-state cleanup as the WS command and the
                # delete_task service (Store, notification state, registry
                # entries, group refs, vacation exempt list, repair issues).
                # The inline copy this replaced missed most of those.
                if self._selected_task_id:
                    await async_delete_task(self.hass, self.config_entry, self._selected_task_id)
                    self._flow_reload = True  # one task fewer

                return self._show_init_menu()

            return self._show_task_action_menu()

        return self.async_show_form(
            step_id="delete_task",
            data_schema=vol.Schema(
                {
                    vol.Required("confirm", default=False): selector.BooleanSelector(),
                    vol.Optional("go_back", default=False): selector.BooleanSelector(),
                }
            ),
            description_placeholders={
                "task_name": task.get("name", ""),
            },
        )
