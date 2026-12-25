/*! maintenance_supporter frontend 2.129.0 */
import{a as re,b as I,e as j,f as je,g as Oe,h as Ne}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NAIJ4VQY.js";import{b as Pe,c as Re,d as Ie}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-CJOHJIMQ.js";import{c as Ce,d as U}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-T2OSEXQJ.js";import{a as be,b as ye,c as we,f as xe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5PCIRGBL.js";import{a as $e,b as ke}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-7JHUKFCZ.js";import{a as S}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FYLHARCZ.js";import{c as qe,e as He,k as Ae}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-TLUHZVT7.js";import{b as Se}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-K6Z4LPMD.js";import{a as M}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2U4MEYK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IJFNGYFG.js";import{a as he}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-EGEFKVEB.js";import{b as ve}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-A5YAMN7O.js";import{b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-D7UIM7CH.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-E4ETO27S.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IORLPAZ7.js";import{a as Ee,b as Te,c as q}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-65JKXQIU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-7Y5GGK3F.js";import{a as w}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-GUBPXAUU.js";import{a as ue,b as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-X7FSSFYS.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-USJJAJOH.js";import{a as ie,b as ne,c as ae}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q37BT7CF.js";import{a as fe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-I5M4Z4GF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LGWNEYUR.js";import{a as de,b as pe,c as k,d as ge,i as me}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-HCHEFPE7.js";import{b as _e}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-4ZPPNIU7.js";import{a as F}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RNERH3OJ.js";import{a as T}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-THVEVGOC.js";import{b as R,c as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-DWDN7NGB.js";import{Ca as ce,H as $,Q as B,W as oe,a as g,b as X,e as o,g as Z,ga as le,h as d,k as L,o as ee,p as te,q as i,r as se}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-EWCEOAPW.js";var pt=new Set(["missing name","not an object","invalid object data","malformed data"]),_t=["exists","invalid","error"],ze=15;function V(s){let t={exists:[],invalid:[],error:[]};for(let e of Array.isArray(s)?s:[]){if(!e||typeof e!="object")continue;let{name:a,reason:n}=e,r=n==="already_configured"?"exists":pt.has(String(n))?"invalid":"error";t[r].push(typeof a=="string"&&a.trim()?a.trim():"?")}return _t.filter(e=>t[e].length).map(e=>({kind:e,names:t[e].slice(0,ze),more:Math.max(0,t[e].length-ze)}))}var H=10;function G(s){let t=[];for(let e of Array.isArray(s)?s:[]){if(!e||typeof e!="object")continue;let{name:a,warnings:n}=e,r=(Array.isArray(n)?n:[]).filter(c=>typeof c=="string"&&c.trim()!=="");if(!r.length)continue;let l=r.slice(0,H);r.length>l.length&&l.push(`\u2026 (+${r.length-l.length})`),t.push({name:typeof a=="string"&&a.trim()?a.trim():"?",warnings:l})}return t}function De(s){let t=s.replace(/^\uFEFF/,"").trimStart().split(/\r?\n/,1)[0]??"",e=n=>t.split(n).length-1,a=e(";")>e(",")?";":",";return t.split(a).some(n=>n.trim().replace(/^"(.*)"$/,"$1")==="object_name")}var O=class{constructor(t,e){this.host=t;this.send=e;this._drafts=new Map}drafted(t,e){let a=this._drafts.get(t);return a?a.value:e}write(t,e,a){let n=a(this.drafted(t,e));this._drafts.set(t,{value:n,writes:(this._drafts.get(t)?.writes??0)+1}),this.host.requestUpdate();let r=()=>{let l=this._drafts.get(t);l&&(l.writes>1?this._drafts.set(t,{...l,writes:l.writes-1}):this._drafts.delete(t),this.host.requestUpdate())};return this.send(t,n).finally(r)}};var gt=["ha-settings-row","ha-switch","ha-select","ha-checkbox","ha-expansion-panel"];function Be(s,t){let e=s.states||{},a=[];for(let n of Object.keys(e))n.startsWith("todo.")&&a.push(n,e[n]?.attributes?.friendly_name);a.push("|");for(let n of t)a.push(n,e[n]?.attributes?.friendly_name);a.push("|",se(s.language),$());for(let n of gt)a.push(T(n));return a}function W(){return T("ha-settings-row")&&T("ha-switch")}function E(s,t,e,a,n=""){let r=l=>ue(l,()=>a(l.target.checked));return W()?o`
      <ha-settings-row class="ha-setting-row${n?" "+n:""}">
        <span slot="heading">${s}</span>
        ${t?o`<span slot="description">${t}</span>`:d}
        <ha-switch .checked=${e} @change=${r}></ha-switch>
      </ha-settings-row>`:o`
    <label class="setting-row${n?" "+n:""}">
      <span>
        <span class="setting-label">${s}</span>
        ${t!==void 0?o`<span class="setting-desc">${t}</span>`:d}
      </span>
      <input type="checkbox" .checked=${e} @change=${r} />
    </label>`}function y(s,t,e){let[a,n]=Te(t);return o`<input type="number" min=${a} max=${n} .value=${w(String(e))}
    @change=${r=>s._onBoundedIntChange(r,t,a,n,e)} />`}function Fe(s,t){let e=s._settings.archive??{oneoff_days:14,delete_archived_oneoff_days:0};return o`
    <div class="settings-section" data-section="archive">
      <h3>${i("settings_archive",t)}</h3>
      <p class="section-desc">${i("settings_archive_desc",t)}</p>
      <label class="setting-row">
        <span class="setting-label">${i("settings_archive_oneoff_days",t)}</span>
        ${y(s,"archive_oneoff_days",e.oneoff_days)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_delete_archived_oneoff_days",t)}</span>
        ${y(s,"delete_archived_oneoff_days",e.delete_archived_oneoff_days)}
      </label>
    </div>
  `}function Me(s,t){let e=s._settings.budget,a=(n,r,l)=>{let c=n.target;s._updateSetting(r,parseFloat(c.value)||0).then(p=>{p||(c.value=String(l))})};return o`
    <div class="settings-section" data-section="budget">
      <h3>${i("settings_budget",t)}</h3>
      <label class="setting-row">
        <span class="setting-label">${i("settings_budget_monthly",t)}</span>
        <input type="number" min="0" step="0.01" .value=${w(String(e.monthly))}
          @change=${n=>a(n,"budget_monthly",e.monthly)} />
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_budget_yearly",t)}</span>
        <input type="number" min="0" step="0.01" .value=${w(String(e.yearly))}
          @change=${n=>a(n,"budget_yearly",e.yearly)} />
      </label>
      ${v({cls:"setting-row",checked:e.alerts_enabled,onChange:n=>s._updateSetting("budget_alerts_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_budget_alerts",t)}</span>`)}
      ${e.alerts_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_budget_threshold",t)}</span>
          ${y(s,"budget_alert_threshold",e.alert_threshold_pct)}
        </label>
      `:d}
    </div>
  `}function Ue(s,t){let e=s._settings.features,a=[{key:"adaptive",settingKey:"advanced_adaptive_visible",label:i("feat_adaptive",t),desc:i("feat_adaptive_desc",t)},{key:"seasonal",settingKey:"advanced_seasonal_visible",label:i("feat_seasonal",t),desc:i("feat_seasonal_desc",t)},{key:"environmental",settingKey:"advanced_environmental_visible",label:i("feat_environmental",t),desc:i("feat_environmental_desc",t)},{key:"budget",settingKey:"advanced_budget_visible",label:i("feat_budget",t),desc:i("feat_budget_desc",t)},{key:"groups",settingKey:"advanced_groups_visible",label:i("feat_groups",t),desc:i("feat_groups_desc",t)},{key:"checklists",settingKey:"advanced_checklists_visible",label:i("feat_checklists",t),desc:i("feat_checklists_desc",t)},{key:"schedule_time",settingKey:"advanced_schedule_time_visible",label:i("feat_schedule_time",t),desc:i("feat_schedule_time_desc",t)},{key:"completion_actions",settingKey:"advanced_completion_actions_visible",label:i("feat_completion_actions",t),desc:i("feat_completion_actions_desc_v2",t)},{key:"places",settingKey:"advanced_places_visible",label:i("feat_places",t),desc:i("feat_places_desc",t)}];return o`
    <div class="settings-section" data-section="settings" data-section-alt="groups">
      <h3>${i("settings_features",t)}</h3>
      <p class="section-desc">${i("settings_features_desc",t)}</p>
      ${a.map(n=>E(n.label,n.desc,e[n.key],r=>s._updateSetting(n.settingKey,r)))}
    </div>
  `}function Ve(s,t){let e=s._settings?.general?.battery_lifetimes;if(!e||!e.length)return d;let a=s._settings?.general?.battery_lifetime_months??{},n=s._drafted("battery_lifetime_months",a),r=h=>n===a?h.months:n[h.type]??h.default_months,l=h=>i("lifetime_source_"+h.source,t),c=i("settings_battery_lifetime_months",t),p=h=>h.learned_models.length?o`<div class="bl-learned">${i("settings_battery_lifetime_learned_models",t).replace("{list}",h.learned_models.map(x=>`${x.model} ${x.months} ${c} (${x.samples})`).join(" \xB7 "))}</div>`:d,u=(h,x,C)=>{let P=Number.parseInt(x.value,10);if(!Number.isFinite(P)||P<1||P>240){x.value=String(C);return}s._writeDrafted("battery_lifetime_months",a,dt=>({...dt,[h]:P}))},f=h=>{s._writeDrafted("battery_lifetime_months",a,x=>{let C={...x};return delete C[h],C})},z=e.filter(h=>h.in_fleet),D=e.filter(h=>!h.in_fleet),J=h=>o`
    <div class="bl-row ${h.source==="override"?"bl-override":""}">
      <span class="bl-type">${h.type}${h.in_fleet?o` <span class="bl-fleet">${i("settings_battery_lifetime_in_fleet",t)}</span>`:d}</span>
      <input class="bl-months" type="number" min="1" max="240" .value=${w(String(r(h)))}
        @change=${x=>u(h.type,x.target,r(h))} />
      <span class="bl-unit">${i("settings_battery_lifetime_months",t)}</span>
      <span class="bl-source">${l(h)}</span>
      ${h.source==="override"?o`<button type="button" class="bl-reset" @click=${()=>f(h.type)}>${i("settings_battery_lifetime_reset",t)}</button>`:d}
      ${p(h)}
    </div>`;return o`
    <h4 class="bl-title">${i("settings_battery_lifetimes",t)}</h4>
    <div class="setting-hint">${i("settings_battery_lifetimes_hint",t)}</div>
    <div class="bl-table">
      ${z.map(J)}
      ${D.length?o`${S({cls:"bl-more",header:o`${D.length} ×`},o`${D.map(J)}`)}`:d}
    </div>
  `}function Ge(s,t){let e=s._settings?.general?.battery_notes;if(!e||!e.devices)return d;let a=s._settings?.general?.battery_low_percent??20,n=e.default>a,r=i("bn_summary",t).replace("{name}","Battery Notes").replace("{pct}",String(e.default)).replace("{n}",String(e.devices)),l=(n?i("bn_above_floor",t).replace("{name}","Battery Notes"):i("bn_floor_decides",t)).replace("{floor}",String(a)),c=r.search(/[:：]/),p=c<0?r:r.slice(0,c),u=c<0?"":r.slice(c);return o`
    <div class="bn-note${n?" warn":""}">
      <ha-icon icon="${n?"mdi:alert-outline":"mdi:battery-heart-variant"}"></ha-icon>
      <span>
        <a class="bn-link" href="/config/integrations/integration/battery_notes">${p}</a>${u}
        ${e.overrides.length?o` · ${i("bn_overrides",t).replace("{n}",String(e.overrides.length+e.more))}
              ${e.overrides.map((f,z)=>o`${z?" \xB7 ":" "}${f.device_id?o`<a class="bn-link" href="/config/devices/device/${f.device_id}">${f.name}</a>`:f.name} (${f.threshold} %)`)}
              ${e.more?o` <span class="bn-more">${i("bn_more",t).replace("{n}",String(e.more))}</span>`:d}`:d}
        <span class="bn-sub">${l}</span>
      </span>
    </div>`}function We(s,t,e){let a=s._users;if(!a.length)return d;let n=s._drafted("todo_person_lists",e),r=N(s.hass,"").filter(c=>!U(s.hass,c));for(let c of Object.values(n))r.includes(c)||r.unshift(c);let l=(c,p)=>{s._writeDrafted("todo_person_lists",e,u=>{let f={...u};return p?f[c]=p:delete f[c],f})};return o`
      <div class="setting-row todo-person-lists">
        <span>
          <span class="setting-label">${i("settings_todo_person_lists",t)}</span>
          <span class="setting-desc">${i("settings_todo_person_lists_help",t)}</span>
        </span>
      </div>
      ${a.map(c=>o`
        <label class="setting-row sub-row todo-person-list" data-user=${c.id}>
          <span class="setting-label">${c.name}</span>
          ${b({value:n[c.id]??"",live:!0,onChange:p=>l(c.id,p.target.value)},o`
            <option value="" ?selected=${!n[c.id]}>${i("settings_todo_person_none",t)}</option>
            ${r.map(p=>o`<option value=${p} ?selected=${n[c.id]===p}>${M(s.hass,p)}</option>`)}
          `)}
        </label>`)}
  `}function Qe(s,t,e){let a=s._drafted("mirror_todo_default_entities",e),n=N(s.hass,"").filter(c=>!U(s.hass,c));for(let c of[...a].reverse())n.includes(c)||n.unshift(c);let r=a.length>=Ce,l=(c,p)=>{s._writeDrafted("mirror_todo_default_entities",e,u=>p?[...u,c]:u.filter(f=>f!==c))};return o`
      <div class="setting-row mirror-todo-default">
        <span>
          <span class="setting-label">${i("settings_mirror_todo_default",t)}</span>
          <span class="setting-desc">${i("settings_mirror_todo_default_help",t)}</span>
        </span>
      </div>
      ${n.length?n.map(c=>o`
          ${v({cls:"setting-row mirror-todo-default-list",value:c,checked:a.includes(c),disabled:r&&!a.includes(c),onChange:p=>l(c,p.target.checked),boxAfter:!0},o`<span class="setting-label">${M(s.hass,c)}</span>`)}`):o`<div class="setting-row hint">${i("settings_mirror_todo_default_none",t)}</div>`}
  `}function N(s,t){let e=Object.keys(s?.states||{}).filter(a=>a.startsWith("todo.")).sort();return t&&!e.includes(t)&&e.unshift(t),e}var mt=["EUR","USD","GBP","JPY","CHF","CAD","AUD","NZD","CNY","INR","BRL","CZK","PLN","RUB","SEK","NOK","DKK","UAH","ZAR"],ut=(([s,t])=>Array.from({length:t-s+1},(e,a)=>s+a))(Ee.currency_decimals);function Ke(s,t){let e=s._settings.general,a=He(e.row_action_style),n=e.notify_targets??[],r=s._settings.budget;return o`
    <div class="settings-section">
      <h3>${i("settings_general",t)}</h3>
      <label class="setting-row">
        <span class="setting-label">${i("settings_default_warning",t)}</span>
        <!-- No live() on the typed number inputs below (bug audit
             2026-09-12, #176 class): a hass re-render must not reset a
             half-typed value; rejects snap back via _onBoundedIntChange. -->
        <!-- 0 = no warning window (due soon only on the due date) — #145. -->
        ${y(s,"default_warning_days",e.default_warning_days)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_consumable_threshold",t)}</span>
        ${y(s,"default_consumable_threshold",e.default_consumable_threshold??10)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_battery_low_percent",t)}</span>
        ${y(s,"battery_low_percent",e.battery_low_percent??20)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_battery_recovered_percent",t)}</span>
        ${y(s,"battery_recovered_percent",e.battery_recovered_percent??50)}
      </label>
      <div class="setting-hint">${i("settings_battery_recovered_percent_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_battery_low_delay",t)}</span>
        ${y(s,"battery_low_delay_minutes",e.battery_low_delay_minutes??0)}
      </label>
      <div class="setting-hint">${i("settings_battery_low_delay_hint",t)}</div>
      ${v({cls:"setting-row",inputCls:"auto-record-recovery",checked:e.battery_auto_record_recovery===!0,onChange:l=>s._updateSetting("battery_auto_record_recovery",l.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_battery_auto_record",t)}</span>`)}
      <div class="setting-hint">${i("settings_battery_auto_record_hint",t)}</div>
      ${Ge(s,t)}
      ${Ve(s,t)}
      <div class="setting-hint">${i("settings_thresholds_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_part_search_url",t)}</span>
        <!-- D#182: no live() — same typed-input rule as the numbers above; the
             placeholder shows the automatic template (country, then language). -->
        <input type="url" class="part-search-url" .value=${e.part_search_url_template??""}
          placeholder=${e.part_search_url_default??""}
          @change=${l=>s._updateSetting("part_search_url_template",l.target.value.trim())} />
      </label>
      <div class="setting-hint">${i("settings_part_search_url_hint",t)}</div>
      <label class="setting-row wide-choice">
        <span class="setting-label">${i("settings_row_actions",t)}</span>
        ${b({value:a,live:!0,onChange:l=>s._updateSetting("row_action_style",l.target.value)},o`
          ${qe.map(l=>o`
            <option value=${l} ?selected=${a===l}>${i(`row_actions_${l}`,t)}</option>`)}
        `)}
      </label>
      ${v({cls:"setting-row",inputCls:"refs-in-lists",checked:e.ref_numbers_in_lists===!0,onChange:l=>s._updateSetting("ref_numbers_in_lists",l.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_ref_numbers_in_lists",t)}</span>`)}
      <div class="setting-hint">${i("settings_ref_numbers_in_lists_hint",t)}</div>
      ${s.hass?.user?.is_admin?o`<div class="setting-row">
            <span class="setting-label">${i("settings_compact_refs",t)}</span>
            <button class="btn compact-refs" ?disabled=${s._compacting} @click=${()=>s._compactReferenceNumbers()}>
              <ha-icon icon="mdi:sort-numeric-ascending"></ha-icon> ${i("settings_compact_refs",t)}
            </button>
          </div>
          <div class="setting-hint">${i("settings_compact_refs_hint",t)}</div>`:d}
      <label class="setting-row">
        <span class="setting-label">${i("settings_currency",t)}</span>
        ${b({value:r.currency,live:!0,onChange:l=>s._updateSetting("budget_currency",l.target.value)},o`
          ${mt.map(l=>o`<option value=${l} ?selected=${r.currency===l}>${l}</option>`)}
        `)}
      </label>
      <label class="setting-row">
        <span class="setting-label">${i("settings_currency_decimals",t)}</span>
        ${b({cls:"currency-decimals",value:String(r.currency_decimals??0),live:!0,onChange:l=>s._updateSetting("currency_decimals",Number(l.target.value))},o`
          ${ut.map(l=>o`<option value=${String(l)} ?selected=${(r.currency_decimals??0)===l}>${l}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${i("settings_currency_decimals_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_parts_cost_mode",t)}</span>
        ${b({cls:"parts-cost-mode",value:r.parts_cost_mode==="use"?"use":"purchase",live:!0,onChange:l=>s._updateSetting("parts_cost_mode",l.target.value)},o`
          <option value="purchase" ?selected=${r.parts_cost_mode!=="use"}>${i("settings_parts_cost_purchase",t)}</option>
          <option value="use" ?selected=${r.parts_cost_mode==="use"}>${i("settings_parts_cost_use",t)}</option>
        `)}
      </label>
      <div class="setting-hint">${i("settings_parts_cost_mode_hint",t)}</div>
      ${v({cls:"setting-row",checked:e.panel_enabled,onChange:l=>s._updateSetting("panel_enabled",l.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_panel_enabled",t)}</span>`)}
      ${e.panel_enabled?o`
        <label class="setting-row">
          <span class="setting-label">${i("settings_panel_title",t)}</span>
          <input type="text" .value=${e.panel_title??""}
            placeholder=${e.panel_title_default||"Maintenance"}
            maxlength="50"
            @change=${l=>s._updateSetting("panel_title",l.target.value.trim())} />
        </label>
      `:""}
      ${v({cls:"setting-row",checked:e.install_assist_sentences??!1,onChange:l=>s._updateSetting("install_assist_sentences",l.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_install_assist_sentences",t)}</span>`)}
      <div class="setting-hint">${i("settings_install_assist_sentences_hint",t)}</div>
      ${v({cls:"setting-row",checked:e.notifications_enabled,onChange:l=>s._updateSetting("notifications_enabled",l.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_notifications",t)}</span>`)}
      ${e.notifications_enabled?o`
        <label class="setting-row">
          <span class="setting-label">${i("settings_notify_service",t)}</span>
          <input type="text" list="ms-notify-services" .value=${e.notify_service}
            @change=${l=>s._updateSetting("notify_service",l.target.value.trim())} />
          <datalist id="ms-notify-services">
            ${n.map(l=>o`<option value=${l}></option>`)}
          </datalist>
        </label>
        <div class="setting-row">
          <span class="setting-label">${i("test_notification",t)}</span>
          <button class="ha-button secondary"
            ?disabled=${!e.notify_service&&!s._settings?.notifications?.event_only||s._testingNotification}
            @click=${()=>s._sendTestNotification()}>
            ${s._testingNotification?i("testing",t):i("send_test",t)}
          </button>
        </div>
        ${s._personTargets.length?o`
          <div class="notify-per-person">
            <span class="setting-label">${i("notify_per_person",t)}</span>
            ${s._personTargets.map(l=>o`
              <div class="notify-person-row">
                <span class="notify-person-name">${l.name}</span>
                <span class="notify-person-target ${l.services.length?"":"muted"}">
                  ${l.services.length?l.services.join(", "):i("notify_no_own_device",t)}
                </span>
                <button class="ha-button secondary"
                  ?disabled=${!l.services.length||s._testingUser===l.user_id}
                  @click=${()=>s._sendTestNotification(l.user_id)}>
                  ${s._testingUser===l.user_id?i("testing",t):i("send_test",t)}
                </button>
              </div>
            `)}
          </div>
        `:d}
      `:d}

      <label class="setting-row">
        <span class="setting-label" title=${i("settings_shopping_list_help",t)}>${i("settings_shopping_list",t)}</span>
        ${b({value:e.shopping_list_entity||"",live:!0,onChange:l=>s._updateSetting("shopping_list_entity",l.target.value)},o`
          <option value="" ?selected=${!e.shopping_list_entity}>${i("shopping_list_none",t)}</option>
          ${N(s.hass,e.shopping_list_entity||"").map(l=>o`
            <option value=${l} ?selected=${e.shopping_list_entity===l}>${l}</option>
          `)}
        `)}
      </label>
      ${Qe(s,t,e.mirror_todo_default_entities??[])}
      ${We(s,t,e.todo_person_lists??{})}
    </div>
  `}function Ye(s,t){let e=s._homeProfile,a=s._settings.home_type||"auto",n=e?.climate,r=n&&n.koppen?i("home_climate_value",t).replace("{koppen}",n.koppen).replace("{cold}",String(n.coldest_c??"\u2013")).replace("{warm}",String(n.warmest_c??"\u2013")):i("home_climate_unknown",t),l=Oe(e?.country,t);return o`
    <div class="settings-section" data-section="home_profile">
      <h3>${i("home_profile_title",t)}</h3>
      <p class="section-desc">${i("home_profile_hint",t)}</p>
      <label class="setting-row">
        <span class="setting-label">${i("home_type_label",t)}</span>
        ${b({cls:"home-type",value:a,live:!0,onChange:c=>{s._setHomeType(c.target.value)}},o`
          <option value="auto" ?selected=${a==="auto"}>
            ${i("home_type_auto",t).replace("{detected}",je(e?.dwelling_detected??"unknown",t))}
          </option>
          <option value="house" ?selected=${a==="house"}>${i("home_dwelling_house",t)}</option>
          <option value="apartment" ?selected=${a==="apartment"}>${i("home_dwelling_apartment",t)}</option>
        `)}
      </label>
      ${e&&e.dwelling_reasons.length?o`<div class="setting-hint home-detected">
            ${i("home_detected_from",t).replace("{reasons}",Ne(e.dwelling_reasons,t))}
          </div>`:d}
      <div class="setting-row home-climate">
        <span class="setting-label">${i("home_climate_label",t)}</span>
        <span class="home-climate-value">${l?`${l} \xB7 `:""}${r}</span>
      </div>
      ${e?.regions?.length?vt(s,e,t):d}
      ${e?.hemisphere==="south"?o`<div class="setting-hint">${i("home_hemisphere_south",t)}</div>`:d}
      ${e&&e.traits.length?o`<div class="home-traits">
            ${e.traits.map(c=>o`<span class="home-trait">${i(`home_trait_${c}`,t)}</span>`)}
          </div>`:d}
    </div>
  `}function vt(s,t,e){let a=t.regions||[],n=s._settings.home_region||"auto",r=a.some(c=>c.code===n)?n:"auto",l=t.region_detected_name||i("home_region_none",e);return o`
    <label class="setting-row">
      <span class="setting-label">${i("home_region_label",e)}</span>
      ${b({cls:"home-region",value:r,live:!0,onChange:c=>{s._setHomeRegion(c.target.value)}},o`
        <option value="auto" ?selected=${r==="auto"}>${i("home_type_auto",e).replace("{detected}",l)}</option>
        ${a.map(c=>o`<option value=${c.code} ?selected=${r===c.code}>${c.name}</option>`)}
      `)}
    </label>
    <div class="setting-hint">${i("home_region_hint",e)}</div>
  `}var ht={exists:"settings_import_skipped_exists",invalid:"settings_import_skipped_invalid",error:"settings_import_skipped_error"};function Je(s,t){return o`
    <div class="settings-section">
      <h3>${i("settings_import_export",t)}</h3>
      <div class="settings-actions">
        ${v({cls:"export-history-toggle",checked:s._includeHistory,onChange:e=>{s._includeHistory=e.target.checked}},o`${i("settings_include_history",t)}`)}
      </div>
      <div class="settings-actions">
        ${s._exportObjectsLoaded?o`
            ${S({cls:"qr-filter-panel",header:i("settings_export_selection",t)},o`
              <div class="qr-object-list">
                ${s._exportObjects.length===0?o`<div class="hint">${i("no_objects",t)}</div>`:s._exportObjects.map(e=>o`
                    ${v({cls:"qr-object-row",checked:s._exportSelectedEntries.size===0||s._exportSelectedEntries.has(e.entry_id),onChange:a=>s._toggleExportObject(e.entry_id,a.target.checked)},o`<span>${e.name}</span>
                      <span class="qr-task-count">${e.task_count}</span>`)}
                  `)}
              </div>
            `)}
          `:o`<button @click=${()=>s._loadExportObjects()}>${i("settings_export_selection",t)}</button>`}
      </div>
      <div class="settings-actions">
        <button @click=${()=>s._exportJson()}>${i("settings_export_json",t)}</button>
        <button @click=${()=>s._exportYaml()}>${i("settings_export_yaml",t)}</button>
        <button @click=${()=>s._exportCsv()}>${i("settings_export_csv",t)}</button>
        <button @click=${()=>s._exportSettings()}>${i("settings_export_settings",t)}</button>
      </div>
      <div class="settings-actions history-csv-block">
        <ms-date-field class="history-csv-date history-csv-from" kind="date" clearable .hass=${s.hass} .lang=${t}
          .label=${i("settings_export_history_from",t)} .value=${s._historyCsvFrom}
          @value-changed=${e=>{s._historyCsvFrom=e.detail.value||""}}></ms-date-field>
        <ms-date-field class="history-csv-date history-csv-to" kind="date" clearable .hass=${s.hass} .lang=${t}
          .label=${i("settings_export_history_to",t)} .value=${s._historyCsvTo}
          @value-changed=${e=>{s._historyCsvTo=e.detail.value||""}}></ms-date-field>
        <button class="history-csv-btn" @click=${()=>s._exportHistoryCsv()}>${i("settings_export_history_csv",t)}</button>
      </div>
      <div class="settings-actions docs-archive-block">
        <h4>${i("settings_docs_archive",t)}</h4>
        <p class="section-desc">${i("settings_docs_archive_hint",t)}</p>
        <div class="settings-actions">
          <button ?disabled=${s._docArchiveLoading} @click=${()=>s._exportDocsArchive()}>
            ${i("settings_docs_export_btn",t)}
          </button>
          <button ?disabled=${s._docArchiveLoading} @click=${()=>s._triggerDocsArchiveImport()}>
            ${s._docArchiveLoading?"\u2026":i("settings_docs_import_btn",t)}
          </button>
          <input class="docs-archive-file" type="file" accept=".zip" hidden
            @change=${e=>s._importDocsArchive(e)} />
        </div>
      </div>
      <div class="import-section">
        <textarea class="import-area" .value=${s._importCsv}
          placeholder=${i("settings_import_placeholder",t)}
          @input=${e=>{s._importCsv=e.target.value,s._importChecked&&s._clearImportResult()}}
        ></textarea>
        <div class="settings-actions">
          <button class="import-check-btn" ?disabled=${!s._importCsv.trim()||s._importLoading}
            @click=${()=>s._sendImport(!0)}>
            ${s._importLoading?"\u2026":i("settings_import_check_btn",t)}
          </button>
          <button class="import-btn" ?disabled=${!s._importCsv.trim()||s._importLoading}
            @click=${()=>s._importCsvAction()}>
            ${s._importLoading?"\u2026":i("settings_import_btn",t)}
          </button>
        </div>
        ${s._importChecked?o`<div class="import-notice import-checked" role="status">
              ${i("settings_import_check_result",t).replace("{count}",String(s._importChecked.count))}
              ${s._importChecked.settings?o` ${i("settings_import_check_settings",t)}`:d}
            </div>`:d}
        ${s._importSkipped.map(e=>o`
          <div class="import-notice import-skipped" data-kind=${e.kind}>
            ${i(ht[e.kind],t).replace("{names}",e.names.join(", ")+(e.more?`, \u2026 (+${e.more})`:""))}
          </div>`)}
        ${s._importWarnings.length?o`<div class="import-notice import-warnings">
              ${i(s._importChecked?"settings_import_check_warnings":"settings_import_warnings",t)}
              <ul>
                ${s._importWarnings.slice(0,H).map(e=>e.warnings.map(a=>o`
                  <li><strong>${e.name}</strong>: ${a}</li>`))}
                ${s._importWarnings.length>H?o`<li>… (+${s._importWarnings.length-H})</li>`:d}
              </ul>
            </div>`:d}
        ${s._importUnmatched.length?o`<div class="import-notice import-unmatched">
              ${i(s._importChecked?"settings_import_check_unmatched_users":"settings_import_unmatched_users",t).replace("{names}",s._importUnmatched.join(", "))}
            </div>`:d}
      </div>
    </div>
  `}var Q="auto",K=[["en","English"],["cs","\u010Ce\u0161tina"],["da","Dansk"],["de","Deutsch"],["es","Espa\xF1ol"],["fi","Suomi"],["fr","Fran\xE7ais"],["hi","\u0939\u093F\u0928\u094D\u0926\u0940"],["hu","Magyar"],["it","Italiano"],["ja","\u65E5\u672C\u8A9E"],["ko","\uD55C\uAD6D\uC5B4"],["nb","Norsk bokm\xE5l"],["nl","Nederlands"],["pl","Polski"],["pt","Portugu\xEAs"],["pt-br","Portugu\xEAs (Brasil)"],["ru","\u0420\u0443\u0441\u0441\u043A\u0438\u0439"],["sk","Sloven\u010Dina"],["sl","Sloven\u0161\u010Dina"],["sv","Svenska"],["tr","T\xFCrk\xE7e"],["uk","\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430"],["zh","\u7B80\u4F53\u4E2D\u6587"],["zh-hant","\u7E41\u9AD4\u4E2D\u6587"]];function Xe(s){return K.find(([t])=>t===s)?.[1]??s}function ft(s){return!!s.completed&&s.completed!=="off"}function bt(s){return s.completed_people==="others"||s.completed_people==="everyone"?s.completed_people:"household"}function yt(s,t,e){let a=!!t.quiet_hours_weekend_enabled,n=t.quiet_hours_weekend_days??[5,6],r=s._drafted("quiet_hours_weekend_days",n);return o`
    ${v({cls:"setting-row sub-row quiet-weekend-toggle",checked:a,onChange:l=>s._updateSetting("quiet_hours_weekend_enabled",l.target.checked),boxAfter:!0},o`<span class="setting-desc">${i("settings_quiet_weekend",e)}</span>`)}
    ${a?o`
      <div class="setting-row sub-row quiet-weekend-row quiet-weekend">
        ${Pe({lang:e,selected:r,label:i("settings_quiet_weekend_days",e),cls:"quiet-weekend-days",onToggle:l=>s._writeDrafted("quiet_hours_weekend_days",n,c=>Ie(c,l))})}
      </div>
      <div class="setting-row sub-row quiet-weekend-row">
        <span class="setting-desc">${i("settings_quiet_start",e)}</span>
        <ms-date-field kind="time" required .hass=${s.hass} .lang=${e} class="quiet-weekend-start"
          .value=${t.quiet_hours_weekend_start??"23:00"}
          @value-changed=${l=>{let c=l.detail.value;c&&s._updateSetting("quiet_hours_weekend_start",c)}}
        ></ms-date-field>
      </div>
      <div class="setting-row sub-row quiet-weekend-row">
        <span class="setting-desc">${i("settings_quiet_end",e)}</span>
        <ms-date-field kind="time" required .hass=${s.hass} .lang=${e} class="quiet-weekend-end"
          .value=${t.quiet_hours_weekend_end??"10:00"}
          @value-changed=${l=>{let c=l.detail.value;c&&s._updateSetting("quiet_hours_weekend_end",c)}}
        ></ms-date-field>
      </div>
      <div class="setting-hint sub-hint quiet-weekend-hint">${i("settings_quiet_weekend_hint",e)}</div>
    `:d}`}function Ze(s,t){let e=s._settings.notifications,a=s._settings.actions;return o`
    <div class="settings-section">
      <h3>${i("settings_notifications",t)}</h3>

      ${v({cls:"setting-row",checked:e.due_soon_enabled,onChange:n=>s._updateSetting("notify_due_soon_enabled",n.target.checked),boxAfter:!0},o`<span>
          <span class="setting-label">${i("settings_notify_due_soon",t)}</span>
        </span>`)}
      ${e.due_soon_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_interval_hours",t)}</span>
          ${y(s,"notify_due_soon_interval_hours",e.due_soon_interval_hours)}
        </label>
      `:d}

      ${v({cls:"setting-row",checked:e.overdue_enabled,onChange:n=>s._updateSetting("notify_overdue_enabled",n.target.checked),boxAfter:!0},o`<span>
          <span class="setting-label">${i("settings_notify_overdue",t)}</span>
        </span>`)}
      ${e.overdue_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_interval_hours",t)}</span>
          ${y(s,"notify_overdue_interval_hours",e.overdue_interval_hours)}
        </label>
      `:d}

      ${v({cls:"setting-row",checked:e.triggered_enabled,onChange:n=>s._updateSetting("notify_triggered_enabled",n.target.checked),boxAfter:!0},o`<span>
          <span class="setting-label">${i("settings_notify_triggered",t)}</span>
        </span>`)}
      ${e.triggered_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_interval_hours",t)}</span>
          ${y(s,"notify_triggered_interval_hours",e.triggered_interval_hours)}
        </label>
      `:d}

      ${v({cls:"setting-row",checked:e.quiet_hours_enabled,onChange:n=>s._updateSetting("quiet_hours_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_quiet_hours",t)}</span>`)}
      ${e.quiet_hours_enabled?o`
        <div class="setting-row sub-row">
          <span class="setting-desc">${i("settings_quiet_start",t)}</span>
          <ms-date-field
            kind="time"
            required
            .hass=${s.hass}
            .lang=${t}
            .value=${e.quiet_hours_start}
            @value-changed=${n=>{let r=n.detail.value;r&&s._updateSetting("quiet_hours_start",r)}}
          ></ms-date-field>
        </div>
        <div class="setting-row sub-row">
          <span class="setting-desc">${i("settings_quiet_end",t)}</span>
          <ms-date-field
            kind="time"
            required
            .hass=${s.hass}
            .lang=${t}
            .value=${e.quiet_hours_end}
            @value-changed=${n=>{let r=n.detail.value;r&&s._updateSetting("quiet_hours_end",r)}}
          ></ms-date-field>
        </div>
        ${yt(s,e,t)}
      `:d}

      <label class="setting-row">
        <span class="setting-label">${i("settings_max_per_day",t)}</span>
        ${y(s,"max_notifications_per_day",e.max_per_day)}
      </label>
      <!-- Every Snooze uses it — the task menu, a card, voice, the phone's
           button — so it is not tied to the Snooze action button (D#193:
           it only showed while that button was on). -->
      <label class="setting-row snooze-duration">
        <span class="setting-label">${i("settings_snooze_hours",t)}</span>
        ${y(s,"snooze_duration_hours",a.snooze_duration_hours)}
      </label>
      <div class="setting-hint">${i("settings_snooze_hours_hint",t)}</div>

      ${v({cls:"setting-row",checked:e.bundling_enabled,onChange:n=>s._updateSetting("notification_bundling_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_bundling",t)}</span>`)}
      ${e.bundling_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_bundle_threshold",t)}</span>
          ${y(s,"notification_bundle_threshold",e.bundle_threshold)}
        </label>
      `:d}
      ${v({cls:"setting-row",checked:!!e.walk_enabled,onChange:n=>s._updateSetting("notification_walk_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_walk",t)}</span>`)}
      <div class="setting-hint">${i("settings_walk_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_reminder_leads",t)}</span>
        <input type="text" placeholder="14, 3, 0"
          .value=${(e.reminder_lead_days||[]).join(", ")}
          @change=${n=>{let r=n.target.value.split(",").map(l=>parseInt(l.trim(),10)).filter(l=>Number.isInteger(l)&&l>=0&&l<=365);s._updateSetting("reminder_lead_days",[...new Set(r)])}} />
      </label>
      <div class="setting-hint">${i("settings_reminder_leads_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_notify_scope",t)}</span>
        ${b({value:e.scope_view_id||"",live:!0,onChange:n=>s._updateSetting("notify_scope_view_id",n.target.value)},o`
          <option value="" ?selected=${!e.scope_view_id}>${i("settings_notify_scope_all",t)}</option>
          ${s._savedViews.map(n=>o`<option value=${n.id} ?selected=${e.scope_view_id===n.id}>${n.name}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${i("settings_notify_scope_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_notify_completed",t)}</span>
        ${b({cls:"notify-completed",value:e.completed||"off",live:!0,onChange:n=>s._updateSetting("notify_completed",n.target.value)},o`
          <option value="off">${i("notify_completed_off",t)}</option>
          <option value="automatic">${i("notify_completed_automatic",t)}</option>
          <option value="all">${i("notify_completed_all",t)}</option>
        `)}
      </label>
      <div class="setting-hint">${i("settings_notify_completed_hint",t)}</div>
      ${ft(e)?o`
        <label class="setting-row sub-row wide-choice">
          <span class="setting-desc">${i("settings_notify_completed_people",t)}</span>
          ${b({cls:"notify-completed-people",value:bt(e),live:!0,onChange:n=>s._updateSetting("notify_completed_people",n.target.value)},o`
            <option value="household">${i("notify_completed_people_household",t)}</option>
            <option value="others">${i("notify_completed_people_others",t)}</option>
            <option value="everyone">${i("notify_completed_people_everyone",t)}</option>
          `)}
        </label>
        <div class="setting-hint">${i("settings_notify_completed_people_hint",t)}</div>
      `:d}
      <label class="setting-row">
        <span class="setting-label">${i("settings_title_style",t)}</span>
        ${b({cls:"notify-title-style",value:e.title_style||"default",live:!0,onChange:n=>s._updateSetting("notification_title_style",n.target.value)},o`
          <option value="default">${i("title_style_default",t)}</option>
          <option value="object_name">${i("title_style_object_name",t)}</option>
          <option value="task_name">${i("title_style_task_name",t)}</option>
        `)}
      </label>
      <div class="setting-hint">${i("settings_title_style_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_title_prefix",t)}</span>
        <!-- D#248: the home's name (Settings → System → General) as a suggestion. -->
        <input class="notify-title-prefix" type="text" list="ms-title-prefix" maxlength="40" .value=${e.title_prefix??""}
          @change=${n=>s._updateSetting("notification_title_prefix",n.target.value.trim())} />
        <datalist id="ms-title-prefix">
          ${s.hass?.config?.location_name?o`<option value=${s.hass.config.location_name}></option>`:d}
        </datalist>
      </label>
      <div class="setting-hint">${i("settings_title_prefix_hint",t)}</div>
      <label class="setting-row">
        <span class="setting-label">${i("settings_notification_language",t)}</span>
        ${b({cls:"notify-language",value:e.language||Q,live:!0,onChange:n=>s._updateSetting("notification_language",n.target.value)},o`
          <option value=${Q}>${i("notification_language_auto",t).replace("{language}",Xe(ee(s.hass?.config?.language??void 0)))}</option>
          ${K.map(([n,r])=>o`<option value=${n}>${r}</option>`)}
        `)}
      </label>
      <div class="setting-hint">${i("settings_notification_language_hint",t)}</div>

      <div class="notify-rule">
      <h4 style="margin: 16px 0 8px; font-size: 14px;">${i("settings_notify_rule",t)}</h4>
      <div class="setting-hint">${i("settings_notify_rule_hint",t)}</div>
      ${v({cls:"setting-row",checked:!!e.event_only,onChange:n=>s._updateSetting("notify_event_only",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_notify_event_only",t)}</span>`)}
      <div class="setting-hint">${i("settings_notify_event_only_hint",t)}</div>
      <label class="setting-row setting-row-block">
        <span class="setting-label">${i("settings_notify_extra_data",t)}</span>
        <!-- No live(): the view re-renders on every hass update and live()
             would snap the DOM back to the stored value mid-typing (#176). -->
        <textarea class="import-area notify-extra" .value=${e.extra_data||""} maxlength="2000" spellcheck="false"
          placeholder=${'{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}'}
          @change=${n=>s._updateSetting("notify_extra_data",n.target.value)}
        ></textarea>
      </label>
      <div class="setting-hint">${i("settings_notify_extra_data_hint",t)}</div>
      </div>

      <h4 style="margin: 16px 0 8px; font-size: 14px;">${i("settings_actions",t)}</h4>
      ${v({cls:"setting-row",checked:a.complete_enabled,onChange:n=>s._updateSetting("action_complete_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_action_complete",t)}</span>`)}
      ${v({cls:"setting-row",checked:a.skip_enabled,onChange:n=>s._updateSetting("action_skip_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_action_skip",t)}</span>`)}
      ${v({cls:"setting-row",checked:a.snooze_enabled,onChange:n=>s._updateSetting("action_snooze_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_action_snooze",t)}</span>`)}
      ${v({cls:"setting-row",checked:a.weekly_digest_enabled,onChange:n=>s._updateSetting("weekly_digest_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_weekly_digest",t)}</span>`)}
      <div class="setting-hint">${i("settings_weekly_digest_hint",t)}</div>
      ${v({cls:"setting-row",checked:a.warranty_reminder_enabled,onChange:n=>s._updateSetting("warranty_reminder_enabled",n.target.checked),boxAfter:!0},o`<span class="setting-label">${i("settings_warranty_reminder",t)}</span>`)}
      ${a.warranty_reminder_enabled?o`
        <label class="setting-row sub-row">
          <span class="setting-desc">${i("settings_warranty_reminder_days",t)}</span>
          ${y(s,"warranty_reminder_days",a.warranty_reminder_days)}
        </label>
      `:d}
      <div class="setting-hint">${i("settings_warranty_reminder_hint",t)}</div>
    </div>
  `}function Le(s,t){let e=j(s._drafted("objects_table_columns",s._settings.objects_table_columns));return o`
    <div class="settings-section" data-section="objects_table_columns">
      <h3>${i("objects_table_columns_label",t)}</h3>
      <p class="section-desc">${i("objects_table_columns_hint",t)}</p>
      ${I.map(a=>o`
        ${v({cls:"setting-row",checked:e.includes(a.key),disabled:!!a.required,onChange:n=>s._toggleColumn(a.key,n.target.checked),boxAfter:!0},o`<span class="setting-label">${i(a.labelKey,t)}</span>`)}
      `)}
    </div>
  `}function et(s,t){let e=s._settings.admin_panel_user_ids||[],a=new Set(s._drafted("admin_panel_user_ids",e)),n=s._users.filter(c=>!c.is_admin),r=s._settings.operator_write_enabled??!1,l=(c,p)=>{s._writeDrafted("admin_panel_user_ids",e,u=>{let f=new Set(u);return p?f.add(c):f.delete(c),[...f]})};return o`
    <div class="settings-section">
      <h3>${i("settings_panel_access",t)} ${r&&a.size>0?o`<span class="section-badge">${a.size}</span>`:d}</h3>
      <p class="section-desc">${i("settings_panel_access_desc",t)}</p>
      ${E(i("settings_operator_write",t),i("settings_operator_write_desc",t),r,c=>s._updateSetting("operator_write_enabled",c))}
      ${r?n.length===0?o`<div class="setting-row hint">${i("no_non_admin_users",t)}</div>`:n.map(c=>o`
            ${E(c.name||c.id.slice(0,8),c.is_owner?i("owner_label",t):"",a.has(c.id),p=>l(c.id,p))}
          `):d}
    </div>
  `}function tt(s,t){let e=s._settings.shared_device_user_ids||[],a=new Set(s._drafted("shared_device_user_ids",e)),n=(r,l)=>{s._writeDrafted("shared_device_user_ids",e,c=>{let p=new Set(c);return l?p.add(r):p.delete(r),[...p]})};return o`
    <div class="settings-section shared-devices">
      <h3>${i("settings_shared_devices",t)} ${a.size>0?o`<span class="section-badge">${a.size}</span>`:d}</h3>
      <p class="section-desc">${i("settings_shared_devices_desc",t)}</p>
      ${s._users.map(r=>o`
        ${E(r.name||r.id.slice(0,8),void 0,a.has(r.id),l=>n(r.id,l))}
      `)}
    </div>
  `}function st(s,t){if(!s._users.length)return d;let e=s._drafted("member_display",s._settings?.member_display||{});return o`
    <div class="settings-section member-avatars" data-section="member_avatars">
      <h3>${i("member_avatars",t)}</h3>
      <p class="section-desc">${i("member_avatars_hint",t)}</p>
      <div class="member-list">
      ${s._users.map(a=>{let n=ye(a),r=e[a.id]||{},l=r.color??n.color;return o`
          <div class="member-avatar-row">
            ${we(n)}
            <span class="member-avatar-name">${a.name}</span>
            <input class="member-initials" type="text" maxlength="3" autocomplete="off"
              aria-label="${i("member_initials",t)}"
              placeholder="${n.initials}"
              .value=${w(r.initials??"")}
              @change=${c=>s._setMemberAvatar(a.id,{initials:c.target.value})} />
            <span class="member-palette" role="radiogroup" aria-label="${i("member_color",t)}">
              ${be.map(c=>o`
                <button type="button" class="member-swatch${l===c?" selected":""}"
                  style="--person-color: ${c}" title=${c} aria-label=${c}
                  @click=${()=>s._setMemberAvatar(a.id,{color:c})}></button>`)}
            </span>
            ${r.initials||r.color?o`<button class="ha-button secondary member-reset" @click=${()=>s._setMemberAvatar(a.id,null)}>${i("member_avatar_reset",t)}</button>`:d}
          </div>`})}
      </div>
    </div>`}var A=class extends ae{constructor(t){if(super(t),this.it=d,t.type!==ie.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(t){if(t===d||t==null)return this._t=void 0,this.it=t;if(t===Z)return t;if(typeof t!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(t===this.it)return this._t;this.it=t;let e=[t];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};A.directiveName="unsafeHTML",A.resultType=1;var it=ne(A);function wt(s){return s._qrSelectedEntries.size===0?s._qrObjects:s._qrObjects.filter(t=>s._qrSelectedEntries.has(t.entry_id))}function nt(s,t){let e=wt(s),a=e.reduce((p,u)=>p+u.task_count,0),n=e.reduce((p,u)=>p+u.quick_count,0),r=[...s._qrActions].reduce((p,u)=>p+(u==="quick_complete"?n:a),0),l=s._qrActions.size,c=r>200;return o`
    <div class="settings-section qr-print-section">
      <h3>${i("qr_print_title",t)}</h3>
      <p class="section-desc">${i("qr_print_desc",t)}</p>

      ${s._qrObjectsLoaded?o`
          ${S({cls:"qr-filter-panel",open:!0,header:i("qr_print_filter",t)},o`

            <div class="qr-filter-group">
              <div class="qr-filter-label">${i("qr_print_objects",t)}</div>
              <div class="qr-object-list">
                ${s._qrObjects.length===0?o`<div class="hint">${i("no_objects",t)}</div>`:s._qrObjects.map(p=>o`
                    ${v({cls:"qr-object-row",checked:s._qrSelectedEntries.size===0||s._qrSelectedEntries.has(p.entry_id),onChange:u=>s._toggleQrObject(p.entry_id,u.target.checked)},o`<span>${p.name}</span>
                      <span class="qr-task-count">${p.task_count}</span>`)}
                  `)}
              </div>
            </div>

            <div class="qr-filter-group">
              <div class="qr-filter-label">${i("qr_print_actions",t)}</div>
              <div class="qr-action-chips">
                ${["view","complete","skip","quick_complete"].map(p=>{let u=p==="quick_complete"&&n===0;return o`
                  <label class="qr-action-chip ${s._qrActions.has(p)&&!u?"active":""} ${u?"disabled":""}"
                    title=${u?i("qr_print_quick_off",t):d}>
                    <input type="checkbox"
                      .checked=${s._qrActions.has(p)&&!u}
                      .disabled=${u}
                      @change=${f=>s._toggleQrAction(p,f.target.checked)} />
                    ${i("qr_action_"+p,t)}${p==="quick_complete"&&n>0?` (${n})`:""}
                  </label>
                `})}
              </div>
              ${n===0?o`<div class="hint qr-quick-hint">${i("qr_print_quick_off",t)}</div>`:d}
            </div>

            <div class="qr-filter-group">
              <div class="qr-filter-label">${i("qr_print_url_mode",t)}</div>
              ${b({value:s._qrUrlMode,onChange:p=>{s._qrUrlMode=p.target.value}},o`
                <option value="companion">${i("qr_mode_companion",t)}</option>
                <option value="local">${i("qr_mode_local",t)}</option>
                <option value="server">${i("qr_mode_server",t)}</option>
              `)}
            </div>

            <div class="qr-filter-group qr-filter-actions">
              <div class="qr-estimate ${c?"error":""}">
                ${i("qr_print_estimate",t)}: <strong>${r}</strong>
                ${c?o` — ${i("qr_print_over_limit",t)}`:d}
              </div>
              <button
                ?disabled=${s._qrBatchLoading||c||l===0||r===0}
                @click=${()=>s._generateBatch()}>
                ${s._qrBatchLoading?i("qr_print_generating",t):i("qr_print_generate",t)}
              </button>
            </div>
          `)}

          ${s._qrBatchResults.length>0?o`
              <div class="qr-results-toolbar">
                <span>${s._qrBatchResults.length} ${i("qr_print_ready",t)}</span>
                <button @click=${()=>s._printQrs()}>${i("qr_print_print_button",t)}</button>
              </div>
              <div class="qr-print-grid">
                ${s._qrBatchResults.map(p=>o`
                  <div class="qr-print-cell">
                    <div class="qr-svg">${it(p.svg)}</div>
                    <div class="qr-label">
                      <div class="qr-label-obj">${p.object_name}</div>
                      <div class="qr-label-task">${p.task_name}</div>
                      <div class="qr-label-action">${i("qr_action_"+p.action,t)}</div>
                    </div>
                  </div>
                `)}
              </div>
            `:d}
        `:o`<button @click=${()=>s._loadQrObjects()}>${i("qr_print_load",t)}</button>`}
    </div>
  `}function at(s,t,e){let a=s.map(r=>{let l=i("qr_action_"+r.action,t);return`
        <div class="cell">
          <div class="qr">${r.svg}</div>
          <div class="label">
            <div class="obj">${k(r.object_name)}</div>
            <div class="task">${k(r.task_name)}</div>
            <div class="action">${k(l)}</div>
          </div>
        </div>`}).join(""),n=i("qr_print_title",t);return`<!DOCTYPE html>
<html lang="${k(t)}">
<head>
  <meta charset="utf-8" />
  <title>${k(n)}</title>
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
    <h1>${k(n)} \u2014 ${s.length}</h1>
    ${e?`<button onclick="window.print()">${k(i("qr_print_print_button",t))}</button>`:""}
  </div>
  <div class="grid">${a}</div>
  ${e?'<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });<\/script>':""}
</body>
</html>`}function rt(s,t){let e=new Set(s._drafted("disabled_template_ids",s._settings.disabled_template_ids||[])),a=new Map;for(let r of Object.keys(s._templateCategories))a.set(r,[]);for(let r of s._allTemplates)a.has(r.category)||a.set(r.category,[]),a.get(r.category).push(r);let n=r=>s._templateCategories[r]?.["name_"+t]||s._templateCategories[r]?.name_en||r;return o`
    <div class="settings-section" data-section="templates">
      <h3>${i("settings_templates_label",t)}</h3>
      <p class="section-desc">${i("settings_templates_hint",t)}</p>
      ${[...a.entries()].filter(([,r])=>r.length>0).map(([r,l])=>{let c=l.filter(u=>!e.has(u.id)).length,p=s._tplOpenGroups.has(r);return o`
          <div class="tpl-group">
            <div
              class="tpl-group-head"
              role="button"
              tabindex="0"
              @click=${()=>s._toggleTplGroupOpen(r)}
              @keydown=${Se(()=>s._toggleTplGroupOpen(r))}
            >
              <ha-icon class="tpl-chevron" icon=${p?"mdi:chevron-down":"mdi:chevron-right"}></ha-icon>
              <ha-icon icon=${s._templateCategories[r]?.icon||"mdi:folder-outline"}></ha-icon>
              <span class="tpl-group-name">${n(r)}</span>
              <span class="tpl-group-count">${c}/${l.length}</span>
              <span class="tpl-group-check" @click=${u=>u.stopPropagation()} @keydown=${u=>u.stopPropagation()}>
                ${v({title:i("settings_templates_toggle_group",t),checked:c===l.length,onChange:u=>s._toggleTemplateGroup(l.map(f=>f.id),u.target.checked)},d)}
              </span>
            </div>
            ${p?l.map(u=>o`
                  ${W()?E(u.name,void 0,!e.has(u.id),f=>s._toggleTemplate(u.id,f),"tpl-row"):o`${v({cls:"setting-row tpl-row",checked:!e.has(u.id),onChange:f=>s._toggleTemplate(u.id,f.target.checked),boxAfter:!0},o`<span class="setting-label">${u.name}</span>`)}`}
                `):d}
          </div>
        `})}
    </div>
  `}function ot(s,t=$()){if(s.is_active)return"active";if(!s.enabled)return"inactive";let e=s.window_end?s.window_end.slice(0,10):"";return e&&e<t?"ended":"scheduled"}function lt(s,t){let e=ot({enabled:s._vacEnabled,is_active:s._vacIsActive,window_end:s._vacWindowEnd})==="ended",a=s._vacExempt.size;return o`
    <div class="settings-section vacation-section" data-section="vacation">
      <h3>
        ${i("vacation_title",t)}
        ${s._vacIsActive?o`<span class="vac-badge active">${i("vacation_active",t)}</span>`:d}
        ${e?o`<span class="vac-badge stale">${i("vacation_ended",t)}</span>`:d}
      </h3>
      <p class="section-desc">${i("vacation_desc",t)}</p>

      ${v({cls:"vac-toggle",checked:s._vacEnabled,onChange:n=>s._toggleVacationEnabled(n.target.checked)},o`${i("vacation_enable",t)}`)}

      <div class="vac-grid">
        <div class="vac-field">
          <span class="filter-label">${i("vacation_start",t)}</span>
          <ms-date-field
            kind="date"
            clearable
            .hass=${s.hass}
            .lang=${t}
            .value=${s._vacStart}
            @value-changed=${n=>s._setVacationDate("start",n.detail.value)}
          ></ms-date-field>
        </div>
        <div class="vac-field">
          <span class="filter-label">${i("vacation_end",t)}</span>
          <ms-date-field
            kind="date"
            clearable
            .hass=${s.hass}
            .lang=${t}
            .value=${s._vacEnd}
            @value-changed=${n=>s._setVacationDate("end",n.detail.value)}
          ></ms-date-field>
        </div>
        <label class="vac-field">
          <span class="filter-label">${i("vacation_buffer",t)}</span>
          <input type="number" min=${q[0]} max=${q[1]} .value=${w(String(s._vacBuffer))}
            @change=${n=>s._setVacationBuffer(n)} />
        </label>
      </div>

      ${S({cls:"vac-exempt-panel",header:o`
          ${i("vacation_exempt_title",t)}
          ${a>0?o`<span class="section-badge">${a}</span>`:d}
        `},o`
        <p class="section-desc">${i("vacation_exempt_desc",t)}</p>
        ${s._vacAllTasks.length===0?o`<button @click=${()=>s._loadAllTasksForVacation()}>${i("vacation_load_tasks",t)}</button>`:o`
            <div class="vac-task-list">
              ${xt(s,t)}
            </div>
          `}
      `)}

      ${s._vacStart&&s._vacEnd?o`
        <div class="vac-preview-toolbar">
          <button @click=${()=>s._loadVacationPreview()} ?disabled=${s._vacPreviewLoading}>
            ${s._vacPreviewLoading?"\u2026":i("vacation_preview_btn",t)}
          </button>
          ${s._vacPreview.length>0||s._vacPreviewLoaded?o`<span class="vac-preview-count" role="status">${s._vacPreview.length} ${i("vacation_preview_affected",t)}</span>`:d}
        </div>
        ${s._vacPreview.length>0?$t(s,t):d}
      `:d}

      ${s._vacIsActive||e?o`<button class="vac-end-now" @click=${()=>s._endVacationNow()}>
            ${i("vacation_end_now",t)}
          </button>`:d}
    </div>
  `}function xt(s,t){let e=new Map;for(let n of s._vacAllTasks){let r=e.get(n.object_name)||[];r.push(n),e.set(n.object_name,r)}return[...e.entries()].sort(([n],[r])=>n.localeCompare(r)).map(([n,r])=>o`
    <div class="vac-task-group">
      <div class="vac-task-group-name">${n||i("no_objects",t)}</div>
      ${r.sort((l,c)=>l.task_name.localeCompare(c.task_name)).map(l=>o`
          ${v({cls:"vac-task-row",checked:s._vacExempt.has(l.task_id),onChange:c=>s._toggleVacationExempt(l.task_id,c.target.checked)},o`<span>${l.task_name}</span>`)}
        `)}
    </div>
  `)}function $t(s,t){let e=s._vacPreview.filter(n=>n.before_departure===!0);if(!e.length)return Y(s,s._vacPreview,t);let a=s._vacPreview.filter(n=>n.before_departure!==!0);return o`
    <div class="vac-preview-group" data-group="before">${i("vacation_preview_before",t)}</div>
    ${Y(s,e,t)}
    ${a.length?o`
          <div class="vac-preview-group" data-group="during">${i("vacation_preview_during",t)}</div>
          ${Y(s,a,t)}
        `:d}
  `}function Y(s,t,e){return o`
    <div class="vac-preview-list">
      ${t.map(a=>{let n=a.events.map(l=>{let c=`vacation_event_${l.status}`;return`${le(l.date,e)} (${i(c,e)})`}).join(" \xB7 "),r=s._vacExempt.has(a.task_id);return o`
          <div class="vac-preview-row ${r?"exempt":""}">
            <div class="vac-preview-info">
              <div class="vac-preview-name">
                <strong>${a.object_name}</strong> · ${a.task_name}
                ${a.kind==="sensor_based"?o`<span class="vac-preview-kind">${i("vacation_sensor_based",e)}</span>`:d}
              </div>
              <div class="vac-preview-events">${n}</div>
            </div>
            <div class="vac-preview-actions">
              <button .disabled=${s._previewBusy} @click=${()=>s._previewActionComplete(a)}>${i("qr_action_complete",e)}</button>
              ${a.kind==="time_based"&&a.allow_skip!==!1?o`<button .disabled=${s._previewBusy} @click=${()=>s._previewActionSkip(a)}>${i("qr_action_skip",e)}</button>`:d}
              <button class=${r?"vac-notify-on":""}
                @click=${()=>s._toggleVacationExempt(a.task_id,!r)}>
                ${r?i("vacation_action_unsilence",e):i("vacation_action_notify",e)}
              </button>
            </div>
          </div>
        `})}
    </div>
  `}var ct=[ce,Re,X`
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
    /* What a check found is information, not a warning. */
    .import-notice.import-checked {
      background: rgba(3, 169, 244, 0.08);
      border-color: rgba(3, 169, 244, 0.25);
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
    /* One grid for all people, the rows' cells its items: as a line of its
       own each row put its second column where its name ended, so a long
       name pushed it out of line. Same for .member-list. */
    .notify-per-person {
      display: grid;
      grid-template-columns: fit-content(45%) minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--divider-color, #e0e0e0);
    }
    .notify-per-person > .setting-label { grid-column: 1 / -1; }
    .notify-person-row { display: contents; }
    .notify-person-name {
      grid-column: 1;
      font-weight: 500;
      min-width: 120px;
      overflow-wrap: anywhere;
    }
    .notify-person-target {
      font-size: 0.9em;
      word-break: break-word;
      color: var(--secondary-text-color, #727272);
    }
    .notify-person-target.muted {
      font-style: italic;
    }
    @media (max-width: 480px) {
      .notify-person-row {
        display: grid;
        grid-column: 1 / -1;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 12px;
        padding: 2px 0;
      }
      .notify-person-target { grid-column: 1; }
      .notify-person-row > button { grid-area: 1 / 2 / span 2; }
    }
    /* #169 follow-up: member avatar editor */
    .member-avatars { container-type: inline-size; }
    .member-list {
      display: grid;
      grid-template-columns: auto fit-content(18em) auto auto auto;
      /* As high as the reset button, which only some rows have. */
      grid-auto-rows: minmax(34px, auto);
      justify-content: start;
      align-items: center;
      gap: 2px 10px;
    }
    .member-avatar-row { display: contents; }
    .member-avatar-row > .person-avatar { grid-column: 1; }
    .member-avatar-name { font-weight: 500; min-width: 120px; overflow-wrap: anywhere; }
    /* Too narrow for one line each: the colours below the name. */
    @container (max-width: 620px) {
      .member-list { grid-template-columns: auto minmax(0, 1fr) auto; grid-auto-rows: auto; justify-content: stretch; row-gap: 6px; }
      .member-avatar-name { min-width: 0; }
      .member-palette, .member-reset { grid-column: 2 / -1; justify-self: start; }
      .member-avatar-row:not(:last-child) > :last-child { margin-bottom: 8px; }
    }
    .member-initials {
      width: 4.5em; padding: 4px 6px; text-align: center; text-transform: uppercase;
      border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ha-border-radius-md, 8px);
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
    /* A choice with long options (D#298): on a phone it goes under its
       label instead of squeezing the label into a narrow column. */
    .setting-row.wide-choice { flex-wrap: wrap; }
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
    /* Home Assistant's dropdown is as wide as its longest option too, and
       took none of the limits above: "Buttons (auf dem Handy nur Symbole)"
       stood 45 px past a 390 px screen (size sweep 2026-12-10). A choice
       that goes under its label (.wide-choice) may take the whole row. */
    .setting-row ms-ha-select,
    .qr-filter-group ms-ha-select {
      flex: 0 1 auto;
      min-width: 0;
      max-width: 60%;
    }
    .setting-row.wide-choice select,
    .setting-row.wide-choice ms-ha-select { max-width: 100%; }
    /* The narrowest phones (320 px): a long word in the label beside a
       button or a number field ("Referenznummern verdichten") stood past
       the row. What does not fit goes under its label. */
    @media (max-width: 343px) {
      .setting-row { flex-wrap: wrap; }
      .setting-row select, .setting-row ms-ha-select { max-width: 100%; }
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
    /* As wide as its column, border and padding included: at a fixed 72 px
       plus padding the field was 86 px in a 64 px column on a phone and
       covered the first letter of the unit beside it. */
    .bl-months { width: 100%; min-width: 0; box-sizing: border-box; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; }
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
      border-radius: var(--ha-border-radius-lg, 12px);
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
      border-radius: var(--ha-border-radius-md, 8px);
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
      border-radius: var(--ha-border-radius-lg, 12px);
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
      border-radius: var(--ha-border-radius-md, 8px);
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
      border-radius: var(--ha-border-radius-md, 8px);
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
      border-radius: var(--ha-border-radius-md, 8px);
    }

    .qr-print-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 16px;
    }
    .qr-print-cell {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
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
      .settings-section:not(.qr-print-section) {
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
`];var kt=1e4,_=class extends L{constructor(){super(...arguments);this.budget=null;this._settings=null;this._loading=!0;this._loadFailed=!1;this._importCsv="";this._importUnmatched=[];this._importSkipped=[];this._importWarnings=[];this._importChecked=null;this._importLoading=!1;this._includeHistory=!0;this._historyCsvFrom="";this._historyCsvTo="";this._testingNotification=!1;this._personTargets=[];this._testingUser="";this._users=[];this._savedViews=[];this._vacEnabled=!1;this._vacStart="";this._vacEnd="";this._vacBuffer=3;this._vacExempt=new Set;this._vacIsActive=!1;this._vacWindowEnd=null;this._vacAllTasks=[];this._vacPreview=[];this._vacPreviewLoading=!1;this._vacPreviewLoaded=!1;this._previewBusy=!1;this._vacSaving=!1;this._qrObjects=[];this._qrSelectedEntries=new Set;this._qrActions=new Set(["view"]);this._qrUrlMode="companion";this._qrBatchLoading=!1;this._qrBatchResults=[];this._qrObjectsLoaded=!1;this._exportObjects=[];this._exportSelectedEntries=new Set;this._exportObjectsLoaded=!1;this._docArchiveLoading=!1;this._loaded=!1;this._userService=null;this._statesGate=new re(this,e=>this._drawnReads(e));this._drafts=new O(this,(e,a)=>this._updateSetting(e,a));this._sendTestNotification=async e=>{e?this._testingUser=e:this._testingNotification=!0;try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/global/test_notification",...e?{user_id:e}:{}}),n=a.message||(a.success?i("test_notification_success",this._lang):i("test_notification_failed",this._lang));this._showToast(n)}catch{this._showToast(i("test_notification_failed",this._lang))}finally{e?this._testingUser="":this._testingNotification=!1}};this._compacting=!1;this._allTemplates=[];this._templateCategories={};this._homeProfile=null;this._tplOpenGroups=new Set;this._templatesRequested=!1;this._templatesRetryAt=0;this._vacQueued=null}get _lang(){return te(this.hass)}get _sectionsShown(){return!this._loading&&!this._loadFailed&&!!this._settings}_drawnReads(e){let a=this._settings?.general;return[...Be(e,[a?.shopping_list_entity||"",...this._drafted("mirror_todo_default_entities",a?.mirror_todo_default_entities??[]),...Object.values(this._drafted("todo_person_lists",a?.todo_person_lists??{}))]),this._templatesRetryDue]}requestUpdate(...e){e[0]===void 0&&this._statesGate?.drawNext(),super.requestUpdate(...e)}shouldUpdate(e){return!this._statesGate.hold(e)}willUpdate(e){super.willUpdate(e),this._statesGate.release(e),this._sectionsShown&&this._loadTemplates()}updated(e){super.updated(e),e.has("hass")&&this.hass&&!this._loaded?(this._loaded=!0,this._userService=new xe(this.hass),this._loadSettings(),this._loadUsers()):e.has("hass")&&this.hass&&this._userService&&this._userService.updateHass(this.hass)}async _loadUsers(){if(this._userService){this._userService.updateHass(this.hass);try{this._users=await this._userService.getUsers()}catch{this._users=[]}this._loadNotifyTargets()}}async _loadNotifyTargets(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/notify/user_targets"});this._personTargets=e.targets||[]}catch{this._personTargets=[]}}async _loadSettings(){this._loading=!0,this._loadFailed=!1;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/settings"});this._settings=e,B(this._settings.budget),this._hydrateVacationFromSettings()}catch{this._loadFailed=!this._settings}try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._savedViews=e.views||[]}catch{}this._loading=!1}_hydrateVacationFromSettings(){let e=this._settings?.vacation;e&&(this._vacEnabled=e.enabled,this._vacStart=e.start||"",this._vacEnd=e.end||"",this._vacBuffer=e.buffer_days,this._vacExempt=new Set(e.exempt_task_ids||[]),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end)}async _setMemberAvatar(e,a){await this._writeDrafted("member_display",this._settings?.member_display||{},n=>{let r={...n};if(a===null)delete r[e];else{let l={...r[e]||{},...a};"initials"in a&&!(a.initials||"").trim()&&delete l.initials,Object.keys(l).length?r[e]=l:delete r[e]}return r}),this._userService?.updateHass(this.hass);try{this._users=await this._userService?.getUsers(!0)??this._users}catch{}}async _updateSetting(e,a){let n=await this._ws({type:"maintenance_supporter/global/update",settings:{[e]:a}});return n?(this._settings=n,B(this._settings.budget),Ae(),this._showToast(i("settings_saved",this._lang)),this.dispatchEvent(new CustomEvent("settings-changed")),!0):(this.requestUpdate(),!1)}_drafted(e,a){return this._drafts.drafted(e,a)}_writeDrafted(e,a,n){return this._drafts.write(e,a,n)}_showToast(e){_e(this,e)}_ws(e,a,n){return F(this,e,{fallbackKey:a,busy:n,onError:r=>this._showToast(r)})}async _compactReferenceNumbers(){let e=this._lang;if(this._compacting||!await ve(this.hass,{title:i("settings_compact_refs",e),message:i("settings_compact_refs_confirm",e),confirmText:i("settings_compact_refs",e),danger:!0}))return;let n=await this._ws({type:"maintenance_supporter/reference_numbers/compact"},"action_error",r=>{this._compacting=r});n&&this._showToast(i("settings_compact_refs_done",e).replace("{objects}",String(n.objects)).replace("{tasks}",String(n.tasks)).replace("{completions}",String(n.completions)))}_onBoundedIntChange(e,a,n,r,l){let c=e.target,p=parseInt(c.value,10);if(Number.isInteger(p)&&p>=n&&p<=r){this._updateSetting(a,p).then(u=>{u||(c.value=String(l))});return}this._showToast(i("settings_value_out_of_range",this._lang).replace("{min}",String(n)).replace("{max}",String(r))),c.value=String(l)}_downloadFile(e,a,n){de(e,a,n)}render(){let e=this._lang;return this._loadFailed&&!this._loading?o`<div class="settings-section settings-load-failed">
        <p class="settings-load-error" role="alert">${i("settings_load_failed",e)}</p>
        <button class="ha-button secondary settings-retry" @click=${()=>{this._loadSettings()}}>${i("retry",e)}</button>
      </div>`:!this._sectionsShown||!this._settings?o`<div class="settings-loading">${i("loading",e)}</div>`:o`
      ${Ue(this,e)}
      ${et(this,e)}
      ${tt(this,e)}
      ${st(this,e)}
      ${Ke(this,e)}
      ${Le(this,e)}
      ${this._settings.general.notifications_enabled?Ze(this,e):d}
      ${this.features.budget?Me(this,e):d}
      ${Fe(this,e)}
      ${lt(this,e)}
      ${nt(this,e)}
      ${Je(this,e)}
      ${Ye(this,e)}
      ${rt(this,e)}
    `}scrollToSection(e){requestAnimationFrame(()=>{let a=this.shadowRoot;if(!a)return;let n=a.querySelector(`[data-section="${e}"]`)??a.querySelector(`[data-section-alt="${e}"]`);n&&n.scrollIntoView({behavior:"smooth",block:"start"})})}get _templatesRetryDue(){return!!this._templatesRetryAt&&Date.now()>=this._templatesRetryAt}async _loadTemplates(){if(!(this._templatesRequested&&!this._templatesRetryDue)){this._templatesRequested=!0,this._templatesRetryAt=0;try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._allTemplates=e.templates||[],this._templateCategories=e.categories||{},this._homeProfile=e.profile??null}catch{this._templatesRetryAt=Date.now()+kt}}}async _setHomeRegion(e){await this._updateSetting("home_region",e)&&(this._templatesRequested=!1,await this._loadTemplates())}async _setHomeType(e){await this._updateSetting("home_type",e)&&(this._templatesRequested=!1,await this._loadTemplates())}_toggleTemplate(e,a){this._writeDrafted("disabled_template_ids",this._settings.disabled_template_ids||[],n=>{let r=new Set(n);return a?r.delete(e):r.add(e),[...r]})}_toggleTplGroupOpen(e){let a=new Set(this._tplOpenGroups);a.has(e)?a.delete(e):a.add(e),this._tplOpenGroups=a}_toggleTemplateGroup(e,a){this._writeDrafted("disabled_template_ids",this._settings.disabled_template_ids||[],n=>{let r=new Set(n);for(let l of e)a?r.delete(l):r.add(l);return[...r]})}_toggleColumn(e,a){this._writeDrafted("objects_table_columns",this._settings.objects_table_columns,n=>{let r=new Set(j(n));return a?r.add(e):r.delete(e),I.filter(l=>l.required||r.has(l.key)).map(l=>l.key)})}async _loadAllTasksForVacation(){let e=await this._ws({type:"maintenance_supporter/objects"});if(!e)return;let a=[];for(let n of e.objects||[])for(let r of n.tasks||[])a.push({entry_id:n.entry_id,object_name:n.object.name||"",task_id:r.id,task_name:r.name||""});this._vacAllTasks=a}async _saveVacation(e){if(this._vacSaving){this._vacQueued={...this._vacQueued??{},...e};return}this._vacSaving=!0;try{let a=await this._ws({type:"maintenance_supporter/vacation/update",...e});if(!a){if(!this._vacQueued){let n=await F(this,{type:"maintenance_supporter/vacation/state"});n&&this._applyVacationState(n)}return}this._applyVacationState(a),this.dispatchEvent(new CustomEvent("settings-changed"))}finally{this._vacSaving=!1;let a=this._vacQueued;this._vacQueued=null,a&&this._saveVacation(a)}}_applyVacationState(e){let a=this._vacQueued??{};"enabled"in a||(this._vacEnabled=e.enabled),"start"in a||(this._vacStart=e.start||""),"end"in a||(this._vacEnd=e.end||""),"buffer_days"in a||(this._vacBuffer=e.buffer_days),"exempt_task_ids"in a||(this._vacExempt=new Set(e.exempt_task_ids||[])),this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end}_toggleVacationEnabled(e){this._vacEnabled=e,this._saveVacation({enabled:e})}_setVacationDate(e,a){e==="start"?this._vacStart=a:this._vacEnd=a;let n={};if(n[e]=a||null,a&&this._vacStart&&this._vacEnd&&this._vacStart>this._vacEnd){let r=e==="start"?"end":"start";r==="end"?this._vacEnd=a:this._vacStart=a,n[r]=a}this._vacPreview=[],this._vacPreviewLoaded=!1,this._saveVacation(n)}_setVacationBuffer(e){let a=e.target,[n,r]=q,l=Number(a.value);if(a.value.trim()!==""&&Number.isInteger(l)&&l>=n&&l<=r){this._saveVacation({buffer_days:l});return}this._showToast(i("settings_value_out_of_range",this._lang).replace("{min}",String(n)).replace("{max}",String(r))),a.value=String(this._vacBuffer)}_toggleVacationExempt(e,a){let n=new Set(this._vacExempt);a?n.add(e):n.delete(e),this._vacExempt=n,this._saveVacation({exempt_task_ids:[...n]})}async _loadVacationPreview(){let e=await this._ws({type:"maintenance_supporter/vacation/preview"},void 0,a=>{this._vacPreviewLoading=a});e&&(this._vacPreview=e.rows||[],this._vacPreviewLoaded=!0)}async _previewActionComplete(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/complete",entry_id:e.entry_id,task_id:e.task_id})===void 0)return;this._showToast(i("vacation_marked_complete",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _previewActionSkip(e){if(!this._previewBusy){this._previewBusy=!0;try{if(await this._ws({type:"maintenance_supporter/task/skip",entry_id:e.entry_id,task_id:e.task_id,reason:"Skipped before vacation"})===void 0)return;this._showToast(i("vacation_marked_skip",this._lang)),await this._loadVacationPreview()}finally{this._previewBusy=!1}}}async _endVacationNow(){let e=await this._ws({type:"maintenance_supporter/vacation/end_now"});e&&(this._vacEnabled=e.enabled,this._vacEnd=e.end||"",this._vacIsActive=e.is_active,this._vacWindowEnd=e.window_end,this.dispatchEvent(new CustomEvent("settings-changed")),this._showToast(i("vacation_ended",this._lang)))}async _loadQrObjects(){let e=await this._loadObjectRows();e&&(this._qrObjects=e,this._qrObjectsLoaded=!0)}async _loadObjectRows(){let e=await this._ws({type:"maintenance_supporter/objects"});if(e)return(e.objects||[]).map(a=>({entry_id:a.entry_id,name:a.object.name,task_count:(a.tasks||[]).length,quick_count:(a.tasks||[]).filter(n=>fe(n)).length})).sort((a,n)=>a.name.localeCompare(n.name))}_toggleQrObject(e,a){let n=new Set(this._qrSelectedEntries);if(n.size===0)for(let r of this._qrObjects)n.add(r.entry_id);a?n.add(e):n.delete(e),n.size===this._qrObjects.length&&n.clear(),this._qrSelectedEntries=n}_toggleQrAction(e,a){let n=new Set(this._qrActions);a?n.add(e):n.delete(e),this._qrActions=n}async _generateBatch(){this._qrBatchLoading=!0,this._qrBatchResults=[];try{let e={type:"maintenance_supporter/qr/batch_generate",actions:[...this._qrActions],url_mode:this._qrUrlMode};this._qrSelectedEntries.size>0&&(e.entry_ids=[...this._qrSelectedEntries]);let a=await this._ws(e);if(!a)return;this._qrBatchResults=a.qrs||[],this._qrBatchResults.length===0&&this._showToast(i("qr_print_empty",this._lang))}finally{this._qrBatchLoading=!1}}_printQrs(){if(this._qrBatchResults.length===0)return;let e=this._lang,a=r=>at(this._qrBatchResults,e,r),n=window.open("","_blank","width=900,height=1100");if(!n){me(this.hass,a(!1),e,!1).then(r=>{r||window.print()});return}n.document.open(),n.document.write(a(!0)),n.document.close()}get _selectedEntryIds(){return this._exportSelectedEntries.size?[...this._exportSelectedEntries]:void 0}async _loadExportObjects(){let e=await this._loadObjectRows();e&&(this._exportObjects=e,this._exportObjectsLoaded=!0)}_toggleExportObject(e,a){let n=new Set(this._exportSelectedEntries);if(n.size===0)for(let r of this._exportObjects)n.add(r.entry_id);a?n.add(e):n.delete(e),n.size===this._exportObjects.length&&n.clear(),this._exportSelectedEntries=n}async _exportJson(){let e=this._selectedEntryIds,a=await this._ws({type:"maintenance_supporter/export",format:"json",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!a)return;let n=$();this._downloadFile(a.data,`maintenance_export_${n}.json`,"application/json"),this._showToast(i("settings_export_success",this._lang))}async _exportSettings(){let e=await this._ws({type:"maintenance_supporter/settings/export"});if(!e)return;let a=$();this._downloadFile(e.data,`maintenance_settings_${a}.json`,"application/json"),this._showToast(i("settings_export_success",this._lang))}async _exportYaml(){let e=this._selectedEntryIds,a=await this._ws({type:"maintenance_supporter/export",format:"yaml",include_history:this._includeHistory,...e?{entry_ids:e}:{}});if(!a)return;let n=$();this._downloadFile(a.data,`maintenance_export_${n}.yaml`,"application/yaml"),this._showToast(i("settings_export_success",this._lang))}async _exportCsv(){let e=this._selectedEntryIds,a=await this._ws({type:"maintenance_supporter/csv/export",...e?{entry_ids:e}:{}});if(!a)return;let n=$();this._downloadFile(a.csv,`maintenance_export_${n}.csv`,"text/csv"),this._showToast(i("settings_export_success",this._lang))}async _exportHistoryCsv(){if(he(this.shadowRoot?.querySelector(".history-csv-block")))return;let e=this._selectedEntryIds,a=await this._ws({type:"maintenance_supporter/csv/history",...e?{entry_ids:e}:{},...this._historyCsvFrom?{date_from:this._historyCsvFrom}:{},...this._historyCsvTo?{date_to:this._historyCsvTo}:{}});a&&(this._downloadFile(a.csv,`maintenance_history_${$()}.csv`,"text/csv"),this._showToast(i("settings_export_success",this._lang)))}_clearImportResult(){this._importChecked=null,this._importUnmatched=[],this._importSkipped=[],this._importWarnings=[]}async _importCsvAction(){await this._sendImport(!1)}async _sendImport(e){let a=this._importCsv.trim();if(!a)return;let n=De(a);this._clearImportResult();let r=await this._ws({...n?{type:"maintenance_supporter/csv/import",csv_content:a}:{type:"maintenance_supporter/json/import",json_content:a},...e?{dry_run:!0}:{}},void 0,u=>{this._importLoading=u});if(!r||e&&this._importCsv.trim()!==a)return;let l=r.created??0;if(e&&r.dry_run===!0){this._importSkipped=V(r.errors),this._importWarnings=G(r.imported),this._importUnmatched=Array.isArray(r.unmatched_users)?r.unmatched_users:[],this._importChecked={count:l,settings:Array.isArray(r.settings_applied)&&r.settings_applied.length>0};return}let c=V(r.errors);l===0&&Array.isArray(r.settings_applied)&&r.settings_applied.length>0?this._showToast(i("settings_import_settings_applied",this._lang)):(l>0||!c.length)&&this._showToast(i(l===1?"settings_import_success_one":"settings_import_success",this._lang).replace("{count}",String(l))),this._importSkipped=c,this._importWarnings=G(r.imported),this._importUnmatched=Array.isArray(r.unmatched_users)?r.unmatched_users:[],c.length||(this._importCsv=""),this.dispatchEvent(new CustomEvent("settings-changed"))}async _exportDocsArchive(){this._docArchiveLoading=!0;try{let e=this._selectedEntryIds,a=e?`?entry_ids=${encodeURIComponent(e.join(","))}`:"",n=await ge(this.hass,`/api/maintenance_supporter/documents/archive${a}`);pe(n,"maintenance-documents.zip")}catch{this._showToast(i("action_error",this._lang))}this._docArchiveLoading=!1}_triggerDocsArchiveImport(){this.renderRoot.querySelector(".docs-archive-file")?.click()}async _importDocsArchive(e){let a=e.target,n=a.files?.[0];if(n){this._docArchiveLoading=!0;try{let r=new FormData;r.append("file",n,n.name);let l=await ke(this.hass,"/api/maintenance_supporter/documents/archive",r,"docs_archive_too_large",["docs_archive_no_manifest"]),c=[i("settings_docs_import_success",this._lang).replace("{blobs}",String(l.blobs_written??0)).replace("{docs}",String(l.documents_created??0))];l.files_missing&&c.push(i("settings_docs_import_missing",this._lang).replace("{n}",String(l.files_missing))),l.documents_left_out&&c.push(i("settings_docs_import_left_out",this._lang).replace("{n}",String(l.documents_left_out)).replace("{max}",String(l.documents_cap??""))),l.objects_unmatched?.length&&c.push(i("settings_docs_import_unmatched",this._lang).replace("{names}",l.objects_unmatched.join(", "))),this._showToast(c.join(" \xB7 ")),this.dispatchEvent(new CustomEvent("settings-changed"))}catch(r){this._showToast(r instanceof Error&&r.message==="docs_archive_too_large"?i("docs_archive_too_large",this._lang).replace("{max}",`${oe($e/(1024*1024),this._lang)} MB`):r instanceof Error&&r.message==="docs_archive_no_manifest"?i("docs_archive_no_manifest",this._lang):i("action_error",this._lang))}a.value="",this._docArchiveLoading=!1}}};_.styles=ct,g([R({attribute:!1})],_.prototype,"hass",2),g([R({attribute:!1})],_.prototype,"features",2),g([R({attribute:!1})],_.prototype,"budget",2),g([m()],_.prototype,"_settings",2),g([m()],_.prototype,"_loading",2),g([m()],_.prototype,"_loadFailed",2),g([m()],_.prototype,"_importCsv",2),g([m()],_.prototype,"_importUnmatched",2),g([m()],_.prototype,"_importSkipped",2),g([m()],_.prototype,"_importWarnings",2),g([m()],_.prototype,"_importChecked",2),g([m()],_.prototype,"_importLoading",2),g([m()],_.prototype,"_includeHistory",2),g([m()],_.prototype,"_historyCsvFrom",2),g([m()],_.prototype,"_historyCsvTo",2),g([m()],_.prototype,"_testingNotification",2),g([m()],_.prototype,"_personTargets",2),g([m()],_.prototype,"_testingUser",2),g([m()],_.prototype,"_users",2),g([m()],_.prototype,"_savedViews",2),g([m()],_.prototype,"_vacEnabled",2),g([m()],_.prototype,"_vacStart",2),g([m()],_.prototype,"_vacEnd",2),g([m()],_.prototype,"_vacBuffer",2),g([m()],_.prototype,"_vacExempt",2),g([m()],_.prototype,"_vacIsActive",2),g([m()],_.prototype,"_vacWindowEnd",2),g([m()],_.prototype,"_vacAllTasks",2),g([m()],_.prototype,"_vacPreview",2),g([m()],_.prototype,"_vacPreviewLoading",2),g([m()],_.prototype,"_vacPreviewLoaded",2),g([m()],_.prototype,"_previewBusy",2),g([m()],_.prototype,"_vacSaving",2),g([m()],_.prototype,"_qrObjects",2),g([m()],_.prototype,"_qrSelectedEntries",2),g([m()],_.prototype,"_qrActions",2),g([m()],_.prototype,"_qrUrlMode",2),g([m()],_.prototype,"_qrBatchLoading",2),g([m()],_.prototype,"_qrBatchResults",2),g([m()],_.prototype,"_qrObjectsLoaded",2),g([m()],_.prototype,"_exportObjects",2),g([m()],_.prototype,"_exportSelectedEntries",2),g([m()],_.prototype,"_exportObjectsLoaded",2),g([m()],_.prototype,"_docArchiveLoading",2),g([m()],_.prototype,"_compacting",2),g([m()],_.prototype,"_allTemplates",2),g([m()],_.prototype,"_templateCategories",2),g([m()],_.prototype,"_homeProfile",2),g([m()],_.prototype,"_tplOpenGroups",2);customElements.get("maintenance-settings-view")||customElements.define("maintenance-settings-view",_);export{_ as MaintenanceSettingsView};
/*! Bundled license information:

lit-html/directives/unsafe-html.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
