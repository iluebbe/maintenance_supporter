/*! maintenance_supporter frontend 2.129.0 */
import{a as F,b as Y,c as T,d as Pt,e as pe,f as J,g as Ot,h as Ft,i as Rt,k as qe,l as qt,m as De,n as Dt,o as Ne,p as Mt,q as V,r as Ut,s as jt,v as Wt,w as Bt,x as Lt,y as zt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZJDBMIRN.js";import{b as Nt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OSPFMDTF.js";import{a as Vt,c as Gt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Y5B4O7F4.js";import{c as Ct,e as At,f as Re,h as Ht}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-T2OSEXQJ.js";import{a as ge,b as X}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-P52UA7YD.js";import{f as It}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ARWCPJ26.js";import{a as ue}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-SGIKSJWB.js";import{a as w}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2U37MMCQ.js";import{a as M}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NRRIAKFN.js";import{a as A,b as Tt,c as K,d as kt,f as wt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2U4MEYK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-PQDTMDDP.js";import{a as yt,b as vt,g as bt,h as ft,i as oe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZURW5PAP.js";import{d as $t,e as xt,f as Et}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-44R5JBGE.js";import{a as Pe}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-EGEFKVEB.js";import{a as x,b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IMNE5ZGZ.js";import{d as ce,e as Q,f as St,g as B,h as Oe,i as L,j as z,k as Fe,l as _e}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-65JKXQIU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-INQX4ZO2.js";import{a as de}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-AMF4HK32.js";import{b as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-7YNDBM7E.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-X6E2CG3U.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-KAHVYQD4.js";import{a as ht}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RS5UQNXG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-SFKTE222.js";import{b as Ae}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-4ZPPNIU7.js";import{a as He,b as mt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OIKJEHHH.js";import{a as le}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KTZ4D2U2.js";import{b as pt,c as ut,e as gt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-V5LIYTXY.js";import{b as E,c as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UBIVBF4G.js";import{Aa as ct,Ba as _t,S as it,U as nt,V as rt,W as N,Z as at,_ as st,a as o,b as W,ca as lt,e as s,ga as se,h as p,k as ae,p as tt,pa as Ce,q as r,qa as ot,ya as dt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2MPFYRO.js";var Kt=W`
  ha-dialog.beta-dialog {
    --mdc-dialog-min-width: min(1100px, calc(100vw - 32px));
    --mdc-dialog-max-width: min(1100px, calc(100vw - 32px));
    --ha-dialog-width-md: min(1100px, calc(100vw - 32px));
    --ha-dialog-width-lg: min(1100px, calc(100vw - 32px));
  }
  .beta-content {
    min-width: 0;
  }
  .rules-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(300px, 420px);
    column-gap: 16px;
    align-items: start;
  }
  .rules-layout > * {
    grid-column: 1;
    min-width: 0;
  }
  /* The rows' spacing is a margin, not a row-gap: the sidebar spans 60 grid
     rows, and every empty one kept its 8 px gap. That was 470 px of nothing
     under the rows, and the dialog's body scrolled beside the sidebar's own
     scrollbar. */
  .rules-layout > :not(.rules-sidebar) {
    margin-bottom: 8px;
  }
  .rules-layout > .rules-sidebar {
    grid-column: 2;
    grid-row: 1 / span 60;
    position: sticky;
    top: 0;
  }
  @media (max-width: 870px) {
    .rules-layout {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      row-gap: 8px;
    }
    .rules-layout > :not(.rules-sidebar) {
      margin-bottom: 0;
    }
    /* Below its row it scrolls with the rows: stuck to the top, it covered
       the rows under it (tablet portrait, phone held sideways). */
    .rules-layout > .rules-sidebar {
      position: static;
    }
    .rules-layout > .rules-sidebar:not(.open) {
      display: none;
    }
  }
  .rules-group-title {
    margin: 12px 0 0;
    font-size: 18px;
    font-weight: 400;
    line-height: 26px;
    color: var(--primary-text-color);
  }
  .rule-row {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    border: 1px solid var(--divider-color);
    border-radius: 12px;
    background: var(--card-background-color, #fff);
    box-sizing: border-box;
  }
  .rule-row.selected {
    border: 2px solid var(--primary-color);
  }
  .rule-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 8px 6px 14px;
    border: 0;
    background: none;
    color: var(--primary-text-color);
    font: inherit;
    text-align: start;
    cursor: pointer;
    border-radius: 12px;
  }
  .rule-main:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
  .rule-main > ha-icon {
    flex: none;
    color: var(--secondary-text-color);
  }
  .rule-text {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-width: 0;
    font-size: 14px;
    line-height: 20px;
  }
  .rule-sentence {
    overflow-wrap: anywhere;
  }
  .rule-chip {
    display: inline-flex;
    align-items: center;
    height: 26px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--secondary-background-color, #e6e6e6);
    color: var(--primary-text-color);
    font-size: 13px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rule-badge {
    font-size: 12px;
    line-height: 16px;
    color: var(--secondary-text-color);
  }
  .rule-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    width: 100%;
  }
  .rule-remove {
    flex: none;
    --ha-icon-button-size: 40px;
    --mdc-icon-button-size: 40px;
    color: var(--secondary-text-color);
  }
  .rule-add {
    justify-self: start;
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 16px 0 10px;
    border: 0;
    border-radius: 9999px;
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }
  .rule-add:focus-visible {
    outline: 2px solid var(--primary-text-color);
    outline-offset: 2px;
  }
  /* The head stays put and only the body scrolls: a sticky head covered
     the first controls whenever one was scrolled into view. */
  .rules-sidebar {
    border: 2px solid var(--primary-color);
    border-radius: 16px;
    background: var(--card-background-color, #fff);
    padding: 4px 0 0;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    max-height: 70vh;
    overflow: hidden;
  }
  .sidebar-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 4px 14px 14px;
  }
  /* In the scrolling column nothing may shrink: the tabs (overflow hidden,
     so no content minimum) were squeezed to nothing under a long list. */
  .sidebar-body > * {
    flex-shrink: 0;
  }
  @media (max-width: 870px) {
    .rules-sidebar {
      max-height: none;
    }
  }
  .rules-sidebar:not(.open) {
    border-style: dashed;
    border-color: var(--divider-color);
  }
  .rules-sidebar .section-title {
    display: none;
  }
  .rules-sidebar .form-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .sidebar-head {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 14px 0 6px;
    border-bottom: 1px solid var(--divider-color);
  }
  .sidebar-title {
    flex: 1 1 auto;
    font-size: 18px;
    font-weight: 500;
    line-height: 24px;
  }
  .sidebar-hint {
    padding: 16px 18px;
    color: var(--secondary-text-color);
    font-size: 14px;
  }
  .add-tabs {
    display: flex;
    height: 32px;
    border-radius: 9999px;
    overflow: hidden;
    background: var(--secondary-background-color, #e6e6e6);
  }
  .add-tabs button {
    flex: 1 1 0;
    border: 0;
    background: transparent;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }
  .add-tabs button[aria-selected="true"] {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
  .add-group {
    margin-top: 4px;
    font-size: 13px;
    font-weight: 500;
    color: var(--secondary-text-color);
  }
  .add-choice {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    padding: 6px 12px;
    border: 1px solid var(--divider-color);
    border-radius: 12px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 14px;
    text-align: start;
    cursor: pointer;
  }
  .add-choice:hover {
    border-color: var(--primary-color);
  }
  .add-choice > ha-icon {
    flex: none;
    color: var(--secondary-text-color);
  }
  .add-choice-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .add-choice-note {
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .device-entity {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 0;
    border-top: 1px solid var(--divider-color);
  }
  .device-entity-name {
    font-size: 14px;
    font-weight: 500;
  }
  .device-entity-choices {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .device-entity-choices .add-choice {
    width: auto;
    min-height: 36px;
    border-radius: 9999px;
  }
  .chooser {
    display: flex;
    flex-direction: column;
  }
  .chooser-item {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 60px;
    padding: 8px 12px;
    border: 0;
    border-bottom: 1px solid var(--divider-color);
    background: none;
    color: var(--primary-text-color);
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .chooser-item:last-child {
    border-bottom: 0;
  }
  .chooser-item:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
  .chooser-item > ha-icon {
    flex: none;
    color: var(--secondary-text-color);
  }
  .chooser-text {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .chooser-title {
    font-size: 14px;
    line-height: 20px;
  }
  .chooser-desc {
    font-size: 12px;
    line-height: 16px;
    color: var(--secondary-text-color);
  }
  .chooser-search {
    width: 100%;
    box-sizing: border-box;
    padding: 8px 12px;
    margin-bottom: 8px;
    border: 1px solid var(--divider-color);
    border-radius: 8px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 14px;
  }
  .chooser-group {
    padding: 12px 12px 4px;
    font-size: 12px;
    font-weight: 500;
    color: var(--secondary-text-color);
  }
  .chooser-empty {
    padding: 16px 12px;
    color: var(--secondary-text-color);
  }
`;var me=["cleaning","inspection","replacement","calibration","service","reading","custom"],Qt=["time_based","weekdays","nth_weekday","day_of_month","calendar","sensor_based","one_time","manual"],H=["weekdays","nth_weekday","day_of_month","calendar"],he=["time_based","one_time",...H],Yt=["threshold","counter","state_change","runtime","due_date","idle","template"],U=(e,t)=>r(e==="due_date"?"trigger_type_due_date":e==="idle"?"trigger_type_idle":e==="template"?"trigger_type_template":e,t),Jt=[...Yt,"compound"],Xt=Yt.filter(e=>e!=="template"),R=_e;var Zt=new Set(["unavailable","unknown"]);function Z(e,t){if(!e||Zt.has(e.state))return null;let i=t?e.attributes?.[t]:e.state,n=i==null?"":String(i);return n===""||Zt.has(n)?null:n}var Me=e=>e.trim().toLowerCase(),ye=e=>e.map(Me).sort().join(`
`);function ei(e,t){return e?.type?{type:e.type,entityIds:K(e),from:F(e.trigger_from_state),to:F(e.trigger_to_state),changes:e.trigger_target_changes||1,...e.attribute?{attribute:e.attribute}:{},triggered:t}:null}function ti(e){let t=parseInt(e||"1",10);return Number.isFinite(t)?t:1}function Yi(e,t){return!t||t.type!=="state_change"||t.entityIds.join(`
`)!==e.entityIds.join(`
`)?!0:!(ye(t.from)===ye(T(e.from))&&ye(t.to)===ye(T(e.to))&&t.changes===ti(e.changes)&&(t.attribute||"")===(e.attribute||""))&&!t.triggered}function ii(e,t,i){let n=new Set(T(t.to).map(Me));if(!n.size||T(t.from).length||ti(t.changes)!==1||!Yi(t,i))return null;let a=t.entityIds.filter(l=>{let c=Z(e?.[l],t.attribute);return c!==null&&n.has(Me(c))});return t.entityLogic==="all"&&a.length<t.entityIds.length?null:a[0]??null}function ni(e){try{let t=JSON.parse(e);return t&&typeof t=="object"&&!Array.isArray(t)?t:null}catch{return null}}function ri(e){return Ue(e)||!e._actionService.trim()?"":e._actionDataJsonFallback.trim()}function je(e){let t=ri(e);return!t||ni(t)?null:r("err_invalid_value",e._lang).replace("{field}",()=>r("on_complete_action_data",e._lang))}function ai(e){let t=ri(e);return(t?ni(t):null)??{...e._actionData}}function si(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return{error:r("action_test_bad_format",e._lang),showMs:5e3};let[i,n]=t.split(".");if(!e.hass?.services?.[i]?.[n])return{error:r("action_test_unknown_service",e._lang).replace("{service}",t),showMs:8e3};let a=e._actionTargetEntity.trim();if(a){let c=a.split(".")[0];if(c!==i&&!new Set(["homeassistant","scene","notify","persistent_notification"]).has(i))return{error:r("action_test_domain_mismatch",e._lang).replace("{service}",t).replace("{domain}",i).replace("{entity}",a).replace("{entity_domain}",c).replace("{suggestion}",`${c}.${n}`),showMs:8e3};if(!e.hass.states?.[a])return{error:r("action_test_entity_missing",e._lang).replace("{entity}",a),showMs:8e3}}let l=je(e);return l!==null?{error:l,showMs:8e3}:{error:null,showMs:5e3}}function Ue(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return null;let[i,n]=t.split("."),a=e.hass?.services?.[i]?.[n]?.fields;return!a||Object.keys(a).length===0?null:Object.entries(a).map(([l,c])=>({name:l,required:!!c.required,selector:c.selector||{text:{}}}))}function Ji(e){let t=e._actionTargetStored;return t?Object.entries(t).some(([i,n])=>i==="entity_id"?Array.isArray(n)&&n.length>1:Array.isArray(n)?n.length>0:!!n):!1}function Xi(e){let t=e._actionTargetStored||{},i=a=>(Array.isArray(a)?a:[a]).filter(l=>typeof l=="string"&&!!l),n=e.hass;return[...i(t.entity_id).map(a=>A(e.hass,a)),...i(t.device_id).map(a=>n.devices?.[a]?.name_by_user||n.devices?.[a]?.name||a),...i(t.area_id).map(a=>n.areas?.[a]?.name||a),...i(t.floor_id).map(a=>n.floors?.[a]?.name||a),...i(t.label_id)].join(", ")}function li(e,t){if(!e.completionActionsEnabled&&!e._actionPresent)return p;let i=Ue(e);return s`
    ${w({cls:"ca-section",header:r("on_complete_action_title",t)},s`
      <p class="field-help">${r("on_complete_action_desc",t)}</p>
      <ha-service-picker
        .hass=${e.hass}
        .value=${e._actionService}
        @value-changed=${n=>{let a=e._actionService;e._actionService=n.detail.value||"";let l=Ue(e);if(l){let c=new Set(l.map(u=>u.name));e._actionData=Object.fromEntries(Object.entries(e._actionData).filter(([u])=>c.has(u)))}else e._actionService!==a&&(e._actionData={})}}
      ></ha-service-picker>
      <ha-form
        .hass=${e.hass}
        .schema=${[{name:"target_entity",selector:{entity:{}}}]}
        .data=${{target_entity:e._actionTargetEntity}}
        .computeLabel=${()=>r("on_complete_action_target",t)}
        @value-changed=${n=>{let a=n.detail.value;e._actionTargetEntity=a.target_entity||""}}
      ></ha-form>
      ${Ji(e)&&e._actionTargetEntity.trim()===e._actionTargetInitial?s`<p class="field-help ca-target-more">${r("on_complete_action_target_more",t).replace("{targets}",Xi(e))}</p>`:p}
      <p class="field-help ca-domain-hint">
        ${r("on_complete_action_target_hint",t)}
      </p>
      ${f({cls:"ca-skip-auto",checked:e._actionSkipAuto,onChange:n=>{e._actionSkipAuto=n.target.checked}},s`<span>${r("on_complete_action_skip_auto",t)}</span>`)}
      ${i?s`
            <ha-form
              class="ca-data-form"
              .hass=${e.hass}
              .schema=${i}
              .data=${e._actionData}
              @value-changed=${n=>{e._actionData={...n.detail.value}}}
            ></ha-form>
          `:s`
            <ms-textfield
              label="${r("on_complete_action_data",t)}"
              placeholder="{}"
              .value=${e._actionDataJsonFallback}
              @input=${n=>{e._actionDataJsonFallback=n.target.value}}
            ></ms-textfield>
          `}
      <div class="ca-test-row">
        <button type="button" ?disabled=${e._actionTesting||!e._actionService}
          @click=${e._testAction}>
          ${e._actionTesting?"\u2026":r("on_complete_action_test",t)}
        </button>
        ${e._actionTestResult==="ok"?s`<span class="ca-test-ok">${r("on_complete_action_test_success",t)}</span>`:p}
        ${e._actionTestResult==="error"?s`<div class="ca-test-error-block">
              <span class="ca-test-error">${r("on_complete_action_test_failed",t)}</span>
              ${e._actionTestError?s`<div class="ca-test-error-detail">${e._actionTestError}</div>`:p}
            </div>`:p}
      </div>
    `)}

  `}var I={alpha:"0.3",min:"7",max:"365"};function oi(...e){return JSON.stringify(e)}var di=oi(!1,I.alpha,I.min,I.max,!0,!0);function ee(e){return oi(e._adaptiveEnabled,e._adaptiveAlpha,e._adaptiveMin,e._adaptiveMax,e._adaptiveSeasonal,e._adaptivePrediction)}function We(e){return ee(e)!==e._adaptiveInitial}function ci(e){return e._environmentalEntity!==e._environmentalInitial||e._environmentalAttribute!==e._environmentalAttributeInitial}function te(){return{entityIds:"",...Pt(),carry:{}}}var Zi=new Set(["entity_id","entity_ids","type","attribute","trigger_above","trigger_below","trigger_equals","trigger_not_equals","trigger_for_minutes","trigger_target_value","trigger_delta_mode","trigger_from_state","trigger_to_state","trigger_target_changes","trigger_runtime_hours","trigger_on_states","trigger_days_before","trigger_idle_days","trigger_idle_mode"]);function en(e){return{entityIds:K(e).join(", "),...pe(e),carry:Object.fromEntries(Object.entries(e).filter(([i])=>!Zi.has(i)&&!i.startsWith("_")))}}function _i(e){let t=e.entityIds.split(",").map(n=>n.trim()).filter(Boolean);if(t.length===0)return null;let i={...e.carry||{},entity_id:t[0],entity_ids:t,type:e.type};return J(i,e),i}function Be(e,t){e._weekdays=t?.kind==="weekdays"?[...t.weekdays??[]]:[],e._nth=t?.kind==="nth_weekday"?String(t.nth??1):"1",e._nthWeekday=t?.kind==="nth_weekday"?String(t.weekday??5):"5",e._domDay=t?.kind==="day_of_month"&&(t.day??1)>=1?String(t.day??1):"1",e._domLastDay=t?.kind==="day_of_month"&&t.day===-1,e._domBusiness=t?.kind==="day_of_month"&&t.business===!0,e._calMonths=(t?.kind==="day_of_month"||t?.kind==="nth_weekday")&&Array.isArray(t.months)?[...t.months]:[],e._hadCalMonths=e._calMonths.length>0,e._calendarEntity=t?.kind==="calendar"&&t.entity_id||"",e._calOffset=t?.offset?String(t.offset):"0",e._seasonMonths=Array.isArray(t?.season_months)?[...t.season_months]:[];let i=t?.ends;i&&typeof i.count=="number"?(e._endsMode="count",e._endsCount=String(i.count),e._endsUntil=""):i&&typeof i.until=="string"?(e._endsMode="until",e._endsUntil=i.until,e._endsCount=""):(e._endsMode="never",e._endsCount="",e._endsUntil="")}function pi(e,t){e._openedRule=ei(t.trigger_config,t.trigger_active===!0),e._isFleetTask=t.battery_fleet_task===!0,e._name=t.name,e._type=t.type,e._scheduleType=t.schedule_type,e._intervalDays=t.interval_days!=null?String(t.interval_days):"",e._intervalUnit=t.interval_unit||"days",e._dueDate=t.due_date||"",e._keepsDate=t.schedule_type==="sensor_based"&&!!t.due_date,Be(e,t.schedule),e._keptSchedule=t.schedule_type==="sensor_based"&&H.includes(t.schedule?.kind??"")?t.schedule:null,e._warningDays=t.warning_days.toString(),e._earliestCompletionDays=t.earliest_completion_days!=null?String(t.earliest_completion_days):"",e._intervalAnchor=t.interval_anchor||"completion",e._notes=t.notes||"",e._documentationUrl=t.documentation_url||"",e._customIcon=t.custom_icon||"",e._notifyIcon=t.notify_icon||"",e._notifyTexts=Object.fromEntries(Object.entries(t.notification_texts??{}).map(([l,c])=>[l,{...c}])),e._notifyTextsOpen=Ne(e._notifyTexts).length>0,e._priority=t.priority||"normal",e._labels=(t.labels||[]).join(", "),e._mirrorTodoEntities=[...t.mirror_todo_entities||[]],e._mirrorTodoMode=e._mirrorTodoEntities.length?"own":t.mirror_todo_use_default===!1?"none":"default",e._completeWhenEntity=t.complete_when?.entity_id||"",e._completeWhenState=t.complete_when?.to_state||"",e._completeWhenAnyTime=!!t.complete_when?.any_time,e._completeWhenFor=t.complete_when?.for_minutes?String(t.complete_when.for_minutes):"",e._enabled=t.enabled!==!1,e._lastPerformed=t.last_performed||"",e._loadedLastPerformed=e._lastPerformed,e._nfcTagId=t.nfc_tag_id||"",e._requireTagScan=!!t.require_tag_scan,e._allowSkip=t.allow_skip!==!1,e._askResult=$t(t),e._onFailDue=e._askResult&&t.on_fail?.due||"",e._onFailPause=e._onFailDue?[...t.on_fail?.pause??[]]:[],e._onFailPauseSelf=!!e._onFailDue&&t.on_fail?.pause_self===!0,e._notifyEnabled=t.notify_enabled!==!1,e._readingUnit=t.reading_unit||"",e._readings=(t.readings||[]).map(l=>({...l})),e._readingsOpen=!!e._readingUnit||e._readings.length>0,e._consumesParts=Object.fromEntries((t.consumes_parts||[]).map(l=>[oe(l),{...l}])),e._sharedPoolsOpen=rn(e),e._consumesQtyText={},e._responsibleUserId=t.responsible_user_id||null,e._loadedResponsibleUserId=e._responsibleUserId,e._assigneePool=[...t.assignee_pool||[]],e._rotationStrategy=t.rotation_strategy||"",e._weekdayAssignees=V(t.weekday_assignees,e._assigneePool),e._checklistText=(t.checklist||[]).join(`
`),e._phaseDefs=Object.entries(t.phases||{}).map(([l,c])=>{let{name:u,checklist:g,consumes_parts:v,required_completion_fields:y,...m}=c,h=c.consumes_parts||[],$=h.findIndex(k=>!k.entry_id),S=$>=0?h[$]:void 0;return{id:l,name:c.name||l,checklistText:(c.checklist||[]).join(`
`),partId:S?.part_id||"",partQty:S?.quantity!=null?String(S.quantity):"",reqOverride:c.required_completion_fields!==void 0,reqFields:[...c.required_completion_fields||[]],extraParts:h.filter((k,D)=>D!==$).map(k=>({...k})),carry:m}}),e._phasesOpen=e._phaseDefs.length>0,e._phaseSeq=[...t.phase_sequence||[]],e._requiredCompletion=[...t.required_completion_fields||[]],e._scheduleTime=t.schedule_time||"",e._scheduleTimeOn=!!t.schedule_time;let i=t.on_complete_action;if(i&&i.service){e._actionService=i.service;let l=i.target?.entity_id;e._actionTargetEntity=Array.isArray(l)?l[0]||"":l||"",e._actionTargetStored=i.target&&typeof i.target=="object"?JSON.parse(JSON.stringify(i.target)):null,e._actionTargetInitial=e._actionTargetEntity,e._actionData=i.data&&typeof i.data=="object"?{...i.data}:{},e._actionDataJsonFallback="",e._actionSkipAuto=i.skip_auto===!0,e._actionPresent=!0}else e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1;let n=t.quick_complete_defaults;e._quickOn=ht(t),e._qcNotes=n?.notes||"",e._qcCost=n?.cost!=null?String(n.cost):"",e._qcDuration=n?.duration!=null?String(n.duration):"",e._qcFeedback=n?.feedback||"",e._qcValuesOpen=an(e);let a=t.adaptive_config||{};if(e._environmentalEntity=a.environmental_entity||"",e._environmentalAttribute=a.environmental_attribute||"",e._environmentalInitial=e._environmentalEntity,e._environmentalAttributeInitial=e._environmentalAttribute,e._adaptiveEnabled=!!a.enabled,e._adaptiveOpen=e._adaptiveEnabled,e._adaptiveAlpha=a.ewa_alpha?.toString()??I.alpha,e._adaptiveMin=a.min_interval_days?.toString()??I.min,e._adaptiveMax=a.max_interval_days?.toString()??I.max,e._adaptiveSeasonal=a.seasonal_enabled!==!1,e._adaptivePrediction=a.sensor_prediction_enabled!==!1,e._adaptiveInitial=ee(e),e._adaptiveWasEnabled=e._adaptiveEnabled,t.trigger_config){let l=t.trigger_config;e._triggerEntityId=kt(l)||"",e._triggerEntityIds=K(l),e._triggerEntityLogic=l.entity_logic||"any",ve(e,pe(l)),e._triggerCombinator=l.trigger_combinator==="all"?"all":"any",e._triggerBaselineValue=l.trigger_baseline_value?.toString()||"",e._liveBaselineValue=t.trigger_baseline_value??null,e._autoCompleteOnRecovery=l.auto_complete_on_recovery||!1,e._holdUntilDone=l.trigger_hold_until_done===!0,e._triggerRuntimeMaxSession=l.trigger_runtime_max_session_seconds?.toString()||"",e._triggerDetailAttribute=l.detail_attribute||"",l.type==="compound"?(e._compoundLogic=Tt(l),e._compoundConditions=(l.conditions||[]).map(en)):(e._compoundLogic="AND",e._compoundConditions=[])}else be(e);e._detailsOpen=e._priority!=="normal"||!!e._labels.trim()||!!e._documentationUrl.trim()||!!e._customIcon}function ui(e){e._openedRule=null,e._detailsOpen=!1,e._name="",e._type="custom",e._scheduleType="time_based",e._intervalDays="30",e._intervalUnit="days",e._dueDate="",e._keepsDate=!1,e._keptSchedule=null,e._warningDays=String(e.defaultWarningDays),e._earliestCompletionDays="",e._intervalAnchor="completion",e._weekdays=[],e._nth="1",e._nthWeekday="5",e._domDay="1",e._domLastDay=!1,e._domBusiness=!1,e._calOffset="0",e._calMonths=[],e._hadCalMonths=!1,e._calendarEntity="",e._seasonMonths=[],e._endsMode="never",e._endsCount="",e._endsUntil="",e._notes="",e._documentationUrl="",e._customIcon="",e._notifyIcon="",e._notifyTexts={},e._notifyTextsOpen=!1,e._priority="normal",e._labels="",e._mirrorTodoEntities=[],e._mirrorTodoMode="default",e._completeWhenEntity="",e._completeWhenState="",e._completeWhenAnyTime=!1,e._completeWhenFor="",e._enabled=!0,e._lastPerformed="",e._nfcTagId="",e._requireTagScan=!1,e._allowSkip=!0,e._askResult=!1,e._onFailDue="",e._onFailPause=[],e._onFailPauseSelf=!1,e._notifyEnabled=!0,e._readingUnit="",e._readings=[],e._readingsOpen=!1,e._consumesParts={},e._sharedPoolsOpen=!1,e._consumesQtyText={},e._responsibleUserId=null,e._assigneePool=[],e._rotationStrategy="",e._weekdayAssignees=[null,null,null,null,null,null,null],e._checklistText="",e._phaseDefs=[],e._phasesOpen=!1,e._phaseSeq=[],e._requiredCompletion=[],e._scheduleTime="",e._scheduleTimeOn=!1,e._environmentalEntity="",e._environmentalAttribute="",e._environmentalInitial="",e._environmentalAttributeInitial="",e._adaptiveEnabled=!1,e._adaptiveOpen=!1,e._adaptiveAlpha=I.alpha,e._adaptiveMin=I.min,e._adaptiveMax=I.max,e._adaptiveSeasonal=!0,e._adaptivePrediction=!0,e._adaptiveInitial=ee(e),e._adaptiveWasEnabled=!1,e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1,e._actionTesting=!1,e._actionTestResult="",e._actionTestError="",e._quickOn=!1,e._qcNotes="",e._qcCost="",e._qcDuration="",e._qcFeedback="",e._qcValuesOpen=!1,be(e)}function ie(e){return{type:e._triggerType,attribute:e._triggerAttribute,above:e._triggerAbove,below:e._triggerBelow,equals:e._triggerEquals,notEquals:e._triggerNotEquals,forMinutes:e._triggerForMinutes,targetValue:e._triggerTargetValue,deltaMode:e._triggerDeltaMode,fromState:e._triggerFromState,toState:e._triggerToState,targetChanges:e._triggerTargetChanges,runtimeHours:e._triggerRuntimeHours,onStates:e._triggerOnStates,daysBefore:e._triggerDaysBefore,idleDays:e._triggerIdleDays,idleMode:e._triggerIdleMode,template:e._triggerTemplate}}function ve(e,t){e._triggerType=t.type,e._triggerAttribute=t.attribute,e._triggerAbove=t.above,e._triggerBelow=t.below,e._triggerEquals=t.equals,e._triggerNotEquals=t.notEquals,e._triggerForMinutes=t.forMinutes,e._triggerTargetValue=t.targetValue,e._triggerDeltaMode=t.deltaMode,e._triggerFromState=t.fromState,e._triggerToState=t.toState,e._triggerTargetChanges=t.targetChanges,e._triggerRuntimeHours=t.runtimeHours,e._triggerOnStates=t.onStates,e._triggerDaysBefore=t.daysBefore,e._triggerIdleDays=t.idleDays,e._triggerIdleMode=t.idleMode,e._triggerTemplate=t.template}function be(e){e._triggerEntityId="",e._triggerEntityIds=[],e._triggerEntityLogic="any",e._suggestedAttributes=[],e._availableAttributes=[],e._entityDomain="",ve(e,te()),e._triggerCombinator="any",e._triggerBaselineValue="",e._liveBaselineValue=null,e._autoCompleteOnRecovery=!1,e._holdUntilDone=!1,e._triggerRuntimeMaxSession="",e._triggerDetailAttribute="",e._compoundLogic="AND",e._compoundConditions=[]}function tn(e){return e._scheduleType==="one_time"&&!e._dueDate}function Le(e){return e._scheduleType==="time_based"&&!(parseInt(e._intervalDays,10)>0)}function ze(e){return e._scheduleType==="weekdays"&&e._weekdays.length===0}function nn(e){return e._scheduleType==="sensor_based"&&e._triggerType==="template"&&!e._triggerTemplate.trim()}function Ve(e){return!e._name.trim()||tn(e)||Le(e)||ze(e)||nn(e)}function P(e){return Ge(e)?e._dueDate:""}function Ge(e){return e._keepsDate&&e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)}function q(e){return e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)?e._keptSchedule:null}function gi(e){return{type:e._triggerType,trigger_target_changes:e._triggerTargetChanges===""?void 0:Number(e._triggerTargetChanges),trigger_from_state:T(e._triggerFromState),trigger_to_state:T(e._triggerToState)}}function mi(e){return Ft(gi(e))}function fe(e){return Rt(gi(e))}function Ke(e){let t=parseFloat(e._triggerAbove),i=parseFloat(e._triggerBelow);return!isNaN(t)&&!isNaN(i)&&i>t}function $e(e,t){let i={};if(t.length>1&&(i.entity_logic=e._triggerEntityLogic),e._triggerType==="counter"&&e._triggerDeltaMode&&e._triggerBaselineValue){let n=parseFloat(e._triggerBaselineValue);!isNaN(n)&&n>=0&&(i.trigger_baseline_value=n)}else if(e._triggerType==="runtime"&&e._triggerRuntimeMaxSession){let n=parseInt(e._triggerRuntimeMaxSession,10);!isNaN(n)&&n>0&&(i.trigger_runtime_max_session_seconds=n)}return i}function rn(e){return Object.values(e._consumesParts).some(t=>!!t.entry_id)}function Qe(e){return{notes:!!e._qcNotes.trim(),cost:!isNaN(parseFloat(e._qcCost)),duration:ue(e._qcDuration)!==null,photo:!1,user:!0}}function an(e){let t=Qe(e);return t.notes||t.cost||t.duration||!!e._qcFeedback}function Ye(e){return Ht(e.hass,e._mirrorTodoMode,e.mirrorTodoDefault,e._mirrorTodoEntities,e._objectMirrorLists,e.todoPersonLists,{responsible_user_id:e._responsibleUserId,assignee_pool:e._assigneePool})}function xe(e){let t=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[];return{name:e._name,enabled:e._enabled,typeLabel:r(e._type,e._lang),scheduleType:e._scheduleType,keptKind:q(e)?.kind??"",intervalDays:e._intervalDays,intervalUnit:e._intervalUnit,intervalAnchor:e._intervalAnchor,dueDate:e._scheduleType==="sensor_based"?P(e):e._dueDate,weekdays:e._weekdays,nth:e._nth,nthWeekday:e._nthWeekday,domDay:e._domDay,domLastDay:e._domLastDay,domBusiness:e._domBusiness,calOffset:e._calOffset,calMonths:e._calMonths,calendarEntity:e._calendarEntity?A(e.hass,e._calendarEntity):"",warningDays:e._warningDays,trigger:ie(e),triggerEntityIds:t,triggerUnit:wt(e.hass,{trigger_config:{type:e._triggerType,entity_id:t[0]}}),triggerCombinator:e._triggerCombinator,entityLogic:e._triggerEntityLogic,compoundLogic:e._compoundLogic,compoundCount:e._compoundConditions.length,compoundEntityIds:e._compoundConditions.flatMap(i=>i.entityIds.split(",").map(n=>n.trim()).filter(Boolean)),completeWhenEntity:e._completeWhenEntity,completeWhenState:e._completeWhenState,completeWhenFor:e._completeWhenFor,completeWhenAnyTime:e._completeWhenAnyTime,quickOn:e._quickOn,requiredCount:e._requiredCompletion.length,allowSkip:e._allowSkip,requireTagScan:e._requireTagScan,askResult:e._askResult,completesOnRecovery:e._autoCompleteOnRecovery&&!e._holdUntilDone,checklistCount:e.checklistsEnabled?e._checklistText.split(`
`).filter(i=>i.trim()).length:0,partsCount:Object.keys(e._consumesParts).length,responsibleUserId:e._responsibleUserId,pool:e._assigneePool,rotation:e._rotationStrategy,notifyEnabled:e._notifyEnabled,ownTexts:Ne(e._notifyTexts).length>0,mirrorLists:Ye(e).lists}}function hi(e){if(We(e)){let t=parseInt(e._adaptiveMin,10),i=parseInt(e._adaptiveMax,10);if(!isNaN(t)&&!isNaN(i)&&t>i)return`${r("adaptive_min_interval",e._lang)} > ${r("adaptive_max_interval",e._lang)}`}if(e._triggerType==="threshold"&&Ke(e))return r("trigger_hint_overlap",e._lang);if(e.completionActionsEnabled||e._actionPresent){let t=je(e);if(t!==null)return t}return e._scheduleType==="calendar"&&!e._calendarEntity.trim().startsWith("calendar.")?r("calendar_entity_required",e._lang):null}function yi(e){let t={...e._consumesParts};for(let i of Object.keys(t)){let n=e._consumesQtyText[i];if(n===void 0)continue;let a=parseFloat(n.replace(",","."));if(!Number.isFinite(a)||a<R[0]||a>R[1]){let l=c=>N(c,e._lang,{maximumFractionDigits:2});return e._error=r("settings_value_out_of_range",e._lang).replace("{min}",l(R[0])).replace("{max}",l(R[1])),!1}t[i]={...t[i],quantity:a}}return e._consumesParts=t,!0}function vi(e){return e._completeWhenEntity&&parseInt(e._completeWhenFor,10)>Q[1]?r("settings_value_out_of_range",e._lang).replace("{min}","1").replace("{max}",N(Q[1],e._lang)):null}function bi(e){let t={type:e._taskId?"maintenance_supporter/task/update":"maintenance_supporter/task/create",entry_id:e._entryId,name:e._name,task_type:e._type,schedule_type:e._scheduleType,warning_days:Number.isNaN(parseInt(e._warningDays,10))?e.defaultWarningDays:Math.max(0,parseInt(e._warningDays,10))},i=e._earliestCompletionDays.trim();if(t.earliest_completion_days=i===""?null:Math.max(0,parseInt(i,10)||0),e._taskId&&(t.task_id=e._taskId),e._scheduleType==="one_time")t.due_date=e._dueDate||null,t.interval_days=null;else if(H.includes(e._scheduleType))t.schedule={...fi(e),...Ee(e)},t.interval_days=null,e._taskId&&(t.due_date=null);else{let l=P(e);if(e._taskId&&(t.due_date=l||null),l&&(t.schedule={kind:"one_time",due_date:l}),e._scheduleType!=="manual"&&e._intervalDays)t.interval_days=parseInt(e._intervalDays,10),t.interval_unit=e._intervalUnit,t.interval_anchor=e._intervalAnchor,t.schedule={kind:"interval",...Ee(e)};else{e._taskId&&(t.interval_days=null,t.interval_anchor="completion");let c=q(e);c?t.schedule={...c}:e._taskId&&!l&&e._scheduleType==="sensor_based"&&(t.schedule=null)}}t.notes=e._notes||null,t.documentation_url=e._documentationUrl||null,t.custom_icon=e._customIcon||null,t.notify_icon=e._notifyIcon.trim()||null,t.notification_texts=Dt(e._notifyTexts),t.priority=e._priority,t.labels=e._labels.split(",").map(l=>l.trim()).filter(Boolean);let n=Ye(e);t.mirror_todo_entities=n.entities,t.mirror_todo_use_default=n.useDefault,t.enabled=e._enabled,(!e._taskId||e._lastPerformed!==e._loadedLastPerformed)&&(t.last_performed=e._lastPerformed||null),t.nfc_tag_id=e._nfcTagId||null,t.require_tag_scan=e._requireTagScan,t.allow_skip=e._allowSkip,t.ask_result=e._askResult,t.on_fail=Et(e._askResult,{due:e._onFailDue,pause:e._onFailPause,pauseSelf:e._onFailPauseSelf});let a=parseInt(e._completeWhenFor,10);t.complete_when=e._completeWhenEntity&&e._completeWhenState.trim()?{entity_id:e._completeWhenEntity,to_state:e._completeWhenState.trim(),...e._completeWhenAnyTime?{any_time:!0}:{},...a>0?{for_minutes:a}:{}}:null,t.notify_enabled=e._notifyEnabled,t.reading_unit=e._readingUnit.trim()||null,t.readings=ft(e._readings);{let l={};for(let u of e._phaseDefs){if(!u.name.trim())continue;let g={...u.carry,name:u.name.trim()},v=u.checklistText.split(`
`).map(m=>m.trim()).filter(Boolean);v.length&&(g.checklist=v);let y=[];if(u.partId){let m=parseFloat(u.partQty);y.push({part_id:u.partId,quantity:Number.isFinite(m)&&m>0?m:1})}for(let m of u.extraParts)y.push(m.entry_id?{part_id:m.part_id,quantity:m.quantity,entry_id:m.entry_id}:{part_id:m.part_id,quantity:m.quantity});y.length&&(g.consumes_parts=y),u.reqOverride&&(g.required_completion_fields=[...u.reqFields]),l[u.id]=g}let c=e._phaseSeq.filter(u=>u in l);t.phases=Object.keys(l).length&&c.length?l:null,t.phase_sequence=t.phases?c:null}if((e.parts.length||e._foreignOwners.length)&&(t.consumes_parts=Object.values(e._consumesParts).map(l=>l.entry_id?{part_id:l.part_id,quantity:l.quantity,entry_id:l.entry_id}:{part_id:l.part_id,quantity:l.quantity})),(!e._taskId||e._responsibleUserId!==e._loadedResponsibleUserId)&&(t.responsible_user_id=e._responsibleUserId),t.assignee_pool=e._assigneePool,t.required_completion_fields=e._requiredCompletion,t.rotation_strategy=e._assigneePool.length>=2&&e._rotationStrategy?e._rotationStrategy:null,t.weekday_assignees=t.rotation_strategy?V(e._weekdayAssignees,e._assigneePool):null,e._scheduleType==="sensor_based"&&e._triggerType==="compound"){let l=e._compoundConditions.map(_i).filter(c=>c!==null);if(l.length>0){let c={type:"compound",compound_logic:e._compoundLogic,conditions:l};e._autoCompleteOnRecovery&&(c.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(c.trigger_combinator="all"),e._triggerDetailAttribute&&(c.detail_attribute=e._triggerDetailAttribute),t.trigger_config=c}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerType==="template"){let l=e._triggerTemplate.trim();if(l){let c={type:"template",value_template:l};e._holdUntilDone?c.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(c.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(c.trigger_combinator="all"),t.trigger_config=c}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerEntityId){let l=e._triggerEntityIds.length>0?e._triggerEntityIds:[e._triggerEntityId],c={entity_id:l[0],entity_ids:l,type:e._triggerType};J(c,ie(e)),e._holdUntilDone&&fe(e)?c.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(c.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(c.trigger_combinator="all"),e._triggerDetailAttribute&&(c.detail_attribute=e._triggerDetailAttribute),Object.assign(c,$e(e,l)),t.trigger_config=c}else e._taskId&&(t.trigger_config=null);if(e.scheduleTimeEnabled&&he.includes(e._scheduleType)){let l=e._scheduleTimeOn?e._scheduleTime.trim():"";t.schedule_time=/^([01]\d|2[0-3]):[0-5]\d$/.test(l)?l:null}if(e.checklistsEnabled){let l=e._checklistText.split(`
`).map(c=>c.trim()).filter(Boolean).slice(0,100);t.checklist=l.length?l:null}if(e.completionActionsEnabled||e._actionPresent){let l=e._actionService.trim();if(l&&/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(l)){let c={service:l},u=e._actionTargetEntity.trim();e._actionTargetStored&&u===e._actionTargetInitial?c.target=JSON.parse(JSON.stringify(e._actionTargetStored)):u&&(c.target={entity_id:u});let g=ai(e);Object.keys(g).length>0&&(c.data=g),e._actionSkipAuto&&(c.skip_auto=!0),t.on_complete_action=c}else t.on_complete_action=null}{let l={};e._qcNotes.trim()&&(l.notes=e._qcNotes.trim());let c=parseFloat(e._qcCost);isNaN(c)||(l.cost=c);let u=ue(e._qcDuration);u!==null&&(l.duration=u),e._qcFeedback&&(l.feedback=e._qcFeedback),t.quick_complete_defaults=e._quickOn?l:null}return t}function fi(e){let t=a=>{let l=parseInt(e._calOffset,10)||0;return l&&(a.offset=Math.max(-L,Math.min(l,L))),a},i=a=>((e._calMonths.length||e._hadCalMonths)&&(a.months=[...e._calMonths].sort((l,c)=>l-c)),t(a));if(e._scheduleType==="weekdays")return t({kind:"weekdays",weekdays:[...e._weekdays].sort((a,l)=>a-l)});if(e._scheduleType==="nth_weekday")return i({kind:"nth_weekday",nth:parseInt(e._nth,10),weekday:parseInt(e._nthWeekday,10)});if(e._scheduleType==="calendar")return t({kind:"calendar",entity_id:e._calendarEntity.trim()});let n={kind:"day_of_month",day:e._domLastDay?-1:parseInt(e._domDay,10)||1};return e._domBusiness&&(n.business=!0),i(n)}function Ee(e){let t={};if(e._seasonMonths.length&&(t.season_months=[...e._seasonMonths].sort((i,n)=>i-n)),e._endsMode==="count"){let i=parseInt(e._endsCount,10);i>=1&&(t.ends={count:i})}else e._endsMode==="until"&&e._endsUntil&&(t.ends={until:e._endsUntil});return t}function $i(e){if(e._scheduleType==="one_time")return e._dueDate?{kind:"one_time",due_date:e._dueDate}:null;if(e._scheduleType==="calendar"&&!e._calendarEntity.trim())return null;if(H.includes(e._scheduleType))return{...fi(e),...Ee(e)};let t=parseInt(e._intervalDays,10);if(P(e))return{kind:"one_time",due_date:P(e)};let i=q(e);return i?{...i}:e._scheduleType==="manual"||!t||t<=0?null:{kind:"interval",every:t,unit:e._intervalUnit,anchor:e._intervalAnchor,...Ee(e)}}function xi(e,t){return{type:"maintenance_supporter/task/set_environmental_entity",entry_id:e._entryId,task_id:t,environmental_entity:e._environmentalEntity||null,environmental_attribute:e._environmentalAttribute||null}}function Ei(e,t){let i=parseFloat(e._adaptiveAlpha),n=parseInt(e._adaptiveMin,10),a=parseInt(e._adaptiveMax,10);return{type:"maintenance_supporter/task/set_adaptive",entry_id:e._entryId,task_id:t,enabled:e._adaptiveEnabled,...i>=z[0]&&i<=z[1]?{ewa_alpha:i}:{},...!isNaN(n)&&n>=1?{min_interval_days:n}:{},...!isNaN(a)&&a>=1?{max_interval_days:a}:{},seasonal_enabled:e._adaptiveSeasonal,sensor_prediction_enabled:e._adaptivePrediction}}var Te=["sensor","binary_sensor","number","input_number","input_boolean","counter","switch","climate","vacuum","cover","fan","light","water_heater","humidifier","media_player","weather","air_quality","valve","lawn_mower","lock","plant","input_select","select","input_datetime","date","datetime","timer","update"],Ti=["sensor"];var O=class extends ae{constructor(){super(...arguments);this.label="";this.values=[];this.lang="en";this.max=8;this._chips=[];this._draft="";this._reported="[]";this._onInput=i=>{i.stopPropagation(),!this._full&&(this._draft=i.target.value??"",this._report())};this._onKeydown=i=>{if(i.key==="Enter"){if(!this._draft.trim())return;i.preventDefault(),this._commitDraft()}else i.key==="Backspace"&&this._draft===""&&this._chips.length&&(i.preventDefault(),this._chips=this._chips.slice(0,-1),this._report())}}willUpdate(i){if(!i.has("values"))return;let n=F(this.values);JSON.stringify(n)!==this._reported&&(this._chips=n,this._draft="",this._reported=JSON.stringify(n))}_report(){let i=F([...this._chips,this._draft]),n=JSON.stringify(i);n!==this._reported&&(this._reported=n,this.dispatchEvent(new CustomEvent("states-changed",{detail:{value:i},bubbles:!0,composed:!0})))}get _full(){return this._chips.length>=this.max}_commitDraft(){if(this._full||!this._draft.trim()){this._draft="";return}this._chips=F([...this._chips,this._draft]),this._draft="",this._report()}_remove(i){this._chips=this._chips.filter((n,a)=>a!==i),this._report(),this.updateComplete.then(()=>this.focus())}focus(){this.shadowRoot?.querySelector("ms-textfield")?.shadowRoot?.querySelector("input, ha-input")?.focus()}render(){let i=this._full,n=r("remove",this.lang);return s`
      ${i?s`<div class="label-only">${this.label}</div>`:s`<ms-textfield
            .label=${this.label}
            .value=${this._draft}
            @input=${this._onInput}
            @change=${a=>a.stopPropagation()}
            @keydown=${this._onKeydown}
            @focusout=${()=>this._commitDraft()}
          ></ms-textfield>`}
      ${this._chips.length?s`
          <div class="chips" role="list" aria-label=${this.label}>
            ${this._chips.map((a,l)=>s`
              <span class="chip" role="listitem">
                <span class="chip-text">${a}</span>
                <button type="button" class="chip-x" aria-label="${n}: ${a}" title="${n}: ${a}"
                  @click=${()=>this._remove(l)}>✕</button>
              </span>`)}
          </div>`:p}
    `}};O.styles=W`
    :host {
      display: block;
      min-width: 0;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      padding: 2px 2px 2px 10px;
      border-radius: 14px;
      background: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      color: var(--primary-text-color);
      font-size: 13px;
    }
    .chip-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chip-x {
      flex: none;
      width: 24px;
      height: 24px;
      border: none;
      border-radius: 50%;
      background: none;
      color: var(--secondary-text-color);
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      padding: 0;
    }
    .chip-x:hover,
    .chip-x:focus-visible {
      background: var(--divider-color, rgba(127, 127, 127, 0.3));
      color: var(--primary-text-color);
    }
    .chip-x:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 1px;
    }
    .label-only {
      font-size: 12px;
      color: var(--secondary-text-color, #888);
      font-weight: 500;
    }
  `,o([E()],O.prototype,"label",2),o([E({attribute:!1})],O.prototype,"values",2),o([E()],O.prototype,"lang",2),o([E({type:Number})],O.prototype,"max",2),o([_()],O.prototype,"_chips",2),o([_()],O.prototype,"_draft",2);customElements.get("ms-state-chips")||customElements.define("ms-state-chips",O);function C(e,t,i){return s`<section class="form-section ${e}">
    <h3 class="section-title">${t}</h3>
    ${i}
  </section>`}function ki(e,t){return e._entityPickerFallback||!t.entityId?s`
      <ms-textfield
        label=${t.label}
        .value=${t.value}
        @input=${i=>t.onInput(i.target.value)}
      ></ms-textfield>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId}}}]}
      .data=${{s:t.value}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput((i.detail.value.s||"").trim())}
    ></ha-form>
  `}function G(e,t){return e._entityPickerFallback||!t.entityId?s`
      <ms-state-chips
        class="state-chips"
        .label=${t.label}
        .lang=${e._lang}
        .values=${T(t.value)}
        @states-changed=${i=>t.onInput(Y(i.detail.value))}
      ></ms-state-chips>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:T(t.value)}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput(Y(F(i.detail.value.s).slice(0,8)))}
    ></ha-form>
  `}function ke(e,t){let i=e._lang;return e._entityPickerFallback||!t.entityId?s`
      <ms-state-chips
        class="state-chips on-states"
        .label=${r("runtime_on_states",i)}
        .lang=${i}
        .max=${1/0}
        .values=${T(t.value)}
        @states-changed=${n=>t.onInput(Y(n.detail.value))}
      ></ms-state-chips>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:T(t.value)}}
      .computeLabel=${()=>r("runtime_on_states",i)}
      @value-changed=${n=>t.onInput(Y(n.detail.value.s))}
    ></ha-form>
  `}function ne(e,t){let i=e._lang;return t.available.length>0?s`
      <div class="select-row">
        ${x()?p:s`<label>${t.label}</label>`}
        ${b({label:t.label,value:t.value,onChange:n=>t.onSelect(n.target.value)},s`
          <option value="" ?selected=${!t.value}>${r("use_entity_state",i)}</option>
          ${t.suggested.map(n=>s`<option value=${n} ?selected=${n===t.value}>${n} ★</option>`)}
          ${t.available.filter(n=>!t.suggested.includes(n.name)).map(n=>s`<option value=${n.name} ?selected=${n.name===t.value}>${n.name}${n.numeric?"":" (non-numeric)"}</option>`)}
        `)}
      </div>
    `:s`
    <ms-textfield
      label="${t.label}"
      .value=${t.value}
      @input=${n=>t.onSelect(n.target.value.trim())}
    ></ms-textfield>
  `}function we(e,t,i,n){return s`
    <div class="select-row idle-mode">
      ${x()?p:s`<label>${r("idle_mode",e)}</label>`}
      ${b({label:r("idle_mode",e),value:i,onChange:a=>n({idleMode:a.target.value==="unavailable"?"unavailable":"no_change"})},s`
        <option value="no_change" ?selected=${i==="no_change"}>${r("idle_mode_no_change",e)}</option>
        <option value="unavailable" ?selected=${i==="unavailable"}>${r("idle_mode_unavailable",e)}</option>
      `)}
    </div>
    <ms-textfield class="idle-days" label="${r("idle_days",e)}" type="number" step="1"
      min=${Oe[0]} max=${Oe[1]} .value=${t}
      @input=${a=>n({idleDays:a.target.value})}></ms-textfield>
    <div class="field-help">${r(i==="unavailable"?"idle_help_unavailable":"idle_help_no_change",e)}</div>
  `}function Ie(e){let t=e._lang;return s`
    <div class="select-row">
      ${x()?p:s`<label>${r("interval_unit",t)}</label>`}
      ${b({label:r("interval_unit",t),value:e._intervalUnit,onChange:i=>e._intervalUnit=i.target.value},s`
        ${["days","weeks","months","years"].map(i=>s`<option value=${i} ?selected=${i===e._intervalUnit}>${r("unit_"+i,t)}</option>`)}
      `)}
    </div>`}function wi(e){let t=e._lang;return s`
    <div class="select-row">
      ${x()?p:s`<label>${r("compound_logic",t)}</label>`}
      ${b({label:r("compound_logic",t),value:e._compoundLogic,onChange:i=>e._compoundLogic=i.target.value},s`
        <option value="AND" ?selected=${e._compoundLogic==="AND"}>${r("compound_logic_and",t)}</option>
        <option value="OR" ?selected=${e._compoundLogic==="OR"}>${r("compound_logic_or",t)}</option>
      `)}
    </div>
    <div class="field-help">${r("compound_help",t)}</div>
    ${e._compoundConditions.length===0?s`<div class="field-help">${r("compound_no_conditions",t)}</div>`:e._compoundConditions.map((i,n)=>sn(e,i,n))}
    <button type="button" class="secondary-btn" @click=${()=>e._addCondition()}>
      + ${r("compound_add_condition",t)}
    </button>
  `}function sn(e,t,i){let n=e._lang,a=i+1;return s`
    <div class="compound-condition">
      <div class="compound-condition-head">
        <span class="compound-condition-title">${r("compound_condition",n)} ${a}</span>
        <button
          type="button"
          class="icon-btn"
          title="${r("compound_remove_condition",n)}"
          @click=${()=>e._removeCondition(i)}
        >✕</button>
      </div>
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${r("entity_id",n)} (${r("comma_separated",n)})"
          .value=${t.entityIds}
          @input=${l=>e._patchCondition(i,{entityIds:l.target.value})}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"condition_entities",selector:{entity:{multiple:!0,domain:Te}}}]}
        .data=${{condition_entities:t.entityIds.split(",").map(l=>l.trim()).filter(Boolean)}}
        .computeLabel=${()=>r("entity_id",n)}
        @value-changed=${l=>{let c=(l.detail.value.condition_entities||[]).filter(Boolean);e._patchCondition(i,{entityIds:c.join(", ")})}}
      ></ha-form>`}
      ${ln(e,t,i)}
      <div class="select-row">
        ${x()?p:s`<label>${r("trigger_type",n)}</label>`}
        ${b({label:r("trigger_type",n),value:t.type,onChange:l=>e._patchCondition(i,{type:l.target.value})},s`
          ${Xt.map(l=>s`<option value=${l} ?selected=${l===t.type}>${U(l,n)}</option>`)}
        `)}
      </div>
      ${on(e,t,i)}
    </div>
  `}function ln(e,t,i){let n=t.entityIds.split(",")[0]?.trim()||"",a=n?e._conditionAttrOptions[n]:void 0;return ne(e,{label:r("attribute_optional",e._lang),value:t.attribute,suggested:a?.suggested??[],available:a?.available??[],onSelect:l=>e._patchCondition(i,{attribute:l})})}function on(e,t,i){let n=e._lang;if(t.type==="threshold")return s`
      <ms-textfield label="${r("trigger_above",n)}" type="number" .value=${t.above}
        @input=${a=>e._patchCondition(i,{above:a.target.value})}></ms-textfield>
      <ms-textfield label="${r("trigger_below",n)}" type="number" .value=${t.below}
        @input=${a=>e._patchCondition(i,{below:a.target.value})}></ms-textfield>
      <ms-textfield label="${r("trigger_equals",n)}" type="number" .value=${t.equals}
        @input=${a=>e._patchCondition(i,{equals:a.target.value})}></ms-textfield>
      <ms-textfield label="${r("trigger_not_equals",n)}" type="number" .value=${t.notEquals}
        @input=${a=>e._patchCondition(i,{notEquals:a.target.value})}></ms-textfield>
      <ms-textfield label="${r("for_minutes",n)}" type="number" .value=${t.forMinutes}
        @input=${a=>e._patchCondition(i,{forMinutes:a.target.value})}></ms-textfield>
    `;if(t.type==="counter")return s`
      <ms-textfield label="${r("target_value",n)}" type="number" .value=${t.targetValue}
        @input=${a=>e._patchCondition(i,{targetValue:a.target.value})}></ms-textfield>
      ${f({checked:t.deltaMode,onChange:a=>e._patchCondition(i,{deltaMode:a.target.checked})},s`${r("delta_mode",n)}`)}
    `;if(t.type==="state_change"){let a=t.entityIds.split(",")[0]?.trim()||"";return s`
      ${G(e,{label:r("from_state_optional",n),value:t.fromState,entityId:a,onInput:l=>e._patchCondition(i,{fromState:l})})}
      ${G(e,{label:r("to_state_optional",n),value:t.toState,entityId:a,onInput:l=>e._patchCondition(i,{toState:l})})}
      <ms-textfield label="${r("target_changes",n)}" type="number" .value=${t.targetChanges}
        @input=${l=>e._patchCondition(i,{targetChanges:l.target.value})}></ms-textfield>
      <ms-textfield label="${r("for_minutes",n)}" type="number" .value=${t.forMinutes}
        @input=${l=>e._patchCondition(i,{forMinutes:l.target.value})}></ms-textfield>
    `}if(t.type==="runtime"){let a=t.entityIds.split(",")[0]?.trim()||"";return s`
      <ms-textfield label="${r("runtime_hours",n)}" type="number" .value=${t.runtimeHours}
        @input=${l=>e._patchCondition(i,{runtimeHours:l.target.value})}></ms-textfield>
      ${ke(e,{value:t.onStates,entityId:a,onInput:l=>e._patchCondition(i,{onStates:l})})}
    `}return t.type==="due_date"?s`
      <ms-textfield label="${r("days_before",n)}" type="number" step="1"
        min=${B[0]} max=${B[1]} .value=${t.daysBefore}
        @input=${a=>e._patchCondition(i,{daysBefore:a.target.value})}></ms-textfield>
    `:t.type==="idle"?we(n,t.idleDays,t.idleMode,a=>e._patchCondition(i,a)):p}var dn="{{ states('sensor.filter_hours') | float(0) > 500 }}";function cn(e){let t=Array.isArray(e)?e.filter(i=>i!=null&&i!=="").join(", "):e!==null&&typeof e=="object"||e==null?"":String(e);return at(t)}function Ci(e){return e._triggerType==="template"?[]:e._triggerType==="compound"?e._compoundConditions.flatMap(t=>t.entityIds.split(",").map(i=>i.trim()).filter(Boolean)):(e._triggerEntityIds.length?e._triggerEntityIds:[e._triggerEntityId]).filter(Boolean)}function Ai(e){if(!e._open||e._betaStep!=="form"||e._ruleSel!=="trigger"||e._scheduleType!=="sensor_based")return[];let t=[];if(e._triggerType==="compound")for(let i of e._compoundConditions){let n=i.entityIds.split(",")[0]?.trim()||"";n&&t.push(n)}return t.push(...Ci(e)),(e.environmentalFeature||e._environmentalInitial)&&e._environmentalEntity&&t.push(e._environmentalEntity),t}function Hi(e,t){return e._scheduleType!=="sensor_based"?p:C("trigger-section",r("task_section_trigger",t),s`
        ${_n(e)}
        ${e._scheduleType==="sensor_based"&&(e.environmentalFeature||e._environmentalInitial)?s`
          ${e._entityPickerFallback?s`
            <ms-textfield
              label="${r("environmental_entity_optional",t)}"
              helper="${r("environmental_entity_helper",t)}"
              .value=${e._environmentalEntity}
              @input=${i=>e._environmentalEntity=i.target.value.trim()}
            ></ms-textfield>
          `:s`
          <ha-form
            class="entity-picker-form"
            .hass=${e.hass}
            .schema=${[{name:"environmental_entity",selector:{entity:{domain:Ti}}}]}
            .data=${{environmental_entity:e._environmentalEntity}}
            .computeLabel=${()=>r("environmental_entity_optional",t)}
            .computeHelper=${()=>r("environmental_entity_helper",t)}
            @value-changed=${i=>{e._environmentalEntity=(i.detail.value.environmental_entity||"").trim()}}
          ></ha-form>`}
          ${e._environmentalEntity?vn(e,t):p}
        `:p}
  `)}function _n(e){if(e._scheduleType!=="sensor_based")return p;let t=e._lang,i=e._triggerType==="compound",n=e._triggerType==="template",a=!!e.hass?.user?.is_admin,l=Jt.filter(c=>c!=="template"||a||n);return s`
    <div class="select-row">
      ${x()?p:s`<label>${r("trigger_type",t)}</label>`}
      ${b({label:r("trigger_type",t),value:e._triggerType,onChange:c=>{e._triggerType=c.target.value,e._dropSeededInterval(),e._seedUpdateRule()}},s`
        ${l.map(c=>s`<option value=${c} ?selected=${c===e._triggerType}>${U(c,t)}</option>`)}
      `)}
    </div>
    ${i?wi(e):n?pn(e,t,a):s`
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${r("entity_id",t)} (${r("comma_separated",t)})"
          .value=${e._triggerEntityIds.length>0?e._triggerEntityIds.join(", "):e._triggerEntityId}
          @input=${c=>{let g=c.target.value.split(",").map(v=>v.trim()).filter(Boolean);e._triggerEntityId=g[0]||"",e._triggerEntityIds=g,e._seedUpdateRule(),g[0]&&e._fetchEntityAttributes(g[0])}}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"trigger_entities",selector:{entity:{multiple:!0,domain:Te}}}]}
        .data=${{trigger_entities:e._triggerEntityIds.length>0?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[]}}
        .computeLabel=${()=>r("entity_id",t)}
        @value-changed=${c=>{let u=(c.detail.value.trigger_entities||[]).filter(Boolean);e._triggerEntityId=u[0]||"",e._triggerEntityIds=u,e._seedUpdateRule(),u[0]?e._fetchEntityAttributes(u[0]):e._fetchEntityAttributes("")}}
      ></ha-form>`}
      ${e._triggerEntityIds.length>1?s`
        <div class="select-row">
          ${x()?p:s`<label>${r("entity_logic",t)}</label>`}
          ${b({label:r("entity_logic",t),value:e._triggerEntityLogic,onChange:c=>e._triggerEntityLogic=c.target.value},s`
            <option value="any" ?selected=${e._triggerEntityLogic==="any"}>${r("entity_logic_any",t)}</option>
            <option value="all" ?selected=${e._triggerEntityLogic==="all"}>${r("entity_logic_all",t)}</option>
          `)}
        </div>
      `:p}
      ${ne(e,{label:r("attribute_optional",t),value:e._triggerAttribute,suggested:e._suggestedAttributes,available:e._availableAttributes,onSelect:c=>e._triggerAttribute=c})}
      ${un(e)}
      ${gn(e)}
    `}
    ${yn(e,t)}
    ${fe(e)?hn(e,t):s`
      ${f({checked:e._autoCompleteOnRecovery,onChange:c=>e._autoCompleteOnRecovery=c.target.checked},s`${r("auto_complete_on_recovery",t)}`)}
      <div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>
    `}
    <ms-textfield
      label="${r("safety_interval",t)}"
      type="number"
      .value=${e._intervalDays}
      @input=${c=>e._intervalDays=c.target.value}
    ></ms-textfield>
    ${e._intervalDays?Ie(e):p}
    ${e._intervalDays?s`
          <div class="select-row">
            ${x()?p:s`<label>${r("trigger_combinator",t)}</label>`}
            ${b({label:r("trigger_combinator",t),value:e._triggerCombinator,onChange:c=>e._triggerCombinator=c.target.value},s`
              <option value="any" ?selected=${e._triggerCombinator==="any"}>${r("trigger_combinator_any",t)}</option>
              <option value="all" ?selected=${e._triggerCombinator==="all"}>${r("trigger_combinator_all",t)}</option>
            `)}
          </div>
        `:p}
  `}function pn(e,t,i){return s`
    <ms-textfield
      class="template-field"
      multiline
      rows="4"
      label=${r("trigger_type_template",t)}
      .value=${e._triggerTemplate}
      ?disabled=${!i}
      @input=${n=>{e._triggerTemplate=n.target.value,e._templateError=""}}
    ></ms-textfield>
    ${e._templateError?s`<div class="template-error" role="alert">${e._templateError}</div>`:p}
    ${i?s`<div class="field-help template-help">${r("trigger_template_help",t)} <code>${dn}</code></div>`:s`<div class="field-help template-admin-only">${r("trigger_template_admin_only",t)}</div>`}
  `}function un(e){let t=e._lang;return e._triggerType==="threshold"?s`
      <ms-textfield
        label="${r("trigger_above",t)}"
        type="number"
        step="any"
        .value=${e._triggerAbove}
        @input=${i=>e._triggerAbove=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("trigger_below",t)}"
        type="number"
        step="any"
        .value=${e._triggerBelow}
        @input=${i=>e._triggerBelow=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("trigger_equals",t)}"
        type="number"
        step="any"
        .value=${e._triggerEquals}
        @input=${i=>e._triggerEquals=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("trigger_not_equals",t)}"
        type="number"
        step="any"
        .value=${e._triggerNotEquals}
        @input=${i=>e._triggerNotEquals=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("for_at_least_minutes",t)}"
        type="number"
        min=${ce[0]}
        max=${ce[1]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${Si(e,t)}
    `:e._triggerType==="counter"?s`
      <ms-textfield
        label="${r("target_value",t)}"
        type="number"
        step="any"
        .value=${e._triggerTargetValue}
        @input=${i=>e._triggerTargetValue=i.target.value}
      ></ms-textfield>
      ${f({checked:e._triggerDeltaMode,onChange:i=>e._triggerDeltaMode=i.target.checked},s`${r("delta_mode",t)}`)}
      ${e._triggerDeltaMode?s`
            <ms-textfield
              label="${r("baseline_start_value",t)}"
              type="number"
              step="any"
              .value=${e._triggerBaselineValue}
              @input=${i=>e._triggerBaselineValue=i.target.value}
            ></ms-textfield>
            <div class="field-help">
              ${e._taskId?r("baseline_start_help_edit",t):r("baseline_start_help",t)}
              ${e._taskId&&e._liveBaselineValue!=null?s`<div class="baseline-effective">
                    ${r("baseline_current_effective",t).replace("{value}",String(e._liveBaselineValue))}
                  </div>`:p}
            </div>
          `:p}
    `:e._triggerType==="state_change"?s`
      ${G(e,{label:r("from_state_optional",t),value:e._triggerFromState,entityId:e._triggerEntityId,onInput:i=>e._triggerFromState=i})}
      <div class="field-help">${r("state_value_help",t)}</div>
      ${G(e,{label:r("to_state_optional",t),value:e._triggerToState,entityId:e._triggerEntityId,onInput:i=>e._triggerToState=i})}
      <div class="field-help">${r("state_several_help",t)}</div>
      ${mn(e,t)}
      <ms-textfield
        label="${r("target_changes",t)}"
        type="number"
        min=${St[0]}
        .value=${e._triggerTargetChanges}
        @input=${i=>e._triggerTargetChanges=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("target_changes_help",t)}</div>
      ${(e._triggerTargetChanges||"1")==="1"&&(e._triggerFromState||e._triggerToState)?s`<div class="field-help">${r("state_latch_help",t)}</div>`:p}
      <ms-textfield
        label="${r("for_at_least_minutes",t)}"
        type="number"
        min=${ce[0]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${Si(e,t)}
      <div class="field-help">${r("for_minutes_state_help",t)}</div>
    `:e._triggerType==="runtime"?s`
      <ms-textfield
        label="${r("runtime_hours",t)}"
        type="number"
        step="1"
        .value=${e._triggerRuntimeHours}
        @input=${i=>e._triggerRuntimeHours=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("runtime_max_session",t)}"
        type="number"
        step="1"
        .value=${e._triggerRuntimeMaxSession}
        @input=${i=>e._triggerRuntimeMaxSession=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("runtime_max_session_help",t)}</div>
      ${ke(e,{value:e._triggerOnStates,entityId:e._triggerEntityId,onInput:i=>e._triggerOnStates=i})}
      <div class="field-help">${r("runtime_on_states_help",t)}</div>
    `:e._triggerType==="idle"?we(t,e._triggerIdleDays,e._triggerIdleMode,i=>{i.idleDays!==void 0&&(e._triggerIdleDays=i.idleDays),i.idleMode!==void 0&&(e._triggerIdleMode=i.idleMode)}):e._triggerType==="due_date"?s`
      <ms-textfield
        label="${r("days_before",t)}"
        type="number"
        step="1"
        min=${B[0]}
        max=${B[1]}
        .value=${e._triggerDaysBefore}
        @input=${i=>e._triggerDaysBefore=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("days_before_help",t)}</div>
    `:p}function gn(e){if(e._triggerType==="compound")return p;let t=e._triggerType==="threshold"&&Ke(e)?s`<div class="trigger-live-hint warn">${r("trigger_hint_overlap",e._lang)}</div>`:p,i=e._triggerEntityId||e._triggerEntityIds[0];if(!i||!e.hass?.states)return t;let n=e.hass.states[i];if(!n)return t;let a=e._lang,l=n.attributes?.unit_of_measurement,c=e._triggerAttribute?n.attributes?.[e._triggerAttribute]:n.state,u=typeof c=="number"?c:parseFloat(String(c)),g=c!=="unknown"&&c!=="unavailable"&&c!=null&&!isNaN(u),v=h=>N(h,a,{maximumFractionDigits:1}),y=h=>st(v(h),typeof l=="string"?l:"",a),m=[];if(e._triggerType==="threshold"){let h=parseFloat(e._triggerAbove),$=parseFloat(e._triggerBelow),S=parseFloat(e._triggerEquals),k=parseFloat(e._triggerNotEquals);if([h,$,S,k].every(D=>isNaN(D)))return p;g&&m.push(r("trigger_hint_now",a).replace("{value}",y(u))),isNaN(h)||m.push(r("trigger_hint_above",a).replace("{target}",y(h))),isNaN($)||m.push(r("trigger_hint_below",a).replace("{target}",y($))),isNaN(S)||m.push(r("trigger_hint_equals",a).replace("{target}",y(S))),isNaN(k)||m.push(r("trigger_hint_not_equals",a).replace("{target}",y(k)))}else if(e._triggerType==="counter"){let h=parseFloat(e._triggerTargetValue);if(isNaN(h))return p;e._triggerDeltaMode?e._taskId?m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):g?m.push(r("trigger_hint_counter_delta",a).replace("{value}",y(u)).replace("{due}",y(u+h)).replace("{target}",y(h))):m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):(g&&m.push(r("trigger_hint_now",a).replace("{value}",y(u))),m.push(r("trigger_hint_counter_abs",a).replace("{target}",y(h))))}else if(e._triggerType==="runtime"){let h=parseFloat(e._triggerRuntimeHours);if(isNaN(h))return p;m.push(r("trigger_hint_runtime",a).replace("{hours}",v(h))),m.push(r("trigger_hint_state_now",a).replace("{value}",Ii(e,i)))}else if(e._triggerType==="state_change"){let h=e._triggerAttribute||null,$=D=>M(e.hass,i,D,h),S=parseInt(e._triggerTargetChanges,10)||1,k=nt(T(e._triggerToState).map($),a);m.push((k?r("trigger_hint_state_change_to",a).replace("{state}",k):r("trigger_hint_state_change",a)).replace("{count}",String(S))),m.push(r("trigger_hint_state_now",a).replace("{value}",Ii(e,i)))}else if(e._triggerType==="due_date"){let h=parseInt(e._triggerDaysBefore,10)||0;m.push(h===0?r("trigger_hint_due_date_same_day",a):it("trigger_hint_due_date","trigger_hint_due_date_one",h,a,"days"));let $=c==null?"":String(c);$&&!isNaN(Date.parse($))&&m.push(r("trigger_hint_due_date_now",a).replace("{date}",se($,a)))}return m.length?s`<div class="trigger-live-hint">${m.join(" ")}</div>${t}`:t}function Ii(e,t){let i=e.hass.states[t],n=e._triggerAttribute||null,a=Z(i,n);return a!==null?M(e.hass,t,a,n):M(e.hass,t,i&&Z(i)===null?i.state:"unknown")}function mn(e,t){if(e._triggerCombinator==="all"&&parseInt(e._intervalDays,10)>0)return p;let i=e._triggerAttribute,n=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[],a=ii(e.hass?.states,{entityIds:n,from:e._triggerFromState,to:e._triggerToState,changes:e._triggerTargetChanges,attribute:i,entityLogic:e._triggerEntityLogic},e._taskId?e._openedRule:null);if(!a)return p;let l=parseInt(e._triggerForMinutes,10)>0,c=r(l?"state_rule_starts_due_hold":"state_rule_starts_due",t).replace("{name}",A(e.hass,a)).replace("{state}",M(e.hass,a,Z(e.hass?.states?.[a],i)??"",i));return s`<div class="trigger-live-hint starts-due" role="status">${c}</div>`}function Si(e,t){let i=parseInt(e._triggerForMinutes,10);return!Number.isFinite(i)||i<120?p:s`<div class="field-help hold-readable">= ${rt(i,t)}</div>`}function hn(e,t){let i=e._holdUntilDone?"hold":e._autoCompleteOnRecovery?"done":"ok",n={ok:"trigger_end_ok",done:"trigger_end_done",hold:"trigger_end_hold"},a=u=>{e._autoCompleteOnRecovery=u==="done",e._holdUntilDone=u==="hold"},l=mi(e),c=r(l?"trigger_end":e._triggerType==="due_date"?"trigger_end_date":e._triggerType==="template"?"trigger_end_template":"trigger_end_value",t);return s`
    <div class="trigger-end" role="radiogroup" aria-label=${c}>
      <div class="field-label">${c}</div>
      ${Object.keys(n).map(u=>s`
        <label class="trigger-end-option">
          <input type="radio" name="trigger-end" value=${u} .checked=${i===u} @change=${()=>a(u)} />
          ${r(n[u],t)}
        </label>
      `)}
      ${i==="done"?s`<div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>`:p}
      ${i==="hold"?s`<div class="field-help">${r(l?"trigger_end_hold_help":"trigger_end_hold_help_level",t)}</div>`:p}
    </div>
  `}function yn(e,t){let i=Ci(e);if(!i.length)return p;let n=e.hass?.states??{},a=new Map;for(let g of i)for(let v of e._conditionAttrOptions[g]?.available??[])a.has(v.name)||a.set(v.name,cn(n[g]?.attributes?.[v.name]));let l=e._triggerDetailAttribute;l&&!a.has(l)&&a.set(l,"");let c=r("trigger_detail_attribute",t),u=a.size?s`
      <div class="select-row">
        ${x()?p:s`<label>${c}</label>`}
        ${b({label:c,cls:"detail-attribute-select",value:l,onChange:g=>e._triggerDetailAttribute=g.target.value},s`
          <option value="" ?selected=${!l}>${r("trigger_detail_none",t)}</option>
          ${[...a.entries()].sort(([g],[v])=>g.localeCompare(v)).map(([g,v])=>s`<option value=${g} ?selected=${g===l}>${v?`${g}: ${v}`:g}</option>`)}
        `)}
      </div>`:s`
      <ms-textfield class="detail-attribute-input" label=${c} .value=${l}
        @input=${g=>e._triggerDetailAttribute=g.target.value.trim()}></ms-textfield>`;return s`${u}<div class="field-help">${r("trigger_detail_attribute_help",t)}</div>`}function vn(e,t){let i=e._conditionAttrOptions[e._environmentalEntity];return ne(e,{label:r("environmental_attribute_optional",t),value:e._environmentalAttribute,suggested:i?.suggested??[],available:i?.available??[],onSelect:n=>e._environmentalAttribute=n})}function Xe(e,t,i){let n=oe({part_id:t.id,entry_id:i}),a=e._consumesParts[n],l=i?{part_id:t.id,quantity:1,entry_id:i}:{part_id:t.id,quantity:1};return s`
    <div class="consumes-row">
      ${f({cls:"consumes-check",checked:a!==void 0,onChange:c=>{let u={...e._consumesParts};if(c.target.checked)u[n]=u[n]||l;else{delete u[n];let g={...e._consumesQtyText};delete g[n],e._consumesQtyText=g}e._consumesParts=u}},s`<span>${t.name}${t.unit?` (${lt(t.unit,e._lang)})`:""}</span>`)}
      ${a!==void 0?s`<input
            class="consumes-qty"
            aria-label=${`${t.name}: ${r("quantity",e._lang)}`}
            type="number"
            min=${R[0]}
            max=${R[1]}
            step="0.01"
            .value=${de(e._consumesQtyText[n]??String(a.quantity))}
            @input=${c=>{let u=c.target.value;e._consumesQtyText={...e._consumesQtyText,[n]:u};let g=parseFloat(u.replace(",","."));Number.isFinite(g)&&g>=R[0]&&(e._consumesParts={...e._consumesParts,[n]:{...l,quantity:g}})}}
          />`:p}
    </div>
  `}function Pi(e,t){let i=n=>e._phaseDefs.find(a=>a.id===n)?.name||n;return s`
    ${w({cls:"phases-section",open:e._phasesOpen,header:r("phases_section",t)},s`
    <div class="field-help">${r("phases_hint",t)}</div>
    ${e._phaseDefs.map(n=>s`
      <div class="phase-def">
        <div class="phase-def-head">
          <ms-textfield
            label="${r("phase_name",t)}"
            .value=${n.name}
            @input=${a=>e._patchPhaseDef(n.id,{name:a.target.value})}
          ></ms-textfield>
          ${e.parts.length?s`
            ${b({label:r("spare_part",t),cls:"phase-part",value:n.partId,onChange:a=>{let l=a.target.value;e._patchPhaseDef(n.id,n.partQty?{partId:l}:{partId:l,partQty:"1"})}},s`
              <option value="">—</option>
              ${e.parts.map(a=>s`<option value=${a.id} ?selected=${a.id===n.partId}>${a.name}</option>`)}
            `)}
            ${n.partId?s`
              <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                   field to 1 and the next digit gave "13" (bug audit
                   2026-09-26 #2); an empty field saves as 1. -->
              <input class="phase-qty" aria-label=${r("quantity",t)} type="number" min=${_e[0]} step="0.01" placeholder="1" .value=${de(n.partQty)}
                @input=${a=>e._patchPhaseDef(n.id,{partQty:a.target.value})} />
            `:p}
          `:p}
          <ha-icon-button class="phase-remove" .label=${r("remove",t)} @click=${()=>e._removePhaseDef(n.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
        ${e.checklistsEnabled?s`
          <textarea
            class="checklist-textarea phase-checklist"
            rows="2"
            placeholder="${r("checklist_placeholder",t)}"
            .value=${n.checklistText}
            @input=${a=>e._patchPhaseDef(n.id,{checklistText:a.target.value})}
          ></textarea>
        `:p}
        ${f({cls:"req-option phase-req-toggle",checked:n.reqOverride,onChange:a=>e._patchPhaseDef(n.id,{reqOverride:a.target.checked})},s`<span>${r("phase_require_override",t)}</span>`)}
        ${n.reqOverride?s`
          <div class="required-completion phase-req-fields">
            ${ge.map(a=>s`
              ${f({cls:"req-option",checked:n.reqFields.includes(a),onChange:l=>{let c=l.target.checked,u=new Set(n.reqFields);c?u.add(a):u.delete(a),e._patchPhaseDef(n.id,{reqFields:[...u]})}},s`<span>${r(X[a],t)}</span>`)}
            `)}
          </div>
        `:p}
      </div>
    `)}
    <ha-button appearance="plain" @click=${e._addPhaseDef}>
      <ha-icon icon="mdi:plus"></ha-icon> ${r("phase_add",t)}
    </ha-button>
    ${e._phaseDefs.some(n=>n.name.trim())?s`
      <div class="phase-seq-label">${r("phase_sequence_label",t)}</div>
      <div class="phase-seq">
        ${e._phaseSeq.map((n,a)=>s`
          <span class="phase-chip">
            ${a+1}. ${i(n)}
            <button class="phase-chip-x" @click=${()=>{e._phaseSeq=e._phaseSeq.filter((l,c)=>c!==a)}}>✕</button>
          </span>
        `)}
        ${b({label:r("phase_sequence_add_step",t),cls:"phase-seq-add",value:"",onChange:n=>{let a=n.target.value;a&&(e._phaseSeq=[...e._phaseSeq,a]),n.target.value=""}},s`
          <option value="">+ ${r("phase_sequence_add_step",t)}</option>
          ${e._phaseDefs.filter(n=>n.name.trim()).map(n=>s`<option value=${n.id}>${n.name}</option>`)}
        `)}
      </div>
    `:p}
    `)}
  `}function Fi(e,t){return C("completion-section",r("task_section_completion",t),s`
        ${e._type==="reading"?Oi(e,t):w({cls:"details-section readings-any-type",open:e._readingsOpen,header:r("readings_any_type",t)},s`
              <p class="field-help">${r("readings_any_type_help",t)}</p>
              ${Oi(e,t)}
            `)}
        ${e.checklistsEnabled?s`
          <label class="field-label" for="checklist-textarea">${r("checklist_steps_optional",t)}</label>
          <textarea
            id="checklist-textarea"
            class="checklist-textarea"
            rows="5"
            placeholder="${r("checklist_placeholder",t)}"
            .value=${e._checklistText}
            @input=${i=>e._checklistText=i.target.value}
          ></textarea>
          <div class="field-help">${r("checklist_help",t)}</div>
        `:p}
        ${e._partsLoadFailed?s`<div class="field-help parts-load-failed">${r("parts_load_failed",t)}</div>`:p}
        ${e._isFleetTask?s`<div class="field-help parts-fleet-hint">${r("task_parts_fleet_hint",t)}</div>`:e.parts.length||e._foreignOwners.length?s`
              <div class="field">
                <label>${r("consumes_parts_label",t)}</label>
                ${e.parts.map(i=>Xe(e,i))}
                ${e._foreignOwners.length?s`
                      ${w({cls:"shared-pools",open:e._sharedPoolsOpen,header:r("shared_parts_other_objects",t)},s`
                        <div class="field-help">${r("shared_parts_help",t)}</div>
                        ${e._foreignOwners.map(i=>s`
                            <div class="shared-pool-owner">${i.name}</div>
                            ${i.parts.map(n=>Xe(e,n,i.entry_id))}
                          `)}
                      `)}
                    `:p}
              </div>
            `:p}
        <div class="field-label">${r("require_on_completion",t)}</div>
        <div class="required-completion">
          ${ge.map(i=>s`
            ${f({cls:"req-option",checked:e._requiredCompletion.includes(i),onChange:n=>e._toggleRequired(i,n.target.checked)},s`<span>${r(X[i],t)}</span>`)}
          `)}
        </div>
        ${e._availableTags.length>0?s`
            <div class="select-row">
              ${x()?p:s`<label>${r("nfc_tag_id_optional",t)}</label>`}
              ${b({label:r("nfc_tag_id_optional",t),value:e._nfcTagId,onChange:i=>e._nfcTagId=i.target.value},s`
                <option value="" ?selected=${!e._nfcTagId}>${r("no_nfc_tag",t)}</option>
                ${e._availableTags.map(i=>s`<option value=${i.id} ?selected=${i.id===e._nfcTagId}>${i.name}</option>`)}
              `)}
              <button type="button" class="link-button" @click=${e._loadTags}
                title="${r("nfc_tags_refresh",t)}">↻</button>
            </div>
          `:s`
            <ms-textfield
              label="${r("nfc_tag_id_optional",t)}"
              .value=${e._nfcTagId}
              @input=${i=>e._nfcTagId=i.target.value}
            ></ms-textfield>
            <div class="field-help">
              ${r("nfc_tags_empty_help",t)}
              <a href="/config/tags">${r("nfc_tags_open_settings",t)}</a>
              ·
              <button type="button" class="link-button" @click=${e._loadTags}>
                ${r("nfc_tags_refresh",t)}
              </button>
            </div>
          `}
        ${f({cls:"req-option",checked:e._requireTagScan,onChange:i=>e._requireTagScan=i.target.checked},s`<span>${r("require_tag_scan",t)}</span>`)}
        ${e._requireTagScan?s`<div class="field-help">${r("require_tag_scan_help",t)}</div>`:p}
        ${f({cls:"req-option",checked:!e._allowSkip,onChange:i=>e._allowSkip=!i.target.checked},s`<span>${r("disallow_skip",t)}</span>`)}
        ${e._allowSkip?p:s`<div class="field-help">${r("disallow_skip_help",t)}</div>`}
        ${fn(e,t)}
        ${$n(e,t)}
        ${xn(e,t)}
        ${Pi(e,t)}
        ${li(e,t)}
  `)}function Oi(e,t){return s`
    <ms-textfield
      class="reading-unit-field"
      label="${r("reading_unit_label",t)}"
      .value=${e._readingUnit}
      @input=${i=>e._readingUnit=i.target.value}
    ></ms-textfield>
    <div class="field-help">${r("reading_unit_help",t)}</div>
    ${bn(e,t)}
  `}function bn(e,t){let i=bt(e._readings);return s`
    <div class="readings-editor">
      <div class="field-label">${r("readings_section",t)}</div>
      <div class="field-help">${r("readings_hint",t)}</div>
      ${e._readings.map(n=>s`
        ${i.has(n.id)?s`<div class="field-help reading-dup">${r("reading_duplicate_name",t)}</div>`:p}
        <div class="reading-row">
          <ms-textfield
            class="reading-name"
            label="${r("reading_name_label",t)}"
            .value=${n.name}
            @input=${a=>e._patchReading(n.id,{name:a.target.value})}
          ></ms-textfield>
          <ms-textfield
            class="reading-unit"
            label="${r("reading_unit_short",t)}"
            .value=${n.unit||""}
            @input=${a=>e._patchReading(n.id,{unit:a.target.value})}
          ></ms-textfield>
          <ha-icon-button class="phase-remove reading-remove" .label=${r("remove",t)} @click=${()=>e._readings=e._readings.filter(a=>a.id!==n.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
      `)}
      ${e._readings.length<yt?s`
        <ha-button appearance="plain" class="reading-add"
          @click=${()=>e._readings=[...e._readings,{id:vt(),name:"",unit:e._readings.length?e._readings[e._readings.length-1].unit:e._readingUnit}]}>
          <ha-icon icon="mdi:plus"></ha-icon> ${r("reading_add",t)}
        </ha-button>`:p}
    </div>
  `}function fn(e,t){let i=e._siblingTasks,n=i.some(l=>l.id===e._onFailDue)?e._onFailDue:"",a=(l,c)=>{e._onFailPause=c?[...e._onFailPause.filter(u=>u!==l),l]:e._onFailPause.filter(u=>u!==l)};return s`
    ${f({cls:"req-option ask-result-switch",checked:e._askResult,onChange:l=>e._askResult=l.target.checked},s`<span>${r("ask_result_label",t)}</span>`)}
    ${e._askResult?s`
          <div class="field-help">${r("ask_result_help",t)}</div>
          ${i.length?s`
                <div class="select-row on-fail-due">
                  ${x()?p:s`<label>${r("on_fail_label",t)}</label>`}
                  ${b({label:r("on_fail_label",t),value:n,onChange:l=>e._onFailDue=l.target.value},s`
                    <option value="" ?selected=${!n}>${r("on_fail_none",t)}</option>
                    ${i.map(l=>s`<option value=${l.id} ?selected=${l.id===n}>${l.name}</option>`)}
                  `)}
                </div>
                ${n?s`
                      <div class="field-label">${r("on_fail_pause_label",t)}</div>
                      <div class="required-completion on-fail-pause">
                        ${f({cls:"req-option on-fail-pause-self",checked:e._onFailPauseSelf,onChange:l=>e._onFailPauseSelf=l.target.checked},s`<span>${r("on_fail_pause_self",t)}</span>`)}
                        ${i.filter(l=>l.id!==n).map(l=>s`
                          ${f({cls:"req-option",checked:e._onFailPause.includes(l.id),onChange:c=>a(l.id,c.target.checked)},s`<span>${l.name}</span>`)}
                        `)}
                      </div>
                      <div class="field-help">${r("on_fail_help",t)}</div>
                    `:p}
              `:s`<div class="field-help on-fail-no-tasks">${r("on_fail_no_tasks",t)}</div>`}
        `:p}
  `}function $n(e,t){let i=Qe(e),n=e._requiredCompletion.filter(l=>!i[l]),a=!!e._checklistText.trim()||e._readings.length>0||!!e._readingUnit.trim();return s`
    ${f({cls:"req-option quick-complete-switch",checked:e._quickOn,onChange:l=>e._quickOn=l.target.checked},s`<span>${r("quick_complete_label",t)}</span>`)}
    ${e._quickOn?s`
          <div class="field-help">${r("quick_complete_help",t)}</div>
          ${n.length?s`<div class="field-help quick-complete-note">${r("quick_complete_needs_dialog",t).replace("{fields}",n.map(l=>r(X[l],t)).join(", "))}</div>`:p}
          ${e._requireTagScan?s`<div class="field-help quick-complete-note">${r("quick_complete_tag_hint",t)}</div>`:p}
          ${a?s`<div class="field-help">${r("quick_complete_not_asked",t)}</div>`:p}
          ${w({cls:"ca-section quick-complete-values",open:e._qcValuesOpen,header:r("quick_complete_values",t)},s`
            <p class="field-help">${r("quick_complete_values_help",t)}</p>
            <ms-textfield
              label="${r("quick_complete_defaults_notes",t)}"
              .value=${e._qcNotes}
              @input=${l=>{e._qcNotes=l.target.value}}
            ></ms-textfield>
            <div class="qc-cost">
              <span class="qc-cost-label">${r("quick_complete_defaults_cost",t)}</span>
              <ms-cost-input .lang=${t} .value=${e._qcCost}
                @value-changed=${l=>{e._qcCost=l.detail.value}}></ms-cost-input>
            </div>
            <ms-textfield
              label="${r("quick_complete_defaults_duration",t)}"
              type="number" min="0" step="1"
              .value=${e._qcDuration}
              @input=${l=>{e._qcDuration=l.target.value}}
            ></ms-textfield>
            ${b({label:r("was_maintenance_needed",t),cls:"qc-feedback",value:e._qcFeedback,onChange:l=>{e._qcFeedback=l.target.value}},s`
              <option value="">${r("quick_complete_defaults_feedback_none",t)}</option>
              <option value="needed">${r("quick_complete_defaults_feedback_needed",t)}</option>
              <option value="not_needed">${r("quick_complete_defaults_feedback_not_needed",t)}</option>
              <option value="not_sure">${r("feedback_not_sure",t)}</option>
            `)}
          `)}
        `:p}
  `}function xn(e,t){return s`
    <div class="field complete-when-field">
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${r("complete_when",t)}"
          placeholder="binary_sensor.washer_door"
          .value=${e._completeWhenEntity}
          @input=${i=>e._completeWhenEntity=i.target.value.trim()}
        ></ms-textfield>
      `:s`
        <ha-form
          class="entity-picker-form"
          .hass=${e.hass}
          .schema=${[{name:"complete_when",selector:{entity:{}}}]}
          .data=${{complete_when:e._completeWhenEntity}}
          .computeLabel=${()=>r("complete_when",t)}
          @value-changed=${i=>{let n=(i.detail.value.complete_when||"").trim();n!==e._completeWhenEntity&&(e._completeWhenState=""),e._completeWhenEntity=n}}
        ></ha-form>`}
      ${e._completeWhenEntity?ki(e,{label:r("complete_when_state",t),value:e._completeWhenState,entityId:e._completeWhenEntity,onInput:i=>e._completeWhenState=i}):p}
      ${e._completeWhenEntity?s`
        <ms-textfield
          class="complete-when-for"
          label="${r("for_at_least_minutes",t)}"
          type="number"
          min="0"
          max=${Q[1]}
          .value=${e._completeWhenFor}
          @input=${i=>e._completeWhenFor=i.target.value}
        ></ms-textfield>
        ${f({cls:"req-option complete-when-any-time",checked:e._completeWhenAnyTime,onChange:i=>e._completeWhenAnyTime=i.target.checked},s`<span>${r("complete_when_any_time",t)}</span>`)}
      `:p}
      <div class="field-help">${r("complete_when_help",t)}</div>
    </div>
  `}function Ri(e,t){return s`
        ${e._taskId===null&&e._objectChoices.length>0?s`
          <div class="select-row">
            ${x()?p:s`<label>${r("object",t)}</label>`}
            ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._onFailDue="",e._onFailPause=[],e._loadParts(),e._loadForeignPools()}},s`
              ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
            `)}
          </div>
        `:p}
        <ms-textfield
          label="${r("task_name",t)}"
          required
          .value=${e._name}
          @input=${i=>e._name=i.target.value}
        ></ms-textfield>
        <div class="select-row">
          ${x()?p:s`<label>${r("maintenance_type",t)}</label>`}
          ${b({label:r("maintenance_type",t),value:e._type,onChange:i=>e._type=i.target.value},s`
            ${me.map(i=>s`<option value=${i} ?selected=${i===e._type}>${r(i,t)}</option>`)}
          `)}
        </div>
        <ms-textfield
          label="${r("notes_optional",t)}"
          multiline
          .rows=${3}
          .helper=${r("notes_markdown_hint",t)}
          .value=${e._notes}
          @input=${i=>e._notes=i.target.value}
        ></ms-textfield>
        ${En(e,t)}
        ${f({cls:"toggle-row",checked:e._enabled,onChange:i=>e._enabled=i.target.checked},s`${r("task_enabled",t)}`)}
  `}function En(e,t){return s`
    ${w({cls:"details-section",open:e._detailsOpen,header:r("task_section_details",t)},s`
      <div class="select-row">
        ${x()?p:s`<label>${r("priority",t)}</label>`}
        ${b({label:r("priority",t),value:e._priority,onChange:i=>e._priority=i.target.value},s`
          ${Vt.map(i=>s`<option value=${i} ?selected=${i===e._priority}>${r("priority_"+i,t)}</option>`)}
        `)}
      </div>
      <ms-textfield
        label="${r("labels",t)}"
        placeholder="${r("labels_placeholder",t)}"
        helper="${r("labels_help",t)}"
        .value=${e._labels}
        @input=${i=>e._labels=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${r("documentation_url_optional",t)}"
        .value=${e._documentationUrl}
        @input=${i=>e._documentationUrl=i.target.value}
      ></ms-textfield>
      <ha-icon-picker
        .hass=${e.hass}
        label="${r("custom_icon_optional",t)}"
        .value=${e._customIcon}
        @value-changed=${i=>e._customIcon=i.detail.value||""}
      ></ha-icon-picker>
    `)}
  `}var Tn={cleaning:"mdi:broom",inspection:"mdi:magnify",replacement:"mdi:swap-horizontal",calibration:"mdi:tune",service:"mdi:wrench",reading:"mdi:counter",custom:"mdi:wrench-clock"},kn="mdi:wrench-clock",Ze=e=>e&&Tn[e]||kn;function qi(e,t){return C("notifications-section",r("task_section_notifications",t),s`
        ${f({cls:"req-option",checked:!e._notifyEnabled,onChange:i=>e._notifyEnabled=!i.target.checked},s`<span>${r("no_notifications",t)}</span>`)}
        ${e._notifyEnabled?p:s`<div class="field-help">${r("no_notifications_help",t)}</div>`}
        <ha-icon-picker
          class="notify-icon-picker"
          .hass=${e.hass}
          label="${r("notify_icon",t)}"
          .value=${e._notifyIcon}
          @value-changed=${i=>e._notifyIcon=i.detail.value||""}
        ></ha-icon-picker>
        <div class="field-help notify-icon-help">
          <ha-icon icon=${e._notifyIcon.trim()||Ze(e._type)}></ha-icon>
          ${r("notify_icon_hint",t).replace("{default}",Ze(e._type))}
        </div>
        ${wn(e,t)}
  `)}function wn(e,t){let i=qt.filter(n=>n!=="triggered"||e._scheduleType==="sensor_based"||!!e._notifyTexts.triggered);return w({cls:"notify-texts",open:e._notifyTextsOpen,header:r("notify_texts",t)},s`
    <p class="field-help">${r("notify_texts_hint",t)}</p>
    ${i.map(n=>s`
      <div class="notify-text" data-kind=${n}>
        <div class="notify-text-kind">${r(n,t)}</div>
        <ms-textfield class="notify-text-title" label=${r("notify_texts_title",t)} .value=${e._notifyTexts[n]?.title??""}
          @input=${a=>e._setNotifyText(n,"title",a.target.value)}></ms-textfield>
        <ms-textfield class="notify-text-message" label=${r("notify_texts_message",t)} multiline .rows=${2} .value=${e._notifyTexts[n]?.message??""}
          @input=${a=>e._setNotifyText(n,"message",a.target.value)}></ms-textfield>
        <div class="field-help">${r("notify_texts_placeholders",t).replace("{list}",qe[n].map(a=>`{${a}}`).join(" "))}${De[n]?` ${r(De[n],t)}`:""}${qe[n].includes("days_since")?` ${r("notify_texts_days_since_hint",t)}`:""}</div>
      </div>`)}
  `)}function Di(e,t){let i=e._assigneePool.length>=2&&e._rotationStrategy===Mt;return C("people-section",r("task_section_people",t),s`
        ${i?s`<div class="field-help weekday-responsible">${r("rotation_weekday_responsible",t)}</div>`:s`<div class="select-row">
          ${x()?p:s`<label>${r("responsible_user",t)}</label>`}
          ${b({label:r("responsible_user",t),value:e._responsibleUserId||"",onChange:n=>{let a=n.target.value;e._responsibleUserId=a||null}},s`
            <option value="" ?selected=${!e._responsibleUserId}>${r("no_user_assigned",t)}</option>
            ${e._availableUsers.map(n=>s`<option value=${n.id} ?selected=${n.id===e._responsibleUserId}>${n.name}</option>`)}
          `)}
        </div>`}
        ${e._availableUsers.length>=2?s`
          <div class="field">
            <label>${r("task_shared_with",t)}</label>
            <div class="field-help">${r("task_shared_with_help",t)}</div>
            ${e._responsibleUserId&&e._assigneePool.length>0&&!(e._assigneePool.length>=2&&e._rotationStrategy)?s`<div class="field-help shared-responsible-wins">${r("task_shared_responsible_wins",t)}</div>`:p}
            <div class="assignee-pool">
              ${e._availableUsers.map(n=>s`
                ${f({cls:"pool-item",checked:e._assigneePool.includes(n.id),onChange:()=>e._toggleAssignee(n.id)},s`<span>${n.name}</span>`)}`)}
            </div>
          </div>
          ${e._assigneePool.length>=2?s`
            <div class="select-row">
              ${x()?p:s`<label>${r("rotation_strategy",t)}</label>`}
              ${b({label:r("rotation_strategy",t),value:e._rotationStrategy,onChange:n=>e._rotationStrategy=n.target.value},s`
                <option value="" ?selected=${!e._rotationStrategy}>${r("rotation_none",t)}</option>
                ${Gt.map(n=>s`<option value=${n} ?selected=${n===e._rotationStrategy}>${r("rotation_"+n,t)}</option>`)}
              `)}
            </div>
            ${i?In(e,t):p}`:p}
        `:p}
  `)}function In(e,t){let i=V(e._weekdayAssignees,e._assigneePool),n=e._scheduleType==="weekdays"&&e._weekdays.length?[0,1,2,3,4,5,6].filter(l=>!e._weekdays.includes(l)):[],a=jt(i.map((l,c)=>n.includes(c)?"-":l),t);return s`
    <div class="field weekday-rotation">
      <div class="field-help">${r("rotation_weekday_hint",t)}</div>
      ${e._assigneePool.map(l=>s`
        <div class="weekday-rotation-row" data-user=${l}>
          <span class="weekday-rotation-name">${e._userName(l)}</span>
          ${Nt({lang:t,selected:i.flatMap((c,u)=>c===l?[u]:[]),disabled:n,label:e._userName(l),onToggle:c=>e._weekdayAssignees=Ut(i,c,l)})}
        </div>`)}
      ${a?s`<div class="field-help weekday-rotation-rest">${a}</div>`:p}
    </div>`}function Sn(e){return Array.from({length:7},(t,i)=>Ce(i,e,"short"))}function Mi(e){return Array.from({length:12},(t,i)=>ot(i,e,"short"))}function Ui(e,t){return C("schedule-section",r("task_section_schedule",t),s`
        <div class="select-row">
          ${x()?p:s`<label>${r("schedule_type",t)}</label>`}
          ${b({label:r("schedule_type",t),value:e._scheduleType,onChange:i=>e._setScheduleType(i.target.value)},s`
            ${Qt.map(i=>s`<option value=${i} ?selected=${i===e._scheduleType}>${r(i,t)}</option>`)}
          `)}
        </div>
        ${e._scheduleType==="time_based"?s`
              <ms-textfield
                label="${r("interval_value",t)}"
                type="number"
                .value=${e._intervalDays}
                @input=${i=>e._intervalDays=i.target.value}
              ></ms-textfield>
              ${Le(e)?s`<div class="field-help interval-required">${r("interval_required",t)}</div>`:p}
              ${Ie(e)}
              <div class="select-row">
                ${x()?p:s`<label>${r("interval_anchor",t)}</label>`}
                ${b({label:r("interval_anchor",t),value:e._intervalAnchor,onChange:i=>e._intervalAnchor=i.target.value},s`
                  <option value="completion" ?selected=${e._intervalAnchor==="completion"}>${r("anchor_completion",t)}</option>
                  <option value="planned" ?selected=${e._intervalAnchor==="planned"}>${r("anchor_planned",t)}</option>
                `)}
                <div class="field-help anchor-help">${r("interval_anchor_hint",t)}</div>
              </div>
            `:p}
        ${Cn(e)}
        ${e._scheduleType==="one_time"||Ge(e)?s`
              <ms-date-field
                class="due-date-field"
                kind="date"
                .hass=${e.hass}
                .lang=${t}
                label="${r("due_date",t)}"
                .value=${e._dueDate}
                @value-changed=${i=>e._dueDate=i.detail.value}
              ></ms-date-field>
            `:p}
        ${e.scheduleTimeEnabled&&he.includes(e._scheduleType)?s`
          ${f({cls:"checkbox-row schedule-time-toggle",checked:e._scheduleTimeOn,onChange:i=>e._scheduleTimeOn=i.target.checked},s`<span>${r("schedule_time_toggle",t)}</span>`)}
          ${e._scheduleTimeOn?s`
            <ms-date-field
              kind="time"
              .hass=${e.hass}
              .lang=${t}
              .value=${e._scheduleTime}
              helper="${r("schedule_time_help",t)}"
              @value-changed=${i=>e._scheduleTime=i.detail.value}
            ></ms-date-field>
          `:p}
        `:p}
        ${An(e)}
        ${Hn(e)}
        <ms-date-field
          kind="date"
          clearable
          .hass=${e.hass}
          .lang=${t}
          label="${r("last_performed_optional",t)}"
          .value=${e._lastPerformed}
          @value-changed=${i=>e._lastPerformed=i.detail.value}
        ></ms-date-field>
        <ms-textfield
          label="${r("warning_days",t)}"
          type="number"
          min=${Fe[0]}
          max=${Fe[1]}
          .value=${e._warningDays}
          @input=${i=>e._warningDays=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${r("earliest_completion_days",t)}"
          helper="${r("earliest_completion_days_help",t)}"
          type="number"
          .value=${e._earliestCompletionDays}
          @input=${i=>e._earliestCompletionDays=i.target.value}
        ></ms-textfield>
        ${Pn(e,t)}
  `)}function Cn(e){let t=e._lang,i=Sn(t);if(e._scheduleType==="weekdays")return s`
      <label class="field-label">${r("recurrence_on_days",t)}</label>
      <div class="weekday-chips">
        ${i.map((n,a)=>s`
          <button
            type="button"
            class="weekday-chip ${e._weekdays.includes(a)?"selected":""}"
            @click=${()=>e._toggleWeekday(a)}
          >${n}</button>`)}
      </div>
      ${ze(e)?s`<div class="field-help weekdays-required">${r("weekdays_required",t)}</div>`:p}
      ${Se(e)}`;if(e._scheduleType==="nth_weekday"){let n=[["1",r("ord_1",t)],["2",r("ord_2",t)],["3",r("ord_3",t)],["4",r("ord_4",t)],["5",r("ord_5",t)],["-1",r("ord_last",t)]];return s`
      <div class="select-row">
        ${x()?p:s`<label>${r("recurrence_occurrence",t)}</label>`}
        ${b({label:r("recurrence_occurrence",t),value:e._nth,onChange:a=>e._nth=a.target.value},s`
          ${n.map(([a,l])=>s`<option value=${a} ?selected=${a===e._nth}>${l}</option>`)}
        `)}
      </div>
      <div class="select-row">
        ${x()?p:s`<label>${r("recurrence_weekday",t)}</label>`}
        ${b({label:r("recurrence_weekday",t),value:e._nthWeekday,onChange:a=>e._nthWeekday=a.target.value},s`
          ${i.map((a,l)=>s`<option value=${String(l)} ?selected=${String(l)===e._nthWeekday}>${a}</option>`)}
        `)}
      </div>
      ${Ni(e)}
      ${Se(e)}`}return e._scheduleType==="calendar"?s`
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${r("calendar_entity_label",t)}"
          helper="${r("calendar_entity_hint",t)}"
          .value=${e._calendarEntity}
          @input=${n=>e._calendarEntity=n.target.value.trim()}
        ></ms-textfield>
      `:s`
        <ha-form
          class="entity-picker-form calendar-entity-form"
          .hass=${e.hass}
          .schema=${[{name:"calendar_entity",selector:{entity:{domain:"calendar"}}}]}
          .data=${{calendar_entity:e._calendarEntity}}
          .computeLabel=${()=>r("calendar_entity_label",t)}
          .computeHelper=${()=>r("calendar_entity_hint",t)}
          @value-changed=${n=>{e._calendarEntity=(n.detail.value.calendar_entity||"").trim()}}
        ></ha-form>`}
      ${Se(e)}`:e._scheduleType==="day_of_month"?s`
      ${e._domLastDay?p:s`
        <ms-textfield
          label="${r("recurrence_day",t)}"
          type="number"
          min="1"
          max="31"
          .value=${e._domDay}
          @input=${n=>e._domDay=n.target.value}
        ></ms-textfield>`}
      ${f({cls:"checkbox-row",checked:e._domLastDay,onChange:n=>e._domLastDay=n.target.checked},s`<span>${r("recurrence_last_day",t)}</span>`)}
      ${f({cls:"checkbox-row",checked:e._domBusiness,onChange:n=>e._domBusiness=n.target.checked},s`<span>${r("recurrence_business_day",t)}</span>`)}
      ${Ni(e)}
      ${Se(e)}`:p}function Ni(e){let t=e._lang;return s`
    <label class="field-label">${r("recurrence_months_label",t)}</label>
    <div class="field-help">${r("recurrence_months_hint",t)}</div>
    <div class="weekday-chips season-chips cal-month-chips">
      ${Mi(t).map((i,n)=>s`
        <button
          type="button"
          class="season-chip ${e._calMonths.includes(n+1)?"selected":""}"
          @click=${()=>e._toggleCalMonth(n+1)}
        >${i}</button>`)}
    </div>`}function Se(e){let t=e._lang;return s`
    <ms-textfield
      label="${r("recurrence_offset",t)}"
      helper="${r("recurrence_offset_help",t)}"
      type="number"
      min=${-L}
      max=${L}
      .value=${e._calOffset}
      @input=${i=>e._calOffset=i.target.value}
    ></ms-textfield>`}function An(e){let t=e._lang;if(!(e._scheduleType==="time_based"||H.includes(e._scheduleType)||e._scheduleType==="sensor_based"&&parseInt(e._intervalDays,10)>0))return p;let n=Mi(t);return s`
    <label class="field-label">${r("season_window_label",t)}</label>
    <div class="field-help">${r("season_window_hint",t)}</div>
    <div class="weekday-chips season-chips">
      ${n.map((a,l)=>s`
        <button
          type="button"
          class="season-chip ${e._seasonMonths.includes(l+1)?"selected":""}"
          @click=${()=>e._toggleSeasonMonth(l+1)}
        >${a}</button>`)}
    </div>

    <label class="field-label">${r("series_end_label",t)}</label>
    <div class="select-row">
      ${b({label:r("series_end_label",t),value:e._endsMode,onChange:a=>e._endsMode=a.target.value},s`
        <option value="never" ?selected=${e._endsMode==="never"}>${r("series_end_never",t)}</option>
        <option value="count" ?selected=${e._endsMode==="count"}>${r("series_end_after_count",t)}</option>
        <option value="until" ?selected=${e._endsMode==="until"}>${r("series_end_until",t)}</option>
      `)}
    </div>
    ${e._endsMode==="count"?s`
      <!-- max: MAX_SERIES_COUNT (const.py), what the history can count. -->
      <ms-textfield
        label="${r("series_end_count_label",t)}"
        type="number" min="1" max="500"
        .value=${e._endsCount}
        @input=${a=>e._endsCount=a.target.value}
      ></ms-textfield>`:p}
    ${e._endsMode==="until"?s`
      <ms-date-field
        kind="date"
        .hass=${e.hass}
        .lang=${t}
        label="${r("series_end_until_label",t)}"
        .value=${e._endsUntil}
        @value-changed=${a=>e._endsUntil=a.detail.value}
      ></ms-date-field>`:p}
  `}function Hn(e){if(e._schedulePreview.length===0)return p;let t=e._lang,i=e.scheduleTimeEnabled&&e._scheduleTimeOn&&e._scheduleTime?` ${e._scheduleTime}`:"",n=e._schedulePreview.map((l,c)=>{let u=new Date(`${l}T12:00:00`).getDay();return`${Ce(u===0?6:u-1,t,"short")} ${se(l,t)}${c===0?i:""}`}).join(" \xB7 "),a=e._scheduleType==="time_based"&&e._intervalAnchor==="completion"?s`<div class="field-help">${r("schedule_preview_ontime",t)}</div>`:p;return s`
    <div class="trigger-live-hint schedule-preview">
      ${r("schedule_preview_title",t)}: ${n}${e._schedulePreviewEnded?s` <span class="field-help">${r("schedule_preview_ends",t)}</span>`:p}
      ${a}
    </div>
  `}function Pn(e,t){return e._scheduleType==="one_time"||e._scheduleType==="manual"?p:!e.adaptiveFeature&&!e._adaptiveWasEnabled?p:s`
    ${w({cls:"adaptive-section",open:e._adaptiveOpen,header:r("adaptive_section_title",t)},s`
      ${f({checked:e._adaptiveEnabled,onChange:i=>e._adaptiveEnabled=i.target.checked},s`${r("adaptive_enabled",t)}`)}
      ${e._adaptiveEnabled?s`
        <ms-textfield
          label="${r("adaptive_min_interval",t)}"
          type="number"
          min="1"
          .value=${e._adaptiveMin}
          @input=${i=>e._adaptiveMin=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${r("adaptive_max_interval",t)}"
          type="number"
          min="1"
          .value=${e._adaptiveMax}
          @input=${i=>e._adaptiveMax=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${r("adaptive_ewa_alpha",t)}"
          type="number"
          min=${z[0]}
          max=${z[1]}
          step="0.1"
          .value=${e._adaptiveAlpha}
          @input=${i=>e._adaptiveAlpha=i.target.value}
        ></ms-textfield>
        ${e.seasonalFeature?s`${f({checked:e._adaptiveSeasonal,onChange:i=>e._adaptiveSeasonal=i.target.checked},s`${r("adaptive_seasonal_enabled",t)}`)}`:p}
        ${f({checked:e._adaptivePrediction,onChange:i=>e._adaptivePrediction=i.target.checked},s`${r("adaptive_prediction_enabled",t)}`)}
      `:p}
    `)}
  `}function Wi(e,t){return C("todo-section",r("task_section_todo",t),s`${On(e,t)}`)}function On(e,t){let i=e._objectMirrorLists,n=i.length?i:e.mirrorTodoDefault,a=Fn(e,t);if(!n.length)return s`
        <div class="field mirror-todo-field">
          ${ji(e,t)}
          <div class="field-help">${r("task_mirror_todo_hint",t)}</div>
          ${a}
        </div>`;let l=n.map(u=>A(e.hass,u)).join(", "),c={default:r(i.length?"task_mirror_todo_object":"task_mirror_todo_default",t).replace("{lists}",l),own:r("task_mirror_todo_own",t),none:r("task_mirror_todo_none",t)};return s`
        <div class="field mirror-todo-field">
          <div class="mirror-todo-choice" role="radiogroup" aria-label=${r("task_mirror_todo",t)}>
            <div class="field-label">${r("task_mirror_todo",t)}</div>
            ${Object.keys(c).map(u=>s`
              <label class="mirror-todo-option">
                <input type="radio" name="mirror-todo" value=${u} .checked=${e._mirrorTodoMode===u}
                  @change=${()=>e._mirrorTodoMode=u} />
                ${c[u]}
              </label>
            `)}
          </div>
          ${e._mirrorTodoMode==="own"?ji(e,t):p}
          ${e._mirrorTodoMode!=="none"?s`<div class="field-help">${r("task_mirror_todo_hint",t)}</div>`:p}
          ${e._mirrorTodoMode!=="none"?a:p}
        </div>`}function Fn(e,t){let i=[e._responsibleUserId?[e._responsibleUserId]:e._assigneePool].flat().map(a=>e.todoPersonLists[a]).filter(a=>!!a);if(!i.length)return p;let n=[...new Set(i)].map(a=>A(e.hass,a)).join(", ");return s`<div class="field-help mirror-todo-people">${r("task_mirror_todo_people",t).replace("{lists}",n)}</div>`}function ji(e,t){return s`
          ${e._entityPickerFallback?s`
            <ms-textfield
              label="${r("task_mirror_todo",t)}"
              placeholder="todo.family, todo.kids"
              .value=${e._mirrorTodoEntities.join(", ")}
              @input=${i=>{e._mirrorTodoEntities=Re(e.hass,i.target.value.split(",").map(n=>n.trim()))}}
            ></ms-textfield>
          `:s`
            <ha-form
              class="entity-picker-form"
              .hass=${e.hass}
              .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:At(e.hass)}}}]}
              .data=${{mirror_todo_entities:e._mirrorTodoEntities}}
              .computeLabel=${()=>r("task_mirror_todo",t)}
              @value-changed=${i=>{e._mirrorTodoEntities=Re(e.hass,i.detail.value.mirror_todo_entities||[])}}
            ></ha-form>`}
          <div class="field-help mirror-todo-max">${r("task_mirror_todo_max",t).replace("{max}",String(Ct))}</div>`}var Rn="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",qn="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";function Li(e,t){let i=Wt(xe(e),{lang:t,entityName:v=>A(e.hass,v),userName:v=>e._userName(v),stateWords:(v,y,m)=>M(e.hass,v,y,m)}),n=new Map(i.map(v=>[v.id,v])),a=[{title:r("task_section_task",t),ids:["task"]},{title:r("task_section_schedule",t),ids:["schedule","trigger"],add:!0},{title:r("task_section_completion",t),ids:["completion"]},{title:r("task_section_people",t),ids:["people"]},{title:r("task_section_notifications",t),ids:["notifications"]},{title:r("task_section_todo",t),ids:["todo"]}],l=0,c=1,u=[];for(let v of a){l+=2,u.push(s`<h3 class="rules-group-title" style="order:${l}">${v.title}</h3>`);for(let y of v.ids){let m=n.get(y);if(!m)continue;l+=2,e._ruleSel===y&&(c=l+1);let h=e._ruleSel===y;u.push(s`
        <div class="rule-row ${h?"selected":""}" data-row=${m.id} style="order:${l}">
          <button type="button" class="rule-main" aria-expanded=${h?"true":"false"} @click=${()=>e._selectRule(m.id)}>
            <ha-icon icon=${m.icon}></ha-icon>
            <span class="rule-text">
              <span class="rule-sentence">${m.text}</span>
              ${m.chips.map($=>s`<span class="rule-chip">${$}</span>`)}
              ${m.badges.length?s`<span class="rule-badges">${m.badges.map($=>s`<span class="rule-badge">${$}</span>`)}</span>`:p}
            </span>
          </button>
          ${m.removable?s`
            <ha-icon-button class="rule-remove" .path=${Rn} .label=${r("remove",t)} title=${r("remove",t)}
              @click=${()=>e._removeRule(m.id)}></ha-icon-button>`:p}
        </div>`)}v.add&&(l+=2,e._ruleSel==="add"&&(c=l+1),u.push(s`
        <button type="button" class="rule-add" style="order:${l}" aria-expanded=${e._ruleSel==="add"?"true":"false"}
          @click=${()=>e._selectRule("add")}>
          <ha-icon icon="mdi:plus"></ha-icon>${r("beta_rules_add_rule",t)}
        </button>`))}let g=e._ruleSel;return s`
    <div class="rules-layout">
      ${u}
      <aside class="rules-sidebar ${g?"open":""}" style="order:${c}" aria-label=${g?Bi(g,t):r("beta_rules_select_hint",t)}>
        ${g?s`
              <div class="sidebar-head">
                <ha-icon-button .path=${qn} .label=${r("close",t)} @click=${()=>e._selectRule(null)}></ha-icon-button>
                <span class="sidebar-title">${Bi(g,t)}</span>
              </div>
              <div class="sidebar-body">${Dn(e,g,t)}</div>`:s`<div class="sidebar-hint">${r("beta_rules_select_hint",t)}</div>`}
      </aside>
    </div>`}function Bi(e,t){switch(e){case"task":return r("task_section_task",t);case"schedule":return r("task_section_schedule",t);case"trigger":return r("task_section_trigger",t);case"completion":return r("task_section_completion",t);case"people":return r("task_section_people",t);case"notifications":return r("task_section_notifications",t);case"todo":return r("task_section_todo",t);default:return r("beta_rules_add_rule",t)}}function Dn(e,t,i){switch(t){case"task":return Ri(e,i);case"schedule":return Ui(e,i);case"trigger":return Hi(e,i);case"completion":return Fi(e,i);case"people":return Di(e,i);case"notifications":return qi(e,i);case"todo":return Wi(e,i);default:return Nn(e,i)}}function Nn(e,t){let i=s`
    <div class="add-tabs" role="tablist" aria-label=${r("beta_rules_add_rule",t)}>
      <button type="button" role="tab" class="add-tab-type" aria-selected=${e._addTab==="type"?"true":"false"}
        @click=${()=>{e._addTab="type"}}>${r("beta_rules_by_type",t)}</button>
      <button type="button" role="tab" class="add-tab-device" aria-selected=${e._addTab==="device"?"true":"false"}
        @click=${()=>{e._addTab="device",e._loadObjectDevice()}}>${r("beta_rules_by_device",t)}</button>
    </div>`;if(e._addTab==="type"){let y=Bt({scheduleType:e._scheduleType,intervalDays:e._intervalDays,triggerType:e._triggerType,dueDate:e._scheduleType==="sensor_based"?P(e):e._dueDate,canTemplate:!!e.hass?.user?.is_admin}),m=h=>{let $=Mn(e,h,t);return s`
        <button type="button" class="add-choice" data-kind=${h.kind} data-value=${h.value} @click=${()=>e._applyChoice(h)}>
          <ha-icon icon=${h.icon}></ha-icon>
          <span class="add-choice-text">
            <span>${h.kind==="trigger"?U(h.value,t):r(h.value,t)}</span>
            ${$?s`<span class="add-choice-note">${$}</span>`:p}
          </span>
        </button>`};return s`${i}
      <div class="add-group">${r("task_section_schedule",t)}</div>
      ${y.filter(h=>h.kind==="schedule").map(m)}
      ${y.some(h=>h.kind==="trigger")?s`<div class="add-group">${r("task_section_trigger",t)}</div>`:p}
      ${y.filter(h=>h.kind==="trigger").map(m)}`}let n=e._objectDevice;if(n===null||n.entryId!==e._entryId)return s`${i}<div class="field-help">…</div>`;if(!n.deviceId&&!n.areaId)return s`${i}<div class="field-help beta-no-device">${r("beta_rules_no_device",t)}</div>`;let a=zt(e.hass,{deviceId:n.deviceId,areaId:n.areaId,ownPlatform:"maintenance_supporter"});if(!a.length)return s`${i}<div class="field-help beta-no-device">${r(n.deviceId?"beta_rules_no_device_entities":"beta_rules_no_area_entities",t)}</div>`;let l=n.areaId||(n.deviceId?e.hass.devices?.[n.deviceId]?.area_id:null)||"",c=e.hass.areas?.[l]?.name||l,u=a.some(y=>y.group==="device"),g=e._scheduleType==="sensor_based"&&e._triggerType==="template",v=(y,m)=>{if(m>0&&a[m-1].group===y.group)return p;let h=y.group==="device"?r("beta_rules_group_device",t):r(u?"beta_rules_group_area_more":"beta_rules_group_area",t).replace("{area}",c);return s`<div class="add-group device-group" data-group=${y.group}>${h}</div>`};return s`${i}
    ${a.map((y,m)=>s`${v(y,m)}
      <div class="device-entity" data-entity=${y.entityId} data-group=${y.group}>
        <div class="device-entity-name">${y.name}</div>
        <div class="device-entity-choices">
          ${Lt(y).filter(h=>!g||h.target==="done_when").map(h=>s`
            <button type="button" class="add-choice" data-target=${h.target} data-type=${h.triggerType??""} @click=${()=>e._applySuggestion(h)}>
              <ha-icon icon=${h.icon}></ha-icon>
              <span>${h.target==="done_when"?r("beta_rules_done_when_suggest",t):U(h.triggerType??"",t)}</span>
            </button>`)}
        </div>
      </div>`)}`}function Mn(e,t,i){return t.effect==="replace"?r("beta_rules_replaces",i):t.effect==="combine"?r("beta_rules_combines",i):t.effect==="safety"?r(P(e)||q(e)?"beta_rules_replaces":"beta_rules_adds_safety",i):""}function zi(e,t){let i=(n,a,l,c,u)=>s`
    <button type="button" class="chooser-item ${n}" @click=${u}>
      <ha-icon icon=${a}></ha-icon>
      <span class="chooser-text">
        <span class="chooser-title">${l}</span>
        <span class="chooser-desc">${c}</span>
      </span>
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </button>`;return s`
    ${Un(e,t)}
    <div class="chooser">
      ${i("chooser-scratch","mdi:pencil",r("beta_new_scratch",t),r("beta_new_scratch_desc",t),()=>{e._betaStep="form",e._ruleSel="task"})}
      ${i("chooser-sensor","mdi:auto-fix",r("beta_new_from_sensor",t),r("beta_new_from_sensor_desc",t),()=>{e._betaStep="form",e._ruleSel="add",e._addTab="device",e._loadObjectDevice()})}
      ${i("chooser-template","mdi:text-box-outline",r("templates_from",t),r("beta_new_from_template_desc",t),()=>{e._betaStep="template",e._chooserFilter="",e._loadTemplateChoices()})}
      ${i("chooser-copy","mdi:content-copy",r("beta_new_copy",t),r("beta_new_copy_desc",t),()=>{e._betaStep="copy",e._chooserFilter="",e._loadCopyChoices()})}
    </div>`}function Un(e,t){return e._taskId!==null||e._objectChoices.length===0?p:s`
    <div class="select-row">
      ${x()?p:s`<label>${r("object",t)}</label>`}
      ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._loadParts(),e._loadForeignPools()}},s`
        ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
      `)}
    </div>`}function Vi(e,t){return s`<input type="search" class="chooser-search" aria-label=${r("beta_new_search",t)} placeholder=${r("beta_new_search",t)}
    .value=${e._chooserFilter} @input=${i=>{e._chooserFilter=i.target.value}} />`}function Gi(e,t){if(e._templateChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._templateChoices.filter(a=>!i||`${a.name} ${a.template}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Vi(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>s`
        <button type="button" class="chooser-item template-task" @click=${()=>e._applyTemplateTask(a)}>
          <ha-icon icon=${a.schedule_type==="sensor_based"?"mdi:gauge":"mdi:calendar-sync"}></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.name}</span>
            <span class="chooser-desc">${a.template}${a.schedule?s` · ${dt({schedule:a.schedule},t)}`:a.interval_days?s` · ${N(a.interval_days,t)} ${r("unit_days",t)}`:p}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}function Ki(e,t){if(e._copyChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._copyChoices.filter(a=>!i||`${a.task.name} ${a.objectName}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Vi(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>s`
        <button type="button" class="chooser-item copy-task" @click=${()=>{e._applyCopy(a)}}>
          <ha-icon icon="mdi:content-copy"></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.task.name}</span>
            <span class="chooser-desc">${a.objectName}${a.archived?s` · <span class="chooser-archived">${r("archived",t)}</span>`:p}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}var Qi=W`
  /* #129: entity/state pickers in the trigger form (ha-form + selector) */
  .entity-picker-form,
  .state-picker-form {
    display: block;
    margin: 8px 0;
  }
  /* #252: one block per kind of notification. */
  .notify-text {
    margin: 12px 0;
  }
  .notify-text-kind {
    font-weight: 500;
    margin-bottom: 4px;
  }
  /* D#229: one option per line — three sentences flowed into each other. */
  .trigger-end,
  .mirror-todo-choice {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 8px 0;
  }
  .trigger-end-option,
  .mirror-todo-option {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  /* v1.3.0: completion-action sections (.adaptive-section shares the shell
     but keeps its own class — tests count .ca-section elements) */
  .ca-section,
  .adaptive-section,
  .phases-section,
  .details-section {
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    padding: 8px 12px;
    margin-top: 8px;
  }
  .ca-section > summary,
  .adaptive-section > summary,
  .phases-section > summary,
  .details-section > summary {
    cursor: pointer;
    font-weight: 500;
  }
  .phases-section,
  .details-section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .adaptive-section ms-textfield {
    width: 100%;
    margin-top: 8px;
    display: block;
  }
  .adaptive-section label {
    display: block;
    margin-top: 8px;
  }
  .ca-section ms-textfield,
  .ca-section ha-entity-picker,
  .ca-section ha-service-picker,
  .ca-section ha-form,
  .ca-section .qc-feedback {
    width: 100%;
    margin-top: 8px;
    display: block;
  }
  .ca-section .qc-feedback {
    padding: 8px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
  }
  .ca-test-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
  }
  .ca-test-ok { color: var(--success-color, #4caf50); font-size: 13px; }
  .ca-test-error { color: var(--error-color, #f44336); font-size: 13px; font-weight: 500; }
  .ca-test-error-block { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
  .ca-test-error-detail {
    font-size: 12px;
    color: var(--secondary-text-color);
    background: rgba(244, 67, 54, 0.08);
    padding: 6px 8px; border-radius: 4px;
    line-height: 1.4;
    word-break: break-word;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 350px;
    max-height: 70vh;
    overflow-y: auto;
  }
  /* A phone, and a phone held sideways: 70 % of 390 px plus the title and
     the buttons was taller than the screen, so Save sat below its edge
     with nothing to scroll (2026-10-31). The dialog scrolls as a whole. */
  @media (max-width: 600px), (max-height: 500px) {
    .content {
      min-width: 0;
      max-height: none;
    }
  }
  .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 16px;
  }
  /* #233: what a one-tap completion cannot answer */
  .quick-complete-note {
    color: var(--warning-color, #ff9800);
  }
  /* #232: a responsible person outranks the people it is shared with */
  .shared-responsible-wins {
    color: var(--warning-color, #ff9800);
  }
  ms-textfield {
    display: block;
  }
  .checklist-textarea {
    width: 100%;
    min-height: 88px;
    padding: 8px;
    font-family: inherit;
    font-size: 14px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
    resize: vertical;
    box-sizing: border-box;
  }
  .consumes-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 2px 0;
  }
  .phase-def {
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    padding: 8px;
    margin: 6px 0;
  }
  .phase-def-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .phase-def-head ms-textfield {
    flex: 1;
    min-width: 0;
  }
  .phase-part {
    max-width: 160px;
    padding: 6px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  .phase-qty {
    width: 64px;
    padding: 6px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  /* On a phone the name gets its own line: beside a part and its
   * quantity it was squeezed to nothing (audit 2026-10-17). */
  @media (max-width: 600px) {
    .phase-def-head {
      flex-wrap: wrap;
    }
    .phase-def-head ms-textfield {
      flex-basis: 100%;
    }
    .phase-part {
      flex: 1 1 0;
      min-width: 0;
      max-width: none;
    }
  }
  .phase-checklist {
    min-height: 56px;
    margin-top: 6px;
  }
  .phase-req-toggle {
    margin-top: 6px;
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .phase-req-fields {
    margin: 2px 0 0 22px;
    font-size: 13px;
  }
  .phase-remove {
    display: inline-flex;
    --ha-icon-button-size: 36px;
    --mdc-icon-button-size: 36px;
    color: var(--secondary-text-color);
  }
  /* #161 phase 2: reading slots — name wide, unit narrow, trash. */
  .readings-editor { margin-top: 14px; }
  .reading-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0;
  }
  .reading-row .reading-name { flex: 2; min-width: 0; }
  .reading-row .reading-unit { flex: 1; min-width: 0; max-width: 140px; }
  .reading-dup { color: var(--warning-color, #ff9800); margin-top: 6px; }
  .phase-seq-label {
    font-size: 12px;
    color: var(--secondary-text-color);
    margin-top: 8px;
  }
  .phase-seq {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 4px 0;
  }
  .phase-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 12px;
    background: var(--secondary-background-color);
    font-size: 13px;
  }
  .phase-chip-x {
    border: none;
    background: none;
    color: var(--secondary-text-color);
    cursor: pointer;
    padding: 0 2px;
    font-size: 12px;
  }
  .phase-seq-add {
    padding: 4px 8px;
    border: 1px dashed var(--divider-color);
    border-radius: 12px;
    background: transparent;
    color: var(--secondary-text-color);
    font-size: 13px;
  }
  .consumes-check {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1;
  }
  .consumes-qty {
    width: 64px;
    padding: 4px;
    border: 1px solid var(--divider-color);
    border-radius: 4px;
    background: var(--card-background-color);
    color: var(--primary-text-color);
  }
  /* #111: other objects' pools sit behind a disclosure so the object's OWN
     parts stay the primary list; each group is headed by the owning object's
     name, so which pool a checkbox means is never a guess. */
  .shared-pools {
    margin-top: 6px;
  }
  .shared-pools > summary {
    cursor: pointer;
    padding: 2px 0;
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .shared-pool-owner {
    margin-top: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--secondary-text-color);
  }
  .qc-cost { display: flex; flex-direction: column; gap: 4px; margin: 8px 0; }
  .qc-cost-label { font-size: 12px; color: var(--secondary-text-color); }
  .baseline-effective {
    margin-top: 2px;
    font-weight: 500;
    color: var(--primary-text-color);
  }
  /* Live computed trigger hint — reads the bound sensor and explains what
     happens next. Info-accented so it reads as guidance, not an error. */
  .trigger-live-hint {
    font-size: 12px;
    color: var(--secondary-text-color);
    border-left: 3px solid var(--info-color, #2196f3);
    background: rgba(33, 150, 243, 0.08);
    border-radius: 0 6px 6px 0;
    padding: 6px 10px;
    margin: 4px 0;
  }
  .trigger-live-hint.warn {
    color: var(--primary-text-color);
    border-left-color: var(--warning-color, #ff9800);
    background: rgba(255, 152, 0, 0.1);
  }
  .field-help a,
  .link-button {
    background: none;
    border: 0;
    padding: 0;
    color: var(--primary-color);
    cursor: pointer;
    font: inherit;
    text-decoration: underline;
  }
  .field-help a:hover,
  .link-button:hover {
    text-decoration: none;
  }
  /* Smaller refresh icon-button when shown next to the dropdown. */
  .select-row .link-button {
    margin-left: 8px;
    text-decoration: none;
    font-size: 16px;
  }
  .select-row .link-button:hover {
    color: var(--primary-color);
    opacity: 0.7;
  }
  .assignee-pool {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    margin-top: 4px;
  }
  .schedule-time-toggle {
    display: flex;
    margin: 8px 0 4px;
  }
  .weekday-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .weekday-chip {
    padding: 6px 12px;
    border: 1px solid var(--divider-color);
    border-radius: 16px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font-size: 13px;
    cursor: pointer;
  }
  .weekday-chip.selected {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    border-color: var(--primary-color, #03a9f4);
  }
  .weekday-chip:disabled {
    opacity: 0.45;
    cursor: default;
  }
  /* D#284: per person the name, below it the week on one line (the
     rule panel is narrow: beside the name the chips wrapped). */
  .weekday-rotation-row {
    display: grid;
    gap: 4px;
    margin: 8px 0;
  }
  .weekday-rotation-name {
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .weekday-rotation-row .weekday-chips { gap: 4px; }
  .weekday-rotation-row .weekday-chip { padding: 6px 8px; min-width: 42px; }
  .season-chip {
    padding: 6px 10px;
    border: 1px solid var(--divider-color);
    border-radius: 16px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font-size: 13px;
    cursor: pointer;
  }
  .season-chip.selected {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    border-color: var(--primary-color, #03a9f4);
  }
  /* A template rule: its text in a fixed-width face (the field's textarea
     inherits it), the example to copy, the server's refusal at the field. */
  .template-field { font-family: var(--code-font-family, monospace); }
  .template-help code { font-family: var(--code-font-family, monospace); overflow-wrap: anywhere; user-select: all; }
  .template-error { color: var(--error-color, #f44336); font-size: 13px; overflow-wrap: anywhere; }
  .error.warning { color: var(--warning-color, #ff9800); }
  .error {
    color: var(--error-color, #f44336);
    font-size: 13px;
  }
  .required-completion {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
  }
`;var jn="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";var d=class d extends ae{constructor(){super(...arguments);this.checklistsEnabled=!1;this.scheduleTimeEnabled=!1;this.completionActionsEnabled=!1;this.adaptiveFeature=!1;this.seasonalFeature=!1;this.environmentalFeature=!1;this.defaultWarningDays=7;this.mirrorTodoDefault=[];this.todoPersonLists={};this._ruleSel=null;this._addTab="type";this._betaStep="form";this._chooserFilter="";this._templateChoices=null;this._copyChoices=null;this._objectDevice=null;this._objectMirror=null;this.parts=[];this._foreignOwners=[];this._open=!1;this._entityPickerFallback=!1;this._pickerProbeStrikes=0;this._loading=!1;this._error="";this._warning="";this._entryId="";this._taskId=null;this._series=[];this._seriesIndex=0;this._isFleetTask=!1;this._objectChoices=[];this._name="";this._type="custom";this._scheduleType="time_based";this._intervalDays="30";this._intervalUnit="days";this._dueDate="";this._keepsDate=!1;this._keptSchedule=null;this._warningDays="7";this._earliestCompletionDays="";this._intervalAnchor="completion";this._weekdays=[];this._nth="1";this._nthWeekday="5";this._domDay="1";this._domLastDay=!1;this._domBusiness=!1;this._calOffset="0";this._calMonths=[];this._hadCalMonths=!1;this._calendarEntity="";this._seasonMonths=[];this._endsMode="never";this._endsCount="";this._endsUntil="";this._schedulePreview=[];this._schedulePreviewEnded=!1;this._previewSeq=0;this._notes="";this._documentationUrl="";this._customIcon="";this._notifyIcon="";this._notifyTexts={};this._notifyTextsOpen=!1;this._priority="normal";this._labels="";this._detailsOpen=!1;this._mirrorTodoEntities=[];this._mirrorTodoMode="default";this._completeWhenEntity="";this._completeWhenState="";this._completeWhenAnyTime=!1;this._completeWhenFor="";this._enabled=!0;this._triggerEntityId="";this._triggerEntityIds=[];this._triggerEntityLogic="any";this._triggerAttribute="";this._triggerType="threshold";this._triggerAbove="";this._triggerBelow="";this._triggerEquals="";this._triggerNotEquals="";this._triggerForMinutes="0";this._triggerCombinator="any";this._triggerTargetValue="";this._triggerDeltaMode=!1;this._triggerBaselineValue="";this._liveBaselineValue=null;this._openedRule=null;this._autoCompleteOnRecovery=!1;this._holdUntilDone=!1;this._triggerFromState="";this._triggerToState="";this._triggerTargetChanges="";this._triggerRuntimeHours="";this._triggerDaysBefore="0";this._triggerIdleDays="7";this._triggerIdleMode="no_change";this._triggerTemplate="";this._templateError="";this._triggerRuntimeMaxSession="";this._triggerOnStates="";this._triggerDetailAttribute="";this._compoundLogic="AND";this._compoundConditions=[];this._suggestedAttributes=[];this._availableAttributes=[];this._entityDomain="";this._lastPerformed="";this._nfcTagId="";this._requireTagScan=!1;this._allowSkip=!0;this._askResult=!1;this._onFailDue="";this._onFailPause=[];this._onFailPauseSelf=!1;this._siblingTasks=[];this._notifyEnabled=!0;this._readingUnit="";this._readingsOpen=!1;this._readings=[];this._consumesParts={};this._sharedPoolsOpen=!1;this._consumesQtyText={};this._partsLoadFailed=!1;this._availableTags=[];this._responsibleUserId=null;this._loadedLastPerformed="";this._loadedResponsibleUserId=null;this._assigneePool=[];this._rotationStrategy="";this._weekdayAssignees=[null,null,null,null,null,null,null];this._availableUsers=[];this._checklistText="";this._phaseDefs=[];this._phaseSeq=[];this._requiredCompletion=[];this._scheduleTime="";this._scheduleTimeOn=!1;this._actionService="";this._actionTargetEntity="";this._actionTargetStored=null;this._actionTargetInitial="";this._actionSkipAuto=!1;this._actionPresent=!1;this._actionData={};this._actionDataJsonFallback="";this._actionTesting=!1;this._actionTestResult="";this._actionTestError="";this._quickOn=!1;this._qcNotes="";this._qcCost="";this._qcDuration="";this._qcFeedback="";this._qcValuesOpen=!1;this._environmentalEntity="";this._environmentalAttribute="";this._environmentalInitial="";this._environmentalAttributeInitial="";this._adaptiveEnabled=!1;this._adaptiveOpen=!1;this._adaptiveAlpha=I.alpha;this._adaptiveMin=I.min;this._adaptiveMax=I.max;this._adaptiveSeasonal=!0;this._adaptivePrediction=!0;this._adaptiveInitial="";this._adaptiveWasEnabled=!1;this._phasesOpen=!1;this._userService=null;this._session=0;this._conditionAttrOptions={};this._conditionAttrPending=new Set;this._attrSeq=0;this._attrEntitiesAsked=""}_begin(){this._session++,this._loading=!1,this._error="",this._templateError="",this._warning="",this._objectDevice=null}get _lang(){return tt(this.hass)}async openCreate(i,n,a){this._series=[],this._entryId=i,this._taskId=null,this._isFleetTask=!1,this._begin();let l=(n||[]).filter(c=>!c.object.archived&&!c.object.archived_at);!i&&l.length>0?(this._objectChoices=l.map(c=>({entry_id:c.entry_id,name:c.object.name})).sort((c,u)=>c.name.localeCompare(u.name)),this._entryId=(this._objectChoices.find(c=>c.entry_id===a)??this._objectChoices[0]).entry_id):this._objectChoices=[],this._resetFields(),this._templateChoices=null,this._copyChoices=null,this._betaStep="choose",this._ruleSel="task",this._addTab="type",this._chooserFilter="",await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}async openEdit(i,n){this._series=[],await this._edit(i,n)}async openEditSeries(i){i.length!==0&&(this._series=i,await this._editSeriesItem(0))}async _editSeriesItem(i){let n=this._series[i];this._seriesIndex=i,await this._edit(n.entryId,n.task),await this.updateComplete;let a=this.shadowRoot?.querySelector(".content");a&&(a.scrollTop=0,a.scrollIntoView({block:"start"}))}_skipSeriesItem(){this._editSeriesItem(this._seriesIndex+1)}async _edit(i,n){this._entryId=i,this._taskId=n.id,this._begin(),this._betaStep="form",this._ruleSel=null,this._addTab="type",this._objectChoices=[],pi(this,n),n.trigger_config||++this._attrSeq,this._triggerEntityId&&this._fetchEntityAttributes(this._triggerEntityId),await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}_resetFields(){ui(this),++this._attrSeq}_resetTriggerFields(){++this._attrSeq,be(this)}async _loadUsers(){this._userService?this._userService.updateHass(this.hass):this._userService=new It(this.hass);try{this._availableUsers=await this._userService.getUsers()}catch(i){console.error("Failed to load users:",i),this._availableUsers=[]}}_toggleAssignee(i){this._assigneePool=this._assigneePool.includes(i)?this._assigneePool.filter(n=>n!==i):[...this._assigneePool,i]}async _testAction(){let{error:i,showMs:n}=si(this);this._actionTestResult=i===null?"ok":"error",i!==null&&(this._actionTestError=i),setTimeout(()=>{this._actionTestResult="",this._actionTestError=""},n)}_knownObjects(i){return this.objects?.some(n=>n.entry_id===i)?this.objects:void 0}async _loadParts(){this.parts=[];let i=this._entryId;if(!i)return;let n=this._knownObjects(i)?.find(a=>a.entry_id===i);if(this._siblingTasks=[],n){this.parts=n.parts||[],this._partsLoadFailed=!1,this._objectMirror={entryId:i,lists:n.object?.mirror_todo_entities??[]},this._siblingTasks=this._siblingsOf(n.tasks);return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:i});if(i!==this._entryId)return;this.parts=a.parts||[],this._partsLoadFailed=!1,this._siblingTasks=this._siblingsOf(a.tasks),this._objectMirror={entryId:i,lists:a.object?.mirror_todo_entities??[]}}catch{if(i!==this._entryId)return;this.parts=[],this._partsLoadFailed=!0}}_siblingsOf(i){return xt(i,this._taskId,[this._onFailDue,...this._onFailPause])}async _loadForeignPools(){this._foreignOwners=[];let i=this._entryId;if(i)try{let n=this._knownObjects(i)??(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"})).objects;if(i!==this._entryId)return;this._foreignOwners=(n||[]).filter(a=>a.entry_id!==i&&(a.parts||[]).length>0).map(a=>({entry_id:a.entry_id,name:a.object?.name||a.entry_id,parts:a.parts||[]})).sort((a,l)=>a.name.localeCompare(l.name))}catch{this._foreignOwners=[]}}async _loadTags(){try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/tags/list"});this._availableTags=i.tags||[]}catch{this._availableTags=[]}}_fetchConditionAttributes(i){!i||!this.hass||this._conditionAttrOptions[i]||this._conditionAttrPending.has(i)||(this._conditionAttrPending.add(i),this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i}).then(n=>{let a=n;this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:a.suggested_attributes||[],available:a.available_attributes||[]}}}).catch(()=>{this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:[],available:[]}}}))}async _fetchEntityAttributes(i){let n=++this._attrSeq;if(!i||!this.hass){this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain="";return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i});if(n!==this._attrSeq)return;this._entityDomain=a.domain||"",this._suggestedAttributes=a.suggested_attributes||[],this._availableAttributes=a.available_attributes||[]}catch{if(n!==this._attrSeq)return;this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain=""}}_toggleRequired(i,n){let a=new Set(this._requiredCompletion);n?a.add(i):a.delete(i),this._requiredCompletion=[...a]}_patchReading(i,n){this._readings=this._readings.map(a=>a.id===i?{...a,...n}:a)}_phaseSlug(i){let n=i.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24)||"phase",a=n,l=2;for(;this._phaseDefs.some(c=>c.id===a);)a=`${n}-${l++}`;return a}_addPhaseDef(){let i=this._phaseSlug(`phase-${this._phaseDefs.length+1}`);this._phaseDefs=[...this._phaseDefs,{id:i,name:"",checklistText:"",partId:"",partQty:"",reqOverride:!1,reqFields:[],extraParts:[],carry:{}}]}_removePhaseDef(i){this._phaseDefs=this._phaseDefs.filter(n=>n.id!==i),this._phaseSeq=this._phaseSeq.filter(n=>n!==i)}_patchPhaseDef(i,n){this._phaseDefs=this._phaseDefs.map(a=>a.id===i?{...a,...n}:a)}_showSaveError(i,n){if(Ot(n)&&this._scheduleType==="sensor_based"&&this._triggerType==="template"){this._templateError=i,this._ruleSel="trigger",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".template-error")?.scrollIntoView({block:"center"}));return}this._error=i}async _save(){if(this._loading)return;if(this._error="",Pe(this.shadowRoot)){this._error=r("date_type_invalid",this._lang);return}if(Ve(this))return;let i=hi(this);if(i!==null){this._error=i;return}if(!yi(this))return;let n=vi(this);if(n!==null){this._error=n;return}this._loading=!0,this._templateError="";let a=this._session,l=()=>a===this._session,{_taskId:c,_entryId:u}=this,g=this._name.trim(),v=this._scheduleType==="sensor_based"&&ci(this)?{message:xi(this,""),entity:this._environmentalEntity,attribute:this._environmentalAttribute}:null,y=We(this)?{message:Ei(this,""),snapshot:ee(this)}:null,m;try{let h=await le(this,()=>this.hass.connection.sendMessagePromise(this._savePayload()),{fallbackKey:"save_error",onError:(j,re)=>{l()?this._showSaveError(j,re):Ae(this,`${g}: ${j}`)}});if(h===void 0)return;let $=c||h?.task_id;l()&&(this._warning="");let S=j=>{let re=r("subsave_warning",this._lang).replace("{detail}",j);l()?this._warning=re:Ae(this,`${g}: ${re}`)};$&&v&&await le(this,{...v.message,task_id:$},{onError:S})!==void 0&&l()&&(this._environmentalInitial=v.entity,this._environmentalAttributeInitial=v.attribute),$&&y&&await le(this,{...y.message,task_id:$},{onError:S})!==void 0&&l()&&(this._adaptiveInitial=y.snapshot);let k=l();k&&(this._warning?$&&(this._taskId=$):this._seriesIndex+1<this._series.length?m=this._seriesIndex+1:(this._open=!1,this._series=[]));let D=!c&&!(k&&this._open)&&$&&u?{entryId:u,taskId:$,name:g}:void 0;this.dispatchEvent(new CustomEvent("task-saved",{detail:{created:D}}))}finally{l()&&(this._loading=!1)}m!==void 0&&await this._editSeriesItem(m)}_savePayload(){return bi(this)}_setScheduleType(i){i==="time_based"&&!(parseInt(this._intervalDays,10)>0)&&(this._intervalDays="30"),this._scheduleType=i,this._keepsDate=!1}_close(){this._begin(),this._open=!1,this._series=[],this._pickerProbeTimer!==void 0&&(clearTimeout(this._pickerProbeTimer),this._pickerProbeTimer=void 0),this._pickerProbeStrikes=0}_patchCondition(i,n){this._compoundConditions=this._compoundConditions.map((a,l)=>l===i?{...a,...n}:a)}_addCondition(){this._compoundConditions=[...this._compoundConditions,te()]}_removeCondition(i){this._compoundConditions=this._compoundConditions.filter((n,a)=>a!==i),this._compoundConditions.length===1&&this._flattenCompound()}_flattenCompound(){let[i]=this._compoundConditions;if(!i)return;let n=i.entityIds.split(",").map(u=>u.trim()).filter(Boolean),{entityIds:a,carry:l,...c}=i;this._compoundConditions=[],ve(this,c),this._triggerEntityId=n[0]||"",this._triggerEntityIds=n,this._triggerEntityLogic=l.entity_logic==="all"?"all":"any",this._triggerBaselineValue=l.trigger_baseline_value?.toString()||"",this._triggerRuntimeMaxSession=l.trigger_runtime_max_session_seconds?.toString()||"",n[0]&&this._fetchEntityAttributes(n[0])}_toggleWeekday(i){this._weekdays=this._weekdays.includes(i)?this._weekdays.filter(n=>n!==i):[...this._weekdays,i]}_previewScheduleDict(){return $i(this)}willUpdate(i){if(super.willUpdate(i),!this.hass)return;let n=Ai(this),a=n.join(",");if(a!==this._attrEntitiesAsked){this._attrEntitiesAsked=a;for(let l of n)this._fetchConditionAttributes(l)}}updated(i){super.updated?.(i),this._scheduleEntityPickerProbe(),(i.has("_error")&&this._error&&this._error!==r("date_type_invalid",this._lang)||i.has("_warning")&&this._warning)&&mt(this.shadowRoot);for(let n of i.keys())if(d._PREVIEW_RELEVANT.has(String(n))){this._schedulePreviewRefresh();return}}_scheduleEntityPickerProbe(){this._entityPickerFallback||this._pickerProbeTimer!==void 0||!this._open||this._scheduleType!=="sensor_based"||(this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),1500))}_probeEntityPickers(){if(this._pickerProbeTimer=void 0,this._entityPickerFallback||!this._open)return;let i=this.shadowRoot?.querySelector("ha-form.entity-picker-form"),n=(this.shadowRoot?.querySelector(".content")?.offsetHeight??0)>0;if(!i||!n){this._pickerProbeStrikes=0;return}let a=(g,v,y=0)=>{if(!(!g||y>10)){(g.tagName?.toLowerCase()??"")==="ha-entity-picker"&&v.push(g);for(let m of[g.shadowRoot,g])if(m)for(let h of Array.from(m.children??[]))a(h,v,y+1)}},l=[...this.shadowRoot?.querySelectorAll("ha-form.entity-picker-form")??[]],c=[];for(let g of l)a(g,c);let u=c.length===0||c.some(g=>g.offsetHeight===0);if(i.offsetHeight===0||u){if(this._pickerProbeStrikes+=1,this._pickerProbeStrikes>=2){this._entityPickerFallback=!0;return}this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),700)}else this._pickerProbeStrikes=0}_schedulePreviewRefresh(){this._previewTimer&&clearTimeout(this._previewTimer),this._previewTimer=setTimeout(()=>{this._fetchSchedulePreview()},300)}async _fetchSchedulePreview(){let i=this._open?this._previewScheduleDict():null;if(!i){++this._previewSeq,this._schedulePreview=[],this._schedulePreviewEnded=!1;return}let n=++this._previewSeq;try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/schedule/preview",schedule:i,...this._lastPerformed?{last_performed:this._lastPerformed}:{},...this._taskId?{entry_id:this._entryId,task_id:this._taskId}:{}});if(n!==this._previewSeq)return;this._schedulePreview=a.occurrences||[],this._schedulePreviewEnded=!!a.series_ended}catch{}}_toggleCalMonth(i){this._calMonths=this._calMonths.includes(i)?this._calMonths.filter(n=>n!==i):[...this._calMonths,i]}_toggleSeasonMonth(i){this._seasonMonths=this._seasonMonths.includes(i)?this._seasonMonths.filter(n=>n!==i):[...this._seasonMonths,i]}_setNotifyText(i,n,a){this._notifyTexts={...this._notifyTexts,[i]:{...this._notifyTexts[i],[n]:a}}}_ruleDraft(){return xe(this)}get _objectMirrorLists(){return this._objectMirror&&this._objectMirror.entryId===this._entryId?this._objectMirror.lists:[]}_userName(i){return this._availableUsers.find(n=>n.id===i)?.name??i}_selectRule(i){Pe(this.shadowRoot)||(this._ruleSel=this._ruleSel===i?null:i,i==="add"&&this._loadObjectDevice())}_removeRule(i){i==="trigger"?(this._resetTriggerFields(),this._scheduleType=P(this)?"one_time":parseInt(this._intervalDays,10)>0?"time_based":q(this)?.kind??"manual",this._keepsDate=!1,this._keptSchedule=null):i==="schedule"&&(this._scheduleType==="sensor_based"?(this._intervalDays="",this._keepsDate=!1,this._keptSchedule=null):this._scheduleType="manual"),this._ruleSel===i&&(this._ruleSel=null)}_combineTrigger(i,n=""){if(this._triggerType!=="compound"){let a=this._triggerEntityIds.length?this._triggerEntityIds:this._triggerEntityId?[this._triggerEntityId]:[];this._compoundConditions=[{entityIds:a.join(", "),...ie(this),carry:$e(this,a)}],this._compoundLogic="OR",this._triggerType="compound",this._triggerEntityId="",this._triggerEntityIds=[],this._triggerEntityLogic="any",this._holdUntilDone=!1,this._triggerBaselineValue="",this._triggerRuntimeMaxSession=""}this._compoundConditions=[...this._compoundConditions,{...te(),type:i,entityIds:n}]}_setSensorRule(i,n=""){this._scheduleType!=="time_based"&&this._scheduleType!=="sensor_based"&&(this._intervalDays=""),this._scheduleType!=="sensor_based"&&(this._keepsDate=this._scheduleType==="one_time"&&!!this._dueDate,this._keptSchedule=null),this._scheduleType="sensor_based",this._resetTriggerFields(),this._triggerType=i,this._dropSeededInterval(),i==="compound"&&(this._compoundConditions=[te()]),n&&(this._triggerEntityId=n,this._triggerEntityIds=[n],this._seedUpdateRule(),this._fetchEntityAttributes(n))}_dropSeededInterval(){this._triggerType!=="due_date"||this._taskId||this._intervalDays==="30"&&this._intervalUnit==="days"&&(this._intervalDays="")}_seedUpdateRule(){this._triggerType!=="state_change"||this._triggerEntityIds.length!==1||!this._triggerEntityId.startsWith("update.")||this._triggerFromState.trim()||this._triggerToState.trim()||(this._triggerFromState="off",this._triggerToState="on",this._autoCompleteOnRecovery=!0,this._holdUntilDone=!1)}_applyChoice(i){if(i.kind==="schedule"){if(i.effect==="safety"){parseInt(this._intervalDays,10)>0||(this._intervalDays="30"),this._ruleSel="trigger";return}this._scheduleType==="sensor_based"&&this._resetTriggerFields(),this._setScheduleType(i.value),this._ruleSel="schedule";return}let n=i.value;i.effect==="combine"?this._combineTrigger(n):this._setSensorRule(n),this._ruleSel="trigger"}_applySuggestion(i){if(i.target==="done_when"){i.entityId!==this._completeWhenEntity&&(this._completeWhenState=""),this._completeWhenEntity=i.entityId,this._ruleSel="completion";return}let n=i.triggerType??"threshold";this._scheduleType==="sensor_based"&&(this._triggerType==="compound"||!!this._triggerEntityId)?this._combineTrigger(n,i.entityId):this._setSensorRule(n,i.entityId),this._ruleSel="trigger"}async _loadObjectDevice(){let i=this._entryId;if(!i||this._objectDevice?.entryId===i)return;let n=null,a=null;try{let c=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"}))?.objects??[]).find(u=>u.entry_id===i);n=c?.object.ha_device_id??null,a=c?.object.area_id??null}catch{}this._entryId===i&&(this._objectDevice={entryId:i,deviceId:n,areaId:a})}async _loadTemplateChoices(){if(this._templateChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._templateChoices=(i?.templates??[]).filter(n=>!n.disabled).flatMap(n=>(n.tasks??[]).map(a=>({...a,template:n.name})))}catch{this._templateChoices=[]}}async _loadCopyChoices(){if(this._copyChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"});this._copyChoices=(i?.objects??[]).flatMap(n=>(n.tasks??[]).filter(a=>!a.battery_fleet_task&&!a.part_ref).map(a=>({entryId:n.entry_id,objectName:n.object.name,task:a,archived:!!(n.object.archived||a.archived)}))).sort((n,a)=>Number(n.archived)-Number(a.archived))}catch{this._copyChoices=[]}}_applyTemplateTask(i){this._name=i.name,this._type=me.includes(i.type)?i.type:"custom";let n=i.schedule??null;Be(this,n),this._notes=i.notes||"";let a=n?.kind==="interval"?n.every:i.interval_days,l=a&&a>0?String(a):"";i.schedule_type==="sensor_based"?(this._scheduleType="sensor_based",this._intervalDays=l):n&&H.includes(n.kind)?this._scheduleType=n.kind:i.schedule_type==="manual"||!l?this._scheduleType="manual":(this._scheduleType="time_based",this._intervalDays=l,this._intervalUnit=n?.kind==="interval"&&n.unit||"days"),i.warning_days!==null&&i.warning_days!==void 0&&(this._warningDays=String(i.warning_days)),this._betaStep="form",this._ruleSel=this._scheduleType==="sensor_based"?"add":"schedule",this._ruleSel==="add"&&(this._addTab="device",this._loadObjectDevice())}async _applyCopy(i){let n=this._entryId,a=this._objectChoices;await this._edit(i.entryId,i.task),this._taskId=null,this._entryId=n,this._objectChoices=a,this._series=[],this._isFleetTask=!1,this._lastPerformed="",this._nfcTagId="",this._onFailDue="",this._onFailPause=[],this._onFailPauseSelf=!1,this._consumesParts={},this._sharedPoolsOpen=!1,this._consumesQtyText={},this._phaseDefs=this._phaseDefs.map(l=>({...l,partId:"",partQty:"",extraParts:[]})),this._adaptiveInitial=di,this._environmentalInitial="",this._environmentalAttributeInitial="",await Promise.all([this._loadParts(),this._loadForeignPools()]),this._betaStep="form",this._ruleSel="task"}render(){if(!this._open)return s``;let i=this._lang,n=this._taskId?r("edit_task",i):r("new_task",i),a=this._seriesIndex+1<this._series.length,l=this._betaStep;return s`
      <ha-dialog open class="beta-dialog" .headerTitle=${pt(n)} .accessibleLabel=${ut(n)}
        .headerSubtitle=${this._series.length>1?r("task_series_position",i).replace("{n}",String(this._seriesIndex+1)).replace("{total}",String(this._series.length)):void 0}
        @closed=${this._close}>
        ${gt(n)}
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${l==="template"||l==="copy"?s`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${jn} .label=${r("back",i)}
              @click=${()=>{this._betaStep="choose"}}></ha-icon-button>`:p}
        <div class="content beta-content">
          ${this._error?He("error",this._error):p}
          ${this._warning?He("warning",this._warning):p}
          ${l==="choose"?zi(this,i):l==="template"?Gi(this,i):l==="copy"?Ki(this,i):Li(this,i)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${r("cancel",i)}</ha-button>
          ${l==="form"&&a?s`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${r("task_series_skip",i)}
              </ha-button>`:p}
          ${l==="form"?s`<ha-button @click=${this._save} .disabled=${this._loading||Ve(this)}>
                ${this._loading?r("saving",i):r(a?"task_series_save_next":"save",i)}
              </ha-button>`:p}
        </div>
      </ha-dialog>
    `}};d._PREVIEW_RELEVANT=new Set(["_open","_scheduleType","_intervalDays","_intervalUnit","_intervalAnchor","_dueDate","_keepsDate","_keptSchedule","_weekdays","_nth","_nthWeekday","_domDay","_domLastDay","_domBusiness","_calOffset","_calMonths","_calendarEntity","_seasonMonths","_endsMode","_endsCount","_endsUntil","_lastPerformed"]),d.styles=[ct,_t,Kt,Qi],o([E({attribute:!1})],d.prototype,"hass",2),o([E({type:Boolean,attribute:"checklists-enabled"})],d.prototype,"checklistsEnabled",2),o([E({type:Boolean,attribute:"schedule-time-enabled"})],d.prototype,"scheduleTimeEnabled",2),o([E({type:Boolean,attribute:"completion-actions-enabled"})],d.prototype,"completionActionsEnabled",2),o([E({type:Boolean,attribute:"adaptive-feature"})],d.prototype,"adaptiveFeature",2),o([E({type:Boolean,attribute:"seasonal-feature"})],d.prototype,"seasonalFeature",2),o([E({type:Boolean,attribute:"environmental-feature"})],d.prototype,"environmentalFeature",2),o([E({type:Number,attribute:"default-warning-days"})],d.prototype,"defaultWarningDays",2),o([E({attribute:!1})],d.prototype,"mirrorTodoDefault",2),o([E({attribute:!1})],d.prototype,"todoPersonLists",2),o([_()],d.prototype,"_ruleSel",2),o([_()],d.prototype,"_addTab",2),o([_()],d.prototype,"_betaStep",2),o([_()],d.prototype,"_chooserFilter",2),o([_()],d.prototype,"_templateChoices",2),o([_()],d.prototype,"_copyChoices",2),o([_()],d.prototype,"_objectDevice",2),o([_()],d.prototype,"_objectMirror",2),o([_()],d.prototype,"parts",2),o([_()],d.prototype,"_foreignOwners",2),o([_()],d.prototype,"_open",2),o([_()],d.prototype,"_entityPickerFallback",2),o([_()],d.prototype,"_loading",2),o([_()],d.prototype,"_error",2),o([_()],d.prototype,"_warning",2),o([_()],d.prototype,"_entryId",2),o([_()],d.prototype,"_taskId",2),o([_()],d.prototype,"_series",2),o([_()],d.prototype,"_seriesIndex",2),o([_()],d.prototype,"_isFleetTask",2),o([_()],d.prototype,"_objectChoices",2),o([_()],d.prototype,"_name",2),o([_()],d.prototype,"_type",2),o([_()],d.prototype,"_scheduleType",2),o([_()],d.prototype,"_intervalDays",2),o([_()],d.prototype,"_intervalUnit",2),o([_()],d.prototype,"_dueDate",2),o([_()],d.prototype,"_keepsDate",2),o([_()],d.prototype,"_keptSchedule",2),o([_()],d.prototype,"_warningDays",2),o([_()],d.prototype,"_earliestCompletionDays",2),o([_()],d.prototype,"_intervalAnchor",2),o([_()],d.prototype,"_weekdays",2),o([_()],d.prototype,"_nth",2),o([_()],d.prototype,"_nthWeekday",2),o([_()],d.prototype,"_domDay",2),o([_()],d.prototype,"_domLastDay",2),o([_()],d.prototype,"_domBusiness",2),o([_()],d.prototype,"_calOffset",2),o([_()],d.prototype,"_calMonths",2),o([_()],d.prototype,"_calendarEntity",2),o([_()],d.prototype,"_seasonMonths",2),o([_()],d.prototype,"_endsMode",2),o([_()],d.prototype,"_endsCount",2),o([_()],d.prototype,"_endsUntil",2),o([_()],d.prototype,"_schedulePreview",2),o([_()],d.prototype,"_schedulePreviewEnded",2),o([_()],d.prototype,"_notes",2),o([_()],d.prototype,"_documentationUrl",2),o([_()],d.prototype,"_customIcon",2),o([_()],d.prototype,"_notifyIcon",2),o([_()],d.prototype,"_notifyTexts",2),o([_()],d.prototype,"_notifyTextsOpen",2),o([_()],d.prototype,"_priority",2),o([_()],d.prototype,"_labels",2),o([_()],d.prototype,"_detailsOpen",2),o([_()],d.prototype,"_mirrorTodoEntities",2),o([_()],d.prototype,"_mirrorTodoMode",2),o([_()],d.prototype,"_completeWhenEntity",2),o([_()],d.prototype,"_completeWhenState",2),o([_()],d.prototype,"_completeWhenAnyTime",2),o([_()],d.prototype,"_completeWhenFor",2),o([_()],d.prototype,"_enabled",2),o([_()],d.prototype,"_triggerEntityId",2),o([_()],d.prototype,"_triggerEntityIds",2),o([_()],d.prototype,"_triggerEntityLogic",2),o([_()],d.prototype,"_triggerAttribute",2),o([_()],d.prototype,"_triggerType",2),o([_()],d.prototype,"_triggerAbove",2),o([_()],d.prototype,"_triggerBelow",2),o([_()],d.prototype,"_triggerEquals",2),o([_()],d.prototype,"_triggerNotEquals",2),o([_()],d.prototype,"_triggerForMinutes",2),o([_()],d.prototype,"_triggerCombinator",2),o([_()],d.prototype,"_triggerTargetValue",2),o([_()],d.prototype,"_triggerDeltaMode",2),o([_()],d.prototype,"_triggerBaselineValue",2),o([_()],d.prototype,"_liveBaselineValue",2),o([_()],d.prototype,"_autoCompleteOnRecovery",2),o([_()],d.prototype,"_holdUntilDone",2),o([_()],d.prototype,"_triggerFromState",2),o([_()],d.prototype,"_triggerToState",2),o([_()],d.prototype,"_triggerTargetChanges",2),o([_()],d.prototype,"_triggerRuntimeHours",2),o([_()],d.prototype,"_triggerDaysBefore",2),o([_()],d.prototype,"_triggerIdleDays",2),o([_()],d.prototype,"_triggerIdleMode",2),o([_()],d.prototype,"_triggerTemplate",2),o([_()],d.prototype,"_templateError",2),o([_()],d.prototype,"_triggerRuntimeMaxSession",2),o([_()],d.prototype,"_triggerOnStates",2),o([_()],d.prototype,"_triggerDetailAttribute",2),o([_()],d.prototype,"_compoundLogic",2),o([_()],d.prototype,"_compoundConditions",2),o([_()],d.prototype,"_suggestedAttributes",2),o([_()],d.prototype,"_availableAttributes",2),o([_()],d.prototype,"_entityDomain",2),o([_()],d.prototype,"_lastPerformed",2),o([_()],d.prototype,"_nfcTagId",2),o([_()],d.prototype,"_requireTagScan",2),o([_()],d.prototype,"_allowSkip",2),o([_()],d.prototype,"_askResult",2),o([_()],d.prototype,"_onFailDue",2),o([_()],d.prototype,"_onFailPause",2),o([_()],d.prototype,"_onFailPauseSelf",2),o([_()],d.prototype,"_siblingTasks",2),o([_()],d.prototype,"_notifyEnabled",2),o([_()],d.prototype,"_readingUnit",2),o([_()],d.prototype,"_readingsOpen",2),o([_()],d.prototype,"_readings",2),o([_()],d.prototype,"_consumesParts",2),o([_()],d.prototype,"_sharedPoolsOpen",2),o([_()],d.prototype,"_consumesQtyText",2),o([_()],d.prototype,"_partsLoadFailed",2),o([_()],d.prototype,"_availableTags",2),o([_()],d.prototype,"_responsibleUserId",2),o([_()],d.prototype,"_assigneePool",2),o([_()],d.prototype,"_rotationStrategy",2),o([_()],d.prototype,"_weekdayAssignees",2),o([_()],d.prototype,"_availableUsers",2),o([_()],d.prototype,"_checklistText",2),o([_()],d.prototype,"_phaseDefs",2),o([_()],d.prototype,"_phaseSeq",2),o([_()],d.prototype,"_requiredCompletion",2),o([_()],d.prototype,"_scheduleTime",2),o([_()],d.prototype,"_scheduleTimeOn",2),o([_()],d.prototype,"_actionService",2),o([_()],d.prototype,"_actionTargetEntity",2),o([_()],d.prototype,"_actionSkipAuto",2),o([_()],d.prototype,"_actionPresent",2),o([_()],d.prototype,"_actionData",2),o([_()],d.prototype,"_actionDataJsonFallback",2),o([_()],d.prototype,"_actionTesting",2),o([_()],d.prototype,"_actionTestResult",2),o([_()],d.prototype,"_actionTestError",2),o([_()],d.prototype,"_quickOn",2),o([_()],d.prototype,"_qcNotes",2),o([_()],d.prototype,"_qcCost",2),o([_()],d.prototype,"_qcDuration",2),o([_()],d.prototype,"_qcFeedback",2),o([_()],d.prototype,"_qcValuesOpen",2),o([_()],d.prototype,"_environmentalEntity",2),o([_()],d.prototype,"_environmentalAttribute",2),o([_()],d.prototype,"_adaptiveEnabled",2),o([_()],d.prototype,"_adaptiveOpen",2),o([_()],d.prototype,"_adaptiveAlpha",2),o([_()],d.prototype,"_adaptiveMin",2),o([_()],d.prototype,"_adaptiveMax",2),o([_()],d.prototype,"_adaptiveSeasonal",2),o([_()],d.prototype,"_adaptivePrediction",2),o([_()],d.prototype,"_phasesOpen",2),o([_()],d.prototype,"_conditionAttrOptions",2);var et=d;customElements.get("maintenance-task-dialog")||customElements.define("maintenance-task-dialog",et);export{et as MaintenanceTaskDialog,J as applyTypeFields,pe as typeFieldsFromConfig};
