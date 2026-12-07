/*! maintenance_supporter frontend 2.126.1 */
import{a as H}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BJJAP3DM.js";import{b as at}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-N5PNOQTW.js";import{b as M,c as tt,f as et}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-H5DNCADK.js";import{b as st,c as nt}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-VAWRLQZF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LBYPWAHN.js";import{a as ot}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-HIBB45YI.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-RYUTU27E.js";import{a as q,b as A,d as C,e as D}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-SNDSQJLB.js";import{a as $,h as Z}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IGYXUC2C.js";import{b as j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-S63DXP5W.js";import{a as w}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ER66652X.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ZT2N7IBK.js";import{b as W}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-C7R57ZWF.js";import{b as J,c as P,d as X}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-D3EUHYBA.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-WVRPXNRG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BYHM6ISQ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BJCYDW3N.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-B3CPQJWS.js";import{a as F}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OUELVEX2.js";import{l as rt,m as g}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W6VKJVBF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-PDUUM3RH.js";import{a as it}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-NWKOPFWJ.js";import{a as K}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-J2BMF3ZV.js";import{f as Y,g as G}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FUH6PUX6.js";import{b as l,c as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-W4MWC5P7.js";import{H as S,I as B,J as N,V as T,Z as R,_ as z,a as r,b as I,da as Q,e as a,h,k as L,p as U,q as o,ua as V,wa as O}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-5MQNW7MI.js";var v=rt,i=class extends L{constructor(){super(...arguments);this.entryId="";this.taskId="";this.taskName="";this.lang="en";this.checklist=[];this.adaptiveEnabled=!1;this.taskType="";this.readingUnit="";this.readings=[];this.readingHistory=[];this.restockDefault=null;this.restockUnitCost=null;this.restockPackage="";this.restockPackageSize=null;this.restockUnit="";this.restockShelfLife=null;this.restockDated=!1;this._restockExpires="";this._restockExpiresShown=!1;this._restockExpiresAuto=!1;this.currencySymbol="";this.partsCostMode="purchase";this.parts=[];this.consumesParts=[];this.consumesInfo=[];this.requiredFields=[];this.phaseLabel="";this.requireTagScan=!1;this.viaTagScan=!1;this._open=!1;this._notes="";this._cost="";this._duration="";this._loading=!1;this._error="";this._checklistState={};this._feedback="needed";this._photos=new nt(this,{entryId:()=>this.entryId,hass:()=>this.hass});this._readingValue="";this._readingValues={};this._restockQty="";this._completedAt="";this._usedParts={};this._usedQtyText={};this.checklistPrefill={};this.prefill=null;this.rotation=null;this._people=null;this._doneBy=null;this._keepTurn=null;this._userService=null;this._openFor="";this._saveHoldsPhotos=!1;this._saveUploads=null}open(t={}){let s=`${this.entryId}|${this.taskId}`;if(this._open&&this._openFor===s)return;this._saveHoldsPhotos?(this._saveUploads=this._photos.release(),this._saveHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._openFor=s,this._open=!0,this.viaTagScan=!!t.viaTagScan;let e=this.prefill;this._notes=e?.notes??"",this._cost=e?.cost!=null?String(e.cost):"",this._duration=e?.duration!=null?String(e.duration):"",this._error="",this._checklistState=Object.fromEntries(this.checklist.map((n,f)=>[String(f),!!this.checklistPrefill[n]]).filter(([,n])=>n)),this._feedback=e?.feedback??"needed",this._photos.reset(),this._readingValue="",this._readingValues={},this._restockQty=this.restockDefault!==null?String(this.restockDefault):"",this._completedAt="",this._restockExpires=this.restockDated?H(S(),this.restockShelfLife):"",this._restockExpiresAuto=this._restockExpires!=="",this._restockExpiresShown=this._restockExpires!=="",this._usedParts=Object.fromEntries(this.consumesParts.map(n=>[$(n),{...n}])),this._usedQtyText={},this._doneBy=null,this._keepTurn=null,this.rotation&&this._loadPeople(s)}async _loadPeople(t){if(!this.hass?.connection)return;this._userService?this._userService.updateHass(this.hass):this._userService=new et(this.hass);let s=await this._userService.getUsers();!this._open||this._openFor!==t||!this.rotation||(this._people=s,s.length>0&&this._doneBy===null&&(this._doneBy=D(this.rotation,this.hass.user?.id,s)))}_keepsTurn(){return!this.rotation||!this._doneBy?!1:q(this.rotation,this._doneBy,this._keepTurn,A(this.rotation,this._people))!==null}_renderDoneBy(t){let s=this.rotation;if(!s||this._people!==null&&this._people.length===0)return h;let e=this._people,n=e?C(s,this.hass?.user?.id,e):s.assignee_pool??[],f=_=>M(e?.find(p=>p.id===_)),c=s.responsible_user_id??null,b=!!this._doneBy&&q(s,this._doneBy,!0,A(s,e))!==null;return a`
      <div class="done-by">
        <span class="field-label" id="done-by-label">${o("completed_by",t)}</span>
        <div class="done-by-chips" role="radiogroup" aria-labelledby="done-by-label">
          ${n.map(_=>{let p=f(_),m=this._doneBy===_;return a`<button type="button" role="radio" aria-checked=${m?"true":"false"}
              class="done-by-chip ${m?"selected":""} ${p?"":"pending"}"
              ?disabled=${!p}
              @click=${()=>{this._doneBy=_,this._keepTurn=null}}>
              ${p?tt(p):a`<span class="person-avatar pending-avatar"></span>`}
              <span class="done-by-name">${p?p.name:"\u2026"}</span>
              ${_===c?a`<span class="done-by-turn">${o("complete_turn_badge",t)}</span>`:h}
            </button>`})}
        </div>
        ${b&&c?F({cls:"keep-turn",checked:this._keepsTurn(),onChange:_=>{this._keepTurn=_.target.checked}},a`<span>${o("complete_keeps_turn",t).replace("{name}",f(c)?.name??"")}</span>`):h}
      </div>`}_rangeError(t,s){let e=this.lang;return o("settings_value_out_of_range",e).replace("{min}",T(t,e,{maximumFractionDigits:2})).replace("{max}",T(s,e,{maximumFractionDigits:2}))}_toggleCheck(t){let s=String(t);this._checklistState={...this._checklistState,[s]:!this._checklistState[s]}}_setFeedback(t){this._feedback=t}async _complete(){if(this._loading||this._photos.uploading)return;this._error="",this._photos.clearError();let t=this.shadowRoot?.querySelector(".restock-expires ms-date-field");if(t?.invalid){t.focus();return}let s={type:"maintenance_supporter/task/complete",entry_id:this.entryId,task_id:this.taskId},e=this._notes.trim();if(e&&(s.notes=e),this._cost){let d=parseFloat(this._cost);isNaN(d)||(s.cost=d)}let n=ot(this._duration);if(n!==null&&(s.duration=n),this.checklist.length>0&&(s.checklist_state=this._checklistState),this.adaptiveEnabled&&(s.feedback=this._feedback),this._photos.photos.length>0&&(s.photo_doc_ids=this._photos.ids),this.viaTagScan&&(s.via_tag_scan=!0),this._completedAt){if(N(this._completedAt)>Date.now()){this._error=o("completed_at_future_error",this.lang);return}s.completed_at=this._completedAt.length===16?`${this._completedAt}:00`:this._completedAt}if(this.readings.length>0){let d={};for(let k of this.readings){let y=(this._readingValues[k.id]??"").trim();if(y==="")continue;let x=parseFloat(y.replace(",","."));isNaN(x)||(d[k.id]=x)}Object.keys(d).length>0&&(s.reading_values=d)}else if(this._readingValue!==""){let d=parseFloat(this._readingValue);isNaN(d)||(s.reading_value=d)}if(this.restockDefault!==null&&this._restockQty.trim()!==""){let d=parseFloat(this._restockQty.replace(",","."));if(!Number.isFinite(d)||d<g[0]||d>g[1]){this._error=this._rangeError(...g);return}s.restock_quantity=d}if(this.restockDefault!==null&&this.restockDated)if(this._restockExpires){let d=this._completedAt?this._completedAt.slice(0,10):S();if(this._restockExpires<d){this._error=o("part_expires_too_early",this.lang);return}s.restock_expires=this._restockExpires}else this.restockShelfLife&&(s.restock_expires=null);if(this.parts.length>0){let d=[];for(let[k,y]of Object.entries(this._usedParts)){let x=this._usedQtyText[k],E=x===void 0?y.quantity:parseFloat(x.replace(",","."));if(!Number.isFinite(E)||E<v[0]||E>v[1]){this._error=this._rangeError(...v);return}d.push({...y,quantity:E})}s.used_parts=d.map(k=>k.entry_id?{part_id:k.part_id,quantity:k.quantity,entry_id:k.entry_id}:{part_id:k.part_id,quantity:k.quantity})}this.rotation&&this._doneBy&&(s.done_by=this._doneBy,q(this.rotation,this._doneBy,!0,A(this.rotation,this._people))!==null&&(s.keep_turn=this._keepsTurn()));let f={entryId:this.entryId,taskId:this.taskId,taskName:this.taskName},c=this.lang;this._saveHoldsPhotos=!0;let b=await K(this,s,{busy:d=>{this._loading=d},lang:c,fallbackKey:"save_error",onError:d=>{this._saveHoldsPhotos&&this._open?this._error=d:j(this,d)}}),_=this._saveHoldsPhotos,p=this._saveUploads;if(this._saveHoldsPhotos=!1,this._saveUploads=null,b===void 0){_?this._open||this._photos.discardOrphans():p?.discard();return}let m=W(b,c);if(m){_?this._close():p?.discard(),this.dispatchEvent(new CustomEvent("hass-notification",{detail:{message:m},bubbles:!0,composed:!0}));return}_&&(this._photos.markAttached(),this._open=!1);let lt={...f,undo:b?.undo===!0};this.dispatchEvent(new CustomEvent("task-completed",{detail:lt}))}_renderReadingField(t,s){let e=this._completedAt?N(this._completedAt):NaN,n=Z(this.readingHistory,t.id,isNaN(e)?void 0:e),f=t.unit||this.readingUnit,c=(this._readingValues[t.id]??"").trim(),b=c===""?NaN:parseFloat(c.replace(",",".")),_=n!==void 0&&!isNaN(b)&&b<n.value,p=n!==void 0?T(n.value,s,{maximumFractionDigits:3}):"";return a`
      <label class="field reading-field">
        <span class="field-label">${t.name}${f?` (${f})`:""}</span>
        <input type="text" inputmode="decimal" class="field-input"
          placeholder=${n!==void 0?o("reading_last",s).replace("{value}",p):""}
          .value=${this._readingValues[t.id]??""}
          @input=${m=>{this._readingValues={...this._readingValues,[t.id]:m.target.value}}} />
        ${_?a`<span class="reading-warn">${o("reading_below_last",s).replace("{value}",p)}</span>`:h}
      </label>`}get _missingRequired(){let t={notes:this._notes.trim()!=="",cost:this._cost.trim()!=="",duration:this._duration.trim()!=="",photo:this._photos.photos.length>0,user:!!this.hass?.user};return this.requiredFields.filter(s=>!t[s])}_demands(t){return this.requiredFields.includes(t)}_req(t){return this._demands(t)?a`<span class="req-mark" aria-hidden="true">*</span>`:h}_restockAdds(){if(this.restockDefault===null)return null;let t=parseFloat(this._restockQty.replace(",","."));return!Number.isFinite(t)||t<=0?null:Math.round(t*(this.restockPackageSize??1)*1e6)/1e6}_purchaseSuggestion(){if(this.restockDefault===null)return null;let t=parseFloat(this._restockQty);return this.restockUnitCost==null||!Number.isFinite(t)||t<=0?null:P(this.restockUnitCost*t)}_partsValues(){let t={booked:null,info:null};if(this.restockDefault!==null||!this.parts.length)return t;for(let s of Object.values(this._usedParts)){let e=this.parts.find(c=>$({part_id:c.id,entry_id:c.entry_id})===$(s)),n=X(e);if(n===null)continue;let f=J(e,this.partsCostMode)==="use"?"booked":"info";t[f]=(t[f]??0)+n*(s.quantity||1)}for(let s of["booked","info"])t[s]!==null&&(t[s]=P(t[s]));return t}_renderCostSuggestion(t){let s=this._purchaseSuggestion();if(this.restockDefault!==null){let c=this.partsCostMode==="use"?a`<div class="cost-note">${o("cost_purchase_use_hint",t)}</div>`:h;if(this._cost.trim()!==""||s==null||s<=0)return c;let b=R(s,this.currencySymbol,t);return a`<button
          type="button"
          class="cost-suggestion"
          @click=${()=>this._cost=String(P(s))}
        >${o("cost_from_parts",t).replace("{amount}",b)}</button>${c}`}let{booked:e,info:n}=this._partsValues(),f=(c,b)=>c!=null&&c>0?a`<div class="cost-note">${o(b,t).replace("{amount}",R(c,this.currencySymbol,t))}</div>`:h;return a`${f(e,"cost_parts_booked")}${f(n,"cost_parts_info")}`}_close(){this._open=!1,!this._saveHoldsPhotos&&this._photos.discardOrphans()}_pickCompletedAt(){this._setCompletedAt(`${B()}:00`)}_setCompletedAt(t){this._completedAt=t,this._restockExpiresAuto&&(this._restockExpires=H(t?t.slice(0,10):S(),this.restockShelfLife))}render(){if(!this._open)return a``;let t=this.lang||U(this.hass),s=this._error||this._photos.errorText(t);return a`
      <ha-dialog open .headerTitle=${Y(`${o("complete_title",t)}${this.taskName}`)} @closed=${this._close}>
        ${G(`${o("complete_title",t)}${this.taskName}`)}
        ${this.phaseLabel?a`<div class="phase-line">${o("phase_current",t)}: ${this.phaseLabel}</div>`:h}
        ${this.requireTagScan&&!this.viaTagScan?a`<div class="scan-required-note">${o("require_tag_scan_hint",t)}</div>`:h}
        <div class="content">
          ${s?it("error",s):h}
          ${this.checklist.length>0?a`
            <div class="checklist-section">
              <label class="checklist-label">${o("checklist",t)}</label>
              ${this.checklist.map((e,n)=>a`
                ${F({cls:"checklist-item",checked:!!this._checklistState[String(n)],onChange:()=>this._toggleCheck(n)},a`<span>${e}</span>`)}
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
                  .value=${w(this._readingValue)}
                  @input=${e=>this._readingValue=e.target.value} />
              </label>`:h}
          ${this.parts.length?a`<div class="used-parts">
                <span class="field-label">${o("complete_parts_used",t)}</span>
                ${this.parts.map(e=>{let n=$({part_id:e.id,entry_id:e.entry_id}),f=this._usedParts[n],c=f!==void 0,b=e.entry_id?{part_id:e.id,quantity:1,entry_id:e.entry_id}:{part_id:e.id,quantity:1};return a`<div class="used-part-row">
                    ${F({cls:"used-part-check",checked:c,onChange:_=>{let p={...this._usedParts};if(_.target.checked)p[n]=p[n]||b;else{delete p[n];let m={...this._usedQtyText};delete m[n],this._usedQtyText=m}this._usedParts=p}},a`<span
                        >${e.name}${e.owner_name?a`<span class="used-part-owner"> (${e.owner_name})</span>`:h}${e.stock!==null&&e.stock!==void 0?` (${z(e.stock,e.unit,t)})`:""}</span
                      >`)}
                    ${c?a`<input class="used-part-qty" type="number" min=${v[0]} max=${v[1]} step="0.01"
                          .value=${w(this._usedQtyText[n]??String(f.quantity))}
                          @input=${_=>{let p=_.target.value;this._usedQtyText={...this._usedQtyText,[n]:p};let m=parseFloat(p.replace(",","."));Number.isFinite(m)&&m>=v[0]&&(this._usedParts={...this._usedParts,[n]:{...b,quantity:m}})}} />`:h}
                  </div>`})}
              </div>`:this.consumesInfo.length?a`<div class="consumes-hint">
                  ${this.consumesInfo.map(e=>a`<div>${e}</div>`)}
                </div>`:h}
          ${this.restockDefault!==null?a`
              <label class="field">
                <span class="field-label">${o("restock_quantity_label",t)}${this.restockPackage?` (\xD7 ${this.restockPackage})`:""}</span>
                <input type="number" step="0.01" min=${g[0]} max=${g[1]} class="field-input"
                  .value=${w(this._restockQty)}
                  @input=${e=>this._restockQty=e.target.value} />
                ${this._restockAdds()!==null?a`<span class="restock-adds">${o("part_bought_adds",t).replace("{qty}",z(this._restockAdds(),this.restockUnit||void 0,t))}</span>`:h}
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
              .value=${w(this._duration)}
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
                  .helper=${Q(t)}
                  @value-changed=${e=>this._setCompletedAt(e.detail.value)}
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
            title=${this._photos.uploading?o("uploading",t):this._missingRequired.length?this._missingRequired.map(e=>o("err_required",t).replace("{field}",o(at[e]??e,t))).join(" \xB7 "):""}
          >
            ${this._loading?o("completing",t):o("complete",t)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};i.styles=[V,st,O,I`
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
