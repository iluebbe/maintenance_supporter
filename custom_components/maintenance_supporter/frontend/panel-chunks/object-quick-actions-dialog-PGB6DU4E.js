/*! maintenance_supporter frontend 2.129.1 */
import{a as W}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YKE67AUN.js";import{i as P}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-YRWQKENV.js";import{a as S,b as C,s as v,t as q,u as O}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PJHXS7H4.js";import{a as T,b as z,j}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2IRGXFPA.js";import{a as y,b as g,d as L}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-LRKQSHKT.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-3IHVCBTN.js";import{a as R}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-KGE3QC2M.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-IDN36C4I.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-44FNHL2U.js";import{b as u}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-BKWVZXCN.js";import{a as w,b as $,c as E,d as I}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2XKT7ISC.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-2IMHOXC6.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ODJA7R2J.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-RMW2VLHX.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-ITLPCOVU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-DQVCBQV2.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-EQW45YNK.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-YJN4R5S3.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LMHWCN53.js";import{a as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OTV2FBED.js";import{a as _}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-PZJLUZUF.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-BNBDRNMF.js";import{b as k,c as p}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-X6IPDB6Z.js";import{a as c,b as f,e as i,ga as h,h as l,k as b,p as x,q as r}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-IWUBSTD3.js";var a=class extends b{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._data=null;this._busy=!1;this._error="";this._access=T;this._stackRoot=null;this._onStackedChange=t=>{if(!this._open||!this._entryId)return;let e=t.detail,s=e?.entry_id??e?.entryId;(s===void 0||s===this._entryId)&&this._load()};this._session=0;this._loadSeq=0}get _lang(){return x(this.hass)}connectedCallback(){super.connectedCallback(),this._stackRoot=this.getRootNode(),this._stackRoot.addEventListener("task-action-fired",this._onStackedChange),this._stackRoot.addEventListener("task-completed",this._onStackedChange,!0),this._stackRoot.addEventListener("task-saved",this._onStackedChange,!0)}disconnectedCallback(){super.disconnectedCallback(),this._stackRoot?.removeEventListener("task-action-fired",this._onStackedChange),this._stackRoot?.removeEventListener("task-completed",this._onStackedChange,!0),this._stackRoot?.removeEventListener("task-saved",this._onStackedChange,!0),this._stackRoot=null}async openFor(t){this._session++,this._busy=!1,t!==this._entryId&&(this._data=null),this._entryId=t,this._error="",this._open=!0,await Promise.all([this._load(),j(this.hass).then(e=>{this._access=e.access})])}close(){this._session++,this._loadSeq++,this._open=!1,this._data=null,this._error=""}async _load(){let t=this._entryId;if(!t)return;let e=++this._loadSeq,s="",o=await _(this,{type:"maintenance_supporter/object",entry_id:t},{onError:n=>{s=n}});e===this._loadSeq&&(o===void 0?this._error=s:this._data=o)}_runWs(t){let e=this._session;return this._error="",_(this,t,{busy:s=>{e===this._session&&(this._busy=s)},onError:s=>{e===this._session&&(this._error=s)}})}_onEditObject(){!this._entryId||!this._data||import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openEditObjectDialog:t})=>{t(this._entryId,this._data.object),this.close()})}_onAddTask(){this._entryId&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openCreateTaskDialog:t})=>{t(this._entryId),this.close()})}async _onDelete(){let t=this._entryId;if(!t||!this._data)return;let e=this._session;this._busy=!0;let s=await W(this.hass,t,this._data.object.name,this._lang);e!==this._session||(this._busy=!1,!await u(this.hass,{title:r("delete",this._lang),message:s,confirmText:r("delete",this._lang),danger:!0})||e!==this._session)||await this._runWs({type:"maintenance_supporter/object/delete",entry_id:t})!==void 0&&(this.dispatchEvent(new CustomEvent("object-deleted",{detail:{entry_id:t},bubbles:!0,composed:!0})),e===this._session&&this.close())}async _onArchiveObject(){let t=this._entryId;if(!t||!this._data)return;let e=this._session,s=!!this._data.object.archived;!s&&(!await u(this.hass,{title:r("archive_object",this._lang),message:r("confirm_archive_object",this._lang),confirmText:r("archive_object",this._lang)})||e!==this._session)||await this._runWs({type:s?"maintenance_supporter/object/unarchive":"maintenance_supporter/object/archive",entry_id:t})===void 0||(this.dispatchEvent(new CustomEvent("object-changed",{detail:{entry_id:t},bubbles:!0,composed:!0})),e===this._session&&this.close())}_onTaskClick(t){this._entryId&&import("/maintenance_supporter_panelfiles/panel-chunks/dialog-mount-Z4ZSJ5BM.js").then(({openTaskQuickActions:e})=>{e(this._entryId,t)})}render(){if(!this._open)return l;let t=this._lang,e=this._data,s=e?.object,o=e?.tasks||[],n=z(this.hass?.user,this._access);return E(()=>this.close(),i`
        ${e&&s?i`
              <div class="header">
                ${$()?l:i`<div class="title">${s.name}</div>`}
                ${this._renderMetaRow(s)}
              </div>

              ${this._error?m("error",this._error):l}

              <div class="tasks-section">
                <div class="section-header">
                  <strong>${r("tasks",t)}</strong>
                  <span class="count">${o.length}</span>
                </div>
                ${o.length===0?i`<div class="empty">${r("no_tasks",t)}</div>`:i`
                      <div class="task-list">
                        ${o.map(d=>i`
                          <div class="task-row" role="button" tabindex="0" @click=${()=>this._onTaskClick(d.id)} @keydown=${R}>
                            <span class="status-dot" style="background: ${O(d)}"></span>
                            <span class="task-name">${C(d.name,d.next_event_titles,S(d,t))}</span>
                            <span class="task-status ${v(d)}">${q(v(d),t)}</span>
                          </div>
                        `)}
                      </div>
                    `}
              </div>

              ${s.notes?i`
                    <div class="notes-section">
                      <strong>${r("object_notes_label",t)}</strong>
                      <div class="notes-body">${L(s.notes)}</div>
                    </div>
                  `:l}

              ${n?i`
                    <div class="actions">
                      <button class="btn primary" @click=${this._onAddTask} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:plus"></ha-icon>
                        ${r("add_task",t)}
                      </button>
                      <button class="btn" @click=${this._onEditObject} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:pencil"></ha-icon>
                        ${r("edit",t)}
                      </button>
                      <button class="btn" @click=${this._onArchiveObject} ?disabled=${this._busy}>
                        <ha-icon icon="${s.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                        ${s.archived?r("unarchive_object",t):r("archive_object",t)}
                      </button>
                      <button class="btn danger" @click=${this._onDelete} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:delete"></ha-icon>
                        ${r("delete",t)}
                      </button>
                    </div>
                  `:l}
            `:this._error?m("error",this._error):i`<div class="loading">${r("loading",t)}</div>`}
    `,{title:s?.name})}updated(t){t.has("_open")&&this._open&&I(this.shadowRoot)}_renderMetaRow(t){let e=this._lang,s=[];return t.area_id&&s.push([r("area",e),P(t.area_id,this.hass?.areas,r("no_area",e))]),t.manufacturer&&s.push([r("manufacturer",e),t.manufacturer]),t.model&&s.push([r("model",e),t.model]),t.serial_number&&s.push([r("serial_number_label",e),t.serial_number]),t.installation_date&&s.push([r("installed",e),h(t.installation_date,e)]),t.warranty_expiry&&s.push([r("warranty",e),h(t.warranty_expiry,e)]),t.documentation_url&&s.push([r("documentation_url_label",e),t.documentation_url,y(t.documentation_url)]),s.length===0?l:i`
      <div class="meta">
        ${s.map(([o,n,d])=>i`
            <div class="meta-item">
              <span class="meta-label">${o}</span>
              <span class="meta-value">${d||g(n)?i`<a href="${n}" target="_blank" rel="noopener noreferrer">${n}</a>`:n}</span>
            </div>
          `)}
      </div>
    `}};a.styles=[w,f`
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
  `],c([k({attribute:!1})],a.prototype,"hass",2),c([p()],a.prototype,"_open",2),c([p()],a.prototype,"_entryId",2),c([p()],a.prototype,"_data",2),c([p()],a.prototype,"_busy",2),c([p()],a.prototype,"_error",2),c([p()],a.prototype,"_access",2);customElements.get("maintenance-object-quick-actions-dialog")||customElements.define("maintenance-object-quick-actions-dialog",a);export{a as MaintenanceObjectQuickActionsDialog};
