/*! maintenance_supporter frontend 2.127.0 */
var r="current_user";function n(e){return typeof e.responsible_user_id=="string"&&e.responsible_user_id?[e.responsible_user_id]:[...new Set((e.assignee_pool||[]).filter(s=>typeof s=="string"&&s))]}function i(e,s){return!!s&&n(e).includes(s)}export{r as a,n as b,i as c};
