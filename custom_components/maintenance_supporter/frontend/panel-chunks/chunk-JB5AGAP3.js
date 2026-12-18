/*! maintenance_supporter frontend 2.127.0 */
import{a as r}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-C5AEZX5L.js";import{b as t}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NLRQR5CB.js";function n(o){!(o instanceof HTMLElement)||typeof o.showPopover!="function"||queueMicrotask(()=>{if(!(!o.isConnected||o.matches(":popover-open")))try{o.showPopover()}catch{}})}var p=r(n);function i(o=document){for(let e of o.querySelectorAll("*"))if((e.localName==="dialog"?e.open:e.classList.contains("top-layer"))||e.shadowRoot&&i(e.shadowRoot))return!0;return!1}var c=t`
  :where(.top-layer[popover]) {
    position: fixed;
    inset: 0;
    width: auto;
    height: auto;
    max-width: none;
    max-height: none;
    margin: 0;
    border: 0;
    padding: 0;
    overflow: visible;
    color: inherit;
    background: none;
  }
`;export{p as a,i as b,c};
