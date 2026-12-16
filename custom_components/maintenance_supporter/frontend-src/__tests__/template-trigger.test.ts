/**
 * The template rule (trigger type "template"): a task's rule that is active
 * while a template the user wrote gives true.
 *
 * Pins:
 *   - the type is offered to an administrator only (the type list of the
 *     rule section and the add picker); a compound's conditions never
 *     offer it; a template rule joins no sensor rule and none joins it
 *   - the editor: a multi-line field, the hint with the one example, no
 *     entity of its own in what is saved, Save waits for a text
 *   - a stored rule loads into the field; anyone but an administrator
 *     reads it and cannot change it
 *   - the server's refusal of the text stands at the field until the text
 *     is edited
 *   - the task page shows the text, the template's answer, and instead of
 *     the answer the reason when there is none; no sensor row, no chart
 */

import { expect, fixture, html } from "@open-wc/testing";
import { render } from "lit";
import "../components/task-dialog.js";
import type { MaintenanceTaskDialog } from "../components/task-dialog";
import { canHoldUntilDone } from "../helpers/completes-itself";
import { conditionText, ruleChoices } from "../helpers/task-rules";
import { applyTypeFields, emptyTypeFields, isTemplateRefusal, typeFieldsFromConfig } from "../helpers/trigger-fields";
import { isStateRule } from "../helpers/trigger-entities.js";
import { renderTriggerSection, type SparklineContext } from "../renderers/sparkline.js";
import { isIncomplete, missingTemplate } from "../task-dialog/form-state";
import { TEMPLATE_RULE_EXAMPLE } from "../task-dialog/trigger-section";
import { CONDITION_TYPE_KEYS, TRIGGER_TYPE_KEYS } from "../task-dialog/vocab";
import type { HomeAssistant, MaintenanceTask, StatisticsPoint, TriggerConfig } from "../types";
import { type SentMessage, createMockHass, openTaskSection } from "./_test-utils.js";

const RULE = "{{ states('sensor.filter_hours') | float(0) > 500 }}";

type Handler = (msg: SentMessage) => unknown;

async function mountDialog(admin: boolean, handlers: Record<string, Handler> = {}): Promise<{ el: MaintenanceTaskDialog; sent: SentMessage[] }> {
  const { hass, sent } = createMockHass({
    handlers: {
      "maintenance_supporter/task/create": () => ({ task_id: "new1" }),
      "maintenance_supporter/task/update": () => ({}),
      ...handlers,
    },
  });
  (hass as unknown as { user: { is_admin: boolean } }).user = { is_admin: admin };
  const el = await fixture<MaintenanceTaskDialog>(html`
    <maintenance-task-dialog .hass=${hass}></maintenance-task-dialog>
  `);
  await el.updateComplete;
  return { el, sent };
}

const stored = (more: Record<string, unknown> = {}) =>
  ({
    id: "t1", name: "Change the filter", type: "replacement",
    schedule_type: "sensor_based", warning_days: 7, enabled: true,
    trigger_config: { type: "template", value_template: RULE, ...more },
  }) as unknown as MaintenanceTask;

/** The form of a new sensor task with its rule section open. */
async function newSensorTask(el: MaintenanceTaskDialog, type = "threshold"): Promise<void> {
  await el.openCreate("e");
  const f = el as unknown as Record<string, unknown>;
  f._name = "Change the filter";
  f._scheduleType = "sensor_based";
  f._triggerType = type;
  await openTaskSection(el, "trigger");
}

const typeOptions = (el: MaintenanceTaskDialog): string[] => {
  // The rule's own type list is the first select of the section.
  const select = el.shadowRoot!.querySelector<HTMLSelectElement>(".select-row select");
  return select ? [...select.options].map((o) => o.value) : [];
};

const field = (el: MaintenanceTaskDialog) =>
  el.shadowRoot!.querySelector<HTMLElement & { value: string; disabled: boolean; multiline: boolean; updateComplete: Promise<unknown> }>("ms-textfield.template-field");

