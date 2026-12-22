# Troubleshooting & Known Limitations

## Troubleshooting

### Trigger Not Activating

1. Verify the `trigger_entity` is correct — check **Settings → Tools → States** (*Developer tools* before Home Assistant 2026.8) for the entity ID, and confirm the source entity has a usable state there
2. Check per-entity availability — the integration's diagnostics download (*Settings → Devices & services → Maintenance Supporter → ⋮ → Download diagnostics*) lists every trigger entity of every task, compound conditions included, as `available`, `unavailable` or `missing`. Right after a Home Assistant restart there is a 5-minute grace period (`startup`) after a Home Assistant restart: the source integration may not have published its states yet, so nothing is flagged as missing until the grace period is over — wait it out before troubleshooting further
3. For threshold triggers with `trigger_for_minutes` > 0, the condition must hold continuously for that duration
4. For compound triggers, check each condition's entity the same way (*Settings → Tools → States* shows the value each condition compares against); the task's trigger section in the panel lists the conditions and whether the whole trigger is active
5. For a template rule (2.127+), open the task: its page shows the template and its current answer, and when there is none, why. Only a real true or false counts. *Waiting for … : no state* means a sensor the template reads is unavailable, unknown or missing, and a false is held back until it reports; *gave …, not true or false* means the template ends in a text or a number (compare it: `… | float > 50`); anything else is the render error itself, as *Settings → Tools → Template* shows it. A "below" comparison with a default (`| float(0) < 20`) turns true when its sensor drops out: leave the default away there

### Notifications Not Arriving

1. Verify `notifications_enabled` is `true` and `notify_service` is set to a valid service (e.g., `notify.mobile_app_phone`)
2. Check quiet hours — notifications are suppressed between `quiet_hours_start` and `quiet_hours_end`
3. Check `max_notifications_per_day` — set to 0 for unlimited
4. Use **Test Notification** in the global options to verify the service works
5. Check the per-status enable toggles (`notify_due_soon_enabled`, etc.)

### Places: No Message on Arrival

The arrival message goes to the arriving person's own phones only. Check, in order:

1. The person is linked to a Home Assistant user (*Settings → People*), and that user has the Companion app with notifications allowed. The household notify service alone gets no arrival message; with *Only fire the event* on, the event `maintenance_supporter_notification` (kind `place_arrival`) is sent instead
2. The object's place is that zone, and one of its tasks is overdue, triggered or due soon. Muted and snoozed tasks are left out
3. The person stayed two minutes: a drive past the zone edge is no visit. In *Settings → Tools → States* the person's `in_zones` attribute must list the zone (apps and cores before 2026.6 report only the zone in the state)
4. At most one message per person and place in six hours, and none during quiet hours
5. A person who is already in the zone when Home Assistant starts did not arrive: the next visit brings the message

Reminders of an object with *Remind only while somebody is there* wait for the same two-minute stay. A zone that no longer exists counts as home, and the object page says so.

### "Unknown error" Right After an Update

Symptom: an action that worked before (completing a task, saving a part) fails with *Unknown error*, soon after HACS installed a new version.

Cause: HACS replaces the files right away, but Home Assistant keeps running the code it loaded at start until it restarts. A part of the integration that is loaded for the first time then comes from the new files and does not fit the old code still running. Nothing is saved when this happens.

Fix: **restart Home Assistant**. HACS lists the pending restart under *Repairs*. The panel shows a banner while an update waits for the restart, and an action that fails this way says to restart instead of *Unknown error*. Both work from the version after the one that is running, since the running code has to know how to check.

### The Switch *New look and task editor* Is Gone

Since 2.127.0 there is one look: Home Assistant's own list page, dialogs,
menus and dropdowns, and the task dialog as a list of rule rows. The switch
under *Settings → Advanced Features* (and in the *Configure* dialog) went
with the classic look; nothing has to be migrated, and a stored choice is
ignored. Something else looks different on an install that used the classic
look until then: every task page has the *Trace* tab, whose record starts
with that version. With the same version the plain icons for *Complete* and
*Skip* went from the task rows: every household has the buttons now, round
ones without text in a phone's list (*Settings → General → Task row
actions*).

### Sidebar Panel Not Visible

1. Ensure `panel_enabled` is `true` in global settings (it defaults to `true`)
2. **No restart needed** — the panel is registered / unregistered the moment the option changes. If the sidebar entry is still missing, reload the page first
3. Clear browser cache (Ctrl+Shift+F5) — a cached frontend is the usual reason the entry doesn't appear

