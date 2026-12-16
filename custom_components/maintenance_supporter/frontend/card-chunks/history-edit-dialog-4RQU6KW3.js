/*! maintenance_supporter frontend 2.127.0 */
import"/maintenance_supporter_cardfiles/card-chunks/chunk-UNDH6MVT.js";import{a as N,b as T,c as Q,d as H,f as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-KERHPSQX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Q7PIT5F5.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-IZQ3FKV4.js";import{a as E,b as P}from"/maintenance_supporter_cardfiles/card-chunks/chunk-WTJUYBFC.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-DXOCIG7I.js";import{b as O}from"/maintenance_supporter_cardfiles/card-chunks/chunk-EJALFHMX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ABPYFFGS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import{a as R}from"/maintenance_supporter_cardfiles/card-chunks/chunk-PW76ITRR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-NT66EHLS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-CHJHDMP6.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-PE43NHAJ.js";import{j as m}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-OEZCU2JV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-XXODFWXS.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ZIS2CM25.js";import{a as u}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CNE334HI.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-6WK25G27.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-OKLNURA2.js";import{a as w}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FC4PXC23.js";import{a as k,b as _}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SF6FMV77.js";import{H as b,S as x,a as h,b as f,ba as $,e as p,h as c,j as y,w as v,x as o}from"/maintenance_supporter_cardfiles/card-chunks/chunk-W27Z6IGR.js";var l=class extends y{constructor(){super(...arguments);this._open=!1;this._saving=!1;this._error="";this._draft=null;this._originalSnapshot=null;this._partOptions=null;this._partQty={};this._partQtyOriginal="";this._openGen=0;this._photos=new E(this,{entryId:()=>this._draft?.entry_id??"",hass:()=>this.hass});this._photosOriginal="";this._writeHoldsPhotos=!1;this._writeUploads=null;this._readingRows=[];this._readingText={};this._readingsOriginal=""}get _lang(){return v(this.hass)}openEdit(t){this._openGen++,this._writeHoldsPhotos?(this._writeUploads=this._photos.release(),this._writeHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._draft={...t},this._originalSnapshot={...t},this._error="",this._open=!0,this._partOptions=null,this._partQty={},this._partQtyOriginal="",this._photos.reset(t.photo_doc_ids??[]),this._photosOriginal=JSON.stringify(this._photos.ids),this._seedReadings(t),this._loadPartOptions()}_seedReadings(t){let e=[],n=new Set;for(let s of t.readings??[])n.has(s.id)||(n.add(s.id),e.push({id:s.id,name:s.name,unit:s.unit??null}));for(let s of t.reading_values??[])n.has(s.id)||(n.add(s.id),e.push({id:s.id,name:s.name,unit:s.unit??null}));this._readingRows=e;let i={};for(let s of t.reading_values??[])i[s.id]=String(s.value);this._readingText=i,this._readingsOriginal=JSON.stringify(this._readingNumbers())}_readingNumbers(){let t={};for(let e of this._readingRows){let n=(this._readingText[e.id]??"").trim();if(n==="")continue;let i=parseFloat(n.replace(",","."));isNaN(i)||(t[e.id]=i)}return t}async _loadPartOptions(){let t=this._draft;if(!t)return;let e=this._openGen;try{let n=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"});if(e!==this._openGen)return;let i=[];for(let r of n.parts||[]){let d=r.entry_id===t.entry_id,a=r.consumers.some(g=>g.entry_id===t.entry_id&&g.task_id===t.task_id);!d&&!a||i.push({part_id:r.part_id,name:r.name,entry_id:r.entry_id,foreign:!d,object_name:r.object_name})}for(let r of t.used_parts||[]){let d=r.entry_id||t.entry_id;i.some(a=>a.part_id===r.part_id&&a.entry_id===d)||i.push({part_id:r.part_id,name:r.name||r.part_id,entry_id:d,foreign:d!==t.entry_id,object_name:null})}let s={};for(let r of t.used_parts||[])s[`${r.entry_id||t.entry_id}:${r.part_id}`]=r.quantity??1;this._partOptions=i,this._partQty=s,this._partQtyOriginal=this._partSelectionKey()}catch{if(e!==this._openGen)return;this._partOptions=[]}}_partSelectionKey(){return JSON.stringify(Object.entries(this._partQty).filter(([,t])=>t>0).sort(([t],[e])=>t.localeCompare(e)))}close(){this._openGen++,this._open=!1,this._error="",this._draft=null,this._originalSnapshot=null,!this._writeHoldsPhotos&&this._photos.discardOrphans()}_set(t,e){this._draft&&(this._draft={...this._draft,[t]:e})}async _delete(){if(!this._draft||!this._originalSnapshot)return;let t=this._openGen,e=this._lang,i=(this._originalSnapshot.used_parts||[]).filter(a=>a.quantity>0).map(a=>`${x(a.quantity,e)}\xD7 ${a.name||a.part_id}`).join(", ");if(!await z(this.hass,{title:o("history_delete_entry",e),message:i?`${o("history_delete_confirm_entry",e)} ${o("history_delete_returns_parts",e).replace("{parts}",i)}`:o("history_delete_confirm_entry",e),confirmText:o("delete",e),danger:!0})||t!==this._openGen||!this._draft||!this._originalSnapshot)return;let r=this._draft;this._error="";let d=await this._runWs({type:"maintenance_supporter/task/history/delete",entry_id:r.entry_id,task_id:r.task_id,timestamp:this._originalSnapshot.original_timestamp},!1);d&&(this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:r.entry_id,task_id:r.task_id,deleted:!0},bubbles:!0,composed:!0})),d.mine&&this.close())}async _runWs(t,e){this._writeHoldsPhotos=!0;let n=await w(this,t,{busy:r=>{this._saving=r},onError:r=>{this._writeHoldsPhotos&&this._open?this._error=r:O(this,r)}}),i=this._writeHoldsPhotos,s=this._writeUploads;if(this._writeHoldsPhotos=!1,this._writeUploads=null,n===void 0){i?this._open||this._photos.discardOrphans():s?.discard();return}return!i&&!e&&s?.discard(),{mine:i}}async _save(){if(!this._draft||!this._originalSnapshot||this._saving||this._photos.uploading)return;this._error="",this._photos.clearError();let t=this._draft,e=this._originalSnapshot,n={type:"maintenance_supporter/task/history/update",entry_id:t.entry_id,task_id:t.task_id,original_timestamp:e.original_timestamp};if(t.timestamp!==e.timestamp&&(n.timestamp=t.timestamp),t.notes!==e.notes&&(n.notes=t.notes),t.cost!==e.cost&&(n.cost=t.cost),t.duration!==e.duration&&(n.duration=t.duration),t.completed_by!==e.completed_by&&(n.completed_by=t.completed_by),this._partOptions!==null&&this._partSelectionKey()!==this._partQtyOriginal&&(n.used_parts=(this._partOptions||[]).filter(r=>(this._partQty[`${r.entry_id}:${r.part_id}`]||0)>0).map(r=>({part_id:r.part_id,quantity:this._partQty[`${r.entry_id}:${r.part_id}`],...r.foreign?{entry_id:r.entry_id}:{}}))),t.reading_value!==e.reading_value&&(n.reading_value=t.reading_value??null),this._readingRows.length>0&&JSON.stringify(this._readingNumbers())!==this._readingsOriginal){let r=this._readingNumbers(),d={};for(let a of this._readingRows)d[a.id]=r[a.id]??null;n.reading_values=d}if(JSON.stringify(this._photos.ids)!==this._photosOriginal&&(n.photo_doc_ids=this._photos.ids),Object.keys(n).filter(r=>!["type","entry_id","task_id","original_timestamp"].includes(r)).length===0){this.close();return}let s=await this._runWs(n,!0);s&&(s.mine&&this._photos.markAttached(),this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:t.entry_id,task_id:t.task_id,new_timestamp:t.timestamp},bubbles:!0,composed:!0})),s.mine&&this.close())}render(){if(!this._open||!this._draft)return c;let t=this._lang,e=this._draft,n=this._error||this._photos.errorText(t);return Q(()=>this.close(),p`
        ${T()?c:p`<h2>${o("history_edit_title",t)}</h2>`}
        <div class="entry-type">
          <ha-icon icon="mdi:tag-outline"></ha-icon>
          <span>${o(e.type,t)||e.type}</span>
        </div>
        <ms-date-field
          kind="datetime"
          required
          .hass=${this.hass}
          .lang=${t}
          .label=${o("history_edit_timestamp",t)}
          .helper=${$(t)}
          .value=${b(e.timestamp)}
          @value-changed=${i=>{let s=i.detail.value;s&&this._set("timestamp",s)}}
        ></ms-date-field>
        <label>
          <span>${o("notes_label",t)}</span>
          <textarea
            rows="3"
            @input=${i=>{let s=i.target.value;this._set("notes",s||null)}}
            .value=${e.notes??""}></textarea>
        </label>
        <div class="row">
          <div class="cost-field">
            <span>${o("cost",t)}</span>
            <ms-cost-input .lang=${t} .value=${e.cost!=null?String(e.cost):""}
              @value-changed=${i=>{let s=i.detail.value;this._set("cost",s?Number(s):null)}}></ms-cost-input>
          </div>
          <label>
            <span>${o("duration",t)}</span>
            <input type="number" min="0" step="1" inputmode="numeric"
              .value=${u(e.duration!=null?String(e.duration):"")}
              @input=${i=>{this._set("duration",R(i.target.value))}} />
          </label>
        </div>
        ${this._renderReadings(e,t)}
        ${this._partOptions&&this._partOptions.length>0?p`
          <div class="parts-block">
            <span class="parts-title">${o("complete_parts_used",t)}</span>
            ${this._partOptions.map(i=>{let s=`${i.entry_id}:${i.part_id}`,r=this._partQty[s]||0;return p`
                <label class="part-row-edit">
                  <input type="checkbox" .checked=${r>0}
                    @change=${d=>{let a=d.target.checked;this._partQty={...this._partQty,[s]:a?1:0}}} />
                  <span class="part-label">${i.name}${i.foreign&&i.object_name?` (${i.object_name})`:""}</span>
                  ${r>0?p`
                    <input class="part-qty" type="number" min=${m[0]} max=${m[1]} step="0.01"
                      .value=${u(String(r))}
                      @input=${d=>{let a=parseFloat(d.target.value);!isNaN(a)&&a>0&&(this._partQty={...this._partQty,[s]:a})}} />
                  `:c}
                </label>
              `})}
          </div>
        `:c}
        <div class="photos-block">
          <span class="parts-title">${o("completion_photos",t)}</span>
          ${this._photos.photos.length>0?p`
            <div class="photo-strip">
              ${this._photos.photos.map(i=>p`
                <div class="photo-tile">
                  <maintenance-history-photo .hass=${this.hass} .docId=${i.id}></maintenance-history-photo>
                  <button type="button" class="photo-remove" title=${o("remove",t)}
                    @click=${()=>this._photos.remove(i.id)}>✕</button>
                </div>`)}
            </div>`:c}
          ${this._photos.full?p`<span class="photos-hint">${o("photos_limit",t).replace("{max}",String(this._photos.max))}</span>`:p`<ms-photo-picker .lang=${t} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                @files-picked=${i=>this._photos.addFiles(i.detail.files)}
              ></ms-photo-picker>`}
          <span class="photos-hint">${o("history_edit_photos_hint",t)}</span>
        </div>
        ${n?S("error",n):c}
        <div class="actions">
          <button class="delete-entry" @click=${this._delete} ?disabled=${this._saving} title=${o("history_delete_entry",t)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon> ${o("history_delete_entry",t)}
          </button>
          <button class="cancel" @click=${this.close} ?disabled=${this._saving}>
            ${o("cancel",t)}
          </button>
          <button class="save" @click=${this._save} ?disabled=${this._saving||this._photos.uploading}
            title=${this._photos.uploading?o("uploading",t):""}>
            ${this._saving?o("saving",t):o("save",t)}
          </button>
        </div>
    `,{title:o("history_edit_title",t)})}updated(t){t.has("_open")&&this._open&&H(this.shadowRoot)}_renderReadings(t,e){return this._readingRows.length>0?p`
        <div class="readings-block">
          <span class="parts-title">${o("readings_section",e)}</span>
          ${this._readingRows.map(n=>p`
            <label class="reading-row-edit">
              <span class="reading-row-name">${n.name}${n.unit?` (${n.unit})`:""}</span>
              <input type="text" inputmode="decimal" class="reading-row-input"
                .value=${this._readingText[n.id]??""}
                @input=${i=>{this._readingText={...this._readingText,[n.id]:i.target.value}}} />
            </label>
          `)}
        </div>`:t.reading_value==null&&t.task_type!=="reading"&&!t.reading_unit?c:p`
      <label>
        <span>${o("reading_value_label",e)}${t.reading_unit?` (${t.reading_unit})`:""}</span>
        <input type="number" step="any"
          .value=${u(t.reading_value!=null?String(t.reading_value):"")}
          @input=${n=>{let i=n.target.value,s=i===""?NaN:Number(i);this._set("reading_value",isNaN(s)?null:s)}} />
      </label>`}};l.styles=[P,N,f`
    :host { display: contents; --ms-modal-max-height: 90vh; --ms-modal-gap: 12px; }
    h2 { margin: 0; font-size: 18px; font-weight: 500; }
    .entry-type {
      display: flex; align-items: center; gap: 6px;
      color: var(--secondary-text-color); font-size: 13px;
    }
    /* #216 consistency pass: the field label of ms-textfield / ms-date-field
       (12 px, 500, secondary) — this dialog's were 13 px, normal weight. */
    label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    label:not([class]) > span,
    .cost-field > span { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
    .cost-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    input, textarea {
      padding: 8px 10px; font-size: 14px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px);
      width: 100%; box-sizing: border-box;
      font-family: inherit;
    }
    .delete-entry { margin-right: auto; color: var(--error-color, #d32f2f); background: transparent; border: 1px solid var(--error-color, #d32f2f); border-radius: var(--ha-border-radius-md, 8px); padding: 6px 10px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
    .delete-entry ha-icon { --mdc-icon-size: 18px; }
    .actions {
      display: flex; gap: 8px; justify-content: flex-end;
      margin-top: 8px;
    }
    button {
      padding: 8px 16px; font-size: 14px;
      border-radius: var(--ha-border-radius-md, 8px); cursor: pointer;
      border: none; font-weight: 500;
    }
    button.cancel {
      background: transparent;
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color);
    }
    button.save {
      background: var(--primary-color);
      color: var(--text-primary-color, white);
    }
    button[disabled] { opacity: 0.5; cursor: wait; }
    .error {
      color: var(--error-color, #d32f2f);
      font-size: 13px; padding: 8px;
      background: rgba(211,47,47,0.1);
      border-radius: var(--ha-border-radius-md, 8px);
    }
    /* #130: parts on the entry */
    .parts-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .parts-title { color: var(--secondary-text-color); font-size: 12px; font-weight: 500; }
    .part-row-edit {
      display: flex; flex-direction: row; align-items: center; gap: 8px;
      font-size: 14px;
    }
    .part-row-edit input[type="checkbox"] { width: auto; }
    .part-label { flex: 1; color: var(--primary-text-color); }
    .part-qty { width: 76px; }
    /* #161 phase 2: readings on the entry */
    .readings-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .reading-row-edit {
      display: flex; flex-direction: row; align-items: center; gap: 8px;
      font-size: 14px;
    }
    .reading-row-name { flex: 1; color: var(--primary-text-color); min-width: 0; }
    .reading-row-input { width: 140px; font-variant-numeric: tabular-nums; }
    /* #161: photos on the entry */
    .photos-block {
      display: flex; flex-direction: column; gap: 6px;
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px); padding: 8px;
    }
    .photo-strip { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 6px; }
    .photo-tile { position: relative; width: fit-content; }
    .photo-remove {
      position: absolute; top: -4px; right: -8px;
      width: 22px; height: 22px; border-radius: 50%; border: none;
      background: var(--error-color, #db4437); color: #fff;
      cursor: pointer; font-size: 11px; line-height: 1; padding: 0;
    }
    /* the camera / gallery pickers come from photoPickerStyles (ms-photo-picker) */
    .photos-hint { font-size: 12px; color: var(--secondary-text-color); }
  `],h([k({attribute:!1})],l.prototype,"hass",2),h([_()],l.prototype,"_open",2),h([_()],l.prototype,"_saving",2),h([_()],l.prototype,"_error",2),h([_()],l.prototype,"_draft",2),h([_()],l.prototype,"_partOptions",2),h([_()],l.prototype,"_partQty",2),h([_()],l.prototype,"_readingRows",2),h([_()],l.prototype,"_readingText",2);customElements.get("maintenance-history-edit-dialog")||customElements.define("maintenance-history-edit-dialog",l);export{l as MaintenanceHistoryEditDialog};
