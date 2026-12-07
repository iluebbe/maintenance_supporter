/**
 * Bug review 2026-12-05, the parts interface: the Low findings that were
 * fixed.
 *
 *   U10-5   the completion dialog of a buy task: the date the shelf life
 *           gives follows a back-dated completion, as it does in Bought
 *   U10-6   the shelf: a part deleted while its edit form is open takes the
 *           form with it, so "Add part" is offered again
 *   U10-7   the find field: a barcode and Enter on a part whose stock is
 *           not counted opens no Bought; the line below the part says why
 *   U10-8   the find field: a part number that happens to pass the check
 *           digit of a barcode is still found as a part number
 *   U10-10  the parts card's editor: an entry of `filter_objects` that no
 *           box stands for goes with the first change, so "empty = all
 *           objects" can be reached
 *   U10-11  Adjust stock says zero where the server books zero
 *   U10-12  right-to-left: the find field's room for its icon is where the
 *           icon stands
 *
 * The panel's side of U10-7 and U10-8 (All parts) is beside its siblings
 * in part-codes.test.ts.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/complete-dialog";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import "../components/confirm-dialog";
import type { MaintenanceConfirmDialog } from "../components/confirm-dialog";
import "../components/parts-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import "../components/parts-list.js";
import type { MaintenancePartsList, PartListRow } from "../components/parts-list.js";
import { MaintenanceSupporterPartsCardEditor, PARTS_CARD_TAG, type PartsCardConfig } from "../components/parts-card.js";
import { buildCompleteDialogArgs } from "../helpers/complete-dialog-args.js";
import { addDaysIso, haToday } from "../helpers/ha-time";
import { cleanGtin, searchParts } from "../helpers/part-codes.js";
import { invalidateSettingsCache } from "../helpers/settings-cache.js";
import { t } from "../styles";
import type { MaintenanceObjectResponse, MaintenancePart, MaintenanceTask } from "../types";
import { createMockHass } from "./_test-utils.js";

interface Sent { type: string; [key: string]: unknown }
type El = HTMLElement & { updateComplete: Promise<unknown> };

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

// ─── U10-5: a buy task's completion, back-dated ─────────────────────────────

const buyTask = { id: "t_buy", name: "Buy: Antiseptic wipes", part_ref: { part_id: "wipes" } } as unknown as MaintenanceTask;
const kit = (part: Partial<MaintenancePart>): MaintenanceObjectResponse[] =>
  [{ entry_id: "e1", object: { name: "First-aid kit" }, tasks: [buyTask], parts: [{ id: "wipes", name: "Antiseptic wipes", unit: "pcs", stock: 0, is_low: true, ...part }] }] as unknown as MaintenanceObjectResponse[];

async function buyDialog(part: Partial<MaintenancePart>) {
  const sent: Sent[] = [];
  const el = await fixture<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog></maintenance-complete-dialog>`);
  el.hass = { language: "en", locale: { language: "en" }, connection: { sendMessagePromise: async (msg: Sent) => { sent.push(msg); return { success: true, undo: true }; } } } as never;
  const args = buildCompleteDialogArgs({ entryId: "e1", taskId: "t_buy", taskName: buyTask.name, task: buyTask, objects: kit(part), lang: "en" });
  el.entryId = "e1";
  el.taskId = "t_buy";
  el.taskName = buyTask.name;
  el.lang = "en";
  el.restockDefault = args.restock_default ?? null;
  el.restockShelfLife = args.restock_shelf_life ?? null;
  el.restockDated = !!args.restock_dated;
  el.open();
  await el.updateComplete;
  return { el, sent };
}

const finish = async (el: MaintenanceCompleteDialog) => {
  await (el as unknown as { _complete(): Promise<void> })._complete();
};

/** The Expires field of the purchase. */
const expiresOf = (el: MaintenanceCompleteDialog) =>
  el.shadowRoot!.querySelector<HTMLElement & { value: string }>(".restock-expires ms-date-field")!;

