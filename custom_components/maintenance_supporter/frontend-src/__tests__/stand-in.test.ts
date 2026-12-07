/**
 * #293: standing in on a rotation. The completion dialog asks who did it and
 * says whether the person on duty keeps the turn.
 *
 * "Today was my daughter's turn, she is out, so my wife completed the task.
 * My daughter has effectively skipped." The server decides
 * (helpers/assignees.py keeps_turn_for); tests/test_rotation_stand_in.py
 * reads the same vectors.
 */

import { expect, fixture as mount, html } from "@open-wc/testing";
import { awayOf, defaultDoneBy, doneByChoices, keepsTurnFor, rotationOf, type RotatingTask } from "../helpers/stand-in.js";
import { buildCompleteDialogArgs } from "../helpers/complete-dialog-args.js";
import { completedByLabel } from "../helpers/object-history.js";
import { completedByDetail } from "../helpers/task-trace.js";
import { t } from "../styles.js";
import type { HAUser, HistoryEntry, HomeAssistant, MaintenanceTask } from "../types.js";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog.js";
import "../components/complete-dialog.js";
import vectors from "./fixtures/stand-in-vectors.json";

interface Vector {
  note: string;
  task: RotatingTask;
  completed_by: string | null;
  keep_turn: boolean | null;
  away?: string[];
  expected: string | null;
}

const BINS: RotatingTask = { assignee_pool: ["anna", "mum", "lena"], rotation_strategy: "round_robin", responsible_user_id: "anna" };
const FAMILY: HAUser[] = [
  { id: "anna", name: "Anna" },
  { id: "mum", name: "Mum" },
  { id: "lena", name: "Lena" },
  { id: "dad", name: "Dad" },
  { id: "tablet", name: "Kitchen tablet", is_shared_device: true },
];

describe("who keeps the turn, the shared vectors (#293)", () => {
  it("gives every expected value", () => {
    const all = vectors.vectors as Vector[];
    expect(all.length).to.be.greaterThan(12);
    for (const v of all) expect(keepsTurnFor(v.task, v.completed_by, v.keep_turn, v.away ?? []), v.note).to.equal(v.expected);
  });
});

describe("what the dialog offers (#293)", () => {
  it("a rotation of two or more, nothing else", () => {
    expect(rotationOf({ ...BINS })).to.deep.equal(BINS);
    expect(rotationOf({ ...BINS, rotation_strategy: null }), "shared, no rotation").to.equal(null);
    expect(rotationOf({ ...BINS, assignee_pool: ["anna"] }), "one person").to.equal(null);
    expect(rotationOf({ responsible_user_id: "anna" }), "one responsible person").to.equal(null);
    expect(rotationOf(null)).to.equal(null);
    // least_completed and by_weekday get the row too: who did it counts there
    expect(rotationOf({ ...BINS, rotation_strategy: "least_completed" })).to.not.equal(null);
  });

  it("the people of the rotation, and a viewer who takes no turn", () => {
    expect(doneByChoices(BINS, "mum", FAMILY)).to.deep.equal(["anna", "mum", "lena"]);
    expect(doneByChoices(BINS, "dad", FAMILY), "dad ticks the chores off").to.deep.equal(["anna", "mum", "lena", "dad"]);
    expect(doneByChoices(BINS, "tablet", FAMILY), "a tablet is nobody").to.deep.equal(["anna", "mum", "lena"]);
    expect(doneByChoices(BINS, undefined, FAMILY)).to.deep.equal(["anna", "mum", "lena"]);
  });

  it("starts with the viewer, on a shared device with the person on duty", () => {
    expect(defaultDoneBy(BINS, "mum", FAMILY)).to.equal("mum");
    expect(defaultDoneBy(BINS, "anna", FAMILY)).to.equal("anna");
    expect(defaultDoneBy(BINS, "dad", FAMILY)).to.equal("dad");
    expect(defaultDoneBy(BINS, "tablet", FAMILY)).to.equal("anna");
    expect(defaultDoneBy(BINS, undefined, FAMILY)).to.equal("anna");
  });

  it("every surface hands the rotation to the dialog", () => {
    const task = { id: "t1", name: "Empty the recycling bin", ...BINS } as unknown as MaintenanceTask;
    const args = buildCompleteDialogArgs({ entryId: "e1", taskId: "t1", taskName: task.name, task, objects: [], lang: "en" });
    expect(args.rotation).to.deep.equal(BINS);
    const plain = { id: "t2", name: "Descale" } as unknown as MaintenanceTask;
    expect(buildCompleteDialogArgs({ entryId: "e1", taskId: "t2", taskName: "Descale", task: plain, objects: [], lang: "en" }).rotation).to.equal(null);
  });
});

