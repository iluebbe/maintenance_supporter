/*! maintenance_supporter frontend 2.128.0 */
import{e as _}from"./chunk-Q6YXZG6A.js";import{a as g}from"./chunk-HVKM4KLQ.js";import{a as w,b as $,c as q,d as k}from"./chunk-BY7CCBUR.js";import"./chunk-4NPDMTNN.js";import"./chunk-35RFUIB5.js";import"./chunk-PWTZNCOT.js";import"./chunk-2D2EFKZ3.js";import"./chunk-RRLQW6H7.js";import{a as r,b as c,d as y}from"./chunk-2S5IYWGM.js";import{Q as x,a as u,d as o,g as p,i as f,w as b,x as v}from"./chunk-BHA4RMDE.js";import{a as e,l}from"./chunk-2P3KU5RG.js";var E=u`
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
`,z=u`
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
`;var i=class extends f{constructor(){super();this.lang="en";this.label="";this.value="1";this.unit="";this.max=null;this.dateLabel="";this.confirmLabel="";this.confirmIcon="mdi:check";this.danger=!1;this.hint="";this.check=t=>t>0;this.busy=!1;this.error="";this.bare=!1;this._qty="";this._date="";this._invalid=!1;this.addEventListener("click",t=>t.stopPropagation())}firstUpdated(){this._qty=this.value;let t=this.shadowRoot?.querySelector("input.qty");t&&(t.value=this.value,t.select())}focus(){this.shadowRoot?.querySelector("input.qty")?.focus()}_amount(){let t=this._qty.trim()===""?NaN:Number(this._qty);return!Number.isFinite(t)||!this.check(t)||this.max!==null&&t>this.max?null:t}_commit(){if(this.busy)return;let t=this._amount();this._invalid=t===null,t!==null&&(g(this.shadowRoot)||this.dispatchEvent(new CustomEvent("quick-commit",{detail:{amount:t,date:this._date},bubbles:!0,composed:!0})))}_cancel(){this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_keys(t){t.target?.tagName==="INPUT"&&(t.key==="Enter"?this._commit():t.key==="Escape"&&this._cancel())}render(){let t=this.lang,a=this._amount(),n=o`
      <label class="f amount">
        <span>${this.label}</span>
        <span class="amount-line">
          <input
            class="qty ${this._invalid?"invalid":""}"
            type="number"
            step="any"
            inputmode="decimal"
            max=${this.max??p}
            @input=${m=>{this._qty=m.target.value,this._invalid=!1}}
          />
          ${this.unit?o`<span class="unit">${v(this.unit,t)}</span>`:p}
        </span>
      </label>`,s=o`
      <span class="actions">
        <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${()=>this._cancel()}>${l("cancel",t)}</ha-button>
        <ha-button size="small" appearance="accent" variant=${this.danger?"danger":"brand"} class="part-pill confirm" .disabled=${this.busy} @click=${()=>this._commit()}>
          <ha-icon icon=${this.confirmIcon}></ha-icon>${this.confirmLabel}
        </ha-button>
      </span>`,h=o`
      ${this.preview&&a!==null?o`<div class="note preview">${this.preview(a)}</div>`:p}
      ${this.hint?o`<div class="note hint">${this.hint}</div>`:p}
      ${this.error?y("error",this.error):p}`;return o`
      <div class="part-form quick-form ${this.dateLabel?"dated":"plain"}" @keydown=${m=>this._keys(m)}>
        ${this.dateLabel?o`<div class="grid fields">
                ${n}
                <div class="f date">
                  <span>${this.dateLabel}</span>
                  <ms-date-field compact clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                    @value-changed=${m=>this._date=m.detail.value||""}></ms-date-field>
                </div>
              </div>
              ${h}
              <div class="foot"><span></span>${s}</div>`:o`<div class="foot">${n}${s}</div>
              ${h}`}
      </div>
    `}};i.styles=[E,z,u`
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
  `],e([r({attribute:!1})],i.prototype,"hass",2),e([r()],i.prototype,"lang",2),e([r()],i.prototype,"label",2),e([r()],i.prototype,"value",2),e([r()],i.prototype,"unit",2),e([r({attribute:!1})],i.prototype,"max",2),e([r({attribute:"date-label"})],i.prototype,"dateLabel",2),e([r({attribute:"confirm-label"})],i.prototype,"confirmLabel",2),e([r({attribute:"confirm-icon"})],i.prototype,"confirmIcon",2),e([r({type:Boolean})],i.prototype,"danger",2),e([r()],i.prototype,"hint",2),e([r({attribute:!1})],i.prototype,"check",2),e([r({attribute:!1})],i.prototype,"preview",2),e([r({type:Boolean})],i.prototype,"busy",2),e([r()],i.prototype,"error",2),e([r({type:Boolean,reflect:!0})],i.prototype,"bare",2),e([c()],i.prototype,"_qty",2),e([c()],i.prototype,"_date",2),e([c()],i.prototype,"_invalid",2);customElements.get("ms-part-quick-form")||customElements.define("ms-part-quick-form",i);var d=class extends f{constructor(){super(...arguments);this._question=null;this._busy=!1;this._error="";this._resolve=null}ask(t){return this._resolve?.(!1),this._question=t,this._busy=!1,this._error="",new Promise(a=>{this._resolve=a})}_close(t){this._question&&(this._question=null,this._resolve?.(t),this._resolve=null)}updated(t){!t.has("_question")||!this._question||(k(this.shadowRoot),this.updateComplete.then(()=>this.shadowRoot?.querySelector("ms-part-quick-form")?.focus()))}async _record(t){let a=this._question;if(!a||this._busy)return;this._error="",await x(this,{type:"maintenance_supporter/part/order",entry_id:a.entryId,part_id:a.part.id,quantity:t.amount,...t.date?{expected_date:t.date}:{}},{lang:a.lang,busy:s=>{this._busy=s},onError:s=>{this._error=s}})!==void 0&&this._close(!0)}render(){let t=this._question;if(!t)return p;let{part:a,lang:n}=t,s=typeof a.package_size=="number"&&a.package_size>0?a.package_size:null,h=l("part_order_title",n).replace("{name}",a.name);return q(()=>this._close(!1),o`
      ${$()?p:o`<div class="title">${h}</div>`}
      <ms-part-quick-form
        bare
        .hass=${this.hass}
        .lang=${n}
        .label=${s?l("part_bought_packages",n).replace("{size}",b(s,a.unit,n)):l("part_order_qty",n)}
        .value=${String(_(a))}
        .dateLabel=${l("part_order_date",n)}
        .hint=${l("part_order_hint",n)}
        .confirmLabel=${l("part_order_confirm",n)}
        confirm-icon="mdi:truck-check-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${m=>this._record(m.detail)}
        @part-form-close=${()=>this._close(!1)}
      ></ms-part-quick-form>
    `,{title:h})}};d.styles=[w,u`
    :host {
      --ms-modal-max-width: 460px;
      --ms-modal-gap: 12px;
      --ms-modal-z: 1000;
    }
    .title {
      font-size: 18px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
  `],e([r({attribute:!1})],d.prototype,"hass",2),e([c()],d.prototype,"_question",2),e([c()],d.prototype,"_busy",2),e([c()],d.prototype,"_error",2);customElements.get("maintenance-part-order-dialog")||customElements.define("maintenance-part-order-dialog",d);export{d as MaintenancePartOrderDialog};
