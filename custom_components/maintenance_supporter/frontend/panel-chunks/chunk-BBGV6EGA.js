/*! maintenance_supporter frontend 2.129.0 */
import{a as dt,b as pt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YQUDKINU.js";import{a as ut}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-MOSN6JPL.js";import{c as B}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OD6HTKCK.js";import{a as k}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-K6Z4LPMD.js";import{b as mt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NRRIAKFN.js";import{a as lt,c as ct}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2U4MEYK.js";import{c as O}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZURW5PAP.js";import{b as st,c as ot,l as at}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-44R5JBGE.js";import{b as rt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-7GUX4A33.js";import{a as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IORLPAZ7.js";import{a as it}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KTZ4D2U2.js";import{$ as Q,C as K,F as V,G as T,H as X,J as x,S as G,T as N,W as p,_ as H,aa as S,e as l,f as w,fa as P,ga as W,h as u,ha as F,ja as J,ka as D,la as tt,oa as et,q as s,v as Y,va as z,w as q,za as nt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Q2MPFYRO.js";var ft=t=>typeof t=="number"&&Number.isInteger(t)&&t>0;function Tt(t){return t&&ft(t.ref_no)?String(t.ref_no):null}function Qt(t,e){let r=Tt(t);return r&&e&&ft(e.ref_no)?`${r}.${e.ref_no}`:null}function Jt(t){let e=/^(\d+)(?:\.(\d+)(?:-(\d+))?)?$/.exec(t.trim());return e?{object:Number(e[1]),task:e[2]?Number(e[2]):null,entry:e[3]?Number(e[3]):null}:null}function ht(t,e){return t?l`<span class="ref-chip" title=${e??""}>#${t}</span>`:u}async function ne(t,e,r){if(!t)return null;let n={title:s("delete",r),confirmText:s("delete",r),danger:!0};if(!e?.part_ref)return await t.confirm({...n,message:s("delete_task_confirm",r)})?{}:null;let i=await t.confirmWithCheck({...n,message:s("delete_buy_task_confirm",r),check:s("delete_buy_task_off",r)});return i.confirmed?i.checked?{disable_auto_buy_task:!0}:{}:null}var yt="maintenance-part-order-dialog";function ae(t,e,r){let n=r?.part_ref?.part_id;return n?t.find(o=>o.entry_id===e)?.parts?.find(o=>o.id===n)??null:null}function Dt(t,e){let r=p(t.quantity,e);return t.expected?s("part_ordered_arrives",e).replace("{qty}",r).replace("{date}",W(t.expected,e)):s("part_ordered",e).replace("{qty}",r)}function Pt(){return document.querySelector("home-assistant")?.shadowRoot??document.body}async function le(t,e,r,n){await import("/maintenance_supporter_panelfiles/panel-chunks/part-order-dialog-MDIVKPK3.js");let i=Pt(),o=i.querySelector(yt);return o||(o=document.createElement(yt),i.appendChild(o)),o.hass=t,o.ask({entryId:e,part:r,lang:n})}async function ce(t,e,r,n){let i=n.lang;return n.ask&&!await rt(t,{title:s("part_order_cancel",i),message:[r.name,r.on_order?Dt(r.on_order,i):""].filter(Boolean).join(" \xB7 "),confirmText:s("part_order_cancel",i),cancelText:s("back",i),danger:!0})?!1:await it({hass:t},{type:"maintenance_supporter/part/order_cancel",entry_id:e,part_id:r.id},{lang:i,busy:n.busy,onError:n.onError})!==void 0}function d(t){return t.toFixed(1)}function me(t,e,r=4,n=!1){if(!isFinite(t)||!isFinite(e))return{ticks:[],niceMin:0,niceMax:1};if(t===e){let f=Math.abs(t)*.1||1;t-=f,e+=f}let i=e-t,o=Math.pow(10,Math.floor(Math.log10(i/Math.max(1,r)))),a=o;for(let f of[1,2,5,10])if(a=o*f,i/a<=r+.5)break;n&&a<1&&(a=1);let c=Math.floor(t/a)*a,m=Math.ceil(e/a)*a,h=[];for(let f=c;f<=m+a*1e-6;f+=a)h.push(Math.abs(f)<a*1e-9?0:f);return{ticks:h,niceMin:c,niceMax:m}}function kt(t,e){let r=Math.abs(t),n=i=>({maximumFractionDigits:i});return r>=1e6?p(t/1e6,e,n(r>=1e7?0:1))+"M":r>=1e4?p(t/1e3,e,n(0))+"k":r>=1e3?p(t/1e3,e,n(1))+"k":r>=100?p(t,e,n(0)):r>=1?p(t,e,n(1)):r===0?"0":p(t,e,n(2))}function fe(t,e,r){let n=Math.abs(t),i=p(t,r,{maximumFractionDigits:n>=100?0:n>=1||n===0?1:2});return H(i,e,r)}function he(t,e,r){if(Math.abs(t)>=1e3||!(e>0))return kt(t,r);let n=Math.max(0,Math.min(4,-Math.floor(Math.log10(e)+1e-9)));return p(t,r,{maximumFractionDigits:n})}function ye(t,e,r,n){return n-r<2*864e5?P(new Date(t),e):Ct(t,e,Et(r,n))}function Ct(t,e,r){return z(new Date(t),e,r)}function _e(t,e){let r=new Date(t);return`${z(r,e)}, ${P(r,e)}`}function Et(t,e){if(!Number.isFinite(t)||!Number.isFinite(e))return!1;let r=V();return T(t,r).slice(0,4)!==T(e,r).slice(0,4)}function ge(t,e,r,n){return r===null||!Number.isFinite(r)?!1:e.some(i=>i<t&&n-i*864e5<=r)}function $e(t,e,r){let n=1/0;for(let i of t)i.ts<n&&(n=i.ts);return Number.isFinite(n)&&n>r-e*864e5+864e5?n:null}function be(t,e,r){if(r<2||e<=t)return[t,e];let n=[];for(let i=0;i<r;i++)n.push(t+(e-t)*i/(r-1));return n}function Rt(t,e,r,n){let i=r,o=m=>typeof m=="string"?m:null,a=m=>typeof m=="number"?m:null,c=o(i.timestamp)??"";return{entry_id:t,task_id:e,original_timestamp:c,type:o(i.type)||"completed",timestamp:c,notes:o(i.notes),cost:a(i.cost),duration:a(i.duration),completed_by:o(i.completed_by),used_parts:Array.isArray(i.used_parts)?i.used_parts:null,photo_doc_ids:j(i),reading_value:a(i.reading_value),reading_values:O(i),readings:n?.readings??[],task_type:n?.type??null,reading_unit:n?.reading_unit??null}}async function Ae(t,e,r,n){let o=(await t.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:e})).tasks?.find(c=>c.id===r);if(!o)return null;let a=o.history?.find(c=>c.timestamp===n);return a||(a=(await ut(t,e,r))?.find(m=>m.timestamp===n)),a?Rt(e,r,a,o):null}function De(t,e,r=new Date){let n=t?.hours,i=x(t?.snoozed_until);if(typeof n!="number"||!Number.isFinite(i))return s("snoozed",e);let o=V(),c=T(i,o)===T(r,o)?P(new Date(i),e):F(t.snoozed_until,e);return G("snoozed_for","snoozed_for_one",n,e,"hours").replace("{until}",c)}function _t(t,e){let r=Math.max(1,Math.round(t/6e4));if(r<60)return N(r,"minute",e);let n=Math.round(t/36e5);return n<48?N(n,"hour",e):N(Math.round(t/864e5),"day",e)}function A(t){return typeof t=="string"?t.trim():""}function gt(t,e){let r=A(t.entity);return!r||!e.entityName||(e.sensors??1)<2?"":e.entityName(r)}var Vt=new Set(["triggered","completed","skipped","reset"]);function Nt(t,e,r){let n=x(t.timestamp);if(!e||Number.isNaN(n))return"";let i=null,o=-1/0;for(let a of e){if(a===t||!Vt.has(a.type))continue;let c=x(a.timestamp);Number.isNaN(c)||c>n||c<o||c===n&&a.type!=="triggered"||(i=a,o=c)}return!i||i.type!=="triggered"||!(n-o>0)?"":s("trigger_after_report",r).split("{duration}").join(_t(n-o,r))}function St(t,e,r){let n=t.trigger_change;if(!n||typeof n!="object")return"";let i=A(n.installed),o=[i?s("trigger_update_installed",e).split("{installed}").join(i):"",Nt(t,r.history,e)].filter(Boolean),a=gt(n,r),c=o.join(" \xB7 ");return a&&c?`${a}: ${c}`:a||c}function $t(t,e,r={}){if(t.type==="completed")return St(t,e,r);let n=t.trigger_change;if(n&&typeof n=="object"){let i=gt(n,r),o=y=>i?`${i}: ${y}`:y,a=A(n.latest),c=A(n.installed);if(a&&c&&a!==c)return o(s("trigger_update_available",e).split("{latest}").join(a).split("{installed}").join(c));let m=y=>y&&r.stateWords?r.stateWords(A(n.entity),y):y,h=m(A(n.to)),f=m(A(n.from));if(h)return o(`${s("trigger_val",e)}: ${f?`${f} \u2192 `:""}${h}`)}return r.stateRule||typeof t.trigger_value!="number"||!Number.isFinite(t.trigger_value)?"":`${s("trigger_val",e)}: ${H(p(t.trigger_value,e,{maximumFractionDigits:3}),r.unit,e)}`}function Wt(t){let e=r=>{let n=x(r.timestamp);return Number.isNaN(n)?-1/0:n};return(t??[]).map((r,n)=>({entry:r,index:n,at:e(r)})).sort((r,n)=>n.at-r.at||n.index-r.index).map(r=>r.entry)}function Ft(t){return{unit:t.triggerUnit,stateRule:t.stateRule,entityName:e=>lt(t.hass,e),stateWords:mt(t.hass,t.task?.trigger_config),sensors:ct(t.task?.trigger_config).length,history:t.task?.history}}var Ot=["completed","skipped","missed","reset","triggered","trigger_replaced","trigger_removed","updated"];function Qe(t,e){let r=e.lang;return l`
    <div class="history-filters-new">
      <div class="filter-chips">
        ${Ot.map(n=>{let i=t.history.filter(o=>o.type===n).length;return i===0?u:l`
            <span class="filter-chip ${e.filter===n?"active":""}" role="button" tabindex="0" @keydown=${k} aria-pressed=${e.filter===n?"true":"false"}
              @click=${()=>e.setFilter(e.filter===n?null:n)}>
              ${s(n,r)} (${i})
            </span>
          `})}
        ${e.filter?l`<span class="filter-chip clear" role="button" tabindex="0" @keydown=${k} @click=${()=>e.setFilter(null)}>${s("show_all",r)}</span>`:u}
      </div>
      <div class="filter-controls">
        <input type="text" class="search-input" placeholder="${s("search_notes",r)}..." .value=${e.search} @input=${n=>e.setSearch(n.target.value)} />
      </div>
    </div>
  `}function Je(t,e){let r=e.lang,n=e.filter?t.history.filter(i=>i.type===e.filter):t.history;if(e.search){let i=e.search.toLowerCase();n=n.filter(o=>B(o.notes,e.search)||B(dt(o.notes,r),e.search)||(bt(e,o)??"").toLowerCase().endsWith(i))}return n.length===0?l`<p class="empty">${s("no_history",r)}</p>`:l`
    <div class="history-timeline">
      ${Wt(n).map(i=>zt(i,e))}
    </div>
  `}function bt(t,e){return t.taskRef&&e.ref_no?`${t.taskRef}-${e.ref_no}`:null}function jt(t,e){let r=j(e);return r.length>0?l`<div class="history-photos">
        ${r.map(n=>l`<maintenance-history-photo .hass=${t} .docId=${n}></maintenance-history-photo>`)}
      </div>`:u}function It(t,e){let r=e.lang,n=a=>p(a,r,{maximumFractionDigits:3}),i=a=>a==null?"":` (${a>=0?"+":""}${n(a)})`,o=O(t);return o.length>0?l`<div class="history-readings">
      ${o.map(a=>l`<span class="history-reading">
        <span class="history-reading-name">${a.name}</span>
        <span class="history-reading-value">${H(n(a.value),a.unit,r)}${i(e.readingSlotDelta?.(t,a.id))}</span>
      </span>`)}
    </div>`:t.reading_value!=null?l`<div class="history-readings"><span class="history-reading">
      <span class="history-reading-name">${s("reading_label",r)}</span>
      <span class="history-reading-value">${H(n(t.reading_value),e.readingUnit,r)}${i(e.readingDelta?.(t))}</span>
    </span></div>`:u}function Bt(t,e){let r=ot(t.result);return r?l`<span class="history-result ${r}"><ha-icon .icon=${at[r]}></ha-icon>${s(st[r],e)}</span>`:u}function zt(t,e,r={}){let n=e.lang,{compact:i=!1,showRef:o=!0,showBadges:a=!0,showEdit:c=!0,showHead:m=!0}=r,h=e.openEdit,f=c&&!!h&&Y.includes(t.type),y=typeof t.parts_cost=="number"?t.parts_cost:null,v=t.cost_basis==="use",_=v&&!!t.purchase,g=$t(t,n,Ft(e));return l`
    <div class="history-entry${i?" compact":""}">
      ${i?u:l`<div class="history-icon ${t.type}" style="background: ${q(t.type)}">
            <ha-icon .icon=${K[t.type]||"mdi:circle"}></ha-icon>
          </div>`}
      <div class="history-content">
        ${m?l`<div class="history-row">
          <strong>${s(t.type,n)}${Bt(t,n)}</strong>
          ${o?ht(bt(e,t),s("ref_number",n)):u}
          ${a&&t.phase_id?l`<span class="history-phase-badge">${e.phaseNames?.[t.phase_id]||t.phase_id}</span>`:u}
          ${a&&t.auto?l`<span class="history-auto-badge">${s("history_auto",n)}</span>`:u}
          ${f?l`<button class="history-edit-btn"
                     title=${s("history_edit_button",n)}
                     @click=${()=>h(t)}>
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>`:u}
        </div>
        <div class="history-date">${F(t.timestamp,n)}</div>`:u}
        ${t.notes?l`<div class="history-notes">${pt(t.notes,n)}</div>`:u}
        ${jt(e.hass,t)}
        ${It(t,e)}
        ${t.cost!=null||t.duration!=null||g||y!=null?l`<div class="history-details">
              ${t.cost!=null?_?l`<span>${s("history_purchase_stock",n).replace("{amount}",S(t.cost,e.currencySymbol,n))}</span>`:t.cost<0?l`<span class="history-credit">${Q(t.cost,e.currencySymbol,n)}</span>`:l`<span>${s("cost",n)}: ${S(t.cost,e.currencySymbol,n)}</span>`:u}
              ${y!=null?l`<span title=${s(v?"history_parts_counted_hint":"history_parts_info_hint",n)}>${s(v?"history_parts_counted":"history_parts_info",n).replace("{amount}",S(y,e.currencySymbol,n))}</span>`:u}
              ${t.duration!=null?l`<span>${s("duration",n)}: ${et(t.duration,n)}</span>`:u}
              ${g?l`<span>${g}</span>`:u}
            </div>`:u}
      </div>
    </div>
  `}function sn(t,e){let r=t.interval_analysis,n=r?.weibull_beta,i=r?.weibull_eta;if(n==null||i==null||i<=0)return u;let o=t.interval_days??0,a=t.suggested_interval??o;return l`
    <div class="weibull-section">
      <div class="weibull-title">
        <ha-svg-icon aria-hidden="true" path="M3,14L3.5,14.07L8.07,9.5C7.89,8.85 8.06,8.11 8.59,7.59C9.37,6.8 10.63,6.8 11.41,7.59C11.94,8.11 12.11,8.85 11.93,9.5L14.5,12.07L15,12C15.18,12 15.35,12 15.5,12.07L19.07,8.5C19,8.35 19,8.18 19,8A2,2 0 0,1 21,6A2,2 0 0,1 23,8A2,2 0 0,1 21,10C20.82,10 20.65,10 20.5,9.93L16.93,13.5C17,13.65 17,13.82 17,14A2,2 0 0,1 15,16A2,2 0 0,1 13,14L13.07,13.5L10.5,10.93C10.18,11 9.82,11 9.5,10.93L4.93,15.5L5,16A2,2 0 0,1 3,18A2,2 0 0,1 1,16A2,2 0 0,1 3,14Z"></ha-svg-icon>
        ${s("weibull_reliability_curve",e)}
        ${Zt(n,e)}
      </div>
      ${Ut(n,i,o,a,e)}
      ${Yt(r,e)}
      ${r?.confidence_interval_low!=null?qt(r,t,e):u}
    </div>
  `}function Zt(t,e){let r,n,i;return t<.8?(r="early_failures",n="M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z",i="beta_early_failures"):t<=1.2?(r="random_failures",n="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M13,17H11V15H13V17M13,13H11V7H13V13Z",i="beta_random_failures"):t<=3.5?(r="wear_out",n="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4M12,6A6,6 0 0,1 18,12H12V6Z",i="beta_wear_out"):(r="highly_predictable",n="M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M11,16.5L18,9.5L16.59,8.09L11,13.67L7.91,10.59L6.5,12L11,16.5Z",i="beta_highly_predictable"),l`
    <span class="beta-badge ${r}">
      <ha-svg-icon path="${n}"></ha-svg-icon>
      ${s(i,e)} (\u03B2=${p(t,e,2)})
    </span>
  `}function Ut(t,e,r,n,i){let _=Math.max(r,n,e,1)*1.3,g=50,M=[];for(let $=0;$<=g;$++){let b=$/g*_,At=1-Math.exp(-Math.pow(b/e,t)),Lt=32+b/_*260,wt=136-At*128;M.push([Lt,wt])}let C=M.map(([$,b])=>`${d($)},${d(b)}`).join(" "),I="M32,136 "+M.map(([$,b])=>`L${d($)},${d(b)}`).join(" ")+` L${d(M[g][0])},136 Z`,L=32+r/_*260,E=1-Math.exp(-Math.pow(r/e,t)),R=136-E*128,xt=p((1-E)*100,i,0),U=32+n/_*260,Ht=[0,.25,.5,.75,1];return l`
    <div class="weibull-chart">
      <svg viewBox="0 0 ${300} ${160}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_weibull",i)}">
        ${Ht.map($=>{let b=136-$*128;return w`
            <line x1="${32}" y1="${d(b)}" x2="${292}" y2="${d(b)}"
              stroke="var(--divider-color)" stroke-width="0.5" stroke-dasharray="${$===.5?"4,3":u}" />
            <text x="${28}" y="${d(b+3)}" fill="var(--secondary-text-color)"
              font-size="8" text-anchor="end">${p($*100,i,0)}%</text>
          `})}

        <text x="${32}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">0</text>
        <text x="${324/2}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(_/2)}</text>
        <text x="${292}" y="${156}" fill="var(--secondary-text-color)" font-size="8" text-anchor="middle">${Math.round(_)}</text>

        <path d="${I}" fill="var(--primary-color, #03a9f4)" opacity="0.08" />
        <polyline points="${C}" fill="none"
          stroke="var(--primary-color, #03a9f4)" stroke-width="2" />

        ${r>0?w`
          <line x1="${d(L)}" y1="${8}" x2="${d(L)}" y2="${d(136)}"
            stroke="var(--primary-color, #03a9f4)" stroke-width="1.5" stroke-dasharray="4,3" />
          <circle cx="${d(L)}" cy="${d(R)}" r="3"
            fill="var(--primary-color, #03a9f4)" />
          <text x="${d(L+4)}" y="${d(R-6)}" fill="var(--primary-color, #03a9f4)"
            font-size="9" font-weight="600">R=${xt}%</text>
        `:u}

        ${n>0&&n!==r?w`
          <line x1="${d(U)}" y1="${8}" x2="${d(U)}" y2="${d(136)}"
            stroke="var(--success-color, #4caf50)" stroke-width="1.5" stroke-dasharray="4,3" />
        `:u}

        <line x1="${32}" y1="${8}" x2="${32}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
        <line x1="${32}" y1="${136}" x2="${292}" y2="${136}"
          stroke="var(--secondary-text-color)" stroke-width="1" />
      </svg>
    </div>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4)"></span> ${s("weibull_failure_probability",i)}</span>
      ${r>0?l`<span class="legend-item"><span class="legend-swatch" style="background:var(--primary-color, #03a9f4); opacity:0.5"></span> ${s("current_interval_marker",i)}</span>`:u}
      ${n>0&&n!==r?l`<span class="legend-item"><span class="legend-swatch" style="background:var(--success-color, #4caf50)"></span> ${s("recommended_marker",i)}</span>`:u}
    </div>
  `}function Yt(t,e){return l`
    <div class="weibull-info-row">
      <div class="weibull-info-item">
        <span>${s("characteristic_life",e)}</span>
        <span class="weibull-info-value">${D(Math.round(t.weibull_eta),e)}</span>
      </div>
      ${t.weibull_r_squared!=null?l`
        <div class="weibull-info-item">
          <span>${s("weibull_r_squared",e)}</span>
          <span class="weibull-info-value">${p(t.weibull_r_squared,e,3)}</span>
        </div>
      `:u}
    </div>
  `}function qt(t,e,r){let n=t.confidence_interval_low,i=t.confidence_interval_high,o=e.suggested_interval??e.interval_days??0,a=e.interval_days??0,c=Math.max(0,n-5),h=i+5-c,f=(n-c)/h*100,y=(i-n)/h*100,v=(o-c)/h*100,_=a>0?(a-c)/h*100:-1;return l`
    <div class="confidence-range">
      <div class="confidence-range-title">
        ${s("confidence_interval",r)}: ${D(o,r)} (${n}\u2013${i})
      </div>
      <div class="confidence-bar">
        <div class="confidence-fill" style="left:${d(f)}%;width:${d(y)}%"></div>
        ${_>=0?l`<div class="confidence-marker current" style="left:${d(_)}%"></div>`:u}
        <div class="confidence-marker recommended" style="left:${d(v)}%"></div>
      </div>
      <div class="confidence-labels">
        <span class="confidence-text low">${s("confidence_conservative",r)} (${n}${s("days",r).charAt(0)})</span>
        <span class="confidence-text high">${s("confidence_aggressive",r)} (${i}${s("days",r).charAt(0)})</span>
      </div>
    </div>
  `}function Z(t){return Math.max(1,Math.round(t||0))}var Kt={one:"sensor_prediction_urgency_one",few:"sensor_prediction_urgency_few",other:"sensor_prediction_urgency"};function un(t,e,r){let n=t.degradation_trend!=null&&t.degradation_trend!=="insufficient_data",i=t.days_until_threshold!=null,o=t.environmental_factor!=null&&t.environmental_factor!==1;if(!n&&!i&&!o)return u;let a=t.degradation_trend==="rising"?"M16,6L18.29,8.29L13.41,13.17L9.41,9.17L2,16.59L3.41,18L9.41,12L13.41,16L19.71,9.71L22,12V6H16Z":t.degradation_trend==="falling"?"M16,18L18.29,15.71L13.41,10.83L9.41,14.83L2,7.41L3.41,6L9.41,12L13.41,8L19.71,14.29L22,12V18H16Z":"M22,12L18,8V11H3V13H18V16L22,12Z";return l`
    <div class="prediction-section">
      ${t.sensor_prediction_urgency?l`
        <div class="prediction-urgency-banner">
          <ha-svg-icon path="M1,21H23L12,2L1,21M12,18A1,1 0 0,1 11,17A1,1 0 0,1 12,16A1,1 0 0,1 13,17A1,1 0 0,1 12,18M13,15H11V10H13V15Z"></ha-svg-icon>
          ${s(tt(Z(t.days_until_threshold),e,Kt),e).replace("{days}",String(Z(t.days_until_threshold)))}
        </div>
      `:u}
      <div class="prediction-title">
        <ha-svg-icon path="M2,2V4H7V2H2M22,2V4H13V2H22M7,7V9H2V7H7M22,7V9H13V7H22M7,12V14H2V12H7M22,12V14H13V12H22M7,17V19H2V17H7M22,17V19H13V17H22M9,2V19L12,22L15,19V2H9M11,4H13V17.17L12,18.17L11,17.17V4Z"></ha-svg-icon>
        ${s("sensor_prediction",e)}
      </div>
      <div class="prediction-grid">
        ${n?l`
          <div class="prediction-item">
            <ha-svg-icon path="${a}"></ha-svg-icon>
            <span class="prediction-label">${s("degradation_trend",e)}</span>
            <span class="prediction-value ${t.degradation_trend}">${s("trend_"+t.degradation_trend,e)}</span>
            ${t.degradation_rate!=null?l`<span class="prediction-rate">${t.degradation_rate>0?"+":""}${p(t.degradation_rate,e,Math.abs(t.degradation_rate)>=10?0:1)} ${t.trigger_entity_info?.unit_of_measurement||""}/${s("day_short",e)}</span>`:u}
          </div>
        `:u}
        ${i?l`
          <div class="prediction-item">
            <ha-svg-icon path="M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12.5,8H11V14L15.75,16.85L16.5,15.62L12.5,13.25V8M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72Z"></ha-svg-icon>
            <span class="prediction-label">${s("days_until_threshold",e)}</span>
            <span class="prediction-value prediction-days${t.days_until_threshold===0?" exceeded":t.sensor_prediction_urgency?" urgent":""}">${t.days_until_threshold===0?s("threshold_exceeded",e):"~"+J(Z(t.days_until_threshold),e)}</span>
            ${t.threshold_prediction_date?l`<span class="prediction-date">${W(t.threshold_prediction_date,e)}</span>`:u}
            ${t.threshold_prediction_confidence?l`<span class="confidence-dot ${t.threshold_prediction_confidence}"></span>`:u}
            ${(t.prediction_cycles??0)>0?l`<span class="prediction-cycles">${s("prediction_cycles",e)}: ${t.prediction_cycles}</span>`:u}
          </div>
        `:u}
        ${o&&r.environmental?l`
          <div class="prediction-item">
            <ha-svg-icon path="M15,13V5A3,3 0 0,0 12,2A3,3 0 0,0 9,5V13A5,5 0 0,0 7,17A5,5 0 0,0 12,22A5,5 0 0,0 17,17A5,5 0 0,0 15,13M12,4A1,1 0 0,1 13,5V8H11V5A1,1 0 0,1 12,4Z"></ha-svg-icon>
            <span class="prediction-label">${s("environmental_adjustment",e)}</span>
            <span class="prediction-value">${p(t.environmental_factor,e,2)}x</span>
            ${t.environmental_entity?l`<span class="prediction-entity entity-link" role="button" tabindex="0" @keydown=${k} @click=${c=>nt(c,t.environmental_entity)}>${t.environmental_entity}</span>`:u}
          </div>
        `:u}
      </div>
    </div>
  `}function fn(t,e,r,n){let i=Math.max(t||1,e);return l`
    <div class="interval-comparison">
      <div class="interval-bar">
        <div class="interval-label">
          ${s("current",n)}: ${t!=null?D(t,n):"\u2014"}
        </div>
        <div class="interval-visual current"
          style="width: ${t!=null?Math.min(t/i*100,100):0}%"></div>
      </div>
      <div class="interval-bar">
        <div class="interval-label">
          ${s("recommended",n)}: ${D(e,n)}
          <span class="confidence-badge ${r}">${s(`confidence_${r}`,n)}</span>
        </div>
        <div class="interval-visual suggested"
          style="width: ${Math.min(e/i*100,100)}%"></div>
      </div>
    </div>
  `}var vt=["month_jan","month_feb","month_mar","month_apr","month_may","month_jun","month_jul","month_aug","month_sep","month_oct","month_nov","month_dec"];function Mt(){return Number(X().slice(5,7))-1}function bn(t,e,r){if(!r.seasonal||!t.seasonal_factor||t.seasonal_factor===1)return u;let n=vt.map(c=>s(c,e)),i=Mt(),o=t.seasonal_factors||t.interval_analysis?.seasonal_factors||null,a=o&&o.length===12?o:n.map((c,m)=>{let h=t.seasonal_factor||1,f=Math.sin((m-6)*Math.PI/6)*.3;return Math.max(.7,Math.min(1.3,h+f))});return l`
    <div class="seasonal-card-compact">
      <h4>${s("seasonal_awareness",e)}</h4>
      <div class="seasonal-mini-chart">
        ${a.map((c,m)=>{let h=c*40,f=c<.9?"low":c>1.1?"high":"normal";return l`
            <div class="seasonal-bar ${f} ${m===i?"current":""}"
                 style="height: ${h}px"
                 title="${n[m]}: ${p(c,e,2)}x">
            </div>
          `})}
      </div>
      <div class="seasonal-legend">
        <span class="legend-item"><span class="dot low"></span> ${s("shorter",e)}</span>
        <span class="legend-item"><span class="dot normal"></span> ${s("normal",e)}</span>
        <span class="legend-item"><span class="dot high"></span> ${s("longer",e)}</span>
      </div>
    </div>
  `}function vn(t,e){return Xt(t,e)}function Xt(t,e){let r=t.seasonal_factors??t.interval_analysis?.seasonal_factors;if(!r||r.length!==12)return u;let n=t.interval_analysis?.seasonal_reason,i=Mt(),o=300,a=100,c=8,h=a-c-4,f=Math.max(...r,1.5),y=o/12,v=y*.65,_=c+h-1/f*h;return l`
    <div class="seasonal-chart">
      <div class="seasonal-chart-title">
        <ha-svg-icon aria-hidden="true" path="M17.75 4.09L15.22 6.03L16.13 9.09L13.5 7.28L10.87 9.09L11.78 6.03L9.25 4.09L12.44 4L13.5 1L14.56 4L17.75 4.09M21.25 11L19.61 12.25L20.2 14.23L18.5 13.06L16.8 14.23L17.39 12.25L15.75 11L17.81 10.95L18.5 9L19.19 10.95L21.25 11M18.97 15.95C19.8 15.87 20.69 17.05 20.16 17.8C19.84 18.25 19.5 18.67 19.08 19.07C15.17 23 8.84 23 4.94 19.07C1.03 15.17 1.03 8.83 4.94 4.93C5.34 4.53 5.76 4.17 6.21 3.85C6.96 3.32 8.14 4.21 8.06 5.04C7.79 7.9 8.75 10.87 10.95 13.06C13.14 15.26 16.1 16.22 18.97 15.95Z"></ha-svg-icon>
        ${s("seasonal_chart_title",e)}
        ${n?l`<span class="source-tag">${n==="learned"?s("seasonal_learned",e):s("seasonal_manual",e)}</span>`:u}
      </div>
      <svg viewBox="0 0 ${o} ${a}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${s("chart_seasonal",e)}">
        <line x1="0" y1="${d(_)}" x2="${o}" y2="${d(_)}"
          stroke="var(--divider-color)" stroke-width="1" stroke-dasharray="4,3" />
        ${r.map((g,M)=>{let C=g/f*h,I=M*y+(y-v)/2,L=c+h-C,E=M===i,R=g<1?"var(--success-color, #4caf50)":g>1?"var(--warning-color, #ff9800)":"var(--secondary-text-color)";return w`
            <rect x="${d(I)}" y="${d(L)}"
              width="${d(v)}" height="${d(C)}"
              fill="${R}" opacity="${E?1:.5}" rx="2" />
          `})}
      </svg>
      <div class="seasonal-labels">
        ${vt.map((g,M)=>l`<span class="seasonal-label ${M===i?"active-month":""}">${s(g,e)}</span>`)}
      </div>
    </div>
  `}export{Tt as a,Qt as b,Jt as c,ht as d,ne as e,ae as f,Dt as g,le as h,ce as i,d as j,me as k,kt as l,fe as m,he as n,ye as o,Ct as p,_e as q,Et as r,ge as s,$e as t,be as u,Rt as v,Ae as w,De as x,_t as y,$t as z,Wt as A,Qe as B,Je as C,zt as D,sn as E,Z as F,un as G,fn as H,bn as I,vn as J};
