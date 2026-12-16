/**
 * Migration plan, phase 3: a page to print where no tab opens.
 *
 * Home Assistant's iOS and macOS apps give a page no window. The work sheet,
 * the report, the booklet and the QR sheets are built in the panel and
 * opened in a new tab: there the print buttons only said that they need one
 * (review 2026-12-06, L7f). Now the page is left with the server and offered
 * as a link the person uses (helpers/document-url offerPrintLink), as a
 * document is since #299.
 *
 * And the documents restore names the documents an object had no room for.
 */

import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../components/qr-dialog.js";
import "../components/settings-view.js";
import type { MaintenanceQrDialog } from "../components/qr-dialog";
import type { MaintenanceSettingsView } from "../components/settings-view";
import { documentLinkBar } from "../helpers/document-link";
import { offerPrintLink, openHtmlInNewTab, PRINT_PAGE_MAX_BYTES, PRINT_PAGE_MAX_UNPACKED_BYTES, withPrintHint } from "../helpers/document-url";
import { t } from "../styles";
import type { HomeAssistant } from "../types";
import { captureToasts, createMockHass, type SentMessage } from "./_test-utils.js";

const SIGNED = "/api/maintenance_supporter/print/page-1?authSig=abc";
const PAGE = '<!DOCTYPE html><html><head><title>Work sheet</title></head><body class="sheet"><h1>Descale</h1></body></html>';
// As the page carries it: escaped, like every text of a printable.
const HINT = "To print this page, use your browser&#39;s print function (on iPhone and iPad: Share, then Print).";
const NO_TAB = "A new tab could not be opened here, and the page to print needs one. Try a browser that allows pop-ups for Home Assistant.";

type Handler = (msg: SentMessage) => unknown;

/** A server that keeps a page to print, and signs its address. */
function server(over: Record<string, Handler> = {}) {
  const made = createMockHass({
    handlers: {
      "maintenance_supporter/print/stash": () => ({ page_id: "page-1", expires_in: 300 }),
      "auth/sign_path": () => ({ path: SIGNED }),
      ...over,
    },
  });
  return { hass: made.hass as unknown as HomeAssistant, sent: made.sent };
}

async function withWindowOpen(win: unknown, fn: () => Promise<void> | void): Promise<string[]> {
  const asked: string[] = [];
  const orig = window.open;
  window.open = ((url: string) => { asked.push(url); return win as Window | null; }) as typeof window.open;
  try {
    await fn();
  } finally {
    window.open = orig;
  }
  return asked;
}

function toasts() {
  const said: string[] = [];
  const listen = (e: Event): void => { said.push((e as CustomEvent<{ message: string }>).detail.message); };
  window.addEventListener("hass-notification", listen);
  return { said, stop: () => window.removeEventListener("hass-notification", listen) };
}

const bar = () => documentLinkBar();
const link = () => bar()?.querySelector<HTMLAnchorElement>("a") ?? null;
const ofType = (sent: SentMessage[], type: string) => sent.filter((m) => m.type === type);
const TOO_LARGE = "This page is too large to pass to your browser for printing. Choose fewer items and print in several parts.";

/** The page a stash message carries: packed by the panel (gzip, as base64)
 *  where the browser can pack, as text otherwise. */
