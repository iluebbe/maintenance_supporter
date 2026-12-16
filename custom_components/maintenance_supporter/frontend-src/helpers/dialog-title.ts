/** A dialog title that ends in an ellipsis when it does not fit.
 *
 *  Home Assistant's dialog header draws `headerTitle` on one line and cuts a
 *  long one at the edge with nothing to show for it: its header asks for an
 *  ellipsis on a flex box, where `text-overflow` does nothing. "Complete: " +
 *  a long task name lost its end on every phone and, past some 50 letters,
 *  on a desktop too; the Ukrainian "new task" title did at 320 px (size sweep
 *  2026-12-10).
 *
 *  ha-dialog takes a title element of our own in its `headerTitle` slot, and
 *  that one we can style. The dialog's name for a screen reader came from
 *  `headerTitle` as well, so it goes in through `accessibleLabel` instead. A
 *  core whose ha-dialog has no `accessibleLabel` (and a test runner, where
 *  ha-dialog is not registered) keeps `headerTitle` as before: a cut title is
 *  the smaller loss than a dialog without a name.
 *
 *  In a dialog's template:
 *
 *    <ha-dialog open .headerTitle=${headerTitleProp(title)}
 *      .accessibleLabel=${accessibleLabelProp(title)}>
 *      ${dialogTitleSlot(title)}
 *
 *  Not for ha-adaptive-dialog (helpers/modal-shell.ts): it has no
 *  `accessibleLabel` to hand on, so there the title stays Home Assistant's
 *  element and only gets the ellipsis ({@link ellipsizeAdaptiveTitle}). */

import { html, nothing, type TemplateResult } from "lit";

/** Whether Home Assistant's ha-dialog can be named apart from its title. */
export function ownsDialogTitle(): boolean {
  const cls = customElements.get("ha-dialog");
  return !!cls && "accessibleLabel" in cls.prototype;
}

/** What `headerTitle` gets: nothing where the title is our own element. */
export function headerTitleProp(title: string | undefined): string | undefined {
  return ownsDialogTitle() ? undefined : title;
}

/** What `accessibleLabel` gets: the title, where the title is our own element. */
export function accessibleLabelProp(title: string | undefined): string | undefined {
  return ownsDialogTitle() ? title : undefined;
}

/** The frames Home Assistant gets to draw its header before we stop looking. */
const TITLE_FRAMES = 30;

function findTitle(root: ParentNode | null): HTMLElement | null {
  if (!root) return null;
  const own = root.querySelector<HTMLElement>("#ha-dialog-title");
  if (own) return own;
  for (const el of root.querySelectorAll("*")) {
    const inner = el.shadowRoot && findTitle(el.shadowRoot);
    if (inner) return inner;
  }
  return null;
}

/** An ellipsis for the title ha-adaptive-dialog draws from `headerTitle` (a
 *  bottom sheet on a phone, a dialog otherwise): "Filter prüfen und reinigen
 *  im Dachg" ended at the edge. The element is in Home Assistant's shadow
 *  roots, so the rule goes onto it once it is there; a core that names it
 *  differently keeps the cut title. Call it on every render: turning the
 *  phone swaps the sheet for the dialog. */
export function ellipsizeAdaptiveTitle(dialog: Element | undefined, frames = TITLE_FRAMES): void {
  if (!dialog) return;
  const title = findTitle(dialog.shadowRoot);
  if (title) {
    Object.assign(title.style, { display: "block", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
    return;
  }
  if (frames > 0) requestAnimationFrame(() => { if (dialog.isConnected) ellipsizeAdaptiveTitle(dialog, frames - 1); });
}

/** The title as ha-dialog's first child. One line, an ellipsis where it ends
 *  early, the whole text on hover. Styled here, so that no dialog has to
 *  carry the rule in its own stylesheet. */
export function dialogTitleSlot(title: string | undefined): TemplateResult | typeof nothing {
  if (!ownsDialogTitle() || title === undefined) return nothing;
  return html`<span slot="headerTitle" class="ms-dialog-title" title=${title}
    style="display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${title}</span>`;
}
