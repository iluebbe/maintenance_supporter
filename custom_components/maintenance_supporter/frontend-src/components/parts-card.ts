/** Parts card (#294): the spare parts of a household, or of a few objects,
 * on a dashboard.
 *
 * `custom:maintenance-supporter-parts-card` is a thin ha-card around the
 * parts list: stock per part, *Used* and *Bought*, and a find field that
 * takes a name or a barcode. With `filter_objects` it shows only the parts
 * of those objects, so a dashboard for one person holds what they deal
 * with. The task card beside it shows their tasks (a saved view with *My
 * tasks*, or the simple list preset).
 *
 * The list is a chunk of its own: Home Assistant loads the card bundle on
 * every page, the list only where a parts card is shown.
 */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { StatesRedrawGate } from "../helpers/hass-changes";
import { registerCustomCard } from "../helpers/register-card";
import { langOf, t } from "../styles";
import type { HomeAssistant, MaintenanceObjectResponse } from "../types";

export const PARTS_CARD_TAG = "maintenance-supporter-parts-card";

export interface PartsCardConfig {
  type: string;
  title?: string;
  /** Entry ids or object names; unset = every object. */
  filter_objects?: string[];
  /** Only what is at or below its reorder threshold. */
  low_only?: boolean;
  /** The find field (name or barcode); on unless set to false. */
  show_find?: boolean;
}

export class MaintenanceSupporterPartsCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config: PartsCardConfig = { type: `custom:${PARTS_CARD_TAG}` };
  /** A change of only `states` redraws at most once a second, as in the
   *  panel (helpers/hass-changes). */
  private readonly _statesGate = new StatesRedrawGate(this);

  protected shouldUpdate(changed: Map<string, unknown>): boolean {
    return !this._statesGate.hold(changed);
  }

  willUpdate(changed: Map<string, unknown>): void {
    super.willUpdate(changed);
    this._statesGate.release(changed);
  }

  static getConfigElement(): HTMLElement {
    return document.createElement("maintenance-supporter-parts-card-editor");
  }

  static getStubConfig(): PartsCardConfig {
    return { type: `custom:${PARTS_CARD_TAG}` };
  }

  setConfig(config: PartsCardConfig): void {
    this._config = { ...config };
  }

  connectedCallback(): void {
    super.connectedCallback();
    void import("./parts-list");
  }

  getCardSize(): number {
    return 5;
  }

  render() {
    if (!this.hass) return nothing;
    const c = this._config;
    return html`
      <ha-card .header=${c.title || undefined}>
        <div class="content ${c.title ? "titled" : ""}">
          <maintenance-parts-list
            .hass=${this.hass}
            .objects=${c.filter_objects ?? []}
            .lowOnly=${!!c.low_only}
            .find=${c.show_find !== false}
          ></maintenance-parts-list>
        </div>
      </ha-card>
    `;
  }

  static styles = css`
    ha-card { overflow: hidden; }
    /* the list's rows bring their own 10 px above and below */
    .content { padding: 12px 16px 6px; }
    /* under a title the header's own padding is the gap */
    .content.titled { padding-top: 0; }
  `;
}