async function pageOf(msg: SentMessage): Promise<string> {
  if (typeof msg.gzip !== "string") return msg.html as string;
  expect("html" in msg, "one of the two").to.equal(false);
  const bytes = Uint8Array.from(atob(msg.gzip), (c) => c.charCodeAt(0));
  expect([bytes[0], bytes[1]], "a gzip stream").to.deep.equal([0x1f, 0x8b]);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

/** Run `fn` in a browser that cannot pack (Safari before 16.4). */
async function withoutPacking(fn: () => Promise<void>): Promise<void> {
  const g = globalThis as { CompressionStream?: unknown };
  const orig = g.CompressionStream;
  g.CompressionStream = undefined;
  try {
    await fn();
  } finally {
    g.CompressionStream = orig;
  }
}

/** Text that does not pack: letters at random from 64. */
function noise(chars: number): string {
  const bytes = new Uint8Array(65536);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  while (out.length < chars) {
    crypto.getRandomValues(bytes);
    let piece = "";
    for (const b of bytes) piece += letters[b & 63];
    out += piece;
  }
  return out.slice(0, chars);
}

describe("phase 3: a page to print is offered as a link where no tab opens", () => {
  afterEach(() => { bar()?.remove(); });

  it("the page goes to the server, with a line on how to print it, and its signed address is the link", async () => {
    const { hass, sent } = server();
    const heard = toasts();
    expect(await offerPrintLink(hass, PAGE, "en")).to.equal(true);
    heard.stop();

    const stash = ofType(sent, "maintenance_supporter/print/stash");
    expect(stash.length).to.equal(1);
    expect(typeof stash[0].gzip, "sent packed where the browser can pack").to.equal("string");
    const kept = await pageOf(stash[0]);
    expect(kept.startsWith('<!DOCTYPE html><html><head><title>Work sheet</title></head><body class="sheet"><div class="ms-print-hint"')).to.equal(true);
    expect(kept).to.contain(HINT);
    expect(kept.endsWith("<h1>Descale</h1></body></html>")).to.equal(true);

    const sign = ofType(sent, "auth/sign_path");
    expect(sign.length).to.equal(1);
    expect(sign[0].path).to.equal("/api/maintenance_supporter/print/page-1");
    expect(sign[0].expires, "as long as the server keeps the page").to.equal(300);

    const a = link()!;
    expect(a.href).to.equal(`${window.location.origin}${SIGNED}`);
    expect(a.target).to.equal("_blank");
    expect(bar()!.textContent).to.contain("shows the page in your browser, where you can print it");
    expect(bar()!.textContent, "the placeholder names the button").to.contain("“Open”");
    expect(heard.said, "the link is the answer").to.deep.equal([]);
  });

  it("the line on how to print is not printed, and escapes what it says", () => {
    const page = withPrintHint(PAGE, "en");
    expect(page).to.contain("@media print{.ms-print-hint{display:none!important}}");
    expect(page).to.contain("browser&#39;s print function");
    // A page without a body gets it in front.
    expect(withPrintHint("<p>bare</p>", "en").endsWith("<p>bare</p>")).to.equal(true);
    expect(withPrintHint("<p>bare</p>", "en").startsWith('<div class="ms-print-hint"')).to.equal(true);
    // Only the first body tag counts (a page may show the word in its text).
    const twice = withPrintHint("<body><pre>&lt;body&gt;</pre><body>", "en");
    expect(twice.split("ms-print-hint\"").length).to.equal(2);
  });

  it("openHtmlInNewTab: without a tab and with hass the link is offered, no toast", async () => {
    const { hass, sent } = server();
    const heard = toasts();
    let shown = true;
    await withWindowOpen(null, () => { shown = openHtmlInNewTab(PAGE, null, "en", hass); });
    await waitUntil(() => bar() !== null, "the link comes");
    heard.stop();
    expect(shown, "no tab was opened").to.equal(false);
    expect(ofType(sent, "maintenance_supporter/print/stash").length).to.equal(1);
    expect(heard.said).to.deep.equal([]);
  });

  it("openHtmlInNewTab: with a tab nothing is sent anywhere", async () => {
    const { hass, sent } = server();
    const tab = { closed: false, location: { href: "about:blank" } };
    let shown = false;
    await withWindowOpen(null, () => { shown = openHtmlInNewTab(PAGE, tab as unknown as Window, "en", hass); });
    await new Promise((r) => setTimeout(r, 30));
    expect(shown).to.equal(true);
    expect(tab.location.href.startsWith("blob:")).to.equal(true);
    expect(sent.length).to.equal(0);
    expect(bar() === null).to.equal(true);
  });

  for (const [why, over] of [
    ["the server is older than the panel", { "maintenance_supporter/print/stash": () => { throw { code: "unknown_command" }; } }],
    ["the server names no page", { "maintenance_supporter/print/stash": () => ({}) }],
    ["the address cannot be signed", { "auth/sign_path": () => { throw new Error("no signature"); } }],
    ["the signature is empty", { "auth/sign_path": () => ({}) }],
  ] as Array<[string, Record<string, Handler>]>) {
    it(`${why}: the toast says that the page needs a tab, and no link is shown`, async () => {
      const { hass } = server(over);
      const heard = toasts();
      expect(await offerPrintLink(hass, PAGE, "en")).to.equal(false);
      heard.stop();
      expect(heard.said).to.deep.equal([NO_TAB]);
      expect(bar() === null, "a link to nothing is worse than the toast").to.equal(true);
    });
  }

  it("a sheet of two hundred QR codes, six megabytes, goes packed in one message of a few hundred kilobytes", async () => {
    const { hass, sent } = server();
    // A code as the server draws it: 29 kB, a square of path per module.
    let path = "";
    for (let n = 0; n < 1850; n++) path += `M${(n % 61) + 2},${Math.floor(n / 61) + 2}h1v1h-1z `;
    const code = `<svg viewBox="0 0 65 65"><path d="${path}"/></svg>`;
    let cells = "";
    for (let n = 0; n < 200; n++) cells += `<div class="cell">${code}<p>Object ${n} ä</p></div>`;
    const sheet = `<!DOCTYPE html><html><body>${cells}</body></html>`;
    expect(sheet.length).to.be.greaterThan(2 * PRINT_PAGE_MAX_BYTES);
    expect(await offerPrintLink(hass, sheet, "en")).to.equal(true);
    const stash = ofType(sent, "maintenance_supporter/print/stash");
    expect(stash.length).to.equal(1);
    expect((stash[0].gzip as string).length, "far below what a message may be").to.be.lessThan(PRINT_PAGE_MAX_BYTES / 2);
    const kept = await pageOf(stash[0]);
    expect(kept.length).to.be.greaterThan(sheet.length);
    expect(kept.endsWith("<p>Object 199 ä</p></div></body></html>"), "whole, and its letters as they were").to.equal(true);
  });

  it("a browser that cannot pack sends the page as text", async () => {
    const { hass, sent } = server();
    await withoutPacking(async () => {
      expect(await offerPrintLink(hass, PAGE, "en")).to.equal(true);
    });
    const stash = ofType(sent, "maintenance_supporter/print/stash");
    expect("gzip" in stash[0]).to.equal(false);
    expect(stash[0].html as string).to.contain("<h1>Descale</h1>");
    expect(link()?.href).to.equal(new URL(SIGNED, window.location.origin).href);
  });

  it("a page larger than the server keeps is not sent, and the toast says that fewer items help", async () => {
    const { hass, sent } = server();
    const heard = toasts();
    // Packed: a page that does not pack into what a message may be.
    expect(await offerPrintLink(hass, `<body>${noise(PRINT_PAGE_MAX_BYTES * 1.5)}</body>`, "en")).to.equal(false);
    // Unpacked: past what the browser that opens the link should hold,
    // however well it packs. Counted in bytes: two for each of these letters.
    expect(await offerPrintLink(hass, `<body>${"x".repeat(PRINT_PAGE_MAX_UNPACKED_BYTES)}</body>`, "en")).to.equal(false);
    expect(await offerPrintLink(hass, `<body>${"ä".repeat(PRINT_PAGE_MAX_UNPACKED_BYTES / 2)}</body>`, "en")).to.equal(false);
    // Without packing the page itself has to fit.
    await withoutPacking(async () => {
      expect(await offerPrintLink(hass, `<body>${"x".repeat(PRINT_PAGE_MAX_BYTES)}</body>`, "en")).to.equal(false);
    });
    heard.stop();
    expect(sent.length, "nothing went over the wire").to.equal(0);
    expect(heard.said).to.deep.equal([TOO_LARGE, TOO_LARGE, TOO_LARGE, TOO_LARGE]);
    expect(bar() === null).to.equal(true);
  });

  it("a page the server finds too large gets the same sentence", async () => {
    const { hass } = server({ "maintenance_supporter/print/stash": () => { throw { code: "page_too_large", message: "The page is too large to be kept for printing" }; } });
    const heard = toasts();
    expect(await offerPrintLink(hass, PAGE, "en")).to.equal(false);
    heard.stop();
    expect(heard.said).to.deep.equal([TOO_LARGE]);
  });

  it("a caller with a place of its own for the refusal gets no toast", async () => {
    const { hass } = server({ "maintenance_supporter/print/stash": () => ({}) });
    const heard = toasts();
    expect(await offerPrintLink(hass, PAGE, "en", false)).to.equal(false);
    heard.stop();
    expect(heard.said).to.deep.equal([]);
  });
});

describe("phase 3: the QR sheets where no tab opens", () => {
  afterEach(() => { bar()?.remove(); });

  const QR = {
    svg_data_uri: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E",
    url: "https://ha.example/maintenance-supporter?entry_id=e1",
    label: { object_name: "Pump", manufacturer: "", model: "", task_name: "Filter" },
  };

  it("the QR dialog: the sheet is offered as a link, without the script that asks for the print dialog", async () => {
    const made = createMockHass({
      handlers: {
        "maintenance_supporter/qr/generate": () => QR,
        "maintenance_supporter/object": () => ({ tasks: [{ id: "t1" }] }),
        "maintenance_supporter/print/stash": () => ({ page_id: "page-1", expires_in: 300 }),
        "auth/sign_path": () => ({ path: SIGNED }),
      },
    });
    const el = await fixture<MaintenanceQrDialog>(html`<maintenance-qr-dialog .hass=${made.hass} .lang=${"en"}></maintenance-qr-dialog>`);
    el.openForTask("e1", "t1", "Pump", "Filter");
    await waitUntil(() => el.shadowRoot!.querySelectorAll("img.qr-image").length === 2, "the codes are drawn");
    const buttons = [...el.shadowRoot!.querySelectorAll<HTMLElement>(".dialog-actions ha-button")];
    await withWindowOpen(null, () => buttons[buttons.length - 1].click());
    await waitUntil(() => bar() !== null, "the link comes");

    const kept = await pageOf(ofType(made.sent, "maintenance_supporter/print/stash")[0]);
    expect(kept).to.contain("Pump — Filter");
    expect(kept).to.contain(QR.svg_data_uri);
    expect(kept, "the page the server gives back runs no script").to.not.contain("<script");
    expect(kept).to.contain(HINT);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".content > .error") === null, "nothing to say in the dialog").to.equal(true);

    // With a window of its own the sheet asks for the print dialog itself.
    let written = "";
    const win = { document: { write: (s: string) => { written += s; }, close: () => undefined } };
    await withWindowOpen(win, () => buttons[buttons.length - 1].click());
    expect(written).to.contain("window.print()");
    expect(written).to.not.contain("ms-print-hint");
  });

  it("the QR batch of the settings: offered as a link without its button and script; in place only where that fails", async () => {
    const made = createMockHass({
      handlers: {
        "maintenance_supporter/print/stash": () => ({ page_id: "page-1", expires_in: 300 }),
        "auth/sign_path": () => ({ path: SIGNED }),
      },
    });
    const el = await fixture<MaintenanceSettingsView>(html`<maintenance-settings-view .hass=${made.hass}></maintenance-settings-view>`);
    await new Promise((r) => setTimeout(r, 50));
    const priv = el as unknown as { _qrBatchResults: unknown[]; _printQrs: () => void };
    priv._qrBatchResults = [{ svg: "<svg xmlns='http://www.w3.org/2000/svg'></svg>", object_name: "Pump", task_name: "Filter", action: "view" }];

    let printedInPlace = 0;
    const origPrint = window.print;
    window.print = () => { printedInPlace += 1; };
    try {
      await withWindowOpen(null, () => priv._printQrs());
      await waitUntil(() => bar() !== null, "the link comes");
      const kept = await pageOf(ofType(made.sent, "maintenance_supporter/print/stash")[0]);
      expect(kept).to.contain("Pump");
      expect(kept).to.not.contain("<script");
      expect(kept).to.not.contain("onclick");
      expect(kept).to.not.contain("<button");
      expect(printedInPlace, "not printed with Home Assistant's frame around it").to.equal(0);

      // A window of its own keeps the button and the script.
      let written = "";
      const win = { document: { open: () => undefined, write: (s: string) => { written += s; }, close: () => undefined } };
      await withWindowOpen(win, () => priv._printQrs());
      expect(written).to.contain('<button onclick="window.print()">');
      expect(written).to.contain("<script>");

      // The server keeps no page: what there was before.
      bar()?.remove();
      (made.hass as unknown as { connection: { sendMessagePromise: () => Promise<unknown> } }).connection.sendMessagePromise = () => Promise.reject(new Error("gone"));
      await withWindowOpen(null, () => priv._printQrs());
      await waitUntil(() => printedInPlace === 1, "printed in place");
      expect(bar() === null).to.equal(true);
    } finally {
      window.print = origPrint;
    }
  });
});

