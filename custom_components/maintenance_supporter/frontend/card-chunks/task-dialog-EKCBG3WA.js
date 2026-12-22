/*! maintenance_supporter frontend 2.128.0 */
import{a as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X4YSP4Y3.js";import{a as Pt,c as qt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-GW4YAIYC.js";import{a as ft,b as bt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-HL4JFK2C.js";import{a as R,b as ht,c as te,d as yt,e as vt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-DUF5UZO2.js";import{a as mt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CQBIHFAU.js";import{a as Ct,b as At,c as Ue,d as Rt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UWTYXWTN.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-MZ4NOEN3.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-HPN5JFKO.js";import{a as ve,b as ie}from"/maintenance_supporter_cardfiles/card-chunks/chunk-3I7RIKSM.js";import{d as $t}from"/maintenance_supporter_cardfiles/card-chunks/chunk-4BCQ2JS6.js";import{a as xt,b as Tt,g as Et,h as kt,i as me}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JWVYX4JW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-76UWWMRZ.js";import{d as wt,e as It,f as St}from"/maintenance_supporter_cardfiles/card-chunks/chunk-QEN7QZPQ.js";import{a as Me}from"/maintenance_supporter_cardfiles/card-chunks/chunk-O4SI5NMD.js";import{a as $,b}from"/maintenance_supporter_cardfiles/card-chunks/chunk-U235NDZC.js";import{a as ye}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BFPWSCK4.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-WAWSG437.js";import{a as I}from"/maintenance_supporter_cardfiles/card-chunks/chunk-O6I2AUTC.js";import{b as de,c as X,d as lt,e as W,f as qe,g as L,h as B,i as Ne,j as ce}from"/maintenance_supporter_cardfiles/card-chunks/chunk-LKKMBAIG.js";import{a as Ft,b as Ot,d as Ht}from"/maintenance_supporter_cardfiles/card-chunks/chunk-DXGD26QQ.js";import{a as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-TJJA2LJM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IQRRUZXT.js";import{a as De}from"/maintenance_supporter_cardfiles/card-chunks/chunk-LYXSDXBG.js";import{a as he}from"/maintenance_supporter_cardfiles/card-chunks/chunk-2DFU7OMM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-QQKRYMA4.js";import{a as ge}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JXWZKXH6.js";import{a as E,b as p}from"/maintenance_supporter_cardfiles/card-chunks/chunk-LWFOJHU3.js";import{$ as D,O as ct,P as V,Q as Z,R as _e,S as w,T as pe,U as ue,Y as _t,a as d,b as N,e as s,h as u,ia as M,j as le,ja as pt,ma as ee,pa as ut,qa as gt,w as dt,x as r}from"/maintenance_supporter_cardfiles/card-chunks/chunk-VP75U2J7.js";function S(e){let t=typeof e=="string"?[e]:Array.isArray(e)?e:[],i=new Set,n=[];for(let a of t){if(typeof a!="string")continue;let o=a.trim(),l=o.toLowerCase();!o||i.has(l)||(i.add(l),n.push(o))}return n}function je(e){if(e.length)return e.length===1?e[0]:[...e]}var Nt=`
`;function G(e){return S(e).join(Nt)}function k(e){return S((e??"").split(Nt))}function Dt(){return{type:"threshold",attribute:"",above:"",below:"",equals:"",notEquals:"",forMinutes:"0",targetValue:"",deltaMode:!1,fromState:"",toState:"",targetChanges:"",runtimeHours:"",onStates:"",daysBefore:"0",idleDays:"7",idleMode:"no_change",template:""}}function fe(e){return{type:e.type||"threshold",attribute:e.attribute||"",above:e.trigger_above?.toString()??"",below:e.trigger_below?.toString()??"",equals:e.trigger_equals?.toString()??"",notEquals:e.trigger_not_equals?.toString()??"",forMinutes:e.trigger_for_minutes?.toString()??"0",targetValue:e.trigger_target_value?.toString()??"",deltaMode:e.trigger_delta_mode||!1,fromState:G(e.trigger_from_state),toState:G(e.trigger_to_state),targetChanges:e.trigger_target_changes?.toString()??"",runtimeHours:e.trigger_runtime_hours?.toString()??"",onStates:(e.trigger_on_states||[]).join(", "),daysBefore:e.trigger_days_before?.toString()??"0",idleDays:e.trigger_idle_days?.toString()??"7",idleMode:e.trigger_idle_mode==="unavailable"?"unavailable":"no_change",template:typeof e.value_template=="string"?e.value_template:""}}function K(e,t){if(t.type==="template"){e.value_template=t.template.trim();return}t.attribute&&(e.attribute=t.attribute);let i=parseInt(t.forMinutes,10);if(t.type==="threshold"){let n=parseFloat(t.above);isNaN(n)||(e.trigger_above=n);let a=parseFloat(t.below);isNaN(a)||(e.trigger_below=a);let o=parseFloat(t.equals);isNaN(o)||(e.trigger_equals=o);let l=parseFloat(t.notEquals);isNaN(l)||(e.trigger_not_equals=l),isNaN(i)||(e.trigger_for_minutes=i)}else if(t.type==="counter"){let n=parseFloat(t.targetValue);isNaN(n)||(e.trigger_target_value=n),e.trigger_delta_mode=t.deltaMode}else if(t.type==="state_change"){let n=je(k(t.fromState));n!==void 0&&(e.trigger_from_state=n);let a=je(k(t.toState));a!==void 0&&(e.trigger_to_state=a);let o=parseInt(t.targetChanges,10);isNaN(o)||(e.trigger_target_changes=o),isNaN(i)||(e.trigger_for_minutes=i)}else if(t.type==="runtime"){let n=parseFloat(t.runtimeHours);isNaN(n)||(e.trigger_runtime_hours=n);let a=(t.onStates||"").split(",").map(o=>o.trim()).filter(Boolean);a.length>0&&(e.trigger_on_states=a)}else if(t.type==="due_date"){let n=parseInt(t.daysBefore,10);e.trigger_days_before=isNaN(n)?0:n}else if(t.type==="idle"){let n=parseInt(t.idleDays,10);e.trigger_idle_days=isNaN(n)||n<1?7:n,t.idleMode==="unavailable"&&(e.trigger_idle_mode="unavailable")}}function We(e){let t={type:e.type};return K(t,e),t}var Yi=new Set(["template_missing","template_too_long","template_invalid","template_not_boolean","template_admin_only"]);function Mt(e){let t=typeof e=="object"&&e!==null?e:{};return Yi.has(t.translation_key??t.error?.translation_key??"")}var Ut=N`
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
`;var be=["cleaning","inspection","replacement","calibration","service","reading","custom"],jt=["time_based","weekdays","nth_weekday","day_of_month","calendar","sensor_based","one_time","manual"],Y=["weekdays","nth_weekday","day_of_month","calendar"],$e=["time_based","one_time",...Y],Wt=["threshold","counter","state_change","runtime","due_date","idle","template"],j=(e,t)=>r(e==="due_date"?"trigger_type_due_date":e==="idle"?"trigger_type_idle":e==="template"?"trigger_type_template":e,t),Lt=[...Wt,"compound"],Bt=Wt.filter(e=>e!=="template"),q=ce;var xe={due_soon:["task","object","days","due","days_since"],due_today:["task","object","due","days_since"],overdue:["task","object","days","due","days_since"],triggered:["task","object","detail","days_since"],completed:["task","object","reason","person"]},Te=Object.keys(xe),Le={due_today:"notify_texts_due_today_hint",triggered:"notify_texts_detail_hint",completed:"notify_texts_completed_hint"},Qi=120,Ji=500;function Vt(e,t){return Array.from(e).slice(0,t).join("")}function Be(e){let t={};for(let i of Te){let n=e?.[i];if(!n||typeof n!="object")continue;let a={},o=typeof n.title=="string"?n.title:"",l=typeof n.message=="string"?n.message:"",_=Vt(o.split(/\s+/).filter(Boolean).join(" "),Qi).trim(),g=Vt(l.replace(/\r\n/g,`
`).trim(),Ji).trim();_&&(a.title=_),g&&(a.message=g),(a.title||a.message)&&(t[i]=a)}return Object.keys(t).length?t:null}function Ve(e){let t=Be(e);return t?Te.filter(i=>t[i]):[]}function ze(e){return Array.from({length:7},(t,i)=>M(i,e,"short"))}function zt(e){let t=ze(e.lang);return s`
    <div class="weekday-chips ${e.cls??""}" role="group" aria-label=${e.label??""}>
      ${t.map((i,n)=>{let a=e.selected.includes(n);return s`
          <button
            type="button"
            class="weekday-chip ${a?"selected":""}"
            data-day=${n}
            aria-pressed=${a?"true":"false"}
            ?disabled=${!!e.disabled?.includes(n)}
            @click=${()=>e.onToggle(n)}
          >${i}</button>`})}
    </div>`}var br=N`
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
`;var Gt="by_weekday";function Q(e,t){return Array.from({length:7},(n,a)=>{let o=e?.[a];return typeof o=="string"&&t.includes(o)?o:null})}function Kt(e,t,i){return e.map((n,a)=>a!==t?n:n===i?null:i)}function Xi(e){return e.flatMap((t,i)=>t?[]:[i])}function Yt(e,t){let i=Xi(e);if(!i.length)return"";let n=ze(t);return r("rotation_weekday_rest",t).replace("{days}",i.map(a=>n[a]).join(", "))}var Zi=new Set(["unavailable","unknown"]),Ge=e=>e.trim().toLowerCase(),Ee=e=>e.map(Ge).sort().join(`
`);function Qt(e,t){return e?.type?{type:e.type,entityIds:te(e),from:S(e.trigger_from_state),to:S(e.trigger_to_state),changes:e.trigger_target_changes||1,triggered:t}:null}function Jt(e){let t=parseInt(e||"1",10);return Number.isFinite(t)?t:1}function en(e,t){return!t||t.type!=="state_change"||t.entityIds.join(`
`)!==e.entityIds.join(`
`)?!0:!(Ee(t.from)===Ee(k(e.from))&&Ee(t.to)===Ee(k(e.to))&&t.changes===Jt(e.changes))&&!t.triggered}function Xt(e,t,i){let n=new Set(k(t.to).map(Ge));if(!n.size||k(t.from).length||Jt(t.changes)!==1||!en(t,i))return null;for(let a of t.entityIds){let o=e?.[a]?.state;if(typeof o=="string"&&!Zi.has(o)&&n.has(Ge(o)))return a}return null}var C={alpha:"0.3",min:"7",max:"365"};function Zt(...e){return JSON.stringify(e)}var ei=Zt(!1,C.alpha,C.min,C.max,!0,!0);function ne(e){return Zt(e._adaptiveEnabled,e._adaptiveAlpha,e._adaptiveMin,e._adaptiveMax,e._adaptiveSeasonal,e._adaptivePrediction)}function Ke(e){return ne(e)!==e._adaptiveInitial}function ti(e){return e._environmentalEntity!==e._environmentalInitial||e._environmentalAttribute!==e._environmentalAttributeInitial}function re(){return{entityIds:"",...Dt(),carry:{}}}var tn=new Set(["entity_id","entity_ids","type","attribute","trigger_above","trigger_below","trigger_equals","trigger_not_equals","trigger_for_minutes","trigger_target_value","trigger_delta_mode","trigger_from_state","trigger_to_state","trigger_target_changes","trigger_runtime_hours","trigger_on_states","trigger_days_before","trigger_idle_days","trigger_idle_mode"]);function nn(e){return{entityIds:te(e).join(", "),...fe(e),carry:Object.fromEntries(Object.entries(e).filter(([i])=>!tn.has(i)&&!i.startsWith("_")))}}function ii(e){let t=e.entityIds.split(",").map(n=>n.trim()).filter(Boolean);if(t.length===0)return null;let i={...e.carry||{},entity_id:t[0],entity_ids:t,type:e.type};return K(i,e),i}function ni(e,t){e._openedRule=Qt(t.trigger_config,t.trigger_active===!0),e._isFleetTask=t.battery_fleet_task===!0,e._name=t.name,e._type=t.type,e._scheduleType=t.schedule_type,e._intervalDays=t.interval_days!=null?String(t.interval_days):"",e._intervalUnit=t.interval_unit||"days",e._dueDate=t.due_date||"",e._keepsDate=t.schedule_type==="sensor_based"&&!!t.due_date;let i=t.schedule;e._weekdays=i?.kind==="weekdays"?[...i.weekdays??[]]:[],e._nth=i?.kind==="nth_weekday"?String(i.nth??1):"1",e._nthWeekday=i?.kind==="nth_weekday"?String(i.weekday??5):"5",e._domDay=i?.kind==="day_of_month"&&(i.day??1)>=1?String(i.day??1):"1",e._domLastDay=i?.kind==="day_of_month"&&i.day===-1,e._domBusiness=i?.kind==="day_of_month"&&i.business===!0,e._calMonths=(i?.kind==="day_of_month"||i?.kind==="nth_weekday")&&Array.isArray(i.months)?[...i.months]:[],e._hadCalMonths=e._calMonths.length>0,e._calendarEntity=i?.kind==="calendar"&&i.entity_id||"",e._calOffset=i?.offset?String(i.offset):"0",e._seasonMonths=Array.isArray(i?.season_months)?[...i.season_months]:[];let n=i?.ends;n&&typeof n.count=="number"?(e._endsMode="count",e._endsCount=String(n.count),e._endsUntil=""):n&&typeof n.until=="string"?(e._endsMode="until",e._endsUntil=n.until,e._endsCount=""):(e._endsMode="never",e._endsCount="",e._endsUntil=""),e._warningDays=t.warning_days.toString(),e._earliestCompletionDays=t.earliest_completion_days!=null?String(t.earliest_completion_days):"",e._intervalAnchor=t.interval_anchor||"completion",e._notes=t.notes||"",e._documentationUrl=t.documentation_url||"",e._customIcon=t.custom_icon||"",e._notifyIcon=t.notify_icon||"",e._notifyTexts=Object.fromEntries(Object.entries(t.notification_texts??{}).map(([_,g])=>[_,{...g}])),e._notifyTextsOpen=Ve(e._notifyTexts).length>0,e._priority=t.priority||"normal",e._labels=(t.labels||[]).join(", "),e._mirrorTodoEntities=[...t.mirror_todo_entities||[]],e._mirrorTodoMode=e._mirrorTodoEntities.length?"own":t.mirror_todo_use_default===!1?"none":"default",e._completeWhenEntity=t.complete_when?.entity_id||"",e._completeWhenState=t.complete_when?.to_state||"",e._completeWhenAnyTime=!!t.complete_when?.any_time,e._completeWhenFor=t.complete_when?.for_minutes?String(t.complete_when.for_minutes):"",e._enabled=t.enabled!==!1,e._lastPerformed=t.last_performed||"",e._loadedLastPerformed=e._lastPerformed,e._nfcTagId=t.nfc_tag_id||"",e._requireTagScan=!!t.require_tag_scan,e._allowSkip=t.allow_skip!==!1,e._askResult=wt(t),e._onFailDue=e._askResult&&t.on_fail?.due||"",e._onFailPause=e._onFailDue?[...t.on_fail?.pause??[]]:[],e._onFailPauseSelf=!!e._onFailDue&&t.on_fail?.pause_self===!0,e._notifyEnabled=t.notify_enabled!==!1,e._readingUnit=t.reading_unit||"",e._readings=(t.readings||[]).map(_=>({..._})),e._readingsOpen=!!e._readingUnit||e._readings.length>0,e._consumesParts=Object.fromEntries((t.consumes_parts||[]).map(_=>[me(_),{..._}])),e._sharedPoolsOpen=sn(e),e._consumesQtyText={},e._responsibleUserId=t.responsible_user_id||null,e._loadedResponsibleUserId=e._responsibleUserId,e._assigneePool=[...t.assignee_pool||[]],e._rotationStrategy=t.rotation_strategy||"",e._weekdayAssignees=Q(t.weekday_assignees,e._assigneePool),e._checklistText=(t.checklist||[]).join(`
`),e._phaseDefs=Object.entries(t.phases||{}).map(([_,g])=>{let{name:v,checklist:h,consumes_parts:m,required_completion_fields:y,...x}=g,P=g.consumes_parts||[],F=P.findIndex(oe=>!oe.entry_id),U=F>=0?P[F]:void 0;return{id:_,name:g.name||_,checklistText:(g.checklist||[]).join(`
`),partId:U?.part_id||"",partQty:U?.quantity!=null?String(U.quantity):"",reqOverride:g.required_completion_fields!==void 0,reqFields:[...g.required_completion_fields||[]],extraParts:P.filter((oe,Ki)=>Ki!==F).map(oe=>({...oe})),carry:x}}),e._phasesOpen=e._phaseDefs.length>0,e._phaseSeq=[...t.phase_sequence||[]],e._requiredCompletion=[...t.required_completion_fields||[]],e._scheduleTime=t.schedule_time||"",e._scheduleTimeOn=!!t.schedule_time;let a=t.on_complete_action;if(a&&a.service){e._actionService=a.service;let _=a.target?.entity_id;e._actionTargetEntity=Array.isArray(_)?_[0]||"":_||"",e._actionTargetStored=a.target&&typeof a.target=="object"?JSON.parse(JSON.stringify(a.target)):null,e._actionTargetInitial=e._actionTargetEntity,e._actionData=a.data&&typeof a.data=="object"?{...a.data}:{},e._actionDataJsonFallback="",e._actionSkipAuto=a.skip_auto===!0,e._actionPresent=!0}else e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1;let o=t.quick_complete_defaults;e._quickOn=mt(t),e._qcNotes=o?.notes||"",e._qcCost=o?.cost!=null?String(o.cost):"",e._qcDuration=o?.duration!=null?String(o.duration):"",e._qcFeedback=o?.feedback||"",e._qcValuesOpen=on(e);let l=t.adaptive_config||{};if(e._environmentalEntity=l.environmental_entity||"",e._environmentalAttribute=l.environmental_attribute||"",e._environmentalInitial=e._environmentalEntity,e._environmentalAttributeInitial=e._environmentalAttribute,e._adaptiveEnabled=!!l.enabled,e._adaptiveOpen=e._adaptiveEnabled,e._adaptiveAlpha=l.ewa_alpha?.toString()??C.alpha,e._adaptiveMin=l.min_interval_days?.toString()??C.min,e._adaptiveMax=l.max_interval_days?.toString()??C.max,e._adaptiveSeasonal=l.seasonal_enabled!==!1,e._adaptivePrediction=l.sensor_prediction_enabled!==!1,e._adaptiveInitial=ne(e),e._adaptiveWasEnabled=e._adaptiveEnabled,t.trigger_config){let _=t.trigger_config;e._triggerEntityId=yt(_)||"",e._triggerEntityIds=te(_),e._triggerEntityLogic=_.entity_logic||"any",ke(e,fe(_)),e._triggerCombinator=_.trigger_combinator==="all"?"all":"any",e._triggerBaselineValue=_.trigger_baseline_value?.toString()||"",e._liveBaselineValue=t.trigger_baseline_value??null,e._autoCompleteOnRecovery=_.auto_complete_on_recovery||!1,e._holdUntilDone=_.trigger_hold_until_done===!0,e._triggerRuntimeMaxSession=_.trigger_runtime_max_session_seconds?.toString()||"",e._triggerDetailAttribute=_.detail_attribute||"",_.type==="compound"?(e._compoundLogic=ht(_),e._compoundConditions=(_.conditions||[]).map(nn)):(e._compoundLogic="AND",e._compoundConditions=[])}else we(e);e._detailsOpen=e._priority!=="normal"||!!e._labels.trim()||!!e._documentationUrl.trim()||!!e._customIcon}function ri(e){e._openedRule=null,e._detailsOpen=!1,e._name="",e._type="custom",e._scheduleType="time_based",e._intervalDays="30",e._intervalUnit="days",e._dueDate="",e._keepsDate=!1,e._warningDays=String(e.defaultWarningDays),e._earliestCompletionDays="",e._intervalAnchor="completion",e._weekdays=[],e._nth="1",e._nthWeekday="5",e._domDay="1",e._domLastDay=!1,e._domBusiness=!1,e._calOffset="0",e._calMonths=[],e._hadCalMonths=!1,e._calendarEntity="",e._seasonMonths=[],e._endsMode="never",e._endsCount="",e._endsUntil="",e._notes="",e._documentationUrl="",e._customIcon="",e._notifyIcon="",e._notifyTexts={},e._notifyTextsOpen=!1,e._priority="normal",e._labels="",e._mirrorTodoEntities=[],e._mirrorTodoMode="default",e._completeWhenEntity="",e._completeWhenState="",e._completeWhenAnyTime=!1,e._completeWhenFor="",e._enabled=!0,e._lastPerformed="",e._nfcTagId="",e._requireTagScan=!1,e._allowSkip=!0,e._askResult=!1,e._onFailDue="",e._onFailPause=[],e._onFailPauseSelf=!1,e._notifyEnabled=!0,e._readingUnit="",e._readings=[],e._readingsOpen=!1,e._consumesParts={},e._sharedPoolsOpen=!1,e._consumesQtyText={},e._responsibleUserId=null,e._assigneePool=[],e._rotationStrategy="",e._weekdayAssignees=[null,null,null,null,null,null,null],e._checklistText="",e._phaseDefs=[],e._phasesOpen=!1,e._phaseSeq=[],e._requiredCompletion=[],e._scheduleTime="",e._scheduleTimeOn=!1,e._environmentalEntity="",e._environmentalAttribute="",e._environmentalInitial="",e._environmentalAttributeInitial="",e._adaptiveEnabled=!1,e._adaptiveOpen=!1,e._adaptiveAlpha=C.alpha,e._adaptiveMin=C.min,e._adaptiveMax=C.max,e._adaptiveSeasonal=!0,e._adaptivePrediction=!0,e._adaptiveInitial=ne(e),e._adaptiveWasEnabled=!1,e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1,e._actionTesting=!1,e._actionTestResult="",e._actionTestError="",e._quickOn=!1,e._qcNotes="",e._qcCost="",e._qcDuration="",e._qcFeedback="",e._qcValuesOpen=!1,we(e)}function ae(e){return{type:e._triggerType,attribute:e._triggerAttribute,above:e._triggerAbove,below:e._triggerBelow,equals:e._triggerEquals,notEquals:e._triggerNotEquals,forMinutes:e._triggerForMinutes,targetValue:e._triggerTargetValue,deltaMode:e._triggerDeltaMode,fromState:e._triggerFromState,toState:e._triggerToState,targetChanges:e._triggerTargetChanges,runtimeHours:e._triggerRuntimeHours,onStates:e._triggerOnStates,daysBefore:e._triggerDaysBefore,idleDays:e._triggerIdleDays,idleMode:e._triggerIdleMode,template:e._triggerTemplate}}function ke(e,t){e._triggerType=t.type,e._triggerAttribute=t.attribute,e._triggerAbove=t.above,e._triggerBelow=t.below,e._triggerEquals=t.equals,e._triggerNotEquals=t.notEquals,e._triggerForMinutes=t.forMinutes,e._triggerTargetValue=t.targetValue,e._triggerDeltaMode=t.deltaMode,e._triggerFromState=t.fromState,e._triggerToState=t.toState,e._triggerTargetChanges=t.targetChanges,e._triggerRuntimeHours=t.runtimeHours,e._triggerOnStates=t.onStates,e._triggerDaysBefore=t.daysBefore,e._triggerIdleDays=t.idleDays,e._triggerIdleMode=t.idleMode,e._triggerTemplate=t.template}function we(e){e._triggerEntityId="",e._triggerEntityIds=[],e._triggerEntityLogic="any",e._suggestedAttributes=[],e._availableAttributes=[],e._entityDomain="",ke(e,re()),e._triggerCombinator="any",e._triggerBaselineValue="",e._liveBaselineValue=null,e._autoCompleteOnRecovery=!1,e._holdUntilDone=!1,e._triggerRuntimeMaxSession="",e._triggerDetailAttribute="",e._compoundLogic="AND",e._compoundConditions=[]}function rn(e){return e._scheduleType==="one_time"&&!e._dueDate}function Ye(e){return e._scheduleType==="time_based"&&!(parseInt(e._intervalDays,10)>0)}function Qe(e){return e._scheduleType==="weekdays"&&e._weekdays.length===0}function an(e){return e._scheduleType==="sensor_based"&&e._triggerType==="template"&&!e._triggerTemplate.trim()}function Je(e){return!e._name.trim()||rn(e)||Ye(e)||Qe(e)||an(e)}function O(e){return Xe(e)?e._dueDate:""}function Xe(e){return e._keepsDate&&e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)}function ai(e){return{type:e._triggerType,trigger_target_changes:e._triggerTargetChanges===""?void 0:Number(e._triggerTargetChanges),trigger_from_state:k(e._triggerFromState),trigger_to_state:k(e._triggerToState)}}function si(e){return ft(ai(e))}function Ie(e){return bt(ai(e))}function Ze(e){let t=parseFloat(e._triggerAbove),i=parseFloat(e._triggerBelow);return!isNaN(t)&&!isNaN(i)&&i>t}function Se(e,t){let i={};if(t.length>1&&(i.entity_logic=e._triggerEntityLogic),e._triggerType==="counter"&&e._triggerDeltaMode&&e._triggerBaselineValue){let n=parseFloat(e._triggerBaselineValue);!isNaN(n)&&n>=0&&(i.trigger_baseline_value=n)}else if(e._triggerType==="runtime"&&e._triggerRuntimeMaxSession){let n=parseInt(e._triggerRuntimeMaxSession,10);!isNaN(n)&&n>0&&(i.trigger_runtime_max_session_seconds=n)}return i}function sn(e){return Object.values(e._consumesParts).some(t=>!!t.entry_id)}function et(e){return{notes:!!e._qcNotes.trim(),cost:!isNaN(parseFloat(e._qcCost)),duration:ye(e._qcDuration)!==null,photo:!1,user:!0}}function on(e){let t=et(e);return t.notes||t.cost||t.duration||!!e._qcFeedback}function tt(e){return Rt(e.hass,e._mirrorTodoMode,e.mirrorTodoDefault,e._mirrorTodoEntities,e._objectMirrorLists,e.todoPersonLists,{responsible_user_id:e._responsibleUserId,assignee_pool:e._assigneePool})}function Ce(e){let t=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[];return{name:e._name,enabled:e._enabled,typeLabel:r(e._type,e._lang),scheduleType:e._scheduleType,intervalDays:e._intervalDays,intervalUnit:e._intervalUnit,intervalAnchor:e._intervalAnchor,dueDate:e._scheduleType==="sensor_based"?O(e):e._dueDate,weekdays:e._weekdays,nth:e._nth,nthWeekday:e._nthWeekday,domDay:e._domDay,domLastDay:e._domLastDay,domBusiness:e._domBusiness,calOffset:e._calOffset,calMonths:e._calMonths,calendarEntity:e._calendarEntity?R(e.hass,e._calendarEntity):"",warningDays:e._warningDays,trigger:ae(e),triggerEntityIds:t,triggerUnit:vt(e.hass,{trigger_config:{type:e._triggerType,entity_id:t[0]}}),triggerCombinator:e._triggerCombinator,entityLogic:e._triggerEntityLogic,compoundLogic:e._compoundLogic,compoundCount:e._compoundConditions.length,compoundEntityIds:e._compoundConditions.flatMap(i=>i.entityIds.split(",").map(n=>n.trim()).filter(Boolean)),completeWhenEntity:e._completeWhenEntity,completeWhenState:e._completeWhenState,completeWhenFor:e._completeWhenFor,completeWhenAnyTime:e._completeWhenAnyTime,quickOn:e._quickOn,requiredCount:e._requiredCompletion.length,allowSkip:e._allowSkip,requireTagScan:e._requireTagScan,askResult:e._askResult,completesOnRecovery:e._autoCompleteOnRecovery&&!e._holdUntilDone,checklistCount:e.checklistsEnabled?e._checklistText.split(`
`).filter(i=>i.trim()).length:0,partsCount:Object.keys(e._consumesParts).length,responsibleUserId:e._responsibleUserId,pool:e._assigneePool,rotation:e._rotationStrategy,notifyEnabled:e._notifyEnabled,ownTexts:Ve(e._notifyTexts).length>0,mirrorLists:tt(e).lists}}function oi(e){if(Ke(e)){let t=parseInt(e._adaptiveMin,10),i=parseInt(e._adaptiveMax,10);if(!isNaN(t)&&!isNaN(i)&&t>i)return`${r("adaptive_min_interval",e._lang)} > ${r("adaptive_max_interval",e._lang)}`}return e._triggerType==="threshold"&&Ze(e)?r("trigger_hint_overlap",e._lang):e._scheduleType==="calendar"&&!e._calendarEntity.trim().startsWith("calendar.")?r("calendar_entity_required",e._lang):null}function li(e){let t={...e._consumesParts};for(let i of Object.keys(t)){let n=e._consumesQtyText[i];if(n===void 0)continue;let a=parseFloat(n.replace(",","."));if(!Number.isFinite(a)||a<q[0]||a>q[1]){let o=l=>w(l,e._lang,{maximumFractionDigits:2});return e._error=r("settings_value_out_of_range",e._lang).replace("{min}",o(q[0])).replace("{max}",o(q[1])),!1}t[i]={...t[i],quantity:a}}return e._consumesParts=t,!0}function di(e){return e._completeWhenEntity&&parseInt(e._completeWhenFor,10)>X[1]?r("settings_value_out_of_range",e._lang).replace("{min}","1").replace("{max}",w(X[1],e._lang)):null}function ci(e){let t={type:e._taskId?"maintenance_supporter/task/update":"maintenance_supporter/task/create",entry_id:e._entryId,name:e._name,task_type:e._type,schedule_type:e._scheduleType,warning_days:Number.isNaN(parseInt(e._warningDays,10))?e.defaultWarningDays:Math.max(0,parseInt(e._warningDays,10))},i=e._earliestCompletionDays.trim();if(t.earliest_completion_days=i===""?null:Math.max(0,parseInt(i,10)||0),e._taskId&&(t.task_id=e._taskId),e._scheduleType==="one_time")t.due_date=e._dueDate||null,t.interval_days=null;else if(Y.includes(e._scheduleType))t.schedule={..._i(e),...Ae(e)},t.interval_days=null,e._taskId&&(t.due_date=null);else{let o=O(e);e._taskId&&(t.due_date=o||null),o&&(t.schedule={kind:"one_time",due_date:o}),e._scheduleType!=="manual"&&e._intervalDays?(t.interval_days=parseInt(e._intervalDays,10),t.interval_unit=e._intervalUnit,t.interval_anchor=e._intervalAnchor,e._scheduleType==="time_based"&&(t.schedule={kind:"interval",...Ae(e)})):e._taskId&&(t.interval_days=null,t.interval_anchor="completion")}t.notes=e._notes||null,t.documentation_url=e._documentationUrl||null,t.custom_icon=e._customIcon||null,t.notify_icon=e._notifyIcon.trim()||null,t.notification_texts=Be(e._notifyTexts),t.priority=e._priority,t.labels=e._labels.split(",").map(o=>o.trim()).filter(Boolean);let n=tt(e);t.mirror_todo_entities=n.entities,t.mirror_todo_use_default=n.useDefault,t.enabled=e._enabled,(!e._taskId||e._lastPerformed!==e._loadedLastPerformed)&&(t.last_performed=e._lastPerformed||null),t.nfc_tag_id=e._nfcTagId||null,t.require_tag_scan=e._requireTagScan,t.allow_skip=e._allowSkip,t.ask_result=e._askResult,t.on_fail=St(e._askResult,{due:e._onFailDue,pause:e._onFailPause,pauseSelf:e._onFailPauseSelf});let a=parseInt(e._completeWhenFor,10);t.complete_when=e._completeWhenEntity&&e._completeWhenState.trim()?{entity_id:e._completeWhenEntity,to_state:e._completeWhenState.trim(),...e._completeWhenAnyTime?{any_time:!0}:{},...a>0?{for_minutes:a}:{}}:null,t.notify_enabled=e._notifyEnabled,t.reading_unit=e._readingUnit.trim()||null,t.readings=kt(e._readings);{let o={};for(let _ of e._phaseDefs){if(!_.name.trim())continue;let g={..._.carry,name:_.name.trim()},v=_.checklistText.split(`
`).map(m=>m.trim()).filter(Boolean);v.length&&(g.checklist=v);let h=[];if(_.partId){let m=parseFloat(_.partQty);h.push({part_id:_.partId,quantity:Number.isFinite(m)&&m>0?m:1})}for(let m of _.extraParts)h.push(m.entry_id?{part_id:m.part_id,quantity:m.quantity,entry_id:m.entry_id}:{part_id:m.part_id,quantity:m.quantity});h.length&&(g.consumes_parts=h),_.reqOverride&&(g.required_completion_fields=[..._.reqFields]),o[_.id]=g}let l=e._phaseSeq.filter(_=>_ in o);t.phases=Object.keys(o).length&&l.length?o:null,t.phase_sequence=t.phases?l:null}if((e.parts.length||e._foreignOwners.length)&&(t.consumes_parts=Object.values(e._consumesParts).map(o=>o.entry_id?{part_id:o.part_id,quantity:o.quantity,entry_id:o.entry_id}:{part_id:o.part_id,quantity:o.quantity})),(!e._taskId||e._responsibleUserId!==e._loadedResponsibleUserId)&&(t.responsible_user_id=e._responsibleUserId),t.assignee_pool=e._assigneePool,t.required_completion_fields=e._requiredCompletion,t.rotation_strategy=e._assigneePool.length>=2&&e._rotationStrategy?e._rotationStrategy:null,t.weekday_assignees=t.rotation_strategy?Q(e._weekdayAssignees,e._assigneePool):null,e._scheduleType==="sensor_based"&&e._triggerType==="compound"){let o=e._compoundConditions.map(ii).filter(l=>l!==null);if(o.length>0){let l={type:"compound",compound_logic:e._compoundLogic,conditions:o};e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),e._triggerDetailAttribute&&(l.detail_attribute=e._triggerDetailAttribute),t.trigger_config=l}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerType==="template"){let o=e._triggerTemplate.trim();if(o){let l={type:"template",value_template:o};e._holdUntilDone?l.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),t.trigger_config=l}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerEntityId){let o=e._triggerEntityIds.length>0?e._triggerEntityIds:[e._triggerEntityId],l={entity_id:o[0],entity_ids:o,type:e._triggerType};K(l,ae(e)),e._holdUntilDone&&Ie(e)?l.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),e._triggerDetailAttribute&&(l.detail_attribute=e._triggerDetailAttribute),Object.assign(l,Se(e,o)),t.trigger_config=l}else e._taskId&&(t.trigger_config=null);if(e.scheduleTimeEnabled&&$e.includes(e._scheduleType)){let o=e._scheduleTimeOn?e._scheduleTime.trim():"";t.schedule_time=/^([01]\d|2[0-3]):[0-5]\d$/.test(o)?o:null}if(e.checklistsEnabled){let o=e._checklistText.split(`
`).map(l=>l.trim()).filter(Boolean).slice(0,100);t.checklist=o.length?o:null}if(e.completionActionsEnabled||e._actionPresent){let o=e._actionService.trim();if(o&&/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(o)){let l={service:o},_=e._actionTargetEntity.trim();e._actionTargetStored&&_===e._actionTargetInitial?l.target=JSON.parse(JSON.stringify(e._actionTargetStored)):_&&(l.target={entity_id:_});let g=ln(e);Object.keys(g).length>0&&(l.data=g),e._actionSkipAuto&&(l.skip_auto=!0),t.on_complete_action=l}else t.on_complete_action=null}{let o={};e._qcNotes.trim()&&(o.notes=e._qcNotes.trim());let l=parseFloat(e._qcCost);isNaN(l)||(o.cost=l);let _=ye(e._qcDuration);_!==null&&(o.duration=_),e._qcFeedback&&(o.feedback=e._qcFeedback),t.quick_complete_defaults=e._quickOn?o:null}return t}function _i(e){let t=a=>{let o=parseInt(e._calOffset,10)||0;return o&&(a.offset=Math.max(-L,Math.min(o,L))),a},i=a=>((e._calMonths.length||e._hadCalMonths)&&(a.months=[...e._calMonths].sort((o,l)=>o-l)),t(a));if(e._scheduleType==="weekdays")return t({kind:"weekdays",weekdays:[...e._weekdays].sort((a,o)=>a-o)});if(e._scheduleType==="nth_weekday")return i({kind:"nth_weekday",nth:parseInt(e._nth,10),weekday:parseInt(e._nthWeekday,10)});if(e._scheduleType==="calendar")return t({kind:"calendar",entity_id:e._calendarEntity.trim()});let n={kind:"day_of_month",day:e._domLastDay?-1:parseInt(e._domDay,10)||1};return e._domBusiness&&(n.business=!0),i(n)}function Ae(e){let t={};if(e._seasonMonths.length&&(t.season_months=[...e._seasonMonths].sort((i,n)=>i-n)),e._endsMode==="count"){let i=parseInt(e._endsCount,10);i>=1&&(t.ends={count:i})}else e._endsMode==="until"&&e._endsUntil&&(t.ends={until:e._endsUntil});return t}function pi(e){if(e._scheduleType==="one_time")return e._dueDate?{kind:"one_time",due_date:e._dueDate}:null;if(e._scheduleType==="calendar"&&!e._calendarEntity.trim())return null;if(Y.includes(e._scheduleType))return{..._i(e),...Ae(e)};let t=parseInt(e._intervalDays,10);return O(e)?{kind:"one_time",due_date:O(e)}:e._scheduleType==="manual"||!t||t<=0?null:{kind:"interval",every:t,unit:e._intervalUnit,anchor:e._intervalAnchor,...Ae(e)}}function ln(e){if(e._actionDataJsonFallback.trim())try{let t=JSON.parse(e._actionDataJsonFallback);if(t&&typeof t=="object"&&!Array.isArray(t))return t}catch{}return{...e._actionData}}function ui(e,t){return{type:"maintenance_supporter/task/set_environmental_entity",entry_id:e._entryId,task_id:t,environmental_entity:e._environmentalEntity||null,environmental_attribute:e._environmentalAttribute||null}}function gi(e,t){let i=parseFloat(e._adaptiveAlpha),n=parseInt(e._adaptiveMin,10),a=parseInt(e._adaptiveMax,10);return{type:"maintenance_supporter/task/set_adaptive",entry_id:e._entryId,task_id:t,enabled:e._adaptiveEnabled,...i>=B[0]&&i<=B[1]?{ewa_alpha:i}:{},...!isNaN(n)&&n>=1?{min_interval_days:n}:{},...!isNaN(a)&&a>=1?{max_interval_days:a}:{},seasonal_enabled:e._adaptiveSeasonal,sensor_prediction_enabled:e._adaptivePrediction}}function hi(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return{error:r("action_test_bad_format",e._lang),showMs:5e3};let[i,n]=t.split(".");if(!e.hass?.services?.[i]?.[n])return{error:r("action_test_unknown_service",e._lang).replace("{service}",t),showMs:8e3};let a=e._actionTargetEntity.trim();if(a){let o=a.split(".")[0];if(o!==i&&!new Set(["homeassistant","scene","notify","persistent_notification"]).has(i))return{error:r("action_test_domain_mismatch",e._lang).replace("{service}",t).replace("{domain}",i).replace("{entity}",a).replace("{entity_domain}",o).replace("{suggestion}",`${o}.${n}`),showMs:8e3};if(!e.hass.states?.[a])return{error:r("action_test_entity_missing",e._lang).replace("{entity}",a),showMs:8e3}}return{error:null,showMs:5e3}}function mi(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return null;let[i,n]=t.split("."),a=e.hass?.services?.[i]?.[n]?.fields;return!a||Object.keys(a).length===0?null:Object.entries(a).map(([o,l])=>({name:o,required:!!l.required,selector:l.selector||{text:{}}}))}function dn(e){let t=e._actionTargetStored;return t?Object.entries(t).some(([i,n])=>i==="entity_id"?Array.isArray(n)&&n.length>1:Array.isArray(n)?n.length>0:!!n):!1}function cn(e){let t=e._actionTargetStored||{},i=a=>(Array.isArray(a)?a:[a]).filter(o=>typeof o=="string"&&!!o),n=e.hass;return[...i(t.entity_id).map(a=>R(e.hass,a)),...i(t.device_id).map(a=>n.devices?.[a]?.name_by_user||n.devices?.[a]?.name||a),...i(t.area_id).map(a=>n.areas?.[a]?.name||a),...i(t.floor_id).map(a=>n.floors?.[a]?.name||a),...i(t.label_id)].join(", ")}function yi(e,t){if(!e.completionActionsEnabled&&!e._actionPresent)return u;let i=mi(e);return s`
    ${I({cls:"ca-section",header:r("on_complete_action_title",t)},s`
      <p class="field-help">${r("on_complete_action_desc",t)}</p>
      <ha-service-picker
        .hass=${e.hass}
        .value=${e._actionService}
        @value-changed=${n=>{e._actionService=n.detail.value||"";let a=mi(e);if(a){let o=new Set(a.map(l=>l.name));e._actionData=Object.fromEntries(Object.entries(e._actionData).filter(([l])=>o.has(l)))}}}
      ></ha-service-picker>
      <ha-form
        .hass=${e.hass}
        .schema=${[{name:"target_entity",selector:{entity:{}}}]}
        .data=${{target_entity:e._actionTargetEntity}}
        .computeLabel=${()=>r("on_complete_action_target",t)}
        @value-changed=${n=>{let a=n.detail.value;e._actionTargetEntity=a.target_entity||""}}
      ></ha-form>
      ${dn(e)&&e._actionTargetEntity.trim()===e._actionTargetInitial?s`<p class="field-help ca-target-more">${r("on_complete_action_target_more",t).replace("{targets}",cn(e))}</p>`:u}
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
        ${e._actionTestResult==="ok"?s`<span class="ca-test-ok">${r("on_complete_action_test_success",t)}</span>`:u}
        ${e._actionTestResult==="error"?s`<div class="ca-test-error-block">
              <span class="ca-test-error">${r("on_complete_action_test_failed",t)}</span>
              ${e._actionTestError?s`<div class="ca-test-error-detail">${e._actionTestError}</div>`:u}
            </div>`:u}
      </div>
    `)}

  `}var Re=["sensor","binary_sensor","number","input_number","input_boolean","counter","switch","climate","vacuum","cover","fan","light","water_heater","humidifier","media_player","weather","air_quality","valve","lawn_mower","lock","plant","input_select","select","input_datetime","date","datetime","timer","update"],vi=["sensor"];var H=class extends le{constructor(){super(...arguments);this.label="";this.values=[];this.lang="en";this.max=8;this._chips=[];this._draft="";this._reported="[]";this._onInput=i=>{i.stopPropagation(),!this._full&&(this._draft=i.target.value??"",this._report())};this._onKeydown=i=>{if(i.key==="Enter"){if(!this._draft.trim())return;i.preventDefault(),this._commitDraft()}else i.key==="Backspace"&&this._draft===""&&this._chips.length&&(i.preventDefault(),this._chips=this._chips.slice(0,-1),this._report())}}willUpdate(i){if(!i.has("values"))return;let n=S(this.values);JSON.stringify(n)!==this._reported&&(this._chips=n,this._draft="",this._reported=JSON.stringify(n))}_report(){let i=S([...this._chips,this._draft]),n=JSON.stringify(i);n!==this._reported&&(this._reported=n,this.dispatchEvent(new CustomEvent("states-changed",{detail:{value:i},bubbles:!0,composed:!0})))}get _full(){return this._chips.length>=this.max}_commitDraft(){if(this._full||!this._draft.trim()){this._draft="";return}this._chips=S([...this._chips,this._draft]),this._draft="",this._report()}_remove(i){this._chips=this._chips.filter((n,a)=>a!==i),this._report(),this.updateComplete.then(()=>this.focus())}focus(){this.shadowRoot?.querySelector("ms-textfield")?.shadowRoot?.querySelector("input, ha-input")?.focus()}render(){let i=this._full,n=r("remove",this.lang);return s`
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
            ${this._chips.map((a,o)=>s`
              <span class="chip" role="listitem">
                <span class="chip-text">${a}</span>
                <button type="button" class="chip-x" aria-label="${n}: ${a}" title="${n}: ${a}"
                  @click=${()=>this._remove(o)}>✕</button>
              </span>`)}
          </div>`:u}
    `}};H.styles=N`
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
  `,d([E()],H.prototype,"label",2),d([E({attribute:!1})],H.prototype,"values",2),d([E()],H.prototype,"lang",2),d([E({type:Number})],H.prototype,"max",2),d([p()],H.prototype,"_chips",2),d([p()],H.prototype,"_draft",2);customElements.get("ms-state-chips")||customElements.define("ms-state-chips",H);function A(e,t,i){return s`<section class="form-section ${e}">
    <h3 class="section-title">${t}</h3>
    ${i}
  </section>`}function fi(e,t){return e._entityPickerFallback||!t.entityId?s`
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
  `}function J(e,t){return e._entityPickerFallback||!t.entityId?s`
      <ms-state-chips
        class="state-chips"
        .label=${t.label}
        .lang=${e._lang}
        .values=${k(t.value)}
        @states-changed=${i=>t.onInput(G(i.detail.value))}
      ></ms-state-chips>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:k(t.value)}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput(G(S(i.detail.value.s).slice(0,8)))}
    ></ha-form>
  `}function Fe(e,t){let i=e._lang;return e._entityPickerFallback||!t.entityId?s`
      <ms-textfield
        label="${r("runtime_on_states",i)}"
        placeholder="on"
        .value=${t.value}
        @input=${n=>t.onInput(n.target.value)}
      ></ms-textfield>
    `:s`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:(t.value||"").split(",").map(n=>n.trim()).filter(Boolean)}}
      .computeLabel=${()=>r("runtime_on_states",i)}
      @value-changed=${n=>t.onInput((n.detail.value.s||[]).join(", "))}
    ></ha-form>
  `}function se(e,t){let i=e._lang;return t.available.length>0?s`
      <div class="select-row">
        ${$()?u:s`<label>${t.label}</label>`}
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
  `}function Oe(e,t,i,n){return s`
    <div class="select-row idle-mode">
      ${$()?u:s`<label>${r("idle_mode",e)}</label>`}
      ${b({label:r("idle_mode",e),value:i,onChange:a=>n({idleMode:a.target.value==="unavailable"?"unavailable":"no_change"})},s`
        <option value="no_change" ?selected=${i==="no_change"}>${r("idle_mode_no_change",e)}</option>
        <option value="unavailable" ?selected=${i==="unavailable"}>${r("idle_mode_unavailable",e)}</option>
      `)}
    </div>
    <ms-textfield class="idle-days" label="${r("idle_days",e)}" type="number" step="1"
      min=${qe[0]} max=${qe[1]} .value=${t}
      @input=${a=>n({idleDays:a.target.value})}></ms-textfield>
    <div class="field-help">${r(i==="unavailable"?"idle_help_unavailable":"idle_help_no_change",e)}</div>
  `}function He(e){let t=e._lang;return s`
    <div class="select-row">
      ${$()?u:s`<label>${r("interval_unit",t)}</label>`}
      ${b({label:r("interval_unit",t),value:e._intervalUnit,onChange:i=>e._intervalUnit=i.target.value},s`
        ${["days","weeks","months","years"].map(i=>s`<option value=${i} ?selected=${i===e._intervalUnit}>${r("unit_"+i,t)}</option>`)}
      `)}
    </div>`}function bi(e){let t=e._lang;return s`
    <div class="select-row">
      ${$()?u:s`<label>${r("compound_logic",t)}</label>`}
      ${b({label:r("compound_logic",t),value:e._compoundLogic,onChange:i=>e._compoundLogic=i.target.value},s`
        <option value="AND" ?selected=${e._compoundLogic==="AND"}>${r("compound_logic_and",t)}</option>
        <option value="OR" ?selected=${e._compoundLogic==="OR"}>${r("compound_logic_or",t)}</option>
      `)}
    </div>
    <div class="field-help">${r("compound_help",t)}</div>
    ${e._compoundConditions.length===0?s`<div class="field-help">${r("compound_no_conditions",t)}</div>`:e._compoundConditions.map((i,n)=>_n(e,i,n))}
    <button type="button" class="secondary-btn" @click=${()=>e._addCondition()}>
      + ${r("compound_add_condition",t)}
    </button>
  `}function _n(e,t,i){let n=e._lang,a=i+1;return s`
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
          @input=${o=>e._patchCondition(i,{entityIds:o.target.value})}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"condition_entities",selector:{entity:{multiple:!0,domain:Re}}}]}
        .data=${{condition_entities:t.entityIds.split(",").map(o=>o.trim()).filter(Boolean)}}
        .computeLabel=${()=>r("entity_id",n)}
        @value-changed=${o=>{let l=(o.detail.value.condition_entities||[]).filter(Boolean);e._patchCondition(i,{entityIds:l.join(", ")})}}
      ></ha-form>`}
      ${pn(e,t,i)}
      <div class="select-row">
        ${$()?u:s`<label>${r("trigger_type",n)}</label>`}
        ${b({label:r("trigger_type",n),value:t.type,onChange:o=>e._patchCondition(i,{type:o.target.value})},s`
          ${Bt.map(o=>s`<option value=${o} ?selected=${o===t.type}>${j(o,n)}</option>`)}
        `)}
      </div>
      ${un(e,t,i)}
    </div>
  `}function pn(e,t,i){let n=t.entityIds.split(",")[0]?.trim()||"",a=n?e._conditionAttrOptions[n]:void 0;return se(e,{label:r("attribute_optional",e._lang),value:t.attribute,suggested:a?.suggested??[],available:a?.available??[],onSelect:o=>e._patchCondition(i,{attribute:o})})}function un(e,t,i){let n=e._lang;if(t.type==="threshold")return s`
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
      ${J(e,{label:r("from_state_optional",n),value:t.fromState,entityId:a,onInput:o=>e._patchCondition(i,{fromState:o})})}
      ${J(e,{label:r("to_state_optional",n),value:t.toState,entityId:a,onInput:o=>e._patchCondition(i,{toState:o})})}
      <ms-textfield label="${r("target_changes",n)}" type="number" .value=${t.targetChanges}
        @input=${o=>e._patchCondition(i,{targetChanges:o.target.value})}></ms-textfield>
      <ms-textfield label="${r("for_minutes",n)}" type="number" .value=${t.forMinutes}
        @input=${o=>e._patchCondition(i,{forMinutes:o.target.value})}></ms-textfield>
    `}if(t.type==="runtime"){let a=t.entityIds.split(",")[0]?.trim()||"";return s`
      <ms-textfield label="${r("runtime_hours",n)}" type="number" .value=${t.runtimeHours}
        @input=${o=>e._patchCondition(i,{runtimeHours:o.target.value})}></ms-textfield>
      ${Fe(e,{value:t.onStates,entityId:a,onInput:o=>e._patchCondition(i,{onStates:o})})}
    `}return t.type==="due_date"?s`
      <ms-textfield label="${r("days_before",n)}" type="number" step="1"
        min=${W[0]} max=${W[1]} .value=${t.daysBefore}
        @input=${a=>e._patchCondition(i,{daysBefore:a.target.value})}></ms-textfield>
    `:t.type==="idle"?Oe(n,t.idleDays,t.idleMode,a=>e._patchCondition(i,a)):u}var gn="{{ states('sensor.filter_hours') | float(0) > 500 }}";function mn(e){let t=Array.isArray(e)?e.filter(i=>i!=null&&i!=="").join(", "):e!==null&&typeof e=="object"||e==null?"":String(e);return pe(t)}function xi(e){return e._triggerType==="template"?[]:e._triggerType==="compound"?e._compoundConditions.flatMap(t=>t.entityIds.split(",").map(i=>i.trim()).filter(Boolean)):(e._triggerEntityIds.length?e._triggerEntityIds:[e._triggerEntityId]).filter(Boolean)}function Ti(e){if(!e._open||e._betaStep!=="form"||e._ruleSel!=="trigger"||e._scheduleType!=="sensor_based")return[];let t=[];if(e._triggerType==="compound")for(let i of e._compoundConditions){let n=i.entityIds.split(",")[0]?.trim()||"";n&&t.push(n)}return t.push(...xi(e)),(e.environmentalFeature||e._environmentalInitial)&&e._environmentalEntity&&t.push(e._environmentalEntity),t}function Ei(e,t){return e._scheduleType!=="sensor_based"?u:A("trigger-section",r("task_section_trigger",t),s`
        ${hn(e)}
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
            .schema=${[{name:"environmental_entity",selector:{entity:{domain:vi}}}]}
            .data=${{environmental_entity:e._environmentalEntity}}
            .computeLabel=${()=>r("environmental_entity_optional",t)}
            .computeHelper=${()=>r("environmental_entity_helper",t)}
            @value-changed=${i=>{e._environmentalEntity=(i.detail.value.environmental_entity||"").trim()}}
          ></ha-form>`}
          ${e._environmentalEntity?Tn(e,t):u}
        `:u}
  `)}function hn(e){if(e._scheduleType!=="sensor_based")return u;let t=e._lang,i=e._triggerType==="compound",n=e._triggerType==="template",a=!!e.hass?.user?.is_admin,o=Lt.filter(l=>l!=="template"||a||n);return s`
    <div class="select-row">
      ${$()?u:s`<label>${r("trigger_type",t)}</label>`}
      ${b({label:r("trigger_type",t),value:e._triggerType,onChange:l=>{e._triggerType=l.target.value,e._dropSeededInterval(),e._seedUpdateRule()}},s`
        ${o.map(l=>s`<option value=${l} ?selected=${l===e._triggerType}>${j(l,t)}</option>`)}
      `)}
    </div>
    ${i?bi(e):n?yn(e,t,a):s`
      ${e._entityPickerFallback?s`
        <ms-textfield
          label="${r("entity_id",t)} (${r("comma_separated",t)})"
          .value=${e._triggerEntityIds.length>0?e._triggerEntityIds.join(", "):e._triggerEntityId}
          @input=${l=>{let g=l.target.value.split(",").map(v=>v.trim()).filter(Boolean);e._triggerEntityId=g[0]||"",e._triggerEntityIds=g,e._seedUpdateRule(),g[0]&&e._fetchEntityAttributes(g[0])}}
        ></ms-textfield>
      `:s`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"trigger_entities",selector:{entity:{multiple:!0,domain:Re}}}]}
        .data=${{trigger_entities:e._triggerEntityIds.length>0?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[]}}
        .computeLabel=${()=>r("entity_id",t)}
        @value-changed=${l=>{let _=(l.detail.value.trigger_entities||[]).filter(Boolean);e._triggerEntityId=_[0]||"",e._triggerEntityIds=_,e._seedUpdateRule(),_[0]?e._fetchEntityAttributes(_[0]):e._fetchEntityAttributes("")}}
      ></ha-form>`}
      ${e._triggerEntityIds.length>1?s`
        <div class="select-row">
          ${$()?u:s`<label>${r("entity_logic",t)}</label>`}
          ${b({label:r("entity_logic",t),value:e._triggerEntityLogic,onChange:l=>e._triggerEntityLogic=l.target.value},s`
            <option value="any" ?selected=${e._triggerEntityLogic==="any"}>${r("entity_logic_any",t)}</option>
            <option value="all" ?selected=${e._triggerEntityLogic==="all"}>${r("entity_logic_all",t)}</option>
          `)}
        </div>
      `:u}
      ${se(e,{label:r("attribute_optional",t),value:e._triggerAttribute,suggested:e._suggestedAttributes,available:e._availableAttributes,onSelect:l=>e._triggerAttribute=l})}
      ${vn(e)}
      ${fn(e)}
    `}
    ${xn(e,t)}
    ${Ie(e)?$n(e,t):s`
      ${f({checked:e._autoCompleteOnRecovery,onChange:l=>e._autoCompleteOnRecovery=l.target.checked},s`${r("auto_complete_on_recovery",t)}`)}
      <div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>
    `}
    <ms-textfield
      label="${r("safety_interval",t)}"
      type="number"
      .value=${e._intervalDays}
      @input=${l=>e._intervalDays=l.target.value}
    ></ms-textfield>
    ${e._intervalDays?He(e):u}
    ${e._intervalDays?s`
          <div class="select-row">
            ${$()?u:s`<label>${r("trigger_combinator",t)}</label>`}
            ${b({label:r("trigger_combinator",t),value:e._triggerCombinator,onChange:l=>e._triggerCombinator=l.target.value},s`
              <option value="any" ?selected=${e._triggerCombinator==="any"}>${r("trigger_combinator_any",t)}</option>
              <option value="all" ?selected=${e._triggerCombinator==="all"}>${r("trigger_combinator_all",t)}</option>
            `)}
          </div>
        `:u}
  `}function yn(e,t,i){return s`
    <ms-textfield
      class="template-field"
      multiline
      rows="4"
      label=${r("trigger_type_template",t)}
      .value=${e._triggerTemplate}
      ?disabled=${!i}
      @input=${n=>{e._triggerTemplate=n.target.value,e._templateError=""}}
    ></ms-textfield>
    ${e._templateError?s`<div class="template-error" role="alert">${e._templateError}</div>`:u}
    ${i?s`<div class="field-help template-help">${r("trigger_template_help",t)} <code>${gn}</code></div>`:s`<div class="field-help template-admin-only">${r("trigger_template_admin_only",t)}</div>`}
  `}function vn(e){let t=e._lang;return e._triggerType==="threshold"?s`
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
        min=${de[0]}
        max=${de[1]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${$i(e,t)}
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
                  </div>`:u}
            </div>
          `:u}
    `:e._triggerType==="state_change"?s`
      ${J(e,{label:r("from_state_optional",t),value:e._triggerFromState,entityId:e._triggerEntityId,onInput:i=>e._triggerFromState=i})}
      <div class="field-help">${r("state_value_help",t)}</div>
      ${J(e,{label:r("to_state_optional",t),value:e._triggerToState,entityId:e._triggerEntityId,onInput:i=>e._triggerToState=i})}
      <div class="field-help">${r("state_several_help",t)}</div>
      ${bn(e,t)}
      <ms-textfield
        label="${r("target_changes",t)}"
        type="number"
        min=${lt[0]}
        .value=${e._triggerTargetChanges}
        @input=${i=>e._triggerTargetChanges=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("target_changes_help",t)}</div>
      ${(e._triggerTargetChanges||"1")==="1"&&(e._triggerFromState||e._triggerToState)?s`<div class="field-help">${r("state_latch_help",t)}</div>`:u}
      <ms-textfield
        label="${r("for_at_least_minutes",t)}"
        type="number"
        min=${de[0]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${$i(e,t)}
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
      ${Fe(e,{value:e._triggerOnStates,entityId:e._triggerEntityId,onInput:i=>e._triggerOnStates=i})}
      <div class="field-help">${r("runtime_on_states_help",t)}</div>
    `:e._triggerType==="idle"?Oe(t,e._triggerIdleDays,e._triggerIdleMode,i=>{i.idleDays!==void 0&&(e._triggerIdleDays=i.idleDays),i.idleMode!==void 0&&(e._triggerIdleMode=i.idleMode)}):e._triggerType==="due_date"?s`
      <ms-textfield
        label="${r("days_before",t)}"
        type="number"
        step="1"
        min=${W[0]}
        max=${W[1]}
        .value=${e._triggerDaysBefore}
        @input=${i=>e._triggerDaysBefore=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("days_before_help",t)}</div>
    `:u}function fn(e){if(e._triggerType==="compound")return u;let t=e._triggerType==="threshold"&&Ze(e)?s`<div class="trigger-live-hint warn">${r("trigger_hint_overlap",e._lang)}</div>`:u,i=e._triggerEntityId||e._triggerEntityIds[0];if(!i||!e.hass?.states)return t;let n=e.hass.states[i];if(!n)return t;let a=e._lang,o=n.attributes?.unit_of_measurement,l=e._triggerAttribute?n.attributes?.[e._triggerAttribute]:n.state,_=typeof l=="number"?l:parseFloat(String(l)),g=l!=="unknown"&&l!=="unavailable"&&l!=null&&!isNaN(_),v=y=>w(y,a,{maximumFractionDigits:1}),h=y=>ue(v(y),typeof o=="string"?o:"",a),m=[];if(e._triggerType==="threshold"){let y=parseFloat(e._triggerAbove),x=parseFloat(e._triggerBelow),P=parseFloat(e._triggerEquals),F=parseFloat(e._triggerNotEquals);if([y,x,P,F].every(U=>isNaN(U)))return u;g&&m.push(r("trigger_hint_now",a).replace("{value}",h(_))),isNaN(y)||m.push(r("trigger_hint_above",a).replace("{target}",h(y))),isNaN(x)||m.push(r("trigger_hint_below",a).replace("{target}",h(x))),isNaN(P)||m.push(r("trigger_hint_equals",a).replace("{target}",h(P))),isNaN(F)||m.push(r("trigger_hint_not_equals",a).replace("{target}",h(F)))}else if(e._triggerType==="counter"){let y=parseFloat(e._triggerTargetValue);if(isNaN(y))return u;e._triggerDeltaMode?e._taskId?m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",h(y))):g?m.push(r("trigger_hint_counter_delta",a).replace("{value}",h(_)).replace("{due}",h(_+y)).replace("{target}",h(y))):m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",h(y))):(g&&m.push(r("trigger_hint_now",a).replace("{value}",h(_))),m.push(r("trigger_hint_counter_abs",a).replace("{target}",h(y))))}else if(e._triggerType==="runtime"){let y=parseFloat(e._triggerRuntimeHours);if(isNaN(y))return u;m.push(r("trigger_hint_runtime",a).replace("{hours}",v(y))),m.push(r("trigger_hint_state_now",a).replace("{value}",z(e.hass,i,String(n.state))))}else if(e._triggerType==="state_change"){let y=e._triggerAttribute||null,x=U=>z(e.hass,i,U,y),P=parseInt(e._triggerTargetChanges,10)||1,F=Z(k(e._triggerToState).map(x),a);m.push((F?r("trigger_hint_state_change_to",a).replace("{state}",F):r("trigger_hint_state_change",a)).replace("{count}",String(P))),l!=null&&m.push(r("trigger_hint_state_now",a).replace("{value}",x(String(l))))}else if(e._triggerType==="due_date"){let y=parseInt(e._triggerDaysBefore,10)||0;m.push(y===0?r("trigger_hint_due_date_same_day",a):ct("trigger_hint_due_date","trigger_hint_due_date_one",y,a,"days"));let x=l==null?"":String(l);x&&!isNaN(Date.parse(x))&&m.push(r("trigger_hint_due_date_now",a).replace("{date}",D(x,a)))}return m.length?s`<div class="trigger-live-hint">${m.join(" ")}</div>${t}`:t}function bn(e,t){let i=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[],n=Xt(e.hass?.states,{entityIds:i,from:e._triggerFromState,to:e._triggerToState,changes:e._triggerTargetChanges},e._taskId?e._openedRule:null);if(!n)return u;let a=parseInt(e._triggerForMinutes,10)>0,o=r(a?"state_rule_starts_due_hold":"state_rule_starts_due",t).replace("{name}",R(e.hass,n)).replace("{state}",z(e.hass,n,e.hass?.states?.[n]?.state??""));return s`<div class="trigger-live-hint starts-due" role="status">${o}</div>`}function $i(e,t){let i=parseInt(e._triggerForMinutes,10);return!Number.isFinite(i)||i<120?u:s`<div class="field-help hold-readable">= ${_e(i,t)}</div>`}function $n(e,t){let i=e._holdUntilDone?"hold":e._autoCompleteOnRecovery?"done":"ok",n={ok:"trigger_end_ok",done:"trigger_end_done",hold:"trigger_end_hold"},a=_=>{e._autoCompleteOnRecovery=_==="done",e._holdUntilDone=_==="hold"},o=si(e),l=r(o?"trigger_end":e._triggerType==="due_date"?"trigger_end_date":e._triggerType==="template"?"trigger_end_template":"trigger_end_value",t);return s`
    <div class="trigger-end" role="radiogroup" aria-label=${l}>
      <div class="field-label">${l}</div>
      ${Object.keys(n).map(_=>s`
        <label class="trigger-end-option">
          <input type="radio" name="trigger-end" value=${_} .checked=${i===_} @change=${()=>a(_)} />
          ${r(n[_],t)}
        </label>
      `)}
      ${i==="done"?s`<div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>`:u}
      ${i==="hold"?s`<div class="field-help">${r(o?"trigger_end_hold_help":"trigger_end_hold_help_level",t)}</div>`:u}
    </div>
  `}function xn(e,t){let i=xi(e);if(!i.length)return u;let n=e.hass?.states??{},a=new Map;for(let g of i)for(let v of e._conditionAttrOptions[g]?.available??[])a.has(v.name)||a.set(v.name,mn(n[g]?.attributes?.[v.name]));let o=e._triggerDetailAttribute;o&&!a.has(o)&&a.set(o,"");let l=r("trigger_detail_attribute",t),_=a.size?s`
      <div class="select-row">
        ${$()?u:s`<label>${l}</label>`}
        ${b({label:l,cls:"detail-attribute-select",value:o,onChange:g=>e._triggerDetailAttribute=g.target.value},s`
          <option value="" ?selected=${!o}>${r("trigger_detail_none",t)}</option>
          ${[...a.entries()].sort(([g],[v])=>g.localeCompare(v)).map(([g,v])=>s`<option value=${g} ?selected=${g===o}>${v?`${g}: ${v}`:g}</option>`)}
        `)}
      </div>`:s`
      <ms-textfield class="detail-attribute-input" label=${l} .value=${o}
        @input=${g=>e._triggerDetailAttribute=g.target.value.trim()}></ms-textfield>`;return s`${_}<div class="field-help">${r("trigger_detail_attribute_help",t)}</div>`}function Tn(e,t){let i=e._conditionAttrOptions[e._environmentalEntity];return se(e,{label:r("environmental_attribute_optional",t),value:e._environmentalAttribute,suggested:i?.suggested??[],available:i?.available??[],onSelect:n=>e._environmentalAttribute=n})}var En=["weekdays","nth_weekday","day_of_month","calendar"],kn=["time_based",...En,"one_time"],wn=["threshold","counter","state_change","runtime","due_date","idle","template","compound"],In={time_based:"mdi:calendar-sync",weekdays:"mdi:calendar-week",nth_weekday:"mdi:calendar-today",day_of_month:"mdi:calendar-month",calendar:"mdi:calendar-star",one_time:"mdi:calendar-check",manual:"mdi:gesture-tap",sensor_based:"mdi:calendar-sync"},nt={threshold:"mdi:gauge",counter:"mdi:counter",state_change:"mdi:state-machine",runtime:"mdi:timer-outline",due_date:"mdi:calendar-alert",idle:"mdi:sleep",template:"mdi:code-braces",compound:"mdi:set-center"};function wi(e){return In[e]??"mdi:calendar"}var Sn={days:"day",weeks:"week",months:"month",years:"year"};function Cn(e,t,i){return V(e,Sn[t]??"day",i)}function T(e,t){return Object.entries(t).reduce((i,[n,a])=>i.split(`{${n}}`).join(a),e)}function An(e,t){let i=t,n={offset:parseInt(e.calOffset??"0",10)||0,months:e.calMonths},a=()=>{let o=parseInt(e.intervalDays,10);return Number.isFinite(o)&&o>0?Cn(o,e.intervalUnit,i):null};switch(e.scheduleType){case"time_based":{let o=a();return o?T(r("beta_rules_every",i),{interval:o}):r("beta_rules_manual",i)}case"one_time":return e.dueDate?T(r("beta_rules_once_on",i),{date:D(e.dueDate,i)}):r("beta_rules_no_date",i);case"manual":return r("beta_rules_manual",i);case"weekdays":{let o=[...e.weekdays].sort((l,_)=>l-_).map(l=>M(l,i,"short"));return`${r("recurrence_on_days",i)}: ${o.length?o.join(", "):"\u2014"}${ee(n,i,!1)}`}case"nth_weekday":{let o=e.nth==="-1"?r("ord_last",i):r(`ord_${e.nth}`,i);return`${r("nth_weekday",i)}: ${o} ${M(parseInt(e.nthWeekday,10)||0,i,"long")}${ee(n,i)}`}case"day_of_month":{let o=e.domLastDay?r(e.domBusiness?"last_business_day_month":"recurrence_last_day",i):e.domDay;return`${r("day_of_month",i)}: ${o}${ee(n,i)}`}case"calendar":return`${r("calendar_entity_label",i)}: ${e.calendarEntity||"\u2014"}${ee(n,i,!1)}`;case"sensor_based":{let o=a();return!o&&e.dueDate?T(r("beta_rules_once_on",i),{date:D(e.dueDate,i)}):o?T(r(e.triggerCombinator==="all"?"beta_rules_safety_all":"beta_rules_safety_any",i),{interval:o}):r("beta_rules_sensor_only",i)}default:return r(e.scheduleType,i)}}function Rn(e,t){let i=[];e.scheduleType==="time_based"&&parseInt(e.intervalDays,10)>0&&i.push(r(e.intervalAnchor==="planned"?"anchor_planned":"anchor_completion",t));let n=parseInt(e.warningDays,10);return e.scheduleType!=="manual"&&Number.isFinite(n)&&n>0&&i.push(T(r("beta_rules_due_soon",t),{interval:V(n,"day",t)})),i}function Fn(e,t,i){let n=t;if(e.trigger.type==="compound"){let l=e.compoundLogic==="OR"?"beta_rules_any_of":"beta_rules_all_of";return T(r(l,n),{n:w(e.compoundCount,n)})}if(e.trigger.type==="template")return e.trigger.template.trim()?ki(We(e.trigger),null,n):r("beta_rules_template_missing",n);if(!e.triggerEntityIds.length)return r("beta_rules_pick_entity",n);let a=We(e.trigger),o=e.triggerEntityIds[0];return ki(a,e.triggerUnit,n,i?l=>i(o,l,a.attribute):void 0)}function ki(e,t,i,n=a=>a){let a=i,o=v=>ue(w(v,a),t,a),l=[],_=e.type||"threshold";switch(_){case"threshold":e.trigger_above!=null&&l.push(T(r("beta_rules_above",a),{value:o(e.trigger_above)})),e.trigger_below!=null&&l.push(T(r("beta_rules_below",a),{value:o(e.trigger_below)})),e.trigger_equals!=null&&l.push(`= ${typeof e.trigger_equals=="number"?o(e.trigger_equals):e.trigger_equals}`),e.trigger_not_equals!=null&&l.push(`\u2260 ${typeof e.trigger_not_equals=="number"?o(e.trigger_not_equals):e.trigger_not_equals}`),l.length||l.push(r("threshold",a));break;case"counter":l.push(T(r(e.trigger_delta_mode?"beta_rules_counter_delta":"beta_rules_counter_reaches",a),{value:e.trigger_target_value!=null?o(e.trigger_target_value):"\u2014"}));break;case"state_change":{let v=S(e.trigger_from_state).map(n),h=S(e.trigger_to_state).map(n);v.length&&l.push(T(r("beta_rules_changes_from",a),{state:Z(v,a)})),h.length&&l.push(T(r("beta_rules_changes_to",a),{state:Z(h,a)})),!v.length&&!h.length&&l.push(r("beta_rules_changes",a)),e.trigger_target_changes&&e.trigger_target_changes>1&&l.push(T(r("beta_rules_times",a),{n:w(e.trigger_target_changes,a)}));break}case"runtime":l.push(T(r("beta_rules_runs_for",a),{duration:e.trigger_runtime_hours!=null?V(e.trigger_runtime_hours,"hour",a):"\u2014"}));break;case"due_date":l.push(e.trigger_days_before&&e.trigger_days_before>0?T(r("beta_rules_date_before",a),{interval:V(e.trigger_days_before,"day",a)}):r("beta_rules_date_on",a));break;case"idle":l.push(T(r(e.trigger_idle_mode==="unavailable"?"beta_rules_idle_unavailable":"beta_rules_idle_no_change",a),{interval:V(e.trigger_idle_days??7,"day",a)}));break;case"template":l.push(`${r("trigger_type_template",a)}: ${pe((e.value_template??"").replace(/\s+/g," ").trim(),60)}`);break}(_==="threshold"||_==="state_change")&&e.trigger_for_minutes&&e.trigger_for_minutes>0&&l.push(T(r("beta_rules_for",a),{duration:_e(e.trigger_for_minutes,a)}));let g=l.join(" \xB7 ");return e.attribute?`${g} (${e.attribute})`:g}function On(e,t){let i=t.lang,n=[],a;if(e.completeWhenEntity&&e.completeWhenState.trim()){let l=t.entityName(e.completeWhenEntity);n.push(l);let _=e.completeWhenState.trim();a=T(r("complete_when_badge",i),{entity:l,state:t.stateWords?.(e.completeWhenEntity,_)??_});let g=parseInt(e.completeWhenFor,10);Number.isFinite(g)&&g>0&&(a+=` \xB7 ${T(r("complete_when_badge_for",i),{minutes:w(g,i)})}`),e.completeWhenAnyTime&&(a+=` \xB7 ${r("complete_when_badge_any_time",i)}`)}else e.completesOnRecovery&&e.scheduleType==="sensor_based"?a=r("auto_complete_on_recovery",i):a=r("beta_rules_by_hand",i);let o=[];return e.quickOn&&o.push(r("quick_complete_label",i)),e.requiredCount>0&&o.push(`${r("require_on_completion",i)}: ${w(e.requiredCount,i)}`),e.checklistCount>0&&o.push(`${r("checklist",i)}: ${w(e.checklistCount,i)}`),e.partsCount>0&&o.push(`${r("consumes_parts_label",i)}: ${w(e.partsCount,i)}`),e.requireTagScan&&o.push(r("require_tag_scan",i)),e.askResult&&o.push(r("ask_result_label",i)),e.allowSkip||o.push(r("disallow_skip",i)),{text:a,chips:n,badges:o}}function Ii(e,t){let i=t.lang,n=[];n.push({id:"task",icon:"mdi:clipboard-text-outline",text:e.name.trim()||r("beta_rules_name_missing",i),chips:[],badges:[e.typeLabel,...e.enabled?[]:[r("disabled",i)]],removable:!1});let a=e.scheduleType==="sensor_based";if(n.push({id:"schedule",icon:wi(a&&e.dueDate&&!(parseInt(e.intervalDays,10)>0)?"one_time":e.scheduleType),text:An(e,i),chips:[],badges:Rn(e,i),removable:a?parseInt(e.intervalDays,10)>0||!!e.dueDate:e.scheduleType!=="manual"}),a){let g=e.trigger.type==="compound",v=e.trigger.type==="template",h=g?e.compoundEntityIds:v?[]:e.triggerEntityIds;n.push({id:"trigger",icon:nt[e.trigger.type]??"mdi:gauge",text:Fn(e,i,t.stateWords),chips:[...new Set(h)].map(m=>t.entityName(m)),badges:!g&&!v&&e.triggerEntityIds.length>1?[r(e.entityLogic==="all"?"entity_logic_all":"entity_logic_any",i)]:[],removable:!0})}let o=On(e,t);n.push({id:"completion",icon:"mdi:check-circle-outline",text:o.text,chips:o.chips,badges:o.badges,removable:!1});let l=e.pool.length>=2&&e.rotation?[r(`rotation_${e.rotation}`,i)]:[],_;return e.responsibleUserId?_=`${r("responsible_user",i)}: ${t.userName(e.responsibleUserId)}`:e.pool.length?_=`${r("task_shared_with",i)}: ${e.pool.map(g=>t.userName(g)).join(", ")}`:_=r("beta_rules_nobody",i),n.push({id:"people",icon:"mdi:account-multiple",text:_,chips:[],badges:l,removable:!1}),n.push({id:"notifications",icon:e.notifyEnabled?"mdi:bell-ring-outline":"mdi:bell-off-outline",text:e.notifyEnabled?r("beta_rules_reminders_on",i):r("no_notifications",i),chips:[],badges:e.notifyEnabled&&e.ownTexts?[r("notify_texts_badge",i)]:[],removable:!1}),n.push({id:"todo",icon:e.mirrorLists.length?"mdi:clipboard-list-outline":"mdi:clipboard-off-outline",text:e.mirrorLists.length?r("beta_rules_todo_on",i):r("beta_rules_todo_none",i),chips:e.mirrorLists.map(g=>t.entityName(g)),badges:[],removable:!1}),n}function Si(e){let t=e.scheduleType==="sensor_based",i=parseInt(e.intervalDays,10)>0,n=e.scheduleType==="time_based"||e.scheduleType==="manual"||e.scheduleType==="one_time"&&!!e.dueDate,a=[];for(let o of kn){if(o===e.scheduleType)continue;let l;if(t)if(o==="time_based"){if(i)continue;l="safety"}else{if(o==="one_time"&&e.dueDate)continue;l="replace"}else l=e.scheduleType==="manual"?"set":"replace";a.push({kind:"schedule",value:o,icon:wi(o),effect:l})}for(let o of wn){if(t&&o==="compound"||(o==="template"?t||!e.canTemplate:t&&e.triggerType==="template"))continue;let l;t?l="combine":l=n?"set":"replace",a.push({kind:"trigger",value:o,icon:nt[o],effect:l})}return a}var Hn=new Set(["binary_sensor","input_boolean","switch","fan","light","lock","cover","valve","siren"]),Pn=new Set(["switch","fan","light","valve","input_boolean"]),qn=new Set(["running","power","plug","heat","cold","moving","vibration"]),Nn=new Set(["door","opening","window","garage_door","lock","running","moving","vibration","occupancy","presence"]),Dn=new Set(["total","total_increasing"]),Mn=new Set(["select","input_select","vacuum","lawn_mower","climate","water_heater","media_player","alarm_control_panel","event"]);function rt(e){let t={entityId:e.entityId,name:e.name},i=a=>({...t,target:"trigger",triggerType:a,icon:nt[a]}),n={...t,target:"done_when",icon:"mdi:check-circle-outline"};if(e.domain==="sensor")return e.deviceClass==="timestamp"||e.deviceClass==="date"?[i("due_date")]:e.numeric?Dn.has(e.stateClass??"")?[i("counter"),i("threshold")]:e.deviceClass==="duration"?[i("threshold"),i("counter")]:[i("threshold")]:[i("state_change"),n];if(e.domain==="counter")return[i("counter")];if(e.domain==="update")return[i("state_change")];if(e.domain==="number"||e.domain==="input_number")return[i("threshold")];if(Hn.has(e.domain)){let a=[];return Nn.has(e.deviceClass??"")&&a.push(n),a.push(i("state_change")),(Pn.has(e.domain)||qn.has(e.deviceClass??""))&&a.push(i("runtime")),a.includes(n)||a.push(n),a}return Mn.has(e.domain)?[i("state_change"),n]:[]}function Ci(e,t){let i=e.devices??{},n=t.areaId||(t.deviceId?i[t.deviceId]?.area_id:null)||null,a=_=>_.area_id||(_.device_id?i[_.device_id]?.area_id:null)||null,o=[];for(let[_,g]of Object.entries(e.entities??{})){if(g.platform===t.ownPlatform||g.hidden)continue;let v;if(t.deviceId&&g.device_id===t.deviceId)v="device";else if(n&&a(g)===n)v="area";else continue;let h=e.states?.[_];if(!h)continue;let m=h.attributes??{};o.push({entityId:_,name:typeof m.friendly_name=="string"?m.friendly_name:_,domain:_.split(".")[0],deviceClass:typeof m.device_class=="string"?m.device_class:void 0,stateClass:typeof m.state_class=="string"?m.state_class:void 0,numeric:h.state!==""&&Number.isFinite(Number(h.state))||typeof m.unit_of_measurement=="string",group:v,secondary:!!g.entity_category})}let l=_=>_.group==="device"?0:1;return o.sort((_,g)=>l(_)-l(g)||Number(_.secondary)-Number(g.secondary)||_.name.localeCompare(g.name)),o.map(({secondary:_,...g})=>g).filter(_=>rt(_).length>0)}function at(e,t,i){let n=me({part_id:t.id,entry_id:i}),a=e._consumesParts[n],o=i?{part_id:t.id,quantity:1,entry_id:i}:{part_id:t.id,quantity:1};return s`
    <div class="consumes-row">
      ${f({cls:"consumes-check",checked:a!==void 0,onChange:l=>{let _={...e._consumesParts};if(l.target.checked)_[n]=_[n]||o;else{delete _[n];let g={...e._consumesQtyText};delete g[n],e._consumesQtyText=g}e._consumesParts=_}},s`<span>${t.name}${t.unit?` (${_t(t.unit,e._lang)})`:""}</span>`)}
      ${a!==void 0?s`<input
            class="consumes-qty"
            aria-label=${`${t.name}: ${r("quantity",e._lang)}`}
            type="number"
            min=${q[0]}
            max=${q[1]}
            step="0.01"
            .value=${he(e._consumesQtyText[n]??String(a.quantity))}
            @input=${l=>{let _=l.target.value;e._consumesQtyText={...e._consumesQtyText,[n]:_};let g=parseFloat(_.replace(",","."));Number.isFinite(g)&&g>=q[0]&&(e._consumesParts={...e._consumesParts,[n]:{...o,quantity:g}})}}
          />`:u}
    </div>
  `}function Ai(e,t){let i=n=>e._phaseDefs.find(a=>a.id===n)?.name||n;return s`
    ${I({cls:"phases-section",open:e._phasesOpen,header:r("phases_section",t)},s`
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
            ${b({label:r("spare_part",t),cls:"phase-part",value:n.partId,onChange:a=>{let o=a.target.value;e._patchPhaseDef(n.id,n.partQty?{partId:o}:{partId:o,partQty:"1"})}},s`
              <option value="">—</option>
              ${e.parts.map(a=>s`<option value=${a.id} ?selected=${a.id===n.partId}>${a.name}</option>`)}
            `)}
            ${n.partId?s`
              <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                   field to 1 and the next digit gave "13" (bug audit
                   2026-09-26 #2); an empty field saves as 1. -->
              <input class="phase-qty" aria-label=${r("quantity",t)} type="number" min=${ce[0]} step="0.01" placeholder="1" .value=${he(n.partQty)}
                @input=${a=>e._patchPhaseDef(n.id,{partQty:a.target.value})} />
            `:u}
          `:u}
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
        `:u}
        ${f({cls:"req-option phase-req-toggle",checked:n.reqOverride,onChange:a=>e._patchPhaseDef(n.id,{reqOverride:a.target.checked})},s`<span>${r("phase_require_override",t)}</span>`)}
        ${n.reqOverride?s`
          <div class="required-completion phase-req-fields">
            ${ve.map(a=>s`
              ${f({cls:"req-option",checked:n.reqFields.includes(a),onChange:o=>{let l=o.target.checked,_=new Set(n.reqFields);l?_.add(a):_.delete(a),e._patchPhaseDef(n.id,{reqFields:[..._]})}},s`<span>${r(ie[a],t)}</span>`)}
            `)}
          </div>
        `:u}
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
            <button class="phase-chip-x" @click=${()=>{e._phaseSeq=e._phaseSeq.filter((o,l)=>l!==a)}}>✕</button>
          </span>
        `)}
        ${b({label:r("phase_sequence_add_step",t),cls:"phase-seq-add",value:"",onChange:n=>{let a=n.target.value;a&&(e._phaseSeq=[...e._phaseSeq,a]),n.target.value=""}},s`
          <option value="">+ ${r("phase_sequence_add_step",t)}</option>
          ${e._phaseDefs.filter(n=>n.name.trim()).map(n=>s`<option value=${n.id}>${n.name}</option>`)}
        `)}
      </div>
    `:u}
    `)}
  `}function Fi(e,t){return A("completion-section",r("task_section_completion",t),s`
        ${e._type==="reading"?Ri(e,t):I({cls:"details-section readings-any-type",open:e._readingsOpen,header:r("readings_any_type",t)},s`
              <p class="field-help">${r("readings_any_type_help",t)}</p>
              ${Ri(e,t)}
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
        `:u}
        ${e._partsLoadFailed?s`<div class="field-help parts-load-failed">${r("parts_load_failed",t)}</div>`:u}
        ${e._isFleetTask?s`<div class="field-help parts-fleet-hint">${r("task_parts_fleet_hint",t)}</div>`:e.parts.length||e._foreignOwners.length?s`
              <div class="field">
                <label>${r("consumes_parts_label",t)}</label>
                ${e.parts.map(i=>at(e,i))}
                ${e._foreignOwners.length?s`
                      ${I({cls:"shared-pools",open:e._sharedPoolsOpen,header:r("shared_parts_other_objects",t)},s`
                        <div class="field-help">${r("shared_parts_help",t)}</div>
                        ${e._foreignOwners.map(i=>s`
                            <div class="shared-pool-owner">${i.name}</div>
                            ${i.parts.map(n=>at(e,n,i.entry_id))}
                          `)}
                      `)}
                    `:u}
              </div>
            `:u}
        <div class="field-label">${r("require_on_completion",t)}</div>
        <div class="required-completion">
          ${ve.map(i=>s`
            ${f({cls:"req-option",checked:e._requiredCompletion.includes(i),onChange:n=>e._toggleRequired(i,n.target.checked)},s`<span>${r(ie[i],t)}</span>`)}
          `)}
        </div>
        ${e._availableTags.length>0?s`
            <div class="select-row">
              ${$()?u:s`<label>${r("nfc_tag_id_optional",t)}</label>`}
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
        ${e._requireTagScan?s`<div class="field-help">${r("require_tag_scan_help",t)}</div>`:u}
        ${f({cls:"req-option",checked:!e._allowSkip,onChange:i=>e._allowSkip=!i.target.checked},s`<span>${r("disallow_skip",t)}</span>`)}
        ${e._allowSkip?u:s`<div class="field-help">${r("disallow_skip_help",t)}</div>`}
        ${jn(e,t)}
        ${Wn(e,t)}
        ${Ln(e,t)}
        ${Ai(e,t)}
        ${yi(e,t)}
  `)}function Ri(e,t){return s`
    <ms-textfield
      class="reading-unit-field"
      label="${r("reading_unit_label",t)}"
      .value=${e._readingUnit}
      @input=${i=>e._readingUnit=i.target.value}
    ></ms-textfield>
    <div class="field-help">${r("reading_unit_help",t)}</div>
    ${Un(e,t)}
  `}function Un(e,t){let i=Et(e._readings);return s`
    <div class="readings-editor">
      <div class="field-label">${r("readings_section",t)}</div>
      <div class="field-help">${r("readings_hint",t)}</div>
      ${e._readings.map(n=>s`
        ${i.has(n.id)?s`<div class="field-help reading-dup">${r("reading_duplicate_name",t)}</div>`:u}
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
      ${e._readings.length<xt?s`
        <ha-button appearance="plain" class="reading-add"
          @click=${()=>e._readings=[...e._readings,{id:Tt(),name:"",unit:e._readings.length?e._readings[e._readings.length-1].unit:e._readingUnit}]}>
          <ha-icon icon="mdi:plus"></ha-icon> ${r("reading_add",t)}
        </ha-button>`:u}
    </div>
  `}function jn(e,t){let i=e._siblingTasks,n=i.some(o=>o.id===e._onFailDue)?e._onFailDue:"",a=(o,l)=>{e._onFailPause=l?[...e._onFailPause.filter(_=>_!==o),o]:e._onFailPause.filter(_=>_!==o)};return s`
    ${f({cls:"req-option ask-result-switch",checked:e._askResult,onChange:o=>e._askResult=o.target.checked},s`<span>${r("ask_result_label",t)}</span>`)}
    ${e._askResult?s`
          <div class="field-help">${r("ask_result_help",t)}</div>
          ${i.length?s`
                <div class="select-row on-fail-due">
                  ${$()?u:s`<label>${r("on_fail_label",t)}</label>`}
                  ${b({label:r("on_fail_label",t),value:n,onChange:o=>e._onFailDue=o.target.value},s`
                    <option value="" ?selected=${!n}>${r("on_fail_none",t)}</option>
                    ${i.map(o=>s`<option value=${o.id} ?selected=${o.id===n}>${o.name}</option>`)}
                  `)}
                </div>
                ${n?s`
                      <div class="field-label">${r("on_fail_pause_label",t)}</div>
                      <div class="required-completion on-fail-pause">
                        ${f({cls:"req-option on-fail-pause-self",checked:e._onFailPauseSelf,onChange:o=>e._onFailPauseSelf=o.target.checked},s`<span>${r("on_fail_pause_self",t)}</span>`)}
                        ${i.filter(o=>o.id!==n).map(o=>s`
                          ${f({cls:"req-option",checked:e._onFailPause.includes(o.id),onChange:l=>a(o.id,l.target.checked)},s`<span>${o.name}</span>`)}
                        `)}
                      </div>
                      <div class="field-help">${r("on_fail_help",t)}</div>
                    `:u}
              `:s`<div class="field-help on-fail-no-tasks">${r("on_fail_no_tasks",t)}</div>`}
        `:u}
  `}function Wn(e,t){let i=et(e),n=e._requiredCompletion.filter(o=>!i[o]),a=!!e._checklistText.trim()||e._readings.length>0||!!e._readingUnit.trim();return s`
    ${f({cls:"req-option quick-complete-switch",checked:e._quickOn,onChange:o=>e._quickOn=o.target.checked},s`<span>${r("quick_complete_label",t)}</span>`)}
    ${e._quickOn?s`
          <div class="field-help">${r("quick_complete_help",t)}</div>
          ${n.length?s`<div class="field-help quick-complete-note">${r("quick_complete_needs_dialog",t).replace("{fields}",n.map(o=>r(ie[o],t)).join(", "))}</div>`:u}
          ${e._requireTagScan?s`<div class="field-help quick-complete-note">${r("quick_complete_tag_hint",t)}</div>`:u}
          ${a?s`<div class="field-help">${r("quick_complete_not_asked",t)}</div>`:u}
          ${I({cls:"ca-section quick-complete-values",open:e._qcValuesOpen,header:r("quick_complete_values",t)},s`
            <p class="field-help">${r("quick_complete_values_help",t)}</p>
            <ms-textfield
              label="${r("quick_complete_defaults_notes",t)}"
              .value=${e._qcNotes}
              @input=${o=>{e._qcNotes=o.target.value}}
            ></ms-textfield>
            <div class="qc-cost">
              <span class="qc-cost-label">${r("quick_complete_defaults_cost",t)}</span>
              <ms-cost-input .lang=${t} .value=${e._qcCost}
                @value-changed=${o=>{e._qcCost=o.detail.value}}></ms-cost-input>
            </div>
            <ms-textfield
              label="${r("quick_complete_defaults_duration",t)}"
              type="number" min="0" step="1"
              .value=${e._qcDuration}
              @input=${o=>{e._qcDuration=o.target.value}}
            ></ms-textfield>
            ${b({label:r("was_maintenance_needed",t),cls:"qc-feedback",value:e._qcFeedback,onChange:o=>{e._qcFeedback=o.target.value}},s`
              <option value="">${r("quick_complete_defaults_feedback_none",t)}</option>
              <option value="needed">${r("quick_complete_defaults_feedback_needed",t)}</option>
              <option value="not_needed">${r("quick_complete_defaults_feedback_not_needed",t)}</option>
              <option value="not_sure">${r("feedback_not_sure",t)}</option>
            `)}
          `)}
        `:u}
  `}function Ln(e,t){return s`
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
      ${e._completeWhenEntity?fi(e,{label:r("complete_when_state",t),value:e._completeWhenState,entityId:e._completeWhenEntity,onInput:i=>e._completeWhenState=i}):u}
      ${e._completeWhenEntity?s`
        <ms-textfield
          class="complete-when-for"
          label="${r("for_at_least_minutes",t)}"
          type="number"
          min="0"
          max=${X[1]}
          .value=${e._completeWhenFor}
          @input=${i=>e._completeWhenFor=i.target.value}
        ></ms-textfield>
        ${f({cls:"req-option complete-when-any-time",checked:e._completeWhenAnyTime,onChange:i=>e._completeWhenAnyTime=i.target.checked},s`<span>${r("complete_when_any_time",t)}</span>`)}
      `:u}
      <div class="field-help">${r("complete_when_help",t)}</div>
    </div>
  `}function Oi(e,t){return s`
        ${e._taskId===null&&e._objectChoices.length>0?s`
          <div class="select-row">
            ${$()?u:s`<label>${r("object",t)}</label>`}
            ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._onFailDue="",e._onFailPause=[],e._loadParts(),e._loadForeignPools()}},s`
              ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
            `)}
          </div>
        `:u}
        <ms-textfield
          label="${r("task_name",t)}"
          required
          .value=${e._name}
          @input=${i=>e._name=i.target.value}
        ></ms-textfield>
        <div class="select-row">
          ${$()?u:s`<label>${r("maintenance_type",t)}</label>`}
          ${b({label:r("maintenance_type",t),value:e._type,onChange:i=>e._type=i.target.value},s`
            ${be.map(i=>s`<option value=${i} ?selected=${i===e._type}>${r(i,t)}</option>`)}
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
        ${Bn(e,t)}
        ${f({cls:"toggle-row",checked:e._enabled,onChange:i=>e._enabled=i.target.checked},s`${r("task_enabled",t)}`)}
  `}function Bn(e,t){return s`
    ${I({cls:"details-section",open:e._detailsOpen,header:r("task_section_details",t)},s`
      <div class="select-row">
        ${$()?u:s`<label>${r("priority",t)}</label>`}
        ${b({label:r("priority",t),value:e._priority,onChange:i=>e._priority=i.target.value},s`
          ${Pt.map(i=>s`<option value=${i} ?selected=${i===e._priority}>${r("priority_"+i,t)}</option>`)}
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
  `}var Vn={cleaning:"mdi:broom",inspection:"mdi:magnify",replacement:"mdi:swap-horizontal",calibration:"mdi:tune",service:"mdi:wrench",reading:"mdi:counter",custom:"mdi:wrench-clock"},zn="mdi:wrench-clock",st=e=>e&&Vn[e]||zn;function Hi(e,t){return A("notifications-section",r("task_section_notifications",t),s`
        ${f({cls:"req-option",checked:!e._notifyEnabled,onChange:i=>e._notifyEnabled=!i.target.checked},s`<span>${r("no_notifications",t)}</span>`)}
        ${e._notifyEnabled?u:s`<div class="field-help">${r("no_notifications_help",t)}</div>`}
        <ha-icon-picker
          class="notify-icon-picker"
          .hass=${e.hass}
          label="${r("notify_icon",t)}"
          .value=${e._notifyIcon}
          @value-changed=${i=>e._notifyIcon=i.detail.value||""}
        ></ha-icon-picker>
        <div class="field-help notify-icon-help">
          <ha-icon icon=${e._notifyIcon.trim()||st(e._type)}></ha-icon>
          ${r("notify_icon_hint",t).replace("{default}",st(e._type))}
        </div>
        ${Gn(e,t)}
  `)}function Gn(e,t){let i=Te.filter(n=>n!=="triggered"||e._scheduleType==="sensor_based"||!!e._notifyTexts.triggered);return I({cls:"notify-texts",open:e._notifyTextsOpen,header:r("notify_texts",t)},s`
    <p class="field-help">${r("notify_texts_hint",t)}</p>
    ${i.map(n=>s`
      <div class="notify-text" data-kind=${n}>
        <div class="notify-text-kind">${r(n,t)}</div>
        <ms-textfield class="notify-text-title" label=${r("notify_texts_title",t)} .value=${e._notifyTexts[n]?.title??""}
          @input=${a=>e._setNotifyText(n,"title",a.target.value)}></ms-textfield>
        <ms-textfield class="notify-text-message" label=${r("notify_texts_message",t)} multiline .rows=${2} .value=${e._notifyTexts[n]?.message??""}
          @input=${a=>e._setNotifyText(n,"message",a.target.value)}></ms-textfield>
        <div class="field-help">${r("notify_texts_placeholders",t).replace("{list}",xe[n].map(a=>`{${a}}`).join(" "))}${Le[n]?` ${r(Le[n],t)}`:""}${xe[n].includes("days_since")?` ${r("notify_texts_days_since_hint",t)}`:""}</div>
      </div>`)}
  `)}function Pi(e,t){let i=e._assigneePool.length>=2&&e._rotationStrategy===Gt;return A("people-section",r("task_section_people",t),s`
        ${i?s`<div class="field-help weekday-responsible">${r("rotation_weekday_responsible",t)}</div>`:s`<div class="select-row">
          ${$()?u:s`<label>${r("responsible_user",t)}</label>`}
          ${b({label:r("responsible_user",t),value:e._responsibleUserId||"",onChange:n=>{let a=n.target.value;e._responsibleUserId=a||null}},s`
            <option value="" ?selected=${!e._responsibleUserId}>${r("no_user_assigned",t)}</option>
            ${e._availableUsers.map(n=>s`<option value=${n.id} ?selected=${n.id===e._responsibleUserId}>${n.name}</option>`)}
          `)}
        </div>`}
        ${e._availableUsers.length>=2?s`
          <div class="field">
            <label>${r("task_shared_with",t)}</label>
            <div class="field-help">${r("task_shared_with_help",t)}</div>
            ${e._responsibleUserId&&e._assigneePool.length>0&&!(e._assigneePool.length>=2&&e._rotationStrategy)?s`<div class="field-help shared-responsible-wins">${r("task_shared_responsible_wins",t)}</div>`:u}
            <div class="assignee-pool">
              ${e._availableUsers.map(n=>s`
                ${f({cls:"pool-item",checked:e._assigneePool.includes(n.id),onChange:()=>e._toggleAssignee(n.id)},s`<span>${n.name}</span>`)}`)}
            </div>
          </div>
          ${e._assigneePool.length>=2?s`
            <div class="select-row">
              ${$()?u:s`<label>${r("rotation_strategy",t)}</label>`}
              ${b({label:r("rotation_strategy",t),value:e._rotationStrategy,onChange:n=>e._rotationStrategy=n.target.value},s`
                <option value="" ?selected=${!e._rotationStrategy}>${r("rotation_none",t)}</option>
                ${qt.map(n=>s`<option value=${n} ?selected=${n===e._rotationStrategy}>${r("rotation_"+n,t)}</option>`)}
              `)}
            </div>
            ${i?Kn(e,t):u}`:u}
        `:u}
  `)}function Kn(e,t){let i=Q(e._weekdayAssignees,e._assigneePool),n=e._scheduleType==="weekdays"&&e._weekdays.length?[0,1,2,3,4,5,6].filter(o=>!e._weekdays.includes(o)):[],a=Yt(i.map((o,l)=>n.includes(l)?"-":o),t);return s`
    <div class="field weekday-rotation">
      <div class="field-help">${r("rotation_weekday_hint",t)}</div>
      ${e._assigneePool.map(o=>s`
        <div class="weekday-rotation-row" data-user=${o}>
          <span class="weekday-rotation-name">${e._userName(o)}</span>
          ${zt({lang:t,selected:i.flatMap((l,_)=>l===o?[_]:[]),disabled:n,label:e._userName(o),onToggle:l=>e._weekdayAssignees=Kt(i,l,o)})}
        </div>`)}
      ${a?s`<div class="field-help weekday-rotation-rest">${a}</div>`:u}
    </div>`}function Yn(e){return Array.from({length:7},(t,i)=>M(i,e,"short"))}function Ni(e){return Array.from({length:12},(t,i)=>pt(i,e,"short"))}function Di(e,t){return A("schedule-section",r("task_section_schedule",t),s`
        <div class="select-row">
          ${$()?u:s`<label>${r("schedule_type",t)}</label>`}
          ${b({label:r("schedule_type",t),value:e._scheduleType,onChange:i=>e._setScheduleType(i.target.value)},s`
            ${jt.map(i=>s`<option value=${i} ?selected=${i===e._scheduleType}>${r(i,t)}</option>`)}
          `)}
        </div>
        ${e._scheduleType==="time_based"?s`
              <ms-textfield
                label="${r("interval_value",t)}"
                type="number"
                .value=${e._intervalDays}
                @input=${i=>e._intervalDays=i.target.value}
              ></ms-textfield>
              ${Ye(e)?s`<div class="field-help interval-required">${r("interval_required",t)}</div>`:u}
              ${He(e)}
              <div class="select-row">
                ${$()?u:s`<label>${r("interval_anchor",t)}</label>`}
                ${b({label:r("interval_anchor",t),value:e._intervalAnchor,onChange:i=>e._intervalAnchor=i.target.value},s`
                  <option value="completion" ?selected=${e._intervalAnchor==="completion"}>${r("anchor_completion",t)}</option>
                  <option value="planned" ?selected=${e._intervalAnchor==="planned"}>${r("anchor_planned",t)}</option>
                `)}
                <div class="field-help anchor-help">${r("interval_anchor_hint",t)}</div>
              </div>
            `:u}
        ${Qn(e)}
        ${e._scheduleType==="one_time"||Xe(e)?s`
              <ms-date-field
                class="due-date-field"
                kind="date"
                .hass=${e.hass}
                .lang=${t}
                label="${r("due_date",t)}"
                .value=${e._dueDate}
                @value-changed=${i=>e._dueDate=i.detail.value}
              ></ms-date-field>
            `:u}
        ${e.scheduleTimeEnabled&&$e.includes(e._scheduleType)?s`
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
          `:u}
        `:u}
        ${Jn(e)}
        ${Xn(e)}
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
          min=${Ne[0]}
          max=${Ne[1]}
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
        ${Zn(e,t)}
  `)}function Qn(e){let t=e._lang,i=Yn(t);if(e._scheduleType==="weekdays")return s`
      <label class="field-label">${r("recurrence_on_days",t)}</label>
      <div class="weekday-chips">
        ${i.map((n,a)=>s`
          <button
            type="button"
            class="weekday-chip ${e._weekdays.includes(a)?"selected":""}"
            @click=${()=>e._toggleWeekday(a)}
          >${n}</button>`)}
      </div>
      ${Qe(e)?s`<div class="field-help weekdays-required">${r("weekdays_required",t)}</div>`:u}
      ${Pe(e)}`;if(e._scheduleType==="nth_weekday"){let n=[["1",r("ord_1",t)],["2",r("ord_2",t)],["3",r("ord_3",t)],["4",r("ord_4",t)],["5",r("ord_5",t)],["-1",r("ord_last",t)]];return s`
      <div class="select-row">
        ${$()?u:s`<label>${r("recurrence_occurrence",t)}</label>`}
        ${b({label:r("recurrence_occurrence",t),value:e._nth,onChange:a=>e._nth=a.target.value},s`
          ${n.map(([a,o])=>s`<option value=${a} ?selected=${a===e._nth}>${o}</option>`)}
        `)}
      </div>
      <div class="select-row">
        ${$()?u:s`<label>${r("recurrence_weekday",t)}</label>`}
        ${b({label:r("recurrence_weekday",t),value:e._nthWeekday,onChange:a=>e._nthWeekday=a.target.value},s`
          ${i.map((a,o)=>s`<option value=${String(o)} ?selected=${String(o)===e._nthWeekday}>${a}</option>`)}
        `)}
      </div>
      ${qi(e)}
      ${Pe(e)}`}return e._scheduleType==="calendar"?s`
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
      ${Pe(e)}`:e._scheduleType==="day_of_month"?s`
      ${e._domLastDay?u:s`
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
      ${qi(e)}
      ${Pe(e)}`:u}function qi(e){let t=e._lang;return s`
    <label class="field-label">${r("recurrence_months_label",t)}</label>
    <div class="field-help">${r("recurrence_months_hint",t)}</div>
    <div class="weekday-chips season-chips cal-month-chips">
      ${Ni(t).map((i,n)=>s`
        <button
          type="button"
          class="season-chip ${e._calMonths.includes(n+1)?"selected":""}"
          @click=${()=>e._toggleCalMonth(n+1)}
        >${i}</button>`)}
    </div>`}function Pe(e){let t=e._lang;return s`
    <ms-textfield
      label="${r("recurrence_offset",t)}"
      helper="${r("recurrence_offset_help",t)}"
      type="number"
      min=${-L}
      max=${L}
      .value=${e._calOffset}
      @input=${i=>e._calOffset=i.target.value}
    ></ms-textfield>`}function Jn(e){let t=e._lang;if(!(e._scheduleType==="time_based"||Y.includes(e._scheduleType)))return u;let n=Ni(t);return s`
    <label class="field-label">${r("season_window_label",t)}</label>
    <div class="field-help">${r("season_window_hint",t)}</div>
    <div class="weekday-chips season-chips">
      ${n.map((a,o)=>s`
        <button
          type="button"
          class="season-chip ${e._seasonMonths.includes(o+1)?"selected":""}"
          @click=${()=>e._toggleSeasonMonth(o+1)}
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
      ></ms-textfield>`:u}
    ${e._endsMode==="until"?s`
      <ms-date-field
        kind="date"
        .hass=${e.hass}
        .lang=${t}
        label="${r("series_end_until_label",t)}"
        .value=${e._endsUntil}
        @value-changed=${a=>e._endsUntil=a.detail.value}
      ></ms-date-field>`:u}
  `}function Xn(e){if(e._schedulePreview.length===0)return u;let t=e._lang,i=e.scheduleTimeEnabled&&e._scheduleTimeOn&&e._scheduleTime?` ${e._scheduleTime}`:"",n=e._schedulePreview.map((o,l)=>{let _=new Date(`${o}T12:00:00`).getDay();return`${M(_===0?6:_-1,t,"short")} ${D(o,t)}${l===0?i:""}`}).join(" \xB7 "),a=e._scheduleType==="time_based"&&e._intervalAnchor==="completion"?s`<div class="field-help">${r("schedule_preview_ontime",t)}</div>`:u;return s`
    <div class="trigger-live-hint schedule-preview">
      ${r("schedule_preview_title",t)}: ${n}${e._schedulePreviewEnded?s` <span class="field-help">${r("schedule_preview_ends",t)}</span>`:u}
      ${a}
    </div>
  `}function Zn(e,t){return e._scheduleType==="one_time"||e._scheduleType==="manual"?u:!e.adaptiveFeature&&!e._adaptiveWasEnabled?u:s`
    ${I({cls:"adaptive-section",open:e._adaptiveOpen,header:r("adaptive_section_title",t)},s`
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
          min=${B[0]}
          max=${B[1]}
          step="0.1"
          .value=${e._adaptiveAlpha}
          @input=${i=>e._adaptiveAlpha=i.target.value}
        ></ms-textfield>
        ${e.seasonalFeature?s`${f({checked:e._adaptiveSeasonal,onChange:i=>e._adaptiveSeasonal=i.target.checked},s`${r("adaptive_seasonal_enabled",t)}`)}`:u}
        ${f({checked:e._adaptivePrediction,onChange:i=>e._adaptivePrediction=i.target.checked},s`${r("adaptive_prediction_enabled",t)}`)}
      `:u}
    `)}
  `}function Ui(e,t){return A("todo-section",r("task_section_todo",t),s`${er(e,t)}`)}function er(e,t){let i=e._objectMirrorLists,n=i.length?i:e.mirrorTodoDefault,a=tr(e,t);if(!n.length)return s`
        <div class="field mirror-todo-field">
          ${Mi(e,t)}
          <div class="field-help">${r("task_mirror_todo_hint",t)}</div>
          ${a}
        </div>`;let o=n.map(_=>R(e.hass,_)).join(", "),l={default:r(i.length?"task_mirror_todo_object":"task_mirror_todo_default",t).replace("{lists}",o),own:r("task_mirror_todo_own",t),none:r("task_mirror_todo_none",t)};return s`
        <div class="field mirror-todo-field">
          <div class="mirror-todo-choice" role="radiogroup" aria-label=${r("task_mirror_todo",t)}>
            <div class="field-label">${r("task_mirror_todo",t)}</div>
            ${Object.keys(l).map(_=>s`
              <label class="mirror-todo-option">
                <input type="radio" name="mirror-todo" value=${_} .checked=${e._mirrorTodoMode===_}
                  @change=${()=>e._mirrorTodoMode=_} />
                ${l[_]}
              </label>
            `)}
          </div>
          ${e._mirrorTodoMode==="own"?Mi(e,t):u}
          ${e._mirrorTodoMode!=="none"?s`<div class="field-help">${r("task_mirror_todo_hint",t)}</div>`:u}
          ${e._mirrorTodoMode!=="none"?a:u}
        </div>`}function tr(e,t){let i=[e._responsibleUserId?[e._responsibleUserId]:e._assigneePool].flat().map(a=>e.todoPersonLists[a]).filter(a=>!!a);if(!i.length)return u;let n=[...new Set(i)].map(a=>R(e.hass,a)).join(", ");return s`<div class="field-help mirror-todo-people">${r("task_mirror_todo_people",t).replace("{lists}",n)}</div>`}function Mi(e,t){return s`
          ${e._entityPickerFallback?s`
            <ms-textfield
              label="${r("task_mirror_todo",t)}"
              placeholder="todo.family, todo.kids"
              .value=${e._mirrorTodoEntities.join(", ")}
              @input=${i=>{e._mirrorTodoEntities=Ue(e.hass,i.target.value.split(",").map(n=>n.trim()))}}
            ></ms-textfield>
          `:s`
            <ha-form
              class="entity-picker-form"
              .hass=${e.hass}
              .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:At(e.hass)}}}]}
              .data=${{mirror_todo_entities:e._mirrorTodoEntities}}
              .computeLabel=${()=>r("task_mirror_todo",t)}
              @value-changed=${i=>{e._mirrorTodoEntities=Ue(e.hass,i.detail.value.mirror_todo_entities||[])}}
            ></ha-form>`}
          <div class="field-help mirror-todo-max">${r("task_mirror_todo_max",t).replace("{max}",String(Ct))}</div>`}var ir="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",nr="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";function Wi(e,t){let i=Ii(Ce(e),{lang:t,entityName:v=>R(e.hass,v),userName:v=>e._userName(v),stateWords:(v,h,m)=>z(e.hass,v,h,m)}),n=new Map(i.map(v=>[v.id,v])),a=[{title:r("task_section_task",t),ids:["task"]},{title:r("task_section_schedule",t),ids:["schedule","trigger"],add:!0},{title:r("task_section_completion",t),ids:["completion"]},{title:r("task_section_people",t),ids:["people"]},{title:r("task_section_notifications",t),ids:["notifications"]},{title:r("task_section_todo",t),ids:["todo"]}],o=0,l=1,_=[];for(let v of a){o+=2,_.push(s`<h3 class="rules-group-title" style="order:${o}">${v.title}</h3>`);for(let h of v.ids){let m=n.get(h);if(!m)continue;o+=2,e._ruleSel===h&&(l=o+1);let y=e._ruleSel===h;_.push(s`
        <div class="rule-row ${y?"selected":""}" data-row=${m.id} style="order:${o}">
          <button type="button" class="rule-main" aria-expanded=${y?"true":"false"} @click=${()=>e._selectRule(m.id)}>
            <ha-icon icon=${m.icon}></ha-icon>
            <span class="rule-text">
              <span class="rule-sentence">${m.text}</span>
              ${m.chips.map(x=>s`<span class="rule-chip">${x}</span>`)}
              ${m.badges.length?s`<span class="rule-badges">${m.badges.map(x=>s`<span class="rule-badge">${x}</span>`)}</span>`:u}
            </span>
          </button>
          ${m.removable?s`
            <ha-icon-button class="rule-remove" .path=${ir} .label=${r("remove",t)} title=${r("remove",t)}
              @click=${()=>e._removeRule(m.id)}></ha-icon-button>`:u}
        </div>`)}v.add&&(o+=2,e._ruleSel==="add"&&(l=o+1),_.push(s`
        <button type="button" class="rule-add" style="order:${o}" aria-expanded=${e._ruleSel==="add"?"true":"false"}
          @click=${()=>e._selectRule("add")}>
          <ha-icon icon="mdi:plus"></ha-icon>${r("beta_rules_add_rule",t)}
        </button>`))}let g=e._ruleSel;return s`
    <div class="rules-layout">
      ${_}
      <aside class="rules-sidebar ${g?"open":""}" style="order:${l}" aria-label=${g?ji(g,t):r("beta_rules_select_hint",t)}>
        ${g?s`
              <div class="sidebar-head">
                <ha-icon-button .path=${nr} .label=${r("close",t)} @click=${()=>e._selectRule(null)}></ha-icon-button>
                <span class="sidebar-title">${ji(g,t)}</span>
              </div>
              <div class="sidebar-body">${rr(e,g,t)}</div>`:s`<div class="sidebar-hint">${r("beta_rules_select_hint",t)}</div>`}
      </aside>
    </div>`}function ji(e,t){switch(e){case"task":return r("task_section_task",t);case"schedule":return r("task_section_schedule",t);case"trigger":return r("task_section_trigger",t);case"completion":return r("task_section_completion",t);case"people":return r("task_section_people",t);case"notifications":return r("task_section_notifications",t);case"todo":return r("task_section_todo",t);default:return r("beta_rules_add_rule",t)}}function rr(e,t,i){switch(t){case"task":return Oi(e,i);case"schedule":return Di(e,i);case"trigger":return Ei(e,i);case"completion":return Fi(e,i);case"people":return Pi(e,i);case"notifications":return Hi(e,i);case"todo":return Ui(e,i);default:return ar(e,i)}}function ar(e,t){let i=s`
    <div class="add-tabs" role="tablist" aria-label=${r("beta_rules_add_rule",t)}>
      <button type="button" role="tab" class="add-tab-type" aria-selected=${e._addTab==="type"?"true":"false"}
        @click=${()=>{e._addTab="type"}}>${r("beta_rules_by_type",t)}</button>
      <button type="button" role="tab" class="add-tab-device" aria-selected=${e._addTab==="device"?"true":"false"}
        @click=${()=>{e._addTab="device",e._loadObjectDevice()}}>${r("beta_rules_by_device",t)}</button>
    </div>`;if(e._addTab==="type"){let h=Si({scheduleType:e._scheduleType,intervalDays:e._intervalDays,triggerType:e._triggerType,dueDate:e._scheduleType==="sensor_based"?O(e):e._dueDate,canTemplate:!!e.hass?.user?.is_admin}),m=y=>{let x=sr(e,y,t);return s`
        <button type="button" class="add-choice" data-kind=${y.kind} data-value=${y.value} @click=${()=>e._applyChoice(y)}>
          <ha-icon icon=${y.icon}></ha-icon>
          <span class="add-choice-text">
            <span>${y.kind==="trigger"?j(y.value,t):r(y.value,t)}</span>
            ${x?s`<span class="add-choice-note">${x}</span>`:u}
          </span>
        </button>`};return s`${i}
      <div class="add-group">${r("task_section_schedule",t)}</div>
      ${h.filter(y=>y.kind==="schedule").map(m)}
      ${h.some(y=>y.kind==="trigger")?s`<div class="add-group">${r("task_section_trigger",t)}</div>`:u}
      ${h.filter(y=>y.kind==="trigger").map(m)}`}let n=e._objectDevice;if(n===null||n.entryId!==e._entryId)return s`${i}<div class="field-help">…</div>`;if(!n.deviceId&&!n.areaId)return s`${i}<div class="field-help beta-no-device">${r("beta_rules_no_device",t)}</div>`;let a=Ci(e.hass,{deviceId:n.deviceId,areaId:n.areaId,ownPlatform:"maintenance_supporter"});if(!a.length)return s`${i}<div class="field-help beta-no-device">${r(n.deviceId?"beta_rules_no_device_entities":"beta_rules_no_area_entities",t)}</div>`;let o=n.areaId||(n.deviceId?e.hass.devices?.[n.deviceId]?.area_id:null)||"",l=e.hass.areas?.[o]?.name||o,_=a.some(h=>h.group==="device"),g=e._scheduleType==="sensor_based"&&e._triggerType==="template",v=(h,m)=>{if(m>0&&a[m-1].group===h.group)return u;let y=h.group==="device"?r("beta_rules_group_device",t):r(_?"beta_rules_group_area_more":"beta_rules_group_area",t).replace("{area}",l);return s`<div class="add-group device-group" data-group=${h.group}>${y}</div>`};return s`${i}
    ${a.map((h,m)=>s`${v(h,m)}
      <div class="device-entity" data-entity=${h.entityId} data-group=${h.group}>
        <div class="device-entity-name">${h.name}</div>
        <div class="device-entity-choices">
          ${rt(h).filter(y=>!g||y.target==="done_when").map(y=>s`
            <button type="button" class="add-choice" data-target=${y.target} data-type=${y.triggerType??""} @click=${()=>e._applySuggestion(y)}>
              <ha-icon icon=${y.icon}></ha-icon>
              <span>${y.target==="done_when"?r("beta_rules_done_when_suggest",t):j(y.triggerType??"",t)}</span>
            </button>`)}
        </div>
      </div>`)}`}function sr(e,t,i){return t.effect==="replace"?r("beta_rules_replaces",i):t.effect==="combine"?r("beta_rules_combines",i):t.effect==="safety"?r(O(e)?"beta_rules_replaces":"beta_rules_adds_safety",i):""}function Li(e,t){let i=(n,a,o,l,_)=>s`
    <button type="button" class="chooser-item ${n}" @click=${_}>
      <ha-icon icon=${a}></ha-icon>
      <span class="chooser-text">
        <span class="chooser-title">${o}</span>
        <span class="chooser-desc">${l}</span>
      </span>
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </button>`;return s`
    ${or(e,t)}
    <div class="chooser">
      ${i("chooser-scratch","mdi:pencil",r("beta_new_scratch",t),r("beta_new_scratch_desc",t),()=>{e._betaStep="form",e._ruleSel="task"})}
      ${i("chooser-sensor","mdi:auto-fix",r("beta_new_from_sensor",t),r("beta_new_from_sensor_desc",t),()=>{e._betaStep="form",e._ruleSel="add",e._addTab="device",e._loadObjectDevice()})}
      ${i("chooser-template","mdi:text-box-outline",r("templates_from",t),r("beta_new_from_template_desc",t),()=>{e._betaStep="template",e._chooserFilter="",e._loadTemplateChoices()})}
      ${i("chooser-copy","mdi:content-copy",r("beta_new_copy",t),r("beta_new_copy_desc",t),()=>{e._betaStep="copy",e._chooserFilter="",e._loadCopyChoices()})}
    </div>`}function or(e,t){return e._taskId!==null||e._objectChoices.length===0?u:s`
    <div class="select-row">
      ${$()?u:s`<label>${r("object",t)}</label>`}
      ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._loadParts(),e._loadForeignPools()}},s`
        ${e._objectChoices.map(i=>s`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
      `)}
    </div>`}function Bi(e,t){return s`<input type="search" class="chooser-search" aria-label=${r("beta_new_search",t)} placeholder=${r("beta_new_search",t)}
    .value=${e._chooserFilter} @input=${i=>{e._chooserFilter=i.target.value}} />`}function Vi(e,t){if(e._templateChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._templateChoices.filter(a=>!i||`${a.name} ${a.template}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Bi(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>s`
        <button type="button" class="chooser-item template-task" @click=${()=>e._applyTemplateTask(a)}>
          <ha-icon icon=${a.schedule_type==="sensor_based"?"mdi:gauge":"mdi:calendar-sync"}></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.name}</span>
            <span class="chooser-desc">${a.template}${a.interval_days?s` · ${w(a.interval_days,t)} ${r("unit_days",t)}`:u}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}function zi(e,t){if(e._copyChoices===null)return s`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._copyChoices.filter(a=>!i||`${a.task.name} ${a.objectName}`.toLowerCase().includes(i)).slice(0,200);return s`
    ${Bi(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>s`
        <button type="button" class="chooser-item copy-task" @click=${()=>{e._applyCopy(a)}}>
          <ha-icon icon="mdi:content-copy"></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.task.name}</span>
            <span class="chooser-desc">${a.objectName}${a.archived?s` · <span class="chooser-archived">${r("archived",t)}</span>`:u}</span>
          </span>
        </button>`):s`<div class="chooser-empty">—</div>`}
    </div>`}var Gi=N`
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
`;var lr="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";var c=class c extends le{constructor(){super(...arguments);this.checklistsEnabled=!1;this.scheduleTimeEnabled=!1;this.completionActionsEnabled=!1;this.adaptiveFeature=!1;this.seasonalFeature=!1;this.environmentalFeature=!1;this.defaultWarningDays=7;this.mirrorTodoDefault=[];this.todoPersonLists={};this._ruleSel=null;this._addTab="type";this._betaStep="form";this._chooserFilter="";this._templateChoices=null;this._copyChoices=null;this._objectDevice=null;this._objectMirror=null;this.parts=[];this._foreignOwners=[];this._open=!1;this._entityPickerFallback=!1;this._pickerProbeStrikes=0;this._loading=!1;this._error="";this._warning="";this._entryId="";this._taskId=null;this._series=[];this._seriesIndex=0;this._isFleetTask=!1;this._objectChoices=[];this._name="";this._type="custom";this._scheduleType="time_based";this._intervalDays="30";this._intervalUnit="days";this._dueDate="";this._keepsDate=!1;this._warningDays="7";this._earliestCompletionDays="";this._intervalAnchor="completion";this._weekdays=[];this._nth="1";this._nthWeekday="5";this._domDay="1";this._domLastDay=!1;this._domBusiness=!1;this._calOffset="0";this._calMonths=[];this._hadCalMonths=!1;this._calendarEntity="";this._seasonMonths=[];this._endsMode="never";this._endsCount="";this._endsUntil="";this._schedulePreview=[];this._schedulePreviewEnded=!1;this._previewSeq=0;this._notes="";this._documentationUrl="";this._customIcon="";this._notifyIcon="";this._notifyTexts={};this._notifyTextsOpen=!1;this._priority="normal";this._labels="";this._detailsOpen=!1;this._mirrorTodoEntities=[];this._mirrorTodoMode="default";this._completeWhenEntity="";this._completeWhenState="";this._completeWhenAnyTime=!1;this._completeWhenFor="";this._enabled=!0;this._triggerEntityId="";this._triggerEntityIds=[];this._triggerEntityLogic="any";this._triggerAttribute="";this._triggerType="threshold";this._triggerAbove="";this._triggerBelow="";this._triggerEquals="";this._triggerNotEquals="";this._triggerForMinutes="0";this._triggerCombinator="any";this._triggerTargetValue="";this._triggerDeltaMode=!1;this._triggerBaselineValue="";this._liveBaselineValue=null;this._openedRule=null;this._autoCompleteOnRecovery=!1;this._holdUntilDone=!1;this._triggerFromState="";this._triggerToState="";this._triggerTargetChanges="";this._triggerRuntimeHours="";this._triggerDaysBefore="0";this._triggerIdleDays="7";this._triggerIdleMode="no_change";this._triggerTemplate="";this._templateError="";this._triggerRuntimeMaxSession="";this._triggerOnStates="";this._triggerDetailAttribute="";this._compoundLogic="AND";this._compoundConditions=[];this._suggestedAttributes=[];this._availableAttributes=[];this._entityDomain="";this._lastPerformed="";this._nfcTagId="";this._requireTagScan=!1;this._allowSkip=!0;this._askResult=!1;this._onFailDue="";this._onFailPause=[];this._onFailPauseSelf=!1;this._siblingTasks=[];this._notifyEnabled=!0;this._readingUnit="";this._readingsOpen=!1;this._readings=[];this._consumesParts={};this._sharedPoolsOpen=!1;this._consumesQtyText={};this._partsLoadFailed=!1;this._availableTags=[];this._responsibleUserId=null;this._loadedLastPerformed="";this._loadedResponsibleUserId=null;this._assigneePool=[];this._rotationStrategy="";this._weekdayAssignees=[null,null,null,null,null,null,null];this._availableUsers=[];this._checklistText="";this._phaseDefs=[];this._phaseSeq=[];this._requiredCompletion=[];this._scheduleTime="";this._scheduleTimeOn=!1;this._actionService="";this._actionTargetEntity="";this._actionTargetStored=null;this._actionTargetInitial="";this._actionSkipAuto=!1;this._actionPresent=!1;this._actionData={};this._actionDataJsonFallback="";this._actionTesting=!1;this._actionTestResult="";this._actionTestError="";this._quickOn=!1;this._qcNotes="";this._qcCost="";this._qcDuration="";this._qcFeedback="";this._qcValuesOpen=!1;this._environmentalEntity="";this._environmentalAttribute="";this._environmentalInitial="";this._environmentalAttributeInitial="";this._adaptiveEnabled=!1;this._adaptiveOpen=!1;this._adaptiveAlpha=C.alpha;this._adaptiveMin=C.min;this._adaptiveMax=C.max;this._adaptiveSeasonal=!0;this._adaptivePrediction=!0;this._adaptiveInitial="";this._adaptiveWasEnabled=!1;this._phasesOpen=!1;this._userService=null;this._conditionAttrOptions={};this._conditionAttrPending=new Set;this._attrSeq=0;this._attrEntitiesAsked=""}get _lang(){return dt(this.hass)}async openCreate(i,n,a){this._series=[],this._entryId=i,this._taskId=null,this._isFleetTask=!1,this._error="",this._templateError="",this._warning="";let o=(n||[]).filter(l=>!l.object.archived&&!l.object.archived_at);!i&&o.length>0?(this._objectChoices=o.map(l=>({entry_id:l.entry_id,name:l.object.name})).sort((l,_)=>l.name.localeCompare(_.name)),this._entryId=(this._objectChoices.find(l=>l.entry_id===a)??this._objectChoices[0]).entry_id):this._objectChoices=[],this._resetFields(),this._templateChoices=null,this._copyChoices=null,this._betaStep="choose",this._ruleSel="task",this._addTab="type",this._chooserFilter="",await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}async openEdit(i,n){this._series=[],await this._edit(i,n)}async openEditSeries(i){i.length!==0&&(this._series=i,await this._editSeriesItem(0))}async _editSeriesItem(i){let n=this._series[i];this._seriesIndex=i,await this._edit(n.entryId,n.task),await this.updateComplete;let a=this.shadowRoot?.querySelector(".content");a&&(a.scrollTop=0,a.scrollIntoView({block:"start"}))}_skipSeriesItem(){this._editSeriesItem(this._seriesIndex+1)}async _edit(i,n){this._entryId=i,this._taskId=n.id,this._error="",this._templateError="",this._warning="",this._betaStep="form",this._ruleSel=null,this._addTab="type",this._objectChoices=[],ni(this,n),n.trigger_config||++this._attrSeq,this._triggerEntityId&&this._fetchEntityAttributes(this._triggerEntityId),await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}_resetFields(){ri(this),++this._attrSeq}_resetTriggerFields(){++this._attrSeq,we(this)}async _loadUsers(){this._userService?this._userService.updateHass(this.hass):this._userService=new $t(this.hass);try{this._availableUsers=await this._userService.getUsers()}catch(i){console.error("Failed to load users:",i),this._availableUsers=[]}}_toggleAssignee(i){this._assigneePool=this._assigneePool.includes(i)?this._assigneePool.filter(n=>n!==i):[...this._assigneePool,i]}async _testAction(){let{error:i,showMs:n}=hi(this);this._actionTestResult=i===null?"ok":"error",i!==null&&(this._actionTestError=i),setTimeout(()=>{this._actionTestResult="",this._actionTestError=""},n)}_knownObjects(i){return this.objects?.some(n=>n.entry_id===i)?this.objects:void 0}async _loadParts(){this.parts=[];let i=this._entryId;if(!i)return;let n=this._knownObjects(i)?.find(a=>a.entry_id===i);if(this._siblingTasks=[],n){this.parts=n.parts||[],this._partsLoadFailed=!1,this._objectMirror={entryId:i,lists:n.object?.mirror_todo_entities??[]},this._siblingTasks=this._siblingsOf(n.tasks);return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:i});if(i!==this._entryId)return;this.parts=a.parts||[],this._partsLoadFailed=!1,this._siblingTasks=this._siblingsOf(a.tasks),this._objectMirror={entryId:i,lists:a.object?.mirror_todo_entities??[]}}catch{if(i!==this._entryId)return;this.parts=[],this._partsLoadFailed=!0}}_siblingsOf(i){return It(i,this._taskId,[this._onFailDue,...this._onFailPause])}async _loadForeignPools(){this._foreignOwners=[];let i=this._entryId;if(i)try{let n=this._knownObjects(i)??(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"})).objects;if(i!==this._entryId)return;this._foreignOwners=(n||[]).filter(a=>a.entry_id!==i&&(a.parts||[]).length>0).map(a=>({entry_id:a.entry_id,name:a.object?.name||a.entry_id,parts:a.parts||[]})).sort((a,o)=>a.name.localeCompare(o.name))}catch{this._foreignOwners=[]}}async _loadTags(){try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/tags/list"});this._availableTags=i.tags||[]}catch{this._availableTags=[]}}_fetchConditionAttributes(i){!i||!this.hass||this._conditionAttrOptions[i]||this._conditionAttrPending.has(i)||(this._conditionAttrPending.add(i),this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i}).then(n=>{let a=n;this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:a.suggested_attributes||[],available:a.available_attributes||[]}}}).catch(()=>{this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:[],available:[]}}}))}async _fetchEntityAttributes(i){let n=++this._attrSeq;if(!i||!this.hass){this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain="";return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i});if(n!==this._attrSeq)return;this._entityDomain=a.domain||"",this._suggestedAttributes=a.suggested_attributes||[],this._availableAttributes=a.available_attributes||[]}catch{if(n!==this._attrSeq)return;this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain=""}}_toggleRequired(i,n){let a=new Set(this._requiredCompletion);n?a.add(i):a.delete(i),this._requiredCompletion=[...a]}_patchReading(i,n){this._readings=this._readings.map(a=>a.id===i?{...a,...n}:a)}_phaseSlug(i){let n=i.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24)||"phase",a=n,o=2;for(;this._phaseDefs.some(l=>l.id===a);)a=`${n}-${o++}`;return a}_addPhaseDef(){let i=this._phaseSlug(`phase-${this._phaseDefs.length+1}`);this._phaseDefs=[...this._phaseDefs,{id:i,name:"",checklistText:"",partId:"",partQty:"",reqOverride:!1,reqFields:[],extraParts:[],carry:{}}]}_removePhaseDef(i){this._phaseDefs=this._phaseDefs.filter(n=>n.id!==i),this._phaseSeq=this._phaseSeq.filter(n=>n!==i)}_patchPhaseDef(i,n){this._phaseDefs=this._phaseDefs.map(a=>a.id===i?{...a,...n}:a)}_showSaveError(i,n){if(Mt(n)&&this._scheduleType==="sensor_based"&&this._triggerType==="template"){this._templateError=i,this._ruleSel="trigger",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".template-error")?.scrollIntoView({block:"center"}));return}this._error=i}async _save(){if(this._loading)return;if(Me(this.shadowRoot)){this._error=r("date_type_invalid",this._lang);return}if(Je(this))return;let i=oi(this);if(i!==null){this._error=i;return}if(!li(this))return;let n=di(this);if(n!==null){this._error=n;return}this._loading=!0,this._error="",this._templateError="";let a=!this._taskId,o;try{let l=await ge(this,()=>this.hass.connection.sendMessagePromise(this._savePayload()),{fallbackKey:"save_error",onError:(m,y)=>this._showSaveError(m,y)});if(l===void 0)return;let _=this._taskId||l?.task_id,g=ti(this);this._warning="";let v=m=>{this._warning=r("subsave_warning",this._lang).replace("{detail}",m)};_&&this._scheduleType==="sensor_based"&&g&&await ge(this,ui(this,_),{onError:v})!==void 0&&(this._environmentalInitial=this._environmentalEntity,this._environmentalAttributeInitial=this._environmentalAttribute),_&&Ke(this)&&await ge(this,gi(this,_),{onError:v})!==void 0&&(this._adaptiveInitial=ne(this)),this._warning?_&&(this._taskId=_):this._seriesIndex+1<this._series.length?o=this._seriesIndex+1:(this._open=!1,this._series=[]);let h=a&&!this._open&&_&&this._entryId?{entryId:this._entryId,taskId:_,name:this._name.trim()}:void 0;this.dispatchEvent(new CustomEvent("task-saved",{detail:{created:h}}))}finally{this._loading=!1}o!==void 0&&await this._editSeriesItem(o)}_savePayload(){return ci(this)}_setScheduleType(i){i==="time_based"&&!(parseInt(this._intervalDays,10)>0)&&(this._intervalDays="30"),this._scheduleType=i,this._keepsDate=!1}_close(){this._open=!1,this._series=[],this._warning="",this._pickerProbeTimer!==void 0&&(clearTimeout(this._pickerProbeTimer),this._pickerProbeTimer=void 0),this._pickerProbeStrikes=0}_patchCondition(i,n){this._compoundConditions=this._compoundConditions.map((a,o)=>o===i?{...a,...n}:a)}_addCondition(){this._compoundConditions=[...this._compoundConditions,re()]}_removeCondition(i){this._compoundConditions=this._compoundConditions.filter((n,a)=>a!==i),this._compoundConditions.length===1&&this._flattenCompound()}_flattenCompound(){let[i]=this._compoundConditions;if(!i)return;let n=i.entityIds.split(",").map(_=>_.trim()).filter(Boolean),{entityIds:a,carry:o,...l}=i;this._compoundConditions=[],ke(this,l),this._triggerEntityId=n[0]||"",this._triggerEntityIds=n,this._triggerEntityLogic=o.entity_logic==="all"?"all":"any",this._triggerBaselineValue=o.trigger_baseline_value?.toString()||"",this._triggerRuntimeMaxSession=o.trigger_runtime_max_session_seconds?.toString()||"",n[0]&&this._fetchEntityAttributes(n[0])}_toggleWeekday(i){this._weekdays=this._weekdays.includes(i)?this._weekdays.filter(n=>n!==i):[...this._weekdays,i]}_previewScheduleDict(){return pi(this)}willUpdate(i){if(super.willUpdate(i),!this.hass)return;let n=Ti(this),a=n.join(",");if(a!==this._attrEntitiesAsked){this._attrEntitiesAsked=a;for(let o of n)this._fetchConditionAttributes(o)}}updated(i){super.updated?.(i),this._scheduleEntityPickerProbe();for(let n of i.keys())if(c._PREVIEW_RELEVANT.has(String(n))){this._schedulePreviewRefresh();return}}_scheduleEntityPickerProbe(){this._entityPickerFallback||this._pickerProbeTimer!==void 0||!this._open||this._scheduleType!=="sensor_based"||(this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),1500))}_probeEntityPickers(){if(this._pickerProbeTimer=void 0,this._entityPickerFallback||!this._open)return;let i=this.shadowRoot?.querySelector("ha-form.entity-picker-form"),n=(this.shadowRoot?.querySelector(".content")?.offsetHeight??0)>0;if(!i||!n){this._pickerProbeStrikes=0;return}let a=(g,v,h=0)=>{if(!(!g||h>10)){(g.tagName?.toLowerCase()??"")==="ha-entity-picker"&&v.push(g);for(let m of[g.shadowRoot,g])if(m)for(let y of Array.from(m.children??[]))a(y,v,h+1)}},o=[...this.shadowRoot?.querySelectorAll("ha-form.entity-picker-form")??[]],l=[];for(let g of o)a(g,l);let _=l.length===0||l.some(g=>g.offsetHeight===0);if(i.offsetHeight===0||_){if(this._pickerProbeStrikes+=1,this._pickerProbeStrikes>=2){this._entityPickerFallback=!0;return}this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),700)}else this._pickerProbeStrikes=0}_schedulePreviewRefresh(){this._previewTimer&&clearTimeout(this._previewTimer),this._previewTimer=setTimeout(()=>{this._fetchSchedulePreview()},300)}async _fetchSchedulePreview(){let i=this._open?this._previewScheduleDict():null;if(!i){++this._previewSeq,this._schedulePreview=[],this._schedulePreviewEnded=!1;return}let n=++this._previewSeq;try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/schedule/preview",schedule:i,...this._lastPerformed?{last_performed:this._lastPerformed}:{},...this._taskId?{entry_id:this._entryId,task_id:this._taskId}:{}});if(n!==this._previewSeq)return;this._schedulePreview=a.occurrences||[],this._schedulePreviewEnded=!!a.series_ended}catch{}}_toggleCalMonth(i){this._calMonths=this._calMonths.includes(i)?this._calMonths.filter(n=>n!==i):[...this._calMonths,i]}_toggleSeasonMonth(i){this._seasonMonths=this._seasonMonths.includes(i)?this._seasonMonths.filter(n=>n!==i):[...this._seasonMonths,i]}_setNotifyText(i,n,a){this._notifyTexts={...this._notifyTexts,[i]:{...this._notifyTexts[i],[n]:a}}}_ruleDraft(){return Ce(this)}get _objectMirrorLists(){return this._objectMirror&&this._objectMirror.entryId===this._entryId?this._objectMirror.lists:[]}_userName(i){return this._availableUsers.find(n=>n.id===i)?.name??i}_selectRule(i){Me(this.shadowRoot)||(this._ruleSel=this._ruleSel===i?null:i,i==="add"&&this._loadObjectDevice())}_removeRule(i){i==="trigger"?(this._resetTriggerFields(),this._scheduleType=O(this)?"one_time":parseInt(this._intervalDays,10)>0?"time_based":"manual",this._keepsDate=!1):i==="schedule"&&(this._scheduleType==="sensor_based"?(this._intervalDays="",this._keepsDate=!1):this._scheduleType="manual"),this._ruleSel===i&&(this._ruleSel=null)}_combineTrigger(i,n=""){if(this._triggerType!=="compound"){let a=this._triggerEntityIds.length?this._triggerEntityIds:this._triggerEntityId?[this._triggerEntityId]:[];this._compoundConditions=[{entityIds:a.join(", "),...ae(this),carry:Se(this,a)}],this._compoundLogic="OR",this._triggerType="compound",this._triggerEntityId="",this._triggerEntityIds=[],this._triggerEntityLogic="any",this._holdUntilDone=!1,this._triggerBaselineValue="",this._triggerRuntimeMaxSession=""}this._compoundConditions=[...this._compoundConditions,{...re(),type:i,entityIds:n}]}_setSensorRule(i,n=""){this._scheduleType!=="time_based"&&this._scheduleType!=="sensor_based"&&(this._intervalDays=""),this._scheduleType!=="sensor_based"&&(this._keepsDate=this._scheduleType==="one_time"&&!!this._dueDate),this._scheduleType="sensor_based",this._resetTriggerFields(),this._triggerType=i,this._dropSeededInterval(),i==="compound"&&(this._compoundConditions=[re()]),n&&(this._triggerEntityId=n,this._triggerEntityIds=[n],this._seedUpdateRule(),this._fetchEntityAttributes(n))}_dropSeededInterval(){this._triggerType!=="due_date"||this._taskId||this._intervalDays==="30"&&this._intervalUnit==="days"&&(this._intervalDays="")}_seedUpdateRule(){this._triggerType!=="state_change"||this._triggerEntityIds.length!==1||!this._triggerEntityId.startsWith("update.")||this._triggerFromState.trim()||this._triggerToState.trim()||(this._triggerFromState="off",this._triggerToState="on",this._autoCompleteOnRecovery=!0,this._holdUntilDone=!1)}_applyChoice(i){if(i.kind==="schedule"){if(i.effect==="safety"){parseInt(this._intervalDays,10)>0||(this._intervalDays="30"),this._ruleSel="trigger";return}this._scheduleType==="sensor_based"&&this._resetTriggerFields(),this._setScheduleType(i.value),this._ruleSel="schedule";return}let n=i.value;i.effect==="combine"?this._combineTrigger(n):this._setSensorRule(n),this._ruleSel="trigger"}_applySuggestion(i){if(i.target==="done_when"){i.entityId!==this._completeWhenEntity&&(this._completeWhenState=""),this._completeWhenEntity=i.entityId,this._ruleSel="completion";return}let n=i.triggerType??"threshold";this._scheduleType==="sensor_based"&&(this._triggerType==="compound"||!!this._triggerEntityId)?this._combineTrigger(n,i.entityId):this._setSensorRule(n,i.entityId),this._ruleSel="trigger"}async _loadObjectDevice(){let i=this._entryId;if(!i||this._objectDevice?.entryId===i)return;let n=null,a=null;try{let l=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"}))?.objects??[]).find(_=>_.entry_id===i);n=l?.object.ha_device_id??null,a=l?.object.area_id??null}catch{}this._entryId===i&&(this._objectDevice={entryId:i,deviceId:n,areaId:a})}async _loadTemplateChoices(){if(this._templateChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._templateChoices=(i?.templates??[]).filter(n=>!n.disabled).flatMap(n=>(n.tasks??[]).map(a=>({...a,template:n.name})))}catch{this._templateChoices=[]}}async _loadCopyChoices(){if(this._copyChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"});this._copyChoices=(i?.objects??[]).flatMap(n=>(n.tasks??[]).filter(a=>!a.battery_fleet_task&&!a.part_ref).map(a=>({entryId:n.entry_id,objectName:n.object.name,task:a,archived:!!(n.object.archived||a.archived)}))).sort((n,a)=>Number(n.archived)-Number(a.archived))}catch{this._copyChoices=[]}}_applyTemplateTask(i){this._name=i.name,this._type=be.includes(i.type)?i.type:"custom";let n=i.interval_days&&i.interval_days>0?String(i.interval_days):"";i.schedule_type==="sensor_based"?(this._scheduleType="sensor_based",this._intervalDays=n):i.schedule_type==="manual"||!n?this._scheduleType="manual":(this._scheduleType="time_based",this._intervalDays=n,this._intervalUnit="days"),i.warning_days!==null&&i.warning_days!==void 0&&(this._warningDays=String(i.warning_days)),this._betaStep="form",this._ruleSel=this._scheduleType==="sensor_based"?"add":"schedule",this._ruleSel==="add"&&(this._addTab="device",this._loadObjectDevice())}async _applyCopy(i){let n=this._entryId,a=this._objectChoices;await this._edit(i.entryId,i.task),this._taskId=null,this._entryId=n,this._objectChoices=a,this._series=[],this._isFleetTask=!1,this._lastPerformed="",this._nfcTagId="",this._onFailDue="",this._onFailPause=[],this._onFailPauseSelf=!1,this._consumesParts={},this._sharedPoolsOpen=!1,this._consumesQtyText={},this._phaseDefs=this._phaseDefs.map(o=>({...o,partId:"",partQty:"",extraParts:[]})),this._adaptiveInitial=ei,this._environmentalInitial="",this._environmentalAttributeInitial="",await Promise.all([this._loadParts(),this._loadForeignPools()]),this._betaStep="form",this._ruleSel="task"}render(){if(!this._open)return s``;let i=this._lang,n=this._taskId?r("edit_task",i):r("new_task",i),a=this._seriesIndex+1<this._series.length,o=this._betaStep;return s`
      <ha-dialog open class="beta-dialog" .headerTitle=${Ft(n)} .accessibleLabel=${Ot(n)}
        .headerSubtitle=${this._series.length>1?r("task_series_position",i).replace("{n}",String(this._seriesIndex+1)).replace("{total}",String(this._series.length)):void 0}
        @closed=${this._close}>
        ${Ht(n)}
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${o==="template"||o==="copy"?s`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${lr} .label=${r("back",i)}
              @click=${()=>{this._betaStep="choose"}}></ha-icon-button>`:u}
        <div class="content beta-content">
          ${this._error?De("error",this._error):u}
          ${this._warning?De("warning",this._warning):u}
          ${o==="choose"?Li(this,i):o==="template"?Vi(this,i):o==="copy"?zi(this,i):Wi(this,i)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${r("cancel",i)}</ha-button>
          ${o==="form"&&a?s`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${r("task_series_skip",i)}
              </ha-button>`:u}
          ${o==="form"?s`<ha-button @click=${this._save} .disabled=${this._loading||Je(this)}>
                ${this._loading?r("saving",i):r(a?"task_series_save_next":"save",i)}
              </ha-button>`:u}
        </div>
      </ha-dialog>
    `}};c._PREVIEW_RELEVANT=new Set(["_open","_scheduleType","_intervalDays","_intervalUnit","_intervalAnchor","_dueDate","_keepsDate","_weekdays","_nth","_nthWeekday","_domDay","_domLastDay","_domBusiness","_calOffset","_calMonths","_calendarEntity","_seasonMonths","_endsMode","_endsCount","_endsUntil","_lastPerformed"]),c.styles=[ut,gt,Ut,Gi],d([E({attribute:!1})],c.prototype,"hass",2),d([E({type:Boolean,attribute:"checklists-enabled"})],c.prototype,"checklistsEnabled",2),d([E({type:Boolean,attribute:"schedule-time-enabled"})],c.prototype,"scheduleTimeEnabled",2),d([E({type:Boolean,attribute:"completion-actions-enabled"})],c.prototype,"completionActionsEnabled",2),d([E({type:Boolean,attribute:"adaptive-feature"})],c.prototype,"adaptiveFeature",2),d([E({type:Boolean,attribute:"seasonal-feature"})],c.prototype,"seasonalFeature",2),d([E({type:Boolean,attribute:"environmental-feature"})],c.prototype,"environmentalFeature",2),d([E({type:Number,attribute:"default-warning-days"})],c.prototype,"defaultWarningDays",2),d([E({attribute:!1})],c.prototype,"mirrorTodoDefault",2),d([E({attribute:!1})],c.prototype,"todoPersonLists",2),d([p()],c.prototype,"_ruleSel",2),d([p()],c.prototype,"_addTab",2),d([p()],c.prototype,"_betaStep",2),d([p()],c.prototype,"_chooserFilter",2),d([p()],c.prototype,"_templateChoices",2),d([p()],c.prototype,"_copyChoices",2),d([p()],c.prototype,"_objectDevice",2),d([p()],c.prototype,"_objectMirror",2),d([p()],c.prototype,"parts",2),d([p()],c.prototype,"_foreignOwners",2),d([p()],c.prototype,"_open",2),d([p()],c.prototype,"_entityPickerFallback",2),d([p()],c.prototype,"_loading",2),d([p()],c.prototype,"_error",2),d([p()],c.prototype,"_warning",2),d([p()],c.prototype,"_entryId",2),d([p()],c.prototype,"_taskId",2),d([p()],c.prototype,"_series",2),d([p()],c.prototype,"_seriesIndex",2),d([p()],c.prototype,"_isFleetTask",2),d([p()],c.prototype,"_objectChoices",2),d([p()],c.prototype,"_name",2),d([p()],c.prototype,"_type",2),d([p()],c.prototype,"_scheduleType",2),d([p()],c.prototype,"_intervalDays",2),d([p()],c.prototype,"_intervalUnit",2),d([p()],c.prototype,"_dueDate",2),d([p()],c.prototype,"_keepsDate",2),d([p()],c.prototype,"_warningDays",2),d([p()],c.prototype,"_earliestCompletionDays",2),d([p()],c.prototype,"_intervalAnchor",2),d([p()],c.prototype,"_weekdays",2),d([p()],c.prototype,"_nth",2),d([p()],c.prototype,"_nthWeekday",2),d([p()],c.prototype,"_domDay",2),d([p()],c.prototype,"_domLastDay",2),d([p()],c.prototype,"_domBusiness",2),d([p()],c.prototype,"_calOffset",2),d([p()],c.prototype,"_calMonths",2),d([p()],c.prototype,"_calendarEntity",2),d([p()],c.prototype,"_seasonMonths",2),d([p()],c.prototype,"_endsMode",2),d([p()],c.prototype,"_endsCount",2),d([p()],c.prototype,"_endsUntil",2),d([p()],c.prototype,"_schedulePreview",2),d([p()],c.prototype,"_schedulePreviewEnded",2),d([p()],c.prototype,"_notes",2),d([p()],c.prototype,"_documentationUrl",2),d([p()],c.prototype,"_customIcon",2),d([p()],c.prototype,"_notifyIcon",2),d([p()],c.prototype,"_notifyTexts",2),d([p()],c.prototype,"_notifyTextsOpen",2),d([p()],c.prototype,"_priority",2),d([p()],c.prototype,"_labels",2),d([p()],c.prototype,"_detailsOpen",2),d([p()],c.prototype,"_mirrorTodoEntities",2),d([p()],c.prototype,"_mirrorTodoMode",2),d([p()],c.prototype,"_completeWhenEntity",2),d([p()],c.prototype,"_completeWhenState",2),d([p()],c.prototype,"_completeWhenAnyTime",2),d([p()],c.prototype,"_completeWhenFor",2),d([p()],c.prototype,"_enabled",2),d([p()],c.prototype,"_triggerEntityId",2),d([p()],c.prototype,"_triggerEntityIds",2),d([p()],c.prototype,"_triggerEntityLogic",2),d([p()],c.prototype,"_triggerAttribute",2),d([p()],c.prototype,"_triggerType",2),d([p()],c.prototype,"_triggerAbove",2),d([p()],c.prototype,"_triggerBelow",2),d([p()],c.prototype,"_triggerEquals",2),d([p()],c.prototype,"_triggerNotEquals",2),d([p()],c.prototype,"_triggerForMinutes",2),d([p()],c.prototype,"_triggerCombinator",2),d([p()],c.prototype,"_triggerTargetValue",2),d([p()],c.prototype,"_triggerDeltaMode",2),d([p()],c.prototype,"_triggerBaselineValue",2),d([p()],c.prototype,"_liveBaselineValue",2),d([p()],c.prototype,"_autoCompleteOnRecovery",2),d([p()],c.prototype,"_holdUntilDone",2),d([p()],c.prototype,"_triggerFromState",2),d([p()],c.prototype,"_triggerToState",2),d([p()],c.prototype,"_triggerTargetChanges",2),d([p()],c.prototype,"_triggerRuntimeHours",2),d([p()],c.prototype,"_triggerDaysBefore",2),d([p()],c.prototype,"_triggerIdleDays",2),d([p()],c.prototype,"_triggerIdleMode",2),d([p()],c.prototype,"_triggerTemplate",2),d([p()],c.prototype,"_templateError",2),d([p()],c.prototype,"_triggerRuntimeMaxSession",2),d([p()],c.prototype,"_triggerOnStates",2),d([p()],c.prototype,"_triggerDetailAttribute",2),d([p()],c.prototype,"_compoundLogic",2),d([p()],c.prototype,"_compoundConditions",2),d([p()],c.prototype,"_suggestedAttributes",2),d([p()],c.prototype,"_availableAttributes",2),d([p()],c.prototype,"_entityDomain",2),d([p()],c.prototype,"_lastPerformed",2),d([p()],c.prototype,"_nfcTagId",2),d([p()],c.prototype,"_requireTagScan",2),d([p()],c.prototype,"_allowSkip",2),d([p()],c.prototype,"_askResult",2),d([p()],c.prototype,"_onFailDue",2),d([p()],c.prototype,"_onFailPause",2),d([p()],c.prototype,"_onFailPauseSelf",2),d([p()],c.prototype,"_siblingTasks",2),d([p()],c.prototype,"_notifyEnabled",2),d([p()],c.prototype,"_readingUnit",2),d([p()],c.prototype,"_readingsOpen",2),d([p()],c.prototype,"_readings",2),d([p()],c.prototype,"_consumesParts",2),d([p()],c.prototype,"_sharedPoolsOpen",2),d([p()],c.prototype,"_consumesQtyText",2),d([p()],c.prototype,"_partsLoadFailed",2),d([p()],c.prototype,"_availableTags",2),d([p()],c.prototype,"_responsibleUserId",2),d([p()],c.prototype,"_assigneePool",2),d([p()],c.prototype,"_rotationStrategy",2),d([p()],c.prototype,"_weekdayAssignees",2),d([p()],c.prototype,"_availableUsers",2),d([p()],c.prototype,"_checklistText",2),d([p()],c.prototype,"_phaseDefs",2),d([p()],c.prototype,"_phaseSeq",2),d([p()],c.prototype,"_requiredCompletion",2),d([p()],c.prototype,"_scheduleTime",2),d([p()],c.prototype,"_scheduleTimeOn",2),d([p()],c.prototype,"_actionService",2),d([p()],c.prototype,"_actionTargetEntity",2),d([p()],c.prototype,"_actionSkipAuto",2),d([p()],c.prototype,"_actionPresent",2),d([p()],c.prototype,"_actionData",2),d([p()],c.prototype,"_actionDataJsonFallback",2),d([p()],c.prototype,"_actionTesting",2),d([p()],c.prototype,"_actionTestResult",2),d([p()],c.prototype,"_actionTestError",2),d([p()],c.prototype,"_quickOn",2),d([p()],c.prototype,"_qcNotes",2),d([p()],c.prototype,"_qcCost",2),d([p()],c.prototype,"_qcDuration",2),d([p()],c.prototype,"_qcFeedback",2),d([p()],c.prototype,"_qcValuesOpen",2),d([p()],c.prototype,"_environmentalEntity",2),d([p()],c.prototype,"_environmentalAttribute",2),d([p()],c.prototype,"_adaptiveEnabled",2),d([p()],c.prototype,"_adaptiveOpen",2),d([p()],c.prototype,"_adaptiveAlpha",2),d([p()],c.prototype,"_adaptiveMin",2),d([p()],c.prototype,"_adaptiveMax",2),d([p()],c.prototype,"_adaptiveSeasonal",2),d([p()],c.prototype,"_adaptivePrediction",2),d([p()],c.prototype,"_phasesOpen",2),d([p()],c.prototype,"_conditionAttrOptions",2);var ot=c;customElements.get("maintenance-task-dialog")||customElements.define("maintenance-task-dialog",ot);export{ot as MaintenanceTaskDialog,K as applyTypeFields,fe as typeFieldsFromConfig};
