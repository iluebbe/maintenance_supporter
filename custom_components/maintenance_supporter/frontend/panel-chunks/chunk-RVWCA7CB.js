/*! maintenance_supporter frontend 2.129.0 */
import{a as x}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-EGEFKVEB.js";import{a as b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5LW4NRBT.js";import{b as a,c as s}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZPNZSBDO.js";import{a as i,b as l,ca as f,e as r,h as n,k as u,q as h}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ACFZMBQ7.js";var v=l`
  button.part-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: inherit;
    font-size: var(--part-pill-font-size, 12px);
    font-weight: 400;
    padding: 2px var(--part-pill-pad, 10px);
    /* a host makes them taller where a finger has to hit them */
    min-height: var(--part-pill-height, 28px);
    border-radius: 999px;
    border: 1px solid var(--divider-color, #ccc);
    background: transparent;
    color: var(--secondary-text-color);
    cursor: pointer;
    white-space: nowrap;
  }
  button.part-pill:hover {
    border-color: var(--primary-color);
    color: var(--primary-color);
  }
  button.part-pill ha-icon {
    --mdc-icon-size: 16px;
  }
  /* the pill whose form a host shows below its row */
  :host([current]) button.part-pill {
    border-color: var(--primary-color);
    color: var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 10%, transparent);
  }
`,g=l`
  .part-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    max-width: 560px;
    margin: 6px 0 4px;
    padding: 12px;
    border: 1px solid var(--divider-color);
    border-radius: 10px;
    background: var(--card-background-color, #fff);
    font-size: 14px;
    font-weight: 400;
    text-align: start;
  }
  .part-form .grid {
    display: grid;
    gap: 8px 10px;
    align-items: end;
  }
  .part-form .f {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 4px;
    min-width: 0;
  }
  .part-form .f > span {
    font-size: 12px;
    line-height: 1.3;
    color: var(--secondary-text-color);
  }
  .part-form input {
    box-sizing: border-box;
    width: 100%;
    height: 36px;
    padding: 0 10px;
    font: inherit;
    font-size: 14px;
    border: 1px solid var(--divider-color);
    border-radius: 6px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
  }
  .part-form input:focus {
    outline: 2px solid var(--primary-color);
    outline-offset: -1px;
  }
  .part-form input.invalid {
    border-color: var(--error-color, #f44336);
  }
  /* what the form leaves out until asked for: the day, an expiry date, a note */
  .part-form .more {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  .part-form .add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
    color: var(--primary-color);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }
  .part-form .add ha-icon {
    --mdc-icon-size: 16px;
  }
  .part-form .note,
  .part-form .adds,
  .part-form .unit {
    font-size: 12px;
    line-height: 1.4;
    color: var(--secondary-text-color);
  }
  /* what the booking does on the left, the two buttons on the right; the
     buttons keep the right edge when the line wraps */
  .part-form .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
  }
  .part-form .actions {
    display: flex;
    gap: 8px;
    margin-inline-start: auto;
  }
  /* Home Assistant's buttons, as high as the fields beside them */
  .part-form .actions ha-button {
    --ha-button-height: 36px;
  }
  .part-form .actions ha-icon {
    --mdc-icon-size: 18px;
    margin-inline-end: 4px;
  }
`;var e=class extends u{constructor(){super();this.lang="en";this.label="";this.value="1";this.unit="";this.max=null;this.dateLabel="";this.confirmLabel="";this.confirmIcon="mdi:check";this.danger=!1;this.hint="";this.check=t=>t>0;this.busy=!1;this.error="";this.bare=!1;this._qty="";this._date="";this._invalid=!1;this.addEventListener("click",t=>t.stopPropagation())}firstUpdated(){this._qty=this.value;let t=this.shadowRoot?.querySelector("input.qty");t&&(t.value=this.value,t.select())}focus(){this.shadowRoot?.querySelector("input.qty")?.focus()}_amount(){let t=this._qty.trim()===""?NaN:Number(this._qty);return!Number.isFinite(t)||!this.check(t)||this.max!==null&&t>this.max?null:t}_commit(){if(this.busy)return;let t=this._amount();this._invalid=t===null,t!==null&&(x(this.shadowRoot)||this.dispatchEvent(new CustomEvent("quick-commit",{detail:{amount:t,date:this._date},bubbles:!0,composed:!0})))}_cancel(){this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_keys(t){t.target?.tagName==="INPUT"&&(t.key==="Enter"?this._commit():t.key==="Escape"&&this._cancel())}render(){let t=this.lang,p=this._amount(),d=r`
      <label class="f amount">
        <span>${this.label}</span>
        <span class="amount-line">
          <input
            class="qty ${this._invalid?"invalid":""}"
            type="number"
            step="any"
            inputmode="decimal"
            max=${this.max??n}
            @input=${o=>{this._qty=o.target.value,this._invalid=!1}}
          />
          ${this.unit?r`<span class="unit">${f(this.unit,t)}</span>`:n}
        </span>
      </label>`,c=r`
      <span class="actions">
        <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${()=>this._cancel()}>${h("cancel",t)}</ha-button>
        <ha-button size="small" appearance="accent" variant=${this.danger?"danger":"brand"} class="part-pill confirm" .disabled=${this.busy} @click=${()=>this._commit()}>
          <ha-icon icon=${this.confirmIcon}></ha-icon>${this.confirmLabel}
        </ha-button>
      </span>`,m=r`
      ${this.preview&&p!==null?r`<div class="note preview">${this.preview(p)}</div>`:n}
      ${this.hint?r`<div class="note hint">${this.hint}</div>`:n}
      ${this.error?b("error",this.error):n}`;return r`
      <div class="part-form quick-form ${this.dateLabel?"dated":"plain"}" @keydown=${o=>this._keys(o)}>
        ${this.dateLabel?r`<div class="grid fields">
                ${d}
                <div class="f date">
                  <span>${this.dateLabel}</span>
                  <ms-date-field compact clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                    @value-changed=${o=>this._date=o.detail.value||""}></ms-date-field>
                </div>
              </div>
              ${m}
              <div class="foot"><span></span>${c}</div>`:r`<div class="foot">${d}${c}</div>
              ${m}`}
      </div>
    `}};e.styles=[v,g,l`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }
    /* an amount and two buttons on one line, no further apart than a glance */
    .quick-form.plain {
      max-width: 380px;
    }
    .quick-form.plain .foot {
      align-items: flex-end;
    }
    .quick-form.dated {
      max-width: 460px;
    }
    /* the amount keeps its width, the date takes the rest */
    .grid.fields {
      grid-template-columns: minmax(96px, 1fr) minmax(150px, 2fr);
    }
    .amount-line {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .quick-form.plain .amount-line input {
      width: 96px;
    }
    .preview {
      font-variant-numeric: tabular-nums;
    }
    :host([bare]) .part-form.quick-form {
      max-width: none;
      margin: 0;
      padding: 0;
      border: none;
      background: none;
    }
  `],i([a({attribute:!1})],e.prototype,"hass",2),i([a()],e.prototype,"lang",2),i([a()],e.prototype,"label",2),i([a()],e.prototype,"value",2),i([a()],e.prototype,"unit",2),i([a({attribute:!1})],e.prototype,"max",2),i([a({attribute:"date-label"})],e.prototype,"dateLabel",2),i([a({attribute:"confirm-label"})],e.prototype,"confirmLabel",2),i([a({attribute:"confirm-icon"})],e.prototype,"confirmIcon",2),i([a({type:Boolean})],e.prototype,"danger",2),i([a()],e.prototype,"hint",2),i([a({attribute:!1})],e.prototype,"check",2),i([a({attribute:!1})],e.prototype,"preview",2),i([a({type:Boolean})],e.prototype,"busy",2),i([a()],e.prototype,"error",2),i([a({type:Boolean,reflect:!0})],e.prototype,"bare",2),i([s()],e.prototype,"_qty",2),i([s()],e.prototype,"_date",2),i([s()],e.prototype,"_invalid",2);customElements.get("ms-part-quick-form")||customElements.define("ms-part-quick-form",e);export{v as a,g as b};