describe("template rule: who is offered the type", () => {
  it("is a type of its own, after the idle rule, and no condition of a compound", () => {
    expect(TRIGGER_TYPE_KEYS.indexOf("template")).to.equal(TRIGGER_TYPE_KEYS.indexOf("idle") + 1);
    expect((CONDITION_TYPE_KEYS as readonly string[]).includes("template")).to.equal(false);
    expect(CONDITION_TYPE_KEYS.length).to.equal(TRIGGER_TYPE_KEYS.length - 1);
  });

  it("an administrator finds it in the rule's type list", async () => {
    const { el } = await mountDialog(true);
    await newSensorTask(el);
    const options = typeOptions(el);
    expect(options).to.include("threshold");
    expect(options).to.include("template");
    const option = el.shadowRoot!.querySelector<HTMLOptionElement>('.select-row select option[value="template"]');
    expect(option!.textContent!.trim()).to.equal("Template");
  });

  it("anyone else does not", async () => {
    const { el } = await mountDialog(false);
    await newSensorTask(el);
    const options = typeOptions(el);
    expect(options, "the control: the other types are there").to.include("threshold");
    expect(options).to.not.include("template");
  });

  it("the add picker offers it to an administrator, as a rule of its own", () => {
    const values = (d: Record<string, unknown>) =>
      ruleChoices({ scheduleType: "manual", intervalDays: "", triggerType: "threshold", ...d } as never)
        .filter((c) => c.kind === "trigger").map((c) => c.value);
    expect(values({ canTemplate: true })).to.include("template");
    expect(values({ canTemplate: false })).to.not.include("template");
    expect(values({}), "not without the word that the user is an administrator").to.not.include("template");
    // A sensor rule is there: a template does not join it.
    const joining = values({ scheduleType: "sensor_based", canTemplate: true });
    expect(joining).to.include("counter");
    expect(joining).to.not.include("template");
    // A template rule is there: no sensor rule joins it.
    expect(values({ scheduleType: "sensor_based", triggerType: "template", canTemplate: true })).to.deep.equal([]);
  });

  it("a compound's conditions do not offer it, to an administrator either", async () => {
    const { el } = await mountDialog(true);
    await newSensorTask(el, "compound");
    (el as unknown as { _addCondition: () => void })._addCondition();
    await el.updateComplete;
    const selects = [...el.shadowRoot!.querySelectorAll<HTMLSelectElement>(".select-row select")];
    const withTypes = selects.filter((s) => [...s.options].some((o) => o.value === "threshold"));
    expect(withTypes.length, "the rule's list and a condition's").to.be.greaterThan(1);
    const condition = withTypes[withTypes.length - 1];
    expect([...condition.options].map((o) => o.value)).to.not.include("template");
    expect([...withTypes[0].options].map((o) => o.value), "the control: the rule's own list has it").to.include("template");
  });
});

