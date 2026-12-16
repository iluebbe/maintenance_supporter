/*! maintenance_supporter frontend 2.127.0 */
import{b as w,c as E}from"/maintenance_supporter_cardfiles/card-chunks/chunk-M4LLBVKI.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-LMW346KU.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-7VWEZ6WW.js";import{a as I}from"/maintenance_supporter_cardfiles/card-chunks/chunk-P4BLIMKR.js";import{a as f,b,c as y}from"/maintenance_supporter_cardfiles/card-chunks/chunk-OEZCU2JV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-XXODFWXS.js";import{a as v}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ZIS2CM25.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-CNE334HI.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-6WK25G27.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-OKLNURA2.js";import{a as m}from"/maintenance_supporter_cardfiles/card-chunks/chunk-FC4PXC23.js";import{a as _,b as n}from"/maintenance_supporter_cardfiles/card-chunks/chunk-SF6FMV77.js";import{a as s,b as g,e as l,h,j as $,w as x,x as r}from"/maintenance_supporter_cardfiles/card-chunks/chunk-W27Z6IGR.js";function k(c){return c.object.parent_entry_id||null}function T(c){return!c.object.archived&&!c.object.battery_fleet}function S(c,p){let e=new Map(c.map(d=>[d.entry_id,d])),i=[],t=new Set([p]),o=e.get(p);for(;o;){let d=k(o);if(!d||t.has(d))break;let u=e.get(d);if(!u)break;t.add(d),i.unshift(u),o=u}return i}function j(c,p){return[...S(c,p.entry_id),p].map(e=>e.object.name).join(" \u203A ")}function O(c,p){let e=new Map;for(let o of c){let d=k(o);d&&(e.has(d)||e.set(d,[]),e.get(d).push(o.entry_id))}let i=new Set,t=[...e.get(p)??[]];for(;t.length;){let o=t.pop();o===p||i.has(o)||(i.add(o),t.push(...e.get(o)??[]))}return i}var a=class extends ${constructor(){super(...arguments);this.objects=[];this.placesEnabled=!1;this._open=!1;this._loading=!1;this._error="";this._name="";this._manufacturer="";this._model="";this._serialNumber="";this._areaId="";this._installationDate="";this._warrantyExpiry="";this._documentationUrl="";this._notes="";this._haDeviceId="";this._parentEntryId="";this._place="";this._remindOnSite=!1;this._mirrorTodo=[];this._entryId=null;this._replacing=!1;this._oldDeviceId="";this._replaceDevice="keep"}get _lang(){return x(this.hass)}openCreate(e=""){this._entryId=null,this._name="",this._manufacturer="",this._model="",this._serialNumber="",this._areaId="",this._installationDate="",this._warrantyExpiry="",this._documentationUrl="",this._notes="",this._haDeviceId="",this._parentEntryId=e,this._place="",this._remindOnSite=!1,this._mirrorTodo=[],this._replacing=!1,this._error="",this._open=!0}openReplace(e,i){this._entryId=e,this._replacing=!0,this._name=i.name||"",this._oldDeviceId=i.ha_device_id||"",this._haDeviceId="",this._replaceDevice="keep",this._error="",this._open=!0}openEdit(e,i){this._entryId=e,this._name=i.name||"",this._manufacturer=i.manufacturer||"",this._model=i.model||"",this._serialNumber=i.serial_number||"",this._areaId=i.area_id||"",this._installationDate=i.installation_date||"",this._warrantyExpiry=i.warranty_expiry||"",this._documentationUrl=i.documentation_url||"",this._notes=i.notes||"",this._haDeviceId=i.ha_device_id||"",this._parentEntryId=i.parent_entry_id||"",this._place=i.place||"",this._remindOnSite=!!i.remind_on_site,this._mirrorTodo=[...i.mirror_todo_entities??[]],this._replacing=!1,this._error="",this._open=!0}async _replace(){if(this._loading||!this._entryId)return;let e={type:"maintenance_supporter/object/replace",entry_id:this._entryId,name:this._name.trim()||null};this._oldDeviceId?(this._replaceDevice==="other"&&(e.ha_device_id=this._haDeviceId),this._replaceDevice==="none"&&(e.ha_device_id=null)):this._haDeviceId&&(e.ha_device_id=this._haDeviceId);let i=await m(this,e,{busy:t=>{this._loading=t},fallbackKey:"save_error",onError:t=>{this._error=t}});i!==void 0&&(this._open=!1,this.dispatchEvent(new CustomEvent("object-replaced",{detail:{entry_id:i?.entry_id,device_swap:i?.device_swap}})))}_deviceName(e){let t=this.hass?.devices?.[e];return t?.name_by_user||t?.name||e}_deviceSelector(e){return l`<ha-form
      .hass=${this.hass}
      .data=${{device:this._haDeviceId||void 0}}
      .schema=${[{name:"device",selector:{device:{}}}]}
      .computeLabel=${()=>e}
      @value-changed=${i=>this._haDeviceId=i.detail.value?.device||""}
    ></ha-form>`}_renderReplace(){let e=this._lang,i=(o,d)=>l`<label class="radio-row">
      <input
        type="radio"
        name="replace-device"
        .checked=${this._replaceDevice===o}
        @change=${()=>{this._replaceDevice=o}}
      />
      <span>${d}</span>
    </label>`,t=this._replaceDevice==="other"&&!this._haDeviceId;return l`
      <ha-dialog open .headerTitle=${f(r("replace_object",e))} .accessibleLabel=${b(r("replace_object",e))} @closed=${this._close}>
        ${y(r("replace_object",e))}
        <div class="content">
          ${this._error?v("error",this._error):h}
          <div class="hint">${r("replace_object_prompt",e)}</div>
          <ms-textfield
            label="${r("replace_name_label",e)}"
            .value=${this._name}
            @input=${o=>this._name=o.target.value}
          ></ms-textfield>
          ${this._oldDeviceId?l`<div class="radio-group" role="radiogroup" aria-label=${r("replace_device_heading",e)}>
                <div class="textarea-label">${r("replace_device_heading",e)}</div>
                ${i("keep",r("replace_device_keep",e).replace("{device}",this._deviceName(this._oldDeviceId)))}
                ${this._replaceDevice==="keep"?l`<div class="hint">${r("replace_device_keep_hint",e)}</div>`:h}
                ${i("other",r("replace_device_other",e))}
                ${this._replaceDevice==="other"?l`${this._deviceSelector(r("replace_device_pick",e))}
                      <div class="hint">${r("replace_device_other_hint",e)}</div>`:h}
                ${i("none",r("replace_device_none",e))}
              </div>`:this._deviceSelector(r("link_device_optional",e))}
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${r("cancel",e)}
          </ha-button>
          <ha-button @click=${this._replace} .disabled=${this._loading||t}>
            ${this._loading?r("saving",e):r("replace_object",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}_renderPlace(e){let i=!!this._place&&!this.hass?.states?.[this._place];return l`
      <ha-form
        .hass=${this.hass}
        .data=${{place:this._place||void 0}}
        .schema=${[{name:"place",selector:{entity:{domain:"zone"}}}]}
        .computeLabel=${()=>r("place_optional",e)}
        @value-changed=${t=>{this._place=t.detail.value?.place||"",this._place||(this._remindOnSite=!1)}}
      ></ha-form>
      ${i?l`<div class="place-missing">${r("place_missing",e)}</div>`:h}
      <label class="place-on-site ${this._place?"":"disabled"}">
        <input
          type="checkbox"
          .checked=${this._remindOnSite}
          ?disabled=${!this._place}
          @change=${t=>this._remindOnSite=t.target.checked}
        />
        <span>${r("remind_on_site",e)}</span>
      </label>
      ${this._place?l`<div class="place-hint">${r("remind_on_site_hint",e)}</div>`:h}
    `}_renderMirrorTodo(e){return l`
      <ha-form
        class="object-mirror-todo"
        .hass=${this.hass}
        .data=${{mirror_todo_entities:this._mirrorTodo}}
        .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:w(this.hass)}}}]}
        .computeLabel=${()=>r("object_mirror_todo",e)}
        @value-changed=${i=>{this._mirrorTodo=E(this.hass,i.detail.value?.mirror_todo_entities||[])}}
      ></ha-form>
      <div class="place-hint object-mirror-todo-hint">${r("object_mirror_todo_hint",e)}</div>
    `}async _save(){if(this._loading||!this._name.trim())return;if(I(this.shadowRoot)){this._error=r("date_type_invalid",this._lang);return}this._error="";let e={name:this._name,manufacturer:this._manufacturer||null,model:this._model||null,serial_number:this._serialNumber||null,area_id:this._areaId||null,installation_date:this._installationDate||null,warranty_expiry:this._warrantyExpiry||null,documentation_url:this._documentationUrl.trim()||null,notes:this._notes.trim()||null,ha_device_id:this._haDeviceId||null,parent_entry_id:this._parentEntryId||null,...this.placesEnabled?{place:this._place||null,remind_on_site:!!this._place&&this._remindOnSite}:{},mirror_todo_entities:this._mirrorTodo},i=await m(this,this._entryId?{type:"maintenance_supporter/object/update",entry_id:this._entryId,...e}:{type:"maintenance_supporter/object/create",...e},{busy:t=>{this._loading=t},fallbackKey:"save_error",onError:t=>{this._error=t}});i!==void 0&&(this._open=!1,this.dispatchEvent(new CustomEvent("object-saved",{detail:{device_swap:i?.device_swap}})))}_parentChoices(){let e=this.objects||[],i=this._entryId?O(e,this._entryId):new Set;return e.filter(t=>t.entry_id!==this._entryId&&!i.has(t.entry_id)&&(T(t)||t.entry_id===this._parentEntryId)).map(t=>({entryId:t.entry_id,label:j(e,t)})).sort((t,o)=>t.label.localeCompare(o.label))}_close(){this._open=!1}render(){if(!this._open)return l``;if(this._replacing)return this._renderReplace();let e=this._lang,i=this._entryId?r("edit_object",e):r("new_object",e);return l`
      <ha-dialog open .headerTitle=${f(i)} .accessibleLabel=${b(i)} @closed=${this._close}>
        ${y(i)}
        <div class="content">
          ${this._error?v("error",this._error):h}
          <ms-textfield
            label="${r("name",e)}"
            required
            .value=${this._name}
            @input=${t=>this._name=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${r("manufacturer_optional",e)}"
            .value=${this._manufacturer}
            @input=${t=>this._manufacturer=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${r("model_optional",e)}"
            .value=${this._model}
            @input=${t=>this._model=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${r("serial_number_optional",e)}"
            .value=${this._serialNumber}
            @input=${t=>this._serialNumber=t.target.value}
          ></ms-textfield>
          <ms-textfield
            label="${r("documentation_url_optional",e)}"
            type="url"
            .value=${this._documentationUrl}
            @input=${t=>this._documentationUrl=t.target.value}
          ></ms-textfield>
          <ha-area-picker
            .hass=${this.hass}
            label="${r("area_id_optional",e)}"
            .value=${this._areaId}
            @value-changed=${t=>this._areaId=t.detail.value||""}
          ></ha-area-picker>
          ${this.placesEnabled?this._renderPlace(e):h}
          ${this._renderMirrorTodo(e)}
          <ms-date-field
            kind="date"
            clearable
            .hass=${this.hass}
            .lang=${e}
            label="${r("installation_date_optional",e)}"
            .value=${this._installationDate}
            @value-changed=${t=>this._installationDate=t.detail.value}
          ></ms-date-field>
          <ms-date-field
            kind="date"
            clearable
            .hass=${this.hass}
            .lang=${e}
            label="${r("warranty_expiry_optional",e)}"
            .value=${this._warrantyExpiry}
            @value-changed=${t=>this._warrantyExpiry=t.detail.value}
          ></ms-date-field>
          <ha-form
            .hass=${this.hass}
            .data=${{device:this._haDeviceId||void 0}}
            .schema=${[{name:"device",selector:{device:{}}}]}
            .computeLabel=${()=>r("link_device_optional",e)}
            @value-changed=${t=>this._haDeviceId=t.detail.value?.device||""}
          ></ha-form>
          ${this._parentChoices().length?l`<label class="textarea-field">
                <span class="textarea-label">${r("parent_object_optional",e)}</span>
                <select
                  class="parent-select"
                  .value=${this._parentEntryId}
                  @change=${t=>this._parentEntryId=t.target.value}
                >
                  <option value="" ?selected=${!this._parentEntryId}>
                    ${r("parent_none",e)}
                  </option>
                  ${this._parentChoices().map(t=>l`<option
                      value=${t.entryId}
                      ?selected=${this._parentEntryId===t.entryId}
                    >${t.label}</option>`)}
                </select>
                <span class="md-hint">${r("parent_object_hint",e)}</span>
              </label>`:h}
          <label class="textarea-field">
            <span class="textarea-label">${r("object_notes_optional",e)}</span>
            <textarea
              rows="3"
              .value=${this._notes}
              @input=${t=>this._notes=t.target.value}
            ></textarea>
            <span class="md-hint">${r("notes_markdown_hint",e)}</span>
          </label>
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${r("cancel",this._lang)}
          </ha-button>
          <ha-button
            @click=${this._save}
            .disabled=${this._loading||!this._name.trim()}
          >
            ${this._loading?r("saving",this._lang):r("save",this._lang)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};a.styles=g`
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
  `,s([_({attribute:!1})],a.prototype,"hass",2),s([_({attribute:!1})],a.prototype,"objects",2),s([_({type:Boolean})],a.prototype,"placesEnabled",2),s([n()],a.prototype,"_open",2),s([n()],a.prototype,"_loading",2),s([n()],a.prototype,"_error",2),s([n()],a.prototype,"_name",2),s([n()],a.prototype,"_manufacturer",2),s([n()],a.prototype,"_model",2),s([n()],a.prototype,"_serialNumber",2),s([n()],a.prototype,"_areaId",2),s([n()],a.prototype,"_installationDate",2),s([n()],a.prototype,"_warrantyExpiry",2),s([n()],a.prototype,"_documentationUrl",2),s([n()],a.prototype,"_notes",2),s([n()],a.prototype,"_haDeviceId",2),s([n()],a.prototype,"_parentEntryId",2),s([n()],a.prototype,"_place",2),s([n()],a.prototype,"_remindOnSite",2),s([n()],a.prototype,"_mirrorTodo",2),s([n()],a.prototype,"_entryId",2),s([n()],a.prototype,"_replacing",2),s([n()],a.prototype,"_oldDeviceId",2),s([n()],a.prototype,"_replaceDevice",2);customElements.get("maintenance-object-dialog")||customElements.define("maintenance-object-dialog",a);export{a as MaintenanceObjectDialog};
