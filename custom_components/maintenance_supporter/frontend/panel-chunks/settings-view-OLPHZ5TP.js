/*! maintenance_supporter frontend 2.126.1 */
import{a as z,d as O,e as pe,f as _e,g as ge}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MVSFWGDP.js";import{b as Te,c as Se,d as Ae}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-57NZKK5E.js";import{c as qe,d as B}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-X3VSCSUF.js";import{a as he,b as ue,c as ve,f as me}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-H5DNCADK.js";import{a as be,b as fe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-LBYPWAHN.js";import{a as E}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RYUTU27E.js";import{a as x}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-3MIDADZR.js";import{a as N}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-6BLRFQUT.js";import{a as ne}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-6VLUDI5S.js";import{a as se,b as ie}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-S63DXP5W.js";import{a as k}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ER66652X.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZT2N7IBK.js";import{a as de}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-CM7WIAOP.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-C7R57ZWF.js";import{a as ee,b as te}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2U77VNHS.js";import{b as G}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-GJVHNHNZ.js";import{c as xe,e as ke,k as Ee}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MAZAYPZJ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-D3EUHYBA.js";import{b as ye}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-DHU5SACK.js";import{b as y}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OA7Y6IPO.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BYHM6ISQ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BJCYDW3N.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-B3CPQJWS.js";import{a as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OUELVEX2.js";import{a as $e,b as we,c as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W6VKJVBF.js";import{a as V,b as X,c as J}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PDUUM3RH.js";import{a as H}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-J2BMF3ZV.js";import{a as ae,b as re,d as oe,e as le,h as ce}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FUH6PUX6.js";import{b as C,c as g}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W4MWC5P7.js";import{H as w,Q as P,V as Z,a as _,b as F,e as a,g as W,h as c,k as K,o as Q,p as Y,q as s,wa as L}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5MQNW7MI.js";var q=class extends J{constructor(u){if(super(u),this.it=c,u.type!==V.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(u){if(u===c||u==null)return this._t=void 0,this.it=u;if(u===W)return u;if(typeof u!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(u===this.it)return this._t;this.it=u;let e=[u];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};q.directiveName="unsafeHTML",q.resultType=1;var Ce=X(q);var Oe=new Set(["missing name","not an object","invalid object data","malformed data"]),Be=["exists","invalid","error"],je=15;function Re(f){let u={exists:[],invalid:[],error:[]};for(let e of Array.isArray(f)?f:[]){if(!e||typeof e!="object")continue;let{name:t,reason:i}=e,n=i==="already_configured"?"exists":Oe.has(String(i))?"invalid":"error";u[n].push(typeof t=="string"&&t.trim()?t.trim():"?")}return Be.filter(e=>u[e].length).map(e=>({kind:e,names:u[e].slice(0,je),more:Math.max(0,u[e].length-je)}))}var T=10;function Ie(f){let u=[];for(let e of Array.isArray(f)?f:[]){if(!e||typeof e!="object")continue;let{name:t,warnings:i}=e,n=(Array.isArray(i)?i:[]).filter(o=>typeof o=="string"&&o.trim()!=="");if(!n.length)continue;let r=n.slice(0,T);n.length>r.length&&r.push(`\u2026 (+${n.length-r.length})`),u.push({name:typeof t=="string"&&t.trim()?t.trim():"?",warnings:r})}return u}function Pe(f){let u=f.replace(/^\uFEFF/,"").trimStart().split(/\r?\n/,1)[0]??"",e=i=>u.split(i).length-1,t=e(";")>e(",")?";":",";return u.split(t).some(i=>i.trim().replace(/^"(.*)"$/,"$1")==="object_name")}function He(f,u=w()){if(f.is_active)return"active";if(!f.enabled)return"inactive";let e=f.window_end?f.window_end.slice(0,10):"";return e&&e<u?"ended":"scheduled"}var M="auto",D=[["en","English"],["cs","\u010Ce\u0161tina"],["da","Dansk"],["de","Deutsch"],["es","Espa\xF1ol"],["fi","Suomi"],["fr","Fran\xE7ais"],["hi","\u0939\u093F\u0928\u094D\u0926\u0940"],["hu","Magyar"],["it","Italiano"],["ja","\u65E5\u672C\u8A9E"],["ko","\uD55C\uAD6D\uC5B4"],["nb","Norsk bokm\xE5l"],["nl","Nederlands"],["pl","Polski"],["pt","Portugu\xEAs"],["pt-br","Portugu\xEAs (Brasil)"],["ru","\u0420\u0443\u0441\u0441\u043A\u0438\u0439"],["sk","Sloven\u010Dina"],["sv","Svenska"],["tr","T\xFCrk\xE7e"],["uk","\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430"],["zh","\u7B80\u4F53\u4E2D\u6587"],["zh-hant","\u7E41\u9AD4\u4E2D\u6587"]];function Ne(f){return D.find(([u])=>u===f)?.[1]??f}var Me={exists:"settings_import_skipped_exists",invalid:"settings_import_skipped_invalid",error:"settings_import_skipped_error"},De=["EUR","USD","GBP","JPY","CHF","CAD","AUD","NZD","CNY","INR","BRL","CZK","PLN","RUB","SEK","NOK","DKK","UAH","ZAR"],Ue=(([f,u])=>Array.from({length:u-f+1},(e,t)=>f+t))($e.currency_decimals),Fe=1e4,p=class extends K{constructor(){super(...arguments);this.budget=null;this._settings=null;this._loading=!0;this._loadFailed=!1;this._importCsv="";this._importUnmatched=[];this._importSkipped=[];this._importWarnings=[];this._importLoading=!1;this._includeHistory=!0;this._historyCsvFrom="";this._historyCsvTo="";this._toast="";this._testingNotification=!1;this._personTargets=[];this._testingUser="";this._users=[];this._savedViews=[];this._vacEnabled=!1;this._vacStart="";this._vacEnd="";this._vacBuffer=3;this._vacExempt=new Set;this._vacIsActive=!1;this._vacWindowEnd=null;this._vacAllTasks=[];this._vacPreview=[];this._vacPreviewLoading=!1;this._previewBusy=!1;this._vacSaving=!1;this._qrObjects=[];this._qrSelectedEntries=new Set;this._qrActions=new Set(["view"]);this._qrUrlMode="companion";this._qrBatchLoading=!1;this._qrBatchResults=[];this._qrObjectsLoaded=!1;this._exportObjects=[];this._exportSelectedEntries=new Set;this._exportObjectsLoaded=!1;this._docArchiveLoading=!1;this._loaded=!1;this._userService=null;this._drafts=new Map;this._sendTestNotification=async e=>{e?this._testingUser=e:this._testingNotification=!0;try{let t=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/global/test_notification",...e?{user_id:e}:{}}),i=t.message||(t.success?s("test_notification_success",this._lang):s("test_notification_failed",this._lang));this._showToast(i)}catch{this._showToast(s("test_notification_failed",this._lang))}finally{e?this._testingUser="":this._testingNotification=!1}};this._toastTimer=new se;this._offBetaUi=null;this._compacting=!1;this._allTemplates=[];this._templateCategories={};this._homeProfile=null;this._tplOpenGroups=new Set;this._templatesRequested=!1;this._templatesRetryAt=0;this._vacQueued=null}get _lang(){return Y(this.hass)}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._loaded?(this._loaded=!0,this._userService=new me(this.hass),this._loadSettings(),this._loadUsers()):e.has("hass")&&this.hass&&this._userService&&this._userService.updateHass(this.hass)}async _loadUsers(){if(this._userService){try{this._users=await this._userService.getUsers()}catch{this._users=[]}this._loadNotifyTargets()}}async _loadNotifyTargets(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/notify/user_targets"});this._personTargets=e.targets||[]}catch{this._personTargets=[]}}async _loadSettings(){this._loading=!0,this._loadFailed=!1;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/settings"});this._settings=e,P(this._settings.budget),this._hydrateVacationFromSettings()}catch{this._loadFailed=!this._settings}try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._savedViews=e.views||[]}catch{}this._loading=!1}_hydrateVacationFromSettings(){let e=this._settings?.vacation;e&&(this._vacEnabled=e.enabled,this._vacStart=e.start||"",this._vacEnd=e.end||"",this._vacBuffer=e.buffer_days,this._vacExempt=new Set(e.exempt_task_ids||[]),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end)}_renderBatteryLifetimes(e){let t=this._settings?.general?.battery_lifetimes;if(!t||!t.length)return c;let i=this._settings?.general?.battery_lifetime_months??{},n=this._drafted("battery_lifetime_months",i),r=v=>n===i?v.months:n[v.type]??v.default_months,o=v=>s("lifetime_source_"+v.source,e),l=s("settings_battery_lifetime_months",e),d=v=>v.learned_models.length?a`<div class="bl-learned">${s("settings_battery_lifetime_learned_models",e).replace("{list}",v.learned_models.map($=>`${$.model} ${$.months} ${l} (${$.samples})`).join(" \xB7 "))}</div>`:c,h=(v,$,S)=>{let A=Number.parseInt($.value,10);if(!Number.isFinite(A)||A<1||A>240){$.value=String(S);return}this._writeDrafted("battery_lifetime_months",i,ze=>({...ze,[v]:A}))},b=v=>{this._writeDrafted("battery_lifetime_months",i,$=>{let S={...$};return delete S[v],S})},R=t.filter(v=>v.in_fleet),I=t.filter(v=>!v.in_fleet),U=v=>a`
      <div class="bl-row ${v.source==="override"?"bl-override":""}">
        <span class="bl-type">${v.type}${v.in_fleet?a` <span class="bl-fleet">${s("settings_battery_lifetime_in_fleet",e)}</span>`:c}</span>
        <input class="bl-months" type="number" min="1" max="240" .value=${k(String(r(v)))}
          @change=${$=>h(v.type,$.target,r(v))} />
        <span class="bl-unit">${s("settings_battery_lifetime_months",e)}</span>
        <span class="bl-source">${o(v)}</span>
        ${v.source==="override"?a`<button type="button" class="bl-reset" @click=${()=>b(v.type)}>${s("settings_battery_lifetime_reset",e)}</button>`:c}
        ${d(v)}
      </div>`;return a`
      <h4 class="bl-title">${s("settings_battery_lifetimes",e)}</h4>
      <div class="setting-hint">${s("settings_battery_lifetimes_hint",e)}</div>
      <div class="bl-table">
        ${R.map(U)}
        ${I.length?a`${E({cls:"bl-more",header:a`${I.length} ×`},a`${I.map(U)}`)}`:c}
      </div>
    `}_renderBatteryNotesHint(e){let t=this._settings?.general?.battery_notes;if(!t||!t.devices)return c;let i=this._settings?.general?.battery_low_percent??20,n=t.default>i,r=s("bn_summary",e).replace("{name}","Battery Notes").replace("{pct}",String(t.default)).replace("{n}",String(t.devices)),o=(n?s("bn_above_floor",e).replace("{name}","Battery Notes"):s("bn_floor_decides",e)).replace("{floor}",String(i)),l=r.search(/[:：]/),d=l<0?r:r.slice(0,l),h=l<0?"":r.slice(l);return a`
      <div class="bn-note${n?" warn":""}">
        <ha-icon icon="${n?"mdi:alert-outline":"mdi:battery-heart-variant"}"></ha-icon>
        <span>
          <a class="bn-link" href="/config/integrations/integration/battery_notes">${d}</a>${h}
          ${t.overrides.length?a` · ${s("bn_overrides",e).replace("{n}",String(t.overrides.length+t.more))}
                ${t.overrides.map((b,R)=>a`${R?" \xB7 ":" "}${b.device_id?a`<a class="bn-link" href="/config/devices/device/${b.device_id}">${b.name}</a>`:b.name} (${b.threshold} %)`)}
                ${t.more?a` <span class="bn-more">${s("bn_more",e).replace("{n}",String(t.more))}</span>`:c}`:c}
          <span class="bn-sub">${o}</span>
        </span>
      </div>`}_renderMemberAvatars(e){if(!this._users.length)return c;let t=this._drafted("member_display",this._settings?.member_display||{});return a`
      <div class="settings-section member-avatars" data-section="member_avatars">
        <h3>${s("member_avatars",e)}</h3>
        <p class="section-desc">${s("member_avatars_hint",e)}</p>
        ${this._users.map(i=>{let n=ue(i),r=t[i.id]||{},o=r.color??n.color;return a`
            <div class="member-avatar-row">
              ${ve(n)}
              <span class="member-avatar-name">${i.name}</span>
              <input class="member-initials" type="text" maxlength="3" autocomplete="off"
                aria-label="${s("member_initials",e)}"
                placeholder="${n.initials}"
                .value=${k(r.initials??"")}
                @change=${l=>this._setMemberAvatar(i.id,{initials:l.target.value})} />
              <span class="member-palette" role="radiogroup" aria-label="${s("member_color",e)}">
                ${he.map(l=>a`
                  <button type="button" class="member-swatch${o===l?" selected":""}"
                    style="--person-color: ${l}" title=${l} aria-label=${l}
                    @click=${()=>this._setMemberAvatar(i.id,{color:l})}></button>`)}
              </span>
              ${r.initials||r.color?a`<button class="ha-button secondary member-reset" @click=${()=>this._setMemberAvatar(i.id,null)}>${s("member_avatar_reset",e)}</button>`:c}
            </div>`})}
      </div>`}async _setMemberAvatar(e,t){await this._writeDrafted("member_display",this._settings?.member_display||{},i=>{let n={...i};if(t===null)delete n[e];else{let r={...n[e]||{},...t};"initials"in t&&!(t.initials||"").trim()&&delete r.initials,Object.keys(r).length?n[e]=r:delete n[e]}return n});try{this._users=await this._userService?.getUsers(!0)??this._users}catch{}}async _updateSetting(e,t){let i=await this._ws({type:"maintenance_supporter/global/update",settings:{[e]:t}});return i?(this._settings=i,P(this._settings.budget),Ee(),e==="advanced_beta_editor_visible"&&re(t===!0),this._showToast(s("settings_saved",this._lang)),this.dispatchEvent(new CustomEvent("settings-changed")),!0):(this.requestUpdate(),!1)}_drafted(e,t){let i=this._drafts.get(e);return i?i.value:t}_writeDrafted(e,t,i){let n=i(this._drafted(e,t));this._drafts.set(e,{value:n,writes:(this._drafts.get(e)?.writes??0)+1}),this.requestUpdate();let r=()=>{let o=this._drafts.get(e);o&&(o.writes>1?this._drafts.set(e,{...o,writes:o.writes-1}):this._drafts.delete(e),this.requestUpdate())};return this._updateSetting(e,n).finally(r)}_showToast(e){if(ae()){ie(this,e);return}this._toast=e,this._toastTimer.schedule(()=>{this._toast=""})}connectedCallback(){super.connectedCallback(),this._offBetaUi=ce(()=>this.requestUpdate())}disconnectedCallback(){super.disconnectedCallback(),this._offBetaUi?.(),this._offBetaUi=null,this._toastTimer.clear(),this._toast=""}_ws(e,t,i){return H(this,e,{fallbackKey:t,busy:i,onError:n=>this._showToast(n)})}async _compactReferenceNumbers(){let e=this._lang;if(this._compacting||!await ye(this.hass,{title:s("settings_compact_refs",e),message:s("settings_compact_refs_confirm",e),confirmText:s("settings_compact_refs",e),danger:!0}))return;let i=await this._ws({type:"maintenance_supporter/reference_numbers/compact"},"action_error",n=>{this._compacting=n});i&&this._showToast(s("settings_compact_refs_done",e).replace("{objects}",String(i.objects)).replace("{tasks}",String(i.tasks)).replace("{completions}",String(i.completions)))}_onBoundedIntChange(e,t,i,n,r){let o=e.target,l=parseInt(o.value,10);if(Number.isInteger(l)&&l>=i&&l<=n){this._updateSetting(t,l).then(d=>{d||(o.value=String(r))});return}this._showToast(s("settings_value_out_of_range",this._lang).replace("{min}",String(i)).replace("{max}",String(n))),o.value=String(r)}_intSetting(e,t){let[i,n]=we(e);return a`<input type="number" min=${i} max=${n} .value=${k(String(t))}
      @change=${r=>this._onBoundedIntChange(r,e,i,n,t)} />`}_downloadFile(e,t,i){ee(e,t,i)}render(){let e=this._lang;return this._loadFailed&&!this._loading?a`<div class="settings-section settings-load-failed">
        <p class="settings-load-error" role="alert">${s("settings_load_failed",e)}</p>
        <button class="ha-button secondary settings-retry" @click=${()=>{this._loadSettings()}}>${s("retry",e)}</button>
      </div>`:this._loading||!this._settings?a`<div class="settings-loading">${s("loading",e)}</div>`:a`
      ${this._renderFeatures(e)}
      ${this._renderPanelAccess(e)}
      ${this._renderSharedDevices(e)}
      ${this._renderMemberAvatars(e)}
      ${this._renderGeneral(e)}
      ${this._renderObjectsColumns(e)}
      ${this._settings.general.notifications_enabled?this._renderNotifications(e):c}
      ${this.features.budget?this._renderBudget(e):c}
      ${this._renderArchive(e)}
      ${this._renderVacation(e)}
      ${this._renderPrintQr(e)}
      ${this._renderImportExport(e)}
      ${this._renderHomeProfile(e)}
      ${this._renderTemplateToggles(e)}
      ${this._toast?a`<div class="settings-toast">${this._toast}</div>`:c}
    `}scrollToSection(e){requestAnimationFrame(()=>{let t=this.shadowRoot;if(!t)return;let i=t.querySelector(`[data-section="${e}"]`)??t.querySelector(`[data-section-alt="${e}"]`);i&&i.scrollIntoView({behavior:"smooth",block:"start"})})}_renderPanelAccess(e){let t=this._settings.admin_panel_user_ids||[],i=new Set(this._drafted("admin_panel_user_ids",t)),n=this._users.filter(l=>!l.is_admin),r=this._settings.operator_write_enabled??!1,o=(l,d)=>{this._writeDrafted("admin_panel_user_ids",t,h=>{let b=new Set(h);return d?b.add(l):b.delete(l),[...b]})};return a`
      <div class="settings-section">
        <h3>${s("settings_panel_access",e)} ${r&&i.size>0?a`<span class="section-badge">${i.size}</span>`:c}</h3>
        <p class="section-desc">${s("settings_panel_access_desc",e)}</p>
        ${this._switchRow(s("settings_operator_write",e),s("settings_operator_write_desc",e),r,l=>this._updateSetting("operator_write_enabled",l))}
        ${r?n.length===0?a`<div class="setting-row hint">${s("no_non_admin_users",e)}</div>`:n.map(l=>a`
              ${this._switchRow(l.name||l.id.slice(0,8),l.is_owner?s("owner_label",e):"",i.has(l.id),d=>o(l.id,d))}
            `):c}
      </div>
    `}_renderSharedDevices(e){let t=this._settings.shared_device_user_ids||[],i=new Set(this._drafted("shared_device_user_ids",t)),n=(r,o)=>{this._writeDrafted("shared_device_user_ids",t,l=>{let d=new Set(l);return o?d.add(r):d.delete(r),[...d]})};return a`
      <div class="settings-section shared-devices">
        <h3>${s("settings_shared_devices",e)} ${i.size>0?a`<span class="section-badge">${i.size}</span>`:c}</h3>
        <p class="section-desc">${s("settings_shared_devices_desc",e)}</p>
        ${this._users.map(r=>a`
          ${this._switchRow(r.name||r.id.slice(0,8),void 0,i.has(r.id),o=>n(r.id,o))}
        `)}
      </div>
    `}_switchesAreHa(){return le("ha-settings-row")&&oe("ha-switch")}_switchRow(e,t,i,n,r=""){return this._switchesAreHa()?a`
        <ha-settings-row class="ha-setting-row${r?" "+r:""}">
          <span slot="heading">${e}</span>
          ${t?a`<span slot="description">${t}</span>`:c}
          <ha-switch .checked=${i} @change=${o=>n(o.target.checked)}></ha-switch>
        </ha-settings-row>`:a`
      <label class="setting-row${r?" "+r:""}">
        <span>
          <span class="setting-label">${e}</span>
          ${t!==void 0?a`<span class="setting-desc">${t}</span>`:c}
        </span>
        <input type="checkbox" .checked=${i} @change=${o=>n(o.target.checked)} />
      </label>`}_renderFeatures(e){let t=this._settings.features,i=[{key:"adaptive",settingKey:"advanced_adaptive_visible",label:s("feat_adaptive",e),desc:s("feat_adaptive_desc",e)},{key:"seasonal",settingKey:"advanced_seasonal_visible",label:s("feat_seasonal",e),desc:s("feat_seasonal_desc",e)},{key:"environmental",settingKey:"advanced_environmental_visible",label:s("feat_environmental",e),desc:s("feat_environmental_desc",e)},{key:"budget",settingKey:"advanced_budget_visible",label:s("feat_budget",e),desc:s("feat_budget_desc",e)},{key:"groups",settingKey:"advanced_groups_visible",label:s("feat_groups",e),desc:s("feat_groups_desc",e)},{key:"checklists",settingKey:"advanced_checklists_visible",label:s("feat_checklists",e),desc:s("feat_checklists_desc",e)},{key:"schedule_time",settingKey:"advanced_schedule_time_visible",label:s("feat_schedule_time",e),desc:s("feat_schedule_time_desc",e)},{key:"completion_actions",settingKey:"advanced_completion_actions_visible",label:s("feat_completion_actions",e),desc:s("feat_completion_actions_desc_v2",e)},{key:"places",settingKey:"advanced_places_visible",label:s("feat_places",e),desc:s("feat_places_desc",e)},{key:"beta_editor",settingKey:"advanced_beta_editor_visible",label:s("feat_beta_editor",e),desc:s("feat_beta_editor_desc",e)}];return a`
      <div class="settings-section" data-section="settings" data-section-alt="groups">
        <h3>${s("settings_features",e)}</h3>
        <p class="section-desc">${s("settings_features_desc",e)}</p>
        ${i.map(n=>this._switchRow(n.label,n.desc,t[n.key],r=>this._updateSetting(n.settingKey,r)))}
      </div>
    `}async _loadTemplates(){if(!(this._templatesRequested&&!(this._templatesRetryAt&&Date.now()>=this._templatesRetryAt))){this._templatesRequested=!0,this._templatesRetryAt=0;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._allTemplates=e.templates||[],this._templateCategories=e.categories||{},this._homeProfile=e.profile??null}catch{this._templatesRetryAt=Date.now()+Fe}}}_renderHomeProfile(e){this._loadTemplates();let t=this._homeProfile,i=this._settings.home_type||"auto",n=t?.climate,r=n&&n.koppen?s("home_climate_value",e).replace("{koppen}",n.koppen).replace("{cold}",String(n.coldest_c??"\u2013")).replace("{warm}",String(n.warmest_c??"\u2013")):s("home_climate_unknown",e),o=_e(t?.country,e);return a`
      <div class="settings-section" data-section="home_profile">
        <h3>${s("home_profile_title",e)}</h3>
        <p class="section-desc">${s("home_profile_hint",e)}</p>
        <label class="setting-row">
          <span class="setting-label">${s("home_type_label",e)}</span>
          ${y({cls:"home-type",value:i,live:!0,onChange:l=>{this._setHomeType(l.target.value)}},a`
            <option value="auto" ?selected=${i==="auto"}>
              ${s("home_type_auto",e).replace("{detected}",pe(t?.dwelling_detected??"unknown",e))}
            </option>
            <option value="house" ?selected=${i==="house"}>${s("home_dwelling_house",e)}</option>
            <option value="apartment" ?selected=${i==="apartment"}>${s("home_dwelling_apartment",e)}</option>
          `)}
        </label>
        ${t&&t.dwelling_reasons.length?a`<div class="setting-hint home-detected">
              ${s("home_detected_from",e).replace("{reasons}",ge(t.dwelling_reasons,e))}
            </div>`:c}
        <div class="setting-row home-climate">
          <span class="setting-label">${s("home_climate_label",e)}</span>
          <span class="home-climate-value">${o?`${o} \xB7 `:""}${r}</span>
        </div>
        ${t?.regions?.length?this._renderHomeRegion(t,e):c}
        ${t?.hemisphere==="south"?a`<div class="setting-hint">${s("home_hemisphere_south",e)}</div>`:c}
        ${t&&t.traits.length?a`<div class="home-traits">
              ${t.traits.map(l=>a`<span class="home-trait">${s(`home_trait_${l}`,e)}</span>`)}
            </div>`:c}
      </div>
    `}_renderHomeRegion(e,t){let i=e.regions||[],n=this._settings.home_region||"auto",r=i.some(l=>l.code===n)?n:"auto",o=e.region_detected_name||s("home_region_none",t);return a`
      <label class="setting-row">
        <span class="setting-label">${s("home_region_label",t)}</span>
        ${y({cls:"home-region",value:r,live:!0,onChange:l=>{this._setHomeRegion(l.target.value)}},a`
          <option value="auto" ?selected=${r==="auto"}>${s("home_type_auto",t).replace("{detected}",o)}</option>
          ${i.map(l=>a`<option value=${l.code} ?selected=${r===l.code}>${l.name}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${s("home_region_hint",t)}</div>
    `}async _setHomeRegion(e){await this._updateSetting("home_region",e)&&(this._templatesRequested=!1,await this._loadTemplates())}async _setHomeType(e){await this._updateSetting("home_type",e)&&(this._templatesRequested=!1,await this._loadTemplates())}_renderTemplateToggles(e){this._loadTemplates();let t=new Set(this._drafted("disabled_template_ids",this._settings.disabled_template_ids||[])),i=new Map;for(let r of Object.keys(this._templateCategories))i.set(r,[]);for(let r of this._allTemplates)i.has(r.category)||i.set(r.category,[]),i.get(r.category).push(r);let n=r=>this._templateCategories[r]?.["name_"+e]||this._templateCategories[r]?.name_en||r;return a`
      <div class="settings-section" data-section="templates">
        <h3>${s("settings_templates_label",e)}</h3>
        <p class="section-desc">${s("settings_templates_hint",e)}</p>
        ${[...i.entries()].filter(([,r])=>r.length>0).map(([r,o])=>{let l=o.filter(h=>!t.has(h.id)).length,d=this._tplOpenGroups.has(r);return a`
            <div class="tpl-group">
              <div
                class="tpl-group-head"
                role="button"
                tabindex="0"
                @click=${()=>this._toggleTplGroupOpen(r)}
                @keydown=${G(()=>this._toggleTplGroupOpen(r))}
              >
                <ha-icon class="tpl-chevron" icon=${d?"mdi:chevron-down":"mdi:chevron-right"}></ha-icon>
                <ha-icon icon=${this._templateCategories[r]?.icon||"mdi:folder-outline"}></ha-icon>
                <span class="tpl-group-name">${n(r)}</span>
                <span class="tpl-group-count">${l}/${o.length}</span>
                <input
                  type="checkbox"
                  title=${s("settings_templates_toggle_group",e)}
                  .checked=${l===o.length}
                  @click=${h=>h.stopPropagation()}
                  @change=${h=>this._toggleTemplateGroup(o.map(b=>b.id),h.target.checked)}
                />
              </div>
              ${d?o.map(h=>a`
                    ${this._switchesAreHa()?this._switchRow(h.name,void 0,!t.has(h.id),b=>this._toggleTemplate(h.id,b),"tpl-row"):a`${m({cls:"setting-row tpl-row",checked:!t.has(h.id),onChange:b=>this._toggleTemplate(h.id,b.target.checked),boxAfter:!0},a`<span class="setting-label">${h.name}</span>`)}`}
                  `):c}
            </div>
          `})}
      </div>
    `}_toggleTemplate(e,t){this._writeDrafted("disabled_template_ids",this._settings.disabled_template_ids||[],i=>{let n=new Set(i);return t?n.delete(e):n.add(e),[...n]})}_toggleTplGroupOpen(e){let t=new Set(this._tplOpenGroups);t.has(e)?t.delete(e):t.add(e),this._tplOpenGroups=t}_toggleTemplateGroup(e,t){this._writeDrafted("disabled_template_ids",this._settings.disabled_template_ids||[],i=>{let n=new Set(i);for(let r of e)t?n.delete(r):n.add(r);return[...n]})}_renderObjectsColumns(e){let t=O(this._drafted("objects_table_columns",this._settings.objects_table_columns));return a`
      <div class="settings-section" data-section="objects_table_columns">
        <h3>${s("objects_table_columns_label",e)}</h3>
        <p class="section-desc">${s("objects_table_columns_hint",e)}</p>
        ${z.map(i=>a`
          ${m({cls:"setting-row",checked:t.includes(i.key),disabled:!!i.required,onChange:n=>this._toggleColumn(i.key,n.target.checked),boxAfter:!0},a`<span class="setting-label">${s(i.labelKey,e)}</span>`)}
        `)}
      </div>
    `}_toggleColumn(e,t){this._writeDrafted("objects_table_columns",this._settings.objects_table_columns,i=>{let n=new Set(O(i));return t?n.add(e):n.delete(e),z.filter(r=>r.required||n.has(r.key)).map(r=>r.key)})}_renderGeneral(e){let t=this._settings.general,i=ke(t.row_action_style,t.row_action_style_set,!!this.features?.beta_editor),n=t.notify_targets??[],r=this._settings.budget;return a`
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
        ${m({cls:"setting-row",inputCls:"auto-record-recovery",checked:t.battery_auto_record_recovery===!0,onChange:o=>this._updateSetting("battery_auto_record_recovery",o.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_battery_auto_record",e)}</span>`)}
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
            @change=${o=>this._updateSetting("part_search_url_template",o.target.value.trim())} />
        </label>
        <div class="setting-hint">${s("settings_part_search_url_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_row_actions",e)}</span>
          ${y({value:i,live:!0,onChange:o=>this._updateSetting("row_action_style",o.target.value)},a`
            ${xe.map(o=>a`
              <option value=${o} ?selected=${i===o}>${s(`row_actions_${o}`,e)}</option>`)}
          `)}
        </label>
        ${m({cls:"setting-row",inputCls:"refs-in-lists",checked:t.ref_numbers_in_lists===!0,onChange:o=>this._updateSetting("ref_numbers_in_lists",o.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_ref_numbers_in_lists",e)}</span>`)}
        <div class="setting-hint">${s("settings_ref_numbers_in_lists_hint",e)}</div>
        ${this.hass?.user?.is_admin?a`<div class="setting-row">
              <span class="setting-label">${s("settings_compact_refs",e)}</span>
              <button class="btn compact-refs" ?disabled=${this._compacting} @click=${this._compactReferenceNumbers}>
                <ha-icon icon="mdi:sort-numeric-ascending"></ha-icon> ${s("settings_compact_refs",e)}
              </button>
            </div>
            <div class="setting-hint">${s("settings_compact_refs_hint",e)}</div>`:c}
        <label class="setting-row">
          <span class="setting-label">${s("settings_currency",e)}</span>
          ${y({value:r.currency,live:!0,onChange:o=>this._updateSetting("budget_currency",o.target.value)},a`
            ${De.map(o=>a`<option value=${o} ?selected=${r.currency===o}>${o}</option>`)}
          `)}
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_currency_decimals",e)}</span>
          ${y({cls:"currency-decimals",value:String(r.currency_decimals??0),live:!0,onChange:o=>this._updateSetting("currency_decimals",Number(o.target.value))},a`
            ${Ue.map(o=>a`<option value=${String(o)} ?selected=${(r.currency_decimals??0)===o}>${o}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_currency_decimals_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_parts_cost_mode",e)}</span>
          ${y({cls:"parts-cost-mode",value:r.parts_cost_mode==="use"?"use":"purchase",live:!0,onChange:o=>this._updateSetting("parts_cost_mode",o.target.value)},a`
            <option value="purchase" ?selected=${r.parts_cost_mode!=="use"}>${s("settings_parts_cost_purchase",e)}</option>
            <option value="use" ?selected=${r.parts_cost_mode==="use"}>${s("settings_parts_cost_use",e)}</option>
          `)}
        </label>
        <div class="setting-hint">${s("settings_parts_cost_mode_hint",e)}</div>
        ${m({cls:"setting-row",checked:t.panel_enabled,onChange:o=>this._updateSetting("panel_enabled",o.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_panel_enabled",e)}</span>`)}
        ${t.panel_enabled?a`
          <label class="setting-row">
            <span class="setting-label">${s("settings_panel_title",e)}</span>
            <input type="text" .value=${t.panel_title??""}
              placeholder=${t.panel_title_default||"Maintenance"}
              maxlength="50"
              @change=${o=>this._updateSetting("panel_title",o.target.value.trim())} />
          </label>
        `:""}
        ${m({cls:"setting-row",checked:t.install_assist_sentences??!1,onChange:o=>this._updateSetting("install_assist_sentences",o.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_install_assist_sentences",e)}</span>`)}
        <div class="setting-hint">${s("settings_install_assist_sentences_hint",e)}</div>
        ${m({cls:"setting-row",checked:t.notifications_enabled,onChange:o=>this._updateSetting("notifications_enabled",o.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_notifications",e)}</span>`)}
        ${t.notifications_enabled?a`
          <label class="setting-row">
            <span class="setting-label">${s("settings_notify_service",e)}</span>
            <input type="text" list="ms-notify-services" .value=${t.notify_service}
              @change=${o=>this._updateSetting("notify_service",o.target.value.trim())} />
            <datalist id="ms-notify-services">
              ${n.map(o=>a`<option value=${o}></option>`)}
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
          ${this._personTargets.length?a`
            <div class="notify-per-person">
              <span class="setting-label">${s("notify_per_person",e)}</span>
              ${this._personTargets.map(o=>a`
                <div class="notify-person-row">
                  <span class="notify-person-name">${o.name}</span>
                  <span class="notify-person-target ${o.services.length?"":"muted"}">
                    ${o.services.length?o.services.join(", "):s("notify_no_own_device",e)}
                  </span>
                  <button class="ha-button secondary"
                    ?disabled=${!o.services.length||this._testingUser===o.user_id}
                    @click=${()=>this._sendTestNotification(o.user_id)}>
                    ${this._testingUser===o.user_id?s("testing",e):s("send_test",e)}
                  </button>
                </div>
              `)}
            </div>
          `:c}
        `:c}

        <label class="setting-row">
          <span class="setting-label" title=${s("settings_shopping_list_help",e)}>${s("settings_shopping_list",e)}</span>
          ${y({value:t.shopping_list_entity||"",live:!0,onChange:o=>this._updateSetting("shopping_list_entity",o.target.value)},a`
            <option value="" ?selected=${!t.shopping_list_entity}>${s("shopping_list_none",e)}</option>
            ${this._todoEntities(t.shopping_list_entity||"").map(o=>a`
              <option value=${o} ?selected=${t.shopping_list_entity===o}>${o}</option>
            `)}
          `)}
        </label>
        ${this._renderMirrorTodoDefault(e,t.mirror_todo_default_entities??[])}
        ${this._renderPersonLists(e,t.todo_person_lists??{})}
      </div>
    `}_renderPersonLists(e,t){let i=this._users;if(!i.length)return c;let n=this._drafted("todo_person_lists",t),r=this._todoEntities("").filter(l=>!B(this.hass,l));for(let l of Object.values(n))r.includes(l)||r.unshift(l);let o=(l,d)=>{this._writeDrafted("todo_person_lists",t,h=>{let b={...h};return d?b[l]=d:delete b[l],b})};return a`
        <div class="setting-row todo-person-lists">
          <span>
            <span class="setting-label">${s("settings_todo_person_lists",e)}</span>
            <span class="setting-desc">${s("settings_todo_person_lists_help",e)}</span>
          </span>
        </div>
        ${i.map(l=>a`
          <label class="setting-row sub-row todo-person-list" data-user=${l.id}>
            <span class="setting-label">${l.name}</span>
            ${y({value:n[l.id]??"",live:!0,onChange:d=>o(l.id,d.target.value)},a`
              <option value="" ?selected=${!n[l.id]}>${s("settings_todo_person_none",e)}</option>
              ${r.map(d=>a`<option value=${d} ?selected=${n[l.id]===d}>${N(this.hass,d)}</option>`)}
            `)}
          </label>`)}
    `}_renderMirrorTodoDefault(e,t){let i=this._drafted("mirror_todo_default_entities",t),n=this._todoEntities("").filter(l=>!B(this.hass,l));for(let l of[...i].reverse())n.includes(l)||n.unshift(l);let r=i.length>=qe,o=(l,d)=>{this._writeDrafted("mirror_todo_default_entities",t,h=>d?[...h,l]:h.filter(b=>b!==l))};return a`
        <div class="setting-row mirror-todo-default">
          <span>
            <span class="setting-label">${s("settings_mirror_todo_default",e)}</span>
            <span class="setting-desc">${s("settings_mirror_todo_default_help",e)}</span>
          </span>
        </div>
        ${n.length?n.map(l=>a`
            <label class="setting-row mirror-todo-default-list">
              <span class="setting-label">${N(this.hass,l)}</span>
              <input type="checkbox" data-list=${l} .checked=${i.includes(l)}
                ?disabled=${r&&!i.includes(l)}
                @change=${d=>o(l,d.target.checked)} />
            </label>`):a`<div class="setting-row hint">${s("settings_mirror_todo_default_none",e)}</div>`}
    `}_todoEntities(e){let t=Object.keys(this.hass?.states||{}).filter(i=>i.startsWith("todo.")).sort();return e&&!t.includes(e)&&t.unshift(e),t}_renderWeekendQuietHours(e,t){let i=!!e.quiet_hours_weekend_enabled,n=e.quiet_hours_weekend_days??[5,6],r=this._drafted("quiet_hours_weekend_days",n);return a`
      ${m({cls:"setting-row sub-row quiet-weekend-toggle",checked:i,onChange:o=>this._updateSetting("quiet_hours_weekend_enabled",o.target.checked),boxAfter:!0},a`<span class="setting-desc">${s("settings_quiet_weekend",t)}</span>`)}
      ${i?a`
        <div class="setting-row sub-row quiet-weekend-row quiet-weekend">
          ${Te({lang:t,selected:r,label:s("settings_quiet_weekend_days",t),cls:"quiet-weekend-days",onToggle:o=>this._writeDrafted("quiet_hours_weekend_days",n,l=>Ae(l,o))})}
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${s("settings_quiet_start",t)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${t} class="quiet-weekend-start"
            .value=${e.quiet_hours_weekend_start??"23:00"}
            @value-changed=${o=>{let l=o.detail.value;l&&this._updateSetting("quiet_hours_weekend_start",l)}}
          ></ms-date-field>
        </div>
        <div class="setting-row sub-row quiet-weekend-row">
          <span class="setting-desc">${s("settings_quiet_end",t)}</span>
          <ms-date-field kind="time" required .hass=${this.hass} .lang=${t} class="quiet-weekend-end"
            .value=${e.quiet_hours_weekend_end??"10:00"}
            @value-changed=${o=>{let l=o.detail.value;l&&this._updateSetting("quiet_hours_weekend_end",l)}}
          ></ms-date-field>
        </div>
        <div class="setting-hint sub-hint quiet-weekend-hint">${s("settings_quiet_weekend_hint",t)}</div>
      `:c}`}_renderNotifications(e){let t=this._settings.notifications,i=this._settings.actions;return a`
      <div class="settings-section">
        <h3>${s("settings_notifications",e)}</h3>

        ${m({cls:"setting-row",checked:t.due_soon_enabled,onChange:n=>this._updateSetting("notify_due_soon_enabled",n.target.checked),boxAfter:!0},a`<span>
            <span class="setting-label">${s("settings_notify_due_soon",e)}</span>
          </span>`)}
        ${t.due_soon_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_due_soon_interval_hours",t.due_soon_interval_hours)}
          </label>
        `:c}

        ${m({cls:"setting-row",checked:t.overdue_enabled,onChange:n=>this._updateSetting("notify_overdue_enabled",n.target.checked),boxAfter:!0},a`<span>
            <span class="setting-label">${s("settings_notify_overdue",e)}</span>
          </span>`)}
        ${t.overdue_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_overdue_interval_hours",t.overdue_interval_hours)}
          </label>
        `:c}

        ${m({cls:"setting-row",checked:t.triggered_enabled,onChange:n=>this._updateSetting("notify_triggered_enabled",n.target.checked),boxAfter:!0},a`<span>
            <span class="setting-label">${s("settings_notify_triggered",e)}</span>
          </span>`)}
        ${t.triggered_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_interval_hours",e)}</span>
            ${this._intSetting("notify_triggered_interval_hours",t.triggered_interval_hours)}
          </label>
        `:c}

        ${m({cls:"setting-row",checked:t.quiet_hours_enabled,onChange:n=>this._updateSetting("quiet_hours_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_quiet_hours",e)}</span>`)}
        ${t.quiet_hours_enabled?a`
          <div class="setting-row sub-row">
            <span class="setting-desc">${s("settings_quiet_start",e)}</span>
            <ms-date-field
              kind="time"
              required
              .hass=${this.hass}
              .lang=${e}
              .value=${t.quiet_hours_start}
              @value-changed=${n=>{let r=n.detail.value;r&&this._updateSetting("quiet_hours_start",r)}}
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
              @value-changed=${n=>{let r=n.detail.value;r&&this._updateSetting("quiet_hours_end",r)}}
            ></ms-date-field>
          </div>
          ${this._renderWeekendQuietHours(t,e)}
        `:c}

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

        ${m({cls:"setting-row",checked:t.bundling_enabled,onChange:n=>this._updateSetting("notification_bundling_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_bundling",e)}</span>`)}
        ${t.bundling_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_bundle_threshold",e)}</span>
            ${this._intSetting("notification_bundle_threshold",t.bundle_threshold)}
          </label>
        `:c}
        <label class="setting-row">
          <span class="setting-label">${s("settings_reminder_leads",e)}</span>
          <input type="text" placeholder="14, 3, 0"
            .value=${(t.reminder_lead_days||[]).join(", ")}
            @change=${n=>{let r=n.target.value.split(",").map(o=>parseInt(o.trim(),10)).filter(o=>Number.isInteger(o)&&o>=0&&o<=365);this._updateSetting("reminder_lead_days",[...new Set(r)])}} />
        </label>
        <div class="setting-hint">${s("settings_reminder_leads_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notify_scope",e)}</span>
          ${y({value:t.scope_view_id||"",live:!0,onChange:n=>this._updateSetting("notify_scope_view_id",n.target.value)},a`
            <option value="" ?selected=${!t.scope_view_id}>${s("settings_notify_scope_all",e)}</option>
            ${this._savedViews.map(n=>a`<option value=${n.id} ?selected=${t.scope_view_id===n.id}>${n.name}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_notify_scope_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notify_completed",e)}</span>
          ${y({cls:"notify-completed",value:t.completed||"off",live:!0,onChange:n=>this._updateSetting("notify_completed",n.target.value)},a`
            <option value="off">${s("notify_completed_off",e)}</option>
            <option value="automatic">${s("notify_completed_automatic",e)}</option>
            <option value="all">${s("notify_completed_all",e)}</option>
          `)}
        </label>
        <div class="setting-hint">${s("settings_notify_completed_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_title_style",e)}</span>
          ${y({cls:"notify-title-style",value:t.title_style||"default",live:!0,onChange:n=>this._updateSetting("notification_title_style",n.target.value)},a`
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
            ${this.hass?.config?.location_name?a`<option value=${this.hass.config.location_name}></option>`:c}
          </datalist>
        </label>
        <div class="setting-hint">${s("settings_title_prefix_hint",e)}</div>
        <label class="setting-row">
          <span class="setting-label">${s("settings_notification_language",e)}</span>
          ${y({cls:"notify-language",value:t.language||M,live:!0,onChange:n=>this._updateSetting("notification_language",n.target.value)},a`
            <option value=${M}>${s("notification_language_auto",e).replace("{language}",Ne(Q(this.hass?.config?.language??void 0)))}</option>
            ${D.map(([n,r])=>a`<option value=${n}>${r}</option>`)}
          `)}
        </label>
        <div class="setting-hint">${s("settings_notification_language_hint",e)}</div>

        <div class="notify-rule">
        <h4 style="margin: 16px 0 8px; font-size: 14px;">${s("settings_notify_rule",e)}</h4>
        <div class="setting-hint">${s("settings_notify_rule_hint",e)}</div>
        ${m({cls:"setting-row",checked:!!t.event_only,onChange:n=>this._updateSetting("notify_event_only",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_notify_event_only",e)}</span>`)}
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
        ${m({cls:"setting-row",checked:i.complete_enabled,onChange:n=>this._updateSetting("action_complete_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_action_complete",e)}</span>`)}
        ${m({cls:"setting-row",checked:i.skip_enabled,onChange:n=>this._updateSetting("action_skip_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_action_skip",e)}</span>`)}
        ${m({cls:"setting-row",checked:i.snooze_enabled,onChange:n=>this._updateSetting("action_snooze_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_action_snooze",e)}</span>`)}
        ${m({cls:"setting-row",checked:i.weekly_digest_enabled,onChange:n=>this._updateSetting("weekly_digest_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_weekly_digest",e)}</span>`)}
        <div class="setting-hint">${s("settings_weekly_digest_hint",e)}</div>
        ${m({cls:"setting-row",checked:i.warranty_reminder_enabled,onChange:n=>this._updateSetting("warranty_reminder_enabled",n.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_warranty_reminder",e)}</span>`)}
        ${i.warranty_reminder_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_warranty_reminder_days",e)}</span>
            ${this._intSetting("warranty_reminder_days",i.warranty_reminder_days)}
          </label>
        `:c}
        <div class="setting-hint">${s("settings_warranty_reminder_hint",e)}</div>
      </div>
    `}_renderBudget(e){let t=this._settings.budget;return a`
      <div class="settings-section" data-section="budget">
        <h3>${s("settings_budget",e)}</h3>
        <label class="setting-row">
          <span class="setting-label">${s("settings_budget_monthly",e)}</span>
          <input type="number" min="0" step="0.01" .value=${k(String(t.monthly))}
            @change=${i=>this._updateSetting("budget_monthly",parseFloat(i.target.value)||0)} />
        </label>
        <label class="setting-row">
          <span class="setting-label">${s("settings_budget_yearly",e)}</span>
          <input type="number" min="0" step="0.01" .value=${k(String(t.yearly))}
            @change=${i=>this._updateSetting("budget_yearly",parseFloat(i.target.value)||0)} />
        </label>
        ${m({cls:"setting-row",checked:t.alerts_enabled,onChange:i=>this._updateSetting("budget_alerts_enabled",i.target.checked),boxAfter:!0},a`<span class="setting-label">${s("settings_budget_alerts",e)}</span>`)}
        ${t.alerts_enabled?a`
          <label class="setting-row sub-row">
            <span class="setting-desc">${s("settings_budget_threshold",e)}</span>
            ${this._intSetting("budget_alert_threshold",t.alert_threshold_pct)}
          </label>
        `:c}
      </div>
    `}_renderArchive(e){let t=this._settings.archive??{oneoff_days:14,delete_archived_oneoff_days:0};return a`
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
    `}_renderVacation(e){let t=He({enabled:this._vacEnabled,is_active:this._vacIsActive,window_end:this._vacWindowEnd})==="ended",i=this._vacExempt.size;return a`
      <div class="settings-section vacation-section" data-section="vacation">
        <h3>
          ${s("vacation_title",e)}
          ${this._vacIsActive?a`<span class="vac-badge active">${s("vacation_active",e)}</span>`:c}
          ${t?a`<span class="vac-badge stale">${s("vacation_ended",e)}</span>`:c}
        </h3>
        <p class="section-desc">${s("vacation_desc",e)}</p>

        ${m({cls:"vac-toggle",checked:this._vacEnabled,onChange:n=>this._toggleVacationEnabled(n.target.checked)},a`${s("vacation_enable",e)}`)}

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
            <input type="number" min=${j[0]} max=${j[1]} .value=${k(String(this._vacBuffer))}
              @change=${n=>this._setVacationBuffer(n)} />
          </label>
        </div>

        ${E({cls:"vac-exempt-panel",header:a`
            ${s("vacation_exempt_title",e)}
            ${i>0?a`<span class="section-badge">${i}</span>`:c}
          `},a`
          <p class="section-desc">${s("vacation_exempt_desc",e)}</p>
          ${this._vacAllTasks.length===0?a`<button @click=${this._loadAllTasksForVacation}>${s("vacation_load_tasks",e)}</button>`:a`
              <div class="vac-task-list">
                ${this._renderVacationTaskList(e)}
              </div>
            `}
        `)}

        ${this._vacStart&&this._vacEnd?a`
          <div class="vac-preview-toolbar">
            <button @click=${this._loadVacationPreview} ?disabled=${this._vacPreviewLoading}>
              ${this._vacPreviewLoading?"\u2026":s("vacation_preview_btn",e)}
            </button>
            ${this._vacPreview.length>0?a`<span class="vac-preview-count">${this._vacPreview.length} ${s("vacation_preview_affected",e)}</span>`:c}
          </div>
          ${this._vacPreview.length>0?this._renderVacationPreview(e):c}
        `:c}

        ${this._vacIsActive||t?a`<button class="vac-end-now" @click=${this._endVacationNow}>
              ${s("vacation_end_now",e)}
            </button>`:c}
      </div>
    `}_renderVacationTaskList(e){let t=new Map;for(let n of this._vacAllTasks){let r=t.get(n.object_name)||[];r.push(n),t.set(n.object_name,r)}return[...t.entries()].sort(([n],[r])=>n.localeCompare(r)).map(([n,r])=>a`
      <div class="vac-task-group">
        <div class="vac-task-group-name">${n||s("no_objects",e)}</div>
        ${r.sort((o,l)=>o.task_name.localeCompare(l.task_name)).map(o=>a`
            ${m({cls:"vac-task-row",checked:this._vacExempt.has(o.task_id),onChange:l=>this._toggleVacationExempt(o.task_id,l.target.checked)},a`<span>${o.task_name}</span>`)}
          `)}
      </div>
    `)}_renderVacationPreview(e){let t=this._vacPreview.filter(n=>n.before_departure===!0);if(!t.length)return this._renderVacationPreviewRows(this._vacPreview,e);let i=this._vacPreview.filter(n=>n.before_departure!==!0);return a`
      <div class="vac-preview-group" data-group="before">${s("vacation_preview_before",e)}</div>
      ${this._renderVacationPreviewRows(t,e)}
      ${i.length?a`
            <div class="vac-preview-group" data-group="during">${s("vacation_preview_during",e)}</div>
            ${this._renderVacationPreviewRows(i,e)}
          `:c}
    `}_renderVacationPreviewRows(e,t){return a`
      <div class="vac-preview-list">
        ${e.map(i=>{let n=i.events.map(o=>{let l=`vacation_event_${o.status}`;return`${o.date} (${s(l,t)})`}).join(" \xB7 "),r=!i.will_suppress;return a`
            <div class="vac-preview-row ${r?"exempt":""}">
              <div class="vac-preview-info">
                <div class="vac-preview-name">
                  <strong>${i.object_name}</strong> · ${i.task_name}
                  ${i.kind==="sensor_based"?a`<span class="vac-preview-kind">${s("vacation_sensor_based",t)}</span>`:c}
                </div>
                <div class="vac-preview-events">${n}</div>
              </div>
              <div class="vac-preview-actions">
                <button .disabled=${this._previewBusy} @click=${()=>this._previewActionComplete(i)}>${s("qr_action_complete",t)}</button>
                ${i.kind==="time_based"&&i.allow_skip!==!1?a`<button .disabled=${this._previewBusy} @click=${()=>this._previewActionSkip(i)}>${s("qr_action_skip",t)}</button>`:c}
                <button class=${r?"vac-notify-on":""}
                  @click=${()=>this._toggleVacationExempt(i.task_id,!r)}>
                  ${r?s("vacation_action_unsilence",t):s("vacation_action_notify",t)}
                </button>
              </div>
            </div>
          `})}
      </div>
    `}async _loadAllTasksForVacation(){let e=await this._ws({type:"maintenance_supporter/objects"});if(!e)return;let t=[];for(let i of e.objects||[])for(let n of i.tasks||[])t.push({entry_id:i.entry_id,object_name:i.object.name||"",task_id:n.id,task_name:n.name||""});this._vacAllTasks=t}async _saveVacation(e){if(this._vacSaving){this._vacQueued={...this._vacQueued??{},...e};return}this._vacSaving=!0;try{let t=await this._ws({type:"maintenance_supporter/vacation/update",...e});if(!t){if(!this._vacQueued){let i=await H(this,{type:"maintenance_supporter/vacation/state"});i&&this._applyVacationState(i)}return}this._applyVacationState(t),this.dispatchEvent(new CustomEvent("settings-changed"))}finally{this._vacSaving=!1;let t=this._vacQueued;this._vacQueued=null,t&&this._saveVacation(t)}}_applyVacationState(e){let t=this._vacQueued??{};"enabled"in t||(this._vacEnabled=e.enabled),"start"in t||(this._vacStart=e.start||""),"end"in t||(this._vacEnd=e.end||""),"buffer_days"in t||(this._vacBuffer=e.buffer_days),"exempt_task_ids"in t||(this._vacExempt=new Set(e.exempt_task_ids||[])),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end}_toggleVacationEnabled(e){this._vacEnabled=e,this._saveVacation({enabled:e})}_setVacationDate(e,t){e==="start"?this._vacStart=t:this._vacEnd=t;let i={};i[e]=t||null,this._saveVacation(i)}_setVacationBuffer(e){let t=e.target,[i,n]=j,r=Number(t.value);if(t.value.trim()!==""&&Number.isInteger(r)&&r>=i&&r<=n){this._saveVacation({buffer_days:r});return}this._showToast(s("settings_value_out_of_range",this._lang).replace("{min}",String(i)).replace("{max}",String(n))),t.value=String(this._vacBuffer)}_toggleVacationExempt(e,t){let i=new Set(this._vacExempt);t?i.add(e):i.delete(e),this._vacExempt=i,this._saveVacation({exempt_task_ids:[...i]})}async _loadVacationPreview(){let e=await this._ws({type:"maintenance_supporter/vacation/preview"},void 0,t=>{this._vacPreviewLoading=t});e&&(this._vacPreview=e.rows||[])}async _previewActionComplete(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/complete",entry_id:e.entry_id,task_id:e.task_id})===void 0)return;this._showToast(s("vacation_marked_complete",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _previewActionSkip(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/skip",entry_id:e.entry_id,task_id:e.task_id,reason:"Skipped before vacation"})===void 0)return;this._showToast(s("vacation_marked_skip",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _endVacationNow(){let e=await this._ws({type:"maintenance_supporter/vacation/end_now"});e&&(this._vacEnabled=e.enabled,this._vacEnd=e.end||"",this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end,this.dispatchEvent(new CustomEvent("settings-changed")),this._showToast(s("vacation_ended",this._lang)))}_qrSelectedRows(){return this._qrSelectedEntries.size===0?this._qrObjects:this._qrObjects.filter(e=>this._qrSelectedEntries.has(e.entry_id))}_renderPrintQr(e){let t=this._qrSelectedRows(),i=t.reduce((d,h)=>d+h.task_count,0),n=t.reduce((d,h)=>d+h.quick_count,0),r=[...this._qrActions].reduce((d,h)=>d+(h==="quick_complete"?n:i),0),o=this._qrActions.size,l=r>200;return a`
      <div class="settings-section qr-print-section">
        <h3>${s("qr_print_title",e)}</h3>
        <p class="section-desc">${s("qr_print_desc",e)}</p>

        ${this._qrObjectsLoaded?a`
            ${E({cls:"qr-filter-panel",open:!0,header:s("qr_print_filter",e)},a`

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_objects",e)}</div>
                <div class="qr-object-list">
                  ${this._qrObjects.length===0?a`<div class="hint">${s("no_objects",e)}</div>`:this._qrObjects.map(d=>a`
                      ${m({cls:"qr-object-row",checked:this._qrSelectedEntries.size===0||this._qrSelectedEntries.has(d.entry_id),onChange:h=>this._toggleQrObject(d.entry_id,h.target.checked)},a`<span>${d.name}</span>
                        <span class="qr-task-count">${d.task_count}</span>`)}
                    `)}
                </div>
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_actions",e)}</div>
                <div class="qr-action-chips">
                  ${["view","complete","skip","quick_complete"].map(d=>{let h=d==="quick_complete"&&n===0;return a`
                    <label class="qr-action-chip ${this._qrActions.has(d)&&!h?"active":""} ${h?"disabled":""}"
                      title=${h?s("qr_print_quick_off",e):c}>
                      <input type="checkbox"
                        .checked=${this._qrActions.has(d)&&!h}
                        .disabled=${h}
                        @change=${b=>this._toggleQrAction(d,b.target.checked)} />
                      ${s("qr_action_"+d,e)}${d==="quick_complete"&&n>0?` (${n})`:""}
                    </label>
                  `})}
                </div>
                ${n===0?a`<div class="hint qr-quick-hint">${s("qr_print_quick_off",e)}</div>`:c}
              </div>

              <div class="qr-filter-group">
                <div class="qr-filter-label">${s("qr_print_url_mode",e)}</div>
                ${y({value:this._qrUrlMode,onChange:d=>{this._qrUrlMode=d.target.value}},a`
                  <option value="companion">${s("qr_mode_companion",e)}</option>
                  <option value="local">${s("qr_mode_local",e)}</option>
                  <option value="server">${s("qr_mode_server",e)}</option>
                `)}
              </div>

              <div class="qr-filter-group qr-filter-actions">
                <div class="qr-estimate ${l?"error":""}">
                  ${s("qr_print_estimate",e)}: <strong>${r}</strong>
                  ${l?a` — ${s("qr_print_over_limit",e)}`:c}
                </div>
                <button
                  ?disabled=${this._qrBatchLoading||l||o===0||r===0}
                  @click=${this._generateBatch}>
                  ${this._qrBatchLoading?s("qr_print_generating",e):s("qr_print_generate",e)}
                </button>
              </div>
            `)}

            ${this._qrBatchResults.length>0?a`
                <div class="qr-results-toolbar">
                  <span>${this._qrBatchResults.length} ${s("qr_print_ready",e)}</span>
                  <button @click=${this._printQrs}>${s("qr_print_print_button",e)}</button>
                </div>
                <div class="qr-print-grid">
                  ${this._qrBatchResults.map(d=>a`
                    <div class="qr-print-cell">
                      <div class="qr-svg">${Ce(d.svg)}</div>
                      <div class="qr-label">
                        <div class="qr-label-obj">${d.object_name}</div>
                        <div class="qr-label-task">${d.task_name}</div>
                        <div class="qr-label-action">${s("qr_action_"+d.action,e)}</div>
                      </div>
                    </div>
                  `)}
                </div>
              `:c}
          `:a`<button @click=${this._loadQrObjects}>${s("qr_print_load",e)}</button>`}
      </div>
    `}async _loadQrObjects(){let e=await this._loadObjectRows();e&&(this._qrObjects=e,this._qrObjectsLoaded=!0)}async _loadObjectRows(){let e=await this._ws({type:"maintenance_supporter/objects"});if(e)return(e.objects||[]).map(t=>({entry_id:t.entry_id,name:t.object.name,task_count:(t.tasks||[]).length,quick_count:(t.tasks||[]).filter(i=>de(i)).length})).sort((t,i)=>t.name.localeCompare(i.name))}_toggleQrObject(e,t){let i=new Set(this._qrSelectedEntries);if(i.size===0)for(let n of this._qrObjects)i.add(n.entry_id);t?i.add(e):i.delete(e),i.size===this._qrObjects.length&&i.clear(),this._qrSelectedEntries=i}_toggleQrAction(e,t){let i=new Set(this._qrActions);t?i.add(e):i.delete(e),this._qrActions=i}async _generateBatch(){this._qrBatchLoading=!0,this._qrBatchResults=[];try{let e={type:"maintenance_supporter/qr/batch_generate",actions:[...this._qrActions],url_mode:this._qrUrlMode};this._qrSelectedEntries.size>0&&(e.entry_ids=[...this._qrSelectedEntries]);let t=await this._ws(e);if(!t)return;this._qrBatchResults=t.qrs||[],this._qrBatchResults.length===0&&this._showToast(s("qr_print_empty",this._lang))}finally{this._qrBatchLoading=!1}}_printQrs(){if(this._qrBatchResults.length===0)return;let e=this._lang,t=this._qrBatchResults.map(o=>{let l=s("qr_action_"+o.action,e);return`
        <div class="cell">
          <div class="qr">${o.svg}</div>
          <div class="label">
            <div class="obj">${x(o.object_name)}</div>
            <div class="task">${x(o.task_name)}</div>
            <div class="action">${x(l)}</div>
          </div>
        </div>`}).join(""),i=s("qr_print_title",e),n=`<!DOCTYPE html>
<html lang="${x(e)}">
<head>
  <meta charset="utf-8" />
  <title>${x(i)}</title>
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
    <h1>${x(i)} \u2014 ${this._qrBatchResults.length}</h1>
    <button onclick="window.print()">${x(s("qr_print_print_button",e))}</button>
  </div>
  <div class="grid">${t}</div>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });<\/script>
</body>
</html>`,r=window.open("","_blank","width=900,height=1100");if(!r){window.print();return}r.document.open(),r.document.write(n),r.document.close()}_renderImportExport(e){return a`
      <div class="settings-section">
        <h3>${s("settings_import_export",e)}</h3>
        <div class="settings-actions">
          ${m({cls:"export-history-toggle",checked:this._includeHistory,onChange:t=>{this._includeHistory=t.target.checked}},a`${s("settings_include_history",e)}`)}
        </div>
        <div class="settings-actions">
          ${this._exportObjectsLoaded?a`
              ${E({cls:"qr-filter-panel",header:s("settings_export_selection",e)},a`
                <div class="qr-object-list">
                  ${this._exportObjects.length===0?a`<div class="hint">${s("no_objects",e)}</div>`:this._exportObjects.map(t=>a`
                      ${m({cls:"qr-object-row",checked:this._exportSelectedEntries.size===0||this._exportSelectedEntries.has(t.entry_id),onChange:i=>this._toggleExportObject(t.entry_id,i.target.checked)},a`<span>${t.name}</span>
                        <span class="qr-task-count">${t.task_count}</span>`)}
                    `)}
                </div>
              `)}
            `:a`<button @click=${this._loadExportObjects}>${s("settings_export_selection",e)}</button>`}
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
          ${this._importSkipped.map(t=>a`
            <div class="import-notice import-skipped" data-kind=${t.kind}>
              ${s(Me[t.kind],e).replace("{names}",t.names.join(", ")+(t.more?`, \u2026 (+${t.more})`:""))}
            </div>`)}
          ${this._importWarnings.length?a`<div class="import-notice import-warnings">
                ${s("settings_import_warnings",e)}
                <ul>
                  ${this._importWarnings.slice(0,T).map(t=>t.warnings.map(i=>a`
                    <li><strong>${t.name}</strong>: ${i}</li>`))}
                  ${this._importWarnings.length>T?a`<li>… (+${this._importWarnings.length-T})</li>`:c}
                </ul>
              </div>`:c}
          ${this._importUnmatched.length?a`<div class="import-notice import-unmatched">
                ${s("settings_import_unmatched_users",e).replace("{names}",this._importUnmatched.join(", "))}
              </div>`:c}
        </div>
      </div>
    `}get _selectedEntryIds(){return this._exportSelectedEntries.size?[...this._exportSelectedEntries]:void 0}async _loadExportObjects(){let e=await this._loadObjectRows();e&&(this._exportObjects=e,this._exportObjectsLoaded=!0)}_toggleExportObject(e,t){let i=new Set(this._exportSelectedEntries);if(i.size===0)for(let n of this._exportObjects)i.add(n.entry_id);t?i.add(e):i.delete(e),i.size===this._exportObjects.length&&i.clear(),this._exportSelectedEntries=i}async _exportJson(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/export",format:"json",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!t)return;let i=w();this._downloadFile(t.data,`maintenance_export_${i}.json`,"application/json"),this._showToast(s("settings_export_success",this._lang))}async _exportSettings(){let e=await this._ws({type:"maintenance_supporter/settings/export"});if(!e)return;let t=w();this._downloadFile(e.data,`maintenance_settings_${t}.json`,"application/json"),this._showToast(s("settings_export_success",this._lang))}async _exportYaml(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/export",format:"yaml",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!t)return;let i=w();this._downloadFile(t.data,`maintenance_export_${i}.yaml`,"application/yaml"),this._showToast(s("settings_export_success",this._lang))}async _exportCsv(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/csv/export",...e?{entry_ids:e}:{}});if(!t)return;let i=w();this._downloadFile(t.csv,`maintenance_export_${i}.csv`,"text/csv"),this._showToast(s("settings_export_success",this._lang))}async _exportHistoryCsv(){let e=this._selectedEntryIds,t=await this._ws({type:"maintenance_supporter/csv/history",...e?{entry_ids:e}:{},...this._historyCsvFrom?{date_from:this._historyCsvFrom}:{},...this._historyCsvTo?{date_to:this._historyCsvTo}:{}});t&&(this._downloadFile(t.csv,`maintenance_history_${w()}.csv`,"text/csv"),this._showToast(s("settings_export_success",this._lang)))}async _importCsvAction(){let e=this._importCsv.trim();if(!e)return;let t=Pe(e);this._importUnmatched=[],this._importSkipped=[],this._importWarnings=[];let i=await this._ws(t?{type:"maintenance_supporter/csv/import",csv_content:e}:{type:"maintenance_supporter/json/import",json_content:e},void 0,l=>{this._importLoading=l});if(!i)return;let n=i.created??0,r=Re(i.errors);n===0&&Array.isArray(i.settings_applied)&&i.settings_applied.length>0?this._showToast(s("settings_import_settings_applied",this._lang)):(n>0||!r.length)&&this._showToast(s(n===1?"settings_import_success_one":"settings_import_success",this._lang).replace("{count}",String(n))),this._importSkipped=r,this._importWarnings=Ie(i.imported),this._importUnmatched=Array.isArray(i.unmatched_users)?i.unmatched_users:[],r.length||(this._importCsv=""),this.dispatchEvent(new CustomEvent("settings-changed"))}async _exportDocsArchive(){this._docArchiveLoading=!0;try{let e=this._selectedEntryIds,t=e?`?entry_ids=${encodeURIComponent(e.join(","))}`:"",i=await ne(this.hass,`/api/maintenance_supporter/documents/archive${t}`);te(i,"maintenance-documents.zip")}catch{this._showToast(s("action_error",this._lang))}this._docArchiveLoading=!1}_triggerDocsArchiveImport(){this.renderRoot.querySelector(".docs-archive-file")?.click()}async _importDocsArchive(e){let t=e.target,i=t.files?.[0];if(i){this._docArchiveLoading=!0;try{let n=new FormData;n.append("file",i,i.name);let r=await fe(this.hass,"/api/maintenance_supporter/documents/archive",n,"docs_archive_too_large",["docs_archive_no_manifest"]),o=[s("settings_docs_import_success",this._lang).replace("{blobs}",String(r.blobs_written??0)).replace("{docs}",String(r.documents_created??0))];r.files_missing&&o.push(s("settings_docs_import_missing",this._lang).replace("{n}",String(r.files_missing))),r.objects_unmatched?.length&&o.push(s("settings_docs_import_unmatched",this._lang).replace("{names}",r.objects_unmatched.join(", "))),this._showToast(o.join(" \xB7 ")),this.dispatchEvent(new CustomEvent("settings-changed"))}catch(n){this._showToast(n instanceof Error&&n.message==="docs_archive_too_large"?s("docs_archive_too_large",this._lang).replace("{max}",`${Z(be/(1024*1024),this._lang)} MB`):n instanceof Error&&n.message==="docs_archive_no_manifest"?s("docs_archive_no_manifest",this._lang):s("action_error",this._lang))}t.value="",this._docArchiveLoading=!1}}};p.styles=[L,Se,F`
    .import-warnings ul {
      margin: 4px 0 0;
      padding-inline-start: 20px;
    }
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
    /* The first read failed: the reason's line and the button to ask again. */
    .settings-load-failed { text-align: center; }
    .settings-load-error {
      margin: 0 0 12px;
      color: var(--error-color, #f44336);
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
    .vac-preview-group {
      font-size: 13px;
      font-weight: 500;
      color: var(--secondary-text-color);
      margin: 12px 0 6px;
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
    /* On a phone the buttons took the row's width and left the name a
       column of a few letters: the name gets its own line. */
    @media (max-width: 640px) {
      .vac-preview-row {
        flex-direction: column;
        gap: 8px;
      }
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
  `],_([C({attribute:!1})],p.prototype,"hass",2),_([C({attribute:!1})],p.prototype,"features",2),_([C({attribute:!1})],p.prototype,"budget",2),_([g()],p.prototype,"_settings",2),_([g()],p.prototype,"_loading",2),_([g()],p.prototype,"_loadFailed",2),_([g()],p.prototype,"_importCsv",2),_([g()],p.prototype,"_importUnmatched",2),_([g()],p.prototype,"_importSkipped",2),_([g()],p.prototype,"_importWarnings",2),_([g()],p.prototype,"_importLoading",2),_([g()],p.prototype,"_includeHistory",2),_([g()],p.prototype,"_historyCsvFrom",2),_([g()],p.prototype,"_historyCsvTo",2),_([g()],p.prototype,"_toast",2),_([g()],p.prototype,"_testingNotification",2),_([g()],p.prototype,"_personTargets",2),_([g()],p.prototype,"_testingUser",2),_([g()],p.prototype,"_users",2),_([g()],p.prototype,"_savedViews",2),_([g()],p.prototype,"_vacEnabled",2),_([g()],p.prototype,"_vacStart",2),_([g()],p.prototype,"_vacEnd",2),_([g()],p.prototype,"_vacBuffer",2),_([g()],p.prototype,"_vacExempt",2),_([g()],p.prototype,"_vacIsActive",2),_([g()],p.prototype,"_vacWindowEnd",2),_([g()],p.prototype,"_vacAllTasks",2),_([g()],p.prototype,"_vacPreview",2),_([g()],p.prototype,"_vacPreviewLoading",2),_([g()],p.prototype,"_previewBusy",2),_([g()],p.prototype,"_vacSaving",2),_([g()],p.prototype,"_qrObjects",2),_([g()],p.prototype,"_qrSelectedEntries",2),_([g()],p.prototype,"_qrActions",2),_([g()],p.prototype,"_qrUrlMode",2),_([g()],p.prototype,"_qrBatchLoading",2),_([g()],p.prototype,"_qrBatchResults",2),_([g()],p.prototype,"_qrObjectsLoaded",2),_([g()],p.prototype,"_exportObjects",2),_([g()],p.prototype,"_exportSelectedEntries",2),_([g()],p.prototype,"_exportObjectsLoaded",2),_([g()],p.prototype,"_docArchiveLoading",2),_([g()],p.prototype,"_compacting",2),_([g()],p.prototype,"_allTemplates",2),_([g()],p.prototype,"_templateCategories",2),_([g()],p.prototype,"_homeProfile",2),_([g()],p.prototype,"_tplOpenGroups",2);customElements.get("maintenance-settings-view")||customElements.define("maintenance-settings-view",p);export{p as MaintenanceSettingsView};
/*! Bundled license information:

lit-html/directives/unsafe-html.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
