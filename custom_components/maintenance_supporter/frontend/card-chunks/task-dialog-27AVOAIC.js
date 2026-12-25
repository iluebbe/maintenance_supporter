/*! maintenance_supporter frontend 2.129.0 */
import{a as B}from"/maintenance_supporter_cardfiles/card-chunks/chunk-EL7NEOJ5.js";import{a as Bt,c as Vt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-XUDKQIFV.js";import{a as It,b as St}from"/maintenance_supporter_cardfiles/card-chunks/chunk-T7OVI5P6.js";import{a as F,b as Et,c as ne,d as kt,e as wt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-I7NRVAEJ.js";import{a as Tt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-32VAAQ44.js";import{a as qt,b as Mt,c as Be,d as Ut}from"/maintenance_supporter_cardfiles/card-chunks/chunk-S435DVOZ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-FQRACL6P.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-E7GSF3AX.js";import{a as $e,b as re}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MBUEH57T.js";import{d as Ct}from"/maintenance_supporter_cardfiles/card-chunks/chunk-DWH7LT46.js";import{a as At,b as Rt,g as Ht,h as Ft,i as ve}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6G35ZTJM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-NXH5OJBI.js";import{d as Ot,e as Pt,f as Dt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-QYYV6WOY.js";import{a as Le}from"/maintenance_supporter_cardfiles/card-chunks/chunk-62HRAKGM.js";import{a as x,b}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ISMIQ64G.js";import{a as be}from"/maintenance_supporter_cardfiles/card-chunks/chunk-HBKQIJO5.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-CNM56VAL.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MOHCFU5A.js";import{b as pe,c as ee,d as mt,e as G,f as Me,g as K,h as Y,i as Ue,j as ue}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import{a as jt,b as Wt,d as Lt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-P7KXQIEC.js";import{b as je}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UBQDJLZV.js";import{a as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7ESXGTBK.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-N3XLG5FU.js";import{a as We,b as Nt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6CDZI5VQ.js";import{a as fe}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UJ6U2KBR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-3VHZDKCZ.js";import{a as ye}from"/maintenance_supporter_cardfiles/card-chunks/chunk-DOAN5QNN.js";import{a as k,b as _}from"/maintenance_supporter_cardfiles/card-chunks/chunk-2EPCRIMZ.js";import{O as yt,P as Q,Q as te,R as ge,S as w,V as me,W as he,_ as vt,a as d,b as M,ba as U,e as o,h as p,j as _e,ka as j,la as ft,oa as ie,qa as bt,sa as $t,ta as xt,w as ht,x as r}from"/maintenance_supporter_cardfiles/card-chunks/chunk-H7CBNCH3.js";function C(e){let t=typeof e=="string"?[e]:Array.isArray(e)?e:[],i=new Set,n=[];for(let a of t){if(typeof a!="string")continue;let s=a.trim(),l=s.toLowerCase();!s||i.has(l)||(i.add(l),n.push(s))}return n}function Ve(e){if(e.length)return e.length===1?e[0]:[...e]}var zt=`
`;function N(e){return C(e).join(zt)}function T(e){return C((e??"").split(zt))}function Gt(){return{type:"threshold",attribute:"",above:"",below:"",equals:"",notEquals:"",forMinutes:"0",targetValue:"",deltaMode:!1,fromState:"",toState:"",targetChanges:"",runtimeHours:"",onStates:"",daysBefore:"0",idleDays:"7",idleMode:"no_change",template:""}}function xe(e){return{type:e.type||"threshold",attribute:e.attribute||"",above:e.trigger_above?.toString()??"",below:e.trigger_below?.toString()??"",equals:e.trigger_equals?.toString()??"",notEquals:e.trigger_not_equals?.toString()??"",forMinutes:e.trigger_for_minutes?.toString()??"0",targetValue:e.trigger_target_value?.toString()??"",deltaMode:e.trigger_delta_mode||!1,fromState:N(e.trigger_from_state),toState:N(e.trigger_to_state),targetChanges:e.trigger_target_changes?.toString()??"",runtimeHours:e.trigger_runtime_hours?.toString()??"",onStates:N(e.trigger_on_states),daysBefore:e.trigger_days_before?.toString()??"0",idleDays:e.trigger_idle_days?.toString()??"7",idleMode:e.trigger_idle_mode==="unavailable"?"unavailable":"no_change",template:typeof e.value_template=="string"?e.value_template:""}}function J(e,t){if(t.type==="template"){e.value_template=t.template.trim();return}t.attribute&&(e.attribute=t.attribute);let i=parseInt(t.forMinutes,10);if(t.type==="threshold"){let n=parseFloat(t.above);isNaN(n)||(e.trigger_above=n);let a=parseFloat(t.below);isNaN(a)||(e.trigger_below=a);let s=parseFloat(t.equals);isNaN(s)||(e.trigger_equals=s);let l=parseFloat(t.notEquals);isNaN(l)||(e.trigger_not_equals=l),isNaN(i)||(e.trigger_for_minutes=i)}else if(t.type==="counter"){let n=parseFloat(t.targetValue);isNaN(n)||(e.trigger_target_value=n),e.trigger_delta_mode=t.deltaMode}else if(t.type==="state_change"){let n=Ve(T(t.fromState));n!==void 0&&(e.trigger_from_state=n);let a=Ve(T(t.toState));a!==void 0&&(e.trigger_to_state=a);let s=parseInt(t.targetChanges,10);isNaN(s)||(e.trigger_target_changes=s),isNaN(i)||(e.trigger_for_minutes=i)}else if(t.type==="runtime"){let n=parseFloat(t.runtimeHours);isNaN(n)||(e.trigger_runtime_hours=n);let a=T(t.onStates);a.length>0&&(e.trigger_on_states=a)}else if(t.type==="due_date"){let n=parseInt(t.daysBefore,10);e.trigger_days_before=isNaN(n)?0:n}else if(t.type==="idle"){let n=parseInt(t.idleDays,10);e.trigger_idle_days=isNaN(n)||n<1?7:n,t.idleMode==="unavailable"&&(e.trigger_idle_mode="unavailable")}}function ze(e){let t={type:e.type};return J(t,e),t}var dn=new Set(["template_missing","template_too_long","template_invalid","template_not_boolean","template_admin_only"]);function Kt(e){let t=typeof e=="object"&&e!==null?e:{};return dn.has(t.translation_key??t.error?.translation_key??"")}var Yt=M`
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
`;var Te=["cleaning","inspection","replacement","calibration","service","reading","custom"],Qt=["time_based","weekdays","nth_weekday","day_of_month","calendar","sensor_based","one_time","manual"],O=["weekdays","nth_weekday","day_of_month","calendar"],Ee=["time_based","one_time",...O],Jt=["threshold","counter","state_change","runtime","due_date","idle","template"],V=(e,t)=>r(e==="due_date"?"trigger_type_due_date":e==="idle"?"trigger_type_idle":e==="template"?"trigger_type_template":e,t),Xt=[...Jt,"compound"],Zt=Jt.filter(e=>e!=="template"),q=ue;var ke={due_soon:["task","object","days","due","days_since"],due_today:["task","object","due","days_since"],overdue:["task","object","days","due","days_since"],triggered:["task","object","detail","days_since"],completed:["task","object","reason","person"]},we=Object.keys(ke),Ge={due_today:"notify_texts_due_today_hint",triggered:"notify_texts_detail_hint",completed:"notify_texts_completed_hint"},cn=120,_n=500;function ei(e,t){return Array.from(e).slice(0,t).join("")}function Ke(e){let t={};for(let i of we){let n=e?.[i];if(!n||typeof n!="object")continue;let a={},s=typeof n.title=="string"?n.title:"",l=typeof n.message=="string"?n.message:"",u=ei(s.split(/\s+/).filter(Boolean).join(" "),cn).trim(),g=ei(l.replace(/\r\n/g,`
`).trim(),_n).trim();u&&(a.title=u),g&&(a.message=g),(a.title||a.message)&&(t[i]=a)}return Object.keys(t).length?t:null}function Ye(e){let t=Ke(e);return t?we.filter(i=>t[i]):[]}function Qe(e){return Array.from({length:7},(t,i)=>j(i,e,"short"))}function ti(e){let t=Qe(e.lang);return o`
    <div class="weekday-chips ${e.cls??""}" role="group" aria-label=${e.label??""}>
      ${t.map((i,n)=>{let a=e.selected.includes(n);return o`
          <button
            type="button"
            class="weekday-chip ${a?"selected":""}"
            data-day=${n}
            aria-pressed=${a?"true":"false"}
            ?disabled=${!!e.disabled?.includes(n)}
            @click=${()=>e.onToggle(n)}
          >${i}</button>`})}
    </div>`}var Ar=M`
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
`;var ii="by_weekday";function X(e,t){return Array.from({length:7},(n,a)=>{let s=e?.[a];return typeof s=="string"&&t.includes(s)?s:null})}function ni(e,t,i){return e.map((n,a)=>a!==t?n:n===i?null:i)}function pn(e){return e.flatMap((t,i)=>t?[]:[i])}function ri(e,t){let i=pn(e);if(!i.length)return"";let n=Qe(t);return r("rotation_weekday_rest",t).replace("{days}",i.map(a=>n[a]).join(", "))}var ai=new Set(["unavailable","unknown"]);function ae(e,t){if(!e||ai.has(e.state))return null;let i=t?e.attributes?.[t]:e.state,n=i==null?"":String(i);return n===""||ai.has(n)?null:n}var Je=e=>e.trim().toLowerCase(),Ie=e=>e.map(Je).sort().join(`
`);function si(e,t){return e?.type?{type:e.type,entityIds:ne(e),from:C(e.trigger_from_state),to:C(e.trigger_to_state),changes:e.trigger_target_changes||1,...e.attribute?{attribute:e.attribute}:{},triggered:t}:null}function oi(e){let t=parseInt(e||"1",10);return Number.isFinite(t)?t:1}function un(e,t){return!t||t.type!=="state_change"||t.entityIds.join(`
`)!==e.entityIds.join(`
`)?!0:!(Ie(t.from)===Ie(T(e.from))&&Ie(t.to)===Ie(T(e.to))&&t.changes===oi(e.changes)&&(t.attribute||"")===(e.attribute||""))&&!t.triggered}function li(e,t,i){let n=new Set(T(t.to).map(Je));if(!n.size||T(t.from).length||oi(t.changes)!==1||!un(t,i))return null;let a=t.entityIds.filter(s=>{let l=ae(e?.[s],t.attribute);return l!==null&&n.has(Je(l))});return t.entityLogic==="all"&&a.length<t.entityIds.length?null:a[0]??null}function di(e){try{let t=JSON.parse(e);return t&&typeof t=="object"&&!Array.isArray(t)?t:null}catch{return null}}function ci(e){return Xe(e)||!e._actionService.trim()?"":e._actionDataJsonFallback.trim()}function Ze(e){let t=ci(e);return!t||di(t)?null:r("err_invalid_value",e._lang).replace("{field}",()=>r("on_complete_action_data",e._lang))}function _i(e){let t=ci(e);return(t?di(t):null)??{...e._actionData}}function pi(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return{error:r("action_test_bad_format",e._lang),showMs:5e3};let[i,n]=t.split(".");if(!e.hass?.services?.[i]?.[n])return{error:r("action_test_unknown_service",e._lang).replace("{service}",t),showMs:8e3};let a=e._actionTargetEntity.trim();if(a){let l=a.split(".")[0];if(l!==i&&!new Set(["homeassistant","scene","notify","persistent_notification"]).has(i))return{error:r("action_test_domain_mismatch",e._lang).replace("{service}",t).replace("{domain}",i).replace("{entity}",a).replace("{entity_domain}",l).replace("{suggestion}",`${l}.${n}`),showMs:8e3};if(!e.hass.states?.[a])return{error:r("action_test_entity_missing",e._lang).replace("{entity}",a),showMs:8e3}}let s=Ze(e);return s!==null?{error:s,showMs:8e3}:{error:null,showMs:5e3}}function Xe(e){let t=e._actionService.trim();if(!t||!/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(t))return null;let[i,n]=t.split("."),a=e.hass?.services?.[i]?.[n]?.fields;return!a||Object.keys(a).length===0?null:Object.entries(a).map(([s,l])=>({name:s,required:!!l.required,selector:l.selector||{text:{}}}))}function gn(e){let t=e._actionTargetStored;return t?Object.entries(t).some(([i,n])=>i==="entity_id"?Array.isArray(n)&&n.length>1:Array.isArray(n)?n.length>0:!!n):!1}function mn(e){let t=e._actionTargetStored||{},i=a=>(Array.isArray(a)?a:[a]).filter(s=>typeof s=="string"&&!!s),n=e.hass;return[...i(t.entity_id).map(a=>F(e.hass,a)),...i(t.device_id).map(a=>n.devices?.[a]?.name_by_user||n.devices?.[a]?.name||a),...i(t.area_id).map(a=>n.areas?.[a]?.name||a),...i(t.floor_id).map(a=>n.floors?.[a]?.name||a),...i(t.label_id)].join(", ")}function ui(e,t){if(!e.completionActionsEnabled&&!e._actionPresent)return p;let i=Xe(e);return o`
    ${S({cls:"ca-section",header:r("on_complete_action_title",t)},o`
      <p class="field-help">${r("on_complete_action_desc",t)}</p>
      <ha-service-picker
        .hass=${e.hass}
        .value=${e._actionService}
        @value-changed=${n=>{let a=e._actionService;e._actionService=n.detail.value||"";let s=Xe(e);if(s){let l=new Set(s.map(u=>u.name));e._actionData=Object.fromEntries(Object.entries(e._actionData).filter(([u])=>l.has(u)))}else e._actionService!==a&&(e._actionData={})}}
      ></ha-service-picker>
      <ha-form
        .hass=${e.hass}
        .schema=${[{name:"target_entity",selector:{entity:{}}}]}
        .data=${{target_entity:e._actionTargetEntity}}
        .computeLabel=${()=>r("on_complete_action_target",t)}
        @value-changed=${n=>{let a=n.detail.value;e._actionTargetEntity=a.target_entity||""}}
      ></ha-form>
      ${gn(e)&&e._actionTargetEntity.trim()===e._actionTargetInitial?o`<p class="field-help ca-target-more">${r("on_complete_action_target_more",t).replace("{targets}",mn(e))}</p>`:p}
      <p class="field-help ca-domain-hint">
        ${r("on_complete_action_target_hint",t)}
      </p>
      ${f({cls:"ca-skip-auto",checked:e._actionSkipAuto,onChange:n=>{e._actionSkipAuto=n.target.checked}},o`<span>${r("on_complete_action_skip_auto",t)}</span>`)}
      ${i?o`
            <ha-form
              class="ca-data-form"
              .hass=${e.hass}
              .schema=${i}
              .data=${e._actionData}
              @value-changed=${n=>{e._actionData={...n.detail.value}}}
            ></ha-form>
          `:o`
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
        ${e._actionTestResult==="ok"?o`<span class="ca-test-ok">${r("on_complete_action_test_success",t)}</span>`:p}
        ${e._actionTestResult==="error"?o`<div class="ca-test-error-block">
              <span class="ca-test-error">${r("on_complete_action_test_failed",t)}</span>
              ${e._actionTestError?o`<div class="ca-test-error-detail">${e._actionTestError}</div>`:p}
            </div>`:p}
      </div>
    `)}

  `}var A={alpha:"0.3",min:"7",max:"365"};function gi(...e){return JSON.stringify(e)}var mi=gi(!1,A.alpha,A.min,A.max,!0,!0);function se(e){return gi(e._adaptiveEnabled,e._adaptiveAlpha,e._adaptiveMin,e._adaptiveMax,e._adaptiveSeasonal,e._adaptivePrediction)}function et(e){return se(e)!==e._adaptiveInitial}function hi(e){return e._environmentalEntity!==e._environmentalInitial||e._environmentalAttribute!==e._environmentalAttributeInitial}function oe(){return{entityIds:"",...Gt(),carry:{}}}var hn=new Set(["entity_id","entity_ids","type","attribute","trigger_above","trigger_below","trigger_equals","trigger_not_equals","trigger_for_minutes","trigger_target_value","trigger_delta_mode","trigger_from_state","trigger_to_state","trigger_target_changes","trigger_runtime_hours","trigger_on_states","trigger_days_before","trigger_idle_days","trigger_idle_mode"]);function yn(e){return{entityIds:ne(e).join(", "),...xe(e),carry:Object.fromEntries(Object.entries(e).filter(([i])=>!hn.has(i)&&!i.startsWith("_")))}}function yi(e){let t=e.entityIds.split(",").map(n=>n.trim()).filter(Boolean);if(t.length===0)return null;let i={...e.carry||{},entity_id:t[0],entity_ids:t,type:e.type};return J(i,e),i}function tt(e,t){e._weekdays=t?.kind==="weekdays"?[...t.weekdays??[]]:[],e._nth=t?.kind==="nth_weekday"?String(t.nth??1):"1",e._nthWeekday=t?.kind==="nth_weekday"?String(t.weekday??5):"5",e._domDay=t?.kind==="day_of_month"&&(t.day??1)>=1?String(t.day??1):"1",e._domLastDay=t?.kind==="day_of_month"&&t.day===-1,e._domBusiness=t?.kind==="day_of_month"&&t.business===!0,e._calMonths=(t?.kind==="day_of_month"||t?.kind==="nth_weekday")&&Array.isArray(t.months)?[...t.months]:[],e._hadCalMonths=e._calMonths.length>0,e._calendarEntity=t?.kind==="calendar"&&t.entity_id||"",e._calOffset=t?.offset?String(t.offset):"0",e._seasonMonths=Array.isArray(t?.season_months)?[...t.season_months]:[];let i=t?.ends;i&&typeof i.count=="number"?(e._endsMode="count",e._endsCount=String(i.count),e._endsUntil=""):i&&typeof i.until=="string"?(e._endsMode="until",e._endsUntil=i.until,e._endsCount=""):(e._endsMode="never",e._endsCount="",e._endsUntil="")}function vi(e,t){e._openedRule=si(t.trigger_config,t.trigger_active===!0),e._isFleetTask=t.battery_fleet_task===!0,e._name=t.name,e._type=t.type,e._scheduleType=t.schedule_type,e._intervalDays=t.interval_days!=null?String(t.interval_days):"",e._intervalUnit=t.interval_unit||"days",e._dueDate=t.due_date||"",e._keepsDate=t.schedule_type==="sensor_based"&&!!t.due_date,tt(e,t.schedule),e._keptSchedule=t.schedule_type==="sensor_based"&&O.includes(t.schedule?.kind??"")?t.schedule:null,e._warningDays=t.warning_days.toString(),e._earliestCompletionDays=t.earliest_completion_days!=null?String(t.earliest_completion_days):"",e._intervalAnchor=t.interval_anchor||"completion",e._notes=t.notes||"",e._documentationUrl=t.documentation_url||"",e._customIcon=t.custom_icon||"",e._notifyIcon=t.notify_icon||"",e._notifyTexts=Object.fromEntries(Object.entries(t.notification_texts??{}).map(([s,l])=>[s,{...l}])),e._notifyTextsOpen=Ye(e._notifyTexts).length>0,e._priority=t.priority||"normal",e._labels=(t.labels||[]).join(", "),e._mirrorTodoEntities=[...t.mirror_todo_entities||[]],e._mirrorTodoMode=e._mirrorTodoEntities.length?"own":t.mirror_todo_use_default===!1?"none":"default",e._completeWhenEntity=t.complete_when?.entity_id||"",e._completeWhenState=t.complete_when?.to_state||"",e._completeWhenAnyTime=!!t.complete_when?.any_time,e._completeWhenFor=t.complete_when?.for_minutes?String(t.complete_when.for_minutes):"",e._enabled=t.enabled!==!1,e._lastPerformed=t.last_performed||"",e._loadedLastPerformed=e._lastPerformed,e._nfcTagId=t.nfc_tag_id||"",e._requireTagScan=!!t.require_tag_scan,e._allowSkip=t.allow_skip!==!1,e._askResult=Ot(t),e._onFailDue=e._askResult&&t.on_fail?.due||"",e._onFailPause=e._onFailDue?[...t.on_fail?.pause??[]]:[],e._onFailPauseSelf=!!e._onFailDue&&t.on_fail?.pause_self===!0,e._notifyEnabled=t.notify_enabled!==!1,e._readingUnit=t.reading_unit||"",e._readings=(t.readings||[]).map(s=>({...s})),e._readingsOpen=!!e._readingUnit||e._readings.length>0,e._consumesParts=Object.fromEntries((t.consumes_parts||[]).map(s=>[ve(s),{...s}])),e._sharedPoolsOpen=bn(e),e._consumesQtyText={},e._responsibleUserId=t.responsible_user_id||null,e._loadedResponsibleUserId=e._responsibleUserId,e._assigneePool=[...t.assignee_pool||[]],e._rotationStrategy=t.rotation_strategy||"",e._weekdayAssignees=X(t.weekday_assignees,e._assigneePool),e._checklistText=(t.checklist||[]).join(`
`),e._phaseDefs=Object.entries(t.phases||{}).map(([s,l])=>{let{name:u,checklist:g,consumes_parts:v,required_completion_fields:y,...m}=l,h=l.consumes_parts||[],$=h.findIndex(I=>!I.entry_id),R=$>=0?h[$]:void 0;return{id:s,name:l.name||s,checklistText:(l.checklist||[]).join(`
`),partId:R?.part_id||"",partQty:R?.quantity!=null?String(R.quantity):"",reqOverride:l.required_completion_fields!==void 0,reqFields:[...l.required_completion_fields||[]],extraParts:h.filter((I,L)=>L!==$).map(I=>({...I})),carry:m}}),e._phasesOpen=e._phaseDefs.length>0,e._phaseSeq=[...t.phase_sequence||[]],e._requiredCompletion=[...t.required_completion_fields||[]],e._scheduleTime=t.schedule_time||"",e._scheduleTimeOn=!!t.schedule_time;let i=t.on_complete_action;if(i&&i.service){e._actionService=i.service;let s=i.target?.entity_id;e._actionTargetEntity=Array.isArray(s)?s[0]||"":s||"",e._actionTargetStored=i.target&&typeof i.target=="object"?JSON.parse(JSON.stringify(i.target)):null,e._actionTargetInitial=e._actionTargetEntity,e._actionData=i.data&&typeof i.data=="object"?{...i.data}:{},e._actionDataJsonFallback="",e._actionSkipAuto=i.skip_auto===!0,e._actionPresent=!0}else e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1;let n=t.quick_complete_defaults;e._quickOn=Tt(t),e._qcNotes=n?.notes||"",e._qcCost=n?.cost!=null?String(n.cost):"",e._qcDuration=n?.duration!=null?String(n.duration):"",e._qcFeedback=n?.feedback||"",e._qcValuesOpen=$n(e);let a=t.adaptive_config||{};if(e._environmentalEntity=a.environmental_entity||"",e._environmentalAttribute=a.environmental_attribute||"",e._environmentalInitial=e._environmentalEntity,e._environmentalAttributeInitial=e._environmentalAttribute,e._adaptiveEnabled=!!a.enabled,e._adaptiveOpen=e._adaptiveEnabled,e._adaptiveAlpha=a.ewa_alpha?.toString()??A.alpha,e._adaptiveMin=a.min_interval_days?.toString()??A.min,e._adaptiveMax=a.max_interval_days?.toString()??A.max,e._adaptiveSeasonal=a.seasonal_enabled!==!1,e._adaptivePrediction=a.sensor_prediction_enabled!==!1,e._adaptiveInitial=se(e),e._adaptiveWasEnabled=e._adaptiveEnabled,t.trigger_config){let s=t.trigger_config;e._triggerEntityId=kt(s)||"",e._triggerEntityIds=ne(s),e._triggerEntityLogic=s.entity_logic||"any",Se(e,xe(s)),e._triggerCombinator=s.trigger_combinator==="all"?"all":"any",e._triggerBaselineValue=s.trigger_baseline_value?.toString()||"",e._liveBaselineValue=t.trigger_baseline_value??null,e._autoCompleteOnRecovery=s.auto_complete_on_recovery||!1,e._holdUntilDone=s.trigger_hold_until_done===!0,e._triggerRuntimeMaxSession=s.trigger_runtime_max_session_seconds?.toString()||"",e._triggerDetailAttribute=s.detail_attribute||"",s.type==="compound"?(e._compoundLogic=Et(s),e._compoundConditions=(s.conditions||[]).map(yn)):(e._compoundLogic="AND",e._compoundConditions=[])}else Ce(e);e._detailsOpen=e._priority!=="normal"||!!e._labels.trim()||!!e._documentationUrl.trim()||!!e._customIcon}function fi(e){e._openedRule=null,e._detailsOpen=!1,e._name="",e._type="custom",e._scheduleType="time_based",e._intervalDays="30",e._intervalUnit="days",e._dueDate="",e._keepsDate=!1,e._keptSchedule=null,e._warningDays=String(e.defaultWarningDays),e._earliestCompletionDays="",e._intervalAnchor="completion",e._weekdays=[],e._nth="1",e._nthWeekday="5",e._domDay="1",e._domLastDay=!1,e._domBusiness=!1,e._calOffset="0",e._calMonths=[],e._hadCalMonths=!1,e._calendarEntity="",e._seasonMonths=[],e._endsMode="never",e._endsCount="",e._endsUntil="",e._notes="",e._documentationUrl="",e._customIcon="",e._notifyIcon="",e._notifyTexts={},e._notifyTextsOpen=!1,e._priority="normal",e._labels="",e._mirrorTodoEntities=[],e._mirrorTodoMode="default",e._completeWhenEntity="",e._completeWhenState="",e._completeWhenAnyTime=!1,e._completeWhenFor="",e._enabled=!0,e._lastPerformed="",e._nfcTagId="",e._requireTagScan=!1,e._allowSkip=!0,e._askResult=!1,e._onFailDue="",e._onFailPause=[],e._onFailPauseSelf=!1,e._notifyEnabled=!0,e._readingUnit="",e._readings=[],e._readingsOpen=!1,e._consumesParts={},e._sharedPoolsOpen=!1,e._consumesQtyText={},e._responsibleUserId=null,e._assigneePool=[],e._rotationStrategy="",e._weekdayAssignees=[null,null,null,null,null,null,null],e._checklistText="",e._phaseDefs=[],e._phasesOpen=!1,e._phaseSeq=[],e._requiredCompletion=[],e._scheduleTime="",e._scheduleTimeOn=!1,e._environmentalEntity="",e._environmentalAttribute="",e._environmentalInitial="",e._environmentalAttributeInitial="",e._adaptiveEnabled=!1,e._adaptiveOpen=!1,e._adaptiveAlpha=A.alpha,e._adaptiveMin=A.min,e._adaptiveMax=A.max,e._adaptiveSeasonal=!0,e._adaptivePrediction=!0,e._adaptiveInitial=se(e),e._adaptiveWasEnabled=!1,e._actionService="",e._actionTargetEntity="",e._actionTargetStored=null,e._actionTargetInitial="",e._actionData={},e._actionDataJsonFallback="",e._actionSkipAuto=!1,e._actionPresent=!1,e._actionTesting=!1,e._actionTestResult="",e._actionTestError="",e._quickOn=!1,e._qcNotes="",e._qcCost="",e._qcDuration="",e._qcFeedback="",e._qcValuesOpen=!1,Ce(e)}function le(e){return{type:e._triggerType,attribute:e._triggerAttribute,above:e._triggerAbove,below:e._triggerBelow,equals:e._triggerEquals,notEquals:e._triggerNotEquals,forMinutes:e._triggerForMinutes,targetValue:e._triggerTargetValue,deltaMode:e._triggerDeltaMode,fromState:e._triggerFromState,toState:e._triggerToState,targetChanges:e._triggerTargetChanges,runtimeHours:e._triggerRuntimeHours,onStates:e._triggerOnStates,daysBefore:e._triggerDaysBefore,idleDays:e._triggerIdleDays,idleMode:e._triggerIdleMode,template:e._triggerTemplate}}function Se(e,t){e._triggerType=t.type,e._triggerAttribute=t.attribute,e._triggerAbove=t.above,e._triggerBelow=t.below,e._triggerEquals=t.equals,e._triggerNotEquals=t.notEquals,e._triggerForMinutes=t.forMinutes,e._triggerTargetValue=t.targetValue,e._triggerDeltaMode=t.deltaMode,e._triggerFromState=t.fromState,e._triggerToState=t.toState,e._triggerTargetChanges=t.targetChanges,e._triggerRuntimeHours=t.runtimeHours,e._triggerOnStates=t.onStates,e._triggerDaysBefore=t.daysBefore,e._triggerIdleDays=t.idleDays,e._triggerIdleMode=t.idleMode,e._triggerTemplate=t.template}function Ce(e){e._triggerEntityId="",e._triggerEntityIds=[],e._triggerEntityLogic="any",e._suggestedAttributes=[],e._availableAttributes=[],e._entityDomain="",Se(e,oe()),e._triggerCombinator="any",e._triggerBaselineValue="",e._liveBaselineValue=null,e._autoCompleteOnRecovery=!1,e._holdUntilDone=!1,e._triggerRuntimeMaxSession="",e._triggerDetailAttribute="",e._compoundLogic="AND",e._compoundConditions=[]}function vn(e){return e._scheduleType==="one_time"&&!e._dueDate}function it(e){return e._scheduleType==="time_based"&&!(parseInt(e._intervalDays,10)>0)}function nt(e){return e._scheduleType==="weekdays"&&e._weekdays.length===0}function fn(e){return e._scheduleType==="sensor_based"&&e._triggerType==="template"&&!e._triggerTemplate.trim()}function rt(e){return!e._name.trim()||vn(e)||it(e)||nt(e)||fn(e)}function P(e){return at(e)?e._dueDate:""}function at(e){return e._keepsDate&&e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)}function W(e){return e._scheduleType==="sensor_based"&&!(parseInt(e._intervalDays,10)>0)?e._keptSchedule:null}function bi(e){return{type:e._triggerType,trigger_target_changes:e._triggerTargetChanges===""?void 0:Number(e._triggerTargetChanges),trigger_from_state:T(e._triggerFromState),trigger_to_state:T(e._triggerToState)}}function $i(e){return It(bi(e))}function Ae(e){return St(bi(e))}function st(e){let t=parseFloat(e._triggerAbove),i=parseFloat(e._triggerBelow);return!isNaN(t)&&!isNaN(i)&&i>t}function Re(e,t){let i={};if(t.length>1&&(i.entity_logic=e._triggerEntityLogic),e._triggerType==="counter"&&e._triggerDeltaMode&&e._triggerBaselineValue){let n=parseFloat(e._triggerBaselineValue);!isNaN(n)&&n>=0&&(i.trigger_baseline_value=n)}else if(e._triggerType==="runtime"&&e._triggerRuntimeMaxSession){let n=parseInt(e._triggerRuntimeMaxSession,10);!isNaN(n)&&n>0&&(i.trigger_runtime_max_session_seconds=n)}return i}function bn(e){return Object.values(e._consumesParts).some(t=>!!t.entry_id)}function ot(e){return{notes:!!e._qcNotes.trim(),cost:!isNaN(parseFloat(e._qcCost)),duration:be(e._qcDuration)!==null,photo:!1,user:!0}}function $n(e){let t=ot(e);return t.notes||t.cost||t.duration||!!e._qcFeedback}function lt(e){return Ut(e.hass,e._mirrorTodoMode,e.mirrorTodoDefault,e._mirrorTodoEntities,e._objectMirrorLists,e.todoPersonLists,{responsible_user_id:e._responsibleUserId,assignee_pool:e._assigneePool})}function He(e){let t=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[];return{name:e._name,enabled:e._enabled,typeLabel:r(e._type,e._lang),scheduleType:e._scheduleType,keptKind:W(e)?.kind??"",intervalDays:e._intervalDays,intervalUnit:e._intervalUnit,intervalAnchor:e._intervalAnchor,dueDate:e._scheduleType==="sensor_based"?P(e):e._dueDate,weekdays:e._weekdays,nth:e._nth,nthWeekday:e._nthWeekday,domDay:e._domDay,domLastDay:e._domLastDay,domBusiness:e._domBusiness,calOffset:e._calOffset,calMonths:e._calMonths,calendarEntity:e._calendarEntity?F(e.hass,e._calendarEntity):"",warningDays:e._warningDays,trigger:le(e),triggerEntityIds:t,triggerUnit:wt(e.hass,{trigger_config:{type:e._triggerType,entity_id:t[0]}}),triggerCombinator:e._triggerCombinator,entityLogic:e._triggerEntityLogic,compoundLogic:e._compoundLogic,compoundCount:e._compoundConditions.length,compoundEntityIds:e._compoundConditions.flatMap(i=>i.entityIds.split(",").map(n=>n.trim()).filter(Boolean)),completeWhenEntity:e._completeWhenEntity,completeWhenState:e._completeWhenState,completeWhenFor:e._completeWhenFor,completeWhenAnyTime:e._completeWhenAnyTime,quickOn:e._quickOn,requiredCount:e._requiredCompletion.length,allowSkip:e._allowSkip,requireTagScan:e._requireTagScan,askResult:e._askResult,completesOnRecovery:e._autoCompleteOnRecovery&&!e._holdUntilDone,checklistCount:e.checklistsEnabled?e._checklistText.split(`
`).filter(i=>i.trim()).length:0,partsCount:Object.keys(e._consumesParts).length,responsibleUserId:e._responsibleUserId,pool:e._assigneePool,rotation:e._rotationStrategy,notifyEnabled:e._notifyEnabled,ownTexts:Ye(e._notifyTexts).length>0,mirrorLists:lt(e).lists}}function xi(e){if(et(e)){let t=parseInt(e._adaptiveMin,10),i=parseInt(e._adaptiveMax,10);if(!isNaN(t)&&!isNaN(i)&&t>i)return`${r("adaptive_min_interval",e._lang)} > ${r("adaptive_max_interval",e._lang)}`}if(e._triggerType==="threshold"&&st(e))return r("trigger_hint_overlap",e._lang);if(e.completionActionsEnabled||e._actionPresent){let t=Ze(e);if(t!==null)return t}return e._scheduleType==="calendar"&&!e._calendarEntity.trim().startsWith("calendar.")?r("calendar_entity_required",e._lang):null}function Ti(e){let t={...e._consumesParts};for(let i of Object.keys(t)){let n=e._consumesQtyText[i];if(n===void 0)continue;let a=parseFloat(n.replace(",","."));if(!Number.isFinite(a)||a<q[0]||a>q[1]){let s=l=>w(l,e._lang,{maximumFractionDigits:2});return e._error=r("settings_value_out_of_range",e._lang).replace("{min}",s(q[0])).replace("{max}",s(q[1])),!1}t[i]={...t[i],quantity:a}}return e._consumesParts=t,!0}function Ei(e){return e._completeWhenEntity&&parseInt(e._completeWhenFor,10)>ee[1]?r("settings_value_out_of_range",e._lang).replace("{min}","1").replace("{max}",w(ee[1],e._lang)):null}function ki(e){let t={type:e._taskId?"maintenance_supporter/task/update":"maintenance_supporter/task/create",entry_id:e._entryId,name:e._name,task_type:e._type,schedule_type:e._scheduleType,warning_days:Number.isNaN(parseInt(e._warningDays,10))?e.defaultWarningDays:Math.max(0,parseInt(e._warningDays,10))},i=e._earliestCompletionDays.trim();if(t.earliest_completion_days=i===""?null:Math.max(0,parseInt(i,10)||0),e._taskId&&(t.task_id=e._taskId),e._scheduleType==="one_time")t.due_date=e._dueDate||null,t.interval_days=null;else if(O.includes(e._scheduleType))t.schedule={...wi(e),...Fe(e)},t.interval_days=null,e._taskId&&(t.due_date=null);else{let s=P(e);if(e._taskId&&(t.due_date=s||null),s&&(t.schedule={kind:"one_time",due_date:s}),e._scheduleType!=="manual"&&e._intervalDays)t.interval_days=parseInt(e._intervalDays,10),t.interval_unit=e._intervalUnit,t.interval_anchor=e._intervalAnchor,t.schedule={kind:"interval",...Fe(e)};else{e._taskId&&(t.interval_days=null,t.interval_anchor="completion");let l=W(e);l?t.schedule={...l}:e._taskId&&!s&&e._scheduleType==="sensor_based"&&(t.schedule=null)}}t.notes=e._notes||null,t.documentation_url=e._documentationUrl||null,t.custom_icon=e._customIcon||null,t.notify_icon=e._notifyIcon.trim()||null,t.notification_texts=Ke(e._notifyTexts),t.priority=e._priority,t.labels=e._labels.split(",").map(s=>s.trim()).filter(Boolean);let n=lt(e);t.mirror_todo_entities=n.entities,t.mirror_todo_use_default=n.useDefault,t.enabled=e._enabled,(!e._taskId||e._lastPerformed!==e._loadedLastPerformed)&&(t.last_performed=e._lastPerformed||null),t.nfc_tag_id=e._nfcTagId||null,t.require_tag_scan=e._requireTagScan,t.allow_skip=e._allowSkip,t.ask_result=e._askResult,t.on_fail=Dt(e._askResult,{due:e._onFailDue,pause:e._onFailPause,pauseSelf:e._onFailPauseSelf});let a=parseInt(e._completeWhenFor,10);t.complete_when=e._completeWhenEntity&&e._completeWhenState.trim()?{entity_id:e._completeWhenEntity,to_state:e._completeWhenState.trim(),...e._completeWhenAnyTime?{any_time:!0}:{},...a>0?{for_minutes:a}:{}}:null,t.notify_enabled=e._notifyEnabled,t.reading_unit=e._readingUnit.trim()||null,t.readings=Ft(e._readings);{let s={};for(let u of e._phaseDefs){if(!u.name.trim())continue;let g={...u.carry,name:u.name.trim()},v=u.checklistText.split(`
`).map(m=>m.trim()).filter(Boolean);v.length&&(g.checklist=v);let y=[];if(u.partId){let m=parseFloat(u.partQty);y.push({part_id:u.partId,quantity:Number.isFinite(m)&&m>0?m:1})}for(let m of u.extraParts)y.push(m.entry_id?{part_id:m.part_id,quantity:m.quantity,entry_id:m.entry_id}:{part_id:m.part_id,quantity:m.quantity});y.length&&(g.consumes_parts=y),u.reqOverride&&(g.required_completion_fields=[...u.reqFields]),s[u.id]=g}let l=e._phaseSeq.filter(u=>u in s);t.phases=Object.keys(s).length&&l.length?s:null,t.phase_sequence=t.phases?l:null}if((e.parts.length||e._foreignOwners.length)&&(t.consumes_parts=Object.values(e._consumesParts).map(s=>s.entry_id?{part_id:s.part_id,quantity:s.quantity,entry_id:s.entry_id}:{part_id:s.part_id,quantity:s.quantity})),(!e._taskId||e._responsibleUserId!==e._loadedResponsibleUserId)&&(t.responsible_user_id=e._responsibleUserId),t.assignee_pool=e._assigneePool,t.required_completion_fields=e._requiredCompletion,t.rotation_strategy=e._assigneePool.length>=2&&e._rotationStrategy?e._rotationStrategy:null,t.weekday_assignees=t.rotation_strategy?X(e._weekdayAssignees,e._assigneePool):null,e._scheduleType==="sensor_based"&&e._triggerType==="compound"){let s=e._compoundConditions.map(yi).filter(l=>l!==null);if(s.length>0){let l={type:"compound",compound_logic:e._compoundLogic,conditions:s};e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),e._triggerDetailAttribute&&(l.detail_attribute=e._triggerDetailAttribute),t.trigger_config=l}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerType==="template"){let s=e._triggerTemplate.trim();if(s){let l={type:"template",value_template:s};e._holdUntilDone?l.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),t.trigger_config=l}else e._taskId&&(t.trigger_config=null)}else if(e._scheduleType==="sensor_based"&&e._triggerEntityId){let s=e._triggerEntityIds.length>0?e._triggerEntityIds:[e._triggerEntityId],l={entity_id:s[0],entity_ids:s,type:e._triggerType};J(l,le(e)),e._holdUntilDone&&Ae(e)?l.trigger_hold_until_done=!0:e._autoCompleteOnRecovery&&(l.auto_complete_on_recovery=!0),e._triggerCombinator==="all"&&(l.trigger_combinator="all"),e._triggerDetailAttribute&&(l.detail_attribute=e._triggerDetailAttribute),Object.assign(l,Re(e,s)),t.trigger_config=l}else e._taskId&&(t.trigger_config=null);if(e.scheduleTimeEnabled&&Ee.includes(e._scheduleType)){let s=e._scheduleTimeOn?e._scheduleTime.trim():"";t.schedule_time=/^([01]\d|2[0-3]):[0-5]\d$/.test(s)?s:null}if(e.checklistsEnabled){let s=e._checklistText.split(`
`).map(l=>l.trim()).filter(Boolean).slice(0,100);t.checklist=s.length?s:null}if(e.completionActionsEnabled||e._actionPresent){let s=e._actionService.trim();if(s&&/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(s)){let l={service:s},u=e._actionTargetEntity.trim();e._actionTargetStored&&u===e._actionTargetInitial?l.target=JSON.parse(JSON.stringify(e._actionTargetStored)):u&&(l.target={entity_id:u});let g=_i(e);Object.keys(g).length>0&&(l.data=g),e._actionSkipAuto&&(l.skip_auto=!0),t.on_complete_action=l}else t.on_complete_action=null}{let s={};e._qcNotes.trim()&&(s.notes=e._qcNotes.trim());let l=parseFloat(e._qcCost);isNaN(l)||(s.cost=l);let u=be(e._qcDuration);u!==null&&(s.duration=u),e._qcFeedback&&(s.feedback=e._qcFeedback),t.quick_complete_defaults=e._quickOn?s:null}return t}function wi(e){let t=a=>{let s=parseInt(e._calOffset,10)||0;return s&&(a.offset=Math.max(-K,Math.min(s,K))),a},i=a=>((e._calMonths.length||e._hadCalMonths)&&(a.months=[...e._calMonths].sort((s,l)=>s-l)),t(a));if(e._scheduleType==="weekdays")return t({kind:"weekdays",weekdays:[...e._weekdays].sort((a,s)=>a-s)});if(e._scheduleType==="nth_weekday")return i({kind:"nth_weekday",nth:parseInt(e._nth,10),weekday:parseInt(e._nthWeekday,10)});if(e._scheduleType==="calendar")return t({kind:"calendar",entity_id:e._calendarEntity.trim()});let n={kind:"day_of_month",day:e._domLastDay?-1:parseInt(e._domDay,10)||1};return e._domBusiness&&(n.business=!0),i(n)}function Fe(e){let t={};if(e._seasonMonths.length&&(t.season_months=[...e._seasonMonths].sort((i,n)=>i-n)),e._endsMode==="count"){let i=parseInt(e._endsCount,10);i>=1&&(t.ends={count:i})}else e._endsMode==="until"&&e._endsUntil&&(t.ends={until:e._endsUntil});return t}function Ii(e){if(e._scheduleType==="one_time")return e._dueDate?{kind:"one_time",due_date:e._dueDate}:null;if(e._scheduleType==="calendar"&&!e._calendarEntity.trim())return null;if(O.includes(e._scheduleType))return{...wi(e),...Fe(e)};let t=parseInt(e._intervalDays,10);if(P(e))return{kind:"one_time",due_date:P(e)};let i=W(e);return i?{...i}:e._scheduleType==="manual"||!t||t<=0?null:{kind:"interval",every:t,unit:e._intervalUnit,anchor:e._intervalAnchor,...Fe(e)}}function Si(e,t){return{type:"maintenance_supporter/task/set_environmental_entity",entry_id:e._entryId,task_id:t,environmental_entity:e._environmentalEntity||null,environmental_attribute:e._environmentalAttribute||null}}function Ci(e,t){let i=parseFloat(e._adaptiveAlpha),n=parseInt(e._adaptiveMin,10),a=parseInt(e._adaptiveMax,10);return{type:"maintenance_supporter/task/set_adaptive",entry_id:e._entryId,task_id:t,enabled:e._adaptiveEnabled,...i>=Y[0]&&i<=Y[1]?{ewa_alpha:i}:{},...!isNaN(n)&&n>=1?{min_interval_days:n}:{},...!isNaN(a)&&a>=1?{max_interval_days:a}:{},seasonal_enabled:e._adaptiveSeasonal,sensor_prediction_enabled:e._adaptivePrediction}}var Oe=["sensor","binary_sensor","number","input_number","input_boolean","counter","switch","climate","vacuum","cover","fan","light","water_heater","humidifier","media_player","weather","air_quality","valve","lawn_mower","lock","plant","input_select","select","input_datetime","date","datetime","timer","update"],Ai=["sensor"];var D=class extends _e{constructor(){super(...arguments);this.label="";this.values=[];this.lang="en";this.max=8;this._chips=[];this._draft="";this._reported="[]";this._onInput=i=>{i.stopPropagation(),!this._full&&(this._draft=i.target.value??"",this._report())};this._onKeydown=i=>{if(i.key==="Enter"){if(!this._draft.trim())return;i.preventDefault(),this._commitDraft()}else i.key==="Backspace"&&this._draft===""&&this._chips.length&&(i.preventDefault(),this._chips=this._chips.slice(0,-1),this._report())}}willUpdate(i){if(!i.has("values"))return;let n=C(this.values);JSON.stringify(n)!==this._reported&&(this._chips=n,this._draft="",this._reported=JSON.stringify(n))}_report(){let i=C([...this._chips,this._draft]),n=JSON.stringify(i);n!==this._reported&&(this._reported=n,this.dispatchEvent(new CustomEvent("states-changed",{detail:{value:i},bubbles:!0,composed:!0})))}get _full(){return this._chips.length>=this.max}_commitDraft(){if(this._full||!this._draft.trim()){this._draft="";return}this._chips=C([...this._chips,this._draft]),this._draft="",this._report()}_remove(i){this._chips=this._chips.filter((n,a)=>a!==i),this._report(),this.updateComplete.then(()=>this.focus())}focus(){this.shadowRoot?.querySelector("ms-textfield")?.shadowRoot?.querySelector("input, ha-input")?.focus()}render(){let i=this._full,n=r("remove",this.lang);return o`
      ${i?o`<div class="label-only">${this.label}</div>`:o`<ms-textfield
            .label=${this.label}
            .value=${this._draft}
            @input=${this._onInput}
            @change=${a=>a.stopPropagation()}
            @keydown=${this._onKeydown}
            @focusout=${()=>this._commitDraft()}
          ></ms-textfield>`}
      ${this._chips.length?o`
          <div class="chips" role="list" aria-label=${this.label}>
            ${this._chips.map((a,s)=>o`
              <span class="chip" role="listitem">
                <span class="chip-text">${a}</span>
                <button type="button" class="chip-x" aria-label="${n}: ${a}" title="${n}: ${a}"
                  @click=${()=>this._remove(s)}>✕</button>
              </span>`)}
          </div>`:p}
    `}};D.styles=M`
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
  `,d([k()],D.prototype,"label",2),d([k({attribute:!1})],D.prototype,"values",2),d([k()],D.prototype,"lang",2),d([k({type:Number})],D.prototype,"max",2),d([_()],D.prototype,"_chips",2),d([_()],D.prototype,"_draft",2);customElements.get("ms-state-chips")||customElements.define("ms-state-chips",D);function H(e,t,i){return o`<section class="form-section ${e}">
    <h3 class="section-title">${t}</h3>
    ${i}
  </section>`}function Ri(e,t){return e._entityPickerFallback||!t.entityId?o`
      <ms-textfield
        label=${t.label}
        .value=${t.value}
        @input=${i=>t.onInput(i.target.value)}
      ></ms-textfield>
    `:o`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId}}}]}
      .data=${{s:t.value}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput((i.detail.value.s||"").trim())}
    ></ha-form>
  `}function Z(e,t){return e._entityPickerFallback||!t.entityId?o`
      <ms-state-chips
        class="state-chips"
        .label=${t.label}
        .lang=${e._lang}
        .values=${T(t.value)}
        @states-changed=${i=>t.onInput(N(i.detail.value))}
      ></ms-state-chips>
    `:o`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:T(t.value)}}
      .computeLabel=${()=>t.label}
      @value-changed=${i=>t.onInput(N(C(i.detail.value.s).slice(0,8)))}
    ></ha-form>
  `}function Pe(e,t){let i=e._lang;return e._entityPickerFallback||!t.entityId?o`
      <ms-state-chips
        class="state-chips on-states"
        .label=${r("runtime_on_states",i)}
        .lang=${i}
        .max=${1/0}
        .values=${T(t.value)}
        @states-changed=${n=>t.onInput(N(n.detail.value))}
      ></ms-state-chips>
    `:o`
    <ha-form
      class="state-picker-form"
      .hass=${e.hass}
      .schema=${[{name:"s",selector:{state:{entity_id:t.entityId,multiple:!0}}}]}
      .data=${{s:T(t.value)}}
      .computeLabel=${()=>r("runtime_on_states",i)}
      @value-changed=${n=>t.onInput(N(n.detail.value.s))}
    ></ha-form>
  `}function de(e,t){let i=e._lang;return t.available.length>0?o`
      <div class="select-row">
        ${x()?p:o`<label>${t.label}</label>`}
        ${b({label:t.label,value:t.value,onChange:n=>t.onSelect(n.target.value)},o`
          <option value="" ?selected=${!t.value}>${r("use_entity_state",i)}</option>
          ${t.suggested.map(n=>o`<option value=${n} ?selected=${n===t.value}>${n} ★</option>`)}
          ${t.available.filter(n=>!t.suggested.includes(n.name)).map(n=>o`<option value=${n.name} ?selected=${n.name===t.value}>${n.name}${n.numeric?"":" (non-numeric)"}</option>`)}
        `)}
      </div>
    `:o`
    <ms-textfield
      label="${t.label}"
      .value=${t.value}
      @input=${n=>t.onSelect(n.target.value.trim())}
    ></ms-textfield>
  `}function De(e,t,i,n){return o`
    <div class="select-row idle-mode">
      ${x()?p:o`<label>${r("idle_mode",e)}</label>`}
      ${b({label:r("idle_mode",e),value:i,onChange:a=>n({idleMode:a.target.value==="unavailable"?"unavailable":"no_change"})},o`
        <option value="no_change" ?selected=${i==="no_change"}>${r("idle_mode_no_change",e)}</option>
        <option value="unavailable" ?selected=${i==="unavailable"}>${r("idle_mode_unavailable",e)}</option>
      `)}
    </div>
    <ms-textfield class="idle-days" label="${r("idle_days",e)}" type="number" step="1"
      min=${Me[0]} max=${Me[1]} .value=${t}
      @input=${a=>n({idleDays:a.target.value})}></ms-textfield>
    <div class="field-help">${r(i==="unavailable"?"idle_help_unavailable":"idle_help_no_change",e)}</div>
  `}function Ne(e){let t=e._lang;return o`
    <div class="select-row">
      ${x()?p:o`<label>${r("interval_unit",t)}</label>`}
      ${b({label:r("interval_unit",t),value:e._intervalUnit,onChange:i=>e._intervalUnit=i.target.value},o`
        ${["days","weeks","months","years"].map(i=>o`<option value=${i} ?selected=${i===e._intervalUnit}>${r("unit_"+i,t)}</option>`)}
      `)}
    </div>`}function Hi(e){let t=e._lang;return o`
    <div class="select-row">
      ${x()?p:o`<label>${r("compound_logic",t)}</label>`}
      ${b({label:r("compound_logic",t),value:e._compoundLogic,onChange:i=>e._compoundLogic=i.target.value},o`
        <option value="AND" ?selected=${e._compoundLogic==="AND"}>${r("compound_logic_and",t)}</option>
        <option value="OR" ?selected=${e._compoundLogic==="OR"}>${r("compound_logic_or",t)}</option>
      `)}
    </div>
    <div class="field-help">${r("compound_help",t)}</div>
    ${e._compoundConditions.length===0?o`<div class="field-help">${r("compound_no_conditions",t)}</div>`:e._compoundConditions.map((i,n)=>xn(e,i,n))}
    <button type="button" class="secondary-btn" @click=${()=>e._addCondition()}>
      + ${r("compound_add_condition",t)}
    </button>
  `}function xn(e,t,i){let n=e._lang,a=i+1;return o`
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
      ${e._entityPickerFallback?o`
        <ms-textfield
          label="${r("entity_id",n)} (${r("comma_separated",n)})"
          .value=${t.entityIds}
          @input=${s=>e._patchCondition(i,{entityIds:s.target.value})}
        ></ms-textfield>
      `:o`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"condition_entities",selector:{entity:{multiple:!0,domain:Oe}}}]}
        .data=${{condition_entities:t.entityIds.split(",").map(s=>s.trim()).filter(Boolean)}}
        .computeLabel=${()=>r("entity_id",n)}
        @value-changed=${s=>{let l=(s.detail.value.condition_entities||[]).filter(Boolean);e._patchCondition(i,{entityIds:l.join(", ")})}}
      ></ha-form>`}
      ${Tn(e,t,i)}
      <div class="select-row">
        ${x()?p:o`<label>${r("trigger_type",n)}</label>`}
        ${b({label:r("trigger_type",n),value:t.type,onChange:s=>e._patchCondition(i,{type:s.target.value})},o`
          ${Zt.map(s=>o`<option value=${s} ?selected=${s===t.type}>${V(s,n)}</option>`)}
        `)}
      </div>
      ${En(e,t,i)}
    </div>
  `}function Tn(e,t,i){let n=t.entityIds.split(",")[0]?.trim()||"",a=n?e._conditionAttrOptions[n]:void 0;return de(e,{label:r("attribute_optional",e._lang),value:t.attribute,suggested:a?.suggested??[],available:a?.available??[],onSelect:s=>e._patchCondition(i,{attribute:s})})}function En(e,t,i){let n=e._lang;if(t.type==="threshold")return o`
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
    `;if(t.type==="counter")return o`
      <ms-textfield label="${r("target_value",n)}" type="number" .value=${t.targetValue}
        @input=${a=>e._patchCondition(i,{targetValue:a.target.value})}></ms-textfield>
      ${f({checked:t.deltaMode,onChange:a=>e._patchCondition(i,{deltaMode:a.target.checked})},o`${r("delta_mode",n)}`)}
    `;if(t.type==="state_change"){let a=t.entityIds.split(",")[0]?.trim()||"";return o`
      ${Z(e,{label:r("from_state_optional",n),value:t.fromState,entityId:a,onInput:s=>e._patchCondition(i,{fromState:s})})}
      ${Z(e,{label:r("to_state_optional",n),value:t.toState,entityId:a,onInput:s=>e._patchCondition(i,{toState:s})})}
      <ms-textfield label="${r("target_changes",n)}" type="number" .value=${t.targetChanges}
        @input=${s=>e._patchCondition(i,{targetChanges:s.target.value})}></ms-textfield>
      <ms-textfield label="${r("for_minutes",n)}" type="number" .value=${t.forMinutes}
        @input=${s=>e._patchCondition(i,{forMinutes:s.target.value})}></ms-textfield>
    `}if(t.type==="runtime"){let a=t.entityIds.split(",")[0]?.trim()||"";return o`
      <ms-textfield label="${r("runtime_hours",n)}" type="number" .value=${t.runtimeHours}
        @input=${s=>e._patchCondition(i,{runtimeHours:s.target.value})}></ms-textfield>
      ${Pe(e,{value:t.onStates,entityId:a,onInput:s=>e._patchCondition(i,{onStates:s})})}
    `}return t.type==="due_date"?o`
      <ms-textfield label="${r("days_before",n)}" type="number" step="1"
        min=${G[0]} max=${G[1]} .value=${t.daysBefore}
        @input=${a=>e._patchCondition(i,{daysBefore:a.target.value})}></ms-textfield>
    `:t.type==="idle"?De(n,t.idleDays,t.idleMode,a=>e._patchCondition(i,a)):p}var kn="{{ states('sensor.filter_hours') | float(0) > 500 }}";function wn(e){let t=Array.isArray(e)?e.filter(i=>i!=null&&i!=="").join(", "):e!==null&&typeof e=="object"||e==null?"":String(e);return me(t)}function Pi(e){return e._triggerType==="template"?[]:e._triggerType==="compound"?e._compoundConditions.flatMap(t=>t.entityIds.split(",").map(i=>i.trim()).filter(Boolean)):(e._triggerEntityIds.length?e._triggerEntityIds:[e._triggerEntityId]).filter(Boolean)}function Di(e){if(!e._open||e._betaStep!=="form"||e._ruleSel!=="trigger"||e._scheduleType!=="sensor_based")return[];let t=[];if(e._triggerType==="compound")for(let i of e._compoundConditions){let n=i.entityIds.split(",")[0]?.trim()||"";n&&t.push(n)}return t.push(...Pi(e)),(e.environmentalFeature||e._environmentalInitial)&&e._environmentalEntity&&t.push(e._environmentalEntity),t}function Ni(e,t){return e._scheduleType!=="sensor_based"?p:H("trigger-section",r("task_section_trigger",t),o`
        ${In(e)}
        ${e._scheduleType==="sensor_based"&&(e.environmentalFeature||e._environmentalInitial)?o`
          ${e._entityPickerFallback?o`
            <ms-textfield
              label="${r("environmental_entity_optional",t)}"
              helper="${r("environmental_entity_helper",t)}"
              .value=${e._environmentalEntity}
              @input=${i=>e._environmentalEntity=i.target.value.trim()}
            ></ms-textfield>
          `:o`
          <ha-form
            class="entity-picker-form"
            .hass=${e.hass}
            .schema=${[{name:"environmental_entity",selector:{entity:{domain:Ai}}}]}
            .data=${{environmental_entity:e._environmentalEntity}}
            .computeLabel=${()=>r("environmental_entity_optional",t)}
            .computeHelper=${()=>r("environmental_entity_helper",t)}
            @value-changed=${i=>{e._environmentalEntity=(i.detail.value.environmental_entity||"").trim()}}
          ></ha-form>`}
          ${e._environmentalEntity?On(e,t):p}
        `:p}
  `)}function In(e){if(e._scheduleType!=="sensor_based")return p;let t=e._lang,i=e._triggerType==="compound",n=e._triggerType==="template",a=!!e.hass?.user?.is_admin,s=Xt.filter(l=>l!=="template"||a||n);return o`
    <div class="select-row">
      ${x()?p:o`<label>${r("trigger_type",t)}</label>`}
      ${b({label:r("trigger_type",t),value:e._triggerType,onChange:l=>{e._triggerType=l.target.value,e._dropSeededInterval(),e._seedUpdateRule()}},o`
        ${s.map(l=>o`<option value=${l} ?selected=${l===e._triggerType}>${V(l,t)}</option>`)}
      `)}
    </div>
    ${i?Hi(e):n?Sn(e,t,a):o`
      ${e._entityPickerFallback?o`
        <ms-textfield
          label="${r("entity_id",t)} (${r("comma_separated",t)})"
          .value=${e._triggerEntityIds.length>0?e._triggerEntityIds.join(", "):e._triggerEntityId}
          @input=${l=>{let g=l.target.value.split(",").map(v=>v.trim()).filter(Boolean);e._triggerEntityId=g[0]||"",e._triggerEntityIds=g,e._seedUpdateRule(),g[0]&&e._fetchEntityAttributes(g[0])}}
        ></ms-textfield>
      `:o`
      <ha-form
        class="entity-picker-form"
        .hass=${e.hass}
        .schema=${[{name:"trigger_entities",selector:{entity:{multiple:!0,domain:Oe}}}]}
        .data=${{trigger_entities:e._triggerEntityIds.length>0?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[]}}
        .computeLabel=${()=>r("entity_id",t)}
        @value-changed=${l=>{let u=(l.detail.value.trigger_entities||[]).filter(Boolean);e._triggerEntityId=u[0]||"",e._triggerEntityIds=u,e._seedUpdateRule(),u[0]?e._fetchEntityAttributes(u[0]):e._fetchEntityAttributes("")}}
      ></ha-form>`}
      ${e._triggerEntityIds.length>1?o`
        <div class="select-row">
          ${x()?p:o`<label>${r("entity_logic",t)}</label>`}
          ${b({label:r("entity_logic",t),value:e._triggerEntityLogic,onChange:l=>e._triggerEntityLogic=l.target.value},o`
            <option value="any" ?selected=${e._triggerEntityLogic==="any"}>${r("entity_logic_any",t)}</option>
            <option value="all" ?selected=${e._triggerEntityLogic==="all"}>${r("entity_logic_all",t)}</option>
          `)}
        </div>
      `:p}
      ${de(e,{label:r("attribute_optional",t),value:e._triggerAttribute,suggested:e._suggestedAttributes,available:e._availableAttributes,onSelect:l=>e._triggerAttribute=l})}
      ${Cn(e)}
      ${An(e)}
    `}
    ${Fn(e,t)}
    ${Ae(e)?Hn(e,t):o`
      ${f({checked:e._autoCompleteOnRecovery,onChange:l=>e._autoCompleteOnRecovery=l.target.checked},o`${r("auto_complete_on_recovery",t)}`)}
      <div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>
    `}
    <ms-textfield
      label="${r("safety_interval",t)}"
      type="number"
      .value=${e._intervalDays}
      @input=${l=>e._intervalDays=l.target.value}
    ></ms-textfield>
    ${e._intervalDays?Ne(e):p}
    ${e._intervalDays?o`
          <div class="select-row">
            ${x()?p:o`<label>${r("trigger_combinator",t)}</label>`}
            ${b({label:r("trigger_combinator",t),value:e._triggerCombinator,onChange:l=>e._triggerCombinator=l.target.value},o`
              <option value="any" ?selected=${e._triggerCombinator==="any"}>${r("trigger_combinator_any",t)}</option>
              <option value="all" ?selected=${e._triggerCombinator==="all"}>${r("trigger_combinator_all",t)}</option>
            `)}
          </div>
        `:p}
  `}function Sn(e,t,i){return o`
    <ms-textfield
      class="template-field"
      multiline
      rows="4"
      label=${r("trigger_type_template",t)}
      .value=${e._triggerTemplate}
      ?disabled=${!i}
      @input=${n=>{e._triggerTemplate=n.target.value,e._templateError=""}}
    ></ms-textfield>
    ${e._templateError?o`<div class="template-error" role="alert">${e._templateError}</div>`:p}
    ${i?o`<div class="field-help template-help">${r("trigger_template_help",t)} <code>${kn}</code></div>`:o`<div class="field-help template-admin-only">${r("trigger_template_admin_only",t)}</div>`}
  `}function Cn(e){let t=e._lang;return e._triggerType==="threshold"?o`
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
        min=${pe[0]}
        max=${pe[1]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${Oi(e,t)}
    `:e._triggerType==="counter"?o`
      <ms-textfield
        label="${r("target_value",t)}"
        type="number"
        step="any"
        .value=${e._triggerTargetValue}
        @input=${i=>e._triggerTargetValue=i.target.value}
      ></ms-textfield>
      ${f({checked:e._triggerDeltaMode,onChange:i=>e._triggerDeltaMode=i.target.checked},o`${r("delta_mode",t)}`)}
      ${e._triggerDeltaMode?o`
            <ms-textfield
              label="${r("baseline_start_value",t)}"
              type="number"
              step="any"
              .value=${e._triggerBaselineValue}
              @input=${i=>e._triggerBaselineValue=i.target.value}
            ></ms-textfield>
            <div class="field-help">
              ${e._taskId?r("baseline_start_help_edit",t):r("baseline_start_help",t)}
              ${e._taskId&&e._liveBaselineValue!=null?o`<div class="baseline-effective">
                    ${r("baseline_current_effective",t).replace("{value}",String(e._liveBaselineValue))}
                  </div>`:p}
            </div>
          `:p}
    `:e._triggerType==="state_change"?o`
      ${Z(e,{label:r("from_state_optional",t),value:e._triggerFromState,entityId:e._triggerEntityId,onInput:i=>e._triggerFromState=i})}
      <div class="field-help">${r("state_value_help",t)}</div>
      ${Z(e,{label:r("to_state_optional",t),value:e._triggerToState,entityId:e._triggerEntityId,onInput:i=>e._triggerToState=i})}
      <div class="field-help">${r("state_several_help",t)}</div>
      ${Rn(e,t)}
      <ms-textfield
        label="${r("target_changes",t)}"
        type="number"
        min=${mt[0]}
        .value=${e._triggerTargetChanges}
        @input=${i=>e._triggerTargetChanges=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("target_changes_help",t)}</div>
      ${(e._triggerTargetChanges||"1")==="1"&&(e._triggerFromState||e._triggerToState)?o`<div class="field-help">${r("state_latch_help",t)}</div>`:p}
      <ms-textfield
        label="${r("for_at_least_minutes",t)}"
        type="number"
        min=${pe[0]}
        .value=${e._triggerForMinutes}
        @input=${i=>e._triggerForMinutes=i.target.value}
      ></ms-textfield>
      ${Oi(e,t)}
      <div class="field-help">${r("for_minutes_state_help",t)}</div>
    `:e._triggerType==="runtime"?o`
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
      ${Pe(e,{value:e._triggerOnStates,entityId:e._triggerEntityId,onInput:i=>e._triggerOnStates=i})}
      <div class="field-help">${r("runtime_on_states_help",t)}</div>
    `:e._triggerType==="idle"?De(t,e._triggerIdleDays,e._triggerIdleMode,i=>{i.idleDays!==void 0&&(e._triggerIdleDays=i.idleDays),i.idleMode!==void 0&&(e._triggerIdleMode=i.idleMode)}):e._triggerType==="due_date"?o`
      <ms-textfield
        label="${r("days_before",t)}"
        type="number"
        step="1"
        min=${G[0]}
        max=${G[1]}
        .value=${e._triggerDaysBefore}
        @input=${i=>e._triggerDaysBefore=i.target.value}
      ></ms-textfield>
      <div class="field-help">${r("days_before_help",t)}</div>
    `:p}function An(e){if(e._triggerType==="compound")return p;let t=e._triggerType==="threshold"&&st(e)?o`<div class="trigger-live-hint warn">${r("trigger_hint_overlap",e._lang)}</div>`:p,i=e._triggerEntityId||e._triggerEntityIds[0];if(!i||!e.hass?.states)return t;let n=e.hass.states[i];if(!n)return t;let a=e._lang,s=n.attributes?.unit_of_measurement,l=e._triggerAttribute?n.attributes?.[e._triggerAttribute]:n.state,u=typeof l=="number"?l:parseFloat(String(l)),g=l!=="unknown"&&l!=="unavailable"&&l!=null&&!isNaN(u),v=h=>w(h,a,{maximumFractionDigits:1}),y=h=>he(v(h),typeof s=="string"?s:"",a),m=[];if(e._triggerType==="threshold"){let h=parseFloat(e._triggerAbove),$=parseFloat(e._triggerBelow),R=parseFloat(e._triggerEquals),I=parseFloat(e._triggerNotEquals);if([h,$,R,I].every(L=>isNaN(L)))return p;g&&m.push(r("trigger_hint_now",a).replace("{value}",y(u))),isNaN(h)||m.push(r("trigger_hint_above",a).replace("{target}",y(h))),isNaN($)||m.push(r("trigger_hint_below",a).replace("{target}",y($))),isNaN(R)||m.push(r("trigger_hint_equals",a).replace("{target}",y(R))),isNaN(I)||m.push(r("trigger_hint_not_equals",a).replace("{target}",y(I)))}else if(e._triggerType==="counter"){let h=parseFloat(e._triggerTargetValue);if(isNaN(h))return p;e._triggerDeltaMode?e._taskId?m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):g?m.push(r("trigger_hint_counter_delta",a).replace("{value}",y(u)).replace("{due}",y(u+h)).replace("{target}",y(h))):m.push(r("trigger_hint_counter_delta_edit",a).replace("{target}",y(h))):(g&&m.push(r("trigger_hint_now",a).replace("{value}",y(u))),m.push(r("trigger_hint_counter_abs",a).replace("{target}",y(h))))}else if(e._triggerType==="runtime"){let h=parseFloat(e._triggerRuntimeHours);if(isNaN(h))return p;m.push(r("trigger_hint_runtime",a).replace("{hours}",v(h))),m.push(r("trigger_hint_state_now",a).replace("{value}",Fi(e,i)))}else if(e._triggerType==="state_change"){let h=e._triggerAttribute||null,$=L=>B(e.hass,i,L,h),R=parseInt(e._triggerTargetChanges,10)||1,I=te(T(e._triggerToState).map($),a);m.push((I?r("trigger_hint_state_change_to",a).replace("{state}",I):r("trigger_hint_state_change",a)).replace("{count}",String(R))),m.push(r("trigger_hint_state_now",a).replace("{value}",Fi(e,i)))}else if(e._triggerType==="due_date"){let h=parseInt(e._triggerDaysBefore,10)||0;m.push(h===0?r("trigger_hint_due_date_same_day",a):yt("trigger_hint_due_date","trigger_hint_due_date_one",h,a,"days"));let $=l==null?"":String(l);$&&!isNaN(Date.parse($))&&m.push(r("trigger_hint_due_date_now",a).replace("{date}",U($,a)))}return m.length?o`<div class="trigger-live-hint">${m.join(" ")}</div>${t}`:t}function Fi(e,t){let i=e.hass.states[t],n=e._triggerAttribute||null,a=ae(i,n);return a!==null?B(e.hass,t,a,n):B(e.hass,t,i&&ae(i)===null?i.state:"unknown")}function Rn(e,t){if(e._triggerCombinator==="all"&&parseInt(e._intervalDays,10)>0)return p;let i=e._triggerAttribute,n=e._triggerEntityIds.length?e._triggerEntityIds:e._triggerEntityId?[e._triggerEntityId]:[],a=li(e.hass?.states,{entityIds:n,from:e._triggerFromState,to:e._triggerToState,changes:e._triggerTargetChanges,attribute:i,entityLogic:e._triggerEntityLogic},e._taskId?e._openedRule:null);if(!a)return p;let s=parseInt(e._triggerForMinutes,10)>0,l=r(s?"state_rule_starts_due_hold":"state_rule_starts_due",t).replace("{name}",F(e.hass,a)).replace("{state}",B(e.hass,a,ae(e.hass?.states?.[a],i)??"",i));return o`<div class="trigger-live-hint starts-due" role="status">${l}</div>`}function Oi(e,t){let i=parseInt(e._triggerForMinutes,10);return!Number.isFinite(i)||i<120?p:o`<div class="field-help hold-readable">= ${ge(i,t)}</div>`}function Hn(e,t){let i=e._holdUntilDone?"hold":e._autoCompleteOnRecovery?"done":"ok",n={ok:"trigger_end_ok",done:"trigger_end_done",hold:"trigger_end_hold"},a=u=>{e._autoCompleteOnRecovery=u==="done",e._holdUntilDone=u==="hold"},s=$i(e),l=r(s?"trigger_end":e._triggerType==="due_date"?"trigger_end_date":e._triggerType==="template"?"trigger_end_template":"trigger_end_value",t);return o`
    <div class="trigger-end" role="radiogroup" aria-label=${l}>
      <div class="field-label">${l}</div>
      ${Object.keys(n).map(u=>o`
        <label class="trigger-end-option">
          <input type="radio" name="trigger-end" value=${u} .checked=${i===u} @change=${()=>a(u)} />
          ${r(n[u],t)}
        </label>
      `)}
      ${i==="done"?o`<div class="field-help">${r("auto_complete_on_recovery_help",t)}</div>`:p}
      ${i==="hold"?o`<div class="field-help">${r(s?"trigger_end_hold_help":"trigger_end_hold_help_level",t)}</div>`:p}
    </div>
  `}function Fn(e,t){let i=Pi(e);if(!i.length)return p;let n=e.hass?.states??{},a=new Map;for(let g of i)for(let v of e._conditionAttrOptions[g]?.available??[])a.has(v.name)||a.set(v.name,wn(n[g]?.attributes?.[v.name]));let s=e._triggerDetailAttribute;s&&!a.has(s)&&a.set(s,"");let l=r("trigger_detail_attribute",t),u=a.size?o`
      <div class="select-row">
        ${x()?p:o`<label>${l}</label>`}
        ${b({label:l,cls:"detail-attribute-select",value:s,onChange:g=>e._triggerDetailAttribute=g.target.value},o`
          <option value="" ?selected=${!s}>${r("trigger_detail_none",t)}</option>
          ${[...a.entries()].sort(([g],[v])=>g.localeCompare(v)).map(([g,v])=>o`<option value=${g} ?selected=${g===s}>${v?`${g}: ${v}`:g}</option>`)}
        `)}
      </div>`:o`
      <ms-textfield class="detail-attribute-input" label=${l} .value=${s}
        @input=${g=>e._triggerDetailAttribute=g.target.value.trim()}></ms-textfield>`;return o`${u}<div class="field-help">${r("trigger_detail_attribute_help",t)}</div>`}function On(e,t){let i=e._conditionAttrOptions[e._environmentalEntity];return de(e,{label:r("environmental_attribute_optional",t),value:e._environmentalAttribute,suggested:i?.suggested??[],available:i?.available??[],onSelect:n=>e._environmentalAttribute=n})}var Pn=["weekdays","nth_weekday","day_of_month","calendar"],Dn=["time_based",...Pn,"one_time"],Nn=["threshold","counter","state_change","runtime","due_date","idle","template","compound"],qn={time_based:"mdi:calendar-sync",weekdays:"mdi:calendar-week",nth_weekday:"mdi:calendar-today",day_of_month:"mdi:calendar-month",calendar:"mdi:calendar-star",one_time:"mdi:calendar-check",manual:"mdi:gesture-tap",sensor_based:"mdi:calendar-sync"},ct={threshold:"mdi:gauge",counter:"mdi:counter",state_change:"mdi:state-machine",runtime:"mdi:timer-outline",due_date:"mdi:calendar-alert",idle:"mdi:sleep",template:"mdi:code-braces",compound:"mdi:set-center"};function Mi(e){return qn[e]??"mdi:calendar"}var Mn={days:"day",weeks:"week",months:"month",years:"year"};function Un(e,t,i){return Q(e,Mn[t]??"day",i)}function E(e,t){return Object.entries(t).reduce((i,[n,a])=>i.split(`{${n}}`).join(a),e)}function Ui(e,t){let i=t,n={offset:parseInt(e.calOffset??"0",10)||0,months:e.calMonths},a=()=>{let s=parseInt(e.intervalDays,10);return Number.isFinite(s)&&s>0?Un(s,e.intervalUnit,i):null};switch(e.scheduleType){case"time_based":{let s=a();return s?E(r("beta_rules_every",i),{interval:s}):r("beta_rules_manual",i)}case"one_time":return e.dueDate?E(r("beta_rules_once_on",i),{date:U(e.dueDate,i)}):r("beta_rules_no_date",i);case"manual":return r("beta_rules_manual",i);case"weekdays":{let s=[...e.weekdays].sort((l,u)=>l-u).map(l=>j(l,i,"short"));return`${r("recurrence_on_days",i)}: ${s.length?s.join(", "):"\u2014"}${ie(n,i,!1)}`}case"nth_weekday":{let s=e.nth==="-1"?r("ord_last",i):r(`ord_${e.nth}`,i);return`${r("nth_weekday",i)}: ${s} ${j(parseInt(e.nthWeekday,10)||0,i,"long")}${ie(n,i)}`}case"day_of_month":{let s=e.domLastDay?r(e.domBusiness?"last_business_day_month":"recurrence_last_day",i):e.domDay;return`${r("day_of_month",i)}: ${s}${ie(n,i)}`}case"calendar":return`${r("calendar_entity_label",i)}: ${e.calendarEntity||"\u2014"}${ie(n,i,!1)}`;case"sensor_based":{let s=a();return!s&&e.dueDate?E(r("beta_rules_once_on",i),{date:U(e.dueDate,i)}):!s&&e.keptKind?Ui({...e,scheduleType:e.keptKind},i):s?E(r(e.triggerCombinator==="all"?"beta_rules_safety_all":"beta_rules_safety_any",i),{interval:s}):r("beta_rules_sensor_only",i)}default:return r(e.scheduleType,i)}}function jn(e,t){let i=[];e.scheduleType==="time_based"&&parseInt(e.intervalDays,10)>0&&i.push(r(e.intervalAnchor==="planned"?"anchor_planned":"anchor_completion",t));let n=parseInt(e.warningDays,10);return e.scheduleType!=="manual"&&Number.isFinite(n)&&n>0&&i.push(E(r("beta_rules_due_soon",t),{interval:Q(n,"day",t)})),i}function Wn(e,t,i){let n=t;if(e.trigger.type==="compound"){let l=e.compoundLogic==="OR"?"beta_rules_any_of":"beta_rules_all_of";return E(r(l,n),{n:w(e.compoundCount,n)})}if(e.trigger.type==="template")return e.trigger.template.trim()?qi(ze(e.trigger),null,n):r("beta_rules_template_missing",n);if(!e.triggerEntityIds.length)return r("beta_rules_pick_entity",n);let a=ze(e.trigger),s=e.triggerEntityIds[0];return qi(a,e.triggerUnit,n,i?l=>i(s,l,a.attribute):void 0)}function qi(e,t,i,n=a=>a){let a=i,s=v=>he(w(v,a),t,a),l=[],u=e.type||"threshold";switch(u){case"threshold":e.trigger_above!=null&&l.push(E(r("beta_rules_above",a),{value:s(e.trigger_above)})),e.trigger_below!=null&&l.push(E(r("beta_rules_below",a),{value:s(e.trigger_below)})),e.trigger_equals!=null&&l.push(`= ${typeof e.trigger_equals=="number"?s(e.trigger_equals):e.trigger_equals}`),e.trigger_not_equals!=null&&l.push(`\u2260 ${typeof e.trigger_not_equals=="number"?s(e.trigger_not_equals):e.trigger_not_equals}`),l.length||l.push(r("threshold",a));break;case"counter":l.push(E(r(e.trigger_delta_mode?"beta_rules_counter_delta":"beta_rules_counter_reaches",a),{value:e.trigger_target_value!=null?s(e.trigger_target_value):"\u2014"}));break;case"state_change":{let v=C(e.trigger_from_state).map(n),y=C(e.trigger_to_state).map(n);v.length&&l.push(E(r("beta_rules_changes_from",a),{state:te(v,a)})),y.length&&l.push(E(r("beta_rules_changes_to",a),{state:te(y,a)})),!v.length&&!y.length&&l.push(r("beta_rules_changes",a)),e.trigger_target_changes&&e.trigger_target_changes>1&&l.push(E(r("beta_rules_times",a),{n:w(e.trigger_target_changes,a)}));break}case"runtime":l.push(E(r("beta_rules_runs_for",a),{duration:e.trigger_runtime_hours!=null?Q(e.trigger_runtime_hours,"hour",a):"\u2014"}));break;case"due_date":l.push(e.trigger_days_before&&e.trigger_days_before>0?E(r("beta_rules_date_before",a),{interval:Q(e.trigger_days_before,"day",a)}):r("beta_rules_date_on",a));break;case"idle":l.push(E(r(e.trigger_idle_mode==="unavailable"?"beta_rules_idle_unavailable":"beta_rules_idle_no_change",a),{interval:Q(e.trigger_idle_days??7,"day",a)}));break;case"template":l.push(`${r("trigger_type_template",a)}: ${me((e.value_template??"").replace(/\s+/g," ").trim(),60)}`);break}(u==="threshold"||u==="state_change")&&e.trigger_for_minutes&&e.trigger_for_minutes>0&&l.push(E(r("beta_rules_for",a),{duration:ge(e.trigger_for_minutes,a)}));let g=l.join(" \xB7 ");return e.attribute?`${g} (${e.attribute})`:g}function Ln(e,t){let i=t.lang,n=[],a;if(e.completeWhenEntity&&e.completeWhenState.trim()){let l=t.entityName(e.completeWhenEntity);n.push(l);let u=e.completeWhenState.trim();a=E(r("complete_when_badge",i),{entity:l,state:t.stateWords?.(e.completeWhenEntity,u)??u});let g=parseInt(e.completeWhenFor,10);Number.isFinite(g)&&g>0&&(a+=` \xB7 ${E(r("complete_when_badge_for",i),{minutes:w(g,i)})}`),e.completeWhenAnyTime&&(a+=` \xB7 ${r("complete_when_badge_any_time",i)}`)}else e.completesOnRecovery&&e.scheduleType==="sensor_based"?a=r("auto_complete_on_recovery",i):a=r("beta_rules_by_hand",i);let s=[];return e.quickOn&&s.push(r("quick_complete_label",i)),e.requiredCount>0&&s.push(`${r("require_on_completion",i)}: ${w(e.requiredCount,i)}`),e.checklistCount>0&&s.push(`${r("checklist",i)}: ${w(e.checklistCount,i)}`),e.partsCount>0&&s.push(`${r("consumes_parts_label",i)}: ${w(e.partsCount,i)}`),e.requireTagScan&&s.push(r("require_tag_scan",i)),e.askResult&&s.push(r("ask_result_label",i)),e.allowSkip||s.push(r("disallow_skip",i)),{text:a,chips:n,badges:s}}function ji(e,t){let i=t.lang,n=[];n.push({id:"task",icon:"mdi:clipboard-text-outline",text:e.name.trim()||r("beta_rules_name_missing",i),chips:[],badges:[e.typeLabel,...e.enabled?[]:[r("disabled",i)]],removable:!1});let a=e.scheduleType==="sensor_based",s=e.dueDate?"one_time":e.keptKind;if(n.push({id:"schedule",icon:Mi(a&&s&&!(parseInt(e.intervalDays,10)>0)?s:e.scheduleType),text:Ui(e,i),chips:[],badges:jn(e,i),removable:a?parseInt(e.intervalDays,10)>0||!!s:e.scheduleType!=="manual"}),a){let v=e.trigger.type==="compound",y=e.trigger.type==="template",m=v?e.compoundEntityIds:y?[]:e.triggerEntityIds;n.push({id:"trigger",icon:ct[e.trigger.type]??"mdi:gauge",text:Wn(e,i,t.stateWords),chips:[...new Set(m)].map(h=>t.entityName(h)),badges:!v&&!y&&e.triggerEntityIds.length>1?[r(e.entityLogic==="all"?"entity_logic_all":"entity_logic_any",i)]:[],removable:!0})}let l=Ln(e,t);n.push({id:"completion",icon:"mdi:check-circle-outline",text:l.text,chips:l.chips,badges:l.badges,removable:!1});let u=e.pool.length>=2&&e.rotation?[r(`rotation_${e.rotation}`,i)]:[],g;return e.responsibleUserId?g=`${r("responsible_user",i)}: ${t.userName(e.responsibleUserId)}`:e.pool.length?g=`${r("task_shared_with",i)}: ${e.pool.map(v=>t.userName(v)).join(", ")}`:g=r("beta_rules_nobody",i),n.push({id:"people",icon:"mdi:account-multiple",text:g,chips:[],badges:u,removable:!1}),n.push({id:"notifications",icon:e.notifyEnabled?"mdi:bell-ring-outline":"mdi:bell-off-outline",text:e.notifyEnabled?r("beta_rules_reminders_on",i):r("no_notifications",i),chips:[],badges:e.notifyEnabled&&e.ownTexts?[r("notify_texts_badge",i)]:[],removable:!1}),n.push({id:"todo",icon:e.mirrorLists.length?"mdi:clipboard-list-outline":"mdi:clipboard-off-outline",text:e.mirrorLists.length?r("beta_rules_todo_on",i):r("beta_rules_todo_none",i),chips:e.mirrorLists.map(v=>t.entityName(v)),badges:[],removable:!1}),n}function Wi(e){let t=e.scheduleType==="sensor_based",i=parseInt(e.intervalDays,10)>0,n=e.scheduleType==="time_based"||e.scheduleType==="manual"||e.scheduleType==="one_time"&&!!e.dueDate,a=[];for(let s of Dn){if(s===e.scheduleType)continue;let l;if(t)if(s==="time_based"){if(i)continue;l="safety"}else{if(s==="one_time"&&e.dueDate)continue;l="replace"}else l=e.scheduleType==="manual"?"set":"replace";a.push({kind:"schedule",value:s,icon:Mi(s),effect:l})}for(let s of Nn){if(t&&s==="compound"||(s==="template"?t||!e.canTemplate:t&&e.triggerType==="template"))continue;let l;t?l="combine":l=n?"set":"replace",a.push({kind:"trigger",value:s,icon:ct[s],effect:l})}return a}var Bn=new Set(["binary_sensor","input_boolean","switch","fan","light","lock","cover","valve","siren"]),Vn=new Set(["switch","fan","light","valve","input_boolean"]),zn=new Set(["running","power","plug","heat","cold","moving","vibration"]),Gn=new Set(["door","opening","window","garage_door","lock","running","moving","vibration","occupancy","presence"]),Kn=new Set(["total","total_increasing"]),Yn=new Set(["select","input_select","vacuum","lawn_mower","climate","water_heater","media_player","alarm_control_panel","event"]);function _t(e){let t={entityId:e.entityId,name:e.name},i=a=>({...t,target:"trigger",triggerType:a,icon:ct[a]}),n={...t,target:"done_when",icon:"mdi:check-circle-outline"};if(e.domain==="sensor")return e.deviceClass==="timestamp"||e.deviceClass==="date"?[i("due_date")]:e.numeric?Kn.has(e.stateClass??"")?[i("counter"),i("threshold")]:e.deviceClass==="duration"?[i("threshold"),i("counter")]:[i("threshold")]:[i("state_change"),n];if(e.domain==="counter")return[i("counter")];if(e.domain==="update")return[i("state_change")];if(e.domain==="number"||e.domain==="input_number")return[i("threshold")];if(Bn.has(e.domain)){let a=[];return Gn.has(e.deviceClass??"")&&a.push(n),a.push(i("state_change")),(Vn.has(e.domain)||zn.has(e.deviceClass??""))&&a.push(i("runtime")),a.includes(n)||a.push(n),a}return Yn.has(e.domain)?[i("state_change"),n]:[]}function Li(e,t){let i=e.devices??{},n=t.areaId||(t.deviceId?i[t.deviceId]?.area_id:null)||null,a=u=>u.area_id||(u.device_id?i[u.device_id]?.area_id:null)||null,s=[];for(let[u,g]of Object.entries(e.entities??{})){if(g.platform===t.ownPlatform||g.hidden)continue;let v;if(t.deviceId&&g.device_id===t.deviceId)v="device";else if(n&&a(g)===n)v="area";else continue;let y=e.states?.[u];if(!y)continue;let m=y.attributes??{};s.push({entityId:u,name:typeof m.friendly_name=="string"?m.friendly_name:u,domain:u.split(".")[0],deviceClass:typeof m.device_class=="string"?m.device_class:void 0,stateClass:typeof m.state_class=="string"?m.state_class:void 0,numeric:y.state!==""&&Number.isFinite(Number(y.state))||typeof m.unit_of_measurement=="string",group:v,secondary:!!g.entity_category})}let l=u=>u.group==="device"?0:1;return s.sort((u,g)=>l(u)-l(g)||Number(u.secondary)-Number(g.secondary)||u.name.localeCompare(g.name)),s.map(({secondary:u,...g})=>g).filter(u=>_t(u).length>0)}function pt(e,t,i){let n=ve({part_id:t.id,entry_id:i}),a=e._consumesParts[n],s=i?{part_id:t.id,quantity:1,entry_id:i}:{part_id:t.id,quantity:1};return o`
    <div class="consumes-row">
      ${f({cls:"consumes-check",checked:a!==void 0,onChange:l=>{let u={...e._consumesParts};if(l.target.checked)u[n]=u[n]||s;else{delete u[n];let g={...e._consumesQtyText};delete g[n],e._consumesQtyText=g}e._consumesParts=u}},o`<span>${t.name}${t.unit?` (${vt(t.unit,e._lang)})`:""}</span>`)}
      ${a!==void 0?o`<input
            class="consumes-qty"
            aria-label=${`${t.name}: ${r("quantity",e._lang)}`}
            type="number"
            min=${q[0]}
            max=${q[1]}
            step="0.01"
            .value=${fe(e._consumesQtyText[n]??String(a.quantity))}
            @input=${l=>{let u=l.target.value;e._consumesQtyText={...e._consumesQtyText,[n]:u};let g=parseFloat(u.replace(",","."));Number.isFinite(g)&&g>=q[0]&&(e._consumesParts={...e._consumesParts,[n]:{...s,quantity:g}})}}
          />`:p}
    </div>
  `}function Bi(e,t){let i=n=>e._phaseDefs.find(a=>a.id===n)?.name||n;return o`
    ${S({cls:"phases-section",open:e._phasesOpen,header:r("phases_section",t)},o`
    <div class="field-help">${r("phases_hint",t)}</div>
    ${e._phaseDefs.map(n=>o`
      <div class="phase-def">
        <div class="phase-def-head">
          <ms-textfield
            label="${r("phase_name",t)}"
            .value=${n.name}
            @input=${a=>e._patchPhaseDef(n.id,{name:a.target.value})}
          ></ms-textfield>
          ${e.parts.length?o`
            ${b({label:r("spare_part",t),cls:"phase-part",value:n.partId,onChange:a=>{let s=a.target.value;e._patchPhaseDef(n.id,n.partQty?{partId:s}:{partId:s,partQty:"1"})}},o`
              <option value="">—</option>
              ${e.parts.map(a=>o`<option value=${a.id} ?selected=${a.id===n.partId}>${a.name}</option>`)}
            `)}
            ${n.partId?o`
              <!-- The typed text as-is: a "|| '1'" here rewrote a cleared
                   field to 1 and the next digit gave "13" (bug audit
                   2026-09-26 #2); an empty field saves as 1. -->
              <input class="phase-qty" aria-label=${r("quantity",t)} type="number" min=${ue[0]} step="0.01" placeholder="1" .value=${fe(n.partQty)}
                @input=${a=>e._patchPhaseDef(n.id,{partQty:a.target.value})} />
            `:p}
          `:p}
          <ha-icon-button class="phase-remove" .label=${r("remove",t)} @click=${()=>e._removePhaseDef(n.id)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </ha-icon-button>
        </div>
        ${e.checklistsEnabled?o`
          <textarea
            class="checklist-textarea phase-checklist"
            rows="2"
            placeholder="${r("checklist_placeholder",t)}"
            .value=${n.checklistText}
            @input=${a=>e._patchPhaseDef(n.id,{checklistText:a.target.value})}
          ></textarea>
        `:p}
        ${f({cls:"req-option phase-req-toggle",checked:n.reqOverride,onChange:a=>e._patchPhaseDef(n.id,{reqOverride:a.target.checked})},o`<span>${r("phase_require_override",t)}</span>`)}
        ${n.reqOverride?o`
          <div class="required-completion phase-req-fields">
            ${$e.map(a=>o`
              ${f({cls:"req-option",checked:n.reqFields.includes(a),onChange:s=>{let l=s.target.checked,u=new Set(n.reqFields);l?u.add(a):u.delete(a),e._patchPhaseDef(n.id,{reqFields:[...u]})}},o`<span>${r(re[a],t)}</span>`)}
            `)}
          </div>
        `:p}
      </div>
    `)}
    <ha-button appearance="plain" @click=${e._addPhaseDef}>
      <ha-icon icon="mdi:plus"></ha-icon> ${r("phase_add",t)}
    </ha-button>
    ${e._phaseDefs.some(n=>n.name.trim())?o`
      <div class="phase-seq-label">${r("phase_sequence_label",t)}</div>
      <div class="phase-seq">
        ${e._phaseSeq.map((n,a)=>o`
          <span class="phase-chip">
            ${a+1}. ${i(n)}
            <button class="phase-chip-x" @click=${()=>{e._phaseSeq=e._phaseSeq.filter((s,l)=>l!==a)}}>✕</button>
          </span>
        `)}
        ${b({label:r("phase_sequence_add_step",t),cls:"phase-seq-add",value:"",onChange:n=>{let a=n.target.value;a&&(e._phaseSeq=[...e._phaseSeq,a]),n.target.value=""}},o`
          <option value="">+ ${r("phase_sequence_add_step",t)}</option>
          ${e._phaseDefs.filter(n=>n.name.trim()).map(n=>o`<option value=${n.id}>${n.name}</option>`)}
        `)}
      </div>
    `:p}
    `)}
  `}function zi(e,t){return H("completion-section",r("task_section_completion",t),o`
        ${e._type==="reading"?Vi(e,t):S({cls:"details-section readings-any-type",open:e._readingsOpen,header:r("readings_any_type",t)},o`
              <p class="field-help">${r("readings_any_type_help",t)}</p>
              ${Vi(e,t)}
            `)}
        ${e.checklistsEnabled?o`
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
        ${e._partsLoadFailed?o`<div class="field-help parts-load-failed">${r("parts_load_failed",t)}</div>`:p}
        ${e._isFleetTask?o`<div class="field-help parts-fleet-hint">${r("task_parts_fleet_hint",t)}</div>`:e.parts.length||e._foreignOwners.length?o`
              <div class="field">
                <label>${r("consumes_parts_label",t)}</label>
                ${e.parts.map(i=>pt(e,i))}
                ${e._foreignOwners.length?o`
                      ${S({cls:"shared-pools",open:e._sharedPoolsOpen,header:r("shared_parts_other_objects",t)},o`
                        <div class="field-help">${r("shared_parts_help",t)}</div>
                        ${e._foreignOwners.map(i=>o`
                            <div class="shared-pool-owner">${i.name}</div>
                            ${i.parts.map(n=>pt(e,n,i.entry_id))}
                          `)}
                      `)}
                    `:p}
              </div>
            `:p}
        <div class="field-label">${r("require_on_completion",t)}</div>
        <div class="required-completion">
          ${$e.map(i=>o`
            ${f({cls:"req-option",checked:e._requiredCompletion.includes(i),onChange:n=>e._toggleRequired(i,n.target.checked)},o`<span>${r(re[i],t)}</span>`)}
          `)}
        </div>
        ${e._availableTags.length>0?o`
            <div class="select-row">
              ${x()?p:o`<label>${r("nfc_tag_id_optional",t)}</label>`}
              ${b({label:r("nfc_tag_id_optional",t),value:e._nfcTagId,onChange:i=>e._nfcTagId=i.target.value},o`
                <option value="" ?selected=${!e._nfcTagId}>${r("no_nfc_tag",t)}</option>
                ${e._availableTags.map(i=>o`<option value=${i.id} ?selected=${i.id===e._nfcTagId}>${i.name}</option>`)}
              `)}
              <button type="button" class="link-button" @click=${e._loadTags}
                title="${r("nfc_tags_refresh",t)}">↻</button>
            </div>
          `:o`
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
        ${f({cls:"req-option",checked:e._requireTagScan,onChange:i=>e._requireTagScan=i.target.checked},o`<span>${r("require_tag_scan",t)}</span>`)}
        ${e._requireTagScan?o`<div class="field-help">${r("require_tag_scan_help",t)}</div>`:p}
        ${f({cls:"req-option",checked:!e._allowSkip,onChange:i=>e._allowSkip=!i.target.checked},o`<span>${r("disallow_skip",t)}</span>`)}
        ${e._allowSkip?p:o`<div class="field-help">${r("disallow_skip_help",t)}</div>`}
        ${Jn(e,t)}
        ${Xn(e,t)}
        ${Zn(e,t)}
        ${Bi(e,t)}
        ${ui(e,t)}
  `)}function Vi(e,t){return o`
    <ms-textfield
      class="reading-unit-field"
      label="${r("reading_unit_label",t)}"
      .value=${e._readingUnit}
      @input=${i=>e._readingUnit=i.target.value}
    ></ms-textfield>
    <div class="field-help">${r("reading_unit_help",t)}</div>
    ${Qn(e,t)}
  `}function Qn(e,t){let i=Ht(e._readings);return o`
    <div class="readings-editor">
      <div class="field-label">${r("readings_section",t)}</div>
      <div class="field-help">${r("readings_hint",t)}</div>
      ${e._readings.map(n=>o`
        ${i.has(n.id)?o`<div class="field-help reading-dup">${r("reading_duplicate_name",t)}</div>`:p}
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
      ${e._readings.length<At?o`
        <ha-button appearance="plain" class="reading-add"
          @click=${()=>e._readings=[...e._readings,{id:Rt(),name:"",unit:e._readings.length?e._readings[e._readings.length-1].unit:e._readingUnit}]}>
          <ha-icon icon="mdi:plus"></ha-icon> ${r("reading_add",t)}
        </ha-button>`:p}
    </div>
  `}function Jn(e,t){let i=e._siblingTasks,n=i.some(s=>s.id===e._onFailDue)?e._onFailDue:"",a=(s,l)=>{e._onFailPause=l?[...e._onFailPause.filter(u=>u!==s),s]:e._onFailPause.filter(u=>u!==s)};return o`
    ${f({cls:"req-option ask-result-switch",checked:e._askResult,onChange:s=>e._askResult=s.target.checked},o`<span>${r("ask_result_label",t)}</span>`)}
    ${e._askResult?o`
          <div class="field-help">${r("ask_result_help",t)}</div>
          ${i.length?o`
                <div class="select-row on-fail-due">
                  ${x()?p:o`<label>${r("on_fail_label",t)}</label>`}
                  ${b({label:r("on_fail_label",t),value:n,onChange:s=>e._onFailDue=s.target.value},o`
                    <option value="" ?selected=${!n}>${r("on_fail_none",t)}</option>
                    ${i.map(s=>o`<option value=${s.id} ?selected=${s.id===n}>${s.name}</option>`)}
                  `)}
                </div>
                ${n?o`
                      <div class="field-label">${r("on_fail_pause_label",t)}</div>
                      <div class="required-completion on-fail-pause">
                        ${f({cls:"req-option on-fail-pause-self",checked:e._onFailPauseSelf,onChange:s=>e._onFailPauseSelf=s.target.checked},o`<span>${r("on_fail_pause_self",t)}</span>`)}
                        ${i.filter(s=>s.id!==n).map(s=>o`
                          ${f({cls:"req-option",checked:e._onFailPause.includes(s.id),onChange:l=>a(s.id,l.target.checked)},o`<span>${s.name}</span>`)}
                        `)}
                      </div>
                      <div class="field-help">${r("on_fail_help",t)}</div>
                    `:p}
              `:o`<div class="field-help on-fail-no-tasks">${r("on_fail_no_tasks",t)}</div>`}
        `:p}
  `}function Xn(e,t){let i=ot(e),n=e._requiredCompletion.filter(s=>!i[s]),a=!!e._checklistText.trim()||e._readings.length>0||!!e._readingUnit.trim();return o`
    ${f({cls:"req-option quick-complete-switch",checked:e._quickOn,onChange:s=>e._quickOn=s.target.checked},o`<span>${r("quick_complete_label",t)}</span>`)}
    ${e._quickOn?o`
          <div class="field-help">${r("quick_complete_help",t)}</div>
          ${n.length?o`<div class="field-help quick-complete-note">${r("quick_complete_needs_dialog",t).replace("{fields}",n.map(s=>r(re[s],t)).join(", "))}</div>`:p}
          ${e._requireTagScan?o`<div class="field-help quick-complete-note">${r("quick_complete_tag_hint",t)}</div>`:p}
          ${a?o`<div class="field-help">${r("quick_complete_not_asked",t)}</div>`:p}
          ${S({cls:"ca-section quick-complete-values",open:e._qcValuesOpen,header:r("quick_complete_values",t)},o`
            <p class="field-help">${r("quick_complete_values_help",t)}</p>
            <ms-textfield
              label="${r("quick_complete_defaults_notes",t)}"
              .value=${e._qcNotes}
              @input=${s=>{e._qcNotes=s.target.value}}
            ></ms-textfield>
            <div class="qc-cost">
              <span class="qc-cost-label">${r("quick_complete_defaults_cost",t)}</span>
              <ms-cost-input .lang=${t} .value=${e._qcCost}
                @value-changed=${s=>{e._qcCost=s.detail.value}}></ms-cost-input>
            </div>
            <ms-textfield
              label="${r("quick_complete_defaults_duration",t)}"
              type="number" min="0" step="1"
              .value=${e._qcDuration}
              @input=${s=>{e._qcDuration=s.target.value}}
            ></ms-textfield>
            ${b({label:r("was_maintenance_needed",t),cls:"qc-feedback",value:e._qcFeedback,onChange:s=>{e._qcFeedback=s.target.value}},o`
              <option value="">${r("quick_complete_defaults_feedback_none",t)}</option>
              <option value="needed">${r("quick_complete_defaults_feedback_needed",t)}</option>
              <option value="not_needed">${r("quick_complete_defaults_feedback_not_needed",t)}</option>
              <option value="not_sure">${r("feedback_not_sure",t)}</option>
            `)}
          `)}
        `:p}
  `}function Zn(e,t){return o`
    <div class="field complete-when-field">
      ${e._entityPickerFallback?o`
        <ms-textfield
          label="${r("complete_when",t)}"
          placeholder="binary_sensor.washer_door"
          .value=${e._completeWhenEntity}
          @input=${i=>e._completeWhenEntity=i.target.value.trim()}
        ></ms-textfield>
      `:o`
        <ha-form
          class="entity-picker-form"
          .hass=${e.hass}
          .schema=${[{name:"complete_when",selector:{entity:{}}}]}
          .data=${{complete_when:e._completeWhenEntity}}
          .computeLabel=${()=>r("complete_when",t)}
          @value-changed=${i=>{let n=(i.detail.value.complete_when||"").trim();n!==e._completeWhenEntity&&(e._completeWhenState=""),e._completeWhenEntity=n}}
        ></ha-form>`}
      ${e._completeWhenEntity?Ri(e,{label:r("complete_when_state",t),value:e._completeWhenState,entityId:e._completeWhenEntity,onInput:i=>e._completeWhenState=i}):p}
      ${e._completeWhenEntity?o`
        <ms-textfield
          class="complete-when-for"
          label="${r("for_at_least_minutes",t)}"
          type="number"
          min="0"
          max=${ee[1]}
          .value=${e._completeWhenFor}
          @input=${i=>e._completeWhenFor=i.target.value}
        ></ms-textfield>
        ${f({cls:"req-option complete-when-any-time",checked:e._completeWhenAnyTime,onChange:i=>e._completeWhenAnyTime=i.target.checked},o`<span>${r("complete_when_any_time",t)}</span>`)}
      `:p}
      <div class="field-help">${r("complete_when_help",t)}</div>
    </div>
  `}function Gi(e,t){return o`
        ${e._taskId===null&&e._objectChoices.length>0?o`
          <div class="select-row">
            ${x()?p:o`<label>${r("object",t)}</label>`}
            ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._onFailDue="",e._onFailPause=[],e._loadParts(),e._loadForeignPools()}},o`
              ${e._objectChoices.map(i=>o`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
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
          ${x()?p:o`<label>${r("maintenance_type",t)}</label>`}
          ${b({label:r("maintenance_type",t),value:e._type,onChange:i=>e._type=i.target.value},o`
            ${Te.map(i=>o`<option value=${i} ?selected=${i===e._type}>${r(i,t)}</option>`)}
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
        ${er(e,t)}
        ${f({cls:"toggle-row",checked:e._enabled,onChange:i=>e._enabled=i.target.checked},o`${r("task_enabled",t)}`)}
  `}function er(e,t){return o`
    ${S({cls:"details-section",open:e._detailsOpen,header:r("task_section_details",t)},o`
      <div class="select-row">
        ${x()?p:o`<label>${r("priority",t)}</label>`}
        ${b({label:r("priority",t),value:e._priority,onChange:i=>e._priority=i.target.value},o`
          ${Bt.map(i=>o`<option value=${i} ?selected=${i===e._priority}>${r("priority_"+i,t)}</option>`)}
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
  `}var tr={cleaning:"mdi:broom",inspection:"mdi:magnify",replacement:"mdi:swap-horizontal",calibration:"mdi:tune",service:"mdi:wrench",reading:"mdi:counter",custom:"mdi:wrench-clock"},ir="mdi:wrench-clock",ut=e=>e&&tr[e]||ir;function Ki(e,t){return H("notifications-section",r("task_section_notifications",t),o`
        ${f({cls:"req-option",checked:!e._notifyEnabled,onChange:i=>e._notifyEnabled=!i.target.checked},o`<span>${r("no_notifications",t)}</span>`)}
        ${e._notifyEnabled?p:o`<div class="field-help">${r("no_notifications_help",t)}</div>`}
        <ha-icon-picker
          class="notify-icon-picker"
          .hass=${e.hass}
          label="${r("notify_icon",t)}"
          .value=${e._notifyIcon}
          @value-changed=${i=>e._notifyIcon=i.detail.value||""}
        ></ha-icon-picker>
        <div class="field-help notify-icon-help">
          <ha-icon icon=${e._notifyIcon.trim()||ut(e._type)}></ha-icon>
          ${r("notify_icon_hint",t).replace("{default}",ut(e._type))}
        </div>
        ${nr(e,t)}
  `)}function nr(e,t){let i=we.filter(n=>n!=="triggered"||e._scheduleType==="sensor_based"||!!e._notifyTexts.triggered);return S({cls:"notify-texts",open:e._notifyTextsOpen,header:r("notify_texts",t)},o`
    <p class="field-help">${r("notify_texts_hint",t)}</p>
    ${i.map(n=>o`
      <div class="notify-text" data-kind=${n}>
        <div class="notify-text-kind">${r(n,t)}</div>
        <ms-textfield class="notify-text-title" label=${r("notify_texts_title",t)} .value=${e._notifyTexts[n]?.title??""}
          @input=${a=>e._setNotifyText(n,"title",a.target.value)}></ms-textfield>
        <ms-textfield class="notify-text-message" label=${r("notify_texts_message",t)} multiline .rows=${2} .value=${e._notifyTexts[n]?.message??""}
          @input=${a=>e._setNotifyText(n,"message",a.target.value)}></ms-textfield>
        <div class="field-help">${r("notify_texts_placeholders",t).replace("{list}",ke[n].map(a=>`{${a}}`).join(" "))}${Ge[n]?` ${r(Ge[n],t)}`:""}${ke[n].includes("days_since")?` ${r("notify_texts_days_since_hint",t)}`:""}</div>
      </div>`)}
  `)}function Yi(e,t){let i=e._assigneePool.length>=2&&e._rotationStrategy===ii;return H("people-section",r("task_section_people",t),o`
        ${i?o`<div class="field-help weekday-responsible">${r("rotation_weekday_responsible",t)}</div>`:o`<div class="select-row">
          ${x()?p:o`<label>${r("responsible_user",t)}</label>`}
          ${b({label:r("responsible_user",t),value:e._responsibleUserId||"",onChange:n=>{let a=n.target.value;e._responsibleUserId=a||null}},o`
            <option value="" ?selected=${!e._responsibleUserId}>${r("no_user_assigned",t)}</option>
            ${e._availableUsers.map(n=>o`<option value=${n.id} ?selected=${n.id===e._responsibleUserId}>${n.name}</option>`)}
          `)}
        </div>`}
        ${e._availableUsers.length>=2?o`
          <div class="field">
            <label>${r("task_shared_with",t)}</label>
            <div class="field-help">${r("task_shared_with_help",t)}</div>
            ${e._responsibleUserId&&e._assigneePool.length>0&&!(e._assigneePool.length>=2&&e._rotationStrategy)?o`<div class="field-help shared-responsible-wins">${r("task_shared_responsible_wins",t)}</div>`:p}
            <div class="assignee-pool">
              ${e._availableUsers.map(n=>o`
                ${f({cls:"pool-item",checked:e._assigneePool.includes(n.id),onChange:()=>e._toggleAssignee(n.id)},o`<span>${n.name}</span>`)}`)}
            </div>
          </div>
          ${e._assigneePool.length>=2?o`
            <div class="select-row">
              ${x()?p:o`<label>${r("rotation_strategy",t)}</label>`}
              ${b({label:r("rotation_strategy",t),value:e._rotationStrategy,onChange:n=>e._rotationStrategy=n.target.value},o`
                <option value="" ?selected=${!e._rotationStrategy}>${r("rotation_none",t)}</option>
                ${Vt.map(n=>o`<option value=${n} ?selected=${n===e._rotationStrategy}>${r("rotation_"+n,t)}</option>`)}
              `)}
            </div>
            ${i?rr(e,t):p}`:p}
        `:p}
  `)}function rr(e,t){let i=X(e._weekdayAssignees,e._assigneePool),n=e._scheduleType==="weekdays"&&e._weekdays.length?[0,1,2,3,4,5,6].filter(s=>!e._weekdays.includes(s)):[],a=ri(i.map((s,l)=>n.includes(l)?"-":s),t);return o`
    <div class="field weekday-rotation">
      <div class="field-help">${r("rotation_weekday_hint",t)}</div>
      ${e._assigneePool.map(s=>o`
        <div class="weekday-rotation-row" data-user=${s}>
          <span class="weekday-rotation-name">${e._userName(s)}</span>
          ${ti({lang:t,selected:i.flatMap((l,u)=>l===s?[u]:[]),disabled:n,label:e._userName(s),onToggle:l=>e._weekdayAssignees=ni(i,l,s)})}
        </div>`)}
      ${a?o`<div class="field-help weekday-rotation-rest">${a}</div>`:p}
    </div>`}function ar(e){return Array.from({length:7},(t,i)=>j(i,e,"short"))}function Ji(e){return Array.from({length:12},(t,i)=>ft(i,e,"short"))}function Xi(e,t){return H("schedule-section",r("task_section_schedule",t),o`
        <div class="select-row">
          ${x()?p:o`<label>${r("schedule_type",t)}</label>`}
          ${b({label:r("schedule_type",t),value:e._scheduleType,onChange:i=>e._setScheduleType(i.target.value)},o`
            ${Qt.map(i=>o`<option value=${i} ?selected=${i===e._scheduleType}>${r(i,t)}</option>`)}
          `)}
        </div>
        ${e._scheduleType==="time_based"?o`
              <ms-textfield
                label="${r("interval_value",t)}"
                type="number"
                .value=${e._intervalDays}
                @input=${i=>e._intervalDays=i.target.value}
              ></ms-textfield>
              ${it(e)?o`<div class="field-help interval-required">${r("interval_required",t)}</div>`:p}
              ${Ne(e)}
              <div class="select-row">
                ${x()?p:o`<label>${r("interval_anchor",t)}</label>`}
                ${b({label:r("interval_anchor",t),value:e._intervalAnchor,onChange:i=>e._intervalAnchor=i.target.value},o`
                  <option value="completion" ?selected=${e._intervalAnchor==="completion"}>${r("anchor_completion",t)}</option>
                  <option value="planned" ?selected=${e._intervalAnchor==="planned"}>${r("anchor_planned",t)}</option>
                `)}
                <div class="field-help anchor-help">${r("interval_anchor_hint",t)}</div>
              </div>
            `:p}
        ${sr(e)}
        ${e._scheduleType==="one_time"||at(e)?o`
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
        ${e.scheduleTimeEnabled&&Ee.includes(e._scheduleType)?o`
          ${f({cls:"checkbox-row schedule-time-toggle",checked:e._scheduleTimeOn,onChange:i=>e._scheduleTimeOn=i.target.checked},o`<span>${r("schedule_time_toggle",t)}</span>`)}
          ${e._scheduleTimeOn?o`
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
        ${or(e)}
        ${lr(e)}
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
          min=${Ue[0]}
          max=${Ue[1]}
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
        ${dr(e,t)}
  `)}function sr(e){let t=e._lang,i=ar(t);if(e._scheduleType==="weekdays")return o`
      <label class="field-label">${r("recurrence_on_days",t)}</label>
      <div class="weekday-chips">
        ${i.map((n,a)=>o`
          <button
            type="button"
            class="weekday-chip ${e._weekdays.includes(a)?"selected":""}"
            @click=${()=>e._toggleWeekday(a)}
          >${n}</button>`)}
      </div>
      ${nt(e)?o`<div class="field-help weekdays-required">${r("weekdays_required",t)}</div>`:p}
      ${qe(e)}`;if(e._scheduleType==="nth_weekday"){let n=[["1",r("ord_1",t)],["2",r("ord_2",t)],["3",r("ord_3",t)],["4",r("ord_4",t)],["5",r("ord_5",t)],["-1",r("ord_last",t)]];return o`
      <div class="select-row">
        ${x()?p:o`<label>${r("recurrence_occurrence",t)}</label>`}
        ${b({label:r("recurrence_occurrence",t),value:e._nth,onChange:a=>e._nth=a.target.value},o`
          ${n.map(([a,s])=>o`<option value=${a} ?selected=${a===e._nth}>${s}</option>`)}
        `)}
      </div>
      <div class="select-row">
        ${x()?p:o`<label>${r("recurrence_weekday",t)}</label>`}
        ${b({label:r("recurrence_weekday",t),value:e._nthWeekday,onChange:a=>e._nthWeekday=a.target.value},o`
          ${i.map((a,s)=>o`<option value=${String(s)} ?selected=${String(s)===e._nthWeekday}>${a}</option>`)}
        `)}
      </div>
      ${Qi(e)}
      ${qe(e)}`}return e._scheduleType==="calendar"?o`
      ${e._entityPickerFallback?o`
        <ms-textfield
          label="${r("calendar_entity_label",t)}"
          helper="${r("calendar_entity_hint",t)}"
          .value=${e._calendarEntity}
          @input=${n=>e._calendarEntity=n.target.value.trim()}
        ></ms-textfield>
      `:o`
        <ha-form
          class="entity-picker-form calendar-entity-form"
          .hass=${e.hass}
          .schema=${[{name:"calendar_entity",selector:{entity:{domain:"calendar"}}}]}
          .data=${{calendar_entity:e._calendarEntity}}
          .computeLabel=${()=>r("calendar_entity_label",t)}
          .computeHelper=${()=>r("calendar_entity_hint",t)}
          @value-changed=${n=>{e._calendarEntity=(n.detail.value.calendar_entity||"").trim()}}
        ></ha-form>`}
      ${qe(e)}`:e._scheduleType==="day_of_month"?o`
      ${e._domLastDay?p:o`
        <ms-textfield
          label="${r("recurrence_day",t)}"
          type="number"
          min="1"
          max="31"
          .value=${e._domDay}
          @input=${n=>e._domDay=n.target.value}
        ></ms-textfield>`}
      ${f({cls:"checkbox-row",checked:e._domLastDay,onChange:n=>e._domLastDay=n.target.checked},o`<span>${r("recurrence_last_day",t)}</span>`)}
      ${f({cls:"checkbox-row",checked:e._domBusiness,onChange:n=>e._domBusiness=n.target.checked},o`<span>${r("recurrence_business_day",t)}</span>`)}
      ${Qi(e)}
      ${qe(e)}`:p}function Qi(e){let t=e._lang;return o`
    <label class="field-label">${r("recurrence_months_label",t)}</label>
    <div class="field-help">${r("recurrence_months_hint",t)}</div>
    <div class="weekday-chips season-chips cal-month-chips">
      ${Ji(t).map((i,n)=>o`
        <button
          type="button"
          class="season-chip ${e._calMonths.includes(n+1)?"selected":""}"
          @click=${()=>e._toggleCalMonth(n+1)}
        >${i}</button>`)}
    </div>`}function qe(e){let t=e._lang;return o`
    <ms-textfield
      label="${r("recurrence_offset",t)}"
      helper="${r("recurrence_offset_help",t)}"
      type="number"
      min=${-K}
      max=${K}
      .value=${e._calOffset}
      @input=${i=>e._calOffset=i.target.value}
    ></ms-textfield>`}function or(e){let t=e._lang;if(!(e._scheduleType==="time_based"||O.includes(e._scheduleType)||e._scheduleType==="sensor_based"&&parseInt(e._intervalDays,10)>0))return p;let n=Ji(t);return o`
    <label class="field-label">${r("season_window_label",t)}</label>
    <div class="field-help">${r("season_window_hint",t)}</div>
    <div class="weekday-chips season-chips">
      ${n.map((a,s)=>o`
        <button
          type="button"
          class="season-chip ${e._seasonMonths.includes(s+1)?"selected":""}"
          @click=${()=>e._toggleSeasonMonth(s+1)}
        >${a}</button>`)}
    </div>

    <label class="field-label">${r("series_end_label",t)}</label>
    <div class="select-row">
      ${b({label:r("series_end_label",t),value:e._endsMode,onChange:a=>e._endsMode=a.target.value},o`
        <option value="never" ?selected=${e._endsMode==="never"}>${r("series_end_never",t)}</option>
        <option value="count" ?selected=${e._endsMode==="count"}>${r("series_end_after_count",t)}</option>
        <option value="until" ?selected=${e._endsMode==="until"}>${r("series_end_until",t)}</option>
      `)}
    </div>
    ${e._endsMode==="count"?o`
      <!-- max: MAX_SERIES_COUNT (const.py), what the history can count. -->
      <ms-textfield
        label="${r("series_end_count_label",t)}"
        type="number" min="1" max="500"
        .value=${e._endsCount}
        @input=${a=>e._endsCount=a.target.value}
      ></ms-textfield>`:p}
    ${e._endsMode==="until"?o`
      <ms-date-field
        kind="date"
        .hass=${e.hass}
        .lang=${t}
        label="${r("series_end_until_label",t)}"
        .value=${e._endsUntil}
        @value-changed=${a=>e._endsUntil=a.detail.value}
      ></ms-date-field>`:p}
  `}function lr(e){if(e._schedulePreview.length===0)return p;let t=e._lang,i=e.scheduleTimeEnabled&&e._scheduleTimeOn&&e._scheduleTime?` ${e._scheduleTime}`:"",n=e._schedulePreview.map((s,l)=>{let u=new Date(`${s}T12:00:00`).getDay();return`${j(u===0?6:u-1,t,"short")} ${U(s,t)}${l===0?i:""}`}).join(" \xB7 "),a=e._scheduleType==="time_based"&&e._intervalAnchor==="completion"?o`<div class="field-help">${r("schedule_preview_ontime",t)}</div>`:p;return o`
    <div class="trigger-live-hint schedule-preview">
      ${r("schedule_preview_title",t)}: ${n}${e._schedulePreviewEnded?o` <span class="field-help">${r("schedule_preview_ends",t)}</span>`:p}
      ${a}
    </div>
  `}function dr(e,t){return e._scheduleType==="one_time"||e._scheduleType==="manual"?p:!e.adaptiveFeature&&!e._adaptiveWasEnabled?p:o`
    ${S({cls:"adaptive-section",open:e._adaptiveOpen,header:r("adaptive_section_title",t)},o`
      ${f({checked:e._adaptiveEnabled,onChange:i=>e._adaptiveEnabled=i.target.checked},o`${r("adaptive_enabled",t)}`)}
      ${e._adaptiveEnabled?o`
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
          min=${Y[0]}
          max=${Y[1]}
          step="0.1"
          .value=${e._adaptiveAlpha}
          @input=${i=>e._adaptiveAlpha=i.target.value}
        ></ms-textfield>
        ${e.seasonalFeature?o`${f({checked:e._adaptiveSeasonal,onChange:i=>e._adaptiveSeasonal=i.target.checked},o`${r("adaptive_seasonal_enabled",t)}`)}`:p}
        ${f({checked:e._adaptivePrediction,onChange:i=>e._adaptivePrediction=i.target.checked},o`${r("adaptive_prediction_enabled",t)}`)}
      `:p}
    `)}
  `}function en(e,t){return H("todo-section",r("task_section_todo",t),o`${cr(e,t)}`)}function cr(e,t){let i=e._objectMirrorLists,n=i.length?i:e.mirrorTodoDefault,a=_r(e,t);if(!n.length)return o`
        <div class="field mirror-todo-field">
          ${Zi(e,t)}
          <div class="field-help">${r("task_mirror_todo_hint",t)}</div>
          ${a}
        </div>`;let s=n.map(u=>F(e.hass,u)).join(", "),l={default:r(i.length?"task_mirror_todo_object":"task_mirror_todo_default",t).replace("{lists}",s),own:r("task_mirror_todo_own",t),none:r("task_mirror_todo_none",t)};return o`
        <div class="field mirror-todo-field">
          <div class="mirror-todo-choice" role="radiogroup" aria-label=${r("task_mirror_todo",t)}>
            <div class="field-label">${r("task_mirror_todo",t)}</div>
            ${Object.keys(l).map(u=>o`
              <label class="mirror-todo-option">
                <input type="radio" name="mirror-todo" value=${u} .checked=${e._mirrorTodoMode===u}
                  @change=${()=>e._mirrorTodoMode=u} />
                ${l[u]}
              </label>
            `)}
          </div>
          ${e._mirrorTodoMode==="own"?Zi(e,t):p}
          ${e._mirrorTodoMode!=="none"?o`<div class="field-help">${r("task_mirror_todo_hint",t)}</div>`:p}
          ${e._mirrorTodoMode!=="none"?a:p}
        </div>`}function _r(e,t){let i=[e._responsibleUserId?[e._responsibleUserId]:e._assigneePool].flat().map(a=>e.todoPersonLists[a]).filter(a=>!!a);if(!i.length)return p;let n=[...new Set(i)].map(a=>F(e.hass,a)).join(", ");return o`<div class="field-help mirror-todo-people">${r("task_mirror_todo_people",t).replace("{lists}",n)}</div>`}function Zi(e,t){return o`
          ${e._entityPickerFallback?o`
            <ms-textfield
              label="${r("task_mirror_todo",t)}"
              placeholder="todo.family, todo.kids"
              .value=${e._mirrorTodoEntities.join(", ")}
              @input=${i=>{e._mirrorTodoEntities=Be(e.hass,i.target.value.split(",").map(n=>n.trim()))}}
            ></ms-textfield>
          `:o`
            <ha-form
              class="entity-picker-form"
              .hass=${e.hass}
              .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:Mt(e.hass)}}}]}
              .data=${{mirror_todo_entities:e._mirrorTodoEntities}}
              .computeLabel=${()=>r("task_mirror_todo",t)}
              @value-changed=${i=>{e._mirrorTodoEntities=Be(e.hass,i.detail.value.mirror_todo_entities||[])}}
            ></ha-form>`}
          <div class="field-help mirror-todo-max">${r("task_mirror_todo_max",t).replace("{max}",String(qt))}</div>`}var pr="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",ur="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";function nn(e,t){let i=ji(He(e),{lang:t,entityName:v=>F(e.hass,v),userName:v=>e._userName(v),stateWords:(v,y,m)=>B(e.hass,v,y,m)}),n=new Map(i.map(v=>[v.id,v])),a=[{title:r("task_section_task",t),ids:["task"]},{title:r("task_section_schedule",t),ids:["schedule","trigger"],add:!0},{title:r("task_section_completion",t),ids:["completion"]},{title:r("task_section_people",t),ids:["people"]},{title:r("task_section_notifications",t),ids:["notifications"]},{title:r("task_section_todo",t),ids:["todo"]}],s=0,l=1,u=[];for(let v of a){s+=2,u.push(o`<h3 class="rules-group-title" style="order:${s}">${v.title}</h3>`);for(let y of v.ids){let m=n.get(y);if(!m)continue;s+=2,e._ruleSel===y&&(l=s+1);let h=e._ruleSel===y;u.push(o`
        <div class="rule-row ${h?"selected":""}" data-row=${m.id} style="order:${s}">
          <button type="button" class="rule-main" aria-expanded=${h?"true":"false"} @click=${()=>e._selectRule(m.id)}>
            <ha-icon icon=${m.icon}></ha-icon>
            <span class="rule-text">
              <span class="rule-sentence">${m.text}</span>
              ${m.chips.map($=>o`<span class="rule-chip">${$}</span>`)}
              ${m.badges.length?o`<span class="rule-badges">${m.badges.map($=>o`<span class="rule-badge">${$}</span>`)}</span>`:p}
            </span>
          </button>
          ${m.removable?o`
            <ha-icon-button class="rule-remove" .path=${pr} .label=${r("remove",t)} title=${r("remove",t)}
              @click=${()=>e._removeRule(m.id)}></ha-icon-button>`:p}
        </div>`)}v.add&&(s+=2,e._ruleSel==="add"&&(l=s+1),u.push(o`
        <button type="button" class="rule-add" style="order:${s}" aria-expanded=${e._ruleSel==="add"?"true":"false"}
          @click=${()=>e._selectRule("add")}>
          <ha-icon icon="mdi:plus"></ha-icon>${r("beta_rules_add_rule",t)}
        </button>`))}let g=e._ruleSel;return o`
    <div class="rules-layout">
      ${u}
      <aside class="rules-sidebar ${g?"open":""}" style="order:${l}" aria-label=${g?tn(g,t):r("beta_rules_select_hint",t)}>
        ${g?o`
              <div class="sidebar-head">
                <ha-icon-button .path=${ur} .label=${r("close",t)} @click=${()=>e._selectRule(null)}></ha-icon-button>
                <span class="sidebar-title">${tn(g,t)}</span>
              </div>
              <div class="sidebar-body">${gr(e,g,t)}</div>`:o`<div class="sidebar-hint">${r("beta_rules_select_hint",t)}</div>`}
      </aside>
    </div>`}function tn(e,t){switch(e){case"task":return r("task_section_task",t);case"schedule":return r("task_section_schedule",t);case"trigger":return r("task_section_trigger",t);case"completion":return r("task_section_completion",t);case"people":return r("task_section_people",t);case"notifications":return r("task_section_notifications",t);case"todo":return r("task_section_todo",t);default:return r("beta_rules_add_rule",t)}}function gr(e,t,i){switch(t){case"task":return Gi(e,i);case"schedule":return Xi(e,i);case"trigger":return Ni(e,i);case"completion":return zi(e,i);case"people":return Yi(e,i);case"notifications":return Ki(e,i);case"todo":return en(e,i);default:return mr(e,i)}}function mr(e,t){let i=o`
    <div class="add-tabs" role="tablist" aria-label=${r("beta_rules_add_rule",t)}>
      <button type="button" role="tab" class="add-tab-type" aria-selected=${e._addTab==="type"?"true":"false"}
        @click=${()=>{e._addTab="type"}}>${r("beta_rules_by_type",t)}</button>
      <button type="button" role="tab" class="add-tab-device" aria-selected=${e._addTab==="device"?"true":"false"}
        @click=${()=>{e._addTab="device",e._loadObjectDevice()}}>${r("beta_rules_by_device",t)}</button>
    </div>`;if(e._addTab==="type"){let y=Wi({scheduleType:e._scheduleType,intervalDays:e._intervalDays,triggerType:e._triggerType,dueDate:e._scheduleType==="sensor_based"?P(e):e._dueDate,canTemplate:!!e.hass?.user?.is_admin}),m=h=>{let $=hr(e,h,t);return o`
        <button type="button" class="add-choice" data-kind=${h.kind} data-value=${h.value} @click=${()=>e._applyChoice(h)}>
          <ha-icon icon=${h.icon}></ha-icon>
          <span class="add-choice-text">
            <span>${h.kind==="trigger"?V(h.value,t):r(h.value,t)}</span>
            ${$?o`<span class="add-choice-note">${$}</span>`:p}
          </span>
        </button>`};return o`${i}
      <div class="add-group">${r("task_section_schedule",t)}</div>
      ${y.filter(h=>h.kind==="schedule").map(m)}
      ${y.some(h=>h.kind==="trigger")?o`<div class="add-group">${r("task_section_trigger",t)}</div>`:p}
      ${y.filter(h=>h.kind==="trigger").map(m)}`}let n=e._objectDevice;if(n===null||n.entryId!==e._entryId)return o`${i}<div class="field-help">…</div>`;if(!n.deviceId&&!n.areaId)return o`${i}<div class="field-help beta-no-device">${r("beta_rules_no_device",t)}</div>`;let a=Li(e.hass,{deviceId:n.deviceId,areaId:n.areaId,ownPlatform:"maintenance_supporter"});if(!a.length)return o`${i}<div class="field-help beta-no-device">${r(n.deviceId?"beta_rules_no_device_entities":"beta_rules_no_area_entities",t)}</div>`;let s=n.areaId||(n.deviceId?e.hass.devices?.[n.deviceId]?.area_id:null)||"",l=e.hass.areas?.[s]?.name||s,u=a.some(y=>y.group==="device"),g=e._scheduleType==="sensor_based"&&e._triggerType==="template",v=(y,m)=>{if(m>0&&a[m-1].group===y.group)return p;let h=y.group==="device"?r("beta_rules_group_device",t):r(u?"beta_rules_group_area_more":"beta_rules_group_area",t).replace("{area}",l);return o`<div class="add-group device-group" data-group=${y.group}>${h}</div>`};return o`${i}
    ${a.map((y,m)=>o`${v(y,m)}
      <div class="device-entity" data-entity=${y.entityId} data-group=${y.group}>
        <div class="device-entity-name">${y.name}</div>
        <div class="device-entity-choices">
          ${_t(y).filter(h=>!g||h.target==="done_when").map(h=>o`
            <button type="button" class="add-choice" data-target=${h.target} data-type=${h.triggerType??""} @click=${()=>e._applySuggestion(h)}>
              <ha-icon icon=${h.icon}></ha-icon>
              <span>${h.target==="done_when"?r("beta_rules_done_when_suggest",t):V(h.triggerType??"",t)}</span>
            </button>`)}
        </div>
      </div>`)}`}function hr(e,t,i){return t.effect==="replace"?r("beta_rules_replaces",i):t.effect==="combine"?r("beta_rules_combines",i):t.effect==="safety"?r(P(e)||W(e)?"beta_rules_replaces":"beta_rules_adds_safety",i):""}function rn(e,t){let i=(n,a,s,l,u)=>o`
    <button type="button" class="chooser-item ${n}" @click=${u}>
      <ha-icon icon=${a}></ha-icon>
      <span class="chooser-text">
        <span class="chooser-title">${s}</span>
        <span class="chooser-desc">${l}</span>
      </span>
      <ha-icon icon="mdi:chevron-right"></ha-icon>
    </button>`;return o`
    ${yr(e,t)}
    <div class="chooser">
      ${i("chooser-scratch","mdi:pencil",r("beta_new_scratch",t),r("beta_new_scratch_desc",t),()=>{e._betaStep="form",e._ruleSel="task"})}
      ${i("chooser-sensor","mdi:auto-fix",r("beta_new_from_sensor",t),r("beta_new_from_sensor_desc",t),()=>{e._betaStep="form",e._ruleSel="add",e._addTab="device",e._loadObjectDevice()})}
      ${i("chooser-template","mdi:text-box-outline",r("templates_from",t),r("beta_new_from_template_desc",t),()=>{e._betaStep="template",e._chooserFilter="",e._loadTemplateChoices()})}
      ${i("chooser-copy","mdi:content-copy",r("beta_new_copy",t),r("beta_new_copy_desc",t),()=>{e._betaStep="copy",e._chooserFilter="",e._loadCopyChoices()})}
    </div>`}function yr(e,t){return e._taskId!==null||e._objectChoices.length===0?p:o`
    <div class="select-row">
      ${x()?p:o`<label>${r("object",t)}</label>`}
      ${b({label:r("object",t),value:e._entryId,onChange:i=>{e._entryId=i.target.value,e._consumesParts={},e._consumesQtyText={},e._loadParts(),e._loadForeignPools()}},o`
        ${e._objectChoices.map(i=>o`<option value=${i.entry_id} ?selected=${i.entry_id===e._entryId}>${i.name}</option>`)}
      `)}
    </div>`}function an(e,t){return o`<input type="search" class="chooser-search" aria-label=${r("beta_new_search",t)} placeholder=${r("beta_new_search",t)}
    .value=${e._chooserFilter} @input=${i=>{e._chooserFilter=i.target.value}} />`}function sn(e,t){if(e._templateChoices===null)return o`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._templateChoices.filter(a=>!i||`${a.name} ${a.template}`.toLowerCase().includes(i)).slice(0,200);return o`
    ${an(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>o`
        <button type="button" class="chooser-item template-task" @click=${()=>e._applyTemplateTask(a)}>
          <ha-icon icon=${a.schedule_type==="sensor_based"?"mdi:gauge":"mdi:calendar-sync"}></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.name}</span>
            <span class="chooser-desc">${a.template}${a.schedule?o` · ${bt({schedule:a.schedule},t)}`:a.interval_days?o` · ${w(a.interval_days,t)} ${r("unit_days",t)}`:p}</span>
          </span>
        </button>`):o`<div class="chooser-empty">—</div>`}
    </div>`}function on(e,t){if(e._copyChoices===null)return o`<div class="chooser-empty">…</div>`;let i=e._chooserFilter.trim().toLowerCase(),n=e._copyChoices.filter(a=>!i||`${a.task.name} ${a.objectName}`.toLowerCase().includes(i)).slice(0,200);return o`
    ${an(e,t)}
    <div class="chooser">
      ${n.length?n.map(a=>o`
        <button type="button" class="chooser-item copy-task" @click=${()=>{e._applyCopy(a)}}>
          <ha-icon icon="mdi:content-copy"></ha-icon>
          <span class="chooser-text">
            <span class="chooser-title">${a.task.name}</span>
            <span class="chooser-desc">${a.objectName}${a.archived?o` · <span class="chooser-archived">${r("archived",t)}</span>`:p}</span>
          </span>
        </button>`):o`<div class="chooser-empty">—</div>`}
    </div>`}var ln=M`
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
`;var vr="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z";var c=class c extends _e{constructor(){super(...arguments);this.checklistsEnabled=!1;this.scheduleTimeEnabled=!1;this.completionActionsEnabled=!1;this.adaptiveFeature=!1;this.seasonalFeature=!1;this.environmentalFeature=!1;this.defaultWarningDays=7;this.mirrorTodoDefault=[];this.todoPersonLists={};this._ruleSel=null;this._addTab="type";this._betaStep="form";this._chooserFilter="";this._templateChoices=null;this._copyChoices=null;this._objectDevice=null;this._objectMirror=null;this.parts=[];this._foreignOwners=[];this._open=!1;this._entityPickerFallback=!1;this._pickerProbeStrikes=0;this._loading=!1;this._error="";this._warning="";this._entryId="";this._taskId=null;this._series=[];this._seriesIndex=0;this._isFleetTask=!1;this._objectChoices=[];this._name="";this._type="custom";this._scheduleType="time_based";this._intervalDays="30";this._intervalUnit="days";this._dueDate="";this._keepsDate=!1;this._keptSchedule=null;this._warningDays="7";this._earliestCompletionDays="";this._intervalAnchor="completion";this._weekdays=[];this._nth="1";this._nthWeekday="5";this._domDay="1";this._domLastDay=!1;this._domBusiness=!1;this._calOffset="0";this._calMonths=[];this._hadCalMonths=!1;this._calendarEntity="";this._seasonMonths=[];this._endsMode="never";this._endsCount="";this._endsUntil="";this._schedulePreview=[];this._schedulePreviewEnded=!1;this._previewSeq=0;this._notes="";this._documentationUrl="";this._customIcon="";this._notifyIcon="";this._notifyTexts={};this._notifyTextsOpen=!1;this._priority="normal";this._labels="";this._detailsOpen=!1;this._mirrorTodoEntities=[];this._mirrorTodoMode="default";this._completeWhenEntity="";this._completeWhenState="";this._completeWhenAnyTime=!1;this._completeWhenFor="";this._enabled=!0;this._triggerEntityId="";this._triggerEntityIds=[];this._triggerEntityLogic="any";this._triggerAttribute="";this._triggerType="threshold";this._triggerAbove="";this._triggerBelow="";this._triggerEquals="";this._triggerNotEquals="";this._triggerForMinutes="0";this._triggerCombinator="any";this._triggerTargetValue="";this._triggerDeltaMode=!1;this._triggerBaselineValue="";this._liveBaselineValue=null;this._openedRule=null;this._autoCompleteOnRecovery=!1;this._holdUntilDone=!1;this._triggerFromState="";this._triggerToState="";this._triggerTargetChanges="";this._triggerRuntimeHours="";this._triggerDaysBefore="0";this._triggerIdleDays="7";this._triggerIdleMode="no_change";this._triggerTemplate="";this._templateError="";this._triggerRuntimeMaxSession="";this._triggerOnStates="";this._triggerDetailAttribute="";this._compoundLogic="AND";this._compoundConditions=[];this._suggestedAttributes=[];this._availableAttributes=[];this._entityDomain="";this._lastPerformed="";this._nfcTagId="";this._requireTagScan=!1;this._allowSkip=!0;this._askResult=!1;this._onFailDue="";this._onFailPause=[];this._onFailPauseSelf=!1;this._siblingTasks=[];this._notifyEnabled=!0;this._readingUnit="";this._readingsOpen=!1;this._readings=[];this._consumesParts={};this._sharedPoolsOpen=!1;this._consumesQtyText={};this._partsLoadFailed=!1;this._availableTags=[];this._responsibleUserId=null;this._loadedLastPerformed="";this._loadedResponsibleUserId=null;this._assigneePool=[];this._rotationStrategy="";this._weekdayAssignees=[null,null,null,null,null,null,null];this._availableUsers=[];this._checklistText="";this._phaseDefs=[];this._phaseSeq=[];this._requiredCompletion=[];this._scheduleTime="";this._scheduleTimeOn=!1;this._actionService="";this._actionTargetEntity="";this._actionTargetStored=null;this._actionTargetInitial="";this._actionSkipAuto=!1;this._actionPresent=!1;this._actionData={};this._actionDataJsonFallback="";this._actionTesting=!1;this._actionTestResult="";this._actionTestError="";this._quickOn=!1;this._qcNotes="";this._qcCost="";this._qcDuration="";this._qcFeedback="";this._qcValuesOpen=!1;this._environmentalEntity="";this._environmentalAttribute="";this._environmentalInitial="";this._environmentalAttributeInitial="";this._adaptiveEnabled=!1;this._adaptiveOpen=!1;this._adaptiveAlpha=A.alpha;this._adaptiveMin=A.min;this._adaptiveMax=A.max;this._adaptiveSeasonal=!0;this._adaptivePrediction=!0;this._adaptiveInitial="";this._adaptiveWasEnabled=!1;this._phasesOpen=!1;this._userService=null;this._session=0;this._conditionAttrOptions={};this._conditionAttrPending=new Set;this._attrSeq=0;this._attrEntitiesAsked=""}_begin(){this._session++,this._loading=!1,this._error="",this._templateError="",this._warning="",this._objectDevice=null}get _lang(){return ht(this.hass)}async openCreate(i,n,a){this._series=[],this._entryId=i,this._taskId=null,this._isFleetTask=!1,this._begin();let s=(n||[]).filter(l=>!l.object.archived&&!l.object.archived_at);!i&&s.length>0?(this._objectChoices=s.map(l=>({entry_id:l.entry_id,name:l.object.name})).sort((l,u)=>l.name.localeCompare(u.name)),this._entryId=(this._objectChoices.find(l=>l.entry_id===a)??this._objectChoices[0]).entry_id):this._objectChoices=[],this._resetFields(),this._templateChoices=null,this._copyChoices=null,this._betaStep="choose",this._ruleSel="task",this._addTab="type",this._chooserFilter="",await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}async openEdit(i,n){this._series=[],await this._edit(i,n)}async openEditSeries(i){i.length!==0&&(this._series=i,await this._editSeriesItem(0))}async _editSeriesItem(i){let n=this._series[i];this._seriesIndex=i,await this._edit(n.entryId,n.task),await this.updateComplete;let a=this.shadowRoot?.querySelector(".content");a&&(a.scrollTop=0,a.scrollIntoView({block:"start"}))}_skipSeriesItem(){this._editSeriesItem(this._seriesIndex+1)}async _edit(i,n){this._entryId=i,this._taskId=n.id,this._begin(),this._betaStep="form",this._ruleSel=null,this._addTab="type",this._objectChoices=[],vi(this,n),n.trigger_config||++this._attrSeq,this._triggerEntityId&&this._fetchEntityAttributes(this._triggerEntityId),await Promise.all([this._loadUsers(),this._loadTags(),this._loadParts(),this._loadForeignPools()]),this._open=!0}_resetFields(){fi(this),++this._attrSeq}_resetTriggerFields(){++this._attrSeq,Ce(this)}async _loadUsers(){this._userService?this._userService.updateHass(this.hass):this._userService=new Ct(this.hass);try{this._availableUsers=await this._userService.getUsers()}catch(i){console.error("Failed to load users:",i),this._availableUsers=[]}}_toggleAssignee(i){this._assigneePool=this._assigneePool.includes(i)?this._assigneePool.filter(n=>n!==i):[...this._assigneePool,i]}async _testAction(){let{error:i,showMs:n}=pi(this);this._actionTestResult=i===null?"ok":"error",i!==null&&(this._actionTestError=i),setTimeout(()=>{this._actionTestResult="",this._actionTestError=""},n)}_knownObjects(i){return this.objects?.some(n=>n.entry_id===i)?this.objects:void 0}async _loadParts(){this.parts=[];let i=this._entryId;if(!i)return;let n=this._knownObjects(i)?.find(a=>a.entry_id===i);if(this._siblingTasks=[],n){this.parts=n.parts||[],this._partsLoadFailed=!1,this._objectMirror={entryId:i,lists:n.object?.mirror_todo_entities??[]},this._siblingTasks=this._siblingsOf(n.tasks);return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:i});if(i!==this._entryId)return;this.parts=a.parts||[],this._partsLoadFailed=!1,this._siblingTasks=this._siblingsOf(a.tasks),this._objectMirror={entryId:i,lists:a.object?.mirror_todo_entities??[]}}catch{if(i!==this._entryId)return;this.parts=[],this._partsLoadFailed=!0}}_siblingsOf(i){return Pt(i,this._taskId,[this._onFailDue,...this._onFailPause])}async _loadForeignPools(){this._foreignOwners=[];let i=this._entryId;if(i)try{let n=this._knownObjects(i)??(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"})).objects;if(i!==this._entryId)return;this._foreignOwners=(n||[]).filter(a=>a.entry_id!==i&&(a.parts||[]).length>0).map(a=>({entry_id:a.entry_id,name:a.object?.name||a.entry_id,parts:a.parts||[]})).sort((a,s)=>a.name.localeCompare(s.name))}catch{this._foreignOwners=[]}}async _loadTags(){try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/tags/list"});this._availableTags=i.tags||[]}catch{this._availableTags=[]}}_fetchConditionAttributes(i){!i||!this.hass||this._conditionAttrOptions[i]||this._conditionAttrPending.has(i)||(this._conditionAttrPending.add(i),this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i}).then(n=>{let a=n;this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:a.suggested_attributes||[],available:a.available_attributes||[]}}}).catch(()=>{this._conditionAttrOptions={...this._conditionAttrOptions,[i]:{suggested:[],available:[]}}}))}async _fetchEntityAttributes(i){let n=++this._attrSeq;if(!i||!this.hass){this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain="";return}try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/entity/attributes",entity_id:i});if(n!==this._attrSeq)return;this._entityDomain=a.domain||"",this._suggestedAttributes=a.suggested_attributes||[],this._availableAttributes=a.available_attributes||[]}catch{if(n!==this._attrSeq)return;this._suggestedAttributes=[],this._availableAttributes=[],this._entityDomain=""}}_toggleRequired(i,n){let a=new Set(this._requiredCompletion);n?a.add(i):a.delete(i),this._requiredCompletion=[...a]}_patchReading(i,n){this._readings=this._readings.map(a=>a.id===i?{...a,...n}:a)}_phaseSlug(i){let n=i.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24)||"phase",a=n,s=2;for(;this._phaseDefs.some(l=>l.id===a);)a=`${n}-${s++}`;return a}_addPhaseDef(){let i=this._phaseSlug(`phase-${this._phaseDefs.length+1}`);this._phaseDefs=[...this._phaseDefs,{id:i,name:"",checklistText:"",partId:"",partQty:"",reqOverride:!1,reqFields:[],extraParts:[],carry:{}}]}_removePhaseDef(i){this._phaseDefs=this._phaseDefs.filter(n=>n.id!==i),this._phaseSeq=this._phaseSeq.filter(n=>n!==i)}_patchPhaseDef(i,n){this._phaseDefs=this._phaseDefs.map(a=>a.id===i?{...a,...n}:a)}_showSaveError(i,n){if(Kt(n)&&this._scheduleType==="sensor_based"&&this._triggerType==="template"){this._templateError=i,this._ruleSel="trigger",this.updateComplete.then(()=>this.shadowRoot?.querySelector(".template-error")?.scrollIntoView({block:"center"}));return}this._error=i}async _save(){if(this._loading)return;if(this._error="",Le(this.shadowRoot)){this._error=r("date_type_invalid",this._lang);return}if(rt(this))return;let i=xi(this);if(i!==null){this._error=i;return}if(!Ti(this))return;let n=Ei(this);if(n!==null){this._error=n;return}this._loading=!0,this._templateError="";let a=this._session,s=()=>a===this._session,{_taskId:l,_entryId:u}=this,g=this._name.trim(),v=this._scheduleType==="sensor_based"&&hi(this)?{message:Si(this,""),entity:this._environmentalEntity,attribute:this._environmentalAttribute}:null,y=et(this)?{message:Ci(this,""),snapshot:se(this)}:null,m;try{let h=await ye(this,()=>this.hass.connection.sendMessagePromise(this._savePayload()),{fallbackKey:"save_error",onError:(z,ce)=>{s()?this._showSaveError(z,ce):je(this,`${g}: ${z}`)}});if(h===void 0)return;let $=l||h?.task_id;s()&&(this._warning="");let R=z=>{let ce=r("subsave_warning",this._lang).replace("{detail}",z);s()?this._warning=ce:je(this,`${g}: ${ce}`)};$&&v&&await ye(this,{...v.message,task_id:$},{onError:R})!==void 0&&s()&&(this._environmentalInitial=v.entity,this._environmentalAttributeInitial=v.attribute),$&&y&&await ye(this,{...y.message,task_id:$},{onError:R})!==void 0&&s()&&(this._adaptiveInitial=y.snapshot);let I=s();I&&(this._warning?$&&(this._taskId=$):this._seriesIndex+1<this._series.length?m=this._seriesIndex+1:(this._open=!1,this._series=[]));let L=!l&&!(I&&this._open)&&$&&u?{entryId:u,taskId:$,name:g}:void 0;this.dispatchEvent(new CustomEvent("task-saved",{detail:{created:L}}))}finally{s()&&(this._loading=!1)}m!==void 0&&await this._editSeriesItem(m)}_savePayload(){return ki(this)}_setScheduleType(i){i==="time_based"&&!(parseInt(this._intervalDays,10)>0)&&(this._intervalDays="30"),this._scheduleType=i,this._keepsDate=!1}_close(){this._begin(),this._open=!1,this._series=[],this._pickerProbeTimer!==void 0&&(clearTimeout(this._pickerProbeTimer),this._pickerProbeTimer=void 0),this._pickerProbeStrikes=0}_patchCondition(i,n){this._compoundConditions=this._compoundConditions.map((a,s)=>s===i?{...a,...n}:a)}_addCondition(){this._compoundConditions=[...this._compoundConditions,oe()]}_removeCondition(i){this._compoundConditions=this._compoundConditions.filter((n,a)=>a!==i),this._compoundConditions.length===1&&this._flattenCompound()}_flattenCompound(){let[i]=this._compoundConditions;if(!i)return;let n=i.entityIds.split(",").map(u=>u.trim()).filter(Boolean),{entityIds:a,carry:s,...l}=i;this._compoundConditions=[],Se(this,l),this._triggerEntityId=n[0]||"",this._triggerEntityIds=n,this._triggerEntityLogic=s.entity_logic==="all"?"all":"any",this._triggerBaselineValue=s.trigger_baseline_value?.toString()||"",this._triggerRuntimeMaxSession=s.trigger_runtime_max_session_seconds?.toString()||"",n[0]&&this._fetchEntityAttributes(n[0])}_toggleWeekday(i){this._weekdays=this._weekdays.includes(i)?this._weekdays.filter(n=>n!==i):[...this._weekdays,i]}_previewScheduleDict(){return Ii(this)}willUpdate(i){if(super.willUpdate(i),!this.hass)return;let n=Di(this),a=n.join(",");if(a!==this._attrEntitiesAsked){this._attrEntitiesAsked=a;for(let s of n)this._fetchConditionAttributes(s)}}updated(i){super.updated?.(i),this._scheduleEntityPickerProbe(),(i.has("_error")&&this._error&&this._error!==r("date_type_invalid",this._lang)||i.has("_warning")&&this._warning)&&Nt(this.shadowRoot);for(let n of i.keys())if(c._PREVIEW_RELEVANT.has(String(n))){this._schedulePreviewRefresh();return}}_scheduleEntityPickerProbe(){this._entityPickerFallback||this._pickerProbeTimer!==void 0||!this._open||this._scheduleType!=="sensor_based"||(this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),1500))}_probeEntityPickers(){if(this._pickerProbeTimer=void 0,this._entityPickerFallback||!this._open)return;let i=this.shadowRoot?.querySelector("ha-form.entity-picker-form"),n=(this.shadowRoot?.querySelector(".content")?.offsetHeight??0)>0;if(!i||!n){this._pickerProbeStrikes=0;return}let a=(g,v,y=0)=>{if(!(!g||y>10)){(g.tagName?.toLowerCase()??"")==="ha-entity-picker"&&v.push(g);for(let m of[g.shadowRoot,g])if(m)for(let h of Array.from(m.children??[]))a(h,v,y+1)}},s=[...this.shadowRoot?.querySelectorAll("ha-form.entity-picker-form")??[]],l=[];for(let g of s)a(g,l);let u=l.length===0||l.some(g=>g.offsetHeight===0);if(i.offsetHeight===0||u){if(this._pickerProbeStrikes+=1,this._pickerProbeStrikes>=2){this._entityPickerFallback=!0;return}this._pickerProbeTimer=setTimeout(()=>this._probeEntityPickers(),700)}else this._pickerProbeStrikes=0}_schedulePreviewRefresh(){this._previewTimer&&clearTimeout(this._previewTimer),this._previewTimer=setTimeout(()=>{this._fetchSchedulePreview()},300)}async _fetchSchedulePreview(){let i=this._open?this._previewScheduleDict():null;if(!i){++this._previewSeq,this._schedulePreview=[],this._schedulePreviewEnded=!1;return}let n=++this._previewSeq;try{let a=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/schedule/preview",schedule:i,...this._lastPerformed?{last_performed:this._lastPerformed}:{},...this._taskId?{entry_id:this._entryId,task_id:this._taskId}:{}});if(n!==this._previewSeq)return;this._schedulePreview=a.occurrences||[],this._schedulePreviewEnded=!!a.series_ended}catch{}}_toggleCalMonth(i){this._calMonths=this._calMonths.includes(i)?this._calMonths.filter(n=>n!==i):[...this._calMonths,i]}_toggleSeasonMonth(i){this._seasonMonths=this._seasonMonths.includes(i)?this._seasonMonths.filter(n=>n!==i):[...this._seasonMonths,i]}_setNotifyText(i,n,a){this._notifyTexts={...this._notifyTexts,[i]:{...this._notifyTexts[i],[n]:a}}}_ruleDraft(){return He(this)}get _objectMirrorLists(){return this._objectMirror&&this._objectMirror.entryId===this._entryId?this._objectMirror.lists:[]}_userName(i){return this._availableUsers.find(n=>n.id===i)?.name??i}_selectRule(i){Le(this.shadowRoot)||(this._ruleSel=this._ruleSel===i?null:i,i==="add"&&this._loadObjectDevice())}_removeRule(i){i==="trigger"?(this._resetTriggerFields(),this._scheduleType=P(this)?"one_time":parseInt(this._intervalDays,10)>0?"time_based":W(this)?.kind??"manual",this._keepsDate=!1,this._keptSchedule=null):i==="schedule"&&(this._scheduleType==="sensor_based"?(this._intervalDays="",this._keepsDate=!1,this._keptSchedule=null):this._scheduleType="manual"),this._ruleSel===i&&(this._ruleSel=null)}_combineTrigger(i,n=""){if(this._triggerType!=="compound"){let a=this._triggerEntityIds.length?this._triggerEntityIds:this._triggerEntityId?[this._triggerEntityId]:[];this._compoundConditions=[{entityIds:a.join(", "),...le(this),carry:Re(this,a)}],this._compoundLogic="OR",this._triggerType="compound",this._triggerEntityId="",this._triggerEntityIds=[],this._triggerEntityLogic="any",this._holdUntilDone=!1,this._triggerBaselineValue="",this._triggerRuntimeMaxSession=""}this._compoundConditions=[...this._compoundConditions,{...oe(),type:i,entityIds:n}]}_setSensorRule(i,n=""){this._scheduleType!=="time_based"&&this._scheduleType!=="sensor_based"&&(this._intervalDays=""),this._scheduleType!=="sensor_based"&&(this._keepsDate=this._scheduleType==="one_time"&&!!this._dueDate,this._keptSchedule=null),this._scheduleType="sensor_based",this._resetTriggerFields(),this._triggerType=i,this._dropSeededInterval(),i==="compound"&&(this._compoundConditions=[oe()]),n&&(this._triggerEntityId=n,this._triggerEntityIds=[n],this._seedUpdateRule(),this._fetchEntityAttributes(n))}_dropSeededInterval(){this._triggerType!=="due_date"||this._taskId||this._intervalDays==="30"&&this._intervalUnit==="days"&&(this._intervalDays="")}_seedUpdateRule(){this._triggerType!=="state_change"||this._triggerEntityIds.length!==1||!this._triggerEntityId.startsWith("update.")||this._triggerFromState.trim()||this._triggerToState.trim()||(this._triggerFromState="off",this._triggerToState="on",this._autoCompleteOnRecovery=!0,this._holdUntilDone=!1)}_applyChoice(i){if(i.kind==="schedule"){if(i.effect==="safety"){parseInt(this._intervalDays,10)>0||(this._intervalDays="30"),this._ruleSel="trigger";return}this._scheduleType==="sensor_based"&&this._resetTriggerFields(),this._setScheduleType(i.value),this._ruleSel="schedule";return}let n=i.value;i.effect==="combine"?this._combineTrigger(n):this._setSensorRule(n),this._ruleSel="trigger"}_applySuggestion(i){if(i.target==="done_when"){i.entityId!==this._completeWhenEntity&&(this._completeWhenState=""),this._completeWhenEntity=i.entityId,this._ruleSel="completion";return}let n=i.triggerType??"threshold";this._scheduleType==="sensor_based"&&(this._triggerType==="compound"||!!this._triggerEntityId)?this._combineTrigger(n,i.entityId):this._setSensorRule(n,i.entityId),this._ruleSel="trigger"}async _loadObjectDevice(){let i=this._entryId;if(!i||this._objectDevice?.entryId===i)return;let n=null,a=null;try{let l=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"}))?.objects??[]).find(u=>u.entry_id===i);n=l?.object.ha_device_id??null,a=l?.object.area_id??null}catch{}this._entryId===i&&(this._objectDevice={entryId:i,deviceId:n,areaId:a})}async _loadTemplateChoices(){if(this._templateChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/templates",language:this._lang});this._templateChoices=(i?.templates??[]).filter(n=>!n.disabled).flatMap(n=>(n.tasks??[]).map(a=>({...a,template:n.name})))}catch{this._templateChoices=[]}}async _loadCopyChoices(){if(this._copyChoices===null)try{let i=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"});this._copyChoices=(i?.objects??[]).flatMap(n=>(n.tasks??[]).filter(a=>!a.battery_fleet_task&&!a.part_ref).map(a=>({entryId:n.entry_id,objectName:n.object.name,task:a,archived:!!(n.object.archived||a.archived)}))).sort((n,a)=>Number(n.archived)-Number(a.archived))}catch{this._copyChoices=[]}}_applyTemplateTask(i){this._name=i.name,this._type=Te.includes(i.type)?i.type:"custom";let n=i.schedule??null;tt(this,n),this._notes=i.notes||"";let a=n?.kind==="interval"?n.every:i.interval_days,s=a&&a>0?String(a):"";i.schedule_type==="sensor_based"?(this._scheduleType="sensor_based",this._intervalDays=s):n&&O.includes(n.kind)?this._scheduleType=n.kind:i.schedule_type==="manual"||!s?this._scheduleType="manual":(this._scheduleType="time_based",this._intervalDays=s,this._intervalUnit=n?.kind==="interval"&&n.unit||"days"),i.warning_days!==null&&i.warning_days!==void 0&&(this._warningDays=String(i.warning_days)),this._betaStep="form",this._ruleSel=this._scheduleType==="sensor_based"?"add":"schedule",this._ruleSel==="add"&&(this._addTab="device",this._loadObjectDevice())}async _applyCopy(i){let n=this._entryId,a=this._objectChoices;await this._edit(i.entryId,i.task),this._taskId=null,this._entryId=n,this._objectChoices=a,this._series=[],this._isFleetTask=!1,this._lastPerformed="",this._nfcTagId="",this._onFailDue="",this._onFailPause=[],this._onFailPauseSelf=!1,this._consumesParts={},this._sharedPoolsOpen=!1,this._consumesQtyText={},this._phaseDefs=this._phaseDefs.map(s=>({...s,partId:"",partQty:"",extraParts:[]})),this._adaptiveInitial=mi,this._environmentalInitial="",this._environmentalAttributeInitial="",await Promise.all([this._loadParts(),this._loadForeignPools()]),this._betaStep="form",this._ruleSel="task"}render(){if(!this._open)return o``;let i=this._lang,n=this._taskId?r("edit_task",i):r("new_task",i),a=this._seriesIndex+1<this._series.length,s=this._betaStep;return o`
      <ha-dialog open class="beta-dialog" .headerTitle=${jt(n)} .accessibleLabel=${Wt(n)}
        .headerSubtitle=${this._series.length>1?r("task_series_position",i).replace("{n}",String(this._seriesIndex+1)).replace("{total}",String(this._series.length)):void 0}
        @closed=${this._close}>
        ${Lt(n)}
        <!-- HA's header (2026): the title beside the close button; on a
             step under the start screen HA's back arrow takes its place. -->
        ${s==="template"||s==="copy"?o`<ha-icon-button slot="headerNavigationIcon" class="beta-back" .path=${vr} .label=${r("back",i)}
              @click=${()=>{this._betaStep="choose"}}></ha-icon-button>`:p}
        <div class="content beta-content">
          ${this._error?We("error",this._error):p}
          ${this._warning?We("warning",this._warning):p}
          ${s==="choose"?rn(this,i):s==="template"?sn(this,i):s==="copy"?on(this,i):nn(this,i)}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>${r("cancel",i)}</ha-button>
          ${s==="form"&&a?o`<ha-button appearance="plain" class="series-skip" .disabled=${this._loading} @click=${this._skipSeriesItem}>
                ${r("task_series_skip",i)}
              </ha-button>`:p}
          ${s==="form"?o`<ha-button @click=${this._save} .disabled=${this._loading||rt(this)}>
                ${this._loading?r("saving",i):r(a?"task_series_save_next":"save",i)}
              </ha-button>`:p}
        </div>
      </ha-dialog>
    `}};c._PREVIEW_RELEVANT=new Set(["_open","_scheduleType","_intervalDays","_intervalUnit","_intervalAnchor","_dueDate","_keepsDate","_keptSchedule","_weekdays","_nth","_nthWeekday","_domDay","_domLastDay","_domBusiness","_calOffset","_calMonths","_calendarEntity","_seasonMonths","_endsMode","_endsCount","_endsUntil","_lastPerformed"]),c.styles=[$t,xt,Yt,ln],d([k({attribute:!1})],c.prototype,"hass",2),d([k({type:Boolean,attribute:"checklists-enabled"})],c.prototype,"checklistsEnabled",2),d([k({type:Boolean,attribute:"schedule-time-enabled"})],c.prototype,"scheduleTimeEnabled",2),d([k({type:Boolean,attribute:"completion-actions-enabled"})],c.prototype,"completionActionsEnabled",2),d([k({type:Boolean,attribute:"adaptive-feature"})],c.prototype,"adaptiveFeature",2),d([k({type:Boolean,attribute:"seasonal-feature"})],c.prototype,"seasonalFeature",2),d([k({type:Boolean,attribute:"environmental-feature"})],c.prototype,"environmentalFeature",2),d([k({type:Number,attribute:"default-warning-days"})],c.prototype,"defaultWarningDays",2),d([k({attribute:!1})],c.prototype,"mirrorTodoDefault",2),d([k({attribute:!1})],c.prototype,"todoPersonLists",2),d([_()],c.prototype,"_ruleSel",2),d([_()],c.prototype,"_addTab",2),d([_()],c.prototype,"_betaStep",2),d([_()],c.prototype,"_chooserFilter",2),d([_()],c.prototype,"_templateChoices",2),d([_()],c.prototype,"_copyChoices",2),d([_()],c.prototype,"_objectDevice",2),d([_()],c.prototype,"_objectMirror",2),d([_()],c.prototype,"parts",2),d([_()],c.prototype,"_foreignOwners",2),d([_()],c.prototype,"_open",2),d([_()],c.prototype,"_entityPickerFallback",2),d([_()],c.prototype,"_loading",2),d([_()],c.prototype,"_error",2),d([_()],c.prototype,"_warning",2),d([_()],c.prototype,"_entryId",2),d([_()],c.prototype,"_taskId",2),d([_()],c.prototype,"_series",2),d([_()],c.prototype,"_seriesIndex",2),d([_()],c.prototype,"_isFleetTask",2),d([_()],c.prototype,"_objectChoices",2),d([_()],c.prototype,"_name",2),d([_()],c.prototype,"_type",2),d([_()],c.prototype,"_scheduleType",2),d([_()],c.prototype,"_intervalDays",2),d([_()],c.prototype,"_intervalUnit",2),d([_()],c.prototype,"_dueDate",2),d([_()],c.prototype,"_keepsDate",2),d([_()],c.prototype,"_keptSchedule",2),d([_()],c.prototype,"_warningDays",2),d([_()],c.prototype,"_earliestCompletionDays",2),d([_()],c.prototype,"_intervalAnchor",2),d([_()],c.prototype,"_weekdays",2),d([_()],c.prototype,"_nth",2),d([_()],c.prototype,"_nthWeekday",2),d([_()],c.prototype,"_domDay",2),d([_()],c.prototype,"_domLastDay",2),d([_()],c.prototype,"_domBusiness",2),d([_()],c.prototype,"_calOffset",2),d([_()],c.prototype,"_calMonths",2),d([_()],c.prototype,"_calendarEntity",2),d([_()],c.prototype,"_seasonMonths",2),d([_()],c.prototype,"_endsMode",2),d([_()],c.prototype,"_endsCount",2),d([_()],c.prototype,"_endsUntil",2),d([_()],c.prototype,"_schedulePreview",2),d([_()],c.prototype,"_schedulePreviewEnded",2),d([_()],c.prototype,"_notes",2),d([_()],c.prototype,"_documentationUrl",2),d([_()],c.prototype,"_customIcon",2),d([_()],c.prototype,"_notifyIcon",2),d([_()],c.prototype,"_notifyTexts",2),d([_()],c.prototype,"_notifyTextsOpen",2),d([_()],c.prototype,"_priority",2),d([_()],c.prototype,"_labels",2),d([_()],c.prototype,"_detailsOpen",2),d([_()],c.prototype,"_mirrorTodoEntities",2),d([_()],c.prototype,"_mirrorTodoMode",2),d([_()],c.prototype,"_completeWhenEntity",2),d([_()],c.prototype,"_completeWhenState",2),d([_()],c.prototype,"_completeWhenAnyTime",2),d([_()],c.prototype,"_completeWhenFor",2),d([_()],c.prototype,"_enabled",2),d([_()],c.prototype,"_triggerEntityId",2),d([_()],c.prototype,"_triggerEntityIds",2),d([_()],c.prototype,"_triggerEntityLogic",2),d([_()],c.prototype,"_triggerAttribute",2),d([_()],c.prototype,"_triggerType",2),d([_()],c.prototype,"_triggerAbove",2),d([_()],c.prototype,"_triggerBelow",2),d([_()],c.prototype,"_triggerEquals",2),d([_()],c.prototype,"_triggerNotEquals",2),d([_()],c.prototype,"_triggerForMinutes",2),d([_()],c.prototype,"_triggerCombinator",2),d([_()],c.prototype,"_triggerTargetValue",2),d([_()],c.prototype,"_triggerDeltaMode",2),d([_()],c.prototype,"_triggerBaselineValue",2),d([_()],c.prototype,"_liveBaselineValue",2),d([_()],c.prototype,"_autoCompleteOnRecovery",2),d([_()],c.prototype,"_holdUntilDone",2),d([_()],c.prototype,"_triggerFromState",2),d([_()],c.prototype,"_triggerToState",2),d([_()],c.prototype,"_triggerTargetChanges",2),d([_()],c.prototype,"_triggerRuntimeHours",2),d([_()],c.prototype,"_triggerDaysBefore",2),d([_()],c.prototype,"_triggerIdleDays",2),d([_()],c.prototype,"_triggerIdleMode",2),d([_()],c.prototype,"_triggerTemplate",2),d([_()],c.prototype,"_templateError",2),d([_()],c.prototype,"_triggerRuntimeMaxSession",2),d([_()],c.prototype,"_triggerOnStates",2),d([_()],c.prototype,"_triggerDetailAttribute",2),d([_()],c.prototype,"_compoundLogic",2),d([_()],c.prototype,"_compoundConditions",2),d([_()],c.prototype,"_suggestedAttributes",2),d([_()],c.prototype,"_availableAttributes",2),d([_()],c.prototype,"_entityDomain",2),d([_()],c.prototype,"_lastPerformed",2),d([_()],c.prototype,"_nfcTagId",2),d([_()],c.prototype,"_requireTagScan",2),d([_()],c.prototype,"_allowSkip",2),d([_()],c.prototype,"_askResult",2),d([_()],c.prototype,"_onFailDue",2),d([_()],c.prototype,"_onFailPause",2),d([_()],c.prototype,"_onFailPauseSelf",2),d([_()],c.prototype,"_siblingTasks",2),d([_()],c.prototype,"_notifyEnabled",2),d([_()],c.prototype,"_readingUnit",2),d([_()],c.prototype,"_readingsOpen",2),d([_()],c.prototype,"_readings",2),d([_()],c.prototype,"_consumesParts",2),d([_()],c.prototype,"_sharedPoolsOpen",2),d([_()],c.prototype,"_consumesQtyText",2),d([_()],c.prototype,"_partsLoadFailed",2),d([_()],c.prototype,"_availableTags",2),d([_()],c.prototype,"_responsibleUserId",2),d([_()],c.prototype,"_assigneePool",2),d([_()],c.prototype,"_rotationStrategy",2),d([_()],c.prototype,"_weekdayAssignees",2),d([_()],c.prototype,"_availableUsers",2),d([_()],c.prototype,"_checklistText",2),d([_()],c.prototype,"_phaseDefs",2),d([_()],c.prototype,"_phaseSeq",2),d([_()],c.prototype,"_requiredCompletion",2),d([_()],c.prototype,"_scheduleTime",2),d([_()],c.prototype,"_scheduleTimeOn",2),d([_()],c.prototype,"_actionService",2),d([_()],c.prototype,"_actionTargetEntity",2),d([_()],c.prototype,"_actionSkipAuto",2),d([_()],c.prototype,"_actionPresent",2),d([_()],c.prototype,"_actionData",2),d([_()],c.prototype,"_actionDataJsonFallback",2),d([_()],c.prototype,"_actionTesting",2),d([_()],c.prototype,"_actionTestResult",2),d([_()],c.prototype,"_actionTestError",2),d([_()],c.prototype,"_quickOn",2),d([_()],c.prototype,"_qcNotes",2),d([_()],c.prototype,"_qcCost",2),d([_()],c.prototype,"_qcDuration",2),d([_()],c.prototype,"_qcFeedback",2),d([_()],c.prototype,"_qcValuesOpen",2),d([_()],c.prototype,"_environmentalEntity",2),d([_()],c.prototype,"_environmentalAttribute",2),d([_()],c.prototype,"_adaptiveEnabled",2),d([_()],c.prototype,"_adaptiveOpen",2),d([_()],c.prototype,"_adaptiveAlpha",2),d([_()],c.prototype,"_adaptiveMin",2),d([_()],c.prototype,"_adaptiveMax",2),d([_()],c.prototype,"_adaptiveSeasonal",2),d([_()],c.prototype,"_adaptivePrediction",2),d([_()],c.prototype,"_phasesOpen",2),d([_()],c.prototype,"_conditionAttrOptions",2);var gt=c;customElements.get("maintenance-task-dialog")||customElements.define("maintenance-task-dialog",gt);export{gt as MaintenanceTaskDialog,J as applyTypeFields,xe as typeFieldsFromConfig};
