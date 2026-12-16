/** What the settings page draws that a `hass` with only new `states` can
 *  change, for the page's redraw gate (helpers/hass-changes.ts
 *  StatesRedrawGate): while this list stands, such a `hass` is not drawn.
 *
 *  Everything else the page reads from `hass` is a field of its own
 *  (`language`, `user`, `config`, `entities`, `locale`, `connection`), and a
 *  new one of those always draws. The list names:
 *
 *  - the to-do lists (settings/section-todo-lists.ts): every `todo.*` entity
 *    there is, and the name it is shown by;
 *  - the lists picked earlier, by the name they are shown by: one of them
 *    may be no `todo.*` entity of this moment;
 *  - what a draw reads besides `hass`: whether the language's table has
 *    arrived (`t()`), Home Assistant's day (the vacation's "ended" badge),
 *    and which of Home Assistant's elements the rows are made of are
 *    registered (helpers/ha-has.ts: the switch rows, selects, check boxes
 *    and folding panels fall back to plain markup until they are). */

import type { DrawnReads } from "../helpers/hass-changes";
import { haHas } from "../helpers/ha-has";
import { haToday } from "../helpers/ha-time";
import { isLocaleLoaded } from "../helpers/locale-core";

interface ReadHass {
  language?: string;
  states?: Record<string, { attributes?: { friendly_name?: unknown } } | undefined>;
}

/** The elements of Home Assistant the settings rows use where it has them:
 *  settings/fields.ts switchRow, helpers/select-field.ts,
 *  helpers/check-field.ts, helpers/collapsible.ts. */
const HA_ROW_ELEMENTS = ["ha-settings-row", "ha-switch", "ha-select", "ha-checkbox", "ha-expansion-panel"] as const;

export function settingsDrawnReads(hass: ReadHass, pickedLists: readonly string[]): DrawnReads {
  const states = hass.states || {};
  const reads: unknown[] = [];
  for (const id of Object.keys(states)) {
    if (id.startsWith("todo.")) reads.push(id, states[id]?.attributes?.friendly_name);
  }
  reads.push("|");
  for (const id of pickedLists) reads.push(id, states[id]?.attributes?.friendly_name);
  reads.push("|", isLocaleLoaded(hass.language), haToday());
  for (const tag of HA_ROW_ELEMENTS) reads.push(haHas(tag));
  return reads;
}
