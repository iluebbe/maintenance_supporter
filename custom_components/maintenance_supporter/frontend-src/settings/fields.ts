/** The rows the settings sections are made of: an on/off row and a bounded
 *  number field. */

import { html, nothing } from "lit";
import { settingIntRange } from "../helpers/setting-ranges";
import { haHas } from "../helpers/ha-has";
import { snapBack } from "../helpers/check-field";
import { typed } from "../helpers/typed-value";
import type { SettingsViewHost } from "./host";

/** What a bounded number field needs of the view. */
export type IntSettingHost = Pick<SettingsViewHost, "_onBoundedIntChange">;

/** On/off rows are HA's ha-settings-row + ha-switch, where HA has them. */
export function switchesAreHa(): boolean {
  return haHas("ha-settings-row") && haHas("ha-switch");
}

/** An on/off setting: Home Assistant's settings row with a switch, as in
 *  HA's own settings; our label + checkbox where HA has not registered
 *  them. `onChange` answers like checkField's. */
export function switchRow(label: unknown, desc: unknown, checked: boolean, onChange: (on: boolean) => unknown, cls = "") {
  const changed = (e: Event) => snapBack(e, () => onChange((e.target as HTMLInputElement).checked));
  if (switchesAreHa()) {
    return html`
      <ha-settings-row class="ha-setting-row${cls ? " " + cls : ""}">
        <span slot="heading">${label}</span>
        ${desc ? html`<span slot="description">${desc}</span>` : nothing}
        <ha-switch .checked=${checked} @change=${changed}></ha-switch>
      </ha-settings-row>`;
  }
  return html`
    <label class="setting-row${cls ? " " + cls : ""}">
      <span>
        <span class="setting-label">${label}</span>
        ${desc !== undefined ? html`<span class="setting-desc">${desc}</span>` : nothing}
      </span>
      <input type="checkbox" .checked=${checked} @change=${changed} />
    </label>`;
}

/** A bounded-integer setting input. min/max come from the registry mirror
 *  (helpers/setting-ranges.ts — the backend's exact bounds, which the WS
 *  sanitiser enforces by silently DROPPING an out-of-range value), and an
 *  out-of-range or cleared entry snaps back with a toast instead of
 *  sending a default. */
export function intSetting(host: IntSettingHost, key: string, current: number) {
  const [lo, hi] = settingIntRange(key);
  return html`<input type="number" min=${lo} max=${hi} .value=${typed(String(current))}
    @change=${(e: Event) => host._onBoundedIntChange(e, key, lo, hi, current)} />`;
}
