/**
 * QR deep-link routing tests (audit gap #9).
 *
 * A scanned QR code lands on the panel URL with ?entry_id&task_id&action=…
 * — until now only the URL *building* was tested, never the handling. These
 * tests pin the scan-to-complete story at the routing layer:
 *  - action=complete opens the pre-targeted complete dialog on the task view
 *  - action=quick_complete fires task/quick_complete silently
 *  - a no_defaults refusal falls back to the normal complete dialog
 *  - params are consumed once (cleaned from the URL)
 *  - an unknown entry_id lands safely on the overview
 */

import { expect } from "@open-wc/testing";
import type { MaintenanceCompleteDialog } from "../components/complete-dialog";
import { mountPanel, obj, resetTaskSeq, sr, task } from "./_panel-utils.js";
import { captureToasts } from "./_test-utils.js";

function setDeepLink(query: string) {
  history.replaceState(null, "", `${window.location.pathname}?${query}`);
}

async function settleRaf(el: { updateComplete: Promise<unknown> }) {
  // Deep-link dialog opens behind a requestAnimationFrame — and since the
  // dialogs became lazy code-split chunks, behind their dynamic import too.
  await customElements.whenDefined("maintenance-complete-dialog");
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  await new Promise((r) => setTimeout(r, 20));
  await (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
}

function completeDialog(el: HTMLElement): MaintenanceCompleteDialog | null {
  return sr(el).querySelector<MaintenanceCompleteDialog>("maintenance-complete-dialog");
}

/** The dialogs are lazy code-split chunks — the open lands whenever the
 *  whole lazy-UI group has loaded, so poll instead of guessing a delay.
 *  Generous window: under full-suite concurrency (70+ files) the 2 s the
 *  poll originally allowed was load-dependent flaky. */
async function waitForOpenCompleteDialog(el: HTMLElement): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (completeDialog(el)?.shadowRoot?.querySelector("ha-dialog")) return;
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe("panel deep links (QR scan routing)", () => {
  beforeEach(() => {
    resetTaskSeq();
    localStorage.clear();
    localStorage.setItem("msp-overview-tab", "dashboard");
  });
  afterEach(() => {
    localStorage.clear();
    history.replaceState(null, "", window.location.pathname);
  });

  it("?action=complete lands on the task and opens the pre-targeted dialog", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=complete");
    const { el } = await mountPanel([
      obj("e1", [task({ name: "Scan Me" })]),
    ]);
    await settleRaf(el);

    // Landed on the task detail…
    expect(sr(el).querySelector(".task-header"), "task detail rendered").to.exist;
    expect(sr(el).querySelector(".task-name-breadcrumb")!.textContent).to.include("Scan Me");
    // …with the complete dialog open and targeted at the scanned task.
    await waitForOpenCompleteDialog(el);
    const dlg = completeDialog(el)!;
    expect(dlg.shadowRoot!.querySelector("ha-dialog"), "complete dialog open").to.exist;
    expect(dlg.entryId).to.equal("e1");
    expect(dlg.taskId).to.equal("t1");
    expect(dlg.taskName).to.equal("Scan Me");
    // Params are consumed once: the URL is cleaned.
    expect(window.location.search).to.equal("");
  });

  it("?action=quick_complete fires task/quick_complete silently", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=quick_complete");
    const { el, sent } = await mountPanel(
      [obj("e1", [task({ name: "Quick" })])],
      { "maintenance_supporter/task/quick_complete": () => ({ success: true, via: "quick" }) },
    );
    await settleRaf(el);

    const quick = sent.filter((m) => m.type === "maintenance_supporter/task/quick_complete");
    expect(quick.length).to.equal(1);
    expect(quick[0].entry_id).to.equal("e1");
    expect(quick[0].task_id).to.equal("t1");
    // Silent path: no dialog opened.
    const dlg = completeDialog(el);
    expect(dlg?.shadowRoot?.querySelector("ha-dialog") ?? null).to.be.null;
  });

  it("quick_complete without defaults falls back to the complete dialog", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=quick_complete");
    const { el, sent } = await mountPanel(
      [obj("e1", [task({ name: "No Defaults" })])],
      {
        "maintenance_supporter/task/quick_complete": () => {
          throw { code: "no_defaults", message: "open the dialog instead" };
        },
      },
    );
    await settleRaf(el);
    await settleRaf(el); // fallback opens after the rejected promise settles

    expect(
      sent.filter((m) => m.type === "maintenance_supporter/task/quick_complete").length,
    ).to.equal(1);
    await waitForOpenCompleteDialog(el);
    const dlg = completeDialog(el)!;
    expect(dlg.shadowRoot!.querySelector("ha-dialog"), "fallback dialog open").to.exist;
    expect(dlg.taskName).to.equal("No Defaults");
  });

  it("quick_complete refused for missing details falls back to the dialog WITH the scan flag", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=quick_complete");
    const { el, sent } = await mountPanel(
      [obj("e1", [task({ name: "Needs Notes", require_tag_scan: true })])],
      {
        "maintenance_supporter/task/quick_complete": () => {
          throw { code: "completion_details_required", message: "notes required" };
        },
      },
    );
    await settleRaf(el);
    await settleRaf(el);

    await waitForOpenCompleteDialog(el);
    const dlg = completeDialog(el)!;
    expect(dlg.shadowRoot!.querySelector("ha-dialog"), "fallback dialog open").to.exist;
    expect(dlg.taskName).to.equal("Needs Notes");
    // The scan already happened: the gate is met, the note is not shown …
    expect(dlg.viaTagScan).to.equal(true);
    expect(dlg.requireTagScan).to.equal(true);
    expect(dlg.shadowRoot!.querySelector(".scan-required-note")).to.be.null;
    // … and the completion carries via_tag_scan for the backend's gate.
    const buttons = [...dlg.shadowRoot!.querySelectorAll(".dialog-actions ha-button")];
    (buttons[buttons.length - 1] as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 20));
    const complete = sent.find((m) => m.type === "maintenance_supporter/task/complete");
    expect(complete, "task/complete sent").to.exist;
    expect(complete!.via_tag_scan).to.equal(true);
  });

  it("the printed Complete QR (action=complete) counts as the scan", async () => {
    // action=complete URLs come ONLY from the QR generator (qr dialog, work
    // sheet, batch print) — the docs promise that scanning the printed QR
    // satisfies "Require tag scan". The 2026-08-29 version of this test
    // pinned the opposite, so a gated task refused its own sticker (bug
    // audit 2026-09-26, FE-5).
    setDeepLink("entry_id=e1&task_id=t1&action=complete");
    const { el } = await mountPanel([obj("e1", [task({ name: "Gated", require_tag_scan: true })])]);
    await settleRaf(el);
    await waitForOpenCompleteDialog(el);
    const dlg = completeDialog(el)!;
    expect(dlg.viaTagScan).to.equal(true);
    expect(dlg.shadowRoot!.querySelector(".scan-required-note"), "no 'scan required' note — this was the scan").to.equal(null);
  });

  it("any other quick_complete refusal relays the server's message", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=quick_complete");
    // The link is routed while the panel mounts: listen where Home Assistant
    // does, above the panel, before it is there.
    const toasts = captureToasts(window);
    const { el } = await mountPanel(
      [obj("e1", [task({ name: "Early" })])],
      {
        "maintenance_supporter/task/quick_complete": () => {
          throw { code: "too_early", message: "Earliest completion is 2026-09-01" };
        },
      },
    );
    await settleRaf(el);
    await settleRaf(el);
    // The known code gives the localized headline; the server's detail
    // (which says more than the code) follows in parentheses.
    expect(toasts.length, "one toast, handed to Home Assistant").to.equal(1);
    const toast = toasts[0].message;
    expect(toasts[0].action, "nothing to undo").to.equal(undefined);
    expect(toast).to.match(/^Too early — /);
    expect(toast).to.include("(Earliest completion is 2026-09-01)");
    const dlg = completeDialog(el);
    expect(dlg?.shadowRoot?.querySelector("ha-dialog") ?? null, "no dialog").to.be.null;
  });

  it("a silent quick_complete success reloads the data", async () => {
    setDeepLink("entry_id=e1&task_id=t1&action=quick_complete");
    const { el, sent } = await mountPanel(
      [obj("e1", [task({ name: "Quick" })])],
      { "maintenance_supporter/task/quick_complete": () => ({ success: true, via: "quick" }) },
    );
    await settleRaf(el);
    await settleRaf(el);
    // The deep link is only routed once the objects are known, so every
    // objects fetch AFTER the quick_complete is the reload it triggered.
    const atQuick = sent.findIndex((m) => m.type === "maintenance_supporter/task/quick_complete");
    expect(atQuick, "quick_complete fired").to.be.greaterThan(-1);
    const reloaded = sent
      .slice(atQuick + 1)
      .some((m) => m.type === "maintenance_supporter/objects");
    expect(reloaded, "objects refetched after the silent complete").to.equal(true);
  });

  it("an unknown entry_id lands safely on the overview", async () => {
    setDeepLink("entry_id=does-not-exist&task_id=gone&action=complete");
    const { el } = await mountPanel([obj("e1", [task({ name: "Real" })])]);
    await settleRaf(el);

    expect(sr(el).querySelector(".task-header") === null).to.equal(true);
    expect(sr(el).querySelector(".task-table"), "overview dashboard rendered").to.exist;
    expect(window.location.search).to.equal("");
  });

  // Bug round 2026-12-22, J7: a moved task keeps its id, its printed codes
  // name the object it was on.
  for (const old of ["e1", "deleted"]) {
    it(`the code of a task moved to another object opens it there (${old})`, async () => {
      setDeepLink(`entry_id=${old}&task_id=t1&action=complete`);
      const moved = task({ name: "Moved" });
      const { el } = await mountPanel([obj("e1", [task({ name: "Stayed" })]), obj("e2", [moved])]);
      await settleRaf(el);
      await waitForOpenCompleteDialog(el);
      const dlg = completeDialog(el)!;
      expect([dlg.entryId, dlg.taskId, dlg.taskName]).to.deep.equal(["e2", "t1", "Moved"]);
    });
  }
});
