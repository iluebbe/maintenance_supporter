/*! maintenance_supporter frontend 2.126.1 */
import{a as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-B3CPQJWS.js";import{a as r,b as v,c as m,f,i as g}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PDUUM3RH.js";import{e as $}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FUH6PUX6.js";import{b as d,c as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W4MWC5P7.js";import{a as n,b,e as o,g as c,h as s,k as h}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5MQNW7MI.js";var p=v(class extends m{constructor(e){if(super(e),e.type!==r.PROPERTY&&e.type!==r.ATTRIBUTE&&e.type!==r.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!f(e))throw Error("`live` bindings can only contain a single expression")}render(e){return e}update(e,[i]){if(i===c||i===s)return i;let t=e.element,l=e.name;if(e.type===r.PROPERTY){if(i===t[l])return c}else if(e.type===r.BOOLEAN_ATTRIBUTE){if(!!i===t.hasAttribute(l))return c}else if(e.type===r.ATTRIBUTE&&t.getAttribute(l)===i+"")return c;return g(e),i}});var T="__ms_empty__",E=e=>e===""?T:e,a=class extends h{constructor(){super(...arguments);this.label="";this.value=void 0;this.disabled=!1;this.helper="";this._options=[];this._selected="";this._observer=null}connectedCallback(){super.connectedCallback(),this._read(),this._observer=new MutationObserver(()=>this._read()),this._observer.observe(this,{childList:!0,subtree:!0,characterData:!0,attributes:!0})}disconnectedCallback(){super.disconnectedCallback(),this._observer?.disconnect(),this._observer=null}_read(){let t=[...this.querySelectorAll("option")];this._options=t.map(l=>({value:E(l.value),label:(l.textContent??"").replace(/\s+/g," ").trim()})),this._selected=t.find(l=>l.hasAttribute("selected")||l.selected)?.value??t[0]?.value??""}_picked(t){t.stopPropagation(),this.value=t.detail.value===T?"":t.detail.value,this.dispatchEvent(new Event("change",{bubbles:!0,composed:!0}))}render(){return o`
      <ha-select
        .label=${this.label}
        .helper=${this.helper}
        .options=${this._options}
        .value=${E(this.value??this._selected)}
        .disabled=${this.disabled}
        @selected=${this._picked}
      ></ha-select>`}};a.styles=b`
    :host { display: block; }
    ha-select { display: block; width: 100%; }
  `,n([d()],a.prototype,"label",2),n([d()],a.prototype,"value",2),n([d({type:Boolean})],a.prototype,"disabled",2),n([d()],a.prototype,"helper",2),n([u()],a.prototype,"_options",2),n([u()],a.prototype,"_selected",2);customElements.get("ms-ha-select")||customElements.define("ms-ha-select",a);function y(){return $("ha-select")}function N(e,i){if(y()){let l=e.live&&e.value!==void 0?p(e.value):e.value;return o`<ms-ha-select class=${e.cls??s} .label=${e.label??""} .value=${l} .disabled=${!!e.disabled}
      @change=${e.onChange}>${i}</ms-ha-select>`}if(e.value===void 0)return o`<select class=${e.cls??s} id=${e.id??s} aria-label=${e.label??s} ?disabled=${!!e.disabled}
      @change=${e.onChange}>${i}</select>`;let t=e.value;return o`<select class=${e.cls??s} id=${e.id??s} aria-label=${e.label??s} ?disabled=${!!e.disabled}
    .value=${e.live?p(t):t} @change=${e.onChange}
    ${_(l=>{l instanceof HTMLSelectElement&&queueMicrotask(()=>{l.value!==t&&(l.value=t)})})}>${i}</select>`}export{y as a,N as b};
/*! Bundled license information:

lit-html/directives/live.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
