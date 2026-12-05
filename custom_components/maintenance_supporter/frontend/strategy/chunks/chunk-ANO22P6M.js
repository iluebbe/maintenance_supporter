/*! maintenance_supporter frontend 2.126.0 */
import{a as s,b as a}from"./chunk-4PNLQQ6F.js";import{a as d,d as n,g as l,i as c}from"./chunk-XAL5WHOE.js";import{a as e}from"./chunk-JFMNBSWZ.js";async function m(o,r,i=300){return(await o.connection.sendMessagePromise({type:"auth/sign_path",path:r,expires:i})).path}async function p(o,r,i=300){return m(o,`/api/maintenance_supporter/document/${r}`,i)}var t=class extends c{constructor(){super(...arguments);this.docId="";this._url="";this._failed=!1;this._signedFor=""}updated(){this.hass&&this.docId&&this._signedFor!==this.docId&&(this._signedFor=this.docId,this._url="",this._failed=!1,this._sign())}async _sign(){try{this._url=await p(this.hass,this.docId)}catch{this._failed=!0}}render(){return this._failed||!this.docId?l:this._url?n`
      <a href=${this._url} target="_blank" rel="noopener" class="wrap">
        <img src=${this._url} alt="" loading="lazy"
          @error=${()=>this._failed=!0} />
      </a>`:n`<div class="ph"></div>`}};t.styles=d`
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
