/*! maintenance_supporter frontend 2.127.0 */
import{b as P}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7VC4YB5H.js";import{b as R,c as K,d as j}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VD7TYJD2.js";import{a as I,b as J,c as X}from"/maintenance_supporter_cardfiles/card-chunks/chunk-YKR7KFCB.js";import{b as B,c as z,e as N,f as D}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SEH7MUFU.js";import{a as Z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-P4BLIMKR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-EGLQORII.js";import{a as T}from"/maintenance_supporter_cardfiles/card-chunks/chunk-EBLC43TM.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-55SA7CI4.js";import{b as V,c as U,e as Y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UMSZH6LX.js";import{a as C}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VYW7M77Y.js";import{a as h,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UIPIMHGM.js";import{D as q,K as G,L as Q,X as x,Y as W,a as r,b,e as o,h as l,j as $,w as E,x as s}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CKVIATEG.js";var M=V(class extends U{constructor(){super(...arguments),this.key=l}render(a,u){return this.key=a,u}update(a,[u,t]){return u!==this.key&&(Y(a),this.key=u),t}});var rt=new Set([8,12,13,14]),tt=a=>a.normalize("NFKC");function O(a){let u=(a??"").replace(/[\s-]/g,"");if(!/^\p{Nd}+$/u.test(u))return null;let t=tt(u);if(!/^\d+$/.test(t)||!rt.has(t.length))return null;let e=0;for(let i=t.length-2,n=2;i>=0;i--,n++)e+=Number(t[i])*(n%2===0?3:1);return(10-e%10)%10===Number(t[t.length-1])?t:null}function et(a){return a.padStart(14,"0")}function st(a){let u=[a.gtin,...a.alt_gtins??[]].filter(t=>typeof t=="string"&&t!=="");return[...new Set(u.map(t=>et(tt(t))))]}function it(a,u,t){let e=u.trim();if(!e)return{rows:[...a],code:null};let i=e.toLocaleLowerCase().split(/\s+/).filter(Boolean),n=y=>a.filter(f=>{let p=[...t(f),...y?[f.gtin,...f.alt_gtins??[]]:[]].filter(Boolean).join(" ").toLocaleLowerCase();return i.every(v=>p.includes(v))}),m=O(e);if(m){let y=et(m),f=a.filter(v=>st(v).includes(y));if(f.length)return{rows:f,code:m};let p=n(!1);return p.length?{rows:p,code:null}:{rows:[],code:m}}return{rows:n(!0),code:null}}var L=b`
  button.part-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: inherit;
    font-size: var(--part-pill-font-size, 12px);
    font-weight: 400;
    padding: 2px var(--part-pill-pad, 10px);
    /* a host makes them taller where a finger has to hit them */
    min-height: var(--part-pill-height, 28px);
    border-radius: 999px;
    border: 1px solid var(--divider-color, #ccc);
    background: transparent;
    color: var(--secondary-text-color);
    cursor: pointer;
    white-space: nowrap;
  }
  button.part-pill:hover {
    border-color: var(--primary-color);
    color: var(--primary-color);
  }
  button.part-pill ha-icon {
    --mdc-icon-size: 16px;
  }
  /* the pill whose form a host shows below its row */
  :host([current]) button.part-pill {
    border-color: var(--primary-color);
    color: var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 10%, transparent);
  }
`,H=b`
  .part-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    max-width: 560px;
    margin: 6px 0 4px;
    padding: 12px;
    border: 1px solid var(--divider-color);
    border-radius: 10px;
    background: var(--card-background-color, #fff);
    font-size: 14px;
    font-weight: 400;
    text-align: start;
  }
  .part-form .grid {
    display: grid;
    gap: 8px 10px;
    align-items: end;
  }
  .part-form .f {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 4px;
    min-width: 0;
  }
  .part-form .f > span {
    font-size: 12px;
    line-height: 1.3;
    color: var(--secondary-text-color);
  }
  .part-form input {
    box-sizing: border-box;
    width: 100%;
    height: 36px;
    padding: 0 10px;
    font: inherit;
    font-size: 14px;
    border: 1px solid var(--divider-color);
    border-radius: 6px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
  }
  .part-form input:focus {
    outline: 2px solid var(--primary-color);
    outline-offset: -1px;
  }
  .part-form input.invalid {
    border-color: var(--error-color, #f44336);
  }
  /* what the form leaves out until asked for: the day, an expiry date, a note */
  .part-form .more {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  .part-form .add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
    color: var(--primary-color);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }
  .part-form .add ha-icon {
    --mdc-icon-size: 16px;
  }
  .part-form .note,
  .part-form .adds,
  .part-form .unit {
    font-size: 12px;
    line-height: 1.4;
    color: var(--secondary-text-color);
  }
  /* what the booking does on the left, the two buttons on the right; the
     buttons keep the right edge when the line wraps */
  .part-form .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
  }
  .part-form .actions {
    display: flex;
    gap: 8px;
    margin-inline-start: auto;
  }
  /* Home Assistant's buttons, as high as the fields beside them */
  .part-form .actions ha-button {
    --ha-button-height: 36px;
  }
  .part-form .actions ha-icon {
    --mdc-icon-size: 18px;
    margin-inline-end: 4px;
  }
`;function ot(a){let u=a.package_size;return typeof u=="number"&&Number.isFinite(u)&&u>0?u:1}var _=class extends ${constructor(){super();this.notBooked=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._invalid=!1;this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return E(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"use"},bubbles:!0,composed:!0}))}_start(){this._qty=String(ot(this.sparePart)),this._invalid=!1,this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}async _use(){if(this._busy)return;let t=parseFloat(this._qty);if(!Number.isFinite(t)||t<=0){this._invalid=!0;return}this._invalid=!1;let e=await C(this,{type:"maintenance_supporter/part/use",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t},{busy:i=>{this._busy=i},onError:i=>{this._error=i}});e!==void 0&&(this.dispatchEvent(new CustomEvent("part-used",{detail:{partId:this.sparePart.id,stock:e?.stock??0,restoring:e?.restoring??0},bubbles:!0,composed:!0})),this._close())}render(){let t=this._lang;if(!this.formOnly)return o`<button class="use-pill part-pill" title=${s("part_use_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:package-variant-minus"></ha-icon>${s("part_use",t)}
      </button>`;if(!this._open)return l;let e=this.sparePart.stock,i=typeof e=="number"&&parseFloat(this._qty)>e;return o`
      <div class="part-form use-form">
        <div class="foot">
          <label class="amount">
            <span class="f-label">${s("part_use_how_many",t)}</span>
            <span class="use-field">
              <input
                class=${this._invalid?"invalid":""}
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                .value=${S(this._qty)}
                @input=${n=>this._qty=n.target.value}
                @keydown=${P(()=>{this._use()},()=>this._close())}
              />
              ${this.sparePart.unit?o`<span class="unit">${W(this.sparePart.unit,t)}</span>`:l}
            </span>
          </label>
          <span class="actions">
            <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel use-cancel" @click=${()=>this._close()}>${s("cancel",t)}</ha-button>
            <ha-button size="small" appearance="accent" class="use-pill part-pill confirm" title=${s("part_use_hint",t)} .disabled=${this._busy} @click=${()=>this._use()}>
              <ha-icon icon="mdi:check"></ha-icon>${s("part_use",t)}
            </ha-button>
          </span>
        </div>
        ${i?o`<div class="note over-stock" role="status">${s("part_over_stock",t).replace("{qty}",x(e,this.sparePart.unit,t))}</div>`:l}
        ${this.notBooked?o`<div class="note">${s("part_use_not_booked",t)}</div>`:l}
        ${this._error?T("error",this._error):l}
      </div>
    `}};_.styles=[L,H,b`
    :host {
      display: inline-flex;
      max-width: 100%;
      white-space: normal;
    }
    :host([form-only]) {
      display: block;
      width: 100%;
      min-width: 0;
    }
    /* one line: how much on the left, the two buttons on the right, and
       no further apart than a glance */
    .use-form {
      max-width: 380px;
    }
    .use-form .foot {
      align-items: flex-end;
    }
    .amount {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .f-label {
      font-size: 12px;
      line-height: 1.3;
      color: var(--secondary-text-color);
    }
    .use-field {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .use-field input {
      width: 96px;
    }
    .use-form .over-stock {
      color: color-mix(in srgb, var(--warning-color, #ff9800) 55%, var(--primary-text-color, #212121));
    }
  `],r([h({attribute:!1})],_.prototype,"hass",2),r([h({attribute:!1})],_.prototype,"entryId",2),r([h({attribute:!1})],_.prototype,"sparePart",2),r([h({type:Boolean})],_.prototype,"notBooked",2),r([h({type:Boolean,attribute:"form-only",reflect:!0})],_.prototype,"formOnly",2),r([h({type:Boolean,reflect:!0})],_.prototype,"current",2),r([d()],_.prototype,"_open",2),r([d()],_.prototype,"_qty",2),r([d()],_.prototype,"_invalid",2),r([d()],_.prototype,"_busy",2),r([d()],_.prototype,"_error",2);customElements.get("ms-part-use")||customElements.define("ms-part-use",_);function nt(a){return N(a)}var w=a=>a.trim()===""?NaN:parseFloat(a),c=class extends ${constructor(){super();this.currencySymbol="\u20AC";this.onUse=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._price="";this._total="";this._date="";this._dateShown=!1;this._expires="";this._expiresShown=!1;this._expiresAuto=!1;this._notes="";this._notesShown=!1;this._invalid="";this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return E(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"buy"},bubbles:!0,composed:!0}))}_start(){let t=this.sparePart;this._qty=String(nt(t)),this._price=typeof t.cost=="number"?String(t.cost):"",this._total="",this._followPrice(),this._date=q(),this._dateShown=!1,this._expires=t.reuse?"":I(this._date,t.shelf_life_days),this._expiresAuto=this._expires!=="",this._expiresShown=this._expires!=="",this._notes="",this._notesShown=!1,this._invalid="",this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input.qty")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_followPrice(){let t=w(this._qty),e=w(this._price);Number.isFinite(t)&&Number.isFinite(e)?this._total=String(z(t*e)):this._price.trim()===""&&(this._total="")}_followTotal(){let t=w(this._qty),e=w(this._total);Number.isFinite(t)&&t>0&&Number.isFinite(e)?this._price=String(z(e/t)):this._total.trim()===""&&(this._price="")}async _record(){if(this._busy)return;let t=w(this._qty),e=w(this._total);if(!Number.isFinite(t)||t<=0){this._invalid="qty";return}if(this._total.trim()!==""&&(!Number.isFinite(e)||e<0)){this._invalid="total";return}if(Z(this.shadowRoot))return;if(this._expires&&this._expires<(this._date||q())){this._invalid="expires",this._error=s("part_expires_too_early",this._lang);return}this._invalid="";let i={type:"maintenance_supporter/part/purchase",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t};this._total.trim()!==""&&(i.cost=z(e)),this._date&&this._date!==q()&&(i.date=this._date),this._expires?i.expires=this._expires:!this.sparePart.reuse&&this.sparePart.shelf_life_days&&(i.expires=null),this._notes.trim()&&(i.notes=this._notes.trim());let n=await C(this,i,{busy:m=>{this._busy=m},onError:m=>{this._error=m}});n!==void 0&&(this.dispatchEvent(new CustomEvent("part-bought",{detail:{partId:this.sparePart.id,stock:n?.stock??0},bubbles:!0,composed:!0})),this._close())}_keys(t){t.target?.tagName==="INPUT"&&P(()=>{this._record()},()=>this._close())(t)}_add(t){t==="date"?this._dateShown=!0:t==="expires"?this._expiresShown=!0:this._notesShown=!0;let e=t==="notes"?"input.notes-input":`.f.${t==="date"?"bought-on":"expires"} ms-date-field`;this.updateComplete.then(()=>{let i=this.shadowRoot?.querySelector(e);(i?.shadowRoot?.querySelector("input")??i)?.focus()})}render(){let t=this._lang;if(!this.formOnly)return o`<button class="buy-pill part-pill" title=${s("part_bought_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:cart-plus"></ha-icon>${s("part_bought",t)}
      </button>`;if(!this._open)return l;let e=this.sparePart,i=typeof e.package_size=="number"&&e.package_size>0?e.package_size:null,n=w(this._qty),m=this.currencySymbol,y=!e.reuse,f=[];return this._dateShown||f.push(["date","mdi:calendar-edit",s("part_bought_other_day",t)]),y&&!this._expiresShown&&f.push(["expires","mdi:timer-sand",s("part_expires_add",t)]),this._notesShown||f.push(["notes","mdi:note-plus-outline",s("part_bought_add_note",t)]),o`
      <div class="part-form buy-form" @keydown=${p=>this._keys(p)}>
        <div class="grid amounts">
          <label class="f">
            <span>${i?s("part_bought_packages",t).replace("{size}",x(i,e.unit,t)):s("part_bought_quantity",t)}</span>
            <input class="qty ${this._invalid==="qty"?"invalid":""}" type="number" min="0" step="any" inputmode="decimal"
              .value=${S(this._qty)}
              @input=${p=>{this._qty=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${i?s("part_bought_price_package",t):s("part_bought_price_each",t)} (${m})</span>
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${S(this._price)}
              @input=${p=>{this._price=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${s("part_bought_total",t)} (${m})</span>
            <input class="total ${this._invalid==="total"?"invalid":""}" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${S(this._total)}
              @input=${p=>{this._total=p.target.value,this._followTotal()}} />
          </label>
        </div>
        ${this._dateShown||y&&this._expiresShown?o`<div class="grid dates">
              ${this._dateShown?o`<div class="f date bought-on">
                    <span>${s("part_bought_date",t)}</span>
                    <ms-date-field compact kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                      @value-changed=${p=>{this._date=p.detail.value||q(),this._expiresAuto&&(this._expires=I(this._date,e.shelf_life_days))}}></ms-date-field>
                  </div>`:l}
              ${y&&this._expiresShown?o`<div class="f date expires">
                    <span>${s("part_expires",t)}</span>
                    <ms-date-field compact month-end clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._expires}
                      @value-changed=${p=>{this._expires=p.detail.value||"",this._expiresAuto=!1,this._invalid==="expires"&&(this._invalid="",this._error="")}}></ms-date-field>
                  </div>`:l}
            </div>`:l}
        ${this._notesShown?o`<label class="f notes">
              <span>${s("notes_label",t)}</span>
              <input class="notes-input" type="text" maxlength="2000" placeholder=${s("part_bought_note",t)}
                .value=${this._notes}
                @input=${p=>this._notes=p.target.value} />
            </label>`:l}
        ${f.length?o`<div class="more">
              ${f.map(([p,v,F])=>o`<button type="button" class="add" data-add=${p} @click=${()=>this._add(p)}>
                <ha-icon icon=${v}></ha-icon>${F}
              </button>`)}
            </div>`:l}
        ${this.onUse?o`<div class="note">${s("part_bought_on_use",t)}</div>`:l}
        ${this._error?T("error",this._error):l}
        <div class="foot">
          <span class="adds">
            ${Number.isFinite(n)&&n>0?s("part_bought_adds",t).replace("{qty}",x(D(e,n),e.unit,t)):l}
          </span>
          <span class="actions">
            <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${()=>this._close()}>${s("cancel",t)}</ha-button>
            <ha-button size="small" appearance="accent" class="buy-pill part-pill confirm" .disabled=${this._busy} @click=${()=>this._record()}>
              <ha-icon icon="mdi:check"></ha-icon>${s("part_bought_confirm",t)}
            </ha-button>
          </span>
        </div>
      </div>
    `}};c.styles=[L,H,b`
    :host {
      display: inline-flex;
      max-width: 100%;
      white-space: normal;
    }
    :host([form-only]) {
      display: block;
      width: 100%;
      min-width: 0;
    }
    /* amount, price each, total: three equal columns at every width; a
       label that does not fit wraps, and the inputs still share a line */
    .grid.amounts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    /* the two dates: side by side where there is room, else one per line */
    .grid.dates {
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    }
  `],r([h({attribute:!1})],c.prototype,"hass",2),r([h({attribute:!1})],c.prototype,"entryId",2),r([h({attribute:!1})],c.prototype,"sparePart",2),r([h({attribute:!1})],c.prototype,"currencySymbol",2),r([h({type:Boolean})],c.prototype,"onUse",2),r([h({type:Boolean,attribute:"form-only",reflect:!0})],c.prototype,"formOnly",2),r([h({type:Boolean,reflect:!0})],c.prototype,"current",2),r([d()],c.prototype,"_open",2),r([d()],c.prototype,"_qty",2),r([d()],c.prototype,"_price",2),r([d()],c.prototype,"_total",2),r([d()],c.prototype,"_date",2),r([d()],c.prototype,"_dateShown",2),r([d()],c.prototype,"_expires",2),r([d()],c.prototype,"_expiresShown",2),r([d()],c.prototype,"_notes",2),r([d()],c.prototype,"_notesShown",2),r([d()],c.prototype,"_invalid",2),r([d()],c.prototype,"_busy",2),r([d()],c.prototype,"_error",2);customElements.get("ms-part-purchase")||customElements.define("ms-part-purchase",c);var at=6e4,k=a=>`${a.entry_id}|${a.part_id}`;function lt(a,u,t){return a.filter(e=>(u.length===0||u.includes(e.entry_id)||!!e.object_name&&u.includes(e.object_name))&&(!t||e.low))}var g=class extends ${constructor(){super(...arguments);this.objects=[];this.lowOnly=!1;this.find=!0;this.rows=void 0;this.linked=!1;this._own=null;this._query="";this._settings=K;this.form=null;this._loading=!1;this._loadAgain=!1;this._loadedAt=0}get _hosted(){return this.rows!==void 0}connectedCallback(){super.connectedCallback(),this.hass&&!this._loading&&this._load()}updated(t){super.updated(t),Q(this,t),t.has("form")&&this.form&&this.shadowRoot?.querySelector(".form")?.scrollIntoView({block:"nearest"}),!(!t.has("hass")||!this.hass||this._loading)&&(this._loadedAt===0||Date.now()-this._loadedAt>at)&&this._load()}async _load(){if(this.hass?.connection){if(this._loading){this._loadAgain=!0;return}this._loading=!0;try{let[t,e]=await Promise.all([this._hosted?Promise.resolve(null):this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"}),j(this.hass)]);this._hosted||(this._own=t?.parts??[]),this._settings=e}catch{!this._hosted&&this._own===null&&(this._own=[])}finally{this._loading=!1,this._loadedAt=Date.now()}this._loadAgain&&(this._loadAgain=!1,this._load())}}_shown(){if(this._hosted)return this.rows?{rows:this.rows,code:null}:null;if(this._own===null)return null;let t=lt(this._own,this.objects,this.lowOnly);return it(t,this._query,e=>[e.name,e.object_name,e.mpn,e.vendor,e.storage_location])}_setForm(t){let e=this.form;this.form=t,this.dispatchEvent(new CustomEvent("part-form-changed",{detail:t,bubbles:!0,composed:!0})),!(t||!e||e.kind==="uncounted")&&this.updateComplete.then(()=>{[...this.shadowRoot?.querySelectorAll(".row")??[]].find(n=>n.dataset.part===e.key)?.querySelector(e.kind==="buy"?".actions ms-part-purchase":".actions ms-part-use")?.focus()})}_onFind(){let t=this._shown();if(!t?.code||t.rows.length!==1)return;let e=t.rows[0];this._setForm({key:k(e),kind:typeof e.stock=="number"?"buy":"uncounted"})}_onQuery(t){this._query=t,this.form?.kind==="uncounted"&&this._setForm(null)}_closeForm(t,e){this.form?.key===t&&this.form.kind===e&&this._setForm(null)}_booked(t,e,i){this._closeForm(e,i),t&&O(this._query)&&(this._query="",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".find-input")?.focus())),this.dispatchEvent(new CustomEvent("parts-changed",{detail:{bought:t},bubbles:!0,composed:!0})),this._hosted||this._load()}_renderForm(t,e,i){let n={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0};return M(`${k(t)}|${e}`,e==="buy"?o`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${{...n,cost:t.cost??void 0,restock_quantity:t.on_order?.quantity??t.restock_quantity??void 0,shelf_life_days:t.shelf_life_days??void 0,reuse:t.reuse??void 0}}
            .currencySymbol=${G(this._settings.budget)}
            ?onUse=${i==="use"}
            @part-bought=${()=>this._booked(!0,k(t),e)}
            @part-form-close=${()=>this._closeForm(k(t),e)}
          ></ms-part-purchase>`:o`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${n}
            ?notBooked=${i==="use"}
            @part-used=${()=>this._booked(!1,k(t),e)}
            @part-form-close=${()=>this._closeForm(k(t),e)}
          ></ms-part-use>`)}_renderFormLine(t,e,i,n,m){return e?e!=="uncounted"?o`<div class="form">${this._renderForm(t,e,n)}</div>`:i?l:o`<div class="form not-counted" role="status">${s("parts_code_not_counted",m)}</div>`:l}_renderRow(t,e,i){let n=k(t),m=typeof t.stock=="number",y=B(t,this._settings.partsCostMode,!!t.fleet),f=this.form?.key===n?this.form.kind:null,p=[t.object_name,t.storage_location].filter(Boolean).join(" \xB7 "),v={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0},F=m?J(t.batches,t.unit,i):l;return o`
      <div class="row ${t.low?"low":""} ${f?"open":""}" data-part=${n}>
        <div class="main">
          ${this.linked?o`<button type="button" class="name link"
                @click=${()=>this.dispatchEvent(new CustomEvent("part-open",{detail:{entryId:t.entry_id},bubbles:!0,composed:!0}))}
              >${t.name}</button>`:o`<span class="name">${t.name}</span>`}
          ${p||F!==l?o`<span class="meta">${p?o`<span class="sub">${p}</span>`:l}${F}</span>`:l}
        </div>
        <div class="stock" title=${t.low&&t.reorder_threshold!=null?`${s("part_reorder_threshold",i)}: ${t.reorder_threshold}`:""}>
          ${t.low?o`<ha-icon class="low-icon" icon="mdi:cart-arrow-down"></ha-icon>`:l}
          ${m?x(t.stock,t.unit??void 0,i):"\u2014"}
        </div>
        ${e&&m?o`<div class="actions"
              @part-form-open=${A=>{this._setForm(f===A.detail.kind?null:{key:n,kind:A.detail.kind})}}>
              ${t.stock>0?o`<ms-part-use ?current=${f==="use"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${v}></ms-part-use>`:l}
              <ms-part-purchase ?current=${f==="buy"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${v}></ms-part-purchase>
            </div>`:l}
        ${this._renderFormLine(t,e?f:null,m,y,i)}
      </div>`}render(){if(!this.hass)return l;let t=E(this.hass),e=R(this.hass.user,this._settings.access),i=this._shown();return o`
      ${this.find&&!this._hosted?o`<label class="find">
            <ha-icon icon="mdi:barcode-scan"></ha-icon>
            <input
              type="search"
              class="find-input"
              enterkeyhint="search"
              autocomplete="off"
              aria-label=${s("parts_find_placeholder",t)}
              placeholder=${s("parts_find_placeholder",t)}
              .value=${this._query}
              @input=${n=>this._onQuery(n.target.value)}
              @keydown=${n=>{n.key==="Enter"&&(n.preventDefault(),this._onFind())}}
            />
          </label>`:l}
      ${i===null?o`<div class="empty">…</div>`:i.rows.length===0?this._hosted?l:o`<div class="empty">${i.code?s("parts_code_unknown",t).replace("{code}",i.code):this._query.trim()?s("parts_find_none",t):s("parts_card_empty",t)}</div>`:o`<div class="rows">${i.rows.map(n=>this._renderRow(n,e,t))}</div>`}
    `}};g.styles=[X,b`
    :host {
      display: block;
      container-type: inline-size;
      container-name: parts-list;
    }
    .find {
      position: relative;
      display: block;
      margin: 0 0 8px;
    }
    .find ha-icon {
      position: absolute;
      inset-inline-start: 10px;
      top: 50%;
      transform: translateY(-50%);
      --mdc-icon-size: 18px;
      color: var(--secondary-text-color);
      pointer-events: none;
    }
    .find-input {
      box-sizing: border-box;
      width: 100%;
      height: 40px;
      /* The room for the icon is at the inline start, where the icon is:
         as a left padding it left the text under the icon in Hebrew and
         Arabic (bug review 2026-12-05, U10-12). */
      padding: 0 10px;
      padding-inline-start: 36px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
    }
    .find-input:focus {
      outline: none;
      border-color: var(--primary-color);
    }
    /* Three columns every row shares (subgrid): the part, its stock, its
       buttons. So the amounts and the buttons stand under each other. */
    .rows {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      column-gap: 12px;
    }
    .row {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      grid-template-areas:
        "main stock actions"
        "form form form";
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid var(--divider-color);
    }
    .row:first-child {
      border-top: none;
    }
    .main {
      grid-area: main;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .name {
      font-size: 14px;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .name.link {
      align-self: flex-start;
      padding: 0;
      border: none;
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
      font-weight: 500;
      line-height: 1.3;
      text-align: start;
      cursor: pointer;
    }
    .name.link:hover {
      color: var(--primary-color);
    }
    .name.link:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px 8px;
      min-width: 0;
    }
    .sub {
      font-size: 12px;
      line-height: 1.3;
      color: var(--secondary-text-color);
      overflow-wrap: anywhere;
    }
    .meta .expiry-chip {
      margin-left: 0;
    }
    .stock {
      grid-area: stock;
      justify-self: end;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .row.low .stock {
      color: var(--warning-color, #ff9800);
      font-weight: 500;
    }
    .low-icon {
      --mdc-icon-size: 16px;
      vertical-align: -3px;
      margin-inline-end: 2px;
    }
    /* Use, then Bought, from the right edge: a part with nothing left to
       use keeps Bought in the same place as the rows above it. */
    .actions {
      grid-area: actions;
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }
    .form {
      grid-area: form;
      min-width: 0;
      padding-top: 6px;
    }
    .form.not-counted {
      font-size: 13px;
      line-height: 1.4;
      color: var(--secondary-text-color);
    }
    .empty {
      padding: 12px 0;
      color: var(--secondary-text-color);
      font-size: 14px;
    }
    /* A narrow card or a phone: the buttons take a line of their own, in
       every row alike, under the amount they change. */
    @container parts-list (max-width: 400px) {
      .rows {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .row {
        grid-template-areas:
          "main stock"
          "actions actions"
          "form form";
      }
      .actions {
        padding-top: 8px;
        gap: 8px;
        --part-pill-height: 36px;
        --part-pill-font-size: 13px;
        --part-pill-pad: 14px;
      }
    }
    /* No subgrid (an old WebView): each row lays its own columns out. */
    @supports not (grid-template-columns: subgrid) {
      .rows {
        display: block;
      }
      .row {
        grid-template-columns: minmax(0, 1fr) auto auto;
        column-gap: 12px;
      }
      @container parts-list (max-width: 400px) {
        .row {
          grid-template-columns: minmax(0, 1fr) auto;
        }
      }
    }
  `],r([h({attribute:!1})],g.prototype,"hass",2),r([h({attribute:!1})],g.prototype,"objects",2),r([h({type:Boolean})],g.prototype,"lowOnly",2),r([h({type:Boolean})],g.prototype,"find",2),r([h({attribute:!1})],g.prototype,"rows",2),r([h({type:Boolean})],g.prototype,"linked",2),r([d()],g.prototype,"_own",2),r([d()],g.prototype,"_query",2),r([d()],g.prototype,"_settings",2),r([h({attribute:!1})],g.prototype,"form",2);customElements.get("maintenance-parts-list")||customElements.define("maintenance-parts-list",g);export{g as MaintenancePartsList,lt as listedParts,k as partKey};
/*! Bundled license information:

lit-html/directives/keyed.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
