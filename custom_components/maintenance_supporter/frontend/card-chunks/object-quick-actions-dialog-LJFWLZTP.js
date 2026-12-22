/*! maintenance_supporter frontend 2.129.0 */
import{a as M}from"/maintenance_supporter_cardfiles/card-chunks/chunk-75UZ4M4M.js";import{j as C,k as S,l as E,m as I,o as h,p as R,q as H}from"/maintenance_supporter_cardfiles/card-chunks/chunk-3G6GJQ6H.js";import{a as O}from"/maintenance_supporter_cardfiles/card-chunks/chunk-E37UQJV6.js";import{a as k,b as x,d as A}from"/maintenance_supporter_cardfiles/card-chunks/chunk-X7TEAOJV.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-R5WXX4BL.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-VSPF7G7B.js";import{b as g}from"/maintenance_supporter_cardfiles/card-chunks/chunk-4VA4PIG2.js";import{a as $,b as T,c as N,d as L}from"/maintenance_supporter_cardfiles/card-chunks/chunk-ET4D2DVW.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-AB2BCHWF.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-BGM7CXLA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-Q3XTATHA.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2CYUVPTE.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-VHLTX6DU.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-ERUYFRBR.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-MYOMLUDG.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-42MGNFI4.js";import{a as b}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MPIPULCS.js";import"/maintenance_supporter_cardfiles/card-chunks/chunk-2G4TGQ5G.js";import{a as f}from"/maintenance_supporter_cardfiles/card-chunks/chunk-MBBOG3FX.js";import{a as w,b as d}from"/maintenance_supporter_cardfiles/card-chunks/chunk-V7KT5VQ3.js";import{a as c,b as _,ba as y,e as s,h as u,j as v,w as j,x as n}from"/maintenance_supporter_cardfiles/card-chunks/chunk-A7QOK3UK.js";async function B(m,p,t,e){let r=n("delete_object_confirm",e).replace("{name}",()=>t);if(!p)return r;try{let o=(await m.connection.sendMessagePromise({type:"maintenance_supporter/object/delete_preview",entry_id:p}))?.parts_handover;if(!o||!o.parts?.length)return r;let a=n("delete_object_parts_move",e).replace("{parts}",o.parts.join(", ")).replace("{object}",o.new_owner);return`${r} ${a}`}catch{return r}}function F(m,p,t){return m&&p?.[m]?.name||t}var i=class extends v{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._data=null;this._busy=!1;this._error="";this._access=k;this._stackRoot=null;this._onStackedChange=t=>{if(!this._open||!this._entryId)return;let e=t.detail,r=e?.entry_id??e?.entryId;(r===void 0||r===this._entryId)&&this._load()};this._loadSeq=0}get _lang(){return j(this.hass)}connectedCallback(){super.connectedCallback(),this._stackRoot=this.getRootNode(),this._stackRoot.addEventListener("task-action-fired",this._onStackedChange),this._stackRoot.addEventListener("task-completed",this._onStackedChange,!0),this._stackRoot.addEventListener("task-saved",this._onStackedChange,!0)}disconnectedCallback(){super.disconnectedCallback(),this._stackRoot?.removeEventListener("task-action-fired",this._onStackedChange),this._stackRoot?.removeEventListener("task-completed",this._onStackedChange,!0),this._stackRoot?.removeEventListener("task-saved",this._onStackedChange,!0),this._stackRoot=null}async openFor(t){t!==this._entryId&&(this._data=null),this._entryId=t,this._error="",this._open=!0,await Promise.all([this._load(),A(this.hass).then(e=>{this._access=e.access})])}close(){this._loadSeq++,this._open=!1,this._data=null,this._error=""}async _load(){let t=this._entryId;if(!t)return;let e=++this._loadSeq,r="",l=await f(this,{type:"maintenance_supporter/object",entry_id:t},{onError:o=>{r=o}});e===this._loadSeq&&(l===void 0?this._error=r:this._data=l)}_runWs(t){return this._error="",f(this,t,{busy:e=>{this._busy=e},onError:e=>{this._error=e}})}_onEditObject(){!this._entryId||!this._data||import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-4HZQYP5F.js").then(({openEditObjectDialog:t})=>{t(this._entryId,this._data.object),this.close()})}_onAddTask(){this._entryId&&import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-4HZQYP5F.js").then(({openCreateTaskDialog:t})=>{t(this._entryId),this.close()})}async _onDelete(){if(!this._entryId||!this._data||!await g(this.hass,{title:n("delete",this._lang),message:await B(this.hass,this._entryId,this._data.object.name,this._lang),confirmText:n("delete",this._lang),danger:!0}))return;let e=this._entryId;await this._runWs({type:"maintenance_supporter/object/delete",entry_id:e})!==void 0&&(this.dispatchEvent(new CustomEvent("object-deleted",{detail:{entry_id:e},bubbles:!0,composed:!0})),this.close())}async _onArchiveObject(){if(!this._entryId||!this._data)return;let t=!!this._data.object.archived;if(!t&&!await g(this.hass,{title:n("archive_object",this._lang),message:n("confirm_archive_object",this._lang),confirmText:n("archive_object",this._lang)}))return;let e=this._entryId;await this._runWs({type:t?"maintenance_supporter/object/unarchive":"maintenance_supporter/object/archive",entry_id:e})!==void 0&&(this.dispatchEvent(new CustomEvent("object-changed",{detail:{entry_id:e},bubbles:!0,composed:!0})),this.close())}_onTaskClick(t){this._entryId&&import("/maintenance_supporter_cardfiles/card-chunks/dialog-mount-4HZQYP5F.js").then(({openTaskQuickActions:e})=>{e(this._entryId,t)})}render(){if(!this._open)return u;let t=this._lang,e=this._data,r=e?.object,l=e?.tasks||[],o=x(this.hass?.user,this._access);return N(()=>this.close(),s`
        ${e&&r?s`
              <div class="header">
                ${T()?u:s`<div class="title">${r.name}</div>`}
                ${this._renderMetaRow(r)}
              </div>

              ${this._error?b("error",this._error):u}

              <div class="tasks-section">
                <div class="section-header">
                  <strong>${n("tasks",t)}</strong>
                  <span class="count">${l.length}</span>
                </div>
                ${l.length===0?s`<div class="empty">${n("no_tasks",t)}</div>`:s`
                      <div class="task-list">
                        ${l.map(a=>s`
                          <div class="task-row" role="button" tabindex="0" @click=${()=>this._onTaskClick(a.id)} @keydown=${O}>
                            <span class="status-dot" style="background: ${H(a)}"></span>
                            <span class="task-name">${I(a.name,a.next_event_titles,E(a,t))}</span>
                            <span class="task-status ${h(a)}">${R(h(a),t)}</span>
                          </div>
                        `)}
                      </div>
                    `}
              </div>

              ${r.notes?s`
                    <div class="notes-section">
                      <strong>${n("object_notes_label",t)}</strong>
                      <div class="notes-body">${M(r.notes)}</div>
                    </div>
                  `:u}

              ${o?s`
                    <div class="actions">
                      <button class="btn primary" @click=${this._onAddTask} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:plus"></ha-icon>
                        ${n("add_task",t)}
                      </button>
                      <button class="btn" @click=${this._onEditObject} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:pencil"></ha-icon>
                        ${n("edit",t)}
                      </button>
                      <button class="btn" @click=${this._onArchiveObject} ?disabled=${this._busy}>
                        <ha-icon icon="${r.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                        ${r.archived?n("unarchive_object",t):n("archive_object",t)}
                      </button>
                      <button class="btn danger" @click=${this._onDelete} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:delete"></ha-icon>
                        ${n("delete",t)}
                      </button>
                    </div>
                  `:u}
            `:this._error?b("error",this._error):s`<div class="loading">${n("loading",t)}</div>`}
    `,{title:r?.name})}updated(t){t.has("_open")&&this._open&&L(this.shadowRoot)}_renderMetaRow(t){let e=this._lang,r=[];return t.area_id&&r.push([n("area",e),F(t.area_id,this.hass?.areas,n("no_area",e))]),t.manufacturer&&r.push([n("manufacturer",e),t.manufacturer]),t.model&&r.push([n("model",e),t.model]),t.serial_number&&r.push([n("serial_number_label",e),t.serial_number]),t.installation_date&&r.push([n("installed",e),y(t.installation_date,e)]),t.warranty_expiry&&r.push([n("warranty",e),y(t.warranty_expiry,e)]),t.documentation_url&&r.push([n("documentation_url_label",e),t.documentation_url,C(t.documentation_url)]),r.length===0?u:s`
      <div class="meta">
        ${r.map(([l,o,a])=>s`
            <div class="meta-item">
              <span class="meta-label">${l}</span>
              <span class="meta-value">${a||S(o)?s`<a href="${o}" target="_blank" rel="noopener noreferrer">${o}</a>`:o}</span>
            </div>
          `)}
      </div>
    `}};i.styles=[$,_`
    :host { display: contents; }
    .header { display: flex; flex-direction: column; gap: 6px; }
    .title { font-size: 20px; font-weight: 600; }
    .meta { display: flex; flex-direction: column; gap: 4px; padding-top: 4px; border-top: 1px solid var(--divider-color); }
    .meta-item { display: flex; gap: 8px; font-size: 12px; }
    .meta-label { color: var(--secondary-text-color); min-width: 100px; }
    .meta-value { color: var(--primary-text-color); flex: 1; word-break: break-word; }
    .meta-value a { color: var(--primary-color); }
    .tasks-section, .notes-section { display: flex; flex-direction: column; gap: 6px; }
    .section-header { display: flex; align-items: baseline; gap: 8px; }
    .count {
      font-size: 11px; color: var(--secondary-text-color);
      background: var(--secondary-background-color); padding: 2px 8px; border-radius: 999px;
    }
    .empty { color: var(--secondary-text-color); font-style: italic; font-size: 13px; padding: 8px 0; }
    .task-list { display: flex; flex-direction: column; gap: 4px; max-height: 200px; overflow: auto; }
    .task-row {
      display: flex; align-items: center; gap: 10px;
      padding: 8px; border-radius: var(--ha-border-radius-md, 8px); cursor: pointer;
      background: var(--secondary-background-color, rgba(255,255,255,0.03));
      transition: background 0.12s;
    }
    .task-row:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
    .task-row:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
    .status-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .task-name { flex: 1; font-size: 14px; }
    .event-titles { color: var(--secondary-text-color); font-weight: 400; }
    .task-status { font-size: 11px; color: var(--secondary-text-color); text-transform: uppercase; }
    .notes-body { white-space: pre-wrap; font-size: 13px; padding: 8px; background: var(--secondary-background-color); border-radius: var(--ha-border-radius-md, 8px); }
    .notes-body ha-markdown { white-space: normal; }
    .actions { display: flex; gap: 8px; padding-top: 8px; border-top: 1px solid var(--divider-color); }
    .actions .btn { flex: 1; }
    .btn {
      padding: 8px; font-size: 13px; border-radius: var(--ha-border-radius-md, 8px); cursor: pointer;
      border: 1px solid var(--divider-color);
      background: var(--secondary-background-color, transparent);
      color: var(--primary-text-color); font-weight: 500;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    }
    .btn:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
    .btn[disabled] { opacity: 0.5; cursor: wait; }
    .btn.primary { background: var(--primary-color); color: var(--text-primary-color, white); border-color: var(--primary-color); }
    .btn.danger { color: var(--error-color); }
    .btn ha-icon { --mdc-icon-size: 16px; }
    .loading { padding: 24px; text-align: center; color: var(--secondary-text-color); }
    .error { padding: 8px; border-radius: var(--ha-border-radius-md, 8px); background: rgba(211,47,47,0.1); color: var(--error-color); font-size: 13px; }
  `],c([w({attribute:!1})],i.prototype,"hass",2),c([d()],i.prototype,"_open",2),c([d()],i.prototype,"_entryId",2),c([d()],i.prototype,"_data",2),c([d()],i.prototype,"_busy",2),c([d()],i.prototype,"_error",2),c([d()],i.prototype,"_access",2);customElements.get("maintenance-object-quick-actions-dialog")||customElements.define("maintenance-object-quick-actions-dialog",i);export{i as MaintenanceObjectQuickActionsDialog};
