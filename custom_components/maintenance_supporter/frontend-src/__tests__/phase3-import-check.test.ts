/**
 * Migration plan, phase 3: an import can be tried first.
 *
 * An import creates object after object and cannot be taken back as a
 * whole; what it leaves out and drops was known only afterwards. "Check
 * first" sends the text with `dry_run` and shows the importer's answer by
 * the lists an import fills, under a line that says nothing was changed.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { DEFAULT_FEATURES, createMockHass, type SentMessage } from "./_test-utils.js";

const JSON_TEXT = '{"objects": [{"object": {"name": "Pump"}}]}';
const CSV_TEXT = "object_name,task_name\nPump,Oil";

async function page(reply: (msg: SentMessage) => unknown) {
  const made = createMockHass({
    handlers: { "maintenance_supporter/csv/import": reply, "maintenance_supporter/json/import": reply },
  });
  const el = await fixture<MaintenanceSettingsView>(html`
    <maintenance-settings-view .hass=${made.hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>
  `);
  await new Promise((r) => setTimeout(r, 50));
  const priv = el as unknown as { _importCsv: string; _showToast: (msg: string) => void };
  const toasts: string[] = [];
  priv._showToast = (msg: string) => { toasts.push(msg); };
  const changed: Event[] = [];
  el.addEventListener("settings-changed", (e) => changed.push(e));
  const root = el.shadowRoot!;
  const text = (sel: string): string => (root.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
  const click = async (sel: string): Promise<void> => {
    root.querySelector<HTMLButtonElement>(sel)!.click();
    await new Promise((r) => setTimeout(r, 20));
    await el.updateComplete;
  };
  const type = async (value: string): Promise<void> => {
    const area = root.querySelector<HTMLTextAreaElement>(".import-section .import-area")!;
    area.value = value;
    area.dispatchEvent(new Event("input"));
    await el.updateComplete;
  };
  const imports = (): SentMessage[] => made.sent.filter((m) => m.type.endsWith("/import"));
  return { el, root, toasts, changed, text, click, type, imports, pasted: () => priv._importCsv };
}

describe("phase 3: an import can be checked first", () => {
  it("the check sends the text as a dry run and says what an import would do, without a toast", async () => {
    const p = await page(() => ({
      dry_run: true,
      created: 2,
      total: 3,
      imported: [{ name: "Pump", task_count: 1, warnings: ["Oil: trigger dropped — no such entity"] }, { name: "Fan", task_count: 0 }],
      errors: [{ name: "Boiler", reason: "already_configured" }],
      unmatched_users: ["Bob"],
      settings_applied: ["default_warning_days"],
      problems: [],
    }));
    expect(p.root.querySelector<HTMLButtonElement>(".import-check-btn")!.disabled, "nothing to check yet").to.equal(true);
    await p.type(JSON_TEXT);
    expect(p.text(".import-check-btn")).to.equal("Check first");
    await p.click(".import-check-btn");

    expect(p.imports()).to.deep.equal([{ type: "maintenance_supporter/json/import", json_content: JSON_TEXT, dry_run: true }]);
    expect(p.text(".import-checked")).to.equal(
      "Checked only, nothing was changed. Objects an import would create: 2. The settings in this file would be applied.",
    );
    expect(p.text(".import-skipped")).to.contain("Boiler");
    expect(p.text(".import-warnings")).to.contain("Not everything in the file would arrive:");
    expect(p.text(".import-warnings")).to.contain("Oil: trigger dropped");
    expect(p.text(".import-unmatched")).to.contain("An import would remove their task assignments");
    expect(p.text(".import-unmatched")).to.contain("Bob");
    expect(p.toasts, "no 'imported successfully'").to.deep.equal([]);
    expect(p.pasted(), "the text stays, to be imported or corrected").to.equal(JSON_TEXT);
    expect(p.changed.length, "nothing changed: the panel reloads nothing").to.equal(0);
  });

  it("a CSV goes to its importer, and a clean check says so in one line", async () => {
    const p = await page(() => ({ dry_run: true, created: 1, total: 1, imported: [{ name: "Pump", task_count: 1 }], problems: [] }));
    await p.type(CSV_TEXT);
    await p.click(".import-check-btn");
    expect(p.imports()).to.deep.equal([{ type: "maintenance_supporter/csv/import", csv_content: CSV_TEXT, dry_run: true }]);
    expect(p.text(".import-checked")).to.equal("Checked only, nothing was changed. Objects an import would create: 1.");
    expect(p.root.querySelectorAll(".import-notice").length, "only that line").to.equal(1);
  });

  it("the import after a check sends no dry run, and its result takes the check's place", async () => {
    let call = 0;
    const p = await page(() => {
      call += 1;
      return call === 1
        ? { dry_run: true, created: 1, total: 1, imported: [{ name: "Pump", task_count: 1, warnings: ["x dropped"] }], problems: [] }
        : { created: 1, total: 1, imported: [{ name: "Pump", task_count: 1, warnings: ["x dropped"] }] };
    });
    await p.type(JSON_TEXT);
    await p.click(".import-check-btn");
    expect(p.root.querySelector(".import-checked") !== null).to.equal(true);
    await p.click(".import-btn");

    expect(p.imports()[1]).to.deep.equal({ type: "maintenance_supporter/json/import", json_content: JSON_TEXT });
    expect(p.root.querySelector(".import-checked") === null, "it was an import").to.equal(true);
    expect(p.text(".import-warnings")).to.contain("Imported, but not everything in the file arrived:");
    expect(p.toasts).to.deep.equal(["1 object imported successfully."]);
    expect(p.pasted()).to.equal("");
    expect(p.changed.length).to.equal(1);
  });

  it("what a check found goes when the text is changed", async () => {
    const p = await page(() => ({ dry_run: true, created: 0, total: 1, imported: [], errors: [{ name: "Boiler", reason: "already_configured" }], problems: [] }));
    await p.type(JSON_TEXT);
    await p.click(".import-check-btn");
    expect(p.root.querySelectorAll(".import-notice").length).to.equal(2);
    await p.type(JSON_TEXT.replace("Pump", "Pump 2"));
    expect(p.root.querySelectorAll(".import-notice").length, "it held for the text it read").to.equal(0);
  });

  it("what an import left out stays while the text is corrected, as before", async () => {
    const p = await page(() => ({ created: 0, total: 1, imported: [], errors: [{ name: "Boiler", reason: "already_configured" }] }));
    await p.type(JSON_TEXT);
    await p.click(".import-btn");
    expect(p.root.querySelectorAll(".import-skipped").length).to.equal(1);
    await p.type(JSON_TEXT.replace("Pump", "Pump 2"));
    expect(p.root.querySelectorAll(".import-skipped").length).to.equal(1);
  });

  it("an answer that does not say it was a dry run is shown as the import it was", async () => {
    const p = await page(() => ({ created: 1, total: 1, imported: [{ name: "Pump", task_count: 1 }] }));
    await p.type(JSON_TEXT);
    await p.click(".import-check-btn");
    expect(p.root.querySelector(".import-checked") === null, "never 'nothing was changed' for an import").to.equal(true);
    expect(p.toasts).to.deep.equal(["1 object imported successfully."]);
    expect(p.changed.length).to.equal(1);
  });

  it("a refused check shows the refusal and nothing else", async () => {
    const p = await page(() => { throw { code: "invalid_format", message: "extra keys not allowed @ data['dry_run']" }; });
    await p.type(JSON_TEXT);
    await p.click(".import-check-btn");
    expect(p.toasts.length).to.equal(1);
    expect(p.root.querySelectorAll(".import-notice").length).to.equal(0);
    expect(p.pasted()).to.equal(JSON_TEXT);
  });
});