describe("template rule: the dialog's add picker and rows", () => {
  const root = (el: MaintenanceTaskDialog) => el.shadowRoot!;
  const click = async (el: MaintenanceTaskDialog, target: Element | null | undefined) => {
    if (!target) throw new Error("nothing to click");
    (target as HTMLElement).click();
    await el.updateComplete;
  };
  const timeBased = { id: "t1", name: "Filter", type: "cleaning", warning_days: 7, enabled: true, schedule_type: "time_based", interval_days: 30 } as unknown as MaintenanceTask;
  const triggerChoices = (el: MaintenanceTaskDialog) =>
    [...root(el).querySelectorAll('.add-choice[data-kind="trigger"]')].map((c) => c.getAttribute("data-value"));
  const rowText = (el: MaintenanceTaskDialog) => root(el).querySelector('.rule-row[data-row="trigger"] .rule-sentence')?.textContent?.trim();

  it("an administrator picks it, the row asks for the text and then words it", async () => {
    const { el } = await mountDialog(true);
    await el.openEdit("e", timeBased);
    await el.updateComplete;
    await click(el, root(el).querySelector(".rule-add"));
    expect(triggerChoices(el)).to.include("template");
    await click(el, root(el).querySelector('.add-choice[data-kind="trigger"][data-value="template"]'));
    const f = el as unknown as Record<string, unknown>;
    expect(f._scheduleType).to.equal("sensor_based");
    expect(f._triggerType).to.equal("template");
    expect(f._ruleSel, "its section opens").to.equal("trigger");
    expect(!!field(el), "with the field").to.equal(true);
    expect(rowText(el)).to.equal("Write a template");
    f._triggerTemplate = RULE;
    await el.updateComplete;
    expect(rowText(el)).to.equal(`Template: ${RULE}`);
  });

  it("anyone else is not offered it there", async () => {
    const { el } = await mountDialog(false);
    await el.openEdit("e", timeBased);
    await el.updateComplete;
    await click(el, root(el).querySelector(".rule-add"));
    const choices = triggerChoices(el);
    expect(choices, "the control: the sensor rules are offered").to.include("threshold");
    expect(choices).to.not.include("template");
  });

  it("beside a template rule no sensor rule is offered, and no heading for none", async () => {
    const { el } = await mountDialog(true);
    await el.openEdit("e", stored());
    await el.updateComplete;
    await click(el, root(el).querySelector(".rule-add"));
    expect(triggerChoices(el)).to.deep.equal([]);
    const headings = [...root(el).querySelectorAll(".add-group")].map((h) => h.textContent!.trim());
    expect(headings.length, "the schedules only").to.equal(1);
    expect(root(el).querySelectorAll('.add-choice[data-kind="schedule"]').length).to.be.greaterThan(0);
  });

  it("the row shows no entity the form still holds, and the section offers none of its attributes", async () => {
    const { el } = await mountDialog(true);
    await el.openEdit("e", {
      id: "t1", name: "Refill salt", type: "custom", schedule_type: "sensor_based", warning_days: 7, enabled: true,
      trigger_config: { type: "threshold", entity_id: "sensor.salt", entity_ids: ["sensor.salt", "sensor.salt_2"], trigger_below: 20 },
    } as unknown as MaintenanceTask);
    await el.updateComplete;
    const row = () => root(el).querySelector('.rule-row[data-row="trigger"]')!;
    expect(row().textContent, "the control: a threshold names its sensors").to.contain("sensor.salt");
    await openTaskSection(el, "trigger");
    expect(!!root(el).querySelector(".detail-attribute-select, .detail-attribute-input"), "the control: a threshold offers an attribute").to.equal(true);

    const f = el as unknown as Record<string, unknown>;
    f._triggerType = "template";
    f._triggerTemplate = RULE;
    await el.updateComplete;
    expect(row().textContent).to.not.contain("sensor.salt");
    expect(row().textContent).to.contain("Template:");
    expect(!!root(el).querySelector(".detail-attribute-select, .detail-attribute-input")).to.equal(false);
  });
});

