/*! maintenance_supporter frontend 2.129.0 */
import{a as q,b as Yt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-3LJ2EHUV.js";import{l as G,m as Tt,n as Lt,q as Nt,r as zt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WRI3CLFV.js";import{b as Gt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-DYGOXT5I.js";import{a as Y,b as It}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JZ2EATT2.js";import{a as p}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FAURDHSR.js";import{a as K}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E37UQJV6.js";import{a as nt,b as z,d as st}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X7TEAOJV.js";import{b as Ft}from"/maintenance_supporter_cardfiles/card-chunks/chunk-EL7NEOJ5.js";import{a as wt,c as kt,e as Ht,f as Mt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-I7NRVAEJ.js";import{a as W,c as xt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IVLBAMTM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Y3575YL4.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7EAQM535.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-R5WXX4BL.js";import{c as At,f as Et}from"/maintenance_supporter_cardfiles/card-chunks/chunk-72VMDAJY.js";import{b as $t}from"/maintenance_supporter_cardfiles/card-chunks/chunk-OQLSVPMW.js";import{b as Rt,c as St,j as Dt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FUOX6LGW.js";import{a as Ot}from"/maintenance_supporter_cardfiles/card-chunks/chunk-62HRAKGM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-KIFW4LD3.js";import{a as Ut,b as Zt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-Q53YLEYI.js";import{a as jt,b as Wt,c as qt,d as Bt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-HRUWAXRV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7NZ2JFK6.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-44DHIQVZ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-FWHH4S4B.js";import{a as Vt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-Q3XTATHA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2CYUVPTE.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-5OBSLLIQ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-HKZK5ZAS.js";import{a as Ct}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UBQDJLZV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-QVRGCI3W.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-RESWV3KP.js";import{a as X}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NY5GRWQF.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-V7I3VXYG.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4TZMK2WO.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-D6XTWGF6.js";import{a as Pt,b as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-BLF3LUZG.js";import{B as ct,C as U,D as O,F as P,K as pt,M as ht,O as ut,P as F,S as v,W as R,X as _t,Y as A,a as m,aa as mt,b as et,ba as M,ca as V,e as a,ea as ft,f as L,fa as E,ga as yt,h as d,ia as vt,j as rt,ja as j,l as it,m as at,pa as Z,ra as gt,s as ot,t as lt,va as bt,w as dt,x as s}from"/maintenance_supporter_cardfiles/card-chunks/chunk-NRQNKZQG.js";function Kt(e,n,t=new Date){let r=e?.hours,i=P(e?.snoozed_until);if(typeof r!="number"||!Number.isFinite(i))return s("snoozed",n);let o=ct(),c=U(i,o)===U(t,o)?mt(new Date(i),n):V(e.snoozed_until,n);return ut("snoozed_for","snoozed_for_one",r,n,"hours").replace("{until}",c)}var Xt=e=>typeof e=="number"&&Number.isInteger(e)&&e>0;function He(e){return e&&Xt(e.ref_no)?String(e.ref_no):null}function Jt(e,n){let t=He(e);return t&&n&&Xt(n.ref_no)?`${t}.${n.ref_no}`:null}function Qt(e,n){return e?a`<span class="ref-chip" title=${n??""}>#${e}</span>`:d}var Me={"Completed from dashboard button":"hist_note_button","Auto-completed: sensor recovered":"hist_note_auto_recovered_plain","Completed from the To-do list":"hist_note_todo","Completed by voice":"hist_note_voice","Completed from the notification":"hist_note_notification","Completed via NFC tag":"hist_note_nfc","Completed from the shopping list":"hist_note_shopping_list","Completed from a mirrored to-do list":"hist_note_todo_mirror","Skipped from notification":"hist_note_skipped_notification","Skipped from dashboard button":"hist_note_skipped_button","Skipped before vacation":"hist_note_skipped_vacation","Sensor trigger activated":"hist_note_sensor_triggered","Initial value set during task creation":"hist_note_initial"},te={name:"name",notes:"notes_label",recurrence:"task_section_schedule","warning days":"warning_days"},Pe=[[/^Auto-completed: sensor recovered \((.+)\)$/,"hist_note_auto_recovered",(e,n)=>({value:e[1].trim()!==""&&Number.isFinite(Number(e[1]))?v(Number(e[1]),n,{maximumFractionDigits:10}):e[1]})],[/^Auto-completed: (.+) changed to (.+)$/,"hist_note_auto_entity",e=>({entity:e[1],state:e[2]})],[/^Reset to (\d{4}-\d{2}-\d{2})$/,"hist_note_reset",(e,n)=>({date:M(e[1],n)})],[/^Trigger entity replaced: (.+) → (.+)$/,"hist_note_trigger_replaced",e=>({old:e[1],new:e[2]})],[/^From the template: (.+)$/,"hist_note_template_updated",(e,n)=>({fields:e[1].split(", ").map(t=>te[t]?s(te[t],n):t).join(", ")})],[/^Sensor trigger removed \(entity was: (.+)\)\. Schedule converted to (\w+)\.$/,"hist_note_trigger_removed",(e,n)=>({entity:e[1],schedule:s(e[2],n)})],[/^Entity (.+) removed from compound trigger; (\d+) conditions remain\.$/,"hist_note_compound_removed",e=>({entity:e[1],count:e[2]})]];function ee(e,n){if(!e)return"";let t=Me[e.trim()];if(t)return s(t,n);for(let[r,i,o]of Pe){let l=e.trim().match(r);if(l){let c=o(l,n);return s(i,n).replace(/\{(\w+)\}/g,(h,_)=>c[_]??h)}}return e}function re(e,n){let t=ee(e,n);return t===e&&Yt(t)?q(t):t}function ne(e,n){let t=Math.max(1,Math.round(e/6e4));if(t<60)return F(t,"minute",n);let r=Math.round(e/36e5);return r<48?F(r,"hour",n):F(Math.round(e/864e5),"day",n)}function C(e){return typeof e=="string"?e.trim():""}function se(e,n){let t=C(e.entity);return!t||!n.entityName||(n.sensors??1)<2?"":n.entityName(t)}var Ce=new Set(["triggered","completed","skipped","reset"]);function Te(e,n,t){let r=P(e.timestamp);if(!n||Number.isNaN(r))return"";let i=null,o=-1/0;for(let l of n){if(l===e||!Ce.has(l.type))continue;let c=P(l.timestamp);Number.isNaN(c)||c>r||c<o||c===r&&l.type!=="triggered"||(i=l,o=c)}return!i||i.type!=="triggered"||!(r-o>0)?"":s("trigger_after_report",t).split("{duration}").join(ne(r-o,t))}function Le(e,n,t){let r=e.trigger_change;if(!r||typeof r!="object")return"";let i=C(r.installed),o=[i?s("trigger_update_installed",n).split("{installed}").join(i):"",Te(e,t.history,n)].filter(Boolean),l=se(r,t),c=o.join(" \xB7 ");return l&&c?`${l}: ${c}`:l||c}function ie(e,n,t={}){if(e.type==="completed")return Le(e,n,t);let r=e.trigger_change;if(r&&typeof r=="object"){let i=se(r,t),o=y=>i?`${i}: ${y}`:y,l=C(r.latest),c=C(r.installed);if(l&&c&&l!==c)return o(s("trigger_update_available",n).split("{latest}").join(l).split("{installed}").join(c));let h=y=>y&&t.stateWords?t.stateWords(C(r.entity),y):y,_=h(C(r.to)),g=h(C(r.from));if(_)return o(`${s("trigger_val",n)}: ${g?`${g} \u2192 `:""}${_}`)}return t.stateRule||typeof e.trigger_value!="number"||!Number.isFinite(e.trigger_value)?"":`${s("trigger_val",n)}: ${R(v(e.trigger_value,n,{maximumFractionDigits:3}),t.unit,n)}`}function ae(e){let n=t=>{let r=P(t.timestamp);return Number.isNaN(r)?-1/0:r};return(e??[]).map((t,r)=>({entry:t,index:r,at:n(t)})).sort((t,r)=>r.at-t.at||r.index-t.index).map(t=>t.entry)}function Ae(e){return{unit:e.triggerUnit,stateRule:e.stateRule,entityName:n=>wt(e.hass,n),stateWords:Ft(e.hass,e.task?.trigger_config),sensors:kt(e.task?.trigger_config).length,history:e.task?.history}}function Ee(e,n){return e.taskRef&&n.ref_no?`${e.taskRef}-${n.ref_no}`:null}function Re(e,n){let t=Vt(n);return t.length>0?a`<div class="history-photos">
        ${t.map(r=>a`<maintenance-history-photo .hass=${e} .docId=${r}></maintenance-history-photo>`)}
      </div>`:d}function Se(e,n){let t=n.lang,r=l=>v(l,t,{maximumFractionDigits:3}),i=l=>l==null?"":` (${l>=0?"+":""}${r(l)})`,o=At(e);return o.length>0?a`<div class="history-readings">
      ${o.map(l=>a`<span class="history-reading">
        <span class="history-reading-name">${l.name}</span>
        <span class="history-reading-value">${R(r(l.value),l.unit,t)}${i(n.readingSlotDelta?.(e,l.id))}</span>
      </span>`)}
    </div>`:e.reading_value!=null?a`<div class="history-readings"><span class="history-reading">
      <span class="history-reading-name">${s("reading_label",t)}</span>
      <span class="history-reading-value">${R(r(e.reading_value),n.readingUnit,t)}${i(n.readingDelta?.(e))}</span>
    </span></div>`:d}function De(e,n){let t=St(e.result);return t?a`<span class="history-result ${t}"><ha-icon .icon=${Dt[t]}></ha-icon>${s(Rt[t],n)}</span>`:d}function oe(e,n,t={}){let r=n.lang,{compact:i=!1,showRef:o=!0,showBadges:l=!0,showEdit:c=!0,showHead:h=!0}=t,_=n.openEdit,g=c&&!!_&&it.includes(e.type),y=typeof e.parts_cost=="number"?e.parts_cost:null,k=e.cost_basis==="use",b=k&&!!e.purchase,$=ie(e,r,Ae(n));return a`
    <div class="history-entry${i?" compact":""}">
      ${i?d:a`<div class="history-icon ${e.type}" style="background: ${at(e.type)}">
            <ha-icon .icon=${lt[e.type]||"mdi:circle"}></ha-icon>
          </div>`}
      <div class="history-content">
        ${h?a`<div class="history-row">
          <strong>${s(e.type,r)}${De(e,r)}</strong>
          ${o?Qt(Ee(n,e),s("ref_number",r)):d}
          ${l&&e.phase_id?a`<span class="history-phase-badge">${n.phaseNames?.[e.phase_id]||e.phase_id}</span>`:d}
          ${l&&e.auto?a`<span class="history-auto-badge">${s("history_auto",r)}</span>`:d}
          ${g?a`<button class="history-edit-btn"
                     title=${s("history_edit_button",r)}
                     @click=${()=>_(e)}>
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>`:d}
        </div>
        <div class="history-date">${V(e.timestamp,r)}</div>`:d}
        ${e.notes?a`<div class="history-notes">${re(e.notes,r)}</div>`:d}
        ${Re(n.hass,e)}
        ${Se(e,n)}
        ${e.cost!=null||e.duration!=null||$||y!=null?a`<div class="history-details">
              ${e.cost!=null?b?a`<span>${s("history_purchase_stock",r).replace("{amount}",A(e.cost,n.currencySymbol,r))}</span>`:e.cost<0?a`<span class="history-credit">${_t(e.cost,n.currencySymbol,r)}</span>`:a`<span>${s("cost",r)}: ${A(e.cost,n.currencySymbol,r)}</span>`:d}
              ${y!=null?a`<span title=${s(k?"history_parts_counted_hint":"history_parts_info_hint",r)}>${s(k?"history_parts_counted":"history_parts_info",r).replace("{amount}",A(y,n.currencySymbol,r))}</span>`:d}
              ${e.duration!=null?a`<span>${s("duration",r)}: ${j(e.duration,r)}</span>`:d}
              ${$?a`<span>${$}</span>`:d}
            </div>`:d}
      </div>
    </div>
  `}async function le(e,n,t){if(!e)return null;let r={title:s("delete",t),confirmText:s("delete",t),danger:!0};if(!n?.part_ref)return await e.confirm({...r,message:s("delete_task_confirm",t)})?{}:null;let i=await e.confirmWithCheck({...r,message:s("delete_buy_task_confirm",t),check:s("delete_buy_task_off",t)});return i.confirmed?i.checked?{disable_auto_buy_task:!0}:{}:null}var de="maintenance-part-order-dialog";function ce(e,n,t){let r=t?.part_ref?.part_id;return r?e.find(o=>o.entry_id===n)?.parts?.find(o=>o.id===r)??null:null}function J(e,n){let t=v(e.quantity,n);return e.expected?s("part_ordered_arrives",n).replace("{qty}",t).replace("{date}",M(e.expected,n)):s("part_ordered",n).replace("{qty}",t)}function Ie(){return document.querySelector("home-assistant")?.shadowRoot??document.body}async function pe(e,n,t,r){await import("/maintenance_supporter_cardfiles/card-chunks/part-order-dialog-LHVTTYWK.js");let i=Ie(),o=i.querySelector(de);return o||(o=document.createElement(de),i.appendChild(o)),o.hass=e,o.ask({entryId:n,part:t,lang:r})}async function he(e,n,t,r){let i=r.lang;return r.ask&&!await Zt(e,{title:s("part_order_cancel",i),message:[t.name,t.on_order?J(t.on_order,i):""].filter(Boolean).join(" \xB7 "),confirmText:s("part_order_cancel",i),cancelText:s("back",i),danger:!0})?!1:await S({hass:e},{type:"maintenance_supporter/part/order_cancel",entry_id:n,part_id:t.id},{lang:i,busy:r.busy,onError:r.onError})!==void 0}function ue(e,n){let t=e.interval_analysis,r=t?.weibull_beta,i=t?.weibull_eta;if(r==null||i==null||i<=0)return d;let o=e.interval_days??0,l=e.suggested_interval??o;return a`
    <div class="weibull-section">
      <div class="weibull-title">
        <ha-svg-icon aria-hidden="true" path="M3,14L3.5,14.07L8.07,9.5C7.89,8.85 8.06,8.11 8.59,7.59C9.37,6.8 10.63,6.8 11.41,7.59C11.94,8.11 12.11,8.85 11.93,9.5L14.5,12.07L15,12C15.18,12 15.35,12 15.5,12.07L19.07,8.5C19,8.35 19,8.18 19,8A2,2 0 0,1 21,6A2,2 0 0,1 23,8A2,2 0 0,1 21,10C20.82,10 20.65,10 20.5,9.93L16.93,13.5C17,13.65 17,13.82 17,14A2,2 0 0,1 15,16A2,2 0 0,1 13,14L13.07,13.5L10.5,10.93C10.18,11 9.82,11 9.5,10.93L4.93,15.5L5,16A2,2 0 0,1 3,18A2,2 0 0,1 1,16A2,2 0 0,1 3,14Z"></ha-svg-icon>
        ${s("weibull_reliability_curve",n)}
        ${Ne(r,n)}
      </div>
      ${ze(r,i,o,l,n)}
      ${Oe(t,n)}
      ${t?.confidence_interval_low!=null?Fe(t,e,n):d}
    </div>
  `}function Ne(e,n){let t,r,i;return e<.8?(t="early_failures",r="M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z",i="beta_early_failures"):e<=1.2?(t="random_failures",r="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M13,17H11V15H13V17M13,13H11V7H13V13Z",i="beta_random_failures"):e<=3.5?(t="wear_out",r="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4M12,6A6,6 0 0,1 18,12H12V6Z",i="beta_wear_out"):(t="highly_predictable",r="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M11,16.5L18,9.5L16.59,8.09L11,13.67L7.91,10.59L6.5,12L11,16.5Z",i="beta_highly_predictable"),a`
    <span class="beta-badge ${t}">
      <ha-svg-icon path="${r}"></ha-svg-icon>
      ${s(i,n)} (\u03B2=${v(e,n,2)})
    </span>
  `}function ze(e,n,t,r,i){let b=Math.max(t,r,n,1)*1.3,$=50,H=[];for(let x=0;x<=$;x++){let w=x/$*b,xe=1-Math.exp(-Math.pow(w/n,e)),we=32+w/b*260,ke=136-xe*128;H.push([we,ke])}let D=H.map(([x,w])=>`${p(x)},${p(w)}`).join(" "),B="M32,136 "+H.map(([x,w])=>`L${p(x)},${p(w)}`).join(" ")+` L${p(H[$][0])},136 Z`,T=32+t/b*260,I=1-Math.exp(-Math.pow(t/n,e)),N=136-I*128,be=v((1-I)*100,i,0),tt=32+r/b*260,$e=[0,.25,.5,.75,1];return a`
    <div class="weibull-chart">
      <svg viewBox="0 0 ${300} ${160}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_weibull",i)}">
        ${$e.map(x=>{let w=136-x*128;return L`
            <line x1="${32}" y1="${p(w)}" x2="${292}" y2="${p(w)}"
              stroke="var(--divider-color)" stroke-width="0.5" stroke-dasharray="${x===.5?"4,3":d}" />
            <text x="${28}" y="${p(w+3)}" fill="var(--secondary-text-color)"
              font-size="8" text-anchor="end">${v(x*100,i,0)}%</text>
          `})}

        <text x="${32}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">0</text>
        <text x="${324/2}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(b/2)}</text>
        <text x="${292}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(b)}</text>

        <path d="${B}" fill="var(--primary-color, #03a9f4)" opacity="0.08" />
        <polyline points="${D}" fill="none"
          stroke="var(--primary-color, #03a9f4)" stroke-width="2" />

        ${t>0?L`
          <line x1="${p(T)}" y1="${8}" x2="${p(T)}" y2="${p(136)}"
            stroke="var(--primary-color, #03a9f4)" stroke-width="1.5" stroke-dasharray="4,3" />
          <circle cx="${p(T)}" cy="${p(N)}" r="3"
            fill="var(--primary-color, #03a9f4)" />
          <text x="${p(T+4)}" y="${p(N-6)}" fill="var(--primary-color, #03a9f4)"
            font-size="9" font-weight="600">R=${be}%</text>
        `:d}

        ${r>0&&r!==t?L`
          <line x1="${p(tt)}" y1="${8}" x2="${p(tt)}" y2="${p(136)}"
            stroke="var(--success-color, #4caf50)" stroke-width="1.5" stroke-dasharray="4,3" />
        `:d}

        <line x1="${32}" y1="${8}" x2="${32}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
        <line x1="${32}" y1="${136}" x2="${292}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
      </svg>
    </div>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4)"></span> ${s("weibull_failure_probability",i)}</span>
      ${t>0?a`<span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4); opacity:0.5"></span> ${s("current_interval_marker",i)}</span>`:d}
      ${r>0&&r!==t?a`<span class="legend-item"><span class="legend-swatch" style="background:var(--success-color, #4caf50)"></span> ${s("recommended_marker",i)}</span>`:d}
    </div>
  `}function Oe(e,n){return a`
    <div class="weibull-info-row">
      <div class="weibull-info-item">
        <span>${s("characteristic_life",n)}</span>
        <span class="weibull-info-value">${E(Math.round(e.weibull_eta),n)}</span>
      </div>
      ${e.weibull_r_squared!=null?a`
        <div class="weibull-info-item">
          <span>${s("weibull_r_squared",n)}</span>
          <span class="weibull-info-value">${v(e.weibull_r_squared,n,3)}</span>
        </div>
      `:d}
    </div>
  `}function Fe(e,n,t){let r=e.confidence_interval_low,i=e.confidence_interval_high,o=n.suggested_interval??n.interval_days??0,l=n.interval_days??0,c=Math.max(0,r-5),_=i+5-c,g=(r-c)/_*100,y=(i-r)/_*100,k=(o-c)/_*100,b=l>0?(l-c)/_*100:-1;return a`
    <div class="confidence-range">
      <div class="confidence-range-title">
        ${s("confidence_interval",t)}: ${E(o,t)} (${r}\u2013${i})
      </div>
      <div class="confidence-bar">
        <div class="confidence-fill" style="left:${p(g)}%;width:${p(y)}%"></div>
        ${b>=0?a`<div class="confidence-marker current" style="left:${p(b)}%"></div>`:d}
        <div class="confidence-marker recommended" style="left:${p(k)}%"></div>
      </div>
      <div class="confidence-labels">
        <span class="confidence-text low">${s("confidence_conservative",t)} (${r}${s("days",t).charAt(0)})</span>
        <span class="confidence-text high">${s("confidence_aggressive",t)} (${i}${s("days",t).charAt(0)})</span>
      </div>
    </div>
  `}function Q(e){return Math.max(1,Math.round(e||0))}var Ve={one:"sensor_prediction_urgency_one",few:"sensor_prediction_urgency_few",other:"sensor_prediction_urgency"};function _e(e,n,t){let r=e.degradation_trend!=null&&e.degradation_trend!=="insufficient_data",i=e.days_until_threshold!=null,o=e.environmental_factor!=null&&e.environmental_factor!==1;if(!r&&!i&&!o)return d;let l=e.degradation_trend==="rising"?"M16,6L18.29,8.29L13.41,13.17L9.41,9.17L2,16.59L3.41,18L9.41,12L13.41,16L19.71,9.71L22,12V6H16Z":e.degradation_trend==="falling"?"M16,18L18.29,15.71L13.41,10.83L9.41,14.83L2,7.41L3.41,6L9.41,12L13.41,8L19.71,14.29L22,12V18H16Z":"M22,12L18,8V11H3V13H18V16L22,12Z";return a`
    <div class="prediction-section">
      ${e.sensor_prediction_urgency?a`
        <div class="prediction-urgency-banner">
          <ha-svg-icon path="M1,21H23L12,2L1,21M12,18A1,1 0 0,1 11,17A1,1 0 0,1 12,16A1,1 0 0,1 13,17A1,1 0 0,1 12,18M13,15H11V10H13V15Z"></ha-svg-icon>
          ${s(yt(Q(e.days_until_threshold),n,Ve),n).replace("{days}",String(Q(e.days_until_threshold)))}
        </div>
      `:d}
      <div class="prediction-title">
        <ha-svg-icon path="M2,2V4H7V2H2M22,2V4H13V2H22M7,7V9H2V7H7M22,7V9H13V7H22M7,12V14H2V12H7M22,12V14H13V12H22M7,17V19H2V17H7M22,17V19H13V17H22M9,2V19L12,22L15,19V2H9M11,4H13V17.17L12,18.17L11,17.17V4Z"></ha-svg-icon>
        ${s("sensor_prediction",n)}
      </div>
      <div class="prediction-grid">
        ${r?a`
          <div class="prediction-item">
            <ha-svg-icon path="${l}"></ha-svg-icon>
            <span class="prediction-label">${s("degradation_trend",n)}</span>
            <span class="prediction-value ${e.degradation_trend}">${s("trend_"+e.degradation_trend,n)}</span>
            ${e.degradation_rate!=null?a`<span class="prediction-rate">${e.degradation_rate>0?"+":""}${v(e.degradation_rate,n,Math.abs(e.degradation_rate)>=10?0:1)} ${e.trigger_entity_info?.unit_of_measurement||""}/${s("day_short",n)}</span>`:d}
          </div>
        `:d}
        ${i?a`
          <div class="prediction-item">
            <ha-svg-icon path="M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12.5,8H11V14L15.75,16.85L16.5,15.62L12.5,13.25V8M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72Z"></ha-svg-icon>
            <span class="prediction-label">${s("days_until_threshold",n)}</span>
            <span class="prediction-value prediction-days${e.days_until_threshold===0?" exceeded":e.sensor_prediction_urgency?" urgent":""}">${e.days_until_threshold===0?s("threshold_exceeded",n):"~"+ft(Q(e.days_until_threshold),n)}</span>
            ${e.threshold_prediction_date?a`<span class="prediction-date">${M(e.threshold_prediction_date,n)}</span>`:d}
            ${e.threshold_prediction_confidence?a`<span class="confidence-dot ${e.threshold_prediction_confidence}"></span>`:d}
            ${(e.prediction_cycles??0)>0?a`<span class="prediction-cycles">${s("prediction_cycles",n)}: ${e.prediction_cycles}</span>`:d}
          </div>
        `:d}
        ${o&&t.environmental?a`
          <div class="prediction-item">
            <ha-svg-icon path="M15,13V5A3,3 0 0,0 12,2A3,3 0 0,0 9,5V13A5,5 0 0,0 7,17A5,5 0 0,0 12,22A5,5 0 0,0 17,17A5,5 0 0,0 15,13M12,4A1,1 0 0,1 13,5V8H11V5A1,1 0 0,1 12,4Z"></ha-svg-icon>
            <span class="prediction-label">${s("environmental_adjustment",n)}</span>
            <span class="prediction-value">${v(e.environmental_factor,n,2)}x</span>
            ${e.environmental_entity?a`<span class="prediction-entity entity-link" role="button" tabindex="0" @keydown=${K} @click=${c=>gt(c,e.environmental_entity)}>${e.environmental_entity}</span>`:d}
          </div>
        `:d}
      </div>
    </div>
  `}function me(e,n,t,r){let i=Math.max(e||1,n);return a`
    <div class="interval-comparison">
      <div class="interval-bar">
        <div class="interval-label">
          ${s("current",r)}: ${e!=null?E(e,r):"\u2014"}
        </div>
        <div class="interval-visual current"
          style="width: ${e!=null?Math.min(e/i*100,100):0}%"></div>
      </div>
      <div class="interval-bar">
        <div class="interval-label">
          ${s("recommended",r)}: ${E(n,r)}
          <span class="confidence-badge ${t}">${s(`confidence_${t}`,r)}</span>
        </div>
        <div class="interval-visual suggested"
          style="width: ${Math.min(n/i*100,100)}%"></div>
      </div>
    </div>
  `}var fe=["month_jan","month_feb","month_mar","month_apr","month_may","month_jun","month_jul","month_aug","month_sep","month_oct","month_nov","month_dec"];function ye(){return Number(O().slice(5,7))-1}function ve(e,n,t){if(!t.seasonal||!e.seasonal_factor||e.seasonal_factor===1)return d;let r=fe.map(c=>s(c,n)),i=ye(),o=e.seasonal_factors||e.interval_analysis?.seasonal_factors||null,l=o&&o.length===12?o:r.map((c,h)=>{let _=e.seasonal_factor||1,g=Math.sin((h-6)*Math.PI/6)*.3;return Math.max(.7,Math.min(1.3,_+g))});return a`
    <div class="seasonal-card-compact">
      <h4>${s("seasonal_awareness",n)}</h4>
      <div class="seasonal-mini-chart">
        ${l.map((c,h)=>{let _=c*40,g=c<.9?"low":c>1.1?"high":"normal";return a`
            <div class="seasonal-bar ${g} ${h===i?"current":""}"
                 style="height: ${_}px"
                 title="${r[h]}: ${v(c,n,2)}x">
            </div>
          `})}
      </div>
      <div class="seasonal-legend">
        <span class="legend-item"><span class="dot low"></span> ${s("shorter",n)}</span>
        <span class="legend-item"><span class="dot normal"></span> ${s("normal",n)}</span>
        <span class="legend-item"><span class="dot high"></span> ${s("longer",n)}</span>
      </div>
    </div>
  `}function ge(e,n){return je(e,n)}function je(e,n){let t=e.seasonal_factors??e.interval_analysis?.seasonal_factors;if(!t||t.length!==12)return d;let r=e.interval_analysis?.seasonal_reason,i=ye(),o=300,l=100,c=8,_=l-c-4,g=Math.max(...t,1.5),y=o/12,k=y*.65,b=c+_-1/g*_;return a`
    <div class="seasonal-chart">
      <div class="seasonal-chart-title">
        <ha-svg-icon aria-hidden="true" path="M17.75 4.09L15.22 6.03L16.13 9.09L13.5 7.28L10.87 9.09L11.78 6.03L9.25 4.09L12.44 4L13.5 1L14.56 4L17.75 4.09M21.25 11L19.61 12.25L20.2 14.23L18.5 13.06L16.8 14.23L17.39 12.25L15.75 11L17.81 10.95L18.5 9L19.19 10.95L21.25 11M18.97 15.95C19.8 15.87 20.69 17.05 20.16 17.8C19.84 18.25 19.5 18.67 19.08 19.07C15.17 23 8.84 23 4.94 19.07C1.03 15.17 1.03 8.83 4.94 4.93C5.34 4.53 5.76 4.17 6.21 3.85C6.96 3.32 8.14 4.21 8.06 5.04C7.79 7.9 8.75 10.87 10.95 13.06C13.14 15.26 16.1 16.22 18.97 15.95Z"></ha-svg-icon>
        ${s("seasonal_chart_title",n)}
        ${r?a`<span class="source-tag">${r==="learned"?s("seasonal_learned",n):s("seasonal_manual",n)}</span>`:d}
      </div>
      <svg viewBox="0 0 ${o} ${l}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_seasonal",n)}">
        <line x1="0" y1="${p(b)}" x2="${o}" y2="${p(b)}"
          stroke="var(--divider-color)" stroke-width="1" stroke-dasharray="4,3" />
        ${t.map(($,H)=>{let D=$/g*_,B=H*y+(y-k)/2,T=c+_-D,I=H===i,N=$<1?"var(--success-color, #4caf50)":$>1?"var(--warning-color, #ff9800)":"var(--secondary-text-color)";return L`
            <rect x="${p(B)}" y="${p(T)}"
              width="${p(k)}" height="${p(D)}"
              fill="${N}" opacity="${I?1:.5}" rx="2" />
          `})}
      </svg>
      <div class="seasonal-labels">
        ${fe.map(($,H)=>a`<span class="seasonal-label ${H===i?"active-month":""}">${s($,n)}</span>`)}
      </div>
    </div>
  `}var u=class extends rt{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._taskId=null;this._task=null;this._objectName="";this._buyPart=null;this._taskRef=null;this._busy=!1;this._error="";this._showSkip=!1;this._showReset=!1;this._showPostpone=!1;this._showDetails=!1;this._showAdaptive=!1;this._skipReason="";this._resetDate="";this._postponeDate="";this._features={adaptive:!1,seasonal:!1,environmental:!1,budget:!1,groups:!1,checklists:!1,schedule_time:!1,completion_actions:!1,places:!1};this._toast="";this._toastTimer=new Ct;this._access=nt;this._currencySymbol="";this._partsCostMode="purchase";this._session=0;this._loadSeq=0}get _lang(){return dt(this.hass)}async openFor(t,r){this._session++,(t!==this._entryId||r!==this._taskId)&&(this._task=null),this._entryId=t,this._taskId=r,this._error="",this._busy=!1,this._showSkip=!1,this._showReset=!1,this._showPostpone=!1,this._showAdaptive=!1,this._skipReason="",this._postponeDate="",this._resetDate=O(),this._open=!0,await Promise.all([this._loadTask(),this._loadFeatures()])}async _loadFeatures(){let t=await st(this.hass);this._features={...this._features,...t.features},this._access=t.access,this._currencySymbol=pt(t.budget??void 0),ht(t.budget??void 0),this._partsCostMode=t.partsCostMode}_target(){return this._entryId&&this._taskId?{entry_id:this._entryId,task_id:this._taskId,session:this._session}:null}_isOpenFor(t){return t.session===this._session}close(){this._session++,this._loadSeq++,this._open=!1,this._task=null,this._error="",this._toastTimer.clear(),this._toast=""}_showToast(t,r){this._toast=t,this._toastTimer.schedule(()=>{this._toast=""},r)}async _loadTask(){let t=this._entryId,r=this._taskId;if(!t||!r)return;let i=++this._loadSeq,o="",l=await S(this,{type:"maintenance_supporter/object",entry_id:t},{onError:h=>{o=h}});if(i!==this._loadSeq)return;if(l===void 0){this._error=o;return}this._objectName=l?.object?.name||"";let c=(l?.tasks||[]).find(h=>h.id===r);this._task=c??null,this._buyPart=l?ce([l],t,c):null,this._taskRef=Jt(l?.object,c),c||(this._error=s("ws_err_not_found",this._lang))}_runWs(t,r){return this._isOpenFor(t)&&(this._error=""),S(this,{...r,entry_id:t.entry_id,task_id:t.task_id},{busy:i=>{this._isOpenFor(t)&&(this._busy=i)},onError:i=>{this._isOpenFor(t)&&(this._error=i)}})}async _fire(t,r,i){if(!t)return;let o=await this._runWs(t,i);if(o!==void 0)return this._notifyChanged(r,t),this._isOpenFor(t)&&this.close(),o}async _onPartOrder(){let t=this._target(),r=this._buyPart;if(!t||!r||this._busy)return;let i=t.entry_id;this._error="",(r.on_order?await he(this.hass,i,r,{lang:this._lang,busy:l=>{this._isOpenFor(t)&&(this._busy=l)},onError:l=>{this._isOpenFor(t)&&(this._error=l)}}):await pe(this.hass,i,r,this._lang))&&(this._notifyChanged(r.on_order?"order_cancel":"order",t),this._isOpenFor(t)&&await this._loadTask())}_notifyChanged(t,r){this.dispatchEvent(new CustomEvent("task-action-fired",{detail:{entry_id:r.entry_id,task_id:r.task_id,action:t},bubbles:!0,composed:!0}))}async _onComplete(t=!1){if(!this._entryId||!this._taskId||!this._task)return;if(!t&&W(this._task)){await this._onQuickComplete();return}let r=this._entryId,i=this._taskId,o=this._task,l=this._loadSeq;this._busy=!0;try{let{openCompleteDialog:c}=await import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-WB3J7E3X.js"),h=[];try{h=(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects",compact:!0})).objects||[]}catch{}if(l!==this._loadSeq)return;c(It({entryId:r,taskId:i,taskName:o.name,task:o,objects:h,lang:this._lang,features:this._features,currencySymbol:this._currencySymbol,partsCostMode:this._partsCostMode}))&&(this._notifyChanged("complete",{entry_id:r,task_id:i,session:this._session}),this.close())}finally{(l===this._loadSeq||!this._open)&&(this._busy=!1)}}async _onQuickComplete(){let t=this._target(),r=t.entry_id,i=this._task;this._busy=!0;try{let o=await xt(this.hass,r,i.id,this._lang);if(o.result==="dialog"){this._isOpenFor(t)&&await this._onComplete(!0);return}if(o.result==="failed"){this._isOpenFor(t)&&(this._error=o.message);return}if(o.result==="already"){this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:o.message},bubbles:!0,composed:!0})),this._isOpenFor(t)&&this.close();return}this._notifyChanged("complete",t),$t(this,this.hass,{entryId:r,taskId:i.id,taskName:i.name},o.undo,this._lang,()=>{}),this._isOpenFor(t)&&this.close()}finally{this._isOpenFor(t)&&(this._busy=!1)}}async _onSkipConfirm(){await this._fire(this._target(),"skip",{type:"maintenance_supporter/task/skip",reason:this._skipReason.trim()||null})}_wrongDate(){return Ot(this.shadowRoot)?(this._error=s("date_type_invalid",this._lang),!0):!1}async _onResetConfirm(){this._wrongDate()||await this._fire(this._target(),"reset",{type:"maintenance_supporter/task/reset",date:this._resetDate||void 0})}async _onPostponeConfirm(){this._wrongDate()||!this._postponeDate||await this._fire(this._target(),"postpone",{type:"maintenance_supporter/task/postpone",until:this._postponeDate})}async _onSnooze(){let t=await this._fire(this._target(),"snooze",{type:"maintenance_supporter/task/snooze"});t!==void 0&&this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:Kt(t,this._lang)},bubbles:!0,composed:!0}))}_onEdit(){let t=this._target();t&&import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-WB3J7E3X.js").then(({openEditTaskDialog:r})=>{r(t.entry_id,t.task_id),this._isOpenFor(t)&&this.close()})}_onQr(){let t=this._target();if(!t||!this._task)return;let r={task_name:this._task.name,object_name:this._objectName};import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-WB3J7E3X.js").then(({openQrDialog:i})=>{i({entry_id:t.entry_id,task_id:t.task_id,...r}),this._isOpenFor(t)&&this.close()})}async _onDelete(){let t=this._target(),r=t&&await le(Ut(this.hass),this._task,this._lang);r&&await this._fire(t,"delete",{type:"maintenance_supporter/task/delete",...r})}async _onArchive(){await this._fire(this._target(),"archive",{type:"maintenance_supporter/task/archive"})}async _onUnarchive(){await this._fire(this._target(),"unarchive",{type:"maintenance_supporter/task/unarchive"})}_onOpenInPanel(){if(!this._entryId||!this._taskId)return;let t=`/maintenance-supporter?entry_id=${encodeURIComponent(this._entryId)}&task_id=${encodeURIComponent(this._taskId)}`;history.pushState(null,"",t),window.dispatchEvent(new CustomEvent("location-changed")),this.close()}async _applySuggestion(){let t=this._target();if(!t||!this._task?.suggested_interval)return;if(await this._runWs(t,{type:"maintenance_supporter/task/apply_suggestion",interval:this._task.suggested_interval})!==void 0){if(this._notifyChanged("apply_suggestion",t),!this._isOpenFor(t))return;this._showToast(s("suggestion_applied",this._lang)),await this._loadTask()}}async _reanalyzeInterval(){let t=this._target();if(!t)return;let r=await this._runWs(t,{type:"maintenance_supporter/task/analyze_interval"});r===void 0||!this._isOpenFor(t)||(this._showToast(r?.recommended_interval?`${s("reanalyze_result",this._lang)}: ${vt(r.recommended_interval,"days",this._lang)} (${r.data_points} ${s("data_points",this._lang)})`:s("reanalyze_insufficient_data",this._lang)),await this._loadTask())}_onEditHistoryEntry(t){if(!this._entryId||!this._taskId)return;let r=Gt(this._entryId,this._taskId,t,this._task);import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-WB3J7E3X.js").then(({openHistoryEditDialog:i})=>i(r))}_renderRecommendation(t){if(!this._features.adaptive||!t.suggested_interval||t.suggested_interval===t.interval_days)return d;let r=this._lang;return a`
      <div class="recommendation-card">
        <h4>${s("suggested_interval",r)}</h4>
        ${me(t.interval_days,t.suggested_interval,t.interval_confidence||"medium",r)}
        <div class="recommendation-actions">
          ${z(this.hass?.user,this._access)?a`<button class="btn primary qa-apply-suggestion"
                @click=${this._applySuggestion} ?disabled=${this._busy}>
                <ha-icon icon="mdi:check"></ha-icon>
                ${s("apply_suggestion",r)}
              </button>`:d}
          <button class="btn"
            @click=${this._reanalyzeInterval} ?disabled=${this._busy}>
            <ha-icon icon="mdi:refresh"></ha-icon>
            ${s("reanalyze",r)}
          </button>
        </div>
      </div>
    `}_renderAdaptive(t){let r=this._lang,i=this._features.adaptive&&t.suggested_interval&&t.suggested_interval!==t.interval_days,o=t.degradation_trend!=null&&t.degradation_trend!=="insufficient_data"||t.days_until_threshold!=null||t.environmental_factor!=null&&t.environmental_factor!==1,l=this._features.adaptive&&t.interval_analysis?.weibull_beta!=null&&t.interval_analysis?.weibull_eta!=null,c=this._features.seasonal&&t.seasonal_factor&&t.seasonal_factor!==1;return!i&&!o&&!l&&!c?a`<div class="adaptive-empty">
        ${s("adaptive_no_data",r)}
      </div>`:a`
      <div class="adaptive-stack">
        ${this._toast?a`<div class="toast">${this._toast}</div>`:d}
        ${i?this._renderRecommendation(t):d}
        ${o?_e(t,r,this._features):d}
        ${l?ue(t,r):d}
        ${c?a`
          ${ve(t,r,this._features)}
          ${t.seasonal_factors?.length===12||t.interval_analysis?.seasonal_factors?.length===12?ge(t,r):d}
        `:d}
      </div>
    `}_renderDetails(t){let r=this._lang,i=t.history||[],o=t.history_count??i.length,l=ae(i).slice(0,20);return a`
      <div class="details">
        <div class="stats-grid">
          <div class="stat">
            <span class="stat-label">${s("times_performed",r)}</span>
            <span class="stat-value">${t.times_performed??0}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("total_cost",r)}</span>
            <span class="stat-value">${A(t.total_cost??0,this._currencySymbol,r)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("avg_duration",r)}</span>
            <span class="stat-value">${j(t.average_duration!=null?Math.round(t.average_duration):null,r)}</span>
          </div>
        </div>
        <div class="history-header">
          <strong>${s("history",r)}</strong>
          <span class="history-count">${o}</span>
        </div>
        ${i.length===0?a`<div class="history-empty">${s("history_empty",r)}</div>`:a`
              <div class="history-list">
                ${l.map(c=>oe(c,{lang:r,hass:this.hass,currencySymbol:this._currencySymbol,openEdit:z(this.hass?.user,this._access)?h=>this._onEditHistoryEntry(h):void 0,readingUnit:t.reading_unit,readingSlotDelta:(h,_)=>Et(i,h,_),taskRef:this._taskRef,triggerUnit:Ht(this.hass,t)||null,stateRule:Mt(t),task:t},{compact:!0}))}
                ${o>l.length?a`<div class="history-more">… +${o-l.length} ${s("older_entries",r)}</div>`:d}
              </div>
            `}
      </div>
    `}render(){if(!this._open)return d;let t=this._lang,r=this._task,i=z(this.hass?.user,this._access),o=!!r&&ot(r);return qt(()=>this.close(),a`
        ${r?a`
              <div class="header">
                <div class="title">
                  <span class="status-dot" style="background: ${Nt(r)}"></span>
                  ${Wt()?d:a`<span class="task-name">${Tt(r.name,r.next_event_titles,G(r,t))}</span>`}
                  ${zt(r,t)}
                </div>
                <div class="object">
                  <button class="link-inline" @click=${()=>{this._entryId&&import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-WB3J7E3X.js").then(({openObjectQuickActions:l})=>{l(this._entryId),this.close()})}}>${this._objectName}</button>
                </div>
                <div class="quick-info">
                  ${r.next_due?a`<span><strong>${s("next_due",t)}:</strong> ${M(r.next_due,t)}</span>`:d}
                  ${r.last_performed?a`<span><strong>${s("last_performed",t)}:</strong> ${M(r.last_performed,t)}</span>`:d}
                  ${r.schedule?.kind&&!["manual","one_time"].includes(r.schedule.kind)||r.interval_days!=null?a`<span><strong>${Z(r,t).label}:</strong> ${Z(r,t).value}</span>`:d}
                  ${Y(r)?a`<span><strong>${s("phase_current",t)}:</strong> ${Y(r)}</span>`:d}
                </div>
                ${r.notes?a`<div class="notes-body">${q(r.notes)}</div>`:d}
              </div>

              ${this._error?X("error",this._error):d}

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
                    ${o?d:a`<div class="actions primary-row">
                      <ha-button appearance="accent" variant="success" @click=${()=>this._onComplete()} .disabled=${this._busy}
                        title=${W(r)?s("qr_action_quick_complete",t):s("complete",t)}>
                        <ha-icon slot="start" icon="mdi:check"></ha-icon>
                        ${s("complete",t)}
                      </ha-button>
                      ${W(r)?a`<ha-button appearance="outlined" variant="success" class="qa-complete-details" @click=${()=>this._onComplete(!0)} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:text-box-edit-outline"></ha-icon>
                            ${s("complete_with_details",t)}
                          </ha-button>`:d}
                      ${r.allow_skip!==!1?a`
                            <ha-button appearance="outlined" variant="warning" @click=${()=>{this._showSkip=!0}} .disabled=${this._busy}>
                              <ha-icon slot="start" icon="mdi:skip-next"></ha-icon>
                              ${s("skip",t)}
                            </ha-button>
                          `:d}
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
                          </ha-button>`:d}
                      <ha-button size="small" appearance="outlined" variant="neutral" class="qa-qr" @click=${this._onQr} .disabled=${this._busy}>
                        <ha-icon slot="start" icon="mdi:qrcode"></ha-icon>
                        ${s("qr_code",t)}
                      </ha-button>
                      ${o?d:a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-postpone"
                            @click=${()=>{this._showPostpone=!0}} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:calendar-arrow-right"></ha-icon>
                            ${s("postpone",t)}…
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="neutral" class="qa-snooze" @click=${this._onSnooze} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:bell-sleep-outline"></ha-icon>
                            ${s("snooze",t)}
                          </ha-button>`}
                      ${i&&!o&&this._buyPart?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-part-order"
                            title=${this._buyPart.on_order?J(this._buyPart.on_order,t):s("part_order_hint",t)}
                            @click=${this._onPartOrder} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${this._buyPart.on_order?"mdi:close":"mdi:truck-delivery-outline"}"></ha-icon>
                            ${this._buyPart.on_order?s("part_order_cancel",t):s("part_order_btn",t)}
                          </ha-button>`:d}
                      ${i?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-archive"
                            @click=${r.archived?this._onUnarchive:this._onArchive}
                            .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${r.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                            ${r.archived?s("unarchive",t):s("archive",t)}
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="danger" class="danger qa-delete" @click=${this._onDelete} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:delete"></ha-icon>
                            ${s("delete",t)}
                          </ha-button>`:d}
                    </div>
                    <div class="details-toggle">
                      <button class="link" @click=${()=>{this._showDetails=!this._showDetails}}>
                        <ha-icon icon="${this._showDetails?"mdi:chevron-up":"mdi:chevron-down"}"></ha-icon>
                        ${this._showDetails?s("hide_details",t):s("show_details",t)}
                      </button>
                      ${this._features.adaptive||this._features.seasonal||this._features.environmental?a`<button class="link" @click=${()=>{this._showAdaptive=!this._showAdaptive}}>
                            <ha-icon icon="${this._showAdaptive?"mdi:chart-line":"mdi:chart-line-variant"}"></ha-icon>
                            ${this._showAdaptive?s("hide_stats",t):s("show_stats",t)}
                          </button>`:d}
                    </div>
                    ${this._showDetails?this._renderDetails(r):d}
                    ${this._showAdaptive?this._renderAdaptive(r):d}
                    <div class="footer">
                      <button class="link" @click=${this._onOpenInPanel}>
                        <ha-icon icon="mdi:open-in-new"></ha-icon>
                        ${s("open_in_panel",t)}
                      </button>
                    </div>
                  `}
            `:this._error?X("error",this._error):a`<div class="loading">${s("loading",t)}</div>`}
    `,{title:r?Lt(r.name,r.next_event_titles,G(r,t)):void 0})}updated(t){t.has("_open")&&this._open&&Bt(this.shadowRoot)}};u.styles=[bt,jt,et`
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
  `],m([Pt({attribute:!1})],u.prototype,"hass",2),m([f()],u.prototype,"_open",2),m([f()],u.prototype,"_entryId",2),m([f()],u.prototype,"_taskId",2),m([f()],u.prototype,"_task",2),m([f()],u.prototype,"_objectName",2),m([f()],u.prototype,"_buyPart",2),m([f()],u.prototype,"_taskRef",2),m([f()],u.prototype,"_busy",2),m([f()],u.prototype,"_error",2),m([f()],u.prototype,"_showSkip",2),m([f()],u.prototype,"_showReset",2),m([f()],u.prototype,"_showPostpone",2),m([f()],u.prototype,"_showDetails",2),m([f()],u.prototype,"_showAdaptive",2),m([f()],u.prototype,"_skipReason",2),m([f()],u.prototype,"_resetDate",2),m([f()],u.prototype,"_postponeDate",2),m([f()],u.prototype,"_features",2),m([f()],u.prototype,"_toast",2),m([f()],u.prototype,"_access",2),m([f()],u.prototype,"_partsCostMode",2);customElements.get("maintenance-task-quick-actions-dialog")||customElements.define("maintenance-task-quick-actions-dialog",u);export{u as MaintenanceTaskQuickActionsDialog};
