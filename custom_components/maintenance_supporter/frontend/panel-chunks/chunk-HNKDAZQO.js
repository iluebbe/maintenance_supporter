/*! maintenance_supporter frontend 2.129.1 */
import{e as n,f as p}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BS5HJAJU.js";import{b as e,c as o}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-X6IPDB6Z.js";import{a as s,b as d,e as r,h as a,k as h}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IWUBSTD3.js";var c=6e4,i=class extends h{constructor(){super(...arguments);this.docId="";this._url="";this._failed=!1;this._signedFor="";this._resignedAt=0;this._onImageError=()=>{if(this._resignedAt&&Date.now()-this._resignedAt<c){this._failed=!0;return}this._resignedAt=Date.now(),this._sign()};this._open=t=>{t.preventDefault(),p(this.hass,this.docId).catch(()=>{})}}updated(){this.hass&&this.docId&&this._signedFor!==this.docId&&(this._signedFor=this.docId,this._url="",this._failed=!1,this._resignedAt=0,this._sign())}async _sign(){let t=this.docId;try{let l=await n(this.hass,t);t===this.docId&&(this._url=l)}catch{t===this.docId&&(this._failed=!0)}}render(){return this._failed||!this.docId?a:this._url?r`
      <a href=${this._url} target="_blank" rel="noopener" class="wrap" @click=${this._open}>
        <img src=${this._url} alt="" loading="lazy" @error=${this._onImageError} />
      </a>`:r`<div class="ph"></div>`}};i.styles=d`
    .wrap { display: inline-block; margin-top: 4px; }
    /* #161: uniform 96px tiles — several photos sit in a strip, so a
       tiny or portrait shot must not collapse its slot. */
    img {
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: var(--ha-border-radius-md, 8px);
      display: block;
      border: 1px solid var(--divider-color);
      box-sizing: border-box;
    }
    .ph {
      width: 96px;
      height: 96px;
      border-radius: var(--ha-border-radius-md, 8px);
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      margin-top: 4px;
    }
  `,s([e({attribute:!1})],i.prototype,"hass",2),s([e()],i.prototype,"docId",2),s([o()],i.prototype,"_url",2),s([o()],i.prototype,"_failed",2);customElements.get("maintenance-history-photo")||customElements.define("maintenance-history-photo",i);
