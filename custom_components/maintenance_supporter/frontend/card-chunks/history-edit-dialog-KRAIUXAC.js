/*! maintenance_supporter frontend 2.127.0 */
import"/maintenance_supporter_cardfiles/card-chunks/chunk-JLXEBAXU.js";import{b as j}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CJHT3AWJ.js";import{a as T,b as Q,c as H,d as z}from"/maintenance_supporter_cardfiles/card-chunks/chunk-PIPUFUWV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-VH7UILQ4.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-PRJGRFUS.js";import{a as P,b as N}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FCJCB5MC.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-HBQVOUKP.js";import{b as O}from"/maintenance_supporter_cardfiles/card-chunks/chunk-EJALFHMX.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ABPYFFGS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-4VTKWTO2.js";import{a as E}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6BEKRTYG.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-T5G4MDN5.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-UUOXSWGL.js";import{j as m}from"/maintenance_supporter_cardfiles/card-chunks/chunk-IPPNHEN2.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ZWLHAPYZ.js";import{a as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7QK6ZZCB.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-USXIT7B6.js";import{a as R}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CVDO7SAO.js";import{a as u}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MMEZWOMQ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2PA2BB2X.js";import{a as w}from"/maintenance_supporter_cardfiles/card-chunks/chunk-JBFVORKH.js";import{a as k,b as _}from"/maintenance_supporter_cardfiles/card-chunks/chunk-4N5IAYIN.js";import{H as b,S as x,a as h,b as f,ba as $,e as d,h as c,j as y,w as v,x as a}from"/maintenance_supporter_cardfiles/card-chunks/chunk-6KMV7EZD.js";var l=class extends y{constructor(){super(...arguments);this._open=!1;this._saving=!1;this._error="";this._draft=null;this._originalSnapshot=null;this._partOptions=null;this._partQty={};this._partQtyOriginal="";this._openGen=0;this._photos=new P(this,{entryId:()=>this._draft?.entry_id??"",hass:()=>this.hass});this._photosOriginal="";this._writeHoldsPhotos=!1;this._writeUploads=null;this._readingRows=[];this._readingText={};this._readingsOriginal=""}get _lang(){return v(this.hass)}openEdit(t){this._openGen++,this._writeHoldsPhotos?(this._writeUploads=this._photos.release(),this._writeHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._draft={...t},this._originalSnapshot={...t},this._error="",this._open=!0,this._partOptions=null,this._partQty={},this._partQtyOriginal="",this._photos.reset(t.photo_doc_ids??[]),this._photosOriginal=JSON.stringify(this._photos.ids),this._seedReadings(t),this._loadPartOptions()}_seedReadings(t){let e=[],n=new Set;for(let r of t.readings??[])n.has(r.id)||(n.add(r.id),e.push({id:r.id,name:r.name,unit:r.unit??null}));for(let r of t.reading_values??[])n.has(r.id)||(n.add(r.id),e.push({id:r.id,name:r.name,unit:r.unit??null}));this._readingRows=e;let i={};for(let r of t.reading_values??[])i[r.id]=String(r.value);this._readingText=i,this._readingsOriginal=JSON.stringify(this._readingNumbers())}_readingNumbers(){let t={};for(let e of this._readingRows){let n=(this._readingText[e.id]??"").trim();if(n==="")continue;let i=parseFloat(n.replace(",","."));isNaN(i)||(t[e.id]=i)}return t}async _loadPartOptions(){let t=this._draft;if(!t)return;let e=this._openGen;try{let n=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"});if(e!==this._openGen)return;let i=[];for(let s of n.parts||[]){let p=s.entry_id===t.entry_id,o=s.consumers.some(g=>g.entry_id===t.entry_id&&g.task_id===t.task_id);!p&&!o||i.push({part_id:s.part_id,name:s.name,entry_id:s.entry_id,foreign:!p,object_name:s.object_name})}for(let s of t.used_parts||[]){let p=s.entry_id||t.entry_id;i.some(o=>o.part_id===s.part_id&&o.entry_id===p)||i.push({part_id:s.part_id,name:s.name||s.part_id,entry_id:p,foreign:p!==t.entry_id,object_name:null})}let r={};for(let s of t.used_parts||[])r[`${s.entry_id||t.entry_id}:${s.part_id}`]=s.quantity??1;this._partOptions=i,this._partQty=r,this._partQtyOriginal=this._partSelectionKey()}catch{if(e!==this._openGen)return;this._partOptions=[]}}_partSelectionKey(){return JSON.stringify(Object.entries(this._partQty).filter(([,t])=>t>0).sort(([t],[e])=>t.localeCompare(e)))}close(){this._openGen++,this._open=!1,this._error="",this._draft=null,this._originalSnapshot=null,!this._writeHoldsPhotos&&this._photos.discardOrphans()}_set(t,e){this._draft&&(this._draft={...this._draft,[t]:e})}async _delete(){if(!this._draft||!this._originalSnapshot)return;let t=this._openGen,e=this._lang,i=(this._originalSnapshot.used_parts||[]).filter(o=>o.quantity>0).map(o=>`${x(o.quantity,e)}\xD7 ${o.name||o.part_id}`).join(", ");if(!await j(this.hass,{title:a("history_delete_entry",e),message:i?`${a("history_delete_confirm_entry",e)} ${a("history_delete_returns_parts",e).replace("{parts}",i)}`:a("history_delete_confirm_entry",e),confirmText:a("delete",e),danger:!0})||t!==this._openGen||!this._draft||!this._originalSnapshot)return;let s=this._draft;this._error="";let p=await this._runWs({type:"maintenance_supporter/task/history/delete",entry_id:s.entry_id,task_id:s.task_id,timestamp:this._originalSnapshot.original_timestamp},!1);p&&(this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:s.entry_id,task_id:s.task_id,deleted:!0},bubbles:!0,composed:!0})),p.mine&&this.close())}async _runWs(t,e){this._writeHoldsPhotos=!0;let n=await w(this,t,{busy:s=>{this._saving=s},onError:s=>{this._writeHoldsPhotos&&this._open?this._error=s:O(this,s)}}),i=this._writeHoldsPhotos,r=this._writeUploads;if(this._writeHoldsPhotos=!1,this._writeUploads=null,n===void 0){i?this._open||this._photos.discardOrphans():r?.discard();return}return!i&&!e&&r?.discard(),{mine:i}}async _save(){if(!this._draft||!this._originalSnapshot||this._saving||this._photos.uploading)return;this._error="",this._photos.clearError();let t=this._draft,e=this._originalSnapshot,n={type:"maintenance_supporter/task/history/update",entry_id:t.entry_id,task_id:t.task_id,original_timestamp:e.original_timestamp};if(t.timestamp!==e.timestamp&&(n.timestamp=t.timestamp),t.notes!==e.notes&&(n.notes=t.notes),t.cost!==e.cost&&(n.cost=t.cost),t.duration!==e.duration&&(n.duration=t.duration),t.completed_by!==e.completed_by&&(n.completed_by=t.completed_by),this._partOptions!==null&&this._partSelectionKey()!==this._partQtyOriginal&&(n.used_parts=(this._partOptions||[]).filter(s=>(this._partQty[`${s.entry_id}:${s.part_id}`]||0)>0).map(s=>({part_id:s.part_id,quantity:this._partQty[`${s.entry_id}:${s.part_id}`],...s.foreign?{entry_id:s.entry_id}:{}}))),t.reading_value!==e.reading_value&&(n.reading_value=t.reading_value??null),this._readingRows.length>0&&JSON.stringify(this._readingNumbers())!==this._readingsOriginal){let s=this._readingNumbers(),p={};for(let o of this._readingRows)p[o.id]=s[o.id]??null;n.reading_values=p}if(JSON.stringify(this._photos.ids)!==this._photosOriginal&&(n.photo_doc_ids=this._photos.ids),Object.keys(n).filter(s=>!["type","entry_id","task_id","original_timestamp"].includes(s)).length===0){this.close();return}let r=await this._runWs(n,!0);r&&(r.mine&&this._photos.markAttached(),this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:t.entry_id,task_id:t.task_id,new_timestamp:t.timestamp},bubbles:!0,composed:!0})),r.mine&&this.close())}render(){if(!this._open||!this._draft)return c;let t=this._lang,e=this._draft,n=this._error||this._photos.errorText(t);return H(()=>this.close(),d`
        ${Q()?c:d`<h2>${a("history_edit_title",t)}</h2>`}
        <div class="entry-type">
          <ha-icon icon="mdi:tag-outline"></ha-icon>
          <span>${a(e.type,t)||e.type}</span>
        </div>
        <ms-date-field
          kind="datetime"
          required
          .hass=${this.hass}
          .lang=${t}
          .label=${a("history_edit_timestamp",t)}
          .helper=${$(t)}
          .value=${b(e.timestamp)}
          @value-changed=${i=>{let r=i.detail.value;r&&this._set("timestamp",r)}}
        ></ms-date-field>
        <label>
          <span>${a("notes_label",t)}</span>
          <textarea
            rows="3"
            @input=${i=>{let r=i.target.value;this._set("notes",r||null)}}
            .value=${e.notes??""}></textarea>
        </label>
        <div class="row">
          <div class="cost-field">
            <span>${a("cost",t)}</span>
            <ms-cost-input .lang=${t} .value=${e.cost!=null?String(e.cost):""}
              @value-changed=${i=>{let r=i.detail.value;this._set("cost",r?Number(r):null)}}></ms-cost-input>
          </div>
          <label>
            <span>${a("duration",t)}</span>
            <input type="number" min="0" step="1" inputmode="numeric"
              .value=${u(e.duration!=null?String(e.duration):"")}
              @input=${i=>{this._set("duration",E(i.target.value))}} />
          </label>
        </div>
        ${this._renderReadings(e,t)}
        ${this._partOptions&&this._partOptions.length>0?d`
          <div class="parts-block">
            <span class="parts-title">${a("complete_parts_used",t)}</span>
            ${this._partOptions.map(i=>{let r=`${i.entry_id}:${i.part_id}`,s=this._partQty[r]||0;return d`
                <div class="part-row-edit">
                  ${S({cls:"part-label",checked:s>0,onChange:p=>{let o=p.target.checked;this._partQty={...this._partQty,[r]:o?1:0}}},d`<span>${i.name}${i.foreign&&i.object_name?` (${i.object_name})`:""}</span>`)}
                  ${s>0?d`
                    <input class="part-qty" type="number" min=${m[0]} max=${m[1]} step="0.01"
                      .value=${u(String(s))}
                      @input=${p=>{let o=parseFloat(p.target.value);!isNaN(o)&&o>0&&(this._partQty={...this._partQty,[r]:o})}} />
                  `:c}
                </div>
              `})}
          </div>
        `:c}
        <div class="photos-block">
          <span class="parts-title">${a("completion_photos",t)}</span>
          ${this._photos.photos.length>0?d`
            <div class="photo-strip">
              ${this._photos.photos.map(i=>d`
                <div class="photo-tile">
                  <maintenance-history-photo .hass=${this.hass} .docId=${i.id}></maintenance-history-photo>
                  <button type="button" class="photo-remove" title=${a("remove",t)}
                    @click=${()=>this._photos.remove(i.id)}>✕</button>
                </div>`)}
            </div>`:c}
          ${this._photos.full?d`<span class="photos-hint">${a("photos_limit",t).replace("{max}",String(this._photos.max))}</span>`:d`<ms-photo-picker .lang=${t} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                @files-picked=${i=>this._photos.addFiles(i.detail.files)}
              ></ms-photo-picker>`}
          <span class="photos-hint">${a("history_edit_photos_hint",t)}</span>
        </div>
        ${n?R("error",n):c}
        <div class="actions">
          <ha-button appearance="plain" variant="danger" class="delete-entry" @click=${this._delete} .disabled=${this._saving} title=${a("history_delete_entry",t)}>
            <ha-icon icon="mdi:delete-outline"></ha-icon> ${a("history_delete_entry",t)}
          </ha-button>
          <div class="decide">
            <ha-button appearance="plain" variant="neutral" class="cancel" @click=${this.close} .disabled=${this._saving}>
              ${a("cancel",t)}
            </ha-button>
            <ha-button appearance="accent" class="save" @click=${this._save} .disabled=${this._saving||this._photos.uploading}
              title=${this._photos.uploading?a("uploading",t):""}>
              ${this._saving?a("saving",t):a("save",t)}
            </ha-button>
          </div>
        </div>
    `,{title:a("history_edit_title",t)})}updated(t){t.has("_open")&&this._open&&z(this.shadowRoot)}_renderReadings(t,e){return this._readingRows.length>0?d`
        <div class="readings-block">
          <span class="parts-title">${a("readings_section",e)}</span>
          ${this._readingRows.map(n=>d`
            <label class="reading-row-edit">
              <span class="reading-row-name">${n.name}${n.unit?` (${n.unit})`:""}</span>
              <input type="text" inputmode="decimal" class="reading-row-input"
                .value=${this._readingText[n.id]??""}
                @input=${i=>{this._readingText={...this._readingText,[n.id]:i.target.value}}} />
            </label>
          `)}
        </div>`:t.reading_value==null&&t.task_type!=="reading"&&!t.reading_unit?c:d`
      <label>
        <span>${a("reading_value_label",e)}${t.reading_unit?` (${t.reading_unit})`:""}</span>
        <input type="number" step="any"
          .value=${u(t.reading_value!=null?String(t.reading_value):"")}
          @input=${n=>{let i=n.target.value,r=i===""?NaN:Number(i);this._set("reading_value",isNaN(r)?null:r)}} />
      </label>`}};l.styles=[N,T,f`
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
    /* Two columns only where the cost switch leaves room for its amount. */
    .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 12px; }
    input, textarea {
      padding: 8px 10px; font-size: 14px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color, #444);
      border-radius: var(--ha-border-radius-md, 8px);
      width: 100%; box-sizing: border-box;
      font-family: inherit;
    }
    .delete-entry { margin-inline-end: auto; }
    /* Cancel and Save stay side by side when a phone has no room for three. */
    .decide { display: flex; gap: 8px; margin-inline-start: auto; }
    .delete-entry ha-icon { --mdc-icon-size: 18px; }
    .actions {
      display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end;
      margin-top: 8px;
    }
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
    .part-row-edit .part-label {
      flex: 1; display: flex; flex-direction: row; align-items: center; gap: 8px;
      color: var(--primary-text-color); font-size: 14px;
    }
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
