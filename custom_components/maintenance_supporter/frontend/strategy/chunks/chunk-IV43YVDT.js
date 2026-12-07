/*! maintenance_supporter frontend 2.126.1 */
import{a as s,b as a}from"./chunk-3AYTO5T5.js";import{a as c,d as i,g as d,i as l}from"./chunk-6JGTGZLC.js";import{a as e}from"./chunk-SRQZ5APD.js";async function u(o,r,n=300){return(await o.connection.sendMessagePromise({type:"auth/sign_path",path:r,expires:n})).path}async function p(o,r,n=300){return u(o,`/api/maintenance_supporter/document/${r}`,n)}var t=class extends l{constructor(){super(...arguments);this.docId="";this._url="";this._failed=!1;this._signedFor=""}updated(){this.hass&&this.docId&&this._signedFor!==this.docId&&(this._signedFor=this.docId,this._url="",this._failed=!1,this._sign())}async _sign(){try{this._url=await p(this.hass,this.docId)}catch{this._failed=!0}}render(){return this._failed||!this.docId?d:this._url?i`
      <a href=${this._url} target="_blank" rel="noopener" class="wrap">
        <img src=${this._url} alt="" loading="lazy"
          @error=${()=>this._failed=!0} />
      </a>`:i`<div class="ph"></div>`}};t.styles=c`
    .wrap { display: inline-block; margin-top: 4px; }
    /* #161: uniform 96px tiles — several photos sit in a strip, so a
       tiny or portrait shot must not collapse its slot. */
    img {
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: var(--ms-radius-6, 6px);
      display: block;
      border: 1px solid var(--divider-color);
      box-sizing: border-box;
    }
    .ph {
      width: 96px;
      height: 96px;
      border-radius: var(--ms-radius-6, 6px);
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      margin-top: 4px;
    }
  `,e([s({attribute:!1})],t.prototype,"hass",2),e([s()],t.prototype,"docId",2),e([a()],t.prototype,"_url",2),e([a()],t.prototype,"_failed",2);customElements.get("maintenance-history-photo")||customElements.define("maintenance-history-photo",t);
