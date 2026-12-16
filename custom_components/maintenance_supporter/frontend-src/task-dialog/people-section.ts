/** Task dialog, the people section: the responsible person, the people the
 *  task is shared with, the rotation and its weekdays. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { BY_WEEKDAY, cleanWeekdays, restLine, toggleWeekdayOwner } from "../helpers/rotation-turns";
import { selectField, selectIsHa } from "../helpers/select-field";
import { ROTATION_STRATEGIES } from "../helpers/task-choices";
import { weekdayChips } from "../helpers/weekday-chips";
import { t } from "../styles";
import { section } from "./fields";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type PeopleHost = HostOf<
  | "_assigneePool" | "_availableUsers" | "_responsibleUserId" | "_rotationStrategy" | "_scheduleType"
  | "_toggleAssignee" | "_userName" | "_weekdayAssignees" | "_weekdays"
>;

export function renderPeopleSection(host: PeopleHost, L: string) {
  const byWeekday = host._assigneePool.length >= 2 && host._rotationStrategy === BY_WEEKDAY;
  return section("people-section", t("task_section_people", L), html`
        ${byWeekday ? html`<div class="field-help weekday-responsible">${t("rotation_weekday_responsible", L)}</div>` : html`<div class="select-row">
          ${selectIsHa() ? nothing : html`<label>${t("responsible_user", L)}</label>`}
          ${selectField({ label: t("responsible_user", L), value: host._responsibleUserId || "", onChange: (e: Event) => {
              const val = (e.target as HTMLSelectElement).value;
              host._responsibleUserId = val || null;
            } }, html`
            <option value="" ?selected=${!host._responsibleUserId}>${t("no_user_assigned", L)}</option>
            ${host._availableUsers.map(
              (user) => html`<option value=${user.id} ?selected=${user.id === host._responsibleUserId}>${user.name}</option>`
            )}
          `)}
        </div>`}
        ${host._availableUsers.length >= 2 ? html`
          <div class="field">
            <label>${t("task_shared_with", L)}</label>
            <div class="field-help">${t("task_shared_with_help", L)}</div>
            ${host._responsibleUserId && host._assigneePool.length > 0 && !(host._assigneePool.length >= 2 && host._rotationStrategy)
              ? html`<div class="field-help shared-responsible-wins">${t("task_shared_responsible_wins", L)}</div>`
              : nothing}
            <div class="assignee-pool">
              ${host._availableUsers.map((user) => html`
                ${checkField({ cls: "pool-item", checked: host._assigneePool.includes(user.id), onChange: () => host._toggleAssignee(user.id) }, html`<span>${user.name}</span>`)}`)}
            </div>
          </div>
          ${host._assigneePool.length >= 2 ? html`
            <div class="select-row">
              ${selectIsHa() ? nothing : html`<label>${t("rotation_strategy", L)}</label>`}
              ${selectField({ label: t("rotation_strategy", L), value: host._rotationStrategy, onChange: (e: Event) => (host._rotationStrategy = (e.target as HTMLSelectElement).value) }, html`
                <option value="" ?selected=${!host._rotationStrategy}>${t("rotation_none", L)}</option>
                ${ROTATION_STRATEGIES.map(
                  (key) => html`<option value=${key} ?selected=${key === host._rotationStrategy}>${t("rotation_" + key, L)}</option>`
                )}
              `)}
            </div>
            ${byWeekday ? renderWeekdayRotation(host, L) : nothing}` : nothing}
        ` : nothing}
  `);
}

/** D#284: each person's weekdays, one row of chips per person. A day
 *  belongs to one person (a click moves it); a day nobody has goes to
 *  everyone the task is shared with. Days the schedule never falls on
 *  cannot be picked. */
export function renderWeekdayRotation(host: PeopleHost, L: string) {
  const days = cleanWeekdays(host._weekdayAssignees, host._assigneePool);
  const never = host._scheduleType === "weekdays" && host._weekdays.length
    ? [0, 1, 2, 3, 4, 5, 6].filter((d) => !host._weekdays.includes(d))
    : [];
  const rest = restLine(days.map((owner, i) => (never.includes(i) ? "-" : owner)), L);
  return html`
    <div class="field weekday-rotation">
      <div class="field-help">${t("rotation_weekday_hint", L)}</div>
      ${host._assigneePool.map((userId) => html`
        <div class="weekday-rotation-row" data-user=${userId}>
          <span class="weekday-rotation-name">${host._userName(userId)}</span>
          ${weekdayChips({
            lang: L,
            selected: days.flatMap((owner, i) => (owner === userId ? [i] : [])),
            disabled: never,
            label: host._userName(userId),
            onToggle: (day) => (host._weekdayAssignees = toggleWeekdayOwner(days, day, userId)),
          })}
        </div>`)}
      ${rest ? html`<div class="field-help weekday-rotation-rest">${rest}</div>` : nothing}
    </div>`;
}
