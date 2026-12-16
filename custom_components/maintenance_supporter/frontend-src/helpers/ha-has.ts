/** Home Assistant's own 2026 components carry the panel, the cards and the
 *  dialogs: HA's dialog header and adaptive dialog (a bottom sheet on a
 *  phone), ha-dropdown menus, ha-settings-row + ha-switch,
 *  ha-expansion-panel, ha-alert, ha-select, ha-input, ha-checkbox and
 *  ha-tab-group. Until 2.127.0 that was one of two looks behind a switch;
 *  the classic one is gone.
 *
 *  What stays is this question, asked by each field wrapper: a component
 *  Home Assistant has not registered (an older or a newer core, a test
 *  runner) keeps the wrapper's own plain markup, so nothing breaks where an
 *  element is missing. Probed live on 2026.7.2, 2026.10.4 and 2026.11: all
 *  of them registered in the panel and on dashboards, with the same
 *  properties and events (2026-10-31). */
export function haHas(tag: string): boolean {
  return !!customElements.get(tag);
}
