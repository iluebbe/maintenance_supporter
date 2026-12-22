/*! maintenance_supporter frontend 2.128.0 */
import{b as j,c as T}from"./chunk-VOUDGHIA.js";import"./chunk-TO24RKIJ.js";import{a as w}from"./chunk-HVKM4KLQ.js";import{b as k}from"./chunk-UHEZJFMD.js";import"./chunk-PMJXT3SP.js";import"./chunk-FOGMYBUQ.js";import{a as I}from"./chunk-O7RLQM7D.js";import{a as v,b as f,d as b}from"./chunk-YT45B2HJ.js";import"./chunk-BJMHFD7M.js";import{a as u,b as o,d as g,e as E}from"./chunk-WWR2JCEP.js";import{T as m,a as $,d,g as p,i as x}from"./chunk-PDSK7ZRW.js";import{a as n,k as y,l as r}from"./chunk-2P3KU5RG.js";function O(c){return c.object.parent_entry_id||null}function S(c){return!c.object.archived&&!c.object.battery_fleet}function L(c,h){let e=new Map(c.map(l=>[l.entry_id,l])),i=[],t=new Set([h]),a=e.get(h);for(;a;){let l=O(a);if(!l||t.has(l))break;let _=e.get(l);if(!_)break;t.add(l),i.unshift(_),a=_}return i}function C(c,h){return[...L(c,h.entry_id),h].map(e=>e.object.name).join(" \u203A ")}function R(c,h){let e=new Map;for(let a of c){let l=O(a);l&&(e.has(l)||e.set(l,[]),e.get(l).push(a.entry_id))}let i=new Set,t=[...e.get(h)??[]];for(;t.length;){let a=t.pop();a===h||i.has(a)||(i.add(a),t.push(...e.get(a)??[]))}return i}var s=class extends x{constructor(){super(...arguments);this.objects=[];this.placesEnabled=!1;this._open=!1;this._loading=!1;this._error="";this._name="";this._manufacturer="";this._model="";this._serialNumber="";this._areaId="";this._installationDate="";this._warrantyExpiry="";this._documentationUrl="";this._notes="";this._haDeviceId="";this._parentEntryId="";this._place="";this._remindOnSite=!1;this._mirrorTodo=[];this._entryId=null;this._replacing=!1;this._oldDeviceId="";this._replaceDevice="keep";this._session=0}_begin(){this._session++,this._loading=!1,this._error=""}_sending(e){let i=this._session,t=()=>i===this._session;return{mine:t,feedback:{busy:a=>{t()&&(this._loading=a)},fallbackKey:"save_error",onError:a=>{t()?this._error=a:k(this,`${e}: ${a}`)}}}}get _lang(){return y(this.hass)}openCreate(e=""){this._begin(),this._entryId=null,this._name="",this._manufacturer="",this._model="",this._serialNumber="",this._areaId="",this._installationDate="",this._warrantyExpiry="",this._documentationUrl="",this._notes="",this._haDeviceId="",this._parentEntryId=e,this._place="",this._remindOnSite=!1,this._mirrorTodo=[],this._replacing=!1,this._open=!0}openReplace(e,i){this._begin(),this._entryId=e,this._replacing=!0,this._name=i.name||"",this._oldDeviceId=i.ha_device_id||"",this._haDeviceId="",this._replaceDevice="keep",this._open=!0}openEdit(e,i){this._begin(),this._entryId=e,this._name=i.name||"",this._manufacturer=i.manufacturer||"",this._model=i.model||"",this._serialNumber=i.serial_number||"",this._areaId=i.area_id||"",this._installationDate=i.installation_date||"",this._warrantyExpiry=i.warranty_expiry||"",this._documentationUrl=i.documentation_url||"",this._notes=i.notes||"",this._haDeviceId=i.ha_device_id||"",this._parentEntryId=i.parent_entry_id||"",this._place=i.place||"",this._remindOnSite=!!i.remind_on_site,this._mirrorTodo=[...i.mirror_todo_entities??[]],this._replacing=!1,this._open=!0}async _replace(){if(this._loading||!this._entryId)return;let e={type:"maintenance_supporter/object/replace",entry_id:this._entryId,name:this._name.trim()||null};this._oldDeviceId?(this._replaceDevice==="other"&&(e.ha_device_id=this._haDeviceId),this._replaceDevice==="none"&&(e.ha_device_id=null)):this._haDeviceId&&(e.ha_device_id=this._haDeviceId),this._error="";let{mine:i,feedback:t}=this._sending(this._name.trim()),a=await m(this,e,t);a!==void 0&&(i()&&(this._open=!1),this.dispatchEvent(new CustomEvent("object-replaced",{detail:{entry_id:a?.entry_id,device_swap:a?.device_swap}})))}_deviceName(e){let t=this.hass?.devices?.[e];return t?.name_by_user||t?.name||e}_deviceSelector(e){return d`<ha-form
      .hass=${this.hass}
      .data=${{device:this._haDeviceId||void 0}}
      .schema=${[{name:"device",selector:{device:{}}}]}
      .computeLabel=${()=>e}
      @value-changed=${i=>this._haDeviceId=i.detail.value?.device||""}
    ></ha-form>`}_renderReplace(){let e=this._lang,i=(a,l)=>d`<label class="radio-row">
      <input
        type="radio"
        name="replace-device"
        .checked=${this._replaceDevice===a}
        @change=${()=>{this._replaceDevice=a}}
      />
      <span>${l}</span>
    </label>`,t=this._replaceDevice==="other"&&!this._haDeviceId;return d`
      <ha-dialog open .headerTitle=${v(r("replace_object",e))} .accessibleLabel=${f(r("replace_object",e))} @closed=${this._close}>
        ${b(r("replace_object",e))}
        <div class="content">
          ${this._error?g("error",this._error):p}
          <div class="hint">${r("replace_object_prompt",e)}</div>
          <ms-textfield
            label="${r("replace_name_label",e)}"
            .value=${this._name}
            @input=${a=>this._name=a.target.value}
          ></ms-textfield>
          ${this._oldDeviceId?d`<div class="radio-group" role="radiogroup" aria-label=${r("replace_device_heading",e)}>
                <div class="textarea-label">${r("replace_device_heading",e)}</div>
                ${i("keep",r("replace_device_keep",e).replace("{device}",this._deviceName(this._oldDeviceId)))}
                ${this._replaceDevice==="keep"?d`<div class="hint">${r("replace_device_keep_hint",e)}</div>`:p}
                ${i("other",r("replace_device_other",e))}
                ${this._replaceDevice==="other"?d`${this._deviceSelector(r("replace_device_pick",e))}
                      <div class="hint">${r("replace_device_other_hint",e)}</div>`:p}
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
    `}_renderPlace(e){let i=!!this._place&&!this.hass?.states?.[this._place];return d`
      <ha-form
        .hass=${this.hass}
        .data=${{place:this._place||void 0}}
        .schema=${[{name:"place",selector:{entity:{domain:"zone"}}}]}
        .computeLabel=${()=>r("place_optional",e)}
        @value-changed=${t=>{this._place=t.detail.value?.place||"",this._place||(this._remindOnSite=!1)}}
      ></ha-form>
      ${i?d`<div class="place-missing">${r("place_missing",e)}</div>`:p}
      ${I({cls:`place-on-site ${this._place?"":"disabled"}`,checked:this._remindOnSite,disabled:!this._place,onChange:t=>this._remindOnSite=t.target.checked},d`<span>${r("remind_on_site",e)}</span>`)}
      ${this._place?d`<div class="place-hint">${r("remind_on_site_hint",e)}</div>`:p}
    `}_renderMirrorTodo(e){return d`
      <ha-form
        class="object-mirror-todo"
        .hass=${this.hass}
        .data=${{mirror_todo_entities:this._mirrorTodo}}
        .schema=${[{name:"mirror_todo_entities",selector:{entity:{multiple:!0,domain:["todo"],exclude_entities:j(this.hass)}}}]}
        .computeLabel=${()=>r("object_mirror_todo",e)}
        @value-changed=${i=>{this._mirrorTodo=T(this.hass,i.detail.value?.mirror_todo_entities||[])}}
      ></ha-form>
      <div class="place-hint object-mirror-todo-hint">${r("object_mirror_todo_hint",e)}</div>
    `}async _save(){if(this._loading||!this._name.trim())return;if(this._error="",w(this.shadowRoot)){this._error=r("date_type_invalid",this._lang);return}let e={name:this._name,manufacturer:this._manufacturer||null,model:this._model||null,serial_number:this._serialNumber||null,area_id:this._areaId||null,installation_date:this._installationDate||null,warranty_expiry:this._warrantyExpiry||null,documentation_url:this._documentationUrl.trim()||null,notes:this._notes.trim()||null,ha_device_id:this._haDeviceId||null,parent_entry_id:this._parentEntryId||null,...this.placesEnabled?{place:this._place||null,remind_on_site:!!this._place&&this._remindOnSite}:{},mirror_todo_entities:this._mirrorTodo},i=!this._entryId,{mine:t,feedback:a}=this._sending(e.name.trim()),l=await m(this,this._entryId?{type:"maintenance_supporter/object/update",entry_id:this._entryId,...e}:{type:"maintenance_supporter/object/create",...e},a);if(l===void 0)return;t()&&(this._open=!1);let _=i&&l?.entry_id?{entryId:l.entry_id,name:e.name.trim()}:void 0;this.dispatchEvent(new CustomEvent("object-saved",{detail:{device_swap:l?.device_swap,created:_}}))}_parentChoices(){let e=this.objects||[],i=this._entryId?R(e,this._entryId):new Set;return e.filter(t=>t.entry_id!==this._entryId&&!i.has(t.entry_id)&&(S(t)||t.entry_id===this._parentEntryId)).map(t=>({entryId:t.entry_id,label:C(e,t)})).sort((t,a)=>t.label.localeCompare(a.label))}_close(){this._begin(),this._open=!1}updated(e){e.has("_error")&&this._error&&this._error!==r("date_type_invalid",this._lang)&&E(this.shadowRoot)}render(){if(!this._open)return d``;if(this._replacing)return this._renderReplace();let e=this._lang,i=this._entryId?r("edit_object",e):r("new_object",e);return d`
      <ha-dialog open .headerTitle=${v(i)} .accessibleLabel=${f(i)} @closed=${this._close}>
        ${b(i)}
        <div class="content">
          ${this._error?g("error",this._error):p}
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
          ${this.placesEnabled?this._renderPlace(e):p}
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
          ${this._parentChoices().length?d`<label class="textarea-field">
                <span class="textarea-label">${r("parent_object_optional",e)}</span>
                <select
                  class="parent-select"
                  .value=${this._parentEntryId}
                  @change=${t=>this._parentEntryId=t.target.value}
                >
                  <option value="" ?selected=${!this._parentEntryId}>
                    ${r("parent_none",e)}
                  </option>
                  ${this._parentChoices().map(t=>d`<option
                      value=${t.entryId}
                      ?selected=${this._parentEntryId===t.entryId}
                    >${t.label}</option>`)}
                </select>
                <span class="md-hint">${r("parent_object_hint",e)}</span>
              </label>`:p}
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
    `}};s.styles=$`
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
  `,n([u({attribute:!1})],s.prototype,"hass",2),n([u({attribute:!1})],s.prototype,"objects",2),n([u({type:Boolean})],s.prototype,"placesEnabled",2),n([o()],s.prototype,"_open",2),n([o()],s.prototype,"_loading",2),n([o()],s.prototype,"_error",2),n([o()],s.prototype,"_name",2),n([o()],s.prototype,"_manufacturer",2),n([o()],s.prototype,"_model",2),n([o()],s.prototype,"_serialNumber",2),n([o()],s.prototype,"_areaId",2),n([o()],s.prototype,"_installationDate",2),n([o()],s.prototype,"_warrantyExpiry",2),n([o()],s.prototype,"_documentationUrl",2),n([o()],s.prototype,"_notes",2),n([o()],s.prototype,"_haDeviceId",2),n([o()],s.prototype,"_parentEntryId",2),n([o()],s.prototype,"_place",2),n([o()],s.prototype,"_remindOnSite",2),n([o()],s.prototype,"_mirrorTodo",2),n([o()],s.prototype,"_entryId",2),n([o()],s.prototype,"_replacing",2),n([o()],s.prototype,"_oldDeviceId",2),n([o()],s.prototype,"_replaceDevice",2);customElements.get("maintenance-object-dialog")||customElements.define("maintenance-object-dialog",s);export{s as MaintenanceObjectDialog};
