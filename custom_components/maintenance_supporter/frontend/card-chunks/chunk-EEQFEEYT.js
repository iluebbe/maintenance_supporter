/*! maintenance_supporter frontend 2.127.0 */
import{b as k}from"/maintenance_supporter_cardfiles/card-chunks/chunk-AV6N3BPC.js";import{a as $,b as R}from"/maintenance_supporter_cardfiles/card-chunks/chunk-OEMNCJQX.js";import{a as y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6Z5NYPOM.js";import{a as _,b as g,c as b,d as x}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WPVRW46J.js";import{a as v}from"/maintenance_supporter_cardfiles/card-chunks/chunk-2ZLK4CHY.js";import{a as m,b as l,c as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UIPIMHGM.js";import{a as s,b as p,e as r,h as n,j as c,pa as u,w as h,x as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CKVIATEG.js";var C=p`
  ${R}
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
`;function P(o,a){o.key!=="Escape"||o.defaultPrevented||o.composedPath().some(e=>e instanceof Element&&e.localName==="ms-camera-capture")||(o.preventDefault(),o.stopPropagation(),a())}function E(){return f("ha-adaptive-dialog")}function F(o,a,e={}){return E()?r`
      <ha-adaptive-dialog open .headerTitle=${e.title} ${y(t=>b(t))}
        @closed=${t=>{t.target===t.currentTarget&&o()}}>
        <div class="ha-shell-body">${a}</div>
      </ha-adaptive-dialog>
    `:r`
    <div class="modal-layer top-layer" popover="manual" ${$}>
      <div class="backdrop" @click=${o}></div>
      <div class="dialog" role="dialog" aria-modal="true" tabindex="-1"
        @keydown=${t=>P(t,o)}>${a}</div>
    </div>
  `}function q(o){o?.querySelector(".dialog")?.focus({preventScroll:!0})}var i=class extends c{constructor(){super(...arguments);this._open=!1;this._title="";this._message="";this._confirmText="";this._danger=!1;this._inputLabel="";this._inputType="";this._options=null;this._inputValue="";this._check="";this._checked=!0;this._error="";this._busy=!1;this._submit=null;this._resolve=null;this._promptResolve=null;this._checkResolve=null}_show(e){this._title=e.title,this._message=e.message,this._confirmText=e.confirmText||"OK",this._danger=e.danger||!1,this._inputLabel=e.inputLabel||"",this._inputType=e.inputType||"",this._options=e.options&&e.options.length?e.options:null,this._inputValue=e.inputValue||"",this._check=e.check||"",this._checked=!0,this._submit=e.submit??null,this._error="",this._busy=!1,this._resolve=null,this._promptResolve=null,this._checkResolve=null,this._open=!0}confirm(e){return this._show(e),new Promise(t=>this._resolve=t)}confirmWithCheck(e){return this._show(e),new Promise(t=>this._checkResolve=t)}prompt(e){return this._show(e),new Promise(t=>this._promptResolve=t)}_cancel(){this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!1,value:""}),this._promptResolve=null),this._checkResolve?.({confirmed:!1,checked:!1}),this._checkResolve=null,this._resolve?.(!1),this._resolve=null}async _confirmAction(){if(this._submit&&this._promptResolve){if(this._busy)return;let e=this._promptResolve;this._busy=!0;let t=null;try{t=await this._submit(this._inputValue)}finally{this._promptResolve===e&&(this._busy=!1)}if(!this._open||this._promptResolve!==e)return;if(t){this._error=t,await this.updateComplete,this.shadowRoot?.querySelector(".field-input")?.focus();return}}this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!0,value:this._inputValue}),this._promptResolve=null),this._checkResolve?.({confirmed:!0,checked:this._checked}),this._checkResolve=null,this._resolve?.(!0),this._resolve=null}render(){if(!this._open)return n;let e=h(this.hass);return r`
      <ha-dialog open .headerTitle=${_(this._title)} .accessibleLabel=${g(this._title)} @closed=${this._cancel}>
        ${x(this._title)}
        <div class="content">
          ${this._message}
          ${this._check?v({cls:"confirm-check",checked:this._checked,onChange:t=>this._checked=t.target.checked},this._check):n}
          ${this._inputLabel?r`
            <!-- Native <input> rather than <ha-textfield>: HA loads
                 ha-textfield lazily for its own panels, so inside this custom
                 panel it can be unregistered and render with zero height —
                 the prompt then shows no field at all (caught live testing
                 the pause/replace prompts; same fix as complete-dialog). -->
            <label class="field">
              <span class="field-label">${this._inputLabel}</span>
              ${this._options?r`${k({cls:"field-input field-select",onChange:t=>this._inputValue=t.target.value},r`
                    ${this._options.map(t=>r`<option value=${t.value} ?selected=${t.value===this._inputValue}>${t.label}</option>`)}
                  `)}`:r`<input class="field-input"
                    type="${this._inputType||"text"}"
                    aria-invalid=${this._error?"true":"false"}
                    .value=${this._inputValue}
                    @input=${t=>{this._inputValue=t.target.value,this._error=""}} />`}
            </label>
            ${this._error?r`<div class="field-error" role="alert">${this._error}</div>`:n}
          `:n}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._cancel}>
            ${d("cancel",e)}
          </ha-button>
          <ha-button
            class="${this._danger?"danger":""}"
            variant=${this._danger?"danger":"brand"}
            .disabled=${this._busy}
            @click=${this._confirmAction}
          >
            ${this._confirmText}
          </ha-button>
        </div>
      </ha-dialog>
    `}};i.styles=[u,p`
    /* shared native-field scaffold from nativeFieldStyles; the prompt input
       follows the message text, hence the extra top margin here */
    .field { margin-top: 12px; }
    .confirm-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .field-error { color: var(--error-color, #db4437); font-size: 13px; margin-top: -6px; }
    .content {
      padding: 8px 0;
      /* Never wider than a 320 px phone leaves beside the dialog's own
         24 px on each side: the fixed floor cut the fields off there. */
      min-width: min(280px, calc(100vw - 48px));
      line-height: 1.5;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 16px;
    }
    ha-textfield {
      display: block;
    }
    ha-button.danger {
      --mdc-theme-primary: var(--error-color, #f44336);
    }
  `],s([m({attribute:!1})],i.prototype,"hass",2),s([l()],i.prototype,"_open",2),s([l()],i.prototype,"_title",2),s([l()],i.prototype,"_message",2),s([l()],i.prototype,"_confirmText",2),s([l()],i.prototype,"_danger",2),s([l()],i.prototype,"_inputLabel",2),s([l()],i.prototype,"_inputType",2),s([l()],i.prototype,"_options",2),s([l()],i.prototype,"_inputValue",2),s([l()],i.prototype,"_check",2),s([l()],i.prototype,"_checked",2),s([l()],i.prototype,"_error",2),s([l()],i.prototype,"_busy",2);customElements.get("maintenance-confirm-dialog")||customElements.define("maintenance-confirm-dialog",i);var w="maintenance-confirm-dialog",T="data-ms-lovelace-confirm";function L(){return document.querySelector("home-assistant")?.shadowRoot??document.body}function H(o){let a=L(),e=a.querySelector(`${w}[${T}]`);return e||(e=document.createElement(w),e.setAttribute(T,""),a.appendChild(e)),e.hass=o,e}function Y(o,a){return H(o).confirm(a)}export{C as a,E as b,F as c,q as d,H as e,Y as f};
