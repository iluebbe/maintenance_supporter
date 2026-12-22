/*! maintenance_supporter frontend 2.129.0 */
import{c as B,d as Bt,e as J,h as Ut,i as Zt,j as Q,k as Yt,l as Gt}from"./chunk-BPSK2GCE.js";import{a as X,b as Dt}from"./chunk-KI3QYPGP.js";import{a as pt}from"./chunk-OAAUBU6L.js";import{a as Ct,b as j,c as Pt}from"./chunk-63BGFKMM.js";import{a as St,c as Nt,e as zt,f as Vt,h as Wt}from"./chunk-AEPDCPX5.js";import{a as q,c as At}from"./chunk-WLQI2P4T.js";import"./chunk-OG3U5XNI.js";import"./chunk-LF4JAXRZ.js";import"./chunk-Q6TNGLON.js";import"./chunk-U5O3YRJ7.js";import{b as Tt}from"./chunk-ATRZSWVB.js";import{b as Lt,c as It,i as Et}from"./chunk-QLDZ4BV5.js";import{c as dt,f as ct}from"./chunk-OZUQLJ2V.js";import{a as Ht}from"./chunk-RH6A63EK.js";import"./chunk-FOYBVX7U.js";import"./chunk-FZDREVDC.js";import{a as Ft,b as Ot,c as jt,d as qt}from"./chunk-VBE4DRZF.js";import"./chunk-FJ2I2IVO.js";import{a as kt,b as Mt}from"./chunk-VNAALTWC.js";import"./chunk-3UQHOJSF.js";import"./chunk-NEH7WESK.js";import{a as lt}from"./chunk-MHC57C4U.js";import"./chunk-LHV3RSRH.js";import"./chunk-RQXU4GRO.js";import"./chunk-N62YTDZZ.js";import{a as Rt}from"./chunk-GXAAFYCH.js";import"./chunk-LG4V4H57.js";import"./chunk-HMZGS4FS.js";import"./chunk-5BLFGYQY.js";import"./chunk-DZ5VMH7O.js";import"./chunk-LVDH7UEU.js";import{a as _t,b as f,d as K}from"./chunk-WT4FAJOV.js";import{A as Y,B as H,C as F,E as gt,F as E,G as bt,H as $t,I as O,M as G,O as xt,S as wt,T as D,a as ut,d as a,e as A,g as o,i as ht,j as mt,l as ft,n as yt,o as W,r as y,v as L,w as vt,x as I}from"./chunk-MAGYAOX2.js";import{a as m,c as rt,d as st,f as it,g as at,k as ot,l as s,p as Z,q as z,s as V,u as C}from"./chunk-P3QJSZVL.js";function Kt(e,r,t=new Date){let n=e?.hours,i=C(e?.snoozed_until);if(typeof n!="number"||!Number.isFinite(i))return s("snoozed",r);let d=Z(),c=z(i,d)===z(t,d)?Y(new Date(i),r):F(e.snoozed_until,r);return yt("snoozed_for","snoozed_for_one",n,r,"hours").replace("{until}",c)}var Xt=e=>typeof e=="number"&&Number.isInteger(e)&&e>0;function Me(e){return e&&Xt(e.ref_no)?String(e.ref_no):null}function Jt(e,r){let t=Me(e);return t&&r&&Xt(r.ref_no)?`${t}.${r.ref_no}`:null}function Qt(e,r){return e?a`<span class="ref-chip" title=${r??""}>#${e}</span>`:o}var He={"Completed from dashboard button":"hist_note_button","Auto-completed: sensor recovered":"hist_note_auto_recovered_plain","Completed from the To-do list":"hist_note_todo","Completed by voice":"hist_note_voice","Completed from the notification":"hist_note_notification","Completed via NFC tag":"hist_note_nfc","Completed from the shopping list":"hist_note_shopping_list","Completed from a mirrored to-do list":"hist_note_todo_mirror","Skipped from notification":"hist_note_skipped_notification","Skipped from dashboard button":"hist_note_skipped_button","Skipped before vacation":"hist_note_skipped_vacation","Sensor trigger activated":"hist_note_sensor_triggered","Initial value set during task creation":"hist_note_initial"},te={name:"name",notes:"notes_label",recurrence:"task_section_schedule","warning days":"warning_days"},Ce=[[/^Auto-completed: sensor recovered \((.+)\)$/,"hist_note_auto_recovered",(e,r)=>({value:e[1].trim()!==""&&Number.isFinite(Number(e[1]))?y(Number(e[1]),r,{maximumFractionDigits:10}):e[1]})],[/^Auto-completed: (.+) changed to (.+)$/,"hist_note_auto_entity",e=>({entity:e[1],state:e[2]})],[/^Reset to (\d{4}-\d{2}-\d{2})$/,"hist_note_reset",(e,r)=>({date:H(e[1],r)})],[/^Trigger entity replaced: (.+) → (.+)$/,"hist_note_trigger_replaced",e=>({old:e[1],new:e[2]})],[/^From the template: (.+)$/,"hist_note_template_updated",(e,r)=>({fields:e[1].split(", ").map(t=>te[t]?s(te[t],r):t).join(", ")})],[/^Sensor trigger removed \(entity was: (.+)\)\. Schedule converted to (\w+)\.$/,"hist_note_trigger_removed",(e,r)=>({entity:e[1],schedule:s(e[2],r)})],[/^Entity (.+) removed from compound trigger; (\d+) conditions remain\.$/,"hist_note_compound_removed",e=>({entity:e[1],count:e[2]})]];function ee(e,r){if(!e)return"";let t=He[e.trim()];if(t)return s(t,r);for(let[n,i,d]of Ce){let l=e.trim().match(n);if(l){let c=d(l,r);return s(i,r).replace(/\{(\w+)\}/g,(u,_)=>c[_]??u)}}return e}function ne(e,r){let t=ee(e,r);return t===e&&Bt(t)?B(t):t}function re(e,r){let t=Math.max(1,Math.round(e/6e4));if(t<60)return W(t,"minute",r);let n=Math.round(e/36e5);return n<48?W(n,"hour",r):W(Math.round(e/864e5),"day",r)}function P(e){return typeof e=="string"?e.trim():""}function se(e,r){let t=P(e.entity);return!t||!r.entityName||(r.sensors??1)<2?"":r.entityName(t)}var Pe=new Set(["triggered","completed","skipped","reset"]);function Te(e,r,t){let n=C(e.timestamp);if(!r||Number.isNaN(n))return"";let i=null,d=-1/0;for(let l of r){if(l===e||!Pe.has(l.type))continue;let c=C(l.timestamp);Number.isNaN(c)||c>n||c<d||c===n&&l.type!=="triggered"||(i=l,d=c)}return!i||i.type!=="triggered"||!(n-d>0)?"":s("trigger_after_report",t).split("{duration}").join(re(n-d,t))}function Ae(e,r,t){let n=e.trigger_change;if(!n||typeof n!="object")return"";let i=P(n.installed),d=[i?s("trigger_update_installed",r).split("{installed}").join(i):"",Te(e,t.history,r)].filter(Boolean),l=se(n,t),c=d.join(" \xB7 ");return l&&c?`${l}: ${c}`:l||c}function ie(e,r,t={}){if(e.type==="completed")return Ae(e,r,t);let n=e.trigger_change;if(n&&typeof n=="object"){let i=se(n,t),d=v=>i?`${i}: ${v}`:v,l=P(n.latest),c=P(n.installed);if(l&&c&&l!==c)return d(s("trigger_update_available",r).split("{latest}").join(l).split("{installed}").join(c));let u=v=>v&&t.stateWords?t.stateWords(P(n.entity),v):v,_=u(P(n.to)),g=u(P(n.from));if(_)return d(`${s("trigger_val",r)}: ${g?`${g} \u2192 `:""}${_}`)}return t.stateRule||typeof e.trigger_value!="number"||!Number.isFinite(e.trigger_value)?"":`${s("trigger_val",r)}: ${L(y(e.trigger_value,r,{maximumFractionDigits:3}),t.unit,r)}`}function ae(e){let r=t=>{let n=C(t.timestamp);return Number.isNaN(n)?-1/0:n};return(e??[]).map((t,n)=>({entry:t,index:n,at:r(t)})).sort((t,n)=>n.at-t.at||n.index-t.index).map(t=>t.entry)}function Le(e){return{unit:e.triggerUnit,stateRule:e.stateRule,entityName:r=>St(e.hass,r),stateWords:Wt(e.hass,e.task?.trigger_config),sensors:Nt(e.task?.trigger_config).length,history:e.task?.history}}function Ie(e,r){return e.taskRef&&r.ref_no?`${e.taskRef}-${r.ref_no}`:null}function Ee(e,r){let t=lt(r);return t.length>0?a`<div class="history-photos">
        ${t.map(n=>a`<maintenance-history-photo .hass=${e} .docId=${n}></maintenance-history-photo>`)}
      </div>`:o}function De(e,r){let t=r.lang,n=l=>y(l,t,{maximumFractionDigits:3}),i=l=>l==null?"":` (${l>=0?"+":""}${n(l)})`,d=dt(e);return d.length>0?a`<div class="history-readings">
      ${d.map(l=>a`<span class="history-reading">
        <span class="history-reading-name">${l.name}</span>
        <span class="history-reading-value">${L(n(l.value),l.unit,t)}${i(r.readingSlotDelta?.(e,l.id))}</span>
      </span>`)}
    </div>`:e.reading_value!=null?a`<div class="history-readings"><span class="history-reading">
      <span class="history-reading-name">${s("reading_label",t)}</span>
      <span class="history-reading-value">${L(n(e.reading_value),r.readingUnit,t)}${i(r.readingDelta?.(e))}</span>
    </span></div>`:o}function Re(e,r){let t=It(e.result);return t?a`<span class="history-result ${t}"><ha-icon .icon=${Et[t]}></ha-icon>${s(Lt[t],r)}</span>`:o}function oe(e,r,t={}){let n=r.lang,{compact:i=!1,showRef:d=!0,showBadges:l=!0,showEdit:c=!0,showHead:u=!0}=t,_=r.openEdit,g=c&&!!_&&rt.includes(e.type),v=typeof e.parts_cost=="number"?e.parts_cost:null,k=e.cost_basis==="use",b=k&&!!e.purchase,$=ie(e,n,Le(r));return a`
    <div class="history-entry${i?" compact":""}">
      ${i?o:a`<div class="history-icon ${e.type}" style="background: ${st(e.type)}">
            <ha-icon .icon=${at[e.type]||"mdi:circle"}></ha-icon>
          </div>`}
      <div class="history-content">
        ${u?a`<div class="history-row">
          <strong>${s(e.type,n)}${Re(e,n)}</strong>
          ${d?Qt(Ie(r,e),s("ref_number",n)):o}
          ${l&&e.phase_id?a`<span class="history-phase-badge">${r.phaseNames?.[e.phase_id]||e.phase_id}</span>`:o}
          ${l&&e.auto?a`<span class="history-auto-badge">${s("history_auto",n)}</span>`:o}
          ${g?a`<button class="history-edit-btn"
                     title=${s("history_edit_button",n)}
                     @click=${()=>_(e)}>
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>`:o}
        </div>
        <div class="history-date">${F(e.timestamp,n)}</div>`:o}
        ${e.notes?a`<div class="history-notes">${ne(e.notes,n)}</div>`:o}
        ${Ee(r.hass,e)}
        ${De(e,r)}
        ${e.cost!=null||e.duration!=null||$||v!=null?a`<div class="history-details">
              ${e.cost!=null?b?a`<span>${s("history_purchase_stock",n).replace("{amount}",I(e.cost,r.currencySymbol,n))}</span>`:e.cost<0?a`<span class="history-credit">${vt(e.cost,r.currencySymbol,n)}</span>`:a`<span>${s("cost",n)}: ${I(e.cost,r.currencySymbol,n)}</span>`:o}
              ${v!=null?a`<span title=${s(k?"history_parts_counted_hint":"history_parts_info_hint",n)}>${s(k?"history_parts_counted":"history_parts_info",n).replace("{amount}",I(v,r.currencySymbol,n))}</span>`:o}
              ${e.duration!=null?a`<span>${s("duration",n)}: ${O(e.duration,n)}</span>`:o}
              ${$?a`<span>${$}</span>`:o}
            </div>`:o}
      </div>
    </div>
  `}async function le(e,r,t){if(!e)return null;let n={title:s("delete",t),confirmText:s("delete",t),danger:!0};if(!r?.part_ref)return await e.confirm({...n,message:s("delete_task_confirm",t)})?{}:null;let i=await e.confirmWithCheck({...n,message:s("delete_buy_task_confirm",t),check:s("delete_buy_task_off",t)});return i.confirmed?i.checked?{disable_auto_buy_task:!0}:{}:null}var de="maintenance-part-order-dialog";function ce(e,r,t){let n=t?.part_ref?.part_id;return n?e.find(d=>d.entry_id===r)?.parts?.find(d=>d.id===n)??null:null}function tt(e,r){let t=y(e.quantity,r);return e.expected?s("part_ordered_arrives",r).replace("{qty}",t).replace("{date}",H(e.expected,r)):s("part_ordered",r).replace("{qty}",t)}function Se(){return document.querySelector("home-assistant")?.shadowRoot??document.body}async function pe(e,r,t,n){await import("./part-order-dialog-LEN2G5D2.js");let i=Se(),d=i.querySelector(de);return d||(d=document.createElement(de),i.appendChild(d)),d.hass=e,d.ask({entryId:r,part:t,lang:n})}async function ue(e,r,t,n){let i=n.lang;return n.ask&&!await Mt(e,{title:s("part_order_cancel",i),message:[t.name,t.on_order?tt(t.on_order,i):""].filter(Boolean).join(" \xB7 "),confirmText:s("part_order_cancel",i),cancelText:s("back",i),danger:!0})?!1:await D({hass:e},{type:"maintenance_supporter/part/order_cancel",entry_id:r,part_id:t.id},{lang:i,busy:n.busy,onError:n.onError})!==void 0}function p(e){return e.toFixed(1)}function he(e,r){let t=e.interval_analysis,n=t?.weibull_beta,i=t?.weibull_eta;if(n==null||i==null||i<=0)return o;let d=e.interval_days??0,l=e.suggested_interval??d;return a`
    <div class="weibull-section">
      <div class="weibull-title">
        <ha-svg-icon aria-hidden="true" path="M3,14L3.5,14.07L8.07,9.5C7.89,8.85 8.06,8.11 8.59,7.59C9.37,6.8 10.63,6.8 11.41,7.59C11.94,8.11 12.11,8.85 11.93,9.5L14.5,12.07L15,12C15.18,12 15.35,12 15.5,12.07L19.07,8.5C19,8.35 19,8.18 19,8A2,2 0 0,1 21,6A2,2 0 0,1 23,8A2,2 0 0,1 21,10C20.82,10 20.65,10 20.5,9.93L16.93,13.5C17,13.65 17,13.82 17,14A2,2 0 0,1 15,16A2,2 0 0,1 13,14L13.07,13.5L10.5,10.93C10.18,11 9.82,11 9.5,10.93L4.93,15.5L5,16A2,2 0 0,1 3,18A2,2 0 0,1 1,16A2,2 0 0,1 3,14Z"></ha-svg-icon>
        ${s("weibull_reliability_curve",r)}
        ${Ne(n,r)}
      </div>
      ${ze(n,i,d,l,r)}
      ${Ve(t,r)}
      ${t?.confidence_interval_low!=null?We(t,e,r):o}
    </div>
  `}function Ne(e,r){let t,n,i;return e<.8?(t="early_failures",n="M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z",i="beta_early_failures"):e<=1.2?(t="random_failures",n="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M13,17H11V15H13V17M13,13H11V7H13V13Z",i="beta_random_failures"):e<=3.5?(t="wear_out",n="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4M12,6A6,6 0 0,1 18,12H12V6Z",i="beta_wear_out"):(t="highly_predictable",n="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M11,16.5L18,9.5L16.59,8.09L11,13.67L7.91,10.59L6.5,12L11,16.5Z",i="beta_highly_predictable"),a`
    <span class="beta-badge ${t}">
      <ha-svg-icon path="${n}"></ha-svg-icon>
      ${s(i,r)} (\u03B2=${y(e,r,2)})
    </span>
  `}function ze(e,r,t,n,i){let b=Math.max(t,n,r,1)*1.3,$=50,M=[];for(let x=0;x<=$;x++){let w=x/$*b,xe=1-Math.exp(-Math.pow(w/r,e)),we=32+w/b*260,ke=136-xe*128;M.push([we,ke])}let R=M.map(([x,w])=>`${p(x)},${p(w)}`).join(" "),U="M32,136 "+M.map(([x,w])=>`L${p(x)},${p(w)}`).join(" ")+` L${p(M[$][0])},136 Z`,T=32+t/b*260,S=1-Math.exp(-Math.pow(t/r,e)),N=136-S*128,be=y((1-S)*100,i,0),nt=32+n/b*260,$e=[0,.25,.5,.75,1];return a`
    <div class="weibull-chart">
      <svg viewBox="0 0 ${300} ${160}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_weibull",i)}">
        ${$e.map(x=>{let w=136-x*128;return A`
            <line x1="${32}" y1="${p(w)}" x2="${292}" y2="${p(w)}"
              stroke="var(--divider-color)" stroke-width="0.5" stroke-dasharray="${x===.5?"4,3":o}" />
            <text x="${28}" y="${p(w+3)}" fill="var(--secondary-text-color)"
              font-size="8" text-anchor="end">${y(x*100,i,0)}%</text>
          `})}

        <text x="${32}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">0</text>
        <text x="${324/2}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(b/2)}</text>
        <text x="${292}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(b)}</text>

        <path d="${U}" fill="var(--primary-color, #03a9f4)" opacity="0.08" />
        <polyline points="${R}" fill="none"
          stroke="var(--primary-color, #03a9f4)" stroke-width="2" />

        ${t>0?A`
          <line x1="${p(T)}" y1="${8}" x2="${p(T)}" y2="${p(136)}"
            stroke="var(--primary-color, #03a9f4)" stroke-width="1.5" stroke-dasharray="4,3" />
          <circle cx="${p(T)}" cy="${p(N)}" r="3"
            fill="var(--primary-color, #03a9f4)" />
          <text x="${p(T+4)}" y="${p(N-6)}" fill="var(--primary-color, #03a9f4)"
            font-size="9" font-weight="600">R=${be}%</text>
        `:o}

        ${n>0&&n!==t?A`
          <line x1="${p(nt)}" y1="${8}" x2="${p(nt)}" y2="${p(136)}"
            stroke="var(--success-color, #4caf50)" stroke-width="1.5" stroke-dasharray="4,3" />
        `:o}

        <line x1="${32}" y1="${8}" x2="${32}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
        <line x1="${32}" y1="${136}" x2="${292}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
      </svg>
    </div>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4)"></span> ${s("weibull_failure_probability",i)}</span>
      ${t>0?a`<span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4); opacity:0.5"></span> ${s("current_interval_marker",i)}</span>`:o}
      ${n>0&&n!==t?a`<span class="legend-item"><span class="legend-swatch" style="background:var(--success-color, #4caf50)"></span> ${s("recommended_marker",i)}</span>`:o}
    </div>
  `}function Ve(e,r){return a`
    <div class="weibull-info-row">
      <div class="weibull-info-item">
        <span>${s("characteristic_life",r)}</span>
        <span class="weibull-info-value">${E(Math.round(e.weibull_eta),r)}</span>
      </div>
      ${e.weibull_r_squared!=null?a`
        <div class="weibull-info-item">
          <span>${s("weibull_r_squared",r)}</span>
          <span class="weibull-info-value">${y(e.weibull_r_squared,r,3)}</span>
        </div>
      `:o}
    </div>
  `}function We(e,r,t){let n=e.confidence_interval_low,i=e.confidence_interval_high,d=r.suggested_interval??r.interval_days??0,l=r.interval_days??0,c=Math.max(0,n-5),_=i+5-c,g=(n-c)/_*100,v=(i-n)/_*100,k=(d-c)/_*100,b=l>0?(l-c)/_*100:-1;return a`
    <div class="confidence-range">
      <div class="confidence-range-title">
        ${s("confidence_interval",t)}: ${E(d,t)} (${n}\u2013${i})
      </div>
      <div class="confidence-bar">
        <div class="confidence-fill" style="left:${p(g)}%;width:${p(v)}%"></div>
        ${b>=0?a`<div class="confidence-marker current" style="left:${p(b)}%"></div>`:o}
        <div class="confidence-marker recommended" style="left:${p(k)}%"></div>
      </div>
      <div class="confidence-labels">
        <span class="confidence-text low">${s("confidence_conservative",t)} (${n}${s("days",t).charAt(0)})</span>
        <span class="confidence-text high">${s("confidence_aggressive",t)} (${i}${s("days",t).charAt(0)})</span>
      </div>
    </div>
  `}function et(e){return Math.max(1,Math.round(e||0))}var Fe={one:"sensor_prediction_urgency_one",few:"sensor_prediction_urgency_few",other:"sensor_prediction_urgency"};function _e(e,r,t){let n=e.degradation_trend!=null&&e.degradation_trend!=="insufficient_data",i=e.days_until_threshold!=null,d=e.environmental_factor!=null&&e.environmental_factor!==1;if(!n&&!i&&!d)return o;let l=e.degradation_trend==="rising"?"M16,6L18.29,8.29L13.41,13.17L9.41,9.17L2,16.59L3.41,18L9.41,12L13.41,16L19.71,9.71L22,12V6H16Z":e.degradation_trend==="falling"?"M16,18L18.29,15.71L13.41,10.83L9.41,14.83L2,7.41L3.41,6L9.41,12L13.41,8L19.71,14.29L22,12V18H16Z":"M22,12L18,8V11H3V13H18V16L22,12Z";return a`
    <div class="prediction-section">
      ${e.sensor_prediction_urgency?a`
        <div class="prediction-urgency-banner">
          <ha-svg-icon path="M1,21H23L12,2L1,21M12,18A1,1 0 0,1 11,17A1,1 0 0,1 12,16A1,1 0 0,1 13,17A1,1 0 0,1 12,18M13,15H11V10H13V15Z"></ha-svg-icon>
          ${s(bt(et(e.days_until_threshold),r,Fe),r).replace("{days}",String(et(e.days_until_threshold)))}
        </div>
      `:o}
      <div class="prediction-title">
        <ha-svg-icon path="M2,2V4H7V2H2M22,2V4H13V2H22M7,7V9H2V7H7M22,7V9H13V7H22M7,12V14H2V12H7M22,12V14H13V12H22M7,17V19H2V17H7M22,17V19H13V17H22M9,2V19L12,22L15,19V2H9M11,4H13V17.17L12,18.17L11,17.17V4Z"></ha-svg-icon>
        ${s("sensor_prediction",r)}
      </div>
      <div class="prediction-grid">
        ${n?a`
          <div class="prediction-item">
            <ha-svg-icon path="${l}"></ha-svg-icon>
            <span class="prediction-label">${s("degradation_trend",r)}</span>
            <span class="prediction-value ${e.degradation_trend}">${s("trend_"+e.degradation_trend,r)}</span>
            ${e.degradation_rate!=null?a`<span class="prediction-rate">${e.degradation_rate>0?"+":""}${y(e.degradation_rate,r,Math.abs(e.degradation_rate)>=10?0:1)} ${e.trigger_entity_info?.unit_of_measurement||""}/${s("day_short",r)}</span>`:o}
          </div>
        `:o}
        ${i?a`
          <div class="prediction-item">
            <ha-svg-icon path="M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12.5,8H11V14L15.75,16.85L16.5,15.62L12.5,13.25V8M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72Z"></ha-svg-icon>
            <span class="prediction-label">${s("days_until_threshold",r)}</span>
            <span class="prediction-value prediction-days${e.days_until_threshold===0?" exceeded":e.sensor_prediction_urgency?" urgent":""}">${e.days_until_threshold===0?s("threshold_exceeded",r):"~"+gt(et(e.days_until_threshold),r)}</span>
            ${e.threshold_prediction_date?a`<span class="prediction-date">${H(e.threshold_prediction_date,r)}</span>`:o}
            ${e.threshold_prediction_confidence?a`<span class="confidence-dot ${e.threshold_prediction_confidence}"></span>`:o}
            ${(e.prediction_cycles??0)>0?a`<span class="prediction-cycles">${s("prediction_cycles",r)}: ${e.prediction_cycles}</span>`:o}
          </div>
        `:o}
        ${d&&t.environmental?a`
          <div class="prediction-item">
            <ha-svg-icon path="M15,13V5A3,3 0 0,0 12,2A3,3 0 0,0 9,5V13A5,5 0 0,0 7,17A5,5 0 0,0 12,22A5,5 0 0,0 17,17A5,5 0 0,0 15,13M12,4A1,1 0 0,1 13,5V8H11V5A1,1 0 0,1 12,4Z"></ha-svg-icon>
            <span class="prediction-label">${s("environmental_adjustment",r)}</span>
            <span class="prediction-value">${y(e.environmental_factor,r,2)}x</span>
            ${e.environmental_entity?a`<span class="prediction-entity entity-link" role="button" tabindex="0" @keydown=${J} @click=${c=>xt(c,e.environmental_entity)}>${e.environmental_entity}</span>`:o}
          </div>
        `:o}
      </div>
    </div>
  `}function me(e,r,t,n){let i=Math.max(e||1,r);return a`
    <div class="interval-comparison">
      <div class="interval-bar">
        <div class="interval-label">
          ${s("current",n)}: ${e!=null?E(e,n):"\u2014"}
        </div>
        <div class="interval-visual current"
          style="width: ${e!=null?Math.min(e/i*100,100):0}%"></div>
      </div>
      <div class="interval-bar">
        <div class="interval-label">
          ${s("recommended",n)}: ${E(r,n)}
          <span class="confidence-badge ${t}">${s(`confidence_${t}`,n)}</span>
        </div>
        <div class="interval-visual suggested"
          style="width: ${Math.min(r/i*100,100)}%"></div>
      </div>
    </div>
  `}var fe=["month_jan","month_feb","month_mar","month_apr","month_may","month_jun","month_jul","month_aug","month_sep","month_oct","month_nov","month_dec"];function ye(){return Number(V().slice(5,7))-1}function ve(e,r,t){if(!t.seasonal||!e.seasonal_factor||e.seasonal_factor===1)return o;let n=fe.map(c=>s(c,r)),i=ye(),d=e.seasonal_factors||e.interval_analysis?.seasonal_factors||null,l=d&&d.length===12?d:n.map((c,u)=>{let _=e.seasonal_factor||1,g=Math.sin((u-6)*Math.PI/6)*.3;return Math.max(.7,Math.min(1.3,_+g))});return a`
    <div class="seasonal-card-compact">
      <h4>${s("seasonal_awareness",r)}</h4>
      <div class="seasonal-mini-chart">
        ${l.map((c,u)=>{let _=c*40,g=c<.9?"low":c>1.1?"high":"normal";return a`
            <div class="seasonal-bar ${g} ${u===i?"current":""}"
                 style="height: ${_}px"
                 title="${n[u]}: ${y(c,r,2)}x">
            </div>
          `})}
      </div>
      <div class="seasonal-legend">
        <span class="legend-item"><span class="dot low"></span> ${s("shorter",r)}</span>
        <span class="legend-item"><span class="dot normal"></span> ${s("normal",r)}</span>
        <span class="legend-item"><span class="dot high"></span> ${s("longer",r)}</span>
      </div>
    </div>
  `}function ge(e,r){return Oe(e,r)}function Oe(e,r){let t=e.seasonal_factors??e.interval_analysis?.seasonal_factors;if(!t||t.length!==12)return o;let n=e.interval_analysis?.seasonal_reason,i=ye(),d=300,l=100,c=8,_=l-c-4,g=Math.max(...t,1.5),v=d/12,k=v*.65,b=c+_-1/g*_;return a`
    <div class="seasonal-chart">
      <div class="seasonal-chart-title">
        <ha-svg-icon aria-hidden="true" path="M17.75 4.09L15.22 6.03L16.13 9.09L13.5 7.28L10.87 9.09L11.78 6.03L9.25 4.09L12.44 4L13.5 1L14.56 4L17.75 4.09M21.25 11L19.61 12.25L20.2 14.23L18.5 13.06L16.8 14.23L17.39 12.25L15.75 11L17.81 10.95L18.5 9L19.19 10.95L21.25 11M18.97 15.95C19.8 15.87 20.69 17.05 20.16 17.8C19.84 18.25 19.5 18.67 19.08 19.07C15.17 23 8.84 23 4.94 19.07C1.03 15.17 1.03 8.83 4.94 4.93C5.34 4.53 5.76 4.17 6.21 3.85C6.96 3.32 8.14 4.21 8.06 5.04C7.79 7.9 8.75 10.87 10.95 13.06C13.14 15.26 16.1 16.22 18.97 15.95Z"></ha-svg-icon>
        ${s("seasonal_chart_title",r)}
        ${n?a`<span class="source-tag">${n==="learned"?s("seasonal_learned",r):s("seasonal_manual",r)}</span>`:o}
      </div>
      <svg viewBox="0 0 ${d} ${l}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_seasonal",r)}">
        <line x1="0" y1="${p(b)}" x2="${d}" y2="${p(b)}"
          stroke="var(--divider-color)" stroke-width="1" stroke-dasharray="4,3" />
        ${t.map(($,M)=>{let R=$/g*_,U=M*v+(v-k)/2,T=c+_-R,S=M===i,N=$<1?"var(--success-color, #4caf50)":$>1?"var(--warning-color, #ff9800)":"var(--secondary-text-color)";return A`
            <rect x="${p(U)}" y="${p(T)}"
              width="${p(k)}" height="${p(R)}"
              fill="${N}" opacity="${S?1:.5}" rx="2" />
          `})}
      </svg>
      <div class="seasonal-labels">
        ${fe.map(($,M)=>a`<span class="seasonal-label ${M===i?"active-month":""}">${s($,r)}</span>`)}
      </div>
    </div>
  `}var h=class extends ht{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._taskId=null;this._task=null;this._objectName="";this._buyPart=null;this._taskRef=null;this._busy=!1;this._error="";this._showSkip=!1;this._showReset=!1;this._showPostpone=!1;this._showDetails=!1;this._showAdaptive=!1;this._skipReason="";this._resetDate="";this._postponeDate="";this._features={adaptive:!1,seasonal:!1,environmental:!1,budget:!1,groups:!1,checklists:!1,schedule_time:!1,completion_actions:!1,places:!1};this._toast="";this._toastTimer=new Rt;this._access=Ct;this._currencySymbol="";this._partsCostMode="purchase";this._loadSeq=0}get _lang(){return ot(this.hass)}async openFor(t,n){(t!==this._entryId||n!==this._taskId)&&(this._task=null),this._entryId=t,this._taskId=n,this._error="",this._busy=!1,this._showSkip=!1,this._showReset=!1,this._showPostpone=!1,this._showAdaptive=!1,this._skipReason="",this._postponeDate="",this._resetDate=V(),this._open=!0,await Promise.all([this._loadTask(),this._loadFeatures()])}async _loadFeatures(){let t=await Pt(this.hass);this._features={...this._features,...t.features},this._access=t.access,this._currencySymbol=mt(t.budget??void 0),ft(t.budget??void 0),this._partsCostMode=t.partsCostMode}close(){this._loadSeq++,this._open=!1,this._task=null,this._error="",this._toastTimer.clear(),this._toast=""}_showToast(t,n){this._toast=t,this._toastTimer.schedule(()=>{this._toast=""},n)}async _loadTask(){let t=this._entryId,n=this._taskId;if(!t||!n)return;let i=++this._loadSeq,d="",l=await D(this,{type:"maintenance_supporter/object",entry_id:t},{onError:u=>{d=u}});if(i!==this._loadSeq)return;if(l===void 0){this._error=d;return}this._objectName=l?.object?.name||"";let c=(l?.tasks||[]).find(u=>u.id===n);this._task=c??null,this._buyPart=l?ce([l],t,c):null,this._taskRef=Jt(l?.object,c),c||(this._error=s("ws_err_not_found",this._lang))}_runWs(t){return this._error="",D(this,t,{busy:n=>{this._busy=n},onError:n=>{this._error=n}})}async _onPartOrder(){let t=this._entryId,n=this._buyPart;!t||!n||this._busy||(this._error="",!(n.on_order?await ue(this.hass,t,n,{lang:this._lang,busy:d=>{this._busy=d},onError:d=>{this._error=d}}):await pe(this.hass,t,n,this._lang)))||(this._notifyChanged(n.on_order?"order_cancel":"order"),await this._loadTask())}_notifyChanged(t){this.dispatchEvent(new CustomEvent("task-action-fired",{detail:{entry_id:this._entryId,task_id:this._taskId,action:t},bubbles:!0,composed:!0}))}async _onComplete(t=!1){if(!this._entryId||!this._taskId||!this._task)return;if(!t&&q(this._task)){await this._onQuickComplete();return}let n=this._entryId,i=this._taskId,d=this._task,l=this._loadSeq;this._busy=!0;try{let{openCompleteDialog:c}=await import("./dialog-mount-5H2MI4GE.js"),u=[];try{u=(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects",compact:!0})).objects||[]}catch{}if(l!==this._loadSeq)return;c(Dt({entryId:n,taskId:i,taskName:d.name,task:d,objects:u,lang:this._lang,features:this._features,currencySymbol:this._currencySymbol,partsCostMode:this._partsCostMode}))&&(this._notifyChanged("complete"),this.close())}finally{(l===this._loadSeq||!this._open)&&(this._busy=!1)}}async _onQuickComplete(){let t=this._entryId,n=this._task;this._busy=!0;try{let i=await At(this.hass,t,n.id,this._lang);if(i.result==="dialog"){await this._onComplete(!0);return}if(i.result==="failed"){this._error=i.message;return}if(i.result==="already"){this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:i.message},bubbles:!0,composed:!0})),this.close();return}this._notifyChanged("complete"),Tt(this,this.hass,{entryId:t,taskId:n.id,taskName:n.name},i.undo,this._lang,()=>{}),this.close()}finally{this._busy=!1}}async _onSkipConfirm(){if(!this._entryId||!this._taskId)return;await this._runWs({type:"maintenance_supporter/task/skip",entry_id:this._entryId,task_id:this._taskId,reason:this._skipReason.trim()||null})!==void 0&&(this._notifyChanged("skip"),this.close())}_wrongDate(){return Ht(this.shadowRoot)?(this._error=s("date_type_invalid",this._lang),!0):!1}async _onResetConfirm(){if(!this._entryId||!this._taskId||this._wrongDate())return;await this._runWs({type:"maintenance_supporter/task/reset",entry_id:this._entryId,task_id:this._taskId,date:this._resetDate||void 0})!==void 0&&(this._notifyChanged("reset"),this.close())}async _onPostponeConfirm(){if(!this._entryId||!this._taskId||this._wrongDate()||!this._postponeDate)return;await this._runWs({type:"maintenance_supporter/task/postpone",entry_id:this._entryId,task_id:this._taskId,until:this._postponeDate})!==void 0&&(this._notifyChanged("postpone"),this.close())}async _onSnooze(){if(!this._entryId||!this._taskId)return;let t=await this._runWs({type:"maintenance_supporter/task/snooze",entry_id:this._entryId,task_id:this._taskId});t!==void 0&&(this._notifyChanged("snooze"),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:Kt(t,this._lang)},bubbles:!0,composed:!0})),this.close())}_onEdit(){!this._entryId||!this._taskId||import("./dialog-mount-5H2MI4GE.js").then(({openEditTaskDialog:t})=>{t(this._entryId,this._taskId),this.close()})}_onQr(){!this._entryId||!this._taskId||!this._task||import("./dialog-mount-5H2MI4GE.js").then(({openQrDialog:t})=>{t({entry_id:this._entryId,task_id:this._taskId,task_name:this._task.name,object_name:this._objectName}),this.close()})}async _onDelete(){if(!this._entryId||!this._taskId)return;let t=await le(kt(this.hass),this._task,this._lang);if(!t)return;await this._runWs({type:"maintenance_supporter/task/delete",entry_id:this._entryId,task_id:this._taskId,...t})!==void 0&&(this._notifyChanged("delete"),this.close())}async _onArchive(){if(!this._entryId||!this._taskId)return;await this._runWs({type:"maintenance_supporter/task/archive",entry_id:this._entryId,task_id:this._taskId})!==void 0&&(this._notifyChanged("archive"),this.close())}async _onUnarchive(){if(!this._entryId||!this._taskId)return;await this._runWs({type:"maintenance_supporter/task/unarchive",entry_id:this._entryId,task_id:this._taskId})!==void 0&&(this._notifyChanged("unarchive"),this.close())}_onOpenInPanel(){if(!this._entryId||!this._taskId)return;let t=`/maintenance-supporter?entry_id=${encodeURIComponent(this._entryId)}&task_id=${encodeURIComponent(this._taskId)}`;history.pushState(null,"",t),window.dispatchEvent(new CustomEvent("location-changed")),this.close()}async _applySuggestion(){if(!this._entryId||!this._taskId||!this._task?.suggested_interval)return;await this._runWs({type:"maintenance_supporter/task/apply_suggestion",entry_id:this._entryId,task_id:this._taskId,interval:this._task.suggested_interval})!==void 0&&(this._showToast(s("suggestion_applied",this._lang)),this._notifyChanged("apply_suggestion"),await this._loadTask())}async _reanalyzeInterval(){if(!this._entryId||!this._taskId)return;let t=await this._runWs({type:"maintenance_supporter/task/analyze_interval",entry_id:this._entryId,task_id:this._taskId});t!==void 0&&(this._showToast(t?.recommended_interval?`${s("reanalyze_result",this._lang)}: ${$t(t.recommended_interval,"days",this._lang)} (${t.data_points} ${s("data_points",this._lang)})`:s("reanalyze_insufficient_data",this._lang)),await this._loadTask())}_onEditHistoryEntry(t){if(!this._entryId||!this._taskId)return;let n=pt(this._entryId,this._taskId,t,this._task);import("./dialog-mount-5H2MI4GE.js").then(({openHistoryEditDialog:i})=>i(n))}_renderRecommendation(t){if(!this._features.adaptive||!t.suggested_interval||t.suggested_interval===t.interval_days)return o;let n=this._lang;return a`
      <div class="recommendation-card">
        <h4>${s("suggested_interval",n)}</h4>
        ${me(t.interval_days,t.suggested_interval,t.interval_confidence||"medium",n)}
        <div class="recommendation-actions">
          ${j(this.hass?.user,this._access)?a`<button class="btn primary qa-apply-suggestion"
                @click=${this._applySuggestion} ?disabled=${this._busy}>
                <ha-icon icon="mdi:check"></ha-icon>
                ${s("apply_suggestion",n)}
              </button>`:o}
          <button class="btn"
            @click=${this._reanalyzeInterval} ?disabled=${this._busy}>
            <ha-icon icon="mdi:refresh"></ha-icon>
            ${s("reanalyze",n)}
          </button>
        </div>
      </div>
    `}_renderAdaptive(t){let n=this._lang,i=this._features.adaptive&&t.suggested_interval&&t.suggested_interval!==t.interval_days,d=t.degradation_trend!=null&&t.degradation_trend!=="insufficient_data"||t.days_until_threshold!=null||t.environmental_factor!=null&&t.environmental_factor!==1,l=this._features.adaptive&&t.interval_analysis?.weibull_beta!=null&&t.interval_analysis?.weibull_eta!=null,c=this._features.seasonal&&t.seasonal_factor&&t.seasonal_factor!==1;return!i&&!d&&!l&&!c?a`<div class="adaptive-empty">
        ${s("adaptive_no_data",n)}
      </div>`:a`
      <div class="adaptive-stack">
        ${this._toast?a`<div class="toast">${this._toast}</div>`:o}
        ${i?this._renderRecommendation(t):o}
        ${d?_e(t,n,this._features):o}
        ${l?he(t,n):o}
        ${c?a`
          ${ve(t,n,this._features)}
          ${t.seasonal_factors?.length===12||t.interval_analysis?.seasonal_factors?.length===12?ge(t,n):o}
        `:o}
      </div>
    `}_renderDetails(t){let n=this._lang,i=t.history||[],d=t.history_count??i.length,l=ae(i).slice(0,20);return a`
      <div class="details">
        <div class="stats-grid">
          <div class="stat">
            <span class="stat-label">${s("times_performed",n)}</span>
            <span class="stat-value">${t.times_performed??0}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("total_cost",n)}</span>
            <span class="stat-value">${I(t.total_cost??0,this._currencySymbol,n)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("avg_duration",n)}</span>
            <span class="stat-value">${O(t.average_duration!=null?Math.round(t.average_duration):null,n)}</span>
          </div>
        </div>
        <div class="history-header">
          <strong>${s("history",n)}</strong>
          <span class="history-count">${d}</span>
        </div>
        ${i.length===0?a`<div class="history-empty">${s("history_empty",n)}</div>`:a`
              <div class="history-list">
                ${l.map(c=>oe(c,{lang:n,hass:this.hass,currencySymbol:this._currencySymbol,openEdit:j(this.hass?.user,this._access)?u=>this._onEditHistoryEntry(u):void 0,readingUnit:t.reading_unit,readingSlotDelta:(u,_)=>ct(i,u,_),taskRef:this._taskRef,triggerUnit:zt(this.hass,t)||null,stateRule:Vt(t),task:t},{compact:!0}))}
                ${d>l.length?a`<div class="history-more">… +${d-l.length} ${s("older_entries",n)}</div>`:o}
              </div>
            `}
      </div>
    `}render(){if(!this._open)return o;let t=this._lang,n=this._task,i=j(this.hass?.user,this._access),d=!!n&&it(n);return jt(()=>this.close(),a`
        ${n?a`
              <div class="header">
                <div class="title">
                  <span class="status-dot" style="background: ${Ut(n)}"></span>
                  ${Ot()?o:a`<span class="task-name">${Yt(n.name,n.next_event_titles,Q(n,t))}</span>`}
                  ${Zt(n,t)}
                </div>
                <div class="object">
                  <button class="link-inline" @click=${()=>{this._entryId&&import("./dialog-mount-5H2MI4GE.js").then(({openObjectQuickActions:l})=>{l(this._entryId),this.close()})}}>${this._objectName}</button>
                </div>
                <div class="quick-info">
                  ${n.next_due?a`<span><strong>${s("next_due",t)}:</strong> ${H(n.next_due,t)}</span>`:o}
                  ${n.last_performed?a`<span><strong>${s("last_performed",t)}:</strong> ${H(n.last_performed,t)}</span>`:o}
                  ${n.schedule?.kind&&!["manual","one_time"].includes(n.schedule.kind)||n.interval_days!=null?a`<span><strong>${G(n,t).label}:</strong> ${G(n,t).value}</span>`:o}
                  ${X(n)?a`<span><strong>${s("phase_current",t)}:</strong> ${X(n)}</span>`:o}
                </div>
                ${n.notes?a`<div class="notes-body">${B(n.notes)}</div>`:o}
              </div>

              ${this._error?K("error",this._error):o}

              ${this._showSkip?a`
                    <div class="inline-form">
                      <ms-textfield label=${s("skip_reason",t)} .value=${this._skipReason}
                        @input=${l=>{this._skipReason=l.target.value}}></ms-textfield>
                      <div class="inline-actions">
                        <ha-button appearance="plain" variant="neutral" class="cancel" @click=${()=>{this._showSkip=!1}} .disabled=${this._busy}>
                          ${s("cancel",t)}
                        </ha-button>
                        <ha-button appearance="accent" class="confirm" @click=${this._onSkipConfirm} .disabled=${this._busy}>
                          ${s("skip",t)}
                        </ha-button>
                      </div>
                    </div>
                  `:this._showReset?a`
                    <div class="inline-form">
                      <ms-date-field
                        kind="date"
                        label=${s("reset_to_date",t)}
                        .hass=${this.hass}
                        .lang=${t}
                        .value=${this._resetDate}
                        @value-changed=${l=>{this._resetDate=l.detail.value}}
                      ></ms-date-field>
                      <div class="inline-actions">
                        <ha-button appearance="plain" variant="neutral" class="cancel" @click=${()=>{this._showReset=!1}} .disabled=${this._busy}>
                          ${s("cancel",t)}
                        </ha-button>
                        <ha-button appearance="accent" class="confirm" @click=${this._onResetConfirm} .disabled=${this._busy}>
                          ${s("reset",t)}
                        </ha-button>
                      </div>
                    </div>
                  `:this._showPostpone?a`
                    <div class="inline-form">
                      <ms-date-field
                        kind="date"
                        label=${s("postpone_date_prompt",t)}
                        .hass=${this.hass}
                        .lang=${t}
                        .value=${this._postponeDate}
                        @value-changed=${l=>{this._postponeDate=l.detail.value}}
                      ></ms-date-field>
                      <div class="inline-actions">
                        <ha-button appearance="plain" variant="neutral" class="cancel" @click=${()=>{this._showPostpone=!1}} .disabled=${this._busy}>
                          ${s("cancel",t)}
                        </ha-button>
                        <ha-button appearance="accent" class="confirm qa-postpone-confirm" @click=${this._onPostponeConfirm}
                          .disabled=${this._busy||!this._postponeDate}>
                          ${s("postpone",t)}
                        </ha-button>
                      </div>
                    </div>
                  `:a`
                    ${d?o:a`<div class="actions primary-row">
                      <ha-button appearance="accent" variant="success" @click=${()=>this._onComplete()} .disabled=${this._busy}
                        title=${q(n)?s("qr_action_quick_complete",t):s("complete",t)}>
                        <ha-icon slot="start" icon="mdi:check"></ha-icon>
                        ${s("complete",t)}
                      </ha-button>
                      ${q(n)?a`<ha-button appearance="outlined" variant="success" class="qa-complete-details" @click=${()=>this._onComplete(!0)} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:text-box-edit-outline"></ha-icon>
                            ${s("complete_with_details",t)}
                          </ha-button>`:o}
                      ${n.allow_skip!==!1?a`
                            <ha-button appearance="outlined" variant="warning" @click=${()=>{this._showSkip=!0}} .disabled=${this._busy}>
                              <ha-icon slot="start" icon="mdi:skip-next"></ha-icon>
                              ${s("skip",t)}
                            </ha-button>
                          `:o}
                      <ha-button appearance="outlined" variant="neutral" @click=${()=>{this._showReset=!0}} .disabled=${this._busy}>
                        <ha-icon slot="start" icon="mdi:restart"></ha-icon>
                        ${s("reset",t)}
                      </ha-button>
                    </div>`}
                    <!-- QR is read tier (the panel offers it to operators too);
                         Edit / Archive / Delete follow canWrite() — the panel's
                         operator delegation, not is_admin alone. -->
                    <div class="actions secondary-row">
                      ${i?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-edit" @click=${this._onEdit} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:pencil"></ha-icon>
                            ${s("edit",t)}
                          </ha-button>`:o}
                      <ha-button size="small" appearance="outlined" variant="neutral" class="qa-qr" @click=${this._onQr} .disabled=${this._busy}>
                        <ha-icon slot="start" icon="mdi:qrcode"></ha-icon>
                        ${s("qr_code",t)}
                      </ha-button>
                      ${d?o:a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-postpone"
                            @click=${()=>{this._showPostpone=!0}} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:calendar-arrow-right"></ha-icon>
                            ${s("postpone",t)}…
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="neutral" class="qa-snooze" @click=${this._onSnooze} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:bell-sleep-outline"></ha-icon>
                            ${s("snooze",t)}
                          </ha-button>`}
                      ${i&&!d&&this._buyPart?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-part-order"
                            title=${this._buyPart.on_order?tt(this._buyPart.on_order,t):s("part_order_hint",t)}
                            @click=${this._onPartOrder} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${this._buyPart.on_order?"mdi:close":"mdi:truck-delivery-outline"}"></ha-icon>
                            ${this._buyPart.on_order?s("part_order_cancel",t):s("part_order_btn",t)}
                          </ha-button>`:o}
                      ${i?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-archive"
                            @click=${n.archived?this._onUnarchive:this._onArchive}
                            .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${n.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                            ${n.archived?s("unarchive",t):s("archive",t)}
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="danger" class="danger qa-delete" @click=${this._onDelete} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:delete"></ha-icon>
                            ${s("delete",t)}
                          </ha-button>`:o}
                    </div>
                    <div class="details-toggle">
                      <button class="link" @click=${()=>{this._showDetails=!this._showDetails}}>
                        <ha-icon icon="${this._showDetails?"mdi:chevron-up":"mdi:chevron-down"}"></ha-icon>
                        ${this._showDetails?s("hide_details",t):s("show_details",t)}
                      </button>
                      ${this._features.adaptive||this._features.seasonal||this._features.environmental?a`<button class="link" @click=${()=>{this._showAdaptive=!this._showAdaptive}}>
                            <ha-icon icon="${this._showAdaptive?"mdi:chart-line":"mdi:chart-line-variant"}"></ha-icon>
                            ${this._showAdaptive?s("hide_stats",t):s("show_stats",t)}
                          </button>`:o}
                    </div>
                    ${this._showDetails?this._renderDetails(n):o}
                    ${this._showAdaptive?this._renderAdaptive(n):o}
                    <div class="footer">
                      <button class="link" @click=${this._onOpenInPanel}>
                        <ha-icon icon="mdi:open-in-new"></ha-icon>
                        ${s("open_in_panel",t)}
                      </button>
                    </div>
                  `}
            `:this._error?K("error",this._error):a`<div class="loading">${s("loading",t)}</div>`}
    `,{title:n?Gt(n.name,n.next_event_titles,Q(n,t)):void 0})}updated(t){t.has("_open")&&this._open&&qt(this.shadowRoot)}};h.styles=[wt,Ft,ut`
    :host { display: contents; --ms-modal-max-width: 460px; }
    .header { display: flex; flex-direction: column; gap: 6px; }
    .title { display: flex; align-items: center; gap: 10px; }
    .status-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
    .task-name { font-size: 18px; font-weight: 600; }
    .object { font-size: 13px; color: var(--secondary-text-color); }
    .link-inline {
      text-align: start;
      background: transparent; border: none; padding: 0; cursor: pointer;
      color: var(--primary-color); font-size: inherit; font-family: inherit;
    }
    .link-inline:hover { text-decoration: underline; }
    .quick-info {
      display: flex; flex-wrap: wrap; gap: 12px;
      font-size: 12px; color: var(--secondary-text-color);
      padding-top: 4px; border-top: 1px solid var(--divider-color);
    }
    .quick-info strong { color: var(--primary-text-color); font-weight: 500; }
    .actions { display: flex; gap: 8px; }
    /* Wraps: Complete + Skip + Reset are wider than a phone's sheet in
       German and in Safari, where the last button ran past the edge (live
       look 2026-12-18). The one that wraps fills its line. */
    .actions.primary-row { gap: 6px; flex-wrap: wrap; }
    .actions.primary-row .btn { flex: 1; }
    .actions.primary-row ha-button { flex: 1; }
    /* Edit + QR are admin-tools — left-align as a group; Delete is destructive
       so it gets pushed to the far right with margin-left:auto for visual
       separation. Earlier this row was flex-end which left a strange empty
       gap on the left (user feedback). */
    .actions.secondary-row {
      padding-top: 8px; border-top: 1px solid var(--divider-color);
      justify-content: flex-start;
      /* 360 px: Edit + QR + Archive + Delete were 388 px in a 342 px row —
         Delete sat past the dialog edge (audit 2026-09-29). Wrap instead;
         Delete keeps its margin-left:auto on the second line. */
      flex-wrap: wrap;
      row-gap: 6px;
    }
    .actions.secondary-row .btn.danger,
    .actions.secondary-row ha-button.danger {
      margin-left: auto;
    }
    .actions.secondary-row ha-button { --ha-button-font-size: 13px; }
    .btn {
      padding: 8px 12px; font-size: 14px;
      border-radius: var(--ha-border-radius-md, 8px); cursor: pointer;
      border: 1px solid var(--divider-color);
      background: var(--secondary-background-color, transparent);
      color: var(--primary-text-color);
      font-weight: 500;
      display: inline-flex; align-items: center; gap: 6px;
      transition: background 0.12s;
    }
    .btn:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
    .btn[disabled] { opacity: 0.5; cursor: wait; }
    .btn.primary {
      background: var(--primary-color);
      color: var(--text-primary-color, white);
      border-color: var(--primary-color);
    }
    .btn.ghost { padding: 6px 10px; font-size: 13px; }
    .btn.danger { color: var(--error-color); }
    .btn ha-icon { --mdc-icon-size: 18px; }
    .inline-form { display: flex; flex-direction: column; gap: 8px; }
    .notes-body {
      margin-top: 8px; padding: 8px; border-radius: var(--ha-border-radius-md, 8px);
      background: var(--secondary-background-color);
      font-size: 13px; white-space: pre-wrap; word-break: break-word;
    }
    .notes-body ha-markdown { white-space: normal; }
    .inline-actions { display: flex; gap: 8px; justify-content: flex-end; }
    .footer { display: flex; justify-content: center; padding-top: 4px; }
    .link {
      background: transparent; border: none; cursor: pointer;
      color: var(--primary-color); font-size: 13px;
      display: inline-flex; align-items: center; gap: 4px;
    }
    .link:hover { text-decoration: underline; }
    .link ha-icon { --mdc-icon-size: 14px; }
    .loading { padding: 24px; text-align: center; color: var(--secondary-text-color); }
    .error {
      padding: 8px; border-radius: var(--ha-border-radius-md, 8px);
      background: rgba(211,47,47,0.1);
      color: var(--error-color, #d32f2f); font-size: 13px;
    }

    /* Details (expandable Show details section) */
    .details-toggle { display: flex; justify-content: center; margin-top: 4px; }
    .details {
      display: flex; flex-direction: column; gap: 12px;
      border-top: 1px solid var(--divider-color);
      padding-top: 12px;
    }
    .stats-grid {
      display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px;
    }
    .stat {
      display: flex; flex-direction: column; gap: 2px;
      background: var(--secondary-background-color, rgba(255,255,255,0.04));
      padding: 8px; border-radius: var(--ha-border-radius-md, 8px);
      align-items: center;
    }
    .stat-label { font-size: 11px; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.5px; }
    .stat-value { font-size: 16px; font-weight: 600; }
    .history-header {
      display: flex; align-items: baseline; gap: 8px;
      font-size: 14px;
    }
    .history-count {
      font-size: 12px; color: var(--secondary-text-color);
      background: var(--secondary-background-color); padding: 2px 8px; border-radius: 999px;
    }
    .history-empty { color: var(--secondary-text-color); font-style: italic; font-size: 13px; }
    /* The rows themselves are the shared renderer's (.history-entry.compact
       + the history-* classes from sharedStyles); only the list chrome is
       local. */
    .history-list { display: flex; flex-direction: column; max-height: 280px; overflow: auto; }
    .history-list .history-entry {
      padding: 6px 8px; border-radius: var(--ha-border-radius-md, 8px); border-bottom: none; margin-bottom: 6px;
      background: var(--secondary-background-color, rgba(255,255,255,0.03));
    }
    .history-list .history-date { font-size: 11px; }
    .history-list .history-details { font-size: 11px; }
    .history-more { padding: 8px; text-align: center; font-size: 12px; color: var(--secondary-text-color); font-style: italic; }

    /* Adaptive section — wraps the panel renderers (which assume sharedStyles
       are present) and adds dialog-specific layout. */
    .adaptive-stack {
      display: flex; flex-direction: column; gap: 12px;
      border-top: 1px solid var(--divider-color);
      padding-top: 12px;
    }
    .adaptive-empty {
      padding: 16px; text-align: center;
      color: var(--secondary-text-color);
      font-style: italic; font-size: 13px;
      border-top: 1px solid var(--divider-color);
    }
    .toast {
      padding: 8px 12px; border-radius: var(--ha-border-radius-md, 8px);
      background: rgba(76, 175, 80, 0.15);
      color: var(--success-color, #4caf50); font-size: 13px; font-weight: 500;
    }
    /* The panel's card look (panel-styles.ts is not in this shadow root, so
       the card and its heading rendered bare). */
    .recommendation-card {
      padding: 16px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
    }
    .recommendation-card h4 { margin: 0 0 12px; font-size: 14px; }
    /* The panel's recommendation-card uses ha-button. We use plain <button>
       in this dialog's button styles. Re-style the action row to match. */
    .recommendation-actions {
      display: flex; gap: 8px; margin-top: 8px;
    }
    /* Constrain SVG charts so they fit the dialog width even on mobile. */
    .weibull-section, .seasonal-card-compact { max-width: 100%; }
    .weibull-chart svg { max-width: 100%; height: auto; }
    .details-toggle { gap: 12px; flex-wrap: wrap; }
  `],m([_t({attribute:!1})],h.prototype,"hass",2),m([f()],h.prototype,"_open",2),m([f()],h.prototype,"_entryId",2),m([f()],h.prototype,"_taskId",2),m([f()],h.prototype,"_task",2),m([f()],h.prototype,"_objectName",2),m([f()],h.prototype,"_buyPart",2),m([f()],h.prototype,"_taskRef",2),m([f()],h.prototype,"_busy",2),m([f()],h.prototype,"_error",2),m([f()],h.prototype,"_showSkip",2),m([f()],h.prototype,"_showReset",2),m([f()],h.prototype,"_showPostpone",2),m([f()],h.prototype,"_showDetails",2),m([f()],h.prototype,"_showAdaptive",2),m([f()],h.prototype,"_skipReason",2),m([f()],h.prototype,"_resetDate",2),m([f()],h.prototype,"_postponeDate",2),m([f()],h.prototype,"_features",2),m([f()],h.prototype,"_toast",2),m([f()],h.prototype,"_access",2),m([f()],h.prototype,"_partsCostMode",2);customElements.get("maintenance-task-quick-actions-dialog")||customElements.define("maintenance-task-quick-actions-dialog",h);export{h as MaintenanceTaskQuickActionsDialog};