/** "Completed at": asked for with its button, then set (or cleared) in its field. */
async function completedAt(el: MaintenanceCompleteDialog, value: string): Promise<void> {
  const field = () => el.shadowRoot!.querySelector<HTMLElement>('ms-date-field[kind="datetime"]');
  if (!field()) {
    el.shadowRoot!.querySelector<HTMLButtonElement>(".backdate-pick:not(.restock-expires-add)")!.click();
    await el.updateComplete;
  }
  field()!.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  await el.updateComplete;
}

describe("completing a buy task on another day: the date the shelf life gives (U10-5)", () => {
  it("follows a back-dated completion, and is sent that way", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 30 });
    expect(expiresOf(el).value, "at first counted from today").to.equal(addDaysIso(haToday(), 30));
    const receipt = addDaysIso(haToday(), -20);
    await completedAt(el, `${receipt}T09:00:00`);
    expect(expiresOf(el).value, "counted from the day of the receipt").to.equal(addDaysIso(receipt, 30));
    await finish(el);
    expect(sent.length).to.equal(1);
    expect([sent[0].completed_at, sent[0].restock_expires]).to.deep.equal([`${receipt}T09:00:00`, addDaysIso(receipt, 30)]);
  });

  it("goes back to today's when the completion moment is cleared again", async () => {
    const { el } = await buyDialog({ shelf_life_days: 30 });
    await completedAt(el, `${addDaysIso(haToday(), -20)}T09:00:00`);
    await completedAt(el, "");
    expect(expiresOf(el).value).to.equal(addDaysIso(haToday(), 30));
  });

  it("a date from the package stays where it is", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 30 });
    const onPackage = addDaysIso(haToday(), 200);
    expiresOf(el).dispatchEvent(new CustomEvent("value-changed", { detail: { value: onPackage } }));
    await el.updateComplete;
    await completedAt(el, `${addDaysIso(haToday(), -20)}T09:00:00`);
    expect(expiresOf(el).value, "typed, so it no longer follows").to.equal(onPackage);
    await finish(el);
    expect(sent[0].restock_expires).to.equal(onPackage);
  });

  it("a field that was emptied stays empty", async () => {
    const { el, sent } = await buyDialog({ shelf_life_days: 30 });
    expiresOf(el).dispatchEvent(new CustomEvent("value-changed", { detail: { value: "" } }));
    await el.updateComplete;
    await completedAt(el, `${addDaysIso(haToday(), -20)}T09:00:00`);
    expect(expiresOf(el).value).to.equal("");
    await finish(el);
    expect(sent[0].restock_expires, "no date, as U10-4 says it").to.equal(null);
  });
});

// ─── U10-6 and U10-11: the parts shelf ──────────────────────────────────────

const FILTER: MaintenancePart = { id: "p1", name: "HEPA filter", unit: "pcs", stock: 5, is_low: false };
const BRUSH: MaintenancePart = { id: "p2", name: "Brush", stock: null, is_low: false };

async function shelf(parts: MaintenancePart[]) {
  const sent: Sent[] = [];
  const hass = { language: "en", connection: { sendMessagePromise: async (msg: Sent) => { sent.push(msg); return { success: true }; } } };
  const el = await fixture<MaintenancePartsSection>(html`
    <maintenance-parts-section .hass=${hass as never} .entryId=${"e1"} .parts=${parts.map((p) => ({ ...p }))} .canWrite=${true} .currencySymbol=${"€"}></maintenance-parts-section>
  `);
  await el.updateComplete;
  return { el, sent };
}

const rowOf = (el: MaintenancePartsSection, name: string) =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part-row")].find((r) => r.textContent!.includes(name))!;
const iconButton = (row: HTMLElement, key: string) =>
  [...row.querySelectorAll<HTMLElement>("ha-icon-button")].find((b) => b.getAttribute("title") === t(key, "en"))!;
