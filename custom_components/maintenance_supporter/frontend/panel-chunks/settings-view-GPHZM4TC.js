/*! maintenance_supporter frontend 2.126.0 */
import{a as I,d as R,e as ae,f as re,g as oe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KMUD6LZK.js";import{b as we,c as ke,d as Ee}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ALT22MJZ.js";import{c as xe,d as P}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-WXGYZ54H.js";import{a as le,b as ce,c as de,f as pe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UTUYONY3.js";import{a as _e,b as ge}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-LYQF6Z2X.js";import{a as k}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MEMZTIIA.js";import{a as w}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-DJMKAKJ7.js";import{a as ue,b as ve}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-EVF6RMOL.js";import{a as H}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YORD2V4D.js";import{a as Z}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IL6U7GZU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-W7YDYLQ3.js";import{a as ne}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-I4B53ZCS.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-YKDFLI7R.js";import{a as V,b as J}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PFPFYY7P.js";import{b as F}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-HTN547DC.js";import{c as fe,e as ye,j as $e}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-QGPQS3SD.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-NUMAWWG3.js";import{b as he}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RKUCM3EJ.js";import{b as y}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BM5YA2SF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BV6JV44M.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-L4HS3UU5.js";import{a as G,b as Q,c as W}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KKDWSBEM.js";import{a as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5H7IGG2P.js";import{a as me,b as be,c as A}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-L4LEIIRJ.js";import{a as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UIALXUMV.js";import{a as L,b as ee,d as te,e as se,h as ie}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-VWU72EVD.js";import{b as T,c as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W5W35RUA.js";import{H as x,Q as C,V as Y,a as p,b as B,e as r,g as M,h as l,k as U,o as D,p as K,q as s,va as X}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2DENTQPS.js";var E=class extends W{constructor(u){if(super(u),this.it=l,u.type!==G.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(u){if(u===l||u==null)return this._t=void 0,this.it=u;if(u===M)return u;if(typeof u!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(u===this.it)return this._t;this.it=u;let e=[u];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};E.directiveName="unsafeHTML",E.resultType=1;var qe=Q(E);var Ie=new Set(["missing name","not an object","invalid object data","malformed data"]),Re=["exists","invalid","error"],Se=15;function Te(b){let u={exists:[],invalid:[],error:[]};for(let e of Array.isArray(b)?b:[]){if(!e||typeof e!="object")continue;let{name:t,reason:i}=e,n=i==="already_configured"?"exists":Ie.has(String(i))?"invalid":"error";u[n].push(typeof t=="string"&&t.trim()?t.trim():"?")}return Re.filter(e=>u[e].length).map(e=>({kind:e,names:u[e].slice(0,Se),more:Math.max(0,u[e].length-Se)}))}function Ae(b){let u=b.replace(/^\uFEFF/,"").trimStart().split(/\r?\n/,1)[0]??"",e=i=>u.split(i).length-1,t=e(";")>e(",")?";":",";return u.split(t).some(i=>i.trim().replace(/^"(.*)"$/,"$1")==="object_name")}function Ce(b,u=x()){if(b.is_active)return"active";if(!b.enabled)return"inactive";let e=b.window_end?b.window_end.slice(0,10):"";return e&&e<u?"ended":"scheduled"}var z="auto",N=[["en","English"],["cs","\u010Ce\u0161tina"],["da","Dansk"],["de","Deutsch"],["es","Espa\xF1ol"],["fi","Suomi"],["fr","Fran\xE7ais"],["hi","\u0939\u093F\u0928\u094D\u0926\u0940"],["hu","Magyar"],["it","Italiano"],["ja","\u65E5\u672C\u8A9E"],["ko","\uD55C\uAD6D\uC5B4"],["nb","Norsk bokm\xE5l"],["nl","Nederlands"],["pl","Polski"],["pt","Portugu\xEAs"],["pt-br","Portugu\xEAs (Brasil)"],["ru","\u0420\u0443\u0441\u0441\u043A\u0438\u0439"],["sk","Sloven\u010Dina"],["sv","Svenska"],["tr","T\xFCrk\xE7e"],["uk","\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430"],["zh","\u7B80\u4F53\u4E2D\u6587"],["zh-hant","\u7E41\u9AD4\u4E2D\u6587"]];function je(b){return N.find(([u])=>u===b)?.[1]??b}var Pe={exists:"settings_import_skipped_exists",invalid:"settings_import_skipped_invalid",error:"settings_import_skipped_error"},ze=["EUR","USD","GBP","JPY","CHF","CAD","AUD","NZD","CNY","INR","BRL","CZK","PLN","RUB","SEK","NOK","DKK","UAH","ZAR"],Ne=(([b,u])=>Array.from({length:u-b+1},(e,t)=>b+t))(me.currency_decimals),d=class extends U{constructor(){super(...arguments);this.budget=null;this._settings=null;this._loading=!0;this._importCsv="";this._importUnmatched=[];this._importSkipped=[];this._importLoading=!1;this._includeHistory=!0;this._historyCsvFrom="";this._historyCsvTo="";this._toast="";this._testingNotification=!1;this._personTargets=[];this._testingUser="";this._users=[];this._savedViews=[];this._vacEnabled=!1;this._vacStart="";this._vacEnd="";this._vacBuffer=3;this._vacExempt=new Set;this._vacIsActive=!1;this._vacWindowEnd=null;this._vacAllTasks=[];this._vacPreview=[];this._vacPreviewLoading=!1;this._previewBusy=!1;this._vacSaving=!1;this._qrObjects=[];this._qrSelectedEntries=new Set;this._qrActions=new Set(["view"]);this._qrUrlMode="companion";this._qrBatchLoading=!1;this._qrBatchResults=[];this._qrObjectsLoaded=!1;this._exportObjects=[];this._exportSelectedEntries=new Set;this._exportObjectsLoaded=!1;this._docArchiveLoading=!1;this._loaded=!1;this._userService=null;this._sendTestNotification=async e=>{e?this._testingUser=e:this._testingNotification=!0;try{let t=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/global/test_notification",...e?{user_id:e}:{}}),i=t.message||(t.success?s("test_notification_success",this._lang):s("test_notification_failed",this._lang));this._showToast(i)}catch{this._showToast(s("test_notification_failed",this._lang))}finally{e?this._testingUser="":this._testingNotification=!1}};this._toastTimer=new ue;this._offBetaUi=null;this._compacting=!1;this._allTemplates=[];this._templateCategories={};this._homeProfile=null;this._tplOpenGroups=new Set;this._templatesRequested=!1;this._vacQueued=null}get _lang(){return K(this.hass)}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._loaded?(this._loaded=!0,this._userService=new pe(this.hass),this._loadSettings(),this._loadUsers()):e.has("hass")&&this.hass&&this._userService&&this._userService.updateHass(this.hass)}async _loadUsers(){if(this._userService){try{this._users=await this._userService.getUsers()}catch{this._users=[]}this._loadNotifyTargets()}}async _loadNotifyTargets(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/notify/user_targets"});this._personTargets=e.targets||[]}catch{this._personTargets=[]}}async _loadSettings(){this._loading=!0;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/settings"});this._settings=e,C(this._settings.budget),this._hydrateVacationFromSettings()}catch{}try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._savedViews=e.views||[]}catch{}this._loading=!1}_hydrateVacationFromSettings(){let e=this._settings?.vacation;e&&(this._vacEnabled=e.enabled,this._vacStart=e.start||"",this._vacEnd=e.end||"",this._vacBuffer=e.buffer_days,this._vacExempt=new Set(e.exempt_task_ids||[]),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end)}_renderBatteryLifetimes(e){let t=this._settings?.general?.battery_lifetimes;if(!t||!t.length)return l;let i=this._settings?.general?.battery_lifetime_months??{},n=m=>s("lifetime_source_"+m.source,e),o=s("settings_battery_lifetime_months",e),a=m=>m.learned_models.length?r`<div class="bl-learned">${s("settings_battery_lifetime_learned_models",e).replace("{list}",m.learned_models.map($=>`${$.model} ${$.months} ${o} (${$.samples})`).join(" \xB7 "))}</div>`:l,c=(m,$,O)=>{let S=Number.parseInt($.value,10);if(!Number.isFinite(S)||S<1||S>240){$.value=String(O);return}this._updateSetting("battery_lifetime_months",{...i,[m]:S}).then(He=>{He||($.value=String(O))})},g=m=>{let $={...i};delete $[m],this._updateSetting("battery_lifetime_months",$)},h=t.filter(m=>m.in_fleet),f=t.filter(m=>!m.in_fleet),q=m=>r`
      <div class="bl-row ${m.source==="override"?"bl-override":""}">
        <span class="bl-type">${m.type}${m.in_fleet?r` <span class="bl-fleet">${s("settings_battery_lifetime_in_fleet",e)}</span>`:l}</span>
        <input class="bl-months" type="number" min="1" max="240" .value=${String(m.months)}
          @change=${$=>c(m.type,$.target,m.months)} />
        <span class="bl-unit">${s("settings_battery_lifetime_months",e)}</span>
        <span class="bl-source">${n(m)}</span>
        ${m.source==="override"?r`<button type="button" class="bl-reset" @click=${()=>g(m.type)}>${s("settings_battery_lifetime_reset",e)}</button>`:l}
        ${a(m)}
      </div>`;return r`
      <h4 class="bl-title">${s("settings_battery_lifetimes",e)}</h4>
      <div class="setting-hint">${s("settings_battery_lifetimes_hint",e)}</div>
      <div class="bl-table">
        ${h.map(q)}
        ${f.length?r`${k({cls:"bl-more",header:r`${f.length} ×`},r`${f.map(q)}`)}`:l}
      </div>
    `}_renderBatteryNotesHint(e){let t=this._settings?.general?.battery_notes;if(!t||!t.devices)return l;let i=this._settings?.general?.battery_low_percent??20,n=t.default>i,o=s("bn_summary",e).replace("{name}","Battery Notes").replace("{pct}",String(t.default)).replace("{n}",String(t.devices)),a=(n?s("bn_above_floor",e).replace("{name}","Battery Notes"):s("bn_floor_decides",e)).replace("{floor}",String(i)),c=o.search(/[:：]/),g=c<0?o:o.slice(0,c),h=c<0?"":o.slice(c);return r`
      <div class="bn-note${n?" warn":""}">
        <ha-icon icon="${n?"mdi:alert-outline":"mdi:battery-heart-variant"}"></ha-icon>
        <span>
          <a class="bn-link" href="/config/integrations/integration/battery_notes">${g}</a>${h}
          ${t.overrides.length?r` · ${s("bn_overrides",e).replace("{n}",String(t.overrides.length+t.more))}
                ${t.overrides.map((f,q)=>r`${q?" \xB7 ":" "}${f.device_id?r`<a class="bn-link" href="/config/devices/device/${f.device_id}">${f.name}</a>`:f.name} (${f.threshold} %)`)}
                ${t.more?r` <span class="bn-more">${s("bn_more",e).replace("{n}",String(t.more))}</span>`:l}`:l}
          <span class="bn-sub">${a}</span>
        </span>
      </div>`}_renderMemberAvatars(e){if(!this._users.length)return l;let t=this._settings?.member_display||{};return r`
      <div class="settings-section member-avatars" data-section="member_avatars">
        <h3>${s("member_avatars",e)}</h3>
        <p class="section-desc">${s("member_avatars_hint",e)}</p>
        ${this._users.map(i=>{let n=ce(i),o=t[i.id]||{};return r`
            <div class="member-avatar-row">
              ${de(n)}
              <span class="member-avatar-name">${i.name}</span>
              <input class="member-initials" type="text" maxlength="3" autocomplete="off"
                aria-label="${s("member_initials",e)}"
                placeholder="${n.initials}"
                .value=${o.initials??""}
                @change=${a=>this._setMemberAvatar(i.id,{initials:a.target.value})} />
              <span class="member-palette" role="radiogroup" aria-label="${s("member_color",e)}">
                ${le.map(a=>r`
                  <button type="button" class="member-swatch${n.color===a?" selected":""}"
                    style="--person-color: ${a}" title=${a} aria-label=${a}
                    @click=${()=>this._setMemberAvatar(i.id,{color:a})}></button>`)}
              </span>
              ${o.initials||o.color?r`<button class="ha-button secondary member-reset" @click=${()=>this._setMemberAvatar(i.id,null)}>${s("member_avatar_reset",e)}</button>`:l}
            </div>`})}
      </div>`}async _setMemberAvatar(e,t){let i={...this._settings?.member_display||{}};if(t===null)delete i[e];else{let n={...i[e]||{},...t};"initials"in t&&!(t.initials||"").trim()&&delete n.initials,Object.keys(n).length?i[e]=n:delete i[e]}await this._updateSetting("member_display",i);try{this._users=await this._userService?.getUsers(!0)??this._users}catch{}}async _updateSetting(e,t){let i=await this._ws({type:"maintenance_supporter/global/update",settings:{[e]:t}});return i?(this._settings=i,C(this._settings.budget),$e(),e==="advanced_beta_editor_visible"&&ee(t===!0),this._showToast(s("settings_saved",this._lang)),this.dispatchEvent(new CustomEvent("settings-changed")),!0):(this.requestUpdate(),!1)}_showToast(e){if(L()){ve(this,e);return}this._toast=e,this._toastTimer.schedule(()=>{this._toast=""})}connectedCallback(){super.connectedCallback(),this._offBetaUi=ie(()=>this.requestUpdate())}disconnectedCallback(){super.disconnectedCallback(),this._offBetaUi?.(),this._offBetaUi=null,this._toastTimer.clear(),this._toast=""}_ws(e,t,i){return j(this,e,{fallbackKey:t,busy:i,onError:n=>this._showToast(n)})}async _compactReferenceNumbers(){let e=this._lang;if(this._compacting||!await he(this.hass,{title:s("settings_compact_refs",e),message:s("settings_compact_refs_confirm",e),confirmText:s("settings_compact_refs",e),danger:!0}))return;let i=await this._ws({type:"maintenance_supporter/reference_numbers/compact"},"action_error",n=>{this._compacting=n});i&&this._showToast(s("settings_compact_refs_done",e).replace("{objects}",String(i.objects)).replace("{tasks}",String(i.tasks)).replace("{completions}",String(i.completions)))}_onBoundedIntChange(e,t,i,n,o){let a=e.target,c=parseInt(a.value,10);if(Number.isInteger(c)&&c>=i&&c<=n){this._updateSetting(t,c).then(g=>{g||(a.value=String(o))});return}this._showToast(s("settings_value_out_of_range",this._lang).replace("{min}",String(i)).replace("{max}",String(n))),a.value=String(o)}_intSetting(e,t){let[i,n]=be(e);return r`<input type="number" min=${i} max=${n} .value=${String(t)}
      @change=${o=>this._onBoundedIntChange(o,e,i,n,t)} />`}_downloadFile(e,t,i){V(e,t,i)}render(){let e=this._lang;return this._loading||!this._settings?r`<div class="settings-loading">Loading…</div>`:r`
      ${this._renderFeatures(e)}
      ${this._renderPanelAccess(e)}
      ${this._renderSharedDevices(e)}
      ${this._renderMemberAvatars(e)}
      ${this._renderGeneral(e)}
      ${this._renderObjectsColumns(e)}
      ${this._settings.general.notifications_enabled?this._renderNotifications(e):l}
      ${this.features.budget?this._renderBudget(e):l}
      ${this._renderArchive(e)}
      ${this._renderVacation(e)}
      ${this._renderPrintQr(e)}
      ${this._renderImportExport(e)}
      ${this._renderHomeProfile(e)}
      ${this._renderTemplateToggles(e)}
      ${this._toast?r`<div class="settings-toast">${this._toast}</div>`:l}
    `}scrollToSection(e){requestAnimationFrame(()=>{let t=this.shadowRoot;if(!t)return;let i=t.querySelector(`[data-section="${e}"]`)??t.querySelector(`[data-section-alt="${e}"]`);i&&i.scrollIntoView({behavior:"smooth",block:"start"})})}_renderPanelAccess(e){let t=new Set(this._settings.admin_panel_user_ids||[]),i=this._users.filter(a=>!a.is_admin),n=this._settings.operator_write_enabled??!1,o=(a,c)=>{let g=new Set(t);c?g.add(a):g.delete(a),this._updateSetting("admin_panel_user_ids",[...g])};return r`
      <div class="settings-section">
        <h3>${s("settings_panel_access",e)} ${n&&t.size>0?r`<span class="section-badge">${t.size}</span>`:l}</h3>
        <p class="section-desc">${s("settings_panel_access_desc",e)}</p>
        ${this._switchRow(s("settings_operator_write",e),s("settings_operator_write_desc",e),n,a=>this._updateSetting("operator_write_enabled",a))}
        ${n?i.length===0?r`<div class="setting-row hint">${s("no_non_admin_users",e)}</div>`:i.map(a=>r`
              ${this._switchRow(a.name||a.id.slice(0,8),a.is_owner?s("owner_label",e):"",t.has(a.id),c=>o(a.id,c))}
            `):l}
      </div>
    `}_renderSharedDevices(e){let t=new Set(this._settings.shared_device_user_ids||[]),i=(n,o)=>{let a=new Set(t);o?a.add(n):a.delete(n),this._updateSetting("shared_device_user_ids",[...a])};return r`
      <div class="settings-section shared-devices">
        <h3>${s("settings_shared_devices",e)} ${t.size>0?r`<span class="section-badge">${t.size}</span>`:l}</h3>
        <p class="section-desc">${s("settings_shared_devices_desc",e)}</p>
        ${this._users.map(n=>r`
          ${this._switchRow(n.name||n.id.slice(0,8),void 0,t.has(n.id),o=>i(n.id,o))}
        `)}
      </div>
    `}_switchesAreHa(){return se("ha-settings-row")&&te("ha-switch")}_switchRow(e,t,i,n,o=""){return this._switchesAreHa()?r`
        <ha-settings-row class="ha-setting-row${o?" "+o:""}">
          <span slot="heading">${e}</span>
          ${t?r`<span slot="description">${t}</span>`:l}
          <ha-switch .checked=${i} @change=${a=>n(a.target.checked)}></ha-switch>
        </ha-settings-row>`:r`
      <label class="setting-row${o?" "+o:""}">
        <span>
          <span class="setting-label">${e}</span>
          ${t!==void 0?r`<span class="setting-desc">${t}</span>`:l}
        </span>
        <input type="checkbox" .checked=${i} @change=${a=>n(a.target.checked)} />
      </label>`}_renderFeatures(e){let t=this._settings.features,i=[{key:"adaptive",settingKey:"advanced_adaptive_visible",label:s("feat_adaptive",e),desc:s("feat_adaptive_desc",e)},{key:"seasonal",settingKey:"advanced_seasonal_visible",label:s("feat_seasonal",e),desc:s("feat_seasonal_desc",e)},{key:"environmental",settingKey:"advanced_environmental_visible",label:s("feat_environmental",e),desc:s("feat_environmental_desc",e)},{key:"budget",settingKey:"advanced_budget_visible",label:s("feat_budget",e),desc:s("feat_budget_desc",e)},{key:"groups",settingKey:"advanced_groups_visible",label:s("feat_groups",e),desc:s("feat_groups_desc",e)},{key:"checklists",settingKey:"advanced_checklists_visible",label:s("feat_checklists",e),desc:s("feat_checklists_desc",e)},{key:"schedule_time",settingKey:"advanced_schedule_time_visible",label:s("feat_schedule_time",e),desc:s("feat_schedule_time_desc",e)},{key:"completion_actions",settingKey:"advanced_completion_actions_visible",label:s("feat_completion_actions",e),desc:s("feat_completion_actions_desc_v2",e)},{key:"places",settingKey:"advanced_places_visible",label:s("feat_places",e),desc:s("feat_places_desc",e)},{key:"beta_editor",settingKey:"advanced_beta_editor_visible",label:s("feat_beta_editor",e),desc:s("feat_beta_editor_desc",e)}];return r`
      <div class="settings-section" data-section="settings" data-section-alt="groups">
        <h3>${s("settings_features",e)}</h3>
        <p class="section-desc">${s("settings_features_desc",e)}</p>
        ${i.map(n=>this._switchRow(n.label,n.desc,t[n.key],o=>this._updateSetting(n.settingKey,o)))}
      </div>
    `}async _loadTemplates(){if(!this._templatesRequested){this._templatesRequested=!0;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._allTemplates=e.templates||[],this._templateCategories=e.categories||{},this._homeProfile=e.profile??null}catch{}}}_renderHomeProfile(e){this._loadTemplates();let t=this._homeProfile,i=this._settings.home_type||"auto",n=t?.climate,o=n&&n.koppen?s("home_climate_value",e).replace("{koppen}",n.koppen).replace("{cold}",String(n.coldest_c??"\u2013")).replace("{warm}",String(n.warmest_c??"\u2013")):s("home_climate_unknown",e),a=re(t?.country,e);return r`
      <div class="settings-section" data-section="home_profile">
        <h3>${s("home_profile_title",e)}</h3>
        <p class="section-desc">${s("home_profile_hint",e)}</p>
        <label class="setting-row">
          <span class="setting-label">${s("home_type_label",e)}</span>
          ${y({cls:"home-type",value:i,live:!0,onChange:c=>{this._setHomeType(c.target.value)}},r`
            <option value="auto" ?selected=${i==="auto"}>
              ${s("home_type_auto",e).replace("{detected}",ae(t?.dwelling_detected??"unknown",e))}
            </option>
            <option value="house" ?selected=${i==="house"}>${s("home_dwelling_house",e)}</option>
            <option value="apartment" ?selected=${i==="apartment"}>${s("home_dwelling_apartment",e)}</option>
          `)}
        </label>
        ${t&&t.dwelling_reasons.length?r`<div class="setting-hint home-detected">
              ${s("home_detected_from",e).replace("{reasons}",oe(t.dwelling_reasons,e))}
            </div>`:l}
        <div class="setting-row home-climate">
          <span class="setting-label">${s("home_climate_label",e)}</span>
          <span class="home-climate-value">${a?`${a} \xB7 `:""}${o}</span>
        </div>
        ${t?.regions?.length?this._renderHomeRegion(t,e):l}
        ${t?.hemisphere==="south"?r`<div class="setting-hint">${s("home_hemisphere_south",e)}</div>`:l}
        ${t&&t.traits.length?r`<div class="home-traits">
              ${t.traits.map(c=>r`<span class="home-trait">${s(`home_trait_${c}`,e)}</span>`)}
            </div>`:l}
      </div>
    `}_renderHomeRegion(e,t){let i=e.regions||[],n=this._settings.home_region||"auto",o=i.some(c=>c.code===n)?n:"auto",a=e.region_detected_name||s("home_region_none",t);return r`
      <label class="setting-row">
        <span class="setting-label">${s("home_region_label",t)}</span>
        ${y({cls:"home-region",value:o,live:!0,onChange:c=>{this._setHomeRegion(c.target.value)}},r`
          <option value="auto" ?selected=${o==="auto"}>${s("home_type_auto",t).replace("{detected}",a)}</option>
          ${i.map(c=>r`<option value=${c.code} ?selected=${o===c.code}>${c.name}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${s("home_region_hint",t)}</div>
    `}async _setHomeRegion(e){await this._updateSetting("home_region",e)&&(this._templatesRequested=!1,await this._loadTemplates())}async _setHomeType(e){await this._updateSetting("home_type",e)&&(this._templatesRequested=!1,await this._loadTemplates())}_renderTemplateToggles(e){this._loadTemplates();let t=new Set(this._settings.disabled_template_ids||[]),i=new Map;for(let o of Object.keys(this._templateCategories))i.set(o,[]);for(let o of this._allTemplates)i.has(o.category)||i.set(o.category,[]),i.get(o.category).push(o);let n=o=>this._templateCategories[o]?.["name_"+e]||this._templateCategories[o]?.name_en||o;return r`
      <div class="settings-section" data-section="templates">
        <h3>${s("settings_templates_label",e)}</h3>
        <p class="section-desc">${s("settings_templates_hint",e)}</p>
        ${[...i.entries()].filter(([,o])=>o.length>0).map(([o,a])=>{let c=a.filter(h=>!t.has(h.id)).length,g=this._tplOpenGroups.has(o);return r`
            <div class="tpl-group">
              <div
                class="tpl-group-head"
                role="button"
                tabindex="0"
                @click=${()=>this._toggleTplGroupOpen(o)}
                @keydown=${F(()=>this._toggleTplGroupOpen(o))}
              >
                <ha-icon class="tpl-chevron" icon=${g?"mdi:chevron-down":"mdi:chevron-right"}></ha-icon>
                <ha-icon icon=${this._templateCategories[o]?.icon||"mdi:folder-outline"}></ha-icon>
                <span class="tpl-group-name">${n(o)}</span>
                <span class="tpl-group-count">${c}/${a.length}</span>
                <input
                  type="checkbox"
                  title=${s("settings_templates_toggle_group",e)}
                  .checked=${c===a.length}
                  @click=${h=>h.stopPropagation()}
                  @change=${h=>this._toggleTemplateGroup(a.map(f=>f.id),h.target.checked)}
                />
              </div>
              ${g?a.map(h=>r`
                    ${this._switchesAreHa()?this._switchRow(h.name,void 0,!t.has(h.id),f=>this._toggleTemplate(h.id,f),"tpl-row"):r`${v({cls:"setting-row tpl-row",checked:!t.has(h.id),onChange:f=>this._toggleTemplate(h.id,f.target.checked),boxAfter:!0},r`<span class="setting-label">${h.name}</span>`)}`}
                  `):l}
            </div>
          `})}
      </div>
    `}_toggleTemplate(e,t){let i=new Set(this._settings.disabled_template_ids||[]);t?i.delete(e):i.add(e),this._updateSetting("disabled_template_ids",[...i])}_toggleTplGroupOpen(e){let t=new Set(this._tplOpenGroups);t.has(e)?t.delete(e):t.add(e),this._tplOpenGroups=t}_toggleTemplateGroup(e,t){let i=new Set(this._settings.disabled_template_ids||[]);for(let n of e)t?i.delete(n):i.add(n);this._updateSetting("disabled_template_ids",[...i])}_renderObjectsColumns(e){let t=R(this._settings.objects_table_columns);return r`
      <div class="settings-section" data-section="objects_table_columns">
        <h3>${s("objects_table_columns_label",e)}</h3>
        <p class="section-desc">${s("objects_table_columns_hint",e)}</p>
        ${I.map(i=>r`
          ${v({cls:"setting-row",checked:t.includes(i.key),disabled:!!i.required,onChange:n=>this._toggleColumn(i.key,n.target.checked),boxAfter:!0},r`<span class="setting-label">${s(i.labelKey,e)}</span>`)}
        `)}
      </div>
    `}_toggleColumn(e,t){let i=new Set(R(this._settings.objects_table_columns));t?i.add(e):i.delete(e);let n=I.filter(o=>o.required||i.has(o.key)).map(o=>o.key);this._updateSetting("objects_table_columns",n)}_renderGeneral(e){let t=this._settings.general,i=ye(t.row_action_style,t.row_action_style_set,!!this.features?.beta_editor),n=t.notify_targets??[],o=this._settings.budget;return r`
      <div class="settings-section">
        <h3>${s("settings_general",e)}</h3>
        <label class="setting-row">
          <span class="setting-label">${s("settings_default_warning",e)}</span>
          <!-- No live() on the typed number inputs below (bug audit
               2026-09-12, #176 class): a hass re-render must not reset a
               half-typed value; rejects snap back via _onBoundedIntChange. -->
          <!-- 0 = no warning window (due soon only on the due date) — #145. -->
          ${this._intSetting("default_warning_days",t.default_warning_days)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_consumable_threshold",e)}</span>
          ${this._intSetting("default_consumable_threshold",t.default_consumable_threshold??10)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_battery_low_percent",e)}</span>
          ${this._intSetting("battery_low_percent",t.battery_low_percent??20)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_battery_recovered_percent",e)}</span>
          ${this._intSetting("battery_recovered_percent",t.battery_recovered_percent??50)}
        </label>
        <div class="setting-hint">${s("settings_battery_recovered_percent_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_battery_low_delay",e)}</span>
          ${this._intSetting("battery_low_delay_minutes",t.battery_low_delay_minutes??0)}
        </label>
        <div class="setting-hint">${s("settings_battery_low_delay_hint",e)}</div>
        ${v({cls:"setting-row",inputCls:"auto-record-recovery",checked:t.battery_auto_record_recovery===!0,onChange:a=>this._updateSetting("battery_auto_record_recovery",a.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_battery_auto_record",e)}</span>`)}
        <div class="setting-hint">${s("settings_battery_auto_record_hint",e)}</div>
        ${this._renderBatteryNotesHint(e)}
        ${this._renderBatteryLifetimes(e)}
        <div class="setting-hint">${s("settings_thresholds_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_part_search_url",e)}</span>
          <!-- D#182: no live() — same typed-input rule as the numbers above; the
               placeholder shows the automatic template (country, then language). -->
          <input type="url" class="part-search-url" .value=${t.part_search_url_template??""}
            placeholder=${t.part_search_url_default??""}
            @change=${a=>this._updateSetting("part_search_url_template",a.target.value.trim())} />
        </label>
        <div class="setting-hint">${s("settings_part_search_url_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_row_actions",e)}</span>
          ${y({value:i,live:!0,onChange:a=>this._updateSetting("row_action_style",a.target.value)},r`
            ${fe.map(a=>r`
              <option value=${a} ?selected=${i===a}>${s(`row_actions_${a}`,e)}</option>`)}
          `)}
        </label>
        ${v({cls:"setting-row",inputCls:"refs-in-lists",checked:t.ref_numbers_in_lists===!0,onChange:a=>this._updateSetting("ref_numbers_in_lists",a.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_ref_numbers_in_lists",e)}</span>`)}
        <div class="setting-hint">${s("settings_ref_numbers_in_lists_hint",e)}</div>
        ${this.hass?.user?.is_admin?r`<div class="setting-row">
              <span class="setting-label">${s("settings_compact_refs",e)}</span>
              <button class="btn compact-refs" ?disabled=${this._compacting} @click=${this._compactReferenceNumbers}>
                <ha-icon icon="mdi:sort-numeric-ascending"></ha-icon> ${s("settings_compact_refs",e)}
              </button>
            </div>
            <div class="setting-hint">${s("settings_compact_refs_hint",e)}</div>`:l}
        <label class="setting-row">
          <span class="setting-label">${s("settings_currency",e)}</span>
          ${y({value:o.currency,live:!0,onChange:a=>this._updateSetting("budget_currency",a.target.value)},r`
            ${ze.map(a=>r`<option value=${a} ?selected=${o.currency===a}>${a}</option>`)}
          `)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_currency_decimals",e)}</span>
          ${y({cls:"currency-decimals",value:String(o.currency_decimals??0),live:!0,onChange:a=>this._updateSetting("currency_decimals",Number(a.target.value))},r`
            ${Ne.map(a=>r`<option value=${String(a)} ?selected=${(o.currency_decimals??0)===a}>${a}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_currency_decimals_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_parts_cost_mode",e)}</span>
          ${y({cls:"parts-cost-mode",value:o.parts_cost_mode==="use"?"use":"purchase",live:!0,onChange:a=>this._updateSetting("parts_cost_mode",a.target.value)},r`
            <option value="purchase" ?selected=${o.parts_cost_mode!=="use"}>${s("settings_parts_cost_purchase",e)}</option>
            <option value="use" ?selected=${o.parts_cost_mode==="use"}>${s("settings_parts_cost_use",e)}</option>
          `)}
        </label>
        <div class="setting-hint">${s("settings_parts_cost_mode_hint",e)}</div>
        ${v({cls:"setting-row",checked:t.panel_enabled,onChange:a=>this._updateSetting("panel_enabled",a.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_panel_enabled",e)}</span>`)}
        ${t.panel_enabled?r`
          <label class="setting-row">
            <span class="setting-label">${s("settings_panel_title",e)}</span>
            <input type="text" .value=${t.panel_title??""}
              placeholder=${t.panel_title_default||"Maintenance"}
              maxlength="50"
              @change=${a=>this._updateSetting("panel_title",a.target.value.trim())} />
          </label>
        `:""}
        ${v({cls:"setting-row",checked:t.install_assist_sentences??!1,onChange:a=>this._updateSetting("install_assist_sentences",a.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_install_assist_sentences",e)}</span>`)}
        <div class="setting-hint">${s("settings_install_assist_sentences_hint",e)}</div>
        ${v({cls:"setting-row",checked:t.notifications_enabled,onChange:a=>this._updateSetting("notifications_enabled",a.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_notifications",e)}</span>`)}
        ${t.notifications_enabled?r`
          <label class="setting-row">
            <span class="setting-label">${s("settings_notify_service",e)}</span>
            <input type="text" list="ms-notify-services" .value=${t.notify_service}
              @change=${a=>this._updateSetting("notify_service",a.target.value.trim())} />
            <datalist id="ms-notify-services">
              ${n.map(a=>r`<option value=${a}></option>`)}
            </datalist>
          </label>
          <div class="setting-row">
            <span class="setting-label">${s("test_notification",e)}</span>
            <button class="ha-button secondary"
              ?disabled=${!t.notify_service&&!this._settings?.notifications?.event_only||this._testingNotification}
              @click=${()=>this._sendTestNotification()}>
              ${this._testingNotification?s("testing",e):s("send_test",e)}
            </button>
          </div>
          ${this._personTargets.length?r`
            <div class="notify-per-person">
              <span class="setting-label">${s("notify_per_person",e)}</span>
              ${this._personTargets.map(a=>r`
                <div class="notify-person-row">
                  <span class="notify-person-name">${a.name}</span>
                  <span class="notify-person-target ${a.services.length?"":"muted"}">
                    ${a.services.length?a.services.join(", "):s("notify_no_own_device",e)}
                  </span>
                  <button class="ha-button secondary"
                    ?disabled=${!a.services.length||this._testingUser===a.user_id}
                    @click=${()=>this._sendTestNotification(a.user_id)}>
                    ${this._testingUser===a.user_id?s("testing",e):s("send_test",e)}
                  </button>
                </div>
              `)}
            </div>
          `:l}
        `:l}

        <label class="setting-row">
          <span class="setting-label" title=${s("settings_shopping_list_help",e)}>${s("settings_shopping_list",e)}</span>
          ${y({value:t.shopping_list_entity||"",live:!0,onChange:a=>this._updateSetting("shopping_list_entity",a.target.value)},r`
            <option value="" ?selected=${!t.shopping_list_entity}>${s("shopping_list_none",e)}</option>
            ${this._todoEntities(t.shopping_list_entity||"").map(a=>r`
              <option value=${a} ?selected=${t.shopping_list_entity===a}>${a}</option>
            `)}
          `)}
        </label>
        ${this._renderMirrorTodoDefault(e,t.mirror_todo_default_entities??[])}
        ${this._renderPersonLists(e,t.todo_person_lists??{})}
      </div>
    `}_renderPersonLists(e,t){let i=this._users;if(!i.length)return l;let n=this._todoEntities("").filter(a=>!P(this.hass,a));for(let a of Object.values(t))n.includes(a)||n.unshift(a);let o=(a,c)=>{let g={...t};c?g[a]=c:delete g[a],this._updateSetting("todo_person_lists",g)};return r`
        <div class="setting-row todo-person-lists">
          <span>
            <span class="setting-label">${s("settings_todo_person_lists",e)}</span>
            <span class="setting-desc">${s("settings_todo_person_lists_help",e)}</span>
          </span>
        </div>
        ${i.map(a=>r`
          <label class="setting-row sub-row todo-person-list" data-user=${a.id}>
            <span class="setting-label">${a.name}</span>
            ${y({value:t[a.id]??"",live:!0,onChange:c=>o(a.id,c.target.value)},r`
              <option value="" ?selected=${!t[a.id]}>${s("settings_todo_person_none",e)}</option>
              ${n.map(c=>r`<option value=${c} ?selected=${t[a.id]===c}>${H(this.hass,c)}</option>`)}
            `)}
          </label>`)}
    `}_renderMirrorTodoDefault(e,t){let i=this._todoEntities("").filter(a=>!P(this.hass,a));for(let a of[...t].reverse())i.includes(a)||i.unshift(a);let n=t.length>=xe,o=(a,c)=>{this._updateSetting("mirror_todo_default_entities",c?[...t,a]:t.filter(g=>g!==a))};return r`
        <div class="setting-row mirror-todo-default">
          <span>
            <span class="setting-label">${s("settings_mirror_todo_default",e)}</span>
            <span class="setting-desc">${s("settings_mirror_todo_default_help",e)}</span>
          </span>
        </div>
        ${i.length?i.map(a=>r`
            <label class="setting-row mirror-todo-default-list">
              <span class="setting-label">${H(this.hass,a)}</span>
              <input type="checkbox" data-list=${a} .checked=${t.includes(a)}
                ?disabled=${n&&!t.includes(a)}
                @change=${c=>o(a,c.target.checked)} />
            </label>`):r`<div class="setting-row hint">${s("settings_mirror_todo_default_none",e)}</div>`}
    `}_todoEntities(e){let t=Object.keys(this.hass?.states||{}).filter(i=>i.startsWith("todo.")).sort();return e&&!t.includes(e)&&t.unshift(e),t}_renderWeekendQuietHours(e,t){let i=!!e.quiet_hours_weekend_enabled,n=e.quiet_hours_weekend_days??[5,6];return r`
      ${v({cls:"setting-row sub-row quiet-weekend-toggle",checked:i,onChange:o=>this._updateSetting("quiet_hours_weekend_enabled",o.target.checked),boxAfter:!0},r`<span class="setting-desc">${s("settings_quiet_weekend",t)}</span>`)}
      ${i?r`
        <div class="setting-row sub-row quiet-weekend-row quiet-weekend">
          ${we({lang:t,selected:n,label:s("settings_quiet_weekend_days",t),cls:"quiet-weekend-days",onToggle:o=>{this._updateSetting("quiet_hours_weekend_days",Ee(n,o))}})}
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${s("settings_quiet_start",t)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${t} class="quiet-weekend-start"
            .value=${e.quiet_hours_weekend_start??"23:00"}
            @value-changed=${o=>{let a=o.detail.value;a&&this._updateSetting("quiet_hours_weekend_start",a)}}
          ></ms-date-field>
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${s("settings_quiet_end",t)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${t} class="quiet-weekend-end"
            .value=${e.quiet_hours_weekend_end??"10:00"}
            @value-changed=${o=>{let a=o.detail.value;a&&this._updateSetting("quiet_hours_weekend_end",a)}}
          ></ms-date-field>
        </div>
        <div class="setting-hint sub-hint quiet-weekend-hint">${s("settings_quiet_weekend_hint",t)}</div>
      `:l}`}_renderNotifications(e){let t=this._settings.notifications,i=this._settings.actions;return r`
      <div class="settings-section">
        <h3>${s("settings_notifications",e)}</h3>

        ${v({cls:"setting-row",checked:t.due_soon_enabled,onChange:n=>this._updateSetting("notify_due_soon_enabled",n.target.checked),boxAfter:!0},r`<span>
            <span class="setting-label">${s("settings_notify_due_soon",e)}</span>
          </span>`)}
        ${t.due_soon_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_due_soon_interval_hours",t.due_soon_interval_hours)}
          </label>
        `:l}

        ${v({cls:"setting-row",checked:t.overdue_enabled,onChange:n=>this._updateSetting("notify_overdue_enabled",n.target.checked),boxAfter:!0},r`<span>
            <span class="setting-label">${s("settings_notify_overdue",e)}</span>
          </span>`)}
        ${t.overdue_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_overdue_interval_hours",t.overdue_interval_hours)}
          </label>
        `:l}

        ${v({cls:"setting-row",checked:t.triggered_enabled,onChange:n=>this._updateSetting("notify_triggered_enabled",n.target.checked),boxAfter:!0},r`<span>
            <span class="setting-label">${s("settings_notify_triggered",e)}</span>
          </span>`)}
        ${t.triggered_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_triggered_interval_hours",t.triggered_interval_hours)}
          </label>
        `:l}

        ${v({cls:"setting-row",checked:t.quiet_hours_enabled,onChange:n=>this._updateSetting("quiet_hours_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_quiet_hours",e)}</span>`)}
        ${t.quiet_hours_enabled?r`
          <div class="setting-row sub-row">
            <span class="setting-desc">${s("settings_quiet_start",e)}</span>
            <ms-date-field
              kind="time"
              required
              .hass=${this.hass}
              .lang=${e}
              .value=${t.quiet_hours_start}
              @value-changed=${n=>{let o=n.detail.value;o&&this._updateSetting("quiet_hours_start",o)}}
            ></ms-date-field>
          </div>
          <div class="setting-row sub-row">
            <span class="setting-desc">${s("settings_quiet_end",e)}</span>
            <ms-date-field
              kind="time"
              required
              .hass=${this.hass}
              .lang=${e}
              .value=${t.quiet_hours_end}
              @value-changed=${n=>{let o=n.detail.value;o&&this._updateSetting("quiet_hours_end",o)}}
            ></ms-date-field>
          </div>
          ${this._renderWeekendQuietHours(t,e)}
        `:l}

        <label class="setting-row">
          <span class="setting-label">${s("settings_max_per_day",e)}</span>
          ${this._intSetting("max_notifications_per_day",t.max_per_day)}
        </label>
        <!-- Every Snooze uses it — the task menu, a card, voice, the phone's
             button — so it is not tied to the Snooze action button (D#193:
             it only showed while that button was on). -->
        <label class="setting-row snooze-duration">
          <span class="setting-label">${s("settings_snooze_hours",e)}</span>
          ${this._intSetting("snooze_duration_hours",i.snooze_duration_hours)}
        </label>
        <div class="setting-hint">${s("settings_snooze_hours_hint",e)}</div>

        ${v({cls:"setting-row",checked:t.bundling_enabled,onChange:n=>this._updateSetting("notification_bundling_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_bundling",e)}</span>`)}
        ${t.bundling_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_bundle_threshold",e)}</span>
            ${this._intSetting("notification_bundle_threshold",t.bundle_threshold)}
          </label>
        `:l}
        <label class="setting-row">
          <span class="setting-label">${s("settings_reminder_leads",e)}</span>
          <input type="text" placeholder="14, 3, 0"
            .value=${(t.reminder_lead_days||[]).join(", ")}
            @change=${n=>{let o=n.target.value.split(",").map(a=>parseInt(a.trim(),10)).filter(a=>Number.isInteger(a)&&a>=0&&a<=365);this._updateSetting("reminder_lead_days",[...new Set(o)])}} />
        </label>
        <div class="setting-hint">${s("settings_reminder_leads_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notify_scope",e)}</span>
          ${y({value:t.scope_view_id||"",live:!0,onChange:n=>this._updateSetting("notify_scope_view_id",n.target.value)},r`
            <option value="" ?selected=${!t.scope_view_id}>${s("settings_notify_scope_all",e)}</option>
            ${this._savedViews.map(n=>r`<option value=${n.id} ?selected=${t.scope_view_id===n.id}>${n.name}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_notify_scope_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notify_completed",e)}</span>
          ${y({cls:"notify-completed",value:t.completed||"off",live:!0,onChange:n=>this._updateSetting("notify_completed",n.target.value)},r`
            <option value="off">${s("notify_completed_off",e)}</option>
            <option value="automatic">${s("notify_completed_automatic",e)}</option>
            <option value="all">${s("notify_completed_all",e)}</option>
          `)}
        </label>
        <div class="setting-hint">${s("settings_notify_completed_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_title_style",e)}</span>
          ${y({cls:"notify-title-style",value:t.title_style||"default",live:!0,onChange:n=>this._updateSetting("notification_title_style",n.target.value)},r`
            <option value="default">${s("title_style_default",e)}</option>
            <option value="object_name">${s("title_style_object_name",e)}</option>
            <option value="task_name">${s("title_style_task_name",e)}</option>
          `)}
        </label>
        <div class="setting-hint">${s("settings_title_style_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_title_prefix",e)}</span>
          <!-- D#248: the home's name (Settings → System → General) as a suggestion. -->
          <input class="notify-title-prefix" type="text" list="ms-title-prefix" maxlength="40" .value=${t.title_prefix??""}
            @change=${n=>this._updateSetting("notification_title_prefix",n.target.value.trim())} />
          <datalist id="ms-title-prefix">
            ${this.hass?.config?.location_name?r`<option value=${this.hass.config.location_name}></option>`:l}
          </datalist>
        </label>
        <div class="setting-hint">${s("settings_title_prefix_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notification_language",e)}</span>
          ${y({cls:"notify-language",value:t.language||z,live:!0,onChange:n=>this._updateSetting("notification_language",n.target.value)},r`
            <option value=${z}>${s("notification_language_auto",e).replace("{language}",je(D(this.hass?.config?.language??void 0)))}</option>
            ${N.map(([n,o])=>r`<option value=${n}>${o}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_notification_language_hint",e)}</div>

        <div class="notify-rule">
        <h4 style="margin: 16px 0 8px; font-size: 14px;">${s("settings_notify_rule",e)}</h4>
        <div class="setting-hint">${s("settings_notify_rule_hint",e)}</div>
        ${v({cls:"setting-row",checked:!!t.event_only,onChange:n=>this._updateSetting("notify_event_only",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_notify_event_only",e)}</span>`)}
        <div class="setting-hint">${s("settings_notify_event_only_hint",e)}</div>
        <label class="setting-row setting-row-block">
          <span class="setting-label">${s("settings_notify_extra_data",e)}</span>
          <!-- No live(): the view re-renders on every hass update and live()
               would snap the DOM back to the stored value mid-typing (#176). -->
          <textarea class="import-area notify-extra" .value=${t.extra_data||""} maxlength="2000" spellcheck="false"
            placeholder=${'{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}'}
            @change=${n=>this._updateSetting("notify_extra_data",n.target.value)}
          ></textarea>
        </label>
        <div class="setting-hint">${s("settings_notify_extra_data_hint",e)}</div>
        </div>

        <h4 style="margin: 16px 0 8px; font-size: 14px;">${s("settings_actions",e)}</h4>
        ${v({cls:"setting-row",checked:i.complete_enabled,onChange:n=>this._updateSetting("action_complete_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_action_complete",e)}</span>`)}
        ${v({cls:"setting-row",checked:i.skip_enabled,onChange:n=>this._updateSetting("action_skip_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_action_skip",e)}</span>`)}
        ${v({cls:"setting-row",checked:i.snooze_enabled,onChange:n=>this._updateSetting("action_snooze_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_action_snooze",e)}</span>`)}
        ${v({cls:"setting-row",checked:i.weekly_digest_enabled,onChange:n=>this._updateSetting("weekly_digest_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_weekly_digest",e)}</span>`)}
        <div class="setting-hint">${s("settings_weekly_digest_hint",e)}</div>
        ${v({cls:"setting-row",checked:i.warranty_reminder_enabled,onChange:n=>this._updateSetting("warranty_reminder_enabled",n.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_warranty_reminder",e)}</span>`)}
        ${i.warranty_reminder_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_warranty_reminder_days",e)}</span>
            ${this._intSetting("warranty_reminder_days",i.warranty_reminder_days)}
          </label>
        `:l}
        <div class="setting-hint">${s("settings_warranty_reminder_hint",e)}</div>
      </div>
    `}_renderBudget(e){let t=this._settings.budget;return r`
      <div class="settings-section" data-section="budget">
        <h3>${s("settings_budget",e)}</h3>
        <label class="setting-row">
          <span class="setting-label">${s("settings_budget_monthly",e)}</span>
          <input type="number" min="0" step="0.01" .value=${String(t.monthly)}
            @change=${i=>this._updateSetting("budget_monthly",parseFloat(i.target.value)||0)} />
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_budget_yearly",e)}</span>
          <input type="number" min="0" step="0.01" .value=${String(t.yearly)}
            @change=${i=>this._updateSetting("budget_yearly",parseFloat(i.target.value)||0)} />
        </label>
        ${v({cls:"setting-row",checked:t.alerts_enabled,onChange:i=>this._updateSetting("budget_alerts_enabled",i.target.checked),boxAfter:!0},r`<span class="setting-label">${s("settings_budget_alerts",e)}</span>`)}
        ${t.alerts_enabled?r`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_budget_threshold",e)}</span>
            ${this._intSetting("budget_alert_threshold",t.alert_threshold_pct)}
          </label>
        `:l}
      </div>
    `}_renderArchive(e){let t=this._settings.archive??{oneoff_days:14,delete_archived_oneoff_days:0};return r`
      <div class="settings-section" data-section="archive">
        <h3>${s("settings_archive",e)}</h3>
        <p class="section-desc">${s("settings_archive_desc",e)}</p>
        <label class="setting-row">
          <span class="setting-label">${s("settings_archive_oneoff_days",e)}</span>
          ${this._intSetting("archive_oneoff_days",t.oneoff_days)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_delete_archived_oneoff_days",e)}</span>
          ${this._intSetting("delete_archived_oneoff_days",t.delete_archived_oneoff_days)}
        </label>
      </div>
    `}_renderVacation(e){let t=Ce({enabled:this._vacEnabled,is_active:this._vacIsActive,window_end:this._vacWindowEnd})==="ended",i=this._vacExempt.size;return r`
      <div class="settings-section vacation-section" data-section="vacation">
        <h3>
          ${s("vacation_title",e)}
          ${this._vacIsActive?r`<span class="vac-badge active">${s("vacation_active",e)}</span>`:l}
          ${t?r`<span class="vac-badge stale">${s("vacation_ended",e)}</span>`:l}
        </h3>
        <p class="section-desc">${s("vacation_desc",e)}</p>

        ${v({cls:"vac-toggle",checked:this._vacEnabled,onChange:n=>this._toggleVacationEnabled(n.target.checked)},r`${s("vacation_enable",e)}`)}

        <div class="vac-grid">
          <div class="vac-field">
            <span class="filter-label">${s("vacation_start",e)}</span>
            <ms-date-field
              kind="date"
              clearable
              .hass=${this.hass}
              .lang=${e}
              .value=${this._vacStart}
              @value-changed=${n=>this._setVacationDate("start",n.detail.value)}
            ></ms-date-field>
          </div>
          <div class="vac-field">
            <span class="filter-label">${s("vacation_end",e)}</span>
            <ms-date-field
              kind="date"
              clearable
              .hass=${this.hass}
              .lang=${e}
              .value=${this._vacEnd}
              @value-changed=${n=>this._setVacationDate("end",n.detail.value)}
            ></ms-date-field>
          </div>
          <label class="vac-field">
            <span class="filter-label">${s("vacation_buffer",e)}</span>
            <input type="number" min=${A[0]} max=${A[1]} .value=${String(this._vacBuffer)}
              @change=${n=>this._setVacationBuffer(n)} />
          </label>
        </div>

        ${k({cls:"vac-exempt-panel",header:r`
            ${s("vacation_exempt_title",e)}
            ${i>0?r`<span class="section-badge">${i}</span>`:l}
          `},r`
          <p class="section-desc">${s("vacation_exempt_desc",e)}</p>
          ${this._vacAllTasks.length===0?r`<button @click=${this._loadAllTasksForVacation}>${s("vacation_load_tasks",e)}</button>`:r`
              <div class="vac-task-list">
                ${this._renderVacationTaskList(e)}
              </div>
            `}
        `)}

        ${this._vacStart&&this._vacEnd?r`
          <div class="vac-preview-toolbar">
            <button @click=${this._loadVacationPreview} ?disabled=${this._vacPreviewLoading}>
              ${this._vacPreviewLoading?"\u2026":s("vacation_preview_btn",e)}
            </button>
            ${this._vacPreview.length>0?r`<span class="vac-preview-count">${this._vacPreview.length} ${s("vacation_preview_affected",e)}</span>`:l}
          </div>
          ${this._vacPreview.length>0?this._renderVacationPreview(e):l}
        `:l}

        ${this._vacIsActive||t?r`<button class="vac-end-now" @click=${this._endVacationNow}>
              ${s("vacation_end_now",e)}
            </button>`:l}
      </div>
    `}_renderVacationTaskList(e){let t=new Map;for(let n of this._vacAllTasks){let o=t.get(n.object_name)||[];o.push(n),t.set(n.object_name,o)}return[...t.entries()].sort(([n],[o])=>n.localeCompare(o)).map(([n,o])=>r`
      <div class="vac-task-group">
        <div class="vac-task-group-name">${n||s("no_objects",e)}</div>
        ${o.sort((a,c)=>a.task_name.localeCompare(c.task_name)).map(a=>r`
            ${v({cls:"vac-task-row",checked:this._vacExempt.has(a.task_id),onChange:c=>this._toggleVacationExempt(a.task_id,c.target.checked)},r`<span>${a.task_name}</span>`)}
          `)}
      </div>
    `)}_renderVacationPreview(e){return r`
      <div class="vac-preview-list">
        ${this._vacPreview.map(t=>{let i=t.events.map(o=>{let a=`vacation_event_${o.status}`;return`${o.date} (${s(a,e)})`}).join(" \xB7 "),n=!t.will_suppress;return r`
            <div class="vac-preview-row ${n?"exempt":""}">
              <div class="vac-preview-info">
                <div class="vac-preview-name">
                  <strong>${t.object_name}</strong> · ${t.task_name}
                  ${t.kind==="sensor_based"?r`<span class="vac-preview-kind">${s("vacation_sensor_based",e)}</span>`:l}
                </div>
                <div class="vac-preview-events">${i}</div>
              </div>
              <div class="vac-preview-actions">
                <button .disabled=${this._previewBusy} @click=${()=>this._previewActionComplete(t)}>${s("qr_action_complete",e)}</button>
                ${t.kind==="time_based"&&t.allow_skip!==!1?r`<button .disabled=${this._previewBusy} @click=${()=>this._previewActionSkip(t)}>${s("qr_action_skip",e)}</button>`:l}
                <button class=${n?"vac-notify-on":""}
                  @click=${()=>this._toggleVacationExempt(t.task_id,!n)}>
                  ${n?s("vacation_action_unsilence",e):s("vacation_action_notify",e)}
                </button>
              </div>
            </div>
          `})}
      </div>
    `}async _loadAllTasksForVacation(){let e=await this._ws({type:"maintenance_supporter/objects"});if(!e)return;let t=[];for(let i of e.objects||[])for(let n of i.tasks||[])t.push({entry_id:i.entry_id,object_name:i.object.name||"",task_id:n.id,task_name:n.name||""});this._vacAllTasks=t}async _saveVacation(e){if(this._vacSaving){this._vacQueued={...this._vacQueued??{},...e};return}this._vacSaving=!0;try{let t=await this._ws({type:"maintenance_supporter/vacation/update",...e});if(!t){if(!this._vacQueued){let i=await j(this,{type:"maintenance_supporter/vacation/state"});i&&this._applyVacationState(i)}return}this._applyVacationState(t),this.dispatchEvent(new CustomEvent("settings-changed"))}finally{this._vacSaving=!1;let t=this._vacQueued;this._vacQueued=null,t&&this._saveVacation(t)}}_applyVacationState(e){let t=this._vacQueued??{};"enabled"in t||(this._vacEnabled=e.enabled),"start"in t||(this._vacStart=e.start||""),"end"in t||(this._vacEnd=e.end||""),"buffer_days"in t||(this._vacBuffer=e.buffer_days),"exempt_task_ids"in t||(this._vacExempt=new Set(e.exempt_task_ids||[])),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end}_toggleVacationEnabled(e){this._vacEnabled=e,this._saveVacation({enabled:e})}_setVacationDate(e,t){let i={};i[e]=t||null,this._saveVacation(i)}_setVacationBuffer(e){let t=e.target,[i,n]=A,o=Number(t.value);if(t.value.trim()!==""&&Number.isInteger(o)&&o>=i&&o<=n){this._saveVacation({buffer_days:o});return}this._showToast(s("settings_value_out_of_range",this._lang).replace("{min}",String(i)).replace("{max}",String(n))),t.value=String(this._vacBuffer)}_toggleVacationExempt(e,t){let i=new Set(this._vacExempt);t?i.add(e):i.delete(e),this._vacExempt=i,this._saveVacation({exempt_task_ids:[...i]})}async _loadVacationPreview(){let e=await this._ws({type:"maintenance_supporter/vacation/preview"},void 0,t=>{this._vacPreviewLoading=t});e&&(this._vacPreview=e.rows||[])}async _previewActionComplete(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/complete",entry_id:e.entry_id,task_id:e.task_id})===void 0)return;this._showToast(s("vacation_marked_complete",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _previewActionSkip(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/skip",entry_id:e.entry_id,task_id:e.task_id,reason:"Skipped before vacation"})===void 0)return;this._showToast(s("vacation_marked_skip",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _endVacationNow(){let e=await this._ws({type:"maintenance_supporter/vacation/end_now"});e&&(this._vacEnabled=e.enabled,this._vacEnd=e.end||"",this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end,this.dispatchEvent(new CustomEvent("settings-changed")),this._showToast(s("vacation_ended",this._lang)))}_qrSelectedRows(){return this._qrSelectedEntries.size===0?this._qrObjects:this._qrObjects.filter(e=>this._qrSelectedEntries.has(e.entry_id))}_renderPrintQr(e){let t=this._qrSelectedRows(),i=t.reduce((g,h)=>g+h.task_count,0),n=t.reduce((g,h)=>g+h.quick_count,0),o=[...this._qrActions].reduce((g,h)=>g+(h==="quick_complete"?n:i),0),a=this._qrActions.size,c=o>200;return r`
      <div class="settings-section qr-print-section">
        <h3>${s("qr_print_title",e)}</h3>
        <p class="section-desc">${s("qr_print_desc",e)}</p>

        ${this._qrObjectsLoaded?r`
            ${k({cls:"qr-filter-panel",open:!0,header:s("qr_print_filter",e)},r`

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_objects",e)}</div>
                <div class="qr-object-list">
                  ${this._qrObjects.length===0?r`<div class="hint">${s("no_objects",e)}</div>`:this._qrObjects.map(g=>r`
                      ${v({cls:"qr-object-row",checked:this._qrSelectedEntries.size===0||this._qrSelectedEntries.has(g.entry_id),onChange:h=>this._toggleQrObject(g.entry_id,h.target.checked)},r`<span>${g.name}</span>
                        <span class="qr-task-count">${g.task_count}</span>`)}
                    `)}
                </div>
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_actions",e)}</div>
                <div class="qr-action-chips">
                  ${["view","complete","skip","quick_complete"].map(g=>{let h=g==="quick_complete"&&n===0;return r`
                    <label class="qr-action-chip ${this._qrActions.has(g)&&!h?"active":""} ${h?"disabled":""}"
                      title=${h?s("qr_print_quick_off",e):l}>
                      <input type="checkbox"
                        .checked=${this._qrActions.has(g)&&!h}
                        .disabled=${h}
                        @change=${f=>this._toggleQrAction(g,f.target.checked)} />
                      ${s("qr_action_"+g,e)}${g==="quick_complete"&&n>0?` (${n})`:""}
                    </label>
                  `})}
                </div>
                ${n===0?r`<div class="hint qr-quick-hint">${s("qr_print_quick_off",e)}</div>`:l}
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_url_mode",e)}</div>
                ${y({value:this._qrUrlMode,onChange:g=>{this._qrUrlMode=g.target.value}},r`
                  <option value="companion">${s("qr_mode_companion",e)}</option>
                  <option value="local">${s("qr_mode_local",e)}</option>
                  <option value="server">${s("qr_mode_server",e)}</option>
                `)}
              </div>

              <div class="qr-filter-group qr-filter-actions">
                <div class="qr-estimate ${c?"error":""}">
                  ${s("qr_print_estimate",e)}: <strong>${o}</strong>
                  ${c?r` — ${s("qr_print_over_limit",e)}`:l}
                </div>
                <button
                  ?disabled=${this._qrBatchLoading||c||a===0}
                  @click=${this._generateBatch}>
                  ${this._qrBatchLoading?s("qr_print_generating",e):s("qr_print_generate",e)}
                </button>
              </div>
            `)}

            ${this._qrBatchResults.length>0?r`
                <div class="qr-results-toolbar">
                  <span>${this._qrBatchResults.length} ${s("qr_print_ready",e)}</span>
                  <button @click=${this._printQrs}>${s("qr_print_print_button",e)}</button>
                </div>
                <div class="qr-print-grid">
                  ${this._qrBatchResults.map(g=>r`
                    <div class="qr-print-cell">
                      <div class="qr-svg">${qe(g.svg)}</div>
                      <div class="qr-label">
                        <div class="qr-label-obj">${g.object_name}</div>
                        <div class="qr-label-task">${g.task_name}</div>
                        <div class="qr-label-action">${s("qr_action_"+g.action,e)}</div>
                      </div>
                    </div>
                  `)}
                </div>
              `:l}
          `:r`<button @click=${this._loadQrObjects}>${s("qr_print_load",e)}</button>`}
      </div>
    `}async _loadQrObjects(){let e=await this._loadObjectRows();e&&(this._qrObjects=e,this._qrObjectsLoaded=!0)}async _loadObjectRows(){let e=await this._ws({type:"maintenance_supporter/objects"});if(e)return(e.objects||[]).map(t=>({entry_id:t.entry_id,name:t.object.name,task_count:(t.tasks||[]).length,quick_count:(t.tasks||[]).filter(i=>ne(i)).length})).sort((t,i)=>t.name.localeCompare(i.name))}_toggleQrObject(e,t){let i=new Set(this._qrSelectedEntries);if(i.size===0)for(let n of this._qrObjects)i.add(n.entry_id);t?i.add(e):i.delete(e),i.size===this._qrObjects.length&&i.clear(),this._qrSelectedEntries=i}_toggleQrAction(e,t){let i=new Set(this._qrActions);t?i.add(e):i.delete(e),this._qrActions=i}async _generateBatch(){this._qrBatchLoading=!0,this._qrBatchResults=[];try{let e={type:"maintenance_supporter/qr/batch_generate",actions:[...this._qrActions],url_mode:this._qrUrlMode};this._qrSelectedEntries.size>0&&(e.entry_ids=[...this._qrSelectedEntries]);let t=await this._ws(e);if(!t)return;this._qrBatchResults=t.qrs||[],this._qrBatchResults.length===0&&this._showToast(s("qr_print_empty",this._lang))}finally{this._qrBatchLoading=!1}}_printQrs(){if(this._qrBatchResults.length===0)return;let e=this._lang,t=this._qrBatchResults.map(a=>{let c=s("qr_action_"+a.action,e);return`
        <div class="cell">
          <div class="qr">${a.svg}</div>
          <div class="label">
            <div class="obj">${w(a.object_name)}</div>
            <div class="task">${w(a.task_name)}</div>
            <div class="action">${w(c)}</div>
          </div>
        </div>`}).join(""),i=s("qr_print_title",e),n=`<!DOCTYPE html>
<html lang="${w(e)}">
<head>
  <meta charset="utf-8" />
  <title>${w(i)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { padding: 8mm; }
    .toolbar { padding-bottom: 6mm; display: flex; justify-content: space-between; align-items: center; }
    .toolbar h1 { font-size: 14pt; margin: 0; font-weight: 600; }
    .toolbar button { font: inherit; padding: 6px 14px; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
    .cell { border: 1px solid #ddd; border-radius: 4px; padding: 4mm; display: flex; flex-direction: column; align-items: center; gap: 3mm; page-break-inside: avoid; break-inside: avoid; }
    .cell .qr { width: 100%; max-width: 50mm; }
    .cell .qr svg { width: 100%; height: auto; display: block; }
    .label { text-align: center; width: 100%; font-size: 9pt; line-height: 1.25; word-break: break-word; }
    .label .obj { font-weight: 600; }
    .label .task { color: #444; }
    .label .action { color: #777; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.04em; margin-top: 2mm; }
    @media print {
      .toolbar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>${w(i)} \u2014 ${this._qrBatchResults.length}</h1>
    <button onclick="window.print()">${w(s("qr_print_print_button",e))}</button>
  </div>
  <div class="grid">${t}</div>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });<\/script>
</body>
</html>`,o=window.open("","_blank","width=900,height=1100");if(!o){window.print();return}o.document.open(),o.document.write(n),o.document.close()}_renderImportExport(e){return r`
      <div class="settings-section">
        <h3>${s("settings_import_export",e)}</h3>
        <div class="settings-actions">
          ${v({cls:"export-history-toggle",checked:this._includeHistory,onChange:t=>{this._includeHistory=t.target.checked}},r`${s("settings_include_history",e)}`)}
        </div>
        <div class="settings-actions">
          ${this._exportObjectsLoaded?r`
              ${k({cls:"qr-filter-panel",header:s("settings_export_selection",e)},r`
                <div class="qr-object-list">
                  ${this._exportObjects.length===0?r`<div class="hint">${s("no_objects",e)}</div>`:this._exportObjects.map(t=>r`
                      ${v({cls:"qr-object-row",checked:this._exportSelectedEntries.size===0||this._exportSelectedEntries.has(t.entry_id),onChange:i=>this._toggleExportObject(t.entry_id,i.target.checked)},r`<span>${t.name}</span>
                        <span class="qr-task-count">${t.task_count}</span>`)}
                    `)}
                </div>
              `)}
            `:r`<button @click=${this._loadExportObjects}>${s("settings_export_selection",e)}</button>`}
        </div>
        <div class="settings-actions">
          <button @click=${this._exportJson}>${s("settings_export_json",e)}</button>
          <button @click=${this._exportYaml}>${s("settings_export_yaml",e)}</button>
          <button @click=${this._exportCsv}>${s("settings_export_csv",e)}</button>
          <button @click=${this._exportSettings}>${s("settings_export_settings",e)}</button>
        </div>
        <div class="settings-actions history-csv-block">
          <ms-date-field class="history-csv-date history-csv-from" kind="date" clearable .hass=${this.hass} .lang=${e}
            .label=${s("settings_export_history_from",e)} .value=${this._historyCsvFrom}
            @value-changed=${t=>{this._historyCsvFrom=t.detail.value||""}}></ms-date-field>
          <ms-date-field class="history-csv-date history-csv-to" kind="date" clearable .hass=${this.hass} .lang=${e}
            .label=${s("settings_export_history_to",e)} .value=${this._historyCsvTo}
            @value-changed=${t=>{this._historyCsvTo=t.detail.value||""}}></ms-date-field>
          <button class="history-csv-btn" @click=${this._exportHistoryCsv}>${s("settings_export_history_csv",e)}</button>
        </div>
        <div class="settings-actions docs-archive-block">
          <h4>${s("settings_docs_archive",e)}</h4>
          <p class="section-desc">${s("settings_docs_archive_hint",e)}</p>
          <div class="settings-actions">
            <button ?disabled=${this._docArchiveLoading} @click=${this._exportDocsArchive}>
              ${s("settings_docs_export_btn",e)}
            </button>
            <button ?disabled=${this._docArchiveLoading} @click=${this._triggerDocsArchiveImport}>
              ${this._docArchiveLoading?"\u2026":s("settings_docs_import_btn",e)}
            </button>
            <input class="docs-archive-file" type="file" accept=".zip" hidden
              @change=${this._importDocsArchive} />
          </div>
        </div>
        <div class="import-section">
          <textarea class="import-area" .value=${this._importCsv}
            placeholder=${s("settings_import_placeholder",e)}
            @input=${t=>{this._importCsv=t.target.value}}
          ></textarea>
          <div class="settings-actions">
            <button ?disabled=${!this._importCsv.trim()||this._importLoading}
              @click=${this._importCsvAction}>
              ${this._importLoading?"\u2026":s("settings_import_btn",e)}
            </button>
          </div>
          ${this._importSkipped.map(t=>r`
            <div class="import-notice import-skipped" data-kind=${t.kind}>
              ${s(Pe[t.kind],e).replace("{names}",t.names.join(", ")+(t.more?`, \u2026 (+${t.more})`:""))}
            </div>`)}
          ${this._importUnmatched.length?r`<div class="import-notice import-unmatched">
                ${s("settings_import_unmatched_users",e).replace("{names}",this._importUnmatched.join(", "))}
              </div>`:l}
        </div>
      </div>
    `}get _selectedEntryIds(){return this._exportSelectedEntries.size?[...this._exportSelectedEntries]:void 0}async _loadExportObjects(){let e=await this._loadObjectRows();e&&(this._exportObjects=e,this._exportObjectsLoaded=!0)}_toggleExportObject(e,t){let i=new Set(this._exportSelectedEntries);if(i.size===0)for(let n of this._exportObjects)i.add(n.entry_id);t?i.add(e):i.delete(e),i.size===this._exportObjects.length&&i.clear(),this._exportSelectedEntries=i}async _exportJson(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/export",format:"json",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!t)return;let i=x();this._downloadFile(t.data,`maintenance_export_${i}.json`,"application/json"),this._showToast(s("settings_export_success",this._lang))}async _exportSettings(){let e=await this._ws({type:"maintenance_supporter/settings/export"});if(!e)return;let t=x();this._downloadFile(e.data,`maintenance_settings_${t}.json`,"application/json"),this._showToast(s("settings_export_success",this._lang))}async _exportYaml(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/export",format:"yaml",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!t)return;let i=x();this._downloadFile(t.data,`maintenance_export_${i}.yaml`,"application/yaml"),this._showToast(s("settings_export_success",this._lang))}async _exportCsv(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/csv/export",...e?{entry_ids:e}:{}});if(!t)return;let i=x();this._downloadFile(t.csv,`maintenance_export_${i}.csv`,"text/csv"),this._showToast(s("settings_export_success",this._lang))}async _exportHistoryCsv(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/csv/history",...e?{entry_ids:e}:{},...this._historyCsvFrom?{date_from:this._historyCsvFrom}:{},...this._historyCsvTo?{date_to:this._historyCsvTo}:{}});t&&(this._downloadFile(t.csv,`maintenance_history_${x()}.csv`,"text/csv"),this._showToast(s("settings_export_success",this._lang)))}async _importCsvAction(){let e=this._importCsv.trim();if(!e)return;let t=Ae(e);this._importUnmatched=[],this._importSkipped=[];let i=await this._ws(t?{type:"maintenance_supporter/csv/import",csv_content:e}:{type:"maintenance_supporter/json/import",json_content:e},void 0,a=>{this._importLoading=a});if(!i)return;let n=i.created??0,o=Te(i.errors);(n>0||!o.length)&&this._showToast(s("settings_import_success",this._lang).replace("{count}",String(n))),this._importSkipped=o,this._importUnmatched=Array.isArray(i.unmatched_users)?i.unmatched_users:[],o.length||(this._importCsv=""),this.dispatchEvent(new CustomEvent("settings-changed"))}async _exportDocsArchive(){this._docArchiveLoading=!0;try{let e=this._selectedEntryIds,t=e?`?entry_ids=${encodeURIComponent(e.join(","))}`:"",i=await Z(this.hass,`/api/maintenance_supporter/documents/archive${t}`);J(i,"maintenance-documents.zip")}catch{this._showToast(s("action_error",this._lang))}this._docArchiveLoading=!1}_triggerDocsArchiveImport(){this.renderRoot.querySelector(".docs-archive-file")?.click()}async _importDocsArchive(e){let t=e.target,i=t.files?.[0];if(i){this._docArchiveLoading=!0;try{let n=new FormData;n.append("file",i,i.name);let o=await ge(this.hass,"/api/maintenance_supporter/documents/archive",n,"docs_archive_too_large",["docs_archive_no_manifest"]),a=[s("settings_docs_import_success",this._lang).replace("{blobs}",String(o.blobs_written??0)).replace("{docs}",String(o.documents_created??0))];o.files_missing&&a.push(s("settings_docs_import_missing",this._lang).replace("{n}",String(o.files_missing))),o.objects_unmatched?.length&&a.push(s("settings_docs_import_unmatched",this._lang).replace("{names}",o.objects_unmatched.join(", "))),this._showToast(a.join(" \xB7 ")),this.dispatchEvent(new CustomEvent("settings-changed"))}catch(n){this._showToast(n instanceof Error&&n.message==="docs_archive_too_large"?s("docs_archive_too_large",this._lang).replace("{max}",`${Y(_e/(1024*1024),this._lang)} MB`):n instanceof Error&&n.message==="docs_archive_no_manifest"?s("docs_archive_no_manifest",this._lang):s("action_error",this._lang))}t.value="",this._docArchiveLoading=!1}}};d.styles=[X,ke,B`
    .import-notice {
      margin-top: 8px; padding: 8px 12px; border-radius: 8px;
      background: rgba(255, 152, 0, 0.1);
      border: 1px solid rgba(255, 152, 0, 0.35);
      font-size: 13.5px; line-height: 1.45;
      /* object names come from the file: a long one must not widen the page */
      overflow-wrap: anywhere;
    }
    .bn-note {
      display: flex; align-items: flex-start; gap: 10px;
      margin: 6px 0 10px; padding: 10px 12px; border-radius: 8px;
      background: rgba(3, 169, 244, 0.08);
      border: 1px solid rgba(3, 169, 244, 0.25);
      font-size: 13.5px; line-height: 1.45;
    }
    .bn-note ha-icon { --mdc-icon-size: 20px; flex: none; color: var(--primary-color); margin-top: 1px; }
    .bn-note.warn { background: rgba(255, 167, 38, 0.08); border-color: rgba(255, 167, 38, 0.35); }
    .bn-note.warn ha-icon { color: var(--warning-color, #ffa726); }
    .bn-link { color: var(--primary-color); text-decoration: none; }
    .bn-link:hover { text-decoration: underline; }
    .bn-more, .bn-sub { color: var(--secondary-text-color); }
    .bn-sub { display: block; font-size: 12.5px; margin-top: 2px; }

    :host { display: block; }

    .settings-loading {
      text-align: center;
      padding: 32px;
      color: var(--secondary-text-color);
    }

    .settings-section {
      margin-bottom: 24px;
      padding: 16px;
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      border: 1px solid var(--divider-color, #e0e0e0);
    }
    .settings-section h3 {
      margin: 0 0 4px 0;
      font-size: 16px;
    }
    .home-climate-value { font-size: 14px; color: var(--secondary-text-color); text-align: right; }
    .home-traits { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .home-trait {
      font-size: 12px; padding: 3px 8px; border-radius: 12px;
      background: var(--secondary-background-color); color: var(--primary-text-color);
    }
    .section-desc {
      font-size: 13px;
      color: var(--secondary-text-color);
      margin: 0 0 16px 0;
    }

    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      gap: 12px;
    }
    .notify-per-person {
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
    }
    .notify-person-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 0 0;
      flex-wrap: wrap;
    }
    .notify-person-name {
      font-weight: 500;
      min-width: 120px;
    }
    .notify-person-target {
      flex: 1;
      min-width: 160px;
      font-size: 0.9em;
      word-break: break-word;
      color: var(--secondary-text-color, #727272);
    }
    .notify-person-target.muted {
      font-style: italic;
    }
    /* #169 follow-up: member avatar editor */
    .member-avatar-row { display: flex; align-items: center; gap: 10px; padding: 6px 0 0; flex-wrap: wrap; }
    .member-avatar-name { font-weight: 500; min-width: 120px; }
    .member-initials {
      width: 4.5em; padding: 4px 6px; text-align: center; text-transform: uppercase;
      border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ms-radius-6, 6px);
      background: var(--card-background-color); color: var(--primary-text-color); font: inherit;
    }
    .member-palette { display: inline-flex; gap: 4px; flex-wrap: wrap; }
    .member-swatch {
      width: 20px; height: 20px; border-radius: 50%; border: 2px solid transparent; padding: 0;
      background: var(--person-color); cursor: pointer;
    }
    .member-swatch.selected { border-color: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color) inset; }
    .member-reset { --ha-button-font-size: 12px; }
    /* v2.27: template gallery clustered by category */
    .tpl-group { margin-top: 14px; }
    .tpl-group-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 0 6px;
      border-bottom: 2px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      font-weight: 600;
    }
    .tpl-group-head ha-icon { --mdc-icon-size: 18px; color: var(--primary-color); }
    .tpl-group-head .tpl-chevron { color: var(--secondary-text-color); }
    .tpl-group-head:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .tpl-group-name { flex: 1; }
    .tpl-group-count {
      font-size: 12px;
      color: var(--secondary-text-color);
      font-weight: 400;
    }
    .tpl-row { padding-left: 26px; }
    .setting-row:last-child { border-bottom: none; }
    .setting-row.sub-row {
      padding-left: 16px;
    }
    /* D#277: the weekend's quiet hours sit one step further in. */
    .setting-row.sub-row.quiet-weekend-row,
    .setting-hint.sub-hint { padding-left: 32px; }

    .setting-label { font-size: 14px; display: block; }
    .setting-desc { font-size: 12px; color: var(--secondary-text-color); display: block; }
    /* #216 consistency pass: used two dozen times and styled nowhere, so every hint
       read like the setting it explains (14 px, text colour). The help-text
       and field-label styles of the dialogs. */
    .setting-hint,
    .hint { font-size: 12px; line-height: 1.4; color: var(--secondary-text-color); margin: 4px 0 8px; }
    .filter-label { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }

    .setting-row input[type="checkbox"] {
      width: 18px; height: 18px; flex-shrink: 0;
    }
    .setting-row ms-date-field {
      flex: 0 0 auto;
      max-width: 60%;
    }
    .setting-row input[type="number"],
    .setting-row input[type="text"],
    .setting-row input[type="url"] {
      width: 120px;
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      flex-shrink: 0;
    }
    .setting-row input[type="number"] {
      text-align: right;
    }
    /* A shop search template is a URL: room for it, not a number's 120 px. */
    .setting-row input.part-search-url {
      width: auto;
      flex: 1 1 200px;
      min-width: 0;
    }
    .setting-row select,
    .qr-filter-group select {
      padding: 6px 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      /* May shrink: a select is as wide as its longest option, and German
         "Buttons (auf dem Handy nur Symbole)" pushed the row 75 px past a
         360 px screen (overflow sweep 2026-09-27). */
      flex: 0 1 auto;
      min-width: 0;
      max-width: 60%;
    }

    .settings-actions {
      display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;
    }
    /* Heading, hint and buttons stacked — as a row the hint landed between
       the heading and the buttons, reading like a caption for neither. */
    .docs-archive-block {
      flex-direction: column;
      align-items: flex-start;
    }
    .history-csv-block {
      align-items: flex-end;
    }
    .history-csv-date {
      min-width: 160px;
    }
    .docs-archive-block h4, .docs-archive-block .section-desc { margin: 0; }
    /* The buttons outside an action row (and the .ha-button / .btn ones,
       a class nothing styled) showed the browser's grey default. */
    .settings-section button:not([class]),
    .settings-section button[class=""],
    .settings-section button.ha-button,
    .settings-section button.btn,
    .settings-section button.vac-end-now,
    .settings-section button.vac-notify-on,
    .settings-actions button {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      cursor: pointer;
      font-size: 14px;
    }
    .settings-section button:not([class]):hover,
    .settings-section button[class=""]:hover,
    .settings-section button.ha-button:hover,
    .settings-section button.btn:hover,
    .settings-actions button:hover {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .settings-section button:not([class])[disabled],
    .settings-section button.btn[disabled],
    .settings-actions button[disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .export-history-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
    }
    .export-history-toggle input { width: 16px; height: 16px; }

    .import-section { margin-top: 16px; }

    .setting-row-block { flex-direction: column; align-items: stretch; gap: 6px; }
    /* D#162 follow-up: battery lifetime table */
    .bl-title { margin: 16px 0 8px; font-size: 14px; }
    .bl-table { display: flex; flex-direction: column; gap: 4px; margin: 8px 0 12px; }
    .bl-row { display: grid; grid-template-columns: minmax(0, 1fr) 72px max-content minmax(0, 1.4fr) max-content; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--divider-color); }
    .bl-type { font-weight: 500; }
    .bl-fleet { font-size: 11px; color: var(--secondary-text-color); font-weight: 400; margin-left: 4px; }
    .bl-months { width: 72px; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; }
    .bl-unit, .bl-source { font-size: 12px; color: var(--secondary-text-color); }
    .bl-override .bl-source { color: var(--primary-color); }
    .bl-learned { grid-column: 1 / -1; font-size: 12px; color: var(--secondary-text-color); }
    .bl-reset { background: none; border: 1px solid var(--divider-color); border-radius: 12px; padding: 2px 10px; font-size: 12px; color: var(--primary-text-color); cursor: pointer; }
    .bl-more > summary { cursor: pointer; font-size: 12px; color: var(--secondary-text-color); padding: 4px 0; }
    @media (max-width: 640px) {
      .bl-row { grid-template-columns: minmax(0, 1fr) 64px max-content; }
      .bl-source { grid-column: 1 / 3; }
      .bl-reset { grid-column: 3; justify-self: end; }
    }
    .notify-extra { min-height: 72px; font-family: var(--code-font-family, monospace); font-size: 12.5px; }
    .import-area {
      width: 100%;
      min-height: 120px;
      padding: 8px;
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 8px;
      font-family: monospace;
      font-size: 12px;
      resize: vertical;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      box-sizing: border-box;
    }

    .settings-toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--primary-color, #03a9f4);
      color: #fff;
      padding: 10px 24px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 1000;
      box-shadow: 0 2px 8px rgba(0,0,0,.3);
      animation: toast-in .3s ease;
    }
    @keyframes toast-in {
      from { opacity: 0; transform: translateX(-50%) translateY(16px); }
      to { opacity: 1; transform: translateX(-50%) translateY(0); }
    }

    /* ─── Vacation mode section (v1.2.0) ─── */

    .vacation-section h3 {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vac-badge {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: var(--ms-radius-10, 10px);
    }
    .vac-badge.active {
      background: var(--success-color, #4caf50);
      color: #fff;
    }
    .vac-badge.stale {
      background: var(--warning-color, #ff9800);
      color: #fff;
    }
    .vac-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      margin: 8px 0 12px;
    }
    .vac-grid {
      display: grid;
      /* The date fields carry a typing toggle and a clear button (2 × 36px)
         next to the picker — 160px left the date itself cut to "11/1". */
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 12px;
      margin-bottom: 12px;
    }
    .vac-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vac-field input {
      padding: 6px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
    }
    .vac-exempt-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 10px;
      margin: 12px 0;
    }
    .vac-exempt-panel summary {
      cursor: pointer;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .section-badge {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      padding: 1px 8px;
      border-radius: var(--ms-radius-10, 10px);
    }
    .vac-task-list {
      max-height: 280px;
      overflow-y: auto;
      margin-top: 8px;
    }
    .vac-task-group {
      margin: 8px 0;
    }
    .vac-task-group-name {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      padding: 4px 0;
    }
    .vac-task-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 8px;
      cursor: pointer;
      border-radius: 4px;
    }
    .vac-task-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .vac-preview-toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 12px 0 8px;
    }
    .vac-preview-count {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .vac-preview-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vac-preview-row {
      display: flex;
      gap: 12px;
      padding: 10px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.08));
      border-radius: var(--ms-radius-6, 6px);
      border-left: 3px solid var(--warning-color, #ff9800);
    }
    .vac-preview-row.exempt {
      border-left-color: var(--success-color, #4caf50);
    }
    .vac-preview-info { flex: 1; }
    .vac-preview-name { font-size: 14px; }
    .vac-preview-kind {
      font-size: 11px;
      color: var(--secondary-text-color);
      margin-left: 6px;
    }
    .vac-preview-events {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 2px;
    }
    .vac-preview-actions {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .vac-preview-actions button {
      font-size: 12px;
      padding: 4px 10px;
    }
    .vac-notify-on { background: var(--success-color, #4caf50) !important; color: #fff; }
    .vac-end-now {
      margin-top: 12px;
      background: var(--error-color, #f44336);
      color: #fff;
    }

    /* ─── Print QR codes section (v1.1.0) ─── */

    .qr-filter-panel {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 12px;
      margin-top: 8px;
    }
    .qr-filter-panel > summary {
      cursor: pointer;
      font-weight: 500;
    }
    .qr-filter-group {
      margin-top: 12px;
    }
    .qr-filter-label {
      font-size: 11px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--secondary-text-color);
      margin-bottom: 4px;
    }
    .qr-object-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 4px 12px;
      max-height: 240px;
      overflow-y: auto;
    }
    .qr-object-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      cursor: pointer;
      border-radius: 4px;
    }
    .qr-object-row:hover { background: var(--secondary-background-color, rgba(127,127,127,0.1)); }
    .qr-object-row > span:nth-of-type(1) { flex: 1; }
    .qr-task-count {
      color: var(--secondary-text-color);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .qr-action-chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .qr-action-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border-radius: 14px;
      border: 1px solid var(--divider-color);
      cursor: pointer;
      user-select: none;
    }
    .qr-action-chip.disabled {
      opacity: 0.5;
      cursor: default;
    }
    .qr-action-chip.active {
      background: var(--primary-color, #03a9f4);
      color: #fff;
      border-color: transparent;
    }
    .qr-action-chip input { accent-color: currentColor; }

    .qr-filter-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .qr-estimate { font-size: 13px; }
    .qr-estimate.error { color: var(--error-color, #f44336); }

    .qr-results-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 16px;
      padding: 8px 12px;
      background: var(--secondary-background-color, rgba(127,127,127,0.1));
      border-radius: var(--ms-radius-6, 6px);
    }

    .qr-print-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 16px;
    }
    .qr-print-cell {
      border: 1px solid var(--divider-color);
      border-radius: var(--ms-radius-6, 6px);
      padding: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      background: #fff;
      color: #000;
    }
    .qr-print-cell .qr-svg {
      width: 100%;
      max-width: 160px;
    }
    .qr-print-cell .qr-svg svg { width: 100%; height: auto; display: block; }
    .qr-label {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.3;
    }
    .qr-label-obj { font-weight: 600; }
    .qr-label-task { color: #444; }
    .qr-label-action {
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-size: 10px;
      color: #777;
    }

    /* ─── Print stylesheet ─── */
    @media print {
      /* Strip everything except the QR grid itself */
      :host { color: #000; background: #fff; }
      .qr-print-section h3,
      .qr-print-section .section-desc,
      .qr-filter-panel,
      .qr-results-toolbar,
      .settings-section:not(.qr-print-section),
      .settings-toast {
        display: none !important;
      }
      .qr-print-section { padding: 0; margin: 0; }
      .qr-print-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 12mm 8mm;
        margin: 0;
      }
      .qr-print-cell {
        border: none;
        padding: 0;
        page-break-inside: avoid;
      }
      .qr-print-cell .qr-svg { max-width: 48mm; }
      .qr-label { font-size: 9pt; }
    }
  `],p([T({attribute:!1})],d.prototype,"hass",2),p([T({attribute:!1})],d.prototype,"features",2),p([T({attribute:!1})],d.prototype,"budget",2),p([_()],d.prototype,"_settings",2),p([_()],d.prototype,"_loading",2),p([_()],d.prototype,"_importCsv",2),p([_()],d.prototype,"_importUnmatched",2),p([_()],d.prototype,"_importSkipped",2),p([_()],d.prototype,"_importLoading",2),p([_()],d.prototype,"_includeHistory",2),p([_()],d.prototype,"_historyCsvFrom",2),p([_()],d.prototype,"_historyCsvTo",2),p([_()],d.prototype,"_toast",2),p([_()],d.prototype,"_testingNotification",2),p([_()],d.prototype,"_personTargets",2),p([_()],d.prototype,"_testingUser",2),p([_()],d.prototype,"_users",2),p([_()],d.prototype,"_savedViews",2),p([_()],d.prototype,"_vacEnabled",2),p([_()],d.prototype,"_vacStart",2),p([_()],d.prototype,"_vacEnd",2),p([_()],d.prototype,"_vacBuffer",2),p([_()],d.prototype,"_vacExempt",2),p([_()],d.prototype,"_vacIsActive",2),p([_()],d.prototype,"_vacWindowEnd",2),p([_()],d.prototype,"_vacAllTasks",2),p([_()],d.prototype,"_vacPreview",2),p([_()],d.prototype,"_vacPreviewLoading",2),p([_()],d.prototype,"_previewBusy",2),p([_()],d.prototype,"_vacSaving",2),p([_()],d.prototype,"_qrObjects",2),p([_()],d.prototype,"_qrSelectedEntries",2),p([_()],d.prototype,"_qrActions",2),p([_()],d.prototype,"_qrUrlMode",2),p([_()],d.prototype,"_qrBatchLoading",2),p([_()],d.prototype,"_qrBatchResults",2),p([_()],d.prototype,"_qrObjectsLoaded",2),p([_()],d.prototype,"_exportObjects",2),p([_()],d.prototype,"_exportSelectedEntries",2),p([_()],d.prototype,"_exportObjectsLoaded",2),p([_()],d.prototype,"_docArchiveLoading",2),p([_()],d.prototype,"_compacting",2),p([_()],d.prototype,"_allTemplates",2),p([_()],d.prototype,"_templateCategories",2),p([_()],d.prototype,"_homeProfile",2),p([_()],d.prototype,"_tplOpenGroups",2);customElements.get("maintenance-settings-view")||customElements.define("maintenance-settings-view",d);export{d as MaintenanceSettingsView};
/*! Bundled license information:

lit-html/directives/unsafe-html.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
