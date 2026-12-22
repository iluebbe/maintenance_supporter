/*! maintenance_supporter frontend 2.129.0 */
import"/maintenance_supporter_cardfiles/card-chunks/chunk-Y2BO556Q.js";import{b as A}from"/maintenance_supporter_cardfiles/card-chunks/chunk-4VA4PIG2.js";import{a as z,b as j,c as H,d as q}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ET4D2DVW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-QHQQY2WS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-AB2BCHWF.js";import{a as P,b as N}from"/maintenance_supporter_cardfiles/card-chunks/chunk-KAG4U4ZO.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-BGM7CXLA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Q3XTATHA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2CYUVPTE.js";import{a as E}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7BMWHTLA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-VHLTX6DU.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-JWPDTNEK.js";import{j as m}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-MYOMLUDG.js";import{b as S}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UBQDJLZV.js";import{a as R}from"/maintenance_supporter_cardfiles/card-chunks/chunk-42MGNFI4.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7ITZYDCO.js";import{a as Q}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MPIPULCS.js";import{a as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-3FAUIQOT.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2G4TGQ5G.js";import{a as T}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MBBOG3FX.js";import{a as O,b as _}from"/maintenance_supporter_cardfiles/card-chunks/chunk-V7KT5VQ3.js";import{H as $,S as g,T as w,U as y,a as h,b as v,da as k,e as d,h as u,j as x,w as b,x as a}from"/maintenance_supporter_cardfiles/card-chunks/chunk-A7QOK3UK.js";var l=class extends x{constructor(){super(...arguments);this._open=!1;this._saving=!1;this._error="";this._draft=null;this._originalSnapshot=null;this._partOptions=null;this._partQty={};this._costText="";this._readingValueText="";this._partQtyText={};this._partQtyOriginal="";this._openGen=0;this._photos=new P(this,{entryId:()=>this._draft?.entry_id??"",hass:()=>this.hass});this._photosOriginal="";this._writeHoldsPhotos=!1;this._writeUploads=null;this._readingRows=[];this._readingText={};this._readingsOriginal=""}get _lang(){return b(this.hass)}openEdit(t){this._openGen++,this._writeHoldsPhotos?(this._writeUploads=this._photos.release(),this._writeHoldsPhotos=!1):this._open&&this._photos.discardOrphans(),this._draft={...t},this._originalSnapshot={...t},this._error="",this._open=!0,this._partOptions=null,this._partQty={},this._partQtyText={},this._partQtyOriginal="",this._costText=t.cost!=null?String(t.cost):"",this._readingValueText=t.reading_value!=null?String(t.reading_value):"",this._photos.reset(t.photo_doc_ids??[]),this._photosOriginal=JSON.stringify(this._photos.ids),this._seedReadings(t),this._loadPartOptions()}_seedReadings(t){let i=[],s=new Set;for(let r of t.readings??[])s.has(r.id)||(s.add(r.id),i.push({id:r.id,name:r.name,unit:r.unit??null}));for(let r of t.reading_values??[])s.has(r.id)||(s.add(r.id),i.push({id:r.id,name:r.name,unit:r.unit??null}));this._readingRows=i;let e={};for(let r of t.reading_values??[])e[r.id]=w(r.value,this._lang);this._readingText=e,this._readingsOriginal=JSON.stringify(this._readingNumbers())}_readingNumbers(){let t={};for(let i of this._readingRows){let s=(this._readingText[i.id]??"").trim();if(s==="")continue;let e=y(s,this._lang);e!==null&&(t[i.id]=e)}return t}_typedError(){let t=this._lang;for(let i of this._readingRows){let s=(this._readingText[i.id]??"").trim();if(s!==""&&y(s,t)===null)return a("err_invalid_value",t).replace("{field}",()=>i.name)}for(let[i,s]of Object.entries(this._partQtyText)){if(!(this._partQty[i]>0))continue;let e=parseFloat(s);if(!(e>=m[0]&&e<=m[1]))return a("settings_value_out_of_range",t).replace("{min}",g(m[0],t)).replace("{max}",g(m[1],t))}return null}async _loadPartOptions(){let t=this._draft;if(!t)return;let i=this._openGen;try{let s=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/parts/overview"});if(i!==this._openGen)return;let e=[];for(let n of s.parts||[]){let o=n.entry_id===t.entry_id,p=n.consumers.some(c=>c.entry_id===t.entry_id&&c.task_id===t.task_id);!o&&!p||e.push({part_id:n.part_id,name:n.name,entry_id:n.entry_id,foreign:!o,object_name:n.object_name})}for(let n of t.used_parts||[]){let o=n.entry_id||t.entry_id;e.some(p=>p.part_id===n.part_id&&p.entry_id===o)||e.push({part_id:n.part_id,name:n.name||n.part_id,entry_id:o,foreign:o!==t.entry_id,object_name:null})}let r={};for(let n of t.used_parts||[])r[`${n.entry_id||t.entry_id}:${n.part_id}`]=n.quantity??1;this._partOptions=e,this._partQty=r,this._partQtyOriginal=this._partSelectionKey()}catch{if(i!==this._openGen)return;this._partOptions=[]}}_partSelectionKey(){return JSON.stringify(Object.entries(this._partQty).filter(([,t])=>t>0).sort(([t],[i])=>t.localeCompare(i)))}close(){this._openGen++,this._open=!1,this._error="",this._draft=null,this._originalSnapshot=null,!this._writeHoldsPhotos&&this._photos.discardOrphans()}_set(t,i){this._draft&&(this._draft={...this._draft,[t]:i})}async _delete(){if(!this._draft||!this._originalSnapshot)return;let t=this._openGen,i=this._lang,e=(this._originalSnapshot.used_parts||[]).filter(p=>p.quantity>0).map(p=>`${g(p.quantity,i)}\xD7 ${p.name||p.part_id}`).join(", ");if(!await A(this.hass,{title:a("history_delete_entry",i),message:e?`${a("history_delete_confirm_entry",i)} ${a("history_delete_returns_parts",i).replace("{parts}",e)}`:a("history_delete_confirm_entry",i),confirmText:a("delete",i),danger:!0})||t!==this._openGen||!this._draft||!this._originalSnapshot)return;let n=this._draft;this._error="";let o=await this._runWs({type:"maintenance_supporter/task/history/delete",entry_id:n.entry_id,task_id:n.task_id,timestamp:this._originalSnapshot.original_timestamp},!1);o&&(this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:n.entry_id,task_id:n.task_id,deleted:!0},bubbles:!0,composed:!0})),o.mine&&this.close())}async _runWs(t,i){this._writeHoldsPhotos=!0;let s=await T(this,t,{busy:n=>{this._saving=n},onError:n=>{this._writeHoldsPhotos&&this._open?this._error=n:S(this,n)}}),e=this._writeHoldsPhotos,r=this._writeUploads;if(this._writeHoldsPhotos=!1,this._writeUploads=null,s===void 0){e?this._open||this._photos.discardOrphans():r?.discard();return}return!e&&!i&&r?.discard(),{mine:e}}async _save(){if(!this._draft||!this._originalSnapshot||this._saving||this._photos.uploading)return;this._error="",this._photos.clearError();let t=this._typedError();if(t!==null){this._error=t;return}let i=this._draft,s=this._originalSnapshot,e={type:"maintenance_supporter/task/history/update",entry_id:i.entry_id,task_id:i.task_id,original_timestamp:s.original_timestamp};if(i.timestamp!==s.timestamp&&(e.timestamp=i.timestamp),i.notes!==s.notes&&(e.notes=i.notes),i.cost!==s.cost&&(e.cost=i.cost),i.duration!==s.duration&&(e.duration=i.duration),i.completed_by!==s.completed_by&&(e.completed_by=i.completed_by),this._partOptions!==null&&this._partSelectionKey()!==this._partQtyOriginal&&(e.used_parts=(this._partOptions||[]).filter(o=>(this._partQty[`${o.entry_id}:${o.part_id}`]||0)>0).map(o=>({part_id:o.part_id,quantity:this._partQty[`${o.entry_id}:${o.part_id}`],...o.foreign?{entry_id:o.entry_id}:{}}))),i.reading_value!==s.reading_value&&(e.reading_value=i.reading_value??null),this._readingRows.length>0&&JSON.stringify(this._readingNumbers())!==this._readingsOriginal){let o=this._readingNumbers(),p={};for(let c of this._readingRows)p[c.id]=o[c.id]??null;e.reading_values=p}if(JSON.stringify(this._photos.ids)!==this._photosOriginal&&(e.photo_doc_ids=this._photos.ids),Object.keys(e).filter(o=>!["type","entry_id","task_id","original_timestamp"].includes(o)).length===0){this.close();return}let n=await this._runWs(e,!0);n&&(n.mine&&this._photos.markAttached(),this.dispatchEvent(new CustomEvent("history-entry-saved",{detail:{entry_id:i.entry_id,task_id:i.task_id,new_timestamp:i.timestamp},bubbles:!0,composed:!0})),n.mine&&this.close())}render(){if(!this._open||!this._draft)return u;let t=this._lang,i=this._draft,s=this._error||this._photos.errorText(t);return H(()=>this.close(),d`
        ${j()?u:d`<h2>${a("history_edit_title",t)}</h2>`}
        <div class="entry-type">
          <ha-icon icon="mdi:tag-outline"></ha-icon>
          <span>${a(i.type,t)||i.type}</span>
        </div>
        <ms-date-field
          kind="datetime"
          required
          .hass=${this.hass}
          .lang=${t}
          .label=${a("history_edit_timestamp",t)}
          .helper=${k(t)}
          .value=${$(i.timestamp)}
          @value-changed=${e=>{let r=e.detail.value;r&&this._set("timestamp",r)}}
        ></ms-date-field>
        <label>
          <span>${a("notes_label",t)}</span>
          <textarea
            rows="3"
            @input=${e=>{let r=e.target.value;this._set("notes",r||null)}}
            .value=${i.notes??""}></textarea>
        </label>
        <div class="row">
          <div class="cost-field">
            <span>${a("cost",t)}</span>
            <ms-cost-input .lang=${t} .value=${this._costText}
              @value-changed=${e=>{let r=e.detail.value;this._costText=r,this._set("cost",r?Number(r):null)}}></ms-cost-input>
          </div>
          <label>
            <span>${a("duration",t)}</span>
            <input type="number" min="0" step="1" inputmode="numeric"
              .value=${f(i.duration!=null?String(i.duration):"")}
              @input=${e=>{this._set("duration",E(e.target.value))}} />
          </label>
        </div>
        ${this._renderReadings(i,t)}
        ${this._partOptions&&this._partOptions.length>0?d`
          <div class="parts-block">
            <span class="parts-title">${a("complete_parts_used",t)}</span>
            ${this._partOptions.map(e=>{let r=`${e.entry_id}:${e.part_id}`,n=this._partQty[r]||0;return d`
                <div class="part-row-edit">
                  ${R({cls:"part-label",checked:n>0,onChange:o=>{let p=o.target.checked;this._partQty={...this._partQty,[r]:p?1:0};let{[r]:c,...C}=this._partQtyText;this._partQtyText=C}},d`<span>${e.name}${e.foreign&&e.object_name?` (${e.object_name})`:""}</span>`)}
                  ${n>0?d`
                    <input class="part-qty" type="number" min=${m[0]} max=${m[1]} step="0.01"
                      .value=${f(this._partQtyText[r]??String(n))}
                      @input=${o=>{let p=o.target.value;this._partQtyText={...this._partQtyText,[r]:p};let c=parseFloat(p);!isNaN(c)&&c>0&&(this._partQty={...this._partQty,[r]:c})}} />
                  `:u}
                </div>
              `})}
          </div>
        `:u}
        <div class="photos-block">
          <span class="parts-title">${a("completion_photos",t)}</span>
          ${this._photos.photos.length>0?d`
            <div class="photo-strip">
              ${this._photos.photos.map(e=>d`
                <div class="photo-tile">
                  <maintenance-history-photo .hass=${this.hass} .docId=${e.id}></maintenance-history-photo>
                  <button type="button" class="photo-remove" title=${a("remove",t)}
                    @click=${()=>this._photos.remove(e.id)}>✕</button>
                </div>`)}
            </div>`:u}
          ${this._photos.full?d`<span class="photos-hint">${a("photos_limit",t).replace("{max}",String(this._photos.max))}</span>`:d`<ms-photo-picker .lang=${t} .busy=${this._photos.uploading} .remaining=${this._photos.remaining}
                @files-picked=${e=>this._photos.addFiles(e.detail.files)}
              ></ms-photo-picker>`}
          <span class="photos-hint">${a("history_edit_photos_hint",t)}</span>
        </div>
        ${s?Q("error",s):u}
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
    `,{title:a("history_edit_title",t)})}updated(t){t.has("_open")&&this._open&&q(this.shadowRoot)}_renderReadings(t,i){return this._readingRows.length>0?d`
        <div class="readings-block">
          <span class="parts-title">${a("readings_section",i)}</span>
          ${this._readingRows.map(s=>d`
            <label class="reading-row-edit">
              <span class="reading-row-name">${s.name}${s.unit?` (${s.unit})`:""}</span>
              <input type="text" inputmode="decimal" class="reading-row-input"
                .value=${this._readingText[s.id]??""}
                @input=${e=>{this._readingText={...this._readingText,[s.id]:e.target.value}}} />
            </label>
          `)}
        </div>`:t.reading_value==null&&t.task_type!=="reading"&&!t.reading_unit?u:d`
      <label>
        <span>${a("reading_value_label",i)}${t.reading_unit?` (${t.reading_unit})`:""}</span>
        <input type="number" step="any"
          .value=${f(this._readingValueText)}
          @input=${s=>{let e=s.target.value;this._readingValueText=e;let r=e===""?NaN:Number(e);this._set("reading_value",isNaN(r)?null:r)}} />
      </label>`}};l.styles=[N,z,v`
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
  `],h([O({attribute:!1})],l.prototype,"hass",2),h([_()],l.prototype,"_open",2),h([_()],l.prototype,"_saving",2),h([_()],l.prototype,"_error",2),h([_()],l.prototype,"_draft",2),h([_()],l.prototype,"_partOptions",2),h([_()],l.prototype,"_partQty",2),h([_()],l.prototype,"_costText",2),h([_()],l.prototype,"_readingValueText",2),h([_()],l.prototype,"_partQtyText",2),h([_()],l.prototype,"_readingRows",2),h([_()],l.prototype,"_readingText",2);customElements.get("maintenance-history-edit-dialog")||customElements.define("maintenance-history-edit-dialog",l);export{l as MaintenanceHistoryEditDialog};
