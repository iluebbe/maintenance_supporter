/*! maintenance_supporter frontend 2.129.0 */
import"/maintenance_supporter_panelfiles/panel-chunks/chunk-MH7L3MDG.js";import{e as b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IJFNGYFG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EGEFKVEB.js";import{a as f,b as y,c as q,d as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-625TP5WU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-PH4D2PG4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-INQX4ZO2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-X6E2CG3U.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-KAHVYQD4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-OIKJEHHH.js";import{a as d}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KTZ4D2U2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-V5LIYTXY.js";import{b as h,c as n}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UBIVBF4G.js";import{a,b as p,ba as _,e as l,h as u,k as c,q as o}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2MPFYRO.js";var s=class extends c{constructor(){super(...arguments);this._question=null;this._busy=!1;this._error="";this._resolve=null}ask(e){return this._resolve?.(!1),this._question=e,this._busy=!1,this._error="",new Promise(t=>{this._resolve=t})}_close(e){this._question&&(this._question=null,this._resolve?.(e),this._resolve=null)}updated(e){!e.has("_question")||!this._question||(v(this.shadowRoot),this.updateComplete.then(()=>this.shadowRoot?.querySelector("ms-part-quick-form")?.focus()))}async _record(e){let t=this._question;if(!t||this._busy)return;this._error="",await d(this,{type:"maintenance_supporter/part/order",entry_id:t.entryId,part_id:t.part.id,quantity:e.amount,...e.date?{expected_date:e.date}:{}},{lang:t.lang,busy:i=>{this._question===t&&(this._busy=i)},onError:i=>{this._question===t&&(this._error=i)}})!==void 0&&this._question===t&&this._close(!0)}render(){let e=this._question;if(!e)return u;let{part:t,lang:r}=e,i=typeof t.package_size=="number"&&t.package_size>0?t.package_size:null,m=o("part_order_title",r).replace("{name}",t.name);return q(()=>this._close(!1),l`
      ${y()?u:l`<div class="title">${m}</div>`}
      <ms-part-quick-form
        bare
        .hass=${this.hass}
        .lang=${r}
        .label=${i?o("part_bought_packages",r).replace("{size}",_(i,t.unit,r)):o("part_order_qty",r)}
        .value=${String(b(t))}
        .dateLabel=${o("part_order_date",r)}
        .hint=${o("part_order_hint",r)}
        .confirmLabel=${o("part_order_confirm",r)}
        confirm-icon="mdi:truck-check-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${k=>this._record(k.detail)}
        @part-form-close=${()=>this._close(!1)}
      ></ms-part-quick-form>
    `,{title:m})}};s.styles=[f,p`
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
  `],a([h({attribute:!1})],s.prototype,"hass",2),a([n()],s.prototype,"_question",2),a([n()],s.prototype,"_busy",2),a([n()],s.prototype,"_error",2);customElements.get("maintenance-part-order-dialog")||customElements.define("maintenance-part-order-dialog",s);export{s as MaintenancePartOrderDialog};
