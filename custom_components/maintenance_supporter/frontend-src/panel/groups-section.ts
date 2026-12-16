/** The task groups block under the task list, with its create, edit and
 * delete. */

import { html, nothing } from "lit";
import { t } from "../styles";
import type { MaintenanceConfirmDialog } from "../components/confirm-dialog";
import type { MaintenanceGroupDialog } from "../components/group-dialog";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this module reads and calls on the panel. */
export type GroupsSectionHost = Pick<
  MaintenanceSupporterPanel,
  | "shadowRoot" | "_features" | "_getTask" | "_groups" | "_lang" | "_runAction"
>;

export function renderGroupsSection(host: GroupsSectionHost) {
  if (!host._features.groups) return nothing;
  const entries = Object.entries(host._groups);
  const L = host._lang;

  return html`
    <div class="groups-section">
      <div class="groups-header">
        <h3>${t("groups", L)}</h3>
        <ha-button appearance="plain" @click=${() => openGroupCreate(host)}>
          ${t("new_group", L)}
        </ha-button>
      </div>
      ${entries.length === 0
        ? html`<div class="hint">${t("no_groups", L)}</div>`
        : html`
          <div class="groups-grid">
            ${entries.map(([gid, group]) => {
              const taskNames = group.task_refs
                .map((ref) => host._getTask(ref.entry_id, ref.task_id)?.name)
                .filter(Boolean);
              return html`
                <div class="group-card">
                  <div class="group-card-head">
                    <div class="group-card-name">${group.name}</div>
                    <div class="group-card-actions">
                      <ha-icon-button title="${t("edit", L)}" @click=${() => openGroupEdit(host, gid)}>
                        <ha-svg-icon path="M20.71 7.04c.39-.39.39-1.04 0-1.41l-2.34-2.34c-.37-.39-1.02-.39-1.41 0l-1.84 1.83 3.75 3.75M3 17.25V21h3.75L17.81 9.93l-3.75-3.75L3 17.25z"></ha-svg-icon>
                      </ha-icon-button>
                      <ha-icon-button title="${t("delete", L)}" @click=${() => deleteGroup(host, gid, group.name)}>
                        <ha-svg-icon path="M19 4h-3.5l-1-1h-5l-1 1H5v2h14M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12z"></ha-svg-icon>
                      </ha-icon-button>
                    </div>
                  </div>
                  ${group.description ? html`<div class="group-card-desc">${group.description}</div>` : nothing}
                  <div class="group-card-tasks">
                    ${taskNames.length > 0
                      ? taskNames.map((n) => html`<span class="group-task-chip">${n}</span>`)
                      : html`<span style="font-size:12px;color:var(--secondary-text-color)">${t("no_tasks_short", L)}</span>`}
                  </div>
                </div>
              `;
            })}
          </div>
        `}
    </div>
  `;
}

function openGroupCreate(host: GroupsSectionHost): void {
  host.shadowRoot!.querySelector<MaintenanceGroupDialog>("maintenance-group-dialog")?.openCreate();
}

function openGroupEdit(host: GroupsSectionHost, groupId: string): void {
  const group = host._groups[groupId];
  if (!group) return;
  host.shadowRoot!.querySelector<MaintenanceGroupDialog>("maintenance-group-dialog")?.openEdit(groupId, group);
}

async function deleteGroup(host: GroupsSectionHost, groupId: string, name: string): Promise<void> {
  const dlg = host.shadowRoot!.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog");
  const ok = await dlg?.confirm({
    title: t("delete_group", host._lang),
    message: t("delete_group_confirm", host._lang).replace("{name}", name),
    confirmText: t("delete", host._lang),
    danger: true,
  });
  if (!ok) return;
  await host._runAction({
    type: "maintenance_supporter/group/delete",
    group_id: groupId,
  });
}
