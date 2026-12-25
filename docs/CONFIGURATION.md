# Configuration Parameters

Complete reference for all configurable parameters in Maintenance Supporter. Parameters are organized by the UI flow in which they appear.

All configuration is done through the Home Assistant UI — there is no YAML configuration.

---

## Global Settings

Accessible via **Settings > Devices & Services > Maintenance Supporter > Configure** (the global entry), or via the **Settings tab** in the sidebar panel:

![Panel settings tab](images/settings-view.png)

> **Both places edit every setting (2.94+).** Settings that used to exist only in the panel are in the Configure dialog too: *General settings* (consumable low threshold, task row actions, reference numbers in lists, objects-table columns, install Assist sentences), *Advanced features* (completion actions), *Home profile · Template gallery* (house / apartment, state or region, hidden templates), *Archive & retention*, *Member avatars*, *Typical battery lifetimes* and *Notification settings* (extra reminders, notify only for a view, weekly digest, warranty reminder). Both write through the same validation, and a test fails the build when a new setting reaches only one of them.

### General Settings

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `default_warning_days` | int | 7 | 0–365 | Days before a task is due when its status changes to `due_soon` (`0` = only on the due date itself) |
| `default_consumable_threshold` | int | 10 | 1–90 | Household floor (%) that *Suggested setups* pre-wires for percent-remaining consumables (ink, toner, brushes, filters …) whose catalog entry uses the default. Existing tasks keep their threshold (2.69+, #146) |
| `battery_low_percent` | int | 20 | 1–90 | Fleet-wide "battery low" floor (%) for batteries without their own Battery Notes threshold; a higher Battery Notes threshold still wins (2.69+, #146). Also in the Configure dialog since 2.87 |
| `battery_recovered_percent` (2.87+, #180) | int | 50 | 20–100 | **Recovery threshold**: a battery that went low stays low — in *Needs now*, the low-count sensor and the fleet task — until its level rises **above** this value or a replacement date is recorded (the roster's *Replaced* action, Battery Notes, the calendar chip). Stops a level that oscillates around the low floor from flipping the fleet task and its auto-completion several times a day. A **lowered** threshold (this floor, or a battery's Battery Notes threshold) is not such a swing: batteries above the new threshold leave the list at once (#205). Settings → General, next to the low floor |
| `battery_low_delay_minutes` (2.105+, #219) | int | 0 | 0–1440 | **Battery counts as low after (minutes)**: a battery must read low this long before it counts as low, so a sensor that reports a very low level for a moment and recovers by itself (some Shelly BT sensors) does not put it on the list, trigger the fleet task or, with the automatic record on, record a replacement. 0 = at once. When it first read low is kept in memory, so a restart waits the delay again. Settings → General, under the recovery threshold |
| `battery_auto_record_recovery` (2.88+, #181) | bool | `false` | — | **Record a replacement automatically when a low battery recovers**: when a battery that was low rises above `battery_recovered_percent`, the replacement date is written to its Battery Notes note and the type's spare cells are taken from stock (the note's `battery_quantity`, once per day) — the same as tapping *Replaced* in the roster, without the tap. Off by default because a level that climbs back on its own (a warmer room, a re-seated cell) is not a swap. Batteries without a Battery Notes note, rechargeables (judged by the cells that went in while the fleet asks which, 2.105+) and the level-less rows are never auto-recorded. Settings → General, under the recovery threshold |
| `part_search_url_template` (2.87+, D#182) | string | `""` | URL with `{q}`, ≤500 | Shopping-search link for parts without a product URL; blank = the Amazon store of the HA country → UI language → `amazon.com`. Settings → General → *Shopping search link* |
| `battery_lifetime_months` (2.83+, D#162) | dict | `{}` | type → 1–240 months, ≤100 entries | **Typical battery lifetimes** per type (`{"CR2032": 24}`), the forecast anchor for batteries without a percentage. Keys are canonical Battery Notes types (aliases folded: LR6 → AA). Precedence: this value → the device's own replacements (median, ≥2) → devices of the same model (median, ≥3) → built-in table → 12 months. Settings → General → *Typical battery lifetimes* |
| `row_action_style` | str | `buttons_compact` | `buttons_compact` / `buttons` | How task rows show *Complete* / *Skip* (2.69+): buttons with their word that become round ones without text in a phone's list, or with the word everywhere. Plain icons were a third style until 2.127.0; a stored `icons` reads as the default. The task card has its own `action_style` |
| `ref_numbers_in_lists` (2.84+) | bool | `false` | — | Show the reference numbers (`#8`, `#8.3`, #170) in front of object and task names in every list (Today, task table, object cards, objects table). Settings → General → *Reference numbers in lists* |
| `currency_decimals` (2.84+) | int | `0` | 0–3 | Decimal places for **every** displayed amount — KPIs, budget tiles and bars, costs in task lists, history, reports and the service booklet, budget alerts, buy-task notes. `0` shows whole numbers (`930 €`), `2` the classic `929.60 €`. Settings → General → *Decimal places for amounts* (also in the Configure dialog → General Settings) |
| `parts_cost_mode` (2.96+, D#104) | enum | `purchase` | `purchase` / `use` | **When spare parts count as spending.** `purchase`: a buy reminder's cost counts; a completion records the value of the parts it used (`parts_cost`) as information only. `use`: every completion books the parts it used at their price (the entry carries `cost_basis: "use"`), and a buy reminder's cost becomes the part's price instead of spending; a battery fleet purchase still counts when bought (fleet swaps write no completion that could value the cells). Every entry keeps how it was booked, so switching never re-values history. A part can override it in its form (*Counts as spending*, 2.107+, #222). Settings → General → *Spare parts count as spending* (also in the Configure dialog → General Settings) |
| `budget_currency` (1.4.9+ in General; 1.4.8+ added 7 currencies; NZD in 2.25/#96; ZAR in 2.126/#311) | enum | `EUR` | EUR, USD, GBP, JPY, CHF, CAD, AUD, NZD, CNY, INR, BRL, CZK, PLN, RUB, SEK, NOK, DKK, UAH, ZAR | Display currency for **all** monetary values — `Avg cost` KPI, activity badges, history rows, and the `unit_of_measurement` of the cost number-inputs in the config flow. The corresponding symbol (e.g. `€`, `$`, `Kč`, `zł`) propagates everywhere. Storage key is still `budget_currency` for backwards-compat |
| `notifications_enabled` | bool | `false` | — | Master toggle for the notification system |
| `notify_service` | string | `""` | — | Notification service to use (e.g., `notify.mobile_app_phone`). Auto-prepends `notify.` if omitted |
| `panel_enabled` | bool | `true` | — | Show the Maintenance Supporter sidebar panel. Takes effect immediately (no restart). The panel is the integration's hub — QR codes, notification links and the auto-dashboard button all point at it — so it defaults **on**; an explicit `false` is honoured |
| `panel_title` | string | `""` (→ "Maintenance") | max 50 chars | Override for the sidebar panel title. Trimmed and capped at 50 characters on save. Leave blank to clear the override and fall back to the default title "Maintenance" |
| `objects_table_columns` (#67) | list[string] | *(9 defaults)* | known column keys | Ordered columns shown in the panel **Objects table** view (the cards/table toggle in *All objects*). Selectable from known object fields only: `name` (always on), `manufacturer`, `model`, `serial_number`, `installation_date`, `warranty_expiry`, `area_id`, `documentation_url`, `notes`, `task_count`, `actions`. Defaults to all of those except `documentation_url`/`notes`. Unknown keys are dropped server-side. Edited under **Settings tab → Objects table columns** |
| `member_display` (2.76+, #169) | map | `{}` | per HA user id: `initials` ≤3 chars, `color` from the 12-colour palette | Per-member **avatar** overrides — the initials-in-a-colour circle shown next to assigned tasks (Today tab, dashboard rows, task page, Lovelace card). Without an entry the initials derive from the user's name and the colour from a stable hash of the user id, so members differ by default. Edited under **Settings tab → Member avatars**; user ids are instance-bound, so the settings export leaves this key out |
| `home_type` (2.93+) | string | `auto` | `auto`, `house`, `apartment` | The home profile's dwelling type. `auto` guesses it from your Home Assistant floors, area names and a few devices; `house` / `apartment` override the guess. Only affects the template gallery's recommendations (*Recommended for your home*) — set under **Settings tab → Home profile** |
| `disabled_template_ids` (2.21+) | list[string] | `[]` | built-in template ids | Built-in templates hidden from the *"From template"* pickers (panel gallery + config-flow). The templates stay functional (a direct `object/from_template` still works); they're only removed from the pickers so a growing catalog doesn't clutter the UI. Toggled under **Settings tab → Template gallery** |
| `install_assist_sentences` (2.44+) | bool | `false` | — | Copy the shipped Assist sentence files into `config/custom_sentences/<lang>/` and reload the conversation agent, so the **classic** (non-LLM) Assist agent recognises the voice intents. Turning it off removes them again. A file you edited yourself is never overwritten or deleted — each installed file carries a checksum of its own content and one that no longer matches is left alone. LLM Assist pipelines do not need this: they pick the intents up as tools regardless |
| `shopping_list_entity` (2.67+) | string (`todo.*` entity id) | `""` | any `todo.*` entity | Mirror the automatic *"Buy …"* reminders for low parts into this Home Assistant to-do list (the built-in Shopping list, a Local To-do, Bring!, …). Checking an item off there completes the reminder and restocks the part by its configured quantity; restocking in the panel removes the row. Only rows the sync created are ever touched. Blank = off. Set under **Settings tab → General** or *General settings* in the options flow |
| `mirror_todo_default_entities` (2.110+, #231) | list of `todo.*` ids | `[]` | ≤5, not `todo.maintenance` | **Default to-do lists**: every task without lists of its own is mirrored into these while it is due (see `mirror_todo_entities` below), so new tasks need no setting. A task's own lists replace them; *Not on any to-do list* keeps a task off. Changing the lists moves the rows of every task that uses them. Empty = off. Set under **Settings tab → General** or *General settings* in the options flow; not part of the settings export |
| `todo_person_lists` (2.125+, #273) | `{user id: todo.* id}` | `{}` | ≤50 people, not `todo.maintenance` | **People's own to-do lists**: a person's tasks (the ones they are responsible for, or shared with them without a rotation) also appear on their own list while due, and a tick there completes the task as them. A tick on a shared list records no person. Set under **Settings tab → General**; not part of the settings export |

> **`part_search_url_template`** (2.23+, settable since 2.87, D#182) is the
> shopping-search link for spare parts without a `product_url` (buy-task link +
> panel part rows) — a URL with a `{q}` placeholder, query precedence GTIN →
> "vendor MPN" → part name. Blank = automatic: the Amazon store of the HA
> **country** (DE/AT/CH → `.de`, FR, IT, ES, NL/BE → `.nl`, PL, SE, TR, BR,
> GB/UK/IE → `.co.uk`, CA, AU, JP, IN, MX, US), then the UI language, then
> `amazon.com`. Settings → General → *Shopping search link* (the placeholder
> shows the resolved default) or the Configure dialog; a template without
> `{q}` or without `http(s)://` is refused.

### Advanced Feature Visibility

These toggles control which advanced features the panel offers and shows — the options in the task dialog and the results in the task views alike. Disabling a feature hides it but does not delete existing data, and a task that already uses one keeps showing its configuration (an adaptive setup, an environmental sensor, a completion action) so what runs stays visible. Sensor predictions have no toggle (2.96+; the former `advanced_predictions_visible` never gated anything): they run for every sensor task with a threshold or counter trigger and are switched off per task in its adaptive settings.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `advanced_adaptive_visible` | bool | `false` | Adaptive scheduling: the per-task section in the task dialog, the *was it needed?* question when completing, recommendations and the interval analysis |
| `advanced_seasonal_visible` | bool | `false` | Seasonal adjustment: its option in the adaptive section and the seasonal cards |
| `advanced_environmental_visible` | bool | `false` | Environmental correlation: the environmental sensor field of sensor tasks and the environmental factor |
| `advanced_budget_visible` | bool | `false` | Show budget tracking settings and dashboard |
| `advanced_groups_visible` | bool | `false` | Show task grouping management section in the panel with create / edit / delete controls |
| `advanced_checklists_visible` | bool | `false` | Show checklist editing per task |
| `advanced_schedule_time_visible` | bool | `false` | Expose the `schedule_time` (HH:MM) field on every date-driven task (interval, calendar kinds, one-time). When off, the coordinator strips stored times before computing status so tasks revert to midnight semantics (but retain the stored value for re-enable) |
| `advanced_places_visible` | bool | `false` | Show an object's **place** (an HA zone) and *Remind only while somebody is there* in the panel's object dialog, plus the dashboard's *Place* filter. Visibility only: a place set before keeps working when it is switched off (see FEATURES → Places) |
| `advanced_completion_actions_visible` | bool | `false` | (1.3.0+) Expose the `on_complete_action` (HA service-call) section in the task dialog. When off, the dialog hides it for new tasks — beginners aren't confronted with service-call YAML — but a task that already has an action (a counter reset wired by Suggested setups, 2.95+) still shows it. *Quick complete* and its prefill are a regular task setting since #233 |

> **Operator mode (read-only end-user view, 1.0.44+)** is not a global flag — it's derived from the HA user role plus an explicit per-user override list:
>
> - **Admins** (and the HA owner) always see the full panel.
> - **Non-admin** users see Operator mode by default — the household actions (`Complete`, `Skip`, `Reset`, `Postpone`, `Snooze`) on each task; Settings tab + every create/edit/delete control hidden.
> - Admins can give chosen non-admin users full panel access — create, edit and delete included: switch on **`operator_write_enabled`** (Settings → Panel Access → *"Allow selected users to create, edit & delete"*) and tick the users in the list that then appears (`admin_panel_user_ids`). The same two settings are in HA Settings → Devices & services → Maintenance Supporter → Configure → **Panel Access**.
> - **Write delegation (2.8.4+):** the list only takes effect while the switch is on. With it off, a listed user is an operator like every other non-admin (the household actions above) — the list is kept for when the switch comes back on. Admin-only commands (global settings, import, vacation, and the allowlist itself) stay admin-only regardless — so a delegated operator can never self-promote.
>
> If a listed user is later deleted in HA, an "orphaned panel-access user" repair issue appears with a one-click `Remove from list` action. The issue clears automatically when the id is removed or the user is recreated.

| Setting key | Type | Default | Description |
|---|---|---|---|
| `admin_panel_user_ids` | list[string] | `[]` | HA user UUIDs (max 50, each ≤64 chars) granted full panel access despite not being HA admins — only while `operator_write_enabled` is on; otherwise they are operators like any other non-admin. Empty list = only admins see the full panel. |
| `shared_device_user_ids` | list[string] | `[]` | (#233 follow-up) Accounts several people use, like a kitchen tablet (Settings → Shared devices; Configure → Panel Access). A completion from one counts for whoever is on duty, the responsible person (on a rotation whose turn it is); the history entry keeps the device as `completed_via`, and the service record and the area report read "Ann (via Kitchen tablet)". Nobody on duty: the account keeps it. A person named for the completion (the action's `completed_by`, a person's own to-do list) whom the task is shared with is credited themselves. Not exported (user ids are instance-bound). |
| `operator_write_enabled` | bool | `false` | (2.8.4+) Master switch for operator write delegation. **Off** (default): the allowlist above has no effect — only HA admins can create / edit / delete, everyone else gets the household actions. **On**: allowlisted non-admins additionally gain full content CRUD (`@require_write`). Admin-gated commands (global settings, import, vacation, allowlist) stay admin-only either way. Admin-only toggle. |

### Notification Settings

Visible only when `notifications_enabled` is `true`.

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `notify_due_soon_enabled` | bool | `true` | — | Send notifications for tasks entering `due_soon` status |
| `notify_due_soon_interval_hours` | int | 24 | 0–720 | Minimum hours between repeated due-soon notifications per task. 0 = notify once |
| `notify_overdue_enabled` | bool | `true` | — | Send notifications for tasks entering `overdue` status |
| `notify_overdue_interval_hours` | int | 12 | 0–720 | Minimum hours between repeated overdue notifications per task. 0 = notify once |
| `notify_triggered_enabled` | bool | `true` | — | Send notifications when a sensor trigger activates |
| `notify_triggered_interval_hours` | int | 0 | 0–720 | Minimum hours between repeated triggered notifications per task. 0 = notify once |
| `quiet_hours_enabled` | bool | `true` | — | Suppress notifications during quiet hours. Reminders that fall into the quiet hours are held and delivered as **one summary** at their end (2.86+) — not as a burst of single pushes. A person's own reminders reach that person's phones in a summary of their own (2.105+) |
| `quiet_hours_start` | time | `22:00` | — | Start of quiet hours (HH:MM) |
| `quiet_hours_end` | time | `08:00` | — | End of quiet hours (HH:MM) |
| `quiet_hours_weekend_enabled` (2.125+, D#277) | bool | `false` | — | **Other quiet hours on some days**: the days picked below use their own times |
| `quiet_hours_weekend_start` | time | `23:00` | — | Start of those days' quiet hours (evening) |
| `quiet_hours_weekend_end` | time | `10:00` | — | End of those days' quiet hours (morning). The night into such a day ends at this time: with Saturday picked, Friday night lasts until Saturday 10:00 |
| `quiet_hours_weekend_days` | list of 0–6 | `[5, 6]` | 0 = Monday … 6 = Sunday | The days with their own quiet hours (Saturday and Sunday by default; Friday and Saturday where that is the weekend) |
| `max_notifications_per_day` | int | 0 | 0–1000 | Maximum notifications per day across all tasks. 0 = unlimited. With a limit the last slots are not first-come-first-served (2.85+): the last 10 % of the limit (rounded down) are kept for **high**-priority tasks and **low**-priority tasks stop at 20 %; a task that was turned away yesterday and never served goes first today; a task that already got a message today yields its repeat while another task is still waiting. A held task is offered again on the next refresh |
| `notification_bundling_enabled` | bool | `false` | — | Bundle multiple due tasks into a single notification |
| `notification_bundle_threshold` | int | 2 | 2–20 | Minimum pending tasks before bundling activates |
| `notification_walk_enabled` (2.127+) | bool | `false` | — | **Send the next task after a button.** A tap on Complete, Skip or Snooze on a reminder sends the reminder of the next most urgent task right away instead of at its own repeat interval, so the list can be worked through from the phone. The next task is one of the same people (a reminder to a person is followed by one of their tasks, a reminder to the household's service by a task that names nobody); overdue and triggered come before due soon, then the task's priority, then the days. Every other rule of a reminder still holds: the status switches, a muted task, the vacation, a snooze, the daily limit; during quiet hours nothing follows. A tap on an outdated reminder starts nothing. |
| `notification_title_style` (1.4.0+) | enum | `default` | `default` / `object_name` / `task_name` | What appears as the notification's TITLE. `default` keeps the per-status text (e.g. *"Maintenance overdue!"* — backwards-compatible). `object_name` uses the object's name as the title (helpful when phones stack notifications); `task_name` uses the task's name. Bundled notifications honour `object_name` but fall back to the count-based title for `task_name` (multi-task bundles can't pick one task) |
| `notification_title_prefix` (2.118+, D#248) | string | `""` | ≤40, one line | Put in front of every notification's title, with every title style (*"Rental · Maintenance Overdue!"*), so a phone that hears from more than one Home Assistant tells them apart. Empty = no prefix |
| `notification_language` (2.121+, #251) | enum | `auto` | `auto` / `en` `cs` `da` `de` `es` `fi` `fr` `hi` `hu` `it` `ja` `ko` `nb` `nl` `pl` `pt` `pt-br` `ru` `sk` `sl` `sv` `tr` `uk` `zh` `zh-hant` | The language of the notifications' titles, messages and action buttons, the test push included. `auto` = Home Assistant's language, as before; the panel keeps each person's own language. A task's own texts (`notification_texts`) go out as written |

Scheduled (non-reactive) reminders, notification scoping and your own notification rule (2.80+):

![Settings: your own notification rule](images/notification-rule.png)

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `reminder_lead_days` (2.17+) | list[int] | `[]` | each 0–365, max 10 | Extra lead-time reminders: one additional reminder fires on each day where a task's days-until-due matches a listed value (e.g. `[14, 3, 0]` = 14 days before, 3 days before, and on the due date). Empty = off. Honours quiet hours, vacation mode, snooze, per-user routing, and the daily limit |
| `notify_completed` (2.83+) | enum | `off` | `off` / `automatic` / `all` | **Completion notifications** (#173 follow-up): household news when a task is completed, with the reason (panel, QR / NFC scan, to-do list, a mirrored to-do list, voice, notification button, shopping-list check-off, service call, sensor recovery) and, when known, who did it. `automatic` announces only completions nobody made on the spot (shopping_list, service, auto_recovery, auto_entity). Sent to the household service (`notify_completed_people` below adds the people of the task); the per-task mute, the scope view, quiet hours and the daily cap apply, repeat intervals and snooze do not. Also fires `maintenance_supporter_notification` with `kind: completed`, `category: activity`, `reason`, `completed_by`, `completed_by_name`, `completed_at`. Settings → Notifications → *Completion notifications* (also in the Configure dialog → Notification Settings) |
| `notify_completed_people` (2.127+) | enum | `household` | `household` / `others` / `everyone` | **Completion news for the task's people** (discussion #298): who else hears that a task is done, besides the household service. `household` = nobody else. `others` = the other people of the task on their own phones: everyone it is shared with (on a rotation, everyone who takes turns) and its responsible person, without the person who completed it. `everyone` = all of the task's people, and always whoever completed it, also on a task that is not theirs or nobody's: a confirmation after an NFC scan, or a task's own text such as *Thank {person} for watering me*. A completion no person made (a sensor, an automation) leaves nobody out. With `others`, somebody who completes a task that is not theirs gets no message of their own, and a task without people stays household news. A deactivated account gets nothing, and a phone the household message reaches anyway (the household service itself, or a member of its notify group; a phone's notify entity and its `notify.mobile_app_…` service count as one phone since 2.129.1) gets it once. It goes to phones and tablets, not to computers with a Companion app (2.129.1+, #330), unless a person has only a computer; a computer that should hear of it can join the household's notify group. The message is the household's: the same text (a task's own texts too), tag and link. The gates are those of `notify_completed`: its mode (no effect while it is `off`; `automatic` still announces only completions nobody made on the spot), the per-task mute, the scope view, quiet hours and the daily limit, against which one completion counts once. `maintenance_supporter_notification` fires once per completion, with the household service as its `target`; with *Only fire the event* nothing is sent to the people either. Without a household service the people still get the message, as they get their reminders. Settings → Notifications → *Completion news for the task's people*, shown while completion notifications are on (also in the Configure dialog → Notification Settings) |
| `notify_event_only` (2.80+) | bool | `false` | — | **Your own notification rule** (#165): fire `maintenance_supporter_notification` and send nothing yourself — an automation is the whole delivery. Repeat intervals, quiet hours and the daily cap still gate *when* the event fires; the send counts as delivered for rate limiting. Settings → Notifications → *Only fire the event, send nothing myself* (also in the Configure dialog → Notification Settings, 2.81+). Needs no notify service (2.81+): with an empty service the event still fires |
| `notify_extra_data` (2.80+) | string (template) | `""` | ≤ 2000 chars | JSON or YAML with Jinja, rendered per notification with every field of the notification event — `kind`, `status`, `priority`, `labels`, `notes`, `object_name`, `area_name`, `task_name`, `object_ref`, `task_ref`, `task_type`, `days_until_due`, `next_due`, `last_performed`, `responsible_user_id`, `sensor_entity_id`, `url`, `target`, `title`, `message` … (the full table: Architecture → *Notification event fields*; `tasks` for bundles carries the same per task). The result must be a mapping; it is merged into the notify call's `data` — your keys override the integration's (`tag`, `url`, `clickAction`, `actions`). A template that fails to render or yields a non-mapping is logged once and ignored — the plain notification still goes out. Example for Ticker: `{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}`; for Pushover: `{"priority": {{ 1 if status == "overdue" else 0 }}}`. Also merged into the Settings *Send test* |
| `notify_scope_view_id` (2.26+) | string | `""` | max 64 chars | Restrict **all** status-change notifications to tasks matching a saved view's **label, user and priority filters** (pick the view under Settings → Notifications → *"Notify only for view"*). Combined with a *"High priority"* view this routes urgent tasks to push while a daily digest covers the rest (#134). Display-only view dimensions (status, sorting, grouping, archived) are ignored; a *"current user"* filter can't be resolved server-side and imposes no restriction; if the referenced view was deleted, notifications fall back to all tasks. Empty = notify for everything |
| `weekly_digest_enabled` (2.15+) | bool | `false` | — | Send a Monday-morning digest summarising the week's due / overdue / triggered tasks through the notify service. Being a scheduled once-a-week send at a fixed morning hour, it **deliberately bypasses quiet hours and the daily limit** — enabling the digest *is* the consent to receive it. A Home Assistant that was not running at 08:00 sends it a few minutes after its start that morning |
| `warranty_reminder_enabled` (2.17+) | bool | `false` | — | Remind once when an object's `warranty_expiry` is exactly `warranty_reminder_days` away. Like the digest, this scheduled send bypasses quiet hours and the daily limit, and is made up after a start that missed 08:00 |
| `warranty_reminder_days` (2.17+) | int | 30 | 1–365 | Lead time for the warranty reminder |

Also exposed: a **"Send test"** button next to the notify service field. It calls `maintenance_supporter/global/test_notification` and surfaces the backend message as a toast — useful for verifying the notify service without waiting for a real due event.

**Per-person delivery** (2.44+): below that button, *Settings → General → Per-person delivery* lists every household member together with the notify services they actually resolve to, and gives each one its own *"Send test"*. This answers the question the household test cannot — *"will Bob get his reminders?"* — because tasks assigned to a person route to that person's Companion device rather than to the household service. A member with no Companion device is shown as *"No own device — uses the household service"* and their button is disabled: nothing is sent, since a send to the household service would land on the admin's phone and falsely suggest the member is reachable. Resolution runs through the same helper the real reminder path uses, so what the list shows is what reminders will use.

### Notification Actions

Mobile actionable notification buttons (requires HA Companion App).

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `action_complete_enabled` | bool | `false` | — | Show "Complete" action button on notifications |
| `action_skip_enabled` | bool | `false` | — | Show "Skip" action button on notifications |
| `action_snooze_enabled` | bool | `false` | — | Show "Snooze" action button on notifications |
| `snooze_duration_hours` | int | 4 | 1–168 | How long **every** Snooze puts a task's reminders off — the task menu, a card, voice and the phone's *Snooze* button alike; the due date stays. When it ends, a reminder the task still needs goes out again, also one announced only once such as *triggered*. In the panel: *Settings → Notifications → Snooze duration (hours)* (shown whether or not the phone's button is on) |

### Vacation Mode (1.2.0+)

When active, suppresses notifications for non-exempt tasks across the vacation window **plus** a trailing buffer (so a task coming due the day you return doesn't fire immediately). Existing task statuses are unaffected — only notifications are held back.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `vacation_enabled` | bool | `false` | Master toggle for vacation suppression |
| `vacation_start` | date | `""` | First day of the vacation window (ISO `YYYY-MM-DD`) |
| `vacation_end` | date | `""` | Last day of the vacation window (ISO `YYYY-MM-DD`) |
| `vacation_buffer_days` | int | 3 | Extra days after `vacation_end` during which notifications stay suppressed |
| `vacation_exempt_task_ids` | list[string] | `[]` | Task IDs exempt from suppression — these keep notifying even during the vacation window |

### Budget Settings

Visible only when `advanced_budget_visible` is `true`.

> Note: `budget_currency` lives under **General Settings** (above) since 1.4.9 — it's used by *every* cost display, not just budgets, so it shouldn't require enabling the Budget advanced feature.

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `budget_monthly` | float | 0.0 | 0–10,000,000 | Monthly maintenance budget. 0 = disabled |
| `budget_yearly` | float | 0.0 | 0–100,000,000 | Yearly maintenance budget. 0 = disabled |
| `budget_alerts_enabled` | bool | `false` | — | Send notification when budget threshold is reached |
| `budget_alert_threshold` | int | 80 | 10–100 | Budget usage percentage that triggers an alert |

### Archive & Retention (2.10.0+)

Panel-managed (Settings → **Archive & Retention**). Automates retiring completed **one-off** tasks. Any task or object can also be archived / unarchived **manually** at any time (panel task & object headers, or the card's quick-action dialog).

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `archive_oneoff_days` | int | 14 | 0–3650 | Auto-archive a completed one-off task this many days after completion. `0` = off (archive manually only). Recurring / sensor-triggered tasks are never auto-archived — they have no terminal "done" state |
| `delete_archived_oneoff_days` | int | 0 | 0–3650 | Auto-delete an **auto-archived** one-off task this many days after it was archived. `0` = never. Applies to auto-archived items only — **manually** archived tasks/objects are never auto-deleted (deleting a manual archive stays an explicit action), and neither is a task whose completion recorded a cost (its spending keeps counting in the budget) |

Archived items are hidden by default in the panel and card (a *Show archived* toggle reveals them) and go **inert** — they read an `archived` status and fire nothing (no triggers, notifications, calendar entries, or active status counts) — **except budget**, where already-spent costs keep counting toward the period totals. Archiving an **object** cascades to its active tasks; unarchiving the object restores exactly those, and unarchiving a recurring task starts a fresh cycle (`next_due = today + interval`).

---

## Per-Object Settings

Each maintenance object is a separate config entry. Accessible via **Settings > Devices & Services > Maintenance Supporter > [Object Name] > Configure > Object Settings**.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `name` | string | *(required)* | Display name of the maintenance object |
| `area_id` | string | `""` | Home Assistant area to associate the object with |
| `place` | string (zone entity id) | *(unset = home)* | Where the object is maintained: one of your Home Assistant zones. Unset, empty or `zone.home` mean home. Drives *Remind only on site*, the arrival message and the calendar events' location. A zone that no longer exists counts as home. Set in the panel's object dialog (with *Places* on in Advanced Features) or via `object/create` / `object/update` |
| `remind_on_site` | bool | `false` | With a place: the object's status and bundled reminders wait until somebody has been in that zone for two minutes (driving past is no stay); a lead-time reminder goes out only if somebody is there on its day. Whoever arrives gets the arrival message, which then stands in for the held reminders. Vacation mode does not silence a place while somebody is there |
| `manufacturer` | string | `""` | Manufacturer name (shown in device info) |
| `model` | string | `""` | Model name (shown in device info) |
| `serial_number` | string | `""` | Serial number (shown in device info, redacted in diagnostics) |
| `installation_date` | date | `""` | Date the object was installed or purchased |
| `warranty_expiry` (#67) | date | `""` | Warranty expiry date (ISO `YYYY-MM-DD`) for asset tracking. Rendered as a colour-coded status chip in the panel object-detail header and the objects table: green "valid until …", amber "expires in N days" (within 60 days), red "expired", or "—" when unset. Round-trips through JSON/CSV export & import |
| `documentation_url` (1.4.0+) | string (URL) | `""` | Link to PDF manual / vendor page / setup guide for this object. Web links (`https://…`) and app links (`obsidian://…`, `onenote:…`, `mailto:…`, #207) are accepted; links that run scripts or open local files (`javascript:`, `data:`, `file:`, `vbscript:` and the like) and protocol-relative URLs are rejected. Shown as a clickable link in the panel object-detail header AND on every task-detail page belonging to this object (1.4.1+) so the manual is always one click away from any maintenance task. When left empty, the header and the objects-table "manual" column fall back to attached documents in the "manual" category (2.47+) |
| `ha_device_id` (2.19+) | string (device id) | `""` | Attach the object to an **existing HA device**: its task entities (sensor / binary sensor / buttons) then appear on that device's page instead of an own virtual device, and the owning integration's device metadata stays untouched — the object contributes **no device of its own** while linked. The area of the linked device is adopted by the object, so moving the appliance moves the object with it. If the linked device disappears, the object falls back to its own device and a **fixable Repairs notice** appears (relink to the suggested best match, or remove the link); the stored id is never cleared for you, so a link that dangles today (after a JSON restore on another instance, or while an integration is removed) still works when the device comes back. Maintenance Supporter's own devices are rejected as link targets — the object's twin carries the appliance's exact name and used to be an easy mispick. Set via the panel object dialog ("Link to existing device") |
| `parent_entry_id` (2.19+) | string (entry id) | `""` | Nest the object under **another maintenance object**, e.g. the *anode rod* under the *water heater*: the panel shows it inside its parent (2.108+, #225, see [Sub-objects](FEATURES.md#sub-objects-2108-225)) and HA nests its device under the parent's (`via_device`). Cycles are rejected at save time. Set via the panel object dialog ("Parent object") or the parent's *Add sub-object* |
| `paused_at` (2.20+) | string (ISO timestamp) | *(unset)* | **Seasonal pause** marker — set = the object is paused. A paused object stays fully visible, but all of its tasks freeze at status `paused`: no due computation, no trigger evaluation, no notifications, nothing on the calendar. Resuming re-anchors every active recurring task to a fresh cycle (the pool pump doesn't come back five months overdue). Set via the panel object actions (*Pause*), not by hand |
| `paused_until` (2.20+) | date | *(unset)* | Optional auto-resume date for the pause — the coordinator resumes the object on its first refresh on/after that day. Unset = paused until you resume manually |
| `predecessor_entry_id` (2.20+) | string (entry id) | *(unset)* | Set on the **successor** created by *Replace object*: points at the retired unit whose history, costs and documents stay browsable. Written by the `object/replace` flow |
| `replaced_by_entry_id` (2.20+) | string (entry id) | *(unset)* | The mirror image, set on the **predecessor** when it is retired by *Replace object*: points at its successor entry |
| `ref_no` (2.79+) | int | *(assigned)* | Reference number (`#8`), assigned once when the object's entry is first set up — in creation order — and never reused; a copy or a successor gets a fresh one. Read-only; a JSON backup carries it (a colliding import is renumbered). `next_task_ref` (int) is the object's high-water counter for its tasks |
| `notes` (1.4.10+) | string (multiline, ≤2000 chars) | `""` | Free-form notes about the object — part numbers, replacement procedures, settings reminders, "spare key in garage drawer", etc. Rendered as **Markdown** since 2.67 (bold, lists, links; newlines preserved). Shown in a dedicated, left-bordered block under the object meta in the panel object-detail header. Editable via panel object dialog or *Object settings* in the config flow |
| `mirror_todo_entities` (2.125+, #273) | list of `todo.*` ids | `[]` | **To-do lists for its tasks**: the object's tasks without lists of their own go onto these while due, instead of the default lists (`mirror_todo_default_entities`). A task's own lists still come first; *Not on any to-do list* keeps a task off. Panel object dialog; carried by the JSON backup |

---

## Per-Task Settings

Tasks are created within an object's options flow via **Add Task** or managed via **Manage Tasks** — or directly in the panel's task dialog:

![Task dialog (reading type, end-of-month schedule)](images/task-dialog-schedule.png)

### Basic Task Fields

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `name` | string | *(required)* | — | Display name of the task |
| `type` | enum | `custom` | — | Category: `cleaning`, `inspection`, `replacement`, `calibration`, `service`, `reading` (record a value — meter readings, level checks; 2.18+), `custom` |
| `enabled` | bool | `true` | — | Whether the task is active. Disabled tasks always show `ok` |
| `schedule_type` | enum | `time_based` | — | Scheduling mode: `time_based`, `sensor_based`, `one_time`, `manual`. The calendar kinds `weekdays`, `nth_weekday`, `day_of_month` and `calendar` (2.89+) are configured via the nested `schedule` object (below) — they can't be expressed by the flat fields — and are reported back under their own `schedule_type` value |
| `interval_days` | int | 30 | 1–3650 | Interval length between maintenance cycles, combined with `interval_unit` (time-based and sensor-based) |
| `interval_unit` | enum | `days` | — | Unit for `interval_days`: `days`, `weeks`, `months`, `years`. Months/years use real calendar arithmetic (last-day clamping, leap years); with the planned anchor a series on the 29th–31st returns to its own day after a short month. Only values other than `days` change pre-2.6.0 behaviour |
| `due_date` | date | *(none)* | — | Due date for a `one_time` task. The task stays active until completed, then becomes **done** (`is_done` — hidden from the card, shown as *Completed* in the panel; distinct from the **archived** retire-state, see *Archive & Retention*). Required for `one_time`; ignored for other modes |
| `interval_anchor` | enum | `completion` | — | How the next due date is computed: `completion` (from completion date) or `planned` (from planned date, prevents schedule drift) |
| `schedule` | object | *(derived)* | — | Nested recurrence object — the canonical storage form since v2.7. Calendar kinds (only expressible here): `{"kind": "weekdays", "weekdays": [0,3]}` (0=Mon … 6=Sun), `{"kind": "nth_weekday", "nth": 1, "weekday": 5, "months": [1,4,7,10]}` (nth 1–5 or -1=last; e.g. "1st Saturday"; `months` optional), `{"kind": "day_of_month", "day": 15}` (1–31, clamped to month length; `day: -1` = **last day of the month**, add `"business": true` to roll back to the previous business day — plain Mon–Fri, or the **Workday integration's** calendar (public holidays, custom working weekdays) when one is configured — 2.18+, #83). Every calendar kind also accepts `"offset": ±N` (clamped ±15) to shift the computed date, e.g. `{"kind": "day_of_month", "day": -1, "business": true, "offset": -2}` = *two days before the last business day*. **Calendar entity** (2.89+, #187): `{"kind": "calendar", "entity_id": "calendar.bio_waste"}` — the occurrences are the start dates of that Home Assistant calendar's events (all-day → the date, timed → the local start day), read via `calendar.get_events` 60 days back / 400 days ahead and refreshed every 15 minutes (immediately after a user action). The task is due **once per event**: the next due is the first event strictly after the last completion (before any completion: the first event on/after creation). No known upcoming event → no due date. `offset`, `season_months` and `ends` apply as on the other calendar kinds; `entity_id` must start with `calendar.` (an invalid value is stored as `null` = no dates). The API response adds `schedule_entity_name` (the calendar's friendly name) for this kind, and every task read carries `next_event_titles` — the titles of the calendar events behind the next due date (2.92+, #189; an empty list for every other kind, and when the due date is not an event date, e.g. postponed). The flat `schedule_type`/`interval_days`/`interval_unit`/`due_date` above are still accepted on create/import for the `time_based`/`one_time` kinds and are always echoed in API responses; the nested `schedule` is echoed alongside them. **Recurrence extras** (2.22+, any recurring kind): `"season_months": [4,5,…,10]` restricts the schedule to those months — an off-season due date rolls forward into the next active month: **interval** kinds land on the 1st of that month ("due once the season starts"; with a *planned* anchor on the first date of their own grid inside the window, so the series keeps its rhythm), while **calendar** kinds keep their pattern inside the window (a *2nd Saturday* task comes due on the 2nd Saturday of the active month, not on the 1st; if the pattern misses that month, the search continues into the next one); `"ends": {"count": N}` and/or `"ends": {"until": "YYYY-MM-DD"}` make the series finite — after N completions (or once the next occurrence would fall past the date) the task stops re-arming and reads *done* (`count` wins when both are set). Both round-trip through export/import. |
| `due_override` (2.22+) | date | *(none)* | — | **Postpone a single occurrence** — a one-shot due-date override for the current cycle, set via the panel's *Postpone…* action or the `maintenance_supporter/task/postpone` WS command (`entry_id`, `task_id`, `until`). The next completion consumes it and the normal cadence resumes. Dynamic state (lives in the Store, not the config entry); exposed on the task's WS payload. Distinct from snooze (notifications only) and reset (re-anchors the recurrence). |
| `schedule_time` | string (HH:MM) | *(none)* | `00:00–23:59` | Optional time-of-day at which the task flips from `due_soon` to `overdue` on the due date. Requires the `advanced_schedule_time_visible` feature flag. Available on every kind that produces a due date — `time_based`, `one_time`, `weekdays`, `nth_weekday`, `day_of_month` (2.77+; interval only before) and `calendar` (2.89+). Not offered on `manual` or `sensor_based` tasks, which have no due date to refine. Interpreted in HA's configured timezone. Empty/unset → midnight semantic (historical behaviour). |
| `warning_days` | int | 7 | 0–365 | Days before due date when status changes to `due_soon`. `0` = warn only on the due date itself (allowed per task and, since 2.68, as the global `default_warning_days`). **Capped by the schedule's own span**: the effective warning window is `min(warning_days, interval span in days)`, so 14 warning days on a 7-day task behave as 7 (a task can never be "due soon" for longer than one whole cycle) |
| `required_completion_fields` | list | `[]` | Details the task demands on completion — any of `notes`, `cost`, `duration`, `photo`, `user`. Enforced centrally, so a button press, to-do tick, NFC tap, notification button, voice command or service call is refused rather than recording a bare completion; automatic completions (trigger recovery) are exempt |
| `last_performed` | date | *(none)* | — | Date the task was last completed. When unset, `next_due` is anchored on `created_at` (set to today on creation), so the task transitions to OVERDUE after `interval_days` instead of being due "today" forever. |
| `created_at` | date | *(today on create)* | — | Anchor date for `next_due` when `last_performed` is unset. Set automatically; serialized in ConfigEntry. Migrated from earliest history timestamp for pre-v1.0.34 entries. |
| `notes` | string (multiline, ≤2000 chars) | `""` | — | General notes about the task. Rendered as **Markdown** on the task detail since 2.67 (a completion's notes in the history since 2.128) |
| `documentation_url` | string | `""` | — | URL to external documentation or manual; app links (`obsidian://…`) work too (#207) |
| `responsible_user_id` | string | `""` | — | HA user ID of the person responsible for this task |
| `assignee_pool` (2.17+) | list[string] | `[]` | max 25 | HA user IDs sharing this task (*Shared with*). With ≥2 members and a `rotation_strategy`, `responsible_user_id` advances to the next member on every completion. Without a rotation and without a responsible person, the task is meant for each of them: each one's reminders and *My Tasks* |
| `rotation_strategy` (2.17+) | enum | *(none)* | `round_robin` / `least_completed` / `random` / `by_weekday` | How the responsible user rotates after each completion. `by_weekday` (2.125+, D#284) follows the due date instead: whoever has its weekday in `weekday_assignees` is responsible, a day nobody has goes to everyone it is shared with. Unset = no rotation |
| `weekday_assignees` (2.125+, D#284) | list of 7 user ids or `null` | *(none)* | Monday first; only people of `assignee_pool` | The person per weekday under the `by_weekday` rotation. The task summary carries `upcoming_turns` (`[{date, user_id}]`, the coming due dates and whose turn each is) for every rotating task; the panel shows them on the task page and in the calendar, and the calendar's person filter keeps each person's own dates |
| `priority` (2.17+) | enum | `normal` | `low` / `normal` / `high` | Triage priority, shown as a badge (▲/▼) on task rows |
| `labels` (2.17+) | list[string] | `[]` | each ≤40 chars, max 25 | Cross-cutting tags (e.g. `safety`, `seasonal`) shown as chips and searchable in the command palette. Entered comma-separated in the UIs |
| `ref_no` (2.79+) | int | *(assigned)* | ≥1 | Reference number within the object (`#8.3` = object 8, task 3), assigned on the coordinator's next refresh after creation, in creation order, never reused. Read-only, carried by JSON backups. Each completed history entry carries its own `ref_no` (`#8.3-2`), handed out in the completion choke point; skips carry none |
| `earliest_completion_days` (2.17+) | int | *(none)* | 0–3650 | Completion window: the task may only be completed within this many days of its due date (0 = only on/after the due date). Unset = complete any time. The WS complete paths return `too_early`; the To-do check-off silently refuses |
| `reading_unit` (2.20+, #83) | string | `""` | ≤32 chars | Display unit of the value a completion records (e.g. `kWh`, `m³`, `km`). A `reading`-type task always asks for the value; any other type asks once it has a unit (2.127+, D#313; *Record a value on completion* in the task dialog). Shown next to the reading input on complete and as the delta unit in the history timeline; each completion's `reading_value` is recorded in history. Round-trips through JSON/CSV export-import |
| `readings` (2.75+, #161) | list[{id, name, unit}] | `[]` | ≤20 slots, name ≤50, unit ≤32 | Named **reading slots**, one per meter, on a task of any type (the task dialog offered them on `reading`-type tasks only before 2.127). With slots, each completion records `reading_values: [{id, name, unit, value}]` (a snapshot, so a later rename keeps old entries intact) instead of the single `reading_value`; deltas match by slot `id`. Edited as rows in the task dialog, as `Name \| Unit` lines in the options flow, and round-trip through JSON (ids kept) and CSV (ids regenerated). Names must be unique per task (case-insensitive; a duplicate is dropped); a slot without a unit inherits `reading_unit`. The options flow matches lines to existing slots **by name** — renaming a slot there starts a new delta chain (the task dialog keeps the id) |
| `custom_icon` | string (mdi) | `""` | — | Custom `mdi:` icon for the task's entities, overriding the type-based default. Max 100 chars. Picked via the icon selector in the task dialog |
| `nfc_tag_id` | string | `""` | — | NFC tag identifier linked to the task (scanning the tag completes it; the QR *info* code is the one that opens it). Max 256 chars; checked for uniqueness — re-using a tag already linked to another task is rejected on save |
| `allow_skip` (#150, 2.71+) | bool | `true` | — | **Skip lock** when set to false: the Skip action disappears from the panel rows, card and quick actions, and the server refuses `task/skip` and the voice SkipTask intent (`skip_disabled`) — automations cannot skip either |
| `mirror_todo_entities` (D#183, 2.87+) | list of `todo.*` ids | `[]` | ≤5, not `todo.maintenance` | **Mirror into to-do lists**: while the task is due, one item *Object: Task* appears on every listed to-do entity; checking it off in any of them completes the task (reason *from a mirrored to-do list*) and clears the rest. On a list that takes due dates (2.110+, #231: CalDAV, Google Tasks, Local To-do, Todoist, …) the item carries the task's next due date and follows it when it moves. Empty = the default lists (`mirror_todo_default_entities`), if any. Panel task dialog only (entity picker); carried by the JSON backup, not by CSV |
| `mirror_todo_use_default` (2.110+, #231) | bool | `true` | — | `false` keeps a task without its own `mirror_todo_entities` off the default to-do lists (the dialog's *Not on any to-do list*). Stored only when false and only without own lists; carried by the JSON backup, not by CSV |
| `complete_when` (2.110+, D#229) | `{entity_id, to_state, any_time?, for_minutes?}` | *(none)* | any entity, state ≤255 chars, `for_minutes` 1–1440 | **Done when**: while the task is due (due soon, overdue or triggered), that entity changing **into** the state completes the task, for example `{"entity_id": "binary_sensor.washer_door", "to_state": "on"}`. Only a real change counts: the entity appearing, or coming back from unavailable or unknown, does not. Recorded as an automatic completion (reason *an entity reached its state*, source `auto_entity`) with the note *Auto-completed: Washer door changed to on*; no completion details are asked for. A task that is not due ignores the change, unless `any_time` is `true` (2.113+, D#240): then every change completes it and starts the next cycle. `for_minutes` (2.113+) wants the state to hold that long before it counts; leaving the state earlier counts for nothing, and a restart during the wait starts over with the next change. Panel task dialog, section *Completing it*; follows a rename of the entity; `null` clears it |
| `notify_enabled` (#173, 2.81+) | bool | `true` | — | **No notifications for this task** when set to false: no status notifications or repeats, no lead-time reminders, no seat in a bundle (nor a count toward its threshold). Dashboard, entities and the weekly digest still include the task. Stored only when false |
| `notify_icon` (#185, 2.89+) | string | — | `mdi:` name, ≤64 | **Notification icon** for this task's push notifications (`data.notification_icon`, rendered by the Android Companion app). Empty = the maintenance type's default (cleaning `mdi:broom`, inspection `mdi:magnify`, replacement `mdi:swap-horizontal`, calibration `mdi:tune`, service `mdi:wrench`, reading `mdi:counter`, custom `mdi:wrench-clock`). An invalid name is refused (`invalid_icon`); a `notification_icon` key in the *Extra notification data* template still wins |
| `notification_texts` (2.121+, #252) | `{kind: {title?, message?}}` | *(none)* | kinds `due_soon` / `due_today` / `overdue` / `triggered` / `completed`; title ≤120 (one line), message ≤500 | **Own notification texts** for this task (task dialog → Notifications). A title replaces the standard title and the title style, a message the standard message; an empty field keeps the standard text. Placeholders: `{task}` and `{object}` everywhere, `{days}` and `{due}` (the day written out in the notification language, *November 20* or *20. November*, with the year when it is not this one) for due soon (lead-time reminders too) and overdue, `{detail}` for triggered (the value the sensor rule shows with the task, #228, empty without one; without it in the text, it follows on a line of its own), `{reason}` and `{person}` for completed. `{days_since}` (2.125+, D#282) for due soon, due today, overdue and triggered: the whole days since the task was last done (`?` when it never was). `due_today` (2.125+, #280, D#283) is the reminder on the due date itself: it goes out once on that day whatever the due-soon repeat interval, a lead-time reminder of 0 days counts as it (no second ping), and without a due-today text the task's due-soon text is used. Anything else in braces stays as written. Bundles and the quiet-hours summary list several tasks and keep the standard texts; the title prefix still goes in front |
| `require_tag_scan` (2.67+) | bool | `false` | — | **Proof of presence**: the task can only be completed by scanning its NFC tag or QR code on the thing itself. Panel, card, to-do list, voice and notification buttons are refused (`tag_scan_required`); automatic trigger-recovery completions stay exempt; the `complete` service accepts `via_tag_scan: true` for automations that react to a real scan |
| `ask_result` (2.129+, D#321) | bool | `false` | — | **Passed or failed**: completing the task asks for the result (the complete dialog; `result` on the `complete` service and on `task/complete`), and the history entry keeps it. A surface that cannot ask records the completion without one. Stored only when true; carried by the JSON backup, not by CSV |
| `on_fail` (2.129+, D#321) | `{due, pause?, pause_self?}` | *(none)* | ids of tasks of the same object | **After a failed result**: `due` is the task that becomes due at once (today; tomorrow if it was completed today; a task that is due keeps its date), `pause` lists tasks that pause until that task is completed or skipped, `pause_self: true` pauses the task itself as well. Needs `ask_result`; a task that is gone, retired, disabled or paused by hand is left as it is. Deleting or moving a named task takes it out of the rule; a duplicated or replaced object and an imported backup point the rule at the copied tasks |
| `entity_slug` | string | `""` | — | Override for the slug used in this task's `entity_id`s. Must match `[a-z0-9_]+` (lowercase letters, digits, underscores), max 64 chars. When unset, the slug is derived from the object and task names. Set through an import or the API (`task/update`) only — deliberately not in the task dialog: it changes the names of the task's entities (and the ids of entities created afterwards), which automations and dashboards refer to |

> **Rotations always have someone on duty (2.42.1+).** Saving a task with a pool of ≥2 members *and* a `rotation_strategy` immediately seeds `responsible_user_id` with the first pool member — the rotation no longer waits for the first completion to name an assignee. Without the seed a fresh rotation task was invisible to every user filter (panel, Lovelace card, calendar card, saved views, per-user notifications) until someone completed it once. The same re-seed happens when the current assignee is edited out of the pool, and existing tasks were repaired by a one-off storage migration.

### Checklist

Available when `advanced_checklists_visible` is enabled globally. Checklists are ordered lists of steps that must be checked off during task completion. Editable both in the **panel task dialog** (textarea, one step per line) and in the **Integration Options** per-task Edit Checklist step.

| Parameter | Type | Description |
|-----------|------|-------------|
| `checklist` | list[string] | Ordered list of step descriptions (max 100 items, 500 chars/item) |

### Spare parts & consumables (2.23+)

A per-object parts list, managed in the panel's object detail (**Parts &
consumables** section) and via the `part/create|update|delete|restock` WS
commands. Static definitions live in the config entry; the mutable stock count
is dynamic state (Store). Parts round-trip through JSON export/import
(regenerated ids, task links remapped, stock restored).

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `name` | string | — | ≤100 | Part name (required) |
| `vendor` | string | `""` | ≤64 | Manufacturer — also feeds the shopping-search query |
| `mpn` | string | `""` | ≤64 | Manufacturer part number — spares often have no retail barcode, so this is usually the sharpest identifier |
| `gtin` | string | *(none)* | 8/12/13/14 digits | Barcode number, validated against the GS1 **GTIN** family check digit — covers **EAN-13** (worldwide), **UPC-A** (North America), EAN-8 and GTIN-14 |
| `storage_location` | string | `""` | ≤120 | Where the part physically lives ("basement shelf B, box 3") — shown before the job (task detail / work sheet) and on the buy task |
| `notes` | string | `""` | ≤500 | Free-form notes about the part (compatible models, "order two, one always fails"). Rendered as **Markdown** since 2.128 |
| `product_url` | string | `""` | http(s), ≤500 | Direct link to buy the part — wins over the shopping search |
| `unit` | string | `""` | ≤16 | Display unit for the stock ("pcs", "kg", "L") |
| `cost` | number | *(none)* | 0–100000 | Price — per **package** when `package_size` is set, else per unit; completing a buy task offers cost = packages × price |
| `package_size` (2.96+, D#98) | number | *(none)* | >0–100000 | Units in one bought package (a 400 ml can: `400` with unit `ml`). Stock, consumption and the threshold count units; the restock amount and the price count packages. Unset = one package is one unit |
| `stock` | number | *(none)* | 0–100000 | Tracked on-hand amount in the part's unit, two decimals (half a can is `0.5`). **Unset = catalog-only part** (identifiers/links only, no tracking, sensor unavailable) |
| `reorder_threshold` | number | *(none)* | 0–100000 | Stock at/below this is *low*: fires the edge-triggered low/out events and (with auto-buy) creates the reminder |
| `restock_quantity` | number | 1 | ≤100000 | How many **packages** completing the buy task adds (× `package_size` units) — editable in the complete dialog |
| `auto_buy_task` | bool | `false` | — | Auto-create a one-off **"Buy {part}"** task while the part is low; it clears itself once restocked above the threshold. A *completed* reminder keeps its cost history and blocks duplicates while the part stays low |
| `reuse` (#208) | string | *(none)* | `charge` · `sharpen` · `clean` · `dry` · `refill` · `restore` | A part that is not used up: a use moves it from the stock to a *waiting* pile (`restoring` in the Store and the export) until *Ready again* puts it back. The pile still counts as owned for the reorder threshold, the buy reminder and the low/out events. Unset = used up |
| `doc_id` | string | *(none)* | — | Legacy single-document link, kept for imports and the API. The panel attaches files to a part with the paperclip on its row (documents linked to the part), any number of them |

**Task link:** `task.consumes_parts = [{"part_id", "quantity", "entry_id"?}]`
(≤10 parts per task, quantity >0 up to 10,000 in the part's unit; edited via the task dialog's
*Consumes parts* checkboxes) — completing the task decrements each linked
part's tracked stock.

**Sharing one stock across objects (2.44+, #111):** with an `entry_id` the
link points at a part owned by a *different* object — three robot vacuums
drawing on one box of dust bags, so the number you see is the number on the
shelf. Pick those under *Parts from other objects* in the task dialog; without
`entry_id` the part belongs to the task's own object, as before. The pool keeps
a single owner, so there is exactly one reorder threshold, one low state, one
stock sensor and one *"Buy …"* reminder for one purchase. Deleting the owning
object does not strand the others: the part and its stock move to the object
that has been drawing on it longest, the remaining links are repointed, and a
repair notification says what went where.
**Decimal quantities are allowed** (#98) — `0.5` litres of oil, `1.5` metres of
hose; values are rounded to 2 decimals and whole numbers collapse back to
integers, while zero or negative input falls back to `1`.

**Shopping search:** parts without a `product_url` link to a search — built
from `part_search_url_template` (a URL with a `{q}` placeholder; blank =
the Amazon store of the HA country, then the UI language — see the note under
*General Settings*) with query precedence **GTIN → "vendor MPN" → name**.

**Entities:** one stock sensor per part on the object device
(`sensor.<object>_<part>_stock`, attributes: threshold, storage location,
`is_low`) and a global `sensor.maintenance_supporter_parts_to_reorder`
counter. Events: `maintenance_supporter_part_stock_low` / `_part_stock_out` /
`_part_restocked` — edge-triggered (one event per crossing, no re-nagging
while low). Dated stock (2.126+): the sensor's `next_expiry` attribute, and
`maintenance_supporter_part_expiring` / `_part_expired`, once per batch.

### Time-of-day Scheduling

Available when `advanced_schedule_time_visible` is enabled globally. Applies to every schedule kind that produces a due date — interval, the three calendar kinds (weekdays, nth weekday, day of month) and one-time tasks (2.77+; interval only before). Manual and sensor-based tasks have no due date, so the field is not offered there. Editable in the **panel task dialog** — tick *Due at a specific time* below the recurrence fields to reveal the HH:MM picker; unticking it clears the stored time — and in the **Integration Options** per-task Edit Task step (plain time field, submit it empty to clear).

**Behaviour:**
- On the due date, the task flips from `due_soon` to `overdue` at the configured `HH:MM` in HA's configured timezone (instead of at midnight).
- Coordinator refresh cadence is 5 minutes, so the status change lands between `HH:MM` and `HH:MM+5min`.
- Calendar events become 30-minute timed blocks starting at `HH:MM` (instead of all-day), so mobile calendar apps can fire reminders.

**Off-behaviour:** When the feature flag is toggled **off**, the coordinator strips `schedule_time` before computing status — tasks revert to the legacy midnight semantic. The stored value stays on disk and re-applies the moment the flag is toggled back on.

**Weekday pattern _with a time of day_:** use the native **Weekdays** kind (`schedule: {"kind": "weekdays", "weekdays": [...]}`) and set `schedule_time` on it — "every Tuesday at 19:00" is `weekdays: [1]` + `schedule_time: "19:00"`. The calendar kinds never drift on a late completion, so the old workaround (a 7-day interval created on the target weekday with `interval_anchor: planned`) is no longer needed; existing tasks built that way keep working unchanged.

### Completion Actions (1.3.0+)

Available when `advanced_completion_actions_visible` is enabled globally. Configured per task in the **task dialog** under two collapsible sections:

![On-complete action editor](images/task-dialog-action.png)

**On-complete action** — fires an HA service call when the task is completed (any path: manual, complete-QR, quick-complete, mobile action). Failures are logged and swallowed; never blocks the completion from being recorded.

| Parameter | Type | Description |
|-----------|------|-------------|
| `on_complete_action.service` | string | HA service in `domain.name` form (regex `[a-z][a-z0-9_]*\.[a-z0-9_]+`, max 100 chars). Examples: `light.turn_on`, `notify.mobile_app_phone`, `counter.increment`. Privileged domains are refused — see below |
| `on_complete_action.target` | dict | Optional HA target. Supported keys: `entity_id`, `device_id`, `area_id`, `label_id`, `floor_id`. Each value is a string or list of strings (max 200 chars per entry, max 50 entries per list) |
| `on_complete_action.data` | dict | Optional service data. Capped at 1 KB JSON-serialised. Anything not JSON-serialisable is dropped |

**Forbidden service domains** — a completion action may nudge devices and send
messages, but it may not run code or control the host. Services in these
domains are rejected: **`shell_command`, `python_script`, `hassio`,
`homeassistant`, `recorder`, `backup`**. This closes an operator→admin
escalation (a delegated operator otherwise setting an action that runs with
system rights). Domain-specific equivalents stay available — use
`light.turn_on` instead of the generic `homeassistant.turn_on`. Note that the
rejection is **silent**: the whole `on_complete_action` is dropped on save
rather than reported as an error, so re-open the task and check the section if
your action didn't stick.

**Who the action runs as** — the action runs with the rights of the user who configured it (`configured_by`, stamped by the server when the action is saved), so a delegated operator cannot schedule an admin-only service. An unchanged action keeps its owner through every later edit (panel dialog, `update_task` service, options flow, object duplicate / replace). A JSON import never trusts an owner named in the file: every imported action runs as the admin who imported it. Actions saved before the owner existed run as before (system context); an action whose user was deleted is skipped with a log warning — save the task again to re-own it.

**Validate configuration** — checks the action without running it: the `domain.service` format, that the service is registered, the domain whitelist, that the target's domain matches the service, and that the target entity exists. Running it for real would already do the maintenance's effect (reset a counter, press a button). Doesn't persist anything; the result indicator (✓ / ✗) auto-clears.

**Stale-entity repair** — coordinator scans `on_complete_action.target.entity_id` on every refresh. If the entity disappears, a repair issue surfaces with two options: **Replace** (pick a new entity via HA's entity picker) or **Remove** (drop the action entirely). Same lifecycle as the existing trigger-entity repair flow.

**Quick complete** (#233) — `quick_complete_defaults` is the per-task switch and its prefill: present (an empty object `{}` included) means the task completes in one tap, without the dialog, from every surface (panel, cards, the lightning-bolt `quick_complete` QR code, a notification button, the button entity, a to-do tick, NFC, voice); absent or `null` means off. The values are what every completion without the dialog records (and what the dialog starts with). Schema mirrors `complete_maintenance(...)` kwargs.

| Parameter | Type | Range | Description |
|-----------|------|-------|-------------|
| `quick_complete_defaults.notes` | string | ≤ 2000 chars | Notes to record |
| `quick_complete_defaults.cost` | float | 0–1,000,000 | Cost to record |
| `quick_complete_defaults.duration` | int (minutes) | 0–525,600 | Duration to record |
| `quick_complete_defaults.feedback` | enum | `needed` / `not_needed` / `not_sure` | Adaptive scheduling feedback (the full feedback enum) |

If *Quick complete* is off, scanning a `quick_complete` QR routes back to the regular complete dialog (`no_defaults` error → frontend fallback) — the QR is never a dead-end. The same fallback opens the dialog when the task requires a photo or a detail the prefill leaves empty. A required note, cost or duration the prefill holds counts as answered on unattended surfaces too (a notification's *Complete* button then appears). Automatic completions record no prefill.

#### Service-Picker UI (1.3.1+)

The task-dialog uses HA's native `<ha-service-picker>` for the *Service* field — start typing to filter the full HA service registry (`light.*`, `notify.*`, `vacuum.send_command`, custom integrations all included).

The *Data* field renders dynamically:
- **Schema-driven**: when the picked service has `fields:` metadata in `hass.services` (e.g. `light.turn_on`, `notify.mobile_app_*`), an `<ha-form>` renders proper widgets per type — number sliders, color pickers, entity selectors, booleans
- **JSON fallback**: services with no `fields:` metadata (e.g. `button.press`, custom integrations without `service.yaml`) fall back to a JSON textfield for free-form data

Switching the service auto-prunes data keys the new service doesn't accept (no leaked `brightness` from `light.*` into a fresh `notify.*` call).

#### Recipe library — common device-side resets

| Maintenance task | `service` | `target` | `data` |
|---|---|---|---|
| Roborock filter / brushes | `vacuum.send_command` | `vacuum.<your_robot>` | `command: reset_consumable`, `params: ["filter_work_time"]` *(or `main_brush_work_time`, `side_brush_work_time`, `sensor_dirty_time`)* |
| HVAC controller "filter dirty" reset | `button.press` | `button.<reset_filter>` | *(empty)* |
| Print-hour / cycle counters | `counter.reset` | `counter.<your_counter>` | *(empty)* |
| LED status indicator (e.g. water filter) | `light.turn_on` | `light.<status_ring>` | `brightness_pct: 80`, `rgb_color: [0, 255, 0]` |
| Custom multi-step reset | `script.<your_reset_script>` | *(empty if script defines it)* | *(empty if script takes no args)* |
| Push notification on completion | `notify.mobile_app_<device>` | *(empty)* | `title: "Filter changed"`, `message: "Roborock S7 filter replaced — next due in 90 days"` |
| Toggle a helper boolean | `input_boolean.turn_off` | `input_boolean.filter_dirty_flag` | *(empty)* |

#### Event-driven alternative (no per-task field needed)

Every completion fires `maintenance_supporter_task_completed` on the HA event bus regardless of whether `on_complete_action` is set. Since 2.75 the payload also carries the task's status sensor as `entity_id` (which is what makes the entry appear under that sensor in the HA logbook) and the recorded readings (`reading_value` / `reading_values`). The payload's `completed_at` field carries the history entry's own timestamp — for a backdated completion (the optional *Completed at* field in the dialog, or the service parameter of the same name) that is the chosen past moment, so automations that aggregate by period (e.g. yearly cost buckets) attribute backfilled entries correctly (#133). Backfills of a moment older than the task's latest completion carry `backfill: true` and deliberately do **not** run the task's `on_complete_action` — resetting a device counter today for work done months ago would act on the wrong state. Power users who prefer YAML automations can subscribe directly:

```yaml
automation:
  - alias: "Reset device counters on task complete"
    trigger:
      - platform: event
        event_type: maintenance_supporter_task_completed
    condition:
      - "{{ trigger.event.data.task_name == 'Replace HEPA filter' }}"
    action:
      - service: vacuum.send_command
        target:
          entity_id: vacuum.s7_max_ultra
        data:
          command: reset_consumable
          params: ["filter_work_time"]
```

Same events fire for skip / reset (`maintenance_supporter_task_skipped`, `maintenance_supporter_task_reset`) for symmetric automations.

### Adaptive Scheduling

Available when `advanced_adaptive_visible` is enabled globally. Configured per task via the **Adaptive Scheduling** menu option.

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `adaptive_enabled` | bool | `false` | — | Enable adaptive interval learning for this task |
| `ewa_alpha` | float | 0.3 | 0.1–0.9 | EWA smoothing factor. Higher = more weight on recent intervals |
| `min_interval_days` | int | 7 | 1–365 | Floor for adaptive interval recommendations |
| `max_interval_days` | int | 365 | 1–3650 | Ceiling for adaptive interval recommendations |
| `sensor_prediction_enabled` | bool | `false` | — | Enable sensor degradation analysis from recorder data |
| `environmental_entity` | string | `""` | — | Entity ID of an environmental sensor for correlation analysis: any sensor with long-term statistics (temperature, humidity, fine dust, soil moisture; the pickers offered only temperature, humidity and pressure before 2.103.4). Editable in the **task dialog** for sensor-based tasks; persisted via `maintenance_supporter/task/set_environmental_entity`. |
| `environmental_attribute` | string | `""` | — | Attribute name if monitoring an attribute instead of the entity state. Home Assistant keeps no long-term statistics of attributes, so there is nothing to compare its value with and it does not change the suggested interval (2.129+); a template sensor made from the attribute does |
| `seasonal_overrides` | dict | `{}` | month 1–12 → 0.1–5.0 | Manual per-month factor overrides. Editable via the "Edit seasonal factors" dialog opened below the seasonal chart; persisted via `maintenance_supporter/task/seasonal_overrides`. Empty = learned from history. |

**On-demand analysis:** **Re-analyze** (v1.0.35+; in the task's ⋮ menu for every adaptive task since 2.96, before only on the recommendation card, which appears once a suggestion exists) calls `maintenance_supporter/task/analyze_interval` and returns the current Weibull/EWA/seasonal result — useful to refresh the view without waiting for the next coordinator cycle.

**Adaptive thresholds** (not directly configurable — determined by history depth):

| Feature | Minimum History |
|---------|----------------|
| EWA smoothing | 2 completions |
| Adaptive suggestions shown | 3 completions |
| Weibull reliability analysis | 5 completions |
| Seasonal adjustment | 6 months of data across different months |

---

## Trigger Configuration

Triggers are configured per task when `schedule_type` is `sensor_based` or when adding a trigger to any task. Configured via **Edit Trigger** in the task action menu.

### Shared Trigger Fields

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `entity_id` / `entity_ids` | string / list | *(required)* | The entity to monitor (`entity_id`), or several at once (`entity_ids`) |
| `attribute` | string | `""` | Monitor a specific attribute instead of the entity state |
| `type` | enum | *(required)* | Trigger type: `threshold`, `counter`, `state_change`, `runtime`, `compound` |
| `entity_logic` | enum | `any` | Multi-entity aggregation: `any` (one entity suffices) or `all` (all must match). A sensor without a reading (unavailable, removed) decides nothing: `any` fires as soon as one sensor reaches, `all` ends as soon as one reports not reaching, and otherwise the trigger stays as it is until the sensor reads again |
| `auto_complete_on_recovery` (#53) | bool | `false` | Opt-in per trigger: when the sensor recovers on its own — salt refilled, filter swapped, water level back up — the recovery **is** the maintenance, so a real completion is recorded (`last_performed` and the time-between-services statistics stay honest) instead of the trigger just clearing. Ticked in the task dialog's trigger section. Only the automatic evaluation path records it; a manual Complete / Skip resets the trigger without double-recording. While such a trigger is active, the rows of the panel and the card show *Completes itself* instead of Complete and Skip (2.120+, D#250), and its reminders carry no Complete and Skip buttons, only Snooze (2.121+); the task's page and menu still complete it by hand |
| `trigger_hold_until_done` (D#229) | bool | `false` | The other way out of a trigger that ends by itself: the task stays triggered until it is completed, skipped or reset, whatever the reading does meanwhile. On a single-shot state change (2.110+, see below), a threshold and a due date (2.120+): a waste drawer that reads lower again by measurement error, a frost forecast that turns milder. Survives restarts; *When … → Keep the task triggered until it is done* in the task dialog. Excludes `auto_complete_on_recovery`; ignored on a counter and a runtime, which only a completion resets, and dropped inside a compound |
| `detail_attribute` (2.109+, #228) | string | *(none)* | An attribute of the watched entity (any entity of a multi-entity or compound trigger) whose value says what the trigger is about, e.g. the `low` list of a medication sensor. While the trigger is active it follows the task's name in the panel and the card, ends the triggered reminder (a bundle line too), is the item's description in the integration's to-do list and the `trigger_detail` field of the notification event. Lists read as `a, b`, a mapping as `key: value`, capped at 200 characters; several entities with the attribute are each named. A number has two decimals at most (two significant digits below one) and the decimal mark of its reader: the notification language in a reminder, Home Assistant's in the to-do list, the viewer's own number format in the panel and the card; the notification event carries it with a point. Numbers with a decimal comma are listed with `; `. A text that is nothing but a decimal with three or more places is rounded the same way (2.121+). *Show with the task* in the task dialog's trigger section; kept by the options-flow trigger edit, which has no field for it |
| `trigger_combinator` (2.59+) | enum | `any` | How the trigger pairs with the task's safety interval. `any`: whichever is met first makes the task due (the historical behaviour). `all`: the task only becomes due once the trigger fired **and** the interval elapsed — the interval acts as a minimum age instead of a deadline (e.g. "replace the filter when the sensor says so, but never more often than every 3 months"). Its due date is the later of the two (2.121+, #260): the sensor's predicted date when there is one, the interval's date while it lies ahead, no date after that until the trigger fires, then the day it fired; lead reminders wait for the trigger. Selectable in the task dialog and both config flows whenever a safety interval is set |

> **Form ids vs stored keys:** the options-flow trigger form labels its first two
> fields `trigger_entity` and `trigger_attribute`, but those ids never reach
> storage — they are translated into `entity_id` / `entity_ids` and `attribute`
> before the trigger config is saved. Use the stored names above when writing a
> trigger through the WebSocket API, an import file, or YAML-style tooling.

A multi-entity threshold in the task dialog — one rule watching several sensors:

![Multi-entity trigger](images/multi-entity-trigger.png)

### Threshold Trigger

Activates when a sensor value crosses above or below a limit — or matches
(`=`) / leaves (`≠`) a discrete level, e.g. a filter-stage or error-code sensor.

| Parameter | Type | Default | Range | Description |
|-----------|------|---------|-------|-------------|
| `trigger_above` | float | *(none)* | — | Trigger when value exceeds this threshold |
| `trigger_below` | float | *(none)* | — | Trigger when value falls below this threshold |
| `trigger_equals` | float | *(none)* | — | Trigger when value equals this level exactly |
| `trigger_not_equals` | float | *(none)* | — | Trigger when value differs from this level |
| `trigger_for_minutes` | int | 0 | 0–43200 | Minutes the condition must hold before triggering (debounce). 0 = immediate. Up to 30 days since 2.121 (#255): *above 3 °C for 15 days* is `21600`; the task dialog shows a long hold in hours or days below the field. When the hold began is kept across restarts. ![A rule that holds for 15 days: 21600 minutes, said in days below the field](images/task-hold-days.png) |

Back in range, the trigger ends by itself: the task goes back to OK, or with
*Auto-complete when the sensor recovers* records the completion. *When the
value is back in range → Keep the task triggered until it is done*
(`trigger_hold_until_done`, 2.120+) keeps it instead, for a reading that can
go back before the job is done.

At least one of `trigger_above`, `trigger_below`, `trigger_equals` or
`trigger_not_equals` must be set. **Several limits in one trigger are
OR-combined** — the task fires when *any* of them is violated. That covers
sensors with two alarm shapes in a single condition, e.g. a countdown that
runs 90 → 0 days and flips to 360 when overdue: `trigger_below: 3` plus
`trigger_equals: 360`, with *Auto-complete when the sensor recovers* — the
reset back to 90 after the service completes the task automatically.

Because the limits are OR-combined, `trigger_above` and `trigger_below`
must not overlap: with `trigger_above: 0` **and** `trigger_below: 5` every
reading is a hit, the trigger can never clear and the task never
auto-completes. The task editor, the options flow, the WebSocket API and the
JSON import refuse a `trigger_below` that is higher than `trigger_above`
(equal limits are allowed — on a count sensor `0`/`0` reads as "anything
but 0"). Want a *band*? Use the two limits the other way round:
`trigger_below: 20` plus `trigger_above: 30` fires outside 20–30.

![One threshold trigger with two limits (below 3 OR equals 360)](images/threshold-multi-limit.png)

### Counter Trigger

Activates when an accumulated value reaches a target. The source is any
numeric sensor, a `number` / `input_number`, or a **counter helper**
(`counter.*`, 2.103.4+, #215): an automation increments it per print, wash or
use, and the task's completion action resets it with `counter.reset`.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `trigger_target_value` | float | *(required)* | Target accumulated value to trigger maintenance |
| `trigger_delta_mode` | bool | `false` | If `true`, counts the change since last completion. If `false`, uses absolute value |

**When the source counter drops or jumps** (delta mode): the baseline is the
reading at the last completion. A decrease that stays *above* the baseline is
treated as a correction — a deleted ghost cycle simply lowers "since last
service" by one. A reading *below* the baseline is treated as a reset or
rollover (device reboot, meter wrap, a record deleted that predates the
service): the baseline moves to the new reading and counting starts from
there. A sudden *increase* is never questioned — if an integration changes
what its sensor means (WashData 0.5.6 turned its stored-records count into a
lifetime odometer on the same entity), the task fires once on the jump; press
*Reset* (or complete it) right after such an update so the baseline
re-anchors. If a device only offers a status and no counter, count cycles
with the [State Change Trigger](#state-change-trigger) instead
(`trigger_target_changes: 30` on `running → finished`); it counts what the
machine actually does but cannot catch up on cycles that ran while Home
Assistant was offline, which the delta counter can.

### State Change Trigger

Activates after a specified number of state transitions. Any entity with
states works, including a selection (`select` / `input_select`, e.g. a
washer's programme switching to *descale*), a `timer` or an `update` that
turns `on` when new firmware is available (2.103.4+).

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `trigger_from_state` | string or list of strings | `""` | Source state to count transitions from (empty = any state). Several states: any one of them counts (2.127+, #167). Without a To state, a hold time (`trigger_for_minutes`) runs on while the entity moves between states outside this list (2.129+) |
| `trigger_to_state` | string or list of strings | `""` | Target state to count transitions to (empty = any state). Several states: any one of them counts (2.127+, #167) |
| `trigger_target_changes` | int | *(required)* | Number of transitions before triggering |
| `trigger_hold_until_done` (2.110+, D#229) | bool | `false` | With `trigger_target_changes: 1` and a From- or To-state: the latch does **not** recover when the entity leaves its alert state; the task stays triggered until it is completed, skipped or reset. Excludes `auto_complete_on_recovery`; holds a threshold and a due date too (2.120+, [shared fields](#shared-trigger-fields)) |

With `trigger_target_changes: 1` the trigger is a **latch**: it activates on
the first matching transition and recovers by itself when the entity leaves
its alert state — the To-state when one is set, or, with only a From-state
set (2.75+, #167), anything but that From-state. `from: ok` → `to: (any)` on
a dock/error sensor with a dozen fault states therefore fires on the first
fault, does not re-fire while the sensor moves between faults, and clears the
moment it reads `ok` again; *Auto-complete when the sensor recovers* records
that recovery as a completion. With neither state set the trigger is a pure
change counter that only resets on completion.

**Several states per side** (2.127+, #167). Each side takes one state or up
to 8. A transition counts when the old state is one of the From-states (or
From is empty) and the new state is one of the To-states (or To is empty).
When only one side is filled in, a change between two of its own states does
not count: `to: error, stuck` fires when a robot goes from `cleaning` to
`error`, stays quiet when it goes on from `error` to `stuck`, and recovers
when it leaves both. `from: off, standby` with no To-state counts every start
out of either, not the step from `off` to `standby`, and such a latch clears
when the entity is back in any of the From-states. With both sides filled in
every named pair counts, also when a state is named on both. A *for
(minutes)* hold keeps running while the entity moves between two To-states.
In the task dialog the From and To fields take several states (Home
Assistant's state picker with the entity's states, or a typed list where no
entity is bound: Enter adds a state, Backspace in the empty field removes the
last one); in the *Configure* dialog both fields are multi-selects. One state
is stored as the plain string it always was, several as a list, so existing
rules, exports and backups stay as they are.

Some states last only a moment: a washer reports `finished` for a minute and
then `off`, while the laundry stays inside. *When the state ends → Keep the
task triggered until it is done* (`trigger_hold_until_done`, 2.110+, D#229)
holds such a latch until someone completes the task, by hand or through the
task's [`complete_when`](#basic-task-fields) entity (the washer's door
opening). The held latch survives restarts like any latch.

### Runtime Trigger

Activates after accumulated operating hours reach a target.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `trigger_runtime_hours` | float | *(required)* | Target accumulated hours before triggering |
| `trigger_runtime_max_session_seconds` (#149, 2.71+) | int | — | Optional per-session cap (1–86400): a single run books at most this many seconds — protects against a sensor stuck ON (lost connection, restart while running) |
| `trigger_on_states` | list[string] | `["on"]` | Entity states considered "running" (e.g., `["on", "running", "active"]`) |

Runtime hours are persisted every 5 minutes and survive restarts. Up to 5 minutes of runtime may be lost on an unclean shutdown. With a max-session cap, a run that exceeds it books exactly the cap — across those persist windows and across restarts.

### Due Date Trigger (2.96+)

For a sensor (or an attribute) that reports **when** the maintenance is due — a `timestamp` (ISO datetime; a naive one is local time) or a `date` (due at local midnight). Its reading is the days left until that date, negative once it has passed. A date helper or entity works the same way (`input_datetime` with a date, `date`, `datetime`; 2.103.4+), e.g. a due date you set by hand.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `trigger_days_before` | int | `0` | 0–365: the task becomes due this many days before the reported date (0 = on the date itself) |

The trigger arms a timer for the moment the date comes within `trigger_days_before`, so it fires on time without the sensor changing. It clears when the device reports a later date — typically after its own "done" button, which the task can press as its completion action; with `auto_complete_on_recovery` that recovery records the completion, and with `trigger_hold_until_done` (2.120+) a later date keeps the task until it is completed. An unreadable state (`unknown`, not a date) keeps the trigger as it was.

### Idle Trigger (2.125+, D#275)

Nothing happened for a number of days: a door latch that has not reported, irrigation that has not run, a rain sensor that stayed dry, or a device gone offline.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `trigger_idle_days` | int | *(required)* | 1–3650: the task becomes due once the entity has been quiet this many days |
| `trigger_idle_mode` | enum | `no_change` | `no_change`: the value (or `attribute`) stayed the same; unavailable in between does not count. `unavailable`: the entity has been `unavailable` or `unknown` that long |

The reading is the days of quiet so far. The count starts again with the next change (or the device coming back) and with a completion, so the task is due again after another quiet stretch. When the quiet began is kept in the trigger's runtime, so a restart does not start it over; the first time it starts from Home Assistant's `last_changed`. A timer wakes the trigger when the quiet is long enough. In the options flow it is a type of its own; as a compound condition only in the panel.

### Template Trigger (2.127+)

A template you write is the rule. It is active while the template is true and ends when the template turns false. It watches no entity of its own, so it has no `entity_id`, `entity_ids` or `attribute`; those and the fields of the other types are dropped when the rule is saved.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `value_template` | string | *(required)* | A Home Assistant template that gives true or false, at most 2000 characters, e.g. `{{ states('sensor.filter_hours') \| float(0) > 500 }}` |

What counts as an answer:

- Only a real true or false. A text (`on`, `true` in quotes), a number (`1`, `0`), nothing or a list is no answer, and neither is a render that fails. The template is rendered strictly: a misspelled variable is an error, not an empty value that a comparison would quietly turn into false.
- A false counts only while every entity the template read has a state. While one of them is `unavailable`, `unknown` or missing, a false is held back: the template's own defaults (`float(0)`) produced it, not a reading. A true counts at any time. For a rule on a value being *low* (`... | float(0) < 20`) a default would therefore read as true when the sensor drops out: leave the default away (`| float < 20`), so that a missing reading is an error and changes nothing.
- Without an answer the rule keeps the state it has: it neither starts nor ends. The reason stands on the task page under the template, in the task's `trigger_problem` (the WebSocket task data and the task sensor's attribute) and once in the log; the next answer clears it.

When it is checked: a template must be a text with a template in it (a fixed text is refused) and valid syntax. A new or changed template is also rendered once at save, and refused when it gives no true or false or fails; the refusal names what it gave. A template that is left as it is does not get rendered again by an edit, so a task can be renamed while one of its sensors is unavailable. An import and its *Check first* look at shape and syntax only (the devices of a restored backup may report later) and list a rule they drop like any other problem.

Who may write one: an administrator. A template can read every state in Home Assistant, so a new or changed `value_template` is refused for anyone else, also where *Allow selected users to create, edit & delete* is on. They can still edit everything else about a task that has a template rule, and the panel shows them the template read-only.

`auto_complete_on_recovery` and `trigger_hold_until_done` work as for a threshold. Not available: `trigger_for_minutes` (refused when it is not 0) and a template as a condition of a compound trigger (refused; use a template binary sensor helper as the condition's entity). After a completion the task reads done for ten minutes; a template that is still true then makes it due again. Home Assistant renders the template again when an entity it read changes, and once a minute for a template that uses `now()`. Renaming an entity does not rewrite the text of a template (Home Assistant does not rewrite templates either), and a template rule raises no *entity missing* repair.

A template rule has no chart. For a history and a chart, put the same template into a template binary sensor (*Settings › Devices & services › Helpers › Template › Binary sensor*) and give the task an ordinary on/off rule on that helper.

### Compound Trigger

Combines multiple trigger conditions with AND/OR logic.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `compound_logic` | enum | `AND` | How to combine conditions: `AND` (all must be active) or `OR` (any suffices). The value is upper-cased when the trigger is built, so a stored `and` works too — but the sensor attribute always reports `"AND"` / `"OR"` |
| `conditions` | list | *(required)* | List of trigger conditions, each with its own type, entity, and parameters |

Each condition in the list is a complete trigger configuration (entity, type, type-specific parameters). Nested compound triggers are not supported, and a template trigger cannot be a condition.

![Compound trigger](images/compound-trigger.png)

---

## Calendar Tab (panel — 1.5.0+)

One of the four tabs in the Maintenance panel (*Today · Dashboard · Calendar · Settings*) — between *Dashboard* and *Settings* — it shows upcoming maintenance as a chronological list rather than a grid. Designed for *"what's coming up?"* glances; the Dashboard tab is status-grouped and answers a different question. Independent of the HA Calendar entity (`calendar.maintenance_schedule`) — that one is still exposed for HA-native consumers, the panel tab adds status pills + cost + sensor-prediction confidence.

| Control | Values | Description |
|---|---|---|
| **Window chips** | `7 days` / `14 days` / `30 days` / `1 year` *(1.5.2+)* | How far forward to look. Default `30 days`. The 1-year view collapses empty days so 365 rows don't drown the few real events. Config key on the calendar card: `window_days: 7 \| 14 \| 30 \| 365`. |
| **Past-window chips** | `30 days` / `90 days` back | Switch the list from "what's coming" to "what happened": the rows come from the completion/skip history instead of `next_due`, labelled by event type, and clicking one opens the history entry for editing. Mutually exclusive with the forward window. Config key: `past_days: 30 \| 90` (set it and the card starts in past mode — it wins over `window_days`; empty days are always collapsed here). The card editor's *Default window* dropdown offers both past windows (2.96+). |
| **User filter** | `All Users` / `My Tasks` | Same dropdown as the Dashboard's *User* filter; resolves *current_user* against `hass.user.id`. |
| **Source icon** *(1.5.1+)* | `mdi:clock-outline` (time-based), `mdi:clock-time-four-outline` (time-based with adaptive interval), `mdi:trending-up` (sensor-based, HA primary color) | Tells you at a glance whether the date is a hard schedule or a sensor regression estimate. |
| **Prediction confidence pill** *(1.5.1+)* | `predicted · high confidence` (green border), `medium` (amber), `low` (red) | Sourced from `threshold_prediction_confidence`; only renders for sensor-based events that aren't already `triggered`. |
| **Projected recurrences** | up to 5 per task per window | Time-based tasks project their next 5 occurrences within the window at **55 % opacity** with an *"every N days"* subtitle to mark them as hypothetical. Sensor tasks are NOT projected (we can't honestly predict the next sensor firing). |
| **Status sort within a day** | overdue → triggered → due_soon → ok | Then alphabetical by object/task name. |
| **Today highlighting** | accent-color date pill + *TODAY* badge | The first day of the window. Overdue and triggered tasks bucket here regardless of their actual `next_due` date. |
| **Empty days** | italic *"No maintenance"* | Preserves vertical rhythm in 7/14/30 views; collapsed entirely in the 1-year view. |
| **Operator mode** | visible (read-only) | The Calendar tab is intentionally always available; only Settings is admin-only. |

Click any event row → opens the existing task-detail page (existing `_showTask` navigation). Avg-cost shows on the right using the configured `currency_symbol`.

No backend changes feed this tab — it consumes the existing `maintenance_supporter/subscribe` payload and computes buckets client-side via `frontend-src/helpers/calendar-bucket.ts`.

---

## Lovelace Card Config (`custom:maintenance-supporter-card`)

The card is WS-driven (subscribes to `maintenance_supporter/subscribe`) so it always reflects the current task state without polling. All config keys are optional — empty / unset means "show all".

| Key | Type | Default | Description |
|---|---|---|---|
| `title` | string | `"Maintenance"` (i18n) | Card header |
| `show_header` | bool | `true` | Show the count badges (Overdue / Due Soon / Triggered). They count the tasks the card's filters and saved view select, before `max_items` (2.96+; earlier versions counted the whole home on a filtered card) |
| `show_actions` | bool | `true` | Show the "Complete" button on each task row. `false` also hides the header's *New object* / *New task* buttons unless `show_create` says otherwise |
| `show_create` (#234) | bool | follows `show_actions` | Show the header's *New object* / *New task* buttons (only users with write access see them anyway). `false` keeps *Complete* on a kitchen tablet without the create buttons |
| `action_style` | `buttons` / `icons` | `buttons` | How that button looks (2.69+): a labelled button, or the plain check icon (an open circle on a task with *Quick complete*), which the preset *Simple list for a shared tablet* uses. The card's own choice: it does not follow the household's *Task row actions* |
| `show_assignee` | bool | `true` | Show the responsible user on each task row — with a rotation this is whose turn it is. Rows without an assignee show nothing; the name is resolved via `users/list` (a read-tier command, so non-admin household members see it too) |
| `filter_labels` | list | — | Limit the card to tasks carrying at least one of these labels (OR semantics, like `filter_objects`) |
| `filter_priority` (#134) | list | — | Limit the card to these priority levels (`low` / `normal` / `high`, OR semantics). Tasks without an explicit priority count as `normal` |
| `filter_users` (#310, 2.127+) | list | — | Limit the card to these people: Home Assistant user ids, and `current_user` for whoever is looking at the card, so one card on a shared dashboard shows each person their own tasks. A task counts for its responsible person (on a rotation, whoever's turn it is); with nobody responsible, for everyone it is shared with. A task without a person never matches. OR semantics, ANDed with the other filters and with a saved view's person. The card editor lists the people under *People* |
| `show_documents` | bool | `true` | Show the task's linked documents and its documentation link as chips on the row; a web link opens directly, a stored file through a signed URL. Two chips at most, the rest as *+N* (the task lists them all); completion photos are left out. In a narrow card (a phone, a dashboard column) the chips sit on a line of their own under the task. Rows without documents render nothing |
| `compact` | bool | `false` | Tighter rows without the *object · type · phase* line and a smaller *Complete*; the assignee sits before the task as their avatar (the name in the tooltip), so a row stays one line (#234) |
| `max_items` | int | `0` (unlimited) | Cap on the number of tasks shown |
| `filter_status` | string[] | `[]` | Show only tasks whose `status` is in the list. Values: `overdue`, `triggered`, `due_soon`, `ok` |
| `filter_objects` | string[] | `[]` | Show only tasks of these objects. The card editor stores each object's entry id, so a renamed object stays on the card; object names written by hand work too (2.104+) |
| `filter_areas` | string[] | `[]` | Show only tasks whose parent object sits in one of these HA areas (area **ids**, OR semantics, ANDed with the other filters). Objects without an area never match. This is what a per-room wall dashboard uses |
| `filter_due_min_days` | int | unset | Lower bound on `days_until_due` (inclusive). E.g. `1` hides everything due today or overdue |
| `filter_due_max_days` | int | unset | Upper bound on `days_until_due` (inclusive). E.g. `0` = today and overdue only, `-1` = overdue only. Combined with `filter_due_min_days` this expresses a window (`min: 1, max: 7` = "this week"); it is what the auto-dashboard's due-date buckets use. Tasks without a computed `days_until_due` (e.g. a sensor-triggered task with no next due date) are excluded as soon as either bound is set |
| `entity_ids` | string[] | `[]` | **(1.0.45+)** HA-native filter — show only tasks whose `sensor_entity_id` or `binary_sensor_entity_id` matches. Combines additively with the other filters. |
| `view_id` | string | unset | **(2.26+)** Scope the card to a **saved view**: the view's status/user/label/priority filters apply **on top of** the card's own filters (AND). The view's `current_user` filter resolves against the logged-in user; its sorting/grouping are panel display settings and are not applied on the card. A deleted view id degrades to "no view filter" rather than an empty card |

**Adding the card from the picker (1.0.45+)** auto-populates `filter_status: ["overdue", "triggered", "due_soon"]` and `max_items: 10` so the new card immediately shows the actionable subset rather than every task.

**Visual editor** covers the everyday keys without touching YAML — title, header/actions/create/compact toggles, max items, *Set up as a simple list* (#234: compact rows, the open circle, no create buttons or document chips, the person before the task; each option stays changeable), status chip-row, object multi-checkbox-list, HA-native entity-multi-picker, and (2.26+) a saved-view dropdown (shown once any views exist; views are created in the panel toolbar). The two due-window keys (`filter_due_min_days` / `filter_due_max_days`) have **no editor controls** — set them in YAML; they survive a round-trip through the visual editor.

## Constants & Internal Defaults

These values are not user-configurable but affect behavior:

| Constant | Value | Description |
|----------|-------|-------------|
| Coordinator refresh interval | 5 min | Periodic status recomputation |
| Startup grace period | 5 min | Time before marking entities as unavailable after HA start |
| Missing entity threshold | 6 refreshes (~30 min) | Refreshes before creating a repair issue for unavailable entities |
| Max history entries per task | 500 | Type-aware pruning: sensor-trigger noise (activated/cleared) is dropped first, oldest-first; completions/skips/resets only when the history is full of real actions |
| Manual-completion dedup window | 30 s | Duplicate Complete actions within the window (e.g. a double tap from two phones) count as one action; a reset or skip re-arms it immediately |
| Runtime persistence interval | 5 min | How often accumulated runtime hours are saved to config entry |
| Weibull reliability target | 90% | Reliability level used for Weibull interval recommendations |
| Seasonal factor range | 0.3x – 3.0x | Floor and ceiling for seasonal interval multipliers |
| Environmental factor range | 0.5x – 2.0x | Floor and ceiling for environmental adjustment factors |
| Environmental correlation minimum | \|r\| >= 0.3 | Pearson correlation threshold before applying environmental adjustment |
| Degradation min data points | 10 | Minimum hourly recorder data points for regression analysis |
| Budget alert rate limit | 24 hours | Minimum interval between repeated budget alerts |
