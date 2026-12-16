/** One look for boxes and form buttons (roadmap round of December 2026): half
 *  of the checkboxes were the browser's own beside Home Assistant's, and the
 *  small forms had Cancel as a text, a pill or a framed button. Read from the
 *  source, so that the next one is found too.
 */

import { expect } from "@open-wc/testing";

const sources = async () => (await (await fetch("/__source-manifest")).json()) as Record<string, string>;

describe("one look for controls", () => {
  it("a checkbox goes through helpers/check-field", async () => {
    const src = await sources();
    expect(Object.keys(src).length, "the sources were read").to.be.greaterThan(100);
    const own = Object.entries(src)
      .filter(([, text]) => /<input\b[^>]*?type="checkbox"/.test(text.replace(/^\s*(?:\/?\*|\/\/).*$/gm, "")))
      .map(([path]) => path);
    expect(own.sort()).to.deep.equal([
      "helpers/check-field.ts",
      // round chips with the box inside
      "maintenance-card-editor.ts",
      "settings/section-print-qr.ts",
      // the stand-in where Home Assistant has no ha-switch
      "settings/fields.ts",
    ].sort());
    expect(src["maintenance-card-editor.ts"].match(/type="checkbox"/g)!.length, "the status chips alone").to.equal(1);
    expect(src["settings/section-print-qr.ts"].match(/type="checkbox"/g)!.length, "the action chips alone").to.equal(1);
  });

  it("Cancel is Home Assistant's button", async () => {
    const src = await sources();
    const own = Object.entries(src)
      .filter(([path, text]) => path !== "components/camera-capture.ts"
        && [...text.matchAll(/<button\b(?:(?!<\/button>)[\s\S])*?<\/button>/g)].some(([b]) => />\s*\$\{t\("cancel", L\)\}\s*</.test(b)))
      .map(([path]) => path);
    expect(own).to.deep.equal([]);
  });
});
