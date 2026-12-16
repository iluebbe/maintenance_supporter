/** Card editor for the Maintenance Supporter Lovelace card. */

import { LitElement, html, css, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { t, langOf } from "./styles";
import type { HomeAssistant, CardConfig, HAUser, MaintenanceObjectResponse, SavedView } from "./types";
import { CURRENT_USER } from "./helpers/assignees";
import { STATUS_ORDER } from "./status-constants";
import { TASK_PRIORITIES_HIGH_FIRST } from "./helpers/task-choices";
// #234: HA loads ha-textfield lazily; in the card editor it could stay an
// empty element, so the title (and max items) had no visible field.
import "./components/ms-textfield";

export class MaintenanceSupporterCardEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config: CardConfig = { type: "custom:maintenance-supporter-card" };
  @state() private _objects: MaintenanceObjectResponse[] = [];
  @state() private _loadingObjects = true;
  @state() private _loadError = false;
  @state() private _views: SavedView[] = [];
  @state() private _users: HAUser[] = [];

  private _objectsLoaded = false;

  private get _lang(): string {
    return langOf(this.hass);
  }

  setConfig(config: CardConfig): void {
    this._config = { ...config };
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    if (changedProps.has("hass") && this.hass && !this._objectsLoaded) {
      this._objectsLoaded = true;
      this._loadObjects();
    }
  }

  private async _loadObjects(): Promise<void> {
    try {
      const result = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/objects",
      }) as { objects: MaintenanceObjectResponse[] };
      this._objects = result.objects || [];
      this._loadError = false;
    } catch {
      this._objects = [];
      this._loadError = true;
    }
    this._loadingObjects = false;
    // Saved views feed the scope dropdown; best-effort — the editor works
    // without them (the dropdown just stays at "none").
    try {
      const res = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/views/list",
      }) as { views: SavedView[] };
      this._views = res.views || [];
    } catch {
      this._views = [];
    }
    // The people for the person filter (#310); best-effort like the views.
    try {
      const res = await this.hass.connection.sendMessagePromise({
        type: "maintenance_supporter/users/list",
      }) as { users: HAUser[] };
      this._users = res.users || [];
    } catch {
      this._users = [];
    }
  }

  private _valueChanged(key: string, value: unknown): void {
    const newConfig = { ...this._config, [key]: value };
    // Drop empty arrays / empty strings / cleared values so the saved YAML
    // stays clean — "Follow the household setting" wrote `action_style:
    // undefined` into the stored config (audit 2026-09-29).
    if ((Array.isArray(value) && value.length === 0) || value === "" || value === undefined || value === null) {
      delete (newConfig as Record<string, unknown>)[key];
    }
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config: newConfig } })
    );
  }

  /** #234: a simple list for a shared tablet. Compact rows, an open circle
   *  to tick off, the person before the task, no create buttons or
   *  document chips. Sets the options once; each stays changeable. */
  private _applySimplePreset = (): void => {
    const newConfig: CardConfig = {
      ...this._config,
      compact: true,
      action_style: "icons",
      show_actions: true,
      show_create: false,
      show_assignee: true,
      show_documents: false,
    };
    this._config = newConfig;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: newConfig } }));
  };

  private _toggleStatus(status: string, on: boolean): void {
    const current = new Set(this._config.filter_status || []);
    if (on) current.add(status); else current.delete(status);
    this._valueChanged("filter_status", [...current]);
  }

  /** Objects are kept by entry id: by name, renaming an object emptied the
   *  card ("All caught up") and the editor no longer showed the old name to
   *  untick (bug audit 2026-10-16, FE-3). A name from an older config is
   *  replaced by the id the moment its row is touched. */
  private _toggleObject(entryId: string, name: string, on: boolean): void {
    const current = new Set(this._config.filter_objects || []);
    current.delete(name);
    if (on) current.add(entryId); else current.delete(entryId);
    this._valueChanged("filter_objects", [...current]);
  }

  /** A configured value that matches nothing any more — only unticked. */
  private _dropStale(key: "filter_objects" | "filter_labels" | "filter_users", value: string): void {
    this._valueChanged(key, (this._config[key] || []).filter((v) => v !== value));
  }

  private _toggleLabel(label: string, on: boolean): void {
    const current = new Set(this._config.filter_labels || []);
    if (on) current.add(label); else current.delete(label);
    this._valueChanged("filter_labels", [...current]);
  }

  private _toggleArea(areaId: string, on: boolean): void {
    const current = new Set(this._config.filter_areas || []);
    if (on) current.add(areaId); else current.delete(areaId);
    this._valueChanged("filter_areas", [...current]);
  }

  private _toggleUser(userId: string, on: boolean): void {
    const current = new Set(this._config.filter_users || []);
    if (on) current.add(userId); else current.delete(userId);
    this._valueChanged("filter_users", [...current]);
  }

  private _togglePriority(priority: string, on: boolean): void {
    const current = new Set(this._config.filter_priority || []);
    if (on) current.add(priority); else current.delete(priority);
    this._valueChanged("filter_priority", [...current]);
  }

  private _onEntitiesChanged = (e: CustomEvent<{ value: string[] }>): void => {
    // The selector's own event stops here: its `value` would read as the
    // card's whole config one level up.
    e.stopPropagation();
    this._valueChanged("entity_ids", e.detail.value || []);
  };

  /** A configured object or label that no longer exists: shown struck
   *  through and ticked, so it can be unticked. */
  private _staleRow(key: "filter_objects" | "filter_labels" | "filter_users", value: string) {
    return html`
      <label class="object-row stale">
        <input type="checkbox" .checked=${true} @change=${() => this._dropStale(key, value)} />
        <span>${value}</span>
      </label>
    `;
  }

  render() {
    const L = this._lang;
    const selectedStatuses = new Set(this._config.filter_status || []);
    const selectedObjects = new Set(this._config.filter_objects || []);
    const objectRows = [...this._objects]
      .map((o) => ({
        entryId: o.entry_id,
        name: o.object.name,
        checked: selectedObjects.has(o.entry_id) || selectedObjects.has(o.object.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const knownObjects = new Set(this._objects.flatMap((o) => [o.entry_id, o.object.name]));
    const staleObjects = [...selectedObjects].filter((v) => !knownObjects.has(v));
    // Areas (C8): offer exactly the areas that actually hold an object — an
    // area with nothing in it could only ever empty the card. Names resolve
    // through hass.areas; an area HA no longer knows falls back to its raw id
    // so an existing config stays visible (and un-checkable) instead of
    // vanishing silently.
    const selectedAreas = new Set(this._config.filter_areas || []);
    const areaIds = [
      ...new Set(
        this._objects
          .map((o) => o.object.area_id)
          .filter((a): a is string => !!a)
          .concat([...selectedAreas]),
      ),
    ];
    const areaName = (id: string): string => this.hass?.areas?.[id]?.name || id;
    const areas = areaIds
      .map((id) => ({ id, name: areaName(id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const selectedLabels = new Set(this._config.filter_labels || []);
    const selectedPriorities = new Set(this._config.filter_priority || []);
    // People (#310): the household's accounts, with "whoever is looking" on
    // top. An id nobody carries any more stays visible to be unticked.
    const selectedUsers = new Set(this._config.filter_users || []);
    const userRows = [...this._users].sort((a, b) => a.name.localeCompare(b.name));
    const knownUsers = new Set([CURRENT_USER, ...this._users.map((u) => u.id)]);
    const staleUsers = this._users.length ? [...selectedUsers].filter((v) => !knownUsers.has(v)) : [];
    // Labels are free-form per task, so the picker offers exactly the ones in
    // use — an empty list simply hides the section.
    const labelNames = [
      ...new Set(this._objects.flatMap((o) => o.tasks.flatMap((tk) => tk.labels || []))),
    ].sort((a, b) => a.localeCompare(b));
    const staleLabels = [...selectedLabels].filter((v) => !labelNames.includes(v));
    // Build the list of OUR sensor + binary_sensor entity_ids so the
    // ha-entities-picker only shows maintenance_supporter entities, not
    // every sensor in HA.
    const ourEntities: string[] = [];
    for (const o of this._objects) {
      for (const t of o.tasks) {
        if (t.sensor_entity_id) ourEntities.push(t.sensor_entity_id);
        if (t.binary_sensor_entity_id) ourEntities.push(t.binary_sensor_entity_id);
      }
    }

    return html`
      <div class="editor">
        <ms-textfield
          class="card-title"
          label="${t("card_title", L)}"
          .value=${this._config.title || ""}
          @input=${(e: Event) =>
            this._valueChanged("title", (e.target as HTMLInputElement).value)}
        ></ms-textfield>

        <!-- #234: a starting point for a kitchen tablet; every option stays its own -->
        <div class="field simple-preset">
          <button type="button" class="preset-btn" @click=${this._applySimplePreset}>${t("card_simple_preset", L)}</button>
          <div class="field-help">${t("card_simple_preset_help", L)}</div>
        </div>

        <!-- Status filter (chip row) -->
        <div class="field">
          <div class="field-label">${t("card_filter_status", L)}</div>
          <div class="chip-row">
            ${STATUS_ORDER.map((s) => html`
              <label class="chip ${selectedStatuses.has(s) ? "active" : ""}">
                <input type="checkbox"
                  .checked=${selectedStatuses.has(s)}
                  @change=${(e: Event) => this._toggleStatus(s, (e.target as HTMLInputElement).checked)} />
                ${t(s, L)}
              </label>
            `)}
          </div>
          <div class="field-help">${t("card_filter_status_help", L)}</div>
        </div>

        <!-- Object filter (multi-checkbox) -->
        <div class="field">
          <div class="field-label">${t("card_filter_objects", L)}</div>
          ${this._loadingObjects
            ? html`<div class="field-help">${t("card_loading_objects", L)}</div>`
            : this._loadError
              ? html`<div class="field-help error-text">${t("card_load_error", L)}</div>`
              : objectRows.length === 0 && staleObjects.length === 0
                ? html`<div class="field-help">${t("no_objects", L)}</div>`
                : html`
                <div class="object-list">
                  ${objectRows.map((row) => html`
                    <label class="object-row">
                      <input type="checkbox"
                        .checked=${row.checked}
                        @change=${(e: Event) => this._toggleObject(row.entryId, row.name, (e.target as HTMLInputElement).checked)} />
                      <span>${row.name}</span>
                    </label>
                  `)}
                  ${staleObjects.map((value) => this._staleRow("filter_objects", value))}
                </div>
                <div class="field-help">${t("card_filter_objects_help", L)}</div>
              `
          }
        </div>
        <!-- Area filter (C8): selects whole objects by the room they sit in.
             Hidden while no object has an area — the section would be an
             empty box otherwise. -->
        ${areas.length ? html`
        <div class="field">
          <div class="field-label">${t("card_filter_areas", L)}</div>
          <div class="object-list">
            ${areas.map((a) => html`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${selectedAreas.has(a.id)}
                  @change=${(e: Event) => this._toggleArea(a.id, (e.target as HTMLInputElement).checked)} />
                <span>${a.name}</span>
              </label>
            `)}
          </div>
          <div class="field-help">${t("card_filter_areas_help", L)}</div>
        </div>` : nothing}
        ${labelNames.length || staleLabels.length ? html`
        <div class="field">
          <div class="field-label">${t("labels", L)}</div>
          <div class="object-list">
            ${labelNames.map((name) => html`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${selectedLabels.has(name)}
                  @change=${(e: Event) => this._toggleLabel(name, (e.target as HTMLInputElement).checked)} />
                <span>${name}</span>
              </label>
            `)}
            ${staleLabels.map((value) => this._staleRow("filter_labels", value))}
          </div>
        </div>` : nothing}
        <div class="field">
          <div class="field-label">${t("priority", L)}</div>
          <div class="object-list">
            ${TASK_PRIORITIES_HIGH_FIRST.map((pr) => html`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${selectedPriorities.has(pr)}
                  @change=${(e: Event) => this._togglePriority(pr, (e.target as HTMLInputElement).checked)} />
                <span>${t(`priority_${pr}`, L)}</span>
              </label>
            `)}
          </div>
          <div class="field-help">${t("card_filter_priority_help", L)}</div>
        </div>
        ${userRows.length > 0 || selectedUsers.size > 0 ? html`
        <div class="field users-field">
          <div class="field-label">${t("task_section_people", L)}</div>
          <div class="object-list">
            <label class="object-row">
              <input type="checkbox" data-user=${CURRENT_USER}
                .checked=${selectedUsers.has(CURRENT_USER)}
                @change=${(e: Event) => this._toggleUser(CURRENT_USER, (e.target as HTMLInputElement).checked)} />
              <span>${t("card_filter_users_me", L)}</span>
            </label>
            ${userRows.map((u) => html`
              <label class="object-row">
                <input type="checkbox" data-user=${u.id}
                  .checked=${selectedUsers.has(u.id)}
                  @change=${(e: Event) => this._toggleUser(u.id, (e.target as HTMLInputElement).checked)} />
                <span>${u.name}</span>
              </label>
            `)}
            ${staleUsers.map((value) => this._staleRow("filter_users", value))}
          </div>
          <div class="field-help">${t("card_filter_users_help", L)}</div>
        </div>` : nothing}

        <!-- Entity-id filter (HA-native pattern). Limited to our integration's
             sensor + binary_sensor entities so the picker stays usable on
             installs with thousands of entities. Through ha-selector, which
             the dashboard editor has registered and which loads the picker
             itself: ha-entities-picker is not registered there, and the
             field was a label with nothing under it (browser walkthrough
             2026-12-13). -->
        <div class="field">
          <div class="field-label">${t("card_filter_entities", L)}</div>
          <ha-selector
            class="entity-filter"
            .hass=${this.hass}
            .selector=${{ entity: { multiple: true, include_entities: ourEntities } }}
            .value=${this._config.entity_ids || []}
            .required=${false}
            @value-changed=${this._onEntitiesChanged}
          ></ha-selector>
          <div class="field-help">${t("card_filter_entities_help", L)}</div>
        </div>

        <!-- Saved-view scope (v2.26): applies the view's status/user/label
             filters on top of everything above. Hidden while no views exist —
             views are created in the panel toolbar, not here. -->
        ${this._views.length > 0
          ? html`
              <div class="field">
                <div class="field-label">${t("card_saved_view", L)}</div>
                <select
                  class="view-select"
                  .value=${this._config.view_id || ""}
                  @change=${(e: Event) =>
                    this._valueChanged("view_id", (e.target as HTMLSelectElement).value)}
                >
                  <option value="" ?selected=${!this._config.view_id}>
                    ${t("card_saved_view_none", L)}
                  </option>
                  ${this._views.map(
                    (v) => html`<option value=${v.id} ?selected=${this._config.view_id === v.id}>
                      ${v.name}
                    </option>`
                  )}
                </select>
                <div class="field-help">${t("card_saved_view_help", L)}</div>
              </div>
            `
          : nothing}

        <ha-formfield label="${t("card_show_header", L)}">
          <ha-switch
            .checked=${this._config.show_header !== false}
            @change=${(e: Event) =>
              this._valueChanged("show_header", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${t("card_show_actions", L)}">
          <ha-switch
            .checked=${this._config.show_actions !== false}
            @change=${(e: Event) =>
              this._valueChanged("show_actions", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${t("card_show_create", L)}">
          <ha-switch
            class="show-create"
            .checked=${this._config.show_create ?? this._config.show_actions !== false}
            @change=${(e: Event) =>
              this._valueChanged("show_create", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <label class="editor-select">
          <span>${t("card_action_style", L)}</span>
          <select
            .value=${this._config.action_style === "icons" ? "icons" : ""}
            @change=${(e: Event) => this._valueChanged("action_style", (e.target as HTMLSelectElement).value || undefined)}
          >
            <option value="" ?selected=${this._config.action_style !== "icons"}>${t("row_actions_buttons", L)}</option>
            <option value="icons" ?selected=${this._config.action_style === "icons"}>${t("row_actions_icons", L)}</option>
          </select>
        </label>

        <ha-formfield label="${t("responsible_user", L)}">
          <ha-switch
            .checked=${this._config.show_assignee !== false}
            @change=${(e: Event) =>
              this._valueChanged("show_assignee", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${t("documents", L)}">
          <ha-switch
            .checked=${this._config.show_documents !== false}
            @change=${(e: Event) =>
              this._valueChanged("show_documents", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${t("card_compact", L)}">
          <ha-switch
            .checked=${this._config.compact || false}
            @change=${(e: Event) =>
              this._valueChanged("compact", (e.target as HTMLInputElement).checked)}
          ></ha-switch>
        </ha-formfield>

        <ms-textfield
          class="card-max-items"
          label="${t("card_max_items", L)}"
          type="number"
          .value=${String(this._config.max_items || 0)}
          @input=${(e: Event) =>
            this._valueChanged("max_items", parseInt((e.target as HTMLInputElement).value, 10) || 0)}
        ></ms-textfield>
        ${nothing}
      </div>
    `;
  }

  static styles = css`
    .editor {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
    }
    ha-textfield, ms-textfield { display: block; }
    .simple-preset { gap: 4px; }
    .preset-btn {
      align-self: flex-start;
      padding: 6px 12px;
      border: 1px solid var(--primary-color);
      border-radius: 18px;
      background: none;
      color: var(--primary-color);
      font: inherit;
      cursor: pointer;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .field-label {
      font-size: 13px;
      color: var(--secondary-text-color);
      font-weight: 500;
    }
    .field-help {
      font-size: 12px;
      color: var(--secondary-text-color);
      font-style: italic;
    }
    .field-help.error-text {
      color: var(--error-color, #f44336);
      font-style: normal;
    }
    .chip-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 14px;
      cursor: pointer;
      font-size: 13px;
      user-select: none;
      transition: background 0.15s, border-color 0.15s;
    }
    .chip:hover {
      background: var(--secondary-background-color);
    }
    .chip.active {
      background: var(--primary-color);
      color: var(--text-primary-color);
      border-color: var(--primary-color);
    }
    .chip input {
      display: none;
    }
    .object-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 4px 12px;
      padding: 6px 0;
    }
    .object-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 3px 0;
      font-size: 13px;
      cursor: pointer;
    }
    .object-row input { cursor: pointer; }
    .object-row.stale span { text-decoration: line-through; opacity: 0.7; }
    .view-select {
      padding: 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      max-width: 320px;
    }
  `;
}

// Module-bottom registration so esbuild's tree-shaker doesn't drop the
// element class when the only reference looks "type-only" (the
// @customElement decorator pattern triggered exactly that bug for the
// dialog components — same fix applied here for the card editor).
if (!customElements.get("maintenance-supporter-card-editor")) {
  customElements.define(
    "maintenance-supporter-card-editor",
    MaintenanceSupporterCardEditor,
  );
}
