/*! maintenance_supporter frontend 2.127.0 */
import{a as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-D7D3DMWE.js";import{b as d,c as l}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-DB6TOECN.js";import{a as r,b as u,e as a,h as p,k as h,q as n,ya as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Z34GOEYN.js";var i=class extends h{constructor(){super(...arguments);this.value="";this.lang="en";this._credit=!1;this._amount=""}willUpdate(t){if(!t.has("value"))return;let e=(this.value??"").trim();if(e===this._signed())return;let o=parseFloat(e);if(e===""||Number.isNaN(o)){this._amount="",this._credit=!1;return}this._credit=o<0,this._amount=String(Math.abs(o))}_signed(){let t=this._amount.trim();return t===""?"":this._credit?`-${t}`:t}_emit(){this.value=this._signed(),this.dispatchEvent(new CustomEvent("value-changed",{detail:{value:this.value},bubbles:!0,composed:!0}))}_setCredit(t){this._credit!==t&&(this._credit=t,this._emit())}_onInput(t){let e=t.target.value;e.startsWith("-")&&(this._credit=!0),this._amount=e.replace(/^-+/,""),this._emit()}render(){let t=this.lang;return a`
      <div class="wrap">
        <div class="sign" role="group">
          <button type="button" class="kind cost ${this._credit?"":"on"}" aria-pressed=${String(!this._credit)}
            @click=${()=>this._setCredit(!1)}>${n("cost",t)}</button>
          <button type="button" class="kind credit ${this._credit?"on":""}" aria-pressed=${String(this._credit)}
            @click=${()=>this._setCredit(!0)}>${n("cost_kind_credit",t)}</button>
        </div>
        <input type="number" step="0.01" min="0" inputmode="decimal" class="field-input amount"
          .value=${v(this._amount)} @input=${this._onInput} />
      </div>
      ${this._credit?a`<div class="hint">${n("cost_credit_hint",t)}</div>`:p}
    `}};i.styles=[m,u`
      :host { display: block; }
      .wrap { display: flex; flex-wrap: wrap; gap: 8px; align-items: stretch; }
      .sign {
        display: inline-flex;
        min-height: 32px;
        flex: none;
        border: 1px solid var(--divider-color);
        border-radius: var(--ha-border-radius-md, 8px);
        overflow: hidden;
      }
      .kind {
        font: inherit;
        font-size: 13px;
        padding: 0 10px;
        border: none;
        background: transparent;
        color: var(--secondary-text-color);
        cursor: pointer;
      }
      .kind.on { background: var(--primary-color); color: var(--text-primary-color, #fff); }
      .kind.credit.on { background: var(--success-color, #4caf50); }
      .amount { flex: 1 1 88px; width: 88px; min-width: 0; }
      .hint { margin-top: 4px; font-size: 12px; color: var(--secondary-text-color); }
    `],r([d()],i.prototype,"value",2),r([d()],i.prototype,"lang",2),r([l()],i.prototype,"_credit",2),r([l()],i.prototype,"_amount",2);customElements.get("ms-cost-input")||customElements.define("ms-cost-input",i);function $(c){let s=(c??"").trim();if(s==="")return null;let t=Number(s.replace(",","."));return!Number.isFinite(t)||t<0?null:Math.round(t)}export{$ as a};
