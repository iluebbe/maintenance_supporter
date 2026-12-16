/** The settings page's stylesheet (components/settings-view.ts): one shadow
 *  root, so one sheet for all of its sections. */

import { css } from "lit";
import { personStyles } from "../styles";
import { weekdayChipStyles } from "../helpers/weekday-chips";

export const settingsViewStyles = [personStyles, weekdayChipStyles, css`
    .import-warnings ul {
      margin: 4px 0 0;
      padding-inline-start: 20px;
    }
    .import-notice {
      margin-top: 8px; padding: 8px 12px; border-radius: 8px;
      background: rgba(255, 152, 0, 0.1);
      border: 1px solid rgba(255, 152, 0, 0.35);
      font-size: 13.5px; line-height: 1.45;
      /* object names come from the file: a long one must not widen the page */
      overflow-wrap: anywhere;
    }
    /* What a check found is information, not a warning. */
    .import-notice.import-checked {
      background: rgba(3, 169, 244, 0.08);
      border-color: rgba(3, 169, 244, 0.25);
    }
    .bn-note {
      display: flex; align-items: flex-start; gap: 10px;
      margin: 6px 0 10px; padding: 10px 12px; border-radius: 8px;
      background: rgba(3, 169, 244, 0.08);
      border: 1px solid rgba(3, 169, 244, 0.25);
      font-size: 13.5px; line-height: 1.45;
    }
    .bn-note ha-icon { --mdc-icon-size: 20px; flex: none; color: var(--primary-color); margin-top: 1px; }
    .bn-note.warn { background: rgba(255, 167, 38, 0.08); border-color: rgba(255, 167, 38, 0.35); }
    .bn-note.warn ha-icon { color: var(--warning-color, #ffa726); }
    .bn-link { color: var(--primary-color); text-decoration: none; }
    .bn-link:hover { text-decoration: underline; }
    .bn-more, .bn-sub { color: var(--secondary-text-color); }
    .bn-sub { display: block; font-size: 12.5px; margin-top: 2px; }

    :host { display: block; }

    .settings-loading {
      text-align: center;
      padding: 32px;
      color: var(--secondary-text-color);
    }
    /* The first read failed: the reason's line and the button to ask again. */
    .settings-load-failed { text-align: center; }
    .settings-load-error {
      margin: 0 0 12px;
      color: var(--error-color, #f44336);
    }

    .settings-section {
      margin-bottom: 24px;
      padding: 16px;
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      border: 1px solid var(--divider-color, #e0e0e0);
    }
    .settings-section h3 {
      margin: 0 0 4px 0;
      font-size: 16px;
    }
    .home-climate-value { font-size: 14px; color: var(--secondary-text-color); text-align: right; }
    .home-traits { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .home-trait {
      font-size: 12px; padding: 3px 8px; border-radius: 12px;
      background: var(--secondary-background-color); color: var(--primary-text-color);
    }
    .section-desc {
      font-size: 13px;
      color: var(--secondary-text-color);
      margin: 0 0 16px 0;
    }

    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      gap: 12px;
    }
    /* One grid for all people, the rows' cells its items: as a line of its
       own each row put its second column where its name ended, so a long
       name pushed it out of line. Same for .member-list. */
    .notify-per-person {
      display: grid;
      grid-template-columns: fit-content(45%) minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
    }
    .notify-per-person > .setting-label { grid-column: 1 / -1; }
    .notify-person-row { display: contents; }
    .notify-person-name {
      grid-column: 1;
      font-weight: 500;
      min-width: 120px;
      overflow-wrap: anywhere;
    }
    .notify-person-target {
      font-size: 0.9em;
      word-break: break-word;
      color: var(--secondary-text-color, #727272);
    }
    .notify-person-target.muted {
      font-style: italic;
    }
    @media (max-width: 480px) {
      .notify-person-row {
        display: grid;
        grid-column: 1 / -1;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 12px;
        padding: 2px 0;
      }
      .notify-person-target { grid-column: 1; }
      .notify-person-row > button { grid-area: 1 / 2 / span 2; }
    }
    /* #169 follow-up: member avatar editor */
    .member-avatars { container-type: inline-size; }
    .member-list {
      display: grid;
      grid-template-columns: auto fit-content(18em) auto auto auto;
      /* As high as the reset button, which only some rows have. */
      grid-auto-rows: minmax(34px, auto);
      justify-content: start;
      align-items: center;
      gap: 2px 10px;
    }
    .member-avatar-row { display: contents; }
    .member-avatar-row > .person-avatar { grid-column: 1; }
    .member-avatar-name { font-weight: 500; min-width: 120px; overflow-wrap: anywhere; }
    /* Too narrow for one line each: the colours below the name. */
    @container (max-width: 620px) {
      .member-list { grid-template-columns: auto minmax(0, 1fr) auto; grid-auto-rows: auto; justify-content: stretch; row-gap: 6px; }
      .member-avatar-name { min-width: 0; }
      .member-palette, .member-reset { grid-column: 2 / -1; justify-self: start; }
      .member-avatar-row:not(:last-child) > :last-child { margin-bottom: 8px; }
    }
    .member-initials {
      width: 4.5em; padding: 4px 6px; text-align: center; text-transform: uppercase;
      border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ha-border-radius-md, 8px);
      background: var(--card-background-color); color: var(--primary-text-color); font: inherit;
    }
    .member-palette { display: inline-flex; gap: 4px; flex-wrap: wrap; }
    .member-swatch {
      width: 20px; height: 20px; border-radius: 50%; border: 2px solid transparent; padding: 0;
      background: var(--person-color); cursor: pointer;
    }
    .member-swatch.selected { border-color: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color) inset; }
    .member-reset { --ha-button-font-size: 12px; }
    /* v2.27: template gallery clustered by category */
    .tpl-group { margin-top: 14px; }
    .tpl-group-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 0 6px;
      border-bottom: 2px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      font-weight: 600;
    }
    .tpl-group-head ha-icon { --mdc-icon-size: 18px; color: var(--primary-color); }
    .tpl-group-head .tpl-chevron { color: var(--secondary-text-color); }
    .tpl-group-head:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .tpl-group-name { flex: 1; }
    .tpl-group-count {
      font-size: 12px;
      color: var(--secondary-text-color);
      font-weight: 400;
    }
    .tpl-row { padding-left: 26px; }
    .setting-row:last-child { border-bottom: none; }
    .setting-row.sub-row {
      padding-left: 16px;
    }
    /* A choice with long options (D#298): on a phone it goes under its
       label instead of squeezing the label into a narrow column. */
    .setting-row.wide-choice { flex-wrap: wrap; }
    /* D#277: the weekend's quiet hours sit one step further in. */
    .setting-row.sub-row.quiet-weekend-row,
    .setting-hint.sub-hint { padding-left: 32px; }

    .setting-label { font-size: 14px; display: block; }
    .setting-desc { font-size: 12px; color: var(--secondary-text-color); display: block; }
    /* #216 consistency pass: used two dozen times and styled nowhere, so every hint
       read like the setting it explains (14 px, text colour). The help-text
       and field-label styles of the dialogs. */
    .setting-hint,
    .hint { font-size: 12px; line-height: 1.4; color: var(--secondary-text-color); margin: 4px 0 8px; }
    .filter-label { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }

    .setting-row input[type="checkbox"] {
      width: 18px; height: 18px; flex-shrink: 0;
    }
    .setting-row ms-date-field {
      flex: 0 0 auto;
      max-width: 60%;
    }
    .setting-row input[type="number"],
    .setting-row input[type="text"],
    .setting-row input[type="url"] {
      width: 120px;
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      flex-shrink: 0;
    }
    .setting-row input[type="number"] {
      text-align: right;
    }
    /* A shop search template is a URL: room for it, not a number's 120 px. */
    .setting-row input.part-search-url {
      width: auto;
      flex: 1 1 200px;
      min-width: 0;
    }
    .setting-row select,
    .qr-filter-group select {
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      /* May shrink: a select is as wide as its longest option, and German
         "Buttons (auf dem Handy nur Symbole)" pushed the row 75 px past a
         360 px screen (overflow sweep 2026-09-27). */
      flex: 0 1 auto;
      min-width: 0;
      max-width: 60%;
    }
    /* Home Assistant's dropdown is as wide as its longest option too, and
       took none of the limits above: "Buttons (auf dem Handy nur Symbole)"
       stood 45 px past a 390 px screen (size sweep 2026-12-10). A choice
       that goes under its label (.wide-choice) may take the whole row. */
    .setting-row ms-ha-select,
    .qr-filter-group ms-ha-select {
      flex: 0 1 auto;
      min-width: 0;
      max-width: 60%;
    }
    .setting-row.wide-choice select,
    .setting-row.wide-choice ms-ha-select { max-width: 100%; }
    /* The narrowest phones (320 px): a long word in the label beside a
       button or a number field ("Referenznummern verdichten") stood past
       the row. What does not fit goes under its label. */
    @media (max-width: 343px) {
      .setting-row { flex-wrap: wrap; }
      .setting-row select, .setting-row ms-ha-select { max-width: 100%; }
    }

    .settings-actions {
      display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;
    }
    /* Heading, hint and buttons stacked — as a row the hint landed between
       the heading and the buttons, reading like a caption for neither. */
    .docs-archive-block {
      flex-direction: column;
      align-items: flex-start;
    }
    .history-csv-block {
      align-items: flex-end;
    }
    .history-csv-date {
      min-width: 160px;
    }
    .docs-archive-block h4, .docs-archive-block .section-desc { margin: 0; }
    /* The buttons outside an action row (and the .ha-button / .btn ones,
       a class nothing styled) showed the browser's grey default. */
    .settings-section button:not([class]),
    .settings-section button[class=""],
    .settings-section button.ha-button,
    .settings-section button.btn,
    .settings-section button.vac-end-now,
    .settings-section button.vac-notify-on,
    .settings-actions button {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      cursor: pointer;
      font-size: 14px;
    }
    .settings-section button:not([class]):hover,
    .settings-section button[class=""]:hover,
    .settings-section button.ha-button:hover,
    .settings-section button.btn:hover,
    .settings-actions button:hover {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .settings-section button:not([class])[disabled],
    .settings-section button.btn[disabled],
    .settings-actions button[disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .export-history-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
    }
    .export-history-toggle input { width: 16px; height: 16px; }

    .import-section { margin-top: 16px; }

    .setting-row-block { flex-direction: column; align-items: stretch; gap: 6px; }
    /* D#162 follow-up: battery lifetime table */
    .bl-title { margin: 16px 0 8px; font-size: 14px; }
    .bl-table { display: flex; flex-direction: column; gap: 4px; margin: 8px 0 12px; }
    .bl-row { display: grid; grid-template-columns: minmax(0, 1fr) 72px max-content minmax(0, 1.4fr) max-content; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--divider-color); }
    .bl-type { font-weight: 500; }
    .bl-fleet { font-size: 11px; color: var(--secondary-text-color); font-weight: 400; margin-left: 4px; }
    /* As wide as its column, border and padding included: at a fixed 72 px
       plus padding the field was 86 px in a 64 px column on a phone and
       covered the first letter of the unit beside it. */
    .bl-months { width: 100%; min-width: 0; box-sizing: border-box; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; }
    .bl-unit, .bl-source { font-size: 12px; color: var(--secondary-text-color); }
    .bl-override .bl-source { color: var(--primary-color); }
    .bl-learned { grid-column: 1 / -1; font-size: 12px; color: var(--secondary-text-color); }
    .bl-reset { background: none; border: 1px solid var(--divider-color); border-radius: 12px; padding: 2px 10px; font-size: 12px; color: var(--primary-text-color); cursor: pointer; }
    .bl-more > summary { cursor: pointer; font-size: 12px; color: var(--secondary-text-color); padding: 4px 0; }
    @media (max-width: 640px) {
      .bl-row { grid-template-columns: minmax(0, 1fr) 64px max-content; }
      .bl-source { grid-column: 1 / 3; }
      .bl-reset { grid-column: 3; justify-self: end; }
    }
    .notify-extra { min-height: 72px; font-family: var(--code-font-family, monospace); font-size: 12.5px; }
    .import-area {
      width: 100%;
      min-height: 120px;
      padding: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 8px;
      font-family: monospace;
      font-size: 12px;
      resize: vertical;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      box-sizing: border-box;
    }

    /* ─── Vacation mode section (v1.2.0) ─── */

    .vacation-section h3 {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vac-badge {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: var(--ha-border-radius-lg, 12px);
    }
    .vac-badge.active {
      background: var(--success-color, #4caf50);
      color: #fff;
    }
    .vac-badge.stale {
      background: var(--warning-color, #ff9800);
      color: #fff;
    }
    .vac-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      margin: 8px 0 12px;
    }
    .vac-grid {
      display: grid;
      /* The date fields carry a typing toggle and a clear button (2 × 36px)
         next to the picker — 160px left the date itself cut to "11/1". */
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 12px;
      margin-bottom: 12px;
    }
    .vac-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vac-field input {
      padding: 6px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .vac-exempt-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 10px;
      margin: 12px 0;
    }
    .vac-exempt-panel summary {
      cursor: pointer;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .section-badge {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      padding: 1px 8px;
      border-radius: var(--ha-border-radius-lg, 12px);
    }
    .vac-task-list {
      max-height: 280px;
      overflow-y: auto;
      margin-top: 8px;
    }
    .vac-task-group {
      margin: 8px 0;
    }
    .vac-task-group-name {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      padding: 4px 0;
    }
    .vac-task-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 8px;
      cursor: pointer;
      border-radius: 4px;
    }
    .vac-task-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .vac-preview-toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 12px 0 8px;
    }
    .vac-preview-count {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .vac-preview-group {
      font-size: 13px;
      font-weight: 500;
      color: var(--secondary-text-color);
      margin: 12px 0 6px;
    }
    .vac-preview-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vac-preview-row {
      display: flex;
      gap: 12px;
      padding: 10px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.08));
      border-radius: var(--ha-border-radius-md, 8px);
      border-left: 3px solid var(--warning-color, #ff9800);
    }
    .vac-preview-row.exempt {
      border-left-color: var(--success-color, #4caf50);
    }
    .vac-preview-info { flex: 1; }
    .vac-preview-name { font-size: 14px; }
    .vac-preview-kind {
      font-size: 11px;
      color: var(--secondary-text-color);
      margin-left: 6px;
    }
    .vac-preview-events {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 2px;
    }
    .vac-preview-actions {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .vac-preview-actions button {
      font-size: 12px;
      padding: 4px 10px;
    }
    /* On a phone the buttons took the row's width and left the name a
       column of a few letters: the name gets its own line. */
    @media (max-width: 640px) {
      .vac-preview-row {
        flex-direction: column;
        gap: 8px;
      }
    }
    .vac-notify-on { background: var(--success-color, #4caf50) !important; color: #fff; }
    .vac-end-now {
      margin-top: 12px;
      background: var(--error-color, #f44336);
      color: #fff;
    }

    /* ─── Print QR codes section (v1.1.0) ─── */

    .qr-filter-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 12px;
      margin-top: 8px;
    }
    .qr-filter-panel > summary {
      cursor: pointer;
      font-weight: 500;
    }
    .qr-filter-group {
      margin-top: 12px;
    }
    .qr-filter-label {
      font-size: 11px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      margin-bottom: 4px;
    }
    .qr-object-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 4px 12px;
      max-height: 240px;
      overflow-y: auto;
    }
    .qr-object-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      cursor: pointer;
      border-radius: 4px;
    }
    .qr-object-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .qr-object-row > span:nth-of-type(1) { flex: 1; }
    .qr-task-count {
      color: var(--secondary-text-color);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .qr-action-chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .qr-action-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border-radius: 14px;
      border: 1px solid var(--divider-color);
      cursor: pointer;
      user-select: none;
    }
    .qr-action-chip.disabled {
      opacity: 0.5;
      cursor: default;
    }
    .qr-action-chip.active {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      border-color: transparent;
    }
    .qr-action-chip input { accent-color: currentColor; }

    .qr-filter-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .qr-estimate { font-size: 13px; }
    .qr-estimate.error { color: var(--error-color, #f44336); }

    .qr-results-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 16px;
      padding: 8px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.1));
      border-radius: var(--ha-border-radius-md, 8px);
    }

    .qr-print-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 16px;
    }
    .qr-print-cell {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      background: #fff;
      color: #000;
    }
    .qr-print-cell .qr-svg {
      width: 100%;
      max-width: 160px;
    }
    .qr-print-cell .qr-svg svg { width: 100%; height: auto; display: block; }
    .qr-label {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.3;
    }
    .qr-label-obj { font-weight: 600; }
    .qr-label-task { color: #444; }
    .qr-label-action {
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-size: 10px;
      color: #777;
    }

    /* ─── Print stylesheet ─── */
    @media print {
      /* Strip everything except the QR grid itself */
      :host { color: #000; background: #fff; }
      .qr-print-section h3,
      .qr-print-section .section-desc,
      .qr-filter-panel,
      .qr-results-toolbar,
      .settings-section:not(.qr-print-section) {
        display: none !important;
      }
      .qr-print-section { padding: 0; margin: 0; }
      .qr-print-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 12mm 8mm;
        margin: 0;
      }
      .qr-print-cell {
        border: none;
        padding: 0;
        page-break-inside: avoid;
      }
      .qr-print-cell .qr-svg { max-width: 48mm; }
      .qr-label { font-size: 9pt; }
    }
`];
