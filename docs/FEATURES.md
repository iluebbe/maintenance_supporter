# Feature Reference

The complete feature catalogue of Maintenance Supporter — what exists, since
which version, and how the pieces fit. For a task-oriented introduction start
with the [README](../README.md); for every configurable parameter see
[CONFIGURATION.md](CONFIGURATION.md); for copy-paste automations and dashboards
see [EXAMPLES.md](EXAMPLES.md).

## In action

Short clips of the key flows (recorded reproducibly against the demo
instance — `e2e/gifs-demo.mjs` refreshes them per release):

**Create an object from a template** — pick one of 98 templates and get an
object with typical tasks pre-configured:

![Create from template](images/gifs/create-from-template.gif)

**Complete a task** — one tap, optionally with notes, cost and photos:

![Complete a task](images/gifs/complete-task.gif)

**Why is this task due? Because a sensor said so** — the threshold behind the
*Triggered* badge, with the live reading next to it:

![Sensor trigger](images/gifs/sensor-trigger.gif)

**Parts that reorder themselves** — completing a task consumes its parts; when
the stock crosses the reorder threshold, the *"Buy …"* reminder appears on its
own, no automation involved:

![Spare part crossing its threshold](images/gifs/parts-auto-buy.gif)

**A task can demand details before it counts as done** (2.44) — *Complete*
stays disabled until the required fields are filled, on every surface:

![Required completion details](images/gifs/required-details.gif)

**The next dates while you type** — change the cadence and the preview
recomputes, so a schedule is right before it is saved:

![Schedule preview](images/gifs/schedule-preview.gif)

**Shared chores hand over** — completing one moves the duty to the next person
in the rotation:

![Duty rotation](images/gifs/duty-rotation.gif)

**A printable report per object**, in the object's ⋮ menu — print it or save it
as a PDF. In Home Assistant's iOS and macOS apps, which give a page no window
of its own, the report (like the service booklet, the worksheets and the QR
sheets) comes as a link that opens in the system browser and holds for five
minutes (2.127+):

![Object report](images/gifs/object-report.gif)

![The printable maintenance report](images/object-report.png)

**Calendar card, filtered to one object** (`object_filter`, v2.40):

![Calendar object filter](images/gifs/calendar-object-filter.gif)

**One task for every battery in the house** — the Battery Fleet roster tracks
each battery with its level, discharge sparkline and predicted replacement
date; the shopping list groups what to buy by type:

![Battery fleet roster](images/gifs/battery-fleet.gif)

**Scan the printed QR code, task done** — a task with *Quick complete* on
(task dialog → *Completing it*) gets a third, lightning-bolt code in its QR
dialog (2.95+); scanning it completes the task with its prefill (cost,
duration, notes, if any), and the only UI is the confirmation toast:

![QR quick-complete](images/gifs/qr-quick-complete.gif)

**Completing a task resets the device's own counter (2.95)** — the robot
counts its brush itself; with the reset connected, *Complete* here presses the
robot's reset button and its counter starts again at full life:

