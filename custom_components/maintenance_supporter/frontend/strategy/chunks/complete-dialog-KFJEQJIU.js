/*! maintenance_supporter frontend 2.129.1 */
import{a as N,b as z,d as oe,e as ae}from"./chunk-RW6TK4QG.js";import{b as se,c as F,d as ie}from"./chunk-6ZIZZAFX.js";import{a as ue,b as he,c as fe,e as be}from"./chunk-GCZ554XG.js";import{a as S}from"./chunk-VHGJMYAO.js";import{a as re}from"./chunk-NKKPUNOG.js";import{a as ne,b as le,h as de,i as ce}from"./chunk-F2ETUFTE.js";import{e as j}from"./chunk-KEY7L4PX.js";import{a as D}from"./chunk-MC2C4O2U.js";import{a as me,b as ge}from"./chunk-YE654PQV.js";import"./chunk-RETMU4M4.js";import"./chunk-H56VBRWU.js";import"./chunk-WMYDML64.js";import{a as _e}from"./chunk-LPGHYGVS.js";import"./chunk-MCX576WI.js";import{k as Z,l as k}from"./chunk-SQFKEU3W.js";import{b as pe}from"./chunk-GVC5PFC4.js";import"./chunk-UICS4B4R.js";import{a as E}from"./chunk-36B4357E.js";import{a as R}from"./chunk-MWG36EQV.js";import{a as J,b as C,d as M}from"./chunk-T3ZHRX2K.js";import"./chunk-4OBLI3NO.js";import{a as n,b as u,d as ee,e as te}from"./chunk-CLGLBL5D.js";import{D as G,P as K,R as W,T as X,a as q,d as a,g as c,i as Y,r as A,t as U,x as H,y as w}from"./chunk-ZFI4Y2IV.js";import{a as r,k as O,l as i,s as $,t as Q,u as I,w as V}from"./chunk-5VE4IMOI.js";function L(B,T){return typeof T=="number"&&T>0&&B?V(B,Math.floor(T)):""}var we=q`
  .expiry-chip {
    display: inline-flex; align-items: center; gap: 2px;
    margin-left: 6px; padding: 1px 6px; border-radius: 10px;
    font-size: 12px; font-weight: 400; line-height: 1.5; white-space: nowrap; vertical-align: middle;
    color: var(--secondary-text-color);
    background: var(--secondary-background-color, #f5f5f5);
  }
  .expiry-chip ha-icon { --mdc-icon-size: 13px; }
  .expiry-chip.soon { color: var(--warning-color, #ff9800); }
  .expiry-chip.expired { color: var(--error-color, #f44336); }
  .expiry-more { margin-left: 3px; opacity: 0.75; }
`;var v=Z,s=class extends Y{constructor(){super(...arguments);this.entryId="";this.taskId="";this.taskName="";this.lang="en";this.checklist=[];this.adaptiveEnabled=!1;this.taskType="";this.readingUnit="";this.readings=[];this.readingHistory=[];this.restockDefault=null;this.restockUnitCost=null;this.restockPackage="";this.restockPackageSize=null;this.restockUnit="";this.restockShelfLife=null;this.restockDated=!1;this._restockExpires="";this._restockExpiresShown=!1;this._restockExpiresAuto=!1;this.currencySymbol="";this.partsCostMode="purchase";this.parts=[];this.consumesParts=[];this.consumesInfo=[];this.requiredFields=[];this.phaseLabel="";this.requireTagScan=!1;this.viaTagScan=!1;this.askResult=!1;this.failedOutcome=null;this.lastPerformed=null;this._open=!1;this._notes="";this._cost="";this._duration="";this._loading=!1;this._error="";this._checklistState={};this._feedback="needed";this._result="";this._photos=new me(this,{entryId:()=>this.entryId,hass:()=>this.hass});this._readingValue="";this._readingValues={};this._restockQty="";this._completedAt="";this._usedParts={};this._usedQtyText={};this.checklistPrefill={};this.prefill=null;this.rotation=null;this._people=null;this._doneBy=null;this._keepTurn=null;this._userService=null;this._openFor="";this._saveHoldsPhotos=!1;this._saveUploads=null}open(e={}){let o=`${this.entryId}|${this.taskId}`;if(this._open&&this._openFor===o)return;this._saveHoldsPhotos?(this._saveUploads=this._photos.release(),this._saveHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._openFor=o,this._open=!0,this.viaTagScan=!!e.viaTagScan;let t=this.prefill;this._notes=t?.notes??"",this._cost=t?.cost!=null?String(t.cost):"",this._duration=t?.duration!=null?String(t.duration):"",this._error="",this._checklistState=Object.fromEntries(this.checklist.map((l,h)=>[String(h),!!this.checklistPrefill[l]]).filter(([,l])=>l)),this._feedback=t?.feedback??"needed",this._result="",this._photos.reset(),this._readingValue="",this._readingValues={},this._restockQty=this.restockDefault!==null?String(this.restockDefault):"",this._completedAt="",this._restockExpires=this.restockDated?L($(),this.restockShelfLife):"",this._restockExpiresAuto=this._restockExpires!=="",this._restockExpiresShown=this._restockExpires!=="",this._usedParts=Object.fromEntries(this.consumesParts.map(l=>[S(l),{...l}])),this._usedQtyText={},this._doneBy=null,this._keepTurn=null,this.rotation&&this._loadPeople(o)}async _loadPeople(e){if(!this.hass?.connection)return;this._userService?this._userService.updateHass(this.hass):this._userService=new fe(this.hass);let o=await this._userService.getUsers();!this._open||this._openFor!==e||!this.rotation||(this._people=o,o.length>0&&this._doneBy===null&&(this._doneBy=ae(this.rotation,this.hass.user?.id,o)))}_keepsTurn(){return!this.rotation||!this._doneBy?!1:N(this.rotation,this._doneBy,this._keepTurn,z(this.rotation,this._people))!==null}_renderDoneBy(e){let o=this.rotation;if(!o||this._people!==null&&this._people.length===0)return c;let t=this._people,l=t?oe(o,this.hass?.user?.id,t):o.assignee_pool??[],h=b=>ue(t?.find(f=>f.id===b)),p=o.responsible_user_id??null,_=!!this._doneBy&&N(o,this._doneBy,!0,z(o,t))!==null;return a`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${i("completed_by",e)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${l.map(b=>{let f=h(b),m=this._doneBy===b;return a`<button type="button" role="radio" aria-checked=${m?"true":"false"}
              class="done-by-chip ${m?"selected":""} ${f?"":"pending"}"
              ?disabled=${!f}
              @click=${()=>{this._doneBy=b,this._keepTurn=null}}>
              ${f?he(f):a`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${f?f.name:"\u2026"}</span>
              ${b===p?a`<span class="done-by-turn">${i("complete_turn_badge",e)}</span>`:c}
            </button>`})}
        </div>
        ${_&&p?R({cls:"keep-turn",checked:this._keepsTurn(),onChange:b=>{this._keepTurn=b.target.checked}},a`<span>${i("complete_keeps_turn",e).replace("{name}",h(p)?.name??"")}</span>`):c}
      </div>`}_rangeError(e,o){let t=this.lang;return i("settings_value_out_of_range",t).replace("{min}",A(e,t,{maximumFractionDigits:2})).replace("{max}",A(o,t,{maximumFractionDigits:2}))}_toggleCheck(e){let o=String(e);this._checklistState={...this._checklistState,[o]:!this._checklistState[o]}}_setFeedback(e){this._feedback=e}async _complete(){if(this._loading||this._photos.uploading||(this._error="",this._photos.clearError(),D(this.shadowRoot)))return;if(this._resultMissing){this._error=i("result_required",this.lang);return}let e={type:"maintenance_supporter/task/complete",entry_id:this.entryId,task_id:this.taskId},o=this._notes.trim();if(o&&(e.notes=o),this._cost){let d=parseFloat(this._cost);isNaN(d)||(e.cost=d)}let t=_e(this._duration);if(t!==null&&(e.duration=t),this.checklist.length>0&&(e.checklist_state=this._checklistState),this.adaptiveEnabled&&(e.feedback=this._feedback),this.askResult&&this._result&&(e.result=this._result),this._photos.photos.length>0&&(e.photo_doc_ids=this._photos.ids),this.viaTagScan&&(e.via_tag_scan=!0),this._completedAt){if(I(this._completedAt)>Date.now()){this._error=i("completed_at_future_error",this.lang);return}e.completed_at=this._completedAt.length===16?`${this._completedAt}:00`:this._completedAt}if(this.readings.length>0){let d={};for(let g of this.readings){let x=(this._readingValues[g.id]??"").trim();if(x==="")continue;let y=U(x,this.lang);if(y===null){this._error=i("err_invalid_value",this.lang).replace("{field}",()=>g.name);return}d[g.id]=y}Object.keys(d).length>0&&(e.reading_values=d)}else if(this._readingValue!==""){let d=parseFloat(this._readingValue);isNaN(d)||(e.reading_value=d)}if(this.restockDefault!==null&&this._restockQty.trim()!==""){let d=parseFloat(this._restockQty.replace(",","."));if(!Number.isFinite(d)||d<k[0]||d>k[1]){this._error=this._rangeError(...k);return}e.restock_quantity=d}if(this.restockDefault!==null&&this.restockDated)if(this._restockExpires){let d=this._completedAt?this._completedAt.slice(0,10):$();if(this._restockExpires<d){this._error=i("part_expires_too_early",this.lang);return}e.restock_expires=this._restockExpires}else this.restockShelfLife&&(e.restock_expires=null);if(this.parts.length>0){let d=[];for(let[g,x]of Object.entries(this._usedParts)){let y=this._usedQtyText[g],P=y===void 0?x.quantity:parseFloat(y.replace(",","."));if(!Number.isFinite(P)||P<v[0]||P>v[1]){this._error=this._rangeError(...v);return}d.push({...x,quantity:P})}e.used_parts=d.map(g=>g.entry_id?{part_id:g.part_id,quantity:g.quantity,entry_id:g.entry_id}:{part_id:g.part_id,quantity:g.quantity})}this.rotation&&this._doneBy&&(e.done_by=this._doneBy,N(this.rotation,this._doneBy,!0,z(this.rotation,this._people))!==null&&(e.keep_turn=this._keepsTurn()));let l={entryId:this.entryId,taskId:this.taskId,taskName:this.taskName},h=this.lang;this._saveHoldsPhotos=!0;let p=await X(this,e,{busy:d=>{this._loading=d},lang:h,fallbackKey:"save_error",onError:d=>{this._saveHoldsPhotos&&this._open?this._error=d:pe(this,d)}}),_=this._saveHoldsPhotos,b=this._saveUploads;if(this._saveHoldsPhotos=!1,this._saveUploads=null,p===void 0){_?this._open||this._photos.discardOrphans():b?.discard();return}let f=re(p,h);if(f){_?this._close():b?.discard(),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:f},bubbles:!0,composed:!0}));return}_&&(this._photos.markAttached(),this._open=!1);let m={...l,undo:p?.undo===!0};this.dispatchEvent(new CustomEvent("task-completed",{detail:m}))}_renderReadingField(e,o){let t=this._completedAt?I(this._completedAt):NaN,l=j(this.readingHistory,e.id,isNaN(t)?void 0:t),h=e.unit||this.readingUnit,p=(this._readingValues[e.id]??"").trim(),_=p===""?null:U(p,o),b=l!==void 0&&_!==null&&_<l.value,f=l!==void 0?A(l.value,o,{maximumFractionDigits:3}):"";return a`
      <label class="field reading-field">
        <span class="field-label">${e.name}${h?` (${h})`:""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${l!==void 0?i("reading_last",o).replace("{value}",f):""}
          .value=${this._readingValues[e.id]??""}
          @input=${m=>{this._readingValues={...this._readingValues,[e.id]:m.target.value}}} />
        ${b?a`<span class="reading-warn">${i("reading_below_last",o).replace("{value}",f)}</span>`:c}
      </label>`}updated(e){super.updated(e),e.has("_error")&&this._error&&this._error!==i("date_type_invalid",this.lang)&&te(this.shadowRoot)}get _missingRequired(){let e={notes:this._notes.trim()!=="",cost:this._cost.trim()!=="",duration:this._duration.trim()!=="",photo:this._photos.photos.length>0,user:!!this.hass?.user};return this.requiredFields.filter(o=>!e[o])}get _resultMissing(){return this.askResult&&!this._result}_renderResult(e){if(!this.askResult)return c;let o=!!this._completedAt&&!!this.lastPerformed&&this._completedAt.slice(0,10)<this.lastPerformed.slice(0,10);return a`
      <div class="feedback-section result-section">
        <span class="feedback-label" id="result-question">${i("result_question",e)}<span class="req-mark" aria-hidden="true">*</span></span>
        <div class="feedback-buttons" role="group" aria-labelledby="result-question">
          ${ne.map(t=>a`
            <button
              type="button"
              class="feedback-btn result-btn result-${t} ${this._result===t?"selected":""}"
              aria-pressed=${this._result===t?"true":"false"}
              @click=${()=>{this._result=t,this._error=""}}
            ><ha-icon .icon=${ce[t]}></ha-icon>${i(le[t],e)}</button>
          `)}
        </div>
        ${this.failedOutcome&&!o?a`<div class="result-note">${de(this.failedOutcome,e,this._completedAt?.slice(0,10))}</div>`:c}
      </div>
    `}_demands(e){return this.requiredFields.includes(e)}_req(e){return this._demands(e)?a`<span class="req-mark" aria-hidden="true">*</span>`:c}_restockAdds(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty.replace(",","."));return!Number.isFinite(e)||e<=0?null:Math.round(e*(this.restockPackageSize??1)*1e6)/1e6}_purchaseSuggestion(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty);return this.restockUnitCost==null||!Number.isFinite(e)||e<=0?null:F(this.restockUnitCost*e)}_partsValues(){let e={booked:null,info:null};if(this.restockDefault!==null||!this.parts.length)return e;for(let o of Object.values(this._usedParts)){let t=this.parts.find(p=>S({part_id:p.id,entry_id:p.entry_id})===S(o)),l=ie(t);if(l===null)continue;let h=se(t,this.partsCostMode)==="use"?"booked":"info";e[h]=(e[h]??0)+l*(o.quantity||1)}for(let o of["booked","info"])e[o]!==null&&(e[o]=F(e[o]));return e}_renderCostSuggestion(e){let o=this._purchaseSuggestion();if(this.restockDefault!==null){let p=this.partsCostMode==="use"?a`<div class="cost-note">${i("cost_purchase_use_hint",e)}</div>`:c;if(this._cost.trim()!==""||o==null||o<=0)return p;let _=H(o,this.currencySymbol,e);return a`<button
          type="button"
          class="cost-suggestion"
          @click=${()=>this._cost=String(F(o))}
        >${i("cost_from_parts",e).replace("{amount}",_)}</button>${p}`}let{booked:t,info:l}=this._partsValues(),h=(p,_)=>p!=null&&p>0?a`<div class="cost-note">${i(_,e).replace("{amount}",H(p,this.currencySymbol,e))}</div>`:c;return a`${h(t,"cost_parts_booked")}${h(l,"cost_parts_info")}`}_close(){this._open=!1,!this._saveHoldsPhotos&&this._photos.discardOrphans()}_pickCompletedAt(){this._setCompletedAt(`${Q()}:00`)}_setCompletedAt(e){this._completedAt=e,this._restockExpiresAuto&&(this._restockExpires=L(e?e.slice(0,10):$(),this.restockShelfLife))}render(){if(!this._open)return a``;let e=this.lang||O(this.hass),o=this._error||this._photos.errorText(e);return a`
      <ha-dialog open .headerTitle=${J(`${i("complete_title",e)}${this.taskName}`)} .accessibleLabel=${C(`${i("complete_title",e)}${this.taskName}`)} @closed=${this._close}>
        ${M(`${i("complete_title",e)}${this.taskName}`)}
        ${this.phaseLabel?a`<div class="phase-line">${i("phase_current",e)}: ${this.phaseLabel}</div>`:c}
        ${this.requireTagScan&&!this.viaTagScan?a`<div class="scan-required-note">${i("require_tag_scan_hint",e)}</div>`:c}
        <div class="content">
          ${o?ee("error",o):c}
          ${this._renderResult(e)}
          ${this.checklist.length>0?a`
            <div class="checklist-section">
              <label class="checklist-label">${i("checklist",e)}</label>
              ${this.checklist.map((t,l)=>a`
                ${R({cls:"checklist-item",checked:!!this._checklistState[String(l)],onChange:()=>this._toggleCheck(l)},a`<span>${t}</span>`)}
              `)}
            </div>
          `:c}
          ${this.readings.length>0?a`<div class="readings-block">
                <span class="field-label">${i("readings_section",e)}</span>
                ${this.readings.map(t=>this._renderReadingField(t,e))}
              </div>`:this.taskType==="reading"||this.readingUnit?a`
              <label class="field">
                <span class="field-label">${i("reading_value_label",e)}${this.readingUnit?` (${this.readingUnit})`:""}</span>
                <input type="number" step="any" class="field-input"
                  .value=${E(this._readingValue)}
                  @input=${t=>this._readingValue=t.target.value} />
              </label>`:c}
          ${this.parts.length?a`<div class="used-parts">
                <span class="field-label">${i("complete_parts_used",e)}</span>
                ${this.parts.map(t=>{let l=S({part_id:t.id,entry_id:t.entry_id}),h=this._usedParts[l],p=h!==void 0,_=t.entry_id?{part_id:t.id,quantity:1,entry_id:t.entry_id}:{part_id:t.id,quantity:1},b=p&&typeof t.stock=="number"&&h.quantity>t.stock;return a`<div class="used-part-row">
                    ${R({cls:"used-part-check",checked:p,onChange:f=>{let m={...this._usedParts};if(f.target.checked)m[l]=m[l]||_;else{delete m[l];let d={...this._usedQtyText};delete d[l],this._usedQtyText=d}this._usedParts=m}},a`<span
                        >${t.name}${t.owner_name?a`<span class="used-part-owner"> (${t.owner_name})</span>`:c}${t.stock!==null&&t.stock!==void 0?` (${w(t.stock,t.unit,e)})`:""}</span
                      >`)}
                    ${p?a`<input class="used-part-qty" type="number" min=${v[0]} max=${v[1]} step="0.01"
                          .value=${E(this._usedQtyText[l]??String(h.quantity))}
                          @input=${f=>{let m=f.target.value;this._usedQtyText={...this._usedQtyText,[l]:m};let d=parseFloat(m.replace(",","."));Number.isFinite(d)&&d>=v[0]&&(this._usedParts={...this._usedParts,[l]:{..._,quantity:d}})}} />`:c}
                  </div>${b?a`<div class="over-stock" role="status">${i("part_over_stock",e).replace("{qty}",w(t.stock,t.unit,e))}</div>`:c}`})}
              </div>`:this.consumesInfo.length?a`<div class="consumes-hint">
                  ${this.consumesInfo.map(t=>a`<div>${t}</div>`)}
                </div>`:c}
          ${this.restockDefault!==null?a`
              <label class="field">
                <span class="field-label">${i("restock_quantity_label",e)}${this.restockPackage?` (\xD7 ${this.restockPackage})`:""}</span>
                <input type="number" step="0.01" min=${k[0]} max=${k[1]} class="field-input"
                  .value=${E(this._restockQty)}
                  @input=${t=>this._restockQty=t.target.value} />
                ${this._restockAdds()!==null?a`<span class="restock-adds">${i("part_bought_adds",e).replace("{qty}",w(this._restockAdds(),this.restockUnit||void 0,e))}</span>`:c}
              </label>
              ${this.restockDated?this._restockExpiresShown?a`<div class="field restock-expires">
                    <span class="field-label">${i("part_expires",e)}</span>
                    <ms-date-field compact month-end kind="date" clearable .hass=${this.hass} .lang=${e} .value=${this._restockExpires}
                      @value-changed=${t=>{this._restockExpires=t.detail.value||"",this._restockExpiresAuto=!1}}></ms-date-field>
                  </div>`:a`<button type="button" class="backdate-pick restock-expires-add" @click=${()=>this._restockExpiresShown=!0}>
                    <ha-icon icon="mdi:timer-sand"></ha-icon>${i("part_expires_add",e)}
                  </button>`:c}`:c}
          <!-- Native <input>s rather than <ha-textfield>: when this dialog
               is opened from a Lovelace card via dialog-mount, ha-textfield
               isn't yet registered (HA loads it lazily when its own panels
               need it) so the elements render with zero height and the user
               only sees the title + Cancel/Complete buttons — the original
               bug report. Native inputs always render. -->
          <label class="field">
            <span class="field-label">${this._demands("notes")?i("notes_label",e):i("notes_optional",e)}${this._req("notes")}</span>
            <!-- Several lines (#202): what was done, one line each. The
                 history draws Markdown (D#320) and the printouts keep the
                 lines; no hint here, the dialog is short on purpose. -->
            <textarea class="field-input notes-input" rows="3"
              .value=${this._notes}
              @input=${t=>this._notes=t.target.value}></textarea>
          </label>
          <div class="field">
            <span class="field-label">${this._demands("cost")?i("cost",e):i("cost_optional",e)}${this._req("cost")}</span>
            <ms-cost-input .lang=${e} .value=${this._cost}
              @value-changed=${t=>this._cost=t.detail.value}></ms-cost-input>
            ${this._renderCostSuggestion(e)}
          </div>
          <label class="field">
            <span class="field-label">${this._demands("duration")?i("quick_complete_defaults_duration",e):i("duration_minutes",e)}${this._req("duration")}</span>
            <input type="number" step="1" min="0" inputmode="numeric" class="field-input"
              .value=${E(this._duration)}
              @input=${t=>this._duration=t.target.value} />
          </label>
          <div class="field">
            <span class="field-label">${i("completed_at_optional",e)}</span>
            ${this._completedAt?a`<ms-date-field
                  kind="datetime"
                  clearable
                  .hass=${this.hass}
                  .lang=${e}
                  .value=${this._completedAt}
                  .helper=${G(e)}
                  @value-changed=${t=>this._setCompletedAt(t.detail.value)}
                ></ms-date-field>`:a`<button type="button" class="backdate-pick" @click=${this._pickCompletedAt}>
                  <ha-icon icon="mdi:calendar-clock"></ha-icon>${i("completed_at_pick",e)}
                </button>`}
          </div>
          <div class="field">
            <span class="field-label">${this._demands("photo")?i("completion_photos",e):i("completion_photos_optional",e)}${this._req("photo")}</span>
            ${this._photos.photos.length>0?a`<div class="photo-strip">
                  ${this._photos.photos.map(t=>a`
                    <div class="photo-preview">
                      <img src=${t.preview} alt="" />
                      <button type="button" class="photo-remove" @click=${()=>this._photos.remove(t.id)}
                        title="${i("remove",e)}">✕</button>
                    </div>`)}
                </div>`:c}
            ${this._photos.full?a`<div class="photo-limit">${i("photos_limit",e).replace("{max}",String(this._photos.max))}</div>`:a`<ms-photo-picker .lang=${e} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                  @files-picked=${t=>this._photos.addFiles(t.detail.files)}
                ></ms-photo-picker>`}
          </div>
          ${this._renderDoneBy(e)}
          ${this.adaptiveEnabled?a`
            <div class="feedback-section">
              <label class="feedback-label">${i("was_maintenance_needed",e)}</label>
              <div class="feedback-buttons">
                <button
                  class="feedback-btn ${this._feedback==="needed"?"selected":""}"
                  @click=${()=>this._setFeedback("needed")}
                >${i("feedback_needed",e)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_needed"?"selected":""}"
                  @click=${()=>this._setFeedback("not_needed")}
                >${i("feedback_not_needed",e)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_sure"?"selected":""}"
                  @click=${()=>this._setFeedback("not_sure")}
                >${i("feedback_not_sure",e)}</button>
              </div>
            </div>
          `:c}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${i("cancel",e)}
          </ha-button>
          <ha-button
            appearance="accent"
            variant="success"
            @click=${this._complete}
            .disabled=${this._loading||this._photos.uploading||this._missingRequired.length>0||this._resultMissing}
            title=${this._photos.uploading?i("uploading",e):this._missingRequired.length?this._missingRequired.map(t=>i("err_required",e).replace("{field}",i(be[t]??t,e))).join(" \xB7 "):this._resultMissing?i("result_required",e):""}
          >
            ${this._loading?i("completing",e):i("complete",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};s.styles=[K,ge,W,q`
    .req-mark {
      color: var(--error-color, #f44336);
      margin-left: 2px;
      font-weight: 600;
    }
    .notes-input { resize: vertical; line-height: 1.4; }
    /* #104: one-click cost suggestion from parts — quiet link-style chip. */
    .cost-note {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: 4px;
      line-height: 1.4;
    }
    .cost-suggestion {
      align-self: flex-start;
      margin-top: 4px;
      padding: 0;
      border: none;
      background: none;
      color: var(--primary-color);
      font-size: 12.5px;
      cursor: pointer;
      text-decoration: underline dotted;
      text-underline-offset: 2px;
    }
    .scan-required-note {
      margin: -4px 0 12px;
      padding: 8px 10px;
      border-radius: var(--ha-border-radius-md, 8px);
      background: rgba(255, 152, 0, 0.12);
      color: var(--primary-text-color);
      font-size: 13px;
    }
    .phase-line {
      margin-top: -8px;
      padding-bottom: 12px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 16px;
      /* Never wider than a 320 px phone leaves beside the dialog's own
         24 px on each side: the fixed floor cut the fields off there. */
      min-width: min(300px, calc(100vw - 48px));
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 16px;
    }
    .consumes-hint {
      font-size: 13px;
      color: var(--secondary-text-color);
      border-left: 3px solid var(--primary-color);
      padding: 4px 8px;
      margin: 4px 0 8px;
    }
    /* #99: editable per-completion parts selection */
    .used-parts { margin: 4px 0 8px; display: flex; flex-direction: column; gap: 4px; }
    .used-part-row { display: flex; align-items: center; gap: 8px; }
    /* More than the stock holds may be right (a part nobody booked in): said,
       not refused. Under the amount, at its right edge. */
    .over-stock { font-size: 12px; line-height: 1.4; text-align: end; color: color-mix(in srgb, var(--warning-color, #ff9800) 55%, var(--primary-text-color, #212121)); }
    /* #216 consistency pass: the checklist rows' look (14 px, 18 px box). */
    .used-part-check {
      display: flex; align-items: center; gap: 8px; flex: 1;
      font-size: 14px; cursor: pointer;
    }
    .used-part-check input { width: 18px; height: 18px; cursor: pointer; }
    /* #111: whose stock this row draws on. Muted but never omitted — an
       unlabelled foreign pool is indistinguishable from an own part. */
    .used-part-owner { color: var(--secondary-text-color); }
    .used-part-qty {
      width: 76px; padding: 6px 8px; border-radius: var(--ha-border-radius-md, 8px); font: inherit; font-size: 14px;
      border: 1px solid var(--divider-color);
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      color: var(--primary-text-color);
    }
    .error {
      color: var(--error-color, #f44336);
      font-size: 13px;
    }
    /* .field/.field-label/.field-input come from nativeFieldStyles */
    /* the buy task's fields: what the amount adds, and the date on the
       package filled like the fields around it */
    .restock-adds {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .restock-expires ms-date-field {
      --ms-field-bg: var(--secondary-background-color, rgba(0, 0, 0, 0.06));
      --ms-field-height: 34px;
      max-width: 240px;
    }
    /* #161 phase 2: the per-slot reading fields */
    .readings-block { display: flex; flex-direction: column; gap: 8px; }
    .readings-block > .field-label { margin-bottom: -4px; }
    .reading-warn {
      font-size: 12px;
      color: var(--warning-color, #ff9800);
    }
    /* .photo-pick / .photo-pickers / .photo-android-hint come from photoPickerStyles */
    /* #163: the backdate moment starts EMPTY (= now); the button seeds the
       HA date+time picker with the current minute instead of the picker's
       own 00:00 default, so a backdated completion never lands at midnight
       by accident. */
    .backdate-pick {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px dashed var(--divider-color);
      border-radius: 8px;
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 13px;
      color: var(--secondary-text-color);
      width: fit-content;
      --mdc-icon-size: 18px;
    }
    .backdate-pick:hover { border-color: var(--primary-color); }
    /* #161: several photos per completion — tiles wrap into a strip,
       the two pickers (camera / gallery) sit underneath while there is
       room left under the cap. */
    .photo-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 8px 0; /* room for the remove badges above the tiles */
    }
    .photo-limit {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .photo-preview {
      position: relative;
      width: fit-content;
    }
    /* Uniform tiles: a tiny or portrait shot must not collapse the strip. */
    .photo-preview img {
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: 8px;
      display: block;
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
    }
    .photo-remove {
      position: absolute;
      top: -8px;
      right: -8px;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: none;
      background: var(--error-color, #db4437);
      color: #fff;
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
    }
    .checklist-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--divider-color);
      margin-bottom: 4px;
    }
    /* The field label of every dialog (12 px, 500, secondary). */
    .checklist-label {
      font-weight: 500;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .checklist-item {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding: 4px 0;
      font-size: 14px;
    }
    .checklist-item input[type="checkbox"] {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .feedback-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--divider-color);
    }
    /* #293: who did it, on a rotation */
    .done-by {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--divider-color);
    }
    .done-by-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .done-by-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 4px 12px 4px 6px;
      border: 1px solid var(--divider-color);
      border-radius: 18px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .done-by-chip:hover:not(.selected):not(:disabled) {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .done-by-chip.selected {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color);
    }
    .done-by-chip:disabled {
      cursor: default;
      opacity: 0.6;
    }
    .done-by-chip .person-avatar {
      width: 24px;
      height: 24px;
      font-size: 11px;
    }
    .done-by-chip .pending-avatar {
      background: var(--divider-color);
    }
    .done-by-name {
      max-width: 14ch;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .done-by-turn {
      font-size: 11px;
      opacity: 0.75;
      padding-left: 2px;
    }
    .done-by-turn::before {
      content: "\u00b7 ";
    }
    .keep-turn {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      font-size: 14px;
    }
    .keep-turn input[type="checkbox"] {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .feedback-label {
      font-weight: 500;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .feedback-buttons {
      display: flex;
      gap: 8px;
    }
    .feedback-btn {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 13px;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s;
    }
    .feedback-btn:hover {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .feedback-btn.selected {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border-color: var(--primary-color);
    }
    /* D#321: passed or failed, the first thing the dialog asks. */
    .result-section {
      border-top: none;
      padding-top: 0;
    }
    .result-section .feedback-label {
      font-size: 14px;
      color: var(--primary-text-color);
    }
    .result-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 44px;
      font-size: 14px;
      font-weight: 500;
    }
    .result-btn ha-icon { --mdc-icon-size: 20px; }
    .result-btn.result-passed ha-icon { color: var(--success-color, #4caf50); }
    .result-btn.result-failed ha-icon { color: var(--error-color, #f44336); }
    .result-btn.selected.result-passed {
      background: var(--success-color, #4caf50);
      border-color: var(--success-color, #4caf50);
    }
    .result-btn.selected.result-failed {
      background: var(--error-color, #f44336);
      border-color: var(--error-color, #f44336);
    }
    .result-btn.selected ha-icon { color: inherit; }
    .result-note {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
  `],r([n({attribute:!1})],s.prototype,"hass",2),r([n()],s.prototype,"entryId",2),r([n()],s.prototype,"taskId",2),r([n()],s.prototype,"taskName",2),r([n()],s.prototype,"lang",2),r([n({type:Array})],s.prototype,"checklist",2),r([n({type:Boolean})],s.prototype,"adaptiveEnabled",2),r([n()],s.prototype,"taskType",2),r([n()],s.prototype,"readingUnit",2),r([n({attribute:!1})],s.prototype,"readings",2),r([n({attribute:!1})],s.prototype,"readingHistory",2),r([n({attribute:!1})],s.prototype,"restockDefault",2),r([n({attribute:!1})],s.prototype,"restockUnitCost",2),r([n({attribute:!1})],s.prototype,"restockPackage",2),r([n({attribute:!1})],s.prototype,"restockPackageSize",2),r([n({attribute:!1})],s.prototype,"restockUnit",2),r([n({attribute:!1})],s.prototype,"restockShelfLife",2),r([n({type:Boolean})],s.prototype,"restockDated",2),r([u()],s.prototype,"_restockExpires",2),r([u()],s.prototype,"_restockExpiresShown",2),r([n()],s.prototype,"currencySymbol",2),r([n({attribute:!1})],s.prototype,"partsCostMode",2),r([n({attribute:!1})],s.prototype,"parts",2),r([n({attribute:!1})],s.prototype,"consumesParts",2),r([n({type:Array})],s.prototype,"consumesInfo",2),r([n({type:Array})],s.prototype,"requiredFields",2),r([n()],s.prototype,"phaseLabel",2),r([n({type:Boolean})],s.prototype,"requireTagScan",2),r([n({type:Boolean})],s.prototype,"viaTagScan",2),r([n({type:Boolean})],s.prototype,"askResult",2),r([n({attribute:!1})],s.prototype,"failedOutcome",2),r([n({attribute:!1})],s.prototype,"lastPerformed",2),r([u()],s.prototype,"_open",2),r([u()],s.prototype,"_notes",2),r([u()],s.prototype,"_cost",2),r([u()],s.prototype,"_duration",2),r([u()],s.prototype,"_loading",2),r([u()],s.prototype,"_error",2),r([u()],s.prototype,"_checklistState",2),r([u()],s.prototype,"_feedback",2),r([u()],s.prototype,"_result",2),r([u()],s.prototype,"_readingValue",2),r([u()],s.prototype,"_readingValues",2),r([u()],s.prototype,"_restockQty",2),r([u()],s.prototype,"_completedAt",2),r([u()],s.prototype,"_usedParts",2),r([u()],s.prototype,"_usedQtyText",2),r([n({attribute:!1})],s.prototype,"checklistPrefill",2),r([n({attribute:!1})],s.prototype,"prefill",2),r([n({attribute:!1})],s.prototype,"rotation",2),r([u()],s.prototype,"_people",2),r([u()],s.prototype,"_doneBy",2),r([u()],s.prototype,"_keepTurn",2);customElements.get("maintenance-complete-dialog")||customElements.define("maintenance-complete-dialog",s);export{s as MaintenanceCompleteDialog};