const addPart = (el: MaintenancePartsSection) => el.shadowRoot!.querySelector<HTMLElement>(".section-head ha-button");
const editForm = (el: MaintenancePartsSection) => el.shadowRoot!.querySelector<HTMLElement>(".part-form");

async function openEdit(el: MaintenancePartsSection, name: string): Promise<void> {
  iconButton(rowOf(el, name), "edit").click();
  await el.updateComplete;
  expect(editForm(el) !== null, "the edit form is open").to.equal(true);
  expect(addPart(el) === null, "no second form beside it").to.equal(true);
}

/** Press the bin of a part and say yes in the confirm dialog. */
async function deletePart(el: MaintenancePartsSection, name: string): Promise<void> {
  iconButton(rowOf(el, name), "delete").click();
  let dlg: MaintenanceConfirmDialog | null = null;
  for (let i = 0; i < 50 && !dlg?.shadowRoot?.querySelector("ha-dialog"); i++) {
    await tick(10);
    dlg = document.querySelector<MaintenanceConfirmDialog>("maintenance-confirm-dialog[data-ms-lovelace-confirm]");
  }
  expect(dlg?.shadowRoot?.querySelector("ha-dialog") != null, "the question is asked").to.equal(true);
  [...dlg!.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")][1].click();
  await tick();
  await el.updateComplete;
}

describe("the shelf: a part that goes while its edit form is open (U10-6)", () => {
  afterEach(() => {
    document.querySelectorAll("maintenance-confirm-dialog[data-ms-lovelace-confirm]").forEach((d) => d.remove());
  });

  it("deleted with its own bin: the form goes with it and Add part is back", async () => {
    const { el, sent } = await shelf([FILTER]);
    await openEdit(el, "HEPA filter");
    await deletePart(el, "HEPA filter");
    expect(sent.some((m) => m.type === "maintenance_supporter/part/delete" && m.part_id === "p1")).to.equal(true);
    // before the page has read the list again
    expect(editForm(el) === null, "the form went with its part").to.equal(true);
    expect(addPart(el) !== null, "Add part is offered again").to.equal(true);
    // and after: the last part is gone, the way to add one is there
    el.parts = [];
    await el.updateComplete;
    expect(addPart(el) !== null).to.equal(true);
  });

  it("deleted or moved by somebody else: the same", async () => {
    const { el } = await shelf([FILTER, BRUSH]);
    await openEdit(el, "HEPA filter");
    // the page reads the list again, the filter is no longer in it
    el.parts = [{ ...BRUSH }];
    await el.updateComplete;
    expect(editForm(el) === null).to.equal(true);
    expect(addPart(el) !== null, "Add part is offered again").to.equal(true);
  });

  it("the form of a part that is still there stays, with what was typed", async () => {
    const { el } = await shelf([FILTER, BRUSH]);
    await openEdit(el, "Brush");
    const name = editForm(el)!.querySelector<HTMLInputElement>("input")!;
    name.value = "Brush, soft";
    name.dispatchEvent(new Event("input"));
    await el.updateComplete;
    // the other part was deleted somewhere else
    el.parts = [{ ...BRUSH }];
    await el.updateComplete;
    expect(editForm(el) !== null, "still open").to.equal(true);
    expect(editForm(el)!.querySelector<HTMLInputElement>("input")!.value).to.equal("Brush, soft");
    expect(addPart(el) === null).to.equal(true);
  });

  it("deleting another part leaves the open form alone", async () => {
    const { el, sent } = await shelf([FILTER, BRUSH]);
    await openEdit(el, "HEPA filter");
    await deletePart(el, "Brush");
    expect(sent.some((m) => m.type === "maintenance_supporter/part/delete" && m.part_id === "p2")).to.equal(true);
    expect(editForm(el) !== null, "the filter's form stays").to.equal(true);
  });

  it("a new part's form is no part's: a reload of the list leaves it", async () => {
    const { el } = await shelf([FILTER]);
    addPart(el)!.click();
    await el.updateComplete;
    el.parts = [];
    await el.updateComplete;
    expect(editForm(el) !== null).to.equal(true);
  });
});

describe("the shelf: Adjust stock says what the server books (U10-11)", () => {
  async function adjust(el: MaintenancePartsSection, name: string): Promise<El> {
    const row = rowOf(el, name);
    row.querySelector<HTMLElement>('[data-form-trigger$="|adjust"]')!.click();
    await el.updateComplete;
    const form = row.querySelector<El>(".part-do-form > *")!;
    await form.updateComplete;
    return form;
  }

  async function preview(form: El, change: string): Promise<string> {
    const input = form.shadowRoot!.querySelector<HTMLInputElement>("input.qty")!;
    input.value = change;
    input.dispatchEvent(new Event("input"));
    await form.updateComplete;
    return form.shadowRoot!.querySelector(".preview")!.textContent!;
  }

  it("a change below what is there ends at zero, not below it", async () => {
    const { el } = await shelf([FILTER, BRUSH]);
    const form = await adjust(el, "HEPA filter");
    expect(await preview(form, "-8"), "5 pcs, 8 taken off").to.equal("New stock: 0 pcs");
    expect(await preview(form, "-5")).to.equal("New stock: 0 pcs");
    expect(await preview(form, "-2"), "above zero as before").to.equal("New stock: 3 pcs");
    expect(await preview(form, "2")).to.equal("New stock: 7 pcs");
  });

  it("a part without a count starts at zero with a change down", async () => {
    const { el } = await shelf([FILTER, BRUSH]);
    const form = await adjust(el, "Brush");
    expect(await preview(form, "-1")).to.equal("New stock: 0");
    expect(await preview(form, "3")).to.equal("New stock: 3");
  });
});

// ─── U10-8: a part number that looks like a barcode ─────────────────────────

interface Sample { name: string; mpn: string; gtin: string | null; alt_gtins: string[] | null }

const BELT: Sample = { name: "Drive belt", mpn: "12345670", gtin: null, alt_gtins: null };
const HOSE: Sample = { name: "Inlet hose", mpn: "9638-5074", gtin: null, alt_gtins: null };
const PODS: Sample = { name: "Dishwasher pods", mpn: "POD-60", gtin: "4006381333931", alt_gtins: ["036000291452"] };
const CAN: Sample = { name: "Spray can", mpn: "", gtin: "12345670", alt_gtins: [] };
const texts = (row: Sample) => [row.name, row.mpn];

describe("finding a part by a number that passes the check digit (U10-8)", () => {
  it("the numbers of these tests are barcodes by their check digit", () => {
    expect([cleanGtin("12345670"), cleanGtin("9638-5074"), cleanGtin("60002914")]).to.deep.equal(["12345670", "96385074", "60002914"]);
  });

  it("the part number is found with its last digit as with the ones before", () => {
    expect(searchParts([BELT, PODS], "1234567", texts), "one digit short: words").to.deep.equal({ rows: [BELT], code: null });
    expect(searchParts([BELT, PODS], "12345670", texts), "complete: still the part, as a search").to.deep.equal({ rows: [BELT], code: null });
    expect(searchParts([HOSE, PODS], "9638-5074", texts), "written with a dash").to.deep.equal({ rows: [HOSE], code: null });
  });

  it("a part that carries the number as its barcode is the answer, and it is a barcode", () => {
    expect(searchParts([BELT, CAN], "12345670", texts)).to.deep.equal({ rows: [CAN], code: "12345670" });
    expect(searchParts([BELT, PODS], "036000291452", texts)).to.deep.equal({ rows: [PODS], code: "036000291452" });
  });

  it("a barcode that is nobody's and no text has is still an unknown barcode", () => {
    expect(searchParts([BELT, PODS], "5012345678900", texts)).to.deep.equal({ rows: [], code: "5012345678900" });
  });

  it("a whole barcode inside a longer one is another product, not a find", () => {
    // 60002914 is a correct EAN-8 and stands inside the pods' 036000291452
    expect(searchParts([BELT, PODS], "60002914", texts)).to.deep.equal({ rows: [], code: "60002914" });
    // typed short of a barcode, the digits of the barcodes are searched as before
    expect(searchParts([BELT, PODS], "6000291", texts).rows).to.deep.equal([PODS]);
  });
});

const BELT_ROW: PartListRow = { part_id: "p9", entry_id: "e2", object_name: "Car", name: "Drive belt", mpn: "12345670", stock: 2, low: false };
const PODS_ROW: PartListRow = {
  part_id: "p1", entry_id: "e1", object_name: "Dishwasher", name: "Dishwasher pods", unit: "box",
  gtin: "4006381333931", alt_gtins: ["036000291452"], restock_quantity: 2, stock: 1, low: true,
};

async function partsList(dir: "ltr" | "rtl" = "ltr", rows: PartListRow[] = [BELT_ROW, PODS_ROW]) {
  invalidateSettingsCache();
  const { hass } = createMockHass({
    handlers: { "maintenance_supporter/parts/overview": () => ({ parts: rows, count: rows.length }) },
  });
  (hass as unknown as { user: unknown }).user = { id: "u1", name: "U", is_admin: true, is_owner: false };
  const wrap = await fixture<HTMLElement>(html`<div dir=${dir} style="width:420px">
    <maintenance-parts-list .hass=${hass}></maintenance-parts-list>
  </div>`);
  const list = wrap.querySelector<MaintenancePartsList>("maintenance-parts-list")!;
  await waitUntil(() => list.shadowRoot?.querySelector(".rows"), "the parts loaded");
  await list.updateComplete;
  return list;
}

const namesOf = (list: MaintenancePartsList) => [...list.shadowRoot!.querySelectorAll(".row .name")].map((n) => n.textContent!.trim());

async function find(list: MaintenancePartsList, text: string, enter = false): Promise<void> {
  const input = list.shadowRoot!.querySelector<HTMLInputElement>(".find-input")!;
  input.value = text;
  input.dispatchEvent(new Event("input"));
  await list.updateComplete;
  if (!enter) return;
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await list.updateComplete;
  await tick(0);
  await list.updateComplete;
}

describe("the parts list: a part number that passes the check digit (U10-8)", () => {
  it("keeps its part in the list; Enter is a search, not a purchase", async () => {
    const list = await partsList();
    await find(list, "1234567");
    expect(namesOf(list)).to.deep.equal(["Drive belt"]);
    await find(list, "12345670", true);
    expect(namesOf(list), "the last digit keeps it").to.deep.equal(["Drive belt"]);
    expect(list.shadowRoot!.querySelector(".empty") === null, "nothing said of an unknown barcode").to.equal(true);
    expect(list.shadowRoot!.querySelector(".form") === null, "no Bought opened").to.equal(true);
    // a barcode a part carries still opens its Bought
    await find(list, "036000291452", true);
    expect(namesOf(list)).to.deep.equal(["Dishwasher pods"]);
    expect(list.shadowRoot!.querySelector(".form ms-part-purchase[form-only]") !== null).to.equal(true);
  });
});

// ─── U10-7: a barcode on a part whose stock is not counted ──────────────────

/** Kept without a count: ten on the shelf, nobody counts them. */
const BLADES_ROW: PartListRow = { part_id: "p4", entry_id: "e2", object_name: "Car", name: "Wiper blades", gtin: "96385074", stock: null, low: false };
const NOT_COUNTED = "This part's stock is not counted. Enter a stock in the part's form to book purchases.";

describe("the parts list: a barcode on a part that is not counted (U10-7)", () => {
  const line = (list: MaintenancePartsList) => list.shadowRoot!.querySelector<HTMLElement>(".form");
  const forms = (list: MaintenancePartsList) => list.shadowRoot!.querySelectorAll("ms-part-purchase[form-only], ms-part-use[form-only]").length;
  /** The parts are read again, as the list does once a minute. */
  async function reread(list: MaintenancePartsList, rows: PartListRow[]): Promise<void> {
    (list as unknown as { _own: PartListRow[] })._own = rows;
    await list.updateComplete;
  }

  it("shows the part and why no Bought opens: a purchase would start the count at what was bought", async () => {
    const list = await partsList("ltr", [BELT_ROW, PODS_ROW, BLADES_ROW]);
    const asked: unknown[] = [];
    list.addEventListener("part-form-changed", (e) => asked.push((e as CustomEvent).detail));
    await find(list, "96385074", true);
    expect(namesOf(list)).to.deep.equal(["Wiper blades"]);
    expect(forms(list), "no form, as no pill offers one for this part").to.equal(0);
    expect(line(list) !== null, "the line below the part").to.equal(true);
    expect(line(list)!.closest(".row")!.getAttribute("data-part")).to.equal("e2|p4");
    expect(line(list)!.textContent!.trim()).to.equal(NOT_COUNTED);
    expect(asked, "a host hears what the line holds").to.deep.equal([{ key: "e2|p4", kind: "uncounted" }]);
    // the sentence answered that barcode: it goes when the field changes
    await find(list, "wiper");
    expect(namesOf(list)).to.deep.equal(["Wiper blades"]);
    expect(line(list) === null).to.equal(true);
    expect(asked.at(-1)).to.equal(null);
  });

  it("a counted part opens its Bought as before, also one with nothing left", async () => {
    const list = await partsList("ltr", [{ ...PODS_ROW, stock: 0 }, BLADES_ROW]);
    await find(list, "036000291452", true);
    expect(namesOf(list)).to.deep.equal(["Dishwasher pods"]);
    expect(list.shadowRoot!.querySelector(".form ms-part-purchase[form-only]") !== null, "zero is a count").to.equal(true);
    expect(list.shadowRoot!.querySelector(".not-counted") === null).to.equal(true);
    // an open form stays while the field is typed into, as before
    await find(list, "dish");
    expect(list.shadowRoot!.querySelector(".form ms-part-purchase[form-only]") !== null).to.equal(true);
  });

  it("the sentence goes once the part is counted, and no form opens by itself", async () => {
    const list = await partsList("ltr", [PODS_ROW, BLADES_ROW]);
    await find(list, "96385074", true);
    expect(line(list) !== null).to.equal(true);
    await reread(list, [PODS_ROW, { ...BLADES_ROW, stock: 10 }]);
    expect(namesOf(list)).to.deep.equal(["Wiper blades"]);
    expect(line(list) === null, "it is no longer true").to.equal(true);
    expect(forms(list)).to.equal(0);
  });

  it("typing on leaves the focus in the find field", async () => {
    // Closing a form puts the focus back on the pill that opened it. The
    // sentence was opened by no pill: by now the part is counted and has
    // pills, and the next key would have gone to one of them.
    const list = await partsList("ltr", [PODS_ROW, BLADES_ROW]);
    const input = list.shadowRoot!.querySelector<HTMLInputElement>(".find-input")!;
    input.focus();
    await find(list, "96385074", true);
    await reread(list, [PODS_ROW, { ...BLADES_ROW, stock: 10 }]);
    expect(list.shadowRoot!.querySelector('.row[data-part="e2|p4"] .actions ms-part-use') !== null, "precondition: the part has pills").to.equal(true);
    await find(list, "9638507");
    await tick();
    expect(namesOf(list)).to.deep.equal(["Wiper blades"]);
    expect(list.shadowRoot!.activeElement === input, "still in the find field").to.equal(true);
  });
});

// ─── U10-12: the find field, right-to-left ──────────────────────────────────

describe("the parts list's find field: room for its icon (U10-12)", () => {
  const paddings = (list: MaintenancePartsList) => {
    const style = getComputedStyle(list.shadowRoot!.querySelector<HTMLInputElement>(".find-input")!);
    return { left: style.paddingLeft, right: style.paddingRight };
  };

  it("left-to-right: on the left, where the icon stands", async () => {
    expect(paddings(await partsList("ltr"))).to.deep.equal({ left: "36px", right: "10px" });
  });

  it("right-to-left: on the right, where the icon stands there", async () => {
    const list = await partsList("rtl");
    expect(paddings(list)).to.deep.equal({ left: "10px", right: "36px" });
    const input = list.shadowRoot!.querySelector<HTMLInputElement>(".find-input")!.getBoundingClientRect();
    const icon = list.shadowRoot!.querySelector<HTMLElement>(".find ha-icon")!.getBoundingClientRect();
    expect(icon.right <= input.right && icon.left >= input.right - 36, "the icon is inside that room").to.equal(true);
  });
});

// ─── U10-10: the parts card's editor ────────────────────────────────────────

describe("the parts card's editor: an entry that no box stands for (U10-10)", () => {
  async function editor(config: Partial<PartsCardConfig>) {
    const { hass } = createMockHass({
      handlers: {
        "maintenance_supporter/objects": () => ({
          objects: [
            { entry_id: "e1", object: { name: "Dishwasher" }, tasks: [], parts: [{ id: "p1", name: "Pods" }] },
            { entry_id: "e2", object: { name: "Car" }, tasks: [], parts: [{ id: "p3", name: "Fluid" }] },
            { entry_id: "e3", object: { name: "Lamp" }, tasks: [], parts: [] },
          ],
        }),
      },
    });
    const el = await fixture<MaintenanceSupporterPartsCardEditor>(html`<maintenance-supporter-parts-card-editor .hass=${hass}></maintenance-supporter-parts-card-editor>`);
    el.setConfig({ type: `custom:${PARTS_CARD_TAG}`, ...config });
    const changes: PartsCardConfig[] = [];
    el.addEventListener("config-changed", (e) => changes.push((e as CustomEvent<{ config: PartsCardConfig }>).detail.config));
    await waitUntil(() => el.shadowRoot!.querySelector(".object-list"), "the objects loaded");
    await el.updateComplete;
    /** The boxes by object name: Car, Dishwasher (the lamp has no parts). */
    const set = async (name: string, on: boolean) => {
      const row = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".object-list .check-row")].find((r) => r.textContent!.trim() === name)!;
      const box = row.querySelector<HTMLInputElement>("input")!;
      box.checked = on;
      box.dispatchEvent(new Event("change"));
      await el.updateComplete;
    };
    return { el, changes, set };
  }

  it("a deleted object's entry goes with the first change, and empty = all can be reached", async () => {
    const { changes, set } = await editor({ filter_objects: ["gone"] });
    await set("Car", true);
    expect(changes.at(-1)!.filter_objects, "what the boxes show").to.deep.equal(["e2"]);
    await set("Car", false);
    expect("filter_objects" in changes.at(-1)!, "no box ticked: every object").to.equal(false);
  });

  it("the entries that have a box stay, by id or by name", async () => {
    const { changes, set } = await editor({ filter_objects: ["Car", "Old name", "e3", "gone"] });
    await set("Dishwasher", true);
    expect(changes.at(-1)!.filter_objects, "the renamed, the one without parts and the deleted one are gone").to.deep.equal(["Car", "e1"]);
    await set("Dishwasher", false);
    expect(changes.at(-1)!.filter_objects).to.deep.equal(["Car"]);
  });

  it("another setting leaves the list as it is", async () => {
    const { el, changes } = await editor({ filter_objects: ["gone", "e1"] });
    const low = el.shadowRoot!.querySelector<HTMLInputElement>(".low-only input")!;
    low.checked = true;
    low.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)).to.deep.equal({ type: `custom:${PARTS_CARD_TAG}`, filter_objects: ["gone", "e1"], low_only: true });
  });
});
