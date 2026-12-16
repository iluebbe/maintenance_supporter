/*! maintenance_supporter frontend 2.127.0 */
import{a as i,b as d}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BW7UXZAE.js";import{a as n}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-XCVH4I4Y.js";import{b as l,e as t}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-O5LG5SDO.js";var u=l`
  ${d}
  .modal-layer {
    display: block;
    z-index: var(--ms-modal-z, 100);
  }
  .backdrop {
    position: fixed; inset: 0; z-index: var(--ms-modal-z, 100);
    background: rgba(0,0,0,0.5);
  }
  .dialog {
    position: fixed; left: 50%; top: 50%;
    transform: translate(-50%, -50%);
    width: 95vw; max-width: var(--ms-modal-max-width, 480px);
    max-height: var(--ms-modal-max-height, 92vh); overflow: auto;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
    color: var(--primary-text-color);
    border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.4);
    padding: 20px;
    display: flex; flex-direction: column; gap: var(--ms-modal-gap, 14px);
    z-index: calc(var(--ms-modal-z, 100) + 1);
  }
  /* The body inside ha-adaptive-dialog: the frame's column. */
  .ha-shell-body {
    display: flex; flex-direction: column; gap: var(--ms-modal-gap, 14px);
  }
  /* Focused programmatically on open (so Escape works at once) — no ring. */
  .dialog:focus { outline: none; }
  /* The one part that shrinks and scrolls (min-height: 0); the header and the
     buttons around it keep their content's height. */
  .dialog-scroll {
    flex: 1 1 auto; min-height: 0;
    overflow-y: auto; overscroll-behavior: contain;
    display: flex; flex-direction: column; gap: var(--ms-modal-gap, 14px);
  }
`;function s(a,e){a.key!=="Escape"||a.defaultPrevented||a.composedPath().some(o=>o instanceof Element&&o.localName==="ms-camera-capture")||(a.preventDefault(),a.stopPropagation(),e())}function p(){return n("ha-adaptive-dialog")}function v(a,e,o={}){return p()?t`
      <ha-adaptive-dialog open .headerTitle=${o.title}
        @closed=${r=>{r.target===r.currentTarget&&a()}}>
        <div class="ha-shell-body">${e}</div>
      </ha-adaptive-dialog>
    `:t`
    <div class="modal-layer top-layer" popover="manual" ${i}>
      <div class="backdrop" @click=${a}></div>
      <div class="dialog" role="dialog" aria-modal="true" tabindex="-1"
        @keydown=${r=>s(r,a)}>${e}</div>
    </div>
  `}function g(a){a?.querySelector(".dialog")?.focus({preventScroll:!0})}export{u as a,p as b,v as c,g as d};
