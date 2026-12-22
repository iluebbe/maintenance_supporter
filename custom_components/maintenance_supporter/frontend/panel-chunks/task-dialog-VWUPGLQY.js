/*! maintenance_supporter frontend 2.128.0 */
import{a as O,b as Pe,c as k,d as Et,e as oe,f as K,g as Tt,h as kt,i as wt,k as He,l as It,m as Oe,n as St,o as Fe,p as At,q as W,r as Pt,s as Ht,v as Ot,w as Ft,x as Rt,y as qt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-CVGRMRC6.js";import{b as Ct}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-P6RSAEES.js";import{a as Dt,c as Nt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-JOJHV2QF.js";import{c as ft,e as $t,f as Ae,h as xt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-J7CX7JC7.js";import{a as ce,b as Q}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-AFC3EETM.js";import{f as vt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-CCHPJW3C.js";import{a as de}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FBNLRW7E.js";import{a as T}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IGDL6A7H.js";import{a as B}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YDF33OOM.js";import{a as S,b as mt,c as V,d as ht,e as yt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-XAORRNGK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-47GL4U5B.js";import{a as ot,b as dt,g as ct,h as _t,i as re}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UDEG7NYL.js";import{d as pt,e as ut,f as gt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-O6Z4RBDC.js";import{a as Ie}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-QPNJOQVB.js";import{a as $,b}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2K6TSUVA.js";import{d as se,e as G,f as bt,g as M,h as Se,i as U,j,k as Ce,l as le}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-HMGQ2XFA.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EXAWKAJ4.js";import{a as ae}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-O6HK76FS.js";import{a as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IP4CL4T4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-WUIUUOPH.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-R3W6ZMZY.js";import{a as lt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BKQAGPYJ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-H3XC6DZO.js";import{a as we}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-O2X2WTL4.js";import{a as ne}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PRSU7JCJ.js";import{b as rt,c as at,e as st}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FX23BVCW.js";import{b as E,c}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-GHG5AM5X.js";import{S as Qe,U as Ye,V as Je,W as q,X as Xe,Y as Ze,a as o,aa as et,b as N,e as s,ea as ie,h as p,k as te,na as ke,oa as tt,p as Ke,q as n,ya as it,za as nt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KK277SW7.js";var Mt=N`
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
`;var _e=["cleaning","inspection","replacement","calibration","service","reading","custom"],Ut=["time_based","weekdays","nth_weekday","day_of_month","calendar","sensor_based","one_time","manual"],L=["weekdays","nth_weekday","day_of_month","calendar"],pe=["time_based","one_time",...L],jt=["threshold","counter","state_change","runtime","due_date","idle","template"],D=(e,t)=>n(e==="due_date"?"trigger_type_due_date":e==="idle"?"trigger_type_idle":e==="template"?"trigger_type_template":e,t),Wt=[...jt,"compound"],Bt=jt.filter(e=>e!=="template"),F=le;var Ni=new Set(["unavailable","unknown"]),Re=e=>e.trim().toLowerCase(),ue=e=>e.map(Re).sort().join(`
`);function Lt(e,t){return e?.type?{type:e.type,entityIds:V(e),from:O(e.trigger_from_state),to:O(e.trigger_to_state),changes:e.trigger_target_changes||1,triggered:t}:null}function zt(e){let t=parseInt(e||"1",10);return Number.isFinite(t)?t:1}function Mi(e,t){return!t||t.type!=="state_change"||t.entityIds.join(`
`)!==e.entityIds.join(`
`)?!0:!(ue(t.from)===ue(k(e.from))&&ue(t.to)===ue(k(e.to))&&t.changes===zt(e.changes))&&!t.triggered}function Vt(e,t,i){let r=new Set(k(t.to).map(Re));if(!r.size||k(t.from).length||zt(t.changes)!==1||!Mi(t,i))return null;for(let a of t.entityIds){let l=e?.[a]?.state;if(typeof l=="string"&&!Ni.has(l)&&r.has(Re(l)))return a}return null}var w={alpha:"0.3",min:"7",max:"365"};function Gt(...e){return JSON.stringify(e)}var Kt=Gt(!1,w.alpha,w.min,w.max,!0,!0);function Y(e){return Gt(e._adaptiveEnabled,e._adaptiveAlpha,e._adaptiveMin,e._adaptiveMax,e._adaptiveSeasonal,e._adaptivePrediction)}function qe(e){return Y(e)!==e._adaptiveInitial}function Qt(e){return e._environmentalEntity!==e._environmentalInitial||e._environmentalAttribute!==e._environmentalAttributeInitial}function J(){return{entityIds:"",...Et(),carry:{}}}var Ui=new Set(["entity_id","entity_ids","type","attribute","trigger_above","trigger_below","trigger_equals","trigger_not_equals","trigger_for_minutes","trigger_target_value","trigger_delta_mode","trigger_from_state","trigger_to_state","trigger_target_changes","trigger_runtime_hours","trigger_on_states","trigger_days_before","trigger_idle_days","trigger_idle_mode"]);function ji(e){return{entityIds:V(e).join(", "),...oe(e),carry:Object.fromEntries(Object.entries(e).filter(([i])=>!Ui.has(i)&&!i.startsWith("_")))}}function Yt(e){let t=e.entityIds.split(",").map(r=>r.trim()).filter(Boolean);if(t.length===0)return null;let i={...e.carry||{},entity_id:t[0],entity_ids:t,type:e.type};return K(i,e),i}function Jt(e,t){e._openedRule=Lt(t.trigger_config,t.trigger_active===!0),e._isFleetTask=t.battery_fleet_task===!0,e._name=t.name,e._type=t.type,e._scheduleType=t.schedule_type,e._intervalDays=t.interval_days!=null?String(t.interval_days):"",e._intervalUnit=t.interval_unit||"days",e._dueDate=t.due_date||"",e._keepsDate=t.schedule_type==="sensor_based"&&!!t.due_date;let i=t.schedule;e._weekdays=i?.kind==="weekdays"?[...i.weekdays??[]]:[],e._nth=i?.kind==="nth_weekday"?String(i.nth??1):"1",e._nthWeekday=i?.kind==="nth_weekday"?String(i.weekday??5):"5",e._domDay=i?.kind==="day_of_month"&&(i.day??1)>=1?String(i.day??1):"1",e._domLastDay=i?.kind==="day_of_month"&&i.day===-1,e._domBusiness=i?.kind==="day_of_month"&&i.business===!0,e._calMonths=(i?.kind==="day_of_month"||i?.kind==="nth_weekday")&&Array.isArray(i.months)?[...i.months]:[],e._hadCalMonths=e._calMonths.length>0,e._calendarEntity=i?.kind==="calendar"&&i.entity_id||"",e._calOffset=i?.offset?String(i.offset):"0",e._seasonMonths=Array.isArray(i?.season_months)?[...i.season_months]:[];let r=i?.ends;r&&typeof r.count=="number"?(e._endsMode="count",e._endsCount=String(r.count),e._endsUntil=""):r&&typeof r.until=="string"?(e._endsMode="until",e._endsUntil=r.until,e._endsCount=""):(e._endsMode="never",e._endsCount="",e._endsUntil=""),e._warningDays=t.warning_days.toString(),e._earliestCompletionDays=t.earliest_completion_days!=null?String(t.earliest_completion_days):"",e._intervalAnchor=t.interval_anchor||"completion",e._notes=t.notes||"",e._documentationUrl=t.documentation_url||"",e._customIcon=t.custom_icon||"",e._notifyIcon=t.notify_icon||"",e._notifyTexts=Object.fromEntries(Object.entries(t.notification_texts??{}).map(([u,g])=>[u,{...g}])),e._notifyTextsOpen=Fe(e._notifyTexts).length>0,e._priority=t.priority||"normal",e._labels=(t.labels||[]).join(", "),e._mirrorTodoEntities=[...t.mirror_todo_entities||[]],e._mirrorTodoMode=e._mirrorTodoEntities.length?"own":t.mirror_todo_use_default===!1?"none":"default",e._completeWhenEntity=t.complete_when?.entity_id||"",e._completeWhenState=t.complete_when?.to_state||"",e._completeWhenAnyTime=!!t.complete_when?.any_time,e._completeWhenFor=t.complete_when?.for_minutes?String(t.complete_when.for_minutes):"",e._enabled=t.enabled!==!1,e._lastPerformed=t.last_performed||"",e._loadedLastPerformed=e._lastPerformed,e._nfcTagId=t.nfc_tag_id||"",e._requireTagScan=!!t.require_tag_scan,e._allowSkip=t.allow_skip!==!1,e._askResult=pt(t),e._onFailDue=e._askResult&&t.on_fail?.due||"",e._onFailPause=e._onFailDue?[...t.on_fail?.pause??[]]:[],e._onFailPauseSelf=!!e._onFailDue&&t.on_fail?.pause_self===!0,e._notifyEnabled=t.notify_enabled!==!1,e._readingUnit=t.reading_unit||"",e._readings=(t.readings||[]).map(u=>({...u})),e._readingsOpen=!!e._readingUnit||e._readings.length>0,e._consumesParts=Object.fromEntries((t.consumes_parts||[]).map(u=>[re(u),{...u}])),e._sharedPoolsOpen=Li(e),e._consumesQtyText={},e._responsibleUserId=t.responsible_user_id||null,e._loadedResponsibleUserId=e._responsibleUserId,e._assigneePool=[...t.assignee_pool||[]],e._rotationStrategy=t.rotation_strategy||"",e._weekdayAssignees=W(t.weekday_assignees,e._assigneePool),e._checklistText=(t.checklist||[]).join(`
`),e._phaseDefs=Object.entries(t.phases||{}).map(([u,g])=>{let{name:v,checklist:y,consumes_parts:m,required_completion_fields:h,...x}=g,H=g.consumes_parts||[],C=H.findIndex(ee=>!ee.entry_id),R=C>=0?H[C]:void 0;return{id:u,name:g.name||u,checklistText:(g.checklist||[]).join(`
`),partId:R?.part_id||"",partQty:R?.quantity!=null?String(R.quantity):"",reqOverride:g.required_completion_fields!==void 0,reqFields:[...g.required_completion_fields||[]],extraParts:H.filter((ee,Di)=>Di!==C).map(ee=>({...ee})),carry:x}}),e._phasesOpen=e._phaseDefs.length>0,e._phaseSeq=[...t.phase_sequence||[]],e._requiredCompletion=[...t.required_completion_fields||[]],e._scheduleTime=t.schedule_time||"",e._scheduleTimeOn=!!t.schedule_time;let a=t.on_complete_action;if(a&&a.service){e._actionService=a.service;let u=a.target?.entity_id;e._actionTargetEntity=Array.isArray(u)?u[0]||"":u||"",e._actionTargetStored=a.target&&typeof a.target=="object"?JSON.parse(JSON.stringify(a.target)):null,e._actionTargetInitial=e._actionTargetEntity,e._actionData=a.data&&typeof a.data=="object"?{...a.data}:{},e._actionDataJsonFallback="",e._actionSkipAuto=a.skip_auto===!0,e._actionPresent=!0}else e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1;let l=t.quick_complete_defaults;e._quickOn=lt(t),e._qcNotes=l?.notes||"",e._qcCost=l?.cost!=null?String(l.cost):"",e._qcDuration=l?.duration!=null?String(l.duration):"",e._qcFeedback=l?.feedback||"",e._qcValuesOpen=zi(e);let _=t.adaptive_config||{};if(e._environmentalEntity=_.environmental_entity||"",e._environmentalAttribute=_.environmental_attribute||"",e._environmentalInitial=e._environmentalEntity,e._environmentalAttributeInitial=e._environmentalAttribute,e._adaptiveEnabled=!!_.enabled,e._adaptiveOpen=e._adaptiveEnabled,e._adaptiveAlpha=_.ewa_alpha?.toString()??w.alpha,e._adaptiveMin=_.min_interval_days?.toString()??w.min,e._adaptiveMax=_.max_interval_days?.toString()??w.max,e._adaptiveSeasonal=_.seasonal_enabled!==!1,e._adaptivePrediction=_.sensor_prediction_enabled!==!1,e._adaptiveInitial=Y(e),e._adaptiveWasEnabled=e._adaptiveEnabled,t.trigger_config){let u=t.trigger_config;e._triggerEntityId=ht(u)||"",e._triggerEntityIds=V(u),e._triggerEntityLogic=u.entity_logic||"any",ge(e,oe(u)),e._triggerCombinator=u.trigger_combinator==="all"?"all":"any",e._triggerBaselineValue=u.trigger_baseline_value?.toString()||"",e._liveBaselineValue=t.trigger_baseline_value??null,e._autoCompleteOnRecovery=u.auto_complete_on_recovery||!1,e._holdUntilDone=u.trigger_hold_until_done===!0,e._triggerRuntimeMaxSession=u.trigger_runtime_max_session_seconds?.toString()||"",e._triggerDetailAttribute=u.detail_attribute||"",u.type==="compound"?(e._compoundLogic=mt(u),e._compoundConditions=(u.conditions||[]).map(ji)):(e._compoundLogic="AND",e._compoundConditions=[])}else me(e);e._detailsOpen=e._priority!=="normal"||!!e._labels.trim()||!!e._documentationUrl.trim()||!!e._customIcon}function Xt(e){e._openedRule=null,e._detailsOpen=!1,e._name="",e._type="custom",e._scheduleType="time_based",e._intervalDays="30",e._intervalUnit="days",e._dueDate="",e._keepsDate=!1,e._warningDays=String(e.defaultWarningDays),e._earliestCompletionDays="",e._intervalAnchor="completion",e._weekdays=[],e._nth="1",e._nthWeekday="5",e._domDay="1",e._domLastDay=!1,e._domBusiness=!1,e._calOffset="0",e._calMonths=[],e._hadCalMonths=!1,e._calendarEntity="",e._seasonMonths=[],e._endsMode="never",e._endsCount="",e._endsUntil="",e._notes="",e._documentationUrl="",e._customIcon="",e._notifyIcon="",e._notifyTexts={},e._notifyTextsOpen=!1,e._priority="normal",e._labels="",e._mirrorTodoEntities=[],e._mirrorTodoMode="default",e._completeWhenEntity="",e._completeWhenState="",e._completeWhenAnyTime=!1,e._completeWhenFor="",e._enabled=!0,e._lastPerformed="",e._nfcTagId="",e._requireTagScan=!1,e._allowSkip=!0,e._askResult=!1,e._onFailDue="",e._onFailPause=[],e._onFailPauseSelf=!1,e._notifyEnabled=!0,e._readingUnit="",e._readings=[],e._readingsOpen=!1,e._consumesParts={},e._sharedPoolsOpen=!1,e._consumesQtyText={},e._responsibleUserId=null,e._assigneePool=[],e._rotationStrategy="",e._weekdayAssignees=[null,null,null,null,null,null,null],e._checklistText="",e._phaseDefs=[],e._phasesOpen=!1,e._phaseSeq=[],e._requiredCompletion=[],e._scheduleTime="",e._scheduleTimeOn=!1,e._environmentalEntity="",e._environmentalAttribute="",e._environmentalInitial="",e._environmentalAttributeInitial="",e._adaptiveEnabled=!1,e._adaptiveOpen=!1,e._adaptiveAlpha=w.alpha,e._adaptiveMin=w.min,e._adaptiveMax=w.max,e._adaptiveSeasonal=!0,e._adaptivePrediction=!0,e._adaptiveInitial=Y(e),e._adaptiveWasEnabled=!1,e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1,e._actionTesting=!1,e._actionTestResult="",e._actionTestError="",e._quickOn=!1,e._qcNotes="",e._qcCost="",e._qcDuration="",e._qcFeedback="",e._qcValuesOpen=!1,me(e)}function X(e){return{type:e._triggerType,attribute:e._triggerAttribute,above:e._triggerAbove,below:e._triggerBelow,equals:e._triggerEquals,notEquals:e._triggerNotEquals,forMinutes:e._triggerForMinutes,targetValue:e._triggerTargetValue,deltaMode:e._triggerDeltaMode,fromState:e._triggerFromState,toState:e._triggerToState,targetChanges:e._triggerTargetChanges,runtimeHours:e._triggerRuntimeHours,onStates:e._triggerOnStates,daysBefore:e._triggerDaysBefore,idleDays:e._triggerIdleDays,idleMode:e._triggerIdleMode,template:e._triggerTemplate}}function ge(e,t){e._triggerType=t.type,e._triggerAttribute=t.attribute,e._triggerAbove=t.above,e._triggerBelow=t.below,e._triggerEquals=t.equals,e._triggerNotEquals=t.notEquals,e._triggerForMinutes=t.forMinutes,e._triggerTargetValue=t.targetValue,e._triggerDeltaMode=t.deltaMode,e._triggerFromState=t.fromState,e._triggerToState=t.toState,e._triggerTargetChanges=t.targetChanges,e._triggerRuntimeHours=t.runtimeHours,e._triggerOnStates=t.onStates,e._triggerDaysBefore=t.daysBefore,e._triggerIdleDays=t.idleDays,e._triggerIdleMode=t.idleMode,e._triggerTemplate=t.template}function me(e){e._triggerEntityId="",e._triggerEntityIds=[],e._triggerEntityLogic="any",e._suggestedAttributes=[],e._availableAttributes=[],e._entityDomain="",ge(e,J()),e._triggerCombinator="any",e._triggerBaselineValue="",e._liveBaselineValue=null,e._autoCompleteOnRecovery=!1,e._holdUntilDone=!1,e._triggerRuntimeMaxSession="",e._triggerDetailAttribute="",e._compoundLogic="AND",e._compoundConditions=[]}function Wi(e){return e._scheduleType==="one_time"&&!e._dueDate}function De(e){return e._scheduleType==="time_based"&&!(parseInt(e._intervalDays,10)>0)}function Ne(e){return e._scheduleType==="weekdays"&&e._weekdays.length===0}function Bi(e){return e._scheduleType==="sensor_based"&&e._triggerType==="template"&&!e._triggerTemplate.trim()}function Me(e){return!e._name.trim()||Wi(e)||De(e)||Ne(e)||Bi(e)}function A(e){return Ue(e)?e._dueDate:""}function Ue(e){return e._keepsDate&&e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)}function Zt(e){return{type:e._triggerType,trigger_target_changes:e._triggerTargetChanges===""?void 0:Number(e._triggerTargetChanges),trigger_from_state:k(e._triggerFromState),trigger_to_state:k(e._triggerToState)}}function ei(e){return kt(Zt(e))}function he(e){return wt(Zt(e))}function je(e){let t=parseFloat(e._triggerAbove),i=parseFloat(e._triggerBelow);return!isNaN(t)&&!isNaN(i)&&i>t}function ye(e,t){let i={};if(t.length>1&&(i.entity_logic=e._triggerEntityLogic),e._triggerType==="counter"&&e._triggerDeltaMode&&e._triggerBaselineValue){let r=parseFloat(e._triggerBaselineValue);!isNaN(r)&&r>=0&&(i.trigger_baseline_value=r)}else if(e._triggerType==="runtime"&&e._triggerRuntimeMaxSession){let r=parseInt(e._triggerRuntimeMaxSession,10);!isNaN(r)&&r>0&&(i.trigger_runtime_max_session_seconds=r)}return i}function Li(e){return Object.values(e._consumesParts).some(t=>!!t.entry_id)}function We(e){return{notes:!!e._qcNotes.trim(),cost:!isNaN(parseFloat(e._qcCost)),duration:de(e._qcDuration)!==null,photo:!1,user:!0}}function zi(e){let t=We(e);return t.notes||t.cost||t.duration||!!e._qcFeedback}function Be(e){return xt(e.hass,e._mirrorTodoMode,e.mirrorTodoDefault,e._mirrorTodoEntities,e._objectMirrorLists,e.todoPersonLists,{responsible_user_id:e._responsibleUserId,assignee_pool:e._assigneePool})}function ve(e){let t=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[];return{name:e._name,enabled:e._enabled,typeLabel:n(e._type,e._lang),scheduleType:e._scheduleType,intervalDays:e._intervalDays,intervalUnit:e._intervalUnit,intervalAnchor:e._intervalAnchor,dueDate:e._scheduleType==="sensor_based"?A(e):e._dueDate,weekdays:e._weekdays,nth:e._nth,nthWeekday:e._nthWeekday,domDay:e._domDay,domLastDay:e._domLastDay,domBusiness:e._domBusiness,calOffset:e._calOffset,calMonths:e._calMonths,calendarEntity:e._calendarEntity?S(e.hass,e._calendarEntity):"",warningDays:e._warningDays,trigger:X(e),triggerEntityIds:t,triggerUnit:yt(e.hass,{trigger_config:{type:e._triggerType,entity_id:t[0]}}),triggerCombinator:e._triggerCombinator,entityLogic:e._triggerEntityLogic,compoundLogic:e._compoundLogic,compoundCount:e._compoundConditions.length,compoundEntityIds:e._compoundConditions.flatMap(i=>i.entityIds.split(",").map(r=>r.trim()).filter(Boolean)),completeWhenEntity:e._completeWhenEntity,completeWhenState:e._completeWhenState,completeWhenFor:e._completeWhenFor,completeWhenAnyTime:e._completeWhenAnyTime,quickOn:e._quickOn,requiredCount:e._requiredCompletion.length,allowSkip:e._allowSkip,requireTagScan:e._requireTagScan,askResult:e._askResult,completesOnRecovery:e._autoCompleteOnRecovery&&!e._holdUntilDone,checklistCount:e.checklistsEnabled?e._checklistText.split(`
`).filter(i=>i.trim()).length:0,partsCount:Object.keys(e._consumesParts).length,responsibleUserId:e._responsibleUserId,pool:e._assigneePool,rotation:e._rotationStrategy,notifyEnabled:e._notifyEnabled,ownTexts:Fe(e._notifyTexts).length>0,mirrorLists:Be(e).lists}}function ti(e){if(qe(e)){let t=parseInt(e._adaptiveMin,10),i=parseInt(e._adaptiveMax,10);if(!isNaN(t)&&!isNaN(i)&&t>i)return`${n("adaptive_min_interval",e._lang)} > ${n("adaptive_max_interval",e._lang)}`}return e._triggerType==="threshold"&&je(e)?n("trigger_hint_overlap",e._lang):e._scheduleType==="calendar"&&!e._calendarEntity.trim().startsWith("calendar.")?n("calendar_entity_required",e._lang):null}function ii(e){let t={...e._consumesParts};for(let i of Object.keys(t)){let r=e._consumesQtyText[i];if(r===void 0)continue;let a=parseFloat(r.replace(",","."));if(!Number.isFinite(a)||a<F[0]||a>F[1]){let l=_=>q(_,e._lang,{maximumFractionDigits:2});return e._error=n("settings_value_out_of_range",e._lang).replace("{min}",l(F[0])).replace("{max}",l(F[1])),!1}t[i]={...t[i],quantity:a}}return e._consumesParts=t,!0}function ni(e){return e._completeWhenEntity&&parseInt(e._completeWhenFor,10)>G[1]?n("settings_value_out_of_range",e._lang).replace("{min}","1").replace("{max}",q(G[1],e._lang)):null}function ri(e){let t={type:e._taskId?"maintenance_supporter/task/update":"maintenance_supporter/task/create",entry_id:e._entryId,name:e._name,task_type:e._type,schedule_type:e._scheduleType,warning_days:Number.isNaN(parseInt(e._warningDays,10))?e.defaultWarningDays:Math.max(0,parseInt(e._warningDays,10))},i=e._earliestCompletionDays.trim();if(t.earliest_completion_days=i===""?null:Math.max(0,parseInt(i,10)||0),e._taskId&&(t.task_id=e._taskId),e._scheduleType==="one_time")t.due_date=e._dueDate||null,t.interval_days=null;else if(L.includes(e._scheduleType))t.schedule={...ai(e),...be(e)},t.interval_days=null,e._taskId&&(t.due_date=null);else{let l=A(e);e._taskId&&(t.due_date=l||null),l&&(t.schedule={kind:"one_time",due_date:l}),e._scheduleType!=="manual"&&e._intervalDays?(t.interval_days=parseInt(e._intervalDays,10),t.interval_unit=e._intervalUnit,t.interval_anchor=e._intervalAnchor,e._scheduleType==="time_based"&&(t.schedule={kind:"interval",...be(e)})):e._taskId&&(t.interval_days=null,t.interval_anchor="completion")}t.notes=e._notes||null,t.documentation_url=e._documentationUrl||null,t.custom_icon=e._customIcon||null,t.notify_icon=e._notifyIcon.trim()||null,t.notification_texts=St(e._notifyTexts),t.priority=e._priority,t.labels=e._labels.split(",").map(l=>l.trim()).filter(Boolean);let r=Be(e);t.mirror_todo_entities=r.entities,t.mirror_todo_use_default=r.useDefault,t.enabled=e._enabled,(!e._taskId||e._lastPerformed!==e._loadedLastPerformed)&&(t.last_performed=e._lastPerformed||null),t.nfc_tag_id=e._nfcTagId||null,t.require_tag_scan=e._requireTagScan,t.allow_skip=e._allowSkip,t.ask_result=e._askResult,t.on_fail=gt(e._askResult,{due:e._onFailDue,pause:e._onFailPause,pauseSelf:e._onFailPauseSelf});let a=parseInt(e._completeWhenFor,10);t.complete_when=e._completeWhenEntity&&e._completeWhenState.trim()?{entity_id:e._completeWhenEntity,to_state:e._completeWhenState.trim(),...e._completeWhenAnyTime?{any_time:!0}:{},...a>0?{for_minutes:a}:{}}:null,t.notify_enabled=e._notifyEnabled,t.reading_unit=e._readingUnit.trim()||null,t.readings=_t(e._readings);{let l={};for(let u of e._phaseDefs){if(!u.name.trim())continue;let g={...u.carry,name:u.name.trim()},v=u.checklistText.split(`
`).map(m=>m.trim()).filter(Boolean);v.length&&(g.checklist=v);let y=[];if(u.partId){let m=parseFloat(u.partQty);y.push({part_id:u.partId,quantity:Number.isFinite(m)&&m>0?m:1})}for(let m of u.extraParts)y.push(m.entry_id?{part_id:m.part_id,quantity:m.quantity,entry_id:m.entry_id}:{part_id:m.part_id,quantity:m.quantity});y.length&&(g.consumes_parts=y),u.reqOverride&&(g.required_completion_fields=[...u.reqFields]),l[u.id]=g}let _=e._phaseSeq.filter(u=>u in l);t.phases=Object.keys(l).length&&_.length?l:null,t.phase_sequence=t.phases?_:null}if((e.parts.length||e._foreignOwners.length)&&(t.consumes_parts=Object.values(e._consumesParts).map(l=>l.entry_id?{part_id:l.part_id,quantity:l.quantity,entry_id:l.entry_id}:{part_id:l.part_id,quantity:l.quantity})),(!e._taskId||e._responsibleUserId!==e._loadedResponsibleUserId)&&(t.responsible_user_id=e._responsibleUserId),t.assignee_pool=e._assigneePool,t.required_completion_fields=e._requiredCompletion,t.rotation_strategy=e._assigneePool.length>=2&&e._rotationStrategy?e._rotationStrategy:null,t.weekday_assignees=t.rotation_strategy?W(e._weekdayAssignees,e._assigneePool):null,e._scheduleType==="sensor_based"&&e._triggerType==="compound"){let l=e._compoundConditions.map(Yt).filter(_=>_!==null);if(l.length>0){let _={type:"compound",compound_logic:e._compoundLogic,conditions:l};e._autoCompleteOnRecovery&&(_.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(_.trigger_combinator="all"),e._triggerDetailAttribute&&(_.detail_attribute=e._triggerDetailAttribute),t.trigger_config=_}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerType==="template"){let l=e._triggerTemplate.trim();if(l){let _={type:"template",value_template:l};e._holdUntilDone?_.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(_.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(_.trigger_combinator="all"),t.trigger_config=_}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerEntityId){let l=e._triggerEntityIds.length>0?e._triggerEntityIds:[e._triggerEntityId],_={entity_id:l[0],entity_ids:l,type:e._triggerType};K(_,X(e)),e._holdUntilDone&&he(e)?_.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(_.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(_.trigger_combinator="all"),e._triggerDetailAttribute&&(_.detail_attribute=e._triggerDetailAttribute),Object.assign(_,ye(e,l)),t.trigger_config=_}else e._taskId&&(t.trigger_config=null);if(e.scheduleTimeEnabled&&pe.includes(e._scheduleType)){let l=e._scheduleTimeOn?e._scheduleTime.trim():"";t.schedule_time=/^([01]\d|2[0-3]):[0-5]\d$/.test(l)?l:null}if(e.checklistsEnabled){let l=e._checklistText.split(`
`).map(_=>_.trim()).filter(Boolean).slice(0,100);t.checklist=l.length?l:null}if(e.completionActionsEnabled||e._actionPresent){let l=e._actionService.trim();if(l&&/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(l)){let _={service:l},u=e._actionTargetEntity.trim();e._actionTargetStored&&u===e._actionTargetInitial?_.target=JSON.parse(JSON.stringify(e._actionTargetStored)):u&&(_.target={entity_id:u});let g=Vi(e);Object.keys(g).length>0&&(_.data=g),e._actionSkipAuto&&(_.skip_auto=!0),t.on_complete_action=_}else t.on_complete_action=null}{let l={};e._qcNotes.trim()&&(l.notes=e._qcNotes.trim());let _=parseFloat(e._qcCost);isNaN(_)||(l.cost=_);let u=de(e._qcDuration);u!==null&&(l.duration=u),e._qcFeedback&&(l.feedback=e._qcFeedback),t.quick_complete_defaults=e._quickOn?l:null}return t}function ai(e){let t=a=>{let l=parseInt(e._calOffset,10)||0;return l&&(a.offset=Math.max(-U,Math.min(l,U))),a},i=a=>((e._calMonths.length||e._hadCalMonths)&&(a.months=[...e._calMonths].sort((l,_)=>l-_)),t(a));if(e._scheduleType==="weekdays")return t({kind:"weekdays",weekdays:[...e._weekdays].sort((a,l)=>a-l)});if(e._scheduleType==="nth_weekday")return i({kind:"nth_weekday",nth:parseInt(e._nth,10),weekday:parseInt(e._nthWeekday,10)});if(e._scheduleType==="calendar")return t({kind:"calendar",entity_id:e._calendarEntity.trim()});let r={kind:"day_of_month",day:e._domLastDay?-1:parseInt(e._domDay,10)||1};return e._domBusiness&&(r.business=!0),i(r)}function be(e){let t={};if(e._seasonMonths.length&&(t.season_months=[...e._seasonMonths].sort((i,r)=>i-r)),e._endsMode==="count"){let i=parseInt(e._endsCount,10);i>=1&&(t.ends={count:i})}else e._endsMode==="until"&&e._endsUntil&&(t.ends={until:e._endsUntil});return t}function si(e){if(e._scheduleType==="one_time")return e._dueDate?{kind:"one_time",due_date:e._dueDate}:null;if(e._scheduleType==="calendar"&&!e._calendarEntity.trim())return null;if(L.includes(e._scheduleType))return{...ai(e),...be(e)};let t=parseInt(e._intervalDays,10);return A(e)?{kind:"one_time",due_date:A(e)}:e._scheduleType==="manual"||!t||t<=0?null:{kind:"interval",every:t,unit:e._intervalUnit,anchor:e._intervalAnchor,...be(e)}}function Vi(e){if(e._actionDataJsonFallback.trim())try{let t=JSON.parse(e._actionDataJsonFallback);if(t&&typeof t=="object"&&!Array.isArray(t))return t}catch{}return{...e._actionData}}function li(e,t){return{type:"maintenance_supporter/task/set_environmental_entity",entry_id:e._entryId,task_id:t,environmental_entity:e._environmentalEntity||null,environmental_attribute:e._environmentalAttribute||null}}function oi(e,t){let i=parseFloat(e._adaptiveAlpha),r=parseInt(e._adaptiveMin,10),a=parseInt(e._adaptiveMax,10);return{type:"maintenance_supporter/task/set_adaptive",entry_id:e._entryId,task_id:t,enabled:e._adaptiveEnabled,...i>=j[0]&&i<=j[1]?{ewa_alpha:i}:{},...!isNaN(r)&&r>=1?{min_interval_days:r}:{},...!isNaN(a)&&a>=1?{max_interval_days:a}:{},seasonal_enabled:e._adaptiveSeasonal,sensor_prediction_enabled:e._adaptivePrediction}}function ci(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return{error:n("action_test_bad_format",e._lang),showMs:5e3};let[i,r]=t.split(".");if(!e.hass?.services?.[i]?.[r])return{error:n("action_test_unknown_service",e._lang).replace("{service}",t),showMs:8e3};let a=e._actionTargetEntity.trim();if(a){let l=a.split(".")[0];if(l!==i&&!new Set(["homeassistant","scene","notify","persistent_notification"]).has(i))return{error:n("action_test_domain_mismatch",e._lang).replace("{service}",t).replace("{domain}",i).replace("{entity}",a).replace("{entity_domain}",l).replace("{suggestion}",`${l}.${r}`),showMs:8e3};if(!e.hass.states?.[a])return{error:n("action_test_entity_missing",e._lang).replace("{entity}",a),showMs:8e3}}return{error:null,showMs:5e3}}function di(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return null;let[i,r]=t.split("."),a=e.hass?.services?.[i]?.[r]?.fields;return!a||Object.keys(a).length===0?null:Object.entries(a).map(([l,_])=>({name:l,required:!!_.required,selector:_.selector||{text:{}}}))}function Gi(e){let t=e._actionTargetStored;return t?Object.entries(t).some(([i,r])=>i==="entity_id"?Array.isArray(r)&&r.length>1:Array.isArray(r)?r.length>0:!!r):!1}function Ki(e){let t=e._actionTargetStored||{},i=a=>(Array.isArray(a)?a:[a]).filter(l=>typeof l=="string"&&!!l),r=e.hass;return[...i(t.entity_id).map(a=>S(e.hass,a)),...i(t.device_id).map(a=>r.devices?.[a]?.name_by_user||r.devices?.[a]?.name||a),...i(t.area_id).map(a=>r.areas?.[a]?.name||a),...i(t.floor_id).map(a=>r.floors?.[a]?.name||a),...i(t.label_id)].join(", ")}function _i(e,t){if(!e.completionActionsEnabled&&!e._actionPresent)return p;let i=di(e);return s`
    ${T({cls:"ca-section",header:n("on_complete_action_title",t)},s`
      <p class="field-help">${n("on_complete_action_desc",t)}</p>
      <ha-service-picker
        .hass=${e.hass}
        .value=${e._actionService}
        @value-changed=${r=>{e._actionService=r.detail.value||"";let a=di(e);if(a){let l=new Set(a.map(_=>_.name));e._actionData=Object.fromEntries(Object.entries(e._actionData).filter(([_])=>l.has(_)))}}}
      ></ha-service-picker>
      <ha-form
        .hass=${e.hass}
        .schema=${[{name:"target_entity",selector:{entity:{}}}]}
        .data=${{target_entity:e._actionTargetEntity}}
        .computeLabel=${()=>n("on_complete_action_target",t)}
        @value-changed=${r=>{let a=r.detail.value;e._actionTargetEntity=a.target_entity||""}}
      ></ha-form>
      ${Gi(e)&&e._actionTargetEntity.trim()===e._actionTargetInitial?s`<p class="field-help ca-target-more">${n("on_complete_action_target_more",t).replace("{targets}",Ki(e))}</p>`:p}
      <p class="field-help ca-domain-hint">
        ${n("on_complete_action_target_hint",t)}
      </p>
      ${f({cls:"ca-skip-auto",checked:e._actionSkipAuto,onChange:r=>{e._actionSkipAuto=r.target.checked}},s`<span>${n("on_complete_action_skip_auto",t)}</span>`)}
      ${i?s`
            <ha-form
              class="ca-data-form"
              .hass=${e.hass}
              .schema=${i}
              .data=${e._actionData}
              @value-changed=${r=>{e._actionData={...r.detail.value}}}
            ></ha-form>
          `:s`
            <ms-textfield
              label="${n("on_complete_action_data",t)}"
              placeholder="{}"
              .value=${e._actionDataJsonFallback}
              @input=${r=>{e._actionDataJsonFallback=r.target.value}}
            ></ms-textfield>
          `}
      <div class="ca-test-row">
        <button type="button" ?disabled=${e._actionTesting||!e._actionService}
          @click=${e._testAction}>
          ${e._actionTesting?"\u2026":n("on_complete_action_test",t)}
        </button>
        ${e._actionTestResult==="ok"?s`<span class="ca-test-ok">${n("on_complete_action_test_success",t)}</span>`:p}
        ${e._actionTestResult==="error"?s`<div class="ca-test-error-block">
              <span class="ca-test-error">${n("on_complete_action_test_failed",t)}</span>
              ${e._actionTestError?s`<div class="ca-test-error-detail">${e._actionTestError}</div>`:p}
            </div>`:p}
      </div>
    `)}

  `}var fe=["sensor","binary_sensor","number","input_number","input_boolean","counter","switch","climate","vacuum","cover","fan","light","water_heater","humidifier","media_player","weather","air_quality","valve","lawn_mower","lock","plant","input_select","select","input_datetime","date","datetime","timer","update"],pi=["sensor"];var P=class extends te{constructor(){super(...arguments);this.label="";this.values=[];this.lang="en";this.max=8;this._chips=[];this._draft="";this._reported="[]";this._onInput=i=>{i.stopPropagation(),!this._full&&(this._draft=i.target.value??"",this._report())};this._onKeydown=i=>{if(i.key==="Enter"){if(!this._draft.trim())return;i.preventDefault(),this._commitDraft()}else i.key==="Backspace"&&this._draft===""&&this._chips.length&&(i.preventDefault(),this._chips=this._chips.slice(0,-1),this._report())}}willUpdate(i){if(!i.has("values"))return;let r=O(this.values);JSON.stringify(r)!==this._reported&&(this._chips=r,this._draft="",this._reported=JSON.stringify(r))}_report(){let i=O([...this._chips,this._draft]),r=JSON.stringify(i);r!==this._reported&&(this._reported=r,this.dispatchEvent(new CustomEvent("states-changed",{detail:{value:i},bubbles:!0,composed:!0})))}get _full(){return this._chips.length>=this.max}_commitDraft(){if(this._full||!this._draft.trim()){this._draft="";return}this._chips=O([...this._chips,this._draft]),this._draft="",this._report()}_remove(i){this._chips=this._chips.filter((r,a)=>a!==i),this._report(),this.updateComplete.then(()=>this.focus())}focus(){this.shadowRoot?.querySelector("ms-textfield")?.shadowRoot?.querySelector("input, ha-input")?.focus()}render(){let i=this._full,r=n("remove",this.lang);return s`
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
                <button type="button" class="chip-x" aria-label="${r}: ${a}" title="${r}: ${a}"
                  @click=${()=>this._remove(l)}>✕</button>
              </span>`)}
          </div>`:p}
    `}};P.styles=N`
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
  `,o([E()],P.prototype,"label",2),o([E({attribute:!1})],P.prototype,"values",2),o([E()],P.prototype,"lang",2),o([E({type:Number})],P.prototype,"max",2),o([c()],P.prototype,"_chips",2),o([c()],P.prototype,"_draft",2);customElements.get("ms-state-chips")||customElements.define("ms-state-chips",P);function I(e,t,i){return s`<section class="form-section ${e}">
    <h3 class="section-title">${t}</h3>
    ${i}
  </section>`}function ui(e,t){return e._entityPickerFallback||!t.entityId?s`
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
  `}function z(e,t){return e._entityPickerFallback||!t.entityId?s`
      <ms-state-chips
        class="state-chips"
        .label=${t.label}
        .lang=${e._lang}
        .values=${k(t.value)}
        @states-changed=${i=>t.onInput(Pe(i.detail.value))}
      ></ms-state-chips>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:k(t.value)}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput(Pe(O(i.detail.value.s).slice(0,8)))}
    ></ha-form>
  `}function $e(e,t){let i=e._lang;return e._entityPickerFallback||!t.entityId?s`
      <ms-textfield
        label="${n("runtime_on_states",i)}"
        placeholder="on"
        .value=${t.value}
        @input=${r=>t.onInput(r.target.value)}
      ></ms-textfield>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:(t.value||"").split(",").map(r=>r.trim()).filter(Boolean)}}
      .computeLabel=${()=>n("runtime_on_states",i)}
      @value-changed=${r=>t.onInput((r.detail.value.s||[]).join(", "))}
    ></ha-form>
  `}function Z(e,t){let i=e._lang;return t.available.length>0?s`
      <div class="select-row">
        ${$()?p:s`<label>${t.label}</label>`}
        ${b({label:t.label,value:t.value,onChange:r=>t.onSelect(r.target.value)},s`
          <option value="" ?selected=${!t.value}>${n("use_entity_state",i)}</option>
          ${t.suggested.map(r=>s`<option value=${r} ?selected=${r===t.value}>${r} ★</option>`)}
          ${t.available.filter(r=>!t.suggested.includes(r.name)).map(r=>s`<option value=${r.name} ?selected=${r.name===t.value}>${r.name}${r.numeric?"":" (non-numeric)"}</option>`)}
        `)}
      </div>
    `:s`
    <ms-textfield
      label="${t.label}"
      .value=${t.value}
      @input=${r=>t.onSelect(r.target.value.trim())}
    ></ms-textfield>
  `}function xe(e,t,i,r){return s`
    <div class="select-row idle-mode">
      ${$()?p:s`<label>${n("idle_mode",e)}</label>`}
      ${b({label:n("idle_mode",e),value:i,onChange:a=>r({idleMode:a.target.value==="unavailable"?"unavailable":"no_change"})},s`
        <option value="no_change" ?selected=${i==="no_change"}>${n("idle_mode_no_change",e)}</option>
        <option value="unavailable" ?selected=${i==="unavailable"}>${n("idle_mode_unavailable",e)}</option>
      `)}
    </div>
    <ms-textfield class="idle-days" label="${n("idle_days",e)}" type="number" step="1"
      min=${Se[0]} max=${Se[1]} .value=${t}
      @input=${a=>r({idleDays:a.target.value})}></ms-textfield>
    <div class="field-help">${n(i==="unavailable"?"idle_help_unavailable":"idle_help_no_change",e)}</div>
  `}function Ee(e){let t=e._lang;return s`
    <div class="select-row">
      ${$()?p:s`<label>${n("interval_unit",t)}</label>`}
      ${b({label:n("interval_unit",t),value:e._intervalUnit,onChange:i=>e._intervalUnit=i.target.value},s`
        ${["days","weeks","months","years"].map(i=>s`<option value=${i} ?selected=${i===e._intervalUnit}>${n("unit_"+i,t)}</option>`)}
      `)}
    </div>`}function gi(e){let t=e._lang;return s`
    <div class="select-row">
      ${$()?p:s`<label>${n("compound_logic",t)}</label>`}
      ${b({label:n("compound_logic",t),value:e._compoundLogic,onChange:i=>e._compoundLogic=i.target.value},s`
        <option value="AND" ?selected=${e._compoundLogic==="AND"}>${n("compound_logic_and",t)}</option>
        <option value="OR" ?selected=${e._compoundLogic==="OR"}>${n("compound_logic_or",t)}</option>
      `)}
    </div>
    <div class="field-help">${n("compound_help",t)}</div>
    ${e._compoundConditions.length===0?s`<div class="field-help">${n("compound_no_conditions",t)}</div>`:e._compoundConditions.map((i,r)=>Qi(e,i,r))}
    <button type="button" class="secondary-btn" @click=${()=>e._addCondition()}>
      + ${n("compound_add_condition",t)}
    </button>
  `}function Qi(e,t,i){let r=e._lang,a=i+1;return s`
    <div class="compound-condition">
      <div class="compound-condition-head">
        <span class="compound-condition-title">${n("compound_condition",r)} ${a}</span>
        <button
          type="button"
          class="icon-btn"
          title="${n("compound_remove_condition",r)}"
          @click=${()=>e._removeCondition(i)}
        >✕</button>
      </div>
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${n("entity_id",r)} (${n("comma_separated",r)})"
          .value=${t.entityIds}
          @input=${l=>e._patchCondition(i,{entityIds:l.target.value})}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"condition_entities",selector:{entity:{multiple:!0,domain:fe}}}]}
        .data=${{condition_entities:t.entityIds.split(",").map(l=>l.trim()).filter(Boolean)}}
        .computeLabel=${()=>n("entity_id",r)}
        @value-changed=${l=>{let _=(l.detail.value.condition_entities||[]).filter(Boolean);e._patchCondition(i,{entityIds:_.join(", ")})}}
      ></ha-form>`}
      ${Yi(e,t,i)}
      <div class="select-row">
        ${$()?p:s`<label>${n("trigger_type",r)}</label>`}
        ${b({label:n("trigger_type",r),value:t.type,onChange:l=>e._patchCondition(i,{type:l.target.value})},s`
          ${Bt.map(l=>s`<option value=${l} ?selected=${l===t.type}>${D(l,r)}</option>`)}
        `)}
      </div>
      ${Ji(e,t,i)}
    </div>
  `}function Yi(e,t,i){let r=t.entityIds.split(",")[0]?.trim()||"",a=r?e._conditionAttrOptions[r]:void 0;return Z(e,{label:n("attribute_optional",e._lang),value:t.attribute,suggested:a?.suggested??[],available:a?.available??[],onSelect:l=>e._patchCondition(i,{attribute:l})})}function Ji(e,t,i){let r=e._lang;if(t.type==="threshold")return s`
      <ms-textfield label="${n("trigger_above",r)}" type="number" .value=${t.above}
        @input=${a=>e._patchCondition(i,{above:a.target.value})}></ms-textfield>
      <ms-textfield label="${n("trigger_below",r)}" type="number" .value=${t.below}
        @input=${a=>e._patchCondition(i,{below:a.target.value})}></ms-textfield>
      <ms-textfield label="${n("trigger_equals",r)}" type="number" .value=${t.equals}
        @input=${a=>e._patchCondition(i,{equals:a.target.value})}></ms-textfield>
      <ms-textfield label="${n("trigger_not_equals",r)}" type="number" .value=${t.notEquals}
        @input=${a=>e._patchCondition(i,{notEquals:a.target.value})}></ms-textfield>
      <ms-textfield label="${n("for_minutes",r)}" type="number" .value=${t.forMinutes}
        @input=${a=>e._patchCondition(i,{forMinutes:a.target.value})}></ms-textfield>
    `;if(t.type==="counter")return s`
      <ms-textfield label="${n("target_value",r)}" type="number" .value=${t.targetValue}
        @input=${a=>e._patchCondition(i,{targetValue:a.target.value})}></ms-textfield>
      ${f({checked:t.deltaMode,onChange:a=>e._patchCondition(i,{deltaMode:a.target.checked})},s`${n("delta_mode",r)}`)}
    `;if(t.type==="state_change"){let a=t.entityIds.split(",")[0]?.trim()||"";return s`
      ${z(e,{label:n("from_state_optional",r),value:t.fromState,entityId:a,onInput:l=>e._patchCondition(i,{fromState:l})})}
      ${z(e,{label:n("to_state_optional",r),value:t.toState,entityId:a,onInput:l=>e._patchCondition(i,{toState:l})})}
      <ms-textfield label="${n("target_changes",r)}" type="number" .value=${t.targetChanges}
        @input=${l=>e._patchCondition(i,{targetChanges:l.target.value})}></ms-textfield>
      <ms-textfield label="${n("for_minutes",r)}" type="number" .value=${t.forMinutes}
        @input=${l=>e._patchCondition(i,{forMinutes:l.target.value})}></ms-textfield>
    `}if(t.type==="runtime"){let a=t.entityIds.split(",")[0]?.trim()||"";return s`
      <ms-textfield label="${n("runtime_hours",r)}" type="number" .value=${t.runtimeHours}
        @input=${l=>e._patchCondition(i,{runtimeHours:l.target.value})}></ms-textfield>
      ${$e(e,{value:t.onStates,entityId:a,onInput:l=>e._patchCondition(i,{onStates:l})})}
    `}return t.type==="due_date"?s`
      <ms-textfield label="${n("days_before",r)}" type="number" step="1"
        min=${M[0]} max=${M[1]} .value=${t.daysBefore}
        @input=${a=>e._patchCondition(i,{daysBefore:a.target.value})}></ms-textfield>
    `:t.type==="idle"?xe(r,t.idleDays,t.idleMode,a=>e._patchCondition(i,a)):p}var Xi="{{ states('sensor.filter_hours') | float(0) > 500 }}";function Zi(e){let t=Array.isArray(e)?e.filter(i=>i!=null&&i!=="").join(", "):e!==null&&typeof e=="object"||e==null?"":String(e);return Xe(t)}function hi(e){return e._triggerType==="template"?[]:e._triggerType==="compound"?e._compoundConditions.flatMap(t=>t.entityIds.split(",").map(i=>i.trim()).filter(Boolean)):(e._triggerEntityIds.length?e._triggerEntityIds:[e._triggerEntityId]).filter(Boolean)}function yi(e){if(!e._open||e._betaStep!=="form"||e._ruleSel!=="trigger"||e._scheduleType!=="sensor_based")return[];let t=[];if(e._triggerType==="compound")for(let i of e._compoundConditions){let r=i.entityIds.split(",")[0]?.trim()||"";r&&t.push(r)}return t.push(...hi(e)),(e.environmentalFeature||e._environmentalInitial)&&e._environmentalEntity&&t.push(e._environmentalEntity),t}function vi(e,t){return e._scheduleType!=="sensor_based"?p:I("trigger-section",n("task_section_trigger",t),s`
        ${en(e)}
        ${e._scheduleType==="sensor_based"&&(e.environmentalFeature||e._environmentalInitial)?s`
          ${e._entityPickerFallback?s`
            <ms-textfield
              label="${n("environmental_entity_optional",t)}"
              helper="${n("environmental_entity_helper",t)}"
              .value=${e._environmentalEntity}
              @input=${i=>e._environmentalEntity=i.target.value.trim()}
            ></ms-textfield>
          `:s`
          <ha-form
            class="entity-picker-form"
            .hass=${e.hass}
            .schema=${[{name:"environmental_entity",selector:{entity:{domain:pi}}}]}
            .data=${{environmental_entity:e._environmentalEntity}}
            .computeLabel=${()=>n("environmental_entity_optional",t)}
            .computeHelper=${()=>n("environmental_entity_helper",t)}
            @value-changed=${i=>{e._environmentalEntity=(i.detail.value.environmental_entity||"").trim()}}
          ></ha-form>`}
          ${e._environmentalEntity?on(e,t):p}
        `:p}
  `)}function en(e){if(e._scheduleType!=="sensor_based")return p;let t=e._lang,i=e._triggerType==="compound",r=e._triggerType==="template",a=!!e.hass?.user?.is_admin,l=Wt.filter(_=>_!=="template"||a||r);return s`
    <div class="select-row">
      ${$()?p:s`<label>${n("trigger_type",t)}</label>`}
      ${b({label:n("trigger_type",t),value:e._triggerType,onChange:_=>{e._triggerType=_.target.value,e._dropSeededInterval(),e._seedUpdateRule()}},s`
        ${l.map(_=>s`<option value=${_} ?selected=${_===e._triggerType}>${D(_,t)}</option>`)}
      `)}
    </div>
    ${i?gi(e):r?tn(e,t,a):s`
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${n("entity_id",t)} (${n("comma_separated",t)})"
          .value=${e._triggerEntityIds.length>0?e._triggerEntityIds.join(", "):e._triggerEntityId}
          @input=${_=>{let g=_.target.value.split(",").map(v=>v.trim()).filter(Boolean);e._triggerEntityId=g[0]||"",e._triggerEntityIds=g,e._seedUpdateRule(),g[0]&&e._fetchEntityAttributes(g[0])}}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"trigger_entities",selector:{entity:{multiple:!0,domain:fe}}}]}
        .data=${{trigger_entities:e._triggerEntityIds.length>0?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[]}}
        .computeLabel=${()=>n("entity_id",t)}
        @value-changed=${_=>{let u=(_.detail.value.trigger_entities||[]).filter(Boolean);e._triggerEntityId=u[0]||"",e._triggerEntityIds=u,e._seedUpdateRule(),u[0]?e._fetchEntityAttributes(u[0]):e._fetchEntityAttributes("")}}
      ></ha-form>`}
      ${e._triggerEntityIds.length>1?s`
        <div class="select-row">
          ${$()?p:s`<label>${n("entity_logic",t)}</label>`}
          ${b({label:n("entity_logic",t),value:e._triggerEntityLogic,onChange:_=>e._triggerEntityLogic=_.target.value},s`
            <option value="any" ?selected=${e._triggerEntityLogic==="any"}>${n("entity_logic_any",t)}</option>
            <option value="all" ?selected=${e._triggerEntityLogic==="all"}>${n("entity_logic_all",t)}</option>
          `)}
        </div>
      `:p}
      ${Z(e,{label:n("attribute_optional",t),value:e._triggerAttribute,suggested:e._suggestedAttributes,available:e._availableAttributes,onSelect:_=>e._triggerAttribute=_})}
      ${nn(e)}
      ${rn(e)}
    `}
    ${ln(e,t)}
    ${he(e)?sn(e,t):s`
      ${f({checked:e._autoCompleteOnRecovery,onChange:_=>e._autoCompleteOnRecovery=_.target.checked},s`${n("auto_complete_on_recovery",t)}`)}
      <div class="field-help">${n("auto_complete_on_recovery_help",t)}</div>
    `}
    <ms-textfield
      label="${n("safety_interval",t)}"
      type="number"
      .value=${e._intervalDays}
      @input=${_=>e._intervalDays=_.target.value}
    ></ms-textfield>
    ${e._intervalDays?Ee(e):p}
    ${e._intervalDays?s`
          <div class="select-row">
            ${$()?p:s`<label>${n("trigger_combinator",t)}</label>`}
            ${b({label:n("trigger_combinator",t),value:e._triggerCombinator,onChange:_=>e._triggerCombinator=_.target.value},s`
              <option value="any" ?selected=${e._triggerCombinator==="any"}>${n("trigger_combinator_any",t)}</option>
              <option value="all" ?selected=${e._triggerCombinator==="all"}>${n("trigger_combinator_all",t)}</option>
            `)}
          </div>
        `:p}
  `}function tn(e,t,i){return s`
    <ms-textfield
      class="template-field"
      multiline
      rows="4"
      label=${n("trigger_type_template",t)}
      .value=${e._triggerTemplate}
      ?disabled=${!i}
      @input=${r=>{e._triggerTemplate=r.target.value,e._templateError=""}}
    ></ms-textfield>
    ${e._templateError?s`<div class="template-error" role="alert">${e._templateError}</div>`:p}
    ${i?s`<div class="field-help template-help">${n("trigger_template_help",t)} <code>${Xi}</code></div>`:s`<div class="field-help template-admin-only">${n("trigger_template_admin_only",t)}</div>`}
  `}function nn(e){let t=e._lang;return e._triggerType==="threshold"?s`
      <ms-textfield
        label="${n("trigger_above",t)}"
        type="number"
        step="any"
        .value=${e._triggerAbove}
        @input=${i=>e._triggerAbove=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("trigger_below",t)}"
        type="number"
        step="any"
        .value=${e._triggerBelow}
        @input=${i=>e._triggerBelow=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("trigger_equals",t)}"
        type="number"
        step="any"
        .value=${e._triggerEquals}
        @input=${i=>e._triggerEquals=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("trigger_not_equals",t)}"
        type="number"
        step="any"
        .value=${e._triggerNotEquals}
        @input=${i=>e._triggerNotEquals=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("for_at_least_minutes",t)}"
        type="number"
        min=${se[0]}
        max=${se[1]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${mi(e,t)}
    `:e._triggerType==="counter"?s`
      <ms-textfield
        label="${n("target_value",t)}"
        type="number"
        step="any"
        .value=${e._triggerTargetValue}
        @input=${i=>e._triggerTargetValue=i.target.value}
      ></ms-textfield>
      ${f({checked:e._triggerDeltaMode,onChange:i=>e._triggerDeltaMode=i.target.checked},s`${n("delta_mode",t)}`)}
      ${e._triggerDeltaMode?s`
            <ms-textfield
              label="${n("baseline_start_value",t)}"
              type="number"
              step="any"
              .value=${e._triggerBaselineValue}
              @input=${i=>e._triggerBaselineValue=i.target.value}
            ></ms-textfield>
            <div class="field-help">
              ${e._taskId?n("baseline_start_help_edit",t):n("baseline_start_help",t)}
              ${e._taskId&&e._liveBaselineValue!=null?s`<div class="baseline-effective">
                    ${n("baseline_current_effective",t).replace("{value}",String(e._liveBaselineValue))}
                  </div>`:p}
            </div>
          `:p}
    `:e._triggerType==="state_change"?s`
      ${z(e,{label:n("from_state_optional",t),value:e._triggerFromState,entityId:e._triggerEntityId,onInput:i=>e._triggerFromState=i})}
      <div class="field-help">${n("state_value_help",t)}</div>
      ${z(e,{label:n("to_state_optional",t),value:e._triggerToState,entityId:e._triggerEntityId,onInput:i=>e._triggerToState=i})}
      <div class="field-help">${n("state_several_help",t)}</div>
      ${an(e,t)}
      <ms-textfield
        label="${n("target_changes",t)}"
        type="number"
        min=${bt[0]}
        .value=${e._triggerTargetChanges}
        @input=${i=>e._triggerTargetChanges=i.target.value}
      ></ms-textfield>
      <div class="field-help">${n("target_changes_help",t)}</div>
      ${(e._triggerTargetChanges||"1")==="1"&&(e._triggerFromState||e._triggerToState)?s`<div class="field-help">${n("state_latch_help",t)}</div>`:p}
      <ms-textfield
        label="${n("for_at_least_minutes",t)}"
        type="number"
        min=${se[0]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${mi(e,t)}
      <div class="field-help">${n("for_minutes_state_help",t)}</div>
    `:e._triggerType==="runtime"?s`
      <ms-textfield
        label="${n("runtime_hours",t)}"
        type="number"
        step="1"
        .value=${e._triggerRuntimeHours}
        @input=${i=>e._triggerRuntimeHours=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("runtime_max_session",t)}"
        type="number"
        step="1"
        .value=${e._triggerRuntimeMaxSession}
        @input=${i=>e._triggerRuntimeMaxSession=i.target.value}
      ></ms-textfield>
      <div class="field-help">${n("runtime_max_session_help",t)}</div>
      ${$e(e,{value:e._triggerOnStates,entityId:e._triggerEntityId,onInput:i=>e._triggerOnStates=i})}
      <div class="field-help">${n("runtime_on_states_help",t)}</div>
    `:e._triggerType==="idle"?xe(t,e._triggerIdleDays,e._triggerIdleMode,i=>{i.idleDays!==void 0&&(e._triggerIdleDays=i.idleDays),i.idleMode!==void 0&&(e._triggerIdleMode=i.idleMode)}):e._triggerType==="due_date"?s`
      <ms-textfield
        label="${n("days_before",t)}"
        type="number"
        step="1"
        min=${M[0]}
        max=${M[1]}
        .value=${e._triggerDaysBefore}
        @input=${i=>e._triggerDaysBefore=i.target.value}
      ></ms-textfield>
      <div class="field-help">${n("days_before_help",t)}</div>
    `:p}function rn(e){if(e._triggerType==="compound")return p;let t=e._triggerType==="threshold"&&je(e)?s`<div class="trigger-live-hint warn">${n("trigger_hint_overlap",e._lang)}</div>`:p,i=e._triggerEntityId||e._triggerEntityIds[0];if(!i||!e.hass?.states)return t;let r=e.hass.states[i];if(!r)return t;let a=e._lang,l=r.attributes?.unit_of_measurement,_=e._triggerAttribute?r.attributes?.[e._triggerAttribute]:r.state,u=typeof _=="number"?_:parseFloat(String(_)),g=_!=="unknown"&&_!=="unavailable"&&_!=null&&!isNaN(u),v=h=>q(h,a,{maximumFractionDigits:1}),y=h=>Ze(v(h),typeof l=="string"?l:"",a),m=[];if(e._triggerType==="threshold"){let h=parseFloat(e._triggerAbove),x=parseFloat(e._triggerBelow),H=parseFloat(e._triggerEquals),C=parseFloat(e._triggerNotEquals);if([h,x,H,C].every(R=>isNaN(R)))return p;g&&m.push(n("trigger_hint_now",a).replace("{value}",y(u))),isNaN(h)||m.push(n("trigger_hint_above",a).replace("{target}",y(h))),isNaN(x)||m.push(n("trigger_hint_below",a).replace("{target}",y(x))),isNaN(H)||m.push(n("trigger_hint_equals",a).replace("{target}",y(H))),isNaN(C)||m.push(n("trigger_hint_not_equals",a).replace("{target}",y(C)))}else if(e._triggerType==="counter"){let h=parseFloat(e._triggerTargetValue);if(isNaN(h))return p;e._triggerDeltaMode?e._taskId?m.push(n("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):g?m.push(n("trigger_hint_counter_delta",a).replace("{value}",y(u)).replace("{due}",y(u+h)).replace("{target}",y(h))):m.push(n("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):(g&&m.push(n("trigger_hint_now",a).replace("{value}",y(u))),m.push(n("trigger_hint_counter_abs",a).replace("{target}",y(h))))}else if(e._triggerType==="runtime"){let h=parseFloat(e._triggerRuntimeHours);if(isNaN(h))return p;m.push(n("trigger_hint_runtime",a).replace("{hours}",v(h))),m.push(n("trigger_hint_state_now",a).replace("{value}",B(e.hass,i,String(r.state))))}else if(e._triggerType==="state_change"){let h=e._triggerAttribute||null,x=R=>B(e.hass,i,R,h),H=parseInt(e._triggerTargetChanges,10)||1,C=Ye(k(e._triggerToState).map(x),a);m.push((C?n("trigger_hint_state_change_to",a).replace("{state}",C):n("trigger_hint_state_change",a)).replace("{count}",String(H))),_!=null&&m.push(n("trigger_hint_state_now",a).replace("{value}",x(String(_))))}else if(e._triggerType==="due_date"){let h=parseInt(e._triggerDaysBefore,10)||0;m.push(h===0?n("trigger_hint_due_date_same_day",a):Qe("trigger_hint_due_date","trigger_hint_due_date_one",h,a,"days"));let x=_==null?"":String(_);x&&!isNaN(Date.parse(x))&&m.push(n("trigger_hint_due_date_now",a).replace("{date}",ie(x,a)))}return m.length?s`<div class="trigger-live-hint">${m.join(" ")}</div>${t}`:t}function an(e,t){let i=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[],r=Vt(e.hass?.states,{entityIds:i,from:e._triggerFromState,to:e._triggerToState,changes:e._triggerTargetChanges},e._taskId?e._openedRule:null);if(!r)return p;let a=parseInt(e._triggerForMinutes,10)>0,l=n(a?"state_rule_starts_due_hold":"state_rule_starts_due",t).replace("{name}",S(e.hass,r)).replace("{state}",B(e.hass,r,e.hass?.states?.[r]?.state??""));return s`<div class="trigger-live-hint starts-due" role="status">${l}</div>`}function mi(e,t){let i=parseInt(e._triggerForMinutes,10);return!Number.isFinite(i)||i<120?p:s`<div class="field-help hold-readable">= ${Je(i,t)}</div>`}function sn(e,t){let i=e._holdUntilDone?"hold":e._autoCompleteOnRecovery?"done":"ok",r={ok:"trigger_end_ok",done:"trigger_end_done",hold:"trigger_end_hold"},a=u=>{e._autoCompleteOnRecovery=u==="done",e._holdUntilDone=u==="hold"},l=ei(e),_=n(l?"trigger_end":e._triggerType==="due_date"?"trigger_end_date":e._triggerType==="template"?"trigger_end_template":"trigger_end_value",t);return s`
    <div class="trigger-end" role="radiogroup" aria-label=${_}>
      <div class="field-label">${_}</div>
      ${Object.keys(r).map(u=>s`
        <label class="trigger-end-option">
          <input type="radio" name="trigger-end" value=${u} .checked=${i===u} @change=${()=>a(u)} />
          ${n(r[u],t)}
        </label>
      `)}
      ${i==="done"?s`<div class="field-help">${n("auto_complete_on_recovery_help",t)}</div>`:p}
      ${i==="hold"?s`<div class="field-help">${n(l?"trigger_end_hold_help":"trigger_end_hold_help_level",t)}</div>`:p}
    </div>
  `}function ln(e,t){let i=hi(e);if(!i.length)return p;let r=e.hass?.states??{},a=new Map;for(let g of i)for(let v of e._conditionAttrOptions[g]?.available??[])a.has(v.name)||a.set(v.name,Zi(r[g]?.attributes?.[v.name]));let l=e._triggerDetailAttribute;l&&!a.has(l)&&a.set(l,"");let _=n("trigger_detail_attribute",t),u=a.size?s`
      <div class="select-row">
        ${$()?p:s`<label>${_}</label>`}
        ${b({label:_,cls:"detail-attribute-select",value:l,onChange:g=>e._triggerDetailAttribute=g.target.value},s`
          <option value="" ?selected=${!l}>${n("trigger_detail_none",t)}</option>
          ${[...a.entries()].sort(([g],[v])=>g.localeCompare(v)).map(([g,v])=>s`<option value=${g} ?selected=${g===l}>${v?`${g}: ${v}`:g}</option>`)}
        `)}
      </div>`:s`
      <ms-textfield class="detail-attribute-input" label=${_} .value=${l}
        @input=${g=>e._triggerDetailAttribute=g.target.value.trim()}></ms-textfield>`;return s`${u}<div class="field-help">${n("trigger_detail_attribute_help",t)}</div>`}function on(e,t){let i=e._conditionAttrOptions[e._environmentalEntity];return Z(e,{label:n("environmental_attribute_optional",t),value:e._environmentalAttribute,suggested:i?.suggested??[],available:i?.available??[],onSelect:r=>e._environmentalAttribute=r})}function ze(e,t,i){let r=re({part_id:t.id,entry_id:i}),a=e._consumesParts[r],l=i?{part_id:t.id,quantity:1,entry_id:i}:{part_id:t.id,quantity:1};return s`
    <div class="consumes-row">
      ${f({cls:"consumes-check",checked:a!==void 0,onChange:_=>{let u={...e._consumesParts};if(_.target.checked)u[r]=u[r]||l;else{delete u[r];let g={...e._consumesQtyText};delete g[r],e._consumesQtyText=g}e._consumesParts=u}},s`<span>${t.name}${t.unit?` (${et(t.unit,e._lang)})`:""}</span>`)}
      ${a!==void 0?s`<input
            class="consumes-qty"
            aria-label=${`${t.name}: ${n("quantity",e._lang)}`}
            type="number"
            min=${F[0]}
            max=${F[1]}
            step="0.01"
            .value=${ae(e._consumesQtyText[r]??String(a.quantity))}
            @input=${_=>{let u=_.target.value;e._consumesQtyText={...e._consumesQtyText,[r]:u};let g=parseFloat(u.replace(",","."));Number.isFinite(g)&&g>=F[0]&&(e._consumesParts={...e._consumesParts,[r]:{...l,quantity:g}})}}
          />`:p}
    </div>
  `}function bi(e,t){let i=r=>e._phaseDefs.find(a=>a.id===r)?.name||r;return s`
    ${T({cls:"phases-section",open:e._phasesOpen,header:n("phases_section",t)},s`
    <div class="field-help">${n("phases_hint",t)}</div>
    ${e._phaseDefs.map(r=>s`
      <div class="phase-def">
        <div class="phase-def-head">
          <ms-textfield
            label="${n("phase_name",t)}"
            .value=${r.name}
            @input=${a=>e._patchPhaseDef(r.id,{name:a.target.value})}
          ></ms-textfield>
          ${e.parts.length?s`
            ${b({label:n("spare_part",t),cls:"phase-part",value:r.partId,onChange:a=>{let l=a.target.value;e._patchPhaseDef(r.id,r.partQty?{partId:l}:{partId:l,partQty:"1"})}},s`
              <option value="">—</option>
              ${e.parts.map(a=>s`<option value=${a.id} ?selected=${a.id===r.partId}>${a.name}</option>`)}
            `)}
            ${r.partId?s`
              <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                   field to 1 and the next digit gave "13" (bug audit
                   2026-09-26 #2); an empty field saves as 1. -->
              <input class="phase-qty" aria-label=${n("quantity",t)} type="number" min=${le[0]} step="0.01" placeholder="1" .value=${ae(r.partQty)}
                @input=${a=>e._patchPhaseDef(r.id,{partQty:a.target.value})} />
            `:p}
          `:p}
          <ha-icon-button class="phase-remove" .label=${n("remove",t)} @click=${()=>e._removePhaseDef(r.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
        ${e.checklistsEnabled?s`
          <textarea
            class="checklist-textarea phase-checklist"
            rows="2"
            placeholder="${n("checklist_placeholder",t)}"
            .value=${r.checklistText}
            @input=${a=>e._patchPhaseDef(r.id,{checklistText:a.target.value})}
          ></textarea>
        `:p}
        ${f({cls:"req-option phase-req-toggle",checked:r.reqOverride,onChange:a=>e._patchPhaseDef(r.id,{reqOverride:a.target.checked})},s`<span>${n("phase_require_override",t)}</span>`)}
        ${r.reqOverride?s`
          <div class="required-completion phase-req-fields">
            ${ce.map(a=>s`
              ${f({cls:"req-option",checked:r.reqFields.includes(a),onChange:l=>{let _=l.target.checked,u=new Set(r.reqFields);_?u.add(a):u.delete(a),e._patchPhaseDef(r.id,{reqFields:[...u]})}},s`<span>${n(Q[a],t)}</span>`)}
            `)}
          </div>
        `:p}
      </div>
    `)}
    <ha-button appearance="plain" @click=${e._addPhaseDef}>
      <ha-icon icon="mdi:plus"></ha-icon> ${n("phase_add",t)}
    </ha-button>
    ${e._phaseDefs.some(r=>r.name.trim())?s`
      <div class="phase-seq-label">${n("phase_sequence_label",t)}</div>
      <div class="phase-seq">
        ${e._phaseSeq.map((r,a)=>s`
          <span class="phase-chip">
            ${a+1}. ${i(r)}
            <button class="phase-chip-x" @click=${()=>{e._phaseSeq=e._phaseSeq.filter((l,_)=>_!==a)}}>✕</button>
          </span>
        `)}
        ${b({label:n("phase_sequence_add_step",t),cls:"phase-seq-add",value:"",onChange:r=>{let a=r.target.value;a&&(e._phaseSeq=[...e._phaseSeq,a]),r.target.value=""}},s`
          <option value="">+ ${n("phase_sequence_add_step",t)}</option>
          ${e._phaseDefs.filter(r=>r.name.trim()).map(r=>s`<option value=${r.id}>${r.name}</option>`)}
        `)}
      </div>
    `:p}
    `)}
  `}function $i(e,t){return I("completion-section",n("task_section_completion",t),s`
        ${e._type==="reading"?fi(e,t):T({cls:"details-section readings-any-type",open:e._readingsOpen,header:n("readings_any_type",t)},s`
              <p class="field-help">${n("readings_any_type_help",t)}</p>
              ${fi(e,t)}
            `)}
        ${e.checklistsEnabled?s`
          <label class="field-label" for="checklist-textarea">${n("checklist_steps_optional",t)}</label>
          <textarea
            id="checklist-textarea"
            class="checklist-textarea"
            rows="5"
            placeholder="${n("checklist_placeholder",t)}"
            .value=${e._checklistText}
            @input=${i=>e._checklistText=i.target.value}
          ></textarea>
          <div class="field-help">${n("checklist_help",t)}</div>
        `:p}
        ${e._partsLoadFailed?s`<div class="field-help parts-load-failed">${n("parts_load_failed",t)}</div>`:p}
        ${e._isFleetTask?s`<div class="field-help parts-fleet-hint">${n("task_parts_fleet_hint",t)}</div>`:e.parts.length||e._foreignOwners.length?s`
              <div class="field">
                <label>${n("consumes_parts_label",t)}</label>
                ${e.parts.map(i=>ze(e,i))}
                ${e._foreignOwners.length?s`
                      ${T({cls:"shared-pools",open:e._sharedPoolsOpen,header:n("shared_parts_other_objects",t)},s`
                        <div class="field-help">${n("shared_parts_help",t)}</div>
                        ${e._foreignOwners.map(i=>s`
                            <div class="shared-pool-owner">${i.name}</div>
                            ${i.parts.map(r=>ze(e,r,i.entry_id))}
                          `)}
                      `)}
                    `:p}
              </div>
            `:p}
        <div class="field-label">${n("require_on_completion",t)}</div>
        <div class="required-completion">
          ${ce.map(i=>s`
            ${f({cls:"req-option",checked:e._requiredCompletion.includes(i),onChange:r=>e._toggleRequired(i,r.target.checked)},s`<span>${n(Q[i],t)}</span>`)}
          `)}
        </div>
        ${e._availableTags.length>0?s`
            <div class="select-row">
              ${$()?p:s`<label>${n("nfc_tag_id_optional",t)}</label>`}
              ${b({label:n("nfc_tag_id_optional",t),value:e._nfcTagId,onChange:i=>e._nfcTagId=i.target.value},s`
                <option value="" ?selected=${!e._nfcTagId}>${n("no_nfc_tag",t)}</option>
                ${e._availableTags.map(i=>s`<option value=${i.id} ?selected=${i.id===e._nfcTagId}>${i.name}</option>`)}
              `)}
              <button type="button" class="link-button" @click=${e._loadTags}
                title="${n("nfc_tags_refresh",t)}">↻</button>
            </div>
          `:s`
            <ms-textfield
              label="${n("nfc_tag_id_optional",t)}"
              .value=${e._nfcTagId}
              @input=${i=>e._nfcTagId=i.target.value}
            ></ms-textfield>
            <div class="field-help">
              ${n("nfc_tags_empty_help",t)}
              <a href="/config/tags">${n("nfc_tags_open_settings",t)}</a>
              ·
              <button type="button" class="link-button" @click=${e._loadTags}>
                ${n("nfc_tags_refresh",t)}
              </button>
            </div>
          `}
        ${f({cls:"req-option",checked:e._requireTagScan,onChange:i=>e._requireTagScan=i.target.checked},s`<span>${n("require_tag_scan",t)}</span>`)}
        ${e._requireTagScan?s`<div class="field-help">${n("require_tag_scan_help",t)}</div>`:p}
        ${f({cls:"req-option",checked:!e._allowSkip,onChange:i=>e._allowSkip=!i.target.checked},s`<span>${n("disallow_skip",t)}</span>`)}
        ${e._allowSkip?p:s`<div class="field-help">${n("disallow_skip_help",t)}</div>`}
        ${cn(e,t)}
        ${_n(e,t)}
        ${pn(e,t)}
        ${bi(e,t)}
        ${_i(e,t)}
  `)}function fi(e,t){return s`
    <ms-textfield
      class="reading-unit-field"
      label="${n("reading_unit_label",t)}"
      .value=${e._readingUnit}
      @input=${i=>e._readingUnit=i.target.value}
    ></ms-textfield>
    <div class="field-help">${n("reading_unit_help",t)}</div>
    ${dn(e,t)}
  `}function dn(e,t){let i=ct(e._readings);return s`
    <div class="readings-editor">
      <div class="field-label">${n("readings_section",t)}</div>
      <div class="field-help">${n("readings_hint",t)}</div>
      ${e._readings.map(r=>s`
        ${i.has(r.id)?s`<div class="field-help reading-dup">${n("reading_duplicate_name",t)}</div>`:p}
        <div class="reading-row">
          <ms-textfield
            class="reading-name"
            label="${n("reading_name_label",t)}"
            .value=${r.name}
            @input=${a=>e._patchReading(r.id,{name:a.target.value})}
          ></ms-textfield>
          <ms-textfield
            class="reading-unit"
            label="${n("reading_unit_short",t)}"
            .value=${r.unit||""}
            @input=${a=>e._patchReading(r.id,{unit:a.target.value})}
          ></ms-textfield>
          <ha-icon-button class="phase-remove reading-remove" .label=${n("remove",t)} @click=${()=>e._readings=e._readings.filter(a=>a.id!==r.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
      `)}
      ${e._readings.length<ot?s`
        <ha-button appearance="plain" class="reading-add"
          @click=${()=>e._readings=[...e._readings,{id:dt(),name:"",unit:e._readings.length?e._readings[e._readings.length-1].unit:e._readingUnit}]}>
          <ha-icon icon="mdi:plus"></ha-icon> ${n("reading_add",t)}
        </ha-button>`:p}
    </div>
  `}function cn(e,t){let i=e._siblingTasks,r=i.some(l=>l.id===e._onFailDue)?e._onFailDue:"",a=(l,_)=>{e._onFailPause=_?[...e._onFailPause.filter(u=>u!==l),l]:e._onFailPause.filter(u=>u!==l)};return s`
    ${f({cls:"req-option ask-result-switch",checked:e._askResult,onChange:l=>e._askResult=l.target.checked},s`<span>${n("ask_result_label",t)}</span>`)}
    ${e._askResult?s`
          <div class="field-help">${n("ask_result_help",t)}</div>
          ${i.length?s`
                <div class="select-row on-fail-due">
                  ${$()?p:s`<label>${n("on_fail_label",t)}</label>`}
                  ${b({label:n("on_fail_label",t),value:r,onChange:l=>e._onFailDue=l.target.value},s`
                    <option value="" ?selected=${!r}>${n("on_fail_none",t)}</option>
                    ${i.map(l=>s`<option value=${l.id} ?selected=${l.id===r}>${l.name}</option>`)}
                  `)}
                </div>
                ${r?s`
                      <div class="field-label">${n("on_fail_pause_label",t)}</div>
                      <div class="required-completion on-fail-pause">
                        ${f({cls:"req-option on-fail-pause-self",checked:e._onFailPauseSelf,onChange:l=>e._onFailPauseSelf=l.target.checked},s`<span>${n("on_fail_pause_self",t)}</span>`)}
                        ${i.filter(l=>l.id!==r).map(l=>s`
                          ${f({cls:"req-option",checked:e._onFailPause.includes(l.id),onChange:_=>a(l.id,_.target.checked)},s`<span>${l.name}</span>`)}
                        `)}
                      </div>
                      <div class="field-help">${n("on_fail_help",t)}</div>
                    `:p}
              `:s`<div class="field-help on-fail-no-tasks">${n("on_fail_no_tasks",t)}</div>`}
        `:p}
  `}function _n(e,t){let i=We(e),r=e._requiredCompletion.filter(l=>!i[l]),a=!!e._checklistText.trim()||e._readings.length>0||!!e._readingUnit.trim();return s`
    ${f({cls:"req-option quick-complete-switch",checked:e._quickOn,onChange:l=>e._quickOn=l.target.checked},s`<span>${n("quick_complete_label",t)}</span>`)}
    ${e._quickOn?s`
          <div class="field-help">${n("quick_complete_help",t)}</div>
          ${r.length?s`<div class="field-help quick-complete-note">${n("quick_complete_needs_dialog",t).replace("{fields}",r.map(l=>n(Q[l],t)).join(", "))}</div>`:p}
          ${e._requireTagScan?s`<div class="field-help quick-complete-note">${n("quick_complete_tag_hint",t)}</div>`:p}
          ${a?s`<div class="field-help">${n("quick_complete_not_asked",t)}</div>`:p}
          ${T({cls:"ca-section quick-complete-values",open:e._qcValuesOpen,header:n("quick_complete_values",t)},s`
            <p class="field-help">${n("quick_complete_values_help",t)}</p>
            <ms-textfield
              label="${n("quick_complete_defaults_notes",t)}"
              .value=${e._qcNotes}
              @input=${l=>{e._qcNotes=l.target.value}}
            ></ms-textfield>
            <div class="qc-cost">
              <span class="qc-cost-label">${n("quick_complete_defaults_cost",t)}</span>
              <ms-cost-input .lang=${t} .value=${e._qcCost}
                @value-changed=${l=>{e._qcCost=l.detail.value}}></ms-cost-input>
            </div>
            <ms-textfield
              label="${n("quick_complete_defaults_duration",t)}"
              type="number" min="0" step="1"
              .value=${e._qcDuration}
              @input=${l=>{e._qcDuration=l.target.value}}
            ></ms-textfield>
            ${b({label:n("was_maintenance_needed",t),cls:"qc-feedback",value:e._qcFeedback,onChange:l=>{e._qcFeedback=l.target.value}},s`
              <option value="">${n("quick_complete_defaults_feedback_none",t)}</option>
              <option value="needed">${n("quick_complete_defaults_feedback_needed",t)}</option>
              <option value="not_needed">${n("quick_complete_defaults_feedback_not_needed",t)}</option>
              <option value="not_sure">${n("feedback_not_sure",t)}</option>
            `)}
          `)}
        `:p}
  `}function pn(e,t){return s`
    <div class="field complete-when-field">
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${n("complete_when",t)}"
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
          .computeLabel=${()=>n("complete_when",t)}
          @value-changed=${i=>{let r=(i.detail.value.complete_when||"").trim();r!==e._completeWhenEntity&&(e._completeWhenState=""),e._completeWhenEntity=r}}
        ></ha-form>`}
      ${e._completeWhenEntity?ui(e,{label:n("complete_when_state",t),value:e._completeWhenState,entityId:e._completeWhenEntity,onInput:i=>e._completeWhenState=i}):p}
      ${e._completeWhenEntity?s`
        <ms-textfield
          class="complete-when-for"
          label="${n("for_at_least_minutes",t)}"
          type="number"
          min="0"
          max=${G[1]}
          .value=${e._completeWhenFor}
          @input=${i=>e._completeWhenFor=i.target.value}
        ></ms-textfield>
        ${f({cls:"req-option complete-when-any-time",checked:e._completeWhenAnyTime,onChange:i=>e._completeWhenAnyTime=i.target.checked},s`<span>${n("complete_when_any_time",t)}</span>`)}
      `:p}
      <div class="field-help">${n("complete_when_help",t)}</div>
    </div>
  `}function xi(e,t){return s`
        ${e._taskId===null&&e._objectChoices.length>0?s`
          <div class="select-row">
            ${$()?p:s`<label>${n("object",t)}</label>`}
            ${b({label:n("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._onFailDue="",e._onFailPause=[],e._loadParts(),e._loadForeignPools()}},s`
              ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
            `)}
          </div>
        `:p}
        <ms-textfield
          label="${n("task_name",t)}"
          required
          .value=${e._name}
          @input=${i=>e._name=i.target.value}
        ></ms-textfield>
        <div class="select-row">
          ${$()?p:s`<label>${n("maintenance_type",t)}</label>`}
          ${b({label:n("maintenance_type",t),value:e._type,onChange:i=>e._type=i.target.value},s`
            ${_e.map(i=>s`<option value=${i} ?selected=${i===e._type}>${n(i,t)}</option>`)}
          `)}
        </div>
        <ms-textfield
          label="${n("notes_optional",t)}"
          multiline
          .rows=${3}
          .helper=${n("notes_markdown_hint",t)}
          .value=${e._notes}
          @input=${i=>e._notes=i.target.value}
        ></ms-textfield>
        ${un(e,t)}
        ${f({cls:"toggle-row",checked:e._enabled,onChange:i=>e._enabled=i.target.checked},s`${n("task_enabled",t)}`)}
  `}function un(e,t){return s`
    ${T({cls:"details-section",open:e._detailsOpen,header:n("task_section_details",t)},s`
      <div class="select-row">
        ${$()?p:s`<label>${n("priority",t)}</label>`}
        ${b({label:n("priority",t),value:e._priority,onChange:i=>e._priority=i.target.value},s`
          ${Dt.map(i=>s`<option value=${i} ?selected=${i===e._priority}>${n("priority_"+i,t)}</option>`)}
        `)}
      </div>
      <ms-textfield
        label="${n("labels",t)}"
        placeholder="${n("labels_placeholder",t)}"
        helper="${n("labels_help",t)}"
        .value=${e._labels}
        @input=${i=>e._labels=i.target.value}
      ></ms-textfield>
      <ms-textfield
        label="${n("documentation_url_optional",t)}"
        .value=${e._documentationUrl}
        @input=${i=>e._documentationUrl=i.target.value}
      ></ms-textfield>
      <ha-icon-picker
        .hass=${e.hass}
        label="${n("custom_icon_optional",t)}"
        .value=${e._customIcon}
        @value-changed=${i=>e._customIcon=i.detail.value||""}
      ></ha-icon-picker>
    `)}
  `}var gn={cleaning:"mdi:broom",inspection:"mdi:magnify",replacement:"mdi:swap-horizontal",calibration:"mdi:tune",service:"mdi:wrench",reading:"mdi:counter",custom:"mdi:wrench-clock"},mn="mdi:wrench-clock",Ve=e=>e&&gn[e]||mn;function Ei(e,t){return I("notifications-section",n("task_section_notifications",t),s`
        ${f({cls:"req-option",checked:!e._notifyEnabled,onChange:i=>e._notifyEnabled=!i.target.checked},s`<span>${n("no_notifications",t)}</span>`)}
        ${e._notifyEnabled?p:s`<div class="field-help">${n("no_notifications_help",t)}</div>`}
        <ha-icon-picker
          class="notify-icon-picker"
          .hass=${e.hass}
          label="${n("notify_icon",t)}"
          .value=${e._notifyIcon}
          @value-changed=${i=>e._notifyIcon=i.detail.value||""}
        ></ha-icon-picker>
        <div class="field-help notify-icon-help">
          <ha-icon icon=${e._notifyIcon.trim()||Ve(e._type)}></ha-icon>
          ${n("notify_icon_hint",t).replace("{default}",Ve(e._type))}
        </div>
        ${hn(e,t)}
  `)}function hn(e,t){let i=It.filter(r=>r!=="triggered"||e._scheduleType==="sensor_based"||!!e._notifyTexts.triggered);return T({cls:"notify-texts",open:e._notifyTextsOpen,header:n("notify_texts",t)},s`
    <p class="field-help">${n("notify_texts_hint",t)}</p>
    ${i.map(r=>s`
      <div class="notify-text" data-kind=${r}>
        <div class="notify-text-kind">${n(r,t)}</div>
        <ms-textfield class="notify-text-title" label=${n("notify_texts_title",t)} .value=${e._notifyTexts[r]?.title??""}
          @input=${a=>e._setNotifyText(r,"title",a.target.value)}></ms-textfield>
        <ms-textfield class="notify-text-message" label=${n("notify_texts_message",t)} multiline .rows=${2} .value=${e._notifyTexts[r]?.message??""}
          @input=${a=>e._setNotifyText(r,"message",a.target.value)}></ms-textfield>
        <div class="field-help">${n("notify_texts_placeholders",t).replace("{list}",He[r].map(a=>`{${a}}`).join(" "))}${Oe[r]?` ${n(Oe[r],t)}`:""}${He[r].includes("days_since")?` ${n("notify_texts_days_since_hint",t)}`:""}</div>
      </div>`)}
  `)}function Ti(e,t){let i=e._assigneePool.length>=2&&e._rotationStrategy===At;return I("people-section",n("task_section_people",t),s`
        ${i?s`<div class="field-help weekday-responsible">${n("rotation_weekday_responsible",t)}</div>`:s`<div class="select-row">
          ${$()?p:s`<label>${n("responsible_user",t)}</label>`}
          ${b({label:n("responsible_user",t),value:e._responsibleUserId||"",onChange:r=>{let a=r.target.value;e._responsibleUserId=a||null}},s`
            <option value="" ?selected=${!e._responsibleUserId}>${n("no_user_assigned",t)}</option>
            ${e._availableUsers.map(r=>s`<option value=${r.id} ?selected=${r.id===e._responsibleUserId}>${r.name}</option>`)}
          `)}
        </div>`}
        ${e._availableUsers.length>=2?s`
          <div class="field">
            <label>${n("task_shared_with",t)}</label>
            <div class="field-help">${n("task_shared_with_help",t)}</div>
            ${e._responsibleUserId&&e._assigneePool.length>0&&!(e._assigneePool.length>=2&&e._rotationStrategy)?s`<div class="field-help shared-responsible-wins">${n("task_shared_responsible_wins",t)}</div>`:p}
            <div class="assignee-pool">
              ${e._availableUsers.map(r=>s`
                ${f({cls:"pool-item",checked:e._assigneePool.includes(r.id),onChange:()=>e._toggleAssignee(r.id)},s`<span>${r.name}</span>`)}`)}
            </div>
          </div>
          ${e._assigneePool.length>=2?s`
            <div class="select-row">
              ${$()?p:s`<label>${n("rotation_strategy",t)}</label>`}
              ${b({label:n("rotation_strategy",t),value:e._rotationStrategy,onChange:r=>e._rotationStrategy=r.target.value},s`
                <option value="" ?selected=${!e._rotationStrategy}>${n("rotation_none",t)}</option>
                ${Nt.map(r=>s`<option value=${r} ?selected=${r===e._rotationStrategy}>${n("rotation_"+r,t)}</option>`)}
              `)}
            </div>
            ${i?yn(e,t):p}`:p}
        `:p}
  `)}function yn(e,t){let i=W(e._weekdayAssignees,e._assigneePool),r=e._scheduleType==="weekdays"&&e._weekdays.length?[0,1,2,3,4,5,6].filter(l=>!e._weekdays.includes(l)):[],a=Ht(i.map((l,_)=>r.includes(_)?"-":l),t);return s`
    <div class="field weekday-rotation">
      <div class="field-help">${n("rotation_weekday_hint",t)}</div>
      ${e._assigneePool.map(l=>s`
        <div class="weekday-rotation-row" data-user=${l}>
          <span class="weekday-rotation-name">${e._userName(l)}</span>
          ${Ct({lang:t,selected:i.flatMap((_,u)=>_===l?[u]:[]),disabled:r,label:e._userName(l),onToggle:_=>e._weekdayAssignees=Pt(i,_,l)})}
        </div>`)}
      ${a?s`<div class="field-help weekday-rotation-rest">${a}</div>`:p}
    </div>`}function vn(e){return Array.from({length:7},(t,i)=>ke(i,e,"short"))}function wi(e){return Array.from({length:12},(t,i)=>tt(i,e,"short"))}function Ii(e,t){return I("schedule-section",n("task_section_schedule",t),s`
        <div class="select-row">
          ${$()?p:s`<label>${n("schedule_type",t)}</label>`}
          ${b({label:n("schedule_type",t),value:e._scheduleType,onChange:i=>e._setScheduleType(i.target.value)},s`
            ${Ut.map(i=>s`<option value=${i} ?selected=${i===e._scheduleType}>${n(i,t)}</option>`)}
          `)}
        </div>
        ${e._scheduleType==="time_based"?s`
              <ms-textfield
                label="${n("interval_value",t)}"
                type="number"
                .value=${e._intervalDays}
                @input=${i=>e._intervalDays=i.target.value}
              ></ms-textfield>
              ${De(e)?s`<div class="field-help interval-required">${n("interval_required",t)}</div>`:p}
              ${Ee(e)}
              <div class="select-row">
                ${$()?p:s`<label>${n("interval_anchor",t)}</label>`}
                ${b({label:n("interval_anchor",t),value:e._intervalAnchor,onChange:i=>e._intervalAnchor=i.target.value},s`
                  <option value="completion" ?selected=${e._intervalAnchor==="completion"}>${n("anchor_completion",t)}</option>
                  <option value="planned" ?selected=${e._intervalAnchor==="planned"}>${n("anchor_planned",t)}</option>
                `)}
                <div class="field-help anchor-help">${n("interval_anchor_hint",t)}</div>
              </div>
            `:p}
        ${bn(e)}
        ${e._scheduleType==="one_time"||Ue(e)?s`
              <ms-date-field
                class="due-date-field"
                kind="date"
                .hass=${e.hass}
                .lang=${t}
                label="${n("due_date",t)}"
                .value=${e._dueDate}
                @value-changed=${i=>e._dueDate=i.detail.value}
              ></ms-date-field>
            `:p}
        ${e.scheduleTimeEnabled&&pe.includes(e._scheduleType)?s`
          ${f({cls:"checkbox-row schedule-time-toggle",checked:e._scheduleTimeOn,onChange:i=>e._scheduleTimeOn=i.target.checked},s`<span>${n("schedule_time_toggle",t)}</span>`)}
          ${e._scheduleTimeOn?s`
            <ms-date-field
              kind="time"
              .hass=${e.hass}
              .lang=${t}
              .value=${e._scheduleTime}
              helper="${n("schedule_time_help",t)}"
              @value-changed=${i=>e._scheduleTime=i.detail.value}
            ></ms-date-field>
          `:p}
        `:p}
        ${fn(e)}
        ${$n(e)}
        <ms-date-field
          kind="date"
          clearable
          .hass=${e.hass}
          .lang=${t}
          label="${n("last_performed_optional",t)}"
          .value=${e._lastPerformed}
          @value-changed=${i=>e._lastPerformed=i.detail.value}
        ></ms-date-field>
        <ms-textfield
          label="${n("warning_days",t)}"
          type="number"
          min=${Ce[0]}
          max=${Ce[1]}
          .value=${e._warningDays}
          @input=${i=>e._warningDays=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${n("earliest_completion_days",t)}"
          helper="${n("earliest_completion_days_help",t)}"
          type="number"
          .value=${e._earliestCompletionDays}
          @input=${i=>e._earliestCompletionDays=i.target.value}
        ></ms-textfield>
        ${xn(e,t)}
  `)}function bn(e){let t=e._lang,i=vn(t);if(e._scheduleType==="weekdays")return s`
      <label class="field-label">${n("recurrence_on_days",t)}</label>
      <div class="weekday-chips">
        ${i.map((r,a)=>s`
          <button
            type="button"
            class="weekday-chip ${e._weekdays.includes(a)?"selected":""}"
            @click=${()=>e._toggleWeekday(a)}
          >${r}</button>`)}
      </div>
      ${Ne(e)?s`<div class="field-help weekdays-required">${n("weekdays_required",t)}</div>`:p}
      ${Te(e)}`;if(e._scheduleType==="nth_weekday"){let r=[["1",n("ord_1",t)],["2",n("ord_2",t)],["3",n("ord_3",t)],["4",n("ord_4",t)],["5",n("ord_5",t)],["-1",n("ord_last",t)]];return s`
      <div class="select-row">
        ${$()?p:s`<label>${n("recurrence_occurrence",t)}</label>`}
        ${b({label:n("recurrence_occurrence",t),value:e._nth,onChange:a=>e._nth=a.target.value},s`
          ${r.map(([a,l])=>s`<option value=${a} ?selected=${a===e._nth}>${l}</option>`)}
        `)}
      </div>
      <div class="select-row">
        ${$()?p:s`<label>${n("recurrence_weekday",t)}</label>`}
        ${b({label:n("recurrence_weekday",t),value:e._nthWeekday,onChange:a=>e._nthWeekday=a.target.value},s`
          ${i.map((a,l)=>s`<option value=${String(l)} ?selected=${String(l)===e._nthWeekday}>${a}</option>`)}
        `)}
      </div>
      ${ki(e)}
      ${Te(e)}`}return e._scheduleType==="calendar"?s`
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${n("calendar_entity_label",t)}"
          helper="${n("calendar_entity_hint",t)}"
          .value=${e._calendarEntity}
          @input=${r=>e._calendarEntity=r.target.value.trim()}
        ></ms-textfield>
      `:s`
        <ha-form
          class="entity-picker-form calendar-entity-form"
          .hass=${e.hass}
          .schema=${[{name:"calendar_entity",selector:{entity:{domain:"calendar"}}}]}
          .data=${{calendar_entity:e._calendarEntity}}
          .computeLabel=${()=>n("calendar_entity_label",t)}
          .computeHelper=${()=>n("calendar_entity_hint",t)}
          @value-changed=${r=>{e._calendarEntity=(r.detail.value.calendar_entity||"").trim()}}
        ></ha-form>`}
      ${Te(e)}`:e._scheduleType==="day_of_month"?s`
      ${e._domLastDay?p:s`
        <ms-textfield
          label="${n("recurrence_day",t)}"
          type="number"
          min="1"
          max="31"
          .value=${e._domDay}
          @input=${r=>e._domDay=r.target.value}
        ></ms-textfield>`}
      ${f({cls:"checkbox-row",checked:e._domLastDay,onChange:r=>e._domLastDay=r.target.checked},s`<span>${n("recurrence_last_day",t)}</span>`)}
      ${f({cls:"checkbox-row",checked:e._domBusiness,onChange:r=>e._domBusiness=r.target.checked},s`<span>${n("recurrence_business_day",t)}</span>`)}
      ${ki(e)}
      ${Te(e)}`:p}function ki(e){let t=e._lang;return s`
    <label class="field-label">${n("recurrence_months_label",t)}</label>
    <div class="field-help">${n("recurrence_months_hint",t)}</div>
    <div class="weekday-chips season-chips cal-month-chips">
      ${wi(t).map((i,r)=>s`
        <button
          type="button"
          class="season-chip ${e._calMonths.includes(r+1)?"selected":""}"
          @click=${()=>e._toggleCalMonth(r+1)}
        >${i}</button>`)}
    </div>`}function Te(e){let t=e._lang;return s`
    <ms-textfield
      label="${n("recurrence_offset",t)}"
      helper="${n("recurrence_offset_help",t)}"
      type="number"
      min=${-U}
      max=${U}
      .value=${e._calOffset}
      @input=${i=>e._calOffset=i.target.value}
    ></ms-textfield>`}function fn(e){let t=e._lang;if(!(e._scheduleType==="time_based"||L.includes(e._scheduleType)))return p;let r=wi(t);return s`
    <label class="field-label">${n("season_window_label",t)}</label>
    <div class="field-help">${n("season_window_hint",t)}</div>
    <div class="weekday-chips season-chips">
      ${r.map((a,l)=>s`
        <button
          type="button"
          class="season-chip ${e._seasonMonths.includes(l+1)?"selected":""}"
          @click=${()=>e._toggleSeasonMonth(l+1)}
        >${a}</button>`)}
    </div>

    <label class="field-label">${n("series_end_label",t)}</label>
    <div class="select-row">
      ${b({label:n("series_end_label",t),value:e._endsMode,onChange:a=>e._endsMode=a.target.value},s`
        <option value="never" ?selected=${e._endsMode==="never"}>${n("series_end_never",t)}</option>
        <option value="count" ?selected=${e._endsMode==="count"}>${n("series_end_after_count",t)}</option>
        <option value="until" ?selected=${e._endsMode==="until"}>${n("series_end_until",t)}</option>
      `)}
    </div>
    ${e._endsMode==="count"?s`
      <!-- max: MAX_SERIES_COUNT (const.py), what the history can count. -->
      <ms-textfield
        label="${n("series_end_count_label",t)}"
        type="number" min="1" max="500"
        .value=${e._endsCount}
        @input=${a=>e._endsCount=a.target.value}
      ></ms-textfield>`:p}
    ${e._endsMode==="until"?s`
      <ms-date-field
        kind="date"
        .hass=${e.hass}
        .lang=${t}
        label="${n("series_end_until_label",t)}"
        .value=${e._endsUntil}
        @value-changed=${a=>e._endsUntil=a.detail.value}
      ></ms-date-field>`:p}
  `}function $n(e){if(e._schedulePreview.length===0)return p;let t=e._lang,i=e.scheduleTimeEnabled&&e._scheduleTimeOn&&e._scheduleTime?` ${e._scheduleTime}`:"",r=e._schedulePreview.map((l,_)=>{let u=new Date(`${l}T12:00:00`).getDay();return`${ke(u===0?6:u-1,t,"short")} ${ie(l,t)}${_===0?i:""}`}).join(" \xB7 "),a=e._scheduleType==="time_based"&&e._intervalAnchor==="completion"?s`<div class="field-help">${n("schedule_preview_ontime",t)}</div>`:p;return s`
    <div class="trigger-live-hint schedule-preview">
      ${n("schedule_preview_title",t)}: ${r}${e._schedulePreviewEnded?s` <span class="field-help">${n("schedule_preview_ends",t)}</span>`:p}
      ${a}
    </div>
  `}function xn(e,t){return e._scheduleType==="one_time"||e._scheduleType==="manual"?p:!e.adaptiveFeature&&!e._adaptiveWasEnabled?p:s`
    ${T({cls:"adaptive-section",open:e._adaptiveOpen,header:n("adaptive_section_title",t)},s`
      ${f({checked:e._adaptiveEnabled,onChange:i=>e._adaptiveEnabled=i.target.checked},s`${n("adaptive_enabled",t)}`)}
      ${e._adaptiveEnabled?s`
        <ms-textfield
          label="${n("adaptive_min_interval",t)}"
          type="number"
          min="1"
          .value=${e._adaptiveMin}
          @input=${i=>e._adaptiveMin=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${n("adaptive_max_interval",t)}"
          type="number"
          min="1"
          .value=${e._adaptiveMax}
          @input=${i=>e._adaptiveMax=i.target.value}
        ></ms-textfield>
        <ms-textfield
          label="${n("adaptive_ewa_alpha",t)}"
          type="number"
          min=${j[0]}
          max=${j[1]}
          step="0.1"
          .value=${e._adaptiveAlpha}
          @input=${i=>e._adaptiveAlpha=i.target.value}
        ></ms-textfield>
        ${e.seasonalFeature?s`${f({checked:e._adaptiveSeasonal,onChange:i=>e._adaptiveSeasonal=i.target.checked},s`${n("adaptive_seasonal_enabled",t)}`)}`:p}
        ${f({checked:e._adaptivePrediction,onChange:i=>e._adaptivePrediction=i.target.checked},s`${n("adaptive_prediction_enabled",t)}`)}
      `:p}
    `)}
  `}function Ci(e,t){return I("todo-section",n("task_section_todo",t),s`${En(e,t)}`)}function En(e,t){let i=e._objectMirrorLists,r=i.length?i:e.mirrorTodoDefault,a=Tn(e,t);if(!r.length)return s`
        <div class="field mirror-todo-field">
          ${Si(e,t)}
          <div class="field-help">${n("task_mirror_todo_hint",t)}</div>
          ${a}
        </div>`;let l=r.map(u=>S(e.hass,u)).join(", "),_={default:n(i.length?"task_mirror_todo_object":"task_mirror_todo_default",t).replace("{lists}",l),own:n("task_mirror_todo_own",t),none:n("task_mirror_todo_none",t)};return s`
        <div class="field mirror-todo-field">
          <div class="mirror-todo-choice" role="radiogroup" aria-label=${n("task_mirror_todo",t)}>
            <div class="field-label">${n("task_mirror_todo",t)}</div>
            ${Object.keys(_).map(u=>s`
              <label class="mirror-todo-option">
                <input type="radio" name="mirror-todo" value=${u} .checked=${e._mirrorTodoMode===u}
                  @change=${()=>e._mirrorTodoMode=u} />
                ${_[u]}
              </label>
            `)}
          </div>
          ${e._mirrorTodoMode==="own"?Si(e,t):p}
          ${e._mirrorTodoMode!=="none"?s`<div class="field-help">${n("task_mirror_todo_hint",t)}</div>`:p}
          ${e._mirrorTodoMode!=="none"?a:p}
        </div>`}function Tn(e,t){let i=[e._responsibleUserId?[e._responsibleUserId]:e._assigneePool].flat().map(a=>e.todoPersonLists[a]).filter(a=>!!a);if(!i.length)return p;let r=[...new Set(i)].map(a=>S(e.hass,a)).join(", ");return s`<div class="field-help mirror-todo-people">${n("task_mirror_todo_people",t).replace("{lists}",r)}</div>`}function Si(e,t){return s`
          ${e._entityPickerFallback?s`
            <ms-textfield
              label="${n("task_mirror_todo",t)}"
              placeholder="todo.family, todo.kids"
              .value=${e._mirrorTodoEntities.join(", ")}
              @input=${i=>{e._mirrorTodoEntities=Ae(e.hass,i.target.value.split(",").map(r=>r.trim()))}}
            ></ms-textfield>
          `:s`
            <ha-form
              class="entity-picker-form"
              .hass=${e.hass}
              .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:$t(e.hass)}}}]}
              .data=${{mirror_todo_entities:e._mirrorTodoEntities}}
              .computeLabel=${()=>n("task_mirror_todo",t)}
              @value-changed=${i=>{e._mirrorTodoEntities=Ae(e.hass,i.detail.value.mirror_todo_entities||[])}}
            ></ha-form>`}
          <div class="field-help mirror-todo-max">${n("task_mirror_todo_max",t).replace("{max}",String(ft))}</div>`}var kn="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",wn="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";function Pi(e,t){let i=Ot(ve(e),{lang:t,entityName:v=>S(e.hass,v),userName:v=>e._userName(v),stateWords:(v,y,m)=>B(e.hass,v,y,m)}),r=new Map(i.map(v=>[v.id,v])),a=[{title:n("task_section_task",t),ids:["task"]},{title:n("task_section_schedule",t),ids:["schedule","trigger"],add:!0},{title:n("task_section_completion",t),ids:["completion"]},{title:n("task_section_people",t),ids:["people"]},{title:n("task_section_notifications",t),ids:["notifications"]},{title:n("task_section_todo",t),ids:["todo"]}],l=0,_=1,u=[];for(let v of a){l+=2,u.push(s`<h3 class="rules-group-title" style="order:${l}">${v.title}</h3>`);for(let y of v.ids){let m=r.get(y);if(!m)continue;l+=2,e._ruleSel===y&&(_=l+1);let h=e._ruleSel===y;u.push(s`
        <div class="rule-row ${h?"selected":""}" data-row=${m.id} style="order:${l}">
          <button type="button" class="rule-main" aria-expanded=${h?"true":"false"} @click=${()=>e._selectRule(m.id)}>
            <ha-icon icon=${m.icon}></ha-icon>
            <span class="rule-text">
              <span class="rule-sentence">${m.text}</span>
              ${m.chips.map(x=>s`<span class="rule-chip">${x}</span>`)}
              ${m.badges.length?s`<span class="rule-badges">${m.badges.map(x=>s`<span class="rule-badge">${x}</span>`)}</span>`:p}
            </span>
          </button>
          ${m.removable?s`
            <ha-icon-button class="rule-remove" .path=${kn} .label=${n("remove",t)} title=${n("remove",t)}
              @click=${()=>e._removeRule(m.id)}></ha-icon-button>`:p}
        </div>`)}v.add&&(l+=2,e._ruleSel==="add"&&(_=l+1),u.push(s`
        <button type="button" class="rule-add" style="order:${l}" aria-expanded=${e._ruleSel==="add"?"true":"false"}
          @click=${()=>e._selectRule("add")}>
          <ha-icon icon="mdi:plus"></ha-icon>${n("beta_rules_add_rule",t)}
        </button>`))}let g=e._ruleSel;return s`
    <div class="rules-layout">
      ${u}
      <aside class="rules-sidebar ${g?"open":""}" style="order:${_}" aria-label=${g?Ai(g,t):n("beta_rules_select_hint",t)}>
        ${g?s`
              <div class="sidebar-head">
                <ha-icon-button .path=${wn} .label=${n("close",t)} @click=${()=>e._selectRule(null)}></ha-icon-button>
                <span class="sidebar-title">${Ai(g,t)}</span>
              </div>
              <div class="sidebar-body">${In(e,g,t)}</div>`:s`<div class="sidebar-hint">${n("beta_rules_select_hint",t)}</div>`}
      </aside>
    </div>`}function Ai(e,t){switch(e){case"task":return n("task_section_task",t);case"schedule":return n("task_section_schedule",t);case"trigger":return n("task_section_trigger",t);case"completion":return n("task_section_completion",t);case"people":return n("task_section_people",t);case"notifications":return n("task_section_notifications",t);case"todo":return n("task_section_todo",t);default:return n("beta_rules_add_rule",t)}}function In(e,t,i){switch(t){case"task":return xi(e,i);case"schedule":return Ii(e,i);case"trigger":return vi(e,i);case"completion":return $i(e,i);case"people":return Ti(e,i);case"notifications":return Ei(e,i);case"todo":return Ci(e,i);default:return Sn(e,i)}}function Sn(e,t){let i=s`
    <div class="add-tabs" role="tablist" aria-label=${n("beta_rules_add_rule",t)}>
      <button type="button" role="tab" class="add-tab-type" aria-selected=${e._addTab==="type"?"true":"false"}
        @click=${()=>{e._addTab="type"}}>${n("beta_rules_by_type",t)}</button>
      <button type="button" role="tab" class="add-tab-device" aria-selected=${e._addTab==="device"?"true":"false"}
        @click=${()=>{e._addTab="device",e._loadObjectDevice()}}>${n("beta_rules_by_device",t)}</button>
    </div>`;if(e._addTab==="type"){let y=Ft({scheduleType:e._scheduleType,intervalDays:e._intervalDays,triggerType:e._triggerType,dueDate:e._scheduleType==="sensor_based"?A(e):e._dueDate,canTemplate:!!e.hass?.user?.is_admin}),m=h=>{let x=Cn(e,h,t);return s`
        <button type="button" class="add-choice" data-kind=${h.kind} data-value=${h.value} @click=${()=>e._applyChoice(h)}>
          <ha-icon icon=${h.icon}></ha-icon>
          <span class="add-choice-text">
            <span>${h.kind==="trigger"?D(h.value,t):n(h.value,t)}</span>
            ${x?s`<span class="add-choice-note">${x}</span>`:p}
          </span>
        </button>`};return s`${i}
      <div class="add-group">${n("task_section_schedule",t)}</div>
      ${y.filter(h=>h.kind==="schedule").map(m)}
      ${y.some(h=>h.kind==="trigger")?s`<div class="add-group">${n("task_section_trigger",t)}</div>`:p}
      ${y.filter(h=>h.kind==="trigger").map(m)}`}let r=e._objectDevice;if(r===null||r.entryId!==e._entryId)return s`${i}<div class="field-help">…</div>`;if(!r.deviceId&&!r.areaId)return s`${i}<div class="field-help beta-no-device">${n("beta_rules_no_device",t)}</div>`;let a=qt(e.hass,{deviceId:r.deviceId,areaId:r.areaId,ownPlatform:"maintenance_supporter"});if(!a.length)return s`${i}<div class="field-help beta-no-device">${n(r.deviceId?"beta_rules_no_device_entities":"beta_rules_no_area_entities",t)}</div>`;let l=r.areaId||(r.deviceId?e.hass.devices?.[r.deviceId]?.area_id:null)||"",_=e.hass.areas?.[l]?.name||l,u=a.some(y=>y.group==="device"),g=e._scheduleType==="sensor_based"&&e._triggerType==="template",v=(y,m)=>{if(m>0&&a[m-1].group===y.group)return p;let h=y.group==="device"?n("beta_rules_group_device",t):n(u?"beta_rules_group_area_more":"beta_rules_group_area",t).replace("{area}",_);return s`<div class="add-group device-group" data-group=${y.group}>${h}</div>`};return s`${i}
    ${a.map((y,m)=>s`${v(y,m)}
      <div class="device-entity" data-entity=${y.entityId} data-group=${y.group}>
        <div class="device-entity-name">${y.name}</div>
        <div class="device-entity-choices">
          ${Rt(y).filter(h=>!g||h.target==="done_when").map(h=>s`
            <button type="button" class="add-choice" data-target=${h.target} data-type=${h.triggerType??""} @click=${()=>e._applySuggestion(h)}>
              <ha-icon icon=${h.icon}></ha-icon>
              <span>${h.target==="done_when"?n("beta_rules_done_when_suggest",t):D(h.triggerType??"",t)}</span>
            </button>`)}
        </div>
      </div>`)}`}function Cn(e,t,i){return t.effect==="replace"?n("beta_rules_replaces",i):t.effect==="combine"?n("beta_rules_combines",i):t.effect==="safety"?n(A(e)?"beta_rules_replaces":"beta_rules_adds_safety",i):""}function Hi(e,t){let i=(r,a,l,_,u)=>s`
    <button type="button" class="chooser-item ${r}" @click=${u}>
      <ha-icon icon=${a}></ha-icon>
      <span class="chooser-text">
        <span class="chooser-title">${l}</span>
        <span class="chooser-desc">${_}</span>
      </span>
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </button>`;return s`
    ${An(e,t)}
    <div class="chooser">
      ${i("chooser-scratch","mdi:pencil",n("beta_new_scratch",t),n("beta_new_scratch_desc",t),()=>{e._betaStep="form",e._ruleSel="task"})}
      ${i("chooser-sensor","mdi:auto-fix",n("beta_new_from_sensor",t),n("beta_new_from_sensor_desc",t),()=>{e._betaStep="form",e._ruleSel="add",e._addTab="device",e._loadObjectDevice()})}
      ${i("chooser-template","mdi:text-box-outline",n("templates_from",t),n("beta_new_from_template_desc",t),()=>{e._betaStep="template",e._chooserFilter="",e._loadTemplateChoices()})}
      ${i("chooser-copy","mdi:content-copy",n("beta_new_copy",t),n("beta_new_copy_desc",t),()=>{e._betaStep="copy",e._chooserFilter="",e._loadCopyChoices()})}
    </div>`}function An(e,t){return e._taskId!==null||e._objectChoices.length===0?p:s`
    <div class="select-row">
      ${$()?p:s`<label>${n("object",t)}</label>`}
      ${b({label:n("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._loadParts(),e._loadForeignPools()}},s`
        ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
      `)}
    </div>`}function Oi(e,t){return s`<input type="search" class="chooser-search" aria-label=${n("beta_new_search",t)} placeholder=${n("beta_new_search",t)}
    .value=${e._chooserFilter} @input=${i=>{e._chooserFilter=i.target.value}} />`}function Fi(e,t){if(e._templateChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),r=e._templateChoices.filter(a=>!i||`${a.name} ${a.template}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Oi(e,t)}
    <div class="chooser">
      ${r.length?r.map(a=>s`
        <button type="button" class="chooser-item template-task" @click=${()=>e._applyTemplateTask(a)}>
          <ha-icon icon=${a.schedule_type==="sensor_based"?"mdi:gauge":"mdi:calendar-sync"}></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.name}</span>
            <span class="chooser-desc">${a.template}${a.interval_days?s` · ${q(a.interval_days,t)} ${n("unit_days",t)}`:p}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}function Ri(e,t){if(e._copyChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),r=e._copyChoices.filter(a=>!i||`${a.task.name} ${a.objectName}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Oi(e,t)}
    <div class="chooser">
      ${r.length?r.map(a=>s`
        <button type="button" class="chooser-item copy-task" @click=${()=>{e._applyCopy(a)}}>
          <ha-icon icon="mdi:content-copy"></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.task.name}</span>
            <span class="chooser-desc">${a.objectName}${a.archived?s` · <span class="chooser-archived">${n("archived",t)}</span>`:p}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}var qi=N`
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
`;var Pn="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";var d=class d extends te{constructor(){super(...arguments);this.checklistsEnabled=!1;this.scheduleTimeEnabled=!1;this.completionActionsEnabled=!1;this.adaptiveFeature=!1;this.seasonalFeature=!1;this.environmentalFeature=!1;this.defaultWarningDays=7;this.mirrorTodoDefault=[];this.todoPersonLists={};this._ruleSel=null;this._addTab="type";this._betaStep="form";this._chooserFilter="";this._templateChoices=null;this._copyChoices=null;this._objectDevice=null;this._objectMirror=null;this.parts=[];this._foreignOwners=[];this._open=!1;this._entityPickerFallback=!1;this._pickerProbeStrikes=0;this._loading=!1;this._error="";this._warning="";this._entryId="";this._taskId=null;this._series=[];this._seriesIndex=0;this._isFleetTask=!1;this._objectChoices=[];this._name="";this._type="custom";this._scheduleType="time_based";this._intervalDays="30";this._intervalUnit="days";this._dueDate="";this._keepsDate=!1;this._warningDays="7";this._earliestCompletionDays="";this._intervalAnchor="completion";this._weekdays=[];this._nth="1";this._nthWeekday="5";this._domDay="1";this._domLastDay=!1;this._domBusiness=!1;this._calOffset="0";this._calMonths=[];this._hadCalMonths=!1;this._calendarEntity="";this._seasonMonths=[];this._endsMode="never";this._endsCount="";this._endsUntil="";this._schedulePreview=[];this._schedulePreviewEnded=!1;this._previewSeq=0;this._notes="";this._documentationUrl="";this._customIcon="";this._notifyIcon="";this._notifyTexts={};this._notifyTextsOpen=!1;this._priority="normal";this._labels="";this._detailsOpen=!1;this._mirrorTodoEntities=[];this._mirrorTodoMode="default";this._completeWhenEntity="";this._completeWhenState="";this._completeWhenAnyTime=!1;this._completeWhenFor="";this._enabled=!0;this._triggerEntityId="";this._triggerEntityIds=[];this._triggerEntityLogic="any";this._triggerAttribute="";this._triggerType="threshold";this._triggerAbove="";this._triggerBelow="";this._triggerEquals="";this._triggerNotEquals="";this._triggerForMinutes="0";this._triggerCombinator="any";this._triggerTargetValue="";this._triggerDeltaMode=!1;this._triggerBaselineValue="";this._liveBaselineValue=null;this._openedRule=null;this._autoCompleteOnRecovery=!1;this._holdUntilDone=!1;this._triggerFromState="";this._triggerToState="";this._triggerTargetChanges="";this._triggerRuntimeHours="";this._triggerDaysBefore="0";this._triggerIdleDays="7";this._triggerIdleMode="no_change";this._triggerTemplate="";this._templateError="";this._triggerRuntimeMaxSession="";this._triggerOnStates="";this._triggerDetailAttribute="";this._compoundLogic="AND";this._compoundConditions=[];this._suggestedAttributes=[];this._availableAttributes=[];this._entityDomain="";this._lastPerformed="";this._nfcTagId="";this._requireTagScan=!1;this._allowSkip=!0;this._askResult=!1;this._onFailDue="";this._onFailPause=[];this._onFailPauseSelf=!1;this._siblingTasks=[];this._notifyEnabled=!0;this._readingUnit="";this._readingsOpen=!1;this._readings=[];this._consumesParts={};this._sharedPoolsOpen=!1;this._consumesQtyText={};this._partsLoadFailed=!1;this._availableTags=[];this._responsibleUserId=null;this._loadedLastPerformed="";this._loadedResponsibleUserId=null;this._assigneePool=[];this._rotationStrategy="";this._weekdayAssignees=[null,null,null,null,null,null,null];this._availableUsers=[];this._checklistText="";this._phaseDefs=[];this._phaseSeq=[];this._requiredCompletion=[];this._scheduleTime="";this._scheduleTimeOn=!1;this._actionService="";this._actionTargetEntity="";this._actionTargetStored=null;this._actionTargetInitial="";this._actionSkipAuto=!1;this._actionPresent=!1;this._actionData={};this._actionDataJsonFallback="";this._actionTesting=!1;this._actionTestResult="";this._actionTestError="";this._quickOn=!1;this._qcNotes="";this._qcCost="";this._qcDuration="";this._qcFeedback="";this._qcValuesOpen=!1;this._environmentalEntity="";this._environmentalAttribute="";this._environmentalInitial="";this._environmentalAttributeInitial="";this._adaptiveEnabled=!1;this._adaptiveOpen=!1;this._adaptiveAlpha=w.alpha;this._adaptiveMin=w.min;this._adaptiveMax=w.max;this._adaptiveSeasonal=!0;this._adaptivePrediction=!0;this._adaptiveInitial="";this._adaptiveWasEnabled=!1;this._phasesOpen=!1;this._userService=null;this._conditionAttrOptions={};this._conditionAttrPending=new Set;this._attrSeq=0;this._attrEntitiesAsked=""}get _lang(){return Ke(this.hass)}async openCreate(i,r,a){this._series=[],this._entryId=i,this._taskId=null,this._isFleetTask=!1,this._error="",this._templateError="",this._warning="";let l=(r||[]).filter(_=>!_.object.archived&&!_.object.archived_at);!i&&l.length>0?(this._objectChoices=l.map(_=>({entry_id:_.entry_id,name:_.object.name})).sort((_,u)=>_.name.localeCompare(u.name)),this._entryId=(this._objectChoices.find(_=>_.entry_id===a)??this._objectChoices[0]).entry_id):this._objectChoices=[],this._resetFields(),this._templateChoices=null,this._copyChoices=null,this._betaStep="choose",this._ruleSel="task",this._addTab="type",this._chooserFilter="",await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}async openEdit(i,r){this._series=[],await this._edit(i,r)}async openEditSeries(i){i.length!==0&&(this._series=i,await this._editSeriesItem(0))}async _editSeriesItem(i){let r=this._series[i];this._seriesIndex=i,await this._edit(r.entryId,r.task),await this.updateComplete;let a=this.shadowRoot?.querySelector(".content");a&&(a.scrollTop=0,a.scrollIntoView({block:"start"}))}_skipSeriesItem(){this._editSeriesItem(this._seriesIndex+1)}async _edit(i,r){this._entryId=i,this._taskId=r.id,this._error="",this._templateError="",this._warning="",this._betaStep="form",this._ruleSel=null,this._addTab="type",this._objectChoices=[],Jt(this,r),r.trigger_config||++this._attrSeq,this._triggerEntityId&&this._fetchEntityAttributes(this._triggerEntityId),await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}_resetFields(){Xt(this),++this._attrSeq}_resetTriggerFields(){++this._attrSeq,me(this)}async _loadUsers(){this._userService?this._userService.updateHass(this.hass):this._userService=new vt(this.hass);try{this._availableUsers=await this._userService.getUsers()}catch(i){console.error("Failed to load users:",i),this._availableUsers=[]}}_toggleAssignee(i){this._assigneePool=this._assigneePool.includes(i)?this._assigneePool.filter(r=>r!==i):[...this._assigneePool,i]}async _testAction(){let{error:i,showMs:r}=ci(this);this._actionTestResult=i===null?"ok":"error",i!==null&&(this._actionTestError=i),setTimeout(()=>{this._actionTestResult="",this._actionTestError=""},r)}_knownObjects(i){return this.objects?.some(r=>r.entry_id===i)?this.objects:void 0}async _loadParts(){this.parts=[];let i=this._entryId;if(!i)return;let r=this._knownObjects(i)?.find(a=>a.entry_id===i);if(this._siblingTasks=[],r){this.parts=r.parts||[],this._partsLoadFailed=!1,this._objectMirror={entryId:i,lists:r.object?.mirror_todo_entities??[]},this._siblingTasks=this._siblingsOf(r.tasks);return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:i});if(i!==this._entryId)return;this.parts=a.parts||[],this._partsLoadFailed=!1,this._siblingTasks=this._siblingsOf(a.tasks),this._objectMirror={entryId:i,lists:a.object?.mirror_todo_entities??[]}}catch{if(i!==this._entryId)return;this.parts=[],this._partsLoadFailed=!0}}_siblingsOf(i){return ut(i,this._taskId,[this._onFailDue,...this._onFailPause])}async _loadForeignPools(){this._foreignOwners=[];let i=this._entryId;if(i)try{let r=this._knownObjects(i)??(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"})).objects;if(i!==this._entryId)return;this._foreignOwners=(r||[]).filter(a=>a.entry_id!==i&&(a.parts||[]).length>0).map(a=>({entry_id:a.entry_id,name:a.object?.name||a.entry_id,parts:a.parts||[]})).sort((a,l)=>a.name.localeCompare(l.name))}catch{this._foreignOwners=[]}}async _loadTags(){try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/tags/list"});this._availableTags=i.tags||[]}catch{this._availableTags=[]}}_fetchConditionAttributes(i){!i||!this.hass||this._conditionAttrOptions[i]||this._conditionAttrPending.has(i)||(this._conditionAttrPending.add(i),this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i}).then(r=>{let a=r;this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:a.suggested_attributes||[],available:a.available_attributes||[]}}}).catch(()=>{this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:[],available:[]}}}))}async _fetchEntityAttributes(i){let r=++this._attrSeq;if(!i||!this.hass){this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain="";return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i});if(r!==this._attrSeq)return;this._entityDomain=a.domain||"",this._suggestedAttributes=a.suggested_attributes||[],this._availableAttributes=a.available_attributes||[]}catch{if(r!==this._attrSeq)return;this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain=""}}_toggleRequired(i,r){let a=new Set(this._requiredCompletion);r?a.add(i):a.delete(i),this._requiredCompletion=[...a]}_patchReading(i,r){this._readings=this._readings.map(a=>a.id===i?{...a,...r}:a)}_phaseSlug(i){let r=i.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24)||"phase",a=r,l=2;for(;this._phaseDefs.some(_=>_.id===a);)a=`${r}-${l++}`;return a}_addPhaseDef(){let i=this._phaseSlug(`phase-${this._phaseDefs.length+1}`);this._phaseDefs=[...this._phaseDefs,{id:i,name:"",checklistText:"",partId:"",partQty:"",reqOverride:!1,reqFields:[],extraParts:[],carry:{}}]}_removePhaseDef(i){this._phaseDefs=this._phaseDefs.filter(r=>r.id!==i),this._phaseSeq=this._phaseSeq.filter(r=>r!==i)}_patchPhaseDef(i,r){this._phaseDefs=this._phaseDefs.map(a=>a.id===i?{...a,...r}:a)}_showSaveError(i,r){if(Tt(r)&&this._scheduleType==="sensor_based"&&this._triggerType==="template"){this._templateError=i,this._ruleSel="trigger",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".template-error")?.scrollIntoView({block:"center"}));return}this._error=i}async _save(){if(this._loading)return;if(Ie(this.shadowRoot)){this._error=n("date_type_invalid",this._lang);return}if(Me(this))return;let i=ti(this);if(i!==null){this._error=i;return}if(!ii(this))return;let r=ni(this);if(r!==null){this._error=r;return}this._loading=!0,this._error="",this._templateError="";let a=!this._taskId,l;try{let _=await ne(this,()=>this.hass.connection.sendMessagePromise(this._savePayload()),{fallbackKey:"save_error",onError:(m,h)=>this._showSaveError(m,h)});if(_===void 0)return;let u=this._taskId||_?.task_id,g=Qt(this);this._warning="";let v=m=>{this._warning=n("subsave_warning",this._lang).replace("{detail}",m)};u&&this._scheduleType==="sensor_based"&&g&&await ne(this,li(this,u),{onError:v})!==void 0&&(this._environmentalInitial=this._environmentalEntity,this._environmentalAttributeInitial=this._environmentalAttribute),u&&qe(this)&&await ne(this,oi(this,u),{onError:v})!==void 0&&(this._adaptiveInitial=Y(this)),this._warning?u&&(this._taskId=u):this._seriesIndex+1<this._series.length?l=this._seriesIndex+1:(this._open=!1,this._series=[]);let y=a&&!this._open&&u&&this._entryId?{entryId:this._entryId,taskId:u,name:this._name.trim()}:void 0;this.dispatchEvent(new CustomEvent("task-saved",{detail:{created:y}}))}finally{this._loading=!1}l!==void 0&&await this._editSeriesItem(l)}_savePayload(){return ri(this)}_setScheduleType(i){i==="time_based"&&!(parseInt(this._intervalDays,10)>0)&&(this._intervalDays="30"),this._scheduleType=i,this._keepsDate=!1}_close(){this._open=!1,this._series=[],this._warning="",this._pickerProbeTimer!==void 0&&(clearTimeout(this._pickerProbeTimer),this._pickerProbeTimer=void 0),this._pickerProbeStrikes=0}_patchCondition(i,r){this._compoundConditions=this._compoundConditions.map((a,l)=>l===i?{...a,...r}:a)}_addCondition(){this._compoundConditions=[...this._compoundConditions,J()]}_removeCondition(i){this._compoundConditions=this._compoundConditions.filter((r,a)=>a!==i),this._compoundConditions.length===1&&this._flattenCompound()}_flattenCompound(){let[i]=this._compoundConditions;if(!i)return;let r=i.entityIds.split(",").map(u=>u.trim()).filter(Boolean),{entityIds:a,carry:l,..._}=i;this._compoundConditions=[],ge(this,_),this._triggerEntityId=r[0]||"",this._triggerEntityIds=r,this._triggerEntityLogic=l.entity_logic==="all"?"all":"any",this._triggerBaselineValue=l.trigger_baseline_value?.toString()||"",this._triggerRuntimeMaxSession=l.trigger_runtime_max_session_seconds?.toString()||"",r[0]&&this._fetchEntityAttributes(r[0])}_toggleWeekday(i){this._weekdays=this._weekdays.includes(i)?this._weekdays.filter(r=>r!==i):[...this._weekdays,i]}_previewScheduleDict(){return si(this)}willUpdate(i){if(super.willUpdate(i),!this.hass)return;let r=yi(this),a=r.join(",");if(a!==this._attrEntitiesAsked){this._attrEntitiesAsked=a;for(let l of r)this._fetchConditionAttributes(l)}}updated(i){super.updated?.(i),this._scheduleEntityPickerProbe();for(let r of i.keys())if(d._PREVIEW_RELEVANT.has(String(r))){this._schedulePreviewRefresh();return}}_scheduleEntityPickerProbe(){this._entityPickerFallback||this._pickerProbeTimer!==void 0||!this._open||this._scheduleType!=="sensor_based"||(this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),1500))}_probeEntityPickers(){if(this._pickerProbeTimer=void 0,this._entityPickerFallback||!this._open)return;let i=this.shadowRoot?.querySelector("ha-form.entity-picker-form"),r=(this.shadowRoot?.querySelector(".content")?.offsetHeight??0)>0;if(!i||!r){this._pickerProbeStrikes=0;return}let a=(g,v,y=0)=>{if(!(!g||y>10)){(g.tagName?.toLowerCase()??"")==="ha-entity-picker"&&v.push(g);for(let m of[g.shadowRoot,g])if(m)for(let h of Array.from(m.children??[]))a(h,v,y+1)}},l=[...this.shadowRoot?.querySelectorAll("ha-form.entity-picker-form")??[]],_=[];for(let g of l)a(g,_);let u=_.length===0||_.some(g=>g.offsetHeight===0);if(i.offsetHeight===0||u){if(this._pickerProbeStrikes+=1,this._pickerProbeStrikes>=2){this._entityPickerFallback=!0;return}this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),700)}else this._pickerProbeStrikes=0}_schedulePreviewRefresh(){this._previewTimer&&clearTimeout(this._previewTimer),this._previewTimer=setTimeout(()=>{this._fetchSchedulePreview()},300)}async _fetchSchedulePreview(){let i=this._open?this._previewScheduleDict():null;if(!i){++this._previewSeq,this._schedulePreview=[],this._schedulePreviewEnded=!1;return}let r=++this._previewSeq;try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/schedule/preview",schedule:i,...this._lastPerformed?{last_performed:this._lastPerformed}:{},...this._taskId?{entry_id:this._entryId,task_id:this._taskId}:{}});if(r!==this._previewSeq)return;this._schedulePreview=a.occurrences||[],this._schedulePreviewEnded=!!a.series_ended}catch{}}_toggleCalMonth(i){this._calMonths=this._calMonths.includes(i)?this._calMonths.filter(r=>r!==i):[...this._calMonths,i]}_toggleSeasonMonth(i){this._seasonMonths=this._seasonMonths.includes(i)?this._seasonMonths.filter(r=>r!==i):[...this._seasonMonths,i]}_setNotifyText(i,r,a){this._notifyTexts={...this._notifyTexts,[i]:{...this._notifyTexts[i],[r]:a}}}_ruleDraft(){return ve(this)}get _objectMirrorLists(){return this._objectMirror&&this._objectMirror.entryId===this._entryId?this._objectMirror.lists:[]}_userName(i){return this._availableUsers.find(r=>r.id===i)?.name??i}_selectRule(i){Ie(this.shadowRoot)||(this._ruleSel=this._ruleSel===i?null:i,i==="add"&&this._loadObjectDevice())}_removeRule(i){i==="trigger"?(this._resetTriggerFields(),this._scheduleType=A(this)?"one_time":parseInt(this._intervalDays,10)>0?"time_based":"manual",this._keepsDate=!1):i==="schedule"&&(this._scheduleType==="sensor_based"?(this._intervalDays="",this._keepsDate=!1):this._scheduleType="manual"),this._ruleSel===i&&(this._ruleSel=null)}_combineTrigger(i,r=""){if(this._triggerType!=="compound"){let a=this._triggerEntityIds.length?this._triggerEntityIds:this._triggerEntityId?[this._triggerEntityId]:[];this._compoundConditions=[{entityIds:a.join(", "),...X(this),carry:ye(this,a)}],this._compoundLogic="OR",this._triggerType="compound",this._triggerEntityId="",this._triggerEntityIds=[],this._triggerEntityLogic="any",this._holdUntilDone=!1,this._triggerBaselineValue="",this._triggerRuntimeMaxSession=""}this._compoundConditions=[...this._compoundConditions,{...J(),type:i,entityIds:r}]}_setSensorRule(i,r=""){this._scheduleType!=="time_based"&&this._scheduleType!=="sensor_based"&&(this._intervalDays=""),this._scheduleType!=="sensor_based"&&(this._keepsDate=this._scheduleType==="one_time"&&!!this._dueDate),this._scheduleType="sensor_based",this._resetTriggerFields(),this._triggerType=i,this._dropSeededInterval(),i==="compound"&&(this._compoundConditions=[J()]),r&&(this._triggerEntityId=r,this._triggerEntityIds=[r],this._seedUpdateRule(),this._fetchEntityAttributes(r))}_dropSeededInterval(){this._triggerType!=="due_date"||this._taskId||this._intervalDays==="30"&&this._intervalUnit==="days"&&(this._intervalDays="")}_seedUpdateRule(){this._triggerType!=="state_change"||this._triggerEntityIds.length!==1||!this._triggerEntityId.startsWith("update.")||this._triggerFromState.trim()||this._triggerToState.trim()||(this._triggerFromState="off",this._triggerToState="on",this._autoCompleteOnRecovery=!0,this._holdUntilDone=!1)}_applyChoice(i){if(i.kind==="schedule"){if(i.effect==="safety"){parseInt(this._intervalDays,10)>0||(this._intervalDays="30"),this._ruleSel="trigger";return}this._scheduleType==="sensor_based"&&this._resetTriggerFields(),this._setScheduleType(i.value),this._ruleSel="schedule";return}let r=i.value;i.effect==="combine"?this._combineTrigger(r):this._setSensorRule(r),this._ruleSel="trigger"}_applySuggestion(i){if(i.target==="done_when"){i.entityId!==this._completeWhenEntity&&(this._completeWhenState=""),this._completeWhenEntity=i.entityId,this._ruleSel="completion";return}let r=i.triggerType??"threshold";this._scheduleType==="sensor_based"&&(this._triggerType==="compound"||!!this._triggerEntityId)?this._combineTrigger(r,i.entityId):this._setSensorRule(r,i.entityId),this._ruleSel="trigger"}async _loadObjectDevice(){let i=this._entryId;if(!i||this._objectDevice?.entryId===i)return;let r=null,a=null;try{let _=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"}))?.objects??[]).find(u=>u.entry_id===i);r=_?.object.ha_device_id??null,a=_?.object.area_id??null}catch{}this._entryId===i&&(this._objectDevice={entryId:i,deviceId:r,areaId:a})}async _loadTemplateChoices(){if(this._templateChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._templateChoices=(i?.templates??[]).filter(r=>!r.disabled).flatMap(r=>(r.tasks??[]).map(a=>({...a,template:r.name})))}catch{this._templateChoices=[]}}async _loadCopyChoices(){if(this._copyChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"});this._copyChoices=(i?.objects??[]).flatMap(r=>(r.tasks??[]).filter(a=>!a.battery_fleet_task&&!a.part_ref).map(a=>({entryId:r.entry_id,objectName:r.object.name,task:a,archived:!!(r.object.archived||a.archived)}))).sort((r,a)=>Number(r.archived)-Number(a.archived))}catch{this._copyChoices=[]}}_applyTemplateTask(i){this._name=i.name,this._type=_e.includes(i.type)?i.type:"custom";let r=i.interval_days&&i.interval_days>0?String(i.interval_days):"";i.schedule_type==="sensor_based"?(this._scheduleType="sensor_based",this._intervalDays=r):i.schedule_type==="manual"||!r?this._scheduleType="manual":(this._scheduleType="time_based",this._intervalDays=r,this._intervalUnit="days"),i.warning_days!==null&&i.warning_days!==void 0&&(this._warningDays=String(i.warning_days)),this._betaStep="form",this._ruleSel=this._scheduleType==="sensor_based"?"add":"schedule",this._ruleSel==="add"&&(this._addTab="device",this._loadObjectDevice())}async _applyCopy(i){let r=this._entryId,a=this._objectChoices;await this._edit(i.entryId,i.task),this._taskId=null,this._entryId=r,this._objectChoices=a,this._series=[],this._isFleetTask=!1,this._lastPerformed="",this._nfcTagId="",this._onFailDue="",this._onFailPause=[],this._onFailPauseSelf=!1,this._consumesParts={},this._sharedPoolsOpen=!1,this._consumesQtyText={},this._phaseDefs=this._phaseDefs.map(l=>({...l,partId:"",partQty:"",extraParts:[]})),this._adaptiveInitial=Kt,this._environmentalInitial="",this._environmentalAttributeInitial="",await Promise.all([this._loadParts(),this._loadForeignPools()]),this._betaStep="form",this._ruleSel="task"}render(){if(!this._open)return s``;let i=this._lang,r=this._taskId?n("edit_task",i):n("new_task",i),a=this._seriesIndex+1<this._series.length,l=this._betaStep;return s`
      <ha-dialog open class="beta-dialog" .headerTitle=${rt(r)} .accessibleLabel=${at(r)}
        .headerSubtitle=${this._series.length>1?n("task_series_position",i).replace("{n}",String(this._seriesIndex+1)).replace("{total}",String(this._series.length)):void 0}
        @closed=${this._close}>
        ${st(r)}
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${l==="template"||l==="copy"?s`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${Pn} .label=${n("back",i)}
              @click=${()=>{this._betaStep="choose"}}></ha-icon-button>`:p}
        <div class="content beta-content">
          ${this._error?we("error",this._error):p}
          ${this._warning?we("warning",this._warning):p}
          ${l==="choose"?Hi(this,i):l==="template"?Fi(this,i):l==="copy"?Ri(this,i):Pi(this,i)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${n("cancel",i)}</ha-button>
          ${l==="form"&&a?s`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${n("task_series_skip",i)}
              </ha-button>`:p}
          ${l==="form"?s`<ha-button @click=${this._save} .disabled=${this._loading||Me(this)}>
                ${this._loading?n("saving",i):n(a?"task_series_save_next":"save",i)}
              </ha-button>`:p}
        </div>
      </ha-dialog>
    `}};d._PREVIEW_RELEVANT=new Set(["_open","_scheduleType","_intervalDays","_intervalUnit","_intervalAnchor","_dueDate","_keepsDate","_weekdays","_nth","_nthWeekday","_domDay","_domLastDay","_domBusiness","_calOffset","_calMonths","_calendarEntity","_seasonMonths","_endsMode","_endsCount","_endsUntil","_lastPerformed"]),d.styles=[it,nt,Mt,qi],o([E({attribute:!1})],d.prototype,"hass",2),o([E({type:Boolean,attribute:"checklists-enabled"})],d.prototype,"checklistsEnabled",2),o([E({type:Boolean,attribute:"schedule-time-enabled"})],d.prototype,"scheduleTimeEnabled",2),o([E({type:Boolean,attribute:"completion-actions-enabled"})],d.prototype,"completionActionsEnabled",2),o([E({type:Boolean,attribute:"adaptive-feature"})],d.prototype,"adaptiveFeature",2),o([E({type:Boolean,attribute:"seasonal-feature"})],d.prototype,"seasonalFeature",2),o([E({type:Boolean,attribute:"environmental-feature"})],d.prototype,"environmentalFeature",2),o([E({type:Number,attribute:"default-warning-days"})],d.prototype,"defaultWarningDays",2),o([E({attribute:!1})],d.prototype,"mirrorTodoDefault",2),o([E({attribute:!1})],d.prototype,"todoPersonLists",2),o([c()],d.prototype,"_ruleSel",2),o([c()],d.prototype,"_addTab",2),o([c()],d.prototype,"_betaStep",2),o([c()],d.prototype,"_chooserFilter",2),o([c()],d.prototype,"_templateChoices",2),o([c()],d.prototype,"_copyChoices",2),o([c()],d.prototype,"_objectDevice",2),o([c()],d.prototype,"_objectMirror",2),o([c()],d.prototype,"parts",2),o([c()],d.prototype,"_foreignOwners",2),o([c()],d.prototype,"_open",2),o([c()],d.prototype,"_entityPickerFallback",2),o([c()],d.prototype,"_loading",2),o([c()],d.prototype,"_error",2),o([c()],d.prototype,"_warning",2),o([c()],d.prototype,"_entryId",2),o([c()],d.prototype,"_taskId",2),o([c()],d.prototype,"_series",2),o([c()],d.prototype,"_seriesIndex",2),o([c()],d.prototype,"_isFleetTask",2),o([c()],d.prototype,"_objectChoices",2),o([c()],d.prototype,"_name",2),o([c()],d.prototype,"_type",2),o([c()],d.prototype,"_scheduleType",2),o([c()],d.prototype,"_intervalDays",2),o([c()],d.prototype,"_intervalUnit",2),o([c()],d.prototype,"_dueDate",2),o([c()],d.prototype,"_keepsDate",2),o([c()],d.prototype,"_warningDays",2),o([c()],d.prototype,"_earliestCompletionDays",2),o([c()],d.prototype,"_intervalAnchor",2),o([c()],d.prototype,"_weekdays",2),o([c()],d.prototype,"_nth",2),o([c()],d.prototype,"_nthWeekday",2),o([c()],d.prototype,"_domDay",2),o([c()],d.prototype,"_domLastDay",2),o([c()],d.prototype,"_domBusiness",2),o([c()],d.prototype,"_calOffset",2),o([c()],d.prototype,"_calMonths",2),o([c()],d.prototype,"_calendarEntity",2),o([c()],d.prototype,"_seasonMonths",2),o([c()],d.prototype,"_endsMode",2),o([c()],d.prototype,"_endsCount",2),o([c()],d.prototype,"_endsUntil",2),o([c()],d.prototype,"_schedulePreview",2),o([c()],d.prototype,"_schedulePreviewEnded",2),o([c()],d.prototype,"_notes",2),o([c()],d.prototype,"_documentationUrl",2),o([c()],d.prototype,"_customIcon",2),o([c()],d.prototype,"_notifyIcon",2),o([c()],d.prototype,"_notifyTexts",2),o([c()],d.prototype,"_notifyTextsOpen",2),o([c()],d.prototype,"_priority",2),o([c()],d.prototype,"_labels",2),o([c()],d.prototype,"_detailsOpen",2),o([c()],d.prototype,"_mirrorTodoEntities",2),o([c()],d.prototype,"_mirrorTodoMode",2),o([c()],d.prototype,"_completeWhenEntity",2),o([c()],d.prototype,"_completeWhenState",2),o([c()],d.prototype,"_completeWhenAnyTime",2),o([c()],d.prototype,"_completeWhenFor",2),o([c()],d.prototype,"_enabled",2),o([c()],d.prototype,"_triggerEntityId",2),o([c()],d.prototype,"_triggerEntityIds",2),o([c()],d.prototype,"_triggerEntityLogic",2),o([c()],d.prototype,"_triggerAttribute",2),o([c()],d.prototype,"_triggerType",2),o([c()],d.prototype,"_triggerAbove",2),o([c()],d.prototype,"_triggerBelow",2),o([c()],d.prototype,"_triggerEquals",2),o([c()],d.prototype,"_triggerNotEquals",2),o([c()],d.prototype,"_triggerForMinutes",2),o([c()],d.prototype,"_triggerCombinator",2),o([c()],d.prototype,"_triggerTargetValue",2),o([c()],d.prototype,"_triggerDeltaMode",2),o([c()],d.prototype,"_triggerBaselineValue",2),o([c()],d.prototype,"_liveBaselineValue",2),o([c()],d.prototype,"_autoCompleteOnRecovery",2),o([c()],d.prototype,"_holdUntilDone",2),o([c()],d.prototype,"_triggerFromState",2),o([c()],d.prototype,"_triggerToState",2),o([c()],d.prototype,"_triggerTargetChanges",2),o([c()],d.prototype,"_triggerRuntimeHours",2),o([c()],d.prototype,"_triggerDaysBefore",2),o([c()],d.prototype,"_triggerIdleDays",2),o([c()],d.prototype,"_triggerIdleMode",2),o([c()],d.prototype,"_triggerTemplate",2),o([c()],d.prototype,"_templateError",2),o([c()],d.prototype,"_triggerRuntimeMaxSession",2),o([c()],d.prototype,"_triggerOnStates",2),o([c()],d.prototype,"_triggerDetailAttribute",2),o([c()],d.prototype,"_compoundLogic",2),o([c()],d.prototype,"_compoundConditions",2),o([c()],d.prototype,"_suggestedAttributes",2),o([c()],d.prototype,"_availableAttributes",2),o([c()],d.prototype,"_entityDomain",2),o([c()],d.prototype,"_lastPerformed",2),o([c()],d.prototype,"_nfcTagId",2),o([c()],d.prototype,"_requireTagScan",2),o([c()],d.prototype,"_allowSkip",2),o([c()],d.prototype,"_askResult",2),o([c()],d.prototype,"_onFailDue",2),o([c()],d.prototype,"_onFailPause",2),o([c()],d.prototype,"_onFailPauseSelf",2),o([c()],d.prototype,"_siblingTasks",2),o([c()],d.prototype,"_notifyEnabled",2),o([c()],d.prototype,"_readingUnit",2),o([c()],d.prototype,"_readingsOpen",2),o([c()],d.prototype,"_readings",2),o([c()],d.prototype,"_consumesParts",2),o([c()],d.prototype,"_sharedPoolsOpen",2),o([c()],d.prototype,"_consumesQtyText",2),o([c()],d.prototype,"_partsLoadFailed",2),o([c()],d.prototype,"_availableTags",2),o([c()],d.prototype,"_responsibleUserId",2),o([c()],d.prototype,"_assigneePool",2),o([c()],d.prototype,"_rotationStrategy",2),o([c()],d.prototype,"_weekdayAssignees",2),o([c()],d.prototype,"_availableUsers",2),o([c()],d.prototype,"_checklistText",2),o([c()],d.prototype,"_phaseDefs",2),o([c()],d.prototype,"_phaseSeq",2),o([c()],d.prototype,"_requiredCompletion",2),o([c()],d.prototype,"_scheduleTime",2),o([c()],d.prototype,"_scheduleTimeOn",2),o([c()],d.prototype,"_actionService",2),o([c()],d.prototype,"_actionTargetEntity",2),o([c()],d.prototype,"_actionSkipAuto",2),o([c()],d.prototype,"_actionPresent",2),o([c()],d.prototype,"_actionData",2),o([c()],d.prototype,"_actionDataJsonFallback",2),o([c()],d.prototype,"_actionTesting",2),o([c()],d.prototype,"_actionTestResult",2),o([c()],d.prototype,"_actionTestError",2),o([c()],d.prototype,"_quickOn",2),o([c()],d.prototype,"_qcNotes",2),o([c()],d.prototype,"_qcCost",2),o([c()],d.prototype,"_qcDuration",2),o([c()],d.prototype,"_qcFeedback",2),o([c()],d.prototype,"_qcValuesOpen",2),o([c()],d.prototype,"_environmentalEntity",2),o([c()],d.prototype,"_environmentalAttribute",2),o([c()],d.prototype,"_adaptiveEnabled",2),o([c()],d.prototype,"_adaptiveOpen",2),o([c()],d.prototype,"_adaptiveAlpha",2),o([c()],d.prototype,"_adaptiveMin",2),o([c()],d.prototype,"_adaptiveMax",2),o([c()],d.prototype,"_adaptiveSeasonal",2),o([c()],d.prototype,"_adaptivePrediction",2),o([c()],d.prototype,"_phasesOpen",2),o([c()],d.prototype,"_conditionAttrOptions",2);var Ge=d;customElements.get("maintenance-task-dialog")||customElements.define("maintenance-task-dialog",Ge);export{Ge as MaintenanceTaskDialog,K as applyTypeFields,oe as typeFieldsFromConfig};