### Dashboard Strategy: "Timeout waiting for strategy element ll-strategy-dashboard-maintenance-supporter to be registered"

Symptom: the strategy entry shows up under **Settings → Dashboards → Add dashboard → Community dashboards**, but clicking it does nothing or throws the timeout error in the browser console.

Cause: the browser cached the old `index.html` from before the integration was updated, so it still references the old strategy module URL.

Fix: **hard-reload the browser** (`Ctrl+Shift+F5` or `Cmd+Shift+R` on macOS). This drops the cached HTML and loads the current strategy bundle. A regular `F5` is not enough — the browser will reuse the cached page.

### Mobile Action Buttons Missing

1. Switch the buttons on — they are off by default: panel *Settings → Notifications → Mobile Action Buttons*, or the Configure dialog's page of the same name (`action_complete_enabled`, etc.)
2. Verify you are using the HA Companion App (action buttons require the mobile app notification platform)

### Repair Notice: Device Link Lost / Linked to Its Own Device

An object linked to another integration's device can raise one of two Repairs
notices at startup:

- **"… lost its device link"** — the linked device no longer exists (deleted,
  re-paired under a new id, or its integration removed). The object falls back
  to a device of its own; tasks and history are untouched.
- **"… is linked to its own maintenance device"** — the stored link points at
  the twin device Maintenance Supporter created for the object. The twin
  carries the appliance's exact name, so it was easy to pick by mistake in
  older versions (newer versions reject that choice at save time). Nothing is
  broken, but the appliance's real device page never shows the maintenance
  entities until the link is corrected.

Both notices have a **Fix** button: it offers the best name match among real
devices (pre-selected when one exists — verify it), or removes the link so the
object keeps a device of its own. Completing the fix clears the notice; a
*lost* link also clears itself if the device simply comes back (re-enabled
integration, restored backup). A *self-link* never resolves on its own — the
Fix button is the way out.

### Suggested Setup: AC Filter Cleaning Never Came Due (Gree / Daikin)

Before 2.91 the suggested *Filter Cleaning* duty for Gree and Daikin air
conditioners counted runtime on the climate entity's `hvac_action`
attribute. Gree never reports it, so the task never became due; Daikin
reports it only while cooling or heating, so fan-only, dry and auto hours
were missing. Since 2.91 the duty counts every running HVAC mode, and a task
adopted earlier is repaired automatically at the next start (the log says
*Repaired catalog trigger(s) of …*). If you had changed that task's trigger
states yourself, it is left alone — edit the runtime trigger to track the
entity's state with the running modes (`cool`, `heat`, `dry`, `fan_only`,
`auto`/`heat_cool`) instead of the `hvac_action` attribute.

### Sensor Chart Shows Only the Last Days

The chart on a task's page draws Home Assistant's **long-term statistics**:
hourly values at *7d* and *30d*, daily ones at *90d* and *1y*. Statistics
exist only for a `sensor` with a `state_class`. A binary sensor, a helper
such as `input_number`, a sensor without `state_class` and an entity the
recorder excludes have none. The chart then draws the recorder's state
history, which Home Assistant keeps for about ten days
(`recorder: purge_keep_days`), and says so under the line: *No long-term
statistics for this entity — showing recorder state history (typically the
last ~10 days)*. A longer range would draw the same days, so its chip is
switched off; its tooltip names the day the data begins.

A sensor with statistics shows the same in a range where it has none, for
example after it was away for some weeks. Since 2.128 the longer ranges stay
open when older statistics lie behind such a gap, and the note stands only
under a range that really shows recorder history.

To chart a helper over months, give it a template sensor with a
`state_class` that repeats its value and use that sensor in the rule.
Statistics start with the day the sensor exists; the time before stays empty.

### Battery Fleet: No Sparkline or Trend Date on Some Rows

The discharge sparklines and trend-based ~dates (2.51+) are computed from
Home Assistant's **long-term statistics** (hourly means kept by the
recorder). A battery shows only the type-lifetime date and no curve when its
percentage sensor has no statistics: the entity is new (statistics start
accumulating after about an hour), the recorder excludes it
(`recorder: exclude`), or the sensor reports no `state_class`. Low-only
batteries (a lock that exposes just a battery-low binary) have no percentage
to chart at all. The history is also cached for six hours — freshly imported
or restored statistics can take one cache cycle to appear. Trend dates
additionally require the regression to be confident: a barely-draining or
bouncing series deliberately falls back to the type-lifetime table.

