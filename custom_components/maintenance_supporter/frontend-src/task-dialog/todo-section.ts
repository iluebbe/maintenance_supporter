/** Task dialog, the to-do lists section: the lists the due task is
 *  mirrored into (default, own, none) and the people's own lists. */

import { html, nothing } from "lit";
import { MAX_MIRROR_TODO_LISTS, mirrorTargets, ownTodoLists } from "../helpers/mirror-lists";
import { entityName } from "../helpers/trigger-entities";
import { t } from "../styles";
import { section } from "./fields";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type TodoHost = HostOf<
  | "_assigneePool" | "_entityPickerFallback" | "hass" | "mirrorTodoDefault" | "_mirrorTodoEntities"
  | "_mirrorTodoMode" | "_objectMirrorLists" | "_responsibleUserId" | "todoPersonLists"
>;

/** #273: the to-do lists, a section of their own (they sat at the end of
 *  the notifications, where nobody looked for them). */
export function renderTodoSection(host: TodoHost, L: string) {
  return section("todo-section", t("task_section_todo", L), html`${renderMirrorTodo(host, L)}`);
}

/** D#183 / #231: the to-do lists the due task is mirrored into. With
 *  default lists set the field asks first (default / other lists / none)
 *  and shows the picker for "other lists" only. */
export function renderMirrorTodo(host: TodoHost, L: string) {
  const fromObject = host._objectMirrorLists;
  const defaults = fromObject.length ? fromObject : host.mirrorTodoDefault;
  const people = renderMirrorTodoPeople(host, L);
  if (!defaults.length) {
    return html`
        <div class="field mirror-todo-field">
          ${renderMirrorTodoPicker(host, L)}
          <div class="field-help">${t("task_mirror_todo_hint", L)}</div>
          ${people}
        </div>`;
  }
  const names = defaults.map((eid) => entityName(host.hass, eid)).join(", ");
  const labels = {
    default: t(fromObject.length ? "task_mirror_todo_object" : "task_mirror_todo_default", L).replace("{lists}", names),
    own: t("task_mirror_todo_own", L),
    none: t("task_mirror_todo_none", L),
  } as const;
  return html`
        <div class="field mirror-todo-field">
          <div class="mirror-todo-choice" role="radiogroup" aria-label=${t("task_mirror_todo", L)}>
            <div class="field-label">${t("task_mirror_todo", L)}</div>
            ${(Object.keys(labels) as Array<keyof typeof labels>).map((v) => html`
              <label class="mirror-todo-option">
                <input type="radio" name="mirror-todo" value=${v} .checked=${host._mirrorTodoMode === v}
                  @change=${() => (host._mirrorTodoMode = v)} />
                ${labels[v]}
              </label>
            `)}
          </div>
          ${host._mirrorTodoMode === "own" ? renderMirrorTodoPicker(host, L) : nothing}
          ${host._mirrorTodoMode !== "none" ? html`<div class="field-help">${t("task_mirror_todo_hint", L)}</div>` : nothing}
          ${host._mirrorTodoMode !== "none" ? people : nothing}
        </div>`;
}

/** #273: the people's own lists the task lands on as well. */
export function renderMirrorTodoPeople(host: TodoHost, L: string) {
  const lists = [host._responsibleUserId ? [host._responsibleUserId] : host._assigneePool]
    .flat()
    .map((userId) => host.todoPersonLists[userId])
    .filter((id): id is string => !!id);
  if (!lists.length) return nothing;
  const names = [...new Set(lists)].map((eid) => entityName(host.hass, eid)).join(", ");
  return html`<div class="field-help mirror-todo-people">${t("task_mirror_todo_people", L).replace("{lists}", names)}</div>`;
}

export function renderMirrorTodoPicker(host: TodoHost, L: string) {
  return html`
          ${host._entityPickerFallback ? html`
            <ms-textfield
              label="${t("task_mirror_todo", L)}"
              placeholder="todo.family, todo.kids"
              .value=${host._mirrorTodoEntities.join(", ")}
              @input=${(e: Event) => {
                host._mirrorTodoEntities = mirrorTargets(host.hass, (e.target as HTMLInputElement).value
                  .split(",").map((s: string) => s.trim()));
              }}
            ></ms-textfield>
          ` : html`
            <ha-form
              class="entity-picker-form"
              .hass=${host.hass}
              .schema=${[{
                name: "mirror_todo_entities",
                selector: { entity: { multiple: true, domain: ["todo"], exclude_entities: ownTodoLists(host.hass) } },
              }]}
              .data=${{ mirror_todo_entities: host._mirrorTodoEntities }}
              .computeLabel=${() => t("task_mirror_todo", L)}
              @value-changed=${(e: CustomEvent) => {
                host._mirrorTodoEntities = mirrorTargets(host.hass, (e.detail.value as { mirror_todo_entities?: string[] }).mirror_todo_entities || []);
              }}
            ></ha-form>`}
          <div class="field-help mirror-todo-max">${t("task_mirror_todo_max", L).replace("{max}", String(MAX_MIRROR_TODO_LISTS))}</div>`;
}
