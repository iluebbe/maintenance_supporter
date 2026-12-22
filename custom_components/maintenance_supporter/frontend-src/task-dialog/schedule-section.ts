/** Task dialog, the schedule section: the schedule type and its fields per
 *  kind (interval, weekdays, nth weekday, day of month, HA calendar, one
 *  date), season and series end, the "next dates" preview, warning and
 *  earliest-completion days, adaptive scheduling. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { selectField, selectIsHa } from "../helpers/select-field";
import { EWA_ALPHA_RANGE, SCHEDULE_OFFSET_MAX_DAYS, WARNING_DAYS_RANGE } from "../helpers/setting-ranges";
import { formatDate, monthName, t, weekdayName } from "../styles";
import { renderUnitSelect, section } from "./fields";
import type { FieldsHost } from "./fields";
import { missingInterval, missingWeekdays, showsKeptDate } from "./form-state";
import type { HostOf } from "./host";
import { CALENDAR_KINDS, SCHEDULE_TIME_KINDS, SCHEDULE_TYPE_KEYS } from "./vocab";

/** What this module reads and sets of the dialog. */
export type ScheduleHost = HostOf<
  | "_adaptiveAlpha" | "_adaptiveEnabled" | "adaptiveFeature" | "_adaptiveMax" | "_adaptiveMin"
  | "_adaptiveOpen" | "_adaptivePrediction" | "_adaptiveSeasonal" | "_adaptiveWasEnabled" | "_calendarEntity"
  | "_calMonths" | "_calOffset" | "_domBusiness" | "_domDay" | "_domLastDay" | "_dueDate"
  | "_earliestCompletionDays" | "_endsCount" | "_endsMode" | "_endsUntil" | "_entityPickerFallback" | "hass"
  | "_intervalAnchor" | "_intervalDays" | "_keepsDate" | "_lang" | "_lastPerformed" | "_nth" | "_nthWeekday"
  | "_schedulePreview" | "_schedulePreviewEnded" | "_scheduleTime" | "scheduleTimeEnabled"
  | "_scheduleTimeOn" | "_scheduleType" | "seasonalFeature" | "_seasonMonths" | "_setScheduleType"
  | "_toggleCalMonth" | "_toggleSeasonMonth" | "_toggleWeekday" | "_warningDays" | "_weekdays"
> & FieldsHost;

/** Short localized weekday names (0=Mon … 6=Sun) — uses the shared weekdayName (DRY). */
function weekdayNames(lang?: string): string[] {
  return Array.from({ length: 7 }, (_, i) => weekdayName(i, lang, "short"));
}

/** Short localized month names, indexed 0=Jan … 11=Dec. */
function monthNames(lang?: string): string[] {
  return Array.from({ length: 12 }, (_, i) => monthName(i, lang, "short"));
}

