/** The template gallery (v2.15): the object templates of the config flow,
 * a template's task list to tick from, and the creation of the object. */

import { html, nothing } from "lit";
import { t, countText, formatUnit } from "../styles";
import { recommendationReason, type HomeProfile, type TemplateRecommendation } from "../helpers/home-profile";
import { topLayer } from "../helpers/top-layer";
import { runWs } from "../helpers/ws-run";
import { checkField } from "../helpers/check-field";
import { reactiveState } from "../helpers/controller-state";
import type { MaintenanceSupporterPanel } from "../maintenance-panel";

/** What this controller reads and calls on the panel. */
export type TemplateGalleryHost = Pick<
  MaintenanceSupporterPanel,
  | "hass" | "requestUpdate" | "_lang" | "_loadData" | "_objects" | "_showObject" | "_showToast"
>;

export class TemplateGalleryController {
  // v2.15.0: template gallery (surfaces the config-flow object templates).
  open = false;
  templates: Array<{ id: string; name: string; category: string; tasks: unknown[]; disabled?: boolean } & TemplateRecommendation> = [];
  homeProfile: HomeProfile | null = null;
  categories: Record<string, { icon?: string; [k: string]: unknown }> = {};
  busy = false;
  /** #225: the object a template's new object goes inside, while the
   *  gallery is open from Add sub-object. */
  parentId: string | null = null;
  /** A template opens its task list first (2026-10), with
   *  every task ticked; Create makes only the ticked ones. */
  preview: (typeof this.templates)[number] | null = null;
  picked: Set<number> = new Set();

  constructor(private readonly host: TemplateGalleryHost) {
    reactiveState(this, host, "gallery", ["open", "templates", "homeProfile", "categories", "busy", "parentId", "preview", "picked"]);
  }

  /** `parentEntryId` (#225): the new object goes inside that one. */
  async show(parentEntryId: string | null = null): Promise<void> {
    this.parentId = parentEntryId;
    this.open = true;
    this.preview = null;
    // Refetched on every open (the last list shows meanwhile): the home
    // profile behind the recommendations can change in Settings. A refusal
    // toasts the server's reason, like every _runAction path (DRY audit
    // 2026-09-26).
    const res = await runWs<{
      categories: Record<string, { icon?: string }>;
      templates: Array<{ id: string; name: string; category: string; tasks: unknown[]; disabled?: boolean } & TemplateRecommendation>;
      profile?: HomeProfile;
    }>(this.host, { type: "maintenance_supporter/templates", language: this.host._lang }, { onError: (m) => this.host._showToast(m) });
    if (res === undefined) return;
    this.categories = res?.categories || {};
    // v2.21: admin-hidden templates stay out of the gallery.
    this.templates = (res?.templates || []).filter((tpl) => !tpl.disabled);
    this.homeProfile = res?.profile ?? null;
  }

  async create(templateId: string, taskNames?: string[]): Promise<void> {
    // e.g. "Limit reached" / a create_failed reason instead of "Action failed".
    const res = await runWs<{ entry_id?: string }>(
      this.host,
      {
        type: "maintenance_supporter/object/from_template", language: this.host._lang, template_id: templateId,
        ...(this.parentId ? { parent_entry_id: this.parentId } : {}),
        ...(taskNames ? { task_names: taskNames } : {}),
      },
      {
        busy: (b) => { this.busy = b; },
        reload: async () => {
          this.open = false;
          this.preview = null;
          await this.host._loadData();
        },
        successToast: t("template_created", this.host._lang),
        onSuccess: (m) => this.host._showToast(m),
        onError: (m) => this.host._showToast(m),
      },
    );
    if (res?.entry_id) this.host._showObject(res.entry_id);
  }

  private _categoryName(catId: string): string {
    const cat = this.categories[catId] as Record<string, string> | undefined;
    if (!cat) return catId;
    return cat[`name_${this.host._lang}`] || cat["name_en"] || catId;
  }

  private _renderCard(tpl: (typeof this.templates)[number], withReasons = false) {
    const L = this.host._lang;
    const country = this.homeProfile?.country ?? null;
    return html`
      <button class="template-card ${tpl.dwelling_mismatch ? "not-typical" : ""}" .disabled=${this.busy}
        title=${tpl.dwelling_mismatch ? t("templates_not_typical", L) : ""}
        @click=${() => this._openPreview(tpl)}>
        <span class="template-card-name">${tpl.name}</span>
        <span class="template-card-count">${countText("templates_task_count", "templates_task_count_one", tpl.tasks.length, L)}</span>
        ${withReasons && tpl.reasons?.length
          ? html`<span class="template-card-reasons">
              ${tpl.reasons.map((r) => html`<span class="template-card-reason">${recommendationReason(r, L, country)}</span>`)}
            </span>`
          : nothing}
        ${tpl.set_up
          ? html`<span class="template-card-setup"><ha-icon icon="mdi:check-circle-outline"></ha-icon>${t("templates_set_up", L)}</span>`
          : nothing}
      </button>
    `;
  }

  private _openPreview(tpl: (typeof this.templates)[number]): void {
    this.preview = tpl;
    this.picked = new Set(tpl.tasks.map((_, i) => i));
  }

