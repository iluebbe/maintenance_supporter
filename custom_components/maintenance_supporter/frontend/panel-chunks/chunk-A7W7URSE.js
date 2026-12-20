/*! maintenance_supporter frontend 2.128.0 */
import{b as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-37KDVNYQ.js";import{a as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-C3DEI53B.js";import{b as v,c as g,e as b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-HFIE67BL.js";import{b as m,c as l}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YYQZKLQF.js";import{a as s,b as p,e as r,h as n,k as h,p as c,q as u,ya as d}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MJQBWJGK.js";var i=class extends h{constructor(){super(...arguments);this._open=!1;this._title="";this._message="";this._confirmText="";this._cancelText="";this._danger=!1;this._inputLabel="";this._inputType="";this._options=null;this._inputValue="";this._check="";this._checked=!0;this._error="";this._busy=!1;this._submit=null;this._resolve=null;this._promptResolve=null;this._checkResolve=null}_show(e){this._title=e.title,this._message=e.message,this._confirmText=e.confirmText||"OK",this._cancelText=e.cancelText||"",this._danger=e.danger||!1,this._inputLabel=e.inputLabel||"",this._inputType=e.inputType||"",this._options=e.options&&e.options.length?e.options:null,this._inputValue=e.inputValue||"",this._check=e.check||"",this._checked=!0,this._submit=e.submit??null,this._error="",this._busy=!1,this._resolve=null,this._promptResolve=null,this._checkResolve=null,this._open=!0}confirm(e){return this._show(e),new Promise(t=>this._resolve=t)}confirmWithCheck(e){return this._show(e),new Promise(t=>this._checkResolve=t)}prompt(e){return this._show(e),new Promise(t=>this._promptResolve=t)}_cancel(){this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!1,value:""}),this._promptResolve=null),this._checkResolve?.({confirmed:!1,checked:!1}),this._checkResolve=null,this._resolve?.(!1),this._resolve=null}async _confirmAction(){if(this._submit&&this._promptResolve){if(this._busy)return;let e=this._promptResolve;this._busy=!0;let t=null;try{t=await this._submit(this._inputValue)}finally{this._promptResolve===e&&(this._busy=!1)}if(!this._open||this._promptResolve!==e)return;if(t){this._error=t,await this.updateComplete,this.shadowRoot?.querySelector(".field-input")?.focus();return}}this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!0,value:this._inputValue}),this._promptResolve=null),this._checkResolve?.({confirmed:!0,checked:this._checked}),this._checkResolve=null,this._resolve?.(!0),this._resolve=null}render(){if(!this._open)return n;let e=c(this.hass);return r`
      <ha-dialog open .headerTitle=${v(this._title)} .accessibleLabel=${g(this._title)} @closed=${this._cancel}>
        ${b(this._title)}
        <div class="content">
          ${this._message}
          ${this._check?f({cls:"confirm-check",checked:this._checked,onChange:t=>this._checked=t.target.checked},this._check):n}
          ${this._inputLabel?r`
            <!-- Native <input> rather than <ha-textfield>: HA loads
                 ha-textfield lazily for its own panels, so inside this custom
                 panel it can be unregistered and render with zero height —
                 the prompt then shows no field at all (caught live testing
                 the pause/replace prompts; same fix as complete-dialog). -->
            <label class="field">
              <span class="field-label">${this._inputLabel}</span>
              ${this._options?r`${_({cls:"field-input field-select",onChange:t=>this._inputValue=t.target.value},r`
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
            ${this._cancelText||u("cancel",e)}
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
    `}};i.styles=[d,p`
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
  `],s([m({attribute:!1})],i.prototype,"hass",2),s([l()],i.prototype,"_open",2),s([l()],i.prototype,"_title",2),s([l()],i.prototype,"_message",2),s([l()],i.prototype,"_confirmText",2),s([l()],i.prototype,"_cancelText",2),s([l()],i.prototype,"_danger",2),s([l()],i.prototype,"_inputLabel",2),s([l()],i.prototype,"_inputType",2),s([l()],i.prototype,"_options",2),s([l()],i.prototype,"_inputValue",2),s([l()],i.prototype,"_check",2),s([l()],i.prototype,"_checked",2),s([l()],i.prototype,"_error",2),s([l()],i.prototype,"_busy",2);customElements.get("maintenance-confirm-dialog")||customElements.define("maintenance-confirm-dialog",i);var x="maintenance-confirm-dialog",k="data-ms-lovelace-confirm";function y(){return document.querySelector("home-assistant")?.shadowRoot??document.body}function R(a){let o=y(),e=o.querySelector(`${x}[${k}]`);return e||(e=document.createElement(x),e.setAttribute(k,""),o.appendChild(e)),e.hass=a,e}function S(a,o){return R(a).confirm(o)}export{R as a,S as b};
