/**
 * The eye on a document did nothing in Home Assistant's iOS and macOS apps
 * (#299): they give a page no window, so the blank tab that is filled after
 * the signature never existed. Where no tab comes back, the signed address
 * is offered as a link the person uses.
 */

import { expect } from "@open-wc/testing";
import { documentLinkBar, offerDocumentLink } from "../helpers/document-link";
import { openSignedDocument } from "../helpers/document-url";
import { setLocale } from "../helpers/locale-core";
import type { HomeAssistant } from "../types";
import { createMockHass } from "./_test-utils.js";

const SIGNED = "/api/maintenance_supporter/document/d1?authSig=abc";

function hassThatSigns(fail = false): HomeAssistant {
  return createMockHass({
    handlers: {
      "auth/sign_path": () => {
        if (fail) throw new Error("no signature");
        return { path: SIGNED };
      },
    },
  }).hass as unknown as HomeAssistant;
}

/** Run `fn` with `window.open` answering `win`; returns what it was asked for. */
async function withWindowOpen(win: unknown, fn: () => Promise<void>): Promise<string[]> {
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

const bar = () => documentLinkBar();
const link = () => bar()?.querySelector<HTMLAnchorElement>("a") ?? null;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe("a document where no new tab can be opened", () => {
  afterEach(() => { bar()?.remove(); });

  it("is offered as a link to the signed address", async () => {
    const asked = await withWindowOpen(null, () => openSignedDocument(hassThatSigns(), "d1", "#page=4"));

    expect(asked, "the blank tab is still tried first, inside the click").to.deep.equal(["about:blank"]);
    expect(bar() !== null, "a bar is shown").to.equal(true);
    const a = link()!;
    expect(a.href).to.equal(`${window.location.origin}${SIGNED}#page=4`);
    expect(a.target).to.equal("_blank");
    expect(a.textContent).to.equal("Open");
    expect(bar()!.textContent).to.contain("A new tab could not be opened here.");
    expect(bar()!.textContent, "the placeholder names the button").to.contain("“Open”");
  });

  it("stays out of the way where the tab opens", async () => {
    const win = { location: { href: "" }, close: () => undefined };
    await withWindowOpen(win, () => openSignedDocument(hassThatSigns(), "d1"));

    expect(win.location.href).to.equal(`${window.location.origin}${SIGNED}`);
    expect(bar() === null, "no bar").to.equal(true);
  });

  it("offers nothing when the signature fails, and says so to the caller", async () => {
    let thrown = "";
    await withWindowOpen(null, async () => {
      try {
        await openSignedDocument(hassThatSigns(true), "d1");
      } catch (e) {
        thrown = (e as Error).message;
      }
    });
    expect(thrown).to.equal("no signature");
    expect(bar() === null, "no bar").to.equal(true);
  });

  it("is above everything and can be reached by keyboard", () => {
    const el = offerDocumentLink("https://ha.example/doc", "en", 60_000);
    expect(el.getAttribute("popover")).to.equal("manual");
    expect(el.matches(":popover-open"), "in the top layer").to.equal(true);
    expect(el.getAttribute("role")).to.equal("dialog");
    expect(el.querySelector("button")!.getAttribute("aria-label")).to.equal("Close");
    expect(getComputedStyle(el).display, "shown, not the hidden box of a closed popover").to.equal("flex");
    const box = link()!.getBoundingClientRect();
    expect(box.height >= 36, `a target of ${box.height}px`).to.equal(true);
  });

  it("goes away once the link is used, after the navigation has begun", async () => {
    const el = offerDocumentLink("https://ha.example/doc", "en", 60_000);
    let inPageDuringClick = false;
    // the test page must not really navigate
    el.addEventListener("click", (e) => { e.preventDefault(); inPageDuringClick = el.isConnected; });
    link()!.click();
    expect(inPageDuringClick, "still in the page while the browser follows the link").to.equal(true);
    await tick(10);
    expect(bar() === null, "gone afterwards").to.equal(true);
  });

  it("goes away with its close button and with Escape", () => {
    offerDocumentLink("https://ha.example/doc", "en", 60_000).querySelector("button")!.click();
    expect(bar() === null, "closed by the button").to.equal(true);

    const el = offerDocumentLink("https://ha.example/doc", "en", 60_000);
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(bar() === null, "closed by Escape").to.equal(true);
  });

  it("goes away when the signature runs out", async () => {
    offerDocumentLink("https://ha.example/doc", "en", 30);
    expect(bar() !== null).to.equal(true);
    await tick(80);
    expect(bar() === null, "a link that no longer works is not offered").to.equal(true);
  });

  it("shows one document at a time", () => {
    offerDocumentLink("https://ha.example/first", "en", 60_000);
    offerDocumentLink("https://ha.example/second", "en", 60_000);
    expect(document.querySelectorAll("[data-ms-document-link]").length).to.equal(1);
    expect(link()!.href).to.equal("https://ha.example/second");
  });

  it("speaks the person's language", () => {
    // as locales/de.json has them (a test page loads English alone)
    setLocale("de", {
      doc_open: "Öffnen",
      doc_close: "Schließen",
      doc_open_no_tab: "Hier ließ sich kein neuer Tab öffnen. Mit „{open}“ siehst du das Dokument.",
    });
    const el = offerDocumentLink("https://ha.example/doc", "de", 60_000);
    expect(el.textContent).to.contain("„Öffnen“");
    expect(link()!.textContent).to.equal("Öffnen");
  });
});
