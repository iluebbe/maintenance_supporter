/*! maintenance_supporter frontend 2.129.0 */
import{a as $t,c as jt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IASPFLHR.js";import{a as et,c as st,d as rt,e as at,f as ot,g as lt,i as wt,j as bt,k as xt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-RGHGAZGW.js";import{f as Et,i as St}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UOGXUNYL.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7J4QC42S.js";import{a as Q}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E37UQJV6.js";import{b as nt,d as it}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X7TEAOJV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-32VAAQ44.js";import{c as U}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E7GSF3AX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7EAQM535.js";import{g as P}from"/maintenance_supporter_cardfiles/card-chunks/chunk-R5WXX4BL.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-6G35ZTJM.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-NXH5OJBI.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-QYYV6WOY.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Q3XTATHA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2CYUVPTE.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import{a as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7ESXGTBK.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-DOAN5QNN.js";import{a as O,b as E,c as kt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-2EPCRIMZ.js";import{D as q,G,I as H,K as ut,L as ht,M as J,Y as _t,a as x,b as R,e as u,ea as ft,h as k,ia as yt,j as N,l as ct,ma as gt,na as mt,p as W,q as B,t as dt,va as vt,w as K,x as d,y as Y,z as pt}from"/maintenance_supporter_cardfiles/card-chunks/chunk-H7CBNCH3.js";var V=5;function Ft(r,o){let t=[];for(let e=0;e<o;e++)t.push(H(r,e));return t}function Lt(r){if(!r||r.length===0)return null;let o=r.map(t=>P(t)).filter(t=>t!==null&&t>=0);return o.length===0?null:o.reduce((t,e)=>t+e,0)/o.length}function X(r){return(r.assignee_pool?.length??0)>=2&&!!r.rotation_strategy}function Z(r){return Array.isArray(r.upcoming_turns)?r.upcoming_turns:[]}function Mt(r,o){return X(r)?Z(r).find(t=>t.date===o)?.user_id??null:r.responsible_user_id??null}function Ct(r){let{windowStart:o,windowEnd:t,task:e,entryId:n,objectName:p}=r,i=r.limit??V,c=[],a=(l,v)=>({date:l,entry_id:n,task_id:e.id,task_name:e.name,object_name:p,status:v&&B(e.status)?"ok":e.status,days_until_due:v?null:e.days_until_due??null,projected:v,schedule_type:e.schedule_type,interval_days:e.interval_days??null,interval_unit:e.interval_unit??null,responsible_user_id:v?Mt(e,l):e.responsible_user_id??null,avg_cost:Lt(e.history),adaptive_enabled:!!e.adaptive_config?.enabled,prediction_confidence:e.threshold_prediction_confidence??null}),_=Math.max(1,Math.round(xt(e.interval_days,e.interval_unit))),h=l=>typeof l=="string"&&/^\d{4}-\d{2}-\d{2}$/.test(l),f=Array.isArray(e.upcoming_dates)?e.upcoming_dates.filter(h):[],y=X(e)?Z(e).slice(1).map(l=>l.date).filter(h):[],m=f.length?f[f.length-1]:"",g=y.length&&y[y.length-1]>=m?y:f,$=l=>{for(let v of g){if(c.length>=i)break;v>l&&v>=o&&v<=t&&c.push(a(v,!0))}};if(B(e.status)){if(c.push(a(o,!1)),g.length)return $(o),c;if(e.schedule_type==="time_based"&&e.interval_days&&e.interval_days>0){let l=H(o,_),v=1;for(;l<=t&&v<i;)c.push(a(l,!0)),v++,l=H(l,_)}return c}let j=e.next_due;if(typeof j!="string"||!j)return c;let b=j.slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(b))return c;if(b>=o&&b<=t)c.push(a(b,!1));else if(b>t)return c;if(g.length)return $(b),c;if(e.schedule_type==="time_based"&&e.interval_days&&e.interval_days>0){let l=H(b,_),v=c.length;for(;l<=t&&v<i;)l>=o&&(c.push(a(l,!0)),v++),l=H(l,_)}return c}function Dt(r,o,t,e=null){let n=Ft(o,t),p=n[0],i=n[n.length-1],c=[];for(let _ of r){let h=_.object?.name||"",f=_.entry_id,y=_.tasks||[];for(let m of y){let g=X(m);if(e&&!g&&!U(m,e)||m.enabled===!1)continue;if(!(e&&g)){c.push(...Ct({windowStart:p,windowEnd:i,task:m,entryId:f,objectName:h}));continue}let $=Ct({windowStart:p,windowEnd:i,task:m,entryId:f,objectName:h,limit:Math.max(V,Z(m).length)}),j=m.assignee_pool??[];c.push(...$.filter(b=>b.responsible_user_id?b.responsible_user_id===e:j.includes(e)).slice(0,V))}}let a=new Map;for(let _ of n)a.set(_,[]);for(let _ of c){let h=a.get(_.date);h&&h.push(_)}for(let[,_]of a)_.sort((h,f)=>{let y=W(h.status),m=W(f.status);if(y!==m)return y-m;if(h.projected!==f.projected)return h.projected?1:-1;let g=h.object_name.localeCompare(f.object_name);return g!==0?g:h.task_name.localeCompare(f.task_name)});return n.map(_=>({date:_,events:a.get(_)??[]}))}var Nt={completed:"ok",reset:"ok",skipped:"due_soon",missed:"overdue",triggered:"triggered",trigger_replaced:"triggered",trigger_removed:"ok",updated:"ok"};function F(r,o){return`${r}/${o}`}function Ht(r,o,t){let e=At(o,t)[0],n=[];for(let p of r)for(let i of p.tasks||[]){let c=i.history||[],a=i.history_count??c.length;if(a<=c.length)continue;let _=c.map(y=>G(y?.timestamp)).filter(y=>!!y),h=_.length?_.reduce((y,m)=>y<m?y:m):"";if(h&&h<e)continue;let f=F(p.entry_id,i.id);n.push({entryId:p.entry_id,taskId:i.id,key:f,sig:`${f}:${a}:${Ut(JSON.stringify(c))}`})}return n}function Ut(r){let o=2166136261;for(let t=0;t<r.length;t++)o^=r.charCodeAt(t),o=Math.imul(o,16777619);return(o>>>0).toString(36)}function At(r,o){let t=[];for(let e=o-1;e>=0;e--)t.push(H(r,-e));return t}function It(r,o,t,e=null,n={}){let p=At(o,t),i=p[0],c=p[p.length-1],a=new Map;for(let h of p)a.set(h,[]);for(let h of r){let f=h.object?.name||"",y=h.entry_id,m=h.tasks||[];for(let g of m){let $=(g.assignee_pool?.length??0)>=2,j=!e||U(g,e);if(!$&&!j)continue;let b=n[F(y,g.id)]??(g.history||[]);for(let l of b){if(typeof l?.timestamp!="string")continue;let v=$&&typeof l.completed_by=="string"&&l.completed_by?l.completed_by:null;if(e&&(v?v!==e:!j))continue;let s=G(l.timestamp);if(!s||s<i||s>c)continue;let S=a.get(s);if(!S)continue;let C=l.type??"completed";S.push({date:s,entry_id:y,task_id:g.id,task_name:g.name,object_name:f,status:Nt[C]??"ok",days_until_due:null,projected:!1,schedule_type:g.schedule_type,interval_days:g.interval_days??null,responsible_user_id:v??g.responsible_user_id??null,avg_cost:P(l),adaptive_enabled:!!g.adaptive_config?.enabled,prediction_confidence:null,history_timestamp:l.timestamp,history_type:C,history_cost:P(l),history_notes:typeof l.notes=="string"?l.notes:null,history_duration:typeof l.duration=="number"?l.duration:null})}}}let _={completed:0,reset:1,skipped:2,triggered:3,trigger_replaced:4,updated:5};for(let[,h]of a)h.sort((f,y)=>{let m=_[f.history_type??""]??99,g=_[y.history_type??""]??99;if(m!==g)return m-g;let $=f.object_name.localeCompare(y.object_name);return $!==0?$:f.task_name.localeCompare(y.task_name)});return p.map(h=>({date:h,events:a.get(h)??[]}))}var Tt=R`
  .cal-controls {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    padding: 12px 16px;
    border-bottom: 1px solid var(--divider-color);
    /* The card may be a 350 px column on a 1440 px screen: what follows
       goes by the card's width, not the window's. */
    container-type: inline-size;
  }
  .cal-window-chips {
    display: flex;
    gap: 4px;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
    border-radius: 999px;
    padding: 3px;
  }
  .cal-window-chip {
    padding: 6px 14px;
    border: none;
    background: transparent;
    color: var(--secondary-text-color);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    border-radius: 999px;
    transition: background 0.12s, color 0.12s;
  }
  .cal-window-chip:hover { color: var(--primary-text-color); }
  .cal-window-chip.active {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
  /* v2.2.0 — past-window chips: visually distinguished from forward chips
     so the user grasps the time-direction switch at a glance. Uses a
     muted secondary tone instead of the primary blue. v2.3.x: explicit
     "−N d" / "+N d" prefixes + dot separator so past vs forward groups
     read at a glance instead of being two pill rows that look identical
     except for a small arrow. (User feedback: *"das −30 und die + sind
     noch schlecht angeordnet"*.) */
  .cal-past-chips {
    /* margin-right replaced by explicit separator below */
  }
  .cal-past-chip.active {
    background: var(--secondary-text-color, #888);
  }
  /* A hairline between the past and the forward windows. It was a dot the
     size of a full stop, which read as a stray character, most of all
     alone at the end of the first line on a phone. */
  .cal-chip-separator {
    align-self: center;
    width: 1px;
    height: 18px;
    margin: 0 2px;
    background: var(--divider-color);
  }
  .cal-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-left: auto;
    min-width: 0;
  }
  .cal-filters .cal-user-filter { margin-left: 0; }
  /* The filters as the task list's Group by / Sort by chips (panel-styles
     .ms-chip), with Home Assistant's menu: they were the browser's own
     selects, the only controls on the tab that were not HA's. */
  .cal-filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    height: 32px;
    padding: 0 6px 0 12px;
    box-sizing: border-box;
    border: 1px solid var(--outline-color, var(--divider-color));
    border-radius: 10px;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
  }
  .cal-filter-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .cal-filter-chip ha-icon { --mdc-icon-size: 18px; flex: none; color: var(--secondary-text-color); }
  .cal-filter-chip:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .cal-filter-chip:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .cal-filter-chip.active {
    border-color: transparent;
    background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  }
  .cal-filter-chip.active ha-icon { color: var(--primary-color); }
  .cal-filter-menu { min-width: 0; max-width: 100%; }
  .cal-filter-menu ha-dropdown-item.selected { font-weight: 600; }
  @container (max-width: 560px) {
    .cal-chip-separator { display: none; }
    .cal-filters { margin-left: 0; width: 100%; }
  }
  .cal-user-filter {
    margin-left: auto;
    padding: 6px 10px;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
    color: var(--primary-text-color);
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-border-radius-md, 8px);
    font-size: 13px;
    cursor: pointer;
  }
  .cal-rolling { padding: 8px 16px 32px; container-type: inline-size; }
  .cal-day-row {
    display: flex;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid var(--divider-color);
  }
  .cal-day-pill {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
    border: 1px solid var(--divider-color);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .cal-day-pill.cal-today {
    background: var(--primary-color);
    border-color: var(--primary-color);
  }
  .cal-pill-weekday {
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: var(--secondary-text-color);
  }
  .cal-pill-day {
    font-size: 20px;
    font-weight: 700;
    color: var(--primary-text-color);
    line-height: 1.1;
  }
  .cal-day-pill.cal-today .cal-pill-weekday,
  .cal-day-pill.cal-today .cal-pill-day {
    color: var(--text-primary-color, #fff);
  }
  .cal-day-content { flex: 1; min-width: 0; }
  .cal-day-header {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 6px;
  }
  .cal-day-month { color: var(--secondary-text-color); font-size: 13px; }
  .cal-day-today-badge {
    color: var(--primary-color);
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .cal-empty {
    color: var(--secondary-text-color);
    font-size: 13px;
    font-style: italic;
    padding: 4px 0 4px;
  }
  .cal-event {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
    cursor: pointer;
    border-radius: 4px;
    transition: background 0.12s;
  }
  .cal-event:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .cal-event-projected { opacity: 0.55; }
  .cal-event-body { flex: 1; min-width: 0; }
  .cal-event-title {
    font-size: 14px;
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cal-event-recur {
    display: block;
    font-size: 11px;
    color: var(--secondary-text-color);
    margin-top: 2px;
  }
  .cal-event-icon {
    --mdc-icon-size: 18px;
    flex-shrink: 0;
  }
  .cal-source-time   { color: var(--secondary-text-color); }
  .cal-source-sensor { color: var(--primary-color); }
  .cal-event-prediction {
    display: inline-block;
    /* One line: wrapped inside its pill it read as two stacked labels. */
    max-width: 100%;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: top;
    font-size: 11px;
    margin-top: 2px;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
    border: 1px solid var(--divider-color);
  }
  .cal-conf-high   { color: var(--success-color, #4caf50); border-color: #4caf5044; }
  .cal-conf-medium { color: var(--warning-color, #f9a825); border-color: #f9a82544; }
  .cal-conf-low    { color: var(--error-color, #d32f2f); border-color: #d32f2f44; }
  .cal-event-cost {
    font-size: 12px;
    color: var(--secondary-text-color);
    flex-shrink: 0;
  }
  .cal-status-pill {
    flex-shrink: 0;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #fff;
  }
  /* The status as its icon: shown instead of the word on a narrow card. */
  .cal-state-icon { display: none; --mdc-icon-size: 16px; }
  /* Same tokens as .status-badge (status-constants.ts) — the calendar used
     to keep its own palette (triggered was even BLUE here) so identical
     statuses wore different colors per view, and none followed the theme. */
  .cal-status-overdue   { background: var(--error-color, #f44336); }
  .cal-status-triggered { background: var(--deep-orange-color, #ff5722); }
  .cal-status-due_soon  { background: var(--warning-color, #ff9800); color: #000; }
  /* Dark text — white on green is only 2.8:1 (below the 3:1 UI floor). */
  .cal-status-ok        { background: var(--success-color, #4caf50); color: #000; }

  /* A narrow card (a phone, a dashboard column): "Object · Task" on one
     line showed the object and cut the task, so four tasks of one
     dishwasher read as four identical rows. The task leads on its own line
     and may wrap; the object and the overdue days follow underneath. */
  @container (max-width: 560px) {
    .cal-event-title {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: 4px;
      overflow: visible;
      white-space: normal;
    }
    .cal-event-sep { display: none; }
    /* A line of its own, before the object it follows in the markup. */
    .cal-event-task { order: -1; flex: 1 1 100%; min-width: 0; overflow-wrap: anywhere; }
    .cal-event-object, .cal-event-due {
      font-size: 12px;
      color: var(--secondary-text-color);
      white-space: nowrap;
    }
    /* The overdue days stay whole: beside the object where both fit, on
       the next line where they do not. In the status' red, without the
       brackets that set them off on one line. */
    .cal-event-object { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    .cal-event-due { flex: none; color: var(--error-color, #f44336); }
    .cal-paren { display: none; }
    /* The status as a disc with its icon, like the task list's rows on a
       phone: the word took 76 px of a 286 px row and left the text 170. */
    .cal-status-pill { padding: 3px; border-radius: 50%; line-height: 0; }
    .cal-state-label { display: none; }
    .cal-state-icon { display: block; }
    /* The sensor icon in front already says "predicted". */
    .cal-pred-word { display: none; }
  }

  @media (max-width: 600px) {
    .cal-controls { padding: 10px 12px; }
    .cal-rolling { padding: 6px 12px 24px; }
    .cal-day-pill { width: 48px; height: 48px; }
    .cal-pill-day { font-size: 17px; }
    .cal-user-filter { margin-left: 0; width: 100%; }
  }
`;function Rt(){return kt("ha-dropdown")}var Wt=r=>r.filter(o=>!!o);function Ot(r,o,t={}){let e=Wt(o);return u`
    <ha-dropdown class=${t.cls??""} placement=${t.placement??"bottom-end"}
      @wa-select=${n=>{let p=n.detail?.item,i=e[Number(p?.value??p?.getAttribute("value"))];i&&i!=="divider"&&i.action()}}>
      ${r}
      ${e.map((n,p)=>n==="divider"?u`<wa-divider></wa-divider>`:u`<ha-dropdown-item value=${String(p)} class=${`${n.cls??""}${n.selected?" selected":""}`} variant=${n.danger?"danger":"default"}>
            ${n.icon?u`<ha-icon slot="icon" icon=${n.icon}></ha-icon>`:k}${n.label}
          </ha-dropdown-item>`)}
    </ha-dropdown>`}var w=class extends N{constructor(){super(...arguments);this._config={type:"custom:maintenance-supporter-calendar-card"};this._objects=[];this._stats=null;this._windowDays=30;this._pastDays=0;this._userFilter="";this._objectFilter="";this._configuredObjects=[];this._pastHistory={};this._pastHistorySig="";this._pastSeq=0;this._follow=new at(t=>{let e=rt(this._objects,t);e!==null&&(this._objects=e),t.objects&&this.hass&&this._loadIncomplete&&this._loadData()},()=>{this._loadData()});this._loadIncomplete=!1;this._statesGate=new et(this);this._onHistorySaved=t=>{let e=t.detail;!e?.entry_id||!e.task_id||!(F(e.entry_id,e.task_id)in this._pastHistory)||(this._pastHistorySig="",this._loadPastHistories())};this._person=null;this._personAskedFor="";this._clickSeq=0}static getConfigElement(){return document.createElement("maintenance-supporter-calendar-card-editor")}static getStubConfig(){return{type:"custom:maintenance-supporter-calendar-card",window_days:30,show_window_chips:!0,show_user_filter:!0}}setConfig(t){if(this._config={...t},this._windowDays=t.window_days&&[7,14,30,365].includes(t.window_days)?t.window_days:30,this._pastDays=t.past_days&&[30,90].includes(t.past_days)?t.past_days:0,this._userFilter=typeof t.user_filter=="string"?t.user_filter:"",typeof t.object_filter=="string")this._objectFilter=t.object_filter,this._configuredObjects=[];else if(Array.isArray(t.object_filter)){let e=t.object_filter.filter(n=>typeof n=="string"&&n!=="");this._objectFilter=e.length===1?e[0]:"",this._configuredObjects=e.length>1?e:[]}else this._objectFilter="",this._configuredObjects=[]}getCardSize(){return 6}get _lang(){return K(this.hass)}connectedCallback(){super.connectedCallback(),window.addEventListener("history-entry-saved",this._onHistorySaved)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("history-entry-saved",this._onHistorySaved),this._follow.stop()}shouldUpdate(t){return!this._statesGate.hold(t)}willUpdate(t){super.willUpdate(t),this._statesGate.release(t),t.has("objects")&&this.objects&&(this._objects=this.objects),t.has("stats")&&this.stats&&(this._stats=this.stats,J(this.stats.budget))}updated(t){super.updated(t),ht(this,t),this.hass&&this._pastDays>0&&(t.has("_objects")||t.has("_pastDays"))&&this._loadPastHistories(),t.has("hass")&&this.hass&&this.objects===void 0&&this.isConnected&&this._follow.sync(this.hass.connection);let e=this._configuredPerson;this.hass&&e&&e!==this._personAskedFor&&(this._personAskedFor=e,this._loadPersonName(e))}get _configuredPerson(){let t=this._config.user_filter;return typeof t=="string"&&t!=="current_user"?t:""}async _loadPersonName(t){try{let n=((await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/users/list"})).users||[]).find(p=>p.id===t)?.name;n&&t===this._configuredPerson&&(this._person={id:t,name:n})}catch{}}async _loadData(){try{let[t,e]=await Promise.all([lt(this.hass),st(this.hass,{first:!0})]);this._objects=ot(this.hass.connection)??t,this._stats=e,J(this._stats.budget),this._loadIncomplete=!1}catch{this._loadIncomplete=!0}}async _loadPastHistories(){let t=Ht(this._objects,q(),this._pastDays||30),e=t.map(i=>i.sig).join("|");if(e===this._pastHistorySig)return;this._pastHistorySig=e;let n=++this._pastSeq,p=await Promise.all(t.map(async i=>{try{let c=await $t(this.hass,i.entryId,i.taskId);return c?[i.key,c]:null}catch{return null}}));n===this._pastSeq&&(this._pastHistory=Object.fromEntries(p.filter(i=>i!==null)))}_onEventClick(t){let e=++this._clickSeq;if(t.history_timestamp&&ct.includes(String(t.history_type||"completed"))){this._openHistoryEntry(t,e);return}this._openTask(t)}_openTask(t){let e=new CustomEvent("maintenance-supporter-open-task",{detail:{entry_id:t.entry_id,task_id:t.task_id},bubbles:!0,composed:!0,cancelable:!0});this.dispatchEvent(e)&&(St(t.entry_id,t.task_id)||this.dispatchEvent(new CustomEvent("ll-custom",{detail:{type:"maintenance-supporter:open-task",entry_id:t.entry_id,task_id:t.task_id},bubbles:!0,composed:!0})))}async _openHistoryEntry(t,e){try{let n=await it(this.hass);if(!nt(this.hass?.user,n.access)){this._openTask(t);return}}catch{}try{let n=await jt(this.hass,t.entry_id,t.task_id,t.history_timestamp);if(e!==this._clickSeq||!n||Et(n))return}catch{}this.dispatchEvent(new CustomEvent("ll-custom",{detail:{type:"maintenance-supporter:edit-history",entry_id:t.entry_id,task_id:t.task_id,original_timestamp:t.history_timestamp},bubbles:!0,composed:!0}))}render(){if(!this.hass)return k;let t=this._lang,e=this._config.show_window_chips!==!1,n=this._config.show_user_filter!==!1,p=this._config.title,i=null;this._userFilter&&(i=this._userFilter==="current_user"?this.hass?.user?.id??null:this._userFilter);let c=s=>{let S=s.toLowerCase();return this._objects.find(D=>D.entry_id===s||D.object.name.toLowerCase()===S)?.entry_id??null},a=new Set(this._configuredObjects.map(c).filter(s=>s!==null)),_=a.size?this._objects.filter(s=>a.has(s.entry_id)):this._objects,h=this._config.show_object_filter!==!1&&_.length>1,f=this._objectFilter?c(this._objectFilter):null,y=f&&_.some(s=>s.entry_id===f)?_.filter(s=>s.entry_id===f):_,m=q(),g=this._pastDays>0,$=g?It(y,m,this._pastDays,i,this._pastHistory):Dt(y,m,this._windowDays,i),j=this._windowDays===365||g,b=j?$.filter(s=>s.events.length>0):$,l=s=>{let S=`cal-status-${s.status}`,C=s.projected?"cal-event-projected":"",D=s.status==="overdue"&&s.days_until_due!=null?ft(s.days_until_due,t):"",I=s.projected&&s.interval_days?u`<span class="cal-event-recur">${s.interval_unit&&s.interval_unit!=="days"?yt(s.interval_days,s.interval_unit,t):s.interval_days===1?d("cal_every_day",t):d("cal_every_n_days",t).replace("{n}",String(s.interval_days))}</span>`:k,T=s.schedule_type==="sensor_based",L=T?u`<ha-icon class="cal-event-icon cal-source-sensor"
                title="${d("cal_source_sensor",t)}" icon="mdi:trending-up"></ha-icon>`:u`<ha-icon class="cal-event-icon cal-source-time"
                title="${s.adaptive_enabled?d("cal_source_time_adaptive",t):d("cal_source_time",t)}"
                icon="${s.adaptive_enabled?"mdi:clock-time-four-outline":"mdi:clock-outline"}"></ha-icon>`,M=T&&s.prediction_confidence&&s.status!=="triggered"&&!s.projected?u`<span class="cal-event-prediction cal-conf-${s.prediction_confidence}"><span class="cal-pred-word">${d("cal_predicted",t)} · </span>${d(`cal_confidence_${s.prediction_confidence}`,t)}</span>`:k,zt=ut(this._stats?.budget),tt=s.history_type?d(s.history_type,t):d(s.status,t);return u`
        <div class="cal-event ${C}" role="button" tabindex="0" @keydown=${Q}
          @click=${()=>this._onEventClick(s)}>
          ${L}
          <span class="cal-status-pill ${S}" title=${tt}><ha-icon class="cal-state-icon"
            icon=${dt[s.history_type??s.status]??"mdi:circle-medium"}></ha-icon><span class="cal-state-label">${tt}</span></span>
          <div class="cal-event-body">
            <div class="cal-event-title"><span class="cal-event-object">${s.object_name}</span><span class="cal-event-sep"> · </span><span class="cal-event-task">${s.task_name}</span>${D?u`<span class="cal-event-due"><span class="cal-paren"> (</span>${D}<span class="cal-paren">)</span></span>`:k}</div>
            ${M}
            ${I}
          </div>
          ${s.avg_cost!=null&&s.avg_cost!==0?u`<span class="cal-event-cost">${_t(s.avg_cost,zt,t)}</span>`:k}
        </div>
      `},v=s=>{let[S,C,D]=s.date.split("-").map(Number),I=new Date(S,C-1,D),T=s.date===m,L=gt(I,t,"short"),M=mt(I,t,"long");return u`
        <div class="cal-day-row">
          <div class="cal-day-pill ${T?"cal-today":""}">
            <span class="cal-pill-weekday">${L}</span>
            <span class="cal-pill-day">${I.getDate()}</span>
          </div>
          <div class="cal-day-content">
            <div class="cal-day-header">
              <span class="cal-day-month">${M}</span>
              ${T?u`<span class="cal-day-today-badge">${d("today",t)}</span>`:k}
            </div>
            ${s.events.length===0?u`<div class="cal-empty">${d("cal_no_events",t)}</div>`:s.events.map(l)}
          </div>
        </div>
      `};return u`
      <ha-card .header=${p}>
        ${e||n||h?u`
              <div class="cal-controls">
                ${e?u`
                      <div class="cal-window-chips cal-past-chips" title="${d("cal_past_windows",t)}">
                        ${[30,90].map(s=>u`
                          <button class="cal-window-chip cal-past-chip ${this._pastDays===s?"active":""}"
                            @click=${()=>{this._pastDays=s}}>
                            −${Pt(s,t)}
                          </button>
                        `)}
                      </div>
                      <span class="cal-chip-separator" aria-hidden="true"></span>
                      <div class="cal-window-chips" title="${d("cal_forward_windows",t)}">
                        ${[7,14,30,365].map(s=>u`
                          <button class="cal-window-chip ${this._pastDays===0&&this._windowDays===s?"active":""}"
                            @click=${()=>{this._windowDays=s,this._pastDays=0}}>
                            +${Pt(s,t)}
                          </button>
                        `)}
                      </div>
                    `:k}
                ${n||h?u`<div class="cal-filters">
                      ${n?this._renderUserFilter(t):k}
                      ${h?this._renderObjectFilter(t,_,f):k}
                    </div>`:k}
              </div>
            `:k}
        <div class="cal-rolling">
          ${b.length===0&&j?u`<div class="cal-empty">${d("cal_no_events",t)}</div>`:b.map(v)}
        </div>
      </ha-card>
    `}_renderUserFilter(t){let e=[{value:"",label:d("all_users",t)},{value:"current_user",label:d("my_tasks",t)}],n=this._configuredPerson;return n&&e.push({value:n,label:this._person?.id===n?this._person.name:d("bulk_assign_one",t)}),this._renderFilter(e,this._userFilter,p=>{this._userFilter=p})}_renderObjectFilter(t,e,n){let p=[{value:"",label:d("all_objects",t)},...[...e].sort((i,c)=>i.object.name.localeCompare(c.object.name)).map(i=>({value:i.entry_id,label:i.object.name}))];return this._renderFilter(p,n??"",i=>{this._objectFilter=i})}_renderFilter(t,e,n){if(!Rt())return u`
        <select class="cal-user-filter" .value=${e}
          @change=${i=>n(i.target.value)}>
          ${t.map(i=>u`<option value=${i.value} ?selected=${i.value===e}>${i.label}</option>`)}
        </select>`;let p=t.find(i=>i.value===e)??t[0];return Ot(u`<button class="cal-filter-chip ${e?"active":""}" slot="trigger" type="button">
        <span>${p.label}</span><ha-icon icon="mdi:menu-down"></ha-icon></button>`,t.map(i=>({label:i.label,selected:i.value===e,action:()=>n(i.value)})),{cls:"cal-filter-menu"})}};w.styles=[vt,Tt,R`
      :host { display: block; }
      ha-card { padding: 0; overflow: hidden; }
    `],x([O({attribute:!1})],w.prototype,"hass",2),x([O({attribute:!1})],w.prototype,"objects",2),x([O({attribute:!1})],w.prototype,"stats",2),x([E()],w.prototype,"_config",2),x([E()],w.prototype,"_objects",2),x([E()],w.prototype,"_stats",2),x([E()],w.prototype,"_windowDays",2),x([E()],w.prototype,"_pastDays",2),x([E()],w.prototype,"_userFilter",2),x([E()],w.prototype,"_objectFilter",2),x([E()],w.prototype,"_pastHistory",2),x([E()],w.prototype,"_person",2);function Pt(r,o){return r===365?d("chart_range_1y",o):r===7||r===30||r===90?d(`chart_range_${r}d`,o):d("chart_range_7d",o).replace("7",String(r))}var Bt=[{value:7,key:"cal_editor_window_week"},{value:14,key:"cal_editor_window_fortnight"},{value:30,key:"cal_editor_window_month"},{value:365,key:"cal_editor_window_year"}],Kt=[{value:30,key:"cal_editor_window_past_30"},{value:90,key:"cal_editor_window_past_90"}],A=class extends N{constructor(){super(...arguments);this._config={type:"custom:maintenance-supporter-calendar-card"}}get _lang(){return K(this.hass)}setConfig(t){this._config={...t}}updated(){let t=this._lang;t&&!Y(t)&&pt(t).then(()=>{Y(t)&&this.requestUpdate()})}_valueChanged(t,e){let n={...this._config,[t]:e};t==="show_window_chips"&&e===!0&&delete n.show_window_chips,t==="show_user_filter"&&e===!0&&delete n.show_user_filter,t==="show_object_filter"&&e===!0&&delete n.show_object_filter,t==="title"&&(!e||typeof e=="string"&&e.trim()==="")&&delete n.title,t==="user_filter"&&e===""&&delete n.user_filter,this._emit(n)}_windowChanged(t){let e={...this._config};t.startsWith("past-")?(e.past_days=Number(t.slice(5)),delete e.window_days):(e.window_days=Number(t),delete e.past_days),this._emit(e)}_emit(t){this._config=t,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:t},bubbles:!0,composed:!0}))}_personName(t){return Object.values(this.hass?.states??{}).find(n=>n.entity_id?.startsWith("person.")&&n.attributes?.user_id===t)?.attributes.friendly_name}render(){let t=this._lang,e=this._config.past_days?`past-${this._config.past_days}`:`${this._config.window_days??30}`,n=this._config.show_window_chips!==!1,p=this._config.show_user_filter!==!1,i=this._config.user_filter??"",c=this._config.title??"";return u`
      <div class="editor">
        <div class="row">
          <label for="title">${d("card_title",t)}</label>
          <input
            id="title"
            type="text"
            .value=${c}
            @input=${a=>this._valueChanged("title",a.target.value)}
          />
        </div>
        <div class="row">
          <label for="window">${d("cal_editor_window",t)}</label>
          <select
            id="window"
            @change=${a=>this._windowChanged(a.target.value)}
          >
            ${Bt.map(a=>u`<option value="${a.value}" ?selected=${`${a.value}`===e}>${d(a.key,t)}</option>`)}
            ${Kt.map(a=>u`<option value="past-${a.value}" ?selected=${`past-${a.value}`===e}>${d(a.key,t)}</option>`)}
          </select>
        </div>
        ${z({cls:"row toggle",inputCls:"chips",checked:n,boxAfter:!0,onChange:a=>this._valueChanged("show_window_chips",a.target.checked)},u`<span>${d("cal_editor_show_chips",t)}</span>`)}
        <div class="hint">${d("cal_editor_chips_hint",t)}</div>
        ${z({cls:"row toggle",inputCls:"userf",checked:p,boxAfter:!0,onChange:a=>this._valueChanged("show_user_filter",a.target.checked)},u`<span>${d("cal_editor_show_user_filter",t)}</span>`)}
        <div class="row">
          <label for="userv">${d("cal_editor_default_user",t)}</label>
          <select
            id="userv"
            @change=${a=>this._valueChanged("user_filter",a.target.value)}
          >
            <option value="" ?selected=${i===""}>${d("all_users",t)}</option>
            <option value="current_user" ?selected=${i==="current_user"}>
              ${d("cal_editor_my_tasks",t)}
            </option>
            ${i&&i!=="current_user"?u`<option value=${i} selected>${this._personName(i)??d("bulk_assign_one",t)}</option>`:k}
          </select>
        </div>
        ${z({cls:"row toggle",inputCls:"objf",checked:this._config.show_object_filter!==!1,boxAfter:!0,onChange:a=>this._valueChanged("show_object_filter",a.target.checked)},u`<span>${d("cal_editor_show_object_filter",t)}</span>`)}
        <div class="hint">${d("cal_editor_object_hint",t)}</div>
      </div>
    `}};A.styles=R`
    :host { display: block; padding: 8px 0; }
    .editor { display: flex; flex-direction: column; gap: 12px; }
    .row { display: flex; flex-direction: column; gap: 4px; }
    .row.toggle {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      color: var(--primary-text-color);
      font-size: 14px;
      font-weight: 500;
    }
    label { font-weight: 500; color: var(--primary-text-color); font-size: 14px; }
    input[type="text"], select {
      padding: 8px;
      font-size: 14px;
      background: var(--card-background-color, white);
      color: var(--primary-text-color, black);
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: 4px;
    }
    .hint {
      margin-top: -4px;
      font-size: 12px;
      color: var(--secondary-text-color, #666);
    }
  `,x([O({attribute:!1})],A.prototype,"hass",2),x([E()],A.prototype,"_config",2);customElements.get("maintenance-supporter-calendar-card")||customElements.define("maintenance-supporter-calendar-card",w);customElements.get("maintenance-supporter-calendar-card-editor")||customElements.define("maintenance-supporter-calendar-card-editor",A);bt(["maintenance-supporter-calendar-card"],import.meta.url);wt({type:"maintenance-supporter-calendar-card",name:"Maintenance Supporter \u2014 Calendar",description:"Rolling calendar of maintenance tasks with 7/14/30/365 day windows, source icons, and prediction-confidence pills.",preview:!0});export{w as MaintenanceCalendarCard};
