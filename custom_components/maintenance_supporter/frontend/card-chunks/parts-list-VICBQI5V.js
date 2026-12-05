/*! maintenance_supporter frontend 2.126.0 */
import{b as C}from"/maintenance_supporter_cardfiles/card-chunks/chunk-GEUC7MJS.js";import{b as R,c as D,e as K}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JLNIYZED.js";import{a as P,b as Y,c as J}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NOYF7E3T.js";import{b as B,c as F,e as A,f as N}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IS3OSEMQ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-SYACLTME.js";import{b as Q,c as W,e as V}from"/maintenance_supporter_cardfiles/card-chunks/chunk-4UXAO5NQ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-46HENFEH.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Z2ED4XH2.js";import{a as T}from"/maintenance_supporter_cardfiles/card-chunks/chunk-GWK2OMWT.js";import{a as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IZ7VFB3I.js";import{a as u,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-V3OANETO.js";import{$ as E,B as k,C as s,I as $,P as j,Q as G,a as i,b,e as o,h as a,j as w}from"/maintenance_supporter_cardfiles/card-chunks/chunk-J26BB7L5.js";var U=Q(class extends W{constructor(){super(...arguments),this.key=a}render(n,l){return this.key=n,l}update(n,[l,t]){return l!==this.key&&(V(n),this.key=l),t}});var M=new Set([8,12,13,14]);function I(n){let l=(n??"").replace(/[\s-]/g,"");if(!/^\d+$/.test(l)||!M.has(l.length))return null;let t=0;for(let e=l.length-2,r=2;e>=0;e--,r++)t+=Number(l[e])*(r%2===0?3:1);return(10-t%10)%10===Number(l[l.length-1])?l:null}function X(n){return n.padStart(14,"0")}function tt(n){let l=[n.gtin,...n.alt_gtins??[]].filter(t=>typeof t=="string"&&t!=="");return[...new Set(l.map(X))]}function Z(n,l,t){let e=l.trim();if(!e)return{rows:[...n],code:null};let r=I(e);if(r){let m=X(r);return{rows:n.filter(f=>tt(f).includes(m)),code:r}}let p=e.toLocaleLowerCase().split(/\s+/).filter(Boolean);return{rows:n.filter(m=>{let f=[...t(m),m.gtin,...m.alt_gtins??[]].filter(Boolean).join(" ").toLocaleLowerCase();return p.every(y=>f.includes(y))}),code:null}}var L=b`
  .part-pill {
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
  .part-pill:hover,
  .part-pill.confirm {
    border-color: var(--primary-color);
    color: var(--primary-color);
  }
  .part-pill ha-icon {
    --mdc-icon-size: 16px;
  }
  /* the pill whose form a host shows below its row */
  :host([current]) .part-pill {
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
  .part-form .part-pill {
    min-height: 36px;
    padding: 2px 14px;
    font-size: 13px;
    border-radius: 18px;
  }
  .part-form .part-pill.confirm {
    background: var(--primary-color);
    border-color: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font-weight: 500;
  }
  .part-form .part-pill.confirm:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;function et(n){let l=n.package_size;return typeof l=="number"&&Number.isFinite(l)&&l>0?l:1}var _=class extends w{constructor(){super();this.notBooked=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._invalid=!1;this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return k(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"use"},bubbles:!0,composed:!0}))}_start(){this._qty=String(et(this.sparePart)),this._invalid=!1,this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}async _use(){if(this._busy)return;let t=parseFloat(this._qty);if(!Number.isFinite(t)||t<=0){this._invalid=!0;return}this._invalid=!1;let e=await z(this,{type:"maintenance_supporter/part/use",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t},{busy:r=>{this._busy=r},onError:r=>{this._error=r}});e!==void 0&&(this.dispatchEvent(new CustomEvent("part-used",{detail:{partId:this.sparePart.id,stock:e?.stock??0,restoring:e?.restoring??0},bubbles:!0,composed:!0})),this._close())}render(){let t=this._lang;return this.formOnly?this._open?o`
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
                .value=${this._qty}
                @input=${e=>this._qty=e.target.value}
                @keydown=${C(()=>{this._use()},()=>this._close())}
              />
              ${this.sparePart.unit?o`<span class="unit">${this.sparePart.unit}</span>`:a}
            </span>
          </label>
          <span class="actions">
            <button class="part-pill cancel use-cancel" @click=${()=>this._close()}>${s("cancel",t)}</button>
            <button class="use-pill part-pill confirm" title=${s("part_use_hint",t)} .disabled=${this._busy} @click=${()=>this._use()}>
              <ha-icon icon="mdi:check"></ha-icon>${s("part_use",t)}
            </button>
          </span>
        </div>
        ${this.notBooked?o`<div class="note">${s("part_use_not_booked",t)}</div>`:a}
        ${this._error?T("error",this._error):a}
      </div>
    `:a:o`<button class="use-pill part-pill" title=${s("part_use_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:package-variant-minus"></ha-icon>${s("part_use",t)}
      </button>`}};_.styles=[L,H,b`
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
  `],i([u({attribute:!1})],_.prototype,"hass",2),i([u({attribute:!1})],_.prototype,"entryId",2),i([u({attribute:!1})],_.prototype,"sparePart",2),i([u({type:Boolean})],_.prototype,"notBooked",2),i([u({type:Boolean,attribute:"form-only",reflect:!0})],_.prototype,"formOnly",2),i([u({type:Boolean,reflect:!0})],_.prototype,"current",2),i([d()],_.prototype,"_open",2),i([d()],_.prototype,"_qty",2),i([d()],_.prototype,"_invalid",2),i([d()],_.prototype,"_busy",2),i([d()],_.prototype,"_error",2);customElements.get("ms-part-use")||customElements.define("ms-part-use",_);function it(n){return A(n)}var v=n=>n.trim()===""?NaN:parseFloat(n),c=class extends w{constructor(){super();this.currencySymbol="\u20AC";this.onUse=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._price="";this._total="";this._date="";this._dateShown=!1;this._expires="";this._expiresShown=!1;this._expiresAuto=!1;this._notes="";this._notesShown=!1;this._invalid="";this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return k(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"buy"},bubbles:!0,composed:!0}))}_start(){let t=this.sparePart;this._qty=String(it(t)),this._price=typeof t.cost=="number"?String(t.cost):"",this._total="",this._followPrice(),this._date=$(),this._dateShown=!1,this._expires=t.reuse?"":P(this._date,t.shelf_life_days),this._expiresAuto=this._expires!=="",this._expiresShown=this._expires!=="",this._notes="",this._notesShown=!1,this._invalid="",this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input.qty")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_followPrice(){let t=v(this._qty),e=v(this._price);Number.isFinite(t)&&Number.isFinite(e)?this._total=String(F(t*e)):this._price.trim()===""&&(this._total="")}_followTotal(){let t=v(this._qty),e=v(this._total);Number.isFinite(t)&&t>0&&Number.isFinite(e)?this._price=String(F(e/t)):this._total.trim()===""&&(this._price="")}async _record(){if(this._busy)return;let t=v(this._qty),e=v(this._total);if(!Number.isFinite(t)||t<=0){this._invalid="qty";return}if(this._total.trim()!==""&&(!Number.isFinite(e)||e<0)){this._invalid="total";return}let r=[...this.shadowRoot?.querySelectorAll("ms-date-field")??[]].find(f=>f.invalid);if(r){r.focus();return}if(this._expires&&this._expires<(this._date||$())){this._invalid="expires",this._error=s("part_expires_too_early",this._lang);return}this._invalid="";let p={type:"maintenance_supporter/part/purchase",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t};this._total.trim()!==""&&(p.cost=F(e)),this._date&&this._date!==$()&&(p.date=this._date),this._expires&&(p.expires=this._expires),this._notes.trim()&&(p.notes=this._notes.trim());let m=await z(this,p,{busy:f=>{this._busy=f},onError:f=>{this._error=f}});m!==void 0&&(this.dispatchEvent(new CustomEvent("part-bought",{detail:{partId:this.sparePart.id,stock:m?.stock??0},bubbles:!0,composed:!0})),this._close())}_keys(t){t.target?.tagName==="INPUT"&&C(()=>{this._record()},()=>this._close())(t)}_add(t){t==="date"?this._dateShown=!0:t==="expires"?this._expiresShown=!0:this._notesShown=!0;let e=t==="notes"?"input.notes-input":`.f.${t==="date"?"bought-on":"expires"} ms-date-field`;this.updateComplete.then(()=>{let r=this.shadowRoot?.querySelector(e);(r?.shadowRoot?.querySelector("input")??r)?.focus()})}render(){let t=this._lang;if(!this.formOnly)return o`<button class="buy-pill part-pill" title=${s("part_bought_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:cart-plus"></ha-icon>${s("part_bought",t)}
      </button>`;if(!this._open)return a;let e=this.sparePart,r=typeof e.package_size=="number"&&e.package_size>0?e.package_size:null,p=v(this._qty),m=this.currencySymbol,f=!e.reuse,y=[];return this._dateShown||y.push(["date","mdi:calendar-edit",s("part_bought_other_day",t)]),f&&!this._expiresShown&&y.push(["expires","mdi:timer-sand",s("part_expires_add",t)]),this._notesShown||y.push(["notes","mdi:note-plus-outline",s("part_bought_add_note",t)]),o`
      <div class="part-form buy-form" @keydown=${h=>this._keys(h)}>
        <div class="grid amounts">
          <label class="f">
            <span>${r?s("part_bought_packages",t).replace("{size}",E(r,e.unit,t)):s("part_bought_quantity",t)}</span>
            <input class="qty ${this._invalid==="qty"?"invalid":""}" type="number" min="0" step="any" inputmode="decimal"
              .value=${this._qty}
              @input=${h=>{this._qty=h.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${r?s("part_bought_price_package",t):s("part_bought_price_each",t)} (${m})</span>
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${this._price}
              @input=${h=>{this._price=h.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${s("part_bought_total",t)} (${m})</span>
            <input class="total ${this._invalid==="total"?"invalid":""}" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${this._total}
              @input=${h=>{this._total=h.target.value,this._followTotal()}} />
          </label>
        </div>
        ${this._dateShown||f&&this._expiresShown?o`<div class="grid dates">
              ${this._dateShown?o`<div class="f date bought-on">
                    <span>${s("part_bought_date",t)}</span>
                    <ms-date-field compact kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                      @value-changed=${h=>{this._date=h.detail.value||$(),this._expiresAuto&&(this._expires=P(this._date,e.shelf_life_days))}}></ms-date-field>
                  </div>`:a}
              ${f&&this._expiresShown?o`<div class="f date expires">
                    <span>${s("part_expires",t)}</span>
                    <ms-date-field compact month-end clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._expires}
                      @value-changed=${h=>{this._expires=h.detail.value||"",this._expiresAuto=!1,this._invalid==="expires"&&(this._invalid="",this._error="")}}></ms-date-field>
                  </div>`:a}
            </div>`:a}
        ${this._notesShown?o`<label class="f notes">
              <span>${s("notes_label",t)}</span>
              <input class="notes-input" type="text" maxlength="2000" placeholder=${s("part_bought_note",t)}
                .value=${this._notes}
                @input=${h=>this._notes=h.target.value} />
            </label>`:a}
        ${y.length?o`<div class="more">
              ${y.map(([h,S,q])=>o`<button type="button" class="add" data-add=${h} @click=${()=>this._add(h)}>
                <ha-icon icon=${S}></ha-icon>${q}
              </button>`)}
            </div>`:a}
        ${this.onUse?o`<div class="note">${s("part_bought_on_use",t)}</div>`:a}
        ${this._error?T("error",this._error):a}
        <div class="foot">
          <span class="adds">
            ${Number.isFinite(p)&&p>0?s("part_bought_adds",t).replace("{qty}",E(N(e,p),e.unit,t)):a}
          </span>
          <span class="actions">
            <button class="part-pill cancel" @click=${()=>this._close()}>${s("cancel",t)}</button>
            <button class="buy-pill part-pill confirm" .disabled=${this._busy} @click=${()=>this._record()}>
              <ha-icon icon="mdi:check"></ha-icon>${s("part_bought_confirm",t)}
            </button>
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
  `],i([u({attribute:!1})],c.prototype,"hass",2),i([u({attribute:!1})],c.prototype,"entryId",2),i([u({attribute:!1})],c.prototype,"sparePart",2),i([u({attribute:!1})],c.prototype,"currencySymbol",2),i([u({type:Boolean})],c.prototype,"onUse",2),i([u({type:Boolean,attribute:"form-only",reflect:!0})],c.prototype,"formOnly",2),i([u({type:Boolean,reflect:!0})],c.prototype,"current",2),i([d()],c.prototype,"_open",2),i([d()],c.prototype,"_qty",2),i([d()],c.prototype,"_price",2),i([d()],c.prototype,"_total",2),i([d()],c.prototype,"_date",2),i([d()],c.prototype,"_dateShown",2),i([d()],c.prototype,"_expires",2),i([d()],c.prototype,"_expiresShown",2),i([d()],c.prototype,"_notes",2),i([d()],c.prototype,"_notesShown",2),i([d()],c.prototype,"_invalid",2),i([d()],c.prototype,"_busy",2),i([d()],c.prototype,"_error",2);customElements.get("ms-part-purchase")||customElements.define("ms-part-purchase",c);var rt=6e4,x=n=>`${n.entry_id}|${n.part_id}`;function st(n,l,t){return n.filter(e=>(l.length===0||l.includes(e.entry_id)||!!e.object_name&&l.includes(e.object_name))&&(!t||e.low))}var g=class extends w{constructor(){super(...arguments);this.objects=[];this.lowOnly=!1;this.find=!0;this.rows=void 0;this.linked=!1;this._own=null;this._query="";this._settings=D;this.form=null;this._loading=!1;this._loadedAt=0}get _hosted(){return this.rows!==void 0}connectedCallback(){super.connectedCallback(),this.hass&&this._load()}updated(t){super.updated(t),G(this,t),t.has("form")&&this.form&&this.shadowRoot?.querySelector(".form")?.scrollIntoView({block:"nearest"}),!(!t.has("hass")||!this.hass)&&(this._loadedAt===0||Date.now()-this._loadedAt>rt)&&this._load()}async _load(){if(!(this._loading||!this.hass?.connection)){this._loading=!0;try{let[t,e]=await Promise.all([this._hosted?Promise.resolve(null):this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"}),K(this.hass)]);this._hosted||(this._own=t?.parts??[]),this._settings=e}catch{!this._hosted&&this._own===null&&(this._own=[])}finally{this._loading=!1,this._loadedAt=Date.now()}}}_shown(){if(this._hosted)return this.rows?{rows:this.rows,code:null}:null;if(this._own===null)return null;let t=st(this._own,this.objects,this.lowOnly);return Z(t,this._query,e=>[e.name,e.object_name,e.mpn,e.vendor,e.storage_location])}_setForm(t){let e=this.form;this.form=t,this.dispatchEvent(new CustomEvent("part-form-changed",{detail:t,bubbles:!0,composed:!0})),!(t||!e)&&this.updateComplete.then(()=>{[...this.shadowRoot?.querySelectorAll(".row")??[]].find(p=>p.dataset.part===e.key)?.querySelector(e.kind==="buy"?".actions ms-part-purchase":".actions ms-part-use")?.focus()})}_onFind(){let t=this._shown();t?.code&&t.rows.length===1&&this._setForm({key:x(t.rows[0]),kind:"buy"})}_closeForm(t,e){this.form?.key===t&&this.form.kind===e&&this._setForm(null)}_booked(t,e,r){this._closeForm(e,r),t&&I(this._query)&&(this._query="",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".find-input")?.focus())),this.dispatchEvent(new CustomEvent("parts-changed",{detail:{bought:t},bubbles:!0,composed:!0})),this._hosted||this._load()}_renderForm(t,e,r){let p={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0};return U(`${x(t)}|${e}`,e==="buy"?o`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${{...p,cost:t.cost??void 0,restock_quantity:t.on_order?.quantity??t.restock_quantity??void 0,shelf_life_days:t.shelf_life_days??void 0,reuse:t.reuse??void 0}}
            .currencySymbol=${j(this._settings.budget)}
            ?onUse=${r==="use"}
            @part-bought=${()=>this._booked(!0,x(t),e)}
            @part-form-close=${()=>this._closeForm(x(t),e)}
          ></ms-part-purchase>`:o`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${p}
            ?notBooked=${r==="use"}
            @part-used=${()=>this._booked(!1,x(t),e)}
            @part-form-close=${()=>this._closeForm(x(t),e)}
          ></ms-part-use>`)}_renderRow(t,e,r){let p=x(t),m=typeof t.stock=="number",f=B(t,this._settings.partsCostMode,!!t.fleet),y=this.form?.key===p?this.form.kind:null,h=[t.object_name,t.storage_location].filter(Boolean).join(" \xB7 "),S={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0},q=m?Y(t.batches,t.unit,r):a;return o`
      <div class="row ${t.low?"low":""} ${y?"open":""}" data-part=${p}>
        <div class="main">
          ${this.linked?o`<button type="button" class="name link"
                @click=${()=>this.dispatchEvent(new CustomEvent("part-open",{detail:{entryId:t.entry_id},bubbles:!0,composed:!0}))}
              >${t.name}</button>`:o`<span class="name">${t.name}</span>`}
          ${h||q!==a?o`<span class="meta">${h?o`<span class="sub">${h}</span>`:a}${q}</span>`:a}
        </div>
        <div class="stock" title=${t.low&&t.reorder_threshold!=null?`${s("part_reorder_threshold",r)}: ${t.reorder_threshold}`:""}>
          ${t.low?o`<ha-icon class="low-icon" icon="mdi:cart-arrow-down"></ha-icon>`:a}
          ${m?E(t.stock,t.unit??void 0,r):"\u2014"}
        </div>
        ${e&&m?o`<div class="actions"
              @part-form-open=${O=>{this._setForm(y===O.detail.kind?null:{key:p,kind:O.detail.kind})}}>
              ${t.stock>0?o`<ms-part-use ?current=${y==="use"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${S}></ms-part-use>`:a}
              <ms-part-purchase ?current=${y==="buy"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${S}></ms-part-purchase>
            </div>`:a}
        ${y&&e?o`<div class="form">${this._renderForm(t,y,f)}</div>`:a}
      </div>`}render(){if(!this.hass)return a;let t=k(this.hass),e=R(this.hass.user,this._settings.access),r=this._shown();return o`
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
              @input=${p=>{this._query=p.target.value}}
              @keydown=${p=>{p.key==="Enter"&&(p.preventDefault(),this._onFind())}}
            />
          </label>`:a}
      ${r===null?o`<div class="empty">…</div>`:r.rows.length===0?this._hosted?a:o`<div class="empty">${r.code?s("parts_code_unknown",t).replace("{code}",r.code):this._query.trim()?s("parts_find_none",t):s("parts_card_empty",t)}</div>`:o`<div class="rows">${r.rows.map(p=>this._renderRow(p,e,t))}</div>`}
    `}};g.styles=[J,b`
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
      padding: 0 10px 0 36px;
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
  `],i([u({attribute:!1})],g.prototype,"hass",2),i([u({attribute:!1})],g.prototype,"objects",2),i([u({type:Boolean})],g.prototype,"lowOnly",2),i([u({type:Boolean})],g.prototype,"find",2),i([u({attribute:!1})],g.prototype,"rows",2),i([u({type:Boolean})],g.prototype,"linked",2),i([d()],g.prototype,"_own",2),i([d()],g.prototype,"_query",2),i([d()],g.prototype,"_settings",2),i([u({attribute:!1})],g.prototype,"form",2);customElements.get("maintenance-parts-list")||customElements.define("maintenance-parts-list",g);export{g as MaintenancePartsList,st as listedParts,x as partKey};
/*! Bundled license information:

lit-html/directives/keyed.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
