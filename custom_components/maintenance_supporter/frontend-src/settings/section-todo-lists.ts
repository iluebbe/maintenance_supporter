/** Settings → General: the to-do lists tasks are mirrored into, the
 *  household's default lists (#231) and each person's own (#273). */

import { html, nothing } from "lit";
import type { HomeAssistant } from "../types";
import { t } from "../styles";
import { MAX_MIRROR_TODO_LISTS, isOwnTodoList } from "../helpers/mirror-lists";
import { entityName } from "../helpers/trigger-entities";
import { selectField } from "../helpers/select-field";
import type { SettingsViewHost } from "./host";

export type TodoListsHost = Pick<SettingsViewHost, "_drafted" | "_users" | "_writeDrafted" | "hass">;

/** #273: each person's own to-do list. Their tasks appear on it too, and
 *  a tick there completes the task as them. */
export function renderPersonLists(host: TodoListsHost, L: string, stored: Readonly<Record<string, string>>) {
  const people = host._users;
  if (!people.length) return nothing;
  // A row's pick shows before the server answers, and the next row's pick
  // starts from it: each pick sends the whole map (F10-7, `_drafts`).
  const picked = host._drafted("todo_person_lists", stored);
  const lists = todoEntities(host.hass, "").filter((id) => !isOwnTodoList(host.hass, id));
  for (const id of Object.values(picked)) if (!lists.includes(id)) lists.unshift(id);
  const set = (userId: string, entity: string): void => {
    host._writeDrafted("todo_person_lists", stored, (current) => {
      const next: Record<string, string> = { ...current };
      if (entity) next[userId] = entity;
      else delete next[userId];
      return next;
    });
  };
  return html`
      <div class="setting-row todo-person-lists">
        <span>
          <span class="setting-label">${t("settings_todo_person_lists", L)}</span>
          <span class="setting-desc">${t("settings_todo_person_lists_help", L)}</span>
        </span>
      </div>
      ${people.map((u) => html`
        <label class="setting-row sub-row todo-person-list" data-user=${u.id}>
          <span class="setting-label">${u.name}</span>
          ${selectField({ value: picked[u.id] ?? "", live: true, onChange: (e: Event) => set(u.id, (e.target as HTMLSelectElement).value) }, html`
            <option value="" ?selected=${!picked[u.id]}>${t("settings_todo_person_none", L)}</option>
            ${lists.map((id) => html`<option value=${id} ?selected=${picked[u.id] === id}>${entityName(host.hass, id)}</option>`)}
          `)}
        </label>`)}
  `;
}

/** #231: the to-do lists every task without its own goes onto while due —
 *  one checkbox per list (not our own Maintenance list, which takes no
 *  rows), at most as many as a task may name. */
export function renderMirrorTodoDefault(host: TodoListsHost, L: string, stored: string[]) {
  // A box shows its tick before the server answers, and the next box
  // starts from it: each tick sends the whole list, and two lists ticked
  // in a row sent [a] and then [b] (review 2026-12-06, M22; `_drafts`).
  const picked = host._drafted("mirror_todo_default_entities", stored);
  const lists = todoEntities(host.hass, "").filter((id) => !isOwnTodoList(host.hass, id));
  for (const id of [...picked].reverse()) if (!lists.includes(id)) lists.unshift(id);
  const full = picked.length >= MAX_MIRROR_TODO_LISTS;
  const toggle = (id: string, on: boolean): void => {
    host._writeDrafted("mirror_todo_default_entities", stored, (current) => (on ? [...current, id] : current.filter((x) => x !== id)));
  };
  return html`
      <div class="setting-row mirror-todo-default">
        <span>
          <span class="setting-label">${t("settings_mirror_todo_default", L)}</span>
          <span class="setting-desc">${t("settings_mirror_todo_default_help", L)}</span>
        </span>
      </div>
      ${lists.length
        ? lists.map((id) => html`
          <label class="setting-row mirror-todo-default-list">
            <span class="setting-label">${entityName(host.hass, id)}</span>
            <input type="checkbox" data-list=${id} .checked=${picked.includes(id)}
              ?disabled=${full && !picked.includes(id)}
              @change=${(e: Event) => toggle(id, (e.target as HTMLInputElement).checked)} />
          </label>`)
        : html`<div class="setting-row hint">${t("settings_mirror_todo_default_none", L)}</div>`}
  `;
}

/** All todo.* entities, plus the saved value even when its integration
 *  hasn't loaded (so an offline pick isn't silently dropped from the UI). */
export function todoEntities(hass: Pick<HomeAssistant, "states"> | undefined, current: string): string[] {
  const ids = Object.keys(hass?.states || {}).filter((id) => id.startsWith("todo.")).sort();
  if (current && !ids.includes(current)) ids.unshift(current);
  return ids;
}
