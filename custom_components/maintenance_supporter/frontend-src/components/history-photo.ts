/** Thumbnail for a completion photo in the task history timeline.
 *
 * The photo is a DocumentStore file (tagged "photo"); its bytes are served,
 * auth-gated, at /api/maintenance_supporter/document/<doc_id>. An <img> can't
 * send the auth header, so we mint a short-lived signed path via auth/sign_path
 * (the same Companion-safe pattern documents-section uses) and point the <img>
 * at that. Clicking opens the full image in a new tab.
 *
 * A signed path lasts five minutes. A photo further down is loaded when one
 * scrolls to it (`loading="lazy"`) and was refused after that, as if the entry
 * had none; a click opened "401: Unauthorized" (bug round 2026-12-22, K4). So a
 * failed image is signed once more, and the click signs its own address.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../types";
import { openSignedDocument, signDocumentPath } from "../helpers/document-url";

/** Failing again this soon after a new address, the photo itself is gone. */
const RESIGN_PAUSE_MS = 60_000;

export class MaintenanceHistoryPhoto extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property() public docId = "";
  @state() private _url = "";
  @state() private _failed = false;
  private _signedFor = "";
  /** When the path was last replaced after its image failed. */
  private _resignedAt = 0;

  updated(): void {
    if (this.hass && this.docId && this._signedFor !== this.docId) {
      this._signedFor = this.docId;
      this._url = "";
      this._failed = false;
      this._resignedAt = 0;
      void this._sign();
    }
  }

  private async _sign(): Promise<void> {
    const docId = this.docId;
    try {
      const url = await signDocumentPath(this.hass, docId);
      if (docId === this.docId) this._url = url;
    } catch {
      if (docId === this.docId) this._failed = true;
    }
  }

  private _onImageError = (): void => {
    if (this._resignedAt && Date.now() - this._resignedAt < RESIGN_PAUSE_MS) {
      this._failed = true;
      return;
    }
    this._resignedAt = Date.now();
    void this._sign();
  };

  private _open = (e: MouseEvent): void => {
    e.preventDefault();
    void openSignedDocument(this.hass, this.docId).catch(() => undefined);
  };

  render() {
    if (this._failed || !this.docId) return nothing;
    if (!this._url) return html`<div class="ph"></div>`;
    return html`
      <a href=${this._url} target="_blank" rel="noopener" class="wrap" @click=${this._open}>
        <img src=${this._url} alt="" loading="lazy" @error=${this._onImageError} />
      </a>`;
  }

  static styles = css`
    .wrap { display: inline-block; margin-top: 4px; }
    /* #161: uniform 96px tiles — several photos sit in a strip, so a
       tiny or portrait shot must not collapse its slot. */
    img {
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: var(--ha-border-radius-md, 8px);
      display: block;
      border: 1px solid var(--divider-color);
      box-sizing: border-box;
    }
    .ph {
      width: 96px;
      height: 96px;
      border-radius: var(--ha-border-radius-md, 8px);
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      margin-top: 4px;
    }
  `;
}

if (!customElements.get("maintenance-history-photo")) {
  customElements.define("maintenance-history-photo", MaintenanceHistoryPhoto);
}