export function renderScheduleSection(host: ScheduleHost, L: string) {
  return section("schedule-section", t("task_section_schedule", L), html`
        <div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("schedule_type", L)}</label>`}
          ${selectField({ label: t("schedule_type", L), value: host._scheduleType, onChange: (e: Event) => host._setScheduleType((e.target as HTMLSelectElement).value) }, html`
            ${SCHEDULE_TYPE_KEYS.map(
              (key) => html`<option value=${key} ?selected=${key === host._scheduleType}>${t(key, L)}</option>`
            )}
          `)}
        </div>
        ${host._scheduleType === "time_based"
          ? html`
              <ms-textfield
                label="${t("interval_value", L)}"
                type="number"
                .value=${host._intervalDays}
                @input=${(e: Event) => (host._intervalDays = (e.target as HTMLInputElement).value)}
              ></ms-textfield>
              ${missingInterval(host) ? html`<div class="field-help interval-required">${t("interval_required", L)}</div>` : nothing}
              ${renderUnitSelect(host)}
              <div class="select-row">
                ${selectIsHa() ? nothing : html`<label>${t("interval_anchor", L)}</label>`}
                ${selectField({ label: t("interval_anchor", L), value: host._intervalAnchor, onChange: (e: Event) => (host._intervalAnchor = (e.target as HTMLSelectElement).value as "completion" | "planned") }, html`
                  <option value="completion" ?selected=${host._intervalAnchor === "completion"}>${t("anchor_completion", L)}</option>
                  <option value="planned" ?selected=${host._intervalAnchor === "planned"}>${t("anchor_planned", L)}</option>
                `)}
                <div class="field-help anchor-help">${t("interval_anchor_hint", L)}</div>
              </div>
            `
          : nothing}
        ${renderCalendarFields(host)}
        ${host._scheduleType === "one_time" || showsKeptDate(host)
          ? html`
              <ms-date-field
                class="due-date-field"
                kind="date"
                .hass=${host.hass}
                .lang=${L}
                label="${t("due_date", L)}"
                .value=${host._dueDate}
                @value-changed=${(e: CustomEvent) => (host._dueDate = e.detail.value as string)}
              ></ms-date-field>
            `
          : nothing}
        ${host.scheduleTimeEnabled && SCHEDULE_TIME_KINDS.includes(host._scheduleType) ? html`
          ${checkField({ cls: "checkbox-row schedule-time-toggle", checked: host._scheduleTimeOn, onChange: (e: Event) => (host._scheduleTimeOn = (e.target as HTMLInputElement).checked) }, html`<span>${t("schedule_time_toggle", L)}</span>`)}
          ${host._scheduleTimeOn ? html`
            <ms-date-field
              kind="time"
              .hass=${host.hass}
              .lang=${L}
              .value=${host._scheduleTime}
              helper="${t("schedule_time_help", L)}"
              @value-changed=${(e: CustomEvent) => (host._scheduleTime = e.detail.value as string)}
            ></ms-date-field>
          ` : nothing}
        ` : nothing}
        ${renderRecurrenceExtras(host)}
        ${renderSchedulePreview(host)}
        <ms-date-field
          kind="date"
          clearable
          .hass=${host.hass}
          .lang=${L}
          label="${t("last_performed_optional", L)}"
          .value=${host._lastPerformed}
          @value-changed=${(e: CustomEvent) => (host._lastPerformed = e.detail.value as string)}
        ></ms-date-field>
        <ms-textfield
          label="${t("warning_days", L)}"
          type="number"
          min=${WARNING_DAYS_RANGE[0]}
          max=${WARNING_DAYS_RANGE[1]}
          .value=${host._warningDays}
          @input=${(e: Event) => (host._warningDays = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("earliest_completion_days", L)}"
          helper="${t("earliest_completion_days_help", L)}"
          type="number"
          .value=${host._earliestCompletionDays}
          @input=${(e: Event) => (host._earliestCompletionDays = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${renderAdaptiveSection(host, L)}
  `);
}

/** Per-kind field groups for the calendar recurrence kinds. */
export function renderCalendarFields(host: ScheduleHost) {
  const L = host._lang;
  const days = weekdayNames(L);
  if (host._scheduleType === "weekdays") {
    return html`
      <label class="field-label">${t("recurrence_on_days", L)}</label>
      <div class="weekday-chips">
        ${days.map((name, i) => html`
          <button
            type="button"
            class="weekday-chip ${host._weekdays.includes(i) ? "selected" : ""}"
            @click=${() => host._toggleWeekday(i)}
          >${name}</button>`)}
      </div>
      ${missingWeekdays(host) ? html`<div class="field-help weekdays-required">${t("weekdays_required", L)}</div>` : nothing}
      ${renderCalOffsetField(host)}`;
  }
  if (host._scheduleType === "nth_weekday") {
    const nths: Array<[string, string]> = [
      ["1", t("ord_1", L)], ["2", t("ord_2", L)], ["3", t("ord_3", L)],
      ["4", t("ord_4", L)], ["5", t("ord_5", L)], ["-1", t("ord_last", L)],
    ];
    return html`
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("recurrence_occurrence", L)}</label>`}
        ${selectField({ label: t("recurrence_occurrence", L), value: host._nth, onChange: (e: Event) => (host._nth = (e.target as HTMLSelectElement).value) }, html`
          ${nths.map(([v, lbl]) => html`<option value=${v} ?selected=${v === host._nth}>${lbl}</option>`)}
        `)}
      </div>
      <div class="select-row">
        ${selectIsHa() ? nothing : html`<label>${t("recurrence_weekday", L)}</label>`}
        ${selectField({ label: t("recurrence_weekday", L), value: host._nthWeekday, onChange: (e: Event) => (host._nthWeekday = (e.target as HTMLSelectElement).value) }, html`
          ${days.map((name, i) => html`<option value=${String(i)} ?selected=${String(i) === host._nthWeekday}>${name}</option>`)}
        `)}
      </div>
      ${renderCalMonths(host)}
      ${renderCalOffsetField(host)}`;
  }
  if (host._scheduleType === "calendar") {
    // #187: pick the HA calendar. Same <ha-form> entity-selector idiom as the
    // trigger pickers (never <ha-entity-picker> directly — see the
    // dialog-no-lazy-load-elements tripwire), with the text fallback the
    // picker probe flips to in a broken context.
    return html`
      ${host._entityPickerFallback ? html`
        <ms-textfield
          label="${t("calendar_entity_label", L)}"
          helper="${t("calendar_entity_hint", L)}"
          .value=${host._calendarEntity}
          @input=${(e: Event) => (host._calendarEntity = (e.target as HTMLInputElement).value.trim())}
        ></ms-textfield>
      ` : html`
        <ha-form
          class="entity-picker-form calendar-entity-form"
          .hass=${host.hass}
          .schema=${[{ name: "calendar_entity", selector: { entity: { domain: "calendar" } } }]}
          .data=${{ calendar_entity: host._calendarEntity }}
          .computeLabel=${() => t("calendar_entity_label", L)}
          .computeHelper=${() => t("calendar_entity_hint", L)}
          @value-changed=${(e: CustomEvent) => {
            host._calendarEntity = ((e.detail.value as { calendar_entity?: string }).calendar_entity || "").trim();
          }}
        ></ha-form>`}
      ${renderCalOffsetField(host)}`;
  }
  if (host._scheduleType === "day_of_month") {
    return html`
      ${host._domLastDay ? nothing : html`
        <ms-textfield
          label="${t("recurrence_day", L)}"
          type="number"
          min="1"
          max="31"
          .value=${host._domDay}
          @input=${(e: Event) => (host._domDay = (e.target as HTMLInputElement).value)}
        ></ms-textfield>`}
      ${checkField({ cls: "checkbox-row", checked: host._domLastDay, onChange: (e: Event) => (host._domLastDay = (e.target as HTMLInputElement).checked) }, html`<span>${t("recurrence_last_day", L)}</span>`)}
      ${checkField({ cls: "checkbox-row", checked: host._domBusiness, onChange: (e: Event) => (host._domBusiness = (e.target as HTMLInputElement).checked) }, html`<span>${t("recurrence_business_day", L)}</span>`)}
      ${renderCalMonths(host)}
      ${renderCalOffsetField(host)}`;
  }
  return nothing;
}

/** The month restriction of an nth_weekday / day_of_month pattern. */
export function renderCalMonths(host: ScheduleHost) {
  const L = host._lang;
  return html`
    <label class="field-label">${t("recurrence_months_label", L)}</label>
    <div class="field-help">${t("recurrence_months_hint", L)}</div>
    <div class="weekday-chips season-chips cal-month-chips">
      ${monthNames(L).map((name, i) => html`
        <button
          type="button"
          class="season-chip ${host._calMonths.includes(i + 1) ? "selected" : ""}"
          @click=${() => host._toggleCalMonth(i + 1)}
        >${name}</button>`)}
    </div>`;
}

/** (#83) ±N-day shift shared by all calendar kinds. */
export function renderCalOffsetField(host: ScheduleHost) {
  const L = host._lang;
  return html`
    <ms-textfield
      label="${t("recurrence_offset", L)}"
      helper="${t("recurrence_offset_help", L)}"
      type="number"
      min=${-SCHEDULE_OFFSET_MAX_DAYS}
      max=${SCHEDULE_OFFSET_MAX_DAYS}
      .value=${host._calOffset}
      @input=${(e: Event) => (host._calOffset = (e.target as HTMLInputElement).value)}
    ></ms-textfield>`;
}

/** Seasonal window + finite-series end — shown for recurring (interval +
 *  calendar) kinds, where both apply. */
export function renderRecurrenceExtras(host: ScheduleHost) {
  const L = host._lang;
  // The safety interval of a sensor rule keeps them too: saved, but not shown,
  // nobody could take them off.
  const recurring = host._scheduleType === "time_based" || CALENDAR_KINDS.includes(host._scheduleType)
    || (host._scheduleType === "sensor_based" && parseInt(host._intervalDays, 10) > 0);
  if (!recurring) return nothing;
  const months = monthNames(L);
  return html`
    <label class="field-label">${t("season_window_label", L)}</label>
    <div class="field-help">${t("season_window_hint", L)}</div>
    <div class="weekday-chips season-chips">
      ${months.map((name, i) => html`
        <button
          type="button"
          class="season-chip ${host._seasonMonths.includes(i + 1) ? "selected" : ""}"
          @click=${() => host._toggleSeasonMonth(i + 1)}
        >${name}</button>`)}
    </div>

    <label class="field-label">${t("series_end_label", L)}</label>
    <div class="select-row">
      ${selectField({ label: t("series_end_label", L), value: host._endsMode, onChange: (e: Event) => (host._endsMode = (e.target as HTMLSelectElement).value as "never" | "count" | "until") }, html`
        <option value="never" ?selected=${host._endsMode === "never"}>${t("series_end_never", L)}</option>
        <option value="count" ?selected=${host._endsMode === "count"}>${t("series_end_after_count", L)}</option>
        <option value="until" ?selected=${host._endsMode === "until"}>${t("series_end_until", L)}</option>
      `)}
    </div>
    ${host._endsMode === "count" ? html`
      <!-- max: MAX_SERIES_COUNT (const.py), what the history can count. -->
      <ms-textfield
        label="${t("series_end_count_label", L)}"
        type="number" min="1" max="500"
        .value=${host._endsCount}
        @input=${(e: Event) => (host._endsCount = (e.target as HTMLInputElement).value)}
      ></ms-textfield>` : nothing}
    ${host._endsMode === "until" ? html`
      <ms-date-field
        kind="date"
        .hass=${host.hass}
        .lang=${L}
        label="${t("series_end_until_label", L)}"
        .value=${host._endsUntil}
        @value-changed=${(e: CustomEvent) => (host._endsUntil = e.detail.value as string)}
      ></ms-date-field>` : nothing}
  `;
}

export function renderSchedulePreview(host: ScheduleHost) {
  if (host._schedulePreview.length === 0) return nothing;
  const L = host._lang;
  const time = host.scheduleTimeEnabled && host._scheduleTimeOn && host._scheduleTime ? ` ${host._scheduleTime}` : "";
  const chips = host._schedulePreview
    .map((iso, i) => {
      const js = new Date(`${iso}T12:00:00`).getDay(); // 0=Sun
      const wd = weekdayName(js === 0 ? 6 : js - 1, L, "short");
      return `${wd} ${formatDate(iso, L)}${i === 0 ? time : ""}`;
    })
    .join(" · ");
  const onTime =
    host._scheduleType === "time_based" && host._intervalAnchor === "completion"
      ? html`<div class="field-help">${t("schedule_preview_ontime", L)}</div>`
      : nothing;
  return html`
    <div class="trigger-live-hint schedule-preview">
      ${t("schedule_preview_title", L)}: ${chips}${host._schedulePreviewEnded
        ? html` <span class="field-help">${t("schedule_preview_ends", L)}</span>`
        : nothing}
      ${onTime}
    </div>
  `;
}

/** Adaptive-scheduling tuning (parity with the options flow's adaptive
 *  step). Hidden for one-time/manual tasks — there is no recurrence to
 *  adapt. Collapsed unless adaptive is already enabled. */
export function renderAdaptiveSection(host: ScheduleHost, L: string) {
  if (host._scheduleType === "one_time" || host._scheduleType === "manual") return nothing;
  if (!host.adaptiveFeature && !host._adaptiveWasEnabled) return nothing;
  return html`
    ${collapsible({ cls: "adaptive-section", open: host._adaptiveOpen, header: t("adaptive_section_title", L) }, html`
      ${checkField({ checked: host._adaptiveEnabled, onChange: (e: Event) => (host._adaptiveEnabled = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_enabled", L)}`)}
      ${host._adaptiveEnabled ? html`
        <ms-textfield
          label="${t("adaptive_min_interval", L)}"
          type="number"
          min="1"
          .value=${host._adaptiveMin}
          @input=${(e: Event) => (host._adaptiveMin = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("adaptive_max_interval", L)}"
          type="number"
          min="1"
          .value=${host._adaptiveMax}
          @input=${(e: Event) => (host._adaptiveMax = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        <ms-textfield
          label="${t("adaptive_ewa_alpha", L)}"
          type="number"
          min=${EWA_ALPHA_RANGE[0]}
          max=${EWA_ALPHA_RANGE[1]}
          step="0.1"
          .value=${host._adaptiveAlpha}
          @input=${(e: Event) => (host._adaptiveAlpha = (e.target as HTMLInputElement).value)}
        ></ms-textfield>
        ${host.seasonalFeature ? html`${checkField({ checked: host._adaptiveSeasonal, onChange: (e: Event) => (host._adaptiveSeasonal = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_seasonal_enabled", L)}`)}` : nothing}
        ${checkField({ checked: host._adaptivePrediction, onChange: (e: Event) => (host._adaptivePrediction = (e.target as HTMLInputElement).checked) }, html`${t("adaptive_prediction_enabled", L)}`)}
      ` : nothing}
    `)}
  `;
}
