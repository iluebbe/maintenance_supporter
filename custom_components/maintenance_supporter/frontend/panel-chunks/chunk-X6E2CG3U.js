/*! maintenance_supporter frontend 2.129.0 */
import{b as p,c as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UBIVBF4G.js";import{a as r,b as v,e as s,ga as f,h as d,k as b,q as l}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2MPFYRO.js";function k(n){let t=f("2001-02-03",n).match(/\d+/g)||[],e=$=>t.findIndex(x=>Number(x)===$),o=e(2001),c=e(2),h=e(3);return o===0?"YMD":c>=0&&h>=0&&c<h?"MDY":"DMY"}function m(n,i,t){if(n<1e3||n>9999||i<1||i>12||t<1||t>31)return null;let e=new Date(n,i-1,t);return e.getFullYear()!==n||e.getMonth()!==i-1||e.getDate()!==t?null:`${n}-${String(i).padStart(2,"0")}-${String(t).padStart(2,"0")}`}function g(n){return n.normalize("NFKC").replace(/[\u200e\u200f\u061c]/g,"").trim().replace(/\s*г\.?$/,"").replace(/\s*([./-])\s*/g,"$1").replace(/\.$/,"")}function y(n,i){let t=g(n),e;if(e=t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))return m(+e[1],+e[2],+e[3]);if(e=t.match(/^(\d{4})$/))return m(+e[1],1,1);if(e=t.match(/^(\d{1,2})[./](\d{4})$/))return m(+e[2],+e[1],1);if(e=t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))return m(+e[3],+e[2],+e[1]);if(e=t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)){let o=+e[1],c=+e[2],h=+e[3];return k(i)==="MDY"?m(h,o,c):m(h,c,o)}return null}function _(n,i){if(i)switch(n){case"date":return i.split("T")[0];case"time":return i.length===5?`${i}:00`:i;case"datetime":{let[t,e="00:00:00"]=i.split("T");return`${t} ${e.length===5?`${e}:00`:e}`}}}function w(n,i){if(typeof i!="string"||!i)return"";switch(n){case"date":return i.slice(0,10);case"time":return i.slice(0,5);case"datetime":{let[t,e="00:00:00"]=i.split(" ");return`${t}T${e.length===5?`${e}:00`:e}`}}}var a=class extends b{constructor(){super(...arguments);this.kind="date";this.label="";this.value="";this.clearable=!1;this.disabled=!1;this.required=!1;this.lang="en";this.compact=!1;this.monthEnd=!1;this._typing=!1;this._typed="";this._typedInvalid=!1;this._byHand=!1;this._editing=!1;this._pickerWanted=!1;this._pickerShown=!1}get invalid(){return this._typedInvalid}settle(){return this._byHand&&(this.compact&&this.kind==="date"?this._commitCompact():this._commitTyped()),!this._typedInvalid}focus(){this.shadowRoot?.querySelector("input.typed, ha-selector:not(.out-of-sight)")?.focus()}_parse(t){let e=this.monthEnd?g(t).match(/^(\d{1,2})[./-](\d{4}|\d{2})$/):null;if(e){let o=Number(e[1]),c=e[2].length===2?2e3+Number(e[2]):Number(e[2]);if(o<1||o>12||c<1e3)return null;let h=new Date(c,o,0).getDate();return`${c}-${String(o).padStart(2,"0")}-${String(h).padStart(2,"0")}`}return y(t,this.lang)}_compactText(){return this._editing?this._typed:this.value?f(this.value,this.lang):""}_onCompactFocus(t){if(this._editing)return;this._typed=this.value?f(this.value,this.lang):"",this._byHand=!1,this._editing=!0;let e=t.target;this.updateComplete.then(()=>e?.select())}_commitCompact(){if(!this._editing)return;let t=this._typed.trim(),e=this.value?f(this.value,this.lang):"";if(t===e||!t&&!this.clearable){this._editing=!1,this._typedInvalid=!1;return}if(!t){this._editing=!1,this._typedInvalid=!1,this._emit("");return}let o=this._parse(t);if(!o){this._typedInvalid=!0;return}this._editing=!1,this._typedInvalid=!1,this._emit(o)}_onCompactKey(t){t.key==="Enter"?this._commitCompact():t.key==="Escape"&&this._editing&&(t.preventDefault(),t.stopPropagation(),this._editing=!1,this._typedInvalid=!1)}async _pick(){this._editing=!1,this._typedInvalid=!1,this._pickerWanted=!0,await this.updateComplete;for(let t=0;t<25;t++){let e=this.shadowRoot?.querySelector("ha-selector")?.shadowRoot?.querySelector("ha-selector-date")?.shadowRoot?.querySelector("ha-date-input")?.shadowRoot?.querySelector("ha-input, ha-textfield");if(e){e.click();return}await new Promise(o=>setTimeout(o,80))}this._pickerShown=!0}_onPicked(t){this._onSelectorChange(t),this._pickerShown=!1}_startTyping(){this._typed=this.value,this._byHand=!1,this._typedInvalid=!1,this._typing=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input.typed")?.focus())}_commitTyped(){if(!this._typing)return;if(!this._typed.trim()){this._typing=!1;return}let t=y(this._typed,this.lang);if(!t){this._typedInvalid=!0;return}this._typing=!1,this._typedInvalid=!1,this._emit(t)}_onTypedKey(t){t.key==="Enter"?(t.preventDefault(),this._commitTyped()):t.key==="Escape"&&(t.preventDefault(),t.stopPropagation(),this._typing=!1,this._typedInvalid=!1)}_selector(){switch(this.kind){case"date":return{date:{}};case"time":return{time:{no_second:!0}};case"datetime":return{datetime:{}}}}_onSelectorChange(t){t.stopPropagation(),this._emit(w(this.kind,t.detail?.value))}_clear(){this._emit("")}_emit(t){t!==this.value&&(this.value=t,this.dispatchEvent(new CustomEvent("value-changed",{bubbles:!0,composed:!0,detail:{value:t}})))}_renderCompact(){let t=s`<ha-selector
      class=${this._pickerShown?"":"out-of-sight"}
      .hass=${this.hass}
      .selector=${this._selector()}
      .value=${_(this.kind,this.value)}
      .disabled=${this.disabled}
      @value-changed=${this._onPicked}
    ></ha-selector>`;return s`
      <div class="field">
        ${this.label?s`<span class="label">${this.label}${this.required?s`<span class="req">*</span>`:d}</span>`:d}
        <div class="row ${this._pickerShown?"":"box"} ${this._typedInvalid?"invalid":""}">
          ${this._pickerShown?s`${t}
                <button type="button" class="type-toggle" title=${l("date_type_toggle",this.lang)} aria-label=${l("date_type_toggle",this.lang)}
                  @click=${()=>this._pickerShown=!1}>
                  <ha-icon icon="mdi:keyboard-outline"></ha-icon>
                </button>`:s`<input class="typed" type="text" autocomplete="off"
                  .value=${this._compactText()}
                  ?disabled=${this.disabled}
                  aria-invalid=${this._typedInvalid?"true":"false"}
                  @focus=${this._onCompactFocus}
                  @input=${e=>{this._typed=e.target.value,this._byHand=!0,this._editing=!0,this._typedInvalid=!1}}
                  @keydown=${this._onCompactKey}
                  @blur=${this._commitCompact} />
                ${this.clearable&&this.value&&!this.disabled?s`<button type="button" class="clear" title=${l("clear",this.lang)} aria-label=${l("clear",this.lang)} @click=${this._clear}>
                      <ha-icon icon="mdi:close"></ha-icon>
                    </button>`:d}
                ${this.disabled?d:s`<button type="button" class="pick" title=${l("date_pick_toggle",this.lang)} aria-label=${l("date_pick_toggle",this.lang)}
                      @click=${()=>{this._pick()}}>
                      <ha-icon icon="mdi:calendar"></ha-icon>
                    </button>`}
                ${this._pickerWanted?t:d}`}
        </div>
        ${this._typedInvalid?s`<span class="helper invalid">${l("date_type_invalid",this.lang)}</span>`:this.helper?s`<span class="helper">${this.helper}</span>`:d}
      </div>
    `}render(){return this.compact&&this.kind==="date"?this._renderCompact():s`
      <div class="field">
        ${this.label?s`<span class="label">${this.label}${this.required?s`<span class="req">*</span>`:d}</span>`:d}
        <div class="row">
          ${this._typing?s`<input class="typed" type="text" inputmode="numeric" autocomplete="off"
                .value=${this._typed}
                placeholder=${f("1978-03-15",this.lang)}
                aria-invalid=${this._typedInvalid?"true":"false"}
                @input=${t=>{this._typed=t.target.value,this._byHand=!0,this._typedInvalid=!1}}
                @keydown=${this._onTypedKey}
                @blur=${this._commitTyped} />`:s`<ha-selector
                .hass=${this.hass}
                .selector=${this._selector()}
                .value=${_(this.kind,this.value)}
                .required=${this.required}
                .disabled=${this.disabled}
                @value-changed=${this._onSelectorChange}
              ></ha-selector>`}
          ${this.kind==="date"&&!this.disabled&&!this._typing?s`<button type="button" class="type-toggle" title=${l("date_type_toggle",this.lang)} aria-label=${l("date_type_toggle",this.lang)} @click=${this._startTyping}>
                <ha-icon icon="mdi:keyboard-outline"></ha-icon>
              </button>`:d}
          ${this.clearable&&this.value&&!this.disabled&&!this._typing?s`<button type="button" class="clear" title=${l("clear",this.lang)} aria-label=${l("clear",this.lang)} @click=${this._clear}>
                <ha-icon icon="mdi:close"></ha-icon>
              </button>`:d}
        </div>
        ${this._typedInvalid?s`<span class="helper invalid">${l("date_type_invalid",this.lang)}</span>`:this.helper?s`<span class="helper">${this.helper}</span>`:d}
      </div>
    `}};a.styles=v`
    :host { display: block; }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .label {
      font-size: 12px;
      color: var(--secondary-text-color, #888);
      font-weight: 500;
    }
    .req { color: var(--error-color, #f44336); margin-left: 2px; }
    .row {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    ha-selector {
      flex: 1;
      min-width: 0;
    }
    /* compact: one box the size of the inputs beside it, the buttons
       inside. Two dates side by side then end at the same place, whether
       one of them can be cleared or not. */
    :host([compact]) .row.box {
      position: relative;
      box-sizing: border-box;
      height: var(--ms-field-height, 36px);
      gap: 0;
      padding-inline-end: 3px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: var(--ms-field-radius, 6px);
      /* a dialog's fields are filled: its date field is filled like them */
      background: var(--ms-field-bg, var(--card-background-color, #fff));
    }
    :host([compact]) .row.box.invalid {
      border-color: var(--error-color, #f44336);
    }
    :host([compact]) .row.box:has(input.typed:focus) {
      outline: 2px solid var(--primary-color);
      outline-offset: -1px;
    }
    :host([compact]) .row.box input.typed {
      height: 100%;
      padding: 0 4px 0 10px;
      border: none;
      border-radius: 6px;
      background: transparent;
      font-size: 14px;
      outline: none;
    }
    :host([compact]) .clear,
    :host([compact]) .type-toggle,
    :host([compact]) .pick {
      width: 28px;
      height: 28px;
      --mdc-icon-size: 18px;
    }
    /* Home Assistant's picker, there to be clicked from the button: it
       takes no room and no tab stop of its own shows. */
    ha-selector.out-of-sight {
      position: absolute;
      width: 0;
      height: 0;
      overflow: hidden;
      visibility: hidden;
      pointer-events: none;
    }
    .clear, .type-toggle, .pick {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: var(--secondary-text-color);
      cursor: pointer;
      --mdc-icon-size: 20px;
    }
    .clear:hover, .type-toggle:hover, .pick:hover { background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.08); }
    .clear:focus-visible, .type-toggle:focus-visible, .pick:focus-visible { outline: 2px solid var(--primary-color); }
    /* The dialogs' .field-help: one help-text style (#216). */
    .helper {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .helper.invalid { color: var(--error-color, #f44336); }
    input.typed {
      flex: 1;
      min-width: 0;
      height: 40px;
      box-sizing: border-box;
      padding: 0 12px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
    }
    input.typed[aria-invalid="true"] { border-color: var(--error-color, #f44336); }
    input.typed:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; }
  `,r([p({attribute:!1})],a.prototype,"hass",2),r([p()],a.prototype,"kind",2),r([p()],a.prototype,"label",2),r([p()],a.prototype,"value",2),r([p()],a.prototype,"helper",2),r([p({type:Boolean})],a.prototype,"clearable",2),r([p({type:Boolean})],a.prototype,"disabled",2),r([p({type:Boolean})],a.prototype,"required",2),r([p()],a.prototype,"lang",2),r([p({type:Boolean,reflect:!0})],a.prototype,"compact",2),r([p({type:Boolean,attribute:"month-end"})],a.prototype,"monthEnd",2),r([u()],a.prototype,"_typing",2),r([u()],a.prototype,"_typed",2),r([u()],a.prototype,"_typedInvalid",2),r([u()],a.prototype,"_editing",2),r([u()],a.prototype,"_pickerWanted",2),r([u()],a.prototype,"_pickerShown",2);customElements.get("ms-date-field")||customElements.define("ms-date-field",a);
