/*! maintenance_supporter frontend 2.129.0 */
import{a as x,b as A,c as L,d as B}from"./chunk-OLHD4EII.js";import{a as P}from"./chunk-RH6A63EK.js";import{b as S}from"./chunk-O5EOUHHF.js";import"./chunk-HEG5WMAK.js";import"./chunk-K6JRK6R6.js";import{b as p}from"./chunk-N62YTDZZ.js";import"./chunk-LDMT3ISM.js";import{a as C}from"./chunk-GOATG3FY.js";import"./chunk-4M2YOS74.js";import"./chunk-VTE2DTJV.js";import"./chunk-TARQ27GU.js";import{a as k,b as o,d as f}from"./chunk-5XSIC234.js";import{B as _,T as h,a as w,d as r,g as u,i as $,k as E}from"./chunk-XVMFITN7.js";import{a as s,k as b,l as a,n as g,s as y}from"./chunk-P3QJSZVL.js";function D(c,v=y()){if(c.is_active)return"active";if(!c.enabled)return"inactive";let t=c.window_end?c.window_end.slice(0,10):"";return t&&t<v?"ended":"scheduled"}var N={active:"vacation_status_active",scheduled:"vacation_status_scheduled",ended:"vacation_status_ended",inactive:"vacation_status_inactive"},i=class extends ${constructor(){super(...arguments);this._statesGate=new x(this);this._config={type:""};this._state=null;this._busy=!1;this._error="";this._localStart="";this._localEnd="";this._localBuffer="3";this._dirty=!1;this._localeAsked=!1;this._refresh=new L(()=>this._load(!0),()=>this._dirty||this._busy)}shouldUpdate(t){return!this._statesGate.hold(t)}willUpdate(t){super.willUpdate(t),this._statesGate.release(t)}setConfig(t){this._config=t}getCardSize(){return 2}get _lang(){return b(this.hass)}get _isAdmin(){return this.hass?.user?.is_admin??!0}updated(t){super.updated(t),E(this,t),!(!t.has("hass")||!this.hass)&&(this._refresh.sync(),this._localeAsked||(this._localeAsked=!0,g(this._lang).then(()=>this.requestUpdate())))}async _load(t=!1){let e=await h(this,{type:"maintenance_supporter/vacation/state"},{onError:n=>{(!t||!this._state)&&(this._error=n)}});return e?(this._state||(this._error=""),this._state=e,t&&this._dirty||(this._localStart=e.start||"",this._localEnd=e.end||"",this._localBuffer=String(e.buffer_days??3),this._dirty=!1),!0):!1}_act(t){return this._error="",h(this,t,{busy:e=>{this._busy=e},onError:e=>{this._error=e}})}async _toggleEnabled(t){let e=await this._act({type:"maintenance_supporter/vacation/update",enabled:t});e&&(this._state=e)}async _save(){if(!this._isAdmin)return;if(P(this.shadowRoot)){this._error=a("date_type_invalid",this._lang);return}let[t,e]=p,n=Number(this._localBuffer);if(this._localBuffer.trim()===""||!Number.isInteger(n)||n<t||n>e){this._error=a("settings_value_out_of_range",this._lang).replace("{min}",String(t)).replace("{max}",String(e));return}let l=await this._act({type:"maintenance_supporter/vacation/update",start:this._localStart||null,end:this._localEnd||null,buffer_days:n});l&&(this._state=l,this._dirty=!1)}async _endNow(){if(!this._isAdmin||!await S(this.hass,{title:a("vacation_end_now",this._lang),message:a("vacation_end_now_confirm",this._lang),confirmText:a("vacation_end_now",this._lang)}))return;let e=await this._act({type:"maintenance_supporter/vacation/end_now"});e&&(this._state=e,this._localStart=e.start||"",this._localEnd=e.end||"")}_onDeepLink(){history.pushState(null,"","/maintenance-supporter?ms_action=open_vacation"),window.dispatchEvent(new CustomEvent("location-changed"))}render(){let t=this._lang,e=this._state;if(!e)return r`<ha-card>${this._error?f("error",this._error):r`<div class="loading">${a("loading",t)}</div>`}</ha-card>`;let n=e.exempt_task_ids?.length??0,l=D(e),I=l==="active",m=e.enabled===!0,R=a(N[l],t),H=l==="ended"?"inactive":l;return r`
      <ha-card>
        <div class="card-content">
          <div class="header">
            <div class="title">
              <span class="emoji">🏖️</span>
              <span>${this._config.title||a("vacation_mode",t)}</span>
            </div>
            <span class="status-pill ${H}">${R}</span>
          </div>

          ${this._error?f("error",this._error):u}

          ${this._isAdmin?r`
                <div class="row toggle-row">
                  <label>${a("enable",t)}</label>
                  <ha-switch
                    .checked=${m}
                    .disabled=${this._busy}
                    @change=${d=>this._toggleEnabled(d.target.checked)}
                  ></ha-switch>
                </div>

                <div class="dates-row">
                  <div class="date-field">
                    <label>${a("vacation_start",t)}</label>
                    <ms-date-field
                      kind="date"
                      clearable
                      .hass=${this.hass}
                      .lang=${t}
                      .value=${this._localStart}
                      .disabled=${this._busy}
                      @value-changed=${d=>{this._localStart=d.detail.value,this._dirty=!0}}
                    ></ms-date-field>
                  </div>
                  <div class="date-field">
                    <label>${a("vacation_end",t)}</label>
                    <ms-date-field
                      kind="date"
                      clearable
                      .hass=${this.hass}
                      .lang=${t}
                      .value=${this._localEnd}
                      .disabled=${this._busy}
                      @value-changed=${d=>{this._localEnd=d.detail.value,this._dirty=!0}}
                    ></ms-date-field>
                  </div>
                  <div class="date-field buffer">
                    <label>${a("vacation_buffer",t)}</label>
                    <input type="number" min=${p[0]} max=${p[1]}
                      .value=${C(this._localBuffer)}
                      ?disabled=${this._busy}
                      @input=${d=>{this._localBuffer=d.target.value,this._dirty=!0}} />
                  </div>
                </div>

                <div class="actions">
                  <button class="btn ${this._dirty?"primary":"muted"}"
                    @click=${this._save}
                    ?disabled=${this._busy||!this._dirty}>
                    <ha-icon icon="${this._dirty?"mdi:content-save":"mdi:check"}"></ha-icon>
                    ${this._dirty?a("save",t):a("saved",t)}
                  </button>
                  ${I?r`<button class="btn"
                        @click=${this._endNow}
                        ?disabled=${this._busy}>
                        ${a("vacation_end_now",t)}
                      </button>`:u}
                  ${n>0?r`<button class="btn link"
                        @click=${this._onDeepLink}>
                        ${n} ${a("vacation_exempt_count",t)}…
                      </button>`:r`<button class="btn link"
                        @click=${this._onDeepLink}>
                        ${a("vacation_advanced",t)}
                      </button>`}
                </div>
              `:r`
                <div class="readonly">
                  ${m&&e.start&&e.end?r`<div>${_(e.start,t)} → ${_(e.end,t)}</div>`:u}
                  <button class="btn link" @click=${this._onDeepLink}>
                    ${a("vacation_open_panel",t)}
                  </button>
                </div>
              `}
        </div>
      </ha-card>
    `}};i.styles=[B,w`
    .status-pill {
      font-size: 11px; font-weight: 600;
      padding: 3px 8px; border-radius: 999px;
      text-transform: uppercase; letter-spacing: 0.5px;
    }
    .status-pill.active {
      background: rgba(76, 175, 80, 0.15);
      color: var(--success-color, #4caf50);
    }
    .status-pill.scheduled {
      background: rgba(255, 152, 0, 0.15);
      color: #ff9800;
    }
    .status-pill.inactive {
      background: rgba(158, 158, 158, 0.15);
      color: var(--secondary-text-color);
    }
    .row.toggle-row {
      display: flex; align-items: center; justify-content: space-between;
    }
    .row.toggle-row label {
      font-size: 14px; color: var(--primary-text-color);
    }
    .dates-row {
      display: grid; grid-template-columns: 1fr 1fr 100px; gap: 10px;
    }
    .date-field.buffer label { white-space: nowrap; }
    .date-field { display: flex; flex-direction: column; gap: 4px; }
    .date-field label {
      font-size: 11px; color: var(--secondary-text-color);
      text-transform: uppercase; letter-spacing: 0.3px;
    }
    .date-field input {
      padding: 6px 8px; font-size: 13px;
      background: var(--secondary-background-color, #2c2c2c);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
      font-family: inherit;
    }
    .date-field input:disabled { opacity: 0.5; cursor: not-allowed; }
    .actions {
      display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
    }
    .readonly { display: flex; flex-direction: column; gap: 8px; }
  `],s([k({attribute:!1})],i.prototype,"hass",2),s([o()],i.prototype,"_config",2),s([o()],i.prototype,"_state",2),s([o()],i.prototype,"_busy",2),s([o()],i.prototype,"_error",2),s([o()],i.prototype,"_localStart",2),s([o()],i.prototype,"_localEnd",2),s([o()],i.prototype,"_localBuffer",2),s([o()],i.prototype,"_dirty",2);customElements.get("maintenance-vacation-section-card")||customElements.define("maintenance-vacation-section-card",i);A({type:"maintenance-vacation-section-card",name:"Maintenance Supporter \u2014 Vacation",description:"Switch vacation mode on or off and set its dates right on the dashboard.",preview:!1});export{i as MaintenanceVacationSectionCard};
