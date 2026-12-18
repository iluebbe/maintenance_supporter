/**
 * #323: the order of a part, recorded where its reminder is.
 *
 * The order lives on the part (#261) and was recorded on the parts shelf
 * only. While doing things the list is what one looks at: the reminder
 * there ("Buy ..."), the calendar, the task's page. To say "ordered" one
 * had to read the reminder, open the object, find the part, come back.
 *
 * A buy reminder now carries the order itself: *Ordered...* opens the small
 * form of the shelf (how many, expected when) in a dialog, *Cancel order*
 * takes it back. This module is what the three surfaces share: which part a
 * reminder is for, the sentence that says what is on order, the two calls.
 */

import { formatDate, formatNumber, t } from "../styles";
import type { HomeAssistant, MaintenanceObjectResponse, MaintenancePart, MaintenanceTask } from "../types";
import type { MaintenancePartOrderDialog } from "../components/part-order-dialog";
import { confirmAction } from "./confirm";
import { runWs } from "./ws-run";

const TAG = "maintenance-part-order-dialog";

export type PartOrder = NonNullable<MaintenancePart["on_order"]>;

/** The part a buy reminder is for; null for any other task, and for a
 *  reminder whose part is gone. */
export function buyTaskPart(
  objects: readonly Pick<MaintenanceObjectResponse, "entry_id" | "parts">[],
  entryId: string,
  task: Pick<MaintenanceTask, "part_ref"> | null | undefined,
): MaintenancePart | null {
  const partId = task?.part_ref?.part_id;
  if (!partId) return null;
  const own = objects.find((obj) => obj.entry_id === entryId);
  return own?.parts?.find((part) => part.id === partId) ?? null;
}

/** "On order: 2, expected 21 Dec": the shelf's badge, the row's tooltip. */
export function orderText(order: PartOrder, L: string): string {
  const qty = formatNumber(order.quantity, L);
  return order.expected
    ? t("part_ordered_arrives", L).replace("{qty}", qty).replace("{date}", formatDate(order.expected, L))
    : t("part_ordered", L).replace("{qty}", qty);
}

function mountPoint(): ShadowRoot | HTMLElement {
  return document.querySelector("home-assistant")?.shadowRoot ?? document.body;
}

/** Ask how many were ordered and when they arrive, and record it. Resolves
 *  true once the order is recorded, false when the form was closed. */
export async function recordPartOrder(hass: HomeAssistant, entryId: string, part: MaintenancePart, lang: string): Promise<boolean> {
  await import("../components/part-order-dialog");
  const root = mountPoint();
  let dlg = root.querySelector<MaintenancePartOrderDialog>(TAG);
  if (!dlg) {
    dlg = document.createElement(TAG) as MaintenancePartOrderDialog;
    root.appendChild(dlg);
  }
  dlg.hass = hass;
  return dlg.ask({ entryId, part, lang });
}

export interface CancelOrderOptions {
  lang: string;
  /** Ask first: where the button is a glyph, a tap beside Complete would
   *  otherwise take an order back without a word. */
  ask?: boolean;
  onError?: (message: string) => void;
  busy?: (busy: boolean) => void;
}

/** Take the order back. Resolves true once it is gone. */
export async function cancelPartOrder(hass: HomeAssistant, entryId: string, part: MaintenancePart, opts: CancelOrderOptions): Promise<boolean> {
  const L = opts.lang;
  if (opts.ask) {
    const sure = await confirmAction(hass, {
      // The action as the title, the part below it: a title is one line,
      // and on a phone a part's name pushed the verb off its end.
      title: t("part_order_cancel", L),
      message: [part.name, part.on_order ? orderText(part.on_order, L) : ""].filter(Boolean).join(" · "),
      confirmText: t("part_order_cancel", L),
      // "Cancel" beside "Cancel order" would say the same thing twice.
      cancelText: t("back", L),
      danger: true,
    });
    if (!sure) return false;
  }
  const result = await runWs(
    { hass },
    { type: "maintenance_supporter/part/order_cancel", entry_id: entryId, part_id: part.id },
    { lang: L, busy: opts.busy, onError: opts.onError },
  );
  return result !== undefined;
}
