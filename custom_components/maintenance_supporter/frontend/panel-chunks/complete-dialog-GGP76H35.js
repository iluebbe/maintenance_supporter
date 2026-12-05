/*! maintenance_supporter frontend 2.126.0 */
import{a as X}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-3G465RMZ.js";import{b as tt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-33EK2MTZ.js";import{b as K,c as W,f as Z}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UTUYONY3.js";import{b as J,c as et}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-3UGHQVNX.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LYQF6Z2X.js";import{a as M}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IBQU4OI2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-MEMZTIIA.js";import{a as w,c as Y,d as G}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-6XADYNYP.js";import{a as v,h as V}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5U36FJB4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-W7YDYLQ3.js";import{b as U}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YKDFLI7R.js";import{b as O,c as $,d as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NUMAWWG3.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-257XW5GK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BV6JV44M.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-L4HS3UU5.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-KKDWSBEM.js";import{a as E}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5H7IGG2P.js";import{l as D,m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-L4LEIIRJ.js";import{a as C}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-D346W3J3.js";import{a as H}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-UIALXUMV.js";import{f as Q,g as L}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-VWU72EVD.js";import{b as c,c as f}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W5W35RUA.js";import{H as N,I as R,J as T,V as x,Z as S,_ as q,a as r,b as F,da as z,e as a,h,k as P,p as A,q as o,ta as I,va as B}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2DENTQPS.js";var k=D,i=class extends P{constructor(){super(...arguments);this.entryId="";this.taskId="";this.taskName="";this.lang="en";this.checklist=[];this.adaptiveEnabled=!1;this.taskType="";this.readingUnit="";this.readings=[];this.readingHistory=[];this.restockDefault=null;this.restockUnitCost=null;this.restockPackage="";this.restockPackageSize=null;this.restockUnit="";this.restockShelfLife=null;this.restockDated=!1;this._restockExpires="";this._restockExpiresShown=!1;this._restockExpiresAuto=!1;this.currencySymbol="";this.partsCostMode="purchase";this.parts=[];this.consumesParts=[];this.consumesInfo=[];this.requiredFields=[];this.phaseLabel="";this.requireTagScan=!1;this.viaTagScan=!1;this._open=!1;this._notes="";this._cost="";this._duration="";this._loading=!1;this._error="";this._checklistState={};this._feedback="needed";this._photos=new et(this,{entryId:()=>this.entryId,hass:()=>this.hass});this._readingValue="";this._readingValues={};this._restockQty="";this._completedAt="";this._usedParts={};this._usedQtyText={};this.checklistPrefill={};this.prefill=null;this.rotation=null;this._people=null;this._doneBy=null;this._keepTurn=null;this._userService=null;this._openFor=""}open(t={}){let s=`${this.entryId}|${this.taskId}`;if(this._open&&this._openFor===s)return;this._open&&this._photos.discardOrphans(),this._openFor=s,this._open=!0,this.viaTagScan=!!t.viaTagScan;let e=this.prefill;this._notes=e?.notes??"",this._cost=e?.cost!=null?String(e.cost):"",this._duration=e?.duration!=null?String(e.duration):"",this._error="",this._checklistState=Object.fromEntries(this.checklist.map((l,u)=>[String(u),!!this.checklistPrefill[l]]).filter(([,l])=>l)),this._feedback=e?.feedback??"needed",this._photos.reset(),this._readingValue="",this._readingValues={},this._restockQty=this.restockDefault!==null?String(this.restockDefault):"",this._completedAt="",this._restockExpires=this.restockDated?X(N(),this.restockShelfLife):"",this._restockExpiresAuto=this._restockExpires!=="",this._restockExpiresShown=this._restockExpires!=="",this._usedParts=Object.fromEntries(this.consumesParts.map(l=>[v(l),{...l}])),this._usedQtyText={},this._doneBy=null,this._keepTurn=null,this.rotation&&this._loadPeople(s)}async _loadPeople(t){if(!this.hass?.connection)return;this._userService?this._userService.updateHass(this.hass):this._userService=new Z(this.hass);let s=await this._userService.getUsers();!this._open||this._openFor!==t||!this.rotation||(this._people=s,s.length>0&&this._doneBy===null&&(this._doneBy=G(this.rotation,this.hass.user?.id,s)))}_keepsTurn(){return!this.rotation||!this._doneBy?!1:w(this.rotation,this._doneBy,this._keepTurn)!==null}_renderDoneBy(t){let s=this.rotation;if(!s||this._people!==null&&this._people.length===0)return h;let e=this._people,l=e?Y(s,this.hass?.user?.id,e):s.assignee_pool??[],u=n=>K(e?.find(d=>d.id===n)),p=s.responsible_user_id??null,b=!!this._doneBy&&w(s,this._doneBy,!0)!==null;return a`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${o("completed_by",t)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${l.map(n=>{let d=u(n),_=this._doneBy===n;return a`<button type="button" role="radio" aria-checked=${_?"true":"false"}
              class="done-by-chip ${_?"selected":""} ${d?"":"pending"}"
              ?disabled=${!d}
              @click=${()=>{this._doneBy=n,this._keepTurn=null}}>
              ${d?W(d):a`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${d?d.name:"\u2026"}</span>
              ${n===p?a`<span class="done-by-turn">${o("complete_turn_badge",t)}</span>`:h}
            </button>`})}
        </div>
        ${b&&p?E({cls:"keep-turn",checked:this._keepsTurn(),onChange:n=>{this._keepTurn=n.target.checked}},a`<span>${o("complete_keeps_turn",t).replace("{name}",u(p)?.name??"")}</span>`):h}
      </div>`}_rangeError(t,s){let e=this.lang;return o("settings_value_out_of_range",e).replace("{min}",x(t,e,{maximumFractionDigits:2})).replace("{max}",x(s,e,{maximumFractionDigits:2}))}_toggleCheck(t){let s=String(t);this._checklistState={...this._checklistState,[s]:!this._checklistState[s]}}_setFeedback(t){this._feedback=t}async _complete(){if(this._loading||this._photos.uploading)return;this._error="",this._photos.clearError();let t=this.shadowRoot?.querySelector(".restock-expires ms-date-field");if(t?.invalid){t.focus();return}let s={type:"maintenance_supporter/task/complete",entry_id:this.entryId,task_id:this.taskId},e=this._notes.trim();if(e&&(s.notes=e),this._cost){let n=parseFloat(this._cost);isNaN(n)||(s.cost=n)}let l=M(this._duration);if(l!==null&&(s.duration=l),this.checklist.length>0&&(s.checklist_state=this._checklistState),this.adaptiveEnabled&&(s.feedback=this._feedback),this._photos.photos.length>0&&(s.photo_doc_ids=this._photos.ids),this.viaTagScan&&(s.via_tag_scan=!0),this._completedAt){if(T(this._completedAt)>Date.now()){this._error=o("completed_at_future_error",this.lang);return}s.completed_at=this._completedAt.length===16?`${this._completedAt}:00`:this._completedAt}if(this.readings.length>0){let n={};for(let d of this.readings){let _=(this._readingValues[d.id]??"").trim();if(_==="")continue;let g=parseFloat(_.replace(",","."));isNaN(g)||(n[d.id]=g)}Object.keys(n).length>0&&(s.reading_values=n)}else if(this._readingValue!==""){let n=parseFloat(this._readingValue);isNaN(n)||(s.reading_value=n)}if(this.restockDefault!==null&&this._restockQty.trim()!==""){let n=parseFloat(this._restockQty.replace(",","."));if(!Number.isFinite(n)||n<m[0]||n>m[1]){this._error=this._rangeError(...m);return}s.restock_quantity=n}if(this.restockDefault!==null&&this.restockDated&&this._restockExpires&&(s.restock_expires=this._restockExpires),this.parts.length>0){let n=[];for(let[d,_]of Object.entries(this._usedParts)){let g=this._usedQtyText[d],y=g===void 0?_.quantity:parseFloat(g.replace(",","."));if(!Number.isFinite(y)||y<k[0]||y>k[1]){this._error=this._rangeError(...k);return}n.push({..._,quantity:y})}s.used_parts=n.map(d=>d.entry_id?{part_id:d.part_id,quantity:d.quantity,entry_id:d.entry_id}:{part_id:d.part_id,quantity:d.quantity})}this.rotation&&this._doneBy&&(s.done_by=this._doneBy,w(this.rotation,this._doneBy,!0)!==null&&(s.keep_turn=this._keepsTurn()));let u=await H(this,s,{busy:n=>{this._loading=n},lang:this.lang,fallbackKey:"save_error",onError:n=>{this._error=n}});if(u===void 0)return;let p=U(u,this.lang);if(p){this._close(),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:p},bubbles:!0,composed:!0}));return}this._photos.markAttached(),this._open=!1;let b={entryId:this.entryId,taskId:this.taskId,taskName:this.taskName,undo:u?.undo===!0};this.dispatchEvent(new CustomEvent("task-completed",{detail:b}))}_renderReadingField(t,s){let e=this._completedAt?T(this._completedAt):NaN,l=V(this.readingHistory,t.id,isNaN(e)?void 0:e),u=t.unit||this.readingUnit,p=(this._readingValues[t.id]??"").trim(),b=p===""?NaN:parseFloat(p.replace(",",".")),n=l!==void 0&&!isNaN(b)&&b<l.value,d=l!==void 0?x(l.value,s,{maximumFractionDigits:3}):"";return a`
      <label class="field reading-field">
        <span class="field-label">${t.name}${u?` (${u})`:""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${l!==void 0?o("reading_last",s).replace("{value}",d):""}
          .value=${this._readingValues[t.id]??""}
          @input=${_=>{this._readingValues={...this._readingValues,[t.id]:_.target.value}}} />
        ${n?a`<span class="reading-warn">${o("reading_below_last",s).replace("{value}",d)}</span>`:h}
      </label>`}get _missingRequired(){let t={notes:this._notes.trim()!=="",cost:this._cost.trim()!=="",duration:this._duration.trim()!=="",photo:this._photos.photos.length>0,user:!!this.hass?.user};return this.requiredFields.filter(s=>!t[s])}_demands(t){return this.requiredFields.includes(t)}_req(t){return this._demands(t)?a`<span class="req-mark" aria-hidden="true">*</span>`:h}_restockAdds(){if(this.restockDefault===null)return null;let t=parseFloat(this._restockQty.replace(",","."));return!Number.isFinite(t)||t<=0?null:Math.round(t*(this.restockPackageSize??1)*1e6)/1e6}_purchaseSuggestion(){if(this.restockDefault===null)return null;let t=parseFloat(this._restockQty);return this.restockUnitCost==null||!Number.isFinite(t)||t<=0?null:$(this.restockUnitCost*t)}_partsValues(){let t={booked:null,info:null};if(this.restockDefault!==null||!this.parts.length)return t;for(let s of Object.values(this._usedParts)){let e=this.parts.find(p=>v({part_id:p.id,entry_id:p.entry_id})===v(s)),l=j(e);if(l===null)continue;let u=O(e,this.partsCostMode)==="use"?"booked":"info";t[u]=(t[u]??0)+l*(s.quantity||1)}for(let s of["booked","info"])t[s]!==null&&(t[s]=$(t[s]));return t}_renderCostSuggestion(t){let s=this._purchaseSuggestion();if(this.restockDefault!==null){let p=this.partsCostMode==="use"?a`<div class="cost-note">${o("cost_purchase_use_hint",t)}</div>`:h;if(this._cost.trim()!==""||s==null||s<=0)return p;let b=S(s,this.currencySymbol,t);return a`<button
          type="button"
          class="cost-suggestion"
          @click=${()=>this._cost=String($(s))}
        >${o("cost_from_parts",t).replace("{amount}",b)}</button>${p}`}let{booked:e,info:l}=this._partsValues(),u=(p,b)=>p!=null&&p>0?a`<div class="cost-note">${o(b,t).replace("{amount}",S(p,this.currencySymbol,t))}</div>`:h;return a`${u(e,"cost_parts_booked")}${u(l,"cost_parts_info")}`}_close(){this._open=!1,this._photos.discardOrphans()}_pickCompletedAt(){this._completedAt=`${R()}:00`}render(){if(!this._open)return a``;let t=this.lang||A(this.hass),s=this._error||this._photos.errorText(t);return a`
      <ha-dialog open .headerTitle=${Q(`${o("complete_title",t)}${this.taskName}`)} @closed=${this._close}>
        ${L(`${o("complete_title",t)}${this.taskName}`)}
        ${this.phaseLabel?a`<div class="phase-line">${o("phase_current",t)}: ${this.phaseLabel}</div>`:h}
        ${this.requireTagScan&&!this.viaTagScan?a`<div class="scan-required-note">${o("require_tag_scan_hint",t)}</div>`:h}
        <div class="content">
          ${s?C("error",s):h}
          ${this.checklist.length>0?a`
            <div class="checklist-section">
              <label class="checklist-label">${o("checklist",t)}</label>
              ${this.checklist.map((e,l)=>a`
                ${E({cls:"checklist-item",checked:!!this._checklistState[String(l)],onChange:()=>this._toggleCheck(l)},a`<span>${e}</span>`)}
              `)}
            </div>
          `:h}
          ${this.readings.length>0?a`<div class="readings-block">
                <span class="field-label">${o("readings_section",t)}</span>
                ${this.readings.map(e=>this._renderReadingField(e,t))}
              </div>`:this.taskType==="reading"?a`
              <label class="field">
                <span class="field-label">${o("reading_value_label",t)}${this.readingUnit?` (${this.readingUnit})`:""}</span>
                <input type="number" step="any" class="field-input"
                  .value=${this._readingValue}
                  @input=${e=>this._readingValue=e.target.value} />
              </label>`:h}
          ${this.parts.length?a`<div class="used-parts">
                <span class="field-label">${o("complete_parts_used",t)}</span>
                ${this.parts.map(e=>{let l=v({part_id:e.id,entry_id:e.entry_id}),u=this._usedParts[l],p=u!==void 0,b=e.entry_id?{part_id:e.id,quantity:1,entry_id:e.entry_id}:{part_id:e.id,quantity:1};return a`<div class="used-part-row">
                    ${E({cls:"used-part-check",checked:p,onChange:n=>{let d={...this._usedParts};if(n.target.checked)d[l]=d[l]||b;else{delete d[l];let _={...this._usedQtyText};delete _[l],this._usedQtyText=_}this._usedParts=d}},a`<span
                        >${e.name}${e.owner_name?a`<span class="used-part-owner"> (${e.owner_name})</span>`:h}${e.stock!==null&&e.stock!==void 0?` (${q(e.stock,e.unit,t)})`:""}</span
                      >`)}
                    ${p?a`<input class="used-part-qty" type="number" min=${k[0]} max=${k[1]} step="0.01"
                          .value=${this._usedQtyText[l]??String(u.quantity)}
                          @input=${n=>{let d=n.target.value;this._usedQtyText={...this._usedQtyText,[l]:d};let _=parseFloat(d.replace(",","."));Number.isFinite(_)&&_>=k[0]&&(this._usedParts={...this._usedParts,[l]:{...b,quantity:_}})}} />`:h}
                  </div>`})}
              </div>`:this.consumesInfo.length?a`<div class="consumes-hint">
                  ${this.consumesInfo.map(e=>a`<div>${e}</div>`)}
                </div>`:h}
          ${this.restockDefault!==null?a`
              <label class="field">
                <span class="field-label">${o("restock_quantity_label",t)}${this.restockPackage?` (\xD7 ${this.restockPackage})`:""}</span>
                <input type="number" step="0.01" min=${m[0]} max=${m[1]} class="field-input"
                  .value=${this._restockQty}
                  @input=${e=>this._restockQty=e.target.value} />
                ${this._restockAdds()!==null?a`<span class="restock-adds">${o("part_bought_adds",t).replace("{qty}",q(this._restockAdds(),this.restockUnit||void 0,t))}</span>`:h}
              </label>
              ${this.restockDated?this._restockExpiresShown?a`<div class="field restock-expires">
                    <span class="field-label">${o("part_expires",t)}</span>
                    <ms-date-field compact month-end kind="date" clearable .hass=${this.hass} .lang=${t} .value=${this._restockExpires}
                      @value-changed=${e=>{this._restockExpires=e.detail.value||"",this._restockExpiresAuto=!1}}></ms-date-field>
                  </div>`:a`<button type="button" class="backdate-pick restock-expires-add" @click=${()=>this._restockExpiresShown=!0}>
                    <ha-icon icon="mdi:timer-sand"></ha-icon>${o("part_expires_add",t)}
                  </button>`:h}`:h}
          <!-- Native <input>s rather than <ha-textfield>: when this dialog
               is opened from a Lovelace card via dialog-mount, ha-textfield
               isn't yet registered (HA loads it lazily when its own panels
               need it) so the elements render with zero height and the user
               only sees the title + Cancel/Complete buttons — the original
               bug report. Native inputs always render. -->
          <label class="field">
            <span class="field-label">${this._demands("notes")?o("notes_label",t):o("notes_optional",t)}${this._req("notes")}</span>
            <!-- Several lines (#202): what was done, one line each. The
                 history and the printouts keep the line breaks; they show
                 notes as plain text, so no Markdown hint here. -->
            <textarea class="field-input notes-input" rows="3"
              .value=${this._notes}
              @input=${e=>this._notes=e.target.value}></textarea>
          </label>
          <div class="field">
            <span class="field-label">${this._demands("cost")?o("cost",t):o("cost_optional",t)}${this._req("cost")}</span>
            <ms-cost-input .lang=${t} .value=${this._cost}
              @value-changed=${e=>this._cost=e.detail.value}></ms-cost-input>
            ${this._renderCostSuggestion(t)}
          </div>
          <label class="field">
            <span class="field-label">${this._demands("duration")?o("quick_complete_defaults_duration",t):o("duration_minutes",t)}${this._req("duration")}</span>
            <input type="number" step="1" min="0" inputmode="numeric" class="field-input"
              .value=${this._duration}
              @input=${e=>this._duration=e.target.value} />
          </label>
          <div class="field">
            <span class="field-label">${o("completed_at_optional",t)}</span>
            ${this._completedAt?a`<ms-date-field
                  kind="datetime"
                  clearable
                  .hass=${this.hass}
                  .lang=${t}
                  .value=${this._completedAt}
                  .helper=${z(t)}
                  @value-changed=${e=>this._completedAt=e.detail.value}
                ></ms-date-field>`:a`<button type="button" class="backdate-pick" @click=${this._pickCompletedAt}>
                  <ha-icon icon="mdi:calendar-clock"></ha-icon>${o("completed_at_pick",t)}
                </button>`}
          </div>
          <div class="field">
            <span class="field-label">${this._demands("photo")?o("completion_photos",t):o("completion_photos_optional",t)}${this._req("photo")}</span>
            ${this._photos.photos.length>0?a`<div class="photo-strip">
                  ${this._photos.photos.map(e=>a`
                    <div class="photo-preview">
                      <img src=${e.preview} alt="" />
                      <button type="button" class="photo-remove" @click=${()=>this._photos.remove(e.id)}
                        title="${o("remove",t)}">✕</button>
                    </div>`)}
                </div>`:h}
            ${this._photos.full?a`<div class="photo-limit">${o("photos_limit",t).replace("{max}",String(this._photos.max))}</div>`:a`<ms-photo-picker .lang=${t} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                  @files-picked=${e=>this._photos.addFiles(e.detail.files)}
                ></ms-photo-picker>`}
          </div>
          ${this._renderDoneBy(t)}
          ${this.adaptiveEnabled?a`
            <div class="feedback-section">
              <label class="feedback-label">${o("was_maintenance_needed",t)}</label>
              <div class="feedback-buttons">
                <button
                  class="feedback-btn ${this._feedback==="needed"?"selected":""}"
                  @click=${()=>this._setFeedback("needed")}
                >${o("feedback_needed",t)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_needed"?"selected":""}"
                  @click=${()=>this._setFeedback("not_needed")}
                >${o("feedback_not_needed",t)}</button>
                <button
                  class="feedback-btn ${this._feedback==="not_sure"?"selected":""}"
                  @click=${()=>this._setFeedback("not_sure")}
                >${o("feedback_not_sure",t)}</button>
              </div>
            </div>
          `:h}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${o("cancel",t)}
          </ha-button>
          <ha-button
            appearance="accent"
            variant="success"
            @click=${this._complete}
            .disabled=${this._loading||this._photos.uploading||this._missingRequired.length>0}
            title=${this._photos.uploading?o("uploading",t):this._missingRequired.length?this._missingRequired.map(e=>o("err_required",t).replace("{field}",o(tt[e]??e,t))).join(" \xB7 "):""}
          >
            ${this._loading?o("completing",t):o("complete",t)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};i.styles=[I,J,B,F`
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
