/*! maintenance_supporter frontend 2.129.0 */
import{a as o}from"./chunk-D2RONGLD.js";function d(r,t){let e=r,s=t;if(e===s||e.states===s.states)return!1;for(let a of new Set([...Object.keys(e),...Object.keys(s)]))if(a!=="states"&&e[a]!==s[a])return!1;return!0}function l(r,t){if(!r||r.length!==t.length)return!1;for(let e=0;e<t.length;e++)if(r[e]!==t[e])return!1;return!0}var n=class{constructor(t,e){this.host=t;this.reads=e;this._timer=0;this._lastDraw=0;this._asked=!1;this._drawnAway=!1;t.addController(this)}drawNext(){this._asked=!0}hold(t){if(this._asked||!this.host.hasUpdated||t.size!==1||!t.has("hass"))return!1;let e=t.get("hass"),s=this.host.hass;if(!e||!s||!d(e,s))return!1;if(this.reads)return l(this._drawn,this.reads(s))?(this._held??=e,!0):!1;let a=1e3-(performance.now()-this._lastDraw);return a<=0?!1:(this._held??=e,!this._timer&&this.host.isConnected!==!1&&(this._timer=window.setTimeout(()=>{this._timer=0,this.host.requestUpdate()},a)),!0)}release(t){this._held&&(t.has("hass")||t.set("hass",this._held),this._held=void 0),this._timer&&(clearTimeout(this._timer),this._timer=0)}hostDisconnected(){this._timer&&(clearTimeout(this._timer),this._timer=0)}hostConnected(){!this._held&&!this._drawnAway||(this._drawnAway=!1,this.host.requestUpdate("hass"))}hostUpdate(){this._asked=!1}hostUpdated(){this._lastDraw=performance.now(),this.host.isConnected===!1&&(this._drawnAway=!0),this.reads&&this.host.hass&&(this._drawn=this.reads(this.host.hass))}};function p(r){let t=window;t.customCards=t.customCards||[],t.customCards.some(e=>e.type===r.type)||t.customCards.push(r)}var i=class{constructor(t,e){this.read=t;this.busy=e;this._askedAt=0;this._out=!1;this._failed=!1}sync(){this._out||this._askedAt&&(Date.now()-this._askedAt<(this._failed?5e3:6e4)||this.busy())||this.run()}async run(){this._out=!0;try{this._failed=!await this.read()}finally{this._out=!1,this._askedAt=Date.now()}}};var m=o`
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
`;export{n as a,p as b,i as c,m as d};
