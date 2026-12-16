/*! maintenance_supporter frontend 2.127.0 */
import{b as C}from"/maintenance_supporter_cardfiles/card-chunks/chunk-GSH3I4BL.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-3D4J3K4A.js";import{a as p}from"/maintenance_supporter_cardfiles/card-chunks/chunk-7VWEZ6WW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-WJIT36UR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-AMBS6NWN.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-OKLNURA2.js";import{a as E,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CVJE6AB6.js";import{a as c,b as y,e as o,h,j as x,n as j,w as k,x as s}from"/maintenance_supporter_cardfiles/card-chunks/chunk-CISH7LXA.js";var n=class extends x{constructor(){super(...arguments);this._config={type:"custom:maintenance-supporter-card"};this._objects=[];this._loadingObjects=!0;this._loadError=!1;this._views=[];this._users=[];this._objectsLoaded=!1;this._applySimplePreset=()=>{let t={...this._config,compact:!0,action_style:"icons",show_actions:!0,show_create:!1,show_assignee:!0,show_documents:!1};this._config=t,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:t}}))};this._onEntitiesChanged=t=>{t.stopPropagation(),this._valueChanged("entity_ids",t.detail.value||[])}}get _lang(){return k(this.hass)}setConfig(t){this._config={...t}}updated(t){super.updated(t),t.has("hass")&&this.hass&&!this._objectsLoaded&&(this._objectsLoaded=!0,this._loadObjects())}async _loadObjects(){try{let t=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/objects"});this._objects=t.objects||[],this._loadError=!1}catch{this._objects=[],this._loadError=!0}this._loadingObjects=!1;try{let t=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/views/list"});this._views=t.views||[]}catch{this._views=[]}try{let t=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/users/list"});this._users=t.users||[]}catch{this._users=[]}}_valueChanged(t,a){let i={...this._config,[t]:a};(Array.isArray(a)&&a.length===0||a===""||a===void 0||a===null)&&delete i[t],this._config=i,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:i}}))}_toggleStatus(t,a){let i=new Set(this._config.filter_status||[]);a?i.add(t):i.delete(t),this._valueChanged("filter_status",[...i])}_toggleObject(t,a,i){let r=new Set(this._config.filter_objects||[]);r.delete(a),i?r.add(t):r.delete(t),this._valueChanged("filter_objects",[...r])}_dropStale(t,a){this._valueChanged(t,(this._config[t]||[]).filter(i=>i!==a))}_toggleLabel(t,a){let i=new Set(this._config.filter_labels||[]);a?i.add(t):i.delete(t),this._valueChanged("filter_labels",[...i])}_toggleArea(t,a){let i=new Set(this._config.filter_areas||[]);a?i.add(t):i.delete(t),this._valueChanged("filter_areas",[...i])}_toggleUser(t,a){let i=new Set(this._config.filter_users||[]);a?i.add(t):i.delete(t),this._valueChanged("filter_users",[...i])}_togglePriority(t,a){let i=new Set(this._config.filter_priority||[]);a?i.add(t):i.delete(t),this._valueChanged("filter_priority",[...i])}_staleRow(t,a){return o`
      <label class="object-row stale">
        <input type="checkbox" .checked=${!0} @change=${()=>this._dropStale(t,a)} />
        <span>${a}</span>
      </label>
    `}render(){let t=this._lang,a=new Set(this._config.filter_status||[]),i=new Set(this._config.filter_objects||[]),r=[...this._objects].map(e=>({entryId:e.entry_id,name:e.object.name,checked:i.has(e.entry_id)||i.has(e.object.name)})).sort((e,l)=>e.name.localeCompare(l.name)),S=new Set(this._objects.flatMap(e=>[e.entry_id,e.object.name])),v=[...i].filter(e=>!S.has(e)),b=new Set(this._config.filter_areas||[]),H=[...new Set(this._objects.map(e=>e.object.area_id).filter(e=>!!e).concat([...b]))],L=e=>this.hass?.areas?.[e]?.name||e,u=H.map(e=>({id:e,name:L(e)})).sort((e,l)=>e.name.localeCompare(l.name)),m=new Set(this._config.filter_labels||[]),T=new Set(this._config.filter_priority||[]),_=new Set(this._config.filter_users||[]),w=[...this._users].sort((e,l)=>e.name.localeCompare(l.name)),I=new Set([p,...this._users.map(e=>e.id)]),M=this._users.length?[..._].filter(e=>!I.has(e)):[],f=[...new Set(this._objects.flatMap(e=>e.tasks.flatMap(l=>l.labels||[])))].sort((e,l)=>e.localeCompare(l)),$=[...m].filter(e=>!f.includes(e)),g=[];for(let e of this._objects)for(let l of e.tasks)l.sensor_entity_id&&g.push(l.sensor_entity_id),l.binary_sensor_entity_id&&g.push(l.binary_sensor_entity_id);return o`
      <div class="editor">
        <ms-textfield
          class="card-title"
          label="${s("card_title",t)}"
          .value=${this._config.title||""}
          @input=${e=>this._valueChanged("title",e.target.value)}
        ></ms-textfield>

        <!-- #234: a starting point for a kitchen tablet; every option stays its own -->
        <div class="field simple-preset">
          <button type="button" class="preset-btn" @click=${this._applySimplePreset}>${s("card_simple_preset",t)}</button>
          <div class="field-help">${s("card_simple_preset_help",t)}</div>
        </div>

        <!-- Status filter (chip row) -->
        <div class="field">
          <div class="field-label">${s("card_filter_status",t)}</div>
          <div class="chip-row">
            ${j.map(e=>o`
              <label class="chip ${a.has(e)?"active":""}">
                <input type="checkbox"
                  .checked=${a.has(e)}
                  @change=${l=>this._toggleStatus(e,l.target.checked)} />
                ${s(e,t)}
              </label>
            `)}
          </div>
          <div class="field-help">${s("card_filter_status_help",t)}</div>
        </div>

        <!-- Object filter (multi-checkbox) -->
        <div class="field">
          <div class="field-label">${s("card_filter_objects",t)}</div>
          ${this._loadingObjects?o`<div class="field-help">${s("card_loading_objects",t)}</div>`:this._loadError?o`<div class="field-help error-text">${s("card_load_error",t)}</div>`:r.length===0&&v.length===0?o`<div class="field-help">${s("no_objects",t)}</div>`:o`
                <div class="object-list">
                  ${r.map(e=>o`
                    <label class="object-row">
                      <input type="checkbox"
                        .checked=${e.checked}
                        @change=${l=>this._toggleObject(e.entryId,e.name,l.target.checked)} />
                      <span>${e.name}</span>
                    </label>
                  `)}
                  ${v.map(e=>this._staleRow("filter_objects",e))}
                </div>
                <div class="field-help">${s("card_filter_objects_help",t)}</div>
              `}
        </div>
        <!-- Area filter (C8): selects whole objects by the room they sit in.
             Hidden while no object has an area — the section would be an
             empty box otherwise. -->
        ${u.length?o`
        <div class="field">
          <div class="field-label">${s("card_filter_areas",t)}</div>
          <div class="object-list">
            ${u.map(e=>o`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${b.has(e.id)}
                  @change=${l=>this._toggleArea(e.id,l.target.checked)} />
                <span>${e.name}</span>
              </label>
            `)}
          </div>
          <div class="field-help">${s("card_filter_areas_help",t)}</div>
        </div>`:h}
        ${f.length||$.length?o`
        <div class="field">
          <div class="field-label">${s("labels",t)}</div>
          <div class="object-list">
            ${f.map(e=>o`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${m.has(e)}
                  @change=${l=>this._toggleLabel(e,l.target.checked)} />
                <span>${e}</span>
              </label>
            `)}
            ${$.map(e=>this._staleRow("filter_labels",e))}
          </div>
        </div>`:h}
        <div class="field">
          <div class="field-label">${s("priority",t)}</div>
          <div class="object-list">
            ${C.map(e=>o`
              <label class="object-row">
                <input type="checkbox"
                  .checked=${T.has(e)}
                  @change=${l=>this._togglePriority(e,l.target.checked)} />
                <span>${s(`priority_${e}`,t)}</span>
              </label>
            `)}
          </div>
          <div class="field-help">${s("card_filter_priority_help",t)}</div>
        </div>
        ${w.length>0||_.size>0?o`
        <div class="field users-field">
          <div class="field-label">${s("task_section_people",t)}</div>
          <div class="object-list">
            <label class="object-row">
              <input type="checkbox" data-user=${p}
                .checked=${_.has(p)}
                @change=${e=>this._toggleUser(p,e.target.checked)} />
              <span>${s("card_filter_users_me",t)}</span>
            </label>
            ${w.map(e=>o`
              <label class="object-row">
                <input type="checkbox" data-user=${e.id}
                  .checked=${_.has(e.id)}
                  @change=${l=>this._toggleUser(e.id,l.target.checked)} />
                <span>${e.name}</span>
              </label>
            `)}
            ${M.map(e=>this._staleRow("filter_users",e))}
          </div>
          <div class="field-help">${s("card_filter_users_help",t)}</div>
        </div>`:h}

        <!-- Entity-id filter (HA-native pattern). Limited to our integration's
             sensor + binary_sensor entities so the picker stays usable on
             installs with thousands of entities. Through ha-selector, which
             the dashboard editor has registered and which loads the picker
             itself: ha-entities-picker is not registered there, and the
             field was a label with nothing under it (browser walkthrough
             2026-12-13). -->
        <div class="field">
          <div class="field-label">${s("card_filter_entities",t)}</div>
          <ha-selector
            class="entity-filter"
            .hass=${this.hass}
            .selector=${{entity:{multiple:!0,include_entities:g}}}
            .value=${this._config.entity_ids||[]}
            .required=${!1}
            @value-changed=${this._onEntitiesChanged}
          ></ha-selector>
          <div class="field-help">${s("card_filter_entities_help",t)}</div>
        </div>

        <!-- Saved-view scope (v2.26): applies the view's status/user/label
             filters on top of everything above. Hidden while no views exist —
             views are created in the panel toolbar, not here. -->
        ${this._views.length>0?o`
              <div class="field">
                <div class="field-label">${s("card_saved_view",t)}</div>
                <select
                  class="view-select"
                  .value=${this._config.view_id||""}
                  @change=${e=>this._valueChanged("view_id",e.target.value)}
                >
                  <option value="" ?selected=${!this._config.view_id}>
                    ${s("card_saved_view_none",t)}
                  </option>
                  ${this._views.map(e=>o`<option value=${e.id} ?selected=${this._config.view_id===e.id}>
                      ${e.name}
                    </option>`)}
                </select>
                <div class="field-help">${s("card_saved_view_help",t)}</div>
              </div>
            `:h}

        <ha-formfield label="${s("card_show_header",t)}">
          <ha-switch
            .checked=${this._config.show_header!==!1}
            @change=${e=>this._valueChanged("show_header",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${s("card_show_actions",t)}">
          <ha-switch
            .checked=${this._config.show_actions!==!1}
            @change=${e=>this._valueChanged("show_actions",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${s("card_show_create",t)}">
          <ha-switch
            class="show-create"
            .checked=${this._config.show_create??this._config.show_actions!==!1}
            @change=${e=>this._valueChanged("show_create",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <label class="editor-select">
          <span>${s("card_action_style",t)}</span>
          <select
            .value=${this._config.action_style==="icons"?"icons":""}
            @change=${e=>this._valueChanged("action_style",e.target.value||void 0)}
          >
            <option value="" ?selected=${this._config.action_style!=="icons"}>${s("row_actions_buttons",t)}</option>
            <option value="icons" ?selected=${this._config.action_style==="icons"}>${s("row_actions_icons",t)}</option>
          </select>
        </label>

        <ha-formfield label="${s("responsible_user",t)}">
          <ha-switch
            .checked=${this._config.show_assignee!==!1}
            @change=${e=>this._valueChanged("show_assignee",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${s("documents",t)}">
          <ha-switch
            .checked=${this._config.show_documents!==!1}
            @change=${e=>this._valueChanged("show_documents",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <ha-formfield label="${s("card_compact",t)}">
          <ha-switch
            .checked=${this._config.compact||!1}
            @change=${e=>this._valueChanged("compact",e.target.checked)}
          ></ha-switch>
        </ha-formfield>

        <ms-textfield
          class="card-max-items"
          label="${s("card_max_items",t)}"
          type="number"
          .value=${String(this._config.max_items||0)}
          @input=${e=>this._valueChanged("max_items",parseInt(e.target.value,10)||0)}
        ></ms-textfield>
        ${h}
      </div>
    `}};n.styles=y`
    .editor {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
    }
    ha-textfield, ms-textfield { display: block; }
    .simple-preset { gap: 4px; }
    .preset-btn {
      align-self: flex-start;
      padding: 6px 12px;
      border: 1px solid var(--primary-color);
      border-radius: 18px;
      background: none;
      color: var(--primary-color);
      font: inherit;
      cursor: pointer;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .field-label {
      font-size: 13px;
      color: var(--secondary-text-color);
      font-weight: 500;
    }
    .field-help {
      font-size: 12px;
      color: var(--secondary-text-color);
      font-style: italic;
    }
    .field-help.error-text {
      color: var(--error-color, #f44336);
      font-style: normal;
    }
    .chip-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 14px;
      cursor: pointer;
      font-size: 13px;
      user-select: none;
      transition: background 0.15s, border-color 0.15s;
    }
    .chip:hover {
      background: var(--secondary-background-color);
    }
    .chip.active {
      background: var(--primary-color);
      color: var(--text-primary-color);
      border-color: var(--primary-color);
    }
    .chip input {
      display: none;
    }
    .object-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 4px 12px;
      padding: 6px 0;
    }
    .object-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 3px 0;
      font-size: 13px;
      cursor: pointer;
    }
    .object-row input { cursor: pointer; }
    .object-row.stale span { text-decoration: line-through; opacity: 0.7; }
    .view-select {
      padding: 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-size: 14px;
      max-width: 320px;
    }
  `,c([E({attribute:!1})],n.prototype,"hass",2),c([d()],n.prototype,"_config",2),c([d()],n.prototype,"_objects",2),c([d()],n.prototype,"_loadingObjects",2),c([d()],n.prototype,"_loadError",2),c([d()],n.prototype,"_views",2),c([d()],n.prototype,"_users",2);customElements.get("maintenance-supporter-card-editor")||customElements.define("maintenance-supporter-card-editor",n);export{n as MaintenanceSupporterCardEditor};
