/*! maintenance_supporter frontend 2.128.0 */
import{a as W}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RENGLGMH.js";import{a as R}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-QNKKFQYP.js";import{i as P}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-LYMUMKUO.js";import{a as S,b as C,s as v,t as q,u as O}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-FQWPXZAE.js";import{a as T,b as z,j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-QJPBWDSU.js";import{a as y,b as g,d as L}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2X6PTHNS.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-PAHKABBG.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-PTR5VP2E.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-O6Z4RBDC.js";import{b as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KWVKGWTU.js";import{a as w,b as $,c as I,d as E}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-SBXJ5GAK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2K6TSUVA.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-JBAWZ6ZU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2F3OUOTO.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-HQNVGYX3.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-HMGQ2XFA.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EXAWKAJ4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IP4CL4T4.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-R3W6ZMZY.js";import{a as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-O2X2WTL4.js";import{a as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PRSU7JCJ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-FX23BVCW.js";import{b as k,c as p}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-GHG5AM5X.js";import{a as c,b as f,e as s,ea as h,h as l,k as b,p as x,q as a}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KK277SW7.js";var i=class extends b{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._data=null;this._busy=!1;this._error="";this._access=T;this._stackRoot=null;this._onStackedChange=t=>{if(!this._open||!this._entryId)return;let e=t.detail,r=e?.entry_id??e?.entryId;(r===void 0||r===this._entryId)&&this._load()};this._loadSeq=0}get _lang(){return x(this.hass)}connectedCallback(){super.connectedCallback(),this._stackRoot=this.getRootNode(),this._stackRoot.addEventListener("task-action-fired",this._onStackedChange),this._stackRoot.addEventListener("task-completed",this._onStackedChange,!0),this._stackRoot.addEventListener("task-saved",this._onStackedChange,!0)}disconnectedCallback(){super.disconnectedCallback(),this._stackRoot?.removeEventListener("task-action-fired",this._onStackedChange),this._stackRoot?.removeEventListener("task-completed",this._onStackedChange,!0),this._stackRoot?.removeEventListener("task-saved",this._onStackedChange,!0),this._stackRoot=null}async openFor(t){t!==this._entryId&&(this._data=null),this._entryId=t,this._error="",this._open=!0,await Promise.all([this._load(),j(this.hass).then(e=>{this._access=e.access})])}close(){this._loadSeq++,this._open=!1,this._data=null,this._error=""}async _load(){let t=this._entryId;if(!t)return;let e=++this._loadSeq,r="",o=await m(this,{type:"maintenance_supporter/object",entry_id:t},{onError:d=>{r=d}});e===this._loadSeq&&(o===void 0?this._error=r:this._data=o)}_runWs(t){return this._error="",m(this,t,{busy:e=>{this._busy=e},onError:e=>{this._error=e}})}_onEditObject(){!this._entryId||!this._data||import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-BWDJXIIC.js").then(({openEditObjectDialog:t})=>{t(this._entryId,this._data.object),this.close()})}_onAddTask(){this._entryId&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-BWDJXIIC.js").then(({openCreateTaskDialog:t})=>{t(this._entryId),this.close()})}async _onDelete(){if(!this._entryId||!this._data||!await u(this.hass,{title:a("delete",this._lang),message:await W(this.hass,this._entryId,this._data.object.name,this._lang),confirmText:a("delete",this._lang),danger:!0}))return;let e=this._entryId;await this._runWs({type:"maintenance_supporter/object/delete",entry_id:e})!==void 0&&(this.dispatchEvent(new CustomEvent("object-deleted",{detail:{entry_id:e},bubbles:!0,composed:!0})),this.close())}async _onArchiveObject(){if(!this._entryId||!this._data)return;let t=!!this._data.object.archived;if(!t&&!await u(this.hass,{title:a("archive_object",this._lang),message:a("confirm_archive_object",this._lang),confirmText:a("archive_object",this._lang)}))return;let e=this._entryId;await this._runWs({type:t?"maintenance_supporter/object/unarchive":"maintenance_supporter/object/archive",entry_id:e})!==void 0&&(this.dispatchEvent(new CustomEvent("object-changed",{detail:{entry_id:e},bubbles:!0,composed:!0})),this.close())}_onTaskClick(t){this._entryId&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-BWDJXIIC.js").then(({openTaskQuickActions:e})=>{e(this._entryId,t)})}render(){if(!this._open)return l;let t=this._lang,e=this._data,r=e?.object,o=e?.tasks||[],d=z(this.hass?.user,this._access);return I(()=>this.close(),s`
        ${e&&r?s`
              <div class="header">
                ${$()?l:s`<div class="title">${r.name}</div>`}
                ${this._renderMetaRow(r)}
              </div>

              ${this._error?_("error",this._error):l}

              <div class="tasks-section">
                <div class="section-header">
                  <strong>${a("tasks",t)}</strong>
                  <span class="count">${o.length}</span>
                </div>
                ${o.length===0?s`<div class="empty">${a("no_tasks",t)}</div>`:s`
                      <div class="task-list">
                        ${o.map(n=>s`
                          <div class="task-row" role="button" tabindex="0" @click=${()=>this._onTaskClick(n.id)} @keydown=${R}>
                            <span class="status-dot" style="background: ${O(n)}"></span>
                            <span class="task-name">${C(n.name,n.next_event_titles,S(n,t))}</span>
                            <span class="task-status ${v(n)}">${q(v(n),t)}</span>
                          </div>
                        `)}
                      </div>
                    `}
              </div>

              ${r.notes?s`
                    <div class="notes-section">
                      <strong>${a("object_notes_label",t)}</strong>
                      <div class="notes-body">${L(r.notes)}</div>
                    </div>
                  `:l}

              ${d?s`
                    <div class="actions">
                      <button class="btn primary" @click=${this._onAddTask} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:plus"></ha-icon>
                        ${a("add_task",t)}
                      </button>
                      <button class="btn" @click=${this._onEditObject} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:pencil"></ha-icon>
                        ${a("edit",t)}
                      </button>
                      <button class="btn" @click=${this._onArchiveObject} ?disabled=${this._busy}>
                        <ha-icon icon="${r.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                        ${r.archived?a("unarchive_object",t):a("archive_object",t)}
                      </button>
                      <button class="btn danger" @click=${this._onDelete} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:delete"></ha-icon>
                        ${a("delete",t)}
                      </button>
                    </div>
                  `:l}
            `:this._error?_("error",this._error):s`<div class="loading">${a("loading",t)}</div>`}
    `,{title:r?.name})}updated(t){t.has("_open")&&this._open&&E(this.shadowRoot)}_renderMetaRow(t){let e=this._lang,r=[];return t.area_id&&r.push([a("area",e),P(t.area_id,this.hass?.areas,a("no_area",e))]),t.manufacturer&&r.push([a("manufacturer",e),t.manufacturer]),t.model&&r.push([a("model",e),t.model]),t.serial_number&&r.push([a("serial_number_label",e),t.serial_number]),t.installation_date&&r.push([a("installed",e),h(t.installation_date,e)]),t.warranty_expiry&&r.push([a("warranty",e),h(t.warranty_expiry,e)]),t.documentation_url&&r.push([a("documentation_url_label",e),t.documentation_url,y(t.documentation_url)]),r.length===0?l:s`
      <div class="meta">
        ${r.map(([o,d,n])=>s`
            <div class="meta-item">
              <span class="meta-label">${o}</span>
              <span class="meta-value">${n||g(d)?s`<a href="${d}" target="_blank" rel="noopener noreferrer">${d}</a>`:d}</span>
            </div>
          `)}
      </div>
    `}};i.styles=[w,f`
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
  `],c([k({attribute:!1})],i.prototype,"hass",2),c([p()],i.prototype,"_open",2),c([p()],i.prototype,"_entryId",2),c([p()],i.prototype,"_data",2),c([p()],i.prototype,"_busy",2),c([p()],i.prototype,"_error",2),c([p()],i.prototype,"_access",2);customElements.get("maintenance-object-quick-actions-dialog")||customElements.define("maintenance-object-quick-actions-dialog",i);export{i as MaintenanceObjectQuickActionsDialog};