describe("the history names a stand-in (#293)", () => {
  const names: Record<string, string> = { anna: "Anna", mum: "Mum", tablet: "Kitchen tablet" };
  const name = (id: string) => names[id] ?? null;

  it("in the object and area records", () => {
    expect(completedByLabel({ completedBy: "mum", completedVia: null, stoodInFor: "anna" }, name, "en")).to.equal("Mum (stood in for Anna)");
    expect(completedByLabel({ completedBy: "mum", completedVia: "tablet", stoodInFor: "anna" }, name, "en")).to.equal(
      "Mum (via Kitchen tablet) (stood in for Anna)",
    );
    expect(completedByLabel({ completedBy: "mum", completedVia: null, stoodInFor: "gone" }, name, "en"), "a person who left").to.equal("Mum");
    expect(completedByLabel({ completedBy: "mum", completedVia: null }, name, "en")).to.equal("Mum");
  });

  it("in the task's trace", () => {
    const h = { timestamp: "2026-11-28T10:00:00+00:00", type: "completed", completed_by: "mum", stood_in_for: "anna" } as HistoryEntry;
    expect(completedByDetail(h, name, "en")).to.deep.equal({ label: "Completed by", value: "Mum (stood in for Anna)" });
  });
});

// ─── the dialog ─────────────────────────────────────────────────────────────

interface Sent { type: string; done_by?: string; keep_turn?: boolean; [key: string]: unknown }

function hassAs(viewer: string, sent: Sent[], users: HAUser[] = FAMILY): HomeAssistant {
  return {
    language: "en",
    locale: { language: "en" },
    user: { id: viewer, name: viewer, is_admin: false, is_owner: false },
    connection: {
      sendMessagePromise: async (msg: Sent) => {
        if (msg.type === "maintenance_supporter/users/list") return { users };
        sent.push(msg);
        return { success: true, undo: true };
      },
    },
  } as unknown as HomeAssistant;
}

async function openDialog(viewer: string, rotation: RotatingTask | null, sent: Sent[], users: HAUser[] = FAMILY): Promise<MaintenanceCompleteDialog> {
  const el = await mount<MaintenanceCompleteDialog>(html`<maintenance-complete-dialog></maintenance-complete-dialog>`);
  el.hass = hassAs(viewer, sent, users);
  el.entryId = "e1";
  el.taskId = "t1";
  el.taskName = "Empty the recycling bin";
  el.lang = "en";
  el.rotation = rotation;
  el.open();
  await el.updateComplete;
  // the household loads after the first draw
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
  return el;
}

const chips = (el: MaintenanceCompleteDialog) => [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".done-by-chip")];
const chosen = (el: MaintenanceCompleteDialog) => chips(el).filter((c) => c.getAttribute("aria-checked") === "true").map((c) => c.querySelector(".done-by-name")!.textContent);
const box = (el: MaintenanceCompleteDialog) => el.shadowRoot!.querySelector<HTMLInputElement>(".keep-turn input, .keep-turn ha-checkbox");
const boxText = (el: MaintenanceCompleteDialog) => el.shadowRoot!.querySelector(".keep-turn")?.textContent?.trim() ?? null;

