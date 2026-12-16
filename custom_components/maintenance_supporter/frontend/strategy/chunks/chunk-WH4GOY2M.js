/*! maintenance_supporter frontend 2.127.0 */
import{a as p,b as l,c as f,d as A}from"./chunk-YPUOICDB.js";import{c as u}from"./chunk-FXNAWSRD.js";import{d as o,g as n}from"./chunk-LXGGTOKX.js";function C(t,e){if(u("ha-checkbox")){let i=o`<ha-checkbox .checked=${t.checked} .disabled=${!!t.disabled} @change=${t.onChange}>${e}</ha-checkbox>`;return t.cls?o`<span class=${t.cls}>${i}</span>`:i}let s=o`<input type="checkbox" class=${t.inputCls??n} .checked=${t.checked} ?disabled=${!!t.disabled} @change=${t.onChange} />`;return t.boxAfter?o`<label class=${t.cls??n}>${e}${s}</label>`:o`<label class=${t.cls??n}>${s}${e}</label>`}var h=(t,e)=>{let s=t._$AN;if(s===void 0)return!1;for(let i of s)i._$AO?.(e,!1),h(i,e);return!0},r=t=>{let e,s;do{if((e=t._$AM)===void 0)break;s=e._$AN,s.delete(t),t=e}while(s?.size===0)},_=t=>{for(let e;e=t._$AM;t=e){let s=e._$AN;if(s===void 0)e._$AN=s=new Set;else if(s.has(t))break;s.add(t),m(e)}};function v(t){this._$AN!==void 0?(r(this),this._$AM=t,_(this)):this._$AM=t}function b(t,e=!1,s=0){let i=this._$AH,$=this._$AN;if($!==void 0&&$.size!==0)if(e)if(Array.isArray(i))for(let c=s;c<i.length;c++)h(i[c],!1),r(i[c]);else i!=null&&(h(i,!1),r(i));else h(this,t)}var m=t=>{t.type==p.CHILD&&(t._$AP??=b,t._$AQ??=v)},a=class extends f{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,s,i){super._$AT(e,s,i),_(this),this.isConnected=e._$AU}_$AO(e,s=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),s&&(h(this,e),r(this))}setValue(e){if(A(this._$Ct))this._$Ct._$AI(e,this);else{let s=[...this._$Ct._$AH];s[this._$Ci]=e,this._$Ct._$AI(s,this,0)}}disconnected(){}reconnected(){}};var d=new WeakMap,H=l(class extends a{render(t){return n}update(t,[e]){let s=e!==this.G;return s&&this.rt(void 0),(s||this.lt!==this.ct)&&(this.G=e,this.ht=t.options?.host,this.rt(this.ct=t.element)),n}rt(t){if(this.G!==void 0)if(this.isConnected||(t=void 0),typeof this.G=="function"){let e=this.ht??globalThis,s=d.get(e);s===void 0&&(s=new WeakMap,d.set(e,s)),s.get(this.G)!==void 0&&this.G.call(this.ht,void 0),s.set(this.G,t),t!==void 0&&this.G.call(this.ht,t)}else this.G.value=t}get lt(){return typeof this.G=="function"?d.get(this.ht??globalThis)?.get(this.G):this.G?.value}disconnected(){this.lt===this.ct&&this.rt(void 0)}reconnected(){this.rt(this.ct)}});export{H as a,C as b};
/*! Bundled license information:

lit-html/async-directive.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directives/ref.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