describe("template rule: the editor", () => {
  it("a multi-line field with the hint and the one example", async () => {
    const { el } = await mountDialog(true);
    await newSensorTask(el, "template");
    const f = field(el)!;
    expect(!!f, "the field").to.equal(true);
    await f.updateComplete;
    expect(f.multiline).to.equal(true);
    expect(f.disabled).to.equal(false);
    expect(!!f.shadowRoot!.querySelector("textarea"), "a text area").to.equal(true);
    const help = el.shadowRoot!.querySelector(".template-help")!;
    expect(help.textContent).to.contain("true or false");
    expect(help.querySelector("code")!.textContent).to.equal(TEMPLATE_RULE_EXAMPLE);
    expect(TEMPLATE_RULE_EXAMPLE).to.equal(RULE);
    expect(!!el.shadowRoot!.querySelector(".template-admin-only")).to.equal(false);
    expect(!!el.shadowRoot!.querySelector(".template-error")).to.equal(false);
  });

  it("typing reaches the form", async () => {
    const { el } = await mountDialog(true);
    await newSensorTask(el, "template");
    const f = field(el)!;
    await f.updateComplete;
    const area = f.shadowRoot!.querySelector("textarea")!;
    area.value = "{{ is_state('binary_sensor.filter_alarm', 'on') }}";
    area.dispatchEvent(new Event("input"));
    await el.updateComplete;
    expect((el as unknown as { _triggerTemplate: string })._triggerTemplate).to.equal("{{ is_state('binary_sensor.filter_alarm', 'on') }}");
  });

  it("saves the text as the rule, without an entity the form still holds", async () => {
    const { el, sent } = await mountDialog(true);
    await newSensorTask(el, "template");
    const f = el as unknown as Record<string, unknown>;
    f._triggerEntityId = "sensor.left_over";
    f._triggerEntityIds = ["sensor.left_over"];
    f._triggerAbove = "5";
    f._triggerAttribute = "level";
    f._triggerTemplate = `  ${RULE}\n`;
    await (el as unknown as { _save: () => Promise<void> })._save();
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/create") as unknown as { trigger_config: TriggerConfig; schedule_type: string };
    expect(!!msg, "create sent").to.equal(true);
    expect(msg.schedule_type).to.equal("sensor_based");
    expect(msg.trigger_config).to.deep.equal({ type: "template", value_template: RULE });
  });

  it("carries the choice of how the rule ends", async () => {
    expect(canHoldUntilDone({ type: "template" }), "a level: it can be held until done").to.equal(true);
    const { el, sent } = await mountDialog(true);
    await newSensorTask(el, "template");
    const f = el as unknown as Record<string, unknown>;
    f._triggerTemplate = RULE;
    f._holdUntilDone = true;
    await el.updateComplete;
    const title = el.shadowRoot!.querySelector(".trigger-end");
    expect(!!title, "the three ways a level ends").to.equal(true);
    expect(title!.textContent).to.contain("When the template is false again");
    await (el as unknown as { _save: () => Promise<void> })._save();
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/create") as unknown as { trigger_config: TriggerConfig };
    expect(msg.trigger_config).to.deep.equal({ type: "template", value_template: RULE, trigger_hold_until_done: true });
  });

  it("Save waits for a text", async () => {
    const form = { _name: "Filter", _scheduleType: "sensor_based", _triggerType: "template", _triggerTemplate: "  ", _dueDate: "", _intervalDays: "", _weekdays: [] };
    expect(missingTemplate(form as never)).to.equal(true);
    expect(isIncomplete(form as never)).to.equal(true);
    expect(isIncomplete({ ...form, _triggerTemplate: RULE } as never)).to.equal(false);
    expect(missingTemplate({ ...form, _triggerType: "threshold" } as never), "another type needs none").to.equal(false);

    const { el, sent } = await mountDialog(true);
    await newSensorTask(el, "template");
    await (el as unknown as { _save: () => Promise<void> })._save();
    expect(sent.some((m) => m.type === "maintenance_supporter/task/create"), "nothing sent").to.equal(false);
  });

  it("the type's fields know the text", () => {
    expect(emptyTypeFields().template).to.equal("");
    expect(typeFieldsFromConfig({ type: "template", value_template: RULE } as TriggerConfig).template).to.equal(RULE);
    const config = { type: "template" } as TriggerConfig;
    applyTypeFields(config, { ...emptyTypeFields(), type: "template", template: ` ${RULE} `, above: "5", attribute: "level" });
    expect(config).to.deep.equal({ type: "template", value_template: RULE });
  });
});

describe("template rule: a stored rule", () => {
  it("loads into the field and is sent back as it was", async () => {
    const { el, sent } = await mountDialog(true);
    await el.openEdit("e", stored({ auto_complete_on_recovery: true }));
    await openTaskSection(el, "trigger");
    const f = el as unknown as Record<string, unknown>;
    expect(f._triggerType).to.equal("template");
    expect(f._triggerTemplate).to.equal(RULE);
    expect(field(el)!.value).to.equal(RULE);
    f._name = "Change the HEPA filter";
    await (el as unknown as { _save: () => Promise<void> })._save();
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/update") as unknown as { trigger_config: TriggerConfig; name: string };
    expect(msg.name).to.equal("Change the HEPA filter");
    expect(msg.trigger_config).to.deep.equal({ type: "template", value_template: RULE, auto_complete_on_recovery: true });
  });

  it("anyone but an administrator reads it and cannot change it", async () => {
    const { el, sent } = await mountDialog(false);
    await el.openEdit("e", stored());
    await openTaskSection(el, "trigger");
    const f = field(el)!;
    await f.updateComplete;
    expect(f.value).to.equal(RULE);
    expect(f.disabled).to.equal(true);
    expect(f.shadowRoot!.querySelector("textarea")!.disabled).to.equal(true);
    expect(el.shadowRoot!.querySelector(".template-admin-only")!.textContent).to.contain("Only an administrator");
    expect(!!el.shadowRoot!.querySelector(".template-help"), "no invitation to write one").to.equal(false);
    expect(typeOptions(el), "the select shows what the task has").to.include("template");
    // The rest of the task stays editable, and the text goes back unchanged.
    (el as unknown as Record<string, unknown>)._name = "Filter";
    await (el as unknown as { _save: () => Promise<void> })._save();
    const msg = sent.find((m) => m.type === "maintenance_supporter/task/update") as unknown as { trigger_config: TriggerConfig };
    expect(msg.trigger_config).to.deep.equal({ type: "template", value_template: RULE });
  });

  it("a text taken out of a stored rule is no quiet removal of the rule", async () => {
    const { el, sent } = await mountDialog(true);
    await el.openEdit("e", stored());
    (el as unknown as Record<string, unknown>)._triggerTemplate = "";
    await (el as unknown as { _save: () => Promise<void> })._save();
    expect(sent.some((m) => m.type === "maintenance_supporter/task/update")).to.equal(false);
  });
});

