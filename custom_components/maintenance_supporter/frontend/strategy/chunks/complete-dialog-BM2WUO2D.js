/*! maintenance_supporter frontend 2.126.0 */
import{a as q,c as Z,d as J}from"./chunk-5PUTZ6A4.js";import{b as K,c as T,d as W}from"./chunk-TXOWXJ77.js";import{a as C,b as D,c as M,e as te}from"./chunk-YNCROKUF.js";import{a as x}from"./chunk-6OXUXHO3.js";import{a as X}from"./chunk-ORQ55RUM.js";import{e as I}from"./chunk-6WSF645H.js";import{a as se,b as ie}from"./chunk-H6YYHP73.js";import"./chunk-G4FP7DQD.js";import"./chunk-WNU42ZNZ.js";import"./chunk-GGPIYGVR.js";import{a as ee}from"./chunk-6HC46F3Z.js";import{g as S}from"./chunk-MZ6OYQIT.js";import{k as O,l as b}from"./chunk-52UGGGNA.js";import"./chunk-AVD6S5Z3.js";import{a as c,b as f,c as G}from"./chunk-4PNLQQ6F.js";import{K as H,M as U,O as V,S as j,T as Y,a as $,d as n,g as u,i as Q,q as w,u as R,v as E,z as L}from"./chunk-XAL5WHOE.js";import{a as r,k as N,l as o,s as A,t as B,u as F,w as z}from"./chunk-JFMNBSWZ.js";function re(P,y){return typeof y=="number"&&y>0&&P?z(P,Math.floor(y)):""}var ce=$`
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
`;var g=O,i=class extends Q{constructor(){super(...arguments);this.entryId="";this.taskId="";this.taskName="";this.lang="en";this.checklist=[];this.adaptiveEnabled=!1;this.taskType="";this.readingUnit="";this.readings=[];this.readingHistory=[];this.restockDefault=null;this.restockUnitCost=null;this.restockPackage="";this.restockPackageSize=null;this.restockUnit="";this.restockShelfLife=null;this.restockDated=!1;this._restockExpires="";this._restockExpiresShown=!1;this._restockExpiresAuto=!1;this.currencySymbol="";this.partsCostMode="purchase";this.parts=[];this.consumesParts=[];this.consumesInfo=[];this.requiredFields=[];this.phaseLabel="";this.requireTagScan=!1;this.viaTagScan=!1;this._open=!1;this._notes="";this._cost="";this._duration="";this._loading=!1;this._error="";this._checklistState={};this._feedback="needed";this._photos=new se(this,{entryId:()=>this.entryId,hass:()=>this.hass});this._readingValue="";this._readingValues={};this._restockQty="";this._completedAt="";this._usedParts={};this._usedQtyText={};this.checklistPrefill={};this.prefill=null;this.rotation=null;this._people=null;this._doneBy=null;this._keepTurn=null;this._userService=null;this._openFor=""}open(e={}){let s=`${this.entryId}|${this.taskId}`;if(this._open&&this._openFor===s)return;this._open&&this._photos.discardOrphans(),this._openFor=s,this._open=!0,this.viaTagScan=!!e.viaTagScan;let t=this.prefill;this._notes=t?.notes??"",this._cost=t?.cost!=null?String(t.cost):"",this._duration=t?.duration!=null?String(t.duration):"",this._error="",this._checklistState=Object.fromEntries(this.checklist.map((l,h)=>[String(h),!!this.checklistPrefill[l]]).filter(([,l])=>l)),this._feedback=t?.feedback??"needed",this._photos.reset(),this._readingValue="",this._readingValues={},this._restockQty=this.restockDefault!==null?String(this.restockDefault):"",this._completedAt="",this._restockExpires=this.restockDated?re(A(),this.restockShelfLife):"",this._restockExpiresAuto=this._restockExpires!=="",this._restockExpiresShown=this._restockExpires!=="",this._usedParts=Object.fromEntries(this.consumesParts.map(l=>[x(l),{...l}])),this._usedQtyText={},this._doneBy=null,this._keepTurn=null,this.rotation&&this._loadPeople(s)}async _loadPeople(e){if(!this.hass?.connection)return;this._userService?this._userService.updateHass(this.hass):this._userService=new M(this.hass);let s=await this._userService.getUsers();!this._open||this._openFor!==e||!this.rotation||(this._people=s,s.length>0&&this._doneBy===null&&(this._doneBy=J(this.rotation,this.hass.user?.id,s)))}_keepsTurn(){return!this.rotation||!this._doneBy?!1:q(this.rotation,this._doneBy,this._keepTurn)!==null}_renderDoneBy(e){let s=this.rotation;if(!s||this._people!==null&&this._people.length===0)return u;let t=this._people,l=t?Z(s,this.hass?.user?.id,t):s.assignee_pool??[],h=a=>C(t?.find(d=>d.id===a)),p=s.responsible_user_id??null,m=!!this._doneBy&&q(s,this._doneBy,!0)!==null;return n`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${o("completed_by",e)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${l.map(a=>{let d=h(a),_=this._doneBy===a;return n`<button type="button" role="radio" aria-checked=${_?"true":"false"}
              class="done-by-chip ${_?"selected":""} ${d?"":"pending"}"
              ?disabled=${!d}
              @click=${()=>{this._doneBy=a,this._keepTurn=null}}>
              ${d?D(d):n`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${d?d.name:"\u2026"}</span>
              ${a===p?n`<span class="done-by-turn">${o("complete_turn_badge",e)}</span>`:u}
            </button>`})}
        </div>
        ${m&&p?S({cls:"keep-turn",checked:this._keepsTurn(),onChange:a=>{this._keepTurn=a.target.checked}},n`<span>${o("complete_keeps_turn",e).replace("{name}",h(p)?.name??"")}</span>`):u}
      </div>`}_rangeError(e,s){let t=this.lang;return o("settings_value_out_of_range",t).replace("{min}",w(e,t,{maximumFractionDigits:2})).replace("{max}",w(s,t,{maximumFractionDigits:2}))}_toggleCheck(e){let s=String(e);this._checklistState={...this._checklistState,[s]:!this._checklistState[s]}}_setFeedback(e){this._feedback=e}async _complete(){if(this._loading||this._photos.uploading)return;this._error="",this._photos.clearError();let e=this.shadowRoot?.querySelector(".restock-expires ms-date-field");if(e?.invalid){e.focus();return}let s={type:"maintenance_supporter/task/complete",entry_id:this.entryId,task_id:this.taskId},t=this._notes.trim();if(t&&(s.notes=t),this._cost){let a=parseFloat(this._cost);isNaN(a)||(s.cost=a)}let l=ee(this._duration);if(l!==null&&(s.duration=l),this.checklist.length>0&&(s.checklist_state=this._checklistState),this.adaptiveEnabled&&(s.feedback=this._feedback),this._photos.photos.length>0&&(s.photo_doc_ids=this._photos.ids),this.viaTagScan&&(s.via_tag_scan=!0),this._completedAt){if(F(this._completedAt)>Date.now()){this._error=o("completed_at_future_error",this.lang);return}s.completed_at=this._completedAt.length===16?`${this._completedAt}:00`:this._completedAt}if(this.readings.length>0){let a={};for(let d of this.readings){let _=(this._readingValues[d.id]??"").trim();if(_==="")continue;let k=parseFloat(_.replace(",","."));isNaN(k)||(a[d.id]=k)}Object.keys(a).length>0&&(s.reading_values=a)}else if(this._readingValue!==""){let a=parseFloat(this._readingValue);isNaN(a)||(s.reading_value=a)}if(this.restockDefault!==null&&this._restockQty.trim()!==""){let a=parseFloat(this._restockQty.replace(",","."));if(!Number.isFinite(a)||a<b[0]||a>b[1]){this._error=this._rangeError(...b);return}s.restock_quantity=a}if(this.restockDefault!==null&&this.restockDated&&this._restockExpires&&(s.restock_expires=this._restockExpires),this.parts.length>0){let a=[];for(let[d,_]of Object.entries(this._usedParts)){let k=this._usedQtyText[d],v=k===void 0?_.quantity:parseFloat(k.replace(",","."));if(!Number.isFinite(v)||v<g[0]||v>g[1]){this._error=this._rangeError(...g);return}a.push({..._,quantity:v})}s.used_parts=a.map(d=>d.entry_id?{part_id:d.part_id,quantity:d.quantity,entry_id:d.entry_id}:{part_id:d.part_id,quantity:d.quantity})}this.rotation&&this._doneBy&&(s.done_by=this._doneBy,q(this.rotation,this._doneBy,!0)!==null&&(s.keep_turn=this._keepsTurn()));let h=await V(this,s,{busy:a=>{this._loading=a},lang:this.lang,fallbackKey:"save_error",onError:a=>{this._error=a}});if(h===void 0)return;let p=X(h,this.lang);if(p){this._close(),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:p},bubbles:!0,composed:!0}));return}this._photos.markAttached(),this._open=!1;let m={entryId:this.entryId,taskId:this.taskId,taskName:this.taskName,undo:h?.undo===!0};this.dispatchEvent(new CustomEvent("task-completed",{detail:m}))}_renderReadingField(e,s){let t=this._completedAt?F(this._completedAt):NaN,l=I(this.readingHistory,e.id,isNaN(t)?void 0:t),h=e.unit||this.readingUnit,p=(this._readingValues[e.id]??"").trim(),m=p===""?NaN:parseFloat(p.replace(",",".")),a=l!==void 0&&!isNaN(m)&&m<l.value,d=l!==void 0?w(l.value,s,{maximumFractionDigits:3}):"";return n`
      <label class="field reading-field">
        <span class="field-label">${e.name}${h?` (${h})`:""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${l!==void 0?o("reading_last",s).replace("{value}",d):""}
          .value=${this._readingValues[e.id]??""}
          @input=${_=>{this._readingValues={...this._readingValues,[e.id]:_.target.value}}} />
        ${a?n`<span class="reading-warn">${o("reading_below_last",s).replace("{value}",d)}</span>`:u}
      </label>`}get _missingRequired(){let e={notes:this._notes.trim()!=="",cost:this._cost.trim()!=="",duration:this._duration.trim()!=="",photo:this._photos.photos.length>0,user:!!this.hass?.user};return this.requiredFields.filter(s=>!e[s])}_demands(e){return this.requiredFields.includes(e)}_req(e){return this._demands(e)?n`<span class="req-mark" aria-hidden="true">*</span>`:u}_restockAdds(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty.replace(",","."));return!Number.isFinite(e)||e<=0?null:Math.round(e*(this.restockPackageSize??1)*1e6)/1e6}_purchaseSuggestion(){if(this.restockDefault===null)return null;let e=parseFloat(this._restockQty);return this.restockUnitCost==null||!Number.isFinite(e)||e<=0?null:T(this.restockUnitCost*e)}_partsValues(){let e={booked:null,info:null};if(this.restockDefault!==null||!this.parts.length)return e;for(let s of Object.values(this._usedParts)){let t=this.parts.find(p=>x({part_id:p.id,entry_id:p.entry_id})===x(s)),l=W(t);if(l===null)continue;let h=K(t,this.partsCostMode)==="use"?"booked":"info";e[h]=(e[h]??0)+l*(s.quantity||1)}for(let s of["booked","info"])e[s]!==null&&(e[s]=T(e[s]));return e}_renderCostSuggestion(e){let s=this._purchaseSuggestion();if(this.restockDefault!==null){let p=this.partsCostMode==="use"?n`<div class="cost-note">${o("cost_purchase_use_hint",e)}</div>`:u;if(this._cost.trim()!==""||s==null||s<=0)return p;let m=R(s,this.currencySymbol,e);return n`<button
          type="button"
          class="cost-suggestion"
          @click=${()=>this._cost=String(T(s))}
        >${o("cost_from_parts",e).replace("{amount}",m)}</button>${p}`}let{booked:t,info:l}=this._partsValues(),h=(p,m)=>p!=null&&p>0?n`<div class="cost-note">${o(m,e).replace("{amount}",R(p,this.currencySymbol,e))}</div>`:u;return n`${h(t,"cost_parts_booked")}${h(l,"cost_parts_info")}`}_close(){this._open=!1,this._photos.discardOrphans()}_pickCompletedAt(){this._completedAt=`${B()}:00`}render(){if(!this._open)return n``;let e=this.lang||N(this.hass),s=this._error||this._photos.errorText(e);return n`
      <ha-dialog open .headerTitle=${j(`${o("complete_title",e)}${this.taskName}`)} @closed=${this._close}>
        ${Y(`${o("complete_title",e)}${this.taskName}`)}
        ${this.phaseLabel?n`<div class="phase-line">${o("phase_current",e)}: ${this.phaseLabel}</div>`:u}
        ${this.requireTagScan&&!this.viaTagScan?n`<div class="scan-required-note">${o("require_tag_scan_hint",e)}</div>`:u}
        <div class="content">
          ${s?G("error",s):u}
          ${this.checklist.length>0?n`
            <div class="checklist-section">
              <label class="checklist-label">${o("checklist",e)}</label>
              ${this.checklist.map((t,l)=>n`
                ${S({cls:"checklist-item",checked:!!this._checklistState[String(l)],onChange:()=>this._toggleCheck(l)},n`<span>${t}</span>`)}
              `)}
            </div>
          `:u}
          ${this.readings.length>0?n`<div class="readings-block">
                <span class="field-label">${o("readings_section",e)}</span>
                ${this.readings.map(t=>this._renderReadingField(t,e))}
              </div>`:this.taskType==="reading"?n`
              <label class="field">
                <span class="field-label">${o("reading_value_label",e)}${this.readingUnit?` (${this.readingUnit})`:""}</span>
                <input type="number" step="any" class="field-input"
                  .value=${this._readingValue}
                  @input=${t=>this._readingValue=t.target.value} />
              </label>`:u}
          ${this.parts.length?n`<div class="used-parts">
                <span class="field-label">${o("complete_parts_used",e)}</span>
                ${this.parts.map(t=>{let l=x({part_id:t.id,entry_id:t.entry_id}),h=this._usedParts[l],p=h!==void 0,m=t.entry_id?{part_id:t.id,quantity:1,entry_id:t.entry_id}:{part_id:t.id,quantity:1};return n`<div class="used-part-row">
                    ${S({cls:"used-part-check",checked:p,onChange:a=>{let d={...this._usedParts};if(a.target.checked)d[l]=d[l]||m;else{delete d[l];let _={...this._usedQtyText};delete _[l],this._usedQtyText=_}this._usedParts=d}},n`<span
                        >${t.name}${t.owner_name?n`<span class="used-part-owner"> (${t.owner_name})</span>`:u}${t.stock!==null&&t.stock!==void 0?` (${E(t.stock,t.unit,e)})`:""}</span
                      >`)}
                    ${p?n`<input class="used-part-qty" type="number" min=${g[0]} max=${g[1]} step="0.01"
                          .value=${this._usedQtyText[l]??String(h.quantity)}
                          @input=${a=>{let d=a.target.value;this._usedQtyText={...this._usedQtyText,[l]:d};let _=parseFloat(d.replace(",","."));Number.isFinite(_)&&_>=g[0]&&(this._usedParts={...this._usedParts,[l]:{...m,quantity:_}})}} />`:u}
                  </div>`})}
              </div>`:this.consumesInfo.length?n`<div class="consumes-hint">
                  ${this.consumesInfo.map(t=>n`<div>${t}</div>`)}
                </div>`:u}
          ${this.restockDefault!==null?n`
              <label class="field">
                <span class="field-label">${o("restock_quantity_label",e)}${this.restockPackage?` (\xD7 ${this.restockPackage})`:""}</span>
                <input type="number" step="0.01" min=${b[0]} max=${b[1]} class="field-input"
                  .value=${this._restockQty}
                  @input=${t=>this._restockQty=t.target.value} />
                ${this._restockAdds()!==null?n`<span class="restock-adds">${o("part_bought_adds",e).replace("{qty}",E(this._restockAdds(),this.restockUnit||void 0,e))}</span>`:u}
              </label>
              ${this.restockDated?this._restockExpiresShown?n`<div class="field restock-expires">
                    <span class="field-label">${o("part_expires",e)}</span>
                    <ms-date-field compact month-end kind="date" clearable .hass=${this.hass} .lang=${e} .value=${this._restockExpires}
                      @value-changed=${t=>{this._restockExpires=t.detail.value||"",this._restockExpiresAuto=!1}}></ms-date-field>
                  </div>`:n`<button type="button" class="backdate-pick restock-expires-add" @click=${()=>this._restockExpiresShown=!0}>
                    <ha-icon icon="mdi:timer-sand"></ha-icon>${o("part_expires_add",e)}
                  </button>`:u}`:u}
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
              .value=${this._duration}
              @input=${t=>this._duration=t.target.value} />
          </label>
          <div class="field">
            <span class="field-label">${o("completed_at_optional",e)}</span>
            ${this._completedAt?n`<ms-date-field
                  kind="datetime"
                  clearable
                  .hass=${this.hass}
                  .lang=${e}
                  .value=${this._completedAt}
                  .helper=${L(e)}
                  @value-changed=${t=>this._completedAt=t.detail.value}
                ></ms-date-field>`:n`<button type="button" class="backdate-pick" @click=${this._pickCompletedAt}>
                  <ha-icon icon="mdi:calendar-clock"></ha-icon>${o("completed_at_pick",e)}
                </button>`}
          </div>
          <div class="field">
            <span class="field-label">${this._demands("photo")?o("completion_photos",e):o("completion_photos_optional",e)}${this._req("photo")}</span>
            ${this._photos.photos.length>0?n`<div class="photo-strip">
                  ${this._photos.photos.map(t=>n`
                    <div class="photo-preview">
                      <img src=${t.preview} alt="" />
                      <button type="button" class="photo-remove" @click=${()=>this._photos.remove(t.id)}
                        title="${o("remove",e)}">✕</button>
                    </div>`)}
                </div>`:u}
            ${this._photos.full?n`<div class="photo-limit">${o("photos_limit",e).replace("{max}",String(this._photos.max))}</div>`:n`<ms-photo-picker .lang=${e} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                  @files-picked=${t=>this._photos.addFiles(t.detail.files)}
                ></ms-photo-picker>`}
          </div>
          ${this._renderDoneBy(e)}
          ${this.adaptiveEnabled?n`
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
          `:u}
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
            title=${this._photos.uploading?o("uploading",e):this._missingRequired.length?this._missingRequired.map(t=>o("err_required",e).replace("{field}",o(te[t]??t,e))).join(" \xB7 "):""}
          >
            ${this._loading?o("completing",e):o("complete",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};i.styles=[H,ie,U,$`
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
  `],r([c({attribute:!1})],i.prototype,"hass",2),r([c()],i.prototype,"entryId",2),r([c()],i.prototype,"taskId",2),r([c()],i.prototype,"taskName",2),r([c()],i.prototype,"lang",2),r([c({type:Array})],i.prototype,"checklist",2),r([c({type:Boolean})],i.prototype,"adaptiveEnabled",2),r([c()],i.prototype,"taskType",2),r([c()],i.prototype,"readingUnit",2),r([c({attribute:!1})],i.prototype,"readings",2),r([c({attribute:!1})],i.prototype,"readingHistory",2),r([c({attribute:!1})],i.prototype,"restockDefault",2),r([c({attribute:!1})],i.prototype,"restockUnitCost",2),r([c({attribute:!1})],i.prototype,"restockPackage",2),r([c({attribute:!1})],i.prototype,"restockPackageSize",2),r([c({attribute:!1})],i.prototype,"restockUnit",2),r([c({attribute:!1})],i.prototype,"restockShelfLife",2),r([c({type:Boolean})],i.prototype,"restockDated",2),r([f()],i.prototype,"_restockExpires",2),r([f()],i.prototype,"_restockExpiresShown",2),r([c()],i.prototype,"currencySymbol",2),r([c({attribute:!1})],i.prototype,"partsCostMode",2),r([c({attribute:!1})],i.prototype,"parts",2),r([c({attribute:!1})],i.prototype,"consumesParts",2),r([c({type:Array})],i.prototype,"consumesInfo",2),r([c({type:Array})],i.prototype,"requiredFields",2),r([c()],i.prototype,"phaseLabel",2),r([c({type:Boolean})],i.prototype,"requireTagScan",2),r([c({type:Boolean})],i.prototype,"viaTagScan",2),r([f()],i.prototype,"_open",2),r([f()],i.prototype,"_notes",2),r([f()],i.prototype,"_cost",2),r([f()],i.prototype,"_duration",2),r([f()],i.prototype,"_loading",2),r([f()],i.prototype,"_error",2),r([f()],i.prototype,"_checklistState",2),r([f()],i.prototype,"_feedback",2),r([f()],i.prototype,"_readingValue",2),r([f()],i.prototype,"_readingValues",2),r([f()],i.prototype,"_restockQty",2),r([f()],i.prototype,"_completedAt",2),r([f()],i.prototype,"_usedParts",2),r([f()],i.prototype,"_usedQtyText",2),r([c({attribute:!1})],i.prototype,"checklistPrefill",2),r([c({attribute:!1})],i.prototype,"prefill",2),r([c({attribute:!1})],i.prototype,"rotation",2),r([f()],i.prototype,"_people",2),r([f()],i.prototype,"_doneBy",2),r([f()],i.prototype,"_keepTurn",2);customElements.get("maintenance-complete-dialog")||customElements.define("maintenance-complete-dialog",i);export{i as MaintenanceCompleteDialog};