  private _toggleTask(i: number, on: boolean): void {
    const next = new Set(this.picked);
    if (on) next.add(i); else next.delete(i);
    this.picked = next;
  }

  /** The template's tasks, each with its schedule, to tick before creating. */
  private _renderPreview(tpl: (typeof this.templates)[number]) {
    const L = this.host._lang;
    const tasks = tpl.tasks as Array<{ name: string; schedule_type?: string; interval_days?: number | null }>;
    const picked = this.picked;
    const n = tasks.filter((_, i) => picked.has(i)).length;
    const rule = (tt: (typeof tasks)[number]): string => tt.interval_days && tt.interval_days > 0
      ? t("beta_rules_every", L).replace("{interval}", formatUnit(tt.interval_days, "day", L))
      : t(tt.schedule_type || "manual", L);
    const close = () => { this.open = false; this.preview = null; };
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${close}>
        <div class="template-gallery template-preview" @click=${(e: Event) => e.stopPropagation()}>
          <div class="template-gallery-head">
            <ha-icon-button class="template-preview-back" .label=${t("back", L)} .path=${"M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z"}
              @click=${() => { this.preview = null; }}></ha-icon-button>
            <span class="template-preview-name">${tpl.name}</span>
            <ha-icon-button .label=${t("close", L)} .path=${"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"}
              @click=${close}></ha-icon-button>
          </div>
          <div class="template-gallery-body">
            <div class="template-cat-head">${t("beta_template_pick", L)}</div>
            ${tasks.map((tt, i) => html`
              ${checkField({ cls: "template-preview-task", checked: picked.has(i), onChange: (e: Event) => this._toggleTask(i, (e.target as HTMLInputElement).checked) }, html`<span class="template-preview-text">
                  <span class="template-preview-task-name">${tt.name}</span>
                  <span class="template-preview-rule">${rule(tt)}</span>
                </span>`)}`)}
            ${n === 0 ? html`<div class="template-cat-hint template-preview-none">${t("beta_template_none", L)}</div>` : nothing}
            <div class="template-preview-actions">
              <ha-button class="template-preview-create" .disabled=${n === 0 || this.busy}
                @click=${() => this.create(tpl.id, tasks.filter((_, i) => picked.has(i)).map((tt) => tt.name))}>
                ${countText("beta_template_create", "beta_template_create_one", n, L)}
              </ha-button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    if (!this.open) return nothing;
    if (this.preview) return this._renderPreview(this.preview);
    const L = this.host._lang;
    // Group templates by category, preserving category declaration order.
    // v2.93: templates untypical for the home's dwelling move to the end of
    // their category (still available — never hidden).
    const byCat = new Map<string, typeof this.templates>();
    for (const tpl of this.templates) {
      if (!byCat.has(tpl.category)) byCat.set(tpl.category, []);
      byCat.get(tpl.category)!.push(tpl);
    }
    for (const tpls of byCat.values()) tpls.sort((a, b) => Number(!!a.dwelling_mismatch) - Number(!!b.dwelling_mismatch));
    // 2.94: a template the home already uses is not recommended again (the
    // server says so too; kept here so an older server answer can't list it).
    const recommended = this.templates.filter((tpl) => tpl.recommended && !tpl.set_up);
    const parent = this.parentId ? this.host._objects.find((o) => o.entry_id === this.parentId) : undefined;
    return html`
      <div class="palette-backdrop top-layer" popover="manual" ${topLayer} @click=${() => { this.open = false; }}>
        <div class="template-gallery" @click=${(e: Event) => e.stopPropagation()}>
          <div class="template-gallery-head">
            <span>${t("templates_title", L)}</span>
            <ha-icon-button .path=${"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"}
              @click=${() => { this.open = false; }}></ha-icon-button>
          </div>
          <div class="template-gallery-body">
            ${parent ? html`
              <div class="template-parent-hint">
                <ha-icon icon="mdi:file-tree-outline"></ha-icon>
                <span>${t("templates_inside", L).replace("{name}", parent.object.name)}</span>
              </div>` : nothing}
            <div class="template-legal">
              <ha-icon icon="mdi:scale-balance"></ha-icon>
              <span>${t("templates_legal_hint", L)}</span>
            </div>
            ${recommended.length > 0
              ? html`
                  <div class="template-cat recommended">
                    <div class="template-cat-head">
                      <ha-icon icon="mdi:home-heart"></ha-icon>
                      ${t("templates_recommended_title", L)}
                    </div>
                    <div class="template-cat-hint">${t("templates_recommended_hint", L)}</div>
                    <div class="template-grid">${recommended.map((tpl) => this._renderCard(tpl, true))}</div>
                  </div>`
              : nothing}
            ${this.templates.length === 0
              ? html`<div class="palette-empty">${t("loading", L)}…</div>`
              : [...byCat.entries()].map(([catId, tpls]) => html`
                  <div class="template-cat">
                    <div class="template-cat-head">
                      <ha-icon icon="${(this.categories[catId]?.icon as string) || "mdi:folder-outline"}"></ha-icon>
                      ${this._categoryName(catId)}
                    </div>
                    <div class="template-grid">${tpls.map((tpl) => this._renderCard(tpl))}</div>
                  </div>
                `)}
          </div>
        </div>
      </div>
    `;
  }
}