describe("template rule: the server's refusal", () => {
  const refusal = {
    code: "invalid_trigger_config",
    message: "trigger_config.value_template: gives 'on', not true or false",
    translation_domain: "maintenance_supporter",
    translation_key: "template_not_boolean",
    translation_placeholders: { result: "'on'" },
  };

  it("knows a refusal of the text by its key", () => {
    for (const key of ["template_missing", "template_too_long", "template_invalid", "template_not_boolean", "template_admin_only"]) {
      expect(isTemplateRefusal({ translation_key: key }), key).to.equal(true);
      expect(isTemplateRefusal({ error: { translation_key: key } }), `${key}, nested`).to.equal(true);
    }
    expect(isTemplateRefusal({ code: "invalid_trigger_config", message: "entity_id is required" })).to.equal(false);
    expect(isTemplateRefusal({ translation_key: "task_inactive" })).to.equal(false);
    expect(isTemplateRefusal(null)).to.equal(false);
    expect(isTemplateRefusal("template_invalid")).to.equal(false);
  });

  it("stands at the field, with the rule's section open, until the text is edited", async () => {
    const { el } = await mountDialog(true, { "maintenance_supporter/task/update": () => { throw refusal; } });
    await el.openEdit("e", stored());
    const f = el as unknown as Record<string, unknown>;
    f._triggerTemplate = "{{ 'on' }}";
    await openTaskSection(el, null);
    // On a phone Save is a screen below the field: the reason comes into view.
    const scrolled: string[] = [];
    const scroll = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) { scrolled.push(this.className); };
    try {
      await (el as unknown as { _save: () => Promise<void> })._save();
      await el.updateComplete;
      await new Promise((r) => setTimeout(r, 0));
    } finally {
      Element.prototype.scrollIntoView = scroll;
    }
    expect(scrolled, "the reason is brought into view").to.include("template-error");
    expect(f._ruleSel, "the rule's section opens").to.equal("trigger");
    const shown = el.shadowRoot!.querySelector(".template-error");
    expect(!!shown, "the refusal at the field").to.equal(true);
    expect(shown!.getAttribute("role")).to.equal("alert");
    expect(shown!.textContent).to.contain("not true or false");
    expect(f._error, "not a second time on the dialog's error line").to.equal("");
    const fieldEl = field(el)!;
    const between = fieldEl.compareDocumentPosition(shown!) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(!!between, "under the field").to.equal(true);

    await fieldEl.updateComplete;
    const area = fieldEl.shadowRoot!.querySelector("textarea")!;
    area.value = RULE;
    area.dispatchEvent(new Event("input"));
    await el.updateComplete;
    expect(!!el.shadowRoot!.querySelector(".template-error"), "gone with the edit").to.equal(false);
  });

  it("another refusal stays on the dialog's error line", async () => {
    const other = { code: "invalid_trigger_config", message: "trigger_config.trigger_for_minutes is not available for type 'template'" };
    const { el } = await mountDialog(true, { "maintenance_supporter/task/update": () => { throw other; } });
    await el.openEdit("e", stored());
    await (el as unknown as { _save: () => Promise<void> })._save();
    await el.updateComplete;
    const f = el as unknown as Record<string, unknown>;
    expect(f._templateError).to.equal("");
    expect(String(f._error)).to.contain("trigger_for_minutes");
  });

  it("a refusal about a template while the rule is another type is an ordinary error", async () => {
    const { el } = await mountDialog(true, { "maintenance_supporter/task/update": () => { throw refusal; } });
    await el.openEdit("e", {
      id: "t1", name: "Refill salt", type: "custom", schedule_type: "sensor_based", warning_days: 7, enabled: true,
      trigger_config: { type: "threshold", entity_id: "sensor.salt", entity_ids: ["sensor.salt"], trigger_below: 20 },
    } as unknown as MaintenanceTask);
    await (el as unknown as { _save: () => Promise<void> })._save();
    const f = el as unknown as Record<string, unknown>;
    expect(f._templateError).to.equal("");
    expect(String(f._error)).to.contain("not true or false");
  });
});

