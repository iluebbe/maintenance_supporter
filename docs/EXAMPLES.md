# Use Cases & Examples

Real-world recipes: what to configure for common maintenance scenarios, plus
copy-paste YAML for automations, cards, and dashboards. Feature background in
[FEATURES.md](FEATURES.md); every parameter in [CONFIGURATION.md](CONFIGURATION.md).

## Use Cases

### Car Maintenance — Oil Change by Mileage

Track oil changes using a **counter trigger** in delta mode. Connect to an odometer entity (e.g., from an OBD-II integration) and set a target of 15,000 km. Each time you complete the task, the counter resets and begins accumulating from the current reading. A time-based interval of 365 days runs in parallel as a fallback.

### HVAC Filter Replacement — Airflow Drop Detection

Monitor a filter airflow sensor with a **threshold trigger** set to activate below 60%. Enable **adaptive scheduling** so the integration learns your actual replacement intervals. After 5+ replacements, Weibull analysis provides a reliability-based recommendation — replacing the filter before it degrades enough to trigger.

### Pool Pump — Weekly Pressure Check with Threshold Alert

Combine a time-based schedule (7-day interval for manual pressure checks) with a **threshold trigger** on a pressure sensor that activates above 1.5 bar. The time-based schedule handles routine inspections, while the trigger catches sudden pressure spikes between checks.

### Washing Machine — Descaling Every 50 Cycles

Use a **state change trigger** monitoring a binary sensor that tracks wash cycles (on → off transitions). Set the target to 50 changes. Each completion resets the counter. A parallel time-based interval of 180 days ensures descaling happens even if the machine is used less frequently than expected.

### Pool Filter: Backwash When the Pressure Drop Grows (2.127+)

A clogging sand filter shows in the difference between the pressure before and after it, and no single sensor reports that difference. Give the task a sensor rule of the type **Template** and write the comparison yourself:

```jinja
{{ states('sensor.pool_filter_pressure_in') | float
   - states('sensor.pool_filter_pressure_out') | float > 0.5 }}
```

The task is due while the difference is above 0.5 bar. With *Record the task as done* as the way the rule ends, the backwash completes it: the difference falls, the template turns false, and the completion is in the history. The two `float` filters have no default on purpose. While one of the sensors is unavailable the template fails instead of calculating with a 0, and a template without an answer changes nothing: the task neither becomes due nor completes because a sensor dropped out. The task page shows the template with its current answer, and the reason when there is none.

Only an administrator can write the template. If you want the pressure difference in a history chart as well, create a template sensor helper for the difference and put an ordinary threshold rule on it instead.

### Waste Collection — Once per Calendar Event (2.89+)

Point a task at the calendar your waste-collection integration (or an ICS subscription) exposes — or, for a handful of dates you know in advance, create a *Local Calendar* (Settings → Devices & services → Add integration → Local Calendar) and type them in: schedule type **Calendar entity**, pick `calendar.waste_collection`, optionally an offset of −1 day for "the evening before". The task comes due on each pickup date and, once completed, moves to the **next** pickup — it never re-fires for the collection you just handled, which is exactly what a state trigger on the calendar's sensor could not do. When one calendar carries every bin (Waste Collection Schedule's default), the task names the next pickup — *Put the bins out · Residual waste, Paper* — on the dashboard, in the notification and on the to-do list (2.92+), so one task covers all bins. The same pattern fits street-sweeping calendars, chimney-sweep appointments, or a shared family calendar with "change the pool filter" entries.

![Task dialog: a calendar entity as the schedule](images/task-dialog-calendar.png)

### Spare parts (2.23+) — the filter is already on the shelf

Give the coffee machine a *Descaling tablets* part (stock 6, reorder at 1,
storage "utility cabinet") and link it to the descaling task via **Consumes
parts** in the task dialog. Every completion decrements the stock; when it
hits the threshold, a one-off **"Buy Descaling tablets"** task appears with
the part number, price and shopping link in its notes — complete it after the
delivery and the stock is topped back up. No automations to write, but the
edge-triggered events are there if you want them.

> **Since 2.67 the two automations below ship built-in**: pick a to-do list
> under Settings → General → *Shopping list* and buy reminders mirror into it
> automatically — checking an item off completes the reminder and restocks the
> part. Keep the YAML versions only if you need custom behaviour:

```yaml
automation:
  - alias: "Shopping list: spare part running low"
    triggers:
      - trigger: event
        event_type: maintenance_supporter_part_stock_low
    actions:
      - action: todo.add_item
        target:
          entity_id: todo.shopping_list
        data:
          item: "{{ trigger.event.data.part_name }} ({{ trigger.event.data.object_name }})"
```

The two other stock edges work the same way — `part_stock_out` fires when the
last piece is used (stock hits 0), `part_restocked` when stock climbs back
above the threshold:

```yaml
automation:
  - alias: "Urgent: spare part used up"
    triggers:
      - trigger: event
        event_type: maintenance_supporter_part_stock_out
    actions:
      - action: notify.mobile_app_phone
        data:
          title: "Out of stock"
          message: "No {{ trigger.event.data.part_name }} left for {{ trigger.event.data.object_name }}"

  - alias: "Shopping list: remove restocked part"
    triggers:
      - trigger: event
        event_type: maintenance_supporter_part_restocked
    actions:
      - action: todo.remove_item
        target:
          entity_id: todo.shopping_list
        data:
          item: "{{ trigger.event.data.part_name }} ({{ trigger.event.data.object_name }})"
```

### Book spare parts from a button or an automation (2.105+, #218)

The part actions are services, addressed by the part's stock sensor. A
dashboard button that throws away one dead cell from the *to charge* pile,
and one that puts the charged ones back in stock:

```yaml
type: horizontal-stack
cards:
  - type: button
    name: Cell is dead
    icon: mdi:trash-can-outline
    tap_action:
      action: perform-action
      perform_action: maintenance_supporter.part_dispose
      data:
        entity_id: sensor.tv_remote_aaa_eneloop_stock
  - type: button
    name: Charged
    icon: mdi:battery-charging-100
    tap_action:
      action: perform-action
      perform_action: maintenance_supporter.part_ready_again
      data:
        entity_id: sensor.tv_remote_aaa_eneloop_stock
```

`part_dispose` takes one without `quantity`, `part_ready_again` all waiting
ones. `part_restock` takes either `delta` (bought six: `delta: 6`) or
`absolute` (counted the shelf: `absolute: 14`).

`part_use` (2.108+, #226) books some used outside a task: the washer fluid
topped up between two oil changes, a cell for the kitchen scale. It comes off
the stock like the parts of a completion (a reusable part's used ones wait to
be ready again) and books nothing as spending. An NFC tag on the shelf that
takes one jug, in the part's unit:

```yaml
automation:
  - alias: "Washer fluid: a jug taken from the shelf"
    triggers:
      - trigger: tag
        tag_id: garage-washer-fluid
    actions:
      - action: maintenance_supporter.part_use
        data:
          entity_id: sensor.garage_shelf_washer_fluid_stock
          quantity: 5
```

Without `quantity` it takes one.

`part_purchase` (2.113+, #238) records a purchase with its price, as the
completion of the part's buy task (the open reminder, or a new one): the stock
goes up and the price counts as spending, or for a part that counts when used,
goes into its price. `quantity` counts packages for a part bought in packages;
give `unit_price` or the total `cost`, and `date` for a past day:

```yaml
action: maintenance_supporter.part_purchase
data:
  entity_id: sensor.garage_shelf_washer_fluid_stock
  quantity: 3
  unit_price: 7.49
  notes: Hardware store, on sale
```

### React to sensor triggers firing

Condition-based tasks (threshold / runtime / count) fire
`maintenance_supporter_trigger_activated` the moment the watched entity
crosses its limit, and `maintenance_supporter_trigger_deactivated` when it
recovers — independent of the notification settings:

The payload carries the maintenance sensor (`entity_id`), the task's
`entry_id` and `task_id` (2.96+), the watched entity (`trigger_entity`), the
crossing value (`trigger_value`) and the `trigger_type` — a compound trigger
sends `compound_logic` and `condition_states` instead of the entity and value,
and fires once when the task activates, not when each of its conditions does:

```yaml
automation:
  - alias: "HVAC filter pressure trigger"
    triggers:
      - trigger: event
        event_type: maintenance_supporter_trigger_activated
        event_data:
          entity_id: sensor.hvac_system_filter_replacement
    actions:
      - action: notify.mobile_app_phone
        data:
          message: >
            Maintenance trigger fired: {{ trigger.event.data.trigger_entity }}
            is at {{ trigger.event.data.trigger_value }}
```

### Pause for the season, order a part, switch the vacation on (2.127+)

The actions behind the panel's other buttons take the same addresses as the
ones above: a task by its sensor, a part by its stock sensor, an object by
its `entry_id` (the object picker fills it in; `list_objects` returns it).

```yaml
# The pool is closed from November: freeze it and everything on it until April.
- alias: "Pool: winter pause"
  triggers:
    - trigger: time
      at: "08:00:00"
  conditions:
    - condition: template
      value_template: "{{ now().month == 11 and now().day == 1 }}"
  actions:
    - action: maintenance_supporter.pause_object
      data:
        entry_id: 01JEXAMPLEPOOLENTRYID
        until: "{{ (now().replace(year=now().year + 1, month=4, day=1)).date() }}"
```

```yaml
# The shop confirmed the order: note it on the part, so its buy reminder waits.
- action: maintenance_supporter.part_order
  data:
    entity_id: sensor.pool_chlorine_tablets_stock
    quantity: 2
    expected_date: "2027-03-12"
    note: "Order 4711"
```

```yaml
# Everyone has left: no reminders until someone is back, plus one day.
- alias: "Vacation mode with the house"
  triggers:
    - trigger: state
      entity_id: zone.home
      to: "0"
      for: "24:00:00"
  actions:
    - action: maintenance_supporter.set_vacation
      data:
        enabled: true
        buffer_days: 1
```

```yaml
# What is running low, as a morning message.
- action: maintenance_supporter.list_parts
  data:
    low_only: true
  response_variable: low
- if: "{{ low.count > 0 }}"
  then:
    - action: notify.mobile_app_phone
      data:
        message: "Low: {{ low.parts | map(attribute='name') | join(', ') }}"
```

`postpone_task` moves one due date and leaves the rhythm alone;
`snooze_task` only mutes the reminders for the snooze duration from the
settings. Pausing, changing or deleting needs write access when a person
makes the call, and `set_vacation` an admin.

### On-Complete Actions (1.3.0+) — close the loop with the device

When you complete a maintenance task in HA, your *device* often still thinks it's overdue: the Roborock app keeps nagging that the filter needs replacing, the HVAC controller still has the "filter dirty" flag set, the printer's hour counter keeps climbing. With an **on-complete action** the integration can call the device-side reset for you the moment you mark the task done.

Enable the feature under **Settings → Advanced Features → Completion actions** (default OFF). Each task then exposes a *Service* picker (autocomplete over your full HA service registry) and a data form that renders from the service schema — no YAML, no copy-pasting from automations.

#### Roborock vacuum — reset filter consumable counter

The Roborock integration exposes `vacuum.send_command` for sending raw RoboROCK commands. To reset the filter consumable counter when you complete the *Replace HEPA filter* task:

| Field | Value |
|---|---|
| **Service** | `vacuum.send_command` |
| **Target** | `vacuum.s7_max_ultra` *(your vacuum entity)* |
| **Command** | `reset_consumable` |
| **Params** | `["filter_work_time"]` |

The mobile-app reset and the HA-side completion now stay in sync. *Validate configuration* in the dialog checks the service, the target and their domains before you save — it does not press the button (that would reset the counter as if the maintenance was done); the first real completion does.

> **Same pattern works for** `["main_brush_work_time"]`, `["side_brush_work_time"]`, `["sensor_dirty_time"]` — one task per consumable, each with its own reset. Or use an HA `script:` that resets all four if you want a single task for "full deep clean".

#### HVAC filter — reset the controller's "filter dirty" button

If your HVAC integration exposes a button entity for the filter-life reset (the original example from issue #41):

| Field | Value |
|---|---|
| **Service** | `button.press` |
| **Target** | `button.lscontrol_dk_reset_filter` *(your HVAC reset button)* |
| **Data** | *(empty — `button.press` takes no params)* |

The data section auto-falls-back to an empty JSON field for `button.press` since the service has no schema.

#### 3D Printer — reset the runtime counter on nozzle replacement

For OctoPrint / Bambu / Klipper users tracking print hours via `counter` or `input_number`:

| Field | Value |
|---|---|
| **Service** | `counter.reset` |
| **Target** | `counter.printer_nozzle_hours` |

When you complete the *Replace nozzle every 500h* task, the counter resets so the next 500h cycle starts cleanly.

#### Water filter — toggle the "fresh filter" status indicator

If you've wired a `light` or `switch` (e.g. an LED ring) as a visual status indicator:

| Field | Value |
|---|---|
| **Service** | `light.turn_on` |
| **Target** | `light.water_filter_status_ring` |
| **Data** *(rendered from schema)* | `brightness_pct: 80`, `rgb_color: [0, 255, 0]` *(fresh-green)* |

After 30 days another automation flips the same light to red — and now your physical indicator and the HA task status agree.

#### Pure event-driven — for power users who prefer YAML automations

### Route notifications yourself (Ticker, Telegram, Pushover …)

Every notification the integration sends also fires `maintenance_supporter_notification` (2.80+, #165). Switch on *Settings → Notifications → Only fire the event, send nothing myself* and let an automation deliver — here into [Ticker](https://github.com/analytix-energy-solutions/ticker), with the task's priority deciding the category:

```yaml
automation:
  - alias: Maintenance → Ticker
    triggers:
      - trigger: event
        event_type: maintenance_supporter_notification
    actions:
      - action: ticker.notify
        data:
          category: "{{ 'urgent' if trigger.event.data.priority == 'high' else 'maintenance' }}"
          title: "{{ trigger.event.data.title }}"
          message: "{{ trigger.event.data.message }} (#{{ trigger.event.data.task_ref }})"
          critical: "{{ trigger.event.data.status == 'overdue' }}"
          navigate_to: "{{ trigger.event.data.url }}"
```

If you would rather keep the integration's own sending and only add fields, use *Extra notification data (template)* instead — it is merged into every notify call's `data`:

```jinja
{"category": "maintenance", "critical": {{ priority == "high" }}, "navigate_to": "{{ url }}"}
```

### Completion automations without on_complete_action

You don't *have* to set `on_complete_action`. Every completion (panel button, complete-QR, quick-complete-QR, mobile action) fires the integration event `maintenance_supporter_task_completed`. Wire your own automation:

```yaml
automation:
  - alias: "Reset Roborock filter on task complete"
    trigger:
      - platform: event
        event_type: maintenance_supporter_task_completed
        event_data:
          task_name: "Replace HEPA filter"
    action:
      - service: vacuum.send_command
        target:
          entity_id: vacuum.s7_max_ultra
        data:
          command: reset_consumable
          params: ["filter_work_time"]
```

The event approach is more flexible (template conditions, multiple actions, delay/wait, etc.); the per-task field is the no-YAML shortcut for the common case.

### Quick complete (1.3.0+, per task since #233) — record a completion in one tap

For tasks where the *act* of doing the maintenance is the input (no notes to type, no cost to enter), turn on *Quick complete* once on the task (task dialog → *Completing it*), optionally with a prefill, and print a **lightning-bolt QR code** instead of the regular check-mark one. The same switch makes the task complete in one tap on a dashboard card (a kitchen tablet), in the panel and from a notification.

Example for a **filter swap on the Roborock vacuum**: stick the lightning-bolt QR inside the dust-bin lid. Each filter replacement is just *swap → close lid → scan QR with phone* and the completion is recorded with your pre-set notes / cost / duration / *needed* feedback. No dialog, no typing. Great for high-frequency manual chores (litter-box scoop log, plant-watering log, espresso-machine-descale, HVAC quick-vacuum).

If the task asks for something a tap cannot give (a photo, a required detail the prefill leaves empty), the scan falls back to the normal complete dialog so you're never stuck.

![QR dialog](images/qr-dialog.png)

### Deep links — open an object or task from anywhere (#160)

The QR codes are just URLs into the panel; you can build the same links in
notifications, dashboards or automations. An object *is* a config entry, so
its `entry_id` is the key (stable for the life of the object):

| URL | Opens |
|-----|-------|
| `/maintenance-supporter?entry_id=<entry_id>` | the object's detail page |
| `/maintenance-supporter?entry_id=<entry_id>&task_id=<task_id>` | the task's detail page |
| `…&task_id=<task_id>&action=complete` | the task with the completion dialog already open |
| `…&task_id=<task_id>&action=quick_complete` | completes silently with the task's prefill (falls back to the dialog while *Quick complete* is off or the task needs details) |

Overview deep links (2.74+) land on a tab of the panel's start page — with
the task list already filtered, sorted or switched to a saved view — so a
dashboard button (`navigation_path`) or a notification tap can open exactly
the list you want:

| URL | Opens |
|-----|-------|
| `/maintenance-supporter?tab=today` | the Today tab — overdue + triggered, due today, this week |
| `/maintenance-supporter?tab=dashboard` (also `calendar`, `settings`) | that tab |
| `/maintenance-supporter?status=overdue` | the Dashboard task list filtered to overdue (`overdue`, `due_soon`, `triggered`, `ok`) |
| `/maintenance-supporter?sort=object` | the list sorted by object (`due_date`, `object`, `type`, `task_name`, `area`, `assigned_user`, `group`) |
| `/maintenance-supporter?view=Garden%20chores` | one of your saved views, by name (case-insensitive) or id |
| `/maintenance-supporter?entry_id=<id>&section=documents` | the object page with that section unfolded and scrolled into view (`tasks`, `documents`, `parts`, `history`; 2.87+) |

`status=` and `view=` imply the Dashboard tab; an explicit `sort=` or
`status=` wins over the saved view's own. The tab and the sort are
remembered like a tap on them, the status filter is not. Unknown values are
ignored. The links work while the panel is already open, too — an in-app
navigation re-reads them.

Where the ids come from:

- `maintenance_supporter.list_tasks` returns `entry_id` and `task_id` for
  every row — ideal for a summary push whose tap opens the first task:

  ```yaml
  - action: maintenance_supporter.list_tasks
    data: { status: overdue }
    response_variable: due
  - action: notify.mobile_app_phone
    data:
      title: "{{ due.count }} overdue tasks"
      message: >-
        {% for t in due.tasks %}• {{ t.object_name }} — {{ t.name }}
        {% endfor %}
      data:
        url: "/maintenance-supporter?entry_id={{ due.tasks[0].entry_id }}&task_id={{ due.tasks[0].task_id }}"
  ```

- Every lifecycle event (`maintenance_supporter_task_completed`,
  `_task_skipped`, `_task_reset`, `_trigger_activated`,
  `_trigger_deactivated`) carries both ids in `trigger.event.data`.
- The task's QR dialog in the panel shows the full URL — copy it from there
  for a one-off link.

The parameters are consumed once and stripped from the address bar, so a
bookmarked link behaves like a fresh tap every time.

### Object documentation URL (1.4.0+) — keep the manual within reach

Each object can carry a link to its PDF manual / vendor page / setup guide. Set it once via *Edit Object → Manual / documentation URL* (right under *Serial number*). The link then renders as a clickable line in:

- **the object detail page** (between the serial number and installation date)
- **every task detail page** belonging to that object (1.4.1+, distinguished by the book icon and the object name in parentheses, e.g. *Manual (Roborock S7)*)

Real-world fit: you're staring at the *Filter replacement* task on your phone, ready to do the work — one click and the actual PDF (or Roborock support article) opens in your browser. No more "where did I save that link" search. Combine with the task's **QR info code** for a hands-free flow: scan the code → the task page opens → tap the manual. (An NFC tag linked to a task *completes* it when scanned — use it for the moment the work is done, not to look something up.)

URL safety: only `http://` and `https://` URLs are accepted; `javascript:`, `data:`, and protocol-relative URLs are silently rejected.

### Warranty tracking + objects table (#67) — see what's still covered at a glance

Give each object a **warranty expiry date** (*Edit Object → Warranty expiry*, next to *Installed*). The object detail and the objects table then show a colour-coded chip — green *"valid until 2027-05-01"*, amber *"expires in 30 days"* once it's within 60 days, or red *"expired"* — so one glance tells you what's still under warranty before you pay for a repair.

The **All Objects** view has a cards/table toggle. The table lists every object in columns; choose which columns under **Settings → Objects table columns** (Name, Manufacturer, Model, Serial, Installed, Warranty, Area, Manual, Notes, Tasks, actions — defaults to all but Manual/Notes). On a phone it falls back to cards. A **CSV export** button downloads the whole list — one row per object, including ones with no tasks yet — for an asset spreadsheet.

### Notification title style (1.4.0+) — distinguish stacked notifications at a glance

When your phone stacks multiple HA notifications, only the title is visible without expanding the stack. The default per-status title (*"Maintenance overdue!"*) makes a stack of overdue alerts collapse to one indistinguishable line — you can't tell which device needs attention without tapping.

**Settings → Notifications → Notification title style** (panel, 2.96+; also Configure → Notification Settings) offers three options:

| Choice | Title shown on the phone | Best for |
|---|---|---|
| `default` | "Maintenance overdue!" / "Maintenance triggered" / etc. | Backwards-compatible — keep this if any of your HA automations filter on the existing title strings |
| `object_name` | The maintenance object's name (e.g. *Pool Pump*) | Most users — at a glance you know *which device* needs work |
| `task_name` | The task's name (e.g. *Filter cleaning*) | Useful when one object has many distinct tasks and you want to know what kind of maintenance |

Bundled notifications (multiple due tasks for the same object) honour `object_name`. `task_name` doesn't map cleanly for multi-task bundles, so those keep the count-based default.

**Title prefix** (2.118+): with more than one Home Assistant sending to the same phone (a home and a rental, say), put a name in **Settings → Notifications → Title prefix** (also Configure → Notification Settings). It goes in front of every title, with every style and for every kind of notification: *"Rental · Maintenance Overdue!"*, *"Rental · Pool Pump"*. The field suggests the home's name from *Settings → System → General*. A prefix that already ends in a separator (`Rental:`, `[Rental]`) is joined with a space only. The `maintenance_supporter_notification` event and the extra-data template see the prefixed title, the message stays as it was.


## Examples

### Automation: Notify on Overdue Task

On HA 2026.7+ the easiest way is the new automation editor: pick the trigger
**"A maintenance task became overdue"**, target the task (or a whole object /
area / the entire home), and add your notify action — no YAML needed. The
same building block in YAML:

```yaml
automation:
  - alias: "Notify when maintenance is overdue"
    triggers:
      - trigger: maintenance_supporter.task_became_overdue
        target:
          entity_id: sensor.family_car_oil_change
    action:
      - service: notify.mobile_app_phone
        data:
          title: "Maintenance Overdue"
          message: >
            {{ state_attr('sensor.family_car_oil_change', 'friendly_name') }}
            is overdue by {{ state_attr('sensor.family_car_oil_change', 'days_until_due') | abs }} days.
```

### Maintenance away from home

The built-in part is *Places* (see
[FEATURES → Places](FEATURES.md#places-maintenance-away-from-home)): an
object at another zone, reminders only on site, a message on arrival. For
your own reactions, Home Assistant's zones give you the rest.

**A dashboard card that appears only on site (HA 2026.10+).** Edit the
maintenance card, open *Visibility* and add two conditions: the zone
condition (*Anna is in Allotment*) and the maintenance condition *A
maintenance task needs attention* for the shed's tasks. The card then shows
up only while somebody is there and something is due. Since 2026.10 the
visibility tab offers the automation conditions of integrations, and Home
Assistant evaluates them on the server, so this works on every device.

**Your own arrival reaction**, for example a voice announcement on a speaker
in the shed:

```yaml
automation:
  - alias: "Shed: tell me what is due"
    triggers:
      - trigger: zone
        entity_id: person.anna
        zone: zone.allotment
        event: enter
    conditions:
      - condition: maintenance_supporter.task_needs_attention
        target:
          entity_id: sensor.garden_shed_oil_the_gate
    actions:
      - action: tts.speak
        target:
          entity_id: tts.home_assistant_cloud
        data:
          media_player_entity_id: media_player.shed_speaker
          message: "The gate lock needs oil."
```

**The shopping list when you walk into the store.** With a shopping list
picked under *Settings → General*, buy reminders land in that to-do list. Create a
zone for the store (a passive one keeps it off the map and out of the
person's state), then:

```yaml
automation:
  - alias: "Shopping list at the hardware store"
    triggers:
      - trigger: zone
        entity_id: person.anna
        zone: zone.hardware_store
        event: enter
    actions:
      - action: todo.get_items
        target:
          entity_id: todo.shopping_list
        data:
          status: needs_action
        response_variable: items
      - condition: template
        value_template: "{{ items['todo.shopping_list']['items'] | count > 0 }}"
      - action: notify.mobile_app_anna_phone
        data:
          title: "You are at the hardware store"
          message: "{{ items['todo.shopping_list']['items'] | map(attribute='summary') | join(', ') }}"
```

A drive past the store rarely triggers it: phones report zone changes with
a delay, so it is reliable when you stop there, not when you pass by. Keep
the store zones few (Android watches up to 100 zones, iOS fewer).

### Service Call: Complete a Task with Details

Since 2.71 `entity_id` accepts a **list** (or a comma-separated string) on
`complete`, `skip` and `reset` — every task runs its own completion rules,
refusals are collected without blocking the others, and per-task values
(`cost`, `duration`, `reading_value`, `reading_values`, `via_tag_scan`) stay single-entity so
they can't fan out into the budget.

`list_tasks` rows carry everything a notification or a follow-up action
needs (#151/#158): `entity_id` (the task sensor, registered id — feed it
straight into `complete`/`skip`/`reset`), `last_performed`,
`days_since_last_completed`, `trigger_type`, `trigger_current_value`,
`trigger_current_delta` (delta-mode counters: progress since the last
service), `trigger_target` and `trigger_unit` (`h` for runtime, the source
entity's unit for threshold/counter, none for state-change counts).
Who does it (#210): `responsible_user_id` and `responsible_user` (the person
entity, the same one `update_task` takes) name whoever is responsible, and
`shared_with` lists the person entities under *Shared with*. Who it is meant
for (#232): `assigned_user_ids` and `assigned_persons`, the responsible
person, else everyone it is shared with. These are the people its
reminders reach and whose *My Tasks* list it. The task sensors carry the
same attributes, so a dashboard can show a chore only to the people who
have to do it, wherever it evaluates templates (auto-entities filters, a
template sensor, a custom card's conditions):

```jinja
{# true for a task shared with Anna and Ben and nobody responsible #}
{{ 'person.anna' in state_attr('sensor.dishwasher_clean_filter', 'assigned_persons') }}
```

```yaml
# "printer ink at 54.2 %", "brush head 0.9 / 6 h" — then complete the first
# overdue task by the id the row hands back.
- action: maintenance_supporter.list_tasks
  data: { status: overdue }
  response_variable: due
- action: notify.mobile_app_phone
  data:
    message: >-
      {% for t in due.tasks %}• {{ t.object_name }} — {{ t.name }}
      {%- if t.trigger_current_value is not none %} ({{ t.trigger_current_value }}
      {{- '/' ~ t.trigger_target if t.trigger_target is not none }}
      {{- ' ' ~ t.trigger_unit if t.trigger_unit }}){% endif %}
      {% endfor %}
- action: maintenance_supporter.complete
  data:
    entity_id: "{{ due.tasks[0].entity_id }}"
    notes: "done from the notification"
```

```yaml
service: maintenance_supporter.complete
data:
  entity_id: sensor.hvac_system_filter_replacement
  notes: "Replaced with HEPA filter model XYZ-400"
  cost: 45.99
  duration: 30
```

A reading task with several **reading slots** (2.75+) takes the values by
slot name (case-insensitive) — a meter left out is simply not recorded:

```yaml
service: maintenance_supporter.complete
data:
  entity_id: sensor.utility_meters_monthly_reading
  reading_values:
    Water cold: 1234.5
    Electricity: 48210
```

The newest values are on the task sensor as `last_readings`, so a template
can show them without touching the history:
`{{ state_attr('sensor.utility_meters_monthly_reading', 'last_readings')['Water cold'] }}`.

### Complete a tag-gated task from an automation (2.67)

A task with **Only complete by scanning the tag** refuses every remote completion — that is
the point. An automation that reacts to a *physical* presence signal (a wall
button next to the machine, a Bluetooth beacon, a second NFC reader) asserts
it with `via_tag_scan`:

```yaml
automation:
  - alias: "Furnace filter: complete from the wall button"
    triggers:
      - trigger: state
        entity_id: event.furnace_room_button
    actions:
      - action: maintenance_supporter.complete
        data:
          entity_id: sensor.hvac_system_filter_replacement
          via_tag_scan: true
          notes: "Confirmed at the unit (wall button)"
```

### Backfill a past completion (#133)

`completed_at` records when the work was *actually* done (must not be in the
future). The `maintenance_supporter_task_completed` event carries the same
moment as `completed_at`, so period-bucketing automations (e.g. yearly cost
counters keyed on `trigger.event.data.completed_at`) attribute it correctly.
If the moment is older than the task's latest completion, only the history
entry is written — the live cycle, trigger latch and rotation stay untouched.

```yaml
service: maintenance_supporter.complete
data:
  entity_id: sensor.family_car_oil_change
  completed_at: "2026-03-14 10:30:00"
  cost: 129.50
  notes: "Backfilled from the garage invoice"
```

### Attribute and assign chores from automations (#128)

Both fields take a **person entity** (a validated picker — no free-text user
names), which must be linked to a Home Assistant user account. When
`completed_by` is omitted, the user who triggered the call is recorded
automatically — a dashboard tap attributes itself.

```yaml
# "Alice did it" — record who completed, e.g. from a per-person dashboard button
service: maintenance_supporter.complete
data:
  entity_id: sensor.kitchen_take_out_trash
  completed_by: person.alice
```

```yaml
# Hand the task to whoever is at home when it becomes due
service: maintenance_supporter.update_task
data:
  entry_id: "{{ trigger.event.data.entry_id }}"
  task_id: "{{ trigger.event.data.task_id }}"
  responsible_user: person.bob
```

To remove an assignment, call `update_task` with `clear_responsible_user: true`
instead. For tasks with an assignee pool, a manual assignment simply sets the
current responsible person — rotation continues from there on the next
completion.

`add_task` and `update_task` also take *Shared with* (#232): `shared_with`
lists person entities (an empty list clears it) and `rotation` is
`round_robin`, `least_completed`, `random` or `none`. A rotation needs at
least two people and always has one of them on duty. Without a rotation
and without a responsible person, the task is meant for each of them.

```yaml
# A chore for both parents, not for the kids
service: maintenance_supporter.update_task
data:
  entry_id: "{{ entry_id }}"
  task_id: "{{ task_id }}"
  clear_responsible_user: true
  shared_with: [person.anna, person.ben]
  rotation: none
```

`list_tasks` picks one person's tasks (#210): the ones they are responsible
for, and the ones shared with them that nobody is responsible for.

```yaml
# Every evening, tell Alice what is overdue for her
- action: maintenance_supporter.list_tasks
  data: { person: person.alice, status: overdue }
  response_variable: hers
- if: "{{ hers.count > 0 }}"
  then:
    - action: notify.mobile_app_alice_phone
      data:
        message: "{{ hers.tasks | map(attribute='name') | join(', ') }}"
```

### Automation: Handle Mobile Notification Actions

```yaml
automation:
  - alias: "Handle maintenance notification actions"
    trigger:
      - platform: event
        event_type: mobile_app_notification_action
    condition:
      - condition: template
        value_template: "{{ trigger.event.data.action.startswith('MS_') }}"
    action:
      - service: notify.mobile_app_phone
        data:
          message: "Maintenance action processed: {{ trigger.event.data.action }}"
```

> **Note:** Mobile notification actions (Complete, Skip, Snooze) are handled automatically by the integration once switched on in *Settings → Notifications → Mobile Action Buttons* (off by default; the Configure dialog has the same page). The automation above is only needed for custom follow-up actions.

### Lovelace Card

![Lovelace card](images/lovelace-card.png)

When you add the card from the Lovelace card picker (1.0.45+), it auto-fills with sensible defaults — `filter_status: ["overdue", "triggered", "due_soon"]` + `max_items: 10` — so the first impression is "the 10 things that need attention" rather than every task. The visual editor exposes status chips, an object multi-checkbox, an HA-native entity picker, and the usual show_header / show_actions / show_assignee / compact / max_items toggles.

Each row shows **who is responsible** when a user is assigned — for a rotating chore that is whose turn it is next. Switch it off with `show_assignee: false`.

```yaml
type: custom:maintenance-supporter-card
title: Maintenance Overview
show_header: true
# All filters are optional and additive. Empty / unset = show all.
filter_status: [overdue, triggered, due_soon]
filter_objects: [Family Car, Electric Car]
filter_labels: [garden]        # one card per subject
# show_documents: false        # hide the document chips on each row
entity_ids: [sensor.hvac_system_filter_replacement, binary_sensor.family_car_oil_change_overdue]
max_items: 10
```

> **Non-English Home Assistant?** The per-task *status* sensor
> (`sensor.<object>_<task>`), the days-until-due countdown
> (`…_days_until_due`) and the global `sensor.maintenance_supporter_*`
> sensors keep the ids shown here in every language. The other per-task
> **companions** — the `_overdue` binary sensor, the next-due sensor and the
> complete / skip / reset buttons — get their name from a **translated**
> string, so their suffix is localized (on a German install the binary sensor
> ends in `_uberfallig`). An object created **in an area** carries the area in
> front of all its task ids (`sensor.<area>_<object>_<task>`). Look the exact
> id up under *Settings → Tools → States* (*Developer tools* before Home Assistant 2026.8) or on the object's device page — see
> [Entity naming](#entity-naming).

### The whole panel as a card (2.84+, #174)

A dashboard subview that *is* the panel — no sidebar entry needed. Use a
**panel** view (one card, full width); the card fills the screen below it.

```yaml
views:
  - title: Maintenance
    path: maintenance
    type: panel
    subview: true            # optional: reachable by link, no tab in the top bar
    cards:
      - type: custom:maintenance-supporter-panel-card
        tab: today           # optional: today | dashboard | calendar | settings
        # view: Garden Chores  # optional: open a saved view (name or id)
        # height: 700px      # optional: fixed height for mixed (non-panel) views
```

Deep links work on the dashboard's URL just like on the sidebar panel:
`/lovelace/maintenance?tab=calendar`, `?status=overdue`, `?entry_id=…&task_id=…`.

### Battery Fleet Card

![Battery Fleet Card](images/battery-fleet-card.png)

The full Battery Fleet view as a dashboard card (#135) — low now, due soon,
the shopping line, and the complete roster with sparklines and the
exclude/add/track-self-charging controls. It is the same section the fleet
task's detail page renders; for text-only dashboards the
`batteries_due` / `batteries_due_soon` sensor attributes remain available
(2.71+ adds `batteries_due_detailed` — structured rows with name, type,
quantity and current level for automations).

```yaml
type: custom:maintenance-battery-fleet-card
title: Batteries   # optional; the card brings its own header if omitted
```

### A person's own dashboard: their tasks and their parts

Two cards make a simple view for one member of the household (#294): the
task card limited to the person looking at it, and the parts card with the
objects they look after.

```yaml
type: vertical-stack
cards:
  - type: custom:maintenance-supporter-card
    filter_users:              # "People" in the card editor (2.127+, #310)
      - current_user           # whoever is looking; a user id pins one person
  - type: custom:maintenance-supporter-parts-card
    title: Supplies
    filter_objects:
      - Dishwasher
      - Washing machine
```

### Gauge / Progress-Bar Countdown

Each task registers a **days-until-due countdown sensor** (disabled by
default — enable it under *Settings → Devices & Services → Devices → your
object → entities*). Its state is the plain number of days until the task is
due, negative once overdue — exactly what gauge and progress-style cards
need, since they cannot read the status sensor's `days_until_due` attribute:

```yaml
type: gauge
entity: sensor.family_car_oil_change_days_until_due
name: Oil change
min: 0
max: 180
needle: true
segments:
  - from: 0
    color: red
  - from: 14
    color: yellow
  - from: 30
    color: green
```

The countdown's id ends in `_days_until_due` in every language, after the
same prefix as the task's status sensor. That prefix carries the area when the
object was created in one (`sensor.garage_family_car_oil_change_days_until_due`),
so copy the real id from *Settings → Tools → States* before pasting the card.

On older versions (or for one-off needs) the same number is available
without the sensor via a template:

```yaml
template:
  - sensor:
      - name: "Oil change countdown"
        unit_of_measurement: d
        state: "{{ state_attr('sensor.family_car_oil_change', 'days_until_due') }}"
```

### Dashboard Strategy

<a id="dashboard-strategy"></a>

*Settings → Dashboards → Add Dashboard → "Maintenance Supporter"* spins up a complete dashboard. Pick a layout from the strategy editor or YAML — every mode prepends an **Overview** view with the actionable tasks (overdue + triggered + due_soon), then groups the rest:

| `group_by` | Resulting views |
|---|---|
| `area` *(default)* | One view per area, alphabetical, plus *Unassigned* at the end. |
| `status` | *Overdue / Triggered / Due Soon / OK* — empty statuses skipped. |
| `floor` | One view per floor (uses HA's floor registry, sorted by `level`), plus *Other* for objects whose area has no floor. |
| `due_date` | *Overdue / Today / This Week / This Month / Later* — empty buckets skipped. |
| `calendar` | Four calendar-card views — *week / fortnight / month / year* — see [Calendar Card](#calendar-card). |

```yaml
strategy:
  type: custom:maintenance-supporter
  group_by: due_date   # area | status | floor | due_date | calendar
```

Card configs are generated dynamically from the `maintenance_supporter/objects` WebSocket feed, so adding objects or changing areas / floors / statuses is reflected on the next dashboard load — no YAML edits to keep things in sync. The strategy ships a small **visual editor** (registered via `getConfigElement`) so the picker can offer a dropdown instead of YAML for users who'd rather click.

The `due_date` mode uses two new card filters introduced in 1.7.0 — `filter_due_min_days` and `filter_due_max_days` — which you can also set on a stand-alone card if you want a "tasks due in the next 14 days" tile somewhere else on your dashboard.

On older HA versions the strategy JS still loads but the registration is a silent no-op; the picker simply won't show the entry. Card and panel work as before.

#### Section strategy

<a id="section-strategy"></a>

A second strategy ships alongside — a section you can drop into *any* HA dashboard view (the home dashboard, the areas dashboard's per-area view, a custom dashboard), so a slice of maintenance tasks shows up in context:

```yaml
sections:
  - strategy:
      type: custom:maintenance-supporter-section
      area_id: kitchen           # optional — restrict to one area
      filter_status: [overdue, triggered]
      filter_due_max_days: 7
      title: Kitchen — this week
      max_items: 5
```

All filters are optional and additive. `area_id` resolves to object names via the WebSocket feed at section-load time, so it survives area renames automatically.

#### Calendar Card

<a id="calendar-card"></a>

Standalone Lovelace card with the same rolling-window calendar the panel ships in its Calendar tab — pick *Maintenance Supporter — Calendar* in the "Add Card" dialog, or YAML:

```yaml
type: custom:maintenance-supporter-calendar-card
title: Maintenance calendar          # optional
window_days: 30                       # 7 | 14 | 30 | 365 — default 30
# past_days: 30                       # 30 | 90 — start in the history view instead (wins over window_days)
show_window_chips: true               # default true; hide for embedded use
show_user_filter: true                # default true
user_filter: ""                       # "" | "current_user" | "<uuid>"
show_object_filter: true              # default true; dropdown appears with 2+ objects
object_filter: ""                     # "" | "<entry_id>" | "<object name>" — pre-select one object.
                                      # A LIST of 2+ names/ids restricts the card to those objects
                                      # and the dropdown narrows within that set:
                                      #   object_filter: ["Pool Pump", "Family Car"]
```

Source icons (clock for time-based, trending-up for sensor-based, with adaptive sparkle), per-event prediction-confidence pills, projected recurrences at 55 % opacity, today-pill highlight, empty-day collapsing in the year view. Clicking an event opens the task **quick-actions dialog** in place — on any dashboard, with or without the strategy bundle; in `past_days` mode a click opens the history entry for editing. The card's visual editor is fully localized; its *Default window* dropdown carries the two past windows too (2.96+) and writes `window_days` or `past_days`, never both.

The dashboard strategy's `group_by: calendar` mode wraps four instances of this card (week / fortnight / month / year) as separate views, with the chips hidden because the tab bar already serves as the window selector.

### Entity naming

<a id="entity-naming"></a>

Every task gets a **status sensor**. Home Assistant builds its `entity_id` from the **object** (the device) plus the **task** name — there is **no shared `maintenance_` prefix**:

| Object | Task | Entity ID |
|---|---|---|
| Family Car | Oil Change | `sensor.family_car_oil_change` |
| HVAC System | Filter Replacement | `sensor.hvac_system_filter_replacement` |
| Water Softener | Refill Salt | `sensor.water_softener_refill_salt` |

Alongside that status sensor each task also registers **companion entities** on the same device:

| Entity | Purpose |
|---|---|
| `sensor.<object>_<task>_next_due` | Next due date as a `timestamp` — **disabled by default** |
| `sensor.<object>_<task>_days_until_due` | Plain day countdown, negative once overdue — **disabled by default** |
| `binary_sensor.<object>_<task>_overdue` | `device_class: problem`, ON when overdue or triggered |
| `button.<object>_<task>_complete` / `_skip` / `_reset` | One-press actions (see [Action buttons](#action-buttons)) |

> **Most companion suffixes are localized.** The status sensor (its name *is* the task name), the `_days_until_due` countdown and the global `sensor.maintenance_supporter_*` sensors carry the same id in every language. The other companions take their name from a translated string, so on a German install the binary sensor ends in `_uberfallig` and the next-due sensor in `_nachste_falligkeit`. An object created in an area has the area in front of every task id (`sensor.<area>_<object>_<task>…`). Read the real ids off *Settings → Tools → States*, or from the object's page under *Settings → Devices & Services → Devices*.

Because the names vary per setup, **don't filter by entity-id prefix** in templates — filter by integration instead, using `integration_entities('maintenance_supporter')`. Each status sensor's state is one of `ok`, `due_soon`, `overdue`, `triggered`, `archived`, `paused`.

### Summary sensors

<a id="summary-sensors"></a>

The integration also exposes **aggregate sensors** on a global *Maintenance Supporter* device — bind these to chips, badges, or pop-up cards without writing template sensors:

| Entity ID | Reports |
|---|---|
| `sensor.maintenance_supporter_overdue` | tasks past due |
| `sensor.maintenance_supporter_due_soon` | tasks inside their warning window |
| `sensor.maintenance_supporter_triggered` | sensor-triggered tasks |
| `sensor.maintenance_supporter_needs_attention` | overdue + due-soon + triggered (one number) |
| `sensor.maintenance_supporter_ok` | tasks not needing attention |
| `sensor.maintenance_supporter_total_tasks` | all tasks |
| `sensor.maintenance_supporter_parts_to_reorder` | spare parts at or below their reorder threshold, across all objects |
| `sensor.maintenance_supporter_batteries_to_replace` | batteries currently low across the whole fleet (grouped shopping needs + forecast as attributes) |
| `sensor.maintenance_supporter_document_storage` | storage footprint of attached documents (`device_class: data_size` — bytes, not a count), with per-object and per-category attributes |

They update live and are the **same numbers** the panel KPI chips and the dashboard-strategy headline show — one shared aggregator, so they never drift. Unlike the per-task entities, these ids are **pinned language-independently**: only the friendly name follows your HA language.

### Action buttons

Each task also exposes **action buttons** on its object device, so you can act on a task straight from a dashboard, chip, or bubble-card pop-up — the same actions the panel performs:

| Entity | Action |
|---|---|
| `button.<object>_<task>_complete` | Mark the task done (logs a completion) |
| `button.<object>_<task>_skip` | Skip the current cycle |
| `button.<object>_<task>_reset` | Reset the task's schedule |

(Entity IDs follow the same per-task naming as the sensors, e.g. `button.family_car_oil_change_complete` — but the `_complete` / `_skip` / `_reset` suffix is **translated** on a non-English install, so copy the real id from *Settings → Tools → States*; see [Entity naming](#entity-naming).) Buttons for disabled (paused) tasks are unavailable, and every press runs through the same logic as the `maintenance_supporter.complete` / `skip` / `reset` services — so a dashboard tap behaves exactly like the panel.

To export your data, use the **`maintenance_supporter.export_data`** action (service) — it writes a JSON/YAML file to your Home Assistant config folder. (Export isn't a button entity: a button runs on the server and can't trigger a browser download.)

Example — a ChoreOps-style row with status + a complete button:

```yaml
type: horizontal-stack
cards:
  - type: entity
    entity: sensor.family_car_oil_change
  - type: button
    entity: button.family_car_oil_change_complete
    name: Done
```

### Template Sensor: Count Overdue Tasks

> Prefer the native `sensor.maintenance_supporter_overdue` above. The template below is only for a *custom* count the summary sensors don't expose (e.g. a single object, or a specific status combination):

```yaml
template:
  - sensor:
      - name: "Overdue Maintenance Tasks"
        unit_of_measurement: "tasks"
        state: >
          {{ integration_entities('maintenance_supporter')
             | select('match', 'sensor.')
             | select('is_state', 'overdue')
             | list | count }}
```
