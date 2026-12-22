/*! maintenance_supporter frontend 2.129.0 */
import"/maintenance_supporter_panelfiles/panel-chunks/chunk-HAORZ4BL.js";import{e as q}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IJFNGYFG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EGEFKVEB.js";import{a as f,b as y,c as v,d as b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-E33L2T5B.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-RMUMZ3SU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-I7KRELS2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-5IHPEMD7.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LPTE7JEG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-UE6NNODE.js";import{a as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-7ML7VIWP.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2T2OPLAX.js";import{b as d,c as n}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MTXF2SH7.js";import{a,b as p,ba as h,e as l,h as m,k as c,q as o}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KVL2QSZO.js";var s=class extends c{constructor(){super(...arguments);this._question=null;this._busy=!1;this._error="";this._resolve=null}ask(e){return this._resolve?.(!1),this._question=e,this._busy=!1,this._error="",new Promise(t=>{this._resolve=t})}_close(e){this._question&&(this._question=null,this._resolve?.(e),this._resolve=null)}updated(e){!e.has("_question")||!this._question||(b(this.shadowRoot),this.updateComplete.then(()=>this.shadowRoot?.querySelector("ms-part-quick-form")?.focus()))}async _record(e){let t=this._question;if(!t||this._busy)return;this._error="",await _(this,{type:"maintenance_supporter/part/order",entry_id:t.entryId,part_id:t.part.id,quantity:e.amount,...e.date?{expected_date:e.date}:{}},{lang:t.lang,busy:i=>{this._busy=i},onError:i=>{this._error=i}})!==void 0&&this._close(!0)}render(){let e=this._question;if(!e)return m;let{part:t,lang:r}=e,i=typeof t.package_size=="number"&&t.package_size>0?t.package_size:null,u=o("part_order_title",r).replace("{name}",t.name);return v(()=>this._close(!1),l`
      ${y()?m:l`<div class="title">${u}</div>`}
      <ms-part-quick-form
        bare
        .hass=${this.hass}
        .lang=${r}
        .label=${i?o("part_bought_packages",r).replace("{size}",h(i,t.unit,r)):o("part_order_qty",r)}
        .value=${String(q(t))}
        .dateLabel=${o("part_order_date",r)}
        .hint=${o("part_order_hint",r)}
        .confirmLabel=${o("part_order_confirm",r)}
        confirm-icon="mdi:truck-check-outline"
        .busy=${this._busy}
        .error=${this._error}
        @quick-commit=${k=>this._record(k.detail)}
        @part-form-close=${()=>this._close(!1)}
      ></ms-part-quick-form>
    `,{title:u})}};s.styles=[f,p`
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
  `],a([d({attribute:!1})],s.prototype,"hass",2),a([n()],s.prototype,"_question",2),a([n()],s.prototype,"_busy",2),a([n()],s.prototype,"_error",2);customElements.get("maintenance-part-order-dialog")||customElements.define("maintenance-part-order-dialog",s);export{s as MaintenancePartOrderDialog};
