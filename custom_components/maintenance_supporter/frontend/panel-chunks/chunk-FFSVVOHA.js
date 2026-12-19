/*! maintenance_supporter frontend 2.127.0 */
import{a as t}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-ADTQKILS.js";import{e as a,h as l}from"/maintenance_supporter_panelfiles/panel-chunks/chunk-Z34GOEYN.js";function r(e,s){return t("ha-expansion-panel")?a`
      <ha-expansion-panel class=${e.cls??""} outlined .expanded=${!!e.open}
        @expanded-changed=${n=>{n.target===n.currentTarget&&e.onToggle?.(n.detail.expanded)}}>
        <div slot="header" class=${e.headerCls??"collapsible-header"}>${e.header}</div>
        ${s}
      </ha-expansion-panel>`:a`<details class=${e.cls??""} ?open=${!!e.open}
    @toggle=${e.onToggle?n=>e.onToggle(n.target.open):l}><summary class=${e.headerCls??l}>${e.header}</summary>${s}</details>`}export{r as a};
