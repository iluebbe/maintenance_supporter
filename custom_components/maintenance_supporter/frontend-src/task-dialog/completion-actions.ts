/** Task dialog: the action that runs when the task is completed (service,
 *  target, data), its section and the side-effect-free check behind the
 *  Test button. */

import { html, nothing } from "lit";
import { checkField } from "../helpers/check-field";
import { collapsible } from "../helpers/collapsible";
import { entityName } from "../helpers/trigger-entities";
import { t } from "../styles";
import type { HostOf } from "./host";

/** What this module reads and sets of the dialog. */
export type CompletionActionsHost = HostOf<
  | "_actionData" | "_actionDataJsonFallback" | "_actionPresent" | "_actionService" | "_actionSkipAuto"
  | "_actionTargetEntity" | "_actionTargetInitial" | "_actionTargetStored" | "_actionTestError"
  | "_actionTesting" | "_actionTestResult" | "completionActionsEnabled" | "hass" | "_lang" | "_testAction"
>;
type ActionDataHost = HostOf<"_actionData" | "_actionDataJsonFallback" | "_actionService" | "hass" | "_lang">;

/** The data typed as JSON: null when it is not an object. */
function typedActionData(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** The JSON text belongs to a service without described fields; one with
 *  fields has its form, and a text left over from the service before (or
 *  from one that was cleared) does not count. */
function shownActionJson(host: ActionDataHost): string {
  return serviceSchema(host) || !host._actionService.trim() ? "" : host._actionDataJsonFallback.trim();
}

/** Why the action's data cannot be saved (it was dropped without a word). */
export function actionDataError(host: ActionDataHost): string | null {
  const text = shownActionJson(host);
  if (!text || typedActionData(text)) return null;
  return t("err_invalid_value", host._lang).replace("{field}", () => t("on_complete_action_data", host._lang));
}

/** The data the action is saved with: the typed JSON, else the fields. */
export function buildActionData(host: ActionDataHost): Record<string, unknown> {
  const text = shownActionJson(host);
  return (text ? typedActionData(text) : null) ?? { ...host._actionData };
}

// v1.3.0: fire the configured action immediately so the user can verify
// it works before saving the task. Doesn't persist anything.
  // VALIDATE-ONLY — does NOT actually fire the service-call.
  //
  // Earlier this method called hass.callService(...) for real, which
  // had real side effects: counter.increment incremented the counter,
  // input_button.press fired the button (which on the user's vacuum
  // robot would actually reset the dirty-time sensor as if maintenance
  // had been performed). User pushback (correct):
  //   *"setzt Test auch den zustand? dann würde beim testen bereits so
  //   getan als ob eine Wartung ausgeführt wurde — das ist nicht gut"*
  //
  // The Test button is for verifying the *configuration* is correct
  // before saving — not for triggering the action. The user can mark
  // the task complete to actually fire it.
  //
  // Checks performed (all without side effects):
  //   1. Service format matches `domain.service` regex
  //   2. Service exists in hass.services registry
  //   3. Domain whitelist for cross-domain services
  //   4. Service-entity domain match (otherwise HA silently drops the
  //      call at fire-time with "Referenced entities ... missing or
  //      not currently available")
  //   5. Target entity exists in hass.states (when target set)
export function checkCompletionAction(host: CompletionActionsHost): { error: string | null; showMs: number } {
  const svc = host._actionService.trim();
  if (!svc || !/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) {
    return { error: t("action_test_bad_format", host._lang), showMs: 5000 };
  }
  const [domain, name] = svc.split(".");

  // 2. Service exists?
  if (!host.hass?.services?.[domain]?.[name]) {
    return { error: t("action_test_unknown_service", host._lang).replace("{service}", svc), showMs: 8000 };
  }

  const tgt = host._actionTargetEntity.trim();

  // 3 + 4. Cross-domain whitelist + domain match.
  // homeassistant.* / scene.* / notify.* / persistent_notification.*
  // legitimately accept cross-domain targets; everything else needs the
  // entity domain to match the service domain.
  if (tgt) {
    const entityDomain = tgt.split(".")[0];
    const crossDomainServices = new Set([
      "homeassistant", "scene", "notify", "persistent_notification",
    ]);
    if (entityDomain !== domain && !crossDomainServices.has(domain)) {
      return {
        error: t("action_test_domain_mismatch", host._lang)
          .replace("{service}", svc)
          .replace("{domain}", domain)
          .replace("{entity}", tgt)
          .replace("{entity_domain}", entityDomain)
          .replace("{suggestion}", `${entityDomain}.${name}`),
        showMs: 8000,
      };
    }
    // 5. Entity exists?
    if (!host.hass.states?.[tgt]) {
      return { error: t("action_test_entity_missing", host._lang).replace("{entity}", tgt), showMs: 8000 };
    }
  }

  const dataError = actionDataError(host);
  if (dataError !== null) return { error: dataError, showMs: 8000 };

  // All checks passed — configuration is valid. The action will fire
  // when the task is marked complete (not now).
  return { error: null, showMs: 5000 };
}

// v1.3.1: look up the selected service in hass.services and convert its
// `fields` map into the schema shape ha-form expects. Returns null when
// the service is unknown or has no fields metadata — caller falls back
// to a free-form JSON textfield.
export function serviceSchema(host: HostOf<"_actionService" | "hass">): Array<{
  name: string;
  required: boolean;
  selector: Record<string, unknown>;
}> | null {
  const svc = host._actionService.trim();
  if (!svc || !/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(svc)) return null;
  const [domain, name] = svc.split(".");
  const fields = host.hass?.services?.[domain]?.[name]?.fields;
  if (!fields || Object.keys(fields).length === 0) return null;
  return Object.entries(fields).map(([fname, def]) => ({
    name: fname,
    required: !!def.required,
    selector: (def.selector as Record<string, unknown>) || { text: {} },
  }));
}

/** The stored target reaches beyond the one entity the field shows. */
export function actionTargetExtended(host: CompletionActionsHost): boolean {
  const st = host._actionTargetStored;
  if (!st) return false;
  return Object.entries(st).some(([key, v]) =>
    key === "entity_id" ? Array.isArray(v) && v.length > 1 : Array.isArray(v) ? v.length > 0 : !!v);
}

/** Names of everything the stored target points at, for the hint. */
export function actionTargetSummary(host: CompletionActionsHost): string {
  const st = host._actionTargetStored || {};
  const ids = (v: unknown): string[] =>
    (Array.isArray(v) ? v : [v]).filter((s): s is string => typeof s === "string" && !!s);
  const h = host.hass as unknown as {
    states?: Record<string, { attributes?: { friendly_name?: string } }>;
    devices?: Record<string, { name_by_user?: string | null; name?: string | null }>;
    areas?: Record<string, { name?: string }>;
    floors?: Record<string, { name?: string }>;
  };
  return [
    ...ids(st.entity_id).map((id) => entityName(host.hass, id)),
    ...ids(st.device_id).map((id) => h.devices?.[id]?.name_by_user || h.devices?.[id]?.name || id),
    ...ids(st.area_id).map((id) => h.areas?.[id]?.name || id),
    ...ids(st.floor_id).map((id) => h.floors?.[id]?.name || id),
    ...ids(st.label_id),
  ].join(", ");
}

export function renderCompletionActionsSection(host: CompletionActionsHost, L: string) {
  if (!host.completionActionsEnabled && !host._actionPresent) return nothing;
  const schema = serviceSchema(host);
  return html`
    ${collapsible({ cls: "ca-section", header: t("on_complete_action_title", L) }, html`
      <p class="field-help">${t("on_complete_action_desc", L)}</p>
      <ha-service-picker
        .hass=${host.hass}
        .value=${host._actionService}
        @value-changed=${(e: CustomEvent) => {
          const before = host._actionService;
          host._actionService = e.detail.value || "";
          // Schema changed → drop fields the new service doesn't accept.
          const newSchema = serviceSchema(host);
          if (newSchema) {
            const allowed = new Set(newSchema.map(f => f.name));
            host._actionData = Object.fromEntries(
              Object.entries(host._actionData).filter(([k]) => allowed.has(k)),
            );
          } else if (host._actionService !== before) {
            // A service that describes no fields shows none either: those of
            // the one before were sent with it (bug round 2026-12-22, F7).
            host._actionData = {};
          }
        }}
      ></ha-service-picker>
      <ha-form
        .hass=${host.hass}
        .schema=${[{
          name: "target_entity",
          selector: { entity: {} },
        }]}
        .data=${{ target_entity: host._actionTargetEntity }}
        .computeLabel=${() => t("on_complete_action_target", L)}
        @value-changed=${(e: CustomEvent) => {
          const v = e.detail.value as { target_entity?: string };
          host._actionTargetEntity = v.target_entity || "";
        }}
      ></ha-form>
      ${actionTargetExtended(host) && host._actionTargetEntity.trim() === host._actionTargetInitial
        ? html`<p class="field-help ca-target-more">${t("on_complete_action_target_more", L).replace("{targets}", actionTargetSummary(host))}</p>`
        : nothing}
      <p class="field-help ca-domain-hint">
        ${t("on_complete_action_target_hint", L)}
      </p>
      ${checkField({ cls: "ca-skip-auto", checked: host._actionSkipAuto, onChange: (e: Event) => { host._actionSkipAuto = (e.target as HTMLInputElement).checked; } }, html`<span>${t("on_complete_action_skip_auto", L)}</span>`)}
      ${schema
        ? html`
            <ha-form
              class="ca-data-form"
              .hass=${host.hass}
              .schema=${schema}
              .data=${host._actionData}
              @value-changed=${(e: CustomEvent) => {
                host._actionData = { ...(e.detail.value as Record<string, unknown>) };
              }}
            ></ha-form>
          `
        : html`
            <ms-textfield
              label="${t("on_complete_action_data", L)}"
              placeholder="{}"
              .value=${host._actionDataJsonFallback}
              @input=${(e: Event) => { host._actionDataJsonFallback = (e.target as HTMLInputElement).value; }}
            ></ms-textfield>
          `}
      <div class="ca-test-row">
        <button type="button" ?disabled=${host._actionTesting || !host._actionService}
          @click=${host._testAction}>
          ${host._actionTesting ? "…" : t("on_complete_action_test", L)}
        </button>
        ${host._actionTestResult === "ok"
          ? html`<span class="ca-test-ok">${t("on_complete_action_test_success", L)}</span>`
          : nothing}
        ${host._actionTestResult === "error"
          ? html`<div class="ca-test-error-block">
              <span class="ca-test-error">${t("on_complete_action_test_failed", L)}</span>
              ${host._actionTestError
                ? html`<div class="ca-test-error-detail">${host._actionTestError}</div>`
                : nothing}
            </div>`
          : nothing}
      </div>
    `)}

  `;
}
