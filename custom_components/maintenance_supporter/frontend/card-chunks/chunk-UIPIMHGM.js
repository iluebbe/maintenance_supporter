/*! maintenance_supporter frontend 2.127.0 */
import{c as l,d as p}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CKVIATEG.js";var d={attribute:!0,type:String,converter:l,reflect:!1,hasChanged:p},f=(t=d,s,r)=>{let{kind:a,metadata:i}=r,o=globalThis.litPropertyMetadata.get(i);if(o===void 0&&globalThis.litPropertyMetadata.set(i,o=new Map),a==="setter"&&((t=Object.create(t)).wrapped=!0),o.set(r.name,t),a==="accessor"){let{name:n}=r;return{set(e){let u=s.get.call(this);s.set.call(this,e),this.requestUpdate(n,u,t,!0,e)},init(e){return e!==void 0&&this.C(n,void 0,t,e),e}}}if(a==="setter"){let{name:n}=r;return function(e){let u=this[n];s.call(this,e),this.requestUpdate(n,u,t,!0,e)}}throw Error("Unsupported decorator location: "+a)};function m(t){return(s,r)=>typeof r=="object"?f(t,s,r):((a,i,o)=>{let n=i.hasOwnProperty(o);return i.constructor.createProperty(o,a),n?Object.getOwnPropertyDescriptor(i,o):void 0})(t,s,r)}function x(t){return m({...t,state:!0,attribute:!1})}function G(t){return!!customElements.get(t)}export{m as a,x as b,G as c};
/*! Bundled license information:

@lit/reactive-element/decorators/property.js:
@lit/reactive-element/decorators/state.js:
@lit/reactive-element/decorators/custom-element.js:
@lit/reactive-element/decorators/event-options.js:
@lit/reactive-element/decorators/base.js:
@lit/reactive-element/decorators/query.js:
@lit/reactive-element/decorators/query-all.js:
@lit/reactive-element/decorators/query-async.js:
@lit/reactive-element/decorators/query-assigned-nodes.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/decorators/query-assigned-elements.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
