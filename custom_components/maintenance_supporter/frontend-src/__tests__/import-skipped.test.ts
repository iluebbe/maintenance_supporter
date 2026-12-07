/**
 * An import only adds new objects. A file whose object exists already got
 * "0 objects imported successfully" and nothing else, although the reply
 * names every object it left out with a reason (discussion #309). The
 * settings page says which and why, and keeps the text to be corrected.
 */

import { expect, fixture, html } from "@open-wc/testing";
import "../components/settings-view.js";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { IMPORT_SKIPPED_SHOWN, IMPORT_WARNINGS_SHOWN, importSkipped, importWarnings } from "../helpers/import-format";
import { DEFAULT_FEATURES, createMockHass } from "./_test-utils.js";

const CSV = "object_name,task_name\nOther,Example Two";

interface Page {
  el: MaintenanceSettingsView;
  toasts: string[];
  text: () => string;
  notices: () => { kind: string; text: string }[];
  send: (content: string) => Promise<void>;
}

async function page(replies: (Record<string, unknown> | Error)[]): Promise<Page> {
  const queue = [...replies];
  const next = () => {
    const reply = queue.shift() ?? { created: 0 };
    if (reply instanceof Error) throw reply;
    return reply;
  };
  const { hass } = createMockHass({
    handlers: { "maintenance_supporter/csv/import": next, "maintenance_supporter/json/import": next },
  });
  const el = await fixture<MaintenanceSettingsView>(html`
    <maintenance-settings-view .hass=${hass} .features=${DEFAULT_FEATURES}></maintenance-settings-view>
  `);
  await new Promise((r) => setTimeout(r, 50));
  const priv = el as unknown as {
    _importCsv: string;
    _importCsvAction: () => Promise<void>;
    _showToast: (msg: string) => void;
  };
  const toasts: string[] = [];
  priv._showToast = (msg: string) => { toasts.push(msg); };
  return {
    el,
    toasts,
    text: () => priv._importCsv,
    notices: () =>
      [...el.shadowRoot!.querySelectorAll<HTMLElement>(".import-skipped")].map((n) => ({
        kind: n.dataset.kind ?? "",
        text: (n.textContent ?? "").replace(/\s+/g, " ").trim(),
      })),
    send: async (content: string) => {
      priv._importCsv = content;
      await priv._importCsvAction();
      await el.updateComplete;
    },
  };
}

describe("import: what was left out, grouped by why", () => {
  it("reads the name that is taken, the unusable entry and the rest", () => {
    const groups = importSkipped([
      { name: "Boiler", reason: "unexpected error" },
      { name: "Other", reason: "already_configured" },
      { name: "object 3", reason: "missing name" },
      { name: "Car", reason: "already_configured" },
      { name: "object 5", reason: "malformed data" },
      { name: "Pump", reason: "a reason of a later release" },
    ]);
    expect(groups).to.deep.equal([
      { kind: "exists", names: ["Other", "Car"], more: 0 },
      { kind: "invalid", names: ["object 3", "object 5"], more: 0 },
      { kind: "error", names: ["Boiler", "Pump"], more: 0 },
    ]);
  });

  it("is empty for a reply without errors, and for anything that is no list", () => {
    expect(importSkipped(undefined)).to.deep.equal([]);
    expect(importSkipped([])).to.deep.equal([]);
    expect(importSkipped("already_configured")).to.deep.equal([]);
    expect(importSkipped([null, "x", 3])).to.deep.equal([]);
  });

  it("names a part of a long list and counts the rest", () => {
    const many = Array.from({ length: IMPORT_SKIPPED_SHOWN + 4 }, (_, i) => ({ name: `Object ${i + 1}`, reason: "already_configured" }));
    const [group] = importSkipped(many);
    expect(group.names.length).to.equal(IMPORT_SKIPPED_SHOWN);
    expect(group.more).to.equal(4);
  });

  it("puts a question mark for an entry without a usable name", () => {
    expect(importSkipped([{ reason: "already_configured" }, { name: "  ", reason: "already_configured" }])[0].names).to.deep.equal(["?", "?"]);
  });
});

