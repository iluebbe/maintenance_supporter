/*! maintenance_supporter frontend 2.129.1 */
import{H as o,M as x,N as f,b as d,ba as y,e as p,ga as s,h as a,q as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IWUBSTD3.js";var g=14;function m(t,e=o()){let r=f(e,t);return r<0?"expired":r<=g?"soon":"ok"}function h(t){return[...t??[]].filter(e=>e&&typeof e.expires=="string"&&typeof e.quantity=="number"&&e.quantity>0).sort((e,r)=>e.expires.localeCompare(r.expires))}function q(t,e){return typeof e=="number"&&e>0&&t?x(t,Math.floor(e)):""}function B(t,e,r,i=o()){return h(t).map(n=>u(m(n.expires,i)==="expired"?"part_expired_on":"part_expires_until",r).replace("{qty}",y(n.quantity,e??void 0,r)).replace("{date}",s(n.expires,r)))}function w(t,e,r,i=o()){let n=h(t);if(!n.length)return a;let l=n[0],c=m(l.expires,i);return p`<span class="expiry-chip ${c}" title=${B(n,e,r,i).join(`
`)}>
    <ha-icon icon=${c==="expired"?"mdi:timer-sand-complete":"mdi:timer-sand"}></ha-icon>${s(l.expires,r)}${n.length>1?p`<span class="expiry-more">+${n.length-1}</span>`:a}
  </span>`}var S=d`
  .expiry-chip {
    display: inline-flex; align-items: center; gap: 2px;
    margin-left: 6px; padding: 1px 6px; border-radius: 10px;
    font-size: 12px; font-weight: 400; line-height: 1.5; white-space: nowrap; vertical-align: middle;
    color: var(--secondary-text-color);
    background: var(--secondary-background-color, #f5f5f5);
  }
  .expiry-chip ha-icon { --mdc-icon-size: 13px; }
  .expiry-chip.soon { color: var(--warning-color, #ff9800); }
  .expiry-chip.expired { color: var(--error-color, #f44336); }
  .expiry-more { margin-left: 3px; opacity: 0.75; }
`;export{q as a,w as b,S as c};
