/*! maintenance_supporter frontend 2.127.0 */
import{a as ke,b as V,c as $e,d as Ce,e as Ee,f as Te,g as Me,j as De,l as Ae,m as Oe,q as He}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WDKJQMCL.js";import{a as S,b as J,c as Z,d as ie,e as ne,f as ae,g as re,h as Pe,i as C,j as Se}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BOGWZUWB.js";import{b as Fe,d as Ue,i as Ge}from"/maintenance_supporter_cardfiles/card-chunks/chunk-63TEZ6LU.js";import{a as W,b as ze,c as Ne}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BXYME6UP.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-X2B5UI7U.js";import{b as ee,c as te,d as se}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VD7TYJD2.js";import{c as xe}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7I2PCLNZ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-SHM52XS4.js";import{a as T,c as we}from"/maintenance_supporter_cardfiles/card-chunks/chunk-J2DFQ2AB.js";import{a as U,b as z,c as oe}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7VWEZ6WW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-VVBGFZGK.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-SEH7MUFU.js";import{a as je,c as Ie,d as Le}from"/maintenance_supporter_cardfiles/card-chunks/chunk-2YXOV6N2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-TJUCS5EA.js";import{b as be,c as ye}from"/maintenance_supporter_cardfiles/card-chunks/chunk-LUBCPMLX.js";import{d as Re}from"/maintenance_supporter_cardfiles/card-chunks/chunk-Q7PIT5F5.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-EJALFHMX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-FC4PXC23.js";import{a as $,b as g}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SF6FMV77.js";import{$ as _e,K as ue,L as he,M as ge,Z as me,a as d,b as x,ca as N,e as o,fa as fe,h as u,j as k,o as le,p as G,r as ce,s as de,sa as ve,w as E,x as n,z as pe}from"/maintenance_supporter_cardfiles/card-chunks/chunk-W27Z6IGR.js";function Ve(c){return(c.tags||[]).includes("photo")}var Be={"maintenance-supporter-card":[null,"picker_desc_card"],"maintenance-supporter-calendar-card":["picker_name_calendar","picker_desc_calendar"],"maintenance-supporter-panel-card":["picker_name_panel","picker_desc_panel"],"maintenance-budget-section-card":["picker_name_budget","picker_desc_budget"],"maintenance-groups-section-card":["picker_name_groups","picker_desc_groups"],"maintenance-vacation-section-card":["picker_name_vacation","picker_desc_vacation"],"maintenance-battery-fleet-card":["picker_name_battery_fleet","picker_desc_battery_fleet"],"maintenance-supporter-parts-card":["picker_name_parts","picker_desc_parts"],"maintenance-supporter":[null,"picker_desc_dashboard"],"maintenance-supporter-section":["picker_name_section","picker_desc_section"],"maintenance-supporter-vacation":["picker_name_vacation_status","picker_desc_vacation_status"],"maintenance-supporter-budget":["picker_name_budget_status","picker_desc_budget_status"],"maintenance-supporter-groups":["picker_name_groups","picker_desc_groups_status"]},q=new WeakMap;function Ke(c){let h=window;for(let e of[...Pe(),...h.customStrategies??[]]){let t=Be[e.type];if(!t)continue;q.has(e)||q.set(e,{name:e.name,description:e.description});let s=q.get(e),[i,a]=t;i&&(e.name=n(i,c,s.name)),e.description=n(a,c,s.description)}}function H(){let c=0,h=()=>{let e=document.querySelector("home-assistant")?.hass;if(e?.language){let t=e.language;pe(t).then(()=>Ke(t));return}++c<60&&setTimeout(h,1e3)};h()}function We(c,h,e="last-done"){let t=fe(c,h);return t?o`<span class="${e}" title="${n("last_performed",h)}: ${_e(c,h)}">${t}</span>`:null}var j=class extends k{constructor(){super(...arguments);this._statesGate=new S(this);this._config={type:"custom:maintenance-battery-fleet-card"}}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}static getStubConfig(){return{type:"custom:maintenance-battery-fleet-card"}}setConfig(e){this._config=e}connectedCallback(){super.connectedCallback(),import("/maintenance_supporter_cardfiles/card-chunks/battery-fleet-section-B2D63GVQ.js")}getCardSize(){return 6}render(){return this.hass?o`
      <ha-card .header=${this._config.title||void 0}>
        <div class="content">
          <maintenance-battery-fleet-section flat .hass=${this.hass}></maintenance-battery-fleet-section>
        </div>
      </ha-card>
    `:u}};j.styles=x`
    ha-card {
      overflow: hidden;
    }
    .content {
      padding: 12px 16px 14px;
    }
  `,d([$({attribute:!1})],j.prototype,"hass",2),d([g()],j.prototype,"_config",2);customElements.get("maintenance-battery-fleet-card")||customElements.define("maintenance-battery-fleet-card",j);C({type:"maintenance-battery-fleet-card",name:"Battery Fleet",description:"All tracked batteries: what is low now, what runs out soon, and what to buy.",preview:!1});var L="maintenance-supporter-parts-card",I=class extends k{constructor(){super(...arguments);this._config={type:`custom:${L}`};this._statesGate=new S(this)}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}static getConfigElement(){return document.createElement("maintenance-supporter-parts-card-editor")}static getStubConfig(){return{type:`custom:${L}`}}setConfig(e){this._config={...e}}connectedCallback(){super.connectedCallback(),import("/maintenance_supporter_cardfiles/card-chunks/parts-list-SKZFJKSS.js")}getCardSize(){return 5}render(){if(!this.hass)return u;let e=this._config;return o`
      <ha-card .header=${e.title||void 0}>
        <div class="content ${e.title?"titled":""}">
          <maintenance-parts-list
            .hass=${this.hass}
            .objects=${e.filter_objects??[]}
            .lowOnly=${!!e.low_only}
            .find=${e.show_find!==!1}
          ></maintenance-parts-list>
        </div>
      </ha-card>
    `}};I.styles=x`
    ha-card { overflow: hidden; }
    /* the list's rows bring their own 10 px above and below */
    .content { padding: 12px 16px 6px; }
    /* under a title the header's own padding is the gap */
    .content.titled { padding-top: 0; }
  `,d([$({attribute:!1})],I.prototype,"hass",2),d([g()],I.prototype,"_config",2);var M=class extends k{constructor(){super(...arguments);this._config={type:`custom:${L}`};this._objects=null;this._loadStarted=!1}setConfig(e){this._config={...e}}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._loadStarted&&(this._loadStarted=!0,this._loadObjects())}async _loadObjects(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects",compact:!0});this._objects=(e?.objects??[]).filter(t=>(t.parts??[]).length>0).map(t=>({entryId:t.entry_id,name:t.object.name||t.entry_id})).sort((t,s)=>t.name.localeCompare(s.name))}catch{this._objects=[]}}_set(e,t){let s={...this._config};t===""||t===void 0||t===null||e==="low_only"&&t===!1||e==="show_find"&&t===!0||Array.isArray(t)&&t.length===0?delete s[e]:s[e]=t,this._config=s,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:s},bubbles:!0,composed:!0}))}_toggleObject(e,t,s){let i=new Set((this._objects??[]).flatMap(l=>[l.entryId,l.name])),a=(this._config.filter_objects??[]).filter(l=>l!==e&&l!==t&&i.has(l));this._set("filter_objects",s?[...a,e]:a)}render(){let e=E(this.hass),t=this._config,s=new Set(t.filter_objects??[]);return o`
      <div class="editor">
        <div class="field">
          <div class="field-label">${n("card_title",e)}</div>
          <input class="title-input" type="text" .value=${t.title??""}
            @change=${i=>this._set("title",i.target.value.trim())} />
        </div>
        <div class="field">
          <div class="field-label">${n("card_filter_objects",e)}</div>
          ${this._objects===null?o`<div class="field-help">${n("card_loading_objects",e)}</div>`:this._objects.length===0?o`<div class="field-help">${n("parts_card_empty",e)}</div>`:o`<div class="object-list">
                ${this._objects.map(i=>o`
                  <label class="check-row">
                    <input type="checkbox" .checked=${s.has(i.entryId)||s.has(i.name)}
                      @change=${a=>this._toggleObject(i.entryId,i.name,a.target.checked)} />
                    <span>${i.name}</span>
                  </label>`)}
              </div>
              <div class="field-help">${n("card_filter_objects_help",e)}</div>`}
        </div>
        <label class="check-row low-only">
          <input type="checkbox" .checked=${!!t.low_only}
            @change=${i=>this._set("low_only",i.target.checked)} />
          <span>${n("parts_card_low_only",e)}</span>
        </label>
        <label class="check-row show-find">
          <input type="checkbox" .checked=${t.show_find!==!1}
            @change=${i=>this._set("show_find",i.target.checked)} />
          <span>${n("parts_card_show_find",e)}</span>
        </label>
      </div>
    `}};M.styles=x`
    .editor { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field-label { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; }
    .field-help { font-size: 12px; color: var(--secondary-text-color); }
    .title-input {
      padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color);
      background: var(--card-background-color); color: var(--primary-text-color); font: inherit; font-size: 14px;
    }
    .object-list { display: flex; flex-direction: column; gap: 4px; max-height: 240px; overflow: auto; }
    .check-row { display: flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer; }
    .check-row input { width: 18px; height: 18px; margin: 0; flex: none; cursor: pointer; }
  `,d([$({attribute:!1})],M.prototype,"hass",2),d([g()],M.prototype,"_config",2),d([g()],M.prototype,"_objects",2);customElements.get(L)||customElements.define(L,I);customElements.get("maintenance-supporter-parts-card-editor")||customElements.define("maintenance-supporter-parts-card-editor",M);C({type:L,name:"Maintenance Supporter \u2014 Parts",description:"Spare parts and supplies: what is in stock, what was used, what was bought. Find one by name or barcode.",preview:!1});var B=["today","dashboard","calendar","settings"];var A="maintenance-supporter-panel-card",K="maintenance-supporter-panel",Y="maintenance-supporter",X=870,Xe=320,Ye=480;function Qe(c){let e=c?.panels?.[Y]?.config?._panel_custom?.module_url;return typeof e=="string"&&e.startsWith("/")?e:null}function Je(c){if(c==null||c===""||c==="fill")return null;if(typeof c=="number")return c>0?`${Math.round(c)}px`:null;let h=String(c).trim();return/^\d+(\.\d+)?$/.test(h)?`${h}px`:h||null}var Q=class extends HTMLElement{constructor(){super();this._config={type:`custom:${A}`};this._panel=null;this._loading=null;this._observer=null;this._lastWidth=-1;this._preview=!1;this._onResize=()=>this._layout(!0);let e=this.attachShadow({mode:"open"}),t=document.createElement("style");t.textContent=`
      :host { display: block; box-sizing: border-box; overflow: hidden; border-radius: var(--ha-card-border-radius, 12px); }
      .status { padding: 16px; color: var(--secondary-text-color); font-size: 14px; }
      ${K} { display: block; height: 100%; }
    `,e.appendChild(t),this._status=document.createElement("div"),this._status.className="status",this._status.hidden=!0,e.appendChild(this._status)}static getConfigElement(){return document.createElement("maintenance-supporter-panel-card-editor")}static getStubConfig(){return{type:`custom:${A}`}}set preview(e){this._preview=!!e,this._layout(!0)}get preview(){return this._preview}_inEditorPreview(){if(this._preview)return!0;let e=this;for(let t=0;e&&t<40;t++){let s=e;if(s.tagName==="HUI-CARD-PREVIEW"||s.tagName==="HUI-DIALOG-EDIT-CARD")return!0;e=s.parentElement??s.getRootNode().host??null}return!1}setConfig(e){this._config={...e},this._panel&&(this._panel.presets=this._presets()),this._layout(!0)}getCardSize(){return 12}getGridOptions(){return{columns:"full",rows:"auto"}}set hass(e){this._hass=e,this._panel?this._panel.hass=e:this._mount()}get hass(){return this._hass}connectedCallback(){typeof ResizeObserver<"u"&&!this._observer&&(this._observer=new ResizeObserver(()=>this._layout(!1)),this._observer.observe(this)),window.addEventListener("resize",this._onResize),this._layout(!0),this._hass&&this._mount()}disconnectedCallback(){this._observer?.disconnect(),this._observer=null,window.removeEventListener("resize",this._onResize)}_presets(){let e={};return B.includes(this._config.tab??"")&&(e.tab=this._config.tab),typeof this._config.view=="string"&&this._config.view.trim()&&(e.view=this._config.view.trim()),e}_setStatus(e){this._status.textContent=e,this._status.hidden=!1}async _mount(){if(this._panel||this._loading||!this._hass||!this.isConnected)return;let e=E(this._hass);if(!customElements.get(K)){let s=Qe(this._hass);if(!s){this._setStatus(n("panel_card_not_registered",e));return}this._loading=import(s).then(()=>{},()=>{throw this._setStatus(n("panel_card_load_failed",e)),new Error("panel bundle failed to load")});try{await this._loading}catch{return}finally{this._loading=null}if(this._panel||!this._hass||!this.isConnected)return}let t=document.createElement(K);t.embedded=!0,t.panel=this._hass.panels?.[Y]??{url_path:Y},t.presets=this._presets(),t.narrow=this._narrow(),t.hass=this._hass,this._status.hidden=!0,this.shadowRoot.appendChild(t),this._panel=t,this._layout(!0)}_narrow(){let e=this.getBoundingClientRect().width;return e>0?e<X:window.innerWidth<X}_layout(e){let t=this.getBoundingClientRect(),s=Math.round(t.width)!==this._lastWidth;if(!e&&!s)return;this._lastWidth=Math.round(t.width),this._panel&&t.width>0&&(this._panel.narrow=t.width<X);let i=Je(this._config.height);if(i){this.style.height=i;return}if(!this.isConnected)return;if(this._inEditorPreview()){this.style.height=`${Ye}px`;return}let a=Math.max(0,this._unscrolledTop(t)),l=Math.max(Xe,Math.floor(window.innerHeight-a));this.style.height=`${l}px`}_unscrolledTop(e){let t=e.top+window.scrollY,s=this.ownerDocument,i=this.parentElement??this.getRootNode().host??null;for(let a=0;i&&a<100;a++){let l=i;l!==s.documentElement&&l!==s.body&&typeof l.scrollTop=="number"&&l.scrollTop>0&&(t+=l.scrollTop),i=l.parentElement??l.getRootNode().host??null}return t}},R=class extends k{constructor(){super(...arguments);this._config={type:`custom:${A}`};this._views=[];this._viewsLoaded=!1}setConfig(e){this._config={...e}}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._viewsLoaded&&(this._viewsLoaded=!0,this._loadViews())}async _loadViews(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._views=e?.views||[]}catch{this._views=[]}}_set(e,t){let s={...this._config};t===""||t===void 0?delete s[e]:s[e]=t,this._config=s,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:s},bubbles:!0,composed:!0}))}render(){let e=E(this.hass),t=s=>n(s==="today"?"tab_today":s==="calendar"?"tab_calendar":s,e);return o`
      <div class="editor">
        <div class="field">
          <div class="field-label">${n("panel_card_tab",e)}</div>
          <select class="tab-select" .value=${this._config.tab||""} @change=${s=>this._set("tab",s.target.value)}>
            <option value="" ?selected=${!this._config.tab}>${n("panel_card_tab_default",e)}</option>
            ${B.map(s=>o`<option value=${s} ?selected=${this._config.tab===s}>${t(s)}</option>`)}
          </select>
        </div>
        ${this._views.length>0?o`<div class="field">
              <div class="field-label">${n("panel_card_view",e)}</div>
              <select class="view-select" .value=${this._config.view||""} @change=${s=>this._set("view",s.target.value)}>
                <option value="" ?selected=${!this._config.view}>${n("card_saved_view_none",e)}</option>
                ${this._views.map(s=>o`<option value=${s.id} ?selected=${this._config.view===s.id||this._config.view===s.name}>${s.name}</option>`)}
              </select>
            </div>`:u}
        <div class="field">
          <div class="field-label">${n("panel_card_height",e)}</div>
          <input class="height-input" type="text" placeholder="fill"
            .value=${this._config.height===void 0?"":String(this._config.height)}
            @change=${s=>this._set("height",s.target.value.trim())} />
          <div class="field-help">${n("panel_card_height_help",e)}</div>
        </div>
      </div>
    `}};R.styles=x`
    .editor { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
    input.height-input { padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font-size: 14px; max-width: 320px; box-sizing: border-box; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field-label { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; }
    .field-help { font-size: 12px; color: var(--secondary-text-color); }
    select { padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font-size: 14px; max-width: 320px; }
  `,d([$({attribute:!1})],R.prototype,"hass",2),d([g()],R.prototype,"_config",2),d([g()],R.prototype,"_views",2);customElements.get(A)||customElements.define(A,Q);customElements.get("maintenance-supporter-panel-card-editor")||customElements.define("maintenance-supporter-panel-card-editor",R);C({type:A,name:"Maintenance Supporter \u2014 Panel",description:"The complete Maintenance Supporter panel as a card \u2014 for a panel view / dashboard subview without the sidebar entry.",preview:!1});H();var qe=2,Ze=600,f=class extends k{constructor(){super(...arguments);this._statesGate=new S(this);this._config={type:"custom:maintenance-supporter-card"};this._settings=te;this._firstLoadDone=!1;this._objects=[];this._stats=null;this._viewFilters=null;this._userNames={};this._userPersons={};this._userService=null;this._userNamesLoaded=!1;this._taskDocs={};this._docsLoadedFor=new Set;this._docsInFlight=Promise.resolve();this._namesInFlight=Promise.resolve();this._follow=new ne(e=>{let t=ie(this._objects,e);t!==null&&(this._objects=t),e.objects&&this.hass&&this._loadIncomplete?(this._userNamesLoaded=!1,this._loadData()):e.objects&&this.hass&&this._readSettings()},()=>{this._loadData()});this._loadIncomplete=!1;this._onCompleted=async e=>{await this._loadData();let t=e.detail;t?.undo&&ye(this,this.hass,t,this._lang,()=>{this._loadData()})}}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}get _lang(){return E(this.hass)}static async getConfigElement(){return await import("/maintenance_supporter_cardfiles/card-chunks/maintenance-card-editor-HD4H4I2N.js"),document.createElement("maintenance-supporter-card-editor")}static getStubConfig(){return{type:"custom:maintenance-supporter-card",show_header:!0,show_actions:!0,filter_status:[...le],max_items:10}}setConfig(e){let t=e.view_id!==this._config.view_id;this._config=e,t&&this._follow.started&&this.hass&&this._loadViewFilters()}getCardSize(){return 3}_readSettings(){se(this.hass).then(e=>{this._settings=e}).catch(()=>{})}connectedCallback(){super.connectedCallback()}disconnectedCallback(){super.disconnectedCallback(),this._follow.stop()}updated(e){super.updated(e),he(this,e),this.hass&&!this._userNamesLoaded&&this._config.show_assignee!==!1&&this._objects.some(t=>t.tasks.some(s=>z(s).length>0))&&this._loadUserNames(),this._loadMissingDocuments(),e.has("hass")&&this.hass&&this._follow.sync(this.hass.connection)}async _loadData(){this._readSettings();let e=this._loadViewFilters(),t=!this._firstLoadDone;t&&this.hass&&this._config.show_assignee!==!1&&!this._userNamesLoaded&&this._loadUserNames();let s=Promise.resolve();try{let[i,a]=await Promise.all([t?re(this.hass):J(this.hass),Z(this.hass,{first:t})]);await e,this._objects=t&&ae(this.hass.connection)||i,s=this._loadMissingDocuments(),this._stats=a,ge(this._stats.budget),this._loadIncomplete=!1}catch{this._loadIncomplete=!0}await e||(this._loadIncomplete=!0),t&&await Promise.race([Promise.all([s,this._namesInFlight]),new Promise(i=>setTimeout(i,Ze))]),this._firstLoadDone=!0}_assigneeName(e){return this._config.show_assignee===!1?"":z(e).map(t=>this._userNames[t]).filter(Boolean).join(", ")}_assigneeAvatars(e){return Ie(z(e).map(t=>this._userPersons[t]))}_loadUserNames(){return this._userNamesLoaded=!0,this._userService?this._userService.updateHass(this.hass):this._userService=new Le(this.hass),this._namesInFlight=this._userService.getUsers().then(e=>{this._userPersons=Object.fromEntries(e.map(t=>[t.id,je(t)])),this._userNames=Object.fromEntries(e.map(t=>[t.id,t.name]))}).catch(()=>{}),this._namesInFlight}_loadMissingDocuments(){if(!this.hass||this._config.show_documents===!1)return this._docsInFlight;let e=this._objects.filter(t=>!this._docsLoadedFor.has(t.entry_id)&&t.tasks.some(s=>(s.document_count??0)>0));return e.length&&(this._docsInFlight=Promise.all([this._docsInFlight,this._loadDocuments(e)]).then(()=>{},()=>{})),this._docsInFlight}async _loadDocuments(e){for(let a of e)this._docsLoadedFor.add(a.entry_id);let t=a=>this.hass.connection.sendMessagePromise({type:"maintenance_supporter/documents/list",...a}),s={};for(let a of e)s[a.entry_id]={};let i=(a,l)=>{if(!Ve(l))for(let m of l.task_ids||[])(s[a][m]||=[]).push({id:l.id,title:l.title,kind:l.kind,url:l.url})};try{let a=await t({entry_ids:e.map(m=>m.entry_id)}),l=new Map(e.map(m=>[m.object.id,m.entry_id]));for(let m of a.documents||[]){let y=l.get(m.object_id??"");y&&i(y,m)}}catch{await Promise.all(e.map(async a=>{try{for(let l of(await t({entry_id:a.entry_id})).documents||[])i(a.entry_id,l)}catch{}}))}this._taskDocs={...this._taskDocs,...s}}_docsFor(e,t){if(this._config.show_documents===!1)return[];let i=[...this._taskDocs[e]?.[t.id]||[]];return t.documentation_url&&i.push({id:`url:${t.id}`,title:n("documentation_label",this._lang),kind:"weblink",url:t.documentation_url}),i}_renderDocChips(e,t){let s=this._docsFor(e,t);if(!s.length)return u;let i=s.slice(qe);return o`<div class="doc-chips">
      ${s.slice(0,qe).map(a=>o`
        <button
          type="button"
          class="doc-chip"
          title="${a.title}"
          @click=${l=>{l.stopPropagation(),this._openDoc(a)}}
        >
          <ha-svg-icon .path=${a.kind==="weblink"?Ee:Ce}></ha-svg-icon>
          <span>${a.title}</span>
        </button>
      `)}
      ${i.length?o`<span class="doc-chip doc-more" title="${i.map(a=>a.title).join(`
`)}">+${i.length}</span>`:u}
    </div>`}async _openDoc(e){if(e.kind==="weblink"&&e.url){De(e.url)&&window.open(e.url,"_blank","noopener");return}try{await Re(this.hass,e.id)}catch{}}async _loadViewFilters(){if(!this._config.view_id)return this._viewFilters=null,!0;try{let t=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"})).views||[]).find(s=>s.id===this._config.view_id);return this._viewFilters=t?t.filters:null,!0}catch{return this._viewFilters=null,!1}}get _selectedTasks(){let e=[],{filter_status:t,filter_objects:s,entity_ids:i,filter_due_min_days:a,filter_due_max_days:l,filter_labels:m,filter_priority:y,filter_areas:D,filter_users:O}=this._config,b=i?.length?new Set(i):null,w=O?.length?new Set(O.map(_=>_===U?this.hass.user?.id??"":_).filter(Boolean)):null,F=a!==void 0||l!==void 0,r=this._viewFilters,P=r?.user_id===U?this.hass.user?.id??null:r?.user_id??null;for(let _ of this._objects)if(!(r?.place&&(_.object.place||"home")!==r.place)&&!(s?.length&&!s.includes(_.entry_id)&&!s.includes(_.object.name))){if(D?.length){let p=_.object.area_id;if(!p||!D.includes(p))continue}for(let p of _.tasks)if(!p.is_done&&!(p.archived||_.object.archived)&&!(t?.length&&!t.includes(p.status))&&!(m?.length&&!(p.labels||[]).some(v=>m.includes(v)))&&!(y?.length&&!y.includes(p.priority||"normal"))&&!(w&&!z(p).some(v=>w.has(v)))&&!(b&&!(p.sensor_entity_id&&b.has(p.sensor_entity_id)||p.binary_sensor_entity_id&&b.has(p.binary_sensor_entity_id)))){if(F){let v=p.days_until_due;if(v==null||a!==void 0&&v<a||l!==void 0&&v>l)continue}r&&(r.status&&p.status!==r.status||r.label&&!(p.labels||[]).includes(r.label)||r.priority&&(p.priority||"normal")!==r.priority||P&&!oe(p,P))||e.push({entry_id:_.entry_id,object_name:_.object.name,task:p})}}return e.sort((_,p)=>{let v=G(_.task.status)-G(p.task.status);return v!==0?v:(_.task.days_until_due??1/0)-(p.task.days_until_due??1/0)}),e}_openComplete(e,t,s=!1){if(!s&&T(t)){this._quickComplete(e,t);return}let i=()=>{let a=this.shadowRoot.querySelector("maintenance-complete-dialog");Ne(a,ze({entryId:e,taskId:t.id,taskName:t.name,task:t,objects:this._objects,lang:this._lang,features:this._settings.features,currencySymbol:ue(this._stats?.budget),partsCostMode:this._settings.partsCostMode}),this._lang)};customElements.get("maintenance-complete-dialog")?i():import("/maintenance_supporter_cardfiles/card-chunks/complete-dialog-JAJP2LFV.js").then(i)}async _quickComplete(e,t){let s=await we(this.hass,e,t.id,this._lang);if(s.result==="dialog"){this._openComplete(e,t,!0);return}if(s.result==="failed"||s.result==="already"){this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:s.message},bubbles:!0,composed:!0}));return}await this._loadData(),be(this,this.hass,{entryId:e,taskId:t.id,taskName:t.name},s.undo,this._lang,()=>{this._loadData()})}_headerCounts(e){let t={overdue:0,due_soon:0,triggered:0};for(let{task:s}of e)ce(s.status)&&(t[s.status]+=1);return t}_openTaskDetail(e,t){Ge(e,t)}render(){let e=this._lang,t=this._config.title||n("maintenance",e),s=this._config.show_header!==!1,i=this._config.action_style!=="icons",a=this._config.show_actions!==!1,l=(this._config.show_create??a)&&ee(this.hass?.user,this._settings.access),m=this._config.compact||!1,y=this._selectedTasks,{max_items:D}=this._config,O=D&&D>0?y.slice(0,D):y,b=this._objects.length||this._stats?this._headerCounts(y):null;return o`
      <ha-card>
        <div class="card-header">
          <h1>${t}</h1>
          <div class="header-right">
            ${s&&b?o`
                  <div class="header-stats">
                    ${b.overdue>0?o`<span class="badge overdue">${b.overdue}</span>`:u}
                    ${b.due_soon>0?o`<span class="badge due_soon">${b.due_soon}</span>`:u}
                    ${b.triggered>0?o`<span class="badge triggered">${b.triggered}</span>`:u}
                  </div>
                `:u}
            ${l?o`
                  <button type="button" class="row-icon-btn hdr-add" title="${n("new_object",e)}" aria-label=${n("new_object",e)}
                    @click=${()=>Fe()}><ha-svg-icon .path=${Me}></ha-svg-icon></button>
                  <button type="button" class="row-icon-btn hdr-add" title="${n("add_task",e)}" aria-label=${n("add_task",e)}
                    @click=${()=>Ue("",this._objects)}><ha-svg-icon .path=${Te}></ha-svg-icon></button>
                `:u}
          </div>
        </div>
        ${this._firstLoadDone?O.length===0?this._objects.some(w=>w.tasks.length>0)?o`<div class="empty-card">
                <!-- (#86) tasks exist but none match the filter (default:
                     actionable-only) — "all caught up", NOT "no tasks yet". -->
                <div class="all-caught-up">✓ ${n("card_all_caught_up",e)}</div>
              </div>`:o`<div class="empty-card">
                <div>${n("card_no_tasks_title",e)}</div>
                <a class="empty-link" href="/maintenance-supporter">${n("card_no_tasks_cta",e)}</a>
              </div>`:o`
              <div class="task-list ${m?"compact":""}">
                ${O.map(({entry_id:w,object_name:F,task:r})=>o`
                    <div class="task-item clickable"
                         @click=${()=>this._openTaskDetail(w,r.id)}
                         title="${n("open_task",e)}">
                      <div class="status-dot" style="background: ${He(r)}"></div>
                      <div class="task-info">
                        <div class="task-name">
                          ${m&&this._assigneeName(r)?o`<span class="compact-assignee" title="${this._assigneeName(r)}">${this._assigneeAvatars(r)}</span>`:u}${Oe(r.name,r.next_event_titles,Ae(r,this._lang))}
                          ${r.due_override?o`<ha-svg-icon
                                class="postponed-icon"
                                .path=${ke}
                                title="${n("postponed",e)}"
                              ></ha-svg-icon>`:u}
                        </div>
                        ${m?u:o`<div class="task-meta">
                              ${F} · ${me(r.type,e)}${W(r)?o` · ${W(r)}`:u}${this._assigneeName(r)?o` · <span class="assignee"
                                    >${this._assigneeAvatars(r)}${this._assigneeName(r)}</span
                                  >`:u}
                            </div>`}
                      </div>
                      ${this._renderDocChips(w,r)}
                      <div class="task-due">
                        ${r.days_until_due!==null&&r.days_until_due!==void 0?r.days_until_due<0?o`<span class="overdue-text">${N(r.days_until_due,e)}</span>`:N(r.days_until_due,e):r.trigger_active?"\u26A1":We(r.last_performed,e)??"\u2014"}
                      </div>
                      ${a&&de(r)?o`<span class="inert-label">${n(r.enabled===!1?"disabled":"paused",e)}</span>`:a&&xe(r)?o`<span class="inert-label" title=${n("completes_itself_help",e)}>${n("completes_itself",e)}</span>`:a&&i?o`
                            <ha-button
                              size="small"
                              appearance="accent"
                              variant="success"
                              class="complete-btn-text"
                              title="${T(r)?n("qr_action_quick_complete",e):n("complete",e)}"
                              @click=${P=>{P.stopPropagation(),this._openComplete(w,r)}}
                            >
                              <ha-svg-icon slot="start" .path=${V}></ha-svg-icon>${n("complete",e)}
                            </ha-button>
                          `:a?o`
                            <!-- A plain button drawn like an ha-icon-button, which is
                                 far too heavy to create per row (perf 2026-11-05: a card
                                 of 163 tasks made 165 of them and 616 ha-icon). -->
                            <button
                              type="button"
                              class="row-icon-btn complete-btn${T(r)?" quick":""}"
                              title="${T(r)?n("qr_action_quick_complete",e):n("complete",e)}"
                              aria-label=${T(r)?n("qr_action_quick_complete",e):n("complete",e)}
                              @click=${P=>{P.stopPropagation(),this._openComplete(w,r)}}
                            ><!-- #233: an open circle to tick off; a check read as done already --><ha-svg-icon
                              .path=${T(r)?$e:V}></ha-svg-icon></button>
                          `:u}
                    </div>
                  `)}
              </div>
            `:o`<div class="card-loading">${n("loading",e)}</div>`}
      </ha-card>
      <maintenance-complete-dialog
        .hass=${this.hass}
        @task-completed=${this._onCompleted}
      ></maintenance-complete-dialog>
    `}};f.styles=[ve,x`
      ha-card { overflow: hidden; }

      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 16px 8px;
      }

      .card-header h1 { margin: 0; font-size: 18px; font-weight: 500; }
      .header-right { display: flex; align-items: center; gap: 6px; }
      .header-stats { display: flex; gap: 6px; }
      .hdr-add {
        display: inline-flex;
        --ha-icon-button-size: 32px;
        --mdc-icon-size: 20px;
        color: var(--primary-color);
      }

      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 22px;
        height: 22px;
        border-radius: 11px;
        font-size: 12px;
        font-weight: 600;
        color: white;
        padding: 0 6px;
      }

      .badge.overdue { background: var(--error-color, #f44336); }
      .badge.due_soon { background: var(--warning-color, #ff9800); }
      .badge.triggered { background: #ff5722; }

      .card-loading {
        padding: 24px 16px;
        text-align: center;
        color: var(--secondary-text-color);
      }
      .empty-card {
        padding: 24px 16px;
        text-align: center;
        color: var(--secondary-text-color);
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: center;
      }
      .empty-link {
        color: var(--primary-color);
        text-decoration: none;
        font-size: 13px;
      }
      .empty-link:hover { text-decoration: underline; }
      .all-caught-up { color: var(--success-color, #4caf50); font-weight: 500; }
      /* The list measures itself: a dashboard column on a wide screen needs
         the narrow row layout as much as a phone does. */
      .task-list { padding: 0 16px 16px; container: ms-tasks / inline-size; }

      .task-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid var(--divider-color);
      }
      .task-item:last-child { border-bottom: none; }
      .task-list.compact .task-item { padding: 4px 0; }
      /* Row click opens the task editor (in-place via the strategy bundle's
         ll-custom handler). Hover state hints that the row is interactive. */
      .task-item.clickable { cursor: pointer; transition: background 0.12s; }
      .task-item.clickable:hover {
        background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
      }

      .status-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .task-info { flex: 1; min-width: 0; }
      .task-name { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .postponed-icon { --mdc-icon-size: 14px; color: var(--secondary-text-color); vertical-align: text-bottom; margin-inline-start: 4px; }
      .task-meta { font-size: 12px; color: var(--secondary-text-color); }
      .assignee, .compact-assignee {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
        vertical-align: middle;
      }
      .assignee .person-avatar, .compact-assignee .person-avatar { width: 16px; height: 16px; font-size: 8.5px; }
      /* #234: compact rows have no meta line — the person sits before the
         task as their avatar (the name in the tooltip), so a row stays one
         line. */
      .compact-assignee {
        margin-inline-end: 6px;
      }
      /* #234: Complete sized to a compact row */
      .task-list.compact .complete-btn {
        --ha-icon-button-size: 28px;
      }
      .task-list.compact .complete-btn-text {
        --ha-button-height: 28px;
        --wa-form-control-padding-inline: 8px;
        min-width: 0;
      }

      /* One line of chips that shrinks before the name does; a chip's label
         ends in an ellipsis (on the span — a flex button clips its text
         without one). */
      .doc-chips {
        display: flex;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 40%;
        gap: 4px;
        overflow: hidden;
      }
      .doc-chip {
        display: inline-flex;
        align-items: center;
        flex: 0 1 auto;
        min-width: 0;
        gap: 3px;
        max-width: 22ch;
        padding: 1px 6px;
        border: 1px solid var(--divider-color, #e0e0e0);
        border-radius: var(--ha-border-radius-lg, 12px);
        background: none;
        color: var(--secondary-text-color);
        font: inherit;
        font-size: 11px;
        cursor: pointer;
        white-space: nowrap;
      }
      .doc-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .doc-chip:hover { color: var(--primary-color); border-color: var(--primary-color); }
      .doc-chip ha-svg-icon { --mdc-icon-size: 12px; width: 12px; height: 12px; flex: none; }
      .doc-more { flex: none; }
      /* Narrow (a phone, a dashboard column): the chips get a line of their
         own under the task. Beside it, three of them left the task's name
         one letter wide and broke its object and type over three lines. */
      @container ms-tasks (max-width: 600px) {
        .task-item { flex-wrap: wrap; row-gap: 2px; }
        .doc-chips {
          order: 1;
          flex: 1 0 100%;
          max-width: none;
          box-sizing: border-box;
          padding-inline-start: 20px;
        }
      }
      /* nowrap: the due label is localized via formatDueDays ("5 d overdue",
         "5 T überfällig") — without it a narrow phone card wraps that onto a
         second line and the row grows taller. The name column ellipsizes
         instead, which it already does by design. */
      .task-due { font-size: 13px; color: var(--secondary-text-color); min-width: 40px; text-align: right; white-space: nowrap; }
      .overdue-text { color: var(--error-color); font-weight: 500; }

      .complete-btn {
        display: inline-flex;
        --ha-icon-button-size: 32px;
        --mdc-icon-size: 18px;
        /* Green like the panel's check and the labelled button: it was the
           theme's blue here, so Complete had two colours on one screen. */
        color: var(--maint-ok-color, var(--success-color, #4caf50));
      }
      .complete-btn-text { --ha-button-font-size: 13px; flex: none; white-space: nowrap; }
      .complete-btn-text ha-svg-icon { --mdc-icon-size: 18px; }
      /* In the button's place on a task nothing may be done to (paused, off). */
      .inert-label { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; flex: none; }
    `],d([$({attribute:!1})],f.prototype,"hass",2),d([g()],f.prototype,"_config",2),d([g()],f.prototype,"_settings",2),d([g()],f.prototype,"_firstLoadDone",2),d([g()],f.prototype,"_objects",2),d([g()],f.prototype,"_stats",2),d([g()],f.prototype,"_viewFilters",2),d([g()],f.prototype,"_userNames",2),d([g()],f.prototype,"_taskDocs",2);customElements.get("maintenance-supporter-card")||customElements.define("maintenance-supporter-card",f);C({type:"maintenance-supporter-card",name:"Maintenance Supporter",description:"Overview of your maintenance tasks with quick actions.",preview:!0});H();Se(["maintenance-supporter-card","maintenance-battery-fleet-card","maintenance-supporter-panel-card","maintenance-supporter-parts-card"],import.meta.url);export{f as MaintenanceSupporterCard};