describe("settings: an import that left objects out", () => {
  it("says which object exists already, instead of a success of nothing", async () => {
    const p = await page([{ created: 0, total: 1, imported: [], errors: [{ name: "Other", reason: "already_configured" }] }]);
    await p.send(CSV);

    const notices = p.notices();
    expect(notices.map((n) => n.kind)).to.deep.equal(["exists"]);
    expect(notices[0].text).to.contain("Other");
    expect(notices[0].text).to.contain("already exists");
    expect(notices[0].text, "no placeholder left").to.not.contain("{names}");
    expect(p.toasts, "no '0 objects imported successfully'").to.deep.equal([]);
  });

  it("keeps the text, to be corrected and sent again", async () => {
    const p = await page([{ created: 0, errors: [{ name: "Other", reason: "already_configured" }] }]);
    await p.send(CSV);
    expect(p.text()).to.equal(CSV);
  });

  it("reports what did arrive beside what did not", async () => {
    const p = await page([
      { created: 2, errors: [{ name: "Other", reason: "already_configured" }, { name: "object 4", reason: "missing name" }] },
    ]);
    await p.send(CSV);

    expect(p.toasts.length).to.equal(1);
    expect(p.toasts[0]).to.contain("2");
    expect(p.notices().map((n) => n.kind)).to.deep.equal(["exists", "invalid"]);
    expect(p.text(), "the text stays while something is left out").to.equal(CSV);
  });

  it("counts the objects a long list does not name", async () => {
    const errors = Array.from({ length: IMPORT_SKIPPED_SHOWN + 3 }, (_, i) => ({ name: `Object ${i + 1}`, reason: "already_configured" }));
    const p = await page([{ created: 0, errors }]);
    await p.send(CSV);
    const text = p.notices()[0].text;
    expect(text).to.contain(`Object ${IMPORT_SKIPPED_SHOWN}`);
    expect(text).to.not.contain(`Object ${IMPORT_SKIPPED_SHOWN + 1},`);
    expect(text).to.contain("(+3)");
  });

  it("clears the field and shows no notice when everything arrived", async () => {
    const p = await page([{ created: 1 }]);
    await p.send(CSV);
    expect(p.notices()).to.deep.equal([]);
    expect(p.text()).to.equal("");
    expect(p.toasts.length).to.equal(1);
  });

  it("drops the notice with the next import", async () => {
    const p = await page([{ created: 0, errors: [{ name: "Other", reason: "already_configured" }] }, { created: 1 }]);
    await p.send(CSV);
    expect(p.notices().length).to.equal(1);
    await p.send(CSV.replace("Other", "Other 2"));
    expect(p.notices()).to.deep.equal([]);
    expect(p.text()).to.equal("");
  });

  it("does not leave the notice of the import before under one that failed", async () => {
    const p = await page([{ created: 0, errors: [{ name: "Other", reason: "already_configured" }] }, new Error("too large")]);
    await p.send(CSV);
    expect(p.notices().length).to.equal(1);
    await p.send("object_name,task_name\nBoiler,Descale");
    expect(p.notices(), "it described another file").to.deep.equal([]);
    expect(p.text(), "the text of the failed one stays").to.contain("Boiler");
  });

  it("does the same for a backup in JSON", async () => {
    const p = await page([{ created: 0, errors: [{ name: "Boiler", reason: "already_configured" }] }]);
    await p.send('{"objects": [{"object": {"name": "Boiler"}}]}');
    expect(p.notices().map((n) => n.kind)).to.deep.equal(["exists"]);
    expect(p.toasts).to.deep.equal([]);
  });
});

describe("import: what was dropped inside an imported object (bug review 2026-12-05, D10-2)", () => {
  const warned = (el: MaintenanceSettingsView) =>
    [...el.shadowRoot!.querySelectorAll<HTMLElement>(".import-warnings li")].map((n) => (n.textContent ?? "").replace(/\s+/g, " ").trim());

  it("reads the warnings per object and leaves out what is none", () => {
    expect(importWarnings([
      { name: "Boiler", warnings: ["part 'Anode' skipped: stock is not a number", "task 'Descale': trigger dropped"] },
      { name: "Pump", task_count: 2 },
      { name: " ", warnings: ["x"] },
      { name: "Shed", warnings: [3, "", "  "] },
      null,
      "text",
    ])).to.deep.equal([
      { name: "Boiler", warnings: ["part 'Anode' skipped: stock is not a number", "task 'Descale': trigger dropped"] },
      { name: "?", warnings: ["x"] },
    ]);
    expect(importWarnings(undefined)).to.deep.equal([]);
    expect(importWarnings({ name: "Boiler", warnings: ["x"] })).to.deep.equal([]);
  });

  it("shows a part of a long list of one object and counts the rest", () => {
    const many = Array.from({ length: IMPORT_WARNINGS_SHOWN + 4 }, (_, i) => `warning ${i}`);
    const [boiler] = importWarnings([{ name: "Boiler", warnings: many }]);
    expect(boiler.warnings.length).to.equal(IMPORT_WARNINGS_SHOWN + 1);
    expect(boiler.warnings[IMPORT_WARNINGS_SHOWN]).to.equal("… (+4)");
  });

  it("the page names them under the field, beside the success", async () => {
    const p = await page([{ created: 2, imported: [{ name: "Boiler", warnings: ["task 'Descale': trigger dropped"] }, { name: "Pump" }] }]);
    await p.send(CSV);
    expect(warned(p.el)).to.deep.equal(["Boiler: task 'Descale': trigger dropped"]);
    expect(p.el.shadowRoot!.querySelector(".import-warnings")!.textContent).to.contain("not everything in the file arrived");
    expect(p.toasts, "the objects did arrive").to.deep.equal(["2 objects imported successfully."]);
    expect(p.text(), "nothing to correct and send again").to.equal("");
  });

  it("drops them with the next import, also one that fails", async () => {
    const p = await page([{ created: 1, imported: [{ name: "Boiler", warnings: ["x"] }] }, new Error("boom"), { created: 1, imported: [{ name: "Pump" }] }]);
    await p.send(CSV);
    expect(warned(p.el).length).to.equal(1);
    await p.send(CSV);
    expect(warned(p.el), "they described another file").to.deep.equal([]);
    await p.send(CSV);
    expect(warned(p.el)).to.deep.equal([]);
  });

  it("a file of settings alone says so, not that nothing was imported", async () => {
    const p = await page([{ created: 0, imported: [], settings_applied: ["currency", "quiet_hours_start"] }]);
    await p.send('{"settings": {"currency": "EUR"}}');
    expect(p.toasts).to.deep.equal(["Settings imported."]);
    const plain = await page([{ created: 0, imported: [] }]);
    await plain.send(CSV);
    expect(plain.toasts, "as before without settings").to.deep.equal(["0 objects imported successfully."]);
  });
});