describe("template rule: the task page", () => {
  function ctx(): SparklineContext {
    return {
      lang: "en",
      hass: { language: "en", states: {} } as unknown as HomeAssistant,
      detailStatsData: new Map<string, StatisticsPoint[]>(),
      hasStatsService: true,
      isCounterEntity: () => false,
      rangeDays: 30,
      setRangeDays: () => undefined,
      hideOutliers: false,
      setHideOutliers: () => undefined,
    };
  }

  function mount(more: Record<string, unknown>, text = RULE): HTMLElement {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const task = { id: "t1", name: "Change the filter", history: [], trigger_active: false, trigger_config: { type: "template", value_template: text }, ...more } as unknown as MaintenanceTask;
    render(renderTriggerSection(task, ctx()), host);
    return host;
  }

  it("shows the text as written and the template's answer", () => {
    const many = "{% set hours = states('sensor.filter_hours') | float(0) %}\n{{ hours > 500 }}";
    const host = mount({ trigger_active: true, trigger_current_value: 1 }, many);
    const card = host.querySelector(".template-rule")!;
    expect(!!card, "the rule's card").to.equal(true);
    const text = card.querySelector("pre.template-rule-text")!;
    expect(text.textContent, "line breaks kept").to.equal(many);
    expect(card.querySelector(".sensor-rule-sub")!.textContent).to.equal("Template");
    expect(card.querySelector(".template-rule-verdict")!.textContent).to.equal("The template is true");
    expect(card.querySelector(".status-badge")!.classList.contains("triggered")).to.equal(true);
    expect(!!card.querySelector(".template-rule-problem")).to.equal(false);
    host.remove();
  });

  it("says false, and that there is no answer yet", () => {
    let host = mount({ trigger_current_value: 0 });
    expect(host.querySelector(".template-rule-verdict")!.textContent).to.equal("The template is false");
    expect(host.querySelector(".status-badge")!.classList.contains("ok")).to.equal(true);
    host.remove();
    host = mount({ trigger_current_value: null });
    expect(host.querySelector(".template-rule-verdict")!.textContent).to.equal("The template has given no answer yet");
    host.remove();
  });

  it("without an answer, the reason stands where the answer would", () => {
    const host = mount({ trigger_active: true, trigger_current_value: 1, trigger_problem: "UndefinedError: 'flag_typo' is undefined ($&)" });
    const problem = host.querySelector(".template-rule-problem")!;
    expect(problem.textContent).to.equal("No answer: UndefinedError: 'flag_typo' is undefined ($&)");
    expect(!!host.querySelector(".template-rule-verdict"), "the last answer is not shown as the current one").to.equal(false);
    expect(host.querySelector(".status-badge")!.classList.contains("triggered"), "the rule keeps its state").to.equal(true);
    host.remove();
  });

  it("has no sensor row, no chart and no way into a history", () => {
    const host = mount({ trigger_current_value: 1 });
    expect(host.querySelectorAll(".sensor-rows, .sensor-row, .sensor-rule-foot, .sensor-rule-more, svg").length).to.equal(0);
    host.remove();
  });

  it("the rows and the editor's summary word it as a template", () => {
    const worded = conditionText({ type: "template", value_template: `  ${RULE}\n` } as TriggerConfig, "", "en");
    expect(worded.startsWith("Template: {{ states(")).to.equal(true);
    const long = conditionText({ type: "template", value_template: `{{ ${"x".repeat(200)} }}` } as TriggerConfig, "", "en");
    expect(long.length, "a long text is cut").to.be.lessThan(80);
    expect(isStateRule({ trigger_config: { type: "template" as const } }), "true and false are no reading of a sensor").to.equal(true);
  });
});