![Completing resets the robot's counter](images/gifs/counter-reset.gif)

**History and costs per area (2.95)** — *All areas* next to *All parts*: every
area with its costs, and one area's merged history, cost per month and cost
per object:

![Areas](images/gifs/areas.gif)

**A task only a scan may complete (2.67)** — the dialog warns, the server refuses

![Tag-gated task refused without a scan](images/gifs/tag-scan-required.gif)

**Buy reminders in the household shopping list (2.67)** — check one off there and the part is restocked

![Shopping-list sync](images/gifs/shopping-list-sync.gif)

**Your own notification rule (2.80)** — the event behind every notification, with the template's extra keys, as *Settings → Tools → Events* shows it

![The notification event and its payload](images/gifs/notification-event.gif)

**Several tasks at once (2.97)** — three tasks, one person for all of them, the rows change together, and Undo puts it back

![Several tasks changed at once](images/gifs/bulk-edit.gif)

**Objects inside objects (2.108)** — *Garden* holds the mower and the pool pump as chips and is marked while one of them is overdue; a chip opens the mower, the breadcrumb names the chain, and the back arrow climbs up again

![Sub-objects: a chip opens the mower, the back arrow climbs up](images/gifs/sub-objects.gif)

## Screenshots

| Dashboard | Task Detail | Mobile |
|:-:|:-:|:-:|
| ![Overview](images/overview.png) | ![Task Detail](images/task-detail.png) | ![Mobile](images/mobile-overview.png) |

The dashboard shows live status KPIs, monthly/yearly budget bars, priority
markers, labels, per-user assignment badges, and mini-sparklines for
sensor-triggered tasks — on phone-width rows the squeezed curve gives way
to a colour-coded **trend arrow** in the trigger label (heading toward the
threshold ↗, holding →, easing away ↘) and the due column is fixed-width
so every row's progress bar reads the same scale (2.71+). A task without a
due date (manual, a sensor task without a schedule, paused) says there when
it was last done, *done 23 d ago*, muted so it never reads as a status; the
card and the object page do the same. A manual task without a due date also
trades the green *OK* pill for a grey outlined **No due date** (2.103.4+,
D#203), so it does not look like a task on schedule; its status stays `ok`
for counts, filters, sensors and automations. On panels wider than ~1500 px the dashboard becomes a **master-detail split**: the task list stays on the left and the full task detail (trigger chart, KPIs, history, actions) docks on the right — clicking a task previews it in place instead of switching pages, and the detail's breadcrumb still opens the full page (2.71+). The docked detail never scrolls on its own: it docks scroll-aware — a detail taller than the window is pinned by its bottom edge while you scroll down and by its top edge on the way back up — and selecting a task parks it where you are looking, even at the end of a long list. *Escape* closes it (2.128+), and deleting the docked task keeps the list where it was. A click anywhere in a row opens its task; while you select several, it ticks the row. After a new task or object a message names it with *Open* (2.128+), wherever a filter or the sort order put it. The task detail page adds the full trigger chart
(current value vs. threshold over 7d–1y), KPI tiles, and the cost & duration
history chart.

![Master-detail split on a wide panel](images/split-view.png)

![Tasks without a due date say when they were last done (2.100+)](images/due-last-done.png)

<details>
<summary>More screenshots</summary>

### Object Detail
Warranty status chip, free-form notes, the documents section (uploaded PDF
manual + web link), and the object's tasks with assignment badges. Tasks,
Documents, Parts & consumables and History each fold behind a chevron
(2.87+, #179): a collapsed section is not rendered at all — no thumbnails
load, the page stays short — the choice is remembered per browser for every
object, and a search hit into a section (a document, a part) or a
`?entry_id=…&section=documents|parts|history|tasks` link opens that section
for the visit and scrolls to it.

![Object Detail](images/object-detail.png)

### Today View
One tab over from the Dashboard (the panel opens on the tab you used last) — what needs attention now, bucketed into
*Overdue / Triggered / Due today / This week* (triggered sensor tasks get their own section since 2.103.5, as in
the header counts, and say when they were last done) with one-tap complete; each row shows
the responsible person's avatar — initials in their colour — plus the name
on wide screens (2.76+, #169). Deep-linkable
(2.74+): `/maintenance-supporter?tab=today`, `?status=overdue`,
`?sort=object` or `?view=<saved view>` open the panel on exactly that list —
from a dashboard button or a notification tap, even while the panel is
already open ([Examples → Deep links](EXAMPLES.md#deep-links--open-an-object-or-task-from-anywhere-160)).

![Today view](images/today-view.png)

The person is an **avatar** — initials in a colour of their own, derived
from the HA user and adjustable per member under *Settings → Member
avatars* (2.76+):

![Member avatars](images/member-avatars.png)

### Objects Table
The *All Objects* view as a sortable table with configurable columns and CSV
export. Warranty chips show all three states: green *valid until*, amber
*expires in N days*, red *expired*. The paperclip badge counts attached
documents.

![Objects table](images/objects-table.png)

![Select mode: two objects ticked, Delete and Archive in the bar](images/objects-bulk-select.png)

**Type the date** (2.82+) — every date field (installation date, warranty expiry, last performed, due date …) has a keyboard button next to Home Assistant's picker: type `1978-03-15`, just `1978`, `03/1978`, or the date in your profile's own format and press Enter. The picker only steps month by month, so an installation date from 1978 was hundreds of clicks away.

**Move a task to another object** (2.82+) — a task created on the wrong object: *⋮ → Move to another object…* in the task header. Config, history, readings, adaptive settings, trigger state (incl. counter baselines) and group memberships travel with it; it gets a new reference number under the target object — its completions are numbered afresh there too, so a booklet printed before the move names the old numbers — and its entities are recreated there. Documents stay with the object they were uploaded to.

### Sub-objects (2.108+, #225)
An object can sit inside another one: *Vehicles* holding both cars, *Lawn &
Garden* the mower, the trimmer and the snow blower. Set *Parent object* in the
object dialog, or open the parent and pick *⋮ → Add sub-object*: a new
object, one from a template (2.109+), or an object you already have, moved
inside (2.109+, with whatever sits inside it). The dialog names every choice
by its path (*Vehicles › Car*) and never offers an object that sits inside
the one being edited.

- **All objects** shows a sub-object as a chip on its parent's card instead of
  a card of its own, so a long list folds into a few groups; the chip opens
  it. A container without tasks of its own says how many objects it holds. A
  parent with anything overdue inside it is marked, and it sorts by what is
  inside: by due date it comes first when one of its cars is overdue, by task
  count it counts their tasks too.

  ![All objects by due date: Utility Room and Garden hold their objects as chips](images/objects-sub-objects.png)

- **The table** draws the tree: a parent's rows fold behind a chevron with
  their count, and an opened parent stays open in this browser.

  ![The objects table: Garden unfolded down to the mower's charging station, Utility Room folded with its count](images/objects-table-tree.png)

- **The object page** lists its sub-objects first, with the same *Add
  sub-object* choices. The
  breadcrumb names the chain (*Maintenance / Garden / Mower / Blade set*) and
  the back arrow goes up one level.

  ![The mower's page: the breadcrumb through Garden, its charging station above the tasks](images/object-sub-objects.png)

- An object stands on its own wherever its parent is not listed with it: an
  archived parent while archived objects are hidden, a parent in another area
  when grouped by area. Select mode lists every object on its own, so each
  can be ticked. The objects CSV names the parent in its `object_parent`
  column.

In Home Assistant, an object's own device is nested under its parent's device
(2.19+).

### Complete Dialog
Optional notes (over several lines, 2.97+), cost (a credit too, 2.97+) and
duration, an optional **Completed at** date for
backfilling work that was done earlier (empty = now; see
[Events](#events) for how backdated entries behave), and completion
photos — take one with the camera or pick several from the gallery, up
to ten per completion; checklist steps tick off right in the
dialog (with *Checklists* on in Advanced Features). Inside the Android Companion app *Take photo* opens the panel's
own viewfinder (2.84+, #161) because the app's file chooser ignores the
camera hint — the main back camera, not the ultra-wide module (2.85+), and a **lens switch** in the viewfinder that cycles the phone's cameras and remembers your pick (2.86+; since 2.93 by the camera's name, and it waits a moment for phones that release a camera slowly — when a camera does not answer, the note offers copyable details for a bug report); if the camera cannot be opened (no permission, or Home Assistant
reached over plain `http://` — browsers allow camera access only on secure
origins) the native picker takes over. When the task
uses spare parts that carry a price, their value shows under the cost field,
following your live parts selection; whether it counts is one setting (2.96+,
see *When spare parts count as spending* below). A buy reminder offers its
price — packages × price per package — as a one-click cost. A task
that **requires a tag scan** (2.67+) says so up front: the dialog carries
the notice, and the server refuses the button — see *Proof of presence*
below. A task that **asks for the result** (2.129+, discussion #321) starts
with *Did it pass?* and completes once *Passed* or *Failed* is picked; under
the two buttons it says what a failed result does. See *Passed or failed*
under [Task Management](#task-management).

![Complete Dialog](images/complete-dialog.png)

A test that asks for its result, with *Failed* chosen:

![Complete dialog asking whether the test passed: Failed is chosen, and the line below says what follows](images/complete-dialog-result.png)

A *Reading* task with **reading slots** (2.75+) gets one field per meter,
each with the previous value as a hint:

![Complete dialog with reading slots](images/complete-dialog-readings.png)

Money that comes back is a **credit** (2.97+): the *Cost | Credit* switch
next to the amount books it as a negative cost. Notes run over as many lines
as needed (2.97+):

![Complete dialog: a note over two lines and a credit](images/complete-dialog-credit.png)

**Whose clock counts:** every date the panel works out, such as *today*, a
due date, a calendar day or the *Completed at* time, is Home Assistant's, so
a phone abroad or a browser in another time zone does not move a task to
another day. Times are shown the way your profile's *Time zone* setting says;
when that clock differs from Home Assistant's, the *Completed at* field and
the history editor name the zone they mean.

### Proof of presence (2.67+)
Tick **Only complete by scanning the tag** next to the task's NFC tag and the
task can only be marked done at the thing itself — by scanning that tag or
the printed QR code. The complete dialog announces it; the panel, card,
to-do list, voice and notification buttons are refused server-side.
The printed *Complete* / *Quick complete* QR counts as the scan because it
opens a link (`…?entry_id=…&task_id=…&action=complete`) — so anyone who has
that link, for example from a photo of the sticker, can complete the task
without being there. When the proof matters, stick only the NFC tag on the
object and don't print a Complete QR for it.

![The "Only complete by scanning the tag" toggle in the task dialog](images/task-dialog-tag-scan.png)

![Complete dialog announcing the scan requirement](images/complete-dialog-tag-scan.png)

### Markdown notes (2.67+)
Task and object notes render as Markdown — bold, lists, links — on the task
detail, the object detail and the quick-actions dialog. Since 2.128 the note
of a completion in the task history and the notes of a spare part do too
(D#320). A link may also open an app (#207):
`[Boiler manual](obsidian://open?vault=Home&file=Boiler)`, `onenote:` or
`mailto:` links work like web links.

Places with a single line (the object's and the area's history, the trace,
the objects table, the activity log, a spoken answer) show the words without
the marks. Printed pages keep the lines and lists and print a link's address
behind its text.

![Markdown notes on a task](images/task-notes-markdown.png)

![A completion's note in the task history with bold words, a list and a link](images/history-note-markdown.png)

### Task History
Every completion with cost, duration, and notes — inline-editable, searchable,
with completion photos when attached. A completion that recorded a result
shows *Passed* or *Failed* beside its kind (2.129+), and so do the object's
and the area's history, the trace and the printed records. Photos can be added to or removed
from an entry afterwards through the entry's edit dialog — the same picker
as the complete dialog (camera, gallery, one-per-pick inside the Android app)
(removing one keeps the file in the object's documents). The same dialog can **delete the
entry** (2.84+, #170) — a completion logged by mistake, a skip that means
nothing on paper; the task's last-performed date falls back to the previous
completion, photos stay with the object, and the parts it used go back to
stock (the confirm names them).
The booklet's print options gained a *Completions without details* switch
(off = a completion that carries only a date prints nothing), and
*Settings → General → Reference numbers in lists* puts the `#8` / `#8.3`
chips in front of every object and task name in the lists — the Today list,
the task table, the object cards and the objects table — for people who
file by number.

![Task History](images/task-history.png)

A meter round with reading slots: every slot with its delta against the
last completion that recorded it, plus the completion photos (2.75+):

![Meter readings with photos in the history](images/task-history-readings.png)

A credit (2.97+) — here the old winter tyres sold — hangs below the zero line
of the cost chart and says *Credit* in the history; the totals net it, the
average cost per completion leaves it out:

![A credit in the cost chart and the history](images/task-history-credit.png)

Deleting a completion from its edit dialog says what goes back to stock:

![Deleting a completion names the parts that go back to stock](images/history-delete-parts.png)

**Undo after Complete** — a Complete in the panel or on a dashboard card shows
a toast with *Undo* (on a card, Home Assistant's own toast). Undo takes back
that completion with everything it changed: the history entry, the cycle
anchor, the phase, the learning and the parts it used. One level per person,
only for the task the toast names, and never over a later change (if someone
else completed the task meanwhile, it refuses). What already happened outside
stays: notifications that went out, automations that ran on the event, and a
completion action such as a device's reset button; the message says so when
the task has one. Once the toast is gone, *undo that* by voice still reaches
the same record for ten minutes.

![Undo after Complete](images/gifs/undo-complete.gif)

![The toast after a Complete](images/undo-toast.png)

### Trace (2.117+)
Every task page has a **Trace** tab next to *History*, read like one of
Home Assistant's automation traces. It shows one
due cycle at a time; the arrows step to the older ones. The cycle opens with
its result: how it ended, how long after the task was due it was done, how
long the cycle took, and how many reminders and snoozes it needed. Below come
the steps: becoming due, a sensor rule's firing with the value it fired at, a
reminder, a snooze, a change to the task with what it was before and after,
the completion. Each says how long after the step before it came. A click on
a step opens its details, and *Activity around this step* lists what Home
Assistant recorded of the rule's sensors around it. A rule that lets go by
itself ends its cycle too (2.119+): *Ended by itself*, with what ended it
(*Trigger ended: v2026.11.0 installed*). *Download trace* saves the task's
trace as a JSON file for a bug report. Until 2.127.0 traces were recorded
only while the new look was on, so an install that used the classic look
starts its traces with that version.

![The Trace tab: a cycle a sensor rule opened and a quick complete ended](images/task-trace.png)

### Settings Tab
Feature toggles (advanced features are hidden until enabled), panel access
delegation, notification / budget / vacation sections, and (2.67+) the
**shopping list** the buy reminders mirror into — all editable in-panel by
admins.

![Settings tab](images/settings-view.png)

![Vacation mode in the settings: the window, a buffer and the tasks that keep going](images/vacation-settings.png)

### Spare Parts & Consumables (2.23+)
The object's parts shelf (below the task list): a stocked descaler (6 pcs),
the water filter **at its reorder threshold** (orange low badge + cart icon —
its auto-created *Buy…* task is already in the task list above), and a
catalog-only seal with just identifiers. *Use* (2.108+) and *Bought…*
(2.113+) beside each counted stock, stock adjust, edit and delete per row.
The paperclip on a row (2.26+) links the object's **documents** to that part —
datasheet or receipt right at the shelf; part links survive export/import and
*Replace object* like task links do.

![Parts & consumables section](images/parts-section.png)

Completing the auto-created *Buy…* reminder asks for the **quantity bought**
(prefilled with the part's restock quantity) and restocks the shelf.

**Parts that come back** (#208): not every part is used up. Rechargeable
cells are charged, mower blades sharpened, a washable filter cleaned,
desiccant dried, a gas bottle refilled. Set a part's *After use* to one of
*Charged · Sharpened · Cleaned · Dried · Refilled · Restored*, and a task (or
a battery swap) that uses it takes the ready ones from the stock and puts the
used ones on a pile: the row shows *2 to charge* with a **Charged** button
that puts them back. The pile still counts as owned, so the reorder
threshold, the shopping reminder and the low/out events only react when
items are really gone. A worn-out one (a dead cell, a blade past sharpening)
is thrown away with **Dispose** next to *Charged* (2.105+, #218): it asks how
many (one by default) and takes them off the pile without putting them back in
stock, so the reorder threshold sees they are gone. A swap with no ready ones
counted takes the missing ones off the pile (charged, never marked ready), so a
pile nobody empties stays at what is really out of the devices. Undo and
deleting the completion take the use back, and the pile travels with
export/import and *Replace object*. Automations and dashboard buttons book the
same actions through the services `part_restock`, `part_use`, `part_purchase`,
`part_ready_again` and `part_dispose` (see [Services](#services)).

**Used outside a task** (2.108+, #226): the washer fluid on the garage shelf
goes into the car at the oil change, and in between whenever a car needs some.
*Use* on a counted part, on the object's parts shelf and in *All parts*, takes
some off the stock: one, or a whole package of a part bought in
packages (the jug that is empty), or any amount in the part's unit. It is
booked like the parts of a completion, so a reusable part's used ones wait to
be ready again, and the reorder threshold, its events and the buy reminder
follow. Nothing is booked as spending, since there is no completion to value
it on; for a part that counts when used, *Use* says so (such a part is best
set to count when bought). *Adjust stock* stays for corrections. More than
the stock holds can be booked, here and when a task is completed; a line
below the amount says what is there (2.128+).

![Use on the washer fluid: a whole 5 l jug prefilled](images/part-use.png)

**Bought, at any time** (2.113+, #238): *Bought…* on a counted part, on the
parts shelf and in *All parts*, records a purchase whether or not the stock is
low: on sale, before the reorder threshold is reached. It asks how many
(packages for a part bought in packages, the restock amount prefilled) and the
price each or the total (the part's price prefilled). *Another day* (a receipt
from last week), *Add expiry date* and *Add a note* (the shop) are one tap
away when a purchase needs them. The purchase is booked as the
completion of the part's buy task: the open *Buy…* reminder when there is one,
else a new one done at once. So it adds to the stock, counts as spending for a
part that counts when bought, and appears in the history, the budget and the
area report like a completed reminder. The `part_purchase` service does the
same for automations.

**Where the buttons are** (2.126+): *Use*, *Bought…* and, on the shelf,
*Ordered…* stand on a line of their own under the part, at the same place for
every part; in *All parts* they have a column of their own beside the stock.
The form opens below the part and the button stays where it is, marked; the
same button closes the form again. On a phone *All parts* is a list instead of
a table, and a part's four icon buttons stand below it instead of beside it.
A date in these forms is one line: typed in your profile's format or picked
from the calendar. For an expiry date, month and year alone (`03/2027` or
`03/27`, as printed on a package) mean the last day of that month.

*Ordered…*, *Dispose* and *Adjust stock* (the ± icon) open the same kind of
form in the same place, one at a time. *Adjust stock* asks for a change, up
or down, and says what the stock will be: *Change by: -1*, *New stock: 4
pcs*. A refusal is said in the form that caused it. *Edit* opens the part's
form at the part instead of above the whole list (a new part's form is at the
top), with its fields in three groups: *The part*, *In stock* and *Buying*.

**Shelf life and expiry dates** (2.126+, discussion #292): some parts go off on
the shelf: wipes and plasters in a first-aid kit, epoxy, test strips, filter
cartridges with a date. The stock stays one number; beside it the part of it
that has a date is remembered, so two boxes of the same thing can have two
dates.

- **A date per purchase.** *Bought…* and the completion of a buy task take an
  *Expires* date, the one printed on the package. A part can have a *Shelf
  life (days)*: then every purchase is dated by itself, from the day it was
  bought, and the date is shown for you to correct. Without either, what is
  bought has no date, as before.
- **Use takes what expires first.** Completing a task, *Use* and a corrected
  count all take from the earliest date, then the next, and only then from
  stock without a date. Nobody has to say which box was opened.
- **The next date with the part**: beside the stock on the parts shelf, under
  the name in *All parts* and on the parts card. Orange within two weeks of
  the date, with every batch in the tooltip (*2 pcs until 1 Mar 2027*).
- **Past its date, a batch leaves the stock.** The date is the last good day.
  The morning after, the 08:00 pass takes the batch off the count, so the low
  mark and the buy reminder follow as for any other use, and tells the
  household once: *Expired and taken off the stock: 2 pcs Antiseptic wipes
  (First-aid kit)*. Two weeks before a date the same message says what is
  *expiring*. With notifications off the stock is corrected all the same.
- **Not enough good ones for a task ahead.** When a task of the object needs a
  part and too little of it will still be good on the task's due date, the
  part says so: *Only 0 of the 1 needed will still be good when "Seal the
  hull" is due on 20 Mar*. There is enough today, so no low mark would tell.
- The dates go along with the stock: in a backup and its import, when a part
  moves to another object or its object is replaced, and Undo puts back the
  very batch a completion took from.
- A reusable part (charged, sharpened and used again) has no expiry.

A first-aid kit works like this: each item is a part with its count in the
kit as its stock and, where it has one, a shelf life. *Check the first-aid
kit* is a task; what it finds used or missing is bought and thereby dated.
What expires in between announces itself and asks to be bought again.

**Ordered now, received later** (2.121+, #261): buying online is two moments.
*Ordered…* on a part's row records how many were ordered and, if you like, the
expected delivery day. The part then reads *On order: 2, expected 20 Nov*, its
*Buy…* reminder (the open one, or a new one) waits until that day instead of
sitting on today's list, and the configured shopping list drops it. A part
whose buy reminders are switched off gets none: its order is a note on the
part. When the parcel arrives, complete the reminder or use *Bought…* (the
ordered amount is prefilled): that books the stock and closes the order. A
restock takes what arrived off the order, so a first parcel of two leaves the
rest on order. *Cancel order* takes it back; the reminder is then due again
if the part is low and goes if it is not (a day you postponed it to yourself
stays).

While a part is on order its reminder says the next step (2.128+, #323):
*Receive cabin air filter* instead of *Buy cabin air filter*, in the task
list, in the calendar, on its entities and on a to-do list it is mirrored
to, so nobody buys it a second time on the way through a shop. Cancelling
the order turns the name back; a name you gave the reminder yourself stays.
The order can be recorded where the reminder is, without opening the parts
shelf: its row in a task list has a truck button in front of *Complete* and
*Skip*, the task's page and the quick actions of a card have *Ordered…*.
All of them ask how many and when in the same small form. While something
is on order the button takes the order back (the row's asks first).

![The car's tasks: the reminder of the filter on order reads Receive and its truck button is filled, the wiper blades still read Buy](images/part-order-reminder.png)

![A cabin air filter on order, expected in four days; the wiper blades offer Ordered…](images/part-order.png)

**Ordered by e-mail** (2.121+, #265): a supplier without a web shop is ordered
from by mail. Put a `mailto:` address (or just the address) into the part's
link field: the part's name then opens a new e-mail to that address, with the
part as the subject and the amount, vendor and part numbers as the text. An
address that brings its own `?subject=…` keeps your wording.

**Move a part to another object** (2.121+, #262): edit the part and choose
*Move to another object*. The part goes with its stock, an open order (its
reminder keeps waiting for the delivery on the new object), its stock sensor
(same entity id, so its history, dashboards and automations stay), its
manual (unless another part of the old object uses the same document) and the
links of every task that uses it: the old object's tasks keep using it, now as
a part shared from the new one, and the history still knows where its parts
came from. Deleting an object that owns shared parts says before the delete
which parts move to which object.

![The part form: Move to another object, the Lawn Mower chosen](images/part-move.png)

**Bought in packages, used in their unit** (2.96+, discussion #98): give a part
a *package size* — a 400 ml can of contact spray, a 25 kg bag of salt — and it
is bought per package but used per unit. The stock, what a task uses and the
reorder threshold count millilitres or kilograms; the restock amount and the
price count packages. Buying two cans adds 800 ml, and a job that uses 30 ml
is worth 30/400 of a can's price.

**When spare parts count as spending** (2.96+, discussion #104): a filter
bought for €30 and used in one change is €30 spent, not €60.
*Settings → General → Spare parts count as spending* decides where it counts:

- **When bought** (the default, the behaviour so far): the buy reminder's cost
  counts. A completion records the value of the parts it used and shows it as
  information (*Parts ≈ €15*), never in a total.
- **When used:** every completion — panel, card, NFC tag, voice, automation —
  books the parts it used at their price (*Parts: €15*), so you enter only what
  came on top. A purchase is stock, not spending: its price goes into the
  part's price, averaged with the stock still on the shelf (2.113+, #238), so
  buying at another price no longer revalues what you bought before, and a
  change is valued at what the shelf actually cost. Batteries
  for the battery fleet are the exception: they count when bought, because a
  swap in the fleet takes cells without a completion that could value them.

A part can make its own choice (2.107+, #222): the part form's *Counts as
spending* is *As in Settings* by default, or *When bought* / *When used* for
that part alone. Batteries and bulbs can count on the object and area where
they go in, while the pool chemicals and the ink count in the year they were
bought. A completion books the parts that count when used and names the
others as counted at purchase; a purchase counts, or becomes the part's price,
by the part it buys.

![The part form: Counts as spending set to When bought for the washer fluid](images/part-cost-mode.png)

Each history entry keeps how it was booked, so switching changes what comes
after and never re-values the past — an entry you booked by hand under the old
rule is never counted twice. Budget, task and object costs, the area report
and the service booklet all follow the entries.

**Shopping-list sync** (2.67+): pick one of your HA to-do lists (any `todo.*`
entity — the built-in Shopping list, a Local To-do, Bring!, …) under Settings
→ General and the *Buy…* reminders mirror into it automatically. Check an item
off while you're at the store and the reminder completes itself, restocking
the part by its configured quantity; restock through the panel instead and the
row disappears. The sync only ever touches its own rows — the rest of your
shopping list is left alone.

![Buy reminders mirrored into a Local To-do list](images/shopping-list-sync.png)

![Settings: pick the shopping list](images/settings-shopping-list.png)

![Buy-task complete dialog](images/parts-buy-dialog.png)

Completing the *Buy…* reminder asks for the *Quantity bought* and says below
it what that adds to the stock (packages times their size: *Adds 6 kg to the
stock*). A part that can expire has the same one-line *Expires* field as
*Bought…*.

**One stock for several appliances (2.44+, #111).** Three robot vacuums and one
box of dust bags: the box lives on one object and every appliance's task links
to *it*, so each completion draws on the same number instead of three private
copies of a pile that only exists once. In the task dialog those show up under
*Parts from other objects*, grouped by the object that owns them, and a linked
row reads *"Dust bags (Shelf)"* so it is never ambiguous which shelf drains.

**All parts at a glance (#130).** The All-objects view links to an **All
parts** sibling view: every part across the instance in one table — owning
object, live stock with low indicator, threshold, unit price, storage
location and every consuming task (pooled links marked) — with CSV export.
And the **history-entry edit dialog** exposes the same parts inputs as the
live completion dialog, reconciling stock by the per-part difference, so
backfilled or corrected entries keep the shelf honest.

![All parts view](images/all-parts.png)

**Find a part by name or barcode, and book what was bought (2.126+, #294).**
The field above the *All parts* table takes a name, a part number or a
barcode and filters as you type. A barcode followed by Enter opens *Bought…*
of the part that carries it, with the amount selected, so the number bought is
all that is left to type; after the purchase the field is empty and focused
for the next one. That is exactly what a handheld USB or Bluetooth scanner
sends (the digits, then Enter), and it works by typing or pasting as well.

- **Several barcodes per part.** A part keeps its *GTIN / EAN* and takes
  *Further barcodes*: the same thing from another brand or in another pack
  size. A purchase is found by any of them. The 12 digits one scanner reads
  (UPC-A) and the 13 of the next (EAN-13 with a leading zero) count as one.
- **A barcode nobody has yet** says so and offers *Add barcode to this part*:
  pick the part, and the next scan of that product finds it.
- **`?barcode=`** opens *All parts* with the barcode looked up:
  `/maintenance-supporter?barcode=4006381333931`. Anything that scans a barcode
  and opens a URL lands on the part's *Bought…* this way, for example a phone
  shortcut that scans and then opens the link in the Companion app. The older
  `?code=` still works where no login is in the way (Home Assistant's login
  takes every `code` off the address).
- Booking a purchase is an edit of the inventory: admins, and members with
  the operator permission (*Settings → Panel access*). Everybody else finds
  the part and reads its stock.

There is no camera scanner in the panel: what the browsers offer for
barcodes differs too much between Chrome, Safari and the Companion apps.

Because the pool keeps a single owner, there is exactly **one** reorder
threshold, **one** low badge, **one** stock sensor and **one** *Buy…* reminder
for one purchase — not one per appliance. Deleting the owning object does not
strand the rest: the part and its current stock **move** to the appliance that
has been drawing on it longest, the other links follow, and a notification
tells you what went where so you can move it somewhere better. A deleted
object's *unshared* parts stay private and are removed with it.

### Task Dialog — Reading Type + End-of-Month Scheduling (2.18+)
The *Reading* task type for recording meter values — with **reading slots**
(2.75+), one row per meter with its own unit — scheduled for the *last
business day of the month* with an optional ±N-day offset.

![Task dialog with reading type and end-of-month schedule](images/task-dialog-schedule.png)

### Multi-Entity Trigger
One threshold watching several entities — here *replace the batteries when ANY
detector battery drops below 15 %*.

![Multi-Entity Trigger](images/multi-entity-trigger.png)

### Compound Trigger
Multiple conditions joined with AND/OR — here *service the pump after 200 h
runtime OR when filter pressure exceeds 1.5 bar*.

![Compound Trigger](images/compound-trigger.png)

### Adopt Problem Sensors
Discover HA `device_class: problem` binary sensors (printer errors, filter
warnings, low battery) and adopt selected ones as tasks that trigger while the
problem is active and clear themselves when it resolves. Each proposes a target
object and shows its live state; the integration's own sensors are excluded.
When the target object already owns a **spare part** whose name matches the
sensor (toner-low ↔ *Toner cartridge*), adoption pre-links it as the task's
consumed part — completing the task then consumes/restocks it, closing the
problem → task → buy-part loop in one step. The adopt dialog can assign a
**responsible user** to every adopted task in one go.

**Lifecycle of an adopted task** — the task is created *at adoption*, not when
a problem first occurs. From day one it sits in the task list (status OK) and
is configurable like any other task: responsible user or rotation pool,
priority, labels, notes, documents, checklist, part links. What the problem
sensor controls is only *when it becomes due*:

- **Sensor turns on** → the task becomes due immediately and the normal
  reminder/notification pipeline runs (including the responsible user's
  routing). There is no advance-warning phase — the sensor itself *is* the
  warning, so `warning_days` never applies here.
- **Sensor turns off** → the task auto-completes through the regular
  completion path: a history entry is written (marked **Automatic**, with no
  user attribution), linked spare parts are consumed at their default
  quantity, statistics and `on_complete_action` run. A rotation pool does
  **not** advance on an automatic completion — nobody was credited with the
  work, so nobody is skipped.
- **Manual completion** while the problem is active works as usual (with
  user, cost, parts, photo) and takes precedence — a recovery arriving within
  two minutes of it is not recorded twice.

**No duplicates (2.94+):** a sensor whose device no object is linked to goes
by default to the object that device most likely is (its model number or
name in the device's name, the same area) — and that object gets linked; a
sensor the object probably already watches under another name starts
unticked and names that task; a summary lists per object the task count
before and after adopting, and typing another object recomputes the hints.

**Long lists (2.103+):** the dialog's title and buttons stay in place and the
list, the summary and the fields scroll as one, with *Selected n / m* kept at
the top. The summary shows its totals (*Tasks: 54 · objects: 18*) and folds
its per-object lines once it names more than three objects; a tap opens them.

**Configuration survives un-adopting**: deleting an adopted task stashes its
notes, responsible user, priority, labels and part link per sensor, and the
next adoption of the same sensor restores them (part links are re-validated
against the target object's parts).

![Adopt problem sensors](images/adopt-problem-sensors.png)

[INTEGRATIONS.md](INTEGRATIONS.md#beyond-this-list-problem-sensor-adoption)
lists, per integration, the problem sensors known to be adoptable — from
Synology disk health over hOn dishwasher salt/rinse-aid to the vehicle
warning-lamp families.

Since 2.90 (#188) the dialog has an **Object** field per selected sensor,
pre-filled with the suggestion: give several sensors the same name and they
become one object (four sensors of one boiler → one "Boiler", whatever HA
devices they sit on), type an existing object's name and they join it.

### Suggested Setups (2.28+, Beta)
> **Beta**: integration discovery is new and the signature catalog grows
> release by release. Every entry is verified against the integration's source
> code, but real-world device variety is large — if a supported device isn't
> discovered (or a well-known consumable sensor is missing), please open an
> issue or discussion with the integration name and entity ids.

**Suggested setups** (in the dashboard's *Add ▾* menu) discovers devices of supported integrations
whose consumable sensors can drive maintenance tasks and sets them up in one
click. The catalog currently covers **298 integrations with 642 verified
signatures** — vacuums, mowers, kitchen appliances, printers, cars (including
Škoda/Audi service countdowns straight from the vehicle), air purifiers,
heating and water treatment, locks, pet tech and more; the complete,
always-current list with every duty and default lives in
**[INTEGRATIONS.md](INTEGRATIONS.md)** (generated from the catalog itself, so
it cannot drift). **No duplicates (2.94+):** when no object is linked to the
device yet, the dialog looks for the one that already stands for it — its
model number or name in the device's name, the same area, or one object for
two devices of the same model (two wallboxes) — and adds to it instead of
creating a second one; every suggested task has its own tick box, one the
object probably already has under another name ("Laugenfilter reinigen" for
*Filter Cleaning*, a second lubrication task, a second pressure check) starts
unticked with that task's name, tasks it has by name are listed as already
there, and a line shows the task count before and after. WashData suggests by
its own appliance type — no descaling for a dryer. The object is bound to the
device and every task arrives with its trigger **pre-wired** — a **threshold**
(below 24 h left / below 10 % remaining — the household's *Consumable low threshold* setting, 2.69+ / above a usage-hours count, unit-aware)
for numeric consumables, a **state latch** on the event for Home Connect's
`present`/`off` maintenance events — or, for level sensors that report
`full` / `nearly_empty` / `empty`, on *anything but full* (2.91+, Home
Connect Local salt and rinse aid) — or a **usage-interval counter** for
lifetime hour meters (every N hours of use, re-baselined on completion).
Plants (Plant Monitor, HACS) get *Check Plant*, latched on the plant's own
ok/problem summary: triggered while it is too dry, too dark or too warm by
the plant's thresholds, completed by itself when it is back to ok.
When an appliance reports one condition through several events (Home
Connect's *salt nearly empty*, *salt lack* and *program blocked — salt
lack*), one task watches them all and whichever fires first makes it due
(2.91+).
Replacing the consumable, resetting the wear counter, or the appliance clearing
its event resolves the task automatically. Every signature in
the catalog is **verified against the integration's source code** (a tripwire
enforces the source reference and full localization). Discovery claims are
**per duty, not per entity** (2.41+): one source entity can back several duties
— a mower's hours counter drives both *Replace blades* and *Clean
undercarriage* — so adopting one duty leaves its siblings proposable, while a
task already watching that entity under the *same* catalog duty (in any
language) is never proposed twice. Only a watcher whose task was **renamed**
away from its catalog name conservatively claims the whole entity, so a
re-run never proposes against your rename. Duties whose entities are serviced
one at a time come as **one task per entity** (2.68+): a colour printer's
ink/toner/drum duties (IPP, Brother) split into *Replace Toner — Cyan*,
*— Magenta*, … named after the cartridge entity, each watching only its own
sensor, so completing one colour never touches the others; a mono printer
keeps the single task.

![Plant Monitor: Check Plant for every plant, latched on its ok/problem summary (2.100+)](images/suggested-setups-plant.png)

**Counter resets (2.95+):** vacuums, mowers, litter boxes and air handlers
often count their consumables themselves — and until that counter is reset in
the integration, it keeps saying the brush is worn out. Where the integration
offers a reset button (128 duties so far — Roborock, Ecovacs, Dreame, Tapo,
Eufy, Automower, Landroid, PetKit, Pluggit … — marked *completing presses …* in
[INTEGRATIONS.md](INTEGRATIONS.md)), the suggested task says so and
adopting wires that button as the task's completion action: completing the
task here also resets the counter. A button the integration shipped
**disabled** (Roborock, Ecovacs, Tuya) is switched on for this — never one you
disabled yourself. Where one reset key serves two parts on the same device (a
Matter purifier's HEPA and carbon filter) nothing is wired rather than guessing
the part. When the task completed itself because someone reset the
counter in the vendor app, the button is not pressed again. Tasks adopted
before 2.95 are offered in the same dialog with a before/after line per task
(*Now: completing it leaves the counter running* → *Then: it also presses
"Reset main brush consumable"*), and a getting-started hint counts them. Only
tasks that are the catalog duty are offered — a custom *Clean the brush* task
that watches the same counter never resets it. Every adopted or template task
remembers where it came from (a fingerprint, 2.95+), so a renamed task is still
recognised: it is offered its reset, listed as *already there* and never
proposed twice; tasks from before 2.95 get the fingerprint once where it is
certain, and one renamed before that is offered unticked with *Renamed since it
was set up — check*. The action is visible and
editable in the task dialog even with the completion-actions toggle off.

![Reset counters on completion — offered for tasks adopted before, named on every new suggestion](images/suggested-setups-resets.png)

Catalog fixes also reach tasks you adopted **before** the fix when the old
signature could never have fired: 2.91 found that the *Filter Cleaning* duty
for Gree and Daikin air conditioners counted runtime on an attribute Gree
never reports and Daikin only reports while cooling or heating. The duty now
counts every running HVAC mode, and tasks adopted earlier are repaired once
at start-up — only while their trigger is still exactly what the catalog
wrote, so a trigger you changed yourself is left alone.

### Battery Fleet (Battery Notes or native)
If you have many battery devices, 30–70+ of them would mean 30–70 maintenance
tasks — noise. Instead, **one click** sets up a single *Battery Fleet*: **one
object, one task** that aggregates every battery, and one managed spare-part per
battery **type**. Each row names the device and, beside it, its **area**
(2.121+): with Home Assistant's naming a device is often just *Radiator valve*
in every room, and the area tells the rows apart. The sensor's due lists and
the voice answer put the area in front of such a name as well.

It works best with the [Battery Notes](https://github.com/andrew-codechimp/HA-Battery-Notes)
integration, which supplies each battery's **type, quantity, low-threshold and
last-replaced date** — everything the shopping list and forecast need. That
includes devices whose battery reports **only a low binary and no percentage**
(some Matter locks, #121): Battery Notes creates no percentage sensor for
those, so the fleet reads the same metadata from the low binary — real type,
quantity, forecast; just no charge level. Devices with **no battery level at
all** (many Xiaomi/Aqara sensors) get no `battery_plus` from Battery Notes —
only the type, quantity and last-replaced date — and still join the roster
as **No sensor** rows: forecast from the type's typical lifetime (see *Typical battery lifetimes* below), a
*Replaced* action that records the swap in Battery Notes (2.79+: that
action sits on every Battery Notes row with a replaced button, low-only
binary rows included), and — because
nothing could ever report such a battery low — a **passed forecast counts
as due** and fires the fleet task (switchable off in the roster's
settings; batteries with a sensor are unaffected). Battery
Notes is **not required**, though: any device that exposes a native
`device_class: battery` sensor or low-battery binary is picked up too, in a
**degraded mode** (type shown as *Unknown*, quantity 1, no last-replaced
forecast) — unless the device carries a Battery Notes *Battery type*
sensor: then the native row takes type, quantity and the replacement date
from it (2.89+, #186 — the shape of a note whose *battery plus* entities are
disabled or hidden) — including %-sensors that ship **without** a `device_class`
(some Zigbee2MQTT/ESPHome devices), found via a strict battery-name
heuristic that keeps charging electronics, home-storage SoC sensors and a
wearable's *Body Battery* (an energy score, 2.125+, #286) out. One low floor applies fleet-wide: any battery at **≤ 20 %** counts
as low — for Battery Notes batteries in addition to their own configured
threshold (a higher Battery Notes threshold still wins). A device covered by
a Battery Notes note is never double-counted with its own native sensor, and
self-charging devices (robot vacuums/mowers, devices with a charging sensor,
Companion-app phones) are skipped entirely — **even when a Battery Notes note
exists for them**: Battery Notes auto-discovers such devices from its library,
so a note is no proof anyone means to swap cells there. **Rechargeable battery
types** (Rechargeable, Li-ion, NiMH, power/battery packs — a Nuki's pack, a
camera's quick-release battery) stay in the fleet — a low reading still means
*charge it* and still fires the fleet task, marked with a small charging icon —
but they never enter the shopping groupings, and get no type-lifetime date (only a discharge-trend one, which for a
rechargeable literally reads "charge it in ~N days"). A rechargeable type that
names a swappable cell (`AAA NiMH`, `AA Eneloop`, `9V NiMH`, `18650`; #208) gets a
spare part of its own size that is charged, not bought: count your charged spares in it, and
*Replaced* on such a device takes charged cells and puts the empty ones on a
*to charge* pile. The fleet detail lists these spares (*2 ready · 2 to
charge*) with a **Charged** button. The part starts uncounted, so a device
charged in place grows no pile. A pack built into its device (*Rechargeable*,
*Li-ion*, *NiMH*, a Nuki pack) gets no part and takes nothing from one. A household that uses both rechargeable
and disposable cells of one size gives the rechargeable devices their own
type in Battery Notes (`AAA NiMH` next to `AAA`), or switches on **Ask which
cells went in** in the roster (2.104+, D#213): *Replaced* then asks which
cells of the device's size went in (the type Battery Notes names, another
type of that size the fleet has a part for, or, when none of those is
rechargeable, the NiMH kind of an AAAA, AAA, AA, C, D or 9V cell; the first
pick adds its part, and a part you delete is not offered again), books those
(the ones taken out go on the *to charge* pile when they were rechargeable)
and remembers them for the device; choosing again the same day corrects the
first choice. Battery Notes keeps its type; the shopping list and the
forecast follow it. Whether a recovery was a charge or a swap follows the
cells chosen (2.105+): with *Record a replacement automatically* on, an
`AA NiMH` note that runs on disposables is recorded like any disposable. A
native battery that was low
and then goes **unavailable** (a dead battery takes its device offline)
stays listed for up to 48 hours instead of vanishing at the exact moment it
needs replacing.

![Battery Fleet](images/battery-fleet.png)

The fleet task's detail view is the whole surface:

- **Which batteries are low now**, each with its device, type × quantity and
  charge level, and a per-device *mark replaced* action.
- **A grouped shopping list** — *"Buy now: 1× 9V · 2× AA · 4× AAA · …"* — so you
  know exactly what to pick up, not which device needs what.
- **A "needed soon" forecast** grouped by type, so you can order ahead —
  the soonest (already past their expected life first) at the top. Where the
  recorder holds enough level history, the date is **regressed from the
  battery's real discharge trend** (2.50+ — the same prediction engine
  sensor-triggered tasks use, asking *"when does this level cross the low
  threshold?"*; trend dates get a dotted underline and the tooltip names
  source + confidence). Three guards keep it honest: only medium/high
  confidence counts, extrapolations beyond a year are dropped, and a series
  that *recovers* by more than 10 % inside the window is rejected — real
  discharges are monotone-ish; big bounces mean the percentage tracks
  something else (a cold-dipped voltage reading, a self-charging device).
  Everywhere else it falls back to the last-replaced
  date plus the type's typical service life. A Battery Note that carries
  **only** a replacement date and no level sensor — its state reads *unknown*
  forever — is kept for exactly this: the date is all the fallback needs, so
  those batteries surface here instead of dropping out unseen. A prediction
  whose date has **passed while the battery still reports healthy** is never
  counted as low and never fires the task (forecasts carry error bars; the
  sensor says fine): the usual cause is a swap that was never recorded, which
  the hint's tooltip points at. A battery whose **level** reads healthy is
  *Healthy* with the passed date as a muted hint (2.107+, #223: a CR2032 can
  read 100 % for years); one without a level to say so (no sensor, low-only,
  offline) stays under *Soon* with a warn-tinted calendar hint.
- **Every tracked battery, behind *All tracked batteries*** — the full roster,
  each row tagged *Low*, *Soon* or *Healthy*, collapsed by default so the
  section still opens on what needs doing. Each row draws a **30-day
  discharge sparkline** (2.51+) from the recorder — with a faint line at the
  low threshold, and on trend-dated rows a **dotted projection** from the
  last reading down to that threshold, so the ~date is something you can
  *see*. The history is fetched only when the roster is opened and cached
  for 6 hours. The roster sorts by **urgency by default** (#123): low
  batteries first — emptiest first — then the soonest forecast, dateless
  rows last; a toggle switches to an alphabetical lookup list, and the
  choice is remembered per browser. On a low rechargeable
  the mark action reads *mark as recharged*. The **shopping quantities are
  clickable**: tapping "4× AAA" filters the roster to the devices that need
  them. Every row carries a small **level bar** next to the percentage, both
  colored against the battery's **own** low threshold (a sensor whose note
  warns at 35 % turns red at 35, not at a hard-coded 20; a healthy level is
  plain text), and
  when the history shows a big upward step that was never recorded — fresh
  cells went in, but nobody pressed Battery Notes' *replaced* button, so the
  forecast still anchors on the dead battery's date — an amber **record this
  replacement** action appears that writes the *detected* jump time to
  Battery Notes in one click.
- **Exclude a battery by hand** — the eye-off action takes a device out of the
  fleet for good (count, shopping list and forecast), for the cases the
  automatic skips don't cover. It sits on the low rows **and on every row of
  the roster**, so a device can be dismissed *before* it ever reports low — a
  robot vacuum that recharges itself, or a phone that already warns you on its
  own. Excluded batteries are listed separately and can be brought back the
  same way.
- **Add a battery by hand** (#135) — the mirror case: a picker at the bottom
  of the roster adds a sensor the automatic discovery missed (no
  `device_class`, unusual naming, or a device the self-charging filter
  skipped). The include acts device-wide — whichever of a device's battery
  entities is picked, the richest source (a Battery Notes note) wins the
  roster row — and bypasses the heuristics but never the dedupe; excluding a
  manually-added battery simply lifts the include again.
- **Track self-charging batteries** (#135) — a roster toggle that keeps
  phones, vacuums and other self-recharging devices in the fleet as
  rechargeables: a low one asks for a charge (never for new cells), and the
  due-line attributes say *"— recharge"*. Off by default; exclusions still
  win per device.
- **Dashboard-ready due lines** (#135) — the fleet's low-count sensor exposes
  `batteries_due` and `batteries_due_soon` attributes: one readable line per
  device, *"Front door lock — replace (CR2)"* for primaries and *"Robot dock —
  recharge"* for rechargeables (capped at 30 lines each), so a markdown card
  or automation can show what to do without templating over the roster.
- **Mark all replaced** in one tap: this presses each battery's Battery Notes
  *replaced* button (resetting the forecast) and consumes the matching spares
  from stock. The task clears itself once the devices report fresh batteries.

Because battery types are ordinary **spare parts**, the existing stock and
reorder machinery applies — track how many AA/CR2032/… you keep, and the
*Parts to reorder* count flags a type before you run out. Only *real* types
become parts: rechargeable packs and the *Unknown* bucket of typeless native
batteries are excluded (an "UNKNOWN battery" spare with a reorder threshold
and a shopping-search buy link for the literal word UNKNOWN helps no one —
give the battery a Battery Notes note and it gets a proper part). A battery that
went low **stays low until it recovers** (2.87+, #180): its level must rise above
*Settings → General → Battery counts as replaced above* (default 50 %) or a
replacement date must be recorded — so a level that oscillates around the low
floor no longer flips the fleet task and its auto-completion several times a
day, and the roster's calendar chip ignores upward jumps that stay below the
threshold. A sensor that reports a very low level for a few minutes and recovers
by itself (some Shelly BT sensors do) is kept off the list with *Settings →
General → Battery counts as low after (minutes)* (2.105+, #219): a battery is
then low only once it has read low that long (0, the default, means at once),
and such a dip records no replacement either. Recording a replacement through that chip now also consumes the
battery type's spare cells like the *Replaced* action (once per day, #181).
Every one of those paths takes the quantity from the device's Battery Notes
note (`battery_quantity`), so there is nothing to link on the fleet task itself
— its task dialog hides the parts picker, and a link left there from earlier
versions is ignored on fleet completions (2.88+). Turn on *Settings → General →
Record a replacement automatically when a low battery recovers* (2.88+, #181,
off by default) and the recovery itself records the swap: the moment a battery
that was low climbs above the threshold, its Battery Notes date is set and the
spare cells leave stock, no tap needed.
The single task is
triggered by a global `sensor.maintenance_supporter_batteries_to_replace`
(count of low batteries) via an ordinary threshold trigger — no special-casing,
and it auto-completes when the count returns to zero.

**Removed or offline batteries** are handled gracefully. A battery whose device
goes *offline* (a dead battery often takes its whole device down) stays low, so
it stays visible in the list — marked *offline* — rather than silently vanishing
when you most need to see it. This holds for every Battery Notes version: up to
3.7.1 the note keeps its details while its source is offline, from 3.7.2 it
loses them (unless the note retains its state) and the fleet takes the type,
quantity and replacement date from the note's type and last-replaced sensors. A
battery that is offline **without** being low keeps its forecast row when it has
a replacement date; without one it is treated as connectivity noise and hidden. And a
device that is fully **removed** from Home Assistant (unpaired, deleted) simply
drops out of the aggregate on the next read — the low count falls, and the task
auto-completes if nothing else is low. Marking is robust to a battery that
disappeared between opening the view and tapping *replaced*.

The **Battery fleet** setup button appears in the task-list actions only when at
least one battery device is present and the fleet isn't set up yet.

### Saved filter views
Name a combination of the panel task-list filters — status, responsible user,
**label**, **priority** (#134), archived, plus sort and group-by — and reapply
the whole set in one tap from the *Views* section of the filter pane
(e.g. *"Kitchen overdue"*,
*"Unassigned this week"*, *"High priority"*). Views are **shared** across
everyone who opens the panel and persist across restarts; save the current
filters or manage/delete existing views from the same dialog. Hand-editing any
filter clears the active-view selection, so the view list never lies. A view can
also **route notifications**: pick it under Settings → Notifications → *"Notify
only for view"* and reminders fire only for tasks matching its
label/user/priority filters (display-only dimensions are ignored) — a *"High
priority"* view scoped there sends urgent tasks to your phone while a daily
digest automation covers the rest. And the **Lovelace card** can be scoped to a
view (`view_id` option / editor dropdown): the view's status/user/label/priority
filters apply on top of the card's own config. For a person alone the card needs
no view: its *People* filter (`filter_users`, 2.127+) takes the people to show,
or *Whoever is looking at the card*.

![A saved view applied from the filter pane: Anna's tasks, with Anna ticked under User](images/saved-view.png)

### QR Codes
Per-task QR pair: *view* opens the task, *complete* records the completion.
A task with *Quick complete* on gets a third, lightning-bolt code (2.95+,
#192, #233): scanning it records the completion with the task's prefill, no
dialog; the QR dialog says what it records, and how to turn it on where it is
off. Download
as SVG or print; URL modes for LAN, external URL, or the
Companion app. Settings → *Print QR codes* also prints *Skip* codes (not in a single task's dialog) and offers the quick-complete code too,
with the number of tasks that have *Quick complete* on (greyed out with a hint
when none has); only those tasks get one.

![QR Code](images/qr-dialog.png)

### Lovelace Card
The `custom:maintenance-supporter-card` on a regular dashboard, filtered to
actionable tasks. Each row also shows **who is responsible** (2.43+) — for a
rotating chore that is whoever is up next, following the rotation on every
completion. Rows with nobody assigned are unchanged, and `show_assignee:
false` (or the editor toggle) hides it. Names are resolved through a
read-tier command, so household members without admin rights see them too.

![Lovelace Card](images/lovelace-card.png)

A task's linked documents and its documentation link sit on its row as chips
(`show_documents`): one tap opens the manual. Two at most, the rest counted as
*+N*; completion photos are left out. In a narrow card (a phone, an ordinary
dashboard column) the chips get a line of their own under the task, so the
name keeps its room:

![The card in a dashboard column, documents under the tasks](images/card-docs-column.png)

### The whole panel as a card (2.84+, #174)
`custom:maintenance-supporter-panel-card` mounts the complete panel — Today,
Dashboard, Calendar, Settings, object and task pages, search, bulk actions,
every dialog — inside a card, so it can live as a **dashboard subview**
(a panel view with this one card) without the sidebar entry. It is the
sidebar panel's own element: the card loads the panel bundle from the URL
Home Assistant registered for the sidebar, so nothing is duplicated and
the two stay in step. Options: `tab` (opening tab: today / dashboard /
calendar / settings; unset = the tab the panel remembers), `view` (opening
saved view, by name or id) and `height` (unset = fill the screen below the
card, the panel-view case; a CSS length such as `600px` for mixed views).
Deep links keep working on the dashboard's own URL (`/lovelace/maintenance?tab=today`,
`?entry_id=…&task_id=…`), the visual editor offers the three options, and
narrow layouts follow the card's width rather than the window's. Hide the
sidebar entry per user under *Profile → Sidebar* if the subview is all you need.

![The panel as a card in a panel view](images/panel-card.png)


### Parts Card (2.126+, #294)
The `custom:maintenance-supporter-parts-card` shows spare parts and supplies
as a short list on any dashboard: the stock of each part, *Use* and
*Bought…*, and the find field for a name or a barcode. With `filter_objects`
it holds only the parts of those objects, so a dashboard for one person shows
what they deal with and nothing else. Put the task card beside it with a
saved view on *My tasks* (or its simple list preset) and the two cards are a
person's whole view.

```yaml
type: custom:maintenance-supporter-parts-card
title: Supplies            # optional
filter_objects:            # optional: entry ids or object names
  - Dishwasher
  - Washing machine
low_only: false            # only what is at or below its reorder threshold
show_find: true            # the find field (name or barcode)
```

### Battery Fleet Card
The `custom:maintenance-battery-fleet-card` (#135) puts the full fleet view on
any dashboard: what is low now, what runs out soon, the shopping line, and the
complete roster with sparklines, exclude/add controls and the
track-self-charging toggle — the same section the fleet task's detail page
shows, so nothing needs templating over sensor attributes.

![Battery Fleet Card](images/battery-fleet-card.png)

The list adapts to the space it gets (2.97.1+): in an ordinary dashboard
column, as on a phone, each battery takes two lines — the name, the percentage
and the status on the first, the type, the actions, the date and the hide
button on the second. A long battery type ends in an ellipsis; the full type
is its tooltip.

![The card in a dashboard column](images/battery-fleet-card-column.png)

**Typical battery lifetimes** (2.83+, D#162) — only batteries **without a percentage** use them: a Battery Notes note that has just a type and a last-replaced date, or a sensor that only reports *low*. Their due date is *last replaced + typical lifetime*; batteries that report a level get their forecast from the measured discharge instead. The table under *Settings → General → Typical battery lifetimes* lists your fleet's types first with the value in use and where it comes from: your own value (always wins), a value **learned from your own replacements** — first the device's own history (two intervals), then devices of the **same model** (manufacturer + model, three intervals pooled; never the type alone, a CR2032 in a door sensor says nothing about one in a thermostat) — the built-in table, or the 12-month default for an unknown type. The table speaks Battery Notes' type vocabulary (AA, CR2032, CR123A, LS14250, PP3 …) and folds aliases onto it (LR6 → AA, CR123 → CR123A) — since 2.84 the fleet rows, *Needed now/soon* and the fleet's spare parts fold the same way, and an alias part left over from earlier versions is merged into its canonical twin once at start-up (stock summed, links and history re-pointed). Every replacement the fleet sees — the roster's *Replaced* action, Battery Notes' own button or service, a corrected date — is logged, so the learning needs nothing from you. Battery Notes itself carries no lifetime data; *Manual*, *Irreplaceable* and *Solar* notes get no type forecast. The roster's ~date tooltip names the lifetime and its source.

```yaml
type: custom:maintenance-battery-fleet-card
title: Batteries   # optional
```

### Calendar Tab (panel — 1.5.0+)
![Calendar tab](images/calendar-tab.png)

Window chips (7 / 14 / 30 days, *1 year*, plus past windows −30d/−90d for
reviewing what was done — a *missed* cycle shows with the overdue pill, never
green), per-event source icon (clock = time-based,
trending-up = sensor-based), per-event average cost, and a prediction-confidence
pill (green / amber / red, 1.5.1+) on sensor-predicted events. Time-based
recurring tasks additionally project up to 5 future occurrences into the window
at 55 % opacity — hypothetical cycles assuming you stay on schedule. Weekday,
nth-weekday, day-of-month and calendar schedules project their real coming
dates too (2.121+, #266), computed by the schedule engine.

### Calendar (HA-native entity)
The integration's calendar entity in Home Assistant's own calendar panel —
every task due date as an event. An overdue or triggered task sits on **today**,
as in the panel's Calendar tab, with its own due date in the event description
(2.103.5+); before, an overdue task stayed on its past due date.

![Calendar entity](images/calendar.png)

### Native To-do List (2.17+)
The `todo.maintenance` entity mirrors every active task; checking an item off
completes the task — including via Assist/voice.

![To-do list](images/todo-list.png)

### Sensor Attributes
Each task is a sensor — the more-info dialog shows schedule, trigger, and
statistics attributes for use in templates and automations.

![Sensor Attributes](images/entity-attributes.png)

### Configuration
Every object is a config entry with a native HA options flow (Settings →
Devices & Services → Configure) — manage tasks and object settings without the
panel; the global entry mirrors the panel's settings for those who prefer the
native HA UI.

![Configuration](images/config-flow.png)

### Mobile
Creation and discovery live in **one primary "Add ▾" menu** (#125): *New
task*, *New object*, *From template*, then *Adopt problem sensors*,
*Suggested setups* and — only while a battery fleet is available and not
yet set up — *Battery fleet*. The same menu serves desktop and mobile, so
the dashboard header is a single controls row (filters + Select + New)
everywhere; on phones the six filter controls still collapse behind the
compact **Filter** toggle, and the KPI tiles at the top remain the one-tap
filter path.

**Young installations additionally get "Getting started" chips** — a row of
individually dismissible discovery hints ("Suggested setups found 3
devices…", "2 problem sensors can become maintenance tasks", the one-click
battery-fleet setup). They retire on their own as the setup grows (or the
moment you dismiss them): the menu is the stable home from day one, the
chips are visibly temporary. Mature installations never see them.

| Dashboard (collapsed controls) | Task detail |
|:-:|:-:|
| ![Mobile dashboard](images/mobile-dashboard.png) | ![Mobile Task Detail](images/mobile-task.png) |

### On-Complete Action (1.3.0+)
Run any HA service when the task is completed — here *turn the pool pump back
on after impeller cleaning*. Picking a service with a schema renders the data
fields automatically (sliders, pickers); services without one fall back to a
JSON textfield. The *Validate configuration* button tests the wiring before
saving.

![On-Complete Action](images/task-dialog-action.png)

### Quick complete (1.3.0+, per task since #233)
A task with *Quick complete* on (task dialog → *Completing it*) completes in
one tap, without the dialog: every Complete in the panel, on dashboard cards
and in a card's quick actions, the lightning-bolt **quick-complete QR**, a
notification's *Complete* button, the task's button entity, a to-do tick, an
NFC tap and voice. Made for a shared tablet in the kitchen, and for chores
where doing it is all there is to record.

- **Prefill** (optional): notes, cost, duration and the *was it needed?*
  answer, recorded by every completion without the dialog. The completion
  dialog starts with them too. A required note, cost or duration the prefill
  holds is answered, so such a task completes from a notification as well.
- **Rules still hold.** A task that asks for a photo, a detail the prefill
  leaves empty or a tag scan opens the dialog instead (only the tag or the QR
  code on the thing proves someone was there), and one completed too early
  says from when it can be. The checklist and readings are not asked.
- **Complete with details…** on the task page and in a card's quick actions
  opens the dialog anyway; adding a past completion always does.
- The icon forms of Complete show an **open circle** to tick off for these
  tasks, the to-do idiom, instead of a check that reads as done already.
- **Undo** follows every one-tap completion (and voice: *undo that*).
- **Bulk edit** turns it on or off for many tasks at once (a task's own
  prefill stays).
- Automatic completions (a sensor that recovered, a shopping list, an
  automation's service call) record no prefill.
- **Shared devices** (Settings → Shared devices): a completion from an account
  several people use, like the kitchen tablet, counts for whoever is on duty
  (the responsible person, on a rotation whose turn it is), so a least-completed
  rotation stays fair. The history entry keeps the device, and the service
  record and the area report name both: *Anna (via Kitchen tablet)*. A person
  who is named (the `complete` action's `completed_by`, a tick on a person's
  own to-do list) is who did it when the task is shared with them, also when
  their own account is on this list (2.126.1).

![Quick complete](images/task-dialog-quick-complete.png)

</details>


## Features

### Task Management
- Create maintenance objects (devices, equipment, appliances) and assign tasks to them
- **The task dialog is grouped by question** (2.104+, #216; regrouped in 2.107): name, object, type and notes first, with priority, labels, documentation link and icon folded below them in *Details* (open when one is set) and *Task enabled*; then *Schedule* (when it is due, incl. last done, the warning days and the earliest completion), *Sensor trigger* (sensor tasks), *Completing it* (checklist, readings, parts, required fields, tag scan, skipping, cycle phases, completion action), *People* and *Notifications*. Options most tasks never need sit behind a disclosure inside their section
- Seven task types: cleaning, inspection, replacement, calibration, service, **reading** (record a value — meter readings, level checks; 2.18+), custom
- Scheduling modes: **time-based** (recurring interval), **calendar recurrence** (specific weekdays, *nth weekday of the month* — e.g. "1st Saturday", a *day of the month*, or — since 2.89 — the events of a **Home Assistant calendar entity**), **sensor-based** (triggered by entity state), **one-time** (single due date, marked *done* once completed), **manual**
- **Interval units**: time-based intervals can be **days, weeks, months or years** — months and years use real calendar arithmetic (last-day clamping, leap years); a series *from planned date* on the 29th–31st goes back to its own day after a short month (31 Jan → 28 Feb → 31 Mar)
- **Calendar recurrence**: pin a task to weekdays (e.g. Mon & Thu), the *nth weekday of the month* (1st–5th or last, e.g. "1st Saturday" for smoke-alarm checks), or a fixed *day of the month* (clamped to the month length). Both month patterns can be limited to **certain months** (*Only in these months*, 2.103.5+): one month makes a yearly task (*day 1 of September*), two a twice-yearly one; the task page and the reports name them (*Day 1 · Sep*). **End-of-month options** (2.18+, #83): *last day of the month*, *last business day*, and a **±N-day offset** on any calendar pattern — so "two days before the last working day" is three clicks, not a special case. *Business day* means Mon–Fri out of the box; when HA's **Workday integration** is configured, it automatically follows that instead — public holidays for your country/region, custom working weekdays (e.g. Mon–Sat), and add/remove-holiday overrides all respected (changes to the Workday config apply after a reload/restart)
- **Calendar entity as schedule** (2.89+, #187 / D#157): pick any `calendar.*` entity as the task's schedule and the task comes due **once per event**, on the event's start date (timed events count on their local start day). The next due date is always the **first event after the last completion** — completing the task on pickup day moves it to the next pickup, never back onto the one just handled, so a waste-collection calendar (all the `waste_collection_schedule`-style integrations, an ICS subscription, a Google/CalDAV calendar — or simply Home Assistant's built-in *Local Calendar* with the dates typed in for the year) drives "put the bins out" without the re-fire loop a state trigger on the calendar sensor produces. A ±N-day offset applies like on the other calendar kinds ("the evening before" = offset −1), as do the seasonal window and the series end. Events are read through `calendar.get_events` (60 days back, 400 days ahead), refreshed every 15 minutes and immediately after a user action; a calendar that is temporarily unavailable keeps its last known dates. With no known upcoming event the task simply has no due date (like a manual task). **Event titles** (2.92+, #189): the task also shows *which* events its next date stands for — one Waste Collection Schedule calendar names every pickup after the bin, so the list reads *Put the bins out · Residual waste, Paper* (several events on one day are joined). The titles appear after the task name on the dashboard, the Today tab, the object page, the task page and the Lovelace card, and in the notification text, the *Maintenance* to-do list, mirrored to-do rows and the integration's calendar; the task's own name never changes (it stays stable for entity ids, search and reference numbers). The task sensor carries them as `next_event_titles`. Available in the task dialog (entity picker, live preview of the next dates) and both config flows

![A task that follows the waste-collection calendar](images/gifs/calendar-schedule.gif)
- **Seasonal active window** (2.22+): restrict any recurring schedule to certain months (e.g. April–October for the mower) — a due date that would fall off-season rolls forward to the next active month, so the task never sits fake-overdue through winter. Month picker in the task dialog and the config-flow edit form. Since 2.34 the roll **preserves calendar patterns**: a "2nd Saturday" task windowed to Jan+Jul comes due on the 2nd Saturday of January — not on the month's 1st (interval schedules keep the roll to the 1st, "due once the season starts"; a planned-anchor interval comes due on the first date of its own grid inside the window, so it keeps its rhythm)
- **Live schedule preview** (2.34+, #83): while editing a task's schedule, the dialog shows the **next three concrete dates** the current settings produce — weekday-prefixed, updating live as you change fields, with the schedule time appended and an *assuming on-time completion* note on completion-anchored intervals. The dates come from the real scheduling engine (a read-only `schedule/preview` call), so season windows, business-day rolls, ±offsets and series ends are always exact, and an existing task's postponement and planned anchor count too:

  ![Live schedule preview](images/schedule-preview.png)
- **Finite recurring series** (2.22+): a recurring task can end on its own — after **N completions** (up to 500, what the history keeps) and/or **on a date** ("descale weekly, 8 times, done"; "quarterly checks until the warranty ends"). When the series ends the task reads *done* like a completed one-off. The *Ends* selector (never / after N times / on date) lives in the task dialog and the config-flow edit form
- **Postpone a single occurrence** (2.22+): *Postpone…* in the task ⋮-menu defers **only the current due date** to a picked date — the next completion returns to the normal cadence. Distinct from snooze (notifications only) and reset (re-anchors the whole schedule). A *postponed to …* badge shows on the task; dashboard card rows carry a small calendar-clock indicator
- Task status tracking: OK, Due Soon, Overdue, Triggered, Paused, Archived
- **One-time tasks**: schedule a non-recurring job with an explicit due date; completing it marks it *done* (hidden from the card, shown as *Completed* in the panel)
- **Archive & retention** (2.10.0+): archive any task or object to retire it without deleting — archived items are **hidden by default** (a *Show archived* toggle reveals them) and go **inert** (no triggers, notifications, calendar entries, or active status counts), but keep their full history and cost (budget still counts). Archiving an object cascades to its tasks; unarchiving a recurring task starts a fresh cycle. Optionally **auto-archive** completed one-off tasks N days after completion, and opt-in **auto-delete** auto-archived one-offs after a further N days (manual archives are never auto-deleted, nor is a one-off whose completion recorded a cost: its spending keeps counting)
- **Task work sheet** (2.21+): a printable one-pager per task from the ⋮-menu — details, the checklist as tick boxes, notes, and a QR pair (open / complete); if a linked PDF manual has a page hint for the task, a server-cut excerpt ("from page X, 4 pages") prints alongside. Opened through a link (Home Assistant's iOS and macOS apps), the sheet names the PDF, which is printed separately
- **Template-gallery curation** (2.21+): hide individual built-in templates from the "From template" pickers via Settings → Template gallery — a growing catalog never clutters your picker; re-enable any time. Since 2.27 the gallery is **clustered by category group** with an enabled-count and a per-group toggle-all ("no pool? one click hides both pool templates")
- **Meter readings** (2.20+): the *Reading* task type records a value on every completion — set a per-task unit (kWh, m³, …), enter the reading in the complete dialog, and the history timeline shows each value with its delta vs the previous reading. Also available on the `complete` service for automations (`reading_value`)
- **A value on any kind of task** (2.127+, D#313): the odometer at a service, the hour meter at an oil change. *Completing it → Record a value on completion* in the task dialog takes a unit (one value) or named readings on every task type; the completion dialog then asks for them, they stay optional, and the history shows each value with its unit and the difference to the one before. On a *Reading* task the same fields sit in the open
- **Several named readings per task** (2.75+, #161): a *Reading* task can declare **reading slots** — one row per meter ("Water cold | m³", "Electricity | kWh", up to 20) in the task dialog or the options flow. The complete dialog then shows one field per slot with the previous value as a hint (and a warning when the new value is lower), the history timeline lists every slot with its delta against the last completion that recorded *that* slot (a meter skipped once doesn't break the chain), and the history entry's edit dialog can correct or fill in values afterwards. Names and units are snapshotted on each entry, so renaming a slot later never rewrites old history. The task sensor exposes the newest values as `last_readings` (`{name: value}` — keyed by the slot name, so renaming a slot changes the template key; `last_reading` for single-value tasks) and the `complete` service takes `reading_values` keyed by reading name. Once a task has slots, the single `reading_value` is refused on every path (`reading_slots_required`) so an entry never carries both shapes
- **Seasonal pause** (2.20+): pause a whole object (pool, lawn mower, AC) for the off-season — tasks read *Paused*, schedules freeze, nothing notifies, the calendar and To-do list skip them, but the object and its history stay fully visible. Optionally set an auto-resume date; resuming (manually or automatically) restarts every recurring task with a fresh cycle instead of months of fake overdue. **One task can be paused on its own** (2.96+, discussion #193) from its ⋮ menu — for items used in rotation, whose filter comes out of use for a while: the task reads *Paused* (with the resume date, if one was set), the object's other tasks keep running, and resuming starts a fresh cycle from that day. Resuming the object leaves a task paused on its own paused
- **Replace an object** (2.20+): when a machine dies, *Replace…* retires it in place (archived, history and costs stay browsable) and creates the new unit pre-filled — same tasks (fresh counters), documents carried over, installation date set to today, serial number and warranty cleared for the new machine's own data. The two object pages link each other — *Replaces: …* on the new unit, *Replaced by: …* on the retired one (2.96+). The dialog asks for the new unit's **Home Assistant device** (2.96+): keep the current one (a controller that stays, or a new unit not yet in Home Assistant), pick the new unit's device — sensor triggers, completion actions such as a counter reset, and catalog-adopted tasks move to the matching entities of that device, and a note names any that could not be matched — or none. Linking a different device later in the object's settings moves the wiring the same way

![The new unit links the one it replaced](images/object-lineage.png)

- **Spare parts & consumables inventory** (2.23+): a per-object parts list closes the "is the filter on the shelf?" loop. Each part carries identifiers (**manufacturer, MPN, GTIN/EAN** — validated against the worldwide GS1 GTIN family), a **storage location** ("basement shelf B, box 3"), a product URL, unit, unit price, and an optional **tracked stock** with a reorder threshold. Completing a task that *consumes* parts (linked in the task dialog, with a quantity per part) decrements the stock; crossing the threshold fires an edge-triggered event and — when the part opts in — **auto-creates a one-off "Buy {part}" task** whose notes carry everything needed to order (identifiers, quantity, price, storage spot) and whose link opens the product page or a **configurable shopping search** (Amazon by default, template with `{q}` placeholder). Completing the buy task **restocks** (quantity editable in the dialog, cost prefilled) and the reminder retires itself; restocking any other way clears the open reminder automatically. On the consumption side the complete dialog shows the **value of the selected parts**; whether it counts as spending when a part is bought or when it is used is one setting (2.96+, discussion #104), which a part can override (2.107+, #222). A part can be bought in **packages** and used in its unit — a 400 ml can, 30 ml per job (2.96+, discussion #98). Per-part **stock sensors** on the object device + a global *Parts to reorder* counter; the printable work sheet lists required parts with tick boxes; everything round-trips through JSON export/import. **Since 2.44 (#111) several objects can share one stock**: a task may consume a part owned by a different object, so identical appliances draw on one real pile rather than three bookkeeping copies — one threshold, one buy reminder, and an automatic hand-over of the pool if the owning object is ever deleted. The parts section header shows the **inventory value** (2.49+, discussion #104): Σ unit price × tracked stock across the parts that have both — purely informational, it never enters any budget total
- **Priorities** (2.17+): Low / Normal / High per task, shown as a badge (▲/▼) on task rows
- **Labels / tags** (2.17+): lightweight comma-separated tags per task (e.g. `safety`, `seasonal`), shown as chips and searchable in the global search
- **Completion photos** (2.17+): attach photos when completing a task — camera capture or several from the gallery at once, up to ten per completion (2.75+) — stored via the documents engine, shown as a thumbnail strip in the history timeline, and editable afterwards from the history entry (add more, detach one)
- **Missed status + completion window** (2.17+): skipping an overdue task records it as *Missed* (distinct from a deliberate skip); an optional per-task *earliest completion* window blocks signing tasks off too early
- **Shared maintenance & rotation** (2.17+): assign a task to several household members and rotate responsibility on each completion (round-robin / least-completed / random). Since 2.42.1 a rotation task **always carries an effective assignee** (discussion #49): the first pool member is seeded whenever the task is created, edited or imported, a storage migration repaired existing tasks on upgrade, and editing the current assignee out of the pool hands the duty to the next member. Before that, a pool configured without an initial assignee left the task invisible to every user filter (panel, card, calendar card, saved views, per-user notifications) until its first completion
- **Shared without a rotation** (discussion #110): pick several people under *Shared with* and leave *Rotation* off, and the task is meant for all of them. Each of their phones gets its reminders (the notification service in Settings is the fallback only when none of them has a phone), completing it from one phone clears it from the others, and it is listed under each of them wherever tasks are filtered by person: the panel, the card and the calendar card, saved views, `tasks/by_user`, "my tasks" by voice and `list_tasks`. A task with a responsible person, a rotation included, stays that person's alone
- **Rotation by weekday** (2.125+, D#284): *Rotation → By weekday* gives each person their days, one row of weekday chips per person in the task dialog (a day belongs to one person; a click moves it). The task goes to whoever's day its due date falls on, so a daily *Feed the cat* is Anna's on Monday and Wednesday and Ben's on Tuesday without a copy of the task per day; a day nobody has goes to everyone it is shared with. It follows the due date, so a postponed task changes hands with it

  ![A daily task: Anna has Monday, Wednesday, Friday and Sunday, Ben the other days](images/task-rotation-weekday.png)
- **Standing in** (2.126+, #293): when somebody else does the task of the person on duty (the daughter is out, the mother takes the bins out), the person on duty keeps the turn instead of being passed over. On a rotation the completion dialog asks *Completed by* with one chip per person: you are chosen, so nothing needs a tap. When the choice is not the person on duty, a box below says *Anna keeps the turn*; untick it to hand the task on all the same, or tap Anna's chip when she did it herself and you only enter it. Without the dialog (a notification's Complete, a dashboard button, voice) the same rule applies: another person of the rotation stood in, while an account that takes no turn (a parent ticking off the children's chores, a shared tablet) acts for the person on duty. The history names it: *Mum (stood in for Anna)*. Round-robin and random rotations; least-completed counts who did it anyway, and by weekday follows the date. An account that is deactivated in Home Assistant takes no turn (2.126.1): the rotation passes it by, nobody keeps a turn for it, and the completion dialog does not offer it; activated again, the person is back in the order.
- **Whose turn is next** (2.125+, D#284): a rotating task's page lists its coming due dates with the person for each (*Next turns: Fri, Nov 20 · Anna, Sat, Nov 21 · Ben*), each with its weekday, for a round-robin and a least-completed rotation as well as by weekday (a random one says only the current turn). The calendar draws each coming date with its person, and with *My tasks* it keeps your own turns (up to five of your own dates, however many of the others' lie in between), so everyone sees their week before the previous turn is done

  ![The task page lists the next turns, each with its weekday and person](images/task-upcoming-turns.png)

  ![The calendar as Anna sees it with My tasks: the daily task on her days only](images/calendar-turns.png)
- **Member avatars** (2.76+, #169): the responsible person appears as initials in a colour of their own — next to Today rows, in the dashboard sub-line, on the task page and in the Lovelace card. Initials and colour derive from the HA user by default; *Settings → Member avatars* lets an admin set initials (1–3 characters) and pick one of twelve palette colours per member, so two "M"s stay tellable apart on a phone where only the avatar fits
- **Native To-do entity** (2.17+): a global `todo.maintenance` list mirrors every active task; checking an item off completes the task — works with the To-do card and Assist/voice
- **Mirror a task into your own to-do lists** (2.87+, D#183): the task dialog's *Mirror into to-do lists* takes up to five `todo.*` lists (the children's list, the parents' list, Bring!, a Local To-do …). While the task is due — due soon, overdue or triggered — one item *Object: Task* sits on every chosen list; checking it off in **any** of them completes the task here (completion reason *from a mirrored to-do list*) and removes it from all of them. Completing, skipping, resetting, archiving or pausing in Maintenance Supporter removes the items too, and a row deleted by hand comes back while the task is still due — Maintenance Supporter stays the single source of truth. Its own `todo.maintenance` cannot be a target; a list that does not exist yet is picked up when it appears
- **Default to-do lists** (2.110+, #231): *Settings → General → Default to-do lists for tasks* names up to five lists that every task without lists of its own goes onto while it is due, so a new task lands there without being set up, whichever way it was created (dialog, template, voice, import). In the task dialog the field then asks *Default lists*, *Other lists* (the task's own, which replace the default ones) or *Not on any to-do list*. Changing the default lists moves the items of every task that uses them; the task page's to-do badge names the lists a task goes onto
- **To-do lists have a row of their own** (2.125+, #273): in the task editor the lists are their own rule row and section (*On to-do lists while due* with the lists as chips), no longer the last field of the notifications
- **Due dates on mirrored items** (2.110+, #231): on a list that takes due dates (CalDAV and iCloud Reminders, Google Tasks, Local To-do, Todoist, …) the item carries the task's next due date and follows it when it moves, after a postpone, a changed interval or a moving prediction. A task that only follows a sensor has no date; while its rule is active the item carries the day the rule became active (2.127+, #296), so a list sorted by date shows it with the overdue items. The same goes for the integration's own to-do list. A date changed by hand on the list stays until the task's own date changes. Lists without due dates get the plain item as before
- **An object's to-do lists** (2.125+, #273): the object dialog's *To-do lists for its tasks* sends all of the object's tasks to its own lists (the garden's, the aquarium's) instead of the default lists; a task's own lists still come first. The task dialog names them (*This object's lists: Garden*)
- **A person's own to-do list** (2.125+, #273): *Settings → General → People's own to-do lists* gives each person a list, for example their iCloud Reminders. The tasks meant for them (theirs, or shared with them without a rotation; with a rotation, whoever's turn it is) also go onto it while due, and a tick there completes the task as them, so the history knows who called the technician. A tick on a shared list names nobody

  ![The to-do row: the Cat's list Pets, and Anna's own list because it is her turn](images/task-todo-lists.png)

  ![Settings: Anna and Ben each have their own list](images/settings-todo-person-lists.png)
- **Snooze from the panel** (2.17+): the notification snooze is also available in the task ⋮ menu
- **Virtualized task table** (2.17+): with hundreds of tasks, only the visible window is rendered — large installs stay snappy
- **Binary sensor** per task (`device_class: problem`) — ON when overdue or triggered, ideal for HA automations
- **Interval anchoring**: choose between completion-based (default) or planned-date anchoring to prevent schedule drift. *From completion date* counts the next due date from the day the task is done, so finishing early or late moves the schedule; *From planned date* keeps the schedule's dates, so a bill paid weeks before it is due stays due on its usual date next time. A task moved up to an earlier day and done long before its date (nearer to the date before than to the coming one) keeps the coming date (2.129+). The task dialog explains both under the field (2.103+)
- **Time-of-day scheduling** (optional, advanced): tasks flip to OVERDUE at a configured `HH:MM` in HA's timezone instead of at midnight. Works on every kind that has a due date — intervals, weekdays, nth weekday, day of month, calendar-entity and one-time tasks (2.77+; intervals only before), so "every Sunday at 21:00" is the Weekdays kind plus a time. Calendar events become timed 30-min blocks so mobile calendars can set real reminders (an overdue task, shown on today, stays an all-day event). Enable under Settings → Advanced Features → Time-of-day scheduling.
- Assign tasks to responsible Home Assistant users with per-user notification routing — and since 2.44 a **per-person self-test** under *Settings → General → Per-person delivery*: each household member is listed with the notify services they actually resolve to, plus a button that sends a test to exactly those. Members without a Companion device are named as such instead of quietly falling back, so "will this person get their reminders?" can be answered before a task comes due
- Custom task icons (any `mdi:*` icon via the HA icon picker)
- NFC tag linking — scan an NFC tag to complete a task
- **Done when** (2.110+, D#229): the task dialog's *Completing it* section can name an entity and a state, for example the washer's door and *open*. While the task is due, that entity changing into the state completes the task by itself, recorded as an automatic completion with a note naming the entity, and the phone notifications go away as with any completion. Only a real change counts: a door sensor reconnecting after a restart completes nothing, and opening the door while the task is not due records nothing. Two options (2.113+, D#240): *Also when it is not due* makes every change complete the task and start the next cycle, so a weekly *Tidy up for the robot vacuum* reminds you only when the vacuum has not run for a week; *For at least (minutes)* wants the state to hold that long first, so a vacuum that starts and docks again at once is no run
- **Proof of presence** (2.67+): a per-task *"Only complete by scanning the tag"* toggle turns the linked NFC tag (or the printed QR code) into the **only** way to mark the task done. Every remote surface — panel, dashboard card, to-do list, voice, notification buttons — is refused with a clear message ("walk over and scan the tag on the thing itself"); the complete dialog announces the restriction up front. Automatic trigger-recovery completions stay exempt, and automations can assert a physical scan via the `via_tag_scan` field on the `complete` service. Ideal when the point of the task is *being there* — checking the actual filter, standing at the actual machine
- **Per-task skip lock** (#150, 2.71+): a *"Don't allow skipping"* toggle in the task dialog removes the Skip action from every surface — dashboard rows, object task table, task detail, quick-actions dialog — and the server refuses `task/skip` and the voice SkipTask intent with a clear message, so automations cannot skip past it either. For tasks that must never be waved off: safety checks, compliance inspections
- **Passed or failed** (2.129+, discussion #321): for a test or an inspection the outcome matters, not only that it was done. Tick *Ask whether it passed or failed* in the task dialog's *Completing it* section and the complete dialog asks first; the history keeps the answer, and the `task_completed` event and the history CSV carry it as `result`. A failed result can do two more things, both optional. It can make **another task of the same object due at once**: the smoke alarm that fails its test needs *Replace the alarm* today (tomorrow if that task was already done today; a task that is due keeps its date). And it can **pause tasks until that task is done**: the test itself and any other you tick, because nobody tests or vacuums an alarm that is about to be replaced. A task paused this way says *until “Replace the alarm” is done* and starts again with a fresh cycle when that task is completed or skipped; a pause you set by hand is left alone, and **Undo** takes all of it back. The failed test still counts as done, so there are not two reminders for one device. Where nobody can be asked (Quick complete, a notification's button, an NFC tag, a to-do list, voice) the completion is recorded without a result and nothing follows; an automation passes `result: passed` or `failed` to the `complete` service. When two tests failed that each make another task due, a task both pause waits until both are done. Archiving or switching off the task they wait for starts the waiting tasks again; *Undo* right after the archiving pauses them again. Deleting the task a rule names removes the rule, and tasks that waited for it stay paused until you resume them

  ![The task editor's Completing it fields: the question, the task a failed result makes due and the tasks it pauses](images/task-dialog-result.png)

  ![An object's tasks after a failed test: the replacement is due today, the test and the cleaning are paused](images/result-failed-tasks.png)

  ![The task history with Failed and Passed beside the entries](images/history-result.png)
- **Cycle phases** (2.65+, discussion #139): one task, one cadence, **different work each time** — e.g. a mower-blade task that runs *flip, flip, replace* on the same 30-day rhythm. Define up to 10 named phases in the task dialog, arrange them in a cycle of up to 12 steps (repeats welcome), and every completion performs the step currently due and advances to the next, wrapping around. A phase can override the task's **checklist**, **consumed parts**, and **required completion fields** for its step (set = override, unset = the task-level value applies), so "replace" can demand the new blades and a cost entry while "flip" stays lightweight. Every surface names the step that's due — task detail shows the full cycle strip with each phase's last completion, the complete dialog, dashboard card, calendar, notifications and task sensor all carry the current phase — and history entries record which phase they completed. Skips and resets leave the cycle position untouched (the same work stays due, only the clock restarts), and operators can re-point the cursor from the task detail (or via `task/set_phase`) after a mis-click or when adopting a machine mid-cycle. Phases are edited in the panel task dialog, and the Integration Options flow carries a minimal editor too (one line per cycle step, `Name: item; item` for a phase checklist) — per-phase parts and required-fields overrides stay panel-side

![A task's cycle strip: flip, flip, replace, with the step due next highlighted](images/task-phases.png)

- Checklists for multi-step procedures (*Checklists* in Advanced Features, off by default) — editable in the panel task dialog (and in the Integration Options). **Steps can be ticked off as you go** (2.49+, discussion #73): the ticks persist server-side without completing the task — stop halfway, come back days later, the progress is still there and prefills the completion dialog. Completing or skipping the cycle resets the list for the next round; the ticked state at completion time lands in the history entry as before
- Task grouping for logical organization (*Task Groups* in Advanced Features, off by default) — **full CRUD UI** (create, edit, delete) with multi-checkbox task selector grouped by object. The groups sit side by side below the task list; **on a phone each group takes its own row** (#206), with large edit and delete buttons set apart, and deleting a group always asks first

![The groups on a phone: one per row, edit and delete set apart](images/groups-mobile.png)

- **Sort & group-by** in the Tasks/Objects views — sort by due date, object name, task type, task name, area, assigned user, or group; group into collapsible sections by area, group, user, or object/device (1.0.44+; object 2.71+)

![Dashboard grouped by object](images/group-by-object.png)

![Dashboard grouped by task group](images/group-by-group.png)
- **Overdue indicator** — object cards show a red dot the moment any of their tasks is overdue (1.0.44+)
- **Quick task creation** — `New Maintenance Task` button on the Tasks view opens the task dialog with an Object selector dropdown, no need to navigate into the parent first (1.0.44+)
- **Operator mode** for non-admin HA users — non-admins get a read-only view (Complete / Skip / Reset / Postpone / Snooze / QR) so household members can run tasks without changing anything. Admins can **optionally delegate** create/edit/delete to selected non-admins via the **Panel Access** section — off by default, enforced server-side, toggled from the Settings tab or config flow. Orphaned ids surface as a fixable repair issue. Useful for shared/family/hotel setups (1.0.44+; server-enforced + opt-in 2.8.4)
- **Per-object documentation URL** (1.4.0+) — store a link to the PDF manual / vendor page on each object. The link may also open an app (#207), for example a note in Obsidian (`obsidian://…`) or OneNote (`onenote:…`); links that run scripts or open local files (`javascript:`, `data:`, `file:` and the like) are refused. Shown as a clickable link in the object-detail header *and* on every task-detail page belonging to that object (1.4.1+) so the manual is always one click away from any maintenance task. When the URL field is empty, the object header, the objects-table "manual" column and the object-manual row on task-detail pages fall back to **attached documents in the "manual" category** (2.47+/2.48+), so an uploaded handbook counts as the object's manual everywhere the URL would show
- **Per-object notes** (1.4.10+) — free-form multiline notes attached to each object: part numbers, replacement procedures, settings reminders, "spare key in garage drawer". Since 2.67 object and task notes render as **Markdown** (bold, lists, links — via HA's own sanitised renderer) on the object detail, task detail and quick-actions dialog, since 2.128 also the notes of completions and spare parts (see *Markdown notes*); the note editors hint at it, and printed pages show the text without the marks
- **Calendar tab** (1.5.0+) — rolling-list view of upcoming maintenance with a window chip toggle (**7 / 14 / 30 days, plus "1 year" since 1.5.2**; the year view collapses empty days so only the actually-eventful rows render). Time-based recurring tasks project up to 5 occurrences within the window at 55 % opacity to mark them as "hypothetical assuming you stay on schedule"; sensor-triggered tasks show only their current `next_due` since predicting the next sensor firing would be a guess. Each event row carries (1.5.1+): a small **source icon** — `mdi:clock-outline` for time-based or `mdi:trending-up` (HA primary color) for sensor-based — and, for sensor-based events, a *"predicted · {high|medium|low} confidence"* pill below the title (green / amber / red border) sourced from the `threshold_prediction_confidence` returned by the predictor. Visible in operator mode. Independent of the HA Calendar entity — stays inside the panel for the *"what's due soon?"* glance, with status pills and avg-cost per event
- **Attach objects to existing HA devices** (2.19+): link an object to a device another integration already provides — its maintenance entities land on that device's page (the smart washing machine gets its descaling task right where its other entities live). **Object hierarchy**: nest objects under each other (anode rod under water heater) via HA's native device hierarchy. Linking to one of Maintenance Supporter's own devices — the object's identically-named twin the picker also lists — is rejected at save time (2.47+), and a link that breaks (device gone, or a pre-2.47 self-link) raises a **fixable Repairs notice** whose Fix button suggests the best-matching real device or removes the link
- 98 object templates in 10 categories — Vehicle, Home & HVAC, Building & Safety, Household & Routines, Garden & Outdoor, Pool, Appliances, Pets, Tech & IT, Health (car, e-bike, caravan & motorhome, seasonal tires, HVAC, heat pump, split AC / air-to-air heat pump, evaporative cooler, solar PV, balcony solar, solar water heater, ventilation system, domestic water installation, fireplace, sauna, heating oil tank, smoke detectors, electrical safety, windows & doors, drains & fixtures, damp & mould, frost protection, bins & recycling, snow on the roof, flat roof & roof terrace, backflow valve & lifting station, septic system, small sewage treatment plant, private well, water storage tank, rainwater tank, sump pump, radon, termites, mosquitoes, wildfire, storm and earthquake preparation, emergency supplies, holiday home / cabin, tatami & futon care, shoes & outdoor clothing, inverter battery backup, garage door, standby generator, hot tub, robot and cordless vacuums, espresso machine, gas cooker & LPG cylinder, air purifier, RO water filter, irrigation, snow blower, roof moss, wooden deck & facade, litter box, aquarium, printer, NAS, UPS, wallbox, CPAP, hearing aids, …) — fully localized, curatable via Settings → Template gallery
- **Home profile and recommendations** (2.93+): the template gallery opens with *Recommended for your home* — the basics for a house or an apartment, what your climate and region call for (frost protection where winters freeze, snow on the roof in severe winters, damp and mould checks and roof moss in maritime climates, flat roofs and mosquitoes around the Mediterranean, termite checks, wildfire and storm preparation where they matter, earthquake preparedness in seismic regions, a radon test in countries with radon-prone areas, winter tires in the Alps, the north and eastern Europe; the sauna in Finland, the holiday cabin in Russia and Scandinavia, tatami care in Japan, the water storage tank in Brazil, Mexico, India and the Middle East, the inverter battery in India and South Africa, the air-to-air heat pump in Norway, Sweden, Finland, Australia and New Zealand, bushfire preparation and termite protection across Australia, the house water installation in Germany, Austria and Switzerland, the air purifier in China, Korea and wildfire regions, the gas cooker and LPG cylinder in India, Brazil, Mexico, Spain, Portugal, Poland and Romania, the solar water heater in Cyprus, Greece, Spain, Israel and Turkey) and the equipment your home evidently has — the garage door where a garage was found, lawn care with a garden, the sump pump (North America) or the backflow valve (Germany, Austria, Switzerland) with a basement, the UPS template where NUT or apcupsd monitors one. Equipment only some homes have (a septic tank, an oil tank, a treatment plant) is not pushed on everyone. Each recommendation names its reason. Templates your home type rarely has (a pool in an apartment) move to the end of their category — nothing is hidden. A template the home already uses is marked *Already set up* and left out of the recommendations (2.94+; objects created from a template remember it, older ones are recognised by their name or their tasks in any language). The same judgement shows in the Configure dialog's template step: ★ before what fits your home, sorted first, ✓ after what is already set up, and the tasks it will create listed in your language. The profile is worked out locally: house or apartment from your Home Assistant floors, area names (in any of the 25 languages) and a few devices (a lawn mower, a garage door or gate); the climate from your home location and an offline climate map (Köppen-Geiger 1991–2020 plus the coldest and warmest monthly temperatures, Beck et al. 2023, CC BY 4.0). *Settings → Home profile* shows what was detected and why, and lets you set house or apartment yourself. **State, province or region (2.94+):** in the US, Canada, Australia, Austria, Belgium, Italy and the UK some rules differ below the country — New York inspects cars every year, Florida not at all; Flanders every two years, Wallonia every year. The region is looked up offline from your home location (Natural Earth, public domain) and can be changed in *Settings → Home profile*; the templates then use its cycle and leave out a check that does not exist there. Legal notes cover the vehicle inspection in 31 European countries, the US, Canada, Australia and New Zealand, caravans and motorhomes, smoke and CO alarms, heating and chimney sweeping, gas installations, septic tanks, electrical checks, heat pumps, oil tanks, radon, wells and water meters.
- **Seasons that fit your location** (2.93+): template tasks that belong to a season get a real seasonal window or a fixed date instead of a hint in the notes — mowing April–October, the ash pan October–April, winterize the irrigation on 15 October, gutters in April and November, spring start-up of the evaporative cooler. South of the equator the months are mirrored automatically; where there is no winter at all (Miami, Singapore), year-round tasks like mowing keep their plain interval and winter-only ones (closing the pool, winterizing the irrigation or the caravan) are left out. Everything stays editable in the task dialog. Where a duty depends on the country, the task note says so for your country only — the French boiler and chimney-sweeping duties, the SPANC inspection, the Polish and Swedish chimney rules, the German smoke-alarm check (DIN 14676), the UK Gas Safe engineer, the Italian flue-gas check; the German chimney-sweep notice (Feuerstättenbescheid), the heating checks in Belgium, Spain, Czechia, Poland and Russia, the Finnish, Danish, Czech, Italian and US chimney rules, the smoke-alarm rules of France, the Netherlands, Belgium, Japan and Queensland, the pool-barrier rules of France, Australia and New Zealand, gas-hose and gas-installation rules (India, Brazil, China, France, Spain), the periodic vehicle test in ten European countries plus the NSW pink slip and the NZ Warrant of Fitness, the Australian safety-switch, relief-valve, gas-heater, wastewater-plant and flue rules. Where the country's rhythm differs, the task gets it too — the MOT is yearly in the UK, the RCD test monthly in North America. A duty that exists in one country alone is only part of the template there — an electric car in Germany gets the yearly THG quota (discussion #85), everywhere else it does not.
- **Template improvements reach your objects** (2.118+, discussion #85): when a template improves after you made an object from it, the object page says so (*The template "Lawn Care" has 14 changes for this object*) and *Review* lists them, task by task, before and after: a new name, a seasonal window, a corrected note, other warning days, and the tasks the template gained since (the electric car got the GHG quota, the car the cabin air filter). Each task remembers what its template gave it, so a change is only offered where the template changed: what you changed yourself stays yours, and where both changed the change is shown unticked with *You changed this too*. Tasks made before 2.118 are matched against everything the templates ever said, in every language they spoke then. Ticked changes are taken over (your anchor, end date and business-day setting stay), the others are not offered again, and a task you deleted is never offered back. A task moved to another object keeps the review of its own changes there; it does not make that object one of the template, so none of the template's other tasks are offered there (2.126.1). A taken-over change adds an *Updated* entry to the task's history; completions, costs and photos are never touched

  ![The object page says what the template has learned](images/template-updates.png)

  ![Review: task by task, before and after](images/template-updates-review.png)

- **Task names say what to do** (2.118+, discussion #85): the template tasks are named as actions, *Inspect Anode Rod* instead of *Anode Rod Inspection*, *Book Annual Service*, *Mow Lawn*, in every language. Objects made before are offered the new names (see above); a task you renamed keeps your name
- **Legal notes are guidance, not legal advice.** The duties and intervals named in template notes were researched in September 2026 from public sources (standards, authorities, manufacturers). Rules vary by state, département or municipality and change over time — local regulations and the manufacturer's instructions always take precedence. The template gallery says so above the templates.

### Sensor-Based Triggers
- **Threshold**: trigger when a sensor value exceeds or falls below a limit — or equals (`=`) / deviates from (`≠`) a discrete level such as a filter stage or error code (with optional duration)
- **Counter**: trigger when accumulated value reaches a target (absolute or delta mode). In delta mode a reading below the starting value counts as the counter's own reset (a device-side reset, a meter rollover) once the next reading is below it too, or after two minutes without a higher one; a single odd reading such as a momentary 0 changes nothing (2.104+)
- **State change**: trigger after a number of state transitions (e.g., on/off cycles); the entity can also be a plant (`plant.*`, ok/problem). The From and To side each take one state or several (2.127+, #167): *to error or stuck* fires on the first of them, not again when the device moves from one to the other, and recovers when it leaves both. A rule that names only a To side and fires on one change counts the state it finds (2.128+, D#325): made on a sensor that already reads *present*, "changes to *present*" is due at once instead of waiting for the next change, and the editor says so before you save. That holds when the task is created, when the rule is added and when you change what it waits for; a rule with a From side or a count of several changes waits for a change. An optional *for (minutes)* hold (#136) makes a transition count only once the new state has held that long — flappy problem sensors stop firing on second-long night-time flickers, and a flicker never counts as an appliance cycle. 0 (default) counts every change immediately, so sensors that pulse only briefly keep working. The hold window survives restarts and is also offered when adopting problem sensors.

  ![The task editor on a rule that waits for Problem while the sensor reads Problem: the task is triggered as soon as you save](images/state-rule-starts-due.png)
- **Runtime**: trigger after accumulated operating hours (e.g., 500h of compressor runtime) — with an optional per-session cap so a sensor stuck ON (lost connection, restart) cannot book a whole night as runtime (2.71+)
- **Due date** (2.96+): for a sensor that reports *when* the maintenance is due — a timestamp or date such as a purifier's *Filter change due*. The task becomes due N days before that date (0 = on the date itself) and fires on time even though the sensor keeps reporting the same date until then. When the device moves its date forward — usually its own *filter changed* button, which can be the task's completion action — the trigger clears and, with *auto-complete on recovery*, the task records the completion
- **Nothing happens for days** (2.125+, D#275): the task becomes due once an entity has not changed for N days (a door latch that has not reported in a week, irrigation that has not run in 14 days, a rain sensor that stayed dry), or, as a kind of its own, once it has been unavailable that long (a sensor at the edge of its range may drop out for minutes; one gone for a week needs a visit). Unavailable in between is no change; the count starts again with the next change and with a completion, and survives a restart. The task page and the task list show how far it is, *2.3 / 7 days* (2.128+)

  ![A rule that waits until the gate latch has not changed for 7 days](images/task-idle-trigger.png)
- **Template** (2.127+): for a condition that no single reading says (two sensors compared with each other, a calculation, a reading together with the time of year), the rule is a Home Assistant template you write. The task is due while the template is true and stops being due when it turns false, like a threshold while the value is past its limit. The template must give true or false, for example `{{ states('sensor.filter_hours') | float(0) > 500 }}`. A text such as `on`, a number or an error is no answer: the rule then keeps its state, and the task page says why under the template. A new or changed template is tried once when the task is saved, and refused at its field when it gives no true or false. A false does not count while an entity the template read is unavailable or unknown, so a sensor that drops out neither ends the rule nor records the task as done. *Record the task as done* when the template is false again and *Keep the task triggered until it is done* work as for a threshold. What a template rule does not have: a chart (the task page shows the template and its current answer, because there is no entity whose history could be drawn), a hold time (*for minutes*), and a place among the conditions of a compound rule. **The alternative that also gives a history chart** is a template binary sensor (*Settings › Devices & services › Helpers › Template*) with an ordinary on/off rule on it: the helper has a history, shows in the chart and can be one condition of a compound. Only an administrator can write or change a template, also where other people may edit tasks, because a template can read every state in Home Assistant; everyone who may edit tasks can still change the rest of such a task. When an entity is renamed, the text of a template is not rewritten (Home Assistant does not rewrite templates either)
- **Compound**: combine multiple conditions with AND/OR logic (e.g., threshold AND runtime); *auto-complete on recovery* works here too (2.104+)
- Multi-entity support for all trigger types (any/all entity logic)
- **Trigger ∧ interval combinator**: a trigger task can also carry a safety interval — by default whichever is met first makes the task due; with the `all` combinator the task only becomes due once the trigger fired *and* the interval elapsed (the interval acts as a minimum age, e.g. "when the sensor says so, but never more often than every 3 months"); its due date is then the later of the two, the sensor's predicted date when there is one (2.121+, #260)
- **Auto-complete on sensor recovery** (2.12.0+, opt-in per task, #53) — when the trigger clears itself (salt refilled, filter swapped, pressure topped up), the task records a completion automatically: `last performed` and the time-between-services statistics stay real without opening the app. Manual completes are unaffected, and a just-completed task never double-records
- **Keep it until it is done** (2.110+, D#229) — a state that lasts only a moment, like a washer's *finished* before it switches *off*, no longer takes the task with it: *When the state ends → Keep the task triggered until it is done* holds the task, its reminders and its to-do items until someone completes it, or until its *Done when* entity changes. A threshold and a due date hold the same way (2.120+): a waste drawer that reads lower by measurement error, or a frost forecast that turns milder, no longer ends a job that still waits
- **Completes itself** (2.120+, D#250) — while the trigger of a task that records the completion when the sensor recovers is active, the rows of the panel and the card say *Completes itself* instead of offering Complete and Skip: refilling the water tank is what completes it. Its reminders on the phone carry no Complete and Skip buttons either, only Snooze (2.121+). The task's page and menu still complete it by hand, for a sensor that fails
- **Show with the task** (2.109+, #228) — the trigger section can name an attribute of the watched entity whose value says what the trigger is about. While the trigger is active, the value follows the task's name in every list (*Buy medicine · Trulicity: 3 left*), ends its reminder, becomes the item's description in the integration's to-do list, and rides on the notification event as `trigger_detail`. The value is read when it is shown, so it stays current while the task waits; lists read as *a, b*, a number is rounded to two decimals so a reminder reads at a glance (*21.46*; in a reminder with a decimal comma where the notification language writes one, in the panel in your own number format), and with several watched entities each value is named after its entity
- **Entity attribute introspection** — trigger setup shows domain-specific attribute suggestions (e.g., `current_temperature` for climate entities)
- Automatic entity availability tracking with grace periods
- Repair issues for missing or unavailable trigger entities (replace / remove / dismiss)

### Adaptive Scheduling
- Learns from your maintenance history using Exponential Weighted Averaging (EWA)
- Weibull reliability analysis for failure prediction (after 5+ completions)
- On-demand **Re-analyze** (task ⋮ menu of an adaptive task, and the recommendation card, 2.96+) — shows recommended interval, confidence and data-point count as a toast without having to wait for the next coordinator refresh
- Seasonal awareness with hemisphere detection and per-month multipliers; manual 12-month **seasonal factor override editor** available below the seasonal chart (0.1–5.0 per month, empty = learned)
- Environmental correlation with external sensors (temperature, humidity, etc.) — bound via an entity picker in the task dialog for sensor-based tasks
- Sensor degradation rate analysis and threshold prediction — **cycle-aware** (2.66+): consumption/accumulation sensors are sawtooths (ink drifts down, a refill jumps it back up), so the analysis splits the series into service cycles at those jumps, regresses the *current* cycle, and **learns the typical rate from up to 180 days of prior cycles** (median, blended in while the current cycle is still thin). Right after a refill the forecast is carried by the learned rate instead of going silent, the prediction panel shows how many cycles it learned from, consistent cycles raise the confidence, and the chart never draws a projection pointing *away* from the configured threshold (the "ink level rising forever" artifact)
- User feedback loop (needed / not needed / not sure) to improve recommendations

![An adaptive task recommending a longer interval](images/task-recommendation.png)

### Completion Actions (1.3.0+, advanced)
- Per-task **on-complete action** — configure any HA service-call (service + target + data) to run when a task is completed. Failures are logged + swallowed so the completion is always recorded
- **Validate configuration** button in the task dialog checks the wiring before saving — service format and registration, domain match, target entity — without running the action (a test run would already reset the device's counter as if the maintenance was done)
- **Not when the task completes itself** (2.95+) — an action can skip automatic completions (the sensor recovered on its own); counter resets wired by Suggested setups use it
- **Quick complete** (#233, not behind this switch any more) — see *Quick complete* below; its lightning-bolt QR (in the task's QR dialog and in Settings → Print QR codes, 2.95+) records a completion in one tap, no dialog
- **Stale-entity repair flow** — if an action's target entity is renamed or removed, a repair issue offers Replace (pick a new entity) or Remove (drop the action)
- The same lifecycle events (`task_completed / _skipped / _reset`) fire on every completion path, so user-written automations can hook in without having to set `on_complete_action` (see Events below)
- All gated behind a feature toggle (Settings → Advanced Features → Completion actions). Default OFF — a task that already has an action (a counter reset wired by Suggested setups) shows it regardless

### Notifications
- Configurable notification service (any `notify.*` service)
- **"Send test" button** in Settings to verify the notify service without having to wait for a real due event
- Per-user notifications: a task with a responsible user reaches that person's phones, and a task shared with several people while nobody is responsible reaches each of theirs
- Rate limiting per status level (due soon, overdue, triggered)
- Quiet hours support — what falls into the quiet hours is held and arrives as **one summary** at their end (2.86+), a person's own reminders in a summary of their own on that person's phones (2.105+); the manager's bookkeeping (what was sent when, snoozes, the daily counter) survives a restart, so a restart no longer re-announces everything once the sensors come back
- **Other quiet hours on some days** (2.125+, D#277): the days you pick (Saturday and Sunday by default, Friday and Saturday where that is the weekend) have their own quiet hours. Such a day's morning ends and its evening starts at its own times, so Friday night lasts until Saturday 10:00 and Sunday night starts at 23:00

  ![Quiet hours 22:00 to 7:00, on Saturday and Sunday 23:30 to 9:30](images/settings-quiet-weekend.png)
- **Multiple lead-time reminders** (2.17+): an opt-in list (e.g. 14 / 3 / 0 days before due) fires one extra reminder on each matching day
- **Warranty-expiry reminders** (2.17+): opt-in one-time reminder N days before an object's warranty runs out
- **Weekly digest** (2.15+): opt-in Monday-morning summary of what's overdue / due this week
- Notification bundling (group multiple due tasks into one message)
- **Send the next task after a button** (2.127+, *Settings › Notifications*, off by default): a tap on Complete, Skip or Snooze on a reminder brings the reminder of the next most urgent task of the same people at once, so several due tasks can be gone through from the phone one after the other. Quiet hours, the vacation, a snooze and the daily limit still apply
- Daily notification limits — fair and priority-aware (2.85+): the last 10 % of the limit are kept for high-priority tasks and low-priority tasks stop at 20 %; a task turned away yesterday and never served goes first today; a task that already got a message today yields its repeat to tasks still waiting; within one object's refresh high-priority tasks are announced first
- Mobile actionable notifications via Companion App: Complete, Skip, Snooze
- **A reminder leaves the phones once its task no longer needs doing**: completed, skipped or reset anywhere, and since 2.113 (#239) also when its sensor recovers on its own or it is postponed. A task still due by its schedule keeps it. Companion app phones and the persistent notification card are cleared; other services cannot take a message back
- **Your own notification rule** (2.80+, #165) — every notification the integration is about to send also fires the event `maintenance_supporter_notification` (kind, status, object and task with their reference numbers, priority, due data, the notify target, title, message and the payload's `data`), so an automation can route it anywhere — into a notification hub such as Ticker, or straight to Telegram / Pushover with their own fields. Two settings under *Settings → Notifications → Your own notification rule*: **Only fire the event, send nothing myself** hands the whole delivery to your automation (repeat intervals, quiet hours and the daily cap still decide *when* the event fires), and **Extra notification data (template)** — JSON or YAML with Jinja, rendered with the same variables — is merged into every notify call's `data` (your keys win), which is how a Ticker `category`, a Pushover `priority` or a Telegram `parse_mode` rides along without an integration-specific option. The *Send test* button walks the same path, so both can be verified from Settings. Since 2.84 (#178) the event and the template also carry the task's **labels** and **notes**, the object's **area**, the task type and schedule kind, the last completion, the task's status-sensor entity id and the trigger entity — everything an automation needs to route or format on its own; the full field table is in the architecture docs, and *Send test* fills sample values for all of them. Both settings also sit in the integration's *Configure* dialog → *Notification Settings* (2.81+), and event-only needs **no notify service** at all — the event is the delivery (2.81+, #173)

  ![Settings: your own notification rule](images/notification-rule.png)
- **Completion notifications** (2.83+, #173 follow-up) — opt-in household news when a task is completed, with the reason (*completed in the panel*, *via QR scan*, *via NFC tag*, *from the to-do list*, *checked off in a mirrored to-do list*, *by voice*, *from the notification button*, *checked off the shopping list*, *by a service call*, *sensor recovered*) and, when known, who did it. *Automatic completions only* announces just the ones nobody made on the spot — sensor recovery, shopping-list check-off, an automation's service call — which is the mode for "tell me when the house did something by itself"; *All completions* is the shared household log on the phone. Sent to the household service, respects the per-task mute, the scope view, quiet hours and the daily cap, and walks the same notification event as everything else (`kind: completed`, `category: activity`, `reason`). Settings → Notifications → *Completion notifications*
- **Completion news for the people of a shared task** (2.127+, discussion #298): a second setting, *Completion news for the task's people*, sends the same message to the own phones of the people a task belongs to: everyone it is shared with (on a rotation, everyone who takes turns) and its responsible person. *Also the task's other people* leaves out whoever completed it, so the others learn that the bins are out. *Also everyone of the task, and always whoever completed it* tells that person too, also on a task that is not theirs, which gives a confirmation after an NFC scan and lets a task's own text say *Thank {person} for watering me* to all of them. A completion no person made (a sensor, an automation) leaves nobody out, a deactivated account gets nothing, and a phone the household message reaches anyway gets it once. It goes to phones and tablets; a computer with a Companion app gets it only when the person has nothing else (2.129.1+, #330), or as a member of the household's notify group. The rules are those of the household message: the mode above, the per-task mute, the scope view, quiet hours and the daily limit, against which one completion counts once however many phones it reaches. It is one notification event per completion, and with *Only fire the event* your automation remains the whole delivery. No household service is needed for it: like reminders, the message reaches the people's phones without one. Default: the household service only, as before
- **No notifications for this task** (2.81+, #173) — a checkbox in the task dialog (next to the skip lock) mutes one task: no status notifications, repeats, lead-time reminders and no seat in a bundle (it does not count toward the bundle threshold either). The dashboard, its entities and the weekly digest are unaffected; the task header shows a bell-off badge
- **Notification icons** (2.89+, #185) — reminders sent to the Companion app carry an icon that matches the task: cleaning tasks get a broom, inspections a magnifier, replacements the swap arrows, calibrations a tuner, service a wrench, readings a counter, the battery fleet a battery, and summaries, warranty and budget alerts, the quiet-hours catch-up, completions and the Settings test send have their own. Any task can override its icon (*Notification icon* in the task dialog or the options-flow task editor, any `mdi:` name; the dialog previews it and names the default that applies when it is empty). Android renders the icon; iOS ignores it. Your own *Extra notification data* template keeps the last word — a `notification_icon` key there is never overwritten — and the `maintenance_supporter_notification` event carries the resolved icon in `data` so automations can reuse it

![Notification icon in the task dialog](images/task-dialog-notify-icon.png)
- **Triggers notify promptly** (2.81+, #175) — a sensor trigger flipping on or off asks the coordinator for a refresh right away (debounced ten seconds), so the *triggered* reminder and the notification event follow within seconds instead of waiting for the next 5-minute update tick
- **Notification title style** (1.4.0+) — choose what appears as the notification's *title*: per-status text (default), the object name, or the task name. Helps when phones stack notifications and only the title is visible without expanding the stack
- **Title prefix** (2.118+) — free text in front of every notification's title, with every style (*"Rental · Maintenance Overdue!"*), so a phone that hears from more than one Home Assistant tells them apart. Empty by default; the field suggests the home's name
- **Notification language** (2.121+, #251) — the notifications can speak another language than Home Assistant: titles, messages, the action buttons and the test push. Settings → Notifications → *Notification language*, or the options flow; *Home Assistant language* (the default) keeps them as before. The panel keeps each person's own language
- **Own notification texts** (2.121+, #252) — a task can word its notifications itself: *Own notification texts* in the task dialog's Notifications section has a title and a message for due soon, overdue, triggered (tasks with a sensor rule) and completed. *"Bins tonight"* says more than *"Maintenance due soon"*. An empty field keeps the standard text, the placeholders of the standard texts work (`{task}`, `{object}`, `{days}`, `{due}`; `{days_since}` for the days since it was last done, 2.125+, D#282; `{detail}` for what the sensor rule shows with the task, `{reason}` and `{person}` for a completion), and the action buttons stay. Bundles and the quiet-hours summary keep the standard texts; the title prefix still goes in front
- **Due today** (2.125+, #280, D#283): on the due date itself the reminder says *Bins for Kitchen is due today* instead of *due in 0 day(s)*, has a text of its own (*Due today* under own notification texts; without one the task's due-soon text is used) and goes out once on that day whatever the due-soon repeat interval, also with *notify once*. A lead-time reminder of 0 days counts as it, so the due day gets one ping, not two. `{days_since}` (D#282) counts the days since the task was last done: *It's been {days_since} days since you watered the plants*

### Budget Tracking
- Monthly and yearly maintenance budgets
- Cost tracking per task completion
- **Credits** (2.97+, #200) — money that comes back, the old washing machine sold or a refund, is a cost below zero: every cost field (completing a task, editing a history entry, the quick-complete defaults) has a *Cost | Credit* switch, since a phone's number keypad has no minus key; the `complete` action and the API take a negative `cost`. Every total nets it — the task, the object, the area, the budget and its alerts, the area cost sensors — while the average cost per completion leaves it out, as a sale is no job. The history says *Credit: 150 €*, the cost charts draw it as a green bar below a zero line, and an area's cost shares count what was spent
- Budget alerts at configurable thresholds

### Object lifecycle history & service record (2.64+)

![Object lifecycle history](images/object-history.png)

- **Cross-task history on the object page** (#138) — a "History (all tasks)" section on every object's detail page merges the completion/skip/reset entries of *all* its tasks into one chronological log ("everything that has ever been done to my car"), independent of task boundaries. Task names link straight to the task; filter by task and by an inclusive date range
- **Printable service record** — one click produces a printable "vehicle service booklet": object master data (manufacturer, model, serial, installed), every completed maintenance with date, cost, duration and notes, and a cost total — print or save as PDF from the browser, ready to hand over at resale or keep for warranty/insurance
- **A traceable booklet, your choice of detail** (2.79+, #170) — the print button opens a small options panel: **layout** *Chronological* (one stream across all tasks) or *By task* (a header per task with its schedule, the documents linked to it — with page hints — and an optional **QR code** that opens the task in the panel, then its completions indented), and one switch per block that lands on paper: **readings** with their deltas (`Cold water 1209.7 m³ (+13.7)`), **parts used** (`Filter cartridge × 1`), **photos** as thumbnails with file names (up to six per completion, sixty per booklet), the **checklist** tally (`6/6`), notes, cost and duration, who did it, and the **reference numbers**. Choices are remembered per browser

![Service booklet by task: schedule, linked documents, QR code, completions with readings, parts and photos](images/service-record.png)
- **Reference numbers** (2.79+, #170) — every object, task and completion carries a short, stable number: object `#8`, its task `#8.3`, that task's second completion `#8.3-2`. Numbers are handed out once in creation order and **never reused or shifted** (delete task 8.2 and the next one is still 8.4), so a printed booklet, a photo caption or a note can name a job unambiguously. Numbers follow the order of entry, not the calendar: a completion backfilled for an earlier date gets the next number, and a deleted history entry leaves its number as a gap. Archived objects and tasks still answer to their number in the search (marked *Archived*, 2.86+), so a booklet line stays findable after the thing was retired. Deleted numbers stay retired — but when you *want* a tidy sequence again (test objects gone, gaps everywhere), *Settings → General → Compact reference numbers* (2.88+, admin) renumbers every object, task and completion in creation order, 1, 2, 3 …, behind a confirm that reminds you printed booklets keep the old numbers. They show as muted chips on the object page, the task page, the history entries and the objects table (optional column), print on the booklet and the work sheet, and the global search jumps to them: type `8` for the object and its tasks, `8.3` for the task, `8.3-2` for the completion. A JSON backup carries them; a copied object or task starts with a fresh number
- Honest about limits: history keeps up to **500 entries per task**; when any task hits that cap, both the section and the printed record say so, so "complete" is never silently overstated

### Areas (2.95+, #191)

- **Cost sensors per area** (2.96+, #191) — the all-time cost of every area as an entity with long-term statistics, placed in its area (see *Sensors*)
- **Areas page** — a chip next to *All parts* in the *All objects* breadcrumb opens a table of every Home Assistant area that holds objects: objects, tasks, overdue / due soon, this year's cost, all-time cost and the last completion, plus a *No area* row for objects without one. Filter by name and sort by any column (remembered per browser); archived objects follow the *Show archived* toggle like the objects view
- **One area across all its objects** — a row opens the area (so does the area line on an object page, or `?area=<area_id>` as a dashboard link): key figures for the chosen period (completions, total cost, average cost per completion, total time), cost per month (per year when the range spans more than three years), cost per object with its share, and the merged history of every object in the area — a row opens its task, the object name its object. Filter by date range (default: the last 12 months; one chip per calendar year for the annual overview, one for all time), by object and by task name
- **Printable area report** — *Area report (PDF)* prints the filtered period: key figures, cost per object, cost per month and every completion in date order with object, task, cost, duration, notes and who did it — print it or save it as PDF, e.g. as the yearly maintenance overview of a flat or a building
- The list carries only each task's recent history; the area pages fetch the full history of the tasks that have more (the 500-entries-per-task limit applies and is flagged like on the object page)

![All areas](images/areas.png)

![One area: key figures, cost per month and per object, merged history](images/area-detail.png)

![The printable area report](images/area-report.png)

### Places: maintenance away from home

Some things are not at home: a shed in an allotment garden, a holiday home, a
boat in the marina, the parents' house, a rented flat. With *Places* switched
on (*Settings → Advanced Features → Places*) an object gets a **place**, one
of your Home Assistant zones; empty means home, so nothing changes for
objects at home.

- **Remind only while somebody is there** — the object's reminders wait until
  somebody has been in that zone for two minutes (driving past is no stay),
  so a task at the allotment stops nagging at home and speaks up when it can
  be done (a lead-time reminder goes out only if somebody is there on its
  day). Vacation mode is about being away from home: it does not silence a
  place while somebody is there
- **A message on arrival** — whoever arrives at the place gets one message
  with what is due there (overdue, triggered, due soon), after a two-minute
  stay (a drive past the zone edge is no visit) and at most once per visit.
  It goes to that person's own phones only, never to the household service,
  and quiet hours skip it (the place's reminders follow when they end). A
  tap opens the object. Muted and snoozed tasks are left out. For an object
  that reminds only while somebody is there, this message is the visit's
  reminder: the held reminders do not go out to the household as well
- **On the object page and in the dashboard** — the object shows its place;
  the dashboard gets a *Place* filter (all places, home, or one place)
- **In the calendar** — the object's calendar events carry the place as their
  location, so phone calendars show where the job is

![An object at the allotment garden, on its page](images/object-place.png)

![The place in the object dialog, with Remind only while somebody is there](images/object-dialog-place.png)

![The dashboard filtered to one place](images/dashboard-place-filter.png)

How well it works depends on your phones: the Home Assistant Companion app
reports which zones a person is in (all of them since app and core 2026.6,
passive zones included). Give a place a radius of at least 100 m; Android
watches up to 100 zones, iOS fewer. A shed on your own property is too close
for GPS, so keep using an area there. A zone that no longer exists counts as
home, and the object page says so. Nothing here stores positions: the
integration only compares the zones a person is in.

Recipes for your own reactions (a card that shows only on site, a speaker
announcement, the shopping list at the store) are in
[EXAMPLES.md](EXAMPLES.md#maintenance-away-from-home).

### Data Management
- **Move several tasks at once** (2.90+, #188) — in the task list's selection mode the bar's ⋯ menu offers *Move to another object…*: one target prompt, then every selected task moves with its history, readings and trigger state (tasks already in the target are skipped)
- **Change several tasks at once** (2.97+, discussion #199) — the same ⋯ menu offers *Assign…* (one person, several people each of them, or several in turns), *Labels…* (add some, remove others; the rest stay), *Edit…* (warning days, priority, reminders — only the ticked settings change), *Pause…* (until a date or until resumed) and *Resume*. However many tasks of an object change, it is written and reloaded once, and *Undo* in the toast puts back exactly what was replaced. In *All objects*, *Area…* moves the selected objects to another Home Assistant area

![Three tasks selected and the bulk Edit… dialog: warning days and priority ticked](images/bulk-edit.png)

- **Select mode in *All objects*** (2.89+, #188) — a *Select* button on the objects view (cards and table alike) turns every object into a checkbox; *Select all*, then *Delete* removes the chosen objects with all their tasks behind one confirm that states the count, or *Archive* parks them in one go (undoable from the toast). Operators without write access do not see it. *Duplicate* in the object menu clones an object with every task as a fresh, un-started copy named "… (copy)"

![Select mode in All objects](images/gifs/objects-bulk-select.gif)
- JSON, YAML, and CSV export and import (via WebSocket API and Settings panel) — JSON/CSV round-trip the full object asset record (incl. warranty, manual URL, notes, and attached-document metadata + web-links); a dedicated one-row-per-object CSV export is available from the objects table (#67)
- QR code generation for mobile quick-actions (print, download SVG)
- Complete maintenance history with cost, duration, and feedback tracking
- Integration diagnostics with PII redaction

### Search (2.78+)
- **One search for everything, one tap away** — the magnifier in the panel's tab bar (wide screens) or header (phones, object and task pages) opens it; `/` opens it from anywhere in the panel. Results come **grouped**: Objects · Tasks · Spare parts · Documents · In documents · History notes, best hit first.
- **Forgiving on purpose** — every word of the query has to match *somewhere*, in any order (`spülm filt` finds the dishwasher's filter task); a word matches by exact / prefix / substring or **one typo** (`reinigne`); case, diacritics and `ue/oe/ae/ss` spellings do not matter (`kuhlschrank`, `spuel`). Separators are ignored, so `e24` finds `E-24` and `wm14t5` finds `WM-14-T5`.
- **Covers what you remember** — objects by name, manufacturer, model, serial number and notes; tasks by name, labels, notes and object; spare parts by name and part number; documents by title, file name and tags — **and by their contents**: the search reads the text layer of uploaded PDFs and text files and answers with the **page and a snippet** ("Fehlercode E24 … page 12"); opening the hit lands in the PDF on that page. **History notes** across every task are searched too — a note hit opens the task's history with the filter pre-filled.
- **What the content search can and cannot see** — born-digital PDFs (manufacturer manuals, invoices) and scans that already carry an OCR text layer (Paperless-ngx, scanner apps) are indexed. There is **no OCR** in Home Assistant: photos and scan-only PDFs stay invisible to the content search (their titles and tags are still found). The **Document storage** card shows how much of the library is indexed and how many files have no text layer. Extraction runs in the background after an upload; the existing library is indexed a couple of minutes after Home Assistant starts, one file at a time, so a Pi stays responsive.
- **Long document lists get a filter** — an object's or task's documents section shows a filter box from eight documents up, with the same forgiving matching.

![Global search: a manual found by its contents, with page and snippet](images/search.png)

### Documents & manuals (2.11.0+)
- **Attach files to any object** — PDFs, manuals, photos, receipts, spare-part lists. Stored **backup-safe under `/config`** (so they ride along in every Home Assistant backup) and **content-addressed with reference counting**, so uploading the same file to several objects keeps a single shared copy — a hint tells you when an upload deduped and cost no extra space. The full-text search's extracted text (2.78+) sits next to the files under `maintenance_supporter/docs/text/` — same backup scope, removed with the file
- **Categories + tags** — file each document as *Manual / Warranty / Invoice / Spare parts / Photo / Other* (localized) plus optional free tags, driving filtering and the storage-by-category breakdown
- **Open in place** — click a document to open it: images pop into an in-app lightbox, PDFs and other files open inline in a new tab; image documents show a thumbnail in the list. Where a page cannot open a tab (Home Assistant's iOS and macOS apps, a browser that blocks every popup), a bar at the foot of the screen offers the document as a link, which the apps open in the browser. Separate download button, and inline **edit** of title/category
- **Fast capture** — multi-file upload, drag & drop onto the object, and **camera capture** on mobile; optional **web-links** (zero storage, not part of the backup) for manuals that live online, or in an app such as Obsidian or OneNote (#207). Each file can be up to **100 MB** (was 25 MB); a larger one is refused before it is sent, with a message naming the file (#209). A large file costs Home Assistant little memory: an upload is written to disk in pieces, and an opened document is streamed from disk, so a PDF viewer loads the pages it shows
- **Storage overview** — a collapsible **Document storage** card on the panel overview shows the real backup footprint, the space saved by dedup, and a per-object breakdown; click any object row to jump straight to it, or **search every document** across all objects from the card. Backed by a `sensor.maintenance_supporter_document_storage` (`device_class: data_size`) with per-object and per-category attributes so you can automate on storage growth
- **Description and order** (2.84+, #164) — every document takes a free-text **description** (shown under its title, searched by the document search), and the list can be ordered **newest / oldest / by title / by category**, remembered per browser. *By title* sorts naturally — "Construct 2" before "Construct 10", "#1, #2, #3" — so numbering your documents gives the sequence you typed. The description also shows under the title in the task's document list and prints next to the task's linked documents in the service booklet, behind the *Document descriptions* print switch (2.85+)
- **Documents at the task** — link an object's documents to a specific task so the right manual sits on the task-detail page where the work happens; each task row shows a **paperclip badge** with its document count, and the link **survives a backup/restore** (task ids are remapped like the spare-part links). For a PDF you can set a **jump-to page** so opening it lands on the relevant section (`#page=N`)
- **Lifecycle & hygiene** — deleting a document frees its bytes only when the *last* reference goes; archiving an object keeps its documents (inert); a boot-time **storage-hygiene repair issue** flags orphaned or dangling blobs after a crash or partial restore and cleans them up in one click
- **Portable backup** — three exports that together carry everything: the **objects** (JSON or YAML, with history and document metadata), the **settings** (a second file: groups, saved views, vacation, notification and budget settings, feature switches) and the **documents archive** (a ZIP with the files themselves). CSV carries objects and tasks only; *Export history (CSV)* (2.121+) writes the history as a table, one row per entry (object, task, local time, type, reference number, who, cost, parts cost, duration, reading, feedback, notes), for the selected objects and an optional date range. Exports can be **limited to selected objects** to migrate a single asset — see [Moving to another Home Assistant](#moving-to-another-home-assistant-296)

![Documents & parts below the task list, with a per-task paperclip badge](images/task-documents.png)

![Import / Export: object selection, JSON/YAML/CSV and the documents archive](images/export-options.png)

### Moving to another Home Assistant (2.96+)
Export all three files on the old instance (*Settings → Import / Export*): **Export JSON** (with history), **Export settings (JSON)** and **Download documents ZIP**. On the new instance, import the two JSON files (either order) and then **Restore documents ZIP**.

- **Everything travels** — objects, tasks with every setting, history (costs, notes, readings, used parts, completion photos), spare parts with their stock, the documents with their task and part links, reference numbers, the battery fleet with its replacement history, and the settings. A test moves a seeded instance to a fresh one on every change and compares every stored value.
- **Check first** (2.127+) — the *Check first* button beside *Import* sends the pasted text through the importer without writing anything and shows the same lists an import shows: how many objects it would create, which it would leave out and why, what it would drop inside an object and whose assignments it would remove. An import creates object after object and cannot be taken back as a whole, so try it before the first import on a new instance. The text stays in the field.
- **Only new objects are added** — an import never changes an object that is there. An object whose name exists already is left out and named below the import box with the reason, as is an entry the importer could not read; the pasted text stays, so it can be corrected and sent again. To add tasks to an existing object, use its page, or give the object another name in the file. What the other objects of the file say about an object that is left out still holds for the one that is there (2.126.1): a child keeps it as its parent, a task keeps its parts from that object's shelf (matched by the part's name) and a replacement the object it replaced, so sending the text again completes an import that stopped half way. A link that finds nothing is listed with the object that lost it.
- **People are matched by name** — Home Assistant user ids exist only on the instance that created them, so the exports name the people they point at, and the import maps assignments, rotations, "completed by" and a saved view's person onto the users of the new instance **with the same name**. Create those users before importing. Anyone the import cannot match (no user, or two with that name) is listed after the import; their task assignments are removed, as for a deleted user.
- **Devices are matched by what the integration calls them** — an object's device link and a task adopted from a suggested setup point at Home Assistant device ids, which every installation mints anew; the export names the devices by their integration identifiers and connections (an ESPHome device has only its MAC address), and the import links the objects to the same appliances on the new instance once their integrations are set up there (set them up before importing). Discovery then recognises the adopted duties instead of offering the appliance again.
- **Groups and vacation exemptions follow their tasks** — they point at tasks by id and the import creates new ids; they are re-pointed by object and task name, whichever file comes first. Importing a backup *next to* the objects it came from leaves them pointing at the originals.
- **What stays behind** — the panel's operator list and the per-member avatar colours (keyed by this instance's user ids), the shopping list entity and the default to-do lists, the to-do mirror's item links (re-linked on the next sync). A completion action runs as the admin who imported it.

**The documents archive is readable** — one folder per object; completion photos sit in their task's folder named by the day the task was done, every other file in a folder for its category (*Manuals*, *Invoices*, *Photos* …), and `Links.txt` lists the web links:

```
Family Car/Manuals/owners-manual.pdf
Family Car/Links.txt
Utility Meters/Water meter reading/2026-09-12 hot-water.jpg
manifest.json   ← what the restore reads; keep it next to the folders
```

Archives from before 2.96 (files stored as `blobs/<hash>`) still restore. An
object takes at most 100 documents, completion photos aside; a restore that
would go beyond leaves the rest out and says how many (2.127+).

### Frontend
- **Sidebar panel** with dashboard overview, object details, task history, analytics, and in-panel **settings editor**
- **Required completion details** (2.44+) — a task can demand a note, cost, duration, photo or the person who did it before it counts as done; enforced on every completion surface, not just in the dialog
- **Lovelace card** for dashboard integration — with the responsible user per row (2.43+), so a household reads a rotation straight off the dashboard
- **Calendar** integration with status-emoji events
- **Binary sensor** entities for automation triggers
- **Clickable entity IDs**: entity IDs in trigger sections, compound conditions, and environmental correlations open HA's "More Info" dialog on click
- **Serial number** field on objects — displayed in panel, Device Registry, and export/import
- **Warranty tracking** (#67): per-object `warranty_expiry` date with a colour-coded status chip (valid until / expiring within 60 days / expired) in the object detail and objects table
- **Objects table view** (#67): toggle the *All Objects* view between cards and a sortable table; columns are configurable (Settings → Objects table columns) from known object fields; mobile falls back to cards; export all objects as CSV
- **Task sorting**: seven sort modes — due date, object name, task type, task name, area, assigned user, or group (persisted)
- **All Objects view**: clickable KPI card shows all objects including empty ones
- Real-time updates via WebSocket subscription (no polling)
- User filter to show only your assigned tasks
- **Custom sidebar panel title** (2.8.0+) — rename the panel in *Settings → General → Sidebar panel title* (or the Configure dialog → *General Settings*) (blank = default "Maintenance"); avoids clashing with HA's built-in Maintenance dashboard
- **Reload banner for a stale frontend** (2.41+) — the panel compares the version esbuild stamped into its JS bundle with the installed integration version (via the `maintenance_supporter/version` WebSocket command) and, when the browser or its service worker is still serving an old cached bundle, shows a banner with a one-click **Reload**. No amount of Home Assistant restarts fixes a cached bundle, so the panel says so instead of looking broken
- **Restart banner after an update** — HACS installs a new version right away, but Home Assistant runs the old code until it restarts, and an action can fail in between. The integration notes the version it started with; while the files on disk are newer, the panel says *Maintenance Supporter was updated to X. Restart Home Assistant to finish the update.* (and offers no reload, which would not help), and a dialog whose action fails this way says to restart instead of *Unknown error*. The banner goes away by itself when Home Assistant is back
- **Follows your HA profile formats** (2.73+) — every date, time and number in the panel, the cards and the dialogs renders per *Profile → Date format / Time format / Number format*, exactly like HA's own entity cards (DD/MM/YYYY vs. YYYY-MM-DD, 12/24-hour, `1.234,56` vs. `1,234.56`), and switches live when the profile changes; every date/time input is HA's own picker, not the browser's (#163)
- Localized UI in **all 25 languages across all three surfaces** (since 1.4.2; 22 since 2.42, Slovak since 2.125, Traditional Chinese since 2.126, Slovenian since 2.128): English, German, Spanish, French, Italian, Dutch, Portuguese, Brazilian Portuguese, Russian, Ukrainian, Polish, Czech, Slovak, Slovenian, Swedish, Simplified Chinese, Traditional Chinese, Danish, Finnish, Norwegian Bokmål, Japanese, Hindi, Hungarian, Korean, Turkish — covers panel UI, HA config-flow + Repairs UI, and phone notification messages

### WebSocket API
- 120 commands for full CRUD operations on objects, tasks, triggers, groups, spare parts (create / update / delete / restock / use / purchase), vacation mode, completion actions, quick-complete, and document management (list / upload-link / update / delete / discard an unattached photo / storage summary / search)
- Global settings update and test notification via WS
- Real-time subscription for live updates
- User assignment and listing
- Statistics, budget status, and interval analysis
- See [Architecture](ARCHITECTURE.md) for the complete command reference


## Supported Functions

### Platforms

- **Sensor** — one entity per maintenance task. State is an enum: `ok`, `due_soon`, `overdue`, `triggered`, `archived`, `paused`
- **Binary Sensor** — one entity per maintenance task (`device_class: problem`). ON when overdue or triggered, ideal for HA automations
- **Button** — one-press complete/skip/reset per task (`button.<object>_<task>_complete` / `_skip` / `_reset`)
- **Calendar** — one global entity showing upcoming maintenance events for all tasks
- **To-do** — one global list entity `todo.maintenance` (2.17+) mirroring every active task; checking an item off completes the task, including via the To-do card and Assist/voice
- **Summary sensors** — six global count entities on the *Maintenance Supporter* hub device (`sensor.maintenance_supporter_overdue` / `_due_soon` / `_triggered` / `_needs_attention` / `_ok` / `_total_tasks`), fed by the same aggregator as the panel KPI chips. Their entity ids are pinned language-independently; only the friendly name is localized
- **Document storage sensor** (2.11.0+) — one global **diagnostic** entity (since 2.92) `sensor.maintenance_supporter_document_storage` (`device_class: data_size`) reporting the physical footprint of attached documents, with `dedup_savings_bytes`, `document_count`, and per-object / per-category breakdowns as attributes
- **Part stock sensors** (2.23+) — one per spare part on the object's device (`sensor.<object>_<part>_stock`): state is the tracked on-hand count (`unavailable` for catalog-only parts), attributes carry the reorder threshold, storage location and `is_low`, and for dated stock `next_expiry` with `next_expiry_quantity` (2.126+, D#292). Plus one global `sensor.maintenance_supporter_parts_to_reorder` counting parts at/below their threshold across all objects
- **Next-due timestamp sensor** (2.19+) — one per task (`device_class: timestamp`), **disabled by default**; enable it for relative-time displays ("in 2 days") on tile/entities cards and plain timestamp automations. Honours the task's time-of-day when that feature is on
- **Days-until-due countdown sensor** (2.41+) — one per task, **disabled by default**; its state is the plain number of days until the task is due (negative once overdue) for gauge/progress-bar cards, which cannot read the status sensor's `days_until_due` attribute. See the [gauge recipe](EXAMPLES.md#gauge--progress-bar-countdown)
- **Maintenance cost per area** (2.96+, #191) — for every Home Assistant area that holds objects (archived ones included, like the budget): `sensor.<area>_maintenance_cost`, everything booked so far as a monetary `total` in your currency, so the recorder keeps long-term statistics — a *statistics graph* card with period *year* shows what the room cost per year. `sensor.<area>_maintenance_cost_this_year` (disabled by default) counts the current calendar year and resets on 1 January. Both are placed in their area when created (a later move sticks), so they appear on the area's dashboard; values follow the budget's rules (a completion's booked spending, spare parts included when they count when used), and they read *unavailable* while Home Assistant starts, until every object has been read
- **Battery-fleet count sensor** (2.38+) — one global entity `sensor.maintenance_supporter_batteries_to_replace` on the hub device, counting the batteries that are low across the whole fleet. It is the ordinary threshold source behind the single *Replace low batteries* task; the grouped shopping needs and the forecast ride along as attributes. It counts on Battery Notes events and every 30 seconds, and at once when the fleet loads (a restart, a move) or the low and recovered percentages change

### Sensor Attributes

Each sensor entity exposes attributes grouped by function. Only stable values are exposed as entity attributes (to avoid excessive recorder writes); fast-changing trigger values are served via the WebSocket `subscribe` endpoint instead (see below).

- **Core**: `maintenance_type`, `schedule_type`, `interval_days`, `interval_unit`, `interval_anchor`, `due_date`, `warning_days`, `last_performed`, `next_due`, `next_event_titles` (2.92+, #189 — calendar-entity schedules only: the titles of the events behind `next_due`, e.g. `["Residual waste", "Paper"]`; absent otherwise), `days_until_due`, `parent_object`, `times_performed`, `total_cost`, `average_duration`, `notes`, `documentation_url`, `priority` (#134 — route automations on it: `state_attr(..., 'priority') == 'high'`; tasks without an explicit value read `normal`), `labels` (2.127+, D#316: the task's labels as a list, empty without any, so a template can pick tasks by one: `selectattr('attributes.labels', 'contains', 'vacuum')`), `responsible_user_id` and `responsible_user` (#210: the Home Assistant user id and the person entity of whoever is responsible, on a rotation whose turn it is; `null` while nobody is), `shared_with` (the person entities under *Shared with*), `assigned_user_ids` and `assigned_persons` (#232: who the task is meant for, the responsible person, else everyone it is shared with; the people its reminders reach and whose *My Tasks* list it)
- **Trigger** (only when a trigger is configured): `trigger_type`, `trigger_active`, plus type-specific fields (e.g. `trigger_above` / `trigger_below` / `trigger_for_minutes`, `trigger_target_value`, …). A template rule (2.127+) has `trigger_problem`: why the template gives no answer right now, empty while it does. The template text itself is not an attribute
- **Adaptive** (only when adaptive scheduling is enabled): `suggested_interval`, `interval_confidence`, `adaptive_scheduling_enabled`, `seasonal_factor`, `seasonal_reason`
- **Weibull** (after 5+ completions): `weibull_beta`, `weibull_eta`, `weibull_r_squared`, `weibull_beta_interpretation`, `confidence_interval_low`, `confidence_interval_high`

> **Live values via the WebSocket `subscribe` endpoint (not recorded as sensor attributes):** `trigger_current_value`, `trigger_entity_state` (per-entity availability), `degradation_rate`, `environmental_factor`, and other fast-changing trigger/prediction values. The panel and Lovelace card read these from the live subscription.

### Events

All lifecycle events also render as readable, localized entries in HA's
activity timeline (logbook) — *"Change Oil (Family Car) was completed —
95 €, 45 min"* — attached to the task's sensor entity (2.19+).

- `maintenance_supporter_notification` (2.80+, #165) — fired for **every notification the integration sends** (status changes and repeats, lead-time reminders, bundles, the weekly digest, warranty reminders, budget alerts, the arrival message at a place, the Settings test). Payload: `kind` (`status` · `lead_time` · `bundle` · `digest` · `warranty` · `budget` · `completed` · `quiet_end` · `place_arrival` · `test`), `category` (e.g. `activity` for completion news), `status` (`due_soon` / `overdue` / `triggered` where it applies), `entry_id`, `task_id`, `task_name`, `object_name`, `object_ref`, `task_ref`, `priority`, `days_until_due`, `next_due`, `responsible_user_id`, `url` (deep link), `tasks` (bundle members, the tasks due at a place), `place` / `place_name` (the zone of an arrival message), `target` (the notify service/entity), `title`, `message`, `data` (the notify payload's data incl. the extra-data template). With the setting *Only fire the event* this event **is** the delivery — see [Configuration → Notification Settings](CONFIGURATION.md#notification-settings)
- `maintenance_supporter_trigger_activated` — fired when a sensor trigger condition becomes true
- `maintenance_supporter_trigger_deactivated` — fired when a sensor trigger condition clears
- `maintenance_supporter_task_completed` — fired on every completion path (panel, complete-QR, quick-complete, mobile action). Payload: `entry_id`, `task_id`, `task_name`, `object_name`, `entity_id` (the task's status sensor, 2.75+ — also what makes the entry show up under that sensor in the HA logbook), `completed_at` (ISO timestamp of the history entry — for a backdated completion this is the chosen past moment, not the moment the event fired; #133), `backfill` (bool — `true` when the completion was recorded for a moment OLDER than the task's latest completion; such pure backfills do not run `on_complete_action`), `source` (the surface that completed it: `panel`, `qr`, `nfc`, `button`, `todo`, `todo_mirror`, `voice`, `notification_action`, `shopping_list`, `service`, `auto_recovery`, `auto_entity`), plus optional `notes`, `cost`, `duration`, `feedback`, `completed_by`, `reading_value` / `reading_values` (the recorded meter value(s), 2.75+), and `result` (2.129+: `passed` or `failed` where the completion said so, else `null`)
- `maintenance_supporter_task_skipped` — fired when a task is skipped. Payload includes the optional `reason`
- `maintenance_supporter_task_reset` — fired when a task's `last_performed` is reset to a specific date. Payload includes that `date` (2.96+; also as `reset_date`, which older versions sent alone)
- All three carry the same identification envelope (`entry_id`, `task_id`, `task_name`, `object_name`, `entity_id`)
- `maintenance_supporter_export_completed` — fired when the `export_data` service has written its file. Payload: `format`, `file_path`
- `maintenance_supporter_part_expiring` / `_part_expired` (2.126+, D#292) — a dated batch of a part's stock reaches its date within 14 days / is past it and was taken off the stock. Once per batch each, from the morning pass. Data: `entry_id`, `object_id`, `object_name`, `part_id`, `part_name`, `unit`, `quantity`, `expires`, `stock`.
- `maintenance_supporter_part_stock_low` / `_part_stock_out` / `_part_restocked` (2.23+) — spare-part stock **crossings**. Edge-triggered: one event per transition (a further decrease while already low never re-fires), so automations can reorder / notify without debouncing. A use never fires `_part_restocked`, also where used ones of a reusable part that nobody had counted raise what is owned. Payload: `entry_id`, `object_id`, `object_name`, `part_id`, `part_name`, `stock`, `reorder_threshold`

### Automation triggers & conditions (HA 2026.7+)

On Home Assistant 2026.7+ the integration contributes **purpose-specific
building blocks** to the new intent-based automation editor — no entity
naming or event names to know, localized in all 25 languages:

- **Triggers**: *A maintenance task became overdue*, *…became due soon*,
  *A sensor trigger activated*, *A maintenance task returned to OK* — each
  targetable at the whole home, an area, an object (device), or a single task,
  with the standard *for* duration and behavior options
- **Conditions**: *A maintenance task is overdue / is due soon /
  is triggered / needs attention* (the last covers overdue **or** triggered)

In YAML the same blocks read naturally:

```yaml
triggers:
  - trigger: maintenance_supporter.task_became_overdue
    target:
      entity_id: sensor.family_car_oil_change
```

On older cores these building blocks simply don't appear; the events and
binary sensors above keep working unchanged.

### Services

Full task CRUD from automations, scripts and voice (2.19+): `add_object`,
`add_task`, `update_task`, `delete_task`, and `list_tasks` (returns a
response — ids, the task's sensor `entity_id`, status, next due, last
completion, the live trigger reading with target and unit and who is
responsible per task, filterable by object, status and person) join the long-standing `complete` / `skip` / `reset` /
`export_data`. A call made by a person (the service call carries their user)
follows the panel's rules: creating, editing and deleting need write access
(admins, or operators when delegation is on) and `export_data` is admin-only;
`complete` / `skip` / `reset` / `list_tasks` stay open to everyone, and
automations are not affected. Household attribution (#128): `complete` takes an optional
`completed_by` **person entity** (defaulting to the calling user), and
`update_task` can assign or clear the responsible user — see
[Examples](EXAMPLES.md#attribute-and-assign-chores-from-automations-128).
The services take `schedule_type` `time_based`, `one_time` (with a
`due_date`) or `manual`, and the calendar kinds through the nested
`schedule`; switching a task to `manual` or `one_time` drops its interval.
A sensor-triggered task needs a trigger, which the services cannot set —
create those in the panel (2.96+ refuses `sensor_based` instead of quietly
building a plain task). `list_tasks` filters by `ok`, `due_soon`, `overdue`,
`triggered` or `paused`, and its `person` (a person entity, #210) returns the tasks meant for
that person: their own, and the ones shared with them that nobody is responsible for.
`complete` takes `consume_parts: true` (2.121+) to book the task's linked parts
for a completion backfilled with `completed_at`; a current completion books
them anyway. `export_data` writes the history as a table with
`format: history_csv` (2.121+, to `maintenance_history.csv`).
`complete` takes `result: passed` or `failed` (2.129+) for a test or an
inspection: the history shows it, and a failed result makes the task's
follow-up task due and pauses the tasks set to wait for it (*Passed or
failed* under [Task Management](#task-management)).
`complete` also accepts `via_tag_scan: true` (2.67+) so an automation that
reacts to a physical scan can complete a tag-gated task — see
[Examples](EXAMPLES.md#complete-a-tag-gated-task-from-an-automation-267) —
and, for a reading task with several named readings, `reading_values`
keyed by reading name (2.75+; see [Examples](EXAMPLES.md)). Completion
photos need an upload and are therefore a panel/card affair, not a service
parameter.

The spare-part actions are services too (2.105+, #218), addressed by the part's
stock sensor: `part_restock` (`delta`, negative for a correction, or `absolute`),
`part_use` (2.108+, #226: `quantity`, one when left out; used outside a task,
booked like a completion's parts and valued nowhere), `part_purchase` (2.113+, #238:
`quantity`, `unit_price` or `cost`, `date`, `notes`; booked as the completion of the
part's buy task; the total `cost` with one part only), `part_ready_again`
(`quantity`, all waiting ones when left out) and `part_dispose` (`quantity`, one
when left out) for the used ones of a reusable part. They need
write access like the panel's buttons, accept several parts at once, book
nothing unless every entity is a part's stock sensor, and return the new counts
when asked for a response.
What the panel's buttons do beyond completing is there for automations too
(2.127+). Each action runs the same code as its button, so a refusal, a
history entry and an event are the same on both ways:

| Action | Takes | Who may call it |
|---|---|---|
| `snooze_task` | the task's sensor (one or several) | everyone |
| `postpone_task` | the task's sensor, `until` (a day, not in the past) | everyone |
| `pause_task` / `resume_task` | the task's sensor, for a pause optionally `until` | write access |
| `pause_object` / `resume_object` | the object (`entry_id`), for a pause optionally `until` | write access |
| `update_object` | the object and the fields to change (name, area, manufacturer, model, serial number, the two dates, documentation URL, notes); an empty value clears a field | write access |
| `delete_object` | the object | write access |
| `set_vacation` | any of `enabled`, `start`, `end`, `buffer_days` | admins |
| `part_order` / `part_order_cancel` | the part's stock sensor; an order optionally `quantity`, `expected_date`, `note` | write access |
| `list_objects` | nothing; returns each object's `entry_id`, name, area, whether paused or archived, and how many of its tasks are due soon, overdue or triggered | everyone |
| `list_parts` | optionally `entry_id` and `low_only`; returns each part's stock sensor, stock, unit, reorder level, whether low and an open order | everyone |

"Write access" is the panel's rule: admins, or operators when delegation is
on. The rule holds for a call a person makes; an automation runs without a
user and is not held to it. An action over several tasks or parts checks all
of them first and does nothing when one is not ours. `update_object` leaves
the link to a Home Assistant device and the object's to-do lists to the
panel, and `delete_object` asks nothing: the object goes with its tasks,
parts, documents and history. See
[Examples](EXAMPLES.md#pause-for-the-season-order-a-part-switch-the-vacation-on-2127).

For the full WebSocket API (120 commands), see [Architecture — WebSocket API](ARCHITECTURE.md#websocket-api).

### Voice & Assist (2.26+)

15 Assist intents let you **query, complete and manage tasks by voice**:

- **`MaintenanceSupporterListTasks`** — *"What maintenance is due?"* Speaks the
  actionable tasks (overdue / due soon / triggered), most urgent first, e.g.
  *"2 maintenance tasks need attention: Change Oil on Family Car (5 days
  overdue), Clean Filter on Pool Pump (due today)."*
  Since 2.44 it also takes a **scope**: *"what do I need to do?"* answers
  with the tasks assigned to whoever is speaking (following the current
  rotation duty), and *"what needs doing in here?"* with the tasks of the
  room the voice satellite stands in. If the speaker or the room cannot be
  determined, Assist says so instead of reciting the whole house.
  Since 2.96 it also answers *"what is overdue?"*, *"what is due this
  week?"* (today, tomorrow, this week, this month — a window lists every task
  due within it, not only the ones already in their warning days) and
  *"what is due in the kitchen?"* (any Home Assistant area, by name or alias).
- **`MaintenanceSupporterCompleteTask`** — *"I did the oil change on the
  car"*, *"the water filter is done"*, *"erledige den Ölwechsel"* — matches
  the spoken name (the object name counts too), records a **real completion**
  (history, rotation, part consumption, on-complete actions), and honours the
  completion window.
- **`MaintenanceSupporterTaskInstructions`** (2.28+) — *"How do I do the pump
  service?"* — answers **strictly from what is stored on the task**: notes,
  checklist steps, linked documents with their page hint (*"Pump manual, page
  12"*), the required spare parts with storage location and live stock, and
  whether a documentation link is on file. **Grounded by design**: when a task
  has none of these, the intent says so and asks whether you want general,
  non-verified advice instead — an LLM relays that question rather than
  inventing steps and presenting them as your stored procedure.
- **`MaintenanceSupporterTaskDue`** (2.28+) — *"When is the oil change due?"*
- **`MaintenanceSupporterSnoozeTask`** (2.28+) — *"Snooze the oil change"* —
  puts the task's reminders off for the configured snooze duration, and the
  reminder comes back when it ends (the schedule is untouched).
- **`MaintenanceSupporterPartStock`** (2.28+) — *"How many water filters do we
  have left?"* — answers with the live stock, the storage location, and a
  warning when the part is at or below its reorder threshold.
- **`MaintenanceSupporterPostponeTask`** (2.44+) — *"Postpone the oil change by
  a week."* — defers **this occurrence only**; the recurring cadence, the
  history and the completion count are untouched. Give days or an explicit
  date. On a task that is already overdue the days are counted from today, so
  *"by three days"* cannot land on a date that is still in the past. Without a
  duration it asks for one rather than guessing, and a date in the past is
  refused.
- **`MaintenanceSupporterSkipTask`** (2.44+) — *"Skip the lawn mowing this
  time."* — moves to the next cycle **without** recording work, and the answer
  names the new due date rather than merely acknowledging the command.

Since 2.96, for the rest of the household routine:

- **`MaintenanceSupporterRecordReading`** — *"The water meter reads
  1234.5"*, *"der Stromzähler steht auf 12345,6"* — completes a reading task
  with that value, like the panel's reading dialog (decimal comma or point,
  as the language writes it). A task with several named readings is left to
  the panel, and says so.
- **`MaintenanceSupporterAddNote`** — *"Add a note to the boiler saying the
  pressure was low"* — appends a dated line to the task's notes; what is
  already there is kept.
- **`MaintenanceSupporterWhoseTurn`** — *"Whose turn is it to mow the
  lawn?"* — names the person (by their Home Assistant person name) on duty,
  following the rotation. A task shared without a rotation has nobody on duty:
  the answer says so and names the people it is shared with.
- **`MaintenanceSupporterShoppingList`** — *"What do we need to buy?"* — the
  spare parts at or below their reorder threshold, with what is left.
- **`MaintenanceSupporterBoughtPart`** — *"I bought four water filters"* —
  adds them to the stock (what is on order, else the part's usual restock
  amount, when no number is said) and records the purchase like *Bought…*: as the completion of the open
  buy reminder, or of a new one when none is open (2.114+).
- **`MaintenanceSupporterLowBatteries`** — *"Which batteries are low?"* — the
  devices the battery fleet reports low, and the battery types to buy.
- **`MaintenanceSupporterUndo`** — *"Undo that"* — takes back **your own last
  voice action** of the past ten minutes: a completion (history, cycle,
  rotation and the parts it used), a reading, a skip, a postponement, a
  snooze, a note or bought parts. Speech recognition mishears, and a voice
  satellite has no history editor. It refuses when the task changed in the
  meantime (somebody completed it in the panel), and it cannot take back what
  already left the house: fired events, sent notifications, an on-complete
  action; a sensor trigger's progress keeps counting from where it is. When
  Assist knows who is asking (the Assist dialog in the app), a Complete you
  just tapped in the panel or on a card counts too: the toast's *Undo* and
  this sentence share one record per person. A voice satellite without a
  user keeps a record of its own.

**How names are understood.** Say the task the way you would say it: with
articles (*"den Wasserfilter"*, *"l'huile"*), with the object joined by *on /
an / am / de / su / bij* (*"the oil change on the car"*), in the plural
(*"the water filters"*), without the accents your speech engine drops. When
several tasks fit, the answer lists them and names the phrase that picks one
(*"… say which one, for example 'Water Filter on Garage'"*); a satellite
assigned to an area prefers the task in its own room. Refusals (a task that
needs a photo, a tag scan, an archived task) are spoken in your language,
dates as dates (*"October 3"*, *"3. Oktober"*), and numbers with the right
form (*"one hour"*, Russian *"3 дня"*).

**Your media and timer commands stay Home Assistant's.** Custom sentences
beat Home Assistant's own whenever both match, so a sentence of a common verb
and a free-text name would take *"skip this song"* or *"Radio stummschalten"*
for itself — before 2.96 ours did. Sentences whose verb Home Assistant also
uses carry a maintenance word now (*task, maintenance, reminders, this
time*): *"skip the lawn mowing this time"*, *"snooze the reminders for the
water filter"*. A test runs every built-in sentence of the core against the
shipped files.

**LLM-based Assist pipelines** (OpenAI, Claude, Gemini, local LLMs) pick all
intents up **automatically as tools** in any language — nothing to configure.

The **classic sentence-matching agent** reads sentences from one place only:
`config/custom_sentences/<lang>/`. Turn on **Settings → General → *Install
Assist sentences*** and the integration copies its shipped files
(`custom_components/maintenance_supporter/assist_sentences/{en,de,fr,es,it,nl}/`) there and
reloads the conversation agent — no restart, no manual copying. Turning the
setting off removes them again. A Swiss German pipeline reads its own
directory (`de-CH/`); since 2.96 it gets a copy of the German file in Swiss
spelling. Upgrades rewrite the installed files, so new sentences arrive
without touching the setting.

A file you have edited yourself is **never** overwritten or deleted: every file
the integration writes carries a checksum of its own content, and one that no
longer matches is left alone. If you would rather do it by hand, copy the
shipped file into `config/custom_sentences/<lang>/` yourself and leave the
setting off.

**What the assistant SAYS is translated everywhere; what it UNDERSTANDS is a
shorter list.** The spoken responses exist in every language the panel does.
Sentence patterns do not, and deliberately so: they are grammar rather than
text — a placeholder cannot carry the case ending, particle or article a
language demands of the task name inserted into it — so they ship only where
the phrasings have been checked against a live agent, phrase by phrase.

Today the classic agent understands **English, German, French, Spanish,
Italian and Dutch**. In any other language it matches nothing at all — not
"answers in English", but no match to answer.

**LLM-based Assist pipelines are unaffected in all 25 languages**: they pick
the intents up as tools and both ask and answer in your language, with no
sentence files involved.

> **Before 2.44** the sentence files lived outside `custom_components/` and the
> HACS release archive did not contain them, so the file the documentation
> pointed at did not exist in a HACS install and the classic agent matched none
> of these intents. They now ship inside the integration.


## Data Updates

The integration uses a hybrid push/poll update model:

- **Coordinator refresh** — every 5 minutes, recomputes time-based status (due soon, overdue), runs adaptive predictions (Weibull, seasonal), checks budget thresholds, and detects missing entities
- **Trigger sensors** — update immediately when monitored entities change state, via Home Assistant `state_changed` event listeners. No polling delay for sensor-based triggers
- **Frontend** — receives real-time updates via WebSocket subscription (`maintenance_supporter/subscribe`). No browser polling
- **IoT class**: `calculated` — all data is computed locally from HA state and configuration, trigger updates are event-driven