### Damaged Storage File

Each object stores its dynamic state (history, last-performed dates, trigger
runtime) in `.storage/maintenance_supporter.<entry_id>`. If such a file is
damaged — hand-edited, truncated by a crash, or restored incompletely — the
integration still boots: syntactically broken files are quarantined by Home
Assistant itself, and structurally wrong content (wrong-typed sections) is
dropped with a warning in the log. Affected tasks degrade to "never
performed" instead of failing the whole object; task configuration itself is
unaffected (it lives in the config entry, not this file).

### Debug Logging

Add to `configuration.yaml` and restart:

```yaml
logger:
  logs:
    custom_components.maintenance_supporter: debug
```


## Known Limitations

- **Adaptive scheduling**: EWA requires 2+ completions, suggestions appear after 3+, Weibull analysis requires 5+ completions, seasonal adjustment requires 6+ months of history spread across different months
- **Sensor prediction**: Degradation rate analysis requires 10+ hourly recorder data points (approximately 10+ hours of data)
- **Runtime trigger**: Accumulated hours are persisted every 5 minutes. Up to 5 minutes of runtime may be lost on an unclean shutdown or crash
- **Compound triggers**: No nesting — a compound trigger cannot contain another compound trigger as a condition
- **Template rules** (2.127+): no history chart (a template binary sensor helper with an on/off rule has one), no hold time, not usable as a condition of a compound trigger, and an entity id in the text is not rewritten when the entity is renamed. Only an administrator can write or change the template
- **Threshold debounce**: `trigger_for_minutes` timers are persisted and restored across HA restarts; however, the remaining duration is computed from wall-clock time, so large NTP jumps could cause premature or delayed triggering
- **Budget tracking**: Numeric values only — the currency symbol is set in **General Settings** (1.4.9+, previously under Budget Settings; default: €). **19 currencies** supported (1.4.8+; NZD in 2.25, ZAR in 2.126): EUR, USD, GBP, JPY, CHF, CAD, AUD, NZD, CNY, INR, BRL, CZK, PLN, RUB, SEK, NOK, DKK, UAH, ZAR
- **Spare parts** (2.23+): a "Buy …" task only creates itself when the part has **auto-create buy task** enabled, a **reorder threshold** set, and a **tracked stock** (a part without a stock value is a catalog-only entry — its stock sensor reads `unavailable` by design). Each part is owned by one object, but a task on **any** object can draw on it (2.44+) — pick it under *Parts from other objects* in the task dialog, and the one stock, threshold and "Buy …" reminder serve everyone. Two objects only keep independent stocks if you deliberately give each its own part
- **History pruning**: Maximum 500 history entries per task. When the limit is reached, sensor-trigger noise (trigger activated/cleared entries) is dropped first, oldest-first — completions, skips and resets are only pruned when the history is full of real actions
- **Duplicate completions**: two Complete actions for the same task arriving within 30 seconds (e.g. two household members tapping at once) are treated as one real-world action — one history entry, one rotation step. A deliberate second completion later than that counts normally, and a reset or skip in between always re-arms immediately
- **Panel visibility**: Changing the `panel_enabled` toggle takes effect immediately (no restart required)


## Uninstalling

1. Go to **Settings > Devices & Services > Maintenance Supporter**
2. Click the three-dot menu on each object entry and the global entry, then select **Delete**
3. Remove the `custom_components/maintenance_supporter/` directory from your HA config folder
4. Restart Home Assistant

Deleting the global entry also removes the voice sentences it installed in `custom_sentences/` (2.129+). A sentence file
you edited yourself stays, and so does one left behind by an older version: delete
`custom_sentences/<language>/maintenance_supporter.yaml` by hand.

> **Note:** Recorder history (entity state history in the HA database) is not automatically removed. To purge it, use the `recorder.purge_entities` service targeting this integration's entities (in the UI you can pick the Maintenance Supporter device or select the entities directly — they follow the `sensor.<object>_<task>` naming described under [Entity naming](EXAMPLES.md#entity-naming)).

**Reinstalling later** is a documented fresh start: re-adding the integration
(even in the same Home Assistant run, without a restart) gives a clean install
— nothing from the previous life is restored. To carry your data across,
export it (the panel's *Settings → Import / Export*) before uninstalling and import the
file after reinstalling; the export round-trips objects, tasks, history and
document metadata completely.
