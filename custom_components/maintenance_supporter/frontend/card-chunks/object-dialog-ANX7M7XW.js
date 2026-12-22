/*! maintenance_supporter frontend 2.129.0 */
import{a as b,c as x,d as I}from"/maintenance_supporter_cardfiles/card-chunks/chunk-5HQ63ZJQ.js";import{b as T,c as C}from"/maintenance_supporter_cardfiles/card-chunks/chunk-S435DVOZ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-BI2OUXPJ.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-E7GSF3AX.js";import{a as k}from"/maintenance_supporter_cardfiles/card-chunks/chunk-62HRAKGM.js";import{a as m,b as v,d as u}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MYOMLUDG.js";import{b as y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-UBQDJLZV.js";import{a as E}from"/maintenance_supporter_cardfiles/card-chunks/chunk-42MGNFI4.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7ITZYDCO.js";import{a as p,b as w}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MPIPULCS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-3FAUIQOT.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2G4TGQ5G.js";import{a as h}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MBBOG3FX.js";import{a as _,b as n}from"/maintenance_supporter_cardfiles/card-chunks/chunk-V7KT5VQ3.js";import{a as s,b as f,e as o,h as d,j as $,w as g,x as i}from"/maintenance_supporter_cardfiles/card-chunks/chunk-A7QOK3UK.js";var r=class extends ${constructor(){super(...arguments);this.objects=[];this.placesEnabled=!1;this._open=!1;this._loading=!1;this._error="";this._name="";this._manufacturer="";this._model="";this._serialNumber="";this._areaId="";this._installationDate="";this._warrantyExpiry="";this._documentationUrl="";this._notes="";this._haDeviceId="";this._parentEntryId="";this._place="";this._remindOnSite=!1;this._mirrorTodo=[];this._entryId=null;this._replacing=!1;this._oldDeviceId="";this._replaceDevice="keep";this._session=0}_begin(){this._session++,this._loading=!1,this._error=""}_sending(e){let a=this._session,t=()=>a===this._session;return{mine:t,feedback:{busy:l=>{t()&&(this._loading=l)},fallbackKey:"save_error",onError:l=>{t()?this._error=l:y(this,`${e}: ${l}`)}}}}get _lang(){return g(this.hass)}openCreate(e=""){this._begin(),this._entryId=null,this._name="",this._manufacturer="",this._model="",this._serialNumber="",this._areaId="",this._installationDate="",this._warrantyExpiry="",this._documentationUrl="",this._notes="",this._haDeviceId="",this._parentEntryId=e,this._place="",this._remindOnSite=!1,this._mirrorTodo=[],this._replacing=!1,this._open=!0}openReplace(e,a){this._begin(),this._entryId=e,this._replacing=!0,this._name=a.name||"",this._oldDeviceId=a.ha_device_id||"",this._haDeviceId="",this._replaceDevice="keep",this._open=!0}openEdit(e,a){this._begin(),this._entryId=e,this._name=a.name||"",this._manufacturer=a.manufacturer||"",this._model=a.model||"",this._serialNumber=a.serial_number||"",this._areaId=a.area_id||"",this._installationDate=a.installation_date||"",this._warrantyExpiry=a.warranty_expiry||"",this._documentationUrl=a.documentation_url||"",this._notes=a.notes||"",this._haDeviceId=a.ha_device_id||"",this._parentEntryId=a.parent_entry_id||"",this._place=a.place||"",this._remindOnSite=!!a.remind_on_site,this._mirrorTodo=[...a.mirror_todo_entities??[]],this._replacing=!1,this._open=!0}async _replace(){if(this._loading||!this._entryId)return;let e={type:"maintenance_supporter/object/replace",entry_id:this._entryId,name:this._name.trim()||null};this._oldDeviceId?(this._replaceDevice==="other"&&(e.ha_device_id=this._haDeviceId),this._replaceDevice==="none"&&(e.ha_device_id=null)):this._haDeviceId&&(e.ha_device_id=this._haDeviceId),this._error="";let{mine:a,feedback:t}=this._sending(this._name.trim()),l=await h(this,e,t);l!==void 0&&(a()&&(this._open=!1),this.dispatchEvent(new CustomEvent("object-replaced",{detail:{entry_id:l?.entry_id,device_swap:l?.device_swap}})))}_deviceName(e){let t=this.hass?.devices?.[e];return t?.name_by_user||t?.name||e}_deviceSelector(e){return o`<ha-form
      .hass=${this.hass}
      .data=${{device:this._haDeviceId||void 0}}
      .schema=${[{name:"device",selector:{device:{}}}]}
      .computeLabel=${()=>e}
      @value-changed=${a=>this._haDeviceId=a.detail.value?.device||""}
    ></ha-form>`}_renderReplace(){let e=this._lang,a=(l,c)=>o`<label class="radio-row">
      <input
        type="radio"
        name="replace-device"
        .checked=${this._replaceDevice===l}
        @change=${()=>{this._replaceDevice=l}}
      />
      <span>${c}</span>
    </label>`,t=this._replaceDevice==="other"&&!this._haDeviceId;return o`
      <ha-dialog open .headerTitle=${m(i("replace_object",e))} .accessibleLabel=${v(i("replace_object",e))} @closed=${this._close}>
        ${u(i("replace_object",e))}
        <div class="content">
          ${this._error?p("error",this._error):d}
          <div class="hint">${i("replace_object_prompt",e)}</div>
          <ms-textfield
            label="${i("replace_name_label",e)}"
            .value=${this._name}
            @input=${l=>this._name=l.target.value}
          ></ms-textfield>
          ${this._oldDeviceId?o`<div class="radio-group" role="radiogroup" aria-label=${i("replace_device_heading",e)}>
                <div class="textarea-label">${i("replace_device_heading",e)}</div>
                ${a("keep",i("replace_device_keep",e).replace("{device}",this._deviceName(this._oldDeviceId)))}
                ${this._replaceDevice==="keep"?o`<div class="hint">${i("replace_device_keep_hint",e)}</div>`:d}
                ${a("other",i("replace_device_other",e))}
                ${this._replaceDevice==="other"?o`${this._deviceSelector(i("replace_device_pick",e))}
                      <div class="hint">${i("replace_device_other_hint",e)}</div>`:d}
                ${a("none",i("replace_device_none",e))}
              </div>`:this._deviceSelector(i("link_device_optional",e))}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${i("cancel",e)}
          </ha-button>
          <ha-button @click=${this._replace} .disabled=${this._loading||t}>
            ${this._loading?i("saving",e):i("replace_object",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}_renderPlace(e){let a=!!this._place&&!this.hass?.states?.[this._place];return o`
      <ha-form
        .hass=${this.hass}
        .data=${{place:this._place||void 0}}
        .schema=${[{name:"place",selector:{entity:{domain:"zone"}}}]}
        .computeLabel=${()=>i("place_optional",e)}
        @value-changed=${t=>{this._place=t.detail.value?.place||"",this._place||(this._remindOnSite=!1)}}
      ></ha-form>
      ${a?o`<div class="place-missing">${i("place_missing",e)}</div>`:d}
      ${E({cls:`place-on-site ${this._place?"":"disabled"}`,checked:this._remindOnSite,disabled:!this._place,onChange:t=>this._remindOnSite=t.target.checked},o`<span>${i("remind_on_site",e)}</span>`)}
      ${this._place?o`<div class="place-hint">${i("remind_on_site_hint",e)}</div>`:d}
    `}_renderMirrorTodo(e){return o`
      <ha-form
        class="object-mirror-todo"
        .hass=${this.hass}
        .data=${{mirror_todo_entities:this._mirrorTodo}}
        .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:T(this.hass)}}}]}
        .computeLabel=${()=>i("object_mirror_todo",e)}
        @value-changed=${a=>{this._mirrorTodo=C(this.hass,a.detail.value?.mirror_todo_entities||[])}}
      ></ha-form>
      <div class="place-hint object-mirror-todo-hint">${i("object_mirror_todo_hint",e)}</div>
    `}async _save(){if(this._loading||!this._name.trim())return;if(this._error="",k(this.shadowRoot)){this._error=i("date_type_invalid",this._lang);return}let e={name:this._name,manufacturer:this._manufacturer||null,model:this._model||null,serial_number:this._serialNumber||null,area_id:this._areaId||null,installation_date:this._installationDate||null,warranty_expiry:this._warrantyExpiry||null,documentation_url:this._documentationUrl.trim()||null,notes:this._notes.trim()||null,ha_device_id:this._haDeviceId||null,parent_entry_id:this._parentEntryId||null,...this.placesEnabled?{place:this._place||null,remind_on_site:!!this._place&&this._remindOnSite}:{},mirror_todo_entities:this._mirrorTodo},a=!this._entryId,{mine:t,feedback:l}=this._sending(e.name.trim()),c=await h(this,this._entryId?{type:"maintenance_supporter/object/update",entry_id:this._entryId,...e}:{type:"maintenance_supporter/object/create",...e},l);if(c===void 0)return;t()&&(this._open=!1);let L=a&&c?.entry_id?{entryId:c.entry_id,name:e.name.trim()}:void 0;this.dispatchEvent(new CustomEvent("object-saved",{detail:{device_swap:c?.device_swap,created:L}}))}_parentChoices(){let e=this.objects||[],a=this._entryId?I(e,this._entryId):new Set;return e.filter(t=>t.entry_id!==this._entryId&&!a.has(t.entry_id)&&(b(t)||t.entry_id===this._parentEntryId)).map(t=>({entryId:t.entry_id,label:x(e,t)})).sort((t,l)=>t.label.localeCompare(l.label))}_close(){this._begin(),this._open=!1}updated(e){e.has("_error")&&this._error&&this._error!==i("date_type_invalid",this._lang)&&w(this.shadowRoot)}render(){if(!this._open)return o``;if(this._replacing)return this._renderReplace();let e=this._lang,a=this._entryId?i("edit_object",e):i("new_object",e);return o`
      <ha-dialog open .headerTitle=${m(a)} .accessibleLabel=${v(a)} @closed=${this._close}>
        ${u(a)}
        <div class="content">
          ${this._error?p("error",this._error):d}
          <ms-textfield
            label="${i("name",e)}"
            required
            .value=${this._name}
            @input=${t=>this._name=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${i("manufacturer_optional",e)}"
            .value=${this._manufacturer}
            @input=${t=>this._manufacturer=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${i("model_optional",e)}"
            .value=${this._model}
            @input=${t=>this._model=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${i("serial_number_optional",e)}"
            .value=${this._serialNumber}
            @input=${t=>this._serialNumber=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${i("documentation_url_optional",e)}"
            type="url"
            .value=${this._documentationUrl}
            @input=${t=>this._documentationUrl=t.target.value}
          ></ms-textfield>
          <ha-area-picker
            .hass=${this.hass}
            label="${i("area_id_optional",e)}"
            .value=${this._areaId}
            @value-changed=${t=>this._areaId=t.detail.value||""}
          ></ha-area-picker>
          ${this.placesEnabled?this._renderPlace(e):d}
          ${this._renderMirrorTodo(e)}
          <ms-date-field
            kind="date"
            clearable
            .hass=${this.hass}
            .lang=${e}
            label="${i("installation_date_optional",e)}"
            .value=${this._installationDate}
            @value-changed=${t=>this._installationDate=t.detail.value}
          ></ms-date-field>
          <ms-date-field
            kind="date"
            clearable
            .hass=${this.hass}
            .lang=${e}
            label="${i("warranty_expiry_optional",e)}"
            .value=${this._warrantyExpiry}
            @value-changed=${t=>this._warrantyExpiry=t.detail.value}
          ></ms-date-field>
          <ha-form
            .hass=${this.hass}
            .data=${{device:this._haDeviceId||void 0}}
            .schema=${[{name:"device",selector:{device:{}}}]}
            .computeLabel=${()=>i("link_device_optional",e)}
            @value-changed=${t=>this._haDeviceId=t.detail.value?.device||""}
          ></ha-form>
          ${this._parentChoices().length?o`<label class="textarea-field">
                <span class="textarea-label">${i("parent_object_optional",e)}</span>
                <select
                  class="parent-select"
                  .value=${this._parentEntryId}
                  @change=${t=>this._parentEntryId=t.target.value}
                >
                  <option value="" ?selected=${!this._parentEntryId}>
                    ${i("parent_none",e)}
                  </option>
                  ${this._parentChoices().map(t=>o`<option
                      value=${t.entryId}
                      ?selected=${this._parentEntryId===t.entryId}
                    >${t.label}</option>`)}
                </select>
                <span class="md-hint">${i("parent_object_hint",e)}</span>
              </label>`:d}
          <label class="textarea-field">
            <span class="textarea-label">${i("object_notes_optional",e)}</span>
            <textarea
              rows="3"
              .value=${this._notes}
              @input=${t=>this._notes=t.target.value}
            ></textarea>
            <span class="md-hint">${i("notes_markdown_hint",e)}</span>
          </label>
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${i("cancel",this._lang)}
          </ha-button>
          <ha-button
            @click=${this._save}
            .disabled=${this._loading||!this._name.trim()}
          >
            ${this._loading?i("saving",this._lang):i("save",this._lang)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};r.styles=f`
    .place-on-site {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      color: var(--primary-text-color);
    }
    .place-on-site.disabled {
      color: var(--disabled-text-color, var(--secondary-text-color));
    }
    .place-hint,
    .place-missing {
      font-size: 12px;
      color: var(--secondary-text-color);
      margin-top: -4px;
    }
    .place-missing {
      color: var(--warning-color, #c77700);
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
    ms-textfield {
      display: block;
    }
    .textarea-field {
      display: flex; flex-direction: column; gap: 4px;
    }
    .textarea-label {
      font-size: 12px; color: var(--secondary-text-color, #888); font-weight: 500;
    }
    .textarea-field textarea {
      padding: 8px 10px; font-size: 14px; font-family: inherit;
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
      resize: vertical;
    }
    .textarea-field textarea:focus {
      outline: none; border-color: var(--primary-color);
    }
    /* The help text of every field (12 px, secondary; #216 consistency pass). */
    .md-hint {
      font-size: 12px; color: var(--secondary-text-color);
    }
    .parent-select {
      padding: 8px 10px; font-size: 14px; font-family: inherit;
      background: var(--secondary-background-color, rgba(0,0,0,0.06));
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
    }
    .error {
      color: var(--error-color, #f44336);
      font-size: 13px;
    }
    .hint {
      font-size: 13px;
      color: var(--secondary-text-color);
      line-height: 1.4;
    }
    .radio-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .radio-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      cursor: pointer;
    }
    .radio-row input {
      margin: 0;
    }
  `,s([_({attribute:!1})],r.prototype,"hass",2),s([_({attribute:!1})],r.prototype,"objects",2),s([_({type:Boolean})],r.prototype,"placesEnabled",2),s([n()],r.prototype,"_open",2),s([n()],r.prototype,"_loading",2),s([n()],r.prototype,"_error",2),s([n()],r.prototype,"_name",2),s([n()],r.prototype,"_manufacturer",2),s([n()],r.prototype,"_model",2),s([n()],r.prototype,"_serialNumber",2),s([n()],r.prototype,"_areaId",2),s([n()],r.prototype,"_installationDate",2),s([n()],r.prototype,"_warrantyExpiry",2),s([n()],r.prototype,"_documentationUrl",2),s([n()],r.prototype,"_notes",2),s([n()],r.prototype,"_haDeviceId",2),s([n()],r.prototype,"_parentEntryId",2),s([n()],r.prototype,"_place",2),s([n()],r.prototype,"_remindOnSite",2),s([n()],r.prototype,"_mirrorTodo",2),s([n()],r.prototype,"_entryId",2),s([n()],r.prototype,"_replacing",2),s([n()],r.prototype,"_oldDeviceId",2),s([n()],r.prototype,"_replaceDevice",2);customElements.get("maintenance-object-dialog")||customElements.define("maintenance-object-dialog",r);export{r as MaintenanceObjectDialog};