async function complete(el: MaintenanceCompleteDialog): Promise<void> {
  await (el as unknown as { _complete(): Promise<void> })._complete();
}

describe("the completion dialog on a rotation (#293)", () => {
  it("has no row for a task without a rotation, and sends neither answer", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", null, sent);
    expect(chips(el).length).to.equal(0);
    await complete(el);
    expect(sent.length).to.equal(1);
    expect("done_by" in sent[0]).to.equal(false);
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("the issue: mum opens Anna's turn; she is chosen and Anna keeps the turn, no tap needed", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent);
    expect(chips(el).map((c) => c.querySelector(".done-by-name")!.textContent)).to.deep.equal(["Anna", "Mum", "Lena"]);
    expect(chosen(el)).to.deep.equal(["Mum"]);
    // the chip of the person on duty says so
    expect(chips(el)[0].querySelector(".done-by-turn")!.textContent).to.equal(t("complete_turn_badge", "en"));
    expect(chips(el)[1].querySelector(".done-by-turn")).to.equal(null);
    expect(boxText(el)).to.equal("Anna keeps the turn");
    expect(box(el)!.checked).to.equal(true);
    await complete(el);
    expect(sent[0].done_by).to.equal("mum");
    expect(sent[0].keep_turn).to.equal(true);
  });

  it("Anna does her own turn: no box, the turn moves on", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("anna", BINS, sent);
    expect(chosen(el)).to.deep.equal(["Anna"]);
    expect(box(el)).to.equal(null);
    await complete(el);
    expect(sent[0].done_by).to.equal("anna");
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("one tap: mum enters it for Anna, who did it herself", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent);
    chips(el)[0].click();
    await el.updateComplete;
    expect(chosen(el)).to.deep.equal(["Anna"]);
    expect(box(el), "nothing to keep: she did it").to.equal(null);
    await complete(el);
    expect(sent[0].done_by).to.equal("anna");
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("one tap: mum did it and the turn moves on all the same", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent);
    const input = box(el)!;
    input.checked = false;
    input.dispatchEvent(new Event("change"));
    await el.updateComplete;
    await complete(el);
    expect(sent[0].done_by).to.equal("mum");
    expect(sent[0].keep_turn).to.equal(false);
  });

  it("dad takes no turn: he is offered as well, and the box starts empty", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("dad", BINS, sent);
    expect(chips(el).map((c) => c.querySelector(".done-by-name")!.textContent)).to.deep.equal(["Anna", "Mum", "Lena", "Dad"]);
    expect(chosen(el)).to.deep.equal(["Dad"]);
    expect(box(el)!.checked, "he ticks the chores off for the person on duty").to.equal(false);
    await complete(el);
    expect(sent[0].done_by).to.equal("dad");
    expect(sent[0].keep_turn).to.equal(false);
  });

  it("choosing another person puts the box back to its rule", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("dad", BINS, sent);
    const input = box(el)!;
    input.checked = true;
    input.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(box(el)!.checked).to.equal(true);
    chips(el)[2].click(); // Lena, of the rotation
    await el.updateComplete;
    expect(box(el)!.checked, "Lena stood in: Anna keeps the turn").to.equal(true);
    chips(el)[3].click(); // back to dad
    await el.updateComplete;
    expect(box(el)!.checked, "his own tick is gone with the choice").to.equal(false);
  });

  it("on the kitchen tablet the person on duty is chosen, and the tablet is no choice", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("tablet", BINS, sent);
    expect(chips(el).map((c) => c.querySelector(".done-by-name")!.textContent)).to.deep.equal(["Anna", "Mum", "Lena"]);
    expect(chosen(el)).to.deep.equal(["Anna"]);
    chips(el)[1].click(); // mum did it
    await el.updateComplete;
    expect(boxText(el)).to.equal("Anna keeps the turn");
    await complete(el);
    expect(sent[0].done_by).to.equal("mum");
    expect(sent[0].keep_turn).to.equal(true);
  });

  it("least completed: the row, but no box (it counts who did it)", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", { ...BINS, rotation_strategy: "least_completed" }, sent);
    expect(chosen(el)).to.deep.equal(["Mum"]);
    expect(box(el)).to.equal(null);
    await complete(el);
    expect(sent[0].done_by).to.equal("mum");
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("without the household's names the row stays away and the server decides", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent, []);
    expect(chips(el).length).to.equal(0);
    await complete(el);
    expect("done_by" in sent[0]).to.equal(false);
  });

  it("opened for the next task it starts over", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent);
    chips(el)[2].click(); // Lena
    await el.updateComplete;
    (el as unknown as { _close(): void })._close();
    el.taskId = "t2";
    el.rotation = { ...BINS, responsible_user_id: "mum" };
    el.open();
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    expect(chosen(el)).to.deep.equal(["Mum"]);
    expect(box(el), "her own turn").to.equal(null);
  });
});

