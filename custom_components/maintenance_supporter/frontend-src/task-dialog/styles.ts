/** Styles of the task dialog's own fields and sections (the rule rows and
 *  the sidebar are components/task-rules-styles.ts). */

import { css } from "lit";

export const taskDialogStyles = css`
  /* #129: entity/state pickers in the trigger form (ha-form + selector) */
  .entity-picker-form,
  .state-picker-form {
    display: block;
    margin: 8px 0;
  }
  /* #252: one block per kind of notification. */
  .notify-text {
    margin: 12px 0;
  }
  .notify-text-kind {
    font-weight: 500;
    margin-bottom: 4px;
  }
  /* D#229: one option per line — three sentences flowed into each other. */
  .trigger-end,
  .mirror-todo-choice {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 8px 0;
  }
  .trigger-end-option,
  .mirror-todo-option {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  /* v1.3.0: completion-action sections (.adaptive-section shares the shell
     but keeps its own class — tests count .ca-section elements) */
  .ca-section,
  .adaptive-section,
  .phases-section,
  .details-section {
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    padding: 8px 12px;
    margin-top: 8px;
  }
  .ca-section > summary,
  .adaptive-section > summary,
  .phases-section > summary,
  .details-section > summary {
    cursor: pointer;
    font-weight: 500;
  }
  .phases-section,
  .details-section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .adaptive-section ms-textfield {
    width: 100%;
    margin-top: 8px;
    display: block;
  }
  .adaptive-section label {
    display: block;
    margin-top: 8px;
  }
  .ca-section ms-textfield,
  .ca-section ha-entity-picker,
  .ca-section ha-service-picker,
  .ca-section ha-form,
  .ca-section .qc-feedback {
    width: 100%;
    margin-top: 8px;
    display: block;
  }
  .ca-section .qc-feedback {
    padding: 8px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
  }
  .ca-test-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
  }
  .ca-test-ok { color: var(--success-color, #4caf50); font-size: 13px; }
  .ca-test-error { color: var(--error-color, #f44336); font-size: 13px; font-weight: 500; }
  .ca-test-error-block { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
  .ca-test-error-detail {
    font-size: 12px;
    color: var(--secondary-text-color);
    background: rgba(244, 67, 54, 0.08);
    padding: 6px 8px; border-radius: 4px;
    line-height: 1.4;
    word-break: break-word;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 350px;
    max-height: 70vh;
    overflow-y: auto;
  }
  /* A phone, and a phone held sideways: 70 % of 390 px plus the title and
     the buttons was taller than the screen, so Save sat below its edge
     with nothing to scroll (2026-10-31). The dialog scrolls as a whole. */
  @media (max-width: 600px), (max-height: 500px) {
    .content {
      min-width: 0;
      max-height: none;
    }
  }
  .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 16px;
  }
  /* #233: what a one-tap completion cannot answer */
  .quick-complete-note {
    color: var(--warning-color, #ff9800);
  }
  /* #232: a responsible person outranks the people it is shared with */
  .shared-responsible-wins {
    color: var(--warning-color, #ff9800);
  }
  ms-textfield {
    display: block;
  }
  .checklist-textarea {
    width: 100%;
    min-height: 88px;
    padding: 8px;
    font-family: inherit;
    font-size: 14px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
    resize: vertical;
    box-sizing: border-box;
  }
  .consumes-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 2px 0;
  }
  .phase-def {
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    padding: 8px;
    margin: 6px 0;
  }
  .phase-def-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .phase-def-head ms-textfield {
    flex: 1;
    min-width: 0;
  }
  .phase-part {
    max-width: 160px;
    padding: 6px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  .phase-qty {
    width: 64px;
    padding: 6px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  /* On a phone the name gets its own line: beside a part and its
   * quantity it was squeezed to nothing (audit 2026-10-17). */
  @media (max-width: 600px) {
    .phase-def-head {
      flex-wrap: wrap;
    }
    .phase-def-head ms-textfield {
      flex-basis: 100%;
    }
    .phase-part {
      flex: 1 1 0;
      min-width: 0;
      max-width: none;
    }
  }
  .phase-checklist {
    min-height: 56px;
    margin-top: 6px;
  }
  .phase-req-toggle {
    margin-top: 6px;
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .phase-req-fields {
    margin: 2px 0 0 22px;
    font-size: 13px;
  }
  .phase-remove {
    display: inline-flex;
    --ha-icon-button-size: 36px;
    --mdc-icon-button-size: 36px;
    color: var(--secondary-text-color);
  }
  /* #161 phase 2: reading slots — name wide, unit narrow, trash. */
  .readings-editor { margin-top: 14px; }
  .reading-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0;
  }
  .reading-row .reading-name { flex: 2; min-width: 0; }
  .reading-row .reading-unit { flex: 1; min-width: 0; max-width: 140px; }
  .reading-dup { color: var(--warning-color, #ff9800); margin-top: 6px; }
  .phase-seq-label {
    font-size: 12px;
    color: var(--secondary-text-color);
    margin-top: 8px;
  }
  .phase-seq {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 4px 0;
  }
  .phase-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 12px;
    background: var(--secondary-background-color);
    font-size: 13px;
  }
  .phase-chip-x {
    border: none;
    background: none;
    color: var(--secondary-text-color);
    cursor: pointer;
    padding: 0 2px;
    font-size: 12px;
  }
  .phase-seq-add {
    padding: 4px 8px;
    border: 1px dashed var(--divider-color);
    border-radius: 12px;
    background: transparent;
    color: var(--secondary-text-color);
    font-size: 13px;
  }
  .consumes-check {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1;
  }
  .consumes-qty {
    width: 64px;
    padding: 4px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  /* #111: other objects' pools sit behind a disclosure so the object's OWN
     parts stay the primary list; each group is headed by the owning object's
     name, so which pool a checkbox means is never a guess. */
  .shared-pools {
    margin-top: 6px;
  }
  .shared-pools > summary {
    cursor: pointer;
    padding: 2px 0;
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .shared-pool-owner {
    margin-top: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--secondary-text-color);
  }
  .qc-cost { display: flex; flex-direction: column; gap: 4px; margin: 8px 0; }
  .qc-cost-label { font-size: 12px; color: var(--secondary-text-color); }
  .baseline-effective {
    margin-top: 2px;
    font-weight: 500;
    color: var(--primary-text-color);
  }
  /* Live computed trigger hint — reads the bound sensor and explains what
     happens next. Info-accented so it reads as guidance, not an error. */
  .trigger-live-hint {
    font-size: 12px;
    color: var(--secondary-text-color);
    border-left: 3px solid var(--info-color, #2196f3);
    background: rgba(33, 150, 243, 0.08);
    border-radius: 0 6px 6px 0;
    padding: 6px 10px;
    margin: 4px 0;
  }
  .trigger-live-hint.warn {
    color: var(--primary-text-color);
    border-left-color: var(--warning-color, #ff9800);
    background: rgba(255, 152, 0, 0.1);
  }
  .field-help a,
  .link-button {
    background: none;
    border: 0;
    padding: 0;
    color: var(--primary-color);
    cursor: pointer;
    font: inherit;
    text-decoration: underline;
  }
  .field-help a:hover,
  .link-button:hover {
    text-decoration: none;
  }
  /* Smaller refresh icon-button when shown next to the dropdown. */
  .select-row .link-button {
    margin-left: 8px;
    text-decoration: none;
    font-size: 16px;
  }
  .select-row .link-button:hover {
    color: var(--primary-color);
    opacity: 0.7;
  }
  .assignee-pool {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    margin-top: 4px;
  }
  .schedule-time-toggle {
    display: flex;
    margin: 8px 0 4px;
  }
  .weekday-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .weekday-chip {
    padding: 6px 12px;
    border: 1px solid var(--divider-color);
    border-radius: 16px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font-size: 13px;
    cursor: pointer;
  }
  .weekday-chip.selected {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    border-color: var(--primary-color, #03a9f4);
  }
  .weekday-chip:disabled {
    opacity: 0.45;
    cursor: default;
  }
  /* D#284: per person the name, below it the week on one line (the
     rule panel is narrow: beside the name the chips wrapped). */
  .weekday-rotation-row {
    display: grid;
    gap: 4px;
    margin: 8px 0;
  }
  .weekday-rotation-name {
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .weekday-rotation-row .weekday-chips { gap: 4px; }
  .weekday-rotation-row .weekday-chip { padding: 6px 8px; min-width: 42px; }
  .season-chip {
    padding: 6px 10px;
    border: 1px solid var(--divider-color);
    border-radius: 16px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font-size: 13px;
    cursor: pointer;
  }
  .season-chip.selected {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    border-color: var(--primary-color, #03a9f4);
  }
  /* A template rule: its text in a fixed-width face (the field's textarea
     inherits it), the example to copy, the server's refusal at the field. */
  .template-field { font-family: var(--code-font-family, monospace); }
  .template-help code { font-family: var(--code-font-family, monospace); overflow-wrap: anywhere; user-select: all; }
  .template-error { color: var(--error-color, #f44336); font-size: 13px; overflow-wrap: anywhere; }
  .error.warning { color: var(--warning-color, #ff9800); }
  .error {
    color: var(--error-color, #f44336);
    font-size: 13px;
  }
  .required-completion {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
  }
`;
