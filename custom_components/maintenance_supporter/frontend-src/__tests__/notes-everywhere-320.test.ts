/** Markdown in every note (D#320): a part's notes and the note of a completion
 *  are drawn as the notes of a task and an object are. Where there is one line
 *  for a note it shows without the marks, and so do the printed pages. What
 *  the backend wrote into the history itself stays a plain sentence.
 *
 *  This file registers a stand-in for Home Assistant's <ha-markdown>, for the
 *  whole page: keep tests that need it absent elsewhere.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import { hasMarkdown, notesPlainText, notesPrintText } from "../helpers/notes-markdown.js";
import { historyItem } from "../helpers/task-trace.js";
import { renderHistoryEntry, type HistoryContext } from "../renderers/history.js";
import { buildServiceRecordHtml, DEFAULT_INCLUDE, type ServiceRecordLabels } from "../helpers/service-record.js";
import { mergeObjectHistory } from "../helpers/object-history.js";
import "../components/object-history-section.js";
import "../components/parts-section.js";
import type { MaintenanceObjectHistorySection } from "../components/object-history-section";
import type { MaintenancePartsSection } from "../components/parts-section";
import type { HistoryEntry, MaintenancePart } from "../types";
import fixtureFile from "./fixtures/plain-notes-vectors.json";
import { createMockHass } from "./_test-utils.js";

class FakeHaMarkdown extends HTMLElement {
  public content = "";
}
customElements.define("ha-markdown", FakeHaMarkdown);

const NOTE = "**Seal** replaced:\n- order [a new one](https://example.com/seal)";

describe("notes as plain text", () => {
  it("agrees with the server on every vector", () => {
    for (const [notes, plain] of fixtureFile.vectors) expect(notesPlainText(notes), notes).to.equal(plain);
  });

  it("keeps lines, lists and addresses on paper", () => {
    expect(notesPrintText(NOTE)).to.equal("Seal replaced:\n• order a new one (https://example.com/seal)");
    expect(notesPrintText("# Service\n1. oil\n> careful\n* [ ] belt\n---\n  - inner")).to.equal("Service\n1. oil\ncareful\n• belt\n  • inner");
    expect(notesPrintText("[https://x.y](https://x.y) <https://z.y> ![seal](a.png)")).to.equal("https://x.y https://z.y seal");
    expect(notesPrintText("Filter changed\nSeal checked")).to.equal("Filter changed\nSeal checked");
    expect(notesPrintText(null)).to.equal("");
  });

  it("knows a note that needs no drawing", () => {
    for (const plain of ["Filter changed", "Seal checked, 3 bar.", "a-b", "Cost 5.50", "one\ntwo"]) expect(hasMarkdown(plain), plain).to.equal(false);
    for (const marked of ["**a**", "- a", "text\n+ b", "1. a", "2) b", "https://a.b", "www.a.b", "`c`", "[a](b)", "a_b", "# T"]) {
      expect(hasMarkdown(marked), marked).to.equal(true);
    }
  });
});

describe("a completion's note", () => {
  const { hass } = createMockHass({});
  const draw = (notes: string, type = "completed"): HTMLElement => {
    const ctx: HistoryContext = {
      lang: "en", hass: hass as never, filter: null, search: "", currencySymbol: "€",
      setFilter: () => undefined, setSearch: () => undefined,
    };
    const box = document.createElement("div");
    render(renderHistoryEntry({ type, timestamp: "2026-08-01T10:00:00", notes } as HistoryEntry, ctx), box);
    return box.querySelector<HTMLElement>(".history-notes")!;
  };

  it("is drawn as Markdown in the task's history", () => {
    const md = draw(NOTE).querySelector("ha-markdown") as FakeHaMarkdown;
    expect(md.content).to.equal(NOTE);
    expect(md.hasAttribute("breaks"), "line breaks stay").to.equal(true);
  });

  it("stays text when there is nothing to draw, or the backend wrote it", () => {
    for (const notes of ["Filter changed", "Filter changed\nSeal checked", "Completed by voice"]) {
      const box = draw(notes);
      expect(box.querySelector("ha-markdown") === null, notes).to.equal(true);
      expect(box.textContent, notes).to.equal(notes);
    }
  });

  it("loses its marks in the object's history and in a step of the trace", async () => {
    const { hass: h } = createMockHass({
      handlers: { "maintenance_supporter/task/history": () => ({ history: [{ timestamp: "2026-03-10T09:00:00+00:00", type: "completed", notes: NOTE }] }) },
    });
    const el = await fixture<MaintenanceObjectHistorySection>(html`
      <maintenance-object-history-section .hass=${h as never} .entryId=${"e1"} .object=${{ name: "Car" } as never}
        .tasks=${[{ id: "t1", name: "Oil", history: [] }] as never} .currencySymbol=${"€"}></maintenance-object-history-section>`);
    await waitUntil(() => el.shadowRoot!.querySelector(".row .notes") !== null, "the row with its note");
    const line = el.shadowRoot!.querySelector<HTMLElement>(".row .notes")!;
    expect(line.textContent).to.equal("Seal replaced: order a new one");
    expect(line.title).to.equal("Seal replaced: order a new one");
    expect(historyItem({ type: "completed", timestamp: "2026-03-10T09:00:00+00:00", notes: NOTE } as HistoryEntry, "en").text)
      .to.contain("Seal replaced: order a new one");
  });

  it("is printed without them, line by line", () => {
    const labels = new Proxy({} as ServiceRecordLabels, {
      get: (_t, key) => (key === "entriesLabel" || key === "page" ? (n: number) => `${n}` : typeof key === "string" ? key : ""),
    });
    const booklet = buildServiceRecordHtml(
      { name: "House", manufacturer: null, model: null, serial_number: null, installation_date: null } as never,
      mergeObjectHistory([{ id: "t1", name: "Seal", history: [{ timestamp: "2026-02-05T09:00:00+00:00", type: "completed", notes: NOTE }] }] as never),
      labels, (iso) => iso.slice(0, 10), (m) => `${m} min`, (a) => `${a} €`, "2026-09-12T12:00:00Z",
      { options: { layout: "chronological", include: DEFAULT_INCLUDE } },
    );
    expect(booklet).to.include("Seal replaced:\n• order a new one (https://example.com/seal)");
    expect(booklet).to.not.include("**Seal**");
  });
});

describe("a part's notes", () => {
  it("are drawn as Markdown, and the form says so", async () => {
    const part: MaintenancePart = { id: "p1", name: "Seal", stock: 2, notes: NOTE };
    const el = await fixture<MaintenancePartsSection>(html`
      <maintenance-parts-section .hass=${{ language: "en", connection: { sendMessagePromise: async () => ({}) } } as never}
        .entryId=${"e1"} .parts=${[part]} .canWrite=${true}></maintenance-parts-section>`);
    await el.updateComplete;
    expect((el.shadowRoot!.querySelector(".part-notes ha-markdown") as FakeHaMarkdown).content).to.equal(NOTE);
    (el as unknown as { _openEdit(p: MaintenancePart): void })._openEdit(part);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".group-notes")!.textContent).to.contain("Markdown");
  });
});