// ─── a deactivated account (bug review 2026-12-05, R10-7) ───────────────────

describe("a deactivated account in a rotation (R10-7)", () => {
  // Anna's account is deactivated: the household's list leaves her out.
  const WITHOUT_ANNA = FAMILY.filter((u) => u.id !== "anna");
  const names = (el: MaintenanceCompleteDialog) => chips(el).map((c) => c.querySelector(".done-by-name")!.textContent);

  it("is told from the household's list, once there is one", () => {
    expect(awayOf(BINS, WITHOUT_ANNA)).to.deep.equal(["anna"]);
    expect(awayOf(BINS, FAMILY)).to.deep.equal([]);
    expect(awayOf(BINS, []), "no list: nothing is known").to.deep.equal([]);
    expect(awayOf(BINS, null)).to.deep.equal([]);
  });

  it("is no choice, and is not chosen for a shared device", () => {
    expect(doneByChoices(BINS, "mum", WITHOUT_ANNA)).to.deep.equal(["mum", "lena"]);
    expect(doneByChoices(BINS, "dad", WITHOUT_ANNA)).to.deep.equal(["mum", "lena", "dad"]);
    expect(defaultDoneBy(BINS, "tablet", WITHOUT_ANNA), "nobody: somebody has to be tapped").to.equal(null);
    expect(defaultDoneBy(BINS, "mum", WITHOUT_ANNA)).to.equal("mum");
    expect(defaultDoneBy({ ...BINS, responsible_user_id: "mum" }, "tablet", WITHOUT_ANNA), "the person on duty is there").to.equal("mum");
  });

  it("the dialog: no chip that never loads, no box without a name, no turn kept", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent, WITHOUT_ANNA);
    expect(names(el)).to.deep.equal(["Mum", "Lena"]);
    expect(chips(el).some((c) => c.disabled)).to.equal(false);
    expect(chosen(el)).to.deep.equal(["Mum"]);
    expect(box(el) === null, "no box: the task moves on").to.equal(true);
    await complete(el);
    expect(sent[0].done_by).to.equal("mum");
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("the dialog on the tablet: nobody is chosen for the account that is gone", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("tablet", BINS, sent, WITHOUT_ANNA);
    expect(names(el)).to.deep.equal(["Mum", "Lena"]);
    expect(chosen(el)).to.deep.equal([]);
    chips(el)[1].click(); // Lena did it
    await el.updateComplete;
    expect(box(el) === null).to.equal(true);
    await complete(el);
    expect(sent[0].done_by).to.equal("lena");
    expect("keep_turn" in sent[0]).to.equal(false);
  });

  it("the dialog: somebody else's account is deactivated, the box is there as usual", async () => {
    const sent: Sent[] = [];
    const el = await openDialog("mum", BINS, sent, FAMILY.filter((u) => u.id !== "lena"));
    expect(names(el)).to.deep.equal(["Anna", "Mum"]);
    expect(boxText(el)).to.equal("Anna keeps the turn");
    await complete(el);
    expect(sent[0].keep_turn).to.equal(true);
  });
});