describe("phase 3: the documents restore names what an object had no room for", () => {
  const origFetch = window.fetch;
  afterEach(() => { window.fetch = origFetch; });

  async function restore(body: Record<string, unknown>): Promise<string> {
    const { hass } = createMockHass();
    const el = await fixture<MaintenanceSettingsView>(html`<maintenance-settings-view .hass=${hass}></maintenance-settings-view>`);
    await new Promise((r) => setTimeout(r, 50));
    window.fetch = (async () => new Response(JSON.stringify(body), { status: 200 })) as typeof fetch;
    const input = document.createElement("input");
    input.type = "file";
    Object.defineProperty(input, "files", { value: [new File(["x"], "docs.zip")] });
    const shown = captureToasts(el);
    await (el as unknown as { _importDocsArchive: (e: Event) => Promise<void> })._importDocsArchive({ target: input } as never);
    expect(shown.length, "one toast").to.equal(1);
    return shown[0].message;
  }

  it("in the toast, with the number an object holds", async () => {
    const toast = await restore({ blobs_written: 0, documents_created: 100, documents_left_out: 50, documents_cap: 100 });
    expect(toast.endsWith("50 left out: an object holds at most 100 documents")).to.equal(true);
    expect(t("settings_docs_import_left_out", "en")).to.contain("{max}");
  });

  it("and nothing about it when every document found room", async () => {
    const toast = await restore({ blobs_written: 2, documents_created: 2 });
    expect(toast).to.not.contain("left out");
  });
});
