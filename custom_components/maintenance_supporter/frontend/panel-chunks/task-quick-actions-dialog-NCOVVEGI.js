/*! maintenance_supporter frontend 2.129.1 */
import{A as nt,D as ot,E as pt,G as ct,H as ht,I as _t,J as ut,b as k,e as T,f as M,g as G,h as B,i as V,v as at,x as rt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-TOXAWNZ6.js";import{a as b,b as X,c as Y,u as lt,v as dt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PJHXS7H4.js";import{d as g,e as A}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-XYFMT5WK.js";import{a as st,b as u,j as it}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2IRGXFPA.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2R63UN2Y.js";import{d as et}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-LRKQSHKT.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IVF2DYR2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-3IHVCBTN.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-KGE3QC2M.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-JQVEVQOB.js";import{f as Q,g as tt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2JCKBFA3.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-RPVKXQXW.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-URFBUSVW.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IDN36C4I.js";import{f as Z}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5IP3CKYN.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-44FNHL2U.js";import{a as U}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZJ7FJ27K.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-HNKDAZQO.js";import{a as D}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BKWVZXCN.js";import{a as W,b as H,c as N,d as L}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2XKT7ISC.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2IMHOXC6.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ODJA7R2J.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-RMW2VLHX.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ITLPCOVU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-DQVCBQV2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EQW45YNK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-UPHOQGOJ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-YJN4R5S3.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-XA75JWIQ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LMHWCN53.js";import{a as _,c as K}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PRTPHMDN.js";import{c as J}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UZ6XGJRB.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BS5HJAJU.js";import{a as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-JINXPYUK.js";import{a as y}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OTV2FBED.js";import{a as v}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PZJLUZUF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BNBDRNMF.js";import{b as P,c as p}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-X6IPDB6Z.js";import{B as C,Ea as F,H as z,O as I,Q as R,a as d,aa as E,b as $,e as a,ga as m,h as n,k as w,na as O,oa as q,p as S,q as s,xa as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IWUBSTD3.js";var l=class extends w{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._taskId=null;this._task=null;this._objectName="";this._buyPart=null;this._taskRef=null;this._busy=!1;this._error="";this._showSkip=!1;this._showReset=!1;this._showPostpone=!1;this._showDetails=!1;this._showAdaptive=!1;this._skipReason="";this._resetDate="";this._postponeDate="";this._features={adaptive:!1,seasonal:!1,environmental:!1,budget:!1,groups:!1,checklists:!1,schedule_time:!1,completion_actions:!1,places:!1};this._toast="";this._toastTimer=new j;this._access=st;this._currencySymbol="";this._partsCostMode="purchase";this._session=0;this._loadSeq=0}get _lang(){return S(this.hass)}async openFor(t,e){this._session++,(t!==this._entryId||e!==this._taskId)&&(this._task=null),this._entryId=t,this._taskId=e,this._error="",this._busy=!1,this._showSkip=!1,this._showReset=!1,this._showPostpone=!1,this._showAdaptive=!1,this._skipReason="",this._postponeDate="",this._resetDate=z(),this._open=!0,await Promise.all([this._loadTask(),this._loadFeatures()])}async _loadFeatures(){let t=await it(this.hass);this._features={...this._features,...t.features},this._access=t.access,this._currencySymbol=I(t.budget??void 0),R(t.budget??void 0),this._partsCostMode=t.partsCostMode}_target(){return this._entryId&&this._taskId?{entry_id:this._entryId,task_id:this._taskId,session:this._session}:null}_isOpenFor(t){return t.session===this._session}close(){this._session++,this._loadSeq++,this._open=!1,this._task=null,this._error="",this._toastTimer.clear(),this._toast=""}_showToast(t,e){this._toast=t,this._toastTimer.schedule(()=>{this._toast=""},e)}async _loadTask(){let t=this._entryId,e=this._taskId;if(!t||!e)return;let i=++this._loadSeq,o="",r=await v(this,{type:"maintenance_supporter/object",entry_id:t},{onError:h=>{o=h}});if(i!==this._loadSeq)return;if(r===void 0){this._error=o;return}this._objectName=r?.object?.name||"";let c=(r?.tasks||[]).find(h=>h.id===e);this._task=c??null,this._buyPart=r?M([r],t,c):null,this._taskRef=k(r?.object,c),c||(this._error=s("ws_err_not_found",this._lang))}_runWs(t,e){return this._isOpenFor(t)&&(this._error=""),v(this,{...e,entry_id:t.entry_id,task_id:t.task_id},{busy:i=>{this._isOpenFor(t)&&(this._busy=i)},onError:i=>{this._isOpenFor(t)&&(this._error=i)}})}async _fire(t,e,i){if(!t)return;let o=await this._runWs(t,i);if(o!==void 0)return this._notifyChanged(e,t),this._isOpenFor(t)&&this.close(),o}async _onPartOrder(){let t=this._target(),e=this._buyPart;if(!t||!e||this._busy)return;let i=t.entry_id;this._error="",(e.on_order?await V(this.hass,i,e,{lang:this._lang,busy:r=>{this._isOpenFor(t)&&(this._busy=r)},onError:r=>{this._isOpenFor(t)&&(this._error=r)}}):await B(this.hass,i,e,this._lang))&&(this._notifyChanged(e.on_order?"order_cancel":"order",t),this._isOpenFor(t)&&await this._loadTask())}_notifyChanged(t,e){this.dispatchEvent(new CustomEvent("task-action-fired",{detail:{entry_id:e.entry_id,task_id:e.task_id,action:t},bubbles:!0,composed:!0}))}async _onComplete(t=!1){if(!this._entryId||!this._taskId||!this._task)return;if(!t&&_(this._task)){await this._onQuickComplete();return}let e=this._entryId,i=this._taskId,o=this._task,r=this._loadSeq;this._busy=!0;try{let{openCompleteDialog:c}=await import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js"),h=[];try{h=(await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects",compact:!0})).objects||[]}catch{}if(r!==this._loadSeq)return;c(A({entryId:e,taskId:i,taskName:o.name,task:o,objects:h,lang:this._lang,features:this._features,currencySymbol:this._currencySymbol,partsCostMode:this._partsCostMode}))&&(this._notifyChanged("complete",{entry_id:e,task_id:i,session:this._session}),this.close())}finally{(r===this._loadSeq||!this._open)&&(this._busy=!1)}}async _onQuickComplete(){let t=this._target(),e=t.entry_id,i=this._task;this._busy=!0;try{let o=await K(this.hass,e,i.id,this._lang);if(o.result==="dialog"){this._isOpenFor(t)&&await this._onComplete(!0);return}if(o.result==="failed"){this._isOpenFor(t)&&(this._error=o.message);return}if(o.result==="already"){this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:o.message},bubbles:!0,composed:!0})),this._isOpenFor(t)&&this.close();return}this._notifyChanged("complete",t),J(this,this.hass,{entryId:e,taskId:i.id,taskName:i.name},o.undo,this._lang,()=>{}),this._isOpenFor(t)&&this.close()}finally{this._isOpenFor(t)&&(this._busy=!1)}}async _onSkipConfirm(){await this._fire(this._target(),"skip",{type:"maintenance_supporter/task/skip",reason:this._skipReason.trim()||null})}_wrongDate(){return U(this.shadowRoot)?(this._error=s("date_type_invalid",this._lang),!0):!1}async _onResetConfirm(){this._wrongDate()||await this._fire(this._target(),"reset",{type:"maintenance_supporter/task/reset",date:this._resetDate||void 0})}async _onPostponeConfirm(){this._wrongDate()||!this._postponeDate||await this._fire(this._target(),"postpone",{type:"maintenance_supporter/task/postpone",until:this._postponeDate})}async _onSnooze(){let t=await this._fire(this._target(),"snooze",{type:"maintenance_supporter/task/snooze"});t!==void 0&&this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:rt(t,this._lang)},bubbles:!0,composed:!0}))}_onEdit(){let t=this._target();t&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openEditTaskDialog:e})=>{e(t.entry_id,t.task_id),this._isOpenFor(t)&&this.close()})}_onQr(){let t=this._target();if(!t||!this._task)return;let e={task_name:this._task.name,object_name:this._objectName};import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openQrDialog:i})=>{i({entry_id:t.entry_id,task_id:t.task_id,...e}),this._isOpenFor(t)&&this.close()})}async _onDelete(){let t=this._target(),e=t&&await T(D(this.hass),this._task,this._lang);e&&await this._fire(t,"delete",{type:"maintenance_supporter/task/delete",...e})}async _onArchive(){await this._fire(this._target(),"archive",{type:"maintenance_supporter/task/archive"})}async _onUnarchive(){await this._fire(this._target(),"unarchive",{type:"maintenance_supporter/task/unarchive"})}_onOpenInPanel(){if(!this._entryId||!this._taskId)return;let t=`/maintenance-supporter?entry_id=${encodeURIComponent(this._entryId)}&task_id=${encodeURIComponent(this._taskId)}`;history.pushState(null,"",t),window.dispatchEvent(new CustomEvent("location-changed")),this.close()}async _applySuggestion(){let t=this._target();if(!t||!this._task?.suggested_interval)return;if(await this._runWs(t,{type:"maintenance_supporter/task/apply_suggestion",interval:this._task.suggested_interval})!==void 0){if(this._notifyChanged("apply_suggestion",t),!this._isOpenFor(t))return;this._showToast(s("suggestion_applied",this._lang)),await this._loadTask()}}async _reanalyzeInterval(){let t=this._target();if(!t)return;let e=await this._runWs(t,{type:"maintenance_supporter/task/analyze_interval"});e===void 0||!this._isOpenFor(t)||(this._showToast(e?.recommended_interval?`${s("reanalyze_result",this._lang)}: ${O(e.recommended_interval,"days",this._lang)} (${e.data_points} ${s("data_points",this._lang)})`:s("reanalyze_insufficient_data",this._lang)),await this._loadTask())}_onEditHistoryEntry(t){if(!this._entryId||!this._taskId)return;let e=at(this._entryId,this._taskId,t,this._task);import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openHistoryEditDialog:i})=>i(e))}_renderRecommendation(t){if(!this._features.adaptive||!t.suggested_interval||t.suggested_interval===t.interval_days)return n;let e=this._lang;return a`
      <div class="recommendation-card">
        <h4>${s("suggested_interval",e)}</h4>
        ${ht(t.interval_days,t.suggested_interval,t.interval_confidence||"medium",e)}
        <div class="recommendation-actions">
          ${u(this.hass?.user,this._access)?a`<button class="btn primary qa-apply-suggestion"
                @click=${this._applySuggestion} ?disabled=${this._busy}>
                <ha-icon icon="mdi:check"></ha-icon>
                ${s("apply_suggestion",e)}
              </button>`:n}
          <button class="btn"
            @click=${this._reanalyzeInterval} ?disabled=${this._busy}>
            <ha-icon icon="mdi:refresh"></ha-icon>
            ${s("reanalyze",e)}
          </button>
        </div>
      </div>
    `}_renderAdaptive(t){let e=this._lang,i=this._features.adaptive&&t.suggested_interval&&t.suggested_interval!==t.interval_days,o=t.degradation_trend!=null&&t.degradation_trend!=="insufficient_data"||t.days_until_threshold!=null||t.environmental_factor!=null&&t.environmental_factor!==1,r=this._features.adaptive&&t.interval_analysis?.weibull_beta!=null&&t.interval_analysis?.weibull_eta!=null,c=this._features.seasonal&&t.seasonal_factor&&t.seasonal_factor!==1;return!i&&!o&&!r&&!c?a`<div class="adaptive-empty">
        ${s("adaptive_no_data",e)}
      </div>`:a`
      <div class="adaptive-stack">
        ${this._toast?a`<div class="toast">${this._toast}</div>`:n}
        ${i?this._renderRecommendation(t):n}
        ${o?ct(t,e,this._features):n}
        ${r?pt(t,e):n}
        ${c?a`
          ${_t(t,e,this._features)}
          ${t.seasonal_factors?.length===12||t.interval_analysis?.seasonal_factors?.length===12?ut(t,e):n}
        `:n}
      </div>
    `}_renderDetails(t){let e=this._lang,i=t.history||[],o=t.history_count??i.length,r=nt(i).slice(0,20);return a`
      <div class="details">
        <div class="stats-grid">
          <div class="stat">
            <span class="stat-label">${s("times_performed",e)}</span>
            <span class="stat-value">${t.times_performed??0}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("total_cost",e)}</span>
            <span class="stat-value">${E(t.total_cost??0,this._currencySymbol,e)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">${s("avg_duration",e)}</span>
            <span class="stat-value">${q(t.average_duration!=null?Math.round(t.average_duration):null,e)}</span>
          </div>
        </div>
        <div class="history-header">
          <strong>${s("history",e)}</strong>
          <span class="history-count">${o}</span>
        </div>
        ${i.length===0?a`<div class="history-empty">${s("history_empty",e)}</div>`:a`
              <div class="history-list">
                ${r.map(c=>ot(c,{lang:e,hass:this.hass,currencySymbol:this._currencySymbol,openEdit:u(this.hass?.user,this._access)?h=>this._onEditHistoryEntry(h):void 0,readingUnit:t.reading_unit,readingSlotDelta:(h,x)=>Z(i,h,x),taskRef:this._taskRef,triggerUnit:Q(this.hass,t)||null,stateRule:tt(t),task:t},{compact:!0}))}
                ${o>r.length?a`<div class="history-more">… +${o-r.length} ${s("older_entries",e)}</div>`:n}
              </div>
            `}
      </div>
    `}render(){if(!this._open)return n;let t=this._lang,e=this._task,i=u(this.hass?.user,this._access),o=!!e&&C(e);return N(()=>this.close(),a`
        ${e?a`
              <div class="header">
                <div class="title">
                  <span class="status-dot" style="background: ${lt(e)}"></span>
                  ${H()?n:a`<span class="task-name">${X(e.name,e.next_event_titles,b(e,t))}</span>`}
                  ${dt(e,t)}
                </div>
                <div class="object">
                  <button class="link-inline" @click=${()=>{this._entryId&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openObjectQuickActions:r})=>{r(this._entryId),this.close()})}}>${this._objectName}</button>
                </div>
                <div class="quick-info">
                  ${e.next_due?a`<span><strong>${s("next_due",t)}:</strong> ${m(e.next_due,t)}</span>`:n}
                  ${e.last_performed?a`<span><strong>${s("last_performed",t)}:</strong> ${m(e.last_performed,t)}</span>`:n}
                  ${e.schedule?.kind&&!["manual","one_time"].includes(e.schedule.kind)||e.interval_days!=null?a`<span><strong>${f(e,t).label}:</strong> ${f(e,t).value}</span>`:n}
                  ${g(e)?a`<span><strong>${s("phase_current",t)}:</strong> ${g(e)}</span>`:n}
                </div>
                ${e.notes?a`<div class="notes-body">${et(e.notes)}</div>`:n}
              </div>

              ${this._error?y("error",this._error):n}

              ${this._showSkip?a`
                    <div class="inline-form">
                      <ms-textfield label=${s("skip_reason",t)} .value=${this._skipReason}
                        @input=${r=>{this._skipReason=r.target.value}}></ms-textfield>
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
                        @value-changed=${r=>{this._resetDate=r.detail.value}}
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
                        @value-changed=${r=>{this._postponeDate=r.detail.value}}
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
                    ${o?n:a`<div class="actions primary-row">
                      <ha-button appearance="accent" variant="success" @click=${()=>this._onComplete()} .disabled=${this._busy}
                        title=${_(e)?s("qr_action_quick_complete",t):s("complete",t)}>
                        <ha-icon slot="start" icon="mdi:check"></ha-icon>
                        ${s("complete",t)}
                      </ha-button>
                      ${_(e)?a`<ha-button appearance="outlined" variant="success" class="qa-complete-details" @click=${()=>this._onComplete(!0)} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:text-box-edit-outline"></ha-icon>
                            ${s("complete_with_details",t)}
                          </ha-button>`:n}
                      ${e.allow_skip!==!1?a`
                            <ha-button appearance="outlined" variant="warning" @click=${()=>{this._showSkip=!0}} .disabled=${this._busy}>
                              <ha-icon slot="start" icon="mdi:skip-next"></ha-icon>
                              ${s("skip",t)}
                            </ha-button>
                          `:n}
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
                          </ha-button>`:n}
                      <ha-button size="small" appearance="outlined" variant="neutral" class="qa-qr" @click=${this._onQr} .disabled=${this._busy}>
                        <ha-icon slot="start" icon="mdi:qrcode"></ha-icon>
                        ${s("qr_code",t)}
                      </ha-button>
                      ${o?n:a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-postpone"
                            @click=${()=>{this._showPostpone=!0}} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:calendar-arrow-right"></ha-icon>
                            ${s("postpone",t)}…
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="neutral" class="qa-snooze" @click=${this._onSnooze} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:bell-sleep-outline"></ha-icon>
                            ${s("snooze",t)}
                          </ha-button>`}
                      ${i&&!o&&this._buyPart?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-part-order"
                            title=${this._buyPart.on_order?G(this._buyPart.on_order,t):s("part_order_hint",t)}
                            @click=${this._onPartOrder} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${this._buyPart.on_order?"mdi:close":"mdi:truck-delivery-outline"}"></ha-icon>
                            ${this._buyPart.on_order?s("part_order_cancel",t):s("part_order_btn",t)}
                          </ha-button>`:n}
                      ${i?a`<ha-button size="small" appearance="outlined" variant="neutral" class="qa-archive"
                            @click=${e.archived?this._onUnarchive:this._onArchive}
                            .disabled=${this._busy}>
                            <ha-icon slot="start" icon="${e.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                            ${e.archived?s("unarchive",t):s("archive",t)}
                          </ha-button>
                          <ha-button size="small" appearance="outlined" variant="danger" class="danger qa-delete" @click=${this._onDelete} .disabled=${this._busy}>
                            <ha-icon slot="start" icon="mdi:delete"></ha-icon>
                            ${s("delete",t)}
                          </ha-button>`:n}
                    </div>
                    <div class="details-toggle">
                      <button class="link" @click=${()=>{this._showDetails=!this._showDetails}}>
                        <ha-icon icon="${this._showDetails?"mdi:chevron-up":"mdi:chevron-down"}"></ha-icon>
                        ${this._showDetails?s("hide_details",t):s("show_details",t)}
                      </button>
                      ${this._features.adaptive||this._features.seasonal||this._features.environmental?a`<button class="link" @click=${()=>{this._showAdaptive=!this._showAdaptive}}>
                            <ha-icon icon="${this._showAdaptive?"mdi:chart-line":"mdi:chart-line-variant"}"></ha-icon>
                            ${this._showAdaptive?s("hide_stats",t):s("show_stats",t)}
                          </button>`:n}
                    </div>
                    ${this._showDetails?this._renderDetails(e):n}
                    ${this._showAdaptive?this._renderAdaptive(e):n}
                    <div class="footer">
                      <button class="link" @click=${this._onOpenInPanel}>
                        <ha-icon icon="mdi:open-in-new"></ha-icon>
                        ${s("open_in_panel",t)}
                      </button>
                    </div>
                  `}
            `:this._error?y("error",this._error):a`<div class="loading">${s("loading",t)}</div>`}
    `,{title:e?Y(e.name,e.next_event_titles,b(e,t)):void 0})}updated(t){t.has("_open")&&this._open&&L(this.shadowRoot)}};l.styles=[F,W,$`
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
  `],d([P({attribute:!1})],l.prototype,"hass",2),d([p()],l.prototype,"_open",2),d([p()],l.prototype,"_entryId",2),d([p()],l.prototype,"_taskId",2),d([p()],l.prototype,"_task",2),d([p()],l.prototype,"_objectName",2),d([p()],l.prototype,"_buyPart",2),d([p()],l.prototype,"_taskRef",2),d([p()],l.prototype,"_busy",2),d([p()],l.prototype,"_error",2),d([p()],l.prototype,"_showSkip",2),d([p()],l.prototype,"_showReset",2),d([p()],l.prototype,"_showPostpone",2),d([p()],l.prototype,"_showDetails",2),d([p()],l.prototype,"_showAdaptive",2),d([p()],l.prototype,"_skipReason",2),d([p()],l.prototype,"_resetDate",2),d([p()],l.prototype,"_postponeDate",2),d([p()],l.prototype,"_features",2),d([p()],l.prototype,"_toast",2),d([p()],l.prototype,"_access",2),d([p()],l.prototype,"_partsCostMode",2);customElements.get("maintenance-task-quick-actions-dialog")||customElements.define("maintenance-task-quick-actions-dialog",l);export{l as MaintenanceTaskQuickActionsDialog};
