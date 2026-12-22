/*! maintenance_supporter frontend 2.129.0 */
import{a as g,b as q}from"/maintenance_supporter_cardfiles/card-chunks/chunk-J6QLZOIY.js";import{e as b}from"/maintenance_supporter_cardfiles/card-chunks/chunk-R5WXX4BL.js";import{a as w}from"/maintenance_supporter_cardfiles/card-chunks/chunk-62HRAKGM.js";import{a as x,b as E,c as k,d as L}from"/maintenance_supporter_cardfiles/card-chunks/chunk-HRUWAXRV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-FWHH4S4B.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-5OBSLLIQ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-HKZK5ZAS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-RESWV3KP.js";import{a as $}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NY5GRWQF.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4TZMK2WO.js";import{a as y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-D6XTWGF6.js";import{a,b as p}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BLF3LUZG.js";import{Z as v,_,a as e,b as h,e as n,h as l,j as f,x as u}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NRQNKZQG.js";var i=class extends f{constructor(){super();this.lang="en";this.label="";this.value="1";this.unit="";this.max=null;this.dateLabel="";this.confirmLabel="";this.confirmIcon="mdi:check";this.danger=!1;this.hint="";this.check=t=>t>0;this.busy=!1;this.error="";this.bare=!1;this._qty="";this._date="";this._invalid=!1;this.addEventListener("click",t=>t.stopPropagation())}firstUpdated(){this._qty=this.value;let t=this.shadowRoot?.querySelector("input.qty");t&&(t.value=this.value,t.select())}focus(){this.shadowRoot?.querySelector("input.qty")?.focus()}_amount(){let t=this._qty.trim()===""?NaN:Number(this._qty);return!Number.isFinite(t)||!this.check(t)||this.max!==null&&t>this.max?null:t}_commit(){if(this.busy)return;let t=this._amount();this._invalid=t===null,t!==null&&(w(this.shadowRoot)||this.dispatchEvent(new CustomEvent("quick-commit",{detail:{amount:t,date:this._date},bubbles:!0,composed:!0})))}_cancel(){this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_keys(t){t.target?.tagName==="INPUT"&&(t.key==="Enter"?this._commit():t.key==="Escape"&&this._cancel())}render(){let t=this.lang,s=this._amount(),o=n`
      <label class="f amount">
        <span>${this.label}</span>
        <span class="amount-line">
          <input
            class="qty ${this._invalid?"invalid":""}"
            type="number"
            step="any"
            inputmode="decimal"
            max=${this.max??l}
            @input=${c=>{this._qty=c.target.value,this._invalid=!1}}
          />
          ${this.unit?n`<span class="unit">${_(this.unit,t)}</span>`:l}
        </span>
      </label>`,r=n`
      <span class="actions">
        <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${()=>this._cancel()}>${u("cancel",t)}</ha-button>
        <ha-button size="small" appearance="accent" variant=${this.danger?"danger":"brand"} class="part-pill confirm" .disabled=${this.busy} @click=${()=>this._commit()}>
          <ha-icon icon=${this.confirmIcon}></ha-icon>${this.confirmLabel}
        </ha-button>
      </span>`,d=n`
      ${this.preview&&s!==null?n`<div class="note preview">${this.preview(s)}</div>`:l}
      ${this.hint?n`<div class="note hint">${this.hint}</div>`:l}
      ${this.error?$("error",this.error):l}`;return n`
      <div class="part-form quick-form ${this.dateLabel?"dated":"plain"}" @keydown=${c=>this._keys(c)}>
        ${this.dateLabel?n`<div class="grid fields">
                ${o}
                <div class="f date">
                  <span>${this.dateLabel}</span>
                  <ms-date-field compact clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                    @value-changed=${c=>this._date=c.detail.value||""}></ms-date-field>
                </div>
              </div>
              ${d}
              <div class="foot"><span></span>${r}</div>`:n`<div class="foot">${o}${r}</div>
              ${d}`}
      </div>
    `}};i.styles=[g,q,h`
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
  `],e([a({attribute:!1})],i.prototype,"hass",2),e([a()],i.prototype,"lang",2),e([a()],i.prototype,"label",2),e([a()],i.prototype,"value",2),e([a()],i.prototype,"unit",2),e([a({attribute:!1})],i.prototype,"max",2),e([a({attribute:"date-label"})],i.prototype,"dateLabel",2),e([a({attribute:"confirm-label"})],i.prototype,"confirmLabel",2),e([a({attribute:"confirm-icon"})],i.prototype,"confirmIcon",2),e([a({type:Boolean})],i.prototype,"danger",2),e([a()],i.prototype,"hint",2),e([a({attribute:!1})],i.prototype,"check",2),e([a({attribute:!1})],i.prototype,"preview",2),e([a({type:Boolean})],i.prototype,"busy",2),e([a()],i.prototype,"error",2),e([a({type:Boolean,reflect:!0})],i.prototype,"bare",2),e([p()],i.prototype,"_qty",2),e([p()],i.prototype,"_date",2),e([p()],i.prototype,"_invalid",2);customElements.get("ms-part-quick-form")||customElements.define("ms-part-quick-form",i);var m=class extends f{constructor(){super(...arguments);this._question=null;this._busy=!1;this._error="";this._resolve=null}ask(t){return this._resolve?.(!1),this._question=t,this._busy=!1,this._error="",new Promise(s=>{this._resolve=s})}_close(t){this._question&&(this._question=null,this._resolve?.(t),this._resolve=null)}updated(t){!t.has("_question")||!this._question||(L(this.shadowRoot),this.updateComplete.then(()=>this.shadowRoot?.querySelector("ms-part-quick-form")?.focus()))}async _record(t){let s=this._question;if(!s||this._busy)return;this._error="",await y(this,{type:"maintenance_supporter/part/order",entry_id:s.entryId,part_id:s.part.id,quantity:t.amount,...t.date?{expected_date:t.date}:{}},{lang:s.lang,busy:r=>{this._question===s&&(this._busy=r)},onError:r=>{this._question===s&&(this._error=r)}})!==void 0&&this._question===s&&this._close(!0)}render(){let t=this._question;if(!t)return l;let{part:s,lang:o}=t,r=typeof s.package_size=="number"&&s.package_size>0?s.package_size:null,d=u("part_order_title",o).replace("{name}",s.name);return k(()=>this._close(!1),n`
      ${E()?l:n`<div class="title">${d}</div>`}
      <ms-part-quick-form
        bare
        .hass=${this.hass}
        .lang=${o}
        .label=${r?u("part_bought_packages",o).replace("{size}",v(r,s.unit,o)):u("part_order_qty",o)}
        .value=${String(b(s))}
        .dateLabel=${u("part_order_date",o)}
        .hint=${u("part_order_hint",o)}
        .confirmLabel=${u("part_order_confirm",o)}
        confirm-icon="mdi:truck-check-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${c=>this._record(c.detail)}
        @part-form-close=${()=>this._close(!1)}
      ></ms-part-quick-form>
    `,{title:d})}};m.styles=[x,h`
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
  `],e([a({attribute:!1})],m.prototype,"hass",2),e([p()],m.prototype,"_question",2),e([p()],m.prototype,"_busy",2),e([p()],m.prototype,"_error",2);customElements.get("maintenance-part-order-dialog")||customElements.define("maintenance-part-order-dialog",m);export{m as MaintenancePartOrderDialog};
