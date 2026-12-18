/*! maintenance_supporter frontend 2.127.0 */
import{a as P,b as H}from"/maintenance_supporter_cardfiles/card-chunks/chunk-25FURIIG.js";import{b as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7VC4YB5H.js";import{b as A,c as K,d as j}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VD7TYJD2.js";import{a as I,b as J,c as X}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7LWVCSTM.js";import{b as B,c as C,e as N,f as D}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SEH7MUFU.js";import{a as Z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-P4BLIMKR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7ZVQUULI.js";import{a as L}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IV66C7RQ.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UR5WHZM6.js";import{b as V,c as U,e as Y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ZBP6X66Z.js";import{a as T}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6BJCPP2C.js";import{a as h,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ZY5AOQJS.js";import{D as q,K as G,L as Q,X as v,Y as W,a as s,b as $,e as n,h as l,j as w,w as E,x as r}from"/maintenance_supporter_cardfiles/card-chunks/chunk-5HYCIRXC.js";var M=V(class extends U{constructor(){super(...arguments),this.key=l}render(a,c){return this.key=a,c}update(a,[c,t]){return c!==this.key&&(Y(a),this.key=c),t}});var st=new Set([8,12,13,14]),tt=a=>a.normalize("NFKC");function O(a){let c=(a??"").replace(/[\s-]/g,"");if(!/^\p{Nd}+$/u.test(c))return null;let t=tt(c);if(!/^\d+$/.test(t)||!st.has(t.length))return null;let e=0;for(let i=t.length-2,o=2;i>=0;i--,o++)e+=Number(t[i])*(o%2===0?3:1);return(10-e%10)%10===Number(t[t.length-1])?t:null}function et(a){return a.padStart(14,"0")}function rt(a){let c=[a.gtin,...a.alt_gtins??[]].filter(t=>typeof t=="string"&&t!=="");return[...new Set(c.map(t=>et(tt(t))))]}function it(a,c,t){let e=c.trim();if(!e)return{rows:[...a],code:null};let i=e.toLocaleLowerCase().split(/\s+/).filter(Boolean),o=g=>a.filter(f=>{let p=[...t(f),...g?[f.gtin,...f.alt_gtins??[]]:[]].filter(Boolean).join(" ").toLocaleLowerCase();return i.every(b=>p.includes(b))}),m=O(e);if(m){let g=et(m),f=a.filter(b=>rt(b).includes(g));if(f.length)return{rows:f,code:m};let p=o(!1);return p.length?{rows:p,code:null}:{rows:[],code:m}}return{rows:o(!0),code:null}}function nt(a){let c=a.package_size;return typeof c=="number"&&Number.isFinite(c)&&c>0?c:1}var _=class extends w{constructor(){super();this.notBooked=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._invalid=!1;this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return E(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"use"},bubbles:!0,composed:!0}))}_start(){this._qty=String(nt(this.sparePart)),this._invalid=!1,this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}async _use(){if(this._busy)return;let t=parseFloat(this._qty);if(!Number.isFinite(t)||t<=0){this._invalid=!0;return}this._invalid=!1;let e=await T(this,{type:"maintenance_supporter/part/use",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t},{busy:i=>{this._busy=i},onError:i=>{this._error=i}});e!==void 0&&(this.dispatchEvent(new CustomEvent("part-used",{detail:{partId:this.sparePart.id,stock:e?.stock??0,restoring:e?.restoring??0},bubbles:!0,composed:!0})),this._close())}render(){let t=this._lang;if(!this.formOnly)return n`<button class="use-pill part-pill" title=${r("part_use_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:package-variant-minus"></ha-icon>${r("part_use",t)}
      </button>`;if(!this._open)return l;let e=this.sparePart.stock,i=typeof e=="number"&&parseFloat(this._qty)>e;return n`
      <div class="part-form use-form">
        <div class="foot">
          <label class="amount">
            <span class="f-label">${r("part_use_how_many",t)}</span>
            <span class="use-field">
              <input
                class=${this._invalid?"invalid":""}
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                .value=${S(this._qty)}
                @input=${o=>this._qty=o.target.value}
                @keydown=${z(()=>{this._use()},()=>this._close())}
              />
              ${this.sparePart.unit?n`<span class="unit">${W(this.sparePart.unit,t)}</span>`:l}
            </span>
          </label>
          <span class="actions">
            <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel use-cancel" @click=${()=>this._close()}>${r("cancel",t)}</ha-button>
            <ha-button size="small" appearance="accent" class="use-pill part-pill confirm" title=${r("part_use_hint",t)} .disabled=${this._busy} @click=${()=>this._use()}>
              <ha-icon icon="mdi:check"></ha-icon>${r("part_use",t)}
            </ha-button>
          </span>
        </div>
        ${i?n`<div class="note over-stock" role="status">${r("part_over_stock",t).replace("{qty}",v(e,this.sparePart.unit,t))}</div>`:l}
        ${this.notBooked?n`<div class="note">${r("part_use_not_booked",t)}</div>`:l}
        ${this._error?L("error",this._error):l}
      </div>
    `}};_.styles=[P,H,$`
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
  `],s([h({attribute:!1})],_.prototype,"hass",2),s([h({attribute:!1})],_.prototype,"entryId",2),s([h({attribute:!1})],_.prototype,"sparePart",2),s([h({type:Boolean})],_.prototype,"notBooked",2),s([h({type:Boolean,attribute:"form-only",reflect:!0})],_.prototype,"formOnly",2),s([h({type:Boolean,reflect:!0})],_.prototype,"current",2),s([d()],_.prototype,"_open",2),s([d()],_.prototype,"_qty",2),s([d()],_.prototype,"_invalid",2),s([d()],_.prototype,"_busy",2),s([d()],_.prototype,"_error",2);customElements.get("ms-part-use")||customElements.define("ms-part-use",_);function ot(a){return N(a)}var x=a=>a.trim()===""?NaN:parseFloat(a),u=class extends w{constructor(){super();this.currencySymbol="\u20AC";this.onUse=!1;this.formOnly=!1;this.current=!1;this._open=!1;this._qty="";this._price="";this._total="";this._date="";this._dateShown=!1;this._expires="";this._expiresShown=!1;this._expiresAuto=!1;this._notes="";this._notesShown=!1;this._invalid="";this._busy=!1;this._error="";this.addEventListener("click",t=>t.stopPropagation())}get _lang(){return E(this.hass)}firstUpdated(){this.formOnly&&this._start()}focus(){this.shadowRoot?.querySelector("button, input")?.focus()}_askHost(){this.dispatchEvent(new CustomEvent("part-form-open",{detail:{kind:"buy"},bubbles:!0,composed:!0}))}_start(){let t=this.sparePart;this._qty=String(ot(t)),this._price=typeof t.cost=="number"?String(t.cost):"",this._total="",this._followPrice(),this._date=q(),this._dateShown=!1,this._expires=t.reuse?"":I(this._date,t.shelf_life_days),this._expiresAuto=this._expires!=="",this._expiresShown=this._expires!=="",this._notes="",this._notesShown=!1,this._invalid="",this._error="",this._open=!0,this.updateComplete.then(()=>this.shadowRoot?.querySelector("input.qty")?.select())}_close(){this._open=!1,this.dispatchEvent(new CustomEvent("part-form-close",{bubbles:!0,composed:!0}))}_followPrice(){let t=x(this._qty),e=x(this._price);Number.isFinite(t)&&Number.isFinite(e)?this._total=String(C(t*e)):this._price.trim()===""&&(this._total="")}_followTotal(){let t=x(this._qty),e=x(this._total);Number.isFinite(t)&&t>0&&Number.isFinite(e)?this._price=String(C(e/t)):this._total.trim()===""&&(this._price="")}async _record(){if(this._busy)return;let t=x(this._qty),e=x(this._total);if(!Number.isFinite(t)||t<=0){this._invalid="qty";return}if(this._total.trim()!==""&&(!Number.isFinite(e)||e<0)){this._invalid="total";return}if(Z(this.shadowRoot))return;if(this._expires&&this._expires<(this._date||q())){this._invalid="expires",this._error=r("part_expires_too_early",this._lang);return}this._invalid="";let i={type:"maintenance_supporter/part/purchase",entry_id:this.entryId,part_id:this.sparePart.id,quantity:t};this._total.trim()!==""&&(i.cost=C(e)),this._date&&this._date!==q()&&(i.date=this._date),this._expires?i.expires=this._expires:!this.sparePart.reuse&&this.sparePart.shelf_life_days&&(i.expires=null),this._notes.trim()&&(i.notes=this._notes.trim());let o=await T(this,i,{busy:m=>{this._busy=m},onError:m=>{this._error=m}});o!==void 0&&(this.dispatchEvent(new CustomEvent("part-bought",{detail:{partId:this.sparePart.id,stock:o?.stock??0},bubbles:!0,composed:!0})),this._close())}_keys(t){t.target?.tagName==="INPUT"&&z(()=>{this._record()},()=>this._close())(t)}_add(t){t==="date"?this._dateShown=!0:t==="expires"?this._expiresShown=!0:this._notesShown=!0;let e=t==="notes"?"input.notes-input":`.f.${t==="date"?"bought-on":"expires"} ms-date-field`;this.updateComplete.then(()=>{let i=this.shadowRoot?.querySelector(e);(i?.shadowRoot?.querySelector("input")??i)?.focus()})}render(){let t=this._lang;if(!this.formOnly)return n`<button class="buy-pill part-pill" title=${r("part_bought_hint",t)}
        aria-expanded=${this.current?"true":"false"}
        @click=${()=>this._askHost()}>
        <ha-icon icon="mdi:cart-plus"></ha-icon>${r("part_bought",t)}
      </button>`;if(!this._open)return l;let e=this.sparePart,i=typeof e.package_size=="number"&&e.package_size>0?e.package_size:null,o=x(this._qty),m=this.currencySymbol,g=!e.reuse,f=[];return this._dateShown||f.push(["date","mdi:calendar-edit",r("part_bought_other_day",t)]),g&&!this._expiresShown&&f.push(["expires","mdi:timer-sand",r("part_expires_add",t)]),this._notesShown||f.push(["notes","mdi:note-plus-outline",r("part_bought_add_note",t)]),n`
      <div class="part-form buy-form" @keydown=${p=>this._keys(p)}>
        <div class="grid amounts">
          <label class="f">
            <span>${i?r("part_bought_packages",t).replace("{size}",v(i,e.unit,t)):r("part_bought_quantity",t)}</span>
            <input class="qty ${this._invalid==="qty"?"invalid":""}" type="number" min="0" step="any" inputmode="decimal"
              .value=${S(this._qty)}
              @input=${p=>{this._qty=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${i?r("part_bought_price_package",t):r("part_bought_price_each",t)} (${m})</span>
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${S(this._price)}
              @input=${p=>{this._price=p.target.value,this._followPrice()}} />
          </label>
          <label class="f">
            <span>${r("part_bought_total",t)} (${m})</span>
            <input class="total ${this._invalid==="total"?"invalid":""}" type="number" min="0" step="0.01" inputmode="decimal"
              .value=${S(this._total)}
              @input=${p=>{this._total=p.target.value,this._followTotal()}} />
          </label>
        </div>
        ${this._dateShown||g&&this._expiresShown?n`<div class="grid dates">
              ${this._dateShown?n`<div class="f date bought-on">
                    <span>${r("part_bought_date",t)}</span>
                    <ms-date-field compact kind="date" .hass=${this.hass} .lang=${t} .value=${this._date}
                      @value-changed=${p=>{this._date=p.detail.value||q(),this._expiresAuto&&(this._expires=I(this._date,e.shelf_life_days))}}></ms-date-field>
                  </div>`:l}
              ${g&&this._expiresShown?n`<div class="f date expires">
                    <span>${r("part_expires",t)}</span>
                    <ms-date-field compact month-end clearable kind="date" .hass=${this.hass} .lang=${t} .value=${this._expires}
                      @value-changed=${p=>{this._expires=p.detail.value||"",this._expiresAuto=!1,this._invalid==="expires"&&(this._invalid="",this._error="")}}></ms-date-field>
                  </div>`:l}
            </div>`:l}
        ${this._notesShown?n`<label class="f notes">
              <span>${r("notes_label",t)}</span>
              <input class="notes-input" type="text" maxlength="2000" placeholder=${r("part_bought_note",t)}
                .value=${this._notes}
                @input=${p=>this._notes=p.target.value} />
            </label>`:l}
        ${f.length?n`<div class="more">
              ${f.map(([p,b,F])=>n`<button type="button" class="add" data-add=${p} @click=${()=>this._add(p)}>
                <ha-icon icon=${b}></ha-icon>${F}
              </button>`)}
            </div>`:l}
        ${this.onUse?n`<div class="note">${r("part_bought_on_use",t)}</div>`:l}
        ${this._error?L("error",this._error):l}
        <div class="foot">
          <span class="adds">
            ${Number.isFinite(o)&&o>0?r("part_bought_adds",t).replace("{qty}",v(D(e,o),e.unit,t)):l}
          </span>
          <span class="actions">
            <ha-button size="small" appearance="plain" variant="neutral" class="part-pill cancel" @click=${()=>this._close()}>${r("cancel",t)}</ha-button>
            <ha-button size="small" appearance="accent" class="buy-pill part-pill confirm" .disabled=${this._busy} @click=${()=>this._record()}>
              <ha-icon icon="mdi:check"></ha-icon>${r("part_bought_confirm",t)}
            </ha-button>
          </span>
        </div>
      </div>
    `}};u.styles=[P,H,$`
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
  `],s([h({attribute:!1})],u.prototype,"hass",2),s([h({attribute:!1})],u.prototype,"entryId",2),s([h({attribute:!1})],u.prototype,"sparePart",2),s([h({attribute:!1})],u.prototype,"currencySymbol",2),s([h({type:Boolean})],u.prototype,"onUse",2),s([h({type:Boolean,attribute:"form-only",reflect:!0})],u.prototype,"formOnly",2),s([h({type:Boolean,reflect:!0})],u.prototype,"current",2),s([d()],u.prototype,"_open",2),s([d()],u.prototype,"_qty",2),s([d()],u.prototype,"_price",2),s([d()],u.prototype,"_total",2),s([d()],u.prototype,"_date",2),s([d()],u.prototype,"_dateShown",2),s([d()],u.prototype,"_expires",2),s([d()],u.prototype,"_expiresShown",2),s([d()],u.prototype,"_notes",2),s([d()],u.prototype,"_notesShown",2),s([d()],u.prototype,"_invalid",2),s([d()],u.prototype,"_busy",2),s([d()],u.prototype,"_error",2);customElements.get("ms-part-purchase")||customElements.define("ms-part-purchase",u);var at=6e4,k=a=>`${a.entry_id}|${a.part_id}`;function lt(a,c,t){return a.filter(e=>(c.length===0||c.includes(e.entry_id)||!!e.object_name&&c.includes(e.object_name))&&(!t||e.low))}var y=class extends w{constructor(){super(...arguments);this.objects=[];this.lowOnly=!1;this.find=!0;this.rows=void 0;this.linked=!1;this._own=null;this._query="";this._settings=K;this.form=null;this._loading=!1;this._loadAgain=!1;this._loadedAt=0}get _hosted(){return this.rows!==void 0}connectedCallback(){super.connectedCallback(),this.hass&&!this._loading&&this._load()}updated(t){super.updated(t),Q(this,t),t.has("form")&&this.form&&this.shadowRoot?.querySelector(".form")?.scrollIntoView({block:"nearest"}),!(!t.has("hass")||!this.hass||this._loading)&&(this._loadedAt===0||Date.now()-this._loadedAt>at)&&this._load()}async _load(){if(this.hass?.connection){if(this._loading){this._loadAgain=!0;return}this._loading=!0;try{let[t,e]=await Promise.all([this._hosted?Promise.resolve(null):this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"}),j(this.hass)]);this._hosted||(this._own=t?.parts??[]),this._settings=e}catch{!this._hosted&&this._own===null&&(this._own=[])}finally{this._loading=!1,this._loadedAt=Date.now()}this._loadAgain&&(this._loadAgain=!1,this._load())}}_shown(){if(this._hosted)return this.rows?{rows:this.rows,code:null}:null;if(this._own===null)return null;let t=lt(this._own,this.objects,this.lowOnly);return it(t,this._query,e=>[e.name,e.object_name,e.mpn,e.vendor,e.storage_location])}_setForm(t){let e=this.form;this.form=t,this.dispatchEvent(new CustomEvent("part-form-changed",{detail:t,bubbles:!0,composed:!0})),!(t||!e||e.kind==="uncounted")&&this.updateComplete.then(()=>{[...this.shadowRoot?.querySelectorAll(".row")??[]].find(o=>o.dataset.part===e.key)?.querySelector(e.kind==="buy"?".actions ms-part-purchase":".actions ms-part-use")?.focus()})}_onFind(){let t=this._shown();if(!t?.code||t.rows.length!==1)return;let e=t.rows[0];this._setForm({key:k(e),kind:typeof e.stock=="number"?"buy":"uncounted"})}_onQuery(t){this._query=t,this.form?.kind==="uncounted"&&this._setForm(null)}_closeForm(t,e){this.form?.key===t&&this.form.kind===e&&this._setForm(null)}_booked(t,e,i){this._closeForm(e,i),t&&O(this._query)&&(this._query="",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".find-input")?.focus())),this.dispatchEvent(new CustomEvent("parts-changed",{detail:{bought:t},bubbles:!0,composed:!0})),this._hosted||this._load()}_renderForm(t,e,i){let o={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0};return M(`${k(t)}|${e}`,e==="buy"?n`<ms-part-purchase
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${{...o,cost:t.cost??void 0,restock_quantity:t.on_order?.quantity??t.restock_quantity??void 0,shelf_life_days:t.shelf_life_days??void 0,reuse:t.reuse??void 0}}
            .currencySymbol=${G(this._settings.budget)}
            ?onUse=${i==="use"}
            @part-bought=${()=>this._booked(!0,k(t),e)}
            @part-form-close=${()=>this._closeForm(k(t),e)}
          ></ms-part-purchase>`:n`<ms-part-use
            form-only
            .hass=${this.hass}
            .entryId=${t.entry_id}
            .sparePart=${o}
            ?notBooked=${i==="use"}
            @part-used=${()=>this._booked(!1,k(t),e)}
            @part-form-close=${()=>this._closeForm(k(t),e)}
          ></ms-part-use>`)}_renderFormLine(t,e,i,o,m){return e?e!=="uncounted"?n`<div class="form">${this._renderForm(t,e,o)}</div>`:i?l:n`<div class="form not-counted" role="status">${r("parts_code_not_counted",m)}</div>`:l}_renderRow(t,e,i){let o=k(t),m=typeof t.stock=="number",g=B(t,this._settings.partsCostMode,!!t.fleet),f=this.form?.key===o?this.form.kind:null,p=[t.object_name,t.storage_location].filter(Boolean).join(" \xB7 "),b={id:t.part_id,unit:t.unit??void 0,package_size:t.package_size??void 0},F=m?J(t.batches,t.unit,i):l;return n`
      <div class="row ${t.low?"low":""} ${f?"open":""}" data-part=${o}>
        <div class="main">
          ${this.linked?n`<button type="button" class="name link"
                @click=${()=>this.dispatchEvent(new CustomEvent("part-open",{detail:{entryId:t.entry_id},bubbles:!0,composed:!0}))}
              >${t.name}</button>`:n`<span class="name">${t.name}</span>`}
          ${p||F!==l?n`<span class="meta">${p?n`<span class="sub">${p}</span>`:l}${F}</span>`:l}
        </div>
        <div class="stock" title=${t.low&&t.reorder_threshold!=null?`${r("part_reorder_threshold",i)}: ${t.reorder_threshold}`:""}>
          ${t.low?n`<ha-icon class="low-icon" icon="mdi:cart-arrow-down"></ha-icon>`:l}
          ${m?v(t.stock,t.unit??void 0,i):"\u2014"}
        </div>
        ${e&&m?n`<div class="actions"
              @part-form-open=${R=>{this._setForm(f===R.detail.kind?null:{key:o,kind:R.detail.kind})}}>
              ${t.stock>0?n`<ms-part-use ?current=${f==="use"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${b}></ms-part-use>`:l}
              <ms-part-purchase ?current=${f==="buy"} .hass=${this.hass} .entryId=${t.entry_id} .sparePart=${b}></ms-part-purchase>
            </div>`:l}
        ${this._renderFormLine(t,e?f:null,m,g,i)}
      </div>`}render(){if(!this.hass)return l;let t=E(this.hass),e=A(this.hass.user,this._settings.access),i=this._shown();return n`
      ${this.find&&!this._hosted?n`<label class="find">
            <ha-icon icon="mdi:barcode-scan"></ha-icon>
            <input
              type="search"
              class="find-input"
              enterkeyhint="search"
              autocomplete="off"
              aria-label=${r("parts_find_placeholder",t)}
              placeholder=${r("parts_find_placeholder",t)}
              .value=${this._query}
              @input=${o=>this._onQuery(o.target.value)}
              @keydown=${o=>{o.key==="Enter"&&(o.preventDefault(),this._onFind())}}
            />
          </label>`:l}
      ${i===null?n`<div class="empty">…</div>`:i.rows.length===0?this._hosted?l:n`<div class="empty">${i.code?r("parts_code_unknown",t).replace("{code}",i.code):this._query.trim()?r("parts_find_none",t):r("parts_card_empty",t)}</div>`:n`<div class="rows">${i.rows.map(o=>this._renderRow(o,e,t))}</div>`}
    `}};y.styles=[X,$`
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
  `],s([h({attribute:!1})],y.prototype,"hass",2),s([h({attribute:!1})],y.prototype,"objects",2),s([h({type:Boolean})],y.prototype,"lowOnly",2),s([h({type:Boolean})],y.prototype,"find",2),s([h({attribute:!1})],y.prototype,"rows",2),s([h({type:Boolean})],y.prototype,"linked",2),s([d()],y.prototype,"_own",2),s([d()],y.prototype,"_query",2),s([d()],y.prototype,"_settings",2),s([h({attribute:!1})],y.prototype,"form",2);customElements.get("maintenance-parts-list")||customElements.define("maintenance-parts-list",y);export{y as MaintenancePartsList,lt as listedParts,k as partKey};
/*! Bundled license information:

lit-html/directives/keyed.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
