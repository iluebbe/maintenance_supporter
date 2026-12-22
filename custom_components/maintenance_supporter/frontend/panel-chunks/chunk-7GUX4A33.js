/*! maintenance_supporter frontend 2.129.0 */
import{b as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IMNE5ZGZ.js";import{b as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-7YNDBM7E.js";import{b as g,c as b,e as x}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-V5LIYTXY.js";import{b as d,c as l}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UBIVBF4G.js";import{Aa as _,a as s,b as u,e as r,h as n,k as m,p as h,q as c}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2MPFYRO.js";var t=class extends m{constructor(){super(...arguments);this._open=!1;this._title="";this._message="";this._confirmText="";this._cancelText="";this._danger=!1;this._inputLabel="";this._inputType="";this._options=null;this._inputValue="";this._check="";this._checked=!0;this._error="";this._busy=!1;this._submit=null;this._resolve=null;this._promptResolve=null;this._checkResolve=null}_show(e){this._title=e.title,this._message=e.message,this._confirmText=e.confirmText||"OK",this._cancelText=e.cancelText||"",this._danger=e.danger||!1,this._inputLabel=e.inputLabel||"",this._inputType=e.inputType||"",this._options=e.options&&e.options.length?e.options:null,this._inputValue=e.inputValue||"",this._check=e.check||"",this._checked=!0,this._submit=e.submit??null,this._error="",this._busy=!1,this._resolve=null,this._promptResolve=null,this._checkResolve=null,this._open=!0}confirm(e){return this._show(e),new Promise(i=>this._resolve=i)}confirmWithCheck(e){return this._show(e),new Promise(i=>this._checkResolve=i)}prompt(e){return this._show(e),new Promise(i=>this._promptResolve=i)}_cancel(){this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!1,value:""}),this._promptResolve=null),this._checkResolve?.({confirmed:!1,checked:!1}),this._checkResolve=null,this._resolve?.(!1),this._resolve=null}async _confirmAction(){let e=this.shadowRoot?.querySelector("input.field-input");if(e?.validity?.badInput){this._error=c("date_type_invalid",h(this.hass)),e.focus();return}if(this._submit&&this._promptResolve){if(this._busy)return;let i=this._promptResolve;this._busy=!0;let p=null;try{p=await this._submit(this._inputValue)}finally{this._promptResolve===i&&(this._busy=!1)}if(!this._open||this._promptResolve!==i)return;if(p){this._error=p,await this.updateComplete,this.shadowRoot?.querySelector(".field-input")?.focus();return}}this._open=!1,this._promptResolve&&(this._promptResolve({confirmed:!0,value:this._inputValue}),this._promptResolve=null),this._checkResolve?.({confirmed:!0,checked:this._checked}),this._checkResolve=null,this._resolve?.(!0),this._resolve=null}render(){if(!this._open)return n;let e=h(this.hass);return r`
      <ha-dialog open .headerTitle=${g(this._title)} .accessibleLabel=${b(this._title)} @closed=${this._cancel}>
        ${x(this._title)}
        <div class="content">
          ${this._message}
          ${this._check?v({cls:"confirm-check",checked:this._checked,onChange:i=>this._checked=i.target.checked},this._check):n}
          ${this._inputLabel?r`
            <!-- Native <input> rather than <ha-textfield>: HA loads
                 ha-textfield lazily for its own panels, so inside this custom
                 panel it can be unregistered and render with zero height —
                 the prompt then shows no field at all (caught live testing
                 the pause/replace prompts; same fix as complete-dialog). -->
            <label class="field">
              <span class="field-label">${this._inputLabel}</span>
              ${this._options?r`${f({cls:"field-input field-select",onChange:i=>this._inputValue=i.target.value},r`
                    ${this._options.map(i=>r`<option value=${i.value} ?selected=${i.value===this._inputValue}>${i.label}</option>`)}
                  `)}`:r`<input class="field-input"
                    type="${this._inputType||"text"}"
                    aria-invalid=${this._error?"true":"false"}
                    .value=${this._inputValue}
                    @input=${i=>{this._inputValue=i.target.value,this._error=""}} />`}
            </label>
            ${this._error?r`<div class="field-error" role="alert">${this._error}</div>`:n}
          `:n}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._cancel}>
            ${this._cancelText||c("cancel",e)}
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
    `}};t.styles=[_,u`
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
  `],s([d({attribute:!1})],t.prototype,"hass",2),s([l()],t.prototype,"_open",2),s([l()],t.prototype,"_title",2),s([l()],t.prototype,"_message",2),s([l()],t.prototype,"_confirmText",2),s([l()],t.prototype,"_cancelText",2),s([l()],t.prototype,"_danger",2),s([l()],t.prototype,"_inputLabel",2),s([l()],t.prototype,"_inputType",2),s([l()],t.prototype,"_options",2),s([l()],t.prototype,"_inputValue",2),s([l()],t.prototype,"_check",2),s([l()],t.prototype,"_checked",2),s([l()],t.prototype,"_error",2),s([l()],t.prototype,"_busy",2);customElements.get("maintenance-confirm-dialog")||customElements.define("maintenance-confirm-dialog",t);var k="maintenance-confirm-dialog",y="data-ms-lovelace-confirm";function R(){return document.querySelector("home-assistant")?.shadowRoot??document.body}function $(a){let o=R(),e=o.querySelector(`${k}[${y}]`);return e||(e=document.createElement(k),e.setAttribute(y,""),o.appendChild(e)),e.hass=a,e}function I(a,o){return $(a).confirm(o)}export{$ as a,I as b};
