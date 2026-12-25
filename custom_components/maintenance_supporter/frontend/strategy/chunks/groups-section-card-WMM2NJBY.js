/*! maintenance_supporter frontend 2.129.0 */
import{a as $,b as w,c as E}from"./chunk-63BGFKMM.js";import{a as v,b as f,c as y,d as k}from"./chunk-OLHD4EII.js";import"./chunk-Q6TNGLON.js";import{b as x}from"./chunk-O5EOUHHF.js";import"./chunk-HEG5WMAK.js";import"./chunk-LHV3RSRH.js";import"./chunk-K6JRK6R6.js";import"./chunk-N62YTDZZ.js";import"./chunk-4M2YOS74.js";import"./chunk-VTE2DTJV.js";import"./chunk-TARQ27GU.js";import{a as b,b as o,d as u}from"./chunk-5XSIC234.js";import{T as l,a as _,d as a,g as c,i as m}from"./chunk-XVMFITN7.js";import{a as n,k as h,l as r,n as g}from"./chunk-P3QJSZVL.js";var s=class extends m{constructor(){super(...arguments);this._statesGate=new v(this);this._config={type:""};this._groups={};this._loaded=!1;this._busy=!1;this._error="";this._newName="";this._editingId=null;this._editingName="";this._access=$;this._hasInitiallyLoaded=!1;this._refresh=new y(()=>this._load(!0),()=>this._busy)}shouldUpdate(t){return!this._statesGate.hold(t)}willUpdate(t){super.willUpdate(t),this._statesGate.release(t)}setConfig(t){this._config=t}getCardSize(){return 2}get _lang(){return h(this.hass)}get _canWrite(){return w(this.hass?.user,this._access)}updated(t){super.updated(t),!(!t.has("hass")||!this.hass)&&(this._refresh.sync(),this._hasInitiallyLoaded||(this._hasInitiallyLoaded=!0,E(this.hass).then(i=>{this._access=i.access}),g(this._lang).then(()=>this.requestUpdate())))}async _load(t=!1){let i=await l(this,{type:"maintenance_supporter/groups"},{onError:e=>{(!t||!this._loaded)&&(this._error=e)}});return i===void 0?!1:(this._loaded||(this._error=""),this._groups=i?.groups||{},this._loaded=!0,!0)}async _act(t,i){this._error="",await l(this,t,{busy:e=>{this._busy=e},reload:async()=>{i?.(),await this._load()},onError:e=>{this._error=e}})}async _addGroup(){if(!this._canWrite)return;let t=this._newName.trim();t&&await this._act({type:"maintenance_supporter/group/create",name:t},()=>{this._newName=""})}_startEdit(t){this._editingId=t,this._editingName=this._groups[t]?.name||""}async _saveEdit(){if(!this._canWrite||!this._editingId)return;let t=this._editingName.trim();t&&await this._act({type:"maintenance_supporter/group/update",group_id:this._editingId,name:t},()=>{this._editingId=null,this._editingName=""})}async _deleteGroup(t,i){!this._canWrite||!await x(this.hass,{title:r("delete",this._lang),message:r("delete_group_confirm",this._lang).replace("{name}",i),confirmText:r("delete",this._lang),danger:!0})||await this._act({type:"maintenance_supporter/group/delete",group_id:t})}_onDeepLink(){history.pushState(null,"","/maintenance-supporter?ms_action=open_groups"),window.dispatchEvent(new CustomEvent("location-changed"))}_onKeyDown(t,i){t.key==="Enter"?(t.preventDefault(),i()):t.key==="Escape"&&(t.preventDefault(),this._editingId=null,this._editingName="")}render(){let t=this._lang;if(!this._loaded)return a`<ha-card>${this._error?u("error",this._error):a`<div class="loading">${r("loading",t)}</div>`}</ha-card>`;let i=Object.keys(this._groups);return a`
      <ha-card>
        <div class="card-content">
          <div class="header">
            <div class="title">
              <span class="emoji">🏷️</span>
              <span>${this._config.title||r("groups",t)}</span>
              <span class="count">${i.length}</span>
            </div>
          </div>

          ${this._error?u("error",this._error):c}

          ${i.length===0?a`<div class="empty">${r("groups_empty",t)}</div>`:a`
                <div class="group-list">
                  ${i.map(e=>{let d=this._groups[e],N=d.task_refs?.length??0,I=this._editingId===e;return a`
                      <div class="group-row">
                        ${I?a`
                              <input class="edit-input" type="text"
                                .value=${this._editingName}
                                ?disabled=${this._busy}
                                @input=${p=>{this._editingName=p.target.value}}
                                @keydown=${p=>this._onKeyDown(p,this._saveEdit.bind(this))} />
                              <ha-button size="small" appearance="plain" variant="neutral" class="group-cancel"
                                @click=${()=>{this._editingId=null}}>
                                ${r("cancel",t)}
                              </ha-button>
                              <ha-button size="small" appearance="accent" class="group-save"
                                @click=${this._saveEdit}
                                .disabled=${this._busy||!this._editingName.trim()}>
                                ${r("save",t)}
                              </ha-button>
                            `:a`
                              <span class="group-name">${d.name||"Unnamed"}</span>
                              <span class="task-count">${N}</span>
                              ${this._canWrite?a`
                                    <button class="icon-btn"
                                      title="${r("edit",t)}"
                                      @click=${()=>this._startEdit(e)}
                                      ?disabled=${this._busy}>
                                      <ha-icon icon="mdi:pencil"></ha-icon>
                                    </button>
                                    <button class="icon-btn danger"
                                      title="${r("delete",t)}"
                                      @click=${()=>this._deleteGroup(e,d.name||"Unnamed")}
                                      ?disabled=${this._busy}>
                                      <ha-icon icon="mdi:delete"></ha-icon>
                                    </button>
                                  `:c}
                            `}
                      </div>
                    `})}
                </div>
              `}

          ${this._canWrite?a`
                <div class="add-row">
                  <input type="text"
                    placeholder="${r("group_new_placeholder",t)}"
                    .value=${this._newName}
                    ?disabled=${this._busy}
                    @input=${e=>{this._newName=e.target.value}}
                    @keydown=${e=>this._onKeyDown(e,this._addGroup.bind(this))} />
                  <button class="btn primary"
                    @click=${this._addGroup}
                    ?disabled=${this._busy||!this._newName.trim()}>
                    <ha-icon icon="mdi:plus"></ha-icon>
                    ${r("add",t)}
                  </button>
                </div>
                <button class="btn link" @click=${this._onDeepLink}>
                  ${r("groups_manage_tasks",t)}
                </button>
              `:a`
                <button class="btn link" @click=${this._onDeepLink}>
                  ${r("groups_open_panel",t)}
                </button>
              `}
        </div>
      </ha-card>
    `}};s.styles=[k,_`
    .count {
      font-size: 12px; color: var(--secondary-text-color);
      background: var(--secondary-background-color);
      padding: 2px 8px; border-radius: 999px;
    }
    .empty {
      padding: 16px; text-align: center;
      color: var(--secondary-text-color); font-style: italic;
    }
    .group-list { display: flex; flex-direction: column; gap: 4px; }
    .group-row {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 8px; border-radius: var(--ha-border-radius-md, 8px);
      background: var(--secondary-background-color, rgba(255,255,255,0.03));
    }
    .group-name { flex: 1; font-size: 14px; }
    .task-count {
      font-size: 11px; color: var(--secondary-text-color);
      background: var(--card-background-color, rgba(0,0,0,0.2));
      padding: 1px 8px; border-radius: 999px;
      font-weight: 500;
    }
    .edit-input {
      flex: 1; padding: 4px 8px; font-size: 14px;
      background: var(--card-background-color, #1c1c1c);
      color: var(--primary-text-color);
      border: 1px solid var(--primary-color); border-radius: 4px;
      font-family: inherit;
    }
    .icon-btn {
      background: transparent; border: none; cursor: pointer;
      color: var(--secondary-text-color); padding: 4px;
      border-radius: 4px;
    }
    .icon-btn:hover {
      background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
      color: var(--primary-text-color);
    }
    .icon-btn.danger:hover { color: var(--error-color); }
    .icon-btn ha-icon { --mdc-icon-size: 18px; }
    .add-row {
      display: flex; gap: 6px;
      padding-top: 8px; border-top: 1px solid var(--divider-color);
    }
    .add-row input {
      flex: 1; padding: 6px 8px; font-size: 13px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
      font-family: inherit;
    }
    /* Card-specific overrides on the shared .btn */
    .btn ha-icon { --mdc-icon-size: 16px; }
  `],n([b({attribute:!1})],s.prototype,"hass",2),n([o()],s.prototype,"_config",2),n([o()],s.prototype,"_groups",2),n([o()],s.prototype,"_loaded",2),n([o()],s.prototype,"_busy",2),n([o()],s.prototype,"_error",2),n([o()],s.prototype,"_newName",2),n([o()],s.prototype,"_editingId",2),n([o()],s.prototype,"_editingName",2),n([o()],s.prototype,"_access",2);customElements.get("maintenance-groups-section-card")||customElements.define("maintenance-groups-section-card",s);f({type:"maintenance-groups-section-card",name:"Maintenance Supporter \u2014 Groups",description:"Create, rename and delete task groups right on the dashboard.",preview:!1});export{s as MaintenanceGroupsSectionCard};
