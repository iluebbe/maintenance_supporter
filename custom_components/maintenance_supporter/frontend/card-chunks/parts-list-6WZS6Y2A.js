/*! maintenance_supporter frontend 2.127.0 */
import{b as T}from"/maintenance_supporter_cardfiles/card-chunks/chunk-M5TESAMO.js";import{b as A,c as K,d as j}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VD7TYJD2.js";import{a as I,b as J,c as X}from"/maintenance_supporter_cardfiles/card-chunks/chunk-HIX4XFBW.js";import{b as B,c as z,e as N,f as D}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SEH7MUFU.js";import{a as Z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-P4BLIMKR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-LRQ7FRAG.js";import{a as L}from"/maintenance_supporter_cardfiles/card-chunks/chunk-OZGTLKBL.js";import{a as E}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WJIT36UR.js";import{b as V,c as U,e as Y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-AMBS6NWN.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-OKLNURA2.js";import{a as C}from"/maintenance_supporter_cardfiles/card-chunks/chunk-AH46IDY3.js";import{a as h,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CVJE6AB6.js";import{D as S,K as G,L as Q,X as q,Y as W,a as i,b,e as s,h as l,j as k,w as $,x as o}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CISH7LXA.js";var M=V(class extends U{constructor(){super(...arguments),this.key=l}render(n,u){return this.key=n,u}update(n,[u,t]){return u!==this.key&&(Y(n),this.key=u),t}});var rt=new Set([8,12,13,14]),tt=n=>n.normalize("NFKC");function O(n){let u=(n??"").replace(/[\s-]/g,"");if(!/^\p{Nd}+$/u.test(u))return null;let t=tt(u);if(!/^\d+$/.test(t)||!rt.has(t.length))return null;let e=0;for(let r=t.length-2,a=2;r>=0;r--,a++)e+=Number(t[r])*(a%2===0?3:1);return(10-e%10)%10===Number(t[t.length-1])?t:null}function et(n){return n.padStart(14,"0")}function ot(n){let u=[n.gtin,...n.alt_gtins??[]].filter(t=>typeof t=="string"&&t!=="");return[...new Set(u.map(t=>et(tt(t))))]}function it(n,u,t){let e=u.trim();if(!e)return{rows:[...n],code:null};let r=e.toLocaleLowerCase().split(/\s+/).filter(Boolean),a=y=>n.filter(f=>{let p=[...t(f),...y?[f.gtin,...f.alt_gtins??[]]:[]].filter(Boolean).join(" ").toLocaleLowerCase();return r.every(v=>p.includes(v))}),m=O(e);if(m){let y=et(m),f=n.filter(v=>ot(v).includes(y));if(f.length)return{rows:f,code:m};let p=a(!1);return p.length?{rows:p,code:null}:{rows:[],code:m}}return{rows:a(!0),code:null}}var P=b`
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
`;function st(n){let u=n.package_size;return typeof u=="number"&&Number.isFinite(u)&&u>0?u:1}var _=class extends k{constructor(){super();this.notBooked=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._invalid=!1;this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return $(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"use"},bubbles:!0,composed:!0}))}_start(){this._qty=String(st(this.sparePart)),this._invalid=!1,this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}async _use(){if(this._busy)return;let t=parseFloat(this._qty);if(!Number.isFinite(t)||t<=0){this._invalid=!0;return}this._invalid=!1;let e=await C(this,{type:"maintenance_supporter/part/use",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t},{busy:r=>{this._busy=r},onError:r=>{this._error=r}});e!==void 0&&(this.dispatchEvent(new CustomEvent("part-used",{detail:{partId:this.sparePart.id,stock:e?.stock??0,restoring:e?.restoring??0},bubbles:!0,composed:!0})),this._close())}render(){let t=this._lang;return this.formOnly?this._open?s`
      <div class="part-form use-form">
        <div class="foot">
          <label class="amount">
            <span class="f-label">${o("part_use_how_many",t)}</span>
            <span class="use-field">
              <input
                class=${this._invalid?"invalid":""}
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                .value=${E(this._qty)}
                @input=${e=>this._qty=e.target.value}
                @keydown=${T(()=>{this._use()},()=>this._close())}
              />
              ${this.sparePart.unit?s`<span class="unit">${W(this.sparePart.unit,t)}</span>`:l}
            </span>
          </label>
          <span class="actions">
            <button class="part-pill cancel use-cancel" @click=${()=>this._close()}>${o("cancel",t)}</button>
            <button class="use-pill part-pill confirm" title=${o("part_use_hint",t)} .disabled=${this._busy} @click=${()=>this._use()}>
              <ha-icon icon="mdi:check"></ha-icon>${o("part_use",t)}
            </button>
          </span>
        </div>
        ${this.notBooked?s`<div class="note">${o("part_use_not_booked",t)}</div>`:l}
        ${this._error?L("error",this._error):l}
      </div>
    `:l:s`<button class="use-pill part-pill" title=${o("part_use_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:package-variant-minus"></ha-icon>${o("part_use",t)}
      </button>`}};_.styles=[P,H,b`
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
  `],i([h({attribute:!1})],_.prototype,"hass",2),i([h({attribute:!1})],_.prototype,"entryId",2),i([h({attribute:!1})],_.prototype,"sparePart",2),i([h({type:Boolean})],_.prototype,"notBooked",2),i([h({type:Boolean,attribute:"form-only",reflect:!0})],_.prototype,"formOnly",2),i([h({type:Boolean,reflect:!0})],_.prototype,"current",2),i([d()],_.prototype,"_open",2),i([d()],_.prototype,"_qty",2),i([d()],_.prototype,"_invalid",2),i([d()],_.prototype,"_busy",2),i([d()],_.prototype,"_error",2);customElements.get("ms-part-use")||customElements.define("ms-part-use",_);function nt(n){return N(n)}var x=n=>n.trim()===""?NaN:parseFloat(n),c=class extends k{constructor(){super();this.currencySymbol="\u20AC";this.onUse=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._price="";this._total="";this._date="";this._dateShown=!1;this._expires="";this._expiresShown=!1;this._expiresAuto=!1;this._notes="";this._notesShown=!1;this._invalid="";this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return $(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"buy"},bubbles:!0,composed:!0}))}_start(){let t=this.sparePart;this._qty=String(nt(t)),this._price=typeof t.cost=="number"?String(t.cost):"",this._total="",this._followPrice(),this._date=S(),this._dateShown=!1,this._expires=t.reuse?"":I(this._date,t.shelf_life_days),this._expiresAuto=this._expires!=="",this._expiresShown=this._expires!=="",this._notes="",this._notesShown=!1,this._invalid="",this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input.qty")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_followPrice(){let t=x(this._qty),e=x(this._price);Number.isFinite(t)&&Number.isFinite(e)?this._total=String(z(t*e)):this._price.trim()===""&&(this._total="")}_followTotal(){let t=x(this._qty),e=x(this._total);Number.isFinite(t)&&t>0&&Number.isFinite(e)?this._price=String(z(e/t)):this._total.trim()===""&&(this._price="")}async _record(){if(this._busy)return;let t=x(this._qty),e=x(this._total);if(!Number.isFinite(t)||t<=0){this._invalid="qty";return}if(this._total.trim()!==""&&(!Number.isFinite(e)||e<0)){this._invalid="total";return}if(Z(this.shadowRoot))return;if(this._expires&&this._expires<(this._date||S())){this._invalid="expires",this._error=o("part_expires_too_early",this._lang);return}this._invalid="";let r={type:"maintenance_supporter/part/purchase",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t};this._total.trim()!==""&&(r.cost=z(e)),this._date&&this._date!==S()&&(r.date=this._date),this._expires?r.expires=this._expires:!this.sparePart.reuse&&this.sparePart.shelf_life_days&&(r.expires=null),this._notes.trim()&&(r.notes=this._notes.trim());let a=await C(this,r,{busy:m=>{this._busy=m},onError:m=>{this._error=m}});a!==void 0&&(this.dispatchEvent(new CustomEvent("part-bought",{detail:{partId:this.sparePart.id,stock:a?.stock??0},bubbles:!0,composed:!0})),this._close())}_keys(t){t.target?.tagName==="INPUT"&&T(()=>{this._record()},()=>this._close())(t)}_add(t){t==="date"?this._dateShown=!0:t==="expires"?this._expiresShown=!0:this._notesShown=!0;let e=t==="notes"?"input.notes-input":`.f.${t==="date"?"bought-on":"expires"} ms-date-field`;this.updateComplete.then(()=>{let r=this.shadowRoot?.querySelector(e);(r?.shadowRoot?.querySelector("input")??r)?.focus()})}render(){let t=this._lang;if(!this.formOnly)return s`<button class="buy-pill part-pill" title=${o("part_bought_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:cart-plus"></ha-icon>${o("part_bought",t)}
      </button>`;if(!this._open)return l;let e=this.sparePart,r=typeof e.package_size=="number"&&e.package_size>0?e.package_size:null,a=x(this._qty),m=this.currencySymbol,y=!e.reuse,f=[];return this._dateShown||f.push(["date","mdi:calendar-edit",o("part_bought_other_day",t)]),y&&!this._expiresShown&&f.push(["expires","mdi:timer-sand",o("part_expires_add",t)]),this._notesShown||f.push(["notes","mdi:note-plus-outline",o("part_bought_add_note",t)]),s`
      <div class="part-form buy-form" @keydown=${p=>this._keys(p)}>
        <div class="grid amounts">
          <label class="f">
            <span>${r?o("part_bought_packages",t).replace("{size}",q(r,e.unit,t)):o("part_bought_quantity",t)}</span>
            <input class="qty ${this._invalid==="qty"?"invalid":""}" type="number" min="0" step="any" inputmode="decimal"
              .value=${E(this._qty)}
              @input=${p=>{this._qty=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${r?o("part_bought_price_package",t):o("part_bought_price_each",t)} (${m})</span>
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${E(this._price)}
              @input=${p=>{this._price=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${o("part_bought_total",t)} (${m})</span>
            <input class="total ${this._invalid==="total"?"invalid":""}" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${E(this._total)}
              @input=${p=>{this._total=p.target.value,this._followTotal()}} />
          </label>
        </div>
        ${this._dateShown||y&&this._expiresShown?s`<div class="grid dates">
              ${this._dateShown?s`<div class="f date bought-on">
                    <span>${o("part_bought_date",t)}</span>
                    <ms-date-field compact kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                      @value-changed=${p=>{this._date=p.detail.value||S(),this._expiresAuto&&(this._expires=I(this._date,e.shelf_life_days))}}></ms-date-field>
                  </div>`:l}
              ${y&&this._expiresShown?s`<div class="f date expires">
                    <span>${o("part_expires",t)}</span>
                    <ms-date-field compact month-end clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._expires}
                      @value-changed=${p=>{this._expires=p.detail.value||"",this._expiresAuto=!1,this._invalid==="expires"&&(this._invalid="",this._error="")}}></ms-date-field>
                  </div>`:l}
            </div>`:l}
        ${this._notesShown?s`<label class="f notes">
              <span>${o("notes_label",t)}</span>
              <input class="notes-input" type="text" maxlength="2000" placeholder=${o("part_bought_note",t)}
                .value=${this._notes}
                @input=${p=>this._notes=p.target.value} />
            </label>`:l}
        ${f.length?s`<div class="more">
              ${f.map(([p,v,F])=>s`<button type="button" class="add" data-add=${p} @click=${()=>this._add(p)}>
                <ha-icon icon=${v}></ha-icon>${F}
              </button>`)}
            </div>`:l}
        ${this.onUse?s`<div class="note">${o("part_bought_on_use",t)}</div>`:l}
        ${this._error?L("error",this._error):l}
        <div class="foot">
          <span class="adds">
            ${Number.isFinite(a)&&a>0?o("part_bought_adds",t).replace("{qty}",q(D(e,a),e.unit,t)):l}
          </span>
          <span class="actions">
            <button class="part-pill cancel" @click=${()=>this._close()}>${o("cancel",t)}</button>
            <button class="buy-pill part-pill confirm" .disabled=${this._busy} @click=${()=>this._record()}>
              <ha-icon icon="mdi:check"></ha-icon>${o("part_bought_confirm",t)}
            </button>
          </span>
        </div>
      </div>
    `}};c.styles=[P,H,b`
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
  `],i([h({attribute:!1})],c.prototype,"hass",2),i([h({attribute:!1})],c.prototype,"entryId",2),i([h({attribute:!1})],c.prototype,"sparePart",2),i([h({attribute:!1})],c.prototype,"currencySymbol",2),i([h({type:Boolean})],c.prototype,"onUse",2),i([h({type:Boolean,attribute:"form-only",reflect:!0})],c.prototype,"formOnly",2),i([h({type:Boolean,reflect:!0})],c.prototype,"current",2),i([d()],c.prototype,"_open",2),i([d()],c.prototype,"_qty",2),i([d()],c.prototype,"_price",2),i([d()],c.prototype,"_total",2),i([d()],c.prototype,"_date",2),i([d()],c.prototype,"_dateShown",2),i([d()],c.prototype,"_expires",2),i([d()],c.prototype,"_expiresShown",2),i([d()],c.prototype,"_notes",2),i([d()],c.prototype,"_notesShown",2),i([d()],c.prototype,"_invalid",2),i([d()],c.prototype,"_busy",2),i([d()],c.prototype,"_error",2);customElements.get("ms-part-purchase")||customElements.define("ms-part-purchase",c);var at=6e4,w=n=>`${n.entry_id}|${n.part_id}`;function lt(n,u,t){return n.filter(e=>(u.length===0||u.includes(e.entry_id)||!!e.object_name&&u.includes(e.object_name))&&(!t||e.low))}var g=class extends k{constructor(){super(...arguments);this.objects=[];this.lowOnly=!1;this.find=!0;this.rows=void 0;this.linked=!1;this._own=null;this._query="";this._settings=K;this.form=null;this._loading=!1;this._loadAgain=!1;this._loadedAt=0}get _hosted(){return this.rows!==void 0}connectedCallback(){super.connectedCallback(),this.hass&&!this._loading&&this._load()}updated(t){super.updated(t),Q(this,t),t.has("form")&&this.form&&this.shadowRoot?.querySelector(".form")?.scrollIntoView({block:"nearest"}),!(!t.has("hass")||!this.hass||this._loading)&&(this._loadedAt===0||Date.now()-this._loadedAt>at)&&this._load()}async _load(){if(this.hass?.connection){if(this._loading){this._loadAgain=!0;return}this._loading=!0;try{let[t,e]=await Promise.all([this._hosted?Promise.resolve(null):this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"}),j(this.hass)]);this._hosted||(this._own=t?.parts??[]),this._settings=e}catch{!this._hosted&&this._own===null&&(this._own=[])}finally{this._loading=!1,this._loadedAt=Date.now()}this._loadAgain&&(this._loadAgain=!1,this._load())}}_shown(){if(this._hosted)return this.rows?{rows:this.rows,code:null}:null;if(this._own===null)return null;let t=lt(this._own,this.objects,this.lowOnly);return it(t,this._query,e=>[e.name,e.object_name,e.mpn,e.vendor,e.storage_location])}_setForm(t){let e=this.form;this.form=t,this.dispatchEvent(new CustomEvent("part-form-changed",{detail:t,bubbles:!0,composed:!0})),!(t||!e||e.kind==="uncounted")&&this.updateComplete.then(()=>{[...this.shadowRoot?.querySelectorAll(".row")??[]].find(a=>a.dataset.part===e.key)?.querySelector(e.kind==="buy"?".actions ms-part-purchase":".actions ms-part-use")?.focus()})}_onFind(){let t=this._shown();if(!t?.code||t.rows.length!==1)return;let e=t.rows[0];this._setForm({key:w(e),kind:typeof e.stock=="number"?"buy":"uncounted"})}_onQuery(t){this._query=t,this.form?.kind==="uncounted"&&this._setForm(null)}_closeForm(t,e){this.form?.key===t&&this.form.kind===e&&this._setForm(null)}_booked(t,e,r){this._closeForm(e,r),t&&O(this._query)&&(this._query="",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".find-input")?.focus())),this.dispatchEvent(new CustomEvent("parts-changed",{detail:{bought:t},bubbles:!0,composed:!0})),this._hosted||this._load()}_renderForm(t,e,r){let a={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0};return M(`${w(t)}|${e}`,e==="buy"?s`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${{...a,cost:t.cost??void 0,restock_quantity:t.on_order?.quantity??t.restock_quantity??void 0,shelf_life_days:t.shelf_life_days??void 0,reuse:t.reuse??void 0}}
            .currencySymbol=${G(this._settings.budget)}
            ?onUse=${r==="use"}
            @part-bought=${()=>this._booked(!0,w(t),e)}
            @part-form-close=${()=>this._closeForm(w(t),e)}
          ></ms-part-purchase>`:s`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${a}
            ?notBooked=${r==="use"}
            @part-used=${()=>this._booked(!1,w(t),e)}
            @part-form-close=${()=>this._closeForm(w(t),e)}
          ></ms-part-use>`)}_renderFormLine(t,e,r,a,m){return e?e!=="uncounted"?s`<div class="form">${this._renderForm(t,e,a)}</div>`:r?l:s`<div class="form not-counted" role="status">${o("parts_code_not_counted",m)}</div>`:l}_renderRow(t,e,r){let a=w(t),m=typeof t.stock=="number",y=B(t,this._settings.partsCostMode,!!t.fleet),f=this.form?.key===a?this.form.kind:null,p=[t.object_name,t.storage_location].filter(Boolean).join(" \xB7 "),v={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0},F=m?J(t.batches,t.unit,r):l;return s`
      <div class="row ${t.low?"low":""} ${f?"open":""}" data-part=${a}>
        <div class="main">
          ${this.linked?s`<button type="button" class="name link"
                @click=${()=>this.dispatchEvent(new CustomEvent("part-open",{detail:{entryId:t.entry_id},bubbles:!0,composed:!0}))}
              >${t.name}</button>`:s`<span class="name">${t.name}</span>`}
          ${p||F!==l?s`<span class="meta">${p?s`<span class="sub">${p}</span>`:l}${F}</span>`:l}
        </div>
        <div class="stock" title=${t.low&&t.reorder_threshold!=null?`${o("part_reorder_threshold",r)}: ${t.reorder_threshold}`:""}>
          ${t.low?s`<ha-icon class="low-icon" icon="mdi:cart-arrow-down"></ha-icon>`:l}
          ${m?q(t.stock,t.unit??void 0,r):"\u2014"}
        </div>
        ${e&&m?s`<div class="actions"
              @part-form-open=${R=>{this._setForm(f===R.detail.kind?null:{key:a,kind:R.detail.kind})}}>
              ${t.stock>0?s`<ms-part-use ?current=${f==="use"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${v}></ms-part-use>`:l}
              <ms-part-purchase ?current=${f==="buy"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${v}></ms-part-purchase>
            </div>`:l}
        ${this._renderFormLine(t,e?f:null,m,y,r)}
      </div>`}render(){if(!this.hass)return l;let t=$(this.hass),e=A(this.hass.user,this._settings.access),r=this._shown();return s`
      ${this.find&&!this._hosted?s`<label class="find">
            <ha-icon icon="mdi:barcode-scan"></ha-icon>
            <input
              type="search"
              class="find-input"
              enterkeyhint="search"
              autocomplete="off"
              aria-label=${o("parts_find_placeholder",t)}
              placeholder=${o("parts_find_placeholder",t)}
              .value=${this._query}
              @input=${a=>this._onQuery(a.target.value)}
              @keydown=${a=>{a.key==="Enter"&&(a.preventDefault(),this._onFind())}}
            />
          </label>`:l}
      ${r===null?s`<div class="empty">…</div>`:r.rows.length===0?this._hosted?l:s`<div class="empty">${r.code?o("parts_code_unknown",t).replace("{code}",r.code):this._query.trim()?o("parts_find_none",t):o("parts_card_empty",t)}</div>`:s`<div class="rows">${r.rows.map(a=>this._renderRow(a,e,t))}</div>`}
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
  `],i([h({attribute:!1})],g.prototype,"hass",2),i([h({attribute:!1})],g.prototype,"objects",2),i([h({type:Boolean})],g.prototype,"lowOnly",2),i([h({type:Boolean})],g.prototype,"find",2),i([h({attribute:!1})],g.prototype,"rows",2),i([h({type:Boolean})],g.prototype,"linked",2),i([d()],g.prototype,"_own",2),i([d()],g.prototype,"_query",2),i([d()],g.prototype,"_settings",2),i([h({attribute:!1})],g.prototype,"form",2);customElements.get("maintenance-parts-list")||customElements.define("maintenance-parts-list",g);export{g as MaintenancePartsList,lt as listedParts,w as partKey};
/*! Bundled license information:

lit-html/directives/keyed.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
