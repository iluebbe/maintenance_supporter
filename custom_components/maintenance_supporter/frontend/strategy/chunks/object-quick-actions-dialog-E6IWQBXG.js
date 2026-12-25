/*! maintenance_supporter frontend 2.129.1 */
import{a as I,b as H,c as O,e as $,f as g,g as T,h as N,j as L,k as M}from"./chunk-KCTBIRLH.js";import{a as A,b as j,c as w}from"./chunk-62VEZ6YL.js";import"./chunk-6ZIZZAFX.js";import"./chunk-F2ETUFTE.js";import{a as C,b as S,c as E,d as R}from"./chunk-APS7WS4K.js";import{b as h}from"./chunk-F725GR25.js";import"./chunk-TG6J6YAB.js";import"./chunk-RETMU4M4.js";import"./chunk-H56VBRWU.js";import"./chunk-WMYDML64.js";import"./chunk-MCX576WI.js";import"./chunk-SQFKEU3W.js";import"./chunk-MWG36EQV.js";import"./chunk-T3ZHRX2K.js";import"./chunk-4OBLI3NO.js";import{a as x,b as d,d as b}from"./chunk-CLGLBL5D.js";import{B as y,T as f,a as v,d as s,g as u,i as k}from"./chunk-ZFI4Y2IV.js";import{a as c,k as _,l as n}from"./chunk-5VE4IMOI.js";async function B(m,p,t,r){let e=n("delete_object_confirm",r).replace("{name}",()=>t);if(!p)return e;try{let o=(await m.connection.sendMessagePromise({type:"maintenance_supporter/object/delete_preview",entry_id:p}))?.parts_handover;if(!o||!o.parts?.length)return e;let a=n("delete_object_parts_move",r).replace("{parts}",o.parts.join(", ")).replace("{object}",o.new_owner);return`${e} ${a}`}catch{return e}}function F(m,p,t){return m&&p?.[m]?.name||t}var l=class extends k{constructor(){super(...arguments);this._open=!1;this._entryId=null;this._data=null;this._busy=!1;this._error="";this._access=A;this._stackRoot=null;this._onStackedChange=t=>{if(!this._open||!this._entryId)return;let r=t.detail,e=r?.entry_id??r?.entryId;(e===void 0||e===this._entryId)&&this._load()};this._session=0;this._loadSeq=0}get _lang(){return _(this.hass)}connectedCallback(){super.connectedCallback(),this._stackRoot=this.getRootNode(),this._stackRoot.addEventListener("task-action-fired",this._onStackedChange),this._stackRoot.addEventListener("task-completed",this._onStackedChange,!0),this._stackRoot.addEventListener("task-saved",this._onStackedChange,!0)}disconnectedCallback(){super.disconnectedCallback(),this._stackRoot?.removeEventListener("task-action-fired",this._onStackedChange),this._stackRoot?.removeEventListener("task-completed",this._onStackedChange,!0),this._stackRoot?.removeEventListener("task-saved",this._onStackedChange,!0),this._stackRoot=null}async openFor(t){this._session++,this._busy=!1,t!==this._entryId&&(this._data=null),this._entryId=t,this._error="",this._open=!0,await Promise.all([this._load(),w(this.hass).then(r=>{this._access=r.access})])}close(){this._session++,this._loadSeq++,this._open=!1,this._data=null,this._error=""}async _load(){let t=this._entryId;if(!t)return;let r=++this._loadSeq,e="",i=await f(this,{type:"maintenance_supporter/object",entry_id:t},{onError:o=>{e=o}});r===this._loadSeq&&(i===void 0?this._error=e:this._data=i)}_runWs(t){let r=this._session;return this._error="",f(this,t,{busy:e=>{r===this._session&&(this._busy=e)},onError:e=>{r===this._session&&(this._error=e)}})}_onEditObject(){!this._entryId||!this._data||import("./dialog-mount-4PYDEJIP.js").then(({openEditObjectDialog:t})=>{t(this._entryId,this._data.object),this.close()})}_onAddTask(){this._entryId&&import("./dialog-mount-4PYDEJIP.js").then(({openCreateTaskDialog:t})=>{t(this._entryId),this.close()})}async _onDelete(){let t=this._entryId;if(!t||!this._data)return;let r=this._session;this._busy=!0;let e=await B(this.hass,t,this._data.object.name,this._lang);r!==this._session||(this._busy=!1,!await h(this.hass,{title:n("delete",this._lang),message:e,confirmText:n("delete",this._lang),danger:!0})||r!==this._session)||await this._runWs({type:"maintenance_supporter/object/delete",entry_id:t})!==void 0&&(this.dispatchEvent(new CustomEvent("object-deleted",{detail:{entry_id:t},bubbles:!0,composed:!0})),r===this._session&&this.close())}async _onArchiveObject(){let t=this._entryId;if(!t||!this._data)return;let r=this._session,e=!!this._data.object.archived;!e&&(!await h(this.hass,{title:n("archive_object",this._lang),message:n("confirm_archive_object",this._lang),confirmText:n("archive_object",this._lang)})||r!==this._session)||await this._runWs({type:e?"maintenance_supporter/object/unarchive":"maintenance_supporter/object/archive",entry_id:t})===void 0||(this.dispatchEvent(new CustomEvent("object-changed",{detail:{entry_id:t},bubbles:!0,composed:!0})),r===this._session&&this.close())}_onTaskClick(t){this._entryId&&import("./dialog-mount-4PYDEJIP.js").then(({openTaskQuickActions:r})=>{r(this._entryId,t)})}render(){if(!this._open)return u;let t=this._lang,r=this._data,e=r?.object,i=r?.tasks||[],o=j(this.hass?.user,this._access);return E(()=>this.close(),s`
        ${r&&e?s`
              <div class="header">
                ${S()?u:s`<div class="title">${e.name}</div>`}
                ${this._renderMetaRow(e)}
              </div>

              ${this._error?b("error",this._error):u}

              <div class="tasks-section">
                <div class="section-header">
                  <strong>${n("tasks",t)}</strong>
                  <span class="count">${i.length}</span>
                </div>
                ${i.length===0?s`<div class="empty">${n("no_tasks",t)}</div>`:s`
                      <div class="task-list">
                        ${i.map(a=>s`
                          <div class="task-row" role="button" tabindex="0" @click=${()=>this._onTaskClick(a.id)} @keydown=${$}>
                            <span class="status-dot" style="background: ${N(a)}"></span>
                            <span class="task-name">${M(a.name,a.next_event_titles,L(a,t))}</span>
                            <span class="task-status ${g(a)}">${T(g(a),t)}</span>
                          </div>
                        `)}
                      </div>
                    `}
              </div>

              ${e.notes?s`
                    <div class="notes-section">
                      <strong>${n("object_notes_label",t)}</strong>
                      <div class="notes-body">${O(e.notes)}</div>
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
                        <ha-icon icon="${e.archived?"mdi:archive-arrow-up-outline":"mdi:archive-outline"}"></ha-icon>
                        ${e.archived?n("unarchive_object",t):n("archive_object",t)}
                      </button>
                      <button class="btn danger" @click=${this._onDelete} ?disabled=${this._busy}>
                        <ha-icon icon="mdi:delete"></ha-icon>
                        ${n("delete",t)}
                      </button>
                    </div>
                  `:u}
            `:this._error?b("error",this._error):s`<div class="loading">${n("loading",t)}</div>`}
    `,{title:e?.name})}updated(t){t.has("_open")&&this._open&&R(this.shadowRoot)}_renderMetaRow(t){let r=this._lang,e=[];return t.area_id&&e.push([n("area",r),F(t.area_id,this.hass?.areas,n("no_area",r))]),t.manufacturer&&e.push([n("manufacturer",r),t.manufacturer]),t.model&&e.push([n("model",r),t.model]),t.serial_number&&e.push([n("serial_number_label",r),t.serial_number]),t.installation_date&&e.push([n("installed",r),y(t.installation_date,r)]),t.warranty_expiry&&e.push([n("warranty",r),y(t.warranty_expiry,r)]),t.documentation_url&&e.push([n("documentation_url_label",r),t.documentation_url,I(t.documentation_url)]),e.length===0?u:s`
      <div class="meta">
        ${e.map(([i,o,a])=>s`
            <div class="meta-item">
              <span class="meta-label">${i}</span>
              <span class="meta-value">${a||H(o)?s`<a href="${o}" target="_blank" rel="noopener noreferrer">${o}</a>`:o}</span>
            </div>
          `)}
      </div>
    `}};l.styles=[C,v`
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
  `],c([x({attribute:!1})],l.prototype,"hass",2),c([d()],l.prototype,"_open",2),c([d()],l.prototype,"_entryId",2),c([d()],l.prototype,"_data",2),c([d()],l.prototype,"_busy",2),c([d()],l.prototype,"_error",2),c([d()],l.prototype,"_access",2);customElements.get("maintenance-object-quick-actions-dialog")||customElements.define("maintenance-object-quick-actions-dialog",l);export{l as MaintenanceObjectQuickActionsDialog};
