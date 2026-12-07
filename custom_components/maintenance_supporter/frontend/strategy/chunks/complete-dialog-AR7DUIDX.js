/*! maintenance_supporter frontend 2.126.1 */
import{a as N,b as B,d as te,e as se}from"./chunk-OBHIEYKG.js";import{b as D,c as R,d as M}from"./chunk-MBTX65IS.js";import{a as ie,b as re,c as oe,e as ne}from"./chunk-J3MYYG7K.js";import{a as E}from"./chunk-H2I4XO6B.js";import{a as ee}from"./chunk-H5B5VDYH.js";import{e as O}from"./chunk-R6MSLM36.js";import{a as le,b as pe}from"./chunk-SBX3BSOM.js";import{b as de}from"./chunk-HA4OPBTT.js";import"./chunk-Y64QOY7K.js";import"./chunk-VMLWOJ47.js";import"./chunk-MA5WTKXM.js";import{a as ae}from"./chunk-WD2EA6XL.js";import{b as F}from"./chunk-3RLOKASX.js";import{k as X,l as k}from"./chunk-LCXQ6BUP.js";import"./chunk-PTUGJCYY.js";import{a as w}from"./chunk-6PLERNMW.js";import"./chunk-447JHZQP.js";import{a as l,b as u,c as C}from"./chunk-3AYTO5T5.js";import{K as G,M as K,O as W,S as Z,T as J,a as P,d as a,g as h,i as j,q,u as H,v as A,z as Y}from"./chunk-6JGTGZLC.js";import{a as r,k as Q,l as o,s as $,t as U,u as I,w as V}from"./chunk-SRQZ5APD.js";function L(z,S){return typeof S=="number"&&S>0&&z?V(z,Math.floor(S)):""}var be=P`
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
`;var x=X,i=class extends j{constructor(){super(...arguments);this.entryId="";this.taskId="";this.taskName="";this.lang="en";this.checklist=[];this.adaptiveEnabled=!1;this.taskType="";this.readingUnit="";this.readings=[];this.readingHistory=[];this.restockDefault=null;this.restockUnitCost=null;this.restockPackage="";this.restockPackageSize=null;this.restockUnit="";this.restockShelfLife=null;this.restockDated=!1;this._restockExpires="";this._restockExpiresShown=!1;this._restockExpiresAuto=!1;this.currencySymbol="";this.partsCostMode="purchase";this.parts=[];this.consumesParts=[];this.consumesInfo=[];this.requiredFields=[];this.phaseLabel="";this.requireTagScan=!1;this.viaTagScan=!1;this._open=!1;this._notes="";this._cost="";this._duration="";this._loading=!1;this._error="";this._checklistState={};this._feedback="needed";this._photos=new le(this,{entryId:()=>this.entryId,hass:()=>this.hass});this._readingValue="";this._readingValues={};this._restockQty="";this._completedAt="";this._usedParts={};this._usedQtyText={};this.checklistPrefill={};this.prefill=null;this.rotation=null;this._people=null;this._doneBy=null;this._keepTurn=null;this._userService=null;this._openFor="";this._saveHoldsPhotos=!1;this._saveUploads=null}open(e={}){let s=`${this.entryId}|${this.taskId}`;if(this._open&&this._openFor===s)return;this._saveHoldsPhotos?(this._saveUploads=this._photos.release(),this._saveHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._openFor=s,this._open=!0,this.viaTagScan=!!e.viaTagScan;let t=this.prefill;this._notes=t?.notes??"",this._cost=t?.cost!=null?String(t.cost):"",this._duration=t?.duration!=null?String(t.duration):"",this._error="",this._checklistState=Object.fromEntries(this.checklist.map((n,f)=>[String(f),!!this.checklistPrefill[n]]).filter(([,n])=>n)),this._feedback=t?.feedback??"needed",this._photos.reset(),this._readingValue="",this._readingValues={},this._restockQty=this.restockDefault!==null?String(this.restockDefault):"",this._completedAt="",this._restockExpires=this.restockDated?L($(),this.restockShelfLife):"",this._restockExpiresAuto=this._restockExpires!=="",this._restockExpiresShown=this._restockExpires!=="",this._usedParts=Object.fromEntries(this.consumesParts.map(n=>[E(n),{...n}])),this._usedQtyText={},this._doneBy=null,this._keepTurn=null,this.rotation&&this._loadPeople(s)}async _loadPeople(e){if(!this.hass?.connection)return;this._userService?this._userService.updateHass(this.hass):this._userService=new oe(this.hass);let s=await this._userService.getUsers();!this._open||this._openFor!==e||!this.rotation||(this._people=s,s.length>0&&this._doneBy===null&&(this._doneBy=se(this.rotation,this.hass.user?.id,s)))}_keepsTurn(){return!this.rotation||!this._doneBy?!1:N(this.rotation,this._doneBy,this._keepTurn,B(this.rotation,this._people))!==null}_renderDoneBy(e){let s=this.rotation;if(!s||this._people!==null&&this._people.length===0)return h;let t=this._people,n=t?te(s,this.hass?.user?.id,t):s.assignee_pool??[],f=_=>ie(t?.find(c=>c.id===_)),p=s.responsible_user_id??null,m=!!this._doneBy&&N(s,this._doneBy,!0,B(s,t))!==null;return a`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${o("completed_by",e)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${n.map(_=>{let c=f(_),b=this._doneBy===_;return a`<button type="button" role="radio" aria-checked=${b?"true":"false"}
              class="done-by-chip ${b?"selected":""} ${c?"":"pending"}"
              ?disabled=${!c}
              @click=${()=>{this._doneBy=_,this._keepTurn=null}}>
              ${c?re(c):a`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${c?c.name:"\u2026"}</span>
              ${_===p?a`<span class="done-by-turn">${o("complete_turn_badge",e)}</span>`:h}
            </button>`})}
        </div>
        ${m&&p?F({cls:"keep-turn",checked:this._keepsTurn(),onChange:_=>{this._keepTurn=_.target.checked}},a`<span>${o("complete_keeps_turn",e).replace("{name}",f(p)?.name??"")}</span>`):h}
      </div>`}_rangeError(e,s){let t=this.lang;return o("settings_value_out_of_range",t).replace("{min}",q(e,t,{maximumFractionDigits:2})).replace("{max}",q(s,t,{maximumFractionDigits:2}))}_toggleCheck(e){let s=String(e);this._checklistState={...this._checklistState,[s]:!this._checklistState[s]}}_setFeedback(e){this._feedback=e}async _complete(){if(this._loading||this._photos.uploading)return;this._error="",this._photos.clearError();let e=this.shadowRoot?.querySelector(".restock-expires ms-date-field");if(e?.invalid){e.focus();return}let s={type:"maintenance_supporter/task/complete",entry_id:this.entryId,task_id:this.taskId},t=this._notes.trim();if(t&&(s.notes=t),this._cost){let d=parseFloat(this._cost);isNaN(d)||(s.cost=d)}let n=ae(this._duration);if(n!==null&&(s.duration=n),this.checklist.length>0&&(s.checklist_state=this._checklistState),this.adaptiveEnabled&&(s.feedback=this._feedback),this._photos.photos.length>0&&(s.photo_doc_ids=this._photos.ids),this.viaTagScan&&(s.via_tag_scan=!0),this._completedAt){if(I(this._completedAt)>Date.now()){this._error=o("completed_at_future_error",this.lang);return}s.completed_at=this._completedAt.length===16?`${this._completedAt}:00`:this._completedAt}if(this.readings.length>0){let d={};for(let g of this.readings){let v=(this._readingValues[g.id]??"").trim();if(v==="")continue;let y=parseFloat(v.replace(",","."));isNaN(y)||(d[g.id]=y)}Object.keys(d).length>0&&(s.reading_values=d)}else if(this._readingValue!==""){let d=parseFloat(this._readingValue);isNaN(d)||(s.reading_value=d)}if(this.restockDefault!==null&&this._restockQty.trim()!==""){let d=parseFloat(this._restockQty.replace(",","."));if(!Number.isFinite(d)||d<k[0]||d>k[1]){this._error=this._rangeError(...k);return}s.restock_quantity=d}if(this.restockDefault!==null&&this.restockDated)if(this._restockExpires){let d=this._completedAt?this._completedAt.slice(0,10):$();if(this._restockExpires<d){this._error=o("part_expires_too_early",this.lang);return}s.restock_expires=this._restockExpires}else this.restockShelfLife&&(s.restock_expires=null);if(this.parts.length>0){let d=[];for(let[g,v]of Object.entries(this._usedParts)){let y=this._usedQtyText[g],T=y===void 0?v.quantity:parseFloat(y.replace(",","."));if(!Number.isFinite(T)||T<x[0]||T>x[1]){this._error=this._rangeError(...x);return}d.push({...v,quantity:T})}s.used_parts=d.map(g=>g.entry_id?{part_id:g.part_id,quantity:g.quantity,entry_id:g.entry_id}:{part_id:g.part_id,quantity:g.quantity})}this.rotation&&this._doneBy&&(s.done_by=this._doneBy,N(this.rotation,this._doneBy,!0,B(this.rotation,this._people))!==null&&(s.keep_turn=this._keepsTurn()));let f={entryId:this.entryId,taskId:this.taskId,taskName:this.taskName},p=this.lang;this._saveHoldsPhotos=!0;let m=await W(this,s,{busy:d=>{this._loading=d},lang:p,fallbackKey:"save_error",onError:d=>{this._saveHoldsPhotos&&this._open?this._error=d:de(this,d)}}),_=this._saveHoldsPhotos,c=this._saveUploads;if(this._saveHoldsPhotos=!1,this._saveUploads=null,m===void 0){_?this._open||this._photos.discardOrphans():c?.discard();return}let b=ee(m,p);if(b){_?this._close():c?.discard(),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:b},bubbles:!0,composed:!0}));return}_&&(this._photos.markAttached(),this._open=!1);let ce={...f,undo:m?.undo===!0};this.dispatchEvent(new CustomEvent("task-completed",{detail:ce}))}_renderReadingField(e,s){let t=this._completedAt?I(this._completedAt):NaN,n=O(this.readingHistory,e.id,isNaN(t)?void 0:t),f=e.unit||this.readingUnit,p=(this._readingValues[e.id]??"").trim(),m=p===""?NaN:parseFloat(p.replace(",",".")),_=n!==void 0&&!isNaN(m)&&m<n.value,c=n!==void 0?q(n.value,s,{maximumFractionDigits:3}):"";return a`
      <label class="field reading-field">
        <span class="field-label">${e.name}${f?` (${f})`:""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${n!==void 0?o("reading_last",s).replace("{value}",c):""}
          .value=${this._readingValues[e.id]??""}
          @input=${b=>{this._readingValues={...this._readingValues,[e.id]:b.target.value}}} />
        ${_?a`<span class="reading-warn">${o("reading_below_last",s).replace("{value}",c)}</span>`:h}
      </label>`}get _missingRequired(){let e={notes:this._notes.trim()!=="",cost:this._cost.trim()!=="",duration:this._duration.trim()!=="",photo:this._photos.photos.length>0,user:!!this.hass?.user};return this.requiredFields.filter(s=>!e[s])}_demands(e){return this.requiredFields.includes(e)}_req(e){return this._demands(e)?a`<span class="req-mark" aria-hidden="true">*</span>`:h}_restockAdds(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty.replace(",","."));return!Number.isFinite(e)||e<=0?null:Math.round(e*(this.restockPackageSize??1)*1e6)/1e6}_purchaseSuggestion(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty);return this.restockUnitCost==null||!Number.isFinite(e)||e<=0?null:R(this.restockUnitCost*e)}_partsValues(){let e={booked:null,info:null};if(this.restockDefault!==null||!this.parts.length)return e;for(let s of Object.values(this._usedParts)){let t=this.parts.find(p=>E({part_id:p.id,entry_id:p.entry_id})===E(s)),n=M(t);if(n===null)continue;let f=D(t,this.partsCostMode)==="use"?"booked":"info";e[f]=(e[f]??0)+n*(s.quantity||1)}for(let s of["booked","info"])e[s]!==null&&(e[s]=R(e[s]));return e}_renderCostSuggestion(e){let s=this._purchaseSuggestion();if(this.restockDefault!==null){let p=this.partsCostMode==="use"?a`<div class="cost-note">${o("cost_purchase_use_hint",e)}</div>`:h;if(this._cost.trim()!==""||s==null||s<=0)return p;let m=H(s,this.currencySymbol,e);return a`<button
          type="button"
          class="cost-suggestion"
          @click=${()=>this._cost=String(R(s))}
        >${o("cost_from_parts",e).replace("{amount}",m)}</button>${p}`}let{booked:t,info:n}=this._partsValues(),f=(p,m)=>p!=null&&p>0?a`<div class="cost-note">${o(m,e).replace("{amount}",H(p,this.currencySymbol,e))}</div>`:h;return a`${f(t,"cost_parts_booked")}${f(n,"cost_parts_info")}`}_close(){this._open=!1,!this._saveHoldsPhotos&&this._photos.discardOrphans()}_pickCompletedAt(){this._setCompletedAt(`${U()}:00`)}_setCompletedAt(e){this._completedAt=e,this._restockExpiresAuto&&(this._restockExpires=L(e?e.slice(0,10):$(),this.restockShelfLife))}render(){if(!this._open)return a``;let e=this.lang||Q(this.hass),s=this._error||this._photos.errorText(e);return a`
      <ha-dialog open .headerTitle=${Z(`${o("complete_title",e)}${this.taskName}`)} @closed=${this._close}>
        ${J(`${o("complete_title",e)}${this.taskName}`)}
        ${this.phaseLabel?a`<div class="phase-line">${o("phase_current",e)}: ${this.phaseLabel}</div>`:h}
        ${this.requireTagScan&&!this.viaTagScan?a`<div class="scan-required-note">${o("require_tag_scan_hint",e)}</div>`:h}
        <div class="content">
          ${s?C("error",s):h}
          ${this.checklist.length>0?a`
            <div class="checklist-section">
              <label class="checklist-label">${o("checklist",e)}</label>
              ${this.checklist.map((t,n)=>a`
                ${F({cls:"checklist-item",checked:!!this._checklistState[String(n)],onChange:()=>this._toggleCheck(n)},a`<span>${t}</span>`)}
              `)}
            </div>
          `:h}
          ${this.readings.length>0?a`<div class="readings-block">
                <span class="field-label">${o("readings_section",e)}</span>
                ${this.readings.map(t=>this._renderReadingField(t,e))}
              </div>`:this.taskType==="reading"?a`
              <label class="field">
                <span class="field-label">${o("reading_value_label",e)}${this.readingUnit?` (${this.readingUnit})`:""}</span>
                <input type="number" step="any" class="field-input"
                  .value=${w(this._readingValue)}
                  @input=${t=>this._readingValue=t.target.value} />
              </label>`:h}
          ${this.parts.length?a`<div class="used-parts">
                <span class="field-label">${o("complete_parts_used",e)}</span>
                ${this.parts.map(t=>{let n=E({part_id:t.id,entry_id:t.entry_id}),f=this._usedParts[n],p=f!==void 0,m=t.entry_id?{part_id:t.id,quantity:1,entry_id:t.entry_id}:{part_id:t.id,quantity:1};return a`<div class="used-part-row">
                    ${F({cls:"used-part-check",checked:p,onChange:_=>{let c={...this._usedParts};if(_.target.checked)c[n]=c[n]||m;else{delete c[n];let b={...this._usedQtyText};delete b[n],this._usedQtyText=b}this._usedParts=c}},a`<span
                        >${t.name}${t.owner_name?a`<span class="used-part-owner"> (${t.owner_name})</span>`:h}${t.stock!==null&&t.stock!==void 0?` (${A(t.stock,t.unit,e)})`:""}</span
                      >`)}
                    ${p?a`<input class="used-part-qty" type="number" min=${x[0]} max=${x[1]} step="0.01"
                          .value=${w(this._usedQtyText[n]??String(f.quantity))}
                          @input=${_=>{let c=_.target.value;this._usedQtyText={...this._usedQtyText,[n]:c};let b=parseFloat(c.replace(",","."));Number.isFinite(b)&&b>=x[0]&&(this._usedParts={...this._usedParts,[n]:{...m,quantity:b}})}} />`:h}
                  </div>`})}
              </div>`:this.consumesInfo.length?a`<div class="consumes-hint">
                  ${this.consumesInfo.map(t=>a`<div>${t}</div>`)}
                </div>`:h}
          ${this.restockDefault!==null?a`
              <label class="field">
                <span class="field-label">${o("restock_quantity_label",e)}${this.restockPackage?` (\xD7 ${this.restockPackage})`:""}</span>
                <input type="number" step="0.01" min=${k[0]} max=${k[1]} class="field-input"
                  .value=${w(this._restockQty)}
                  @input=${t=>this._restockQty=t.target.value} />
                ${this._restockAdds()!==null?a`<span class="restock-adds">${o("part_bought_adds",e).replace("{qty}",A(this._restockAdds(),this.restockUnit||void 0,e))}</span>`:h}
              </label>
              ${this.restockDated?this._restockExpiresShown?a`<div class="field restock-expires">
                    <span class="field-label">${o("part_expires",e)}</span>
                    <ms-date-field compact month-end kind="date" clearable .hass=${this.hass} .lang=${e} .value=${this._restockExpires}
                      @value-changed=${t=>{this._restockExpires=t.detail.value||"",this._restockExpiresAuto=!1}}></ms-date-field>
                  </div>`:a`<button type="button" class="backdate-pick restock-expires-add" @click=${()=>this._restockExpiresShown=!0}>
                    <ha-icon icon="mdi:timer-sand"></ha-icon>${o("part_expires_add",e)}
                  </button>`:h}`:h}
          <!-- Native <input>s rather than <ha-textfield>: when this dialog
               is opened from a Lovelace card via dialog-mount, ha-textfield
               isn't yet registered (HA loads it lazily when its own panels
               need it) so the elements render with zero height and the user
               only sees the title + Cancel/Complete buttons — the original
               bug report. Native inputs always render. -->
          <label class="field">
            <span class="field-label">${this._demands("notes")?o("notes_label",e):o("notes_optional",e)}${this._req("notes")}</span>
            <!-- Several lines (#202): what was done, one line each. The
                 history and the printouts keep the line breaks; they show
                 notes as plain text, so no Markdown hint here. -->
            <textarea class="field-input notes-input" rows="3"
              .value=${this._notes}
              @input=${t=>this._notes=t.target.value}></textarea>
          </label>
          <div class="field">
            <span class="field-label">${this._demands("cost")?o("cost",e):o("cost_optional",e)}${this._req("cost")}</span>
            <ms-cost-input .lang=${e} .value=${this._cost}
              @value-changed=${t=>this._cost=t.detail.value}></ms-cost-input>
            ${this._renderCostSuggestion(e)}
          </div>
          <label class="field">
            <span class="field-label">${this._demands("duration")?o("quick_complete_defaults_duration",e):o("duration_minutes",e)}${this._req("duration")}</span>
            <input type="number" step="1" min="0" inputmode="numeric" class="field-input"
              .value=${w(this._duration)}
              @input=${t=>this._duration=t.target.value} />
          </label>
          <div class="field">
            <span class="field-label">${o("completed_at_optional",e)}</span>
            ${this._completedAt?a`<ms-date-field
                  kind="datetime"
                  clearable
                  .hass=${this.hass}
                  .lang=${e}
                  .value=${this._completedAt}
                  .helper=${Y(e)}
                  @value-changed=${t=>this._setCompletedAt(t.detail.value)}
                ></ms-date-field>`:a`<button type="button" class="backdate-pick" @click=${this._pickCompletedAt}>
                  <ha-icon icon="mdi:calendar-clock"></ha-icon>${o("completed_at_pick",e)}
                </button>`}
          </div>
          <div class="field">
            <span class="field-label">${this._demands("photo")?o("completion_photos",e):o("completion_photos_optional",e)}${this._req("photo")}</span>
            ${this._photos.photos.length>0?a`<div class="photo-strip">
                  ${this._photos.photos.map(t=>a`
                    <div class="photo-preview">
                      <img src=${t.preview} alt="" />
                      <button type="button" class="photo-remove" @click=${()=>this._photos.remove(t.id)}
                        title="${o("remove",e)}">✕</button>
                    </div>`)}
                </div>`:h}
            ${this._photos.full?a`<div class="photo-limit">${o("photos_limit",e).replace("{max}",String(this._photos.max))}</div>`:a`<ms-photo-picker .lang=${e} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                  @files-picked=${t=>this._photos.addFiles(t.detail.files)}
                ></ms-photo-picker>`}
          </div>
          ${this._renderDoneBy(e)}
          ${this.adaptiveEnabled?a`
            <div class="feedback-section">
              <label class="feedback-label">${o("was_maintenance_needed",e)}</label>
              <div class="feedback-buttons">
                <button
                  class="feedback-btn ${this._feedback==="needed"?"selected":""}"
                  @click=${()=>this._setFeedback("needed")}
                >${o("feedback_needed",e)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_needed"?"selected":""}"
                  @click=${()=>this._setFeedback("not_needed")}
                >${o("feedback_not_needed",e)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_sure"?"selected":""}"
                  @click=${()=>this._setFeedback("not_sure")}
                >${o("feedback_not_sure",e)}</button>
              </div>
            </div>
          `:h}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${o("cancel",e)}
          </ha-button>
          <ha-button
            appearance="accent"
            variant="success"
            @click=${this._complete}
            .disabled=${this._loading||this._photos.uploading||this._missingRequired.length>0}
            title=${this._photos.uploading?o("uploading",e):this._missingRequired.length?this._missingRequired.map(t=>o("err_required",e).replace("{field}",o(ne[t]??t,e))).join(" \xB7 "):""}
          >
            ${this._loading?o("completing",e):o("complete",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};i.styles=[G,pe,K,P`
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
    .dialog-title {
      font-size: 18px;
      font-weight: 500;
      padding-bottom: 12px;
    }
    .scan-required-note {
      margin: -4px 0 12px;
      padding: 8px 10px;
      border-radius: var(--ms-radius-6, 6px);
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
      min-width: 300px;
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
      width: 76px; padding: 6px 8px; border-radius: var(--ms-radius-6, 6px); font: inherit; font-size: 14px;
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
  `],r([l({attribute:!1})],i.prototype,"hass",2),r([l()],i.prototype,"entryId",2),r([l()],i.prototype,"taskId",2),r([l()],i.prototype,"taskName",2),r([l()],i.prototype,"lang",2),r([l({type:Array})],i.prototype,"checklist",2),r([l({type:Boolean})],i.prototype,"adaptiveEnabled",2),r([l()],i.prototype,"taskType",2),r([l()],i.prototype,"readingUnit",2),r([l({attribute:!1})],i.prototype,"readings",2),r([l({attribute:!1})],i.prototype,"readingHistory",2),r([l({attribute:!1})],i.prototype,"restockDefault",2),r([l({attribute:!1})],i.prototype,"restockUnitCost",2),r([l({attribute:!1})],i.prototype,"restockPackage",2),r([l({attribute:!1})],i.prototype,"restockPackageSize",2),r([l({attribute:!1})],i.prototype,"restockUnit",2),r([l({attribute:!1})],i.prototype,"restockShelfLife",2),r([l({type:Boolean})],i.prototype,"restockDated",2),r([u()],i.prototype,"_restockExpires",2),r([u()],i.prototype,"_restockExpiresShown",2),r([l()],i.prototype,"currencySymbol",2),r([l({attribute:!1})],i.prototype,"partsCostMode",2),r([l({attribute:!1})],i.prototype,"parts",2),r([l({attribute:!1})],i.prototype,"consumesParts",2),r([l({type:Array})],i.prototype,"consumesInfo",2),r([l({type:Array})],i.prototype,"requiredFields",2),r([l()],i.prototype,"phaseLabel",2),r([l({type:Boolean})],i.prototype,"requireTagScan",2),r([l({type:Boolean})],i.prototype,"viaTagScan",2),r([u()],i.prototype,"_open",2),r([u()],i.prototype,"_notes",2),r([u()],i.prototype,"_cost",2),r([u()],i.prototype,"_duration",2),r([u()],i.prototype,"_loading",2),r([u()],i.prototype,"_error",2),r([u()],i.prototype,"_checklistState",2),r([u()],i.prototype,"_feedback",2),r([u()],i.prototype,"_readingValue",2),r([u()],i.prototype,"_readingValues",2),r([u()],i.prototype,"_restockQty",2),r([u()],i.prototype,"_completedAt",2),r([u()],i.prototype,"_usedParts",2),r([u()],i.prototype,"_usedQtyText",2),r([l({attribute:!1})],i.prototype,"checklistPrefill",2),r([l({attribute:!1})],i.prototype,"prefill",2),r([l({attribute:!1})],i.prototype,"rotation",2),r([u()],i.prototype,"_people",2),r([u()],i.prototype,"_doneBy",2),r([u()],i.prototype,"_keepTurn",2);customElements.get("maintenance-complete-dialog")||customElements.define("maintenance-complete-dialog",i);export{i as MaintenanceCompleteDialog};