/** Visual editor: title, the objects, only what is low, the find field. */
export class MaintenanceSupporterPartsCardEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config: PartsCardConfig = { type: `custom:${PARTS_CARD_TAG}` };
  @state() private _objects: Array<{ entryId: string; name: string }> | null = null;
  private _loadStarted = false;

  setConfig(config: PartsCardConfig): void {
    this._config = { ...config };
  }

  updated(changed: Map<string, unknown>): void {
    super.updated(changed);
    if (changed.has("hass") && this.hass && !this._loadStarted) {
      this._loadStarted = true;
      void this._loadObjects();
    }
  }

  private async _loadObjects(): Promise<void> {
    try {
      const res = await this.hass.connection.sendMessagePromise<{ objects?: MaintenanceObjectResponse[] }>({
        type: "maintenance_supporter/objects", compact: true,
      });
      this._objects = (res?.objects ?? [])
        // an object without parts has nothing to show here
        .filter((o) => (o.parts ?? []).length > 0)
        .map((o) => ({ entryId: o.entry_id, name: o.object.name || o.entry_id }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      this._objects = [];
    }
  }

  private _set(key: keyof PartsCardConfig, value: unknown): void {
    const next: Record<string, unknown> = { ...this._config };
    // Defaults and empty values stay out of the stored YAML.
    const isDefault =
      value === "" || value === undefined || value === null ||
      (key === "low_only" && value === false) ||
      (key === "show_find" && value === true) ||
      (Array.isArray(value) && value.length === 0);
    if (isDefault) delete next[key];
    else next[key] = value;
    this._config = next as unknown as PartsCardConfig;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  private _toggleObject(entryId: string, name: string, on: boolean): void {
    // The stored value may be the id or the name (hand-written YAML).
    // A value no box stands for (its object was deleted or renamed, or has
    // no parts left) goes with the first change made here. Kept, it stayed
    // for good: the card was empty with every box unticked, and "empty =
    // all objects" was out of reach (bug review 2026-12-05, U10-10).
    const offered = new Set((this._objects ?? []).flatMap((o) => [o.entryId, o.name]));
    const kept = (this._config.filter_objects ?? []).filter((v) => v !== entryId && v !== name && offered.has(v));
    this._set("filter_objects", on ? [...kept, entryId] : kept);
  }

  render() {
    const L = langOf(this.hass);
    const c = this._config;
    const selected = new Set(c.filter_objects ?? []);
    return html`
      <div class="editor">
        <div class="field">
          <div class="field-label">${t("card_title", L)}</div>
          <input class="title-input" type="text" .value=${c.title ?? ""}
            @change=${(e: Event) => this._set("title", (e.target as HTMLInputElement).value.trim())} />
        </div>
        <div class="field">
          <div class="field-label">${t("card_filter_objects", L)}</div>
          ${this._objects === null
            ? html`<div class="field-help">${t("card_loading_objects", L)}</div>`
            : this._objects.length === 0
            ? html`<div class="field-help">${t("parts_card_empty", L)}</div>`
            : html`<div class="object-list">
                ${this._objects.map((o) => html`
                  <label class="check-row">
                    <input type="checkbox" .checked=${selected.has(o.entryId) || selected.has(o.name)}
                      @change=${(e: Event) => this._toggleObject(o.entryId, o.name, (e.target as HTMLInputElement).checked)} />
                    <span>${o.name}</span>
                  </label>`)}
              </div>
              <div class="field-help">${t("card_filter_objects_help", L)}</div>`}
        </div>
        <label class="check-row low-only">
          <input type="checkbox" .checked=${!!c.low_only}
            @change=${(e: Event) => this._set("low_only", (e.target as HTMLInputElement).checked)} />
          <span>${t("parts_card_low_only", L)}</span>
        </label>
        <label class="check-row show-find">
          <input type="checkbox" .checked=${c.show_find !== false}
            @change=${(e: Event) => this._set("show_find", (e.target as HTMLInputElement).checked)} />
          <span>${t("parts_card_show_find", L)}</span>
        </label>
      </div>
    `;
  }

  static styles = css`
    .editor { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field-label { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; }
    .field-help { font-size: 12px; color: var(--secondary-text-color); }
    .title-input {
      padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color);
      background: var(--card-background-color); color: var(--primary-text-color); font: inherit; font-size: 14px;
    }
    .object-list { display: flex; flex-direction: column; gap: 4px; max-height: 240px; overflow: auto; }
    .check-row { display: flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer; }
    .check-row input { width: 18px; height: 18px; margin: 0; flex: none; cursor: pointer; }
  `;
}

// Module-bottom, guarded registration (first definition wins across bundles).
if (!customElements.get(PARTS_CARD_TAG)) {
  customElements.define(PARTS_CARD_TAG, MaintenanceSupporterPartsCard);
}
if (!customElements.get("maintenance-supporter-parts-card-editor")) {
  customElements.define("maintenance-supporter-parts-card-editor", MaintenanceSupporterPartsCardEditor);
}

registerCustomCard({
  type: PARTS_CARD_TAG,
  name: "Maintenance Supporter — Parts",
  description: "Spare parts and supplies: what is in stock, what was used, what was bought. Find one by name or barcode.",
  preview: false,
});
