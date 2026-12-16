/** Settings: who may edit (panel access), the accounts several people use
 *  (shared devices) and the members' avatars. */

import { html, nothing } from "lit";
import { t } from "../styles";
import { AVATAR_PALETTE, personOf, renderPersonAvatar } from "../helpers/person";
import { typed } from "../helpers/typed-value";
import type { SettingsViewHost } from "./host";
import { switchRow } from "./fields";

type Host = Pick<SettingsViewHost, "_drafted" | "_setMemberAvatar" | "_settings" | "_updateSetting" | "_users" | "_writeDrafted">;

// --- Section: Panel Access (1.0.44+) ---

export function renderPanelAccess(host: Host, L: string) {
  // Each switch sends the whole list: two people switched on in a row
  // sent [a] and then [b], and the first was lost. The draft shows a
  // switch at once and the next one starts from it (review 2026-12-06,
  // M22; `_drafts`).
  const stored = host._settings!.admin_panel_user_ids || [];
  const selected = new Set(host._drafted("admin_panel_user_ids", stored));
  const nonAdmins = host._users.filter((u) => !u.is_admin);
  // v2.8.4: the allowlist only takes effect while delegation is on. Default
  // off → content edits stay admin-only; we hide the user list so selecting
  // someone while nothing applies can't read as "they can now edit".
  const writeEnabled = host._settings!.operator_write_enabled ?? false;

  const toggle = (uid: string, on: boolean): void => {
    host._writeDrafted("admin_panel_user_ids", stored, (current) => {
      const next = new Set(current);
      if (on) next.add(uid); else next.delete(uid);
      return [...next];
    });
  };

  return html`
    <div class="settings-section">
      <h3>${t("settings_panel_access", L)} ${writeEnabled && selected.size > 0 ? html`<span class="section-badge">${selected.size}</span>` : nothing}</h3>
      <p class="section-desc">${t("settings_panel_access_desc", L)}</p>
      ${switchRow(t("settings_operator_write", L), t("settings_operator_write_desc", L), writeEnabled,
        (on) => host._updateSetting("operator_write_enabled", on))}
      ${!writeEnabled
        ? nothing
        : nonAdmins.length === 0
          ? html`<div class="setting-row hint">${t("no_non_admin_users", L)}</div>`
          : nonAdmins.map((u) => html`
            ${switchRow(u.name || u.id.slice(0, 8), u.is_owner ? t("owner_label", L) : "", selected.has(u.id), (on) => toggle(u.id, on))}
          `)}
    </div>
  `;
}

// --- Section: Shared devices (#233 follow-up) ---

/** Accounts several people use: a completion from one counts for
 *  whoever is on duty, and the history notes the device. Any account
 *  can be one (a tablet is often its own person in Home Assistant). */
export function renderSharedDevices(host: Host, L: string) {
  // Drafted like the panel's list above: each switch sends the whole list (M22).
  const stored = host._settings!.shared_device_user_ids || [];
  const selected = new Set(host._drafted("shared_device_user_ids", stored));
  const toggle = (uid: string, on: boolean): void => {
    host._writeDrafted("shared_device_user_ids", stored, (current) => {
      const next = new Set(current);
      if (on) next.add(uid); else next.delete(uid);
      return [...next];
    });
  };
  return html`
    <div class="settings-section shared-devices">
      <h3>${t("settings_shared_devices", L)} ${selected.size > 0 ? html`<span class="section-badge">${selected.size}</span>` : nothing}</h3>
      <p class="section-desc">${t("settings_shared_devices_desc", L)}</p>
      ${host._users.map((u) => html`
        ${switchRow(u.name || u.id.slice(0, 8), undefined, selected.has(u.id), (on) => toggle(u.id, on))}
      `)}
    </div>
  `;
}

/** #169 follow-up: Settings → household members — the avatar each member
 *  gets in task lists (initials + a palette colour). Defaults come from
 *  the backend (name / user id); an override is stored per user id. */
export function renderMemberAvatars(host: Host, L: string) {
  if (!host._users.length) return nothing;
  // Through the draft, as `_setMemberAvatar` writes: a row shows its
  // change while the write is out and the server's value once that was
  // refused. Read from the settings alone, nothing changed between the two
  // and refused initials stayed in their field (review 2026-12-06,
  // follow-up F3). `typed`, not `live`: this is a field typed into.
  const overrides = host._drafted("member_display", host._settings?.member_display || {});
  return html`
    <div class="settings-section member-avatars" data-section="member_avatars">
      <h3>${t("member_avatars", L)}</h3>
      <p class="section-desc">${t("member_avatars_hint", L)}</p>
      <div class="member-list">
      ${host._users.map((u) => {
        const person = personOf(u)!;
        const override = overrides[u.id] || {};
        // The avatar itself follows the members' list, read again after
        // the answer; the swatch marks a colour picked just now at once.
        const picked = override.color ?? person.color;
        return html`
          <div class="member-avatar-row">
            ${renderPersonAvatar(person)}
            <span class="member-avatar-name">${u.name}</span>
            <input class="member-initials" type="text" maxlength="3" autocomplete="off"
              aria-label="${t("member_initials", L)}"
              placeholder="${person.initials}"
              .value=${typed(override.initials ?? "")}
              @change=${(e: Event) => host._setMemberAvatar(u.id, { initials: (e.target as HTMLInputElement).value })} />
            <span class="member-palette" role="radiogroup" aria-label="${t("member_color", L)}">
              ${AVATAR_PALETTE.map((color) => html`
                <button type="button" class="member-swatch${picked === color ? " selected" : ""}"
                  style="--person-color: ${color}" title=${color} aria-label=${color}
                  @click=${() => host._setMemberAvatar(u.id, { color })}></button>`)}
            </span>
            ${override.initials || override.color
              ? html`<button class="ha-button secondary member-reset" @click=${() => host._setMemberAvatar(u.id, null)}>${t("member_avatar_reset", L)}</button>`
              : nothing}
          </div>`;
      })}
      </div>
    </div>`;
}
