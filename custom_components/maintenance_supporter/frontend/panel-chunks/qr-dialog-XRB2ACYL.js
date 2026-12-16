/*! maintenance_supporter frontend 2.127.0 */
import{b as I}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-2NUKLZCJ.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-O7O4G4RB.js";import{a as j,c,i as C}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-N6J26QNU.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-LF2Q6R7X.js";import{a as m}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-JR3IHT4I.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-VOUCYT4H.js";import{a as z,b as V,c as P}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-OBMOFOUT.js";import"/maintenance_supporter_panelfiles/panel-chunks/chunk-XCVH4I4Y.js";import{b as _,c as a}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-CPJUGRSB.js";import{X as R,_ as y,a as l,b as x,e as n,h as u,k as w,ma as N,p as $,q as i}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-RGMVXNL4.js";function g(d){return!d.startsWith("data:image/svg+xml,")&&!d.startsWith("data:image/png;base64,")?"":c(d)}function T(d){return d.replace(/[/\\:*?"<>|#%]+/g,"").replace(/\s+/g,"-").toLowerCase().substring(0,100)}var r=class extends w{constructor(){super(...arguments);this.lang="";this._open=!1;this._loading=!1;this._error="";this._viewResult=null;this._completeResult=null;this._quickResult=null;this._quickValues=null;this._urlMode="companion";this._printNote="";this._entryId="";this._taskId=null;this._objectName="";this._taskName="";this._generateSeq=0}get _dialogLang(){return this.lang||$(this.hass)}openForObject(e,t){this._entryId=e,this._taskId=null,this._objectName=t,this._taskName="",this._urlMode="companion",this._error="",this._viewResult=null,this._completeResult=null,this._quickResult=null,this._open=!0,this._generate()}openForTask(e,t,s,o){this._entryId=e,this._taskId=t,this._objectName=s,this._taskName=o,this._urlMode="companion",this._error="",this._viewResult=null,this._completeResult=null,this._quickResult=null,this._open=!0,this._generate()}async _generate(){let e=++this._generateSeq;this._loading=!0,this._error="",this._printNote="",this._viewResult=null,this._completeResult=null,this._quickResult=null,this._quickValues=null;try{let t={type:"maintenance_supporter/qr/generate",entry_id:this._entryId,url_mode:this._urlMode};this._taskId&&(t.task_id=this._taskId);let s=[this.hass.connection.sendMessagePromise({...t,action:"view"})];if(this._taskId){if(s.push(this.hass.connection.sendMessagePromise({...t,action:"complete"})),this._quickValues=await this._quickCompleteValues(),e!==this._generateSeq)return;this._quickValues&&s.push(this.hass.connection.sendMessagePromise({...t,action:"quick_complete"}))}let o=await Promise.all(s);if(e!==this._generateSeq)return;this._viewResult=o[0],o.length>1&&(this._completeResult=o[1]),o.length>2&&(this._quickResult=o[2])}catch(t){if(e!==this._generateSeq)return;let s=t?.code,o=t?.message;this._error=s==="no_url"||typeof o=="string"&&o.includes("No Home Assistant URL")?i("qr_error_no_url",this._dialogLang):i("qr_error",this._dialogLang)}finally{e===this._generateSeq&&(this._loading=!1)}}async _quickCompleteValues(){try{let e=await this.hass.connection.sendMessagePromise({type:"maintenance_supporter/object",entry_id:this._entryId});return I((e.tasks||[]).find(t=>t.id===this._taskId))}catch{return null}}_quickRecords(e){let t=this._quickValues??{},s=[t.notes?`\u201C${R(t.notes)}\u201D`:"",t.cost!=null?`${i("quick_complete_defaults_cost",e)} ${y(t.cost,void 0,e)}`:"",t.duration!=null?N(t.duration,e):""].filter(Boolean);return s.length?i("qr_quick_records",e).replace("{values}",s.join(", ")):i("qr_quick_records_nothing",e)}_setUrlMode(e){this._urlMode!==e&&(this._urlMode=e,this._generate())}_print(){if(!this._viewResult)return;let e=this._viewResult,t=e.label.task_name?`${e.label.object_name} \u2014 ${e.label.task_name}`:e.label.object_name,s=[e.label.manufacturer,e.label.model].filter(Boolean).join(" "),o=window.open("","_blank","width=600,height=500"),p=this._dialogLang;this._printNote="";let v=c(t),b=c(s),f=!!this._completeResult,q=!!this._quickResult,S=c(i("qr_action_view",p)),L=c(i("qr_action_complete",p)),Q=c(i("qr_action_quick_complete",p)),k=h=>`<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="color-scheme" content="light">
<title>${v}</title>
<style>
  /* Printable sheet \u2014 must not inherit the phone's dark theme. The QR images
     carry their own white quiet zone and stay scannable either way, but the
     labels below are explicit dark greys and would vanish on a WebView's dark
     canvas. Same reasoning as helpers/report.ts. */
  :root{color-scheme:light}
  body{font-family:sans-serif;text-align:center;padding:20px;background:#fff;color:#1a1a1a}
  h2{margin:0 0 4px}
  .sub{color:#666;font-size:14px;margin-bottom:16px}
  .qr-row{display:flex;justify-content:center;gap:24px;margin:12px 0}
  .qr-col{display:flex;flex-direction:column;align-items:center;gap:6px}
  .qr-col img{width:${q?"170px":f?"200px":"280px"}}
  .qr-label{font-size:13px;font-weight:500;color:#333}
  .url{font-size:10px;color:#999;word-break:break-all;margin-top:8px;max-width:480px}
</style></head><body>
<h2>${v}</h2>
${b?`<div class="sub">${b}</div>`:""}
<div class="qr-row">
  <div class="qr-col">
    <img src="${g(e.svg_data_uri)}" alt="QR Info" />
    <div class="qr-label">${S}</div>
  </div>
  ${f?`<div class="qr-col">
    <img src="${g(this._completeResult.svg_data_uri)}" alt="QR Complete" />
    <div class="qr-label">${L}</div>
  </div>`:""}
  ${q?`<div class="qr-col">
    <img src="${g(this._quickResult.svg_data_uri)}" alt="QR Quick-complete" />
    <div class="qr-label">${Q}</div>
  </div>`:""}
</div>
<div class="url">${c(e.url)}</div>
${h?"<script>setTimeout(()=>window.print(),300)<\/script>":""}
</body></html>`;if(!o){C(this.hass,k(!1),p,!1).then(h=>{h||(this._printNote=i("print_no_tab",p))});return}o.document.write(k(!0)),o.document.close()}_downloadSvg(e,t){let s=decodeURIComponent(e.svg_data_uri.replace("data:image/svg+xml,","")),o=this._taskName?`${this._objectName}-${this._taskName}`:this._objectName;j(s,`qr-${T(o)}-${t}.svg`,"image/svg+xml")}_close(){this._open=!1,this._viewResult=null,this._completeResult=null,this._quickResult=null,this._error="",this._loading=!1}render(){if(!this._open)return n``;let e=this._dialogLang,t=this._taskName?`${i("qr_code",e)}: ${this._objectName} \u2014 ${this._taskName}`:`${i("qr_code",e)}: ${this._objectName}`,s=!!this._viewResult;return n`
      <ha-dialog open .headerTitle=${z(t)} .accessibleLabel=${V(t)} @closed=${this._close}>
        ${P(t)}
        <div class="content">
          ${this._loading?n`<div class="loading">${i("qr_generating",e)}</div>`:this._error?m("error",this._error):s?n`
                    <div class="qr-pair">
                      <div class="qr-item">
                        <img
                          class="qr-image ${this._completeResult?"small":""}"
                          src="${this._viewResult.svg_data_uri}"
                          alt="QR Info"
                        />
                        <div class="qr-item-label">${i("qr_action_view",e)}</div>
                        <button class="dl-btn"
                          @click=${()=>this._downloadSvg(this._viewResult,"info")}>
                          <ha-icon icon="mdi:download"></ha-icon>
                          ${i("qr_download",e)}
                        </button>
                      </div>
                      ${this._completeResult?n`
                            <div class="qr-item">
                              <img
                                class="qr-image small"
                                src="${this._completeResult.svg_data_uri}"
                                alt="QR Complete"
                              />
                              <div class="qr-item-label">${i("qr_action_complete",e)}</div>
                              <button class="dl-btn"
                                @click=${()=>this._downloadSvg(this._completeResult,"complete")}>
                                <ha-icon icon="mdi:download"></ha-icon>
                                ${i("qr_download",e)}
                              </button>
                            </div>
                          `:u}
                      ${this._quickResult?n`
                            <div class="qr-item quick">
                              <img
                                class="qr-image small"
                                src="${this._quickResult.svg_data_uri}"
                                alt="QR Quick-complete"
                              />
                              <div class="qr-item-label">${i("qr_action_quick_complete",e)}</div>
                              <div class="qr-quick-records">${this._quickRecords(e)}</div>
                              <button class="dl-btn"
                                @click=${()=>this._downloadSvg(this._quickResult,"quick-complete")}>
                                <ha-icon icon="mdi:download"></ha-icon>
                                ${i("qr_download",e)}
                              </button>
                            </div>
                          `:u}
                    </div>
                    ${this._taskId&&!this._quickResult?n`<div class="qr-quick-off">${i("qr_quick_complete_off",e)}</div>`:u}
                    <div class="url-display">${this._viewResult.url}</div>
                  `:u}
          ${this._printNote?m("warning",this._printNote):u}
          <div class="action-row">
            <label>${i("qr_url_mode",e)}</label>
            <div class="action-toggle">
              <button class="toggle-btn ${this._urlMode==="companion"?"active":""}"
                @click=${()=>this._setUrlMode("companion")}>${i("qr_mode_companion",e)}</button>
              <button class="toggle-btn ${this._urlMode==="local"?"active":""}"
                @click=${()=>this._setUrlMode("local")}>${i("qr_mode_local",e)}</button>
              <button class="toggle-btn ${this._urlMode==="server"?"active":""}"
                @click=${()=>this._setUrlMode("server")}>${i("qr_mode_server",e)}</button>
            </div>
          </div>
        </div>
        <div class="dialog-actions">
          <ha-button appearance="plain" @click=${this._close}>
            ${i("cancel",e)}
          </ha-button>
          <ha-button
            @click=${this._print}
            .disabled=${!s}
          >
            ${i("qr_print",e)}
          </ha-button>
        </div>
      </ha-dialog>
    `}};r.styles=x`
    .content {
      display: flex;
      flex-direction: column;
      align-items: center;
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
    .qr-pair {
      display: flex;
      flex-wrap: wrap; /* three codes (quick-complete, #192) wrap on a phone */
      gap: 20px;
      justify-content: center;
      width: 100%;
    }
    .qr-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .qr-image {
      width: 240px;
      height: 240px;
      image-rendering: pixelated;
    }
    .qr-image.small {
      width: 180px;
      height: 180px;
    }
    /* #233: what the quick code records; how to get one */
    .qr-quick-records,
    .qr-quick-off {
      font-size: 12px;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .qr-quick-off {
      margin-top: 8px;
    }
    .qr-item-label {
      max-width: 180px;
      font-size: 12px;
      font-weight: 500;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .dl-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: none;
      border: 1px solid var(--divider-color, #e0e0e0);
      cursor: pointer;
      font-size: 13px;
      color: var(--primary-text-color);
      padding: 6px 14px;
      border-radius: 18px;
      transition: background 0.2s, border-color 0.2s;
    }
    .dl-btn:hover {
      background: var(--secondary-background-color, #f5f5f5);
      border-color: var(--primary-color);
    }
    .dl-btn ha-icon {
      --mdc-icon-size: 18px;
    }
    .url-display {
      font-size: 11px;
      color: var(--secondary-text-color);
      word-break: break-all;
      text-align: center;
      max-width: 400px;
    }
    .loading {
      padding: 40px 0;
      color: var(--secondary-text-color);
    }
    .error {
      padding: 20px 0;
      color: var(--error-color, #f44336);
    }
    .action-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
    }
    .action-row label {
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .action-toggle {
      display: flex;
      gap: 4px;
      background: var(--divider-color, #e0e0e0);
      border-radius: var(--ha-border-radius-md, 8px);
      padding: 3px;
    }
    .toggle-btn {
      flex: 1;
      padding: 8px 12px;
      border: none;
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
      border-radius: 4px;
      font-size: 13px;
      transition: all 0.2s;
      line-height: 1.3;
    }
    .toggle-btn:hover {
      background: rgba(0, 0, 0, 0.05);
    }
    .toggle-btn.active {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    }
  `,l([_({attribute:!1})],r.prototype,"hass",2),l([_()],r.prototype,"lang",2),l([a()],r.prototype,"_open",2),l([a()],r.prototype,"_loading",2),l([a()],r.prototype,"_error",2),l([a()],r.prototype,"_viewResult",2),l([a()],r.prototype,"_completeResult",2),l([a()],r.prototype,"_quickResult",2),l([a()],r.prototype,"_quickValues",2),l([a()],r.prototype,"_urlMode",2),l([a()],r.prototype,"_printNote",2);customElements.get("maintenance-qr-dialog")||customElements.define("maintenance-qr-dialog",r);export{r as MaintenanceQrDialog};
