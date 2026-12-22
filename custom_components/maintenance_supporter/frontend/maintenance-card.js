/*! maintenance_supporter frontend 2.129.0 */
import{a as $e,b as W,c as Ce,d as Ee,e as Te,f as Me,g as De,j as Pe,l as Oe,m as ze,q as Ue}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WRI3CLFV.js";import{a as S,b as Z,c as ee,d as ne,e as ae,f as re,g as oe,h as Se,i as E,j as je}from"/maintenance_supporter_cardfiles/card-chunks/chunk-RGHGAZGW.js";import{b as We,d as qe,i as Be}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X5GCSXMX.js";import{a as q,b as Fe,c as He}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JZ2EATT2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-FAURDHSR.js";import{a as Ve}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E37UQJV6.js";import{b as te,c as ie,d as se}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X7TEAOJV.js";import{b as Ge}from"/maintenance_supporter_cardfiles/card-chunks/chunk-5HQ63ZJQ.js";import{c as ke}from"/maintenance_supporter_cardfiles/card-chunks/chunk-T7OVI5P6.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-I7NRVAEJ.js";import{a as M,c as xe}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IVLBAMTM.js";import{a as G,b as z,c as le}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E7GSF3AX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7EAQM535.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-R5WXX4BL.js";import{a as Ae,c as Ie,d as Le}from"/maintenance_supporter_cardfiles/card-chunks/chunk-YNQSOFTW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-72VMDAJY.js";import{b as ye,c as we}from"/maintenance_supporter_cardfiles/card-chunks/chunk-OQLSVPMW.js";import{i as Ne}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FUOX6LGW.js";import{d as Re}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7NZ2JFK6.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2CYUVPTE.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-UBQDJLZV.js";import{a as F}from"/maintenance_supporter_cardfiles/card-chunks/chunk-QVRGCI3W.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-D6XTWGF6.js";import{a as $,b as g}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BLF3LUZG.js";import{$ as _e,K as he,L as ge,M as me,a as d,b as x,ba as fe,e as o,ea as N,h as u,ha as ve,j as k,o as ce,p as V,r as de,s as pe,va as be,w as T,x as r,z as ue}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NRQNKZQG.js";function Ke(c){return(c.tags||[]).includes("photo")}var Je={"maintenance-supporter-card":[null,"picker_desc_card"],"maintenance-supporter-calendar-card":["picker_name_calendar","picker_desc_calendar"],"maintenance-supporter-panel-card":["picker_name_panel","picker_desc_panel"],"maintenance-budget-section-card":["picker_name_budget","picker_desc_budget"],"maintenance-groups-section-card":["picker_name_groups","picker_desc_groups"],"maintenance-vacation-section-card":["picker_name_vacation","picker_desc_vacation"],"maintenance-battery-fleet-card":["picker_name_battery_fleet","picker_desc_battery_fleet"],"maintenance-supporter-parts-card":["picker_name_parts","picker_desc_parts"],"maintenance-supporter":[null,"picker_desc_dashboard"],"maintenance-supporter-section":["picker_name_section","picker_desc_section"],"maintenance-supporter-vacation":["picker_name_vacation_status","picker_desc_vacation_status"],"maintenance-supporter-budget":["picker_name_budget_status","picker_desc_budget_status"],"maintenance-supporter-groups":["picker_name_groups","picker_desc_groups_status"]},B=new WeakMap;function Ze(c){let h=window;for(let e of[...Se(),...h.customStrategies??[]]){let t=Je[e.type];if(!t)continue;B.has(e)||B.set(e,{name:e.name,description:e.description});let i=B.get(e),[n,s]=t;n&&(e.name=r(n,c,i.name)),e.description=r(s,c,i.description)}}function H(){let c=0,h=()=>{let e=document.querySelector("home-assistant")?.hass;if(e?.language){let t=e.language;ue(t).then(()=>Ze(t));return}++c<60&&setTimeout(h,1e3)};h()}function Xe(c,h,e="last-done"){let t=ve(c,h);return t?o`<span class="${e}" title="${r("last_performed",h)}: ${fe(c,h)}">${t}</span>`:null}var j=class extends k{constructor(){super(...arguments);this._statesGate=new S(this);this._config={type:"custom:maintenance-battery-fleet-card"}}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}static getStubConfig(){return{type:"custom:maintenance-battery-fleet-card"}}setConfig(e){this._config=e}connectedCallback(){super.connectedCallback(),import("/maintenance_supporter_cardfiles/card-chunks/battery-fleet-section-BS7P4WIY.js")}getCardSize(){return 6}render(){return this.hass?o`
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
  `,d([$({attribute:!1})],j.prototype,"hass",2),d([g()],j.prototype,"_config",2);customElements.get("maintenance-battery-fleet-card")||customElements.define("maintenance-battery-fleet-card",j);E({type:"maintenance-battery-fleet-card",name:"Battery Fleet",description:"All tracked batteries: what is low now, what runs out soon, and what to buy.",preview:!1});var I="maintenance-supporter-parts-card",A=class extends k{constructor(){super(...arguments);this._config={type:`custom:${I}`};this._statesGate=new S(this)}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}static getConfigElement(){return document.createElement("maintenance-supporter-parts-card-editor")}static getStubConfig(){return{type:`custom:${I}`}}setConfig(e){this._config={...e}}connectedCallback(){super.connectedCallback(),import("/maintenance_supporter_cardfiles/card-chunks/parts-list-MRNJRR6A.js")}getCardSize(){return 5}render(){if(!this.hass)return u;let e=this._config;return o`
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
    `}};A.styles=x`
    ha-card { overflow: hidden; }
    /* the list's rows bring their own 10 px above and below */
    .content { padding: 12px 16px 6px; }
    /* under a title the header's own padding is the gap */
    .content.titled { padding-top: 0; }
  `,d([$({attribute:!1})],A.prototype,"hass",2),d([g()],A.prototype,"_config",2);var D=class extends k{constructor(){super(...arguments);this._config={type:`custom:${I}`};this._objects=null;this._loadStarted=!1}setConfig(e){this._config={...e}}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._loadStarted&&(this._loadStarted=!0,this._loadObjects())}async _loadObjects(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects",compact:!0});this._objects=(e?.objects??[]).filter(t=>(t.parts??[]).length>0).map(t=>({entryId:t.entry_id,name:t.object.name||t.entry_id})).sort((t,i)=>t.name.localeCompare(i.name))}catch{this._objects=[]}}_set(e,t){let i={...this._config};t===""||t===void 0||t===null||e==="low_only"&&t===!1||e==="show_find"&&t===!0||Array.isArray(t)&&t.length===0?delete i[e]:i[e]=t,this._config=i,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:i},bubbles:!0,composed:!0}))}_toggleObject(e,t,i){let n=new Set((this._objects??[]).flatMap(l=>[l.entryId,l.name])),s=(this._config.filter_objects??[]).filter(l=>l!==e&&l!==t&&n.has(l));this._set("filter_objects",i?[...s,e]:s)}render(){let e=T(this.hass),t=this._config,i=new Set(t.filter_objects??[]);return o`
      <div class="editor">
        <div class="field">
          <div class="field-label">${r("card_title",e)}</div>
          <input class="title-input" type="text" .value=${t.title??""}
            @change=${n=>this._set("title",n.target.value.trim())} />
        </div>
        <div class="field">
          <div class="field-label">${r("card_filter_objects",e)}</div>
          ${this._objects===null?o`<div class="field-help">${r("card_loading_objects",e)}</div>`:this._objects.length===0?o`<div class="field-help">${r("parts_card_empty",e)}</div>`:o`<div class="object-list">
                ${this._objects.map(n=>o`
                  ${F({cls:"check-row",checked:i.has(n.entryId)||i.has(n.name),onChange:s=>this._toggleObject(n.entryId,n.name,s.target.checked)},o`<span>${n.name}</span>`)}`)}
              </div>
              <div class="field-help">${r("card_filter_objects_help",e)}</div>`}
        </div>
        ${F({cls:"check-row low-only",checked:!!t.low_only,onChange:n=>this._set("low_only",n.target.checked)},o`<span>${r("parts_card_low_only",e)}</span>`)}
        ${F({cls:"check-row show-find",checked:t.show_find!==!1,onChange:n=>this._set("show_find",n.target.checked)},o`<span>${r("parts_card_show_find",e)}</span>`)}
      </div>
    `}};D.styles=x`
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
  `,d([$({attribute:!1})],D.prototype,"hass",2),d([g()],D.prototype,"_config",2),d([g()],D.prototype,"_objects",2);customElements.get(I)||customElements.define(I,A);customElements.get("maintenance-supporter-parts-card-editor")||customElements.define("maintenance-supporter-parts-card-editor",D);E({type:I,name:"Maintenance Supporter \u2014 Parts",description:"Spare parts and supplies: what is in stock, what was used, what was bought. Find one by name or barcode.",preview:!1});var K=["today","dashboard","calendar","settings"];var L="maintenance-supporter-panel-card",X="maintenance-supporter-panel",Q="maintenance-supporter",Y=870,et=320,tt=480;function it(c){let e=c?.panels?.[Q]?.config?._panel_custom?.module_url;return typeof e=="string"&&e.startsWith("/")?e:null}function st(c){if(c==null||c===""||c==="fill")return null;if(typeof c=="number")return c>0?`${Math.round(c)}px`:null;let h=String(c).trim();return/^\d+(\.\d+)?$/.test(h)?`${h}px`:h||null}var J=class extends HTMLElement{constructor(){super();this._config={type:`custom:${L}`};this._panel=null;this._loading=null;this._observer=null;this._lastWidth=-1;this._preview=!1;this._onResize=()=>this._layout(!0);let e=this.attachShadow({mode:"open"}),t=document.createElement("style");t.textContent=`
      :host { display: block; box-sizing: border-box; overflow: hidden; border-radius: var(--ha-card-border-radius, 12px); }
      .status { padding: 16px; color: var(--secondary-text-color); font-size: 14px; }
      ${X} { display: block; height: 100%; }
    `,e.appendChild(t),this._status=document.createElement("div"),this._status.className="status",this._status.hidden=!0,e.appendChild(this._status)}static getConfigElement(){return document.createElement("maintenance-supporter-panel-card-editor")}static getStubConfig(){return{type:`custom:${L}`}}set preview(e){this._preview=!!e,this._layout(!0)}get preview(){return this._preview}_inEditorPreview(){if(this._preview)return!0;let e=this;for(let t=0;e&&t<40;t++){let i=e;if(i.tagName==="HUI-CARD-PREVIEW"||i.tagName==="HUI-DIALOG-EDIT-CARD")return!0;e=i.parentElement??i.getRootNode().host??null}return!1}setConfig(e){this._config={...e},this._panel&&(this._panel.presets=this._presets()),this._layout(!0)}getCardSize(){return 12}getGridOptions(){return{columns:"full",rows:"auto"}}set hass(e){this._hass=e,this._panel?this._panel.hass=e:this._mount()}get hass(){return this._hass}connectedCallback(){typeof ResizeObserver<"u"&&!this._observer&&(this._observer=new ResizeObserver(()=>this._layout(!1)),this._observer.observe(this)),window.addEventListener("resize",this._onResize),this._layout(!0),this._hass&&this._mount()}disconnectedCallback(){this._observer?.disconnect(),this._observer=null,window.removeEventListener("resize",this._onResize)}_presets(){let e={};return K.includes(this._config.tab??"")&&(e.tab=this._config.tab),typeof this._config.view=="string"&&this._config.view.trim()&&(e.view=this._config.view.trim()),e}_setStatus(e){this._status.textContent=e,this._status.hidden=!1}async _mount(){if(this._panel||this._loading||!this._hass||!this.isConnected)return;let e=T(this._hass);if(!customElements.get(X)){let i=it(this._hass);if(!i){this._setStatus(r("panel_card_not_registered",e));return}this._loading=import(i).then(()=>{},()=>{throw this._setStatus(r("panel_card_load_failed",e)),new Error("panel bundle failed to load")});try{await this._loading}catch{return}finally{this._loading=null}if(this._panel||!this._hass||!this.isConnected)return}let t=document.createElement(X);t.embedded=!0,t.panel=this._hass.panels?.[Q]??{url_path:Q},t.presets=this._presets(),t.narrow=this._narrow(),t.hass=this._hass,this._status.hidden=!0,this.shadowRoot.appendChild(t),this._panel=t,this._layout(!0)}_narrow(){let e=this.getBoundingClientRect().width;return e>0?e<Y:window.innerWidth<Y}_layout(e){let t=this.getBoundingClientRect(),i=Math.round(t.width)!==this._lastWidth;if(!e&&!i)return;this._lastWidth=Math.round(t.width),this._panel&&t.width>0&&(this._panel.narrow=t.width<Y);let n=st(this._config.height);if(n){this.style.height=n;return}if(!this.isConnected)return;if(this._inEditorPreview()){this.style.height=`${tt}px`;return}let s=Math.max(0,this._unscrolledTop(t)),l=Math.max(et,Math.floor(window.innerHeight-s));this.style.height=`${l}px`}_unscrolledTop(e){let t=e.top+window.scrollY,i=this.ownerDocument,n=this.parentElement??this.getRootNode().host??null;for(let s=0;n&&s<100;s++){let l=n;l!==i.documentElement&&l!==i.body&&typeof l.scrollTop=="number"&&l.scrollTop>0&&(t+=l.scrollTop),n=l.parentElement??l.getRootNode().host??null}return t}},R=class extends k{constructor(){super(...arguments);this._config={type:`custom:${L}`};this._views=[];this._viewsLoaded=!1}setConfig(e){this._config={...e}}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._viewsLoaded&&(this._viewsLoaded=!0,this._loadViews())}async _loadViews(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._views=e?.views||[]}catch{this._views=[]}}_set(e,t){let i={...this._config};t===""||t===void 0?delete i[e]:i[e]=t,this._config=i,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:i},bubbles:!0,composed:!0}))}render(){let e=T(this.hass),t=i=>r(i==="today"?"tab_today":i==="calendar"?"tab_calendar":i,e);return o`
      <div class="editor">
        <div class="field">
          <div class="field-label">${r("panel_card_tab",e)}</div>
          <select class="tab-select" .value=${this._config.tab||""} @change=${i=>this._set("tab",i.target.value)}>
            <option value="" ?selected=${!this._config.tab}>${r("panel_card_tab_default",e)}</option>
            ${K.map(i=>o`<option value=${i} ?selected=${this._config.tab===i}>${t(i)}</option>`)}
          </select>
        </div>
        ${this._views.length>0?o`<div class="field">
              <div class="field-label">${r("panel_card_view",e)}</div>
              <select class="view-select" .value=${this._config.view||""} @change=${i=>this._set("view",i.target.value)}>
                <option value="" ?selected=${!this._config.view}>${r("card_saved_view_none",e)}</option>
                ${this._views.map(i=>o`<option value=${i.id} ?selected=${this._config.view===i.id||this._config.view===i.name}>${i.name}</option>`)}
              </select>
            </div>`:u}
        <div class="field">
          <div class="field-label">${r("panel_card_height",e)}</div>
          <input class="height-input" type="text" placeholder="fill"
            .value=${this._config.height===void 0?"":String(this._config.height)}
            @change=${i=>this._set("height",i.target.value.trim())} />
          <div class="field-help">${r("panel_card_height_help",e)}</div>
        </div>
      </div>
    `}};R.styles=x`
    .editor { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
    input.height-input { padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font-size: 14px; max-width: 320px; box-sizing: border-box; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field-label { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; }
    .field-help { font-size: 12px; color: var(--secondary-text-color); }
    select { padding: 8px; border-radius: 4px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font-size: 14px; max-width: 320px; }
  `,d([$({attribute:!1})],R.prototype,"hass",2),d([g()],R.prototype,"_config",2),d([g()],R.prototype,"_views",2);customElements.get(L)||customElements.define(L,J);customElements.get("maintenance-supporter-panel-card-editor")||customElements.define("maintenance-supporter-panel-card-editor",R);E({type:L,name:"Maintenance Supporter \u2014 Panel",description:"The complete Maintenance Supporter panel as a card \u2014 for a panel view / dashboard subview without the sidebar entry.",preview:!1});H();var Ye=2,nt=600,at=6e4,Qe=c=>c.tasks.reduce((h,e)=>h+(e.document_count??0),0),f=class extends k{constructor(){super(...arguments);this._statesGate=new S(this);this._config={type:"custom:maintenance-supporter-card"};this._settings=ie;this._firstLoadDone=!1;this._objects=[];this._stats=null;this._viewFilters=null;this._userNames={};this._userPersons={};this._userService=null;this._userNamesLoaded=!1;this._taskDocs={};this._docsLoadedFor=new Map;this._docsInFlight=Promise.resolve();this._namesInFlight=Promise.resolve();this._follow=new ae(e=>{let t=ne(this._objects,e);t!==null&&(this._objects=t),e.objects&&this.hass&&this._loadIncomplete?(this._userNamesLoaded=!1,this._loadData()):e.objects&&this.hass&&this._readSettings()},()=>{this._loadData()});this._loadIncomplete=!1;this._onCompleted=async e=>{await this._loadData();let t=e.detail;t?.undo&&we(this,this.hass,t,this._lang,()=>{this._loadData()})}}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e)}get _lang(){return T(this.hass)}static async getConfigElement(){return await import("/maintenance_supporter_cardfiles/card-chunks/maintenance-card-editor-JE6MJYD6.js"),document.createElement("maintenance-supporter-card-editor")}static getStubConfig(){return{type:"custom:maintenance-supporter-card",show_header:!0,show_actions:!0,filter_status:[...ce],max_items:10}}setConfig(e){let t=e.view_id!==this._config.view_id;this._config=e,t&&this._follow.started&&this.hass&&this._loadViewFilters()}getCardSize(){return 3}_readSettings(){se(this.hass).then(e=>{this._settings=e}).catch(()=>{})}connectedCallback(){super.connectedCallback()}disconnectedCallback(){super.disconnectedCallback(),this._follow.stop()}updated(e){super.updated(e),ge(this,e),this.hass&&!this._userNamesLoaded&&this._config.show_assignee!==!1&&this._objects.some(t=>t.tasks.some(i=>z(i).length>0))&&this._loadUserNames(),this._loadMissingDocuments(),e.has("hass")&&this.hass&&this.isConnected&&this._follow.sync(this.hass.connection)}async _loadData(){this._readSettings();let e=this._loadViewFilters(),t=!this._firstLoadDone;t&&this.hass&&this._config.show_assignee!==!1&&!this._userNamesLoaded&&this._loadUserNames();let i=Promise.resolve();try{let[n,s]=await Promise.all([t?oe(this.hass):Z(this.hass),ee(this.hass,{first:t})]);await e,this._objects=t&&re(this.hass.connection)||n,i=this._loadMissingDocuments(),this._stats=s,me(this._stats.budget),this._loadIncomplete=!1}catch{this._loadIncomplete=!0}await e||(this._loadIncomplete=!0),t&&await Promise.race([Promise.all([i,this._namesInFlight]),new Promise(n=>setTimeout(n,nt))]),this._firstLoadDone=!0}_assigneeName(e){return this._config.show_assignee===!1?"":z(e).map(t=>this._userNames[t]).filter(Boolean).join(", ")}_assigneeAvatars(e){return Ie(z(e).map(t=>this._userPersons[t]))}_loadUserNames(){return this._userNamesLoaded=!0,this._userService?this._userService.updateHass(this.hass):this._userService=new Le(this.hass),this._namesInFlight=this._userService.getUsers().then(e=>{this._userPersons=Object.fromEntries(e.map(t=>[t.id,Ae(t)])),this._userNames=Object.fromEntries(e.map(t=>[t.id,t.name]))}).catch(()=>{}),this._namesInFlight}_loadMissingDocuments(){if(!this.hass||this._config.show_documents===!1)return this._docsInFlight;let e=this._objects.filter(t=>{let i=this._docsLoadedFor.get(t.entry_id);return Qe(t)!==(i?.links??0)||!!i?.retryAt&&Date.now()>=i.retryAt});return e.length&&(this._docsInFlight=Promise.all([this._docsInFlight,this._loadDocuments(e)]).then(()=>{},()=>{})),this._docsInFlight}async _loadDocuments(e){for(let s of e)this._docsLoadedFor.set(s.entry_id,{links:Qe(s),retryAt:0});let t=s=>this.hass.connection.sendMessagePromise({type:"maintenance_supporter/documents/list",...s}),i={};for(let s of e)i[s.entry_id]={};let n=(s,l)=>{if(!Ke(l))for(let m of l.task_ids||[])(i[s][m]||=[]).push({id:l.id,title:l.title,kind:l.kind,url:l.url})};try{let s=await t({entry_ids:e.map(m=>m.entry_id)}),l=new Map(e.map(m=>[m.object.id,m.entry_id]));for(let m of s.documents||[]){let w=l.get(m.object_id??"");w&&n(w,m)}}catch{await Promise.all(e.map(async s=>{try{for(let l of(await t({entry_id:s.entry_id})).documents||[])n(s.entry_id,l)}catch{delete i[s.entry_id];let l=this._docsLoadedFor.get(s.entry_id);l&&(l.retryAt=Date.now()+at)}}))}this._taskDocs={...this._taskDocs,...i}}_docsFor(e,t){if(this._config.show_documents===!1)return[];let n=[...this._taskDocs[e]?.[t.id]||[]];return t.documentation_url&&n.push({id:`url:${t.id}`,title:r("documentation_label",this._lang),kind:"weblink",url:t.documentation_url}),n}_renderDocChips(e,t){let i=this._docsFor(e,t);if(!i.length)return u;let n=i.slice(Ye);return o`<div class="doc-chips">
      ${i.slice(0,Ye).map(s=>o`
        <button
          type="button"
          class="doc-chip"
          title="${s.title}"
          @click=${l=>{l.stopPropagation(),this._openDoc(s)}}
        >
          <ha-svg-icon .path=${s.kind==="weblink"?Te:Ee}></ha-svg-icon>
          <span>${s.title}</span>
        </button>
      `)}
      ${n.length?o`<span class="doc-chip doc-more" title="${n.map(s=>s.title).join(`
`)}">+${n.length}</span>`:u}
    </div>`}async _openDoc(e){if(e.kind==="weblink"&&e.url){Pe(e.url)&&window.open(e.url,"_blank","noopener");return}try{await Re(this.hass,e.id)}catch{}}async _loadViewFilters(){if(!this._config.view_id)return this._viewFilters=null,!0;try{let t=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"})).views||[]).find(i=>i.id===this._config.view_id);return this._viewFilters=t?t.filters:null,!0}catch{return this._viewFilters=null,!1}}get _selectedTasks(){let e=[],{filter_status:t,filter_objects:i,entity_ids:n,filter_due_min_days:s,filter_due_max_days:l,filter_labels:m,filter_priority:w,filter_areas:P,filter_users:O}=this._config,b=n?.length?new Set(n):null,y=O?.length?new Set([].concat(O).map(_=>_===G?this.hass.user?.id??"":_).filter(Boolean)):null,U=s!==void 0||l!==void 0,a=this._viewFilters,C=a?.user_id===G?this.hass.user?.id??null:a?.user_id??null;for(let _ of this._objects)if(!(a?.place&&(_.object.place||"home")!==a.place)&&!(i?.length&&!i.includes(_.entry_id)&&!i.includes(_.object.name))){if(P?.length){let p=_.object.area_id;if(!p||!P.includes(p))continue}for(let p of _.tasks)if(!p.is_done&&!(p.archived||_.object.archived)&&!(t?.length&&!t.includes(p.status))&&!(m?.length&&!(p.labels||[]).some(v=>m.includes(v)))&&!(w?.length&&!w.includes(p.priority||"normal"))&&!(y&&!z(p).some(v=>y.has(v)))&&!(b&&!(p.sensor_entity_id&&b.has(p.sensor_entity_id)||p.binary_sensor_entity_id&&b.has(p.binary_sensor_entity_id)))){if(U){let v=p.days_until_due;if(v==null||s!==void 0&&v<s||l!==void 0&&v>l)continue}a&&(a.status&&p.status!==a.status||a.label&&!(p.labels||[]).includes(a.label)||a.priority&&(p.priority||"normal")!==a.priority||C&&!le(p,C))||e.push({entry_id:_.entry_id,object_name:_.object.name,task:p})}}return e.sort((_,p)=>{let v=V(_.task.status)-V(p.task.status);return v!==0?v:(_.task.days_until_due??1/0)-(p.task.days_until_due??1/0)}),e}_openComplete(e,t,i=!1){if(!i&&M(t)){this._quickComplete(e,t);return}let n=()=>{let s=this.shadowRoot.querySelector("maintenance-complete-dialog");He(s,Fe({entryId:e,taskId:t.id,taskName:t.name,task:t,objects:this._objects,lang:this._lang,features:this._settings.features,currencySymbol:he(this._stats?.budget),partsCostMode:this._settings.partsCostMode}),this._lang)};customElements.get("maintenance-complete-dialog")?n():import("/maintenance_supporter_cardfiles/card-chunks/complete-dialog-TFGWHEBD.js").then(n)}async _quickComplete(e,t){let i=await xe(this.hass,e,t.id,this._lang);if(i.result==="dialog"){this._openComplete(e,t,!0);return}if(i.result==="failed"||i.result==="already"){this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:i.message},bubbles:!0,composed:!0}));return}await this._loadData(),ye(this,this.hass,{entryId:e,taskId:t.id,taskName:t.name},i.undo,this._lang,()=>{this._loadData()})}_headerCounts(e){let t={overdue:0,due_soon:0,triggered:0};for(let{task:i}of e)de(i.status)&&(t[i.status]+=1);return t}_openTaskDetail(e,t){Be(e,t)}render(){let e=this._lang,t=this._config.title||r("maintenance",e),i=this._config.show_header!==!1,n=this._config.action_style!=="icons",s=this._config.show_actions!==!1,l=(this._config.show_create??s)&&te(this.hass?.user,this._settings.access),m=this._config.compact||!1,w=this._selectedTasks,{max_items:P}=this._config,O=P&&P>0?w.slice(0,P):w,b=this._objects.length||this._stats?this._headerCounts(w):null;return o`
      <ha-card>
        <div class="card-header">
          <h1>${t}</h1>
          <div class="header-right">
            ${i&&b?o`
                  <div class="header-stats">
                    ${b.overdue>0?o`<span class="badge overdue">${b.overdue}</span>`:u}
                    ${b.due_soon>0?o`<span class="badge due_soon">${b.due_soon}</span>`:u}
                    ${b.triggered>0?o`<span class="badge triggered">${b.triggered}</span>`:u}
                  </div>
                `:u}
            ${l?o`
                  <button type="button" class="row-icon-btn hdr-add" title="${r("new_object",e)}" aria-label=${r("new_object",e)}
                    @click=${()=>We()}><ha-svg-icon .path=${De}></ha-svg-icon></button>
                  ${Ge(this._objects)?o`<button type="button" class="row-icon-btn hdr-add" title="${r("add_task",e)}" aria-label=${r("add_task",e)}
                        @click=${()=>qe("",this._objects)}><ha-svg-icon .path=${Me}></ha-svg-icon></button>`:u}
                `:u}
          </div>
        </div>
        ${this._firstLoadDone?O.length===0?this._objects.some(y=>y.tasks.length>0)?o`<div class="empty-card">
                <!-- (#86) tasks exist but none match the filter (default:
                     actionable-only) — "all caught up", NOT "no tasks yet". -->
                <div class="all-caught-up">✓ ${r("card_all_caught_up",e)}</div>
              </div>`:o`<div class="empty-card">
                <div>${r("card_no_tasks_title",e)}</div>
                <a class="empty-link" href="/maintenance-supporter">${r("card_no_tasks_cta",e)}</a>
              </div>`:o`
              <div class="task-list ${m?"compact":""}">
                ${O.map(({entry_id:y,object_name:U,task:a})=>o`
                    <div class="task-item clickable"
                         @click=${()=>this._openTaskDetail(y,a.id)}
                         title="${r("open_task",e)}">
                      <div class="status-dot" style="background: ${Ue(a)}"></div>
                      <div class="task-info">
                        <div class="task-name" role="button" tabindex="0" @keydown=${Ve}>
                          ${m&&this._assigneeName(a)?o`<span class="compact-assignee" title="${this._assigneeName(a)}">${this._assigneeAvatars(a)}</span>`:u}${ze(a.name,a.next_event_titles,Oe(a,this._lang))}
                          ${a.due_override&&!Ne(a.id,this._objects.find(C=>C.entry_id===y)?.tasks)?o`<ha-svg-icon
                                class="postponed-icon"
                                .path=${$e}
                                title="${r("postponed",e)}"
                              ></ha-svg-icon>`:u}
                        </div>
                        ${m?u:o`<div class="task-meta">
                              ${U} · ${_e(a.type,e)}${q(a)?o` · ${q(a)}`:u}${this._assigneeName(a)?o` · <span class="assignee"
                                    >${this._assigneeAvatars(a)}${this._assigneeName(a)}</span
                                  >`:u}
                            </div>`}
                      </div>
                      ${this._renderDocChips(y,a)}
                      <div class="task-due">
                        ${a.days_until_due!==null&&a.days_until_due!==void 0?a.days_until_due<0?o`<span class="overdue-text">${N(a.days_until_due,e)}</span>`:N(a.days_until_due,e):a.trigger_active?"\u26A1":Xe(a.last_performed,e)??"\u2014"}
                      </div>
                      ${s&&pe(a)?o`<span class="inert-label">${r(a.enabled===!1?"disabled":"paused",e)}</span>`:s&&ke(a)?o`<span class="inert-label" title=${r("completes_itself_help",e)}>${r("completes_itself",e)}</span>`:s&&n?o`
                            <ha-button
                              size="small"
                              appearance="accent"
                              variant="success"
                              class="complete-btn-text"
                              title="${M(a)?r("qr_action_quick_complete",e):r("complete",e)}"
                              @click=${C=>{C.stopPropagation(),this._openComplete(y,a)}}
                            >
                              <ha-svg-icon slot="start" .path=${W}></ha-svg-icon>${r("complete",e)}
                            </ha-button>
                          `:s?o`
                            <!-- A plain button drawn like an ha-icon-button, which is
                                 far too heavy to create per row (perf 2026-11-05: a card
                                 of 163 tasks made 165 of them and 616 ha-icon). -->
                            <button
                              type="button"
                              class="row-icon-btn complete-btn${M(a)?" quick":""}"
                              title="${M(a)?r("qr_action_quick_complete",e):r("complete",e)}"
                              aria-label=${M(a)?r("qr_action_quick_complete",e):r("complete",e)}
                              @click=${C=>{C.stopPropagation(),this._openComplete(y,a)}}
                            ><!-- #233: an open circle to tick off; a check read as done already --><ha-svg-icon
                              .path=${M(a)?Ce:W}></ha-svg-icon></button>
                          `:u}
                    </div>
                  `)}
              </div>
            `:o`<div class="card-loading">${r("loading",e)}</div>`}
      </ha-card>
      <maintenance-complete-dialog
        .hass=${this.hass}
        @task-completed=${this._onCompleted}
      ></maintenance-complete-dialog>
    `}};f.styles=[be,x`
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
    `],d([$({attribute:!1})],f.prototype,"hass",2),d([g()],f.prototype,"_config",2),d([g()],f.prototype,"_settings",2),d([g()],f.prototype,"_firstLoadDone",2),d([g()],f.prototype,"_objects",2),d([g()],f.prototype,"_stats",2),d([g()],f.prototype,"_viewFilters",2),d([g()],f.prototype,"_userNames",2),d([g()],f.prototype,"_taskDocs",2);customElements.get("maintenance-supporter-card")||customElements.define("maintenance-supporter-card",f);E({type:"maintenance-supporter-card",name:"Maintenance Supporter",description:"Overview of your maintenance tasks with quick actions.",preview:!0});H();je(["maintenance-supporter-card","maintenance-battery-fleet-card","maintenance-supporter-panel-card","maintenance-supporter-parts-card"],import.meta.url);export{f as MaintenanceSupporterCard};
