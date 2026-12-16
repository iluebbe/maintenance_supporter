/*! maintenance_supporter frontend 2.127.0 */
import{a as s}from"./chunk-SRSXHD32.js";function i(e,t){let r=e,o=t;if(r===o||r.states===o.states)return!1;for(let a of new Set([...Object.keys(r),...Object.keys(o)]))if(a!=="states"&&r[a]!==o[a])return!1;return!0}function d(e,t){if(!e||e.length!==t.length)return!1;for(let r=0;r<t.length;r++)if(e[r]!==t[r])return!1;return!0}var n=class{constructor(t,r){this.host=t;this.reads=r;this._timer=0;this._lastDraw=0;this._asked=!1;t.addController(this)}drawNext(){this._asked=!0}hold(t){if(this._asked||!this.host.hasUpdated||t.size!==1||!t.has("hass"))return!1;let r=t.get("hass"),o=this.host.hass;if(!r||!o||!i(r,o))return!1;if(this.reads)return d(this._drawn,this.reads(o))?(this._held??=r,!0):!1;let a=1e3-(performance.now()-this._lastDraw);return a<=0?!1:(this._held??=r,this._timer||(this._timer=window.setTimeout(()=>{this._timer=0,this.host.requestUpdate()},a)),!0)}release(t){this._held&&(t.has("hass")||t.set("hass",this._held),this._held=void 0),this._timer&&(clearTimeout(this._timer),this._timer=0)}hostUpdate(){this._asked=!1}hostUpdated(){this._lastDraw=performance.now(),this.reads&&this.host.hass&&(this._drawn=this.reads(this.host.hass))}};function c(e){let t=window;t.customCards=t.customCards||[],t.customCards.some(r=>r.type===e.type)||t.customCards.push(e)}var h=s`
  ha-card { overflow: hidden; }
  .card-content {
    padding: 16px;
    display: flex; flex-direction: column;
    gap: 12px;
  }
  .header {
    display: flex; align-items: center; justify-content: space-between;
    gap: 12px;
  }
  .title {
    display: flex; align-items: center; gap: 8px;
    font-size: 16px; font-weight: 500;
  }
  .emoji { font-size: 20px; }

  /* Button family — primary action / muted-saved-state / link / icon-with-text */
  .btn {
    padding: 6px 12px; font-size: 13px;
    border-radius: var(--ha-border-radius-md, 8px); cursor: pointer;
    border: 1px solid var(--divider-color);
    background: var(--secondary-background-color, transparent);
    color: var(--primary-text-color);
    font-weight: 500;
    display: inline-flex; align-items: center; gap: 4px;
  }
  .btn:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .btn[disabled] { opacity: 0.5; cursor: not-allowed; }
  .btn.primary {
    background: var(--primary-color);
    color: var(--text-primary-color, white);
    border-color: var(--primary-color);
  }
  .btn.primary[disabled] { opacity: 0.6; }
  .btn.muted {
    background: transparent;
    color: var(--secondary-text-color);
    border-style: dashed;
  }
  .btn.muted[disabled] { opacity: 1; cursor: default; }
  .btn.muted ha-icon, .btn.primary ha-icon { --mdc-icon-size: 14px; }
  .btn.link {
    background: transparent; border: none; padding: 6px 4px;
    color: var(--primary-color); margin-left: auto;
  }
  .btn.link:hover { background: transparent; text-decoration: underline; }

  /* Error + loading states */
  .error {
    padding: 8px; border-radius: var(--ha-border-radius-md, 8px);
    background: rgba(211, 47, 47, 0.1);
    color: var(--error-color, #d32f2f); font-size: 13px;
  }
  .loading {
    padding: 24px; text-align: center;
    color: var(--secondary-text-color);
  }
`;export{n as a,c as b,h as c};
