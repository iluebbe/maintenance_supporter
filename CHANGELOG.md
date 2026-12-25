# Changelog

All notable changes to Maintenance Supporter are documented in this file.

## [Unreleased]

## [2.129.1] - 2026-12-25

### 🐛 Fixed

- **The news that a task is done could vanish from a phone, or come twice** (#330, thanks agusluques).
  - The completion takes the old reminder off the phones, and the news went out beside it under the same tag. When
    the removal arrived last, it took the news with it. A phone that gets the news is now left out of the removal:
    the news replaces the reminder there.
  - With a notify *entity* as the household service (`notify.phone`), or a group of them, the same phone also got
    the copy for its person through its `notify.mobile_app_…` service. The two count as one phone now.
  - The copies for the task's people went to their computers with a Companion app too. They go to phones and
    tablets now, as the setting says, and to a computer only when the person has nothing else. To have it on a
    computer as well, add that computer to the household's notify group. Reminders still go to every device.

### 🔒 Security

- **pypdf 7.2.0 or newer.** In older versions a crafted PDF can use a lot of memory while its text is read
  (GHSA-vxwm-8m4v-3m2w), and the integration reads the text of every PDF you upload to an object. Home Assistant
  keeps an installed pypdf as long as the integration accepts it, so the minimum is raised: the update and a restart
  bring the new one.

## [2.129.0] - 2026-12-22

### ✨ New

- **Passed or failed** (discussion #321, thanks DVDet). A test or an inspection is done either way, but
  the two outcomes are not the same. A task can now ask: tick *Ask whether it passed or failed* under
  *Completing it*, and the complete dialog starts with *Did it pass?*. The history shows the answer
  beside the entry, and so do the object's and the area's history, the trace, the printed records, the
  history CSV and the `task_completed` event (`result`).
  A failed result can make **another task of the object due at once** and **pause tasks until that
  task is done**. A smoke alarm that fails its test: *Replace the alarm* is due today, and the test and
  *Vacuum the vents* wait, with *until “Replace the alarm” is done* on them (after two failed tests, until both
  follow-up tasks are done). Completing or skipping the
  replacement starts them again with a fresh cycle. A pause you set by hand is left alone, and Undo
  takes all of it back. The failed test counts as done, so one device does not remind twice.
  Where nobody can be asked (Quick complete, a notification's button, an NFC tag, a to-do list, voice)
  the completion is recorded without a result and nothing follows. Automations pass `result` to the
  `complete` action. The rule lives in the task dialog; a duplicated or replaced object and an imported
  backup keep it pointed at their own tasks.
- **Suggested setups know 8 more integrations** (298 integrations, 642 verified signatures) and more about
  14 they knew.
  - *New:* VW Group EU Data Act (`cupra_eu_data_act`: service and oil change on the dates the car reports,
    tire rotation), Jaguar Land Rover InControl (service distance, tire rotation), Bosch/Buderus Home Comfort
    (a water softener's salt), ETA Heating (the ash box), Vaillant eBUS (heating water, the compressor's
    inspection), Miele@LAN (salt, rinse aid, a hood's filters, a coffee machine's descaling), Anycubic Cloud
    (`anycubic_ha_integration`: rails and rods by print hours) and Venta airwashers (rinsing the water tray
    every two weeks, the deep clean, the hygiene disc, the HEPA filter).
  - *Home Assistant's own integrations:* the grease and charcoal filter of Miele hoods (from 2027.1), the second
    filter of a VeSync humidifier as a task of its own, the salt of a Viessmann softener and the water quality
    sensor of a Hot Spring spa. Electrolux and Bambu Lab exist twice under one name, in Home Assistant and in
    HACS: the fridge filters of the core Electrolux integration are suggested too, and a printer in the core
    Bambu Lab integration (from 2027.1), which has no hour counter, gets *Lubricate Rails and Rods* after
    500 hours of printing counted here. Nothing changes for the HACS ones.
  - *From HACS:* the parts of Roomba Prime robots with Roomba+, the washboard of a Dreame station, the brushes
    and the filter of Neakasa's robot vacuum, limescale and filter of Candy dishwashers, the desiccant of a
    Philips pet feeder and the ventilation filter in Bosch HomeCom Easy.
  - *Completing also resets the counter* on Xiaomi Vacuum (filter, brushes, mop) and Dreo (filter), and for the
    new parts of Roomba+, Dreame and Candy. Tasks adopted before are offered it in the dialog.

- **Everything by keyboard.** The rows of the task lists, *Today*, the object and area lists and the cards, the tiles
  above the list, the breadcrumbs, the history's filters, the steps of a phased task and the calendar's entries could only
  be clicked. *Tab* reaches them now, with a ring around the one that has the focus, and *Enter* or *Space* opens it.

### 🐛 Fixed

- **States in words in the task editor's hint, too.** Under a state rule the editor said "The task becomes
  due after 1 change(s) to “on”. Current state: on." in stored states, right below the line that says in
  Home Assistant's words that the rule starts due. Both lines use those words now (*Problem*, *OK*), and so
  does the current state under a runtime rule. A rule on an attribute names the attribute's value.
- **Suggested setups: Moonraker on a translated system** (#328). Since Moonraker 1.16 its sensors have translated
  names, so on a Spanish, French or Dutch system *Replace Nozzle* was no longer suggested for a printer set up
  on that version. It is found by its key now. Tasks that were already set up kept working.
- **A task that waits for a follow-up always starts again.** (New with the result question, so only testers saw
  it.) Resetting the follow-up task, correcting its date or pausing and resuming it could leave the waiting tasks
  paused for years; a follow-up that failed itself let them go too early; a failure entered later ignored a
  replacement made in between; and one that also waits for its sensor kept the others waiting while it was not due.
  Archived or switched off, the follow-up lets them go as well, and *Undo* of the archiving gives them their wait back.
- **A task brought forward keeps its plan.** With a schedule *from the planned date* or on fixed days, a task done
  long before its date because a failed test (or you) moved it up lost the next occurrence: an alarm planned for
  2032 and replaced in 2026 was due again in 2042. It is due in 2032 now. Done shortly before its date, it still
  covers that date, and the preview in the task dialog says the same dates.
- **"Changes from OK" with a hold time** counts a fault that changes its name in between. A dock that went from *OK*
  to one error and on to another never became due, however long it was in trouble.
- **Editing a sensor rule keeps what belongs to it.** Saving a task with a sensor rule and a schedule in the task
  dialog dropped the schedule's weekdays, season and end. Adding, removing or reordering conditions lost the
  progress of a counter or a runtime rule, or gave it to another condition. And a rule moved to another sensor no
  longer stays due because the old sensor was.
- **A state rule on an attribute reads the attribute.** It compared the entity's state, so "`hvac_action` becomes
  `heating`" never came. An attribute that is left out for a while, as a thermostat does while it is off, is no change.
- **A sensor rule in *Configure*.** Editing a rule on a text attribute (`hvac_action`) turned it into a rule on the
  entity's state, which never came true. A safety interval typed for a task with fixed weekdays was dropped without a
  word, and the repair *Remove sensor trigger* took a fixed date, a season and the end of a series with it.
- **A schedule removed beside a sensor rule** in the task dialog is gone after saving; it came back.
- **A runtime rule on an attribute** counts while the attribute reads `false` or `0`, and a counter switched to another
  attribute of its sensor starts from that one's value.
- **A state rule starts due** also after its sensor was replaced in a repair and in a duplicated object, when the
  sensor already reads the state.
- **A template rule that ended by the clock** (`now()`) between two looks is recorded as done, where the task is set to.
- **Voice: a question completes nothing.** "Ist der Ölwechsel am Auto schon erledigt?" and "Mark the oil change on the
  car as not done" completed the task. "Descale on the washer" no longer completes the dishwasher's, and "minus 18 degrees" is
  recorded as -18, not as 18.
- **To-do lists.** Two tasks of one object ticked at the same time are both done; the second one could come back. A row
  on a list that was unavailable is taken off once the list is back, and a row ticked while Home Assistant restarted
  counts.
- **Adaptive intervals.** Where heat had shortened the interval, a hot day suggested a longer one: the influence of the
  surroundings had the wrong sign. It also stays within your shortest and longest interval now, does not outrun a
  forecast of the sensor, and is no longer worked out for an attribute, which has no statistics. Days are counted as the
  calendar does, so a weekly task done in the evening and then in the morning took seven days, not six.
- **The calendar** draws the coming dates of an interval with a season, an end or the planned date from the schedule. It
  went on through the winter and past the end. "Last day of the month" is written out instead of "Day -1".
- **Batteries.** A replacement date corrected to an earlier day is no longer learned as a second, very short battery life,
  and the settings text says when a learned value takes over.
- **Spare parts:** an order placed after the buy reminder was done gets its *Receive* reminder while the stock is
  low. A renamed part renames its open reminder. Taking back "it arrived" by voice brings back the same reminder. By
  voice, the shopping list leaves out what is on order, and "I bought the filters" without a number books the amount
  that was ordered.
- **The next reminder after a tap** goes to the person whose day it is when a task rotates by weekday, not to everybody
  in the rotation.
- **The task dialog.** Escape while typing a date gives up the date, not the whole dialog. A task made *From a
  template* keeps the template's fixed date, season and note. A slow save no longer closes the dialog opened
  after it, and its refusal is said in a message. The same goes for the quick actions, the order question, a group and a
  part: *Delete* in an object's quick actions could delete the object opened meanwhile. A refused save scrolls to its reason. Data of a completion
  action that is not a JSON object is refused instead of dropped. *By device* finds a device linked meanwhile. The
  states a runtime rule counts can hold a comma. "Triggered as soon as you save" stands only where it is so.
- **History and readings.** Correcting a cost of 12.05 in the history could make it 127; an emptied amount of a part
  kept the old one without a word. Named readings are read the way numbers are shown ("12.400,2" in German;
  it was stored as 12.4), and a text that is no number is refused.
- **Reset and Pause** no longer go ahead with a half-typed date (which meant today, or no end).
- **The complete dialog says when nothing follows "Failed"**, because the follow-up task cannot become due, and a task
  a failed result made due is no longer marked *Postponed*.
- **Sensor charts.** The dashed projection crosses the limit on the right day, and the battery list draws its own again.
  A rule on an attribute is drawn from the values the task noted, not from the entity's state. A range without
  data says so and keeps its buttons. A switch with thousands of changes is no longer a flat line. Between two limits
  the list's arrow points at the nearer one.
- **Notes.** A link into an app always belongs to the note on screen; it could open the one shown before. In one-line notes
  a date or an ordinal at the start stays ("15. Dezember"), and printed addresses keep their underscores.
- **Lists.** Grouped by area, *No area* stands at the end, not in the middle of the alphabet. While selecting, a click on the object's name ticks the row. Bulk actions count and change only what the list
  shows.
- **Finding the way.** The printed code of a task that was moved opens it where it is now. Back to a deleted task shows
  its object. What was opened while the panel reloads stays open. After an
  update of Home Assistant in a hidden tab the panel notices that it is out of date.
- **Settings.** A switch, a checklist step or a budget the server refused goes back. *Notify anyway* in the vacation preview
  can be taken back. *Check first* does not answer for a text changed since.
- **Buttons** nobody could use are gone: *New task* without an object, *Add first task* and *Edit seasonal factors* for
  people who may only read.
- **The budget, vacation, groups and battery cards** follow changes made elsewhere within a minute, and try again when Home
  Assistant was still starting; both needed a reload of the page. A card or panel that was left stops loading in the
  background.
- **The task card** shows a manual linked after the page was opened, and the calendar card's editor names a user written
  in YAML. A dashboard section with an area and a list of objects uses both.
- **The work sheet of a task with a cycle** prints the checklist and the parts of the step that is due.
- **Photos in the history** load after the page was open for more than five minutes; they opened "401: Unauthorized".
- **In *Configure*,** saving a task keeps a person whose account is switched off, *Last performed* can be emptied, and
  the text of *Edit phases* keeps a step whose name has a colon.
- **Uninstalling** removes the voice sentences from the config folder and the repair about the missing main entry.
- **A work sheet opened through a link** (the iOS and macOS apps) says that the manual's pages are printed from the PDF.
- **The card** takes one person in `filter_users` without a list.
- **The diagnostics download** leaves out what groups are described as and whose tasks a saved view shows.
- "Skipped before vacation" is translated, a warranty ends *today* or *in 1 day*, and *1 battery* is singular.

### 📚 Documentation

- The security page says as whom a completion action runs, that template rules are for administrators, and that a print
  link works for whoever has it, for five minutes.

## [2.128.0] - 2026-12-20

### ✨ New

- **Slovenian** (#327, thanks borut-s) as the 25th language. The panel and the cards, the config flow, the
  notifications and the calendar are translated by a native speaker. The logbook, the voice responses, the
  region names and the template catalog were added on top and follow that wording; corrections are
  welcome. Slovenian counts in four forms (*1 opravilo, 2 opravili, 3 opravila, 5 opravil*); the texts
  have the first and the last of them so far.
- **Markdown in every note** (discussion #320, thanks pkolbus). The notes of a task and an object have
  been Markdown since 2.67. Now the note of a completion in the task history and the notes of a spare
  part are too: bold, lists, links and links into apps. Where there is only one line (the object's and
  the area's history, the trace, the activity log, a spoken answer) the words stand without the marks,
  the points of a list with commas between them. On printed pages the lines and lists stay, and a link
  shows its address.
- **The whole row opens the task.** In the task list and on the object's page only the name and the due
  date could be clicked; a click anywhere else in the row did nothing. While you select several tasks, a
  click on the row ticks it.
- **What was just created can be opened.** After a new task or object a message names it, with *Open*. It
  could be anywhere in a filtered or sorted list.
- **A hint when more parts are used than the stock holds.** Completing a task and booking a part as used
  say "Only 4 pcs in stock" below the amount. It is still saved: the stock may simply not be booked in yet.
- **The task docked beside a list** closes with *Escape* (unless a dialog, a menu or the search is in front
  of it, or you are typing). Deleting it keeps the list where it was instead of going to the object's page.
  At the end of the page the docked task stays in view beside the groups and the document storage, and the
  button for a new task lies over the list instead of over the docked task.
- **A part on order: its reminder says *Receive …* and records the order itself** (#323, thanks pkolbus).
  While a part is on order its buy reminder reads *Receive …* instead of *Buy …*: in the task list, in the
  calendar, on its entities and on the to-do lists it is mirrored to. Cancelling the order turns it back.
  A name you gave the reminder yourself stays. And the order no longer needs the parts shelf: the reminder's
  row has a truck button in front of *Complete* and *Skip*, the task's page and the quick actions of a card
  have *Ordered…* and *Cancel order*. *Ordered…* asks how many and when they arrive, in the form the shelf
  uses. The row's button asks before it takes an order back.
- **A state rule on a state that is already there is due at once** (discussion #325, thanks floli). A rule
  "changes to *present*" on a sensor that already reads *present* waited for the next change, so the task
  stayed OK while the timeline beside it showed the state. A rule that names only a To-state and fires on one
  change now counts the state it finds: when the task is created, when the rule is added, and when you change
  what it waits for. With a hold time the state has to last that long first. The task editor says so before
  you save. A rule with a From-state, or one that counts several changes, waits for a change as before, and
  so does a rule you only save again.
- **Two more tasks for the bathroom template** (discussion #85, thanks jose1711): *Clean Under Freestanding
  Bathtub* (yearly) and *Replace Shower Curtain* (every six months). A bathroom made from the template before
  is offered both under *Template updates*.

### 🐛 Fixed

- **States in words.** A sensor rule's row and the history showed stored states ("off → on"). They now use
  Home Assistant's words for the entity, such as "OK → Problem" for a problem sensor.
- The task editor said "By hand: Complete, a tag or voice" for a task its sensor rule completes. It now
  names the rule's choice. The first group of the editor is called *Task* instead of *More details*, which
  stood there three times.
- The quick actions of a card on a phone: *Reset* ran past the edge of the sheet beside *Complete* and
  *Skip* where the three words are long (German, Safari). The row wraps now.
- A buy reminder's due date no longer stands under *Interval*. The task page, the quick actions and the
  worksheet say *Interval* only for a schedule that repeats after a span, and *Schedule* for the others.
- An idle rule shows how far it is ("2.3 / 7 days"), on the task page and in the task list.
- The cost field in the history entry's dialog was squeezed to nothing on a phone.
- **The sensor chart of a task whose statistics have a gap.** A sensor without statistics in the last weeks
  (one that was away for a while, or whose statistics ended) draws the recorder's last days at 30 and 90
  days. The chart then switched *1 year* off although the year held statistics. After a change of range and
  back, a year of statistics stood under "No long-term statistics" and ended where the statistics end
  instead of today. The longer ranges now stay open when older statistics exist, and the note and today's
  point follow the range that is drawn.

### 💅 Looks

- Every checkbox and every *Cancel* beside a form is Home Assistant's now. Half of them were the
  browser's.
- Long names end in an ellipsis: the chips of a task row and the titles of the bottom sheets were cut off
  in the middle of a letter. On very small phones the chips have a line of their own.
- A long task type has room in its column, no separator dot stands alone in a task's head on a phone, and
  the rows under *Settings › Member avatars* line up.

### 🔧 Developer notes

- **Every list of languages follows one list.** `tests/test_language_coverage.py` searches the Python and
  TypeScript sources, the data files, the folders and the documents for every table, list and folder that
  names languages, and for a comment that lists them. Each one names all of them, or it is a recorded choice (`DECIDED`: who writes a decimal
  comma, which languages have sentence patterns) that leaves no language undecided. Before, a table was
  held to the languages by a test of its own: the region names hung on a second list written by hand,
  and the date formats, the shop links, the filler words of the voice matching and
  `scripts/add_locale_key.py` on none, so a new language could have gone green without them.
  `CONTRIBUTING.md` has a section *Adding a language*, the pull request form no longer asks for
  "All 18 languages", and CI also fails on a built file that was never committed.

## [2.127.0] - 2026-12-16

### ⚠️ The classic look is gone

The new look and task editor has been the default since 2.116.0. This release removes the classic look
and its switch (*New look and task editor* under *Settings › Advanced features* and in the
integration's *Configure* dialog). Every install now shows what was called the new look. Tasks, history,
settings and backups are untouched: only the interface changes.

For a household that still had the classic look on, this is what is different after the update:

- **The task dialog** is a list of rule rows (task, schedule, sensor rule, completion, people,
  notifications, to-do lists) with the picked row's fields beside it, and a new task starts on a start
  screen (from scratch, from a template, as a copy). The form with every section below the other is gone.
- **The overview** is Home Assistant's list page: search, *Filters*, *Group by* and *Sort by* in a toolbar
  above the table, the filters in a pane beside it, and the button for a new object or task at the
  bottom right.
- **Menus, dialogs, dropdowns, switches, folding sections and messages** are Home Assistant's own. A
  dialog's title stands in its header, a dialog is a bottom sheet on a phone, and "Task completed" with
  *Undo* comes as Home Assistant's message at the foot of the screen.
- **Every task page has the *Trace* tab.** The classic look recorded no trace, so on such an install the
  trace of a task starts with this update. The history is complete as before.
- A template card opens the template's tasks to tick before anything is created.

Nothing has to be done before or after the update. A browser tab that was open during the update shows
the new look after a reload.

### ✨ New

- **An import can be checked first.** *Settings › Import* has a second button, *Check first*. It sends the
  pasted CSV or backup through the importer with nothing written and shows what an import would do: how
  many objects it would create, which it would leave out and why (a name that is taken, an entry without
  a name), what it would drop or change inside an object (a rule on an entity that is not here, a date
  that is none, a part link whose part is missing, documents over the limit) and whose task assignments
  it would remove. The text stays in the field, to be corrected or imported. An import creates object
  after object and cannot be taken back as a whole, so until now the list of what did not arrive came
  when it was too late.
- **Reports, the service booklet, worksheets and QR sheets print from the iOS and macOS apps.** The apps
  give a page no window of its own, so the print buttons could only say that a new tab is needed. The
  generated page now goes to Home Assistant for five minutes and the panel shows a link to it, which the
  app opens in the system browser. The link works for the person who made the page, for those five
  minutes. In a browser nothing changes.
- **A rule can be a template.** A sensor rule compares one reading with a limit. For everything else (two
  sensors compared with each other, a calculation, a reading together with the time of year) the rule's
  type can now be *Template*: you write a Home Assistant template, and the task is due while it is true,
  like a threshold while the value is past its limit. The template must give true or false, for example
  `{{ states('sensor.filter_hours') | float(0) > 500 }}`. A text like `on`, a number or an error is no
  answer: the rule then keeps its state, and the task page says why under the template. A new or changed
  template is tried once when the task is saved and refused at its field when it gives no true or false.
  A sensor the template reads that drops out never ends the rule and never records the task as done.
  The choices of a threshold apply: record the task as done when the template is false again, or keep
  the task until it is done. The task page shows the template and its current answer where other rules
  show a chart; for a history chart, a template binary sensor (a helper) with an ordinary on/off rule
  remains the way. Because a template can read every state in Home Assistant, only an administrator can
  write or change one, also where other people may edit tasks; they can still edit everything else about
  such a task. A template cannot be a condition of a compound rule. The type is in the task dialog, the
  *Configure* dialog and the `task/create` and `task/update` commands, and it goes through export and
  import.
- **A state-change rule takes several From and To states (#167).** Each side of the rule took one state
  or none. Now each takes up to eight, and any one of them counts: *from Off or Standby to Running*,
  or *to Error or Stuck* on a robot with a dozen fault states. When only one side is filled in, a
  change between two of its states does not count: the rule fires when the robot goes into its first
  fault, stays quiet while it moves from one named fault to the next, and recovers when it has left
  all of them. The same holds the other way round for several From states, where the rule clears once
  the entity is back in any of them. A hold time (*for minutes*) keeps running through a change
  between two To states. In the task dialog the two fields are Home Assistant's state picker with
  several choices, or a typed list where no entity is picked (Enter adds a state, Backspace in the
  empty field takes the last one away); the *Configure* dialog, the `task/create` and `task/update`
  commands, compound conditions and an import take a list too. One state is stored as before, so
  existing rules, exports and backups are unchanged, and a rule with one state per side behaves
  exactly as it did.
- **A task card for one person (#310).** The task card has a new filter, *People*: tick the people whose
  tasks it shows, or *Whoever is looking at the card*, and one card on a shared dashboard shows everybody
  their own tasks. A task counts for its responsible person, on a rotation for whoever's turn it is, and
  with nobody responsible for everyone it is shared with. In YAML: `filter_users`, with `current_user` for
  the person looking.
- **The odometer at a service: a value on any kind of task (D#313).** A task that is not a *Reading* can
  record a value when it is completed. *Completing it → Record a value on completion* in the task dialog
  takes a unit for one value (km, h) or several named readings; the completion dialog then asks for them,
  and the history shows each value with its unit and the difference to the one before. The value stays
  optional. Before, only the options dialog and the `complete` action could set this up on such a task.
- **A sensor task on a to-do list has a date while it is due (#296).** A task that only follows a sensor
  has no due date, so on a CalDAV or other dated to-do list its item stood below every dated one. While
  its rule is active the item now carries the day the rule became active, and a list sorted by date shows
  it with the overdue items. The integration's own to-do list does the same.
- **Task labels in templates (D#316).** The task sensor has a `labels` attribute: the task's labels as a
  list, empty without any. A template picks tasks by label with
  `selectattr('attributes.labels', 'contains', 'vacuum')`.
- **The next task after a button.** With several tasks due, the phone shows a stack of reminders. With
  *Send the next task after a button* (*Settings › Notifications*, off by default), a tap on Complete, Skip
  or Snooze on a reminder brings the reminder of the next most urgent task right away instead of at its own
  interval, so the list can be gone through from the phone. The next task is one of the same people;
  overdue and triggered tasks come before the ones due soon. It is the task's ordinary reminder, so quiet
  hours, the vacation, a snooze and the daily limit hold for it, and a tap on an outdated reminder starts
  nothing.
- **Thirteen more actions for automations.** What the panel's buttons do beyond completing can now be
  called from an automation or a script: `snooze_task` and `postpone_task`; `pause_task`, `resume_task`,
  `pause_object` and `resume_object` (a pause may carry the day it ends); `update_object` and
  `delete_object`; `set_vacation`; `part_order` and `part_order_cancel`; and `list_objects` and
  `list_parts`, which return what the other actions take as an address. A task is named by its sensor,
  a part by its stock sensor, an object by the object picker. Each action runs the code its button
  runs, so the same things are refused with the same words. A person who calls one is held to the
  panel's rule for it (snoozing and postponing are open to everyone, the vacation needs an admin, the
  rest needs write access); an automation is not. See
  [Features](docs/FEATURES.md#services) and
  [Examples](docs/EXAMPLES.md#pause-for-the-season-order-a-part-switch-the-vacation-on-2127).
- **The people of a shared task can hear that it is done (discussion #298).** Completion notifications
  went to the household service only, so on a task shared between several people the others never
  learned that somebody had done it. *Settings › Notifications* has a new choice below *Completion
  notifications*, *Completion news for the task's people*. *Also the task's other people* sends the
  message to the own phones of everyone the task is shared with (on a rotation, everyone who takes
  turns) and of its responsible person, and leaves out whoever completed it. *Also everyone of the
  task, and always whoever completed it* tells that person too, also on a task that is not theirs: a
  confirmation after an NFC scan, or a task's own text such as *Thank {person} for watering me* for
  all of them. A completion that no person made (a sensor, an automation) leaves nobody out. A
  deactivated account gets nothing, and a phone the household message reaches anyway gets it once.
  Everything else is as for the household
  message: the mode (off, automatic completions only, all), a task's *No notifications*, the view the
  notifications are limited to, quiet hours and the daily limit, against which a completion counts
  once however many phones it reaches. The notification event fires once per completion, and with
  *Only fire the event* nothing is sent to the people either. No household service is needed: like
  reminders, the message reaches the people's phones without one. The default is the household
  service only, as before. The choice is also in the *Configure* dialog; the setting is
  `notify_completed_people` (`household`, `others`, `everyone`, 2.127+), see
  [Configuration](docs/CONFIGURATION.md).

### ✨ Changed

- **Complete and Skip in a task row are buttons for everybody.** Where nobody had chosen a style, the
  rows showed two plain icons. The icons are gone from the list: the rows have buttons with their word,
  and round ones without text in a phone's list. *Settings › General › Task row actions* keeps these
  two choices (the word on phones too, or not); a household that had picked the icons gets the default.
  A task card has the labelled button and its own choice in the card editor: the plain icon, and with it
  the open circle to tick off of the *Simple list for a shared tablet*, stays there. The banner that
  announced the buttons once is gone as well.
- **A new task proposes the object you are looking at.** *New task* from the overview proposed the first
  object of the list, also with a task of another object open beside it.
- **Postpone and Snooze read as two things.** One moves the due date, the other mutes the reminders. In
  German the menu had *Verschieben…* twice (the date, and to another object); it is *Termin
  verschieben…* now. In Ukrainian, Russian, Czech, Spanish, Portuguese and Chinese both had the same
  word somewhere, in French *Snooze* read like *Pause*. Snooze now says *remind later* there, in the
  panel, on the phone's button and in the settings; in Hungarian, Italian and Brazilian Portuguese the
  phone's button has the panel's word.
- **Questions say what happens, and to what.** Deleting an object names it, *Reset* asks whether the
  rhythm should start again from that date (it asked whether the task should be marked as done), the
  button in the *Replace* dialog has no dots any more, and one of something has its own form ("Search 1
  task", "1 task resumed").
- **The document search no longer holds Home Assistant up on a large library.** Looking the words of a
  search up in everything the documents contain ran inside Home Assistant's main loop. Measured with a
  search of three words on a desktop processor: 4 ms with 5,000 indexed words, 40 ms with 50,000 and
  230 ms with 200,000, and a small board is several times slower; the search runs while a person types.
  It now runs beside the loop.
- **A one-time task can have a sensor rule from the task dialog.** Adding a sensor rule to a task with a
  date took the date's place. The date now stays: the task is due on that day, or when the rule says
  so. Both are rows of the editor, and the list of rules says "replaces" only where something is
  replaced. So far only the `add_task` and `update_task` actions and an import could make such a task.

### 🐛 Fixed

- **A task on a date from a sensor was due after 30 days.** A new task starts with an interval of 30
  days, and a *Date* rule (an inspection date, an expiry date from an entity) kept it as its safety
  interval: an inspection due next March was due in a month. Such a rule starts without an interval
  now. One can still be set, and a task that has one keeps it.
- **Italian: *gli pneumatici*.** The tire templates had the wrong article (#319, thanks @icovada).
- **A part's unit in the forms.** The shelf said *Stk.* in German, the forms beside it *pcs*. All of them
  say the word of the profile's language; what is stored is unchanged.
- **The safety interval's line** in the list of rules began with "Or", also as the first line. It says
  *At the latest every 30 days*.
- **A date typed wrong was dropped without a word.** Typed into a date field, "31.02." or "next week"
  stayed in the field in red, but *Save* stored the date that stood there before. Saving now stops at the
  field: in the task dialog, the object dialog, Reset and Postpone, the vacation card, the forms of a
  spare part, the completion dialog and the history export in the settings.
- **Escape in a typed date** could store the half-typed date after all, or leave the field marked wrong
  with nothing to correct.
- **An upload is what its first bytes say, not what the browser says.** A file was stored under the type
  the upload named. A page of HTML or an SVG sent as `image/png` was therefore a "photo", which matters
  where only photos are allowed (a completion photo from a person without write permission). A picture
  or a PDF is now recognised by its content; a file that names such a type without being one is stored
  as a plain download, and is refused where a photo is required. Documents were never shown as web pages
  from Home Assistant's address, so this closes a gap in the rule, not a way in.
- **A crafted PDF could exhaust memory while its text was read.** A page's content was unpacked in full
  before the limit on its text applied. A page is now read up to 4 MB of content and a document up to
  32 MB; what lies beyond is not searched, and the reading of a page ends as soon as it has given more
  text than is kept. Real manuals stay far below both (a 2.5 MB exploded drawing is read as before).
- **Restoring a document archive could put more documents on an object than it may hold.** The ZIP
  restore now applies the limit of 100 documents per object the JSON import applies, and says how many it
  left out. Completion photos do not count, as everywhere else.
- **An imported history entry could say it used more than it holds.** Two part links of one entry that
  reach the same part (the part named once with its object and once without) become one link. The
  entry's parts cost stayed the sum over both and went into every total that counts parts when they are
  used. It is counted again from the links that are kept.
- **Suggested setups on Daikin Onecta 6 and Electrolux Custom (#317).** Daikin Onecta 6 gave its room
  climate a new key, so the filter-cleaning proposal was no longer made for an air conditioner set up on
  that version; both spellings are known now. The Electrolux integration from HACS moved to the domain
  `electrolux_custom` with 4.0: it has a catalog entry of its own (filter life of air purifiers, the
  fridge's water and air filter, the air conditioner's HEPA filter), and the entry for `electrolux` stays
  for older versions. Hubitat was checked again against its 0.13.0: nothing changed for its locks. The
  catalog holds 290 integrations / 607 signatures.
- **The battery fleet forgot what it had learned when its task was deleted.** The log of past swaps, from
  which a battery's lifetime is learned, and the cells each battery holds were kept on the fleet's task.
  Deleting the task deleted them, and the task the fleet made next started from the table values. Both
  are now set aside when the task goes and handed to the next one.
- **A refused change to an object could leave it half renamed.** A new name together with a to-do list
  that is not one of Home Assistant's lists was refused, but the entity ids had already been moved to
  the new name. Everything is checked before anything is written.
- **A diagnostics download named who completed a task.** The history's user ids (who completed, and for
  whom they stood in), the note on a part order, the title prefix of the notifications, the panel's own
  title and the slug made from a task's name went out in the clear. They are redacted like everything
  else a person typed or that names a person, and a test now fails for every stored field that is
  neither redacted nor decided to be safe.
- **A number field took `true`, "not a number" and infinity.** Sent through the WebSocket API or an
  action, such a value could be stored where a number belongs. They are refused where they come in.
- **On the narrowest phones, *Add part* stood past the edge of an object's page.** At 320 px (and on a
  fold's cover screen) the button beside a long heading such as "Teile & Verbrauchsmaterial" was cut
  off. There it now sits below the heading.
- **More that stood past the edge on small screens**, found by a sweep over 26 screen sizes in two
  browsers:
  - *Settings*: the choice *Task row actions* reached past a phone's edge (in German up to 430 px
    wide, in English at 320 px). On a phone it now goes under its label, where the whole text can be
    read. At 320 px a button or a number field with a long label goes under the label too. In the
    battery lifetimes the months field was wider than its column on a phone and covered the first
    letter of *months* beside it.
  - *Task list at 320 px*: in languages where "Completes itself" is a long phrase (German,
    Ukrainian, Hungarian), *Skip* was cut off in every row. The phrase may now take two lines there.
    On an object's page the same button was cut off in every language.
  - *Complete*, *Edit object*, *QR code*, the confirmation and the seasonal-factors dialogs kept a
    fixed minimum width, so on a 320 px phone their fields ran to the very edge and past it.
  - *Saved views* at 320 px: *Save* stood past the edge. It now goes under the name field.
  - *Task list in an 880 px window beside the sidebar*: in German the sort dropdown was cut off.
    What does not fit goes to a second line.
  - *Template gallery*: a long word in a template's name (German) stood past its card.
  - *Dialog titles*: Home Assistant's dialog header cut a long title at the edge with nothing to
    show for it. *Complete:* with a long task name lost its end on every phone (past some 50 letters
    on a desktop too), and so did the Ukrainian *New task* title at 320 px. A long title now ends in
    an ellipsis and shows the whole text on hover; a screen reader still hears all of it. The
    quick-action sheets of a task and of an object keep Home Assistant's own title for now.
- **Picking a date closed the task beside the list.** On a wide screen a task opens beside the
  dashboard list. Picking a date for it in *Complete* or in *Record a past completion* closed that
  pane and unmarked the row once Home Assistant's calendar closed, whether with *OK* or with
  *Cancel*. The task stays open now. On an object's page the same step closed a section that had
  just been opened.
- **A search without a hit said there were no tasks.** With a search text or a filter that matched
  nothing, the dashboard said "No maintenance tasks yet. Create an object to get started." It says
  *No matches* now; the invitation is left for an installation that has no tasks.
- **An empty history section on an object's page.** An object whose tasks had only fired their
  sensor rule, with nothing completed or skipped yet, showed the arrow of its history section with
  nothing under it. The section is left out until there is something to list.
- **A task's key figures broke a word in two.** Beside the list on a wide screen the tile for the
  interval was a few pixels too narrow for the German *Sensorbasiert*, which lost its last letter to
  a second line. A tile is now at least 128 px wide; where seven no longer fit in a row, the rest
  go to the next.
- **An adopted problem sensor that was on already stayed OK.** *Adopt problem sensors* lists such a
  sensor as active and promises a task that triggers while the problem is on. Adopted during the
  problem, the task read OK until the problem had gone and come back. It triggers at once now, or
  after its hold time when one is set. A state rule made by hand on a sensor that already reads its
  target state still waits for the next change.
- **Bulk *Complete* completed tasks that complete themselves, and had no way back.** A task its
  sensor completes has no *Complete* in its row; ticked in selection mode, it was completed all the
  same. Such tasks are now left out and the toast says how many. The toast also has *Undo*: it takes
  back every completion of the run, within ten minutes like a single one.
- **A menu ran past a phone's edge.** In German the longest entry of an object's menu made the menu
  473 px wide on a 390 px phone: the entries ended out of sight and the page scrolled sideways.
  Home Assistant's menus in the panel and on the cards now end at the window, and a long entry takes
  two lines.
- **The card editor's entity filter had no field.** *Filter by entities* showed its label and its
  help text with nothing between them: the picker it asked for is not loaded in the dashboard
  editor. It is Home Assistant's entity selector now.
- **An open *Trace* tab kept showing the cycle before.** The tab read the task's record once, when
  it opened. It reads again when the task triggers, ends or gets a history entry; an older cycle
  that was paged to stays the one shown.
- ***Postpone* closed without a word.** With no date the prompt closed and did nothing; with a date
  in the past it closed, a toast said why, and the date was gone. Both are now said under the field,
  and the prompt stays open with what was typed.
- **Copying a task: archived ones were not marked.** *Copy an existing task* listed archived tasks,
  and the tasks of archived objects, between the live ones with nothing to tell them apart. They are
  marked *Archived* and listed last.
- **An archived object's page did not say so** and offered *+ Add Task*. It says *Archived* under
  the name, and the button is left out.
- **Vacation dates and preview.** A new start after the old end was refused, and so was a new end
  before the old start: the other date now follows, in one save. A preview that touches no task
  said nothing; it says *0 tasks affected*. The preview's days read like dates elsewhere, not as
  2026-12-14.

### 🔧 Developer notes

- **Dialog titles go through `helpers/dialog-title.ts`.** Every `<ha-dialog>` binds
  `.headerTitle=${headerTitleProp(title)}` and `.accessibleLabel=${accessibleLabelProp(title)}` and has
  `${dialogTitleSlot(title)}` as its first child: where Home Assistant's ha-dialog has `accessibleLabel`,
  the title is our own element in the `headerTitle` slot (one line, ellipsis), elsewhere `headerTitle` as
  before. `__tests__/dialog-title-ellipsis.test.ts` holds both states and sweeps the sources for a dialog
  that binds `headerTitle` directly. `ha-adaptive-dialog` (`helpers/modal-shell.ts`) has no
  `accessibleLabel` to hand on and keeps Home Assistant's title.
- **`dry_run: true` on `csv/import` and `json/import`** runs the same handler with every write left out
  and answers what the import would (`created`, `imported`, `errors`, `unmatched_users`,
  `settings_applied`), plus `dry_run: true` and `problems`: one row per finding in the order of the file,
  `{path, object, severity, reason}`. `path` counts from 0 as the file does and names the field where it
  is known (`objects[3].tasks[1].trigger_config`, `objects[0].parts[2]`, `objects[4].object.name`);
  `severity` is `error` for an object that would not be created and `warning` for one that would, with
  something dropped. Planned objects carry ids `planned-N` that exist nowhere. A dry run and the import
  of the same file are held to the same answer by `tests/test_import_dry_run.py` over the import fuzz
  corpus and a whole backup. Three things it does not mirror: documents are counted against the limit
  but not judged one by one, a to-do list of an object created earlier in the same file is not known as
  ours yet, and the file's own new default for the warning days is not applied to the tasks it plans.
- **`maintenance_supporter/print/stash`** (any signed-in user) takes a generated page, as text (`html`)
  or packed by the panel (`gzip`: a gzip stream as base64), and answers `{page_id, expires_in}`. A page
  is kept and sent packed, up to 2 MB packed and 16 MB unpacked: a QR code is 29 kB of drawing, so a
  sheet of two hundred is six megabytes, more than a WebSocket message takes, and a tenth of that
  packed. The panel packs where the browser has `CompressionStream` and does not send what would be
  refused (`page_too_large`, with a text of its own).
  `GET /api/maintenance_supporter/print/{page_id}` serves the page to that user through Home
  Assistant's signed path, from memory, for 300 seconds (three pages per user, 8 MB in all, the oldest
  make room). The answer carries `Content-Security-Policy: sandbox …; default-src 'none'`,
  `nosniff`, `no-store` and `no-referrer`: the page runs no script and reaches nothing but its own images.
  120 WebSocket commands.
- `helpers/file_kind` (`sniff`, `settled_type`, `is_photo`) reads a file's kind from its first 1,024
  bytes; `UploadForm.head` carries them. `helpers/print_pages.PrintPages` is the store behind the print
  route. `helpers/new_object_payload` shapes an object, its tasks and parts for the flow step and for a
  dry run alike. `document_text.scored_words(vocab, variants)` is the part of a search that runs in a
  worker (`tests/test_document_search_latency.py`); `MAX_PAGE_CONTENT_BYTES`, `MAX_DOC_CONTENT_BYTES`.
- The document archive's restore answers `documents_left_out` and `documents_cap`.
  `async_import_documents(capped=…, cap_as_exported=…, left_out=…)`.
- Frontend: `offerPrintLink(hass, html, lang)` and `withPrintHint` in `helpers/document-url.ts`;
  `openHtmlInNewTab(html, tab, lang, hass)` falls back to it. New texts `settings_import_check_*`,
  `settings_docs_import_left_out`, `print_open_no_tab`, `print_page_hint`, `print_page_too_large` in all
  languages.
- `helpers/date-fields.focusInvalidDate(root)` is what a form asks before it saves; `MsDateField.settle()`
  takes an entry still being typed. The task dialog sends a kept date also as the nested
  `schedule: {kind: "one_time", due_date}` (the flat date beside `sensor_based` holds only for a stored
  one-time task); `ruleChoices` knows the date (`dueDate`).
- **The look's switch is retired.** `advanced_beta_editor_visible` is no setting any more
  (`settings_registry`: 77 settings). A value an install still stores stays in the entry's options and is
  read past, so a downgrade finds the household's choice. `global/update` answers a write that carries
  only this key with success and stores nothing (`RETIRED_SETTING_KEYS`), so a browser tab on an older
  bundle gets no error; an import of an older backup drops the key, an export leaves it out.
- **For tabs on an older bundle** the server still answers `features.beta_editor: true` in `settings` and
  `enabled: true` in `task/trace`. The new bundle reads past both.
- **The trace is recorded on every install** (`helpers/task_trace.tracing_enabled` is gone).
- **Two row styles.** `ROW_ACTION_STYLES` is `buttons_compact` and `buttons`. `shown_row_action_style` and
  the panel's `shownRowActionStyle(style)` read anything else, a stored `icons` included, as the default;
  `global/update` refuses `icons`. The settings answer has neither `row_action_style_set` nor
  `row_action_notice_pending` any more; a write of the flag from an open tab is answered as a success and
  stores nothing. The migration to minor version 6 raises no flag.
- `openCreate(entryId, objects, proposed)` of the task dialog takes the object to propose. `storedUnit(text,
  lang)` in `styles.ts` is the way back from `unitLabel`. `deleteObjectMessage(hass, entryId, name, lang)`.
  Eleven new `*_one` texts through `countText`. `tests/test_release_2127_texts.py` holds the wording rules
  in all languages.
- **Frontend:** `helpers/beta-ui.ts` is gone with `betaUi()`, `setBetaUi()`, `betaWith()`,
  `onBetaUiChange()`, `headerTitle()`, `titleLine()`, `window.__msBetaUi`, the `ms-beta-ui-changed` event
  and the `--ms-radius-*` properties (the radii are Home Assistant's `--ha-border-radius-*` directly).
  `helpers/ha-has.haHas(tag)` is the one question left: each of the eight field wrappers (select,
  folding section, checkbox, text field, modal frame, menu, notice, tab bar) draws Home Assistant's
  element where it is registered and its own plain markup where it is not, in both states under test
  (`field-wrappers-ha.test.ts`, `field-wrappers-fallback.test.ts`). The overview's *Group by* and
  *Sort by* fall back to plain dropdowns the same way.
- The task dialog has no `betaEditor` property; the panel and the settings have no toast of their own
  (`haToast` only); `AdvancedFeatures` has no `beta_editor`; the texts `feat_beta_editor`,
  `feat_beta_editor_desc` and `beta_trace_off` are gone from all languages, and so are eleven texts only
  the classic filter bar and trigger card used (`all_labels`, `all_priorities`, `entities`,
  `filter_label`, `filter_place_all`, `groupby_group`, `groupby_object`, `groupby_user`,
  `threshold_above`, `threshold_below`, `views_none`). Internal names that say "beta" (`_betaStep`,
  `beta_*` text keys, `task-dialog-beta.test.ts`) keep their names.
- `e2e/live-beta-editor-viewports.mjs` runs again: it looked for the Trace tab and the task page's menu as
  the classic look draws them. `layout-sweep-kit.inspect` no longer judges what is inside the shadow root of
  one of Home Assistant's own components (its checkbox draws a 28 px control in a 16 px span). The other
  scripted checks and screenshot scripts under `e2e/` no longer switch the look; `live-beta-editor-check`
  and `-pickers` follow the dialog as it is since 2.125.0 (the to-do lists' own row, the choice of what
  happens when a limit ends by itself). `live-menus-check` finds its task with the list's search before
  it ticks it: a long list draws only the rows on screen, and a paused task sorts behind them.
- **A browser test of the central dialogs** (`e2e/specs/dialogs.spec.ts`): the create menu, the object
  dialog, a new task from the start screen to Save, and completing from a row with Home Assistant's toast
  and Undo, by real clicks at 1400 px and at 390 px (the Playwright projects `desktop-1400` and
  `phone-390`, which also run the lifecycle spec). In CI it is a second step of the `e2e-lifecycle` job
  and blocks like the first, which is pinned to the `chromium` project.
- **A change has one home below the surfaces.** The new `domain/` package holds object update, delete,
  pause and resume, task pause and resume, and the vacation; the WebSocket handlers and the new actions
  parse, check the caller and hand over. A refusal is a `DomainError` (a `ServiceValidationError` with
  the WebSocket code): an action lets it propagate, a handler answers `send_domain_error`. The codes and
  results of the commands are unchanged; `already_paused` and `not_paused` now carry a translation.
- **The layers are a test** (`tests/test_architecture_layers.py`): a closed core that imports nothing
  from Home Assistant but the clock, nothing below the surfaces imports a surface, and the surfaces do
  not import each other. `docs/design/architecture.md` has the reasoning, `security.md` and
  `frontend-architecture.md` beside it the permission tiers and the frontend's structure.
- **No lock in the coordinator, on purpose.** A lifecycle method does not `await` between reading a
  task's state and writing it, which `tests/test_task_mutations_atomic.py` checks in the source and
  with completions run side by side. A lock over a completion's tail would deadlock two objects that
  share a part pool.
- **The panel, the task dialog and the settings page are split** into `frontend-src/panel/`,
  `task-dialog/` and `settings/`: render functions and controllers, no new custom elements. Members
  the modules use are no longer `private`. A render function sends nothing and writes no state: the
  reads that sat in `render()` moved to `willUpdate`, and the parts list no longer edits a part in place.
- **The coordinator is four modules.** `coordinator.py` (2,733 lines) is now the assembly of
  `coordinator_base.py` (shared state), `coordinator_refresh.py` (the refresh), `coordinator_lifecycle.py`
  (complete, skip, reset, postpone, restore) and `coordinator_triggers.py` (the bridge to the live
  triggers). `MaintenanceCoordinator` and what `coordinator.py` exported are unchanged; a test that
  patched a name inside `coordinator` (`time`, a constant) patches the part that uses it now. The parts
  log under the old name. `tests/test_coordinator_split.py` holds the cut.
- **The JSON import is a sequence of steps.** `ws_import_json` was one function of several hundred
  lines; it is now a short sequence in `websocket/io.py` (read the file, settings, each object in
  dependency order, finish, answer), and the steps are functions of their own in the new
  `websocket/io_import.py` (object fields, parts, each task's fields, schedule and trigger, documents,
  create or plan). What an import does, warns of and answers is unchanged:
  `tests/test_import_decomposition.py` holds the answer, the order of the writes and the stored result
  of one large backup, written against the code before the cut.
- **What a reminder and a calendar event say is data now.** The texts of the notifications and of the
  calendar moved out of two Python tables into one JSON file per language under
  `data/notification_strings/` and `data/calendar_strings/`, read once at start through
  `helpers/string_tables.StringTable`. A translation of these texts is a change to a JSON file.
- **Tests that walk at random** (`tests/test_random_walks.py`): seeded sequences of complete, skip,
  postpone, pause, resume, reset and stock bookings with time passing, checked after every step.
- **The mutation runner is in CI.** For a pull request the job `mutation` runs the pure-logic modules it
  changed and reports a score below 80 % without blocking (`scripts/mutation_check.py --changed-against
  origin/master --min-score 80`). Once a week `.github/workflows/mutation.yaml` runs all nine modules,
  which also covers what went to master directly. `--jobs N` runs N mutants side by side, each in a copy
  of its own. What the first full run found untested is in `tests/test_mutation_boundaries.py` and
  `tests/test_mutation_boundaries_schedule.py`.
- **The screenshot and check scripts under `e2e/`** that still named parts of the panel from before it
  was cut up name the new ones; `tests/test_e2e_scripts_follow_the_panel.py` fails for the next such name.
- **Housekeeping:** ruff targets Python 3.14, the Python the oldest supported Home Assistant needs;
  `playwright` is a development dependency of the frontend; `AUDIT.md` (a snapshot from July) moved to
  `docs/archive/`; the scratch files of live checks under `e2e/` are ignored.
- **`task/complete` and `task/undo` take an optional `batch`** (a mark of up to 64 characters). Rows
  completed with one mark are kept as a run of their person: up to 500 rows, ten minutes, in memory,
  and a new mark replaces the run. `task/undo` with the mark takes back the row of the task it names;
  rows that drew on the same part go back newest first. Without the mark both commands behave as
  before, one level per person (`helpers/voice_undo.py`, `tests/test_bulk_complete_undo.py`).
- **A prompt can check its value before it closes:** `prompt({ submit })` of
  `maintenance-confirm-dialog`. `submit(value)` answers with a text to keep the prompt open with
  that text under the field, or with `null` to close.
- **Home Assistant's menu and its width** (`haMenuStyles` in `styles.ts`): the menu caps itself with
  `max-width: var(--auto-size-available-width) !important`, a variable its popup does not fill for
  ha-dropdown. A rule on `::part(menu)` loses against that; the variable set on `ha-dropdown` works.
  A shadow root that draws `renderHaMenu` and does not use `sharedStyles` has to include it.
- **`helpers/task-revision.ts`** (`taskRevision`): what changes when a task triggers, ends or gets a
  history entry. The sparkline cache and the Trace tab read it.

## [2.126.1] - 2026-12-07

A bug-fix release after two reviews of 2.126.0: search in every script, reminders under the rotation by
weekday, counters and spare parts at their edges, uploads that are checked before they are read, and many
small races in the panel.

### ✨ Changed

- **A person who is named did the task, also from a shared device's account.** An account listed under
  *Shared devices* credits whoever is on duty, because a tap there says nothing about who acted. That also
  overruled a person who was named: the `complete` action with `completed_by: person.mum`, or a tick on Mum's
  own to-do list, read "Anna (via Mum)" and handed the rotation on when Mum's account runs the wall tablet.
  Somebody who is named and whom the task is shared with is now who did it, as in the completion dialog:
  "Mum (stood in for Anna)", and Anna keeps the turn. A name outside the task's people is treated as before.
- **A deactivated account takes no turn in a rotation.** With the account of the person on duty deactivated
  in Home Assistant, every completion by the others counted as standing in and the task never left that
  person; the completion dialog showed a chip that never loaded and a box reading "keeps the turn" without a
  name. The rotation now passes a deactivated account by (round robin, random and least completed), no turn
  is kept for it, the coming turns leave it out and the dialog does not offer it. Nothing is removed from the
  task: activated again, the person is back in the order. A rotation by weekday keeps its days as set.
- **A template task moved to another object is a guest there.** One task of the kitchen template moved to a
  hand-made object made the review offer every task the template gained since, all ticked. The moved task
  keeps the review of its own changes; the template's other tasks are offered only to objects made from the
  template. This holds for tasks moved from this version on: for one moved earlier, untick what the review
  offers once and it is not offered again.
- **Import: links to an object that is there already are kept.** An object whose name exists is left out.
  Its children then came without their parent, tasks without their parts from its shelf and a replacement
  without the object it replaced, with nothing said, and sending the text again could not bring them back.
  The links now follow the object of that name that is there (its parts by their name). A link that finds
  nothing is listed under the imported object, also when the object it names is not in the file at all.

### 🐛 Fixed

- **A decimal amount typed into a number field was booked wrong.** With the amount of *Use* or *Bought…*
  selected, typing `.5` booked 5 instead of half a unit, and `12.5`, Backspace, `7` became 712: while a number
  is half typed the browser reports it without its separator or its sign, and the field wrote that back. Every
  number field of the panel and the cards now leaves the text alone while it is typed in: amounts, prices and
  totals of parts, the cost of a completion, thresholds of sensor rules and the numbers in the settings.
- **Dated stock after *Replace*.** A replaced object keeps a copy of the parts it hands on. The morning pass
  announced every dated batch twice and booked both off. It now looks only at shelves still in use.
- **A buy task took any expiry date.** Completing a buy reminder accepted a date before the day it was bought
  (`03/26` for `03/27`), and the next morning the purchase left the stock again. The dialog and the server now
  refuse it, as *Bought…* does.
- **An emptied *Expires* field was dated all the same.** On a part with a shelf life, a purchase booked with
  the date removed still got the shelf-life date. The date shown is now the date booked: none.
- **The date field could not read its own format in some languages.** In Czech, Slovak, Hungarian, Korean,
  Japanese and both Chinese variants the one-line date field shows dates as `15. 03. 2027`, `2027. 03. 15.` or
  `2027/03/15`, and refused them when a digit was changed. Blanks after the separators, a closing dot, the
  year first and full-width digits are read now.
- **`{days_since}` in a task's own notification text** read "?" or counted on from the day the task was last
  saved in its dialog. It now counts from the day the task was last done.
- **Two notifications at 08:00 on the due day.** With a lead-time reminder of 0 days and the default quiet
  hours, the night's summary and the reminder both went out. One of them is enough.
- **"Nothing happened for N days" over a restart.** A task this rule had triggered read OK for a moment after
  every restart or reload: its notification was taken off the phones and, with *notify once*, did not return.
- **"Nothing happened for N days" in charts and texts.** The days of quiet were drawn as one more point of the
  watched sensor's line (a water meter seemed to drop to zero) and labelled with its unit ("Trigger value:
  7 m³"). The line is the sensor's own again, and a firing no longer reads as a value of the sensor.
- **Rotation by weekday on a day nobody has.** The reminder and the to-do entry went to the person stored by
  an earlier completion instead of everyone the task is shared with, and a completion from a shared device was
  credited to that person. The person is now always the one the due date names; a stored one is removed.
- **Import: what was dropped is shown.** The importer names what it left out inside an imported object (a part
  that failed validation, a sensor rule today's validation refuses, a date it could not read); the page showed
  only "3 objects imported successfully". The notes are now listed under the import field, and a file that
  holds only settings says "Settings imported" instead of "0 objects imported".
- **A CSV that went through a spreadsheet.** Excel and LibreOffice save `False` in their own language
  (`FALSCH`, `FAUX`) and rewrite dates (`01.12.2026`): a disabled task came back enabled, *remind on site* was
  lost and a pause lost its end. These spellings are read now, as are dates with the day first and dots or
  the year first. A date with slashes and the year last stays unread, because day and month cannot be told
  apart, and is named among the import notes.
- **No calendar in Brazilian Portuguese and Traditional Chinese.** With Home Assistant set to one of these
  languages the maintenance calendar entity was not created at all: the weekday names could not be read for a
  language with a region, and the calendar's setup failed with them.
- **Calendar, *My tasks*, on a rotation.** A task that rotates between people on a weekday, nth-weekday,
  day-of-month or calendar schedule showed each person only their share of the next five dates. Each person
  now sees up to five dates of their own, as with an interval.
- **A page opened right after a restart.** A panel or dashboard opened in the first seconds after Home
  Assistant started loaded only the settings again once the integration answered. The panel had no people's
  names, a task card ignored its saved view and costs showed the default currency. Everything is loaded again
  now.
- **Rotation: the coming turns of an overdue task.** An overdue rotating task listed today as a turn of its
  own, so the people named for the coming dates were one off. The coming turns now start after today.
- **A buy reminder completed for an earlier day** kept the expiry date counted from today. The date now
  follows the day of the completion, as it does in *Bought…*.
- **A part switched to reusable** kept the expiry dates of what was bought before and was booked off as
  expired. The dates go when a part becomes reusable.
- **Undo while an object reloads** put the stock back but could leave the expiry dates and an open order as
  the undone action left them. They go back together now.
- **Parts:** deleting a part while its edit form was open left the shelf without *Add part*; *Adjust stock*
  announced a negative stock where zero is booked; a part number made of digits that happens to pass a
  barcode's check digit was searched as a barcode only, so the part vanished from the list with the last
  digit typed; the parts card's editor kept a deleted or renamed object in its filter for good; with Home
  Assistant in a right-to-left language the text of the find field started under its icon.
- **History: *Completed by* corrected to the person who was stood in for** left "Anna (stood in for Anna)".
- **CSV export** now carries the weekdays of a rotation by weekday; the import came back with seven empty
  days.
- **"Nothing happened for N days":** the rule kept an old start after its kind was switched, or after an
  outage ended while Home Assistant was down, and could trigger right after a later restart.
- **Templates: a task accepted in the review and deleted later** was offered again, ticked, after every
  delete.
- **The one-time correction of the "Clean Sensors" lead time** rewrote a threshold of 1 set on purpose on a
  sensor shown in hours. It now recognises the old lead only in the sensor's own unit. It also ran at every
  start, so a lead set back to 24 hours on purpose became 6 again with each restart; it now runs once per
  object.
- **A suggested setup for a device that was offline:** a countdown shown in days was wired as if it counted
  hours while the sensor had no state (a lead of 48 hours became 48 days). The unit now comes from the
  entity registry when there is no state.
- **Battery fleet, choosing other cells for a swap already recorded that day:** the cells booked back
  counted as a delivery, so an open order of that type was reduced or closed, and charged cells that were
  never marked ready stayed on the waiting pile although they went into the device.
- **Restoring a backup, old completions with a part from another object's shared stock:** the history
  entry kept pointing at the part of the old installation, so editing or deleting it booked nothing back.
  It now points at the restored part. Imported part lists are capped and cleaned like live ones.
- **Documents in a JSON import** were not limited as uploads are. An object takes at most 100 documents
  (completion photos aside) and a document 20 tags of 64 characters; the import says how many documents
  it left out.
- **A dated batch whose quantity is no number** removed the part's other dated batches too. Only that
  batch is dropped.
- **A task deleted while its form was open under *Configure*:** saving the form (task, checklist, phases,
  trigger) brought the task back from the form's fields, without its history. The form now says the task
  is gone and saves nothing.
- **An idle rule (no change for N days) over a restart:** a change that happened while Home Assistant was
  restarting, or while the object was reloading, did not start the count again.
- **A counter that reports 0 for a moment:** the count restarted when the sensor merely repeated that value
  or updated an attribute, and the next real reading fired the task. Only a different reading, or two
  minutes without a way back, now confirms that the counter itself was reset.
- **Undo for an object that is switched off or failed to load:** the spare parts were put back while the
  completion stayed. Undo now changes nothing and says that it cannot undo right now, in the panel and by
  voice; it can be tried again within its ten minutes.
- **To-do lists:** a task could appear twice on a list that had just been added, and a row added at the
  moment of a tick could stay behind.
- **Moving a task to another object** could lose the task when something failed half way. The task is
  written to its new object first.
- **Status of an archived or paused task:** an archived task that was also switched off counted as active
  after a live sensor update, and a paused task read as overdue where its status is worked out without a
  refresh (the calendar's fallback).
- **Printing where no new tab can open** (Home Assistant's iOS and macOS apps, a pop-up blocker): the print
  buttons for a report, a service record, a worksheet and QR codes seemed to do nothing. They now say that
  a new tab is needed.
- **Settings page:** a failed first read left "Loading…" (in English) for good. It now shows a message with
  *Try again*, the loading text is translated, and a failed read of the templates is repeated on its own.
- **Dialogs and late answers:** a completion or a history edit answered late closed the dialog opened in
  the meantime and lost its photos; of two rows clicked quickly the slower answer could open; an older
  reload that answered last put older data on the panel; deleting a history entry could delete the entry
  opened while the question stood. On the dashboard, a failed read for a first click no longer leaves the
  page while the dialog of a second click is open. *New task* and at once *Edit*, or two quick opens while
  the editor is still loading: only the last one opens.
- **Battery fleet:** the list of excluded batteries names a battery after its device, as the roster does
  (follow-up of #308).
- **Calendar card:** a card on a view of its own kept the browser's selects for its filters in the new look;
  a card filtered to one person's id said "All users" and offered no way back to that person.
- **Runtime chart:** the dates under the bars were a day off in a browser whose time zone differs from Home
  Assistant's.
- **Barcodes:** a barcode typed with full-width digits (an input method in that mode) was stored as typed
  and never matched what a scanner sends; such digits are now stored and compared as ordinary digits, also
  for parts saved before. A barcode and Enter on a part whose stock is not counted opened *Bought…*, and the
  purchase started the count; the part is now shown with a line saying that a stock has to be entered first.
- **A link that opens *All parts* with a barcode** lost the barcode when Home Assistant asked for a login
  first. The parameter is now `?barcode=`; `?code=` keeps working where no login is in the way.
- **Quiet hours that differ on some days:** with a start after midnight on those days (weekend 01:00 to
  10:00) the hour after midnight was not quiet, and held reminders went out just after 00:00. The night
  before now runs to its own end.
- **A reusable part that still carried expiry dates** (made reusable on 2.126.0, or merged by the battery
  fleet) had them announced and its stock booked off. The morning check now removes such dates and leaves
  the stock alone.
- **Timeline of an AND/OR rule:** a condition on an attribute, an idle condition and a date condition were
  said to "count up until the service". They now read "no course to draw"; only a counter, a runtime or a
  change count is said to count.
- **Settings:** two quick taps on the day chips of the other quiet hours, or two people's to-do lists picked
  right after each other, lost the first change.
- **Calendar, past dates under *My tasks*:** the completions of a task shared by several people followed
  whoever holds it today. Each completion now shows under the person who did it.
- **Traditional Chinese outside Taiwan, Hong Kong and Macau:** weekday and date words were written in
  Simplified characters (and Simplified Chinese on a server in Taiwan in Traditional). The script now
  follows the language; with the time format on "language" the clock follows it too.
- **Search in other scripts.** The search took Latin letters and digits only: a query in Cyrillic, Chinese,
  Japanese, Korean or Hindi found nothing in the panel's search, the document search and the list of parts,
  and a manual written in one of these scripts counted as a scan without text. Every search field and the
  documents' text index now read every script, and one Chinese character is a query. Words of scripts that
  write vowels as marks (Hindi and the other Indic scripts, Thai, pointed Arabic and Hebrew) stay whole,
  a letter stored in pieces (as in a file name from macOS) matches the composed letter, and the Russian
  *ё* matches *е*. A PDF that was filed as "no text layer" for this reason is read again once.
- **Battery list in the new look.** The sparklines and the *record replacement* chips appeared only after the
  list was folded and unfolded. They now load with it.
- **Closing a dialog while it saved** could delete the photos being attached to the completion or to the
  history entry. Photo previews of a dialog that was saved or cancelled are released from memory, and so
  are those of a dialog that leaves the page with its panel; they are shown again when it comes back (Home
  Assistant takes a panel out while its tab is hidden).
- **Documents of the previous task** could still be attached while another task's documents loaded.
- **A task's documents that could not be read** left the section out as if there were none. It now says
  that the list could not be loaded.
- **Document pictures in a panel left open:** the address of a thumbnail or of the enlarged picture is good
  for a limited time. A picture that fails to load is now asked for once more with a fresh address.
- **Search:** a Turkish capital `İ` before a hit moved the excerpt by one character each and could name the
  wrong PDF page. A Han, kana or Hangul word of one character in a document was not found. A word typed
  with a letter in pieces (`u` plus a combining diaeresis) matched plain text but showed no excerpt. A Greek
  accent is ignored like a Latin one: `φιλτρο` finds `φίλτρο`.
- **Calendar entity:** asked for part of a day (`calendar.get_events` for the next hour), it listed every
  timed task of that day. And when a timed task's half hour was over, the entity could keep it as its
  current event until the next refresh.
- **A use of a reusable part announced a restock.** Used ones nobody had counted go onto the waiting pile,
  so a use can raise what is owned; when that crossed the reorder threshold,
  `maintenance_supporter_part_restocked` fired. A use no longer fires it. The count and the buy reminder
  are as before.
- **The last object removed while another is being added** could leave the new one without the shared
  services (a window of milliseconds).
- **Parts list:** a booking made while the list was refreshing could show the old stock.
- **A dropdown in the new look kept a setting the server had refused.** It goes back to the stored value.
- **Settings, two quick changes:** the first one was also lost under panel access, shared devices, hidden
  templates, the table's columns, the default to-do lists, the members' avatars and the battery lifetimes.
  A person's initials the server refused stayed in the field, and *Use default* on a battery lifetime
  showed the old value until the answer came.
- **Vacation:** a date the server refused (an end before the start) stayed in the field although the stored
  date was another.
- **Rotation by weekday, where the person of the day was not asked.** A person's task list and the check
  whether a lead-time reminder may go out read such a task as everybody's, whoever's day the due date is.
  Changing whose weekday is whose left the reminder on the old person's phone, and a completion took back
  the reminder the next person had just received. A completion now takes the old reminder off the phone of
  the person whose day it was and leaves the new one where it went. A notification view that names a person
  now also holds for bundled reminders and for reminders released after the quiet hours, and an edit that
  moves the due date to another person's weekday hands the reminder over.
- **Rotation: a task long overdue.** A daily rotating task more than about five weeks late listed only the
  current turn. Its coming turns are listed again.
- **A part quantity that is no number.** `nan` or `inf` as the quantity a task uses (typed into an action, or
  in a backup file) was stored and spoiled the stock at the next completion. It now counts as 1, and a stock
  that is no number is not imported. A quantity too small to keep (under 0.005) counted as 0 and now counts
  as 1, too. A part whose name is no text is left out of an import instead of taking its whole object with
  it.
- **A compound trigger was checked less than a plain one:** it accepted a wrong detail attribute, kept
  unknown fields and took any number of conditions. It is now checked the same way and takes at most 20.
- **A one-time task that also has a sensor rule lost its date on an edit.** Saving it in the task dialog,
  whatever was changed, made it a task without a schedule, and so did `update_task` with a new due date.
  The date now stays. In the dialog it is the task's schedule row (*Once, on ...*): it can be changed
  there, and removed with the row's remove button or by emptying the date field. A safety interval takes
  its place. Removing the sensor rule there leaves a one-time task with that date.
- **The 08:00 pass:** when one of its jobs failed (weekly digest, warranty, expiry dates, lead-time
  reminders), the later ones did not run and every restart that day sent the digest again. A start in the
  very moment of 08:00 could run the pass twice.
- **A sensor that reports `inf` or `nan`** could fire a threshold rule at the periodic check.
- **Skip, tapped twice around a reload:** the skip of an overdue task was not recognised as the same tap,
  and a second cycle was skipped.
- **A pattern that comes round rarely** (the fifth Monday of April, the fifth Sunday of February) had no due
  date when its next day was more than five years away.
- **Vacation preview** failed as a whole when a one-time task was dated 9999-12-31.
- **Vacation preview, tasks due before the departure:** a task that turns due soon or overdue between today
  and the first day away was not listed, although it stays that way for the whole trip. Such tasks are now
  a group of their own, *Due before you leave*, above the tasks of the trip (*While you are away*). On a
  phone a row's buttons now stand below the task's name instead of squeezing it into a narrow column.
- **State timeline, an alert at the left edge:** an alert was drawn as fine when the part of it inside the
  chosen time span was shorter than the rule's hold time, even if it had lasted for hours before. Its
  length now counts from its real start, and an alert that already stood where the records begin stays an
  alert.
- **Restoring a documents archive:** a damaged ZIP could answer with an internal error instead of "invalid
  archive", and one file in an archive made by hand could be larger than an upload may be.
- **Diagnostics** now also redact the people of a weekday rotation, the people's to-do lists, extra
  notification data, a task's own notification texts and the parts' search address.
- **Workday:** a weekday listed under *excludes* counted as a working day, and a Workday entry that is
  disabled was still followed.
- **Idle rule:** the task sensor has the attribute `trigger_idle_days`, and `list_tasks` reports the limit
  in days instead of no limit with the watched entity's unit.
- **The panel is lighter on every action:** each load asked for the notification targets and the battery
  tables although only the Settings page shows them.
- **Import texts:** the notice about people who were not found no longer advises to import again (an import
  only adds objects). One imported object reads "1 object imported".
- **A usage counter since the last service, completed while its sensor was unavailable:** the count did
  not start anew. It now starts from the sensor's first reading afterwards; a state that is no number (an
  error text, a counted attribute that is missing) counts as no reading. The first firing of such a
  counter or of a runtime rule after a completion is a new one, also when the object was reloaded meanwhile.
- **"Nothing happened for N days", completed while the object reloaded:** the task just done was triggered
  again once the cooldown was over, because the quiet was counted from the sensor's last change. It is never
  counted from before the last completion. The rule also fired up to seven minutes early and was then taken
  back by the next periodic check; it fires when the quiet is long enough.
- **Undo while an object is loading** (right after a restart, or during a reload): the undo could leave out
  that object's parts. It now waits for the object.
- **Photo uploads:** uploads sent at the same moment could pass the limit of photos that wait for a
  completion, and the content type a client named was stored as sent. Only a plain type is stored now.
- **An upload was read whole before its sender's rights were known:** with a request made by hand, any
  signed-in user could make Home Assistant hold a text field of an upload in memory up to the size of a file
  (about 100 MB). The upload is now read piece by piece: a text field of more than 16 KB is refused while it
  is read, as is a form of more than 64 parts, a second file or an encoded part, and a user without write
  access is refused before the file is read unless it is an image whose tag `photo` came before it in the
  form (the panel sends it so; a client of your own that sends the file first has to turn the order round).
  Restoring a documents archive reads its form the same way. A content type is read in any case
  (`IMAGE/JPEG` is an image) and stored in lower case. Uploads from the panel work as before.
- **Removing the last entry and installing again within seconds:** the new installation could have its
  reminder and trace files overwritten by late writes of the one just removed.
- **Small things:** a due date read from a device could show the day before for a viewer west of Home
  Assistant's time zone; an alert that ended on another day showed only the time of its end in the
  timeline's tooltip; an image whose link could not be made did nothing on a click (the reason is now on
  the error line); the QR print button stays off when there is nothing to print; the *all or any* dropdown
  of a task's triggers could keep the pick made for the previous task of a series; a CSV cell that starts
  with a line break and then a formula sign is neutralised like one that starts with the sign.
- **Requests made by hand:** a web link of an object was stored with the tabs and line breaks sent in it,
  which broke its line in the archive's `Links.txt` (it is stored without them, and the list is written one
  line per title and address also for links stored before); `true` as a task's interval or warning days was
  kept and read as one day (it is not taken as a number); a file name's control characters stay out of the
  download header; and asking for the documents archive while the integration is not loaded answers 404
  instead of an archive with nothing in it.

### 🔧 Developer notes

- `helpers/upload_form.async_read_upload_form(hass, request, max_file_bytes=…, before_file=…)` reads a
  multipart form part by part and returns an `UploadForm` (text fields in the order sent, the one file
  spooled and rewound; the caller closes it) or raises `UploadRefused(status, message)`. Both upload views
  use it in place of `request.post()`, and neither raises `request._client_max_size` any more.
- `coordinator.complete_maintenance(completed_by_named=True)` marks `completed_by` as a person the surface
  named (`helpers/assignees.named_person`). `helpers/assignees.away_user_ids(hass)` holds the deactivated
  accounts (read at setup, on `user_updated` and with every completion of a rotating task);
  `keeps_turn_for`, `MaintenanceTask.advance_rotation` and `rotation_turns.upcoming_turns` take them as
  `away`, the dialog's twin `keepsTurnFor` too (five new shared vectors with `away`).
- A template task's origin notes the entry it was moved from (`origin.moved_from`,
  `helpers/task_origin.mark_moved`); `template_updates.object_template` and `made_on` skip such a task,
  `review_template` names its template for the review of its own fields.
- `_ImportLineage.existing()` maps a skipped payload object to the object of its name
  (`helpers/object_names.object_named`), `link_rewriter(..., lost)` and `finish()` report what reaches nothing.
- `helpers/typed-value.ts`: `.value=${typed(state)}` writes into a field only when the state changed and the
  field does not report it already. A test in `tests/test_bug_review_2026_12_05.py` fails when a number
  `<input>` binds its value without it; `__tests__/typed-value.test.ts` types with real keystrokes.
- `task/complete` and `part/purchase`: an explicit `null` for `restock_expires` / `expires` means "no date";
  left out, the part's shelf life dates the purchase as before.
- `helpers/trigger_fallback.evaluate_idle`: the periodic sweep now evaluates the idle rule from the start of
  the quiet on record.
- A task that rotates by weekday no longer stores `responsible_user_id`; one stored by 2.125 or 2.126 is
  removed when the object is set up.
- CSV: new task column `weekday_assignees` (seven lines in one cell, Monday first, an empty line for a day
  nobody has).
- `styles.formatDayMonthShort(iso, lang)`: a date-only "Dec 5" that no time zone shifts.
- Search: `helpers/search_match.py` and `helpers/search-match.ts` take every letter and digit as a word
  character (`substring_allowed` / `substringAllowed`: three characters, or a Han, kana or Hangul one);
  shared cases in `fixtures/search-match-examples.json`.
- `rotation_turns.with_current_assignee(task, next_due)`: the task as a reader that asks "who is it for"
  needs it under the by-weekday rotation (`tasks/by_user`, the lead reminder's gate).
- `settings-cache.askSettingsLite(hass)` is the settings read of every surface but the Settings page.
  `settings-view._writeDrafted` returns the write's promise.
- `date-parse.tidyTypedDate(text)`: the normal form every typed-date pattern reads.
- `helpers/dates.MONTHS_AHEAD` (480): how far `next_nth_weekday` looks. `local_date_from_iso` returns None
  for text that names no existing day.
- `websocket/tasks_validation._MAX_COMPOUND_CONDITIONS` (20). `helpers/parts.sanitize_consumes_parts` also
  cleans imported links.
- `__init__._async_ensure_shared(hass)` builds the shared runtime under a lock, once; a second entry set
  up at the same moment waits for it. `TaskTrace.async_save_now()`.
- `daily_jobs._morning_pass(hass)` is the 08:00 pass; the timer and the catch-up run it under
  `_PassRecord.lock` and both ask the record first. `NotificationManager._pushed_to` (in memory) notes the
  services a task's last push went to; `async_dismiss_task_notification(..., keep=...)` leaves those alone.
  `CounterTrigger._source_reports()` asks for a number. `documents-section._resign(docId, failed)`.
- `notification_gates.task_may_notify(..., next_due=...)`: the view gate asks for the person of the due
  date itself under the by-weekday rotation (the completion kind is judged as stored); `daily_jobs` no
  longer resolves it. `task_apply._reminded` counts the due date's person.
  `__init__._shared_lock(hass)` / `_async_drop_shared(hass)`: the last unload takes the runtime down under
  the build's lock. `parts_runtime._use_edge(part, qty, booked)`. `search_match.fold` maps `İ` first and
  folds Greek; `calendar._in_window` / `_timed_event_ended`.
- `PhotoUploadController.hostDisconnected()` gives the previews back and `hostConnected()` makes them anew
  from the kept files; the session, the uploads and a running upload stay. `dialog-mount`: the task
  editor's openers check `isLatestAsk` at the last moment before they open. `_PassRecord.passed`: the
  08:00 timer skips a pass that ran in this process, not a day the catch-up only noted.
- `DocumentStore.async_add_file(waiting_photo_cap=...)` counts the waiting photos under the blob lock.
- A delta counter defers its new baseline while the source has no reading (`_reset_pending`); delta counter
  and runtime call `_note_recovered()` in `reset()`. `IdleTrigger.evaluate` compares the unrounded quiet.
- `voice_undo.capture` reads through `store_or_cached`; the undo paths wait with `async_wait_object_ready`.
  `voice_undo.task_out_of_reach(hass, record)` refuses a record whose task cannot be put back (panel:
  `not_loaded`; voice: new response `undo_not_loaded`), `voice_undo.keep` hands the record back.
- Search: a combining mark continues a word and never starts one (`_matchable()` / `matchable()`: NFC,
  fold, marks after a Latin, Greek or Cyrillic letter dropped); `snippet()` finds a word stored in pieces.
  `document_text.EXTRACT_VERSION` is 2; of the version 1 records only "no text layer" is read again
  (`_is_current`).
- Import: `_ImportLineage.used_parts_rewriter` maps a history entry's `used_parts` like task links;
  `helpers.parts.link_quantity()` is the one quantity rule of a link; `_links_as_stored` caps and
  deduplicates link lists. `async_import_documents(capped=True, left_out=[...])` applies the per-object
  cap (the JSON import only).
- `task/update` keeps the stored schedule of a one-time task when the message names no other one
  (`schedule_type` absent or `sensor_based`, no interval); `normalize_task_storage` then keeps it one-time
  unless `due_date` is an explicit null or `interval_days` is set (`update_task` with an interval alone
  makes an interval task, as before). The dialog's `_keepsDate` marks a task loaded as sensor-based with
  a date. `vacation/preview` rows carry `before_departure`. `segmentsOf` tracks each run's real start.
- `MaintenanceStore.heal_done(name)` / `mark_heal_done(name)` (store key `heals`) note a one-time repair;
  `catalog_heal.heal_catalog_triggers(..., lead_time=False)` leaves the countdown leads alone.
- `parts_runtime.async_change_part_stock(delivery=False)`: a positive delta that is no parcel.
- Options flow: `_task_gone()` before every write of a selected task, abort reason `task_gone`.
- The idle trigger persists the last value beside the start (`idle_last_value`, injected as
  `trigger_idle_last_value`). `CounterTrigger._evaluate_drop` waits while the first low value is repeated.
- `helpers/status.compute_status` checks archived before disabled, like the coordinator;
  `MaintenanceTask.status` passes `paused`.
- `task_persist.async_move_task` writes the target before it deletes from the source.
- Frontend: `document-url.openHtmlInNewTab` returns whether a tab opened and sends a toast when not;
  `PhotoUploadController.release()` hands a running save's uploads to that save; openers of the task
  editor, the calendar card and the dashboard strategy count their opens; `_loadData` drops an answer
  older than one already applied. New texts `print_no_tab`, `retry`, `settings_load_failed`.
- `helpers/url_safety.is_safe_url` refuses `/\host` and `\\host` like `//host`.

## [2.126.0] - 2026-12-05

Spare parts with a shelf life, a barcode search and a dashboard card of their own, a reworked parts shelf,
standing in for the person on duty, Traditional Chinese, new template tasks and the South African rand.

### ✨ New

- **Kitchen template: a quick and a thorough clean** (discussion #85, thanks pkolbus). Fridge and freezer each
  get a quick clean (weekly for the fridge, monthly for the freezer) beside the thorough one, and each task now
  says what to do. *Clean Refrigerator* becomes *Deep-Clean Refrigerator*, *Defrost Freezer* becomes *Defrost
  and Clean Freezer*, and *Replace Baking Soda in Refrigerator and Freezer* is new. Objects made from the
  template are offered the new names, notes and tasks once.
- **Kitchen template: Clean Microwave** (discussion #85, thanks jose1711). Every 30 days, with a note on
  loosening the dirt with steam. A kitchen made from the template before is offered the task once.
- **South African rand** (#311, thanks Danie10). ZAR can be chosen as the currency, in the panel's settings
  and in the Configure dialog; amounts carry the symbol R.

- **New template: Shoes & Outdoor Clothing** (discussion #85, thanks jose1711). Clean, inspect and waterproof
  shoes, condition leather, check clothing for damage and renew the water-repellent finish of jackets and
  trousers. That makes 98 templates.
- **Traditional Chinese** (#290) as the 24th language, in the wording of Taiwan: config flow, panel and cards,
  notifications, logbook, calendar, voice responses, region names and the template catalog. With Home Assistant
  set to 繁體中文 the panel was in Simplified Chinese and the config flow in English before. The texts are
  converted from the Simplified Chinese ones and follow Home Assistant's own Traditional Chinese terms;
  corrections from native speakers are welcome.
- **Standing in on a rotation** (#293, thanks gkotoole). On a rotation the completion dialog asks *Completed by*,
  one chip per person, with you chosen: the usual case needs no tap. When that is not the person on duty, a box
  says *Anna keeps the turn*. Untick it to hand the task on all the same, or tap Anna's chip when she did it
  herself and you only enter it. The history names it: *Mum (stood in for Anna)*.

- **Book a purchase by barcode** (#294, thanks Bunky101). *All parts* has a find field for a name, a part
  number or a barcode. A barcode followed by Enter opens *Bought…* of the part that carries it with the amount
  selected, so the number bought is all that is typed: what a handheld USB or Bluetooth scanner sends, and
  typing or pasting works the same. A part takes *Further barcodes* (another brand, another pack size), a
  barcode nobody has yet can be added to a part on the spot, and `?code=…` opens the look-up from a link. The
  header search finds a part by its barcode too. There is no camera scanner in the panel.
- **Parts card** (#294). `custom:maintenance-supporter-parts-card` lists spare parts on a dashboard with their
  stock, *Use*, *Bought…* and the find field. `filter_objects` limits it to the parts of some objects: with
  the task card on *My tasks* beside it, that is one person's own view.

- **Shelf life and expiry dates for parts** (discussion #292, thanks EcoHeliGuy). *Bought…* and the completion
  of a buy task take an *Expires* date; a part with a *Shelf life (days)* dates every purchase by itself. Two
  boxes of the same thing can have two dates. Use takes what expires first, the next date stands beside the
  stock, and the morning after its date a batch leaves the stock, so the buy reminder follows; the household
  is told once, and two weeks ahead what is expiring. A part also says when too little of it will still be
  good on the due date of a task that needs it. The dates travel with the stock (backup, a moved part, Undo).

### ✨ Changed

- **A rotation no longer passes over the person on duty** (#293). Round-robin and random rotations handed the
  task on with every completion, whoever made it: the daughter was out, the mother took the bins out, and the
  next one up was the sister. Now the person on duty keeps the turn when somebody else *of the rotation* does
  it, from every surface (dialog, a notification's Complete, dashboard button, voice, service). An account that
  takes no turn itself (a parent ticking off the children's chores, a shared tablet) still acts for the person
  on duty, and the rotation moves on as before. If one person's account completes everybody's turns and is part
  of the rotation, list it under *Settings → Shared devices*, or the turn stays with whoever is on duty.
  Least-completed and by-weekday rotations are unchanged.
- **Use and Bought… keep their place, and their form opens below the part.** On an object's parts shelf the
  two stood behind the part's name, its stock and its date, so in every row somewhere else; in *All parts* they
  shared a cell with the stock. They have a line of their own on the shelf (with *Ordered…*) and a column of
  their own in *All parts*, and the button stays where it is while its form is open; Cancel and Escape give
  the keyboard focus back to it. The *Bought…* form has
  fields of one height: amount, price each and total on one line, and *Another day*, *Add expiry date* and
  *Add a note* one tap away instead of always there. A date is typed in your profile's format or picked from
  the calendar; for an expiry date, month and year alone (`03/2027`, as on a package) mean the end of that
  month. A date typed wrong is not booked.
- **Ordered, Dispose, Adjust stock and Edit, where the part is.** *Ordered…* put a count without a name and
  Home Assistant's tall date field into the part's row, *Dispose* a count and a cross, and *Adjust stock*
  turned one of the row's icons into a field that did not say whether the number is the new count or a change.
  All three open the form *Use* and *Bought…* open, below the part: a named amount, for an order the delivery
  day beside it, Cancel and the action as buttons. *Adjust stock* asks for a change, up or down, and says what
  the stock will be. The part's edit form opens at the part instead of above the whole list, its fields in
  three groups (*The part*, *In stock*, *Buying*) and every control the same height. A refusal is said in the
  form that caused it.
- **Completing a buy task says what it adds, and its date is the one of Bought.** Under *Quantity bought* the
  dialog reads *Adds 6 kg to the stock* (packages times their size). The *Expires* field is the one-line date
  field: typed or picked, month and year alone mean the end of that month, and a date typed wrong is not booked.
- **The history filter of an object page is one line.** *From* and *To* are one-line date fields, the height of
  the task list beside them. Home Assistant's tall date fields stood there, arrived a moment after the page and
  made the list below jump; on a phone the task list has a line of its own and the two dates share the next.
- **All parts and the parts shelf on a phone.** *All parts* is a list there instead of a table that scrolled
  sideways, where the *Bought…* form ended outside the screen. On an object's page a part's four icon buttons
  stand below it instead of beside it: they left the part a column of some 100 px, its name a word per line.
  In the table the object stands under the part's name, so its seven columns fit the panel again. The find
  field has the focus when *All parts* opens with a mouse, so a handheld scanner can be used at once.
- **An import says what it left out, and why** (discussion #309, thanks sethro2 and torbell25). The import
  only adds new objects: a file whose object exists already was answered with *0 objects imported successfully*
  and nothing else. *Settings → Import / Export* now names the objects that were not imported, by reason (the
  name exists already, the data is incomplete, an unexpected error), and keeps the pasted text so that it can
  be corrected and sent again. Both the CSV and the JSON import.
- **The release ZIP is half the size.** It carried the whole frontend source folder (516 files: TypeScript,
  tests and browser scripts that Home Assistant never loads). The ZIP now holds about 460 files instead of 980.

### 🐛 Fixed

- **The battery list named a battery after its sensor** (#308, thanks DUC750). A battery without a Battery Notes
  entry read *Flur KG Hombot Akku* or, with the Companion App, *Mi Pad 5 21051182G Battery level*: the sensor's
  name with the entity's own part at the end. It reads the device's name now (the one you gave it, if you did),
  like every other row; only a battery sensor that hangs on no device keeps its own name. The shopping list and
  the reminders use the same name.
- **A document did not open in the iOS and macOS apps** (#299, thanks jjvlaraujo). The eye opened a blank tab
  and loaded the document into it a moment later; Home Assistant's apps give a page no tab of its own, so
  nothing happened, without an error. Where no tab comes back, a small bar offers the document as a link to
  use, which the apps hand to the browser. A browser that blocks every popup gets the same bar.
- **Epson WorkForce printers on a translated system** (#300). The integration translates its sensor names since
  24 November, so a new install in German no longer carried the English ids the catalog looked for. The ink
  tanks are recognised by their translation keys as well.
- **A warning from Home Assistant 2026.12 at every start.** The core made the description of a device a
  dataclass and logs a deprecation for an integration that sets the maker, the model, the serial number or the
  area on it afterwards, with a request to report it here; in 2027.12 it stops working. An object's device is
  described in one call now, on every supported core.

- **A changed interval read *Schedule type* in a task's trace.** The schedule is stored as one setting, so
  every change to it carried that name. The trace says what changed: *Interval* for another length,
  *Schedule type* for another kind of schedule, *Schedule* for anything else in it (other weekdays, another
  calendar).

- **A minus sign typed into *Adjust stock* was lost.** Typing `-1` over the suggested amount booked `+1`: while
  a number field holds only the minus sign it reports no value, and the form wrote that back into the field.
  Corrections downwards worked only when the digits were typed first.
- **A booking that came back late closed another form.** With a purchase on its way and *Use* opened on the next
  part, the *Use* form vanished when the purchase arrived. A form closes itself only.
- **Simplified Chinese.** An object is no longer called a device (设备) in thirteen panel texts: labels read
  维护项, sentences 对象. The list's *Filter* reads 筛选 instead of the word for the part (过滤器). Five texts
  that stopped before the English did are complete: the end date of a repetition, the day of the month in the
  options, the example for the steps of a cycle, the repair for a deleted global entry, and the hint on the
  entity of a completion action. The Weibull scale is 尺度参数 (scale) instead of 尺寸参数 (size).
- **Texts that said less than the English, in 19 languages.** The example for the steps of a cycle
  (*Flip blades / Flip blades / Replace blades*) was missing everywhere but German and Slovak. In ten languages
  the button that checks a completion action still read *Test action* and answered *Success*, although it only
  validates and runs nothing: it reads *Validate configuration* and *Configuration valid (action will fire only
  on task completion)* now. Hindi, Japanese, Russian and Ukrainian lacked the second sentence of a
  repetition's end date and the last paragraph of the repair for a deleted global entry.

### 🔧 Developer notes

- `helpers/battery_fleet.py`: the native pass names a row `device.name_by_user or device.name` first and the
  state's `friendly_name` only without a device (the Battery Notes passes already did).
- `helpers/document-link.ts` (`offerDocumentLink`, `documentLinkBar`): a manual popover built by hand, mounted
  where `helpers/confirm` mounts; `openSignedDocument` calls it when `window.open` returns no window. Locale
  key `doc_open_no_tab`.
- `helpers/import-format.ts`: `importSkipped()` groups the `errors` of `csv/import` and `json/import` into
  `exists` (`already_configured`), `invalid` and `error`. Locale keys `settings_import_skipped_exists`,
  `_invalid`, `_error`.
- Catalog: Epson WorkForce carries `ink_bk` … `ink_lm` beside the former id suffixes. Re-verified against the
  current sources of MCZ Maestro (definitions moved to `entity_descriptions.py`), Philips Home iD (the filter
  resets write the lifetime the purifier reports) and ZHA (the IKEA STARKVIND entities come from zha-quirks):
  same entities, same keys. 289 integrations / 604 verified signatures.
- Two tests read the clock and expired on 1 December (`test_task_contract_fixture`, the *too early* case of
  `test_dry_audit_2026_11_07`): both run on a fixed day now.
- Tests: `tests/test_github_round_2026_12_02.py`, `tests/test_signature_drift_2026_12_02.py`,
  `frontend-src/__tests__/import-skipped.test.ts`, `document-link.test.ts`.
- `zh-hant` is the second regional table key beside `pt-br`: `normalize_language_code` and `normLang` map
  `zh-Hant`, `zh-TW`, `zh-HK` and `zh-MO` to it (shared vectors in `language-code-vectors.json`), everything
  else Chinese stays `zh`. Files: `translations/zh-Hant.json`, `locales/zh-hant.json`,
  `assist_sentences/responses/zh-hant.json`; `scripts/add_locale_key.py` wants 24 values now.
- `tests/test_translation_completeness.py` compares every translated text with its English one by structure
  (sentences, parentheses, paragraphs, bold markers, numbers) in the config flow, the panel, the voice
  responses, the Python tables and the template catalog. Key parity never saw an English text that was extended
  later. A translation that says the same in another shape is listed in `REWORDED` after a read.
- `scripts/build_release_zip.py` builds the release ZIP for the workflow and for `tests/test_release_zip.py`,
  so a missing file, or one that should not ship, fails CI instead of a release.
- Dated stock (D#292): a part's `shelf_life_days`; the Store keeps `batches` beside `stock` and
  `storage.set_part_stock` takes use from the earliest date, so every stock writer keeps them in step;
  `part/purchase` takes `expires`, `task/complete` `restock_expires`; parts in the object payload and
  `parts/overview` carry `batches` (the former also `short_for`); events `maintenance_supporter_part_expiring`
  / `_part_expired`; notification kind `part_expiry`; stock sensor attributes `next_expiry`,
  `next_expiry_quantity`. The warning lead is `PART_EXPIRY_WARNING_DAYS` (14), not a setting.
- The shelf keeps one `_formFor` (part and kind) for Use, Bought, Ordered, Dispose and Adjust stock in place of
  a state per action. `ms-part-quick-form` is the amount form of the last three (`quick-commit` with amount and
  date; the shelf books and passes `busy` and `error` in). Its amount field is not bound to state: a number
  field reports `""` while it holds `-` or `1.`, and writing that back empties it.
- `ms-part-use` and `ms-part-purchase` are the pill, which asks its host with `part-form-open`, or with
  `form-only` the form, which says `part-form-close`: the shelf, the *All parts* table and
  `maintenance-parts-list` each show the form below the part (`MsPartPurchase.start()` is gone).
  `maintenance-parts-list` takes `rows`, `form` and `linked` from a host and reports `part-form-changed`,
  `parts-changed` and `part-open`; the panel uses it for *All parts* when `narrow` or `tight`.
  `ms-date-field compact` is a one-line date field (text plus Home Assistant's picker behind a button),
  `month-end` reads month and year as that month's last day, and `invalid` tells a form not to book.
- A part has `alt_gtins` (#294): `part/create` and `part/update` take the list, `helpers/parts.gtin_key`
  (twin `helpers/part-codes.ts`, vectors `part-code-vectors.json`) is the 14-digit form two barcodes are
  compared by, and `parts/overview` rows carry `fleet`.
- `task/complete` takes `done_by` and `keep_turn` (#293); a history entry may carry `stood_in_for`, and
  `users/list` marks shared devices with `is_shared_device`. The rule is `helpers/assignees.keeps_turn_for`
  with its twin `helpers/stand-in.ts`, both reading `stand-in-vectors.json`.

## [2.125.1] - 2026-11-23

Lists that hold still while they load, readable rows under the pointer, a calendar that reads well in a narrow
card, and two suggested setups that are found again.

### 🐛 Fixed

- **Complete and Skip no longer flash as labelled buttons.** With the row actions set to icons, a list was first
  drawn with the labelled buttons and changed to the icons a moment later: each time the panel was opened from
  another Home Assistant page, and on every load of a dashboard with the task card. The due dates beside them
  jumped up to 146 px and the rows below moved. Panel and card now start with the style the browser last saw.
- **The page holds still while it loads.** The budget tiles are there with the first draw instead of pushing the
  counts aside a moment later. A dashboard card draws its rows together with their document chips, so rows no
  longer grow after the fact. The Today tab's rows no longer shrink by 2 px after the switch.
- **A long list keeps its columns while it scrolls.** The due date no longer jumps when a "completes itself" row
  scrolls into view, and at 1440 px the area chips are no longer cut mid-word: a long task name wraps first.
- **Hover colour.** Rows under the pointer turned solid blue with unreadable text in the calendar, the task card,
  the quick-action dialogs and the section cards. They get the light tint the rest of the panel uses.
- **All objects.** The red overdue dot no longer sits on the task count. The count keeps its line: beside a short
  name, under a long one.
- **All parts.** The table fits the panel: part names and the tasks that use a part wrap, so the last column is
  no longer pushed out of view.
- **Calendar on a phone and in a narrow card.** An entry shows the task first, with the object and the overdue
  days underneath, and the status as an icon. Four tasks of one dishwasher read as four identical lines before.
  The forecast pill stays on one line.
- **Task page.** A label that takes two lines no longer pushes its value below the neighbouring tiles, and on a
  phone the seventh tile fills its line. A task made due by a sensor shows the forecast date and days in the
  first two tiles instead of two dashes. The task's name is set as the page's title.
- **Suggested setups: Uconnect cars on a translated system.** The integration now names its sensors through
  translations, so on a non-English system the service countdown in days and the oil life were no longer
  recognised. Both are found again; existing installs were not affected.
- **Suggested setups: Proxmox VE Custom.** The HACS Proxmox integration moved to its own domain
  (`proxmoxve_custom`) in 6.0. Its storages get the "Storage Cleanup" suggestion again. Tasks that were already
  set up keep working, the entity ids did not change.
- **Slovak wording.** The idle trigger reads *nečinnosť* instead of *pokoj*, the state timeline says *nedostupné*
  for an unreachable entity, and the rotation-by-weekday hints no longer repeat *pripadne*.

### ✨ Changed

- **One green for Complete.** The check in the task card and the button in the completion dialog are green like
  in the panel and on the task page (they were the theme's blue).
- **Calendar controls.** The window chips read in the profile's language like the chart ranges (*+7T*, *+1J* in
  German; they were *+7d*, *+1y* everywhere). The two filters are Home Assistant menus instead of browser
  selects, as is *Link a document…* on the task page, where picking a document now links it at once.
- **Grouped by object**, the rows no longer repeat the object's name in a column of its own.
- **All objects, All parts and All areas** have one back arrow: the header names the page and the way back.
- **Phone:** the *Group by* and *Sort by* chips carry an icon and the choice, which saves a toolbar line.
- **Figures and words in the lists.** A reading counted in seconds, minutes or metres shows as hours or
  kilometres (*135 / 0 h* instead of *484,512 / 0 s*); the task's page keeps the sensor's unit. A task type of
  your own reads with a capital (*Lubrication*). The battery list's unit reads in your language instead of *pcs*.
- **German:** *Fälligkeit zur Uhrzeit* and *Aktionen beim Erledigen* instead of the half-English labels under
  *Settings → Features*, and *Aufgabe* where a few texts said *Task*.
- **Dashboard strategy.** The overview shows the counts once (in the sidebar on a wide screen, above the list on
  a phone) and with the panel's status icons instead of emoji.

### 🔧 Developer notes

- The row-action style is kept per browser (`msp-row-action-style`, written on a successful settings read only) and
  the object cache carries the feature flags, the budget and the list references, so the first draw already has
  its final shape. The task card waits up to 600 ms for documents and user names before its first draw.
- The virtual list's sizer row carries the longest object name, the three longest task titles and both action
  variants, so the column tracks no longer follow the rows on screen. Every `.task-table` template reads its
  object column from `--ms-object-track`.
- The calendar card's narrow layout is a container query on the card (560 px), not a media query on the window.
- `glanceUnits()` (renderers/progress.ts), `taskTypeLabel()` (styles.ts) and the locale key `unit_pieces` in all
  23 languages.
- `helpers/signatures/cars.py`: Uconnect's `days_till_service_needed` and `oil_life` beside the former id
  suffixes. `helpers/signatures/home_it.py`: new entry `proxmoxve_custom`; the `proxmoxve` entry stays for
  versions before 6.0.
- Catalog re-verified against the current sources of Generac, Blueair, MCZ Maestro and Stiebel Eltron ISG (moved
  or reshaped source files, same entities). 289 integrations / 604 verified signatures.
- Tests: `tests/test_signature_drift_2026_11_23.py`, `frontend-src/__tests__/prod-look-2026-11-23.test.ts`.

## [2.125.0] - 2026-11-22

A reminder for the due date itself, quiet hours per day, to-do lists per object and per person, rotation by
weekday, a rule for "nothing happened for days", new template tasks and Slovak.

### ✨ New

- **Due today** (#280, discussion #283). On the due date itself the reminder says *"Bins for Kitchen is due
  today"* instead of *"due in 0 day(s)"*. It has a text of its own (*Own notification texts → Due today*; without
  one the task's due-soon text is used) and goes out once on that day, whatever the due-soon repeat interval, also
  with *notify once*. A lead-time reminder of 0 days counts as it, so the due day gets one ping, not two. Bundles
  and the quiet-hours summary say *(due today)*.
- **`{days_since}`** in own notification texts (discussion #282): the days since the task was last done.
- **Other quiet hours on some days** (discussion #277). Pick the days (Saturday and Sunday by default) and their
  own start and end. Such a day's morning ends and its evening starts at its own times.
- **To-do lists of an object and of a person** (#273). The object dialog sends its tasks to its own lists, before
  the default lists. *Settings → General → People's own to-do lists* gives each person a list: their tasks go onto
  it too, and a tick there completes the task as them. The task editor has a to-do row of its own.
- **Rotation by weekday** (discussion #284). Each person gets a row of weekday chips; the task goes to whoever's
  day its due date falls on. A rotating task's page lists the next turns with their weekday (*Fri, Nov 20 · Anna*),
  for the other rotations too, and the calendar shows each coming date's person. With *My tasks* it keeps your own
  turns, up to five of your own dates however many of the others' lie in between.
- **Nothing happens for days** (discussion #275). A sensor rule that makes the task due once an entity has not
  changed for N days, or, as a kind of its own, once it has been unavailable that long.
- **New template tasks** (discussion #85, thanks jose1711): kitchen care (wood cutting boards, kettle, coffee
  grinder, toaster crumb tray, hood carbon filter, fridge water and carbon filters, medicines), surge protectors,
  bed frame screws, toothbrushes, a hot dishwasher cleaning cycle, outdoor light covers and wall cracks. Objects
  made from these templates are offered them once.
- **Slovak** (#287, discussion #285, thanks jose1711) as the 23rd language, translated and reviewed by a native
  speaker: config flow, panel and cards, notifications, logbook, calendar, voice responses, region names and the
  template catalog.

### 🐛 Fixed

- **Garmin's Body Battery in the battery fleet** (#286). Its percent sensors were taken for batteries by their
  name.
- **Suggested setups in your language** (#287, thanks jose1711). The dialog named its tasks in the server's
  language, so a profile in another language got English names next to a translated template gallery. The
  suggestions, their preview and the tasks they create now use your profile language.

### 🔧 Developer notes

- Due today: `notification_manager.reminder_kind` returns `due_today`, sent once per day (`_due_today_sent`); its
  own text slot falls back to the due-soon text.
- Quiet hours: four settings `quiet_hours_weekend_*` (days 0 to 6, default Saturday and Sunday).
- To-do lists: `mirror_todo_entities` on the object, `todo_person_lists` in the settings (user id to list).
- Rotation: `rotation_strategy: by_weekday` with `weekday_assignees` (seven entries); the person on duty is derived
  from the due date on every read (`helpers/rotation_turns.py`). The task summary's `upcoming_turns` go on until
  everybody on the rota has five dates (at most 35); the task page lists six.
- Idle rule: trigger type `idle` (`trigger_idle_days`, `trigger_idle_mode` `no_change` or `unavailable`),
  `entity/triggers/idle.py`, config and options flow steps `trigger_idle` / `opt_trigger_idle`.
- `integration_setups/discover`, `/preview` and `/adopt` take an optional `language` (the asking user's).
- Battery fleet: `body_battery` in the name heuristic's exclusions.
- Slovak: `translations/sk.json`, `frontend-src/locales/sk.json`, `assist_sentences/responses/sk.json`; `sk` in
  `SUPPORTED_LANGS`, `langToLocale` (`sk-SK`), the notification language lists, `PANEL_TITLES`,
  `DECIMAL_COMMA_LANGUAGES`, `_BUY_NAME_TEMPLATES`, the in-python string tables, `templates_i18n.py`,
  `TEMPLATE_CATEGORIES` (`name_sk`) and `data/regions/names_i18n.json`; `scripts/add_locale_key.py` knows it.
- Tests: `tests/test_github_round_2026_11_19.py`, `frontend-src/__tests__/github-round-2026-11-19.test.ts`,
  `tests/test_integration_setups.py` (45 mutations RED).
- Docs: paths through Home Assistant's tools read *Settings → Tools* (*Developer tools* before 2026.8). The
  screenshots and GIFs were retaken on a demo with five weeks of recorded sensor states (`e2e/demo-history.mjs`,
  `docker/demo_history_fixture`; docs tooling only).

## [2.124.1] - 2026-11-17

Sensor cleaning on Roborock and Xiaomi robots.

### 🐛 Fixed

- **"Clean Sensors" on a Roborock or Xiaomi Miio robot fell due far too early.** The robot counts its sensors'
  cleaning cycle down from 30 hours, and the suggested task opened with 24 hours left, after 6 hours of cleaning.
  It now opens with 6 hours left. A task already set up from the suggestion is moved to the new point once, at the
  next start; a threshold you changed yourself stays as it is.

### 🔧 Developer notes

- `helpers/signatures/vacuums.py`: roborock `sensor_time_left` (python-roborock `SENSOR_DIRTY_REPLACE_TIME` =
  108000 s) and xiaomi_miio `sensor_dirty_left` (python-miio `sensor_dirty_total` = 30 h) get `below_hours=6`.
- `helpers/catalog_heal.py` `_healed_lead_time_trigger`: a threshold trigger on exactly those countdowns whose lower
  bound is the old 24 h in any duration unit (Xiaomi reports seconds) gets 6 h in that unit.
  `helpers/signatures/_model.py` `DISPLAY_UNIT_FACTORS` (was local to `_threshold_for`).
- Tests: `tests/test_catalog_heal.py`, `tests/test_github_round_2026_11_17.py` (7 mutations RED).

## [2.124.0] - 2026-11-17

One e-mail for several parts, and a due bar for every calendar schedule.

### ✨ New

- **Several parts in one order e-mail** (#265). A part whose link is a `mailto:` address opened an e-mail for that
  part alone. On an object with two or more such parts, each now has a tick box in *Parts & consumables*; the ticked
  parts go into one e-mail per supplier address, each with its amount, vendor and part numbers. A link's own subject
  and text stay, with the parts listed below the text. Once the e-mail is open, its parts are unticked again.

### 🐛 Fixed

- **Tasks on a calendar schedule had no due bar** (#274). A task on *Nth weekday*, *Day of month*, *Weekdays* or a
  calendar showed its days left in the task list but no bar under them, and none on its own page: the bar ran over
  the task's interval, and these have none. It now runs over one cycle of the schedule: a month, a year for a task
  limited to one month, the shortest gap between the chosen weekdays, the usual gap between a calendar's events.

### 🔧 Developer notes

- Task summary: `cycle_days` (`Schedule.span_days()`, the length that caps the warning window too) for a calendar
  kind without a trigger, else null. `helpers/interval.ts` `cycleSpanDays()`; the overview row and
  `renderDaysProgress` run the bar over it.
- Part payload: `order_lines` (`helpers/parts.py` `order_lines`) for a part with a `mailto:` link, else null.
  `helpers/order-mail.ts` (`orderMails`, `mailAddress`, `isMailOrderPart`). Frontend locale keys `part_mail_pick`,
  `part_mail_order`, `part_mail_clear`.
- Signature drift (#276): Generac names a new install's sensors after the device since its October update; the
  run-time sensor still ends in `_run_time`, so the suggestion holds for both namings (tested). Probes:
  `entity_key = "run_time"`; maestro_mcz reads `maestro/models/model_definitions.py`. Both entries re-verified;
  `tests/test_catalog_2026_09_c.py` accepts a re-verified date.
- Timelapse: the migration comparison leaves out an archive made after the export, like history. The retention sweep
  ten minutes after a start fell between the export and the comparison (the weekly runs of 2026-10-19 and 2026-11-02,
  and a manual one on 2026-11-17).
- Tests: `tests/test_github_round_2026_11_17.py`, `__tests__/github-issues-2026-11-17.test.ts` (18 mutations RED).

## [2.123.1] - 2026-11-16

Texts that read in English after an update.

### 🐛 Fixed

- **New texts read in English until the page was reloaded.** After an update, a card loaded before it kept running
  next to the panel loaded after it, and the panel used the card's older table of the language: every text the
  update added read in English and a reworded one as before, although the translations were complete. Each version
  now reads its own table; an older one only fills in until it has arrived.
- **The panel asks for a reload when part of the page is older.** Restarting Home Assistant does not replace what an
  open page has loaded. The panel now says when an older part of Maintenance Supporter still runs in it, with a
  button to reload. While the update waits for the restart, the restart notice stays the only one.

### 🔧 Developer notes

- `helpers/locale-core.ts`: tables per bundle version (`window.__msLocales.byVersion`, read first by `t()`), fetches
  per version (`<lang>@<version>`), `storeFrom` records which version created a shared table, `windowMixesVersions()`.
  `helpers/bundle-version.ts`: every bundle adds its version to `window.__msBundleVersions`; `otherBundleVersions()`.
- Frontend locale key `mixed_versions_banner`.
- Tests: `__tests__/locale-version-skew-2026-11-16.test.ts` (13 mutations RED); `i18n-loader.test.ts` follows the
  per-version tables.

## [2.123.0] - 2026-11-15

More of the task page's charts show what the rule watches.

### ✨ New

- **An AND/OR rule shows its result and every condition.** A rule made of several conditions had no chart at all.
  Its result now comes first ("all are needed" or "one is enough": when the task was triggered), with each
  condition under it and a condition's sensors indented below. Where the result held, a pale frame lies across
  the conditions, so which of them held at that moment reads at a glance. A condition that counts up until the
  service (a counter, a runtime) says so instead of a bar.
- **A rule on several sensors shows its result too.** Above the sensors that reported, the result line says
  when the task was triggered, and a pale frame marks it across the sensors.
- **A threshold on a code is a timeline.** A rule like "error code = 3" or "mode ≠ 0" was a line with a target
  line; it is now drawn like a state: red while the code applies, hatched while the sensor could not be reached.
- **A runtime rule shows the hours per day.** Its chart was a straight line from 0 at the last service to the
  hours now. It now shows bars of how long the device ran each day, the services marked, the mean per day and
  how long until the target at that pace.

### 🐛 Fixed

- **30 days, 90 days and a year drew the same chart.** The recorder keeps about ten days of states. Before them
  the timeline now fills in from the task's own record (its trace and history, back to the day the task began),
  marks where the recorder's states begin, and shows the single sensors as "no data" there. A range that would
  show nothing a shorter one does not is switched off and says from when there are data; the line charts do the
  same.
- **A state rule's sensor rows show no small trend line.** Over days it was a flat line with a stroke at its end;
  the timeline below says the same clearly. The panel no longer loads the data for it. The same goes for a code
  threshold and a runtime rule.
- **"after 3 Tage" read wrong in German** (and in Polish, Czech and Finnish) when an alert lasted days.
- **A restart no longer ends a low battery's episode.** The battery fleet read before Battery Notes, ZHA or MQTT
  had added their entities, dropped those batteries as gone and forgot that they were low: the fleet task read fine
  for a moment at every restart, and a battery at 22 % came back as not low. A battery whose entity is registered
  but has no state yet now stays low, with its name, type and count.
- **A completion while its object reloads counts fully.** A completion that consumes a part can reload its object
  (the buy reminder); a second completion in that second, from the panel's bulk complete, a phone's Complete button
  or an NFC tag, either failed ("Coordinator not found") or left the rule's hours, count or baseline in place, and
  the task came back triggered. These now wait for the object, and the rule starts fresh.
- **A second tap after such a reload is the same completion.** It was recorded again, with its parts consumed twice.
- **The weekly digest and the warranty reminder are made up after a start that missed 08:00.**

### 🔧 Developer notes

- `task/trace` answers the task's `created_at`.
- `helpers/state-timeline.ts`: `AlertRule` covers states and numbers (`isDiscreteThreshold`, `conditionRule`),
  `combineSegments` (an unreachable sensor keeps its last state), `ownEpisodes(..., keepOpen)`; the result line
  reads the task's status sensor (`sensor_entity_id`) where the recorder has it.
- `<maintenance-runtime-bars>` and `helpers/runtime-days.ts`; `rangeAddsNothing` (chart-utils);
  `drawsItself` / `hasTrend` (sparkline.ts) decide what the panel loads.
- Frontend locale keys for the result line, the band, "no data", counting conditions and the runtime footer;
  `timeline_unknown_sensor` removed.
- Deferred findings of the bug audit of 2026-11-14 that a real install hits: S9-4 (`latched_without_state`, latch
  entries keep `name` / `type` / `quantity`), A9-1 (`clear_trigger_runtime` when no task sensor runs the triggers;
  `helpers/object_ready.py` for the WS actions, the services, the notification buttons and NFC), A9-4
  (`_recorded_tap_age`), L9-7 (the morning pass keeps its day in `maintenance_supporter.daily_jobs` and is made up
  two minutes after a start). Tests: `tests/test_bug_audit_2026_11_14_b.py` (13 mutations RED).

## [2.122.0] - 2026-11-15

An on/off sensor rule as a timeline, and a history that names the sensor.

### ✨ New

- **A state rule that fires once is a timeline.** A rule like "an update is offered", a problem sensor or a door
  left open was a line on a 0 / 0.5 / 1 / 1.5 axis, for the rule's first sensor only, and an eight-minute alert on
  a 30-day axis was a hairline at its edge. Each sensor that reported now has a bar on a time axis, red where it was
  in its alert state and never narrower than a few pixels; the quiet ones fold into one line. A line on top says
  the newest report in words: when, which sensor, an update's version and how long until it was fine again.
- **Short alerts are enlarged.** When the alerts are too short to read at the chosen range, the hours around the
  newest one are drawn again, enlarged: the alert, the time the device could not be reached (a router rebooting to
  install) and the tick where the task was done.

### 🐛 Fixed

- **A rule that fires once shows no "0 / 1 · 0 %".** The progress bar said nothing the badge does not say.
- **A change count's axis has whole numbers.** It read 0 / 0.5 / 1 / 1.5 too.
- **The history names the sensor of a rule on several.** Two routers' updates both read "8.51 available, 8.25
  installed".
- **An automatic completion says what ended it.** A completion the rule recorded by itself names the sensor, an
  update's installed version and how long after the report it came.

### 🔧 Developer notes

- A firing's `trigger_change` carries `entity`; a state rule's automatic completion keeps a `trigger_change` of its
  own (`entity`, `state`, `installed`, `latest`) through `async_auto_complete_on_recovery(..., change=)` and
  `complete_maintenance(trigger_change=)`. An import keeps both keys.
- `<maintenance-state-timeline>` (components/state-timeline.ts) loads the rule's sensors with one
  `history/history_during_period` call; its logic is in `helpers/state-timeline.ts`. `spanText` moved to
  `helpers/span-text.ts`.
- 16 frontend locale keys (`timeline_*`, `trigger_update_installed`, `trigger_update_offered`,
  `trigger_after_report`).
- Tests: `tests/test_state_timeline_2026_11_15.py`, `__tests__/state-timeline-2026-11-15.test.ts`.

## [2.121.2] - 2026-11-15

The findings of the bug audit of 2026-11-14.

### 🐛 Fixed

- **A copied or replaced object's tasks start today.** *Duplicate* and *Replace* kept each task's day of creation,
  which is where a task that was never done counts from: the successor of a pump bought last year was ten months
  overdue the moment it existed, with a reminder to match.
- **What is on order stays on order.** *Replace*, the hand-over of a shared part when its owner is deleted, and a
  backup and restore left an open order behind: the part was no longer *On order* and its buy reminder came due
  again. Undo of a completed buy reminder brings its order back too.
- **The shopping list follows an order.** *Ordered…* on a part whose buy reminder already existed left *Buy …* on
  the shopping list, and *Cancel order* did not bring it back.
- **The receipt of an order books what was ordered.** Completing the buy reminder from the phone, the to-do list,
  a button or by voice booked the part's usual restock amount, 5 for an order of 2.
- **A delivery counted by a restock ends the wait for it.** A part still low after the parcel was counted stayed
  hidden until the day the parcel had been expected.
- **A moved part keeps its documents.** A manual attached to a part in the panel stayed on the old object, and a
  part handed on at its owner's delete lost it with the owner's documents.
- **A part move re-points every link to it.** A task that had moved onto the object owning its part kept a link
  the move did not see, and its next completion reported a broken part link.
- **A buy reminder stands on the shopping list once.** The fix in 2.121.1 never applied: with one family list for
  both, the to-do mirror still added every buy reminder beside the shopping sync's row.
- **A shopping row whose removal failed is removed later.** A list that refused the removal kept *Buy …* for good.
- **A reminder completed during the quiet hours leaves the phone.** When the next cycle's reminder was only held
  for the morning, the old *overdue* push with its *Complete* button stayed on the phones overnight.
- **A rotation tells the next person.** Completing a rotating task whose next turn was due at once sent that
  reminder to the person who had just done it, and the next person heard nothing.
- **The completion notice stays after the phone's *Complete* button.** It was taken off again right after it went
  out.
- **A snooze brings the reminder back.** *Snooze* only muted: a status announced once (*triggered*) never came
  back, and the default four hours changed nothing against a repeat of 12 or 24.
- **The morning summary leaves once its tasks are done.** It waited for tasks of earlier summaries as well. A
  place's arrival message now leaves once its tasks are done too.
- **A task on several weekdays is not *due soon* all the time.** *Mon, Wed, Fri* counted as a weekly cycle, so the
  default warning kept it *due soon* for good, with a reminder after every completion. A yearly *day of month*
  pattern (one month only) got a warning of at most 29 days; it now gets the one you set.
- **A task on a calendar entity stays overdue.** Overdue for more than 60 days, it lost the event it was due on and
  read *due in 304 days* with nothing done.
- **A schedule that can never come due is refused.** *On weekdays* without a day was saved and never came due; the
  task dialog blocks it now, and the task commands refuse it like a time-based task without an interval. A
  one-time date sent beside the schedule is kept.
- **The next dates of a monthly task never done start from its day of creation.** One made on the 31st showed the
  30th.
- **The calendar's range ends before its end.** Asked for today, it also returned tomorrow's tasks.
- **Voice: a note and a purchase keep the panel's permissions.** *Add a note* and *I bought …* wrote for every
  account, also where the panel refuses those writes. A voice satellite without a signed-in user still may.
- **Voice: a name inside a longer word comes second.** *Descale on the washer* also fitted the dishwasher, and the
  suggested *Descale on Washer* was ambiguous again.
- **Voice: a long list says that more follow.** *12 tasks need attention* named eight and stopped.
- **The history CSV writes a negative reading as a number.** *-5* became a text cell a spreadsheet leaves out of
  sums.
- **A CSV saved with semicolons imports.** A file a spreadsheet saved in a comma-decimal language went to the JSON
  importer, which refused it.
- **The completion dialog belongs to the task you tapped.** Opened for a second task while it was still loading, or
  from a link while it was open for another, it showed the second task with the first one's parts and fields, and
  the save booked the wrong parts. *Complete* in a card's quick actions could do the same after the dialog was
  closed and another row opened.
- **The completion dialog and *Bought…* start from the ordered amount** when the part has an open order.
- **A panel or dashboard opened right after a restart loads fully.** In the seconds before the integration answers,
  the panel came up with the classic editor, no budget, groups or views, and a card without its settings, until
  something reloaded them. It now loads again once the connection is ready, and a live list lost during an outage
  comes back after it.
- **Settings changed elsewhere reach an open dashboard** after its connection comes back.
- **A task's page lists its own documents.** Two tasks of different objects clicked in quick succession could show
  the first one's documents on the second, and attach them there.
- **An open part form closes when you go to another object.** Saved there, it created the part on the wrong object.

### 🔧 Developer notes

- `SentMarks` carries a fourth mark, the pushes under the task's own tag; `clear_and_dismiss(since=)` keeps the
  new marks and takes the old push off when only a hold or a bundle happened.
- `nested_schedule_refusal` (helpers/schedule.py), new exception key `weekdays_need_a_day`, new voice responses
  `not_allowed` and `and_more`.
- `DocumentStore.async_follow_parts`, `portable_order`, `ordered_packages`; a copied or replaced object carries
  `template_since` (the day its original got the template's tasks) for the template review.
- An object's Store is cached once it has loaded (a failed load left an empty instance cached).
- Frontend locale key `weekdays_required`.
- Tests: `tests/test_bug_audit_2026_11_14.py`, `__tests__/bug-audit-2026-11-14.test.ts`.

## [2.121.1] - 2026-11-14

The rest of the bug audit of 2026-11-08 (the findings rated Low), and a suggested setup that follows a
change in its integration.

### 🐛 Fixed

- **A task its sensor triggered can be completed inside its completion window.** *Not earlier than N days before
  it is due* looked only at the date, which for a sensor task is its safety interval: a counter task triggered on
  day 100 of 365 was refused as too early from the panel, the to-do list, voice and the button, and its reminder
  lost the Complete button.
- **A sensor that fires again right after it recovered is a new episode.** With *Record the task as done* on
  recovery, a sensor that reports only changes (a problem code: 1, 0, 1 within minutes) read OK for the ten minutes
  after the automatic completion although it had fired again.
- **A reminder that listed several tasks leaves the phone once none of them needs doing.** An object's bundle
  (*3 tasks need attention on Pool*) and the quiet-hours summary stayed after every task in them was done or its
  sensor had recovered.
- **A "due in 3 days" reminder leaves when the day it named has moved.** Postponed by two weeks, or with a new
  schedule, the phone kept the reminder for the old date.
- **A to-do row that could not be removed is removed later.** A list that was not loaded yet at a start, or a
  cloud list that was unavailable, kept the row for good: the mirror forgot it although the removal had not
  happened. It now forgets a row only once it is off the list.
- **A buy reminder no longer stands twice on the shopping list.** With one family list as both the default to-do
  mirror and the shopping list, every buy reminder was added by both. The mirror leaves the shopping list to the
  shopping sync.
- **A place's arrival reminder carries each task's facts in its event.** With due tasks of several objects at one
  place, the event's `tasks` came without reference, priority, labels and notes.
- **Voice: an article is no name.** *Change a filter* picked *Filter A* over *Filter B* and completed it. A letter
  that is a word of the language (*a*, French *l'*, Italian *i*, Portuguese *o*) names a task only as the last word
  spoken (*filter A*).
- **The template review offers no change towards a duty the template does not create in your home.** Where a
  roadworthiness test is not required, the review offered to turn the reminder into a manual task, ticked.
- **Choosing the device later moves the wiring of a replaced object.** *Replace* with *no device yet* left the
  successor's sensor rules and reset actions on the retired unit, and choosing the device afterwards in the
  object's settings found nothing to move away from.
- **The device-link repair's *Relink* moves the wiring too.** It wrote only the link, so every sensor rule and
  completion action stayed on the vanished device.
- **The missing-entity repair keeps what a combined rule said itself.** Removing an entity that left one
  condition demoted the rule and dropped *Record the task as done on recovery* and the detail shown with the task.
- **Deleting the last object cleans up after itself.** Its reminder bookkeeping, the reminders held for the quiet
  hours and its trace stayed in storage, for a reinstall to pick up.
- **A battery without a sensor is judged by the cells it holds.** With *Ask which cells* on, a note *AA* holding
  rechargeables came due like disposables, and a note for rechargeables with disposables put in never did.
- **Done buy reminders no longer use up an object's tasks.** Every purchase leaves a done reminder that is
  archived later, and archived tasks counted against the 200 an object may have: a pool with five chemicals bought
  monthly was full after about three years, and a low part then got no reminder. Archived tasks no longer count
  (the archive has its own, wider bound).
- **The trace says what *Last performed* was before an edit.** It read *— → 1 Nov* for a task done on 1 Oct,
  because it looked at the object's settings and not at where the date is kept.
- **Fujitsu Airstage: *Filter Cleaning* counts the auto mode again.** Since its version 1.10.0 the
  integration reports the auto mode as *heat/cool*, a state the suggested setup did not count, so every
  hour the unit ran in it was missing from the 100 hours. Both spellings count now, and a task you set
  up from the suggestion is widened by itself (one you changed the states of stays as it is).
- **Sections of the task dialog no longer fold shut while you edit them.** Clearing the only value in *Adaptive
  scheduling*, *Phases* or the shared-parts section closed it with the cursor inside.
- **A new task's *Copy a task* and template lists are fresh each time.** They were kept for as long as the
  panel stayed open: a task created a minute ago was missing, an edited one copied its old values, and one failed
  load showed nothing until a reload.
- **The Trace tab cannot show another task's cycles.** Going back and forward quickly could put the earlier
  task's answer on the later task's page.
- **The calendar card no longer overwrites an update that arrived while it loaded**, and **the task card keeps
  the document chips of two loads that overlap.**
- **The object's quick actions refresh after an action in the task's.** Completing, skipping or deleting in the
  dialog opened on top left the object's list with the old status underneath.

### 🔧 Developer

- `MaintenanceCoordinator._window_open` is the one completion-window check (a live trigger counts as due).
- `BaseTrigger.reset()` keeps `_recovered_since_reset` when the rule is on the normal side at the reset.
- `NotificationManager._group_pushes` (persisted) knows the tasks behind a bundle's and the quiet-hours summary's
  tag; `_async_dismiss_tag` is the one dismissal. A lead reminder's `_on_phones` value is `lead:<due>`.
- `helpers/todo_mirror.lists_for`; `TodoMirror._remove_item` and `async_todo_remove_item` return whether the row
  is off the list.
- `helpers/entry_tasks.task_room` is the one count of the tasks an object still takes (tests patch
  `helpers.entry_tasks.MAX_TASKS_PER_OBJECT`); `MAX_STORED_TASKS_PER_OBJECT` bounds the archive.
- `helpers/device_swap.predecessor_device_ids`.
- Weekly signature drift check: aquarea (2.14.0 split `definitions.py` into a package, the pressure sensor
  unchanged), ttlock (the lock entity restores its state, still one per lock) and fujitsu_airstage (above)
  re-checked against their sources; `helpers/catalog_heal._healed_state_set_trigger` widens adopted triggers.
- CI: both CodeQL steps on v4.39.3, and Dependabot moves them in one pull request (`groups` in
  `dependabot.yml`): CodeQL does not run with its steps on different versions.

## [2.121.0] - 2026-11-14

### ✨ New

- **A language of their own for the notifications** (#251, thanks @agusluques). The panel follows each person's
  language, the notifications Home Assistant's, and in some homes the people who get them read neither. Settings →
  Notifications → *Notification language* (or the options flow) sets the language of their titles, messages and
  buttons, the test push included; *Home Assistant language*, the default, keeps them as they were.
- **Tasks can word their own notifications** (#252, thanks @agusluques). *Own notification texts* in the task
  dialog's Notifications section has a title and a message for due soon, overdue, triggered and completed: "Bins
  tonight" says more than "Maintenance due soon". An empty field keeps the standard text, the standard texts'
  placeholders work (`{task}`, `{object}`, `{days}`, `{due}`; `{detail}` for what the sensor rule shows with the task, `{reason}` and
  `{person}` for a completion), and the buttons stay. A text whose placeholders come out empty keeps the standard
  one. Saving the texts reloads nothing. Bundles and the quiet-hours summary list several tasks and keep the standard
  texts; the title prefix still goes in front.

- **Ordered now, received later** (#261, thanks @pkolbus). Buying online is two moments: the order, and the
  parcel days later. *Ordered…* on a part's row records how many and, if you like, the expected delivery day. The
  part then reads *On order: 2, expected 20 Nov*, its *Buy…* reminder (the open one, or a new one) waits until
  that day instead of sitting on today's list, and the shopping list drops it. Completing the reminder, *Bought…*
  (the ordered amount is prefilled) or a restock is the receipt: it books the stock and closes the order. *Cancel
  order* takes it back.
- **Move a part to another object** (#262, discussion #256, thanks @pkolbus). Edit the part and choose *Move to
  another object*: it goes with its stock, an open order, its manual and the links of every task that uses it. The
  old object's tasks keep using it, now shared from the new one, and the history still knows where its parts came
  from. Deleting an object that owns shared parts now says before the delete which parts move to which object.
- **Order a part by e-mail** (#265, thanks @Armsp0). A supplier without a web shop: put a `mailto:` address (or just
  the address) into the part's link field. The part's name then opens a new e-mail with the part as the subject and
  the amount, vendor and part numbers as the text.
- **The history as a spreadsheet** (discussion #253, thanks @tyler78). Settings → Import / Export → *Export history
  (CSV)* writes one row per history entry: object, task, local time, type, reference number, who, cost, parts cost,
  duration, reading, feedback and notes, for the selected objects and an optional date range. The `export_data`
  action writes the same with `format: history_csv`.
- **A sensor rule may hold for up to 30 days** (#255, thanks @EcoHeliGuy). *For at least* took a day at most;
  "above 3 °C for 15 days", to get past the last frost, did not fit. A threshold or state rule now holds for
  up to 43,200 minutes, and a long hold is said in days and hours, to the minute, below the field, in the
  rule's sentence, the chart's legend and the options flow (21600 = *15 days*, 125 = *2 hours 5 minutes*),
  and when the hold began is kept across restarts as before. *Done when … for at least* stays at a day: that
  wait starts over with a restart.
- **The complete action can book a backfill's parts** (discussion #264, thanks @jcauble and @lukamaga).
  `consume_parts: true` books the task's linked parts for a completion entered with `completed_at` in the past; a
  current completion books them anyway.

### 🐛 Fixed

- **A reminder rounds the reading it shows.** The value of *Show with the task* was written with six
  significant digits, so a reminder ended in `0.123457`, `21.4568` or `1.23457e+06`, and a reading an
  integration reports as text (`21.456789`) went out as it came. A reminder is read at a glance: a number
  now has two decimals at most (two significant digits below one), no exponent, and the decimal mark of the
  notification language; numbers with a decimal comma are listed with `; `. The to-do list follows Home
  Assistant's language, the panel and the card write the number in your own number format. The notification
  event keeps a decimal point, for automations that read the number. The history is where one looks things
  up: the note of an automatic completion (*sensor recovered (…)*) holds the reading to four decimals and
  shows it in your number format. The budget event carries `spent` and `budget` to the cent instead of
  `123.45000000000002`.
- **A reminder writes its due date out.** *Due soon* ended in *(Due: 2026-11-20)*. It now reads *November 20*
  or *20. November*, as the notification language writes a date, with the year only when it is not this one.
  `{due}` in a task's own text gets the same; the notification event keeps the ISO date in `next_due`.
- **The calendar shows the coming dates of weekday schedules** (#266, thanks @aam1972). A task on *Mon, Wed, Fri*
  showed only its next date in the Calendar tab and the calendar card, while a task every 7 days showed its next
  five. The dates of weekday, nth-weekday, day-of-month and calendar schedules now come from the schedule engine,
  the same that fills *Next dates* in the task dialog.
- **Battery rows say which room** (discussion #267, thanks @Se7enair). With Home Assistant's naming a device is
  often just *Radiator valve* in every room, and the battery roster listed a column of identical names. Each row
  now shows the device's area beside its name; the sensor's due lists and the voice answer put it in front.
- **A state rule counts what its sensor did while Home Assistant was down** (#254, thanks @DUC750). A washer's
  drum clean reminder that went on during a restart left its task OK for three days: the start only read the
  sensor, and a state that is already on is no change. The rule now keeps the last state it saw and counts the
  change at the start. A sensor that already read so before the restart (a task completed while it still read on)
  stays as it is, and a hold window (*for at least* minutes) starts with the start.
- **A dashboard that stays open keeps updating after Home Assistant restarts** (#258, thanks @randomletters).
  Since 2.120.0 the cards on a page share one subscription. After a restart the browser asked for it again before
  the integration was loaded, the answer "unknown command" ended it without a word, and a kiosk kept its list: a
  task that fell overdue never showed. The subscription now subscribes again after every reconnect and keeps
  trying until the integration answers. The panel's does the same.
- **A task that needs its sensor and its interval is not overdue while the sensor has not got there** (#260,
  thanks @pkolbus). With *Trigger and interval (both required)* the status stayed OK, but the due date was the
  interval's alone, so the card, the rows, the task page and its bar, the due sensors and Assist said "30 days
  overdue". The task is now due at the later of the two: the sensor's predicted date when there is one, the
  interval's date while it lies ahead, and no date after that (only the sensor can tell then). Once the sensor
  fired, it is due from that day. The calendar puts it on that date, and the lead reminders ("due in 3 days")
  wait for the sensor.
- **The repair for spare parts moved to another object no longer points to a move in the panel** (D#256, thanks
  @pkolbus). There is no such action; the repair says which object took the parts and why.
- **A task that completes itself has no Complete button on the phone either** (D#250 follow-up, thanks
  @tracymckibben). 2.120.0 told the rows of the panel and the card, but the reminder of a robot vacuum's empty water
  tank still offered Complete and Skip. It now offers Snooze only; the dishwasher filter, a counter, keeps its
  buttons, and so does a task due by its safety interval.
- **A rule with an AND and an OR side said "completes itself" too often.** 2.120.0 treated every compound rule as
  one that ends by itself. Now an AND rule does when one of its conditions can end, an OR rule only when all of
  them can: a pump's runtime OR its pressure keeps Complete.
- **Nothing to press on a paused or switched-off task.** The card hid Complete and Skip for them, but the panel's
  rows, the task page and the quick actions still offered Complete, Skip and Reset (the page Postpone and Snooze
  too, its history *Add a past completion*), and Home Assistant refused each one. The badges say why there is
  nothing to do.
- **Saving the options flow's General page kept the rows as they were.** It stored the compact buttons as if
  someone had picked them, and with the new look the task rows changed from icons to buttons. The page now shows
  the style the rows have and stores one only when it is changed.
- **Template improvements without a reload.** Taking a template's new schedule, note or warning now takes effect
  like an edit in the task dialog, as a refresh; only a new name or new tasks set the object up again. New tasks
  for an archived object, or past 200 tasks, are refused before anything is written and in your language (they
  were an "unknown error" after the field changes had been stored). Duplicating a task on a full object says why
  too.
- **"Done" in the options flow reloads only when it has to.** After a task edit there it reloaded the object
  every time, which on a home with slow buttons stalled Home Assistant; now a schedule or note edit is a refresh,
  and closing the flow without a change does nothing. What changed elsewhere while it was open (the next person of
  a rotation, a panel edit, a part's purchase price) is not taken for the flow's edit.
- **The Trace tells every edit, and tells it right.** Bulk edits, the `update_task` action, the options flow and
  template improvements now appear as edits too, not only the task dialog. A task's first save no longer reads
  "Priority: — → Normal". *Don't allow skipping* and *No notifications* read the right way round, the required
  details and the entity name have their names, a rotation reads as its option, and the values say what changed:
  a one-time task's date, an interval from the planned date, a season, an end, how long a *Done when* state must
  hold, and what happens when a sensor rule ends. *Trigger ended* names the sensor and the reading's unit.
- **The task editor's schedule line says all of it**: the months a pattern keeps to, the last business day and a
  shift ("Day of month: 1 · Sep"), a calendar's too ("Calendar: Bins −1d").
- **The task editor's sensor rule line reads like the task page**: with the sensor's unit and the = / ≠ limits
  ("below 60%"). Its to-do list chips show the lists the save keeps, without Maintenance Supporter's own list.
- **Readings with a unit are written the way Home Assistant writes a state.** A percentage has no space in English
  and one in German, French and a few more, in the trace, a trigger's value, the charts, the readings, spare-part
  quantities and the dialog's hint. One trace showed "below 60%" next to "58 %".
- **A card whose settings could not be read** used the classic look; it now uses the new one, the default, with
  the row icons it shows while nobody has chosen a style. A look the panel or another card already read stays.
- **A duplicated object keeps its template review for renamed tasks too.** The copy kept the template it was made
  from, but its tasks lost where they came from; a task still named as in the template found it again, a renamed
  one never did, and *Template improvements* left it out for good. A task adopted from a device's sensor still
  starts as the copy's own.
- **Quick complete says what it did in the task's quick actions too**, when there is nothing to undo ("Quickly
  marked complete", as on the card), and the quick actions name the task with its calendar events and its trigger
  detail, like the row that opened them.
- **A part action for several parts books nothing when one of them is refused.** *Used* checked every part first;
  restock, ready again, dispose and *Bought* booked the parts until the first refusal. *Bought* also counts the buy
  reminders it makes against the 200-task limit, and asks an open reminder for what it needs (a photo, a note)
  before the first part is booked.
- **A task's NFC tag can move on from a switched-off or archived task** in the options flow too: a scan completes
  the active task, so only an active one counts as using the tag. The panel already let it through with a warning.
- **A recurrence that contradicts itself is refused the same way everywhere.** `task/create` made a task with
  *time based* and no interval a manual one; it now refuses it like the `add_task` action, in your language, and
  without a type it reads what the fields say, as the action does (a bare name stays a manual task). The task
  dialog fills in 30 days when *Time based* is picked with an empty interval and waits for one before it saves. A
  refused edit stores nothing (its new *last performed* date was kept), and an interval task set to *time based*
  without an interval keeps its interval instead of becoming a manual task.
- **The dispose field of the battery fleet marks a count that is not one**, as the spare-parts section does.
- **The areas table opens a row with Space too**, like every other row.
- **The own notification texts and the Quick complete values stay open** when the last value is cleared while
  typing.
- **A triggered task keeps its push over a restart.** The first refresh after a restart or an object reload runs
  before the sensor rules are set up, so a rule only they can judge (an AND/OR rule, *for at least* minutes, a
  sensor that is not back yet, a level held until done) read "not triggered": the push left the phones, the to-do
  row left the lists and came back, and the push was not sent again. The activation on record now stands until a
  reading ends it; an AND/OR rule that ended while Home Assistant was down lets go quietly once it sees all its
  sensors.
- **The battery fleet keeps its entities when the server language changes.** Its name follows the language, but
  the entities' ids did not follow the name: each came back as a new entity and the old ones as no longer
  provided.
- **The next reminder is not taken back right after a completion.** When the next cycle was due at once (a weekly
  task done a day late, a reset to an old date, a skip), the completion's refresh sent its reminder and then took it
  off the phones with the old one, to send it again five minutes later. The reminder's own Complete button did the
  same.
- **A task handed to someone else hands over its reminder.** The push stayed on the old person's phone and the new
  person heard nothing until the repeat interval ran out, for a triggered task never. The Trace says *handed to
  someone else*, and assigning a task from the person list is an edit in the Trace like any other.
- **Copy a task brings adaptive scheduling and the environmental sensor along.** The copy showed both and saved
  neither.
- **Combining two sensor rules keeps the first one's settings**: *all entities must*, the counting start value and
  the session cap. Removing the second condition keeps them as well.
- **Held until done holds a new episode, not the old reading.** Completed while the drawer still read full, then
  read empty within ten minutes, the task latched again on every restart. And a cloud sensor that reports the
  emptied drawer late kept the task triggered from its old value until a second completion.
- **An update of Home Assistant itself is recorded as done.** Core and OS updates restart Home Assistant, so the
  install happened while nothing watched and the rule went back to OK with nothing in the history. When the
  installed version moved since the rule fired, the install now counts like one seen live.
- **A date from a sensor held until done fires again for the next date**, with its history entry and event; after
  the completion only the next refresh noticed it.
- **The retention sweep leaves an object alone while it is not running.** Without its history the sweep saw no
  booked money and deleted such a task anyway.
- **Deleting a task of a disabled object removes its to-do rows too.**
- **The object that inherits a deleted object's spare parts gets their stock sensors and buy reminder at once**,
  not after the next restart.
- **A moved task's history remembers where its parts came from.** Removing or changing a completion after the move
  put no stock back.
- **Spare-part actions on an object that is not running say so.** *Bought* reported success and booked nothing,
  *Used* said the part was not counted.

### 🔧 Developer

- `TRIGGER_FIELD_RANGES["trigger_for_minutes"]` is `(0, 43200)`; the done-when hold has its own
  `COMPLETE_WHEN_FOR_MINUTES_RANGE` `(1, 1440)` (TypeScript twins in `setting-ranges.ts`).
- `helpers/i18n.plain_number(value, lang=None, digits=2)` writes a reading (never `:g`), and
  `DECIMAL_COMMA_LANGUAGES` is the one list for voice and reminders; `trigger_detail(hass, config, lang=None,
  numbers=None)` and `format_attribute_value(value, lang=None, numbers=None)` take the reader's language and
  collect the decimals they wrote. The task summary carries `trigger_detail` with a point and
  `trigger_detail_numbers` (`triggerDetailText` in `event-titles.ts` localises them). `formatHold(minutes,
  lang)` in `styles.ts` says a hold in days, hours and minutes.
- A part's stock sensor keeps its entity id when the part moves (`helpers/aggregate.part_stock_unique_id`);
  a restock takes what arrived off an open order (`parts_runtime._receive_order`); a reminder the reconcile
  creates for a part on order waits for its delivery day.
- New commands: `csv/history` (admin), `part/move`, `part/order`, `part/order_cancel` (write) and
  `object/delete_preview` (read); 119 in all. The task summary carries `upcoming_dates` (calendar kinds only), a
  part `on_order`, a battery row `area_name`; `batteries_due_detailed` gains `area`.
- `helpers/schedule.upcoming_occurrences`, `helpers/shared_parts.async_move_part` / `pool_handover`,
  `parts_runtime.async_part_order` / `async_part_order_cancel`, `helpers/parts.order_mail_url` / `is_part_url`,
  `helpers/csv_handler.export_history_csv`. The buy-task reconcile keeps a reminder for a part on order.
- `helpers/task_apply.py`: `note_task_edit` records the trace for every writer (dialog, bulk, `update_task`, the
  options flow, template improvements); `apply_entry_edits` takes the options flow's edits like the dialog's.
  `UNSTORED_TASK_FIELDS` (`helpers/task_fields.py`) are the defaults a task never stores.
- `helpers/completes_itself.py`: `LEVEL_TRIGGER_TYPES`, `is_state_latch` and `can_hold_until_done`, the one rule for
  which triggers can hold a task until it is done (twins in `helpers/completes-itself.ts`).
- `helpers/task_persist.async_forget_tasks`: what a task delete and an object delete clean up outside the entry.
- `task/update` with `consumes_parts: []` removes the field, as `task/create` leaves it out.
- Frontend: `helpers/trigger-fields.ts` (a sensor rule's form fields, shared by the dialog and its rule line),
  `withUnit` in `styles.ts`, `mirrorChoice` in `helpers/mirror-lists.ts`, `ObjectsFollower` in
  `helpers/objects-hub.ts` (the task card's and the calendar card's watch of the page's objects).
- One rule each where two or more copies were (DRY audit rounds 6 and 7): a trigger letting go of its task
  (`BaseTrigger._announce_task_recovered`; the coordinator's sweep only closes the episode), holding a task until
  done (`holds_until_done`; WebSocket writes no longer keep the flag on a rule that cannot hold), the reminder's
  Complete button (`coordinator.unattended_refusal`), a settings write (`settings_write_refusal`), a flat
  recurrence (`schedule.flat_recurrence_refusal` / `implied_schedule_type`), the trigger keys the options flow
  carries (`task_fields.FLOW_CARRIED_TRIGGER_KEYS`), a task's part-link lists and a history's `used_parts`
  (`map_part_link_lists`, `map_used_parts`), the device registry walk (`device_link.appliance_devices`), the
  repair's entity replacement (`entity_rename.map_trigger_entity_ids`), state comparison
  (`helpers/state_match.py`), the to-do entity check, the persistent-notification id and the lead reminder's
  days (the published ones).
- `task/update` refuses a flat recurrence that contradicts itself before it writes anything; the time-based one
  carries the translation key `time_based_needs_interval`. A part action on an object that is not loaded raises
  `part_owner_not_loaded`.
- `NotificationManager.sent_marks`: what went out about a task. A completion, skip or reset forgets only the old
  cycle's marks when its refresh already reminded of the new one; `clear_and_dismiss` takes a `reason` for the trace
  (`reassigned`).
- A compound rule's logic is `compound_logic` only, in the panel too: an old `operator` key read as OR there and as
  AND in the engine.
- `task/postpone` beyond the limit answers `postpone_too_far` (was `invalid_date` with that translation key).
  `task/assign_user` with `""` removes the assignee, like `null`.
- A task that needs its trigger and its interval publishes the later of the two as `next_due` / `days_until_due`;
  `TaskResult.interval_days_until_due` is the interval leg the status twin weighs (`helpers/status.combined_due`,
  `needs_both_legs`). A state rule's runtime keeps `last_state`.
- Frontend: `helpers/live-subscription.ts` (`subscribeAcrossReconnects`), the objects subscription of the cards
  and the panel; `daysProgress` takes an explicit span.
- Weekly signature drift check (#257): connectlife (its data dictionaries moved to `mappings/`, entries unchanged),
  pura (1.11 names each slot's sensor `bay_<n>_fragrance_remaining`, which the catalog now matches, so a renamed
  slot sensor is found) and wellbeing (entity ids from the appliance's display name, the suffix unchanged)
  re-checked against their sources.
- Frontend: `quickComplete` (the panel used its own copy), `confirmQuickComplete`, `renderTaskTitle` /
  `taskTitleText`, `onActivationKey`, `commitOnEnter`, `positiveCount`, `completedByLabel`, `ellipsize`,
  `mirrorListsOf` and the shared part pill styles.
- Tripwires: the object and part payloads, the battery fleet row and the closed vocabularies against
  `types.ts`; the settings paths the frontend reads; the codes that open the completion dialog; every raised
  refusal has its translation; row styles and part cost modes; shared vectors for the mirror lists, who a task
  is for and whether Quick complete is on (`twin-rules-vectors.json`).

## [2.120.0] - 2026-11-06

### ✨ New

- **A threshold or a date can keep its task until it is done** (D#229, thanks @pkolbus). The choice a single-shot
  state change offers when its state ends is now there for a threshold (*When the value is back in range*) and a date
  from a sensor (*When the device reports a later date*): the task goes back to OK, it is recorded as done, or it
  stays triggered until someone completes it. For a reading that can go back before the job is done: a Litter-Robot's
  waste drawer that reads lower by measurement error, a frost forecast that turns milder before the faucets are
  drained. The held task survives a restart, and going back and over the limit again is the same episode.
- **Tasks that only their sensor completes say so** (D#250, thanks @tracymckibben). While the trigger of a task that
  is recorded as done when the sensor recovers is active (a robot vacuum's empty water tank), the rows of the panel
  and the card show *Completes itself* instead of Complete and Skip: filling the tank is the completion. The task's
  page and menu still complete it by hand, for a sensor that fails, and a task due by its safety interval keeps its
  buttons.

### ⚡ Performance

- **The first save of a task no longer reloads its object either.** 2.119.0 made a new schedule or note a refresh,
  but the task editor sends the task's parts list on every save, and a task that had never stored one counted it as
  changed: its first save still reloaded the whole object. On one home that was 133 of 163 tasks, and Home Assistant
  did not answer for 13 seconds on the first save of a task of a small object. The parts a completion uses are now
  read when it consumes them, like the schedule, so changing them is a refresh too.
- **The cards load less on every page of Home Assistant.** Home Assistant loads the task card and the calendar card
  on every page, also where neither is shown, and each brought its own copy of every dialog: 1.1 MB, evaluated
  before anything was clicked. The two now share their code, and the dialogs, the card editor and the battery
  section load when first used: 252 KB up front.
- **The calendar card subscribes to what changed.** It received every object on every refresh (13 MB in ten
  minutes on a home of 36 objects, for each open calendar); it now receives the objects that changed, as the
  panel and the task card do. In the panel's Calendar tab it draws the panel's own objects and asks for none.
- **The task card asks once for its documents.** It asked once per object with a document, 28 requests on every
  card shown and on every switch of a dashboard view; now one request answers for all.
- **The dashboard loads its data at once, and once.** The dashboard strategy loaded the language, then the objects,
  then the counts, one after the other, and each card on a view fetched the objects and the counts again before it
  drew. They now load together, and the cards' first loads take the strategy's answers: on one home the dashboard
  stood in 1.1 s instead of 1.7 s.
- **The cards on a page share one subscription.** The task card and the calendar card subscribed each, and every
  switch of a dashboard view subscribed anew; the server built every object for each. The cards on a page now share
  one subscription, kept for 15 seconds after the last card leaves, so the card of the next view draws at once
  (0.18 s instead of 0.52 s on a phone).
- **The cards read the settings without what only the Settings page shows.** Each card load made the server scan
  the whole home for the notify targets, the Battery Notes hint and the battery lifetime table; the cards now ask
  without them.
- **The task card asks for the names and documents sooner.** The assignee names go out with its first requests and
  the documents as soon as the objects are in, instead of a round trip after the rows.
- **The cards redraw less often.** Every card redrew on each state change anywhere in the home (15 to 27 times in
  ten seconds on one); like the panel, they now redraw for a change of states at most once a second.
- **Lighter task card rows.** The rows draw their Complete and icons with plain buttons and static icons instead
  of Home Assistant's heavier icon buttons: a card of 163 tasks made 165 of those and 616 icons.

### 🐛 Fixed

- **The first save of a task tells what was edited.** Its trace read *Task changed: Labels, Parts, Required
  fields, Notes* when only the notes were changed: the lists the editor sends went from nothing to empty.

## [2.119.0] - 2026-11-05

### ⚡ Performance

- **Saving a task no longer reloads its object.** Every save took the whole object down and set it up again: each
  of its sensors, binary sensors and buttons went unavailable and came back, and every trigger was rebuilt. On one
  home something blocked Home Assistant for a second on every button state change, and saving one task of an object
  with 27 buttons froze it for a minute. Now a new schedule, note, warning time, priority or person is a refresh of
  the object (milliseconds, and no entity flickers), a new sensor rule rebuilds that task's triggers only, and just
  the edits that change the entities or what their setup wired (a name, enabled, *Done when*, the mirror lists, the
  parts, the phases) still reload. The same for bulk edits and the `update_task` service.
- **The battery fleet sensor reads the fleet once per update.** Its state and its attributes each read every
  sensor and binary sensor of the home, on every 30-second poll; they now share one read.

### 🐛 Fixed

- **A sensor rule that lets go by itself ends its cycle in the trace.** An update task (a state rule on an update
  entity) fired when an update was offered and went back to OK when it was installed, but its trace kept one cycle
  *still running* from the first firing in July to today's. Now the cycle ends there, *Ended by itself*, with how long
  the task was triggered, and the step says what ended it: *Trigger ended: v2026.11.0 installed*, *now off* or *at
  41.2*.
- **A state rule's firing says what changed.** The history and the trace said *Trigger value: 1* for every firing of a
  state rule (the count of changes). They now say *off → on*, and for an update entity *v2026.11.0 available,
  v0.9.74 installed*. Firings from before this release show no value instead of the count. Readings show with
  thousands separators and at most three decimals (*77,408.449 km*, it was *77408.44860672*).
- **One scrollbar in the task editor.** With a section open in the sidebar, the dialog's body scrolled as well,
  beside the sidebar's own scrollbar: the sidebar spans the rows of the layout, and every empty row kept its 8 px
  gap, some 470 px of nothing under the rows.
- **Saving a task without a change is no edit in its trace.** An older task stored with an empty *Shared with*
  showed *Task changed: Shared with* on its first save.

### ✨ New

- **An update entity's rule records the install as done.** A new state rule on an `update.*` entity starts as
  *off → on*, and *When the state ends* is *Record the task as done*: installing the update completes the task. With
  *The task goes back to OK*, as before, the install left nothing in the history. The device suggestions offer a
  state rule for an update entity.

### 🔧 Developer

- `helpers/task_apply.py`: `LIVE_FIELDS` (what every refresh reads), `edited_fields`, `needs_reload` and
  `async_apply_task_edits`, used by `task/update`, `tasks/update_many` and `update_task`. The coordinator keeps the
  task sensors as trigger hosts (`register_trigger_host`, `async_rebuild_triggers`).
- History entries of a state rule's firing carry `trigger_change` (`from`, `to`, and an update entity's `installed`
  and `latest`); the import keeps those keys as short texts and drops anything else.
- A new trace event, `trigger_cleared` (`entity`, `state` or `value`, `installed`, `latest`): the task's rule let go
  by itself. A completion, skip or reset is no such event.

## [2.118.0] - 2026-11-03

### ✨ New

- **Template improvements reach your objects** (discussion #85). When a template improves after you made an object
  from it, the object page says so: *The template "Lawn Care" has 3 changes for this object*. *Review* lists the
  changes task by task, before and after: a new name, a seasonal window, a corrected note, other warning days, and
  the tasks the template gained since (the car's cabin air filter, the electric car's GHG quota).
  - Each task now remembers what its template gave it, so a change is only offered where the template changed.
    What you changed yourself stays yours. Where both of you changed a field, the change is shown unticked with
    *You changed this too*.
  - Tasks made before this release are compared with everything the templates ever said, in all 22 languages. So
    the lawn, hedge and pool tasks that got real seasons in September are offered them now.
  - Ticked changes are taken over, keeping your anchor, end date and business-day setting. The others are not
    offered again, and a task you deleted or left out is never offered back.
  - A taken-over change adds an *Updated* entry to the task's history. Completions, costs and photos are not touched.
- **Task names say what to do** (discussion #85). The template tasks are named as actions in all 22 languages:
  *Inspect Anode Rod* instead of *Anode Rod Inspection*, *Change Oil*, *Mow Lawn*, and *Book Annual Service* for
  the visits a professional makes. Objects you already have are offered the new names through the review above. A
  task you renamed yourself keeps your name.
- **Notification title prefix** (discussion #248). *Settings → Notifications → Title prefix* (also in Configure →
  Notification settings) puts a name in front of every notification's title, for every kind and with every title
  style: *Rental · Maintenance Overdue!*. A phone that hears from more than one Home Assistant can then tell them
  apart. The field suggests your home's name. The `maintenance_supporter_notification` event and the extra-data
  template see the prefixed title too.

### 🔒 Security

- **pypdf 6.21.4 or newer.** Seven more flaws were published for pypdf on 30 October (CVE-2026-119203 to
  CVE-2026-119209): a crafted PDF could make reading it loop forever or use a lot of memory. The integration reads
  the text of every PDF you upload to an object, so it now asks for 6.21.4, the first version without them. Home
  Assistant installs it on the next restart after the update.

### ⚡ Performance

- **The first object you open opens faster.** The From and To date fields of the object's history made the
  browser lay out the whole half-built page while it was being drawn. They are drawn a frame later now, in a row
  that keeps its height (it used to grow when Home Assistant's date picker arrived). Once the panel is idle it also
  draws one object page once, hidden, as it already did for a task page. First object click on a phone 81 → 44 ms,
  on desktop 30 → 23 ms.
- **The task editor opens at once.** It waited for the full object list from Home Assistant (764 KB on a home with
  160 tasks). It now takes the list the panel already has and only asks when that is missing. Opening it: 146 →
  46 ms on desktop, 205 → 65 ms on a phone.

### 🔧 Developer

- Two WebSocket commands, `template_updates` (read) and `template_updates/apply` (write tier); 114 in all.
- A new history entry type, `updated`.
- `origin` of a template task gains `lang`, `applied` and `declined`; `TaskTemplate` gains `key` (its identity,
  the English name it had) and `added` (the day a task joins an existing template).
- `templates_history.py`, built once from the git history by `scripts/build_template_history.py` and frozen.
- Weekly signature drift check (#249): nest_protect (0.6.0 reports the replace-by date as a date) and unifi_unas
  (0.10.0 names its pool sensors by the translation key `pool_usage`, which the catalog now also matches, so a
  renamed or fifth pool is found) re-checked against their sources. A fetch that fails for a passing reason (rate
  limit, server error, timeout) is tried twice more and then reported as not verified this week instead of as
  drift; a file that is gone is still drift.
- Supply chain: every GitHub Action is pinned to the full commit SHA of its release (checked to be on the action's
  main branch), Dependabot proposes a version only after it has been out for 7 days, the test and timelapse
  workflows state read-only token permissions, and the CI installer uv is pinned (0.13.5). ruff 0.17.3.
  Frontend dev dependencies updated within their ranges (lit-html 3.3.3, axe-core 4.14, @types/sinon 22, ...);
  releases younger than a week (rollup 4.67, semver 7.8.6, ws 8.22.1, @types/node 26) wait for the next round.

## [2.117.1] - 2026-11-02

### ⚡ Performance

- **Back to the list is immediate, and the list is where you left it.** The overview and All objects are kept
  while a task or object page is open. Back (the browser's, the phone's gesture, the page's back arrow) puts them
  back as they were, scrolled where they were; the breadcrumb still opens the overview at its top. Today and Tasks
  keep their lists between tab switches. The calendar and the settings are built afresh as before, since they
  load their data when they open.
- **Phones draw only the rows on screen.** At phone width the list drew every task on each return to it, some
  6,000 elements for 160 tasks. It is windowed now, as on wider screens.
- **The grouped list draws only the rows on screen too.** Grouped by area, person, group or object, every row was
  drawn. Every section card stays; inside them only the rows in view are drawn.
- **Lighter rows.** The Complete and Skip buttons of each row, the QR button of the objects table and the status
  icon no longer use Home Assistant's icon button and icon elements, which took up to 3 ms each to create. They
  look and work the same.
- **The tab bar no longer measures the half-built page.** Home Assistant's tab bar measured the whole page each
  time the overview was drawn, for scroll arrows that four short tabs never need. It is drawn without them; tabs
  that do not fit still scroll sideways.
- **The list is laid out once per change instead of twice.** It is measured in the next frame, after Home
  Assistant's elements in it have drawn.
- **The first task opened after the panel loads opens as fast as the rest.** Once the list is up and the browser is
  idle, the panel draws one task page once, hidden, so its code and templates are ready. Nothing is loaded for it.
- **A new page starts at its top at once** instead of gliding up from the list's position.
- Measured with real clicks on a home with 160 tasks and the processor at half speed. Against 2.116.0: back to the
  list 581 → 86 ms, the Tasks tab 452 → 57 ms. With the rest of this release on top: back to a grouped list
  239 → 50 ms, the first task opened after loading 80 → 40 ms.

### 🐛 Fixed

- **Row chips sit on the line of the row's text again.** Since 2.117.0 the chips of a desktop row (area, people,
  groups) sat 3 px high.
- **The list follows the scroll after the panel was left mid-measurement.** A measurement still pending when the
  panel left the page kept the list's window from moving once the panel came back.

## [2.117.0] - 2026-11-02

### ✨ Added

- **Suggested setups: 12 more integrations and new duties for four known ones (catalog round 18).** 288
  integrations / 603 verified signatures (was 276 / 578).
  - Home Assistant 2026.11: Helty Flow's ventilation filter by the air it has treated (85,000 m³, the reminder the
    docs suggest ahead of the unit's alarm at 90,000 m³), the Exicom Spin wallbox's cable inspection by its
    lifetime energy, LoJack's new odometer (service and tire rotation), the Rituals Perfume Genie's cartridge now
    that the fill level is a percentage (an older core's text value is left alone), SmartyPlants' fertilising
    countdown and Viessmann ViCare's ash level on pellet boilers. Fjäråskupan's grease filter and the dust filter
    of Midea air conditioners become duties whose completion presses the reset button 2026.11 added.
  - HACS: RAMSES RF ventilation units (the filter's days left, with the reset button), Philips Home iD (the MUJI
    purifier filters with their resets, AquaClean filter and descaling of the Rita espresso machines), JURA Wi-Fi
    coffee machines (cleaning, descaling, filter, milk system), the EcoWater cloud, Culligan Azure and Ypsilon /
    Runxin water softeners, and the second repositories of PetKit and FordPass, which name their sensors
    differently (the fountain filter and the desiccant with their resets, the oil life).
  - Four new task names in all 22 languages. Every key is read in the integration's source and pinned by a drift
    probe.
- **The Trace tab tells more than the history, the way Home Assistant's automation traces do.**
  - Each cycle opens with its result: how it ended, how long after the task was due it was done (counted from
    when it last became due, so a firing that was missed and fired again counts from the second time), how long
    the cycle took, and how many reminders and snoozes it needed. The current cycle says how long the task has
    been due.
  - A click on a step opens its details under it: the exact time to the second, how long a status lasted, which
    entity and state a Done-when change was and why it did not count, a snooze's length, a bundled reminder. A
    history step adds what the history knows (notes, photos, readings, costs, the trigger value with its unit)
    and who completed it on which device.
  - Under each step's time: how long after the step before it came ("3 days later").
  - The same step several times in a row is one line with its count: fifteen trigger firings are one line, each
    with its time and value in the details. A firing shows the value it fired at instead of the note every firing
    carries.
  - A change to the task says from what to what: "Schedule: Every 30 days → Every 60 days", the sensor rule as its
    sentence, people and entities by name. Recorded from this version on; older changes keep naming the fields.
  - The activity around a step: what Home Assistant recorded of the rule's sensors (or the Done-when entity) from an
    hour before the step to a quarter after it, the way an automation trace shows its related activity.
  - *Download trace* saves the task's trace with the task as a JSON file, for a bug report.

### ⚡ Performance

- **The panel answers clicks faster, most of all on phones.** Measured with real clicks on a home with 138 tasks
  and the processor slowed to a mid-range phone's.
  - Home Assistant hands the panel new data on every state change anywhere in the home, many times a second in a
    busy one, and each time the whole panel was drawn again and its list measured. A change of only entity states
    (the panel shows none of them) now redraws at most once a second; a click and every other change draw at once.
  - Scrolling, filtering and sorting draw only the rows that changed, and the rows are worked out once per change
    instead of several times per drawing.
  - Dates and numbers are formatted with formatters built once instead of on every call. A task's charts built
    thousands of them each time the page opened.
  - The list search follows the search box a moment after typing stops instead of on every key.
  - The task rows' buttons and badges draw their icons directly.
  - Counted on that home: 20 sensor changes in two seconds drew the panel 20 times with 480 rows and 580 new
    formatters, now 4 times without a row or a formatter; three scroll steps drew 114 rows, now 24; typing
    "filter" drew the list 6 times with 151 rows, now once with 20; opening a task built 83 formatters, now 4.

### 🐛 Fixed

- **Suggested setups convert odometers shown in metres and volume counters.** With an odometer shown in metres,
  the kilometre floor of a service duty was read as metres. Volume counters convert between cubic metres, litres,
  cubic feet and gallons.
- **The Trace tab's nodes sit on the line of their step.** The nodes were a column of their own beside the
  timeline, so a step whose text took two lines pushed the two apart. Node and text now share one line.
- **The new look: a battery type chip unfolds the battery list.** In the battery fleet, a click on a type chip
  filtered the list but left it folded when Home Assistant's expansion panel drew it.
- **The history shows a trigger value with its sensor's unit.**
- **The trace no longer lists unchanged settings as changed.** The task dialog sends the interval as single fields
  and no sensor rule as an empty one, while the task is stored with a nested schedule and without a rule: a save
  that changed nothing could read "Task changed: Schedule, Sensor rule". The trace now compares the stored form.

### 🔧 Internal

- The documentation's screenshots and animations show the new look.
- Tests show that snoozes and repeated reminders keep their length across the spring clock change as well as the
  autumn one.

## [2.116.0] - 2026-11-01

### ✨ Added

- **A new look and task editor, on by default.** Tasks read the way the Home Assistant 2026.11 automation editor
  shows automations, and the whole panel uses Home Assistant's own controls. The switch under *Settings › Advanced
  features* (`advanced_beta_editor_visible`, *New look and task editor*) turns it off for the classic look, which
  stays as it was.
  - The task dialog becomes rows, one sentence each: the task, its schedule, its sensor rule, how it is completed, who
    it is for and who hears about it. A row opens its fields in a sidebar (on a phone, right below the row).
  - *Add rule* offers the schedules and sensor rules by type, or the rules that fit the entities of the object's
    device (a door suggests *Done when*, a wash counter a counter rule): the device's own entities first, then the
    rest of its area. A sensor rule on a time-based task keeps the
    interval as its safety interval; a second sensor rule joins the first as a compound that fires on either.
  - A new task starts on a screen to begin from scratch, from one of the device's sensors, from a template's task,
    or as a copy of an existing task (its rules, without its date, tag and parts).
  - Clicking a template in the gallery shows its tasks first, each with its schedule, to tick before creating
    (`object/from_template` takes `task_names`).
  - The task page gets a *Trace* tab: what happened in each due cycle, like an automation trace. Status changes,
    reminders sent and taken off the phones, snoozes, edits, and the *Done when* changes that did not count (with
    the reason) join the history; arrows step through the cycles. Recorded only while the new look is on, at most 200
    events per task (WS `task/trace`). The notes the integration writes itself and the settings an edit changed
    read in the user's language, named as the dialog names them.
  - The dashboard's task list is laid out like Home Assistant's own list pages (Settings ›
    Entities): one toolbar with *Filters*, selection mode, a search over the list, *Group by* and *Sort by*; the
    filters in a pane beside the list, a section each with its choices ticked and the number of active filters on
    the chip; a header row whose columns sort the list; *Add* as the button at the bottom right. The field row it
    replaces took two lines, and Home Assistant's dropdown showed an "All" choice as an empty field. With the
    filter pane open on a screen below about 2560 px, the empty task pane steps aside until a task is picked. Complete and
    Skip in the rows are icons there, as in Home Assistant's tables, until the household picks another style under
    *Task row actions* (the settings answer says whether one was picked: `row_action_style_set`).
  - On a wide screen the object page works like the dashboard: from about 1500 px a task opens
    beside the object page instead of replacing it (a reload keeps it open), and from 2200 px (a 2560 screen beside
    the sidebar) the page itself is two columns, the sub-objects, tasks and history on the left and the object's
    data, documents and parts on the right.
  - The new editor saves exactly what the classic dialog saves.
  - The whole panel uses Home Assistant's own controls: HA's menus (the sub-object choices stand
    in the object menu itself), dialog frames with the title in the header and a bottom sheet on a phone, dropdowns,
    text fields, checkboxes, switches in settings rows, folding sections, alerts, tabs, HA's toast with Undo, and
    HA's corner radii. On a phone the breadcrumb shows only where you are. A revisit paints the remembered list in
    the look it was left in, not in the classic one until the settings arrive.
  - A task's sensor rule reads like a Home Assistant card: one row per sensor (for an AND/OR
    rule, per condition) with HA's state icon, the sensor's name, the condition below it ("below 60%") and its
    state as HA formats it on the right; a tap opens HA's more-info, and *Show more* opens HA's history of the
    rule's sensors. The entity ids are gone from the page, an AND/OR rule shows what each sensor reads and the
    limit it is held to, and a state change without history no longer draws a line from the values noted at
    completions.
- **Icons for the actions, triggers and conditions.** The automation editor shows an icon next to each of the 14
  actions, the 4 triggers and the 4 conditions of the integration.

### 🐛 Fixed

- **Snoozes and reminder repeats count real hours across the autumn clock change.** In the hour the clocks go
  back, a snooze of 4 hours lasted 5, and a reminder sent shortly before the change looked like it lay in the
  future, so its repeat waited up to an hour longer. Durations are now measured in real time and still shown in
  local time.
- **An AND/OR sensor rule takes a new problem at once after the old one cleared.** Completed while one of its
  conditions still held, the rule did not notice that condition coming back to normal: when another sensor then
  crossed its limit within ten minutes, the task was held back as if it were the old problem and turned up late,
  without a history entry and without a notification. A plain sensor rule always did this right; the AND/OR rule
  now follows it (all held conditions clear for OR, one for AND).
- **A Delete question shows a red button again.** Deleting a task, an object, a group or a history entry asked
  with its Delete button in the normal blue, because Home Assistant's button no longer reads the colour the panel
  set. It now uses the button's own red.
- **Deleting a document or a spare part asks in Home Assistant's dialog.** These two questions, and the one
  before compacting the reference numbers, still used the browser's own prompt (an untitled box, a system alert
  in the Companion app). They now ask in the same dialog as every other question, with a translated title.
- **Home Assistant 2026.11: the sidebar no longer covers the panel's own windows.** HA 2026.11 keeps everything a
  panel draws below its sidebar, so on screens from about 870 to 1230 px wide the docked sidebar lay over the left
  side of the search, the template gallery, the history editor, the saved views, the setup suggestions, the photo
  preview and the camera viewfinder, and a tap there went to the sidebar. They now open above it, like Home
  Assistant's own dialogs. Home Assistant 2026.10 and older were not affected.
- **The search and the template gallery fade in where they belong.** They borrowed the toast's animation and slid
  in from half a screen to the left.
- **Save is reachable on a phone held sideways.** The task dialog kept its own scroll box at 70 % of the screen
  height, so on a landscape phone the buttons sat below the screen with nothing to scroll. On a low screen the
  whole dialog now scrolls.
- **The object history fits a narrow phone.** A long task name widened the task filter, and the date fields did not
  shrink below their natural width, so both ran past the right edge of the section at 320 to 360 px.
- **A long task list shows every row while scrolling.** From 120 tasks the list only draws the rows on screen. It
  placed them by one average row height, so where tall sensor rows gave way to short ones the rows in between never
  appeared (18 of 138 in a test household), and in Chrome a single scroll step could run off to the end of the
  list. It now places each row by its measured height.
- **An AND/OR sensor rule remembers what still holds after a completion.** Completed while one sensor stayed high,
  the rule read that sensor as fine until it changed again, so an AND rule kept quiet when the other sensor crossed
  its limit later. When the whole rule still holds, the task comes back once the post-completion cooldown is over,
  as a single-sensor rule does, without waiting for a new reading. An AND rule completed while it was clear takes
  its next problem at once.
- **The dashboard card offers no Complete on a paused or switched-off task.** The button was there and the dialog
  then failed; the card now says *Paused* or *Disabled* in its place.
- **A second Complete within 30 seconds says so.** Two people (or two devices) completing the same task moments
  apart record it once, as before, but the second one was told it had worked. It now reads "Already recorded 12 s
  ago, not counted twice" and offers no Undo.
- **The sensor prediction reads "~1 day" and can be read.** The banner was orange on light orange (1.75:1) and the
  urgent value orange on white; both now meet the 4.5:1 contrast for text. One day was "1 days" in every language;
  the banner now uses each language's singular and plural forms, and so do the recommended interval, the warning
  days on the task page, the failure analysis and the re-analysis message ("recommended: 1 Tage" in German).
- **Reloading the page keeps you on the task or object you were looking at.** A reload always started over on the
  overview. A link in the address bar still wins, and a task deleted meanwhile lands on the overview.
- **On a 2560 px or wider screen a task row stays together.** The due date and the buttons sat 1000 px and more to
  the right of the task's name; the spare width now goes after them, and the object column grows to 360 px (a long
  object name took four lines there).
- **A long word in a name no longer runs over its neighbours.** A task named with one long compound word
  ("Kondensatablaufschlauchreinigungsintervallüberprüfung") ran out of its cell over the due date, and on a phone
  over the object's name. Names now break inside such a word when nothing else fits.
- **A deleted buy task no longer comes straight back (#247).** A task that reminds you to buy a spare part belongs
  to the part: while the part stays below its reorder level, the next check created it again, so deleting it seemed
  to do nothing. Deleting one now says so and offers to turn off the part's buy reminder with it (ticked at first),
  in the panel and in the card's quick actions (`task/delete` takes `disable_auto_buy_task`).
- **The task list's rows stay with their task.** The rows were drawn by position: when a long list scrolled on or a
  completion re-sorted it, the row that held the keyboard focus showed the next task. Each row is now drawn for its
  task.
- **A docked task's figures fit beside the list.** The seven figures at the top of a task stood in one row and ran a
  few pixels past the task pane beside the list (a 1920 px screen with the filter pane open); a narrow pane now puts
  them in two rows. On a phone a group's buttons no longer reach past the edge of its card.
- **The objects table: notes as text, a name that stays, sortable columns.** The Notes column showed the raw
  markdown; it shows the text. With many columns the name scrolled out of view; it stays put. Every column header
  sorts the table (again turns the order round), and the *Sort* dropdown takes over again when you pick from it.
  In the new look the filter bars use Home Assistant's dropdown too.

### 🔧 Internal

- Dependencies: Playwright 1.64.1 in `e2e/` and `frontend-src/`, together with the local `playwright-server` image
  and its `run-server` pin (a 1.64 client fails the handshake with the 1.63 server); pixelmatch 8 for the visual
  regression check; React 19.3.1 for the design previews.

## [2.115.0] - 2026-10-31

### 🐛 Fixed

- **The panel and Home Assistant round money the same way.** A total of 4.50 for four showed 1.13 each in the purchase
  dialog and was stored as 1.12. An amount that ends in a half now rounds up everywhere, as the panel shows it.
- **Battery fleet cells count when they are bought, also when another object uses them** (a shared pool, #111). Under
  *count when used*, a cell another object took from the fleet's shelf was booked a second time, and the fleet's buy
  reminder said its price would count when used.
- **The battery fleet goes by the cells a device holds** (with *ask which cells went in* on, D#213). The shopping
  list, the forecast and the hint about an unrecorded swap went by the type the note names, so a device running on
  NiMH cells was on the list of batteries to buy.
- **A task's own to-do lists:** at most five, and the integration's own list is no longer offered (saving refused it).
  A backup naming the integration's own list imports without it, with a warning.
- **Who a task is for follows one rule everywhere.** A rotation needs two people; with fewer it is dropped, in the
  panel, a bulk edit, the imports and an adopted problem sensor alike, and an empty *Shared with* is stored as none.
  `shared_with: []` in the `update_task` action now ends a rotation as its description says, instead of being refused.
- **The object dialog's *Parent object*** no longer offers archived objects or the battery fleet, which take no
  sub-objects anywhere else. A parent already set stays.
- **Replacing an object hands on what sits inside it:** its sub-objects move under the new object, devices included.
- **A CSV export keeps sub-objects inside their parent** when it is imported again (new column
  `object_parent_entry_id`).
- **No buy reminder past an object's 200 tasks.** The automatic buy reminders were created beyond the limit every
  other new task meets.
- **The notification event's `trigger_detail` is set on a *triggered* reminder only**, as the reminder's own text
  has it.
- **A tick on the shopping list fills in the task's *Quick complete* values**, like a tick on a mirrored to-do list.
- The `add_task` and `update_task` texts said a calendar `schedule` overrides `schedule_type`; a contradicting one is
  refused, and the texts say so now. The quantity of *Spare part used* and *Spare part bought* no longer offers 0.
- **Moving tasks to a new device also moves a combined trigger's conditions** stored with their own trigger settings.
  Renaming an entity followed them; changing the object's device left them on the old one.
- The paperclip badge's tooltip reads *Documents: 3* instead of *1 Documents*.

### 🔧 Internal

- One rule each where two copies drifted (DRY audit round 6): the statuses that need doing now, the packages a
  purchase counts, an object's path name, an entity's display name, and the walk over the entities a trigger names.

## [2.114.0] - 2026-10-31

### 🐛 Fixed

- **A paused or archived task takes its reminder off the phones** (#239 follow-up). Pausing or archiving reloads the
  object, and the reload forgot which reminders were out, so the push of a paused task stayed. Which push is on the
  phones is now kept in the notification records, across reloads and restarts, and a task that stopped needing doing
  while Home Assistant was down is cleared once it is back.
- **Deleting a task or an object takes its reminder off the phones**, and so does a buy reminder that goes away by
  itself because the part is no longer low.
- **A completed task also takes back its lead-time reminder** ("due in 3 days"). Only the *due soon*, *overdue* and
  *triggered* reminders were taken back. A lead-time reminder stays while the task is still coming up, and goes when
  the task is paused or archived.
- **"I bought four water filters" by voice is a purchase**, like *Bought…* in the panel. Without an open buy
  reminder, voice only raised the stock: nothing in the history, no averaged price. It is now booked as the
  completion of a buy reminder (a new one when none is open), and "undo that" takes that reminder away again.
- **The `part_purchase` service books a total once.** With several parts and a `cost`, the total was booked on every
  part. A total now takes one part; `unit_price` still applies to each.
- **A purchase is checked before anything is booked.** A day in the future is refused with the same message in the
  panel and the service, before a buy reminder is created for it. A total above 1,000,000 is refused instead of being
  booked and then refused by the history editor. An object that holds the most tasks it may says so in your language.
- **A part of an archived object can be bought while other objects still use it** (a shared pool, #111). The buy
  reminder of such a pool stays live, and the purchase was refused all the same.
- **Done when: *for at least (minutes)* stops at 1440**, as the notes of 2.113.0 said. A longer value was cut to a day
  without a word; the dialog now says so.

## [2.113.1] - 2026-10-30

### 🔒 Security

- **pypdf 6.21.2 or newer.** The integration reads the text of every PDF you upload to an object (for the search and
  the manual excerpts) with pypdf. Versions before 6.21.2 have known flaws where a crafted PDF makes that reading run
  for a very long time or use a lot of memory. Only someone allowed to upload documents can add a PDF. Home Assistant
  keeps an installed pypdf as long as the integration accepts it, so the minimum is raised: after this update and a
  restart, Home Assistant installs the newer version by itself.
- The dependencies of the frontend test tooling are updated as well. Nothing in the shipped panel or cards changes.

## [2.113.0] - 2026-10-30

### ✨ Added

- **Bought…: record a spare part purchase at any time** (#238, thanks @MarcoK89). A purchase could only be booked by
  completing the *Buy…* reminder, which appears once the stock is down to the reorder threshold. *Bought…* sits next
  to *Use* on every counted part, on the object's parts shelf and in *All parts*. It asks how many (packages for a
  part bought in packages, the restock amount prefilled), the price each or the total, the day (a receipt from last
  week) and a note such as the shop.
  - The purchase is booked as the completion of the part's buy task: the open *Buy…* reminder when there is one, else
    a new one that is done at once. So the stock goes up, a part that counts when bought books the money as spending,
    and the purchase shows up in the history, the budget and the area report like a completed reminder.
  - A part of a paused object can be bought; for an archived object, restore it first.
  - The service `part_purchase` does the same for automations and dashboard buttons (`quantity`, `unit_price` or the
    total `cost`, `date`, `notes`). WebSocket `part/purchase`.
- **Done when: also when the task is not due, and for at least some minutes** (D#240, thanks @DVDet). Two options in
  the task dialog's *Completing it* section, once the rule has an entity and a state:
  - *Also when it is not due:* every change into the state completes the task and starts the next cycle. With a weekly
    *Tidy up for the robot vacuum* and *Done when* the vacuum changes to *cleaning*, the reminder only comes when the
    vacuum has not run for a week.
  - *For at least (minutes)* (1 to 1440): the state has to hold that long first, like the sensor trigger's option, so a
    vacuum that starts and docks again at once is no run. Another state ends the wait; a dropped connection in between
    does not. A restart during the wait starts over with the next change.
  - The task page's badge names both. Fields `complete_when.any_time` and `complete_when.for_minutes`.
- **A Bins & Recycling template** (asked for in the community forum). *Put the Bins Out* is weekly, and its note says
  how to pin it to a weekday or to a waste collection calendar (offset -1 for the evening before). *Clean the Bins*
  runs monthly from April to October. The template is part of the starter set for a house.

### 🐛 Fixed

- **A reminder leaves the phones once its task no longer needs doing** (#239, thanks @DJaeger). Only completing,
  skipping or resetting took a reminder back. A trigger whose sensor recovered on its own (a plant sensor, several
  times a day) put the task back to OK and left one push per episode behind, and a postponed task kept its *overdue*
  push. A reminder is now cleared when its task leaves *due soon*, *overdue* or *triggered* without being closed; a
  task still due by its schedule keeps it. This covers the Companion app and the persistent notification card.
- **A purchase at another price no longer revalues the stock on the shelf** (#238). For a part that counts when used,
  a purchase replaced the part's price. The price is now the average of what is there: the stock before at the old
  price, the bought units at what was paid. 12 l at 10 per 5 l jug on the shelf plus two jugs bought at 14 gives 11.82
  per jug. Completing the *Buy…* reminder averages too.
- The Chinese labels of the *Weekdays* and *Nth weekday* schedule types read "working days"; they name days of the
  week now.

## [2.112.0] - 2026-10-28

### ✨ Added

- **Quick complete: a task that completes in one tap** (#233, thanks @randomletters). The task dialog's *Completing
  it* section has a *Quick complete* switch with an optional prefill: notes, cost, duration and whether it was needed.
  Every *Complete* for such a task in the panel, on a dashboard card and in a card's quick actions completes it
  without the dialog, with *Undo*. *Complete with details…* opens the dialog anyway, starting with the prefill, and so
  does adding a past completion.
  - Every completion a person makes without a dialog records the prefill: the QR code, a notification's *Complete*
    button, the button entity, a to-do tick, NFC and voice. A required note, cost or duration the prefill holds counts
    as answered there, so such a task gets its notification button back. Automatic completions record none of it.
  - A required photo, or a required detail the prefill leaves empty, still opens the dialog, and only the QR code or
    tag on the thing counts as proof of presence.
  - The icon forms of *Complete* show an open circle to tick off for these tasks. A task that already had values for
    the quick-complete QR code has the switch on, and bulk edit turns it on or off for many tasks.
  - WebSocket `task/quick_complete`, task field `quick_complete_defaults` (an empty object is on without a prefill).
- **Shared devices: a kitchen tablet credits whoever is on duty.** *Settings → Shared devices* (also *Configure →
  Panel Access*) lists the Home Assistant accounts several people use. A completion made from one counts for the
  person on duty: the responsible person, or whoever's turn it is on a rotation, so a least-completed rotation stays
  fair. The history entry keeps the device, and the service record and the area report read *Ann (via Kitchen
  tablet)*. With nobody on duty the account keeps the completion. Setting `shared_device_user_ids`, history field
  `completed_via`.
- **A task shared with several people says who it is for** (#232, thanks @DUC750). A task with nobody responsible,
  shared with several people and no rotation, is meant for each of them, and their reminders, *My Tasks*,
  `list_tasks` and voice already agreed on that. Now:
  - The task sensor and the `list_tasks` rows carry `assigned_user_ids` and `assigned_persons` (the responsible
    person, else everyone it is shared with) next to `responsible_user_id`, `responsible_user` and `shared_with`, so a
    dashboard template can show a chore to the people who do it.
  - The panel's rows and *Today* list, the task page, the object's task list and the card show everyone a task is for.
  - The task dialog says what each case means, and that a responsible person outranks the people it is shared with.
  - Bulk edit also offers *Several people, each of them*. `add_task` and `update_task` take `shared_with` and
    `rotation` (or `none`), and `add_task` takes `responsible_user` too.
- **A simpler task card for a shared tablet** (#234, thanks @randomletters). The card's *New object* and *New task*
  buttons have their own switch, `show_create` (unset, it follows `show_actions`). Compact rows put the person before
  the task as an avatar and size *Complete* to the row. *Set up as a simple list* in the card editor sets compact rows,
  the icon style, no create buttons or document chips and the person first, once; every option stays changeable.

### 🐛 Fixed

- **Configure after adopting problem sensors goes through every new task** (#235, thanks @DJaeger). The toast's
  button opened the first task only. It now opens them as a series: the title shows where you are (*2 of 5*), *Save &
  next* stores the task and opens the next one, *Skip* moves on without saving, and the last one closes with *Save*.
  *Cancel* ends the series.
- The card editor's title and max-items fields could stay empty, because Home Assistant loads its text field lazily,
  so the title looked like a YAML-only option (#234).
- The tasks CSV lost the people a task is shared with and its rotation on a round trip; export and import now carry
  both (#232).

### 🔧 Internal

- The data shapes the backend sends are typed (`models/shapes.py`, with a parity test against the TypeScript types);
  the computed task fields are a dataclass and the stored task a `TypedDict`.
- The shared setup is split into services, listeners and daily jobs. The code around the coordinator reads it through
  a public API, the checks the options flow shares with the WebSocket API live in helpers, and nothing but the command
  registration imports `websocket/`. Imports sit at module level unless they have a reason to wait.
- CI runs ruff 0.17.2, and the end-to-end lifecycle and migration round-trip jobs gate the run.

## [2.111.0] - 2026-10-25

### ✨ Added

- **Suggested setups know 13 more integrations** (276 integrations, 578 verified signatures; 128 duties now reset
  the device's own counter when completed):
  - *Home Assistant 2026.11:* the new HP Printer integration (*Replace Ink or Toner*, one task per cartridge) and
    Škoda (*Annual Service* and *Tire Rotation* by mileage). Ecovacs robots gain six parts: the dust bin and dust
    container filters, the heavy-duty cleaning solution and the mop washing tray (each a task of its own next to the
    ones a robot already had), the dust bucket and the strainer, all with their reset buttons. The SwitchBot Air
    Purifier gets *Replace Filter* after 2,160 filter hours, and completing it presses *Reset filter usage*; VeSync
    purifiers press their new *Reset filter*. These are suggested once Home Assistant 2026.11 provides the entities.
  - *Dreame Vacuum 2.0 (HACS):* nine station and robot parts (squeegee, onboard dirty water tank, dirty water channel,
    deodorizer, wheels, scale inhibitor, fluffing roller, roller mop filter, water outlet filter), each completing
    with the vacuum's own reset.
  - *Locks (HACS):* *Lubricate Cylinder* for Homematic(IP) Local door locks (HmIP-DLD, HmIP-DLP and KeyMatic; the
    button locks of thermostats stay out), eufy Security (not the smart safes), Nuki NG (not the Opener) and Hubitat.
  - *More HACS:* Proxmox VE (*Storage Cleanup* above 85 % on storages, also with the core integration), evcc and OCPP
    charge points (*Inspect Cable and Plug* every 5,000 kWh), Orbit B-hyve zones and OpenSprinkler stations (*Clean
    Sprinkler Heads* every 30 hours of watering, one task per zone), Victron MQTT generators (*Oil Service* 24
    run-hours before the service counter runs out) and Govee Life purifiers (*Replace Filter*).
  - New task names in all 22 languages: Replace Squeegee, Clean Dirty Water Tank, Clean Dirty Water Channel, Clean
    Wheels, Replace Scale Inhibitor, Clean Fluffing Roller, Clean Roller Mop Filter, Clean Water Outlet Filter.

### 🐛 Fixed

- **Dreame Vacuum 2.0** renamed its secondary filter counter, so *Replace Secondary Filter* was no longer suggested
  and the tank filter joined *Replace Filter* instead, where its wear made the main filter fall due. The tank filter
  belongs to *Replace Secondary Filter* again, and a *Replace Filter* task adopted with both filters is repaired at
  startup: it keeps the main filter only.

### 🔧 Internal

- The weekly upstream check of the catalog never opened its issue, because it read the exit code of the wrong
  command; this is how the Dreame rename went unnoticed. Its probes now also follow Daikin Onecta 5, SYR Connect,
  meross_lan 6.0, the renamed Wyze trunk and the Unraid repositories' new owner.

## [2.110.0] - 2026-10-24

### ✨ Added

- **Done when: a task completes itself when another entity changes** (D#229, thanks @tracymckibben). The task dialog's
  *Completing it* section can name an entity and a state, such as the washer's door and *open*. While the task is due,
  that entity changing into the state completes the task: an automatic completion with a note naming the entity, and
  the phone notifications go away as with any completion. Only a real change counts, so a door sensor reconnecting
  after a restart completes nothing, and opening the door while the task is not due records nothing. Works for
  time-based tasks too (a coffee machine's descaling program starting). WebSocket field `complete_when`, completion
  source `auto_entity`.
- **Keep a triggered task until it is done** (D#229). A state that lasts only a moment, like a washer's *finished*
  before it switches *off*, took the task back to OK with it while the laundry was still inside. A state-change trigger
  with one transition now offers *When the state ends*: the task goes back to OK, it is recorded as done (the former
  *Auto-complete when the sensor recovers*), or it stays triggered until someone completes it, by hand or through
  *Done when*. The held task survives a restart. Trigger key `trigger_hold_until_done`.
- **Default to-do lists for the mirror** (#231, thanks @rloipfinger). *Settings → General → Default to-do lists for
  tasks* names the lists every task without lists of its own goes onto while it is due, so a new task needs no setting,
  whichever way it was created. In the task dialog the field then offers *Default lists*, *Other lists* or *Not on any
  to-do list*. Changing the default lists moves the items of every task that uses them. Also in the options flow;
  setting `mirror_todo_default_entities`, task field `mirror_todo_use_default`.
- **Mirrored to-do items carry the due date** (#231). On a list that takes due dates, such as CalDAV (iCloud
  Reminders), Google Tasks, Local To-do or Todoist, the item shows the task's next due date and follows it when it
  moves. Items already on such a list get their date on the first sync. A date changed by hand on the list stays
  until the task's own date changes.

### 🐛 Fixed

- A state-change trigger that fired again within ten minutes of a completion wrote *triggered* into the history at
  once, but the task stayed OK and its reminder waited until the ten minutes were over. It shows at once now.
- A state-change trigger's automatic completion note read *Auto-completed: sensor recovered (0)*; the 0 was the
  reset change count, not a reading, and is gone.

## [2.109.0] - 2026-10-22

### ✨ Added

- **A triggered task can say what its trigger is about** (#228, thanks @ph-dekeyser). The task dialog's sensor trigger
  has *Show with the task*: one attribute of the watched entity, such as the `low` list of a medication sensor. While
  the trigger is active its value follows the task's name in every list (*Buy medicine · Trulicity: 3 left*), ends the
  triggered reminder (and the task's line in a bundle), is the item's description in the integration's to-do list and
  the new `trigger_detail` field of the notification event. The value is read when it is shown, so it stays current
  while the task waits. A compound trigger reads it from every condition's entity, and with several entities each
  value is named after its entity.

### ✨ Changed

- **Add sub-object** (#225 follow-up, thanks @Bunky101) offers three choices: a new object, one from a template (the
  gallery says where it goes) or an object you already have, moved inside with whatever sits inside it. The move
  lists each object by its path and leaves out the ones that cannot go there. `object/from_template` takes a
  `parent_entry_id`.

## [2.108.0] - 2026-10-21

### ✨ Added

- **Sub-objects** (#225, thanks @Bunky101). An object can sit inside another one: *Vehicles* holding both cars,
  *Lawn & Garden* the mower, the trimmer and the snow blower. The object dialog's *Parent object* puts it there (until
  now it only nested the object's device in Home Assistant), and an object's ⋮ menu has *Add sub-object*. *All
  objects* shows a sub-object as a chip on its parent's card instead of a card of its own; a parent with anything
  overdue inside it is marked and sorts by what it holds. In the table a parent's rows fold behind a chevron. The
  object page lists its sub-objects, and the breadcrumb and the back arrow climb the chain. The objects CSV has an
  `object_parent` column.
- **Use a spare part outside a task** (#226, thanks @Bunky101). *Use* beside a counted part's stock, on the object's
  parts shelf and in *All parts*, takes some off the stock: one, or a whole package of a part bought in packages. It
  is booked like the parts of a completion, so a reusable part's used ones wait to be ready again and the reorder
  threshold and the buy reminder follow. Nothing is booked as spending, as there is no completion to value it on, and
  for a part that counts when used *Use* says so. Automations and dashboard buttons have the `part_use` service.

## [2.107.0] - 2026-10-21

### ✨ Added

- **Each spare part can say when it counts as spending** (#222, thanks @MarcoK89). The part form has *Counts as
  spending*: *As in Settings* (the default), *When bought* or *When used*. Batteries, bulbs and bicycle parts can count
  on the object and area where they go in, while the pool chemicals, the vacuum filter and the ink count in the year
  they were bought. A completion books the parts that count when used and names the others as counted at purchase; a
  purchase counts, or becomes the part's price, by the part it buys. History keeps how each entry was booked. The
  battery fleet's cells still count when bought.

### ✨ Changed

- **Battery fleet:** a battery whose level reads healthy is *Healthy*, also after its type's typical lifetime has run
  out (#223, thanks @liblit). It is no longer *Soon* or on the shopping preview, and the passed date stays as a muted
  hint. Batteries without a level (no sensor, low-only, offline) keep showing a passed forecast as before.
- **Task dialog** (#216, thanks @pkolbus): *People* and *Notifications* are two sections. The notes follow the name and
  type, with priority, labels, documentation link and icon folded below them in *Details* (open when one is set).
  *Earliest completion* moved to *Schedule*. The open list of a select takes the theme's card colours and, in current
  Chrome-based browsers and apps, looks like Home Assistant's own menus.
- **Brand icons** ship inside the integration, where Home Assistant 2026.3 and newer look for them (#224, thanks
  @frenck).

### 🐛 Fixed

- **Voice:** a reading with a decimal point is read as one in every language (in German, `1234.567` was recorded as
  1234567). "The water meter reads …" goes to the meter's task that takes a reading when another of its tasks matches
  too. "Postpone by minus three days" is refused instead of moving the due date earlier, and an overdue task can be
  postponed to today, as in the panel.
- **Settings and setup:** General settings and the type step of an AND/OR condition showed "Translation Error".
  *Reconfigure* on the global settings entry turned it into an object; it is refused now. A new sensor task added
  after editing another one started with that task's sensors. Adding a task to an archived object, or to one at the
  task limit, says why instead of dropping the task. An unknown currency (from an import) or a negative counter start
  no longer blocks saving the form. Errors of the panel's settings page read in your language.
- **Notifications:** a persistent-notification card is dismissed when its task is done, like a phone notification.
  With a daily limit, postponed, muted, snoozed and vacation-silenced tasks no longer hold back the budget other tasks
  wait for. Skipping or resetting an overdue task while a refresh ran could send its reminder again.
- **Triggers:** a state trigger with a hold time resumes its window when its sensor comes back late after a restart
  (Zigbee, Z-Wave). A counter completed while its sensor had no reading does not fire again after a restart that comes
  before the next reading. A runtime trigger whose sensor is unavailable at startup books the hours the device ran
  meanwhile. Undo after a completion or a skip puts the sensor progress back: a pump at 180 of 200 hours read 0.
- **Schedules:** postponing the last occurrence of a series past its end date ended the series and marked the task
  done; the occurrence stays now. The "next dates" preview (task dialog and options) counts a postponement, the planned
  anchor, an early-completed calendar occurrence and the creation day of a task never done. A completed one-time task
  with a sensor trigger is done, and a postponement no longer brings it back. "Ends after N times" goes up to 500, what
  the history keeps, and the history gives up skips and trigger entries before completions: "ends after 600" never
  ended. The calendar shows a paused object's buy task that other objects still draw on. The vacation preview has a
  task become overdue the day after its due date, not on it. Completions on either side of the clocks going back, or
  imported in UTC, are numbered and ordered by their time.
- **Imports and actions:** a device swap hands a completion action it changed to the user who chose the device. The
  JSON import drops a list in a text field, and a number as an object name or odd task references in a group no longer
  stop the whole import. A CSV import keeps a task archived on its own when its object is archived too. A malformed
  trigger is refused with a reason instead of "Unknown error". The `add_object` action refuses a blank name and stores
  `20261001` as `2026-10-01`. The settings import stores vacation dates as days, ignores a vacation that ends before it
  starts, and gives a group or view whose id is too long a new id.
- **Spare parts and budget:** folding a battery alias part takes price, package size and restock quantity from one
  side (a cell could cost a quarter, and a restock of 8 cells became 8 packs), and a second buy reminder for the part
  goes. A completion drawing on another object's part while that object reloads takes the part instead of raising a
  false repair, and the budget counts that object's spending. Automatic deletion of archived one-off tasks keeps those
  that recorded a cost: their spending left the budget and the area totals.
- **Panel:** a late answer no longer shows another object's spare parts, another entity's attributes or old "next
  dates" in the task dialog. The object booklet waits for the full history before it prints. The ⋮ menus and the
  object quick-actions task list work with the keyboard, and the task dialog's selects and icon buttons have names
  for screen readers.

## [2.106.0] - 2026-10-20

### ✨ Changed

- **Ask which cells went in offers rechargeables without a Battery Notes change** (D#213): the choice listed only the
  battery types the fleet had a part for, and it creates one for each type a Battery Notes device uses. With every
  device on disposables there was nothing to choose, so *Replaced* never asked. It now also offers the NiMH kind of
  every AAAA, AAA, AA, C, D and 9V device (`AAA NiMH`), unless a rechargeable of that size is already offered. The
  first *Replaced* that picks it adds the spare part,
  uncounted like every rechargeable cell part. Coin cells and 18650 cells still don't ask, and a part you delete is
  not offered again.
- **Options → Manage groups opens the group** instead of deleting it on the spot: rename it there, or tick *Delete
  this group*. The tasks stay either way.

### 🐛 Fixed

- **A copied object sets up again** (#221): a task saved in the task dialog without a sensor trigger was stored with an
  empty trigger, and the first start of a copy, a replacement or an import of it failed with "Setup error", whatever
  was tried. Such a task is stored without one now, and a copy the earlier version left broken loads after the update
  with no change by hand.
- **Reminders held back before a restart are sent:** after a restart every task that was already due was marked as
  reminded. A reminder a vacation, a mute or a switched-off status had held back, or one for a task that became due
  while Home Assistant was down, never came; a *triggered* reminder, sent once, was lost for good.
- **Voice tells "Smoke detector 1" from "Smoke detector 2":** a single digit or letter in a name was ignored, so two
  such tasks were always ambiguous, and so was the phrase the answer suggested.
- **The battery fleet cannot be replaced:** *Replace* on the fleet ran a second fleet whose spare parts nothing used,
  while the fleet commands kept acting on the archived original. The menu no longer offers *Duplicate* and *Replace* on
  the fleet, and a fleet replaced earlier is found again.
- **Imported dates are checked:** a CSV or JSON import kept a date it could not read (a spreadsheet saves
  `01.10.2026`): the task never fell due, and the object could not be saved any more. Such a date is dropped with a
  warning, and `20261001` is stored as `2026-10-01`.
- **Correcting the latest completion keeps the schedule:** a task planned for the 1st, completed on the 5th and
  corrected to the 4th, fell due on the 4th from then on, and a weekday task completed early was due again.
- **AND/OR triggers right after a completion:** a problem that came back within ten minutes of a completion was lost
  until the next restart, and its end could record a second completion for the one job.
- **Renaming an entity reaches objects that are not loaded:** a disabled object kept its counter start, runtime hours
  and the rest under the old name, and a trigger repair on it wrote its note in the wrong place.
- **Battery fleet and spare parts money:** a part linked to the fleet task by hand was listed as used on every fleet
  completion, though nothing was taken, and a deleted entry put it back on the shelf. With spare parts counted when
  used, batteries for the fleet never counted at all; they count when bought now.
- **A shared spare part's history moves with it:** after its owner was deleted or replaced, deleting or editing a
  completion that used the part put it back on a shelf that no longer counted.
- **Panel:** after an undo, the area pages and the object booklet kept showing the undone entry and its cost. On a slow
  phone, the object quick actions could show one object under another's name, and saving wrote it over that one. After
  a pick in a ⋮ menu, the next click on ⋮ opened and closed it at once.

## [2.105.0] - 2026-10-18

### ✨ Added

- **A battery counts as low only after a while** (#219): some sensors, Shelly BT ones among them, report a very low
  level for a few minutes and recover by themselves. Such a dip put the battery on the list, triggered the fleet task
  and, with *Record a replacement automatically* on, recorded a replacement once it recovered. *Settings → General →
  Battery counts as low after (minutes)* sets how long a battery must read low before it counts as low. The default
  0 keeps "at once".
- **Dispose of used spare parts** (#218): a dead cell on the *to charge* pile, or a blade past sharpening, is thrown
  away with **Dispose** next to *Charged*, in the parts list and in the battery fleet. It asks how many (one by
  default) and takes them off the pile without putting them back in stock, so the reorder threshold and the shopping
  reminder see that they are gone.
- **The part actions as services** (#218): `part_restock` (`delta` or `absolute`), `part_ready_again` and
  `part_dispose`, addressed by the part's stock sensor, for automations and dashboard buttons. They need write access
  like the panel's buttons, take several parts at once and return the new counts when asked for a response.

### 🐛 Fixed

- **Voice completes the task you named, or asks:** for a phrase it could not match word by word, the fallback took
  any stored name it found inside the phrase. *Spülmaschine Filter reinigen* completed the pool's *Filter*, and
  *Ölfilterwechsel* matched *Filter* too. A name now has to stand as a word of its own, with its object named as
  well or nothing else said; a compound of object and name (*Poolfilter*) still counts. The same rule finds the part
  to restock by voice.
- **Quiet hours: a person's reminders reach their own phones:** the one summary at the end of the quiet hours went to
  the household service only and marked every reminder in it as sent. A reminder meant for one person, which every
  midnight due date is, never reached that person's phone. Each person now gets a summary of their own reminders on
  their phones, and the household service one for the rest. A summary that cannot be delivered keeps its reminders
  for the next attempt.
- **A trigger watching several sensors announces the task once:** each sensor reported its own crossing as the
  task's. With *all sensors*, one sensor over its limit wrote a *Triggered* history entry and fired the activation
  event while the task stayed OK; with *any sensor*, every further sensor wrote one more, and each one clearing fired
  the deactivation event while another still held the task. The task is announced when it changes now.
- **The *to charge* pile no longer grows on its own:** a swap with no charged cells counted in stock took the cells
  from nowhere and still put the empty ones on the pile, so with nobody pressing *Charged* the pile grew by the
  device's cells on every swap. The cells that went in now come off the pile when the stock has none: they were
  charged, never marked ready.
- **Automatic record: a charge or a swap by the cells that went in** (D#213): with *Ask which cells went in* on, an
  `AA NiMH` note that runs on disposables took every recovery for a charge and never recorded the swap. Whether a
  recovery was a charge follows the cells chosen at the last *Replaced* now. The shopping list and the forecast still
  follow the type in Battery Notes.

## [2.104.1] - 2026-10-18

### 🐛 Fixed

- **A due-date trigger no longer keeps Home Assistant busy when the clocks change:** a task that fires a set number
  of days before a date the device reports (a filter change or a service due date) woke an hour early when the
  clocks go back inside that lead time. It read "not yet" and tried again at once, over and over for a whole hour.
  This hit each such trigger once a year, in most of Europe on 25 October and in the US on 1 November. With the
  clocks going forward it woke an hour late. It now wakes at the exact moment the date comes within the lead time.

## [2.104.0] - 2026-10-17

### ✨ Added

- **The task dialog is grouped by question** (#216, first draft): name, object, type and priority at the top, then
  *Schedule* (the schedule with the last-done day, the warning days and adaptive scheduling), *Sensor trigger* (sensor
  tasks), *Completing it* (checklist, readings, parts, required fields, the earliest completion, tag scan, skipping,
  cycle phases, completion action), *People and notifications* and *Details* (labels, notes, link, icon, enabled).
  Each section has a heading that stands out while scrolling. Cycle phases fold away until a task has some. All
  field labels and help texts share one style, the labels field is a regular text field, and the selects and
  checkbox rows look like their neighbours.
- **Battery fleet: ask which cells went in** (D#213, opt-in): a device takes whatever is in the drawer. With
  *Ask which cells went in* switched on in the roster, *Replaced* asks which cells of the device's size went in:
  the type Battery Notes names, or another type of that size the fleet has a part for (it has one for every type
  a Battery Notes device uses, so `AAA NiMH` next to `AAA` once one device runs on NiMH). It books those and
  remembers them for the device. Rechargeable cells taken out go on
  their *to charge* pile, disposable ones are simply gone. Picked the wrong ones? Choose again the same day and
  the first choice is corrected. Battery Notes keeps its type; the shopping list and the forecast follow it.

### 🐛 Fixed

- **Settings and dialogs look alike:** the settings page's hints read as large as the settings they explain and
  some of its buttons and fields had the browser's default look; the quick actions' skip, reset and postpone forms,
  the history editor and the completion dialog used their own label sizes. They now share the dialogs' label,
  help-text and field styles.
- **Correcting the history keeps the dates you set:** after a reset to an earlier day, or with a *Last performed*
  day set in the task dialog, fixing a note or a cost on an old history entry moved the task's last-done day to the
  newest entry, and a postponed date was lost with it. The day now moves only when the edit or the delete changes
  which entry is the latest. A completion recorded after a reset to an earlier day also counts as the latest one now.
- **A suggested interval keeps the season and the end:** applying the interval the adaptive scheduling suggests
  dropped a task's seasonal window and its *Ends after* setting.
- **A nested object stays editable when its parent is deleted:** the object kept pointing at the deleted parent and
  refused every later change (*No maintenance object*). Deleting an object now detaches the objects nested under it,
  and an object saved with a parent that no longer exists drops it.
- **A reminder whose task was already done does nothing:** when a task was completed in the panel, by voice or with a
  tag, the reminder stayed on the phones, and its *Complete* or *Skip* button acted on the next cycle: a second
  history entry, the rotation moved on twice, a planned date skipped. A reminder sent in the current cycle is now
  taken off the phones when the task is closed anywhere, and the buttons of an older reminder only remove it.
- **No more "clear_notification" messages:** removing a reminder sent that text to the household notify service as
  well, so a Telegram group, a notify group or a persistent notification showed it. It now goes to phones with the
  Companion app only; a notify group is cleared on the phones among its members.
- **AND/OR triggers start fresh after a completion:** a condition over several sensors with *all must trigger* kept
  the sensors' states from before the completion, so one sensor crossing again made it true although the others
  had long recovered. *Complete when the sensor recovers* now also works on an AND/OR trigger; it never fired there.
- **A hold time counts from the crossing:** with *for 30 minutes*, a crossing recorded before a restart outlived the
  value returning to normal, and the next crossing days later triggered at once. The first readings after a restart
  were not saved at all; they are now saved once Home Assistant has started.
- **One odd counter reading no longer resets the count:** a single reading below the starting value (a sensor
  reporting 0 for a moment) restarted a delta counter from 0, and the next real reading triggered the task. A drop
  now counts as the counter's reset only when the next reading is still below the starting value, or when two
  minutes pass without a higher one.
- **Editing a trigger in the options flow starts from its settings:** every step showed blank or default values,
  so saving the form unchanged reset the limits, the hold time, the from and to states, the running states, the
  days before, the attribute and the any/all setting. Adding a trigger to a one-time task kept no due date, and
  any task got the default warning days instead of its own. The safety interval is now shown as well, and clearing
  it removes it. Editing an AND/OR trigger keeps the safety interval, shows the stored AND or OR, and keeps
  whether trigger and interval are both required.
- **A shared task keeps its last person:** when one of the two people sharing a task was deleted in Home Assistant,
  the task was left without anyone. The remaining person now keeps it.
- **A tag moves on with the task:** a scanned tag completed nothing when an archived or paused task still carried
  it, even though an active task had the same tag. The active task is completed now.
- **Completion photos don't fill up an object:** the limit of 100 documents per object counted every completion
  photo, so a daily task that asks for a photo could no longer be completed after about three months. Photos that
  belong to a completion no longer count.
- **Restored documents become searchable:** a document whose file was not yet back when the text index ran was
  marked as unreadable for good. It is now indexed once the file arrives, and documents marked that way before are
  tried once more.
- **Restoring a large documents archive needs far less memory:** the archive was read into memory whole, and every
  file in it again, which could take about a gigabyte. Files are now copied one at a time. A password-protected
  archive is refused with a clear message instead of an error.
- **A shared pool's shopping reminder works while its owner is paused:** the reminder for a pool that other objects
  still use was frozen with the paused object: no notification, no shopping-list entry, and *Complete* was refused.
- **A replaced object's parts are not counted twice:** after *Replace…*, the archived object's copies of the parts
  still counted toward *Parts to reorder*, showed up in the parts overview, and made voice commands ask which of two
  parts was meant.
- **One battery swap uses its spare cells once:** pressing *Replaced* twice on the same day, or after the swap had
  been recorded automatically, took the cells from stock again. A level jump from before the recorded replacement
  is no longer offered as an unrecorded swap.
- **The dashboard card keeps its objects after a rename:** a card limited to some objects showed *All caught up*
  once one of them was renamed, and the card editor no longer showed the old name to untick. The editor now stores
  the objects themselves, and a name or label that no longer exists is shown struck through so it can be removed.
  The generated area and floor views filter by area.
- **One-card dashboard views stay put:** the dashboard's self-repair took an area or section view with only one card
  for a failed one and reloaded it every few seconds, three times.
- **A new task starts with notifications on:** *No notifications* of the task edited before carried over into the
  next new task, and so did a calendar schedule's calendar.
- **Editing a part keeps its current stock:** saving a part sent the stock and the used ones from when the form was
  opened, which undid completions and *Ready again* in the meantime. Only a changed number is saved now.
- **Ticking a checklist item by its text works:** tapping the text of a checklist item in the complete dialog
  ticked and unticked it at once.
- **Sensor readings read the same everywhere:** the task lists showed every reading with a decimal
  (*100.0 / 100 cycles*, *360.0*) while the task page did not; both now show decimals only where the value has
  them, and a very small target such as a 0.01 h runtime reads as such instead of *0*. On a phone the trend arrow no
  longer pushes the unit out of the row.
- **Charts:** a threshold at an exact level (*=* or *≠*) is drawn as a line like the other limits, readings that
  are all positive no longer get an axis below zero, the y-axis shows as many decimals as its steps need, and a
  chart that covers less than two days labels its time axis with clock times instead of the same date under every
  tick.
- **A task due when its device says so shows that date:** for a due-date trigger, the task page's *Next due* and
  *Days until due* showed *—* while the trigger itself said *2 days*. They now show the date the sensor reports,
  marked *Reported by the sensor*.
- **Undoing a purchase reopens the one shopping reminder:** after *Undo* on a completed buy reminder, a second
  reminder for the same part appeared, and the price the purchase had set for the part stayed.
- **A completion action is followed wherever it names its entity:** an action that names its button in the data
  instead of the target (*button.press* accepts both) was not moved to the new device by *Replace…*, not checked for
  a deleted entity, and not waited for while Home Assistant starts. The repair for a deleted entity replaced the
  whole list of targets; it now replaces only the missing one.
- **"I bought …" completes a reminder once:** a buy reminder completed a moment before was taken for an open one and
  completed again.
- **The budget updates at once:** a completion whose only cost was the value of its parts (spare parts count *When
  used*), and an undone completion, left the totals unchanged until the next hourly refresh.
- **Duplicating an object twice works:** the second copy failed because both were called *X (copy)*; it is now
  *X (copy) 2*. Creating an object under a name that is already taken says so, in the panel (also on the check
  before saving) and in the *add_object* action, instead of *already_configured*. The *add_object* action accepts
  names up to 200 characters, like the panel.
- **A duplicate is a new unit:** the copy of a paused object was paused as well, kept the original's *Replaces* and
  *Replaced by* links, and its tasks still counted as created from a template or an integration.
- **Deleting a part removes all of its links:** links in a task's phases, and links from other objects that use
  the part's shared pool, kept pointing at the deleted part and raised a *broken part link* repair on the next
  completion. The parts overview now also lists tasks that use a part only in one of their phases.
- **An archived object gets no new tasks:** the *add_task* action, the options flow and *Adopt problem sensors*
  added tasks to an archived object, where nobody saw them but they still sent reminders.
- **A task whose schedule contradicts itself is refused:** the WebSocket API stored an unknown schedule type, a
  one-time task without a due date and a manual task with an interval, which the *add_task* action already refused.
  In the task dialog, *Save* now waits for a one-time task's due date.
- **Imports follow one set of rules:** a JSON backup and a CSV file with the same task became two different tasks.
  The CSV import kept an interval of 0 and 999 warning days (saved as 1 and 365) and accepted dates such as
  2026-02-31; the JSON import accepted any due date and dropped an interval written as text. Both now read
  intervals, warning days and due dates the same way. The settings import accepts 0 to 14 vacation buffer days
  only, lists each exempt task once, and keeps group descriptions up to 2,000 characters instead of cutting them
  at 200.
- **The CSV keeps the place:** an object's place (a zone) and *Remind only while somebody is there* were lost in a
  CSV export and import.
- **Names are trimmed:** the setup and options flows saved names with leading or trailing spaces, and names of
  spaces only. Such a name is refused now; when editing a task in the options flow it keeps the old name.
- **Web links count toward the document limit:** the limit of 100 documents per object applied to uploads only, and
  two uploads at the same moment could both get past it.
- **An object's area reads the same everywhere:** the object's quick actions showed the area's internal ID and the
  dates unformatted, and grouping by area said *Unassigned* in one list and *No area* in another.
- **History colours agree:** the task history, the object history and the area view coloured the entry types
  differently, and missed entries had no colour in the task history.
- **A finished vacation says so on the card:** the vacation card showed *Scheduled* for a vacation that was already
  over, while the settings said it had ended. The settings judged the end by midnight UTC instead of Home
  Assistant's day.
- **Saved views remember the place filter:** applying a saved view kept whatever place was picked before. The
  dashboard card applies a view's place too.
- **Credits are named everywhere:** the object history, the area view and its printable record showed a credit as
  *-50 €*; they now say *Credit: 50 €* like the task history. The task page's average cost shows *—* instead of
  *0* until a completion has a cost.
- **Smaller fixes:** the work sheet prints the priority's name instead of its internal key; moving a history entry
  into the future is refused in your language; the complete dialog opened from a dashboard card or the calendar card
  now offers *Undo* like the panel.
- **A task of an archived object stays archived:** restoring one task of an archived object made it live in an
  object nobody sees, and it sent reminders. Restore the object first.
- **Other open panels follow at once:** renaming or deleting an object showed in the other open panels and cards
  only after the next refresh, up to five minutes later.
- **Deleting one history entry deletes one:** two entries recorded at the same moment were both removed.
- **Postponing is checked:** a date in the past, and a one-time task that is already done, can no longer be
  postponed (the task came back as due).
- **Adopted problem sensors keep only known people:** the adoption stored a responsible person that did not exist,
  and the task showed an unknown assignee. Settings remembered from an earlier adoption are no longer lost when an
  adoption fails.
- **Runtime counting stops while the sensor is gone:** after a restart, a runtime trigger whose sensor stayed
  unavailable kept adding hours every five minutes, for good if the sensor never came back.
- **Editing a done to-do item records nothing:** renaming or re-dating an item the maintenance to-do list showed as
  done recorded a new completion.
- **No forecast from the wrong values:** a trigger on an attribute (a vacuum's battery level beside its state) got a
  forecast computed from the entity's state.
- **Mirrored to-do lists stay tidy:** a list whose provider hides row IDs got the same row added again on every check.
- **A deleted area takes its spending sensors along** instead of keeping them until the next restart.
- **A double tap on Skip skips once:** two taps within seconds (two phones, a double click) skipped two occurrences.
  A skip right after a reset or a completion, or a retry after a skip that could not be saved, still counts.
- **Seasonal planned series keep their rhythm:** a task anchored to its planned dates (for example every two weeks,
  April to October) now comes due on the first date of its own grid inside the season. It used to start the
  season on the 1st and stayed on the 1st from then on.
- **Repairs:** a paused task no longer raises *missing trigger entity* repairs. A repair about an entity the task no
  longer uses (changed in the panel since) is removed instead of applied, and removing a sensor trigger keeps a
  weekday or calendar schedule. Repair dialogs show a sentence instead of a raw key when nothing is left to repair.
- **Archived and disabled counts as archived:** such a task counted as live in the status counts.
- **A reset starts the checklist afresh**, like a skip.
- **The next person shows at once:** after a completion moved a shared task on, the task still named the previous
  person until the next refresh.
- **Later is later:** a completion recorded after the clocks went back, or after restoring a backup written in UTC,
  could be taken for a back-dated entry. Times are compared as moments now, not as text, also in the check before an
  automatic completion.
- **Applying a suggested interval says when it cannot:** for a task with a weekday or calendar schedule, the panel
  said "applied" though nothing changed.
- **The daily clean-up also runs after a restart:** done one-time tasks are archived and deleted ten minutes after
  each start too, so a system restarted every night no longer skips it.
- **Skipping with the time of day switched off** no longer records a task due later today as missed.
- **CSV:** a file saved with semicolons (spreadsheets in many languages do this) is read, and a damaged file gives a
  clear message instead of an unknown error. Objects without tasks are exported and imported, a task's own archive
  or pause survives the round trip, and people who do not exist here are cleared like in the JSON import.
- **Imports:** document records with numbers or lists where text belongs no longer break the documents list or the
  file view; a file with a broken objects list no longer changes the settings before it is refused; a completion
  action aimed at a device follows that device to the new installation; the backup carries each task's completion
  counter, so reference numbers are not handed out twice after a restore.
- **Documents:** restoring a documents archive names the objects that match nothing here (their files stay, so a
  backup imported afterwards still finds them). Deleting the last object removes its documents too, and document
  links answer *not found* instead of an error once the integration is gone.
- **Battery fleet:** a renamed battery sensor keeps its replacement history and its open low-battery episode;
  merged battery parts also move the links in task phases; an object whose name contains "part" no longer loses its
  task entities at startup.
- **Spare parts:** a cost typed on a skip or reset entry no longer counts toward the task's total (the budget never
  counted it); giving back a reusable part that was already ready again no longer counts it twice; renaming a part
  renames its stock sensor at once.
- **Options flow:** a one-time task's due date is pre-filled; the responsible person, the shared list, the rotation
  and the household notification service can be cleared; the shared list survives a save while fewer than two
  users are active; closing the dialog with its X still reloads the object; the adaptive scheduling form keeps the
  task's name on an error; a tag two tasks share no longer blocks editing them; an imported priority outside the
  three levels no longer makes the form unsaveable; the maintenance calendar itself is no longer offered as the
  source of a calendar schedule; the priority and rotation choices are translated.
- **Notifications:** the summary after quiet hours leaves out tasks done or muted since; reminders that waited for
  the daily limit or for the end of quiet hours are no longer marked as sent after a restart; a bundle counts only
  reminders due now (one new task went out as a "bundle" without its buttons); a persistent notification replaces
  the previous one for the same task; the daily count and the budget alert survive a restart; "no notification
  target" is logged once per task; arriving at a place where nothing could be sent no longer silences the next
  arrival.
- **Voice:** "what is due today" no longer lists every task that is due soon.
- **Panel and cards:** the Today tab ignores the status filter picked on the dashboard; going back to a task page
  loads its full history; several vacation changes in a row are all saved, and a refused one no longer stays shown
  as saved; an object's quick actions show an error instead of loading forever; in the panel, a calendar event opens
  the task page instead of a dialog on top; the calendar's past view opens the editor only for entries that can be
  edited; *New task* no longer offers an archived object; *in 3 days* takes the right plural form in Russian,
  Ukrainian and Czech; a sensor used by a counter task and by a level task shows each its own chart and sparkline; a
  card moved on the page no longer keeps a second live connection.

### ✨ Changed

Rules that were written out in several places now live in one. Where one copy behaved differently, all of them
follow the intended rule now:

- **Imports:**
  - A spare part's shop link written `HTTPS://…` no longer drops the whole part from a JSON import. An over-long
    link drops only the link.
  - A backup's pause end with a time of day no longer ends the pause on the first refresh.
  - The CSV import removes duplicate labels before it applies the 25-label limit.
  - An unknown priority is now dropped by the JSON import too, as the CSV import already did.
  - The settings import cleans its groups like creating a group does.
- **Dates:** a pause end, an object's installation and warranty dates and the vacation days are stored as
  `YYYY-MM-DD`, even when typed as `20261231`.
- **Archive:** a task paused on its own no longer reads *done today* after it comes back from the archive.
- **Task links:** a task's documentation link loses its surrounding blanks, like an object's.
- **Back-dated completions:** a completion sent by an automation with a UTC offset, dated just before midnight here,
  is no longer refused as too early.
- **Battery fleet:** merging rechargeable battery parts keeps their charging pile counted.
- **Notifications:** *completed by* names the person the way voice does, not by the login name.
- **Panel and cards:**
  - *Undo* names the server's reason instead of *Action failed*.
  - The budget tiles warn at the default threshold when none is stored.
  - Counts and charging piles use the viewer's number format.
  - The object's service history loads only the histories that are cut short. A server reply without a list keeps
    the entries already shown, here and in the calendar's past view.
  - A failed history load no longer clears the task page opened meanwhile.
  - QR print pages escape apostrophes too.
  - The success green is the theme's everywhere.

## [2.103.5] - 2026-10-16

### 🐛 Fixed

- **The panel and the cards no longer freeze in a language without a translation:** with Home Assistant set to
  Greek, Hebrew, Slovak, Romanian, Catalan, Croatian, Bulgarian, Serbian, Vietnamese, Norwegian Nynorsk or any
  other language outside the 22 the integration speaks, the panel and every card re-rendered in an endless loop
  and the browser tab stopped responding. They now read in English, as intended. A translation file that fails to
  load is tried again a minute later instead of on every update.
- **Photos in the Documents section are kept:** a photo filed under the *Photo* category, or taken with the
  section's camera button, looked like an abandoned completion photo to the daily clean-up, which deleted it a day
  later. Only photos taken for a completion are cleaned up now, and only while no history entry points at them.
- **A yearly task stays yearly:** the templates' yearly and twice-yearly tasks (*Annual inspection* on
  1 September, *Bleed radiators* on 1 October and 62 more) became monthly as soon as they were edited in the panel
  or in the options flow, because their months were dropped on save. The task dialog now shows the months of a day-of-month or
  nth-weekday pattern (*Only in these months*), the task page and the reports name them (*Day 1 · Sep*), and an
  edit that does not mention them keeps them.
- **A late entry keeps the trigger's progress:** recording a completion dated before the last one reset the sensor
  triggers like a fresh completion: a runtime task lost its hours, a distance counter its baseline, and a
  triggered task went back to OK. A backdated entry now only adds to the history.
- **The panel imports its own CSV again:** since 2.100.0 the CSV export starts with the object's id, and the
  import box only recognised a CSV that started with the object's name; it refused the panel's own export as
  "not valid JSON or YAML". A CSV saved by a spreadsheet with a byte-order mark is read correctly too.
- **Undo puts a task back as it was:** *Undo* after archiving or pausing a task or an object restored it with a
  fresh cycle from today, so an overdue task came back as due in a month and a postponed date was lost. Undo now
  keeps the dates; unarchiving or resuming later still starts a fresh cycle.
- **Every surface tells the same story** (a live check walked a task through its whole life and compared the
  panel, the card, the entities, the to-do list and the calendar after every step):
  - **The countdown sensor's id matches its siblings:** on an object created in an area, Home Assistant puts the
    area in front of a task's entity ids (`sensor.garage_family_car_oil_change`), but the days-until-due countdown
    skipped it (`sensor.family_car_oil_change_days_until_due`). New countdown sensors now share the prefix and keep
    the `_days_until_due` ending in every language. Existing ones keep their id, so cards that use them keep
    working.
  - **The summary sensors follow at once:** the overdue, due-soon and triggered counts trailed a skip or a
    completion by up to ten seconds. They now follow within a second.
  - **A falling sensor reads as falling:** the sensor forecast showed *Trend: Stable* for a filter losing 1.4 % a
    day, 40 points in a month and past its threshold, because the trend needed a change of 5 % per day. It now
    counts 5 % over 30 days.
  - **The Today view separates triggered tasks:** its *Overdue* section also held the triggered sensor tasks (8
    under a header that said 4 overdue and 4 triggered). They have their own *Triggered* section now and say when
    they were last done instead of a dash.
  - **The threshold hint names every limit:** the hint under a threshold trigger mentioned *above* and *below*
    only; the *equal to* and *different from* limits fire as well and are now named too.
  - **Both calendars put an overdue task on today:** the panel's Calendar tab showed an overdue or triggered task
    on today, the integration's calendar entity on its past due date. The calendar entity now shows it on today
    as well, as an all-day event with its due date in the description. A calendar-trigger automation sees such a
    task again each day until it is done. A timed event of today that has already ended is no longer shown as
    the calendar's next event.
- **Docs:** the examples said the countdown's id is translated on a non-English Home Assistant; it has ended in
  `_days_until_due` in every language since 2.43.

## [2.103.4] - 2026-10-16

### ✨ Changed

- **A manual task without a due date says so (D#203):** its green *OK* pill looked like every task that is on
  schedule, so it was easy to miss in a long list. It now reads **No due date** in a grey outline, the same grey as
  its *done 23 d ago*, in the task lists, the task page and the card's dialogs; the card's status dot turns grey
  too. Only the display changes: the task still counts as OK for the summaries, filters, sensors and automations.
  A manual task postponed to a date shows its usual status.

### 🐛 Fixed

- **Counter helpers can trigger a sensor-based task (#215):** a counter helper (`counter.…`) counts prints, washes
  or uses, and a threshold or counter trigger reads its count like a sensor. The entity picker of the task dialog
  left it out since 2.56.0 (before, the entity was typed in and counters worked), and the setup flow never offered
  it. Both offer it now, also for the conditions of a combined trigger, where the setup flow had a shorter list
  than the dialog.
- **More entities can trigger a sensor-based task:** the same picker left out entities the triggers read, so they
  could no longer be chosen after 2.56.0: a selection (`select`, `input_select`) for a state change such as a
  washer programme, a date (`input_datetime`, `date`, `datetime`) for the due-date trigger, a `timer` and an
  `update`. A task that already watched one of them could not be saved in the trigger step of *Configure* without
  picking another entity. Both are fixed.
- **Any sensor can be the environmental sensor:** the picker offered only temperature, humidity and pressure
  sensors, although the correlation works with any sensor that keeps statistics, such as fine dust for an air
  filter or soil moisture for a garden task.

## [2.103.3] - 2026-10-15

### 🐛 Fixed

- **Monthly tasks on the 29th to 31st keep their day:** a task that repeats monthly or yearly *from planned date*
  and falls on the 29th, 30th or 31st moved to a short month's last day, and then stayed there: 31 January, 28
  February, 28 March and so on. It now goes back to its own day: 28 February, 31 March, 30 April, 31 May. A
  yearly task on 29 February returns to it in the next leap year. Tasks counted from their completion date start
  from the day they were done, as before.
- **Skipping or completing is quick on objects with sensor forecasts:** every refresh of an object read up to 180
  days of recorder statistics for each sensor-based task with a forecast, so a skip or a completion there waited
  about half a second (more on a slow database) for numbers that change once an hour. The statistics are now read
  once per hour; a click uses the last hour's forecast and the next background refresh brings the new one. The
  thresholds, the counter baseline, the environmental sensor's current value and the completions are still taken
  fresh on every refresh. In a test home with five such tasks a skip went from 160 ms to 20 ms.

## [2.103.2] - 2026-10-15

### 🐛 Fixed

- **Batteries stay in the fleet when their device goes offline with Battery Notes 3.7.2:** Battery Notes 3.7.2
  shows a note as *unavailable* while its battery's device is offline (before it showed *unknown*), and Home
  Assistant then drops the note's details such as type, quantity and the low flag. The fleet lost such a battery
  completely: a dead battery that took its device offline left *Buy now*, the shopping list and the count of low
  batteries, and the fleet task could complete itself. The fleet now takes the details from the note's type and
  last-replaced sensors and keeps a battery that was low counted as low until its device reports again. A battery
  that was fine stays listed as offline with its forecast. Devices that report only a low binary are held the same
  way while they are offline.
- **A recorded replacement reaches the right note:** recording a detected battery swap sent the date to Battery
  Notes by device, and Battery Notes 3.7.2 then picks the device's own note. A note on a single battery entity
  of a device is now addressed through that entity.

## [2.103.1] - 2026-10-15

### 🐛 Fixed

- **The battery fleet's columns line up:** the *replaced* button sat one column further left on rows without a
  percentage (offline devices, Battery Notes without a sensor) than on rows with one, 40 px apart in the same
  list. It now has one column on every row. The right-hand columns (percentage, button, date, hide) also have the
  same width in *Buy now*, *Needed soon* and the full list, so the dates of the three lists end at one edge.
- **A passed battery forecast keeps its date:** when the expected replacement date of a battery has passed but
  the battery still reports healthy, the fleet showed today's date for it, every day anew, because the days left
  are held at 0 for sorting. It now shows the date the forecast actually ran out, with the warning sign as before.
  The fleet overview's rows carry that forecast unclamped as `forecast_days` (negative once passed).
- **Battery percentages are only red when low:** every percentage in the battery fleet was red, a full battery in
  *Needed soon* included, because the number used to appear only in *Buy now*. It now takes the colour of the bar
  next to it: red at or below the battery's own threshold, orange just above it, plain text when healthy.
- **The maintenance calendar keeps updating after a rename:** renaming the calendar's entity ID made Home
  Assistant remove it and add it back, and the calendar then counted itself as removed: new, completed and
  rescheduled tasks no longer reached it until Home Assistant restarted or the integration was reloaded. It picks
  up again at once now. From Home Assistant 2026.11 a renamed entity is changed in place instead of being removed
  and added back; every entity of the integration takes part in that already.
- **Task rows line up on their first line:** in the task list each cell was centred on its own, and the due cell
  is a stack (date, then bar, sensor value and the small chart), so in sensor rows the date sat up to 24 px above
  the type next to it. Status, object, task, type, date and the button labels now share one line, and what a cell
  stacks below hangs underneath. On a phone a date that wraps in its narrow column ends flush right like the bar
  under it.
- **Long task lists no longer freeze while scrolling:** above 120 tasks the list only draws the rows on screen and
  estimates the rest from a row height. It took that height from whichever row came first after every redraw,
  and with rows of different heights (a sensor row is taller) the estimate could flip between two values for
  good, which froze the page. The height is now the mean of the rows on screen, taken once per scroll.

## [2.103.0] - 2026-10-13

### ✨ Added

- **The panel asks for a restart after an update:** HACS installs a new version right away, but Home Assistant
  keeps running the old code until it restarts, and in between an action can fail with nothing but *Unknown
  error* (seen when completing a task). The integration now notes the version it started with, and while the
  files on disk are newer the panel shows *Maintenance Supporter was updated to X. Restart Home Assistant to finish
  the update.* An action whose call fails that way (in the panel, the cards or their dialogs) says to restart
  instead of *Unknown error*. This works from the update after this one on: the running code has to know how to
  check. `maintenance_supporter/version` answers `installed_version` and `restart_pending` next to `version`.
- **The interval anchor explains itself:** under *Interval anchor* in the task dialog, a short text now says what
  the two choices do. *From completion date* counts the next due date from the day the task is done, so doing it
  early moves the schedule earlier; *From planned date* keeps the schedule's dates, for example for a bill paid
  weeks before it is due.

### 🐛 Fixed

- **Adopting many problem sensors works on a phone:** with dozens of problem sensors (54 from 18 Matter devices in
  the report), the summary of what adopting changes took the whole dialog and the list of sensors shrank to
  nothing, so none could be picked. The title and the buttons now stay in place and everything between them
  scrolls as one; *Selected n / m* stays at the top while scrolling. The summary shows its totals (*Tasks: 54 ·
  objects: 18*) and folds its per-object lines once it names more than three objects. The suggested-setups and
  saved-views dialogs got the same frame, and all three now close on Escape.

## [2.102.1] - 2026-10-12

### 🐛 Fixed

- **App links survive Replace object and a restore:** a document's link that opens an app (`obsidian://`,
  `onenote:`, new in 2.102.0) was dropped when the object was replaced, imported from a JSON export or restored
  from a documents ZIP, because that path still took web links only. It now takes what adding a link takes, and
  still refuses links that run scripts or open local files. The *Add object* action's field description no longer
  says "http/https only".
- **A 9V rechargeable cell gets a part of its own:** the battery type folding reads a "9V" as a voltage and drops
  it, so a smoke detector noted *9V NiMH* shared its spare part with a lock's built-in *NiMH* pack, and *Replaced*
  on the lock took a charged 9V cell. A swappable cell's part now keeps its size, and a pack charged in place takes
  nothing from any part. A part 2.102.0 created under the wrong name is removed at start while nobody has counted
  it. Folding an alias part into its canonical one now carries the cells waiting to be charged along.
- **The waiting count is kept when a part is counted for the first time:** editing an uncounted reusable part (the
  battery fleet starts its cells so) to *4 ready, 2 to charge* saved the second number as 0, because it was written
  before the stock it belongs to. The part form and *Undo* now book the stock and the waiting pile together, so an
  undo no longer fires a *restocked* and then a *low* event, and the shopping reminder is not deleted and made
  again.
- **Bundled reminders reach a household without a notification service:** with bundling on and every reminder
  going to the people's own phones (no service set in *Settings*), an object with several due tasks notified
  nobody, because a bundle goes to that service only. Such tasks now go out one by one, each to whoever it is
  meant for.
- **Grouping and sorting by person list shared tasks:** the panel's person filter shows a task shared with Anna and
  Ben (nobody responsible) under both, but *Group by person* put it under *Unassigned* and *Sort by person* sorted
  it last. Both now follow the filter.
- **Completing from a phone on a rotation clears the right phones:** the notification was cleared on the phones of
  the next person in the rotation instead of the one who was reminded.
- **Assigning someone on a rotation keeps the rotation intact:** `task/assign_user` stored nobody, or a person
  outside the rotation, where editing the task keeps someone of the rotation on duty. With nobody on duty, a
  rotation now reminds everyone it rotates between, so this mattered. It now follows the same rule.
- **A re-adopted problem sensor keeps who its task is for:** un-adopting and adopting a problem sensor again kept
  the responsible person but lost who the task was shared with and its rotation.

## [2.102.0] - 2026-10-11

### ✨ Added

- **Parts that come back, and charged spares for rechargeable batteries:** a spare part can now be marked as not
  used up but readied again: charged (rechargeable cells, swappable packs), sharpened (mower blades), cleaned
  (washable filters), dried (desiccant), refilled (gas bottles) or restored. A task that uses it takes the ready
  ones from the stock and puts the used ones on a pile (*2 to charge*) with a one-click *Charged* button that puts
  them back. Cells waiting to be charged still count as owned, so they are never bought again; the reorder
  threshold and the shopping reminder react only when items are really gone. In the battery fleet, a rechargeable
  type that names a swappable cell (*AAA NiMH*, *AA Eneloop*, *18650*) gets such a part: count the charged spares,
  and *Replaced* on such a device takes charged cells and puts the empty ones on the pile; the fleet detail lists
  them with their *Charged* button. A pack built into its device gets no part, and an uncounted part changes
  nothing. Undo, deleting a completion, export/import and *Replace object* carry the pile. Eneloop cells now count
  as rechargeable.
- **Links that open an app:** a documentation link, a document's web link and a link in the notes may now open an
  app, for example a note in Obsidian (`obsidian://open?vault=…`), a OneNote page (`onenote:…`) or a mail
  (`mailto:`). Before, only web links were accepted, and a notes link to an app rendered as dead text because Home
  Assistant's own Markdown sanitiser drops such links; it now keeps its target. Links that run scripts or open
  local files (`javascript:`, `data:`, `file:` and the like) are still refused, with a message that names them.
- **A task shared without a rotation is meant for everyone it is shared with:** pick several people under *Shared
  with*, leave *Rotation* off, and until now only the notification service in Settings heard of the task (often one
  partner's phone), and nobody's person filter listed it. Now each of them gets its reminders on their own phones,
  completing it from one phone clears it from the others, and it is listed under each of them wherever tasks are
  filtered by person: the panel, the card and the calendar card, saved views, "my tasks" by voice and the
  automation actions below. The notification service in Settings is the fallback only when none of them has a phone.
  A task with a responsible person, a rotation included, stays that person's alone. Asked by voice whose turn it
  is, Assist says that nobody is assigned right now and names the people the task is shared with.
- **Who does a task, for automations:** the *List tasks* action names whoever is responsible
  (`responsible_user_id`, and `responsible_user` as the person entity that *Update task* also takes) and who it is
  shared with (`shared_with`), and its new *Person* field returns only the tasks meant for that person. Each task
  sensor carries `responsible_user_id` and `responsible_user` as attributes.

## [2.101.0] - 2026-10-11

### ✨ Changed

- **Documents up to 100 MB:** the limit per file was 25 MB, too small for a scanned manual (a 45 MB one was refused).
  It is now 100 MB, and a large file no longer costs memory: an upload is copied to disk and checked in pieces
  instead of being held whole, and a document is streamed from disk when opened, so a PDF viewer can load the pages
  it shows. The search index and the manual excerpt read a PDF only as far as they need.

### 🐛 Fixed

- **A lowered battery threshold takes batteries off the list:** a battery that went low stays low until it rises
  above the recovered level (50 %), so a battery that rebounds while idle does not flip the fleet task. That also kept
  batteries on the list when the threshold itself was lowered: after changing the low floor from 20 % to 10 % (to
  match Battery Notes), a battery at 15 % stayed "to replace" and its to-dos stayed open. A lowered threshold, the
  household floor or a battery's own Battery Notes threshold, now releases every battery above it at once (in the
  count, the fleet task and its to-dos); nothing is recorded as replaced. Batteries that went low before this version
  count as having gone low at the default 20 %, so after the update they leave the list without another change.
- **A document that is too large says so:** a file over the limit (a 45 MB manual, when the limit was 25 MB) was
  refused by Home Assistant, but the message vanished the moment the document list reloaded, so the upload seemed to
  do nothing. The message now stays and names the file ("manual.pdf: File is too large (max 100 MB)"). A file over
  the limit is refused before it is sent, so a phone no longer uploads it in full only to learn that, and when
  several files are uploaded at once, each refused or failed one is named while the others still go up.
- **Groups stack on a phone:** the panel's groups shared one row on a narrow screen, three groups at 96 px each on a
  360 px phone, so the edit and delete buttons did not fit and one group's delete button lay over the next group.
  On a phone each group now takes its own row, with larger edit and delete buttons set apart; a long group or task
  name wraps inside its card. Wider screens keep the groups side by side.

### 📝 Documentation

- **Fresh screenshots and GIFs** from a newly seeded demo, with two new pictures: the plants in Suggested setups
  (a demo Plant Monitor whose Monstera reports a problem) and an object page whose tasks without a due date say when
  they were last done. The roadmap records both features as shipped.
- **The groups on a phone pictured:** a new picture shows the panel's groups one per row at phone width. The
  documents section of the feature guide names the 100 MB limit and how a large file is handled, and the
  architecture guide says how the upload and serve views move files without holding them in memory.

## [2.100.0] - 2026-10-06

### ✨ Added

- **Plants in Suggested setups:** Plant Monitor (the HACS integration Olen/homeassistant-plant) sums each plant up
  as "ok" or "problem" (too dry, too dark, too warm, too little fertilizer). Suggested setups now proposes *Check
  Plant* for every plant, triggered while the plant reports a problem and completed by itself when it is back to
  ok. The trigger watches the plant's summary, not one of its sensors, so the plant's own thresholds stay in charge.
  Plant entities can also be picked as a trigger by hand (a state-change trigger to *problem*).
- **When a task without a due date was last done:** a manual task, a sensor task without a schedule and a paused
  task showed a bare dash in the due column. The dashboard, the object page and the card now say when it was last
  done (*done 23 d ago*, muted); the dash stays for a task that was never done.

### 🐛 Fixed

- **After a move to a new Home Assistant the battery fleet does not announce its low battery again:** the hub's
  battery count waits for its 30-second poll, so the fleet task first read the count from before its batteries were
  loaded, took that 0 for a recovery and announced the same low battery a second time when the count caught up: a
  second "triggered" entry, activation event and reminder. The hub now counts the moment the fleet has loaded, and
  changed low or recovered percentages count at once instead of up to 30 seconds later.

## [2.99.0] - 2026-10-04

### ✨ Added

- **Places: maintenance away from home.** With *Places* on in Advanced Features an object can be maintained at
  one of your Home Assistant zones (an allotment garden, a holiday home, a boat); empty means home, so objects at
  home change nothing. *Remind only while somebody is there* holds the object's reminders until somebody has stayed
  in the zone for two minutes (driving past is no stay), and vacation mode no longer silences a place while somebody
  is there. Whoever arrives at a place gets one message with what is due there, after a two-minute stay and once per
  visit, on their own phones only; quiet hours skip it. For an object that reminds only on site that message is the
  visit's reminder, so the held reminders do not follow it to the household. The object page shows the place, the
  dashboard can filter by it, and the calendar events carry it as their location. A renamed zone keeps its objects,
  the JSON backup carries the place, and a zone that is gone counts as home. Nothing stores positions: only the zones
  a person is in are compared.
- **Recipes for maintenance away from home** (EXAMPLES): a dashboard card that appears only on site (Home Assistant
  2026.10 evaluates integration conditions for card visibility), your own arrival reaction, and the shopping list
  when you walk into the store.

### 🐛 Fixed

- **A counter sensor that drops out no longer re-announces its task:** when a counter's sensor was unavailable at the
  moment of the periodic check (every five minutes), the check read it as "target not reached". The task flipped from
  triggered to overdue or OK and back, and the trigger counted as finished, so the next restart or task edit recorded
  the same activation again: a second "triggered" history entry, a second activation event in the logbook, and
  automations on that event ran again. A sensor without a reading now leaves the trigger as it is. The same rule now
  holds per sensor when a threshold, counter or date trigger watches several sensors, and an episode only ends on a
  real reading.
- **Editing an older trigger keeps its progress:** a task created with an older version stores its trigger in an
  older form. The first save of such a task, even of just a new target, read that as "another sensor" and reset the
  counter's starting value or the runtime hours collected so far. Only a real change of the trigger type, its sensors
  or its counting start value resets them now.
- **The shopping list keeps the rows of an object that is reloading:** while an object was not loaded (it reloads after
  every task edit, or Home Assistant retries a setup that failed), the sync read "no buy tasks" and deleted its rows;
  they came back later as new rows, and a row checked off in that moment was dropped without booking the purchase.
  The rows now stay, a checked one waits for its object, and the object asks for the sync as soon as it is back. A
  disabled object still takes its rows out.
- **Charts for triggers stored with only their sensor list:** an adopted problem sensor stores its sensor as a list
  only, and the task's chart, the sparkline in the overview and the trend arrow read just the single-sensor field, so
  none of them showed. All of them read both forms now, and a test keeps every reader on that one rule. Two more
  readers learned the second form: the notes kept for re-adopting a problem sensor, and the repair of the Gree and
  Daikin runtime triggers.

### 📝 Documentation

- **The README in HACS shows its badges and links:** before HACS shows a README it rewrites the relative links, and in
  a badge line it put its prefix in front of the image instead of the link, so the Tests and Coverage badges showed as
  broken images; a relative link after an absolute one on the same line was not rewritten at all and led nowhere.
  Those links are absolute now, and a test runs HACS's rewriting over the README, so a new line of that kind fails CI.
  HACS shows the README of the installed release, so the fix appears with this version.
- **Places in the guides:** getting started (level 2), a troubleshooting entry for a missing arrival message, pictures
  of the object page, the object dialog and the place filter, and the roadmap with the follow-up ideas. The
  multi-sensor row in CONFIGURATION says what a sensor without a reading decides.

## [2.98.0] - 2026-10-04

### ✨ Added

- **Suggested setups know 37 more integrations** (262 integrations, 551 verified signatures; 115 duties now reset
  the device's own counter when completed):
  - *Home Assistant:* Tami4 water bars (*Replace Water Filter* and *Replace UV Lamp* a week before the dates the bar
    reports), Salda Smarty and Vallox ventilation (*Replace Ventilation Filter* a week before the unit's filter date;
    on a Smarty completing it presses *Reset filters timer*), Ecoforest pellet stoves (*Stove Service* every 1,500
    working hours; enable the *Working time* sensor first) and the Litter-Robot 5 filter (a week before its date;
    completing it presses the robot's *Change filter*).
  - *Smoke alarms and heating (HACS):* Nest Protect (*Replace Detectors* a month before the replace-by date), Kidde
    HomeSafe, Ariston, HeishaMon Aquarea, Bosch HomeCom Easy and Nefit Easy (*Refill Heating Water* below 1 bar), MCZ
    pellet stoves and Waterkotte heat pumps.
  - *Air conditioners and ventilation (HACS):* Panasonic Comfort Cloud, Mitsubishi Heavy WF-RAC, Toshiba, Fujitsu
    Airstage, AUX Cloud and Daikin Onecta air conditioners (*Filter Cleaning* after 100 hours of operation; Daikin
    heat pumps and boilers are left out), Ambientika, Siku/Blauberg and EcoVent fans (Ambientika and Siku with their
    filter reset).
  - *Kitchen, water and pool (HACS):* Midea Auto Cloud water purifiers (one *Replace Water Filter* per cartridge),
    air purifiers and fresh-air units, Grünbeck softliQ softeners (salt a week ahead, the annual service two weeks
    ahead), Polaris / Rusclimate humidifiers, purifiers, breezers, ventilation units and water heaters (completing
    *Replace Filter* or *Clean Tank* presses the matching reset), Gecko spa packs (their own reminders as dated tasks,
    with the new *Replace Ozonator* and *Replace Vision Cartridge*), Hayward OmniLogic pool salt and Fluidra Pool UV
    lamp hours.
  - *Garden, cars, chargers and pets (HACS):* TerraMow and STIHL iMOW mowers, BYD, VW Group Connect, PyCupra and
    Pandora (service, oil service and tire rotation from the car's own countdowns), the UK's DVLA MOT date
    (*Roadworthiness Test* 30 days ahead), Fronius Wattpilot (cable and plug check by delivered energy) and the
    Neakasa litter box.
- **Undo after Complete:** a Complete in the panel or on a dashboard card shows a toast with *Undo* (on a card, Home
  Assistant's own toast). It takes back that completion: the history entry, the cycle anchor, the phase, the learning
  and the parts it used. One level per person, only for the task the toast names, and never over a later change.
  Notifications that went out and a completion action that already ran (a device's reset button) stay; the message
  says so. Saying *undo that* reaches the same record for ten minutes.

### 🐛 Fixed

- **Dates follow Home Assistant's time zone, not the browser's:** a phone or computer in another time zone than Home
  Assistant counted "today" on its own clock. A back-dated completion was refused as "in the future" east of Home
  Assistant and stored hours early west of it (the next due date a day early once that crossed midnight); the reset
  date, the calendar's window and Today marker, the battery forecast, the area cost months and years, warranty days and
  the seasonal month were a day off around midnight. All of them run on Home Assistant's clock now, and the back-date
  field names Home Assistant's zone when the times shown elsewhere are on another one. Times of day follow the
  profile's *Time zone* setting (your device's or the server's), as in the rest of Home Assistant.
- **Deleting a completion returns the parts it used:** the stock stayed deducted, so a completion logged by mistake
  left the shelf too low. The parts go back now, and the confirm names them.
- **Renamed entities that needed a hand:** a task's completion action (above all the reset button wired at adoption)
  and a notify entity picked as the notification target now follow a renamed entity id, like triggers already did —
  before, they waited behind a repair message. And *Suggested setups* recognises a renamed sensor of an integration
  without translation keys by the integration's own name for it.
- **The dashboard card's document chips fit a dashboard column:** in a column of a normal dashboard the chips sat
  between the task and its due label — three of them left the task's name a single letter and broke its object and
  type over three lines, and their labels were cut mid-word. In a narrow card the chips now get a line of their own
  under the task, show two at most and count the rest (*+N*, the task lists them all), and a long name ends in an
  ellipsis. Completion photos are no longer chips: they are the record of a job, not a document to work from — the
  object history already leaves them out under its tasks. A wide card keeps the chips beside the task.

## [2.97.1] - 2026-10-03

### ✨ Added

- **A Cordless Vacuum template** (discussion #85, thanks @Halok0r): handheld and stick vacuums report nothing, so
  nobody is reminded. The template brings six routines — clear the brush roll every two weeks (weekly with pets),
  empty and wash the dust bin, clean the main filter (with a day to dry), the pre-filter, cyclone and mesh, check the
  nozzles and the tube for blockages, and clean the charging contacts. The catalog has 96 templates.

### 🐛 Fixed

- **The battery list fits a phone and a dashboard column** (discussion #162): every row of *All tracked batteries*
  shares the list's columns, so one long battery type widened all of them, and the gaps of the columns a phone leaves
  empty added up — on most phones the status badges and the hide button ran past the card. On a desktop dashboard the
  battery fleet card, in a 400–500 px column, kept the one-line rows and cut off the badge, the date and the hide
  button. The list now switches to its two-line rows by its own width instead of the screen's, an empty column costs
  nothing there, and a long type ends in an ellipsis with the full text as a tooltip. Desktop pages look exactly as
  before. The phone-width test now has long types, a rechargeable battery and the dashboard column.
- **A detail the task demands no longer says "(optional)":** the complete dialog labelled a required note
  *Notes (optional)* next to the red star. Notes, cost, duration and photos drop the "(optional)" when the task
  demands them.

## [2.97.0] - 2026-10-03

### ✨ Added

- **Credits — money that comes back** (#200): the old washing machine sold for €150, a refund from the shop. A cost
  can now be below zero: every cost field — completing a task, editing a history entry, the quick-complete defaults —
  has a *Cost | Credit* switch (a phone's number keypad has no minus key), and the `complete` action, the WebSocket
  API and imports take a negative `cost` down to −1,000,000. Every total nets a credit: the task, the object, the
  area, the budget and its alerts, the area cost sensors. The average cost per completion leaves it out — a sale is
  no job — and the task payload carries it as `average_cost`. The history says *Credit: 150 €*, the task's cost chart
  and the area chart draw it as a green bar below a zero line, and an area's cost shares count what was spent.
- **Change several tasks at once** (discussion #199): in the task list's selection mode the ⋯ menu now also offers
  *Assign…* (one person, or several in turns), *Labels…* (add some, remove others, the rest stay), *Edit…* (warning
  days, priority, reminders — only the ticked settings change), *Pause…* and *Resume*; in *All objects*, *Area…*
  moves the selected objects to another area. A new command, `tasks/update_many`, writes and reloads each object once
  however many of its tasks change (the bar used to send one command per task) and returns the replaced values, so
  *Undo* puts back exactly what was there.
- **Notes over several lines when completing a task** (#202, thanks @korova-sq): the notes field of the complete
  dialog was a single line, so Enter did nothing and a longer note scrolled out of view. It is a text area now, for a
  list of what was done, one line each. The task's history, the service booklet and the area report keep the line
  breaks; they used to fold each one into a space, also for a note edited in the history.
- **The THG quota in the Electric Car template** (discussion #85): in Germany an electric car's greenhouse-gas savings
  can be certified and sold once per calendar year; the template now reminds of it every 15 January, with a note on
  how. Templates can hold a duty that exists in one country only (`only_in`): it is part of the template there and
  nowhere else, and not where the country is unknown.

### 🐛 Fixed

- **The group dialog and the seasonal factors have a title again:** Home Assistant's dialog no longer draws the
  `heading` they handed it, so *New group*, *Edit group* and *Seasonal factors (override)* opened without one. They
  draw their own title now, like every other dialog of the panel; a test fails on the next dialog that tries the
  `heading` attribute.
- **The task page fits a phone again:** a task with several badges — postponed, assigned, reminders off, no NFC tag
  yet — drew its header row 505 px wide on a 360 px screen, and the path at the top (*Maintenance / HVAC System /
  Filter Replacement*) could only break at its spaces, so it pushed the search button off screen; the page scrolled
  sideways. The badges now wrap, and the path stays on one line, shortening the levels above the current page first.
  The phone-width sweep covers the task page now.
- **The snooze duration is always in Settings** (discussion #193): every Snooze — the task menu, a card, voice, the
  phone's button — mutes reminders for *Snooze duration (hours)*, but the panel only showed that field while the
  phone's Snooze button was switched on, indented under it, so somebody snoozing from the panel could not find where
  the four hours came from. It now sits with the other reminder limits in *Settings → Notifications*, with a line
  saying what it applies to.

### ♻️ Internal

- **Dev dependencies** (#194–#198): Playwright 1.63 — and with it the local `playwright-server` pin in
  `docker/compose.yaml` (image and `run-server`; a client and a server of different minors refuse to talk, and CI
  never sees that) — and React 19.3 for the design previews. The shipped bundle is unchanged.
- **The battery fleet at phone widths is a test** (#162): `battery-fleet-narrow.test.ts` renders the rows of the
  reported iPhone screenshot — batteries without a level whose forecast has passed, the Replaced action, the status
  badges, long names — at 360, 390, 402 and 430 px in every list of the section, in the panel and in the card, and
  fails when anything draws past its list. A deliberately widened badge makes it fail at every width.

## [2.96.0] - 2026-10-01

### ✨ Added

- **Moving to another Home Assistant, tested end to end:** a move between two real instances — seed one, export the
  objects, the settings and the documents ZIP, import them into a fresh one, compare every stored value — runs in CI
  (`e2e/migration/run.mjs`), and its in-process twin compares the whole storage with no curated field list, so a field
  added later is checked without anyone remembering to. A new value in a task's stored state has to be declared as
  travelling or staying behind before the tests pass.
- **Every suggested setup of the catalog is tested end to end:** for each of the 484 signatures a device is built from
  the signature itself, discovered, adopted, driven into the state that fires its trigger (runtime hours with a moved
  clock, cycle counters with real transitions) and completed — which presses the integration's reset button where the
  duty has one. A signature whose keys, unit, gates or reset do not fit together fails the day it is added.
- **The move test covers what the export writes:** its seed gives every field the export writes, every history entry
  type and every portable setting a value (tripwires fail until a new one is seeded), and it now carries hierarchy,
  replacement lineage, an archived object, a device link, an object adopted from the catalog, every recurrence kind and a
  part linked to its manual. The Docker twin adopts a (demo) robot through the real API on the source.
- **A year in ten minutes:** `e2e/timelapse/run.mjs` runs Home Assistant under libfaketime a year back and lives it
  week by week through the public API — a household that completes (with feedback, photos, readings, parts), skips,
  misses, postpones, snoozes, swaps batteries, pauses the pool for the winter and goes on vacation, demo robots that
  wear down and get their counters reset by the adopted duties. History, notifications, rotations, phases, fleet
  learning and buy reminders come out of the product's own code paths; the run fails when a feature leaves no trace,
  and a weekly workflow then moves the year to a fresh instance and compares it value by value.
- **Pictures for features the docs described without one:** the phase strip, an adaptive recommendation, the dashboard
  grouped by task group, a saved view, the vacation settings and the replacement links (the demo instance seeds them).
- **The documents ZIP can be browsed:** one folder per object, completion photos in their task's folder named by the
  day the task was done, every other file in a folder for its category, the web links in `Links.txt`, and a
  `README.txt`. Version 1 kept the files as `blobs/<hash>` without names or extensions — useless outside a restore.
  Those archives still restore.
- **Seven new voice commands** (sentences in English, German, French, Spanish, Italian and Dutch; answers in all 22
  languages; LLM agents get them as tools): record a reading (*"the water meter reads 1234.5"*), add a note (*"add a
  note to the boiler saying the pressure was low"*), whose turn it is, what to buy (parts at their reorder threshold),
  bought parts (*"I bought four water filters"* — into stock, closing the buy reminder), which batteries are low, and
  **undo** (*"undo that"*): the speaker's own last voice action of the past ten minutes — completion, reading, skip,
  postponement, snooze, note or purchase — is taken back, unless the task changed in the meantime.
- **"What is due" by room and time:** *"what is overdue?"*, *"what is due this week / today / this month?"* and *"what
  is due in the kitchen?"* (any area, by name or alias).
- **Replacing an object asks for the new unit's device:** keep the current one (a controller that stays, or a new unit
  not in Home Assistant yet), pick the new unit's device, or none. With a new device, sensor triggers (compound
  conditions included), completion-action targets such as a counter reset, and catalog-adopted tasks move to the
  matching entities of that device — matched by the integration's translation key, then the entity name, then the
  entity id — and the toast names what could not be matched. Linking another device later in the object's settings
  moves the wiring the same way. The API keeps the device when `object/replace` gets no `ha_device_id`.
- **Spare parts bought in packages, used in their unit** (discussion #98): a part's *package size* (a 400 ml can)
  makes the stock, what a task uses and the reorder threshold count millilitres while the restock amount and the price
  count cans. Buying two cans adds 800 ml; a 30 ml job is worth 30/400 of a can. The buy dialog's quantity and the buy
  reminder's notes name the package, voice purchases (*"I bought two cans"*) add packages, and a stock can hold up to 100,000 units, a task use
  up to 10,000.
- **A trigger for dates a device reports itself** (*Due date*): some appliances keep their own schedule and publish
  when the next filter change is due. The new trigger type fires N days before that date — on time, although the
  sensor reports the same date until then — and clears when the device moves the date forward (its own "done"
  button, pressed as the task's completion action), recording the completion. Available in the task dialog, the
  Configure dialog (also as a compound condition) and the API.
- **Vitesy Shelfy in *Suggested setups*** (new in Home Assistant 2026.10): *Replace Filter* a week before the filter
  change date the purifier reports, *Clean Refrigerator* on its cleaning date — completing either presses the
  device's own "Mark … as changed/cleaned" button, which starts the next period.
- **Maintenance cost per area as sensors** (#191): every Home Assistant area that holds objects gets
  `sensor.<area>_maintenance_cost` — everything booked so far as a monetary total in your currency, with long-term
  statistics, so a statistics graph card with period *year* shows what a room cost per year — and
  `sensor.<area>_maintenance_cost_this_year` (disabled by default), resetting on 1 January. They are placed in their
  area when created, count archived objects like the budget does, and read unavailable while Home Assistant starts
  instead of dropping to zero (which the statistics would record as a negative cost).
- **Pause a single task** (discussion #193): *Pause…* in a task's ⋮ menu freezes that task alone — optionally until a
  date — while the object's other tasks keep running; resuming starts a fresh cycle from that day. Made for items used
  in rotation, whose filter comes out of use for a while. Also `task/pause` / `task/resume` in the API; a backup keeps
  the pause, a copy does not.
- **Snooze says for how long** (discussion #193): instead of a bare "Snoozed", the panel answers "Reminders muted for
  4 hours — until 18:30", and the card's quick actions show the same through Home Assistant's toast.
- **When spare parts count as spending** (discussion #104): *Settings → General → Spare parts count as spending*.
  *When bought* (default, as before) counts the buy reminder's cost and shows the value of the parts a completion used
  as information. *When used* books that value on every completion — from any surface — and turns a purchase into
  stock: its price becomes the part's price. Every history entry records the price of each part it used and how it was
  booked, so switching never re-values the past and an entry booked by hand is never counted twice; the budget, task
  and object costs, the area report and the service booklet follow. The completed event carries `parts_cost`.

### ⚠️ Changed

- **De Dietrich left *Suggested setups*:** Home Assistant withdrew the integration before it was ever released (it
  returns as a joint Remeha / De Dietrich Modbus integration); the catalog entry could never match.
- **The complete dialog no longer suggests the value of used parts as the cost** (2.53): a household that books its
  purchases counted the same filter twice. The value is now a line under the cost field that says whether it counts;
  a buy reminder still offers its price.

- **Home Assistant 2026.7.0 or newer is required** (was 2025.7.0). The old minimum was declared but never tested —
  every test and type check ran on 2026.9. CI now runs the whole test suite and the type check on 2026.7.0 as well,
  and a tripwire keeps `hacs.json` and that run in step.

### ♻️ Internal

- **Strict typing without gaps:** the type check now also runs the extra checks Home Assistant core uses for its own
  strict integrations (code that cannot run, iterables tested for truth, ignores without an error code, deprecated
  APIs), on the minimum and the newest core. The vendored QR code library is checked too (annotations only), an
  untyped parameter hidden behind an ignore is typed, the triggers take a protocol instead of the concrete sensor, and
  every `type: ignore` for a re-export or a missing stub is gone. The frontend tests are type-checked in CI as well —
  which found three tests whose mock answers were never installed (`handler:` for `handlers:`).
- **The battery fleet at phone width is checked** (#162): `e2e/live-battery-fleet-narrow-check.mjs` opens the fleet
  task and the battery card at 360 and 390 px in English and German, with a low battery, and fails when anything
  passes the screen edge or draws past its own box — the lists reported with icons outside the table pass today.
- **Checked against the Home Assistant 2026.10 beta:** the whole test suite runs on 2026.10.0b0. Core replaces
  voluptuous with probatio there and aliases `import voluptuous` to it at runtime, so nothing changes for users; the
  type check now treats voluptuous as untyped, which keeps one code base checking against 2026.7 through 2026.10.
  Repair flows are typed with `RepairsFlowResult`, and the move test seeds an owner first (2026.10 makes the first
  user the owner, who cannot be removed).

### 🐛 Fixed

- **Home Assistant 2026.10 would log a warning asking you to report a bug:** the integration read a device's
  `config_entries`, which 2026.10 deprecates because a device now belongs to exactly one config entry (it stops
  working in 2027.10). Every read goes through one helper that uses `config_entry_id` where Home Assistant has it
  (2026.8 and later) and the old field only on 2026.7.
- **A replaced object kept watching the retired machine:** *Replace object* copied the old unit's device link, so the
  new unit's tasks read the old unit's sensors and pressed its reset button. See *Added*.
- **Discovery could treat the retired object as the device's owner:** after a replacement that kept the device, the
  archived predecessor and its successor both linked it, and which one integration discovery and problem sensors
  reported depended on entry order. Archived objects no longer claim a device.
- **Decimal reorder thresholds and absolute stock were refused over the API:** the WebSocket schemas accepted whole
  numbers only, although decimal stock has been allowed since 2.52 (#98).
- **Our voice sentences took Home Assistant's own commands:** custom sentences win over the built-in ones whenever both
  match, and ours paired common verbs with a free-text name — *"skip this song"*, *"Radio stummschalten"*, *"mets la
  télé en pause"*, *"silencia la radio"*, *"metti in pausa il timer"*, *"sla dit nummer over"* were answered with
  "I couldn't find a maintenance task", and a task whose name matched would have been skipped or snoozed. Those
  sentences now carry a maintenance word (*task, reminders, this time*), and a test speaks every built-in sentence of
  the core against ours in all six languages.
- **Voice understood names only the way they are stored:** an article (*"den Wasserfilter"*), the object joined by *on*
  (*"the oil change on the car"* — the documentation's own example), a plural, an elided article or a dropped accent
  found nothing. When several tasks fit, the answer now also says which phrase picks one. German also understands
  *"erledige X"* and *"X erledigt"*, and every German sentence takes *der/die/das/den/dem*.
- **Voice answers in your language, all the way:** refusals (a task that needs a photo or a tag scan, an archived task)
  were always English; dates were read out as *2026-10-03*; a task without a date said its status id (*due_soon*) and
  a skip without a next date said *"due ?"*; *"1 hours"*, *"1 checklist steps"* and Russian/Ukrainian *"2 дней"* are
  gone. The classic agent is no longer asked *"would you like general advice?"*, which it cannot follow up.
- **Voice could postpone a task ten years and more:** the panel's limit is now enforced where every surface passes.
- **Swiss German voice pipelines found no sentences:** Home Assistant reads `custom_sentences/de-CH/` for them; the
  installer writes that too.
- **Smaller voice fixes:** the stock answer warns at a decimal reorder threshold (*0.5 bags*), and the instructions
  name spare parts kept in another object's stock.
- **A damaged backup could stop the integration from starting:** an import file with a list where a user id belongs
  created the object, aborted halfway and from then on failed the main entry on every start — panel and summary gone.
  A value of the wrong type is now dropped with a warning, an object that still cannot be read is reported and
  skipped while the rest imports, and the start-up check that tripped over it clears such a value instead. A new test
  imports the full export once per field with a list, a mapping, a number and junk text in that field.
- **Objects in a two-word area created a second area:** Home Assistant looks a device's suggested area up by name,
  and it was given the area's id — an object in "Living Room" made an area called "living_room" and put its device
  there (since the first release). The device now goes to the real area. On start, devices of existing objects move
  back, and a repair offers to remove the areas left empty (only after you confirm).
- **The task services quietly built something else:** `update_task` switching a weekday or one-time task to
  `time_based` without an interval made it manual (the weekdays or the date gone), `manual` with `interval_days` made
  an interval task, and `add_task` with `one_time` and an interval schedule a one-time task without a date. Such a
  contradiction is now refused with a message; `add_task` without a schedule type builds what the other fields
  describe (a bare name stays a manual task).
- **A compound trigger announced each of its conditions:** every condition fired
  `maintenance_supporter_trigger_activated` with the task's ids — one half of an AND looked like the task triggering
  to an automation, and a real activation arrived three times. Only the compound announces the task now.
- **A move with a replaced object mixed up the two:** replacing keeps the name for the successor, so the restored
  documents ZIP attached the successor's files to the retired object again, and — with the settings imported after
  the objects — the successor's group members and vacation exemptions pointed nowhere. Both now tell them apart.
- **Devices of ESPHome, HomeKit and sub-devices were not linked again after a move** (Home Assistant 2026.8+): the
  export named devices by identifiers only and looked them up in the integration their first part names. It now
  carries connections too and searches every integration.
- **Every reload of the main entry left a timer behind:** a refresh between its unload and set-up repainted the
  removed maintenance calendar, and Home Assistant armed an alarm for the end of today's event that nothing
  cancelled. The objects now repaint the calendar only while it exists.
- **The documents ZIP, as people handle it:** an archive unpacked, browsed and zipped again restored nothing — macOS
  writes decomposed file names, and zipping the folder adds one more level; both are found now. Zipped without its
  `manifest.json` it says so, a document whose file is not in the archive is no longer created pointing at nothing
  (the restore counts them), a file several objects share (a replaced appliance) is stored once instead of at every
  path, and checking the files' hashes and reading a large YAML import no longer hold up Home Assistant.
- **A move folded two people with the same name into one:** a former and a current member called "Anna" both became
  the one Anna on the new instance, and completions by a system user (Supervisor) were reported as a missing person.
  Shared names are reported now, and system users map to the system user of the same name.
- **Smaller:** the card self-heal could load its bundle three times in parallel on a slow phone; the calendar card kept
  a user or object filter removed in the editor; the completion action's validation messages and the re-analyze toast
  were English only.
- **A saved view for one person left the person filter blank:** the filter only offered *All users* and *My tasks*, so
  a view narrowed to someone else (saved through the WebSocket API) filtered correctly but showed an
  empty select. The filter now lists everyone responsible for a task, by name.
- **The documents archive hint said the exports carry "settings only":** they carry objects, tasks, history and the
  document records — only the uploaded files are missing, and CSV has no documents at all. The hint now says so (in
  all 22 languages) and sits under its heading instead of squeezed between the heading and the buttons.
- **The vacation dates were cut off:** the date fields sat in columns too narrow for the date next to their typing and
  clear buttons, so "11/10/2026" read "11/1". The columns are wider now.
- **Our dashboard cards sometimes showed "Configuration error":** Home Assistant swaps in a new custom-element
  registry while it starts, and a card bundle that loaded before the swap had defined its cards on the registry that
  was then thrown away — about one dashboard load in three right after the panel was open, until the next reload.
  The card bundles now notice that their cards are missing and load themselves once more, which defines them where
  Home Assistant looks (the dashboard strategy already heals itself this way).
- **The logbook said "was reset to ?":** the reset event carried the date as `reset_date`, while the logbook and the
  docs read `date` — since 2.19. It now carries both.
- **Seven fields could not be emptied in the Configure dialog:** the completion window, the time of day, the reading
  slots, the checklist, the cycle phases, the series end and the environmental sensor. Home Assistant leaves an emptied
  field out of what it sends, and the form put the stored value back in (the same trap was closed for notes, the link
  and the icons in September; these were missed). Emptying them now clears them.
- **The battery fleet offered its actions to everyone:** marking replaced, recording a replacement, excluding,
  including, adding a battery, the two options and the repair are write actions — household members saw them and got
  "not permitted", a checkbox stayed flipped. They now see the fleet without those controls, like the other cards.
- **QR codes opened from a dashboard were always English:** the dialog's built-in "en" beat your language when a card
  opened it; it now follows your Home Assistant language like everywhere else.
- **Icon buttons that were no buttons:** the card's *add object* / *add task* icons, its icon-style *Complete*, the
  panel's icon-style row actions, the objects table's QR icon, the group edit / delete icons and the dialog's remove
  icons used an element Home Assistant 2026 no longer ships — they rendered as bare 18 px icons, too small to hit on a
  phone and unreachable with the keyboard. They are Home Assistant icon buttons again, at their intended sizes.
- **Delete fell off the quick-actions dialog on a phone:** at 360 px the second row of actions was wider than the
  dialog and Delete sat past its edge; the row now wraps.
- **An area section of the dashboard strategy listed every task** when the area had no objects (or the lookup failed),
  and dropped an object that was renamed after the dashboard was generated. It now hands the card its area filter,
  which the card applies live.
- **"Skip" by voice named the wrong reason:** a disabled task or one on a paused object was announced as "skipping is
  turned off". The skip lock keeps that answer; anything else now speaks its real reason, like Complete and Postpone.
- **Notification buttons that could only fail:** the *Complete* button was offered on reminders for tasks only a tag
  scan may complete, tasks that demand details and tasks whose completion window had not opened — the tap was refused
  with a log line. Like *Skip* on a skip-locked task, it is now left off those reminders.
- **The task services quietly built something else:** `update_task` with `schedule_type: manual` or `one_time` changed
  nothing on an interval task — the stored interval won; `sensor_based` was offered although a service cannot set the
  trigger, so it made a plain interval or manual task; and a one-time task without a date never came due. Switching to
  manual or one-time now drops the old interval, a one-time task needs its `due_date`, and `sensor_based` is refused —
  sensor tasks are created in the panel. `list_tasks` filters by `paused` too, and the action descriptions say where
  `export_data` writes its file and that the warning days default to your setting.
- **The dashboard's task dialog had no Postpone, no Snooze and no notes:** the panel's ⋮ menu offers both actions to
  every household member, the dialog a card opens did not — and the task notes the docs promised there were missing.
  All three are there now (Postpone and Snooze not for archived, disabled or paused tasks, which the server refuses).
- **A filtered card counted the whole home:** the header badges of a card limited to a room, objects, labels or a saved
  view showed the counts of every task. They now count what the card selects.
- **Calendar card:** the object dropdown disappeared when the window chips and the user filter were both off;
  `past_days` had no editor control and silently beat the window picked in the editor, and removing it left the card in
  its past view. The editor's window dropdown now carries the two past windows and writes one key or the other.
- **Small card-editor slips:** *Follow the household setting* stored `action_style: undefined`; the saved-view hint left
  out the priority filter the card applies; the dashboard picker's documentation links pointed at README sections
  that do not exist.

- **A backup did not bring everything to another Home Assistant** (found by moving the demo instance to a fresh one):
  the battery fleet's replacement history and its low latch stayed behind, so the learned lifetimes and predicted dates
  started from zero; assignments, rotations and "completed by" pointed at user ids that exist only on the old instance
  and were cleared at the next restart; task groups and vacation exemptions pointed at the old task ids and came back
  empty; the automatic buy task of a low part was deleted and made anew (new reference number, its notes gone) because
  the stock arrived after the first reconcile; and every document was stamped with the import time. The exports now
  name the people and the tasks they point at, the import maps people onto users with the same name — anyone it cannot
  match is listed after the import — and re-points groups and exemptions by name in either import order, without
  touching references that still resolve (a backup imported next to its originals). A spare part the import cannot
  accept is named in the result instead of vanishing. Device links and the fingerprints of adopted tasks follow the
  appliance too: they pointed at device ids of the old instance, so the moved object lost its device and discovery
  offered the same appliance again — the export now names the devices by their integration identifiers.
- **An imported archived object kept its tasks active:** archiving an object archives its tasks with it, but an import
  that marked only the object (a hand-written file, or one from before the cascade) left them running — an "overdue"
  task of a retired machine on the dashboard. The import now archives them with the object.
- **Adopted tasks had no creation day and ignored the household's warning days:** both suggested setups and problem
  sensors now stamp them like every other create path. A threshold trigger built from the catalog also carries the
  single `entity_id` next to `entity_ids`, like the others do (#106: a client reading only that field would drop it).
- **Saving a task dropped most of its completion action's target:** the task dialog edits one target entity, but an
  action set up through the API, an import or YAML can target several entities, devices, areas, labels or floors. The
  dialog rebuilt the target from its one field on every save — renaming the task was enough to lose the rest. An
  untouched field now sends the stored target back unchanged, and the dialog names everything it keeps; picking
  another entity replaces the target, as the hint says.
- **Trigger events without the task's ids:** `maintenance_supporter_trigger_activated` / `_deactivated` carried only
  the maintenance sensor, although the automation recipes build a deep link from `entry_id` and `task_id` — the link
  came out empty. Both events (and the compound trigger's) now carry both ids.
- **Adaptive options without their results:** with *Adaptive Scheduling* off in Advanced Features, the task dialog
  still let you switch adaptive scheduling on for a task — while the *was it needed?* question and every
  recommendation stayed hidden. The dialog now offers adaptive scheduling, the seasonal option and the environmental
  sensor only with their feature on; a task that already uses one keeps showing it.
- **"Sensor Predictions" did nothing:** the Advanced Features switch was never read — predictions run for every
  sensor task with a threshold or counter trigger either way (and are switched off per task in its adaptive
  settings). The switch is gone from the panel and the Configure dialog; a stored value is ignored.
- **The notification title style could only be set in the Configure dialog:** it is now in the panel's notification
  settings too, and a test fails when a setting reaches only one of the two places (before, only the panel → Configure
  direction was checked).
- **"Interactive Actions" and "Mobile Action Buttons" were the same page:** the Configure dialog now uses the panel's
  name. The getting-started guide, the examples and troubleshooting say that the buttons are off until you switch
  them on.
- **"Send test" was greyed out in event-only mode:** your own notification rule needs no notify service — the test
  fires the event — but the button stayed disabled until a service was entered. It now works with either.
- **Re-analyze could not start the first analysis:** the button sat in the recommendation card, which only appears
  once a differing suggestion exists. It is now also in the ⋮ menu of every adaptive task.
- **Hints that sent you the wrong way:** *Panel access* said everyone else "sees only Complete and Skip" — they also
  reset, postpone and snooze; *Print QR codes* pointed to the quick-complete defaults without naming the *Completion
  actions* switch they need (the #192 trap). Both corrected in every language.

- **A part's notes could not be entered:** documented and even searched, but the parts form had no field and the part
  row never showed them — only an import or the API could set them. The form now has a notes field and the row shows
  the note.
- **A replaced object did not link its successor:** *Replace…* records which unit retired and which took over, but
  neither page said so. The new unit now shows *Replaces: …* and the retired one *Replaced by: …*, each a link.
- **"Not sure" was missing from the quick-complete defaults:** the complete dialog offers it as feedback, the defaults
  only *needed* / *not needed*; a stored "not sure" showed as empty.

### 📝 Documentation

- **The architecture doc keeps itself current:** the file tree in `docs/ARCHITECTURE.md` still gave line counts "as of
  v2.42.1", missed 95 modules and listed three of a module's six commands. `scripts/sync_architecture_doc.py` now
  writes every figure from the code — lines, files per directory, each WebSocket module's command list, the intent
  lists, the source-file totals in the header — adds a new module with its own docstring as the description and drops
  one that is gone. A pre-commit hook runs it on every commit (`git config core.hooksPath .githooks`, which
  `scripts/init-dev.sh` sets), and CI fails when the tree misses a module or its figures drifted. The count checks
  for the other docs now also read numbers written as words ("Six Assist/voice intents" had stood beside 15).
- **Getting started, checked against the panel:** the *Today* tab also has *This week*; vacation mode is a Settings
  section of its own and the per-person delivery sits under *General*; people without admin rights may also postpone
  and snooze; the QR codes and the NFC switch are named as the UI names them. New in the guide: pausing one task, the
  due-date trigger, the area cost sensors, parts bought in packages and when parts count as spending, replacing a
  machine with another device, the household voice sentences and where to read about moving to another Home
  Assistant.
- **Menu paths in the docs are checked:** `tests/test_docs_ui_paths.py` walks every *Settings → …*, *Add ▾ → …*,
  *⋮ → …* and *Configure → …* in the docs against the panel's Settings sections and the panel's and the options
  flow's labels. It found five more that led nowhere: *Settings → Options → General Settings*, *Settings →
  Integrations → Add* (Home Assistant's page is *Devices & services*), *Settings → Export* (*Import / Export*), the
  *Shopping search URL* (it reads *Shopping search link*) and *Typical battery lifetimes* one level too high (it sits
  in *General*); FEATURES and CONFIGURATION also placed the per-person delivery under *Notifications*.
- **The LLM setup skill against the code** (`skills/maintenance-setup-assistant/`): the API reference claimed a snooze
  is forgotten at a restart (it is stored) and never mentioned that `task/complete` takes `via_tag_scan` — an
  assistant must never assert a tag scan; task fields for rotation, the completion window, priority, labels,
  required details, to-do mirroring, completion actions and quick-complete defaults were missing from `task/create`,
  as were `as_missed`, the postpone limit, the import result (people by name, devices by identifiers), the browsable
  documents ZIP, the Advanced Features switches (`schedule_time` does nothing without its switch) and
  `install_assist_sentences`. The authorization summary names every command again, and the skill hands off with the
  voice commands. Its counts are now checked with the other docs.
- *Moving to another Home Assistant* (FEATURES): which three files to export, the order to import them, how people are
  matched, what stays behind; the "complete, portable backup" line claimed that the objects export carried the
  settings — they are a second file. Contributors: the migration round trip in CONTRIBUTING and `e2e/README.md`.
- Card options as they behave: the header badges count the card's selection, `show_actions: false` also hides the
  header's create buttons, `compact` drops the object · type · phase line (not an interval it never showed). *Proof of
  presence* now says that the printed Complete QR is a link — whoever has it completes without being there — so a task
  whose proof matters gets the NFC tag only.
- Corrected against the code (reachability audit): the completion action's *Validate configuration* checks the wiring
  and does not run the action; an NFC tag completes its task (the QR info code opens it); the Panel-access list only
  takes effect with *Allow selected users to create, edit & delete* on; quick-complete defaults, checklists and task
  groups each name the Advanced Features switch they need; *Settings → Advanced Features* instead of *Settings →
  Features*; the tag-scan toggle's real label; SVG download only; the panel opens on the tab used last, not on Today;
  8 Assist intents in 6 languages. Two fields stay API/import-only and say so: a task's `entity_slug` (it changes the
  names of the task's entities, which automations refer to) and a part's legacy `doc_id` (the paperclip on a part row attaches any
  number of files). Skip QR codes come from *Print QR codes*, not from a task's QR dialog.
- Second pass (README, getting-started guide, troubleshooting, the setup-assistant skill, events): notifications are
  off until *Notifications* is ticked (Settings → General — the wizard has the same box), and the notification
  section with its mobile buttons appears only then; buy reminders reach a shopping list only once one is picked;
  a task can require a note, cost, duration, photo or who did it — not a reading; the README names the Advanced
  Features switch behind adaptive scheduling, budgets, checklists, time-of-day and quick-complete; troubleshooting
  points to the diagnostics download for trigger-entity health instead of a panel field that does not exist. The
  event reference gains `source` on completions, the `completed` / `quiet_end` notification kinds, `category`, the
  compound trigger's payload and `maintenance_supporter_export_completed`; the architecture notes no longer claim
  that adaptive tuning and compound triggers are Configure-only or that priorities include `critical`. The skill's
  API reference matches the code again (102 commands, 95 templates, required `name` on `part/update` and
  `original_timestamp` on `task/history/update`, `language` on `object/from_template`, over-long values are refused,
  and a task dry-run needs an existing object).

## [2.95.0] - 2026-09-28

### ✨ Added

- **Getting started guide** (`docs/GETTING_STARTED.md`): the features in seven levels of increasing complexity — the
  first task, reminders, sensor triggers and suggested setups, sharing chores, parts / documents / costs, schedule
  fine-tuning, automations — each with the screenshot or clip that shows it; linked from the README. New docs
  screenshots and clips for the counter reset, the areas pages and the area report.
- **Areas: history and costs per Home Assistant area** (#191) — a new *All areas* page (chip next to *All parts*) lists every area that holds objects, plus *No area*, with task counts, overdue / due soon, this year's and all-time cost and the last completion; filter by name, sort by any column.
  An area's page merges the history of all its objects with key figures, cost per month and cost per object for a chosen period (last 12 months, a calendar year, all time or any range), filterable by object and task, and prints an *Area report (PDF)* — the annual overview of a flat or a building.
  Reachable from the area line on an object page and as `?area=<area_id>` for dashboard buttons; no backend change.
- **Completing a task also resets the counter in the integration:** robot vacuums, mowers, litter boxes and
  ventilation units count their consumables themselves — and until that counter was reset in the vendor app, it
  kept saying the brush was worn out, so the task fell due again right after you completed it. Where the
  integration offers a reset button (34 duties in Roborock, Ecovacs, Tuya, Xiaomi Miio, Husqvarna Automower,
  Litter-Robot, SmartThings and Renson), Suggested setups now names it on the task ("Completing it also resets the
  counter in the integration ('Reset main brush consumable')") and adopting wires it as the task's completion
  action. A button the integration shipped disabled (Roborock, Ecovacs, Tuya) is switched on for this — never one
  you disabled yourself. When the task completed itself because the counter was reset in the vendor app, the
  button is not pressed again (new per-action option *Not when the task completes itself*). Tasks adopted earlier
  are offered in the same dialog with a before/after line per task, and a getting-started hint counts them; only
  tasks named as the catalog duty are offered, so a custom "clean the brush" task never resets the replacement
  counter. The action shows in the task dialog even with the completion-actions toggle off, so what runs on
  completion stays visible and removable. INTEGRATIONS.md marks every duty with a reset. New WebSocket commands
  `integration_setups/reset_offers` and `integration_setups/wire_resets` (102 commands).
- **Suggested setups catalog round 15 — 225 integrations / 484 signatures** (was 197 / 388), every entry
  verified against the integration's source and drift-probed weekly:
  - **Resets on many more devices** (duties with a reset: 34 in 8 integrations → 107 in 39): TP-Link Tapo robot vacuums (new brush, filter,
    sensor and charging-contact countdowns), Dreame and Eufy Clean robot vacuums (every consumable), ILIFE, Xiaomi
    MIoT and Xiaomi Air Fresh filters, Matter purifiers and hoods with a single filter, Dreame, Worx Landroid (incl.
    Vision), Sunseeker, Robonect and Dreame/MOVA mowers, PetKit, PETLIBRO and PetSafe pet devices, Dyson Pure Cool
    Link, Tuya Local, Samsung Local Things, Komfovent, Pluggit, Dantherm, Genvex, HERU, Grohe Blue (filter and CO2),
    Home Connect Local (hood grease filter, fridge water filter), Candy washers, Electrolux / AEG fridge filters,
    Anycubic nozzle wear and the Philips shaver head and cleaning cartridge. Sunseeker's blade, cutting disc and
    edge-trimmer blade and disc are now separate tasks, so completing one never resets another part's counter.
  - **New devices:** Samsung SyncThru printers (toner and drum per colour), Dremel 3D printers, Matter purifiers and
    robot vacuums, IKEA STARKVIND on ZHA, HomeKit purifiers, DROP water treatment, Victron GX generators, Hot Spring
    water test, LG ThinQ rinse aid and fresh-air filter, Whirlpool bulk detergent, SmartThings Clean Station dust
    bag, HomeWhiz (Beko / Grundig / Arçelik), ConnectLife (Hisense / Gorenje / ASKO), Electrolux Wellbeing,
    Roomba (rest980) and Roomba+, Viomi SE, PetSafe ScoopFree, Philips Sonicare, Volkswagen, Smart #1/#3,
    FordConnect, Stiebel Eltron LWZ, Bosch Indego, Bayrol pool systems, Nilan, Zehnder ComfoConnect Pro, Midea AC,
    Nest (legacy), Pura diffusers, Micronova hydro stoves and Dyson humidifier descaling.
  - Where one reset key serves two parts on the same device (a Matter purifier's HEPA and carbon filter), no reset
    is wired rather than guessing which part it resets.
- **Tasks remember where they came from:** a task adopted from Suggested setups or a problem sensor, or created
  from an object template, now carries a fingerprint (the catalog duty, the sensor, the template task) that
  renaming does not touch. A renamed task is still recognised: Suggested setups lists it as already there under
  its new name instead of proposing the duty again, and it is offered its counter reset. Tasks created before
  this release get the fingerprint once at start-up where it is certain (named as the duty in any language and
  watching its sensor, or named as a task of the object's template); one that was renamed before is offered the
  reset unticked, marked *Renamed since it was set up — check*, and confirming it records the fingerprint.
  Duplicating a task makes it your own (no fingerprint); editing, moving and backup/restore keep it.

### 🐛 Fixed

- **The quick-complete QR code could not be created** (#192): the lightning-bolt code that records a completion
  with the task's quick-complete defaults — no dialog — existed since 1.3.0, but no dialog ever offered it. A
  task's QR dialog now shows it as a third code when the task has quick-complete defaults, and Settings → Print QR
  codes has a *Quick-complete* choice with the number of tasks that have defaults (shown greyed out with a hint when
  none has). The print estimate there now counts one code per task and choice — it multiplied objects, so the
  200-code warning came too late and the batch was refused.
- **Adopting suggested setups took well over 30 seconds on a larger install** (reported from a production system
  with ~4,400 entities): the object was reloaded after every single adopted task while the dialog waited. The tasks
  are now stored first and every object is reloaded once — adopting a device with eight tasks does one reload
  instead of eight. The same applies to adopting problem sensors.
- **Confirmations showed in the error red:** every message at the bottom of the panel was red, a success too
  ("3 tasks now reset their counter on completion"). Confirmations are now neutral like Home Assistant's own; red
  is left for refusals and failures.
- **"1 devices", "1 tasks":** the getting-started hints and the adopt / counter-reset confirmations have their own
  singular in every language.
- **A sensor task showed no reading after it was completed:** for ten minutes after a completion the task detail
  had no current value and no chart — the post-completion cooldown, which keeps a still-low sensor from triggering
  the task again right away, also stopped reading the sensor. The value is read again (without re-triggering), and
  after a completion action (such as a counter reset) the task refreshes a few seconds later, so the reset counter
  shows instead of the reading from just before it.
- **A counter reset right after adopting did nothing:** a reset button the integration shipped disabled is switched on
  when the reset is connected, but Home Assistant loads it only about 30 seconds later — a task completed in that
  window pressed a button that did not exist yet. The completion action now waits for its button to load (up to a
  minute) and presses it then.
- **The battery fleet's row read "4.0 / 0 batteries":** the count of batteries to replace was shown with a decimal
  over the task's zero limit, like a broken ratio, and a fleet with nothing to replace showed a full red bar. The row
  now reads "4 to replace" in your language, and the bar stays empty until a battery needs replacing.
- **Suggested setups — catalog fixes:** Haier hOn purifier filters now match the fork the HACS store installs today;
  on the older fork the filter wear was read the wrong way round (the task fell due right after a filter change) —
  tasks adopted from it are repaired once at start-up, as long as their trigger is still the one the catalog wrote.
  The EcoWater "days until out of salt" sensor never matched (wrong key); Dyson (hass_dyson) now matches the live
  HEPA and carbon filter sensors; Traeger's renamed cook-cycle counter is matched too. Integrations that spell their
  unit out ("days", "hours") got thresholds 24 times too large. A device that reports one duty through two sensors
  (softener salt in % and in days) no longer gets two identically named tasks when adopted.
- **English where your language was expected** (translation audit): the warranty reminder push was English in
  16 languages; the generated Maintenance dashboard (its views, the empty state, the KPI line and its editor) was
  English for everyone; notes the integration writes into a task's history ("Completed from dashboard button",
  "Sensor trigger activated", "Skipped from notification" …) showed in English in the history, the object history,
  its search and the printed service record — they are now translated where they are shown, old entries included;
  refusals in the panel ("Another object already has this name", an archived object, import problems, a task that
  is archived or paused …) read in your language, with the task's name, instead of an English sentence; two
  choices in the setup dialog ("From completion date / From planned date", "Finish / Add another condition") and
  the names and descriptions of our cards and dashboards in Home Assistant's pickers are translated; the new
  state/province picker names the regions in your language (Flandern, Schottland, Kärnten …); French calendar
  events said "Calibration" instead of "Étalonnage"; an unset sidebar title follows the server language
  ("Wartung", "Onderhoud" …). New tests fail the build when a Python text table copies English, when a setup
  choice has a fixed English label, or when a refusal key or history note is missing its translation.

## [2.94.0] - 2026-09-27

### ✨ Added

- **Every setting in the Configure dialog too:** eighteen settings could only be changed in the panel. Home
  Assistant's own settings dialog (Devices & services → Maintenance Supporter → Configure) now has them all:
  *General settings* gains the consumable low threshold, the task row actions, reference numbers in lists, the
  objects-table columns and *Install Assist sentences*; *Advanced features* gains completion actions; new pages
  *Home profile · Template gallery* (house or apartment with what was detected, hidden templates), *Archive &
  retention*, *Member avatars* and *Typical battery lifetimes*; *Notification settings* gains the extra reminders,
  *Notify only for view*, the weekly digest and the warranty reminder. Both places save through the same checks,
  and a test now fails the build when a setting reaches only one of them.
- **Suggested setups without duplicates:** adopting suggestions created the washer and the dryer a second time
  when the user's own objects were not linked to the devices, a second object for the second of two wallboxes, and
  lubrication tasks next to existing ones under other names. The dialog now looks for the object that already stands
  for a device (its model number or name in the device's name, the same area, or an object for another device of the
  same model) and adds to it, linking it to the device. Every suggested task has its own tick box; a task the object
  probably has under another name starts unticked and names that task, tasks it has by name are listed as already
  there, and a line shows how many tasks the object has before and after. Choosing another object or a new one
  recomputes all of that. *Adopt problem sensors* works the same way: a sensor goes by default to the object its
  device most likely is, one that object probably already watches starts unticked, and a summary shows each
  object's task count before and after.
- **Country rules for Europe and North America in the templates:** the vehicle inspection now knows its cycle in 21
  more European countries (31 in all) and in the US and Canada; caravans and motorhomes get their own inspection task
  with the rules of 24 countries; new notes cover smoke and CO alarms (Scotland, Norway, Finland, Latvia,
  Luxembourg, Belgium, Austria, Sweden, the US, Canada), heating and chimney sweeping, gas installations (Spain,
  Portugal, Poland, Romania, Austria), septic tanks, electrical checks (Poland every 5 years), heat pumps and air
  conditioners, oil tanks, radon, wells, water meters and fire extinguishers — each in your language. New tasks: a
  yearly stove service (required in France since 2023) and a backwater-valve check for Canadian basements; a new
  *Solar Water Heater* template is recommended in Cyprus, Greece, Spain, Israel and Turkey. The gas cooker template
  is now also recommended in Spain, Portugal, Poland and Romania, winter tires in the Baltics, Romania, Bulgaria,
  Croatia and Iceland, the water heater in southern Europe, the UK and Ireland.
- **State, province or region:** some rules differ below the country — New York inspects cars every year, Florida
  not at all; Flanders tests them every two years, Wallonia every year; England empties septic tanks yearly,
  Scotland does not. For the US, Canada, Australia, Austria, Belgium, Italy and the UK the home's region is now
  looked up offline from the home location (a 51 KB map built from Natural Earth, public domain) and shown in
  *Settings → Home profile*, where it can be changed (also in the Configure dialog). Templates use the region's
  cycle and leave out a check that does not exist there — no vehicle-inspection task in Florida, Ontario or
  Queensland, none for electric cars where only exhaust is tested.
- **"Already set up" in the template gallery:** a template your home already uses is marked and no longer
  recommended. New objects remember the template they came from; older ones are recognised by their name or by
  their tasks in any language.

### ✨ Changed

- **The template step of the setup dialog knows your home:** ★ marks the templates recommended for it and lists
  them first (with the number per category), ✓ marks those already set up, templates your home type rarely has
  come last — the gallery's judgement. The summary before creating an object names the template and its tasks in
  your language and lists the tasks this home actually gets (no winter-only tasks without a winter).
- **Storms, earthquakes and freezes where they happen:** storm and hurricane preparation is now also suggested from
  Delaware to Maine, in Atlantic Canada and on Hawaii; earthquake preparedness in south-west British Columbia, on
  Hawaii and along Utah's Wasatch Front; frost protection on the Gulf coast and in north Florida, where hard freezes
  come about once a year although the average winter is mild.

### 🐛 Fixed

- **Template notes corrected against the current law texts:** Austria's new vehicle-test cycle is law (from 19 May
  2027, also for motorcycles and trailers up to 3.5 t); Switzerland's heating check is a federal rule (oil every 2
  years, gas and wood up to 70 kW every 4) and the MFK is due at the latest after 6 years; France sweeps at least once
  a year since October 2023 and services stoves and inserts yearly; the SPANC inspects *at most* every 10 years;
  the heat-pump leak check counts CO₂-equivalent (5 t), not 2 kg; Spain's gas inspection covers piped gas too;
  Dutch LPG/CNG and Polish LPG/CNG cars, UK oil boilers and landlord checks in all four nations, Italy's stricter
  regions and Germany's smoke-alarm and sweeping wording are now right. The radon test follows the US EPA (retest
  every two years with a mitigation system, not every year). Two notes that only apply in Germany — the oil-tank
  inspection and "October to Easter" for winter tires — were shown in every country and now appear only there.
  Private wells in Canada are tested twice a year (Health Canada). German water-meter calibration is 5 years for
  hot-water and heat meters, not 6, and Germany's rules for small treatment plants and water meters were shown as
  the rule for every country — they are German notes now.
- **WashData suggested descaling for dryers:** its duties now follow WashData's own appliance type — no descaling
  for dryers, air fryers, bread makers and pumps, no tub cleaning where there is no tub.
- **Phone width:** the collapsed *Document storage* header let its size slide under the refresh button, the
  budget card's two amount fields were wider than a phone screen, the overview tabs ran past the edge of a
  360 px screen, and in Settings the *Task row actions* choice pushed its row off the screen in German, Ukrainian
  and Hungarian (a dropdown is as wide as its longest option). Section cards and every panel tab are now measured
  at phone width in the tests, and the live overflow check also covers 360 px and content that overlaps inside a
  card.

## [2.93.0] - 2026-09-27

### ✨ Added

- **Recommended for your home:** the template gallery now opens with the templates that fit your home — the basics
  for a house or an apartment, plus what your climate and region call for: frost protection where winters freeze,
  termite checks and storm preparation where they matter, damp and moss in maritime climates, flat roofs and
  mosquitoes around the Mediterranean, snow on the roof in severe winters, earthquake preparedness in seismic regions,
  a radon test in countries with radon-prone areas, winter tires in the Alps and the north, regional classics (the
  sauna in Finland, the dacha, tatami, the water storage tank, the inverter battery, the air-to-air heat pump in the
  Nordics, the house water installation in Germany, Austria and Switzerland, the air purifier in China and Korea, the
  gas cooker and LPG cylinder in India, Brazil and Mexico) — and the equipment your home
  evidently has: the garage door where a garage was
  found, the UPS where NUT or apcupsd monitors one, lawn care with a garden, the sump pump (North America) or the backflow valve (Germany, Austria,
  Switzerland) with a basement. Each recommendation shows its reason. Templates your home type rarely has (a pool in an apartment) move
  to the end of their category; nothing is hidden.
- **Home profile** (Settings → Home profile): shows whether your home looks like a house or an apartment and why
  (several floors, a garden or garage area, a lawn mower …), your country and the climate of your home location,
  and lets you set house or apartment yourself. Everything is worked out locally — the dwelling from your floors,
  area names (in all 22 languages) and a few devices, the climate from your home location and an offline climate
  map (Köppen-Geiger 1991–2020 and monthly temperatures, Beck et al. 2023, CC BY 4.0).
- **47 new templates** (94 in total), covering every region: heat pump, solar PV system, split AC / air-to-air heat pump,
  evaporative cooler, garage door, standby generator, hot tub, backflow valve & lifting station, septic system, small
  sewage treatment plant, private well, sump pump, radon protection, frost protection, snow blower, snow & ice on the
  roof, windows & doors, drains & fixtures, damp & mould prevention, roof moss & algae, wooden deck & facade, flat roof
  & roof terrace, mosquito prevention, wildfire preparation, emergency supplies, storm & hurricane preparation,
  earthquake preparedness, termite & pest protection, dehumidifier, humidifier, sauna, holiday home / cabin, tatami &
  futon care, rainwater tank, water storage tank, inverter battery backup, seasonal tires, heating oil tank, water &
  heat meters, balcony & terrace, electrical safety (RCD test, sockets, installation inspection), domestic water
  installation (house filter, pressure reducer, shut-off valves, leak protection), air purifier, UPS, caravan &
  motorhome, balcony solar and gas cooker & LPG cylinder — with the legal intervals where they exist (DIN 1986-3 and
  DIN EN 12056-4, DIN EN 806-5, the German oil-tank and meter-calibration rules, the EU F-gas leak checks) named in
  the notes.
- **More tasks in existing templates:** car, electric car and motorcycle get the periodic roadworthiness test (HU,
  MOT, contrôle technique, APK …); the car also brake fluid and the cabin filter; the pool a monthly safety-barrier
  check plus closing and opening for the season; the HVAC system the condensate drain and the outdoor coil; smoke &
  CO detectors a separate CO-alarm replacement (CO sensors age faster than smoke sensors).
- **Country-specific notes:** where a duty depends on the country, the task note names it for your country only —
  the French boiler, heat-pump and chimney-sweeping duties and the SPANC inspection, the UK Gas Safe engineer, the
  Italian flue-gas check, the Polish and Swedish chimney rules, the German smoke-alarm check (DIN 14676), the German
  chimney-sweep notice, the heating checks in Belgium, Spain, Czechia, Poland and Russia, the Finnish, Danish, Czech,
  Italian and US chimney rules, national smoke-alarm and pool-barrier rules, gas-hose and gas-installation rules, and
  the periodic vehicle test in ten European countries; for Australia and New Zealand the pool-barrier, safety-switch
  (every 3 months), relief-valve, gas-heater, wastewater-plant and flue rules, the NSW pink slip and the NZ Warrant of
  Fitness (including the change on 1 November 2026). Where the country's rhythm differs, the task gets it as well —
  the MOT is yearly in the UK, the GFCI test monthly in North America. The
  template gallery notes that these are guidance, not legal advice — rules vary by region and change; local
  regulations and the manufacturer's instructions take precedence.

### ✨ Changed

- **Template tasks get real seasons:** tasks that belong to a season are created with a seasonal window or a fixed
  date instead of a hint in the notes — mowing April–October, emptying the stove's ash pan October–April,
  winterizing the irrigation on 15 October, gutters in April and November, the heating service in September. South
  of the equator the months are mirrored; where there is no winter, year-round tasks such as mowing keep their plain
  interval and winter-only ones (closing the pool, winterizing the irrigation, pressure washer, robot mower, pond or
  caravan) are left out. Existing objects are not changed.
- **The split air conditioner is now *Split AC / Air-to-Air Heat Pump*:** its filter task runs all year (the unit
  heats too) and it is recommended in Norway, Sweden, Finland, Australia (reverse-cycle) and New Zealand (heat pumps
  in two thirds of homes).
- **Australia:** bushfire preparation is suggested in every state (not only in the south-west's climate classes) and
  termite protection on the whole mainland; the cyclone region now follows the northern and Queensland coasts instead
  of a band across the continent, so Alice Springs no longer gets storm shutters. Pools get a salt-cell cleaning task.
- **Household members** see *Reset*, *Postpone* and *Snooze* in the panel as well — the server always accepted them
  from everyone; editing still needs write access.
- **New gallery category *Building & Safety*:** smoke and fire safety, backflow and drainage, radon, frost, storm,
  wildfire and earthquake preparation, roofs, windows and doors moved out of *Home & HVAC*, which keeps heating,
  cooling, water and energy — each group now stays scannable.

### 🐛 Fixed

- **Switching the camera in the Android app, second round** (#161): on some phones (reported on a Galaxy S26 Ultra)
  the viewfinder still opened on the 0.5× ultra-wide camera and the lens switch said no other camera answered. These
  phones keep a camera registered for a moment after it is released; a different camera asked for in that moment is
  refused, and 2.92 asked for every other camera back to back and then reopened the previous one — never giving the
  phone that moment. The viewfinder now asks for one camera per tap and waits for it (retrying every half second for
  up to five seconds, with a "Switching camera…" note); a camera that stays busy is skipped on the next tap. From the
  second opening on it goes straight to the main camera (or the one you picked last), so the ultra-wide one is not
  woken first. Your pick is remembered by the camera's name — the app gives cameras a new id on every page load, so the
  remembered camera never matched before. When a camera does not answer, the note offers the details for a bug report
  with a Copy button. The 1× zoom request is gone: the app never allowed it.
- The template gallery said "1 tasks" for single-task templates.
- **Completing early on a calendar schedule:** a weekly Monday task completed on Saturday was due again two days
  later and overdue on Tuesday; a "1st of the month" task skipped on the 29th was overdue on the 2nd. Completing or
  skipping now covers the occurrence that was due; a late completion still leaves the next one due.
- **Postponing a task reset its sensor progress** — a runtime task at 90 of 100 hours dropped to 0, a counter
  re-based. Postpone now only moves the due date.
- **"Notify once" notifications fired once, ever:** after the first *triggered* (or *overdue*) push a task stayed
  silent until it was completed — a freezer alarm that recovered on its own never alerted again. The notification
  re-arms when the task leaves the status (with an hour's guard against a sensor flapping around its limit).
- **The automatic end of a seasonal pause** did not start the sensor triggers again until a restart.
- **Weekly tasks were "due soon" for their whole cycle** with the default 7-day warning, and sent a due-soon push
  right after being completed. The warning window is now capped just below one cycle.
- **Manual seasonal factors** stopped the adaptive analysis after a restart.
- **Replacing an object under its own name failed** (the name the dialog suggests). Object names are now checked
  against the objects' current names — a renamed object's old name is free again, and a new object with it no
  longer fails at the last setup step, losing the tasks just entered.
- **Editing a trigger in the options dialog** saved "10 days" as 10 weeks on a weekly task and reset the warning
  days, the trigger/interval combination and the delta mode; the form now starts from the task's values.
- **Saving the task dialog** while the task was completed elsewhere (NFC, voice, another person) rolled that
  completion back; the last-performed date and the assignee are only sent when changed in the dialog.
- **Uploads failed in a tab open for more than 30 minutes** (completion photos, documents, the documents archive):
  the access token is now renewed first.
- **An imported history with text durations** (e.g. `"30"`) stopped the object from refreshing; costs and durations
  are now read defensively and cleaned on import.
- **Permissions:** the services `add_object`, `add_task`, `update_task`, `delete_task` and `export_data` now hold a
  calling user to the same rules as the panel (write access, export for admins); automations are unaffected. A
  completion action runs with the rights of the person who configured it, so it cannot call admin-only services on
  behalf of an operator.
- **Shopping list sync** could adopt a checked row with the same text and restock a part nobody bought.
- **Unsafe links** (`javascript:` and similar) could be stored through the setup and options dialogs and the
  imports; they are dropped on every path now.
- **Notifications and labels:** lead reminders, completion notifications, to-do items and calendar events name the
  due phase and the next calendar events like the status notifications, and follow the title style setting; names
  with braces are no longer mangled.
- **Sensor triggers:** a disabled task no longer records trigger activations; with *all sensors* a completed task
  needs every sensor again, and auto-complete waits until the task itself recovers; a restart or a task edit no
  longer writes a second *triggered* history entry for a trigger that is still active; counter progress pairs each
  sensor's reading with its own start value (also in the forecast); tasks adopted from the catalog get sensor
  forecasts.
- **Vacation preview** now shows what the task itself will do — postponed dates, seasons, one-time tasks — and
  leaves out archived, disabled and paused tasks.
- **Repairs** about a deleted task or object are removed with it; a paused object's buttons are unavailable and its
  parts are not put on the shopping list; warranty reminders skip archived objects.
- **Suggested intervals** are only offered for day intervals (a months task was turned into days).
- **Setup and options dialogs:** a counter with a start value needs a positive target, a compound condition a
  limit and at least two conditions; forms with a removed user or an unknown type can be saved again; dates, notes,
  links, the panel title and the notification extra data can be cleared; adaptive settings take effect at once.
- **Tasks via services and the panel:** the interval of a calendar-kind task can be changed through `update_task`;
  a due date must be a real date; new tasks take the configured warning days; a task cannot be added to an archived
  object or assigned to an unknown user; checklist ticks on a phase checklist are kept.
- **Completion photos** can be taken by every household member (photo uploads only; other documents still need
  write access), and only this object's photos are linked to a completion.
- **Data safety:** editing a history entry or moving a task no longer drops a completion that happened meanwhile;
  two identical uploads at once no longer fail; deleting an object leaves no dangling document links; a completion
  event sent from outside no longer runs the completion action; the CSV export neutralises formulas; the documents
  archive is streamed and refused above the import limit; diagnostics redact object names and personal data.
- **An object could stop updating for good:** a vacation ending in year 9999, a reset or last-performed date far
  in the future, or an absurd interval (every 8000 years) made its refresh fail — also after a restart. Such dates
  and intervals are refused or capped, and one broken task no longer takes the rest of its object down.
- **Completion actions** keep running with the rights of the person who configured them when the task is edited
  through the options dialog or the `update_task` service, or when the object is duplicated or replaced; an imported
  action runs as the importing admin.
- **Restoring a backup after replacing an object** brought back only the retired object; the replacement pair, shared
  part pools and parent links now survive a JSON restore, and the CSV keeps two objects of the same name apart, the
  archived state and the full schedule (calendar kinds, seasons and series ends no longer come back as manual).
- **Calendar schedules:** completing or skipping ahead twice no longer brings back the earlier occurrence.
- **Names in any script** — "Кухня 2" and "Ванная 2" are no longer the same name; renaming onto a taken name is
  refused.
- **A sensor change during a refresh** is no longer lost; renaming an entity keeps calendar schedules, to-do mirror
  lists and battery-fleet lists; the post-completion grace survives a restart; compound triggers and triggers that
  are still active are not announced again after a restart, while a new episode that began during a restart is.
- **The options dialog** no longer rolls a completion back when a task is edited there.
- **Spare parts:** replacing, archiving or duplicating an object keeps shared pools and part links intact (phase
  links included), and a borrowed part keeps its buy reminder.
- **Completion photos:** a household member can discard their own unattached photo again, unattached photos are
  cleaned up after a day and limited per object, and Complete waits for a running upload.
- **Panel and cards (round 2):** past calendar entries older than the last 20 open and refresh after edits; the parts
  section of the history editor no longer disappears; the edit pencil, *Apply suggestion* and the history editor
  follow write access; worksheets open despite popup blockers; the camera turns off when its dialog closes early.
- **Smaller fixes:** tropical islands no longer get winter tasks and the islands east of the date line get cyclone
  preparation; quiet-hours summaries skip tasks that no longer need attention; deleting an object removes its to-do
  mirror rows and notification state; the battery fleet object and buy tasks cannot be duplicated; postponing is
  limited to one maximum interval.
- **Consistency fixes found while consolidating duplicated code:** a compound trigger's *state change* condition
  kept its hold time; bulk actions name failures and undo only what went through; the settings the cards and
  dialogs read are range-checked like in the panel; stock figures follow the profile number format; a weblink
  without a title prints its address in the service booklet; Escape closes the task and object quick actions and
  the history editor; a copied task starts its phase cycle and checklist from the beginning; Assist, the task
  list service, notifications and diagnostics find a task's sensor and trigger entity in every storage shape;
  the suggested-setups adoption no longer over-counts after a rollback.
- **Panel and cards:** status chips for triggered, paused and archived tasks; quick actions show the full statistics
  (not just the last 20 entries) and follow operator permissions and the feature switches; the complete dialog keeps
  a cleared quantity empty and accepts fractional restocks; restocking and checklist ticks cannot double-submit; the
  history is ordered by date (backdated entries included); the printed *Complete* QR counts as the required scan and
  the *Skip* QR opens the skip prompt; the object history refreshes after changes; switching objects quickly no
  longer mixes up documents, charts or search results; "1 task", "every day" and dates in the profile format.

## [2.92.0] - 2026-09-26

### ✨ Added

- **Calendar-driven tasks name the next events** (#189): a task scheduled by a calendar entity shows which events its
  next date stands for — one Waste Collection Schedule calendar names every pickup after the bin, so the task reads
  *Put the bins out · Residual waste, Paper* (several events on one day are joined). The titles appear after the task
  name on the dashboard, the Today tab, the object and task pages and the Lovelace card, and in notifications, the
  *Maintenance* to-do list, mirrored to-do rows and the integration's calendar. The task's own name never changes, and
  the task sensor carries the titles as the `next_event_titles` attribute (the WebSocket task read too).

### ✨ Changed

- **Error messages of the actions are translated** (quality scale *exception-translations*): the errors the
  `maintenance_supporter.*` actions and the task buttons raise — unknown person, person without a user account,
  a field that only works for one task, a partly refused bulk action, an unknown object or task, a disallowed URL,
  the skip lock, invalid input — now come in all 22 languages instead of English only. A tripwire test keeps every
  new error translatable.
- **The *Document storage* sensor is a diagnostic entity** now — it describes the integration itself, not your
  maintenance. It moves to the *Diagnostic* section of the Maintenance Supporter device and no longer appears on
  automatically generated dashboards; cards that use it keep working.
- **Quality scale: self-assessed Platinum.** The per-rule assessment (`quality_scale.yaml`) was brought up to date —
  it still claimed no runtime dependencies, 18 languages and 2,400 tests — and the last open Gold rule is done.
  The WebSocket package now passes `mypy --strict` like the rest of the component (it was excluded before).

### 🐛 Fixed

- **Switching the camera in the Android app** (#161): on phones that open only one camera at a time, the lens switch
  flickered but stayed on the same camera (often the 0.5× ultra-wide one) and its counter never moved — every request
  for the next camera was made while the current one was still running, and the switch to the main camera on opening
  failed the same way. The running camera is now released first; when no other camera answers, the previous one is
  reopened with a note, and if even that fails the viewfinder closes and the regular photo picker takes over.
- **Suggested setups on sensors shown in weeks** (and milliseconds): Home Assistant lets a duration sensor be displayed
  in `w`, `ms` or `μs`, but the threshold conversion only knew `s`/`min`/`h`/`d` and used the raw hour value — a
  "48 hours left" floor became 48 *weeks*, so the task was due right away. Every duration unit HA offers is converted
  now, and a test fails when HA adds another one.
- **Home Assistant 2026.9: no more deprecation warning from the battery lifetime table.** Opening the settings read
  the device registry the pre-2026.9 way; HA logged a warning for it and would have stopped answering in 2027.9. It is
  read version-neutrally now.
- **Importing settings checked only the first invalid field**: a settings file with an invalid *part search* URL
  (even a `javascript:` one) saved it as-is, and the checks after the first invalid field never ran. Each invalid
  field is now dropped with a warning and the rest is validated again — the same rules as saving in the panel.
- **The complete / skip / reset actions accept every entity of a task**: picking a task's *next due* or *days until
  due* sensor (or one of its buttons) as the target failed with "no task for this entity".
- **A damaged spare-part record no longer breaks the setup**: a hand-edited entry with a malformed part stopped the
  sensor platform from loading; such a record is repaired (or dropped) once at start-up with a warning.
- **Failures that were swallowed silently are logged**: the battery lifetime table, a broken calendar source (once per
  calendar) and the adaptive-interval and sensor-prediction analyses (a warning the first time per task, debug after
  that) — an HA API change there went unnoticed before. Recorder statistics are read through Home Assistant's public
  helper instead of an internal re-export.

## [2.91.0] - 2026-09-25

### ✨ Added

- **Home Connect: the new 2026.9 dishwasher events are wired in.** "Refill Salt" now also fires on *Salt lack* and *Program blocked – salt lack*, "Refill Rinse Aid" on *Rinse aid lack*; the *Machine care* reminders become "Clean Appliance", the *Smart filter cleaning* reminder becomes "Filter Cleaning". Older gaps closed too: coffee-machine Calc'N'Clean and descaling/cleaning-overdue events, washer i-Dos fill level (one "Refill Detergent" per tank) and the Roxxter's "empty dust box" event. Several events of one condition share one trigger, so whichever the appliance reports fires the task.
- **Robot vacuums and docks: more consumables in *Suggested setups*:** Ecovacs (detergent, dirty-water box, cleaning
  sink, station filter, handheld filter, air freshener, UV lamp, the legacy main-brush sensor; GOAT mowers: lens
  brush, edge-trimmer brush and line, undercarriage washing every 25 mowing hours), Roborock (dock strainer and
  maintenance brush, Q7 mop, Dyad roller brush, Zeo washer drum cleaning after 30 washes), and the new Eufy Clean,
  Eufy RoboVac, Tineco (brush-roller alert), Xiaomi Vacuum (cloud) and ILIFE integrations.
- **Printers:** Brother inkjets propose one *Replace Ink or Toner* task per cartridge, plus the ink capture box
  (*Replace Maintenance Box*), laser unit and paper-feed kits; HP (ha-hpprinter) and Epson WorkForce ink levels;
  Creality (WebSocket) and Elegoo FDM printers get rail lubrication every 200 print hours of engine-counted print
  time, Anycubic Cloud from the printer's lifetime print hours (resin printers are left out).
- **Pets and personal care:** PETLIBRO feeders and fountains (desiccant, fountain filter, cleaning, litter-box
  filter countdowns, due 2 days ahead), Philips shavers (*Replace Shaver Head* from the head-life percentage) and
  the live Oral-B integration (brush-head countdown in days).
- **New kitchen integrations in suggested setups:** Home Connect Local (salt and rinse-aid level, hood grease/carbon filter saturation, coffee-machine descale/clean/water-filter countdowns), the core Midea integration (water and air-purifier filters, toilet filter, softener salt), Electrolux (OCP API, one task per purifier filter), GE Home (fridge and whole-home water filters) and Candy washing machines (tub clean every 30 cycles plus Candy's own descale and filter countdowns).
- **Storage cleanup for more NAS systems:** Unraid (all three integrations), UniFi UNAS (both integrations) and MOS propose "Storage Cleanup" above 85 % usage, like Synology and QNAP.
- **More purifier and ventilation filters are suggested automatically:** Meross MAP100, Tuya Local (57 devices with
  a `filter_life` percentage), Govee H7124/H7126, Duux Bright 2 and Carrier Infinity filter percentages; Komfovent
  filter clogging (at 90 %), Pluggit and Dantherm filter days, the new core Flexit Modbus filter timer; and Samsung
  appliances via Local Things (AC dust-filter cleaning, purifier HEPA replacement, hood grease-filter cleaning).
- **Boilers, softeners and generators:** heating-water refill below 1 bar for De Dietrich (core) and Remeha Home;
  softener salt refills for SYR Connect (below 2 weeks of supply), Salt Sentry, Unique Waterontharder and BWT AQA
  Perla BLE; an engine-hours *Oil Service* for Generac (every 200 h), EnergyTrak (200 h) and Himoinsa C4LAN (250 h).
- **More cars and e-bikes in *Suggested setups*:** Stellantis (Peugeot/Citroën/Opel/Fiat…), Porsche Connect, Uconnect
  and the unofficial Polestar integration propose Annual/Oil Service from the car's own service countdowns (days and
  distance, plus oil life % for Uconnect) and tire rotation by odometer; BMW CarData (bmw-cardata-ha, BavarianData),
  Nissan Connect, Smartcar, Lucid and ABRP get the odometer service/tire duties. Specialized Turbo (chain + service),
  Cowboy (belt drive: service only) and the Xunil99 Bosch eBike integration (dealer-set service countdown, chain care by odometer) join the
  e-bikes. The MG/SAIC entry follows the repository's move to townsmcp/mg-saic-ha.
- **Seven more wallboxes** propose *Inspect Cable and Plug* every 5,000 kWh from their lifetime energy counter: Tesla
  Wall Connector, Peblar, NexBlue, Silla Prism, Besen, Zaptec and go-eCharger (MQTT).
- **Locks and garden:** Wyze, TTLock, Kwikset and Nuki Web locks get engine-counted *Lubricate Cylinder* (Nuki openers
  excluded); Mammotion Luba, Worx Landroid Vision and Dreame mowers get blade and undercarriage duties from their own
  counters.
- **Pool and spa:** IntelliCenter salt (*Refill Pool Salt* below 2,700 ppm), Hot Spring salt-cartridge age (*Replace Salt
  Cartridge* after 120 days), NeoPool UV lamp (*Replace UV Lamp* after 8,000 lamp-on hours, counted by the engine) and
  the Bestway Flowclear pump's filter-change flag (*Replace Filter*, clears itself after the change).

### 🐛 Fixed

- **Tuya robot vacuums now propose their real consumables:** the catalog claimed Home Assistant's Tuya
  integration has no consumable sensors, but its robot-vacuum category reports rolling-brush, side-brush, filter and
  mop-cloth life in percent. *Suggested setups* now proposes *Replace Main Brush / Side Brush / Filter / Mop Pads*
  from them (next to the existing cleaning-time duties); vacuums whose firmware reports these values in minutes
  are left out, because their units are unreliable.
- **AC filter cleaning for Gree and Daikin now counts the time the unit runs:** the suggested *Filter Cleaning*
  duty watched the climate entity's `hvac_action` attribute. Home Assistant's Gree integration never sets it, so the
  runtime stayed at zero; Daikin sets it only while cooling or heating, so hours in fan-only, dry and auto were lost.
  Both now count every running HVAC mode. Tasks adopted earlier are repaired automatically at start-up, as long as
  their trigger is still the one the catalog wrote — a trigger you changed yourself is left alone.
- a Midea (LAN) air purifier was offered "Replace Water Filter" for its filters — it now gets "Replace Filter".

## [2.90.0] - 2026-09-20

### ✨ Added

- **Say which problem sensors belong together** (#188): the *Adopt problem sensors* dialog has an *Object* field per
  selected sensor, pre-filled with the suggestion. Give several sensors the same name and they become one object
  (four sensors of one boiler → one "Boiler"), type an existing object's name and they join it; the backend groups a
  batch by object name, not only by HA device.
- **Move several tasks at once** (#188): the task selection bar's ⋯ menu offers *Move to another object…* — one
  target prompt, then every selected task moves with its history, readings and trigger state; tasks already in the
  target are skipped.

## [2.89.0] - 2026-09-20

### ✨ Added

- **Select mode in *All objects*** (#188): pick many objects (cards or table, *Select all*) and delete them with
  all their tasks behind one confirm, or archive them in one go (undoable). *Duplicate* already existed in the
  object menu — the copy carries every task and is named "… (copy)".
- **Calendar entity as schedule type** (#187, discussion #157): a task can follow any `calendar.*` entity — pick it as
  the schedule kind and the task comes due once per event, on the event's start date, always the next event after
  the last completion, so a waste-collection calendar drives "put the bins out" without re-firing while the pickup
  is still listed. ±day offset, seasonal window, series end and the live next-dates preview work as on the other
  calendar kinds; events are read through `calendar.get_events` (60 days back, 400 ahead), refreshed every
  15 minutes and right after a user action, and a temporarily unavailable calendar keeps its last known dates.
  Available in the task dialog and both config flows; the API stores `{"kind": "calendar", "entity_id": …}` and
  echoes `schedule_entity_name`.
- **Notification icons** (#185): every push notification now carries `data.notification_icon` — a default per
  maintenance type (cleaning `mdi:broom`, inspection `mdi:magnify`, replacement `mdi:swap-horizontal`, calibration
  `mdi:tune`, service `mdi:wrench`, reading `mdi:counter`, custom `mdi:wrench-clock`), the battery fleet's
  `mdi:battery-alert-variant-outline`, and per-kind icons for summaries, warranty, budget, the quiet-hours catch-up,
  completions and the test send. The Companion app on Android renders it; iOS ignores it. New per-task field
  `notify_icon` (task dialog, options flow → Edit task, WS `task/create`/`task/update`, JSON export/import)
  overrides the default for that task (`mdi:` names only, error `invalid_icon`); a `notification_icon` key in your
  *Extra notification data* template still wins, and the `maintenance_supporter_notification` event carries the
  same `data.notification_icon`.

### 🐛 Fixed

- **Battery roster showed *UNKNOWN* for devices that have a Battery Notes type** (#186): when a note's *battery plus*
  sensor and low binary are disabled or hidden, the roster fell back to the device's native level sensor and lost the
  type. The native row now takes type, quantity and the replacement date from the device's Battery Notes *Battery type*
  sensor (registry device first, naming contract second), the type note no longer doubles as a second sensorless row,
  and the roster's *Replaced* action reaches the note's button for such rows.
- **Viewfinder lens switch when the WebView refuses every camera id** (#161 follow-up): the switch now falls back to
  asking by facing mode (front ↔ back), and when that fails too it says so on screen instead of a tap that does
  nothing.

## [2.88.0] - 2026-09-15

### ✨ Added

- **Compact reference numbers** (#170 follow-up): *Settings → General → Compact reference numbers* (admin, behind a
  confirm) renumbers every object, task and completion sequentially in creation order and closes the gaps left by
  deletions (`reference_numbers/compact`, 97 WS commands). The rule stays: numbers are never reused silently — this is
  an explicit action, and the confirm says that printed booklets keep the old numbers.
- **Record a replacement automatically when a low battery recovers** (#181 follow-up): a new global setting
  `battery_auto_record_recovery` (off by default; *Settings → General*, under the recovery threshold). When a battery
  that was low rises above `battery_recovered_percent`, its Battery Notes replacement date is written and the type's
  spare cells are taken from stock — exactly what the roster's *Replaced* action does, without the tap. Notes without
  Battery Notes, rechargeables and level-less rows are never auto-recorded.

### 🐛 Fixed

- **Battery fleet completions charged a task-level part link twice** (#181): the fleet task takes its quantities from
  each device's Battery Notes note, so a spare part linked on the fleet task itself was consumed again on every fleet
  completion. Such links are ignored on the fleet task now (an explicit per-completion selection still applies), and
  the fleet task's dialog hides the parts picker and says where the quantities come from.
- **Lovelace cards broken after a restart until a refresh** (#184): the card, calendar-card and strategy modules are
  registered first thing in the integration's start-up now, before the stores and the search index are loaded. Home
  Assistant builds the extra-module list into a page when it is served and does not add later registrations to an open
  page — every second the registration sat behind a store load widened the "Custom element doesn't exist" window on a
  hub that opened a dashboard while still starting.
- **Viewfinder lens switch did nothing on some phones** (#161): the switch keeps its own position in the camera list
  (the Android WebView reports no device id on the stream), skips a camera that refuses, shows the position on the
  button (`2/3`), and asks for 1× zoom in both constraint spellings.

## [2.87.0] - 2026-09-13

### ✨ Added

- **Mirror a task into your own to-do lists** (D#183): the task dialog's *Mirror into to-do lists* takes up to five
  `todo.*` lists. While the task is due, one item *Object: Task* sits on every list; checking it off in any of them
  completes the task here (completion reason *from a mirrored to-do list*, event source `todo_mirror`) and removes it
  from all of them; completing, skipping, resetting, archiving, pausing or deleting the task here removes the items
  too. A row deleted by hand comes back while the task is still due — Maintenance Supporter stays the single source of
  truth. Carried by the JSON backup.
- **Collapsible sections on the object page** (#179): Tasks, Documents, Parts & consumables and History fold behind a
  chevron. A collapsed section is not rendered at all (no thumbnails load, the page stays short), the choice is
  remembered per browser for every object, and a search hit into a section (a document, a part) or a
  `?entry_id=…&section=documents|parts|history|tasks` link opens that section for the visit and scrolls to it.
- **Battery recovery threshold** (#180, setting `battery_recovered_percent`, default 50 %): a battery that went low stays
  low — in *Needs now*, the low-count sensor and the fleet task — until its level rises above the threshold or a
  replacement date is recorded. A level that oscillates around the low floor no longer flips the fleet task and its
  auto-completion several times a day; the roster's calendar chip ignores upward jumps that stay below the threshold.
- **Shopping search by country** (D#182): the spare-parts search link follows the HA country first (DE/AT/CH → amazon.de,
  FR, IT, ES, NL/BE, PL, SE, TR, BR, GB/UK/IE, CA, AU, JP, IN, MX, US), then the UI language; and
  `part_search_url_template` is user-settable now — Settings → General → *Shopping search URL* and the Configure dialog
  (must contain `{q}`; blank = automatic). `battery_low_percent` joined the Configure dialog as well.

### 🐛 Fixed

- **Recording a battery replacement through the roster's calendar chip did not touch the inventory** (#181): the chip
  now goes through `battery_fleet/record_replacement` (96 WS commands), which records the date in Battery Notes AND
  consumes the battery type's spare cells like the *Replaced* action does — once per day, so a repeated tap cannot
  restock twice.

## [2.86.0] - 2026-09-13

### ✨ Added

- **One summary at the end of the quiet hours**: reminders that fall into the quiet hours are held and delivered as
  one household message when they end (event kind `quiet_end`), instead of a burst of single pushes on the first refresh
  after 08:00. A task completed overnight drops out of the summary; a task that becomes due after the quiet hours still
  gets its own reminder.

### 🐛 Fixed

- **Restart burst**: the notification manager's bookkeeping — what was sent when (including the "once" mark of
  interval 0), snoozes, the daily counter, the lead-time dedup and the fairness sets — is persisted now. On the first
  refresh after a restart the trigger entities are often still unavailable, the tasks were seeded as OK and every trigger
  that fired seconds later counted as new; with the persisted stamps nothing is re-announced, and the startup seed never
  overwrites a real stamp.
- **Log noise**: the quiet-hours skip is logged once per quiet period instead of on every refresh.
- **Viewfinder lens switch** (#161): the Android WebView often reports no camera labels, so the main-camera heuristic from
  2.85 could not tell the modules apart and the viewfinder still opened at 0.5× on some phones. The viewfinder now has a
  *Switch camera* button that cycles the phone's cameras (by id, no labels needed) and remembers your pick per browser; the
  next open starts on that camera, and the first request already asks for 1× zoom.
- **Reference search and archived things** (#170): typing `8` / `8.3` into the global search now also finds an archived object or task
  (marked *Archived*) — a booklet line stays findable after the thing was retired; the text search keeps hiding archived items. The
  reference-number docs now say that numbers follow the order of entry (a backfilled completion gets the next number, a deleted
  entry leaves a gap) and that a moved task's completions are numbered afresh under the target object.

## [2.85.0] - 2026-09-13

### ✨ Added

- **Document descriptions where the work happens** (#164 follow-up): a document's description shows under its title in
  the task's document list, and the service booklet prints it next to the task's linked documents — behind a new
  *Document descriptions* print switch (on by default).

### 🔧 Changed

- **Daily notification limit is fair and priority-aware**: the last 10 % of the limit are kept for high-priority tasks and
  low-priority tasks stop at 20 % (below a limit of 10 priority only orders a refresh); a task that was turned away
  yesterday and never served goes first today; a task that already got a message today yields its repeat while another
  task is still waiting; within one object's refresh high-priority tasks are announced first. A held task is offered
  again on the next refresh, so the held budget reaches the waiting tasks. Without a limit nothing changes.

### 🐛 Fixed

- **In-app viewfinder opened at 0.5×** (#161 follow-up): phones with an ultra-wide module handed that camera out for
  "environment". The viewfinder now picks the main back camera (first back-facing device) and asks for 1× zoom when the
  track starts below it.

## [2.84.0] - 2026-09-13

### ✨ Added

- **Reference numbers in lists, delete a history entry, bare completions off the booklet** (#170, round 2):
  *Settings → General → Reference numbers in lists* puts the `#8` / `#8.3` chips in front of every object and task
  name (Today, task table, object cards, objects table); the history entry's edit dialog can **delete the entry**
  (`task/history/delete`, last-performed re-anchored on what remains); the booklet's print options gained
  *Completions without details* — switch it off and a completion that carries only a date prints nothing.
- **Documents: description and order** (#164): every document takes a free-text description (edit, add-link and
  upload; shown under the title; searched; exported and archived), and the object's document list can be ordered
  newest / oldest / by title / by category — remembered per browser. *By title* is a natural order ("Construct 2"
  before "Construct 10"), so numbering documents yields the sequence you typed.
- **Notification event: labels, notes and the rest of the task** (#178): `maintenance_supporter_notification` and
  the extra-data template now carry the task's `labels` and `notes`, the object's `area_id` / `area_name` and
  linked device, the task type and schedule kind, `documentation_url`, `interval_days`, `last_performed`, the
  task's status-sensor entity id and its trigger entity — for every task-bound kind, and per task inside a bundle.
  The Settings *Send test* fills sample values, and the whole field list is one documented table (Architecture →
  *Notification event fields*) with a tripwire test.
- **Decimal places for amounts** (setting `currency_decimals`, default **0**):
  every displayed amount — KPI tiles, budget bars, costs in task lists,
  history, reports and the service booklet, budget alerts, buy-task notes —
  now shows whole numbers by default (`930 €` instead of `929.60 €`). Pick
  1–3 decimals under Settings → General → *Decimal places for amounts* (or
  the Configure dialog). The dashboard and calendar cards now also receive
  the configured currency (`statistics.budget`); they used to fall back to €.
- **The whole panel as a card** (#174): `custom:maintenance-supporter-panel-card`
  mounts the complete panel — every tab, page and dialog — inside a card, for
  a dashboard subview (a panel view with this one card) without the sidebar
  entry. It loads the sidebar panel's own bundle, so nothing is duplicated.
  Options `tab`, `view` (opening tab / saved view, without touching the
  panel's remembered tab) and `height` (default: fill the screen below the
  card); deep links work on the dashboard's URL; the visual editor covers
  all three. Docs: Features → *The whole panel as a card*, Examples.

### 🐛 Fixed

- **DRY review 2026-09-12 (round 3, backlog)** — the consolidations the review had listed as "no bug today", plus the
  two items deferred from the bug tranche:
  - **Battery types are folded once**: `LR6` and `AA`, `PP3` and `9V`, "AA lithium" / "Lithium 3-volt CR2" and `AA` / `CR2` now group under one type
    everywhere (fleet rows, *Needed now/soon*, the fleet's spare parts) — before, the forecast folded aliases while the
    parts and shopping keys did not, so an alias minted its own part and a type override could land on the wrong row.
    Existing fleet parts are **migrated once at start-up**: an alias part is merged into (or renamed to) its canonical
    twin — stock summed, task links, history consumption, buy tasks and the stock sensor re-pointed; nothing is lost.
  - **Reset / postpone on an inactive task** now say so in their own words ("cannot be reset" / "cannot be postponed",
    22 languages) instead of borrowing the completion message.
  - **Timers share one keeper**: the trigger retry, the threshold/state-change hold timers, the runtime poll, the
    shopping-list resync and the document text backfill run on one `ManagedTimer` (cancel-on-close latch, tracked
    background tasks). A trigger whose entity stays unavailable now retries up to ten times instead of once.
  - **WebSocket errors in your language**: every error code the backend can send has a translated headline (39 codes,
    22 languages) — "Not found", "Too early", "Limit reached" … — with the server detail in parentheses only when it adds
    something; validation errors on unlabeled fields humanise the field name instead of showing `interval_days`.
  - **Settings view** routes every save through one `runWs` helper — a refused value shows the server's reason instead
    of a generic "action failed"; the task dialog's environmental/adaptive sub-saves no longer fail silently.
  - **History rows** (panel timeline, the card's quick-actions dialog, the task overview's recent activities) come from one
    renderer — the quick-actions dialog gained the reference chips and phase/auto badges; durations are formatted once
    (`formatDuration`, profile-aware); the history edit draft is built by one helper for all four surfaces.
  - **Backend prologues**: 24 WebSocket handlers load their object/task through one helper (uniform codes; the history
    delete now checks that the task exists), one ISO-date parser, one store/coordinator accessor, one commit-and-refresh
    tail, one object-name fallback, shared reading/parts sub-schemas, timestamp and vacation caps as constants.
  - **Types**: the frontend's status / history type / schedule / trigger unions are real TypeScript types now (a typo is a
    compile error), pinned against the Python enums together with the document categories, the reference-number grammar
    and a shared search-match fixture; 18 unused UI strings removed from all 22 locale files; e2e scripts share one
    login/onboarding helper.
- **DRY review 2026-09-12 (round 3)** — drift found between copies of one rule, fixed at the source with tripwires:
  - **Photo pickers inside the Android Companion app**: the history entry's edit dialog and the documents section still
    used a multi-select input (the app returns an empty list for it, #161) — one shared `<ms-photo-picker>` (camera,
    gallery, one-per-pick inside the app, in-app viewfinder) now serves the complete dialog, the edit dialog and the
    documents section; the upload request lives in one helper.
  - **Correcting a completion keeps a postpone**: editing or deleting a history entry, editing *Last performed* in the
    task dialog, a CSV import and the setup flows wrote the last-performed anchor without clearing `due_override` — one
    `set_anchor` rule now clears the one-shot postpone whenever the anchor moves (a note-only edit keeps it).
  - **Reset / postpone on an archived task or a paused object** were not refused (complete and skip were) — one inert
    gate for all four; a stale notification button or NFC tag no longer starts a new cycle on an archived task.
  - **Completion notification without `tag`/`url`**: tapping it opened nothing and the dismiss never matched; the
    Settings *Send test* built its own action buttons with English labels — both go through the shared payload and
    button builder, and the test send fills a sample for **every** event field (`{{ task_ref }}` etc. render in the test).
  - **Panel settings bounds ≠ backend**: *Max. notifications per day* stopped at 100 (backend 1000), *Budget alert
    threshold* allowed 1 (backend 10) — out-of-range values were dropped silently while the toast said "saved". Every
    numeric setting now takes its range from one mirrored table (tripwired) and rejects with the usual toast.
  - **Due time with seconds lost on import**: a task time saved through the options flow (`09:00:00`) was dropped by a
    backup restore; one `parse_hhmm` for sensor, calendar and model, import normalises instead of dropping (quiet hours
    the same).
  - **Amounts and currency symbol**: parts-by-object table, the card's quick-actions dialog and the budget tile tooltip
    bypassed the decimals setting; cards showed "12" where the panel shows "12 €"; a recorded cost of 0 was hidden.
  - **Battery fleet**: the "mark recharged" wording and the offline chip only appeared in the *Needs now* rows; the
    fleet task ignored the household warning days; *Needed now/soon* could list a type with no part behind it.
  - **Documents ZIP archive** now carries document ids and page links, so a ZIP restore re-points completion photos and
    part manuals like a JSON restore; deleting a document also removes it from history entries and parts.
  - **Completions by voice and from a notification** now record a provenance note like the other unattended surfaces;
    `task/move` gained the id length caps every other command has; 96 unreachable `t(key) || "…"` fallbacks (16 of them
    stale, three German) removed; export filenames use the local date; two custom elements guarded against double
    registration; vacation preview buttons can no longer be double-tapped.
- **"Take photo" inside the Android Companion app** (#161 follow-up): the app's file chooser ignores the camera
  hint and opened the gallery instead. The complete dialog and the documents section now bring their own viewfinder
  there (`getUserMedia`, back camera, Capture / Cancel) and hand the shot to the usual upload; when the camera cannot
  be opened (permission denied, or Home Assistant reached over plain `http://`) the native picker takes over.
- **Bug audit 2026-09-12** (five read-only review passes over everything shipped since 2.75; ~40 fixes):
  - *Notifications*: lead-time reminders went out twice on every lead day (the 08:00 tick and the noon retry had no shared
    stamp) — now once per task, lead and day, and a quiet-hours skip at 08:00 still delivers at noon. Every config-entry
    reload (each task edit) re-ran the startup seed and silently marked still-pending reminders as sent — the seed now
    runs once per entry. A bundle repeated every hour for as long as N tasks were pending, ignoring the per-status
    intervals and "notify once" — it now announces only the tasks whose own reminder is due and stamps them. The
    notification matrix claimed quiet hours / daily cap for the warranty reminder that the code (rightly, it fires once at
    08:00) never applied — matrix and docs corrected. Event-only mode no longer raises a "notify service missing" repair
    for a stale service name it never calls. Tapping Complete/Skip on a reminder now also clears the notification on the
    responsible person's devices, not only the household service.
  - *Triggers*: a re-activation right after Complete while the sensor still reads beyond the threshold (you tapped before
    refilling) counted as a new edge since 2.81 and lifted the 10-minute post-completion cooldown — it needs a recovery in
    between now; a genuine new flip still lifts it.
  - *Completion chokepoint*: a same-day completion dated before the latest one recorded "used parts" in history while the
    stock stayed untouched — parts and history now share the model's latest-vs-backfill split.
  - *Battery fleet*: the sensorless "due" decision used the built-in lifetime table even when an override or a learned
    lifetime moved the roster's forecast (task fired on the wrong date, or never), and it forecast Irreplaceable / Manual /
    Solar notes; low-only Battery Notes rows (a binary, no percentage) stayed "low" forever once low — the binary's
    all-clear now releases them; learned lifetimes no longer count the interval from Battery Notes' seed date (a fleet set
    up on day D and swapped over the following weeks learned a one-month life) — the earliest date is an anchor, and a
    corrected date replaces it instead of counting as a swap; Irreplaceable / Manual / Solar notes no longer mint spare
    parts with reorder thresholds; *Replaced* no longer consumes stock for a row whose button could not be pressed;
    last-replaced is a local calendar date (a 23:30 UTC press was "yesterday"); a non-numeric `battery_quantity` no
    longer blanks the whole fleet; a model without a manufacturer no longer pools unrelated devices; lifetime overrides
    reject booleans, fractions and infinities.
  - *Lifecycle / options flow*: the document text index's timer outlived the integration when the last entry to unload was
    an object entry; the options flow stored floats for int settings (a settings export then dropped them on import) and
    could not clear the extra-data template.
  - *Panel*: typed number inputs under Settings (warning days, consumable threshold, battery-low percent, battery
    lifetimes) snapped back to the stored value on every state update while you typed; a global-search history hit opened an
    empty History tab when the note only matched fold-tolerantly ("spuelung" vs "Spülung"), and the filter leaked into
    every task opened afterwards; the palette showed "Searching…" forever on a backend without the search command; the
    panel card consumed deep-link parameters from any URL, re-applied its tab preset on every re-attach, measured its fill
    height with the scroll offset on resize, and left two timers running after unmount; the budget card mixed pinned and
    setting-driven decimals on one line.
  - *Persistence / WebSocket*: `task/move` refuses the battery-fleet task and auto buy tasks (they follow their part),
    refuses a source or target object that is not loaded (the config used to move while history, readings and trigger
    state were silently lost), stamps the part links inside phases, keeps the vacation exemption, re-stamps the object
    id, keeps every document link and re-homes the task's completion photos to the target object (deleting the old object
    used to delete them); editing *last performed* on a task that was ever completed was masked by the stored value — it
    lands in the Store now; the settings sanitiser rejects booleans for numeric settings and accepts integral floats for
    int settings (an options-flow value no longer vanishes from a settings backup); JSON import normalises `entity_slug`
    like the panel does and survives a malformed document record; document uploads cap filename, title and tags like the
    WebSocket paths.
- Battery fleet, phones (D#162, second iPhone screenshot): in the *Needed soon*
  list the *Replaced* action painted over the percentage. The percentage now
  sits on the name line and the action on the second line with type and date,
  in the soon list and the roster alike; on desktop the action keeps its own
  column. Battery Notes' `RECHARGABLE` spelling now counts as rechargeable
  (charging icon, no type forecast, never on the shopping list).

## [2.83.0] - 2026-09-11

### ✨ Added

- **Completion notifications** (#173 follow-up): an opt-in notification when
  a task is completed, with the reason (panel, QR / NFC scan, to-do list,
  voice, notification button, shopping-list check-off, service call, sensor
  recovery) and, when known, who did it. Setting `notify_completed`:
  *Automatic completions only* announces just the completions nobody made on
  the spot, *All completions* is the shared household log. Household service
  only (never the actor's own devices); per-task mute, scope view, quiet hours
  and the daily cap apply. Settings → Notifications and the Configure dialog.
  The event `maintenance_supporter_task_completed` now carries `source`, and
  the notification event `maintenance_supporter_notification` a `category`
  (reminder / summary / alert / activity / test) next to the `kind` — the
  notification model is written up in ARCHITECTURE → Notification model.
- **Typical battery lifetimes** (D#162): a table under Settings — your
  fleet's types first — showing the lifetime the forecast uses for
  batteries *without* a percentage and where it comes from: your own value,
  the value learned from the device's own replacements or from devices of
  the same model (median interval; never pooled by cell type alone), the
  built-in table, or the 12-month default. The table now knows CR1632, CR2430,
  CR3032, LS14250, LR44, A23 … and folds Battery Notes' aliases (LR6 → AA,
  PP3 → 9V, CR123 → CR123A); Manual / Irreplaceable / Solar notes get no
  type forecast. Setting `battery_lifetime_months`; the roster's ~date
  tooltip names the lifetime and its source.
- Battery fleet: the **due-soon batteries are listed as rows** under the
  "Needed soon" summary, and the roster of all tracked batteries is
  **open by default** (a collapse is remembered per browser).

### 🐛 Fixed

- Battery fleet roster on phones: the *Replaced* action overlapped the
  percentage on rows that have both (since 2.79). With a level present the
  action now takes the row-action column; on narrow screens it sits on the
  first line next to the status chip.

## [2.82.0] - 2026-09-11

### ✨ Added

- **Type the date** (forum #23): every date field has a keyboard button
  next to Home Assistant's picker — type `1978-03-15`, a bare year, `03/1978`
  or the date in your profile's format and press Enter. HA's picker only
  steps month by month and its text field is read-only, so an installation
  date from 1978 was hundreds of clicks away.
- **Move a task to another object** (forum #23): *⋮ → Move to another
  object…* in the task header. Config, history, readings, adaptive
  settings, trigger state and group memberships move with the task; it gets
  a new reference number under the target and its entities are recreated
  there. WS `task/move` (94 commands).

### 🐛 Fixed

- **Extra notification data kept clearing while typing** (#176): the
  Settings textarea forced the stored value back into the field on every
  re-render, so only a blur within a second or so saved anything. It now
  keeps what you type until you leave the field.
- A sensor-driven task's interval read **Manual** in the task header, the
  rows and the quick actions; it now says *Sensor-based*, with the safety
  interval appended when one is set.

### 📝 Docs

- Counter trigger: what happens when the source counter drops, resets
  or jumps (discussion #172 / WashData 0.5.6 odometer), and when to
  count cycles with the state-change trigger instead. The WashData
  catalog note records that the `cycle_count` sensor is a capped
  stored-records count up to 0.5.5 and the lifetime odometer from 0.5.6.

## [2.81.0] - 2026-09-10

### ✨ Added

- **No notifications for this task** (#173): a checkbox in the task
  dialog mutes one task — no status notifications, repeats, lead-time
  reminders and no seat in a bundle. Dashboard, entities and the weekly
  digest are unaffected; the task header shows a bell-off badge.
  Field `notify_enabled` on `task/create`, `task/update`, the summary and
  the JSON backup.
- The 2.80 notification-rule settings (*Only fire the event*, *Extra
  notification data*) are now also in the integration's Configure dialog
  → Notification Settings (#173).

### 🐛 Fixed

- **Notifications trailed a sensor trigger by up to five minutes**
  (#175): a trigger flipping on or off now asks the coordinator for a
  (debounced) refresh, so the *triggered* reminder and the
  `maintenance_supporter_notification` event follow within seconds
  instead of waiting for the next update tick. A trigger re-activating on
  a real sensor edge shortly after a completion also lifts the 10-minute
  post-completion cooldown, so that refresh no longer wipes the fresh latch.
- **Event-only without a notify service** (#173): with *Only fire the
  event* on and no notify service configured, nothing fired — the send
  was refused for lack of a target before the event hook ran. The
  event now fires with an empty target (status changes, bundles,
  digest, warranty, budget and the Settings test).

## [2.80.0] - 2026-09-07

### ✨ Added

- **Your own notification rule** (#165): every notification the
  integration is about to send now also fires
  `maintenance_supporter_notification` — kind, status, object and task
  with their reference numbers, priority, due data, the notify target,
  title, message and the payload — so an automation can route it into a
  hub such as Ticker or straight to Telegram / Pushover. Two settings
  under Notifications: *Only fire the event, send nothing myself* hands
  delivery to your automation (intervals, quiet hours and the daily cap
  still gate the event), and *Extra notification data (template)* —
  JSON/YAML with Jinja over the same variables — is merged into every
  notify call's `data` (your keys win): a Ticker `category`, a Pushover
  `priority`, a Telegram `parse_mode`, without an option per notifier.
  The Settings *Send test* walks the same path.

## [2.79.0] - 2026-09-07

### ✨ Added

- **A traceable service booklet** (#170): the printable service record can
  now say what was done, not only that it was done. The print button opens
  an options panel — layout *Chronological* or *By task* (a header per task
  with schedule, linked documents with page hints and an optional QR code
  that opens the task, then its completions indented) — with one switch
  per block that lands on paper: readings with deltas, parts used, photos
  as thumbnails with file names, the checklist tally, notes, cost and
  duration, who did it, reference numbers. Choices are remembered.
- **Reference numbers** (#170): object `#8`, task `#8.3`, completion
  `#8.3-2` — assigned once in creation order, never reused or shifted, so
  paper, photos and notes can name a job. Shown as chips on the object
  page, task page, history entries and an optional objects-table column,
  printed on the booklet and the work sheet; the global search answers
  `8`, `8.3` and `8.3-2` directly and the history notes filter accepts
  them. Existing installs are numbered on the first start after the
  update (objects by creation date, tasks by creation date, completions
  by date). JSON backups carry the numbers; a copied object or task
  starts fresh.

### 🐛 Fixed

- **Photos from the gallery inside the Android Companion app** (#161
  follow-up): picking several photos at once added nothing — the Android
  app's file chooser returns an empty list for a multi-select (its
  `parseResult` ignores the intent's ClipData; single picks and iOS are
  fine). Inside the Android app the gallery picker is now single-select
  and says so: one photo per pick, each pick is added, up to ten. The
  upstream fix is on the roadmap.
- **Battery fleet: Replaced action on every Battery Notes row**
  (discussion #162 follow-up): the per-row Replaced button only showed on
  sensorless notes. A note whose device reports a battery-low signal but
  no level (the low-only binary rows, #121) has no level bar either and
  needs the action just as much — it now appears on any Battery Notes
  row whose replaced button exists (`can_mark_replaced` in the overview
  rows). Pressing it records the swap in Battery Notes and consumes the
  type's spare from the fleet's parts, as before.

## [2.78.0] - 2026-09-07

### ✨ Added

- **A search that forgives** (#171): the command palette becomes the panel's
  global search, with a magnifier in the tab bar (wide screens) and the
  header (phones, object and task pages) — until now it opened on `/`
  only, which no touch user could find. Results come grouped and ranked:
  Objects · Tasks · Spare parts · Documents · In documents · History
  notes. Matching is tolerant: every word must hit somewhere, in any
  order; prefix, substring or one typo; case, diacritics and `ue/oe/ae/ss`
  spellings folded; separators ignored (`e24` finds `E-24`). Objects are
  found by manufacturer, model, serial number and notes, tasks by labels
  and notes, spare parts by name and part number.
- **Full-text search inside uploaded documents**: the text layer of PDFs
  (born-digital or already OCR'd) and text files is extracted once per
  file into a sidecar under `/config` and indexed in memory; a content
  hit shows the page and a snippet and opens the PDF on that page. New
  uploads are extracted in the background, the existing library a couple
  of minutes after start, one file at a time. No OCR — photos and
  scan-only PDFs stay outside the content search; the Document storage
  card says how many files are indexed and how many have no text layer.
- **History notes** across every task are searchable; a hit opens the
  task's history tab with the notes filter pre-filled.
- **Document lists get a local filter** from eight documents up (object
  page and task documents). `documents/search` uses the same tolerant
  matcher. New WS command `search`; the palette's over-eager result cap
  (which stopped scanning objects after ~60 candidates) and the archived
  objects it still listed are gone.

## [2.77.0] - 2026-09-06

### 🐛 Fixed

- **Time of day on calendar and one-time schedules** (#168): the
  *Due at time* field was only offered on interval tasks, so "every Sunday
  at 21:00" had to be composed from a 7-day interval created on a Sunday
  with planned anchoring. The backend never cared about the kind — the
  status flip, the timed calendar event and the WS field all worked for
  any schedule — only the two editors gated it. The panel's task dialog
  and the Integration Options edit-task step now show the picker on every
  kind that produces a due date (interval, weekdays, nth weekday, day of
  month, one-time); manual and sensor-based tasks still have no due date
  to refine. In the dialog the picker sits behind a *Due at a specific
  time* checkbox so the form stays lean for the many tasks that are due
  "on the day" — unticking it clears the stored time. The
  weekday-workaround table in the docs is replaced by the one-liner it
  always should have been; tasks built the old way keep working
  unchanged.

## [2.76.0] - 2026-09-06

### ✨ Added

- **The responsible person on the Today tab — as a member avatar** (#169):
  every Today row now names the assigned person, and every place that
  names one (Today rows, the dashboard sub-line, the task page, the
  Lovelace card) shows them as an **avatar** — initials in a colour of
  their own. On phones the Today row keeps the avatar alone, so the object
  name keeps its room; while the list is filtered by a person the chip is
  left out. Initials derive from the HA user name and the colour from a
  stable palette pick per user, so members differ without any setup;
  *Settings → Member avatars* lets an admin set initials (1–3 characters)
  and pick one of twelve palette colours per member — two "M"s stay
  tellable apart. New global setting `member_display` (per user id; left
  out of the settings export like the other user-id-bound keys);
  `users/list` carries `initials` and `color` for every caller.

### 📚 Docs

- Screenshot set refreshed on the demo seed: reading slots in the complete
  dialog and the history (with completion photos), the member-avatar
  settings, and a Battery Notes note without a level sensor in the fleet.

## [2.75.0] - 2026-09-06

Two feature requests and a bug review in one release: several photos and
several named readings per completion (#161, #164), batteries without a
level sensor in the fleet (discussion #162), the from-only state-change
latch (#167), the KPI bar on phones (#150), and the bug review of
2026-09-04 — every fix carries a regression test that is red without it.

### ✨ Added

- **Several photos per completion** (#161 phase 1, also covers #164): the
  complete dialog now takes any number of photos up to ten — one shot via
  the camera picker or several at once from the gallery — shown as a
  thumbnail strip with per-photo remove. The history timeline renders every
  photo of an entry, and the history entry's edit dialog can add more photos
  or detach one afterwards (detaching keeps the file in the object's
  documents). WS: `task/complete` takes `photo_doc_ids` (the old
  `photo_doc_id` scalar is still accepted), `task/history/update` patches
  `photo_doc_ids`; entries written before this release keep their single
  `photo_doc_id` and are read as a one-photo list.

- **Several named readings per task** (#161 phase 2): a *Reading* task can
  declare reading slots — one row per meter (name + unit, up to 20) in the
  task dialog or as `Name | Unit` lines in the options flow. The complete
  dialog shows one field per slot with the previous value as a hint and
  warns when a value is lower than the last one; the history timeline lists
  every slot with its delta against the last completion that recorded that
  slot; the history entry's edit dialog can correct values or fill in a
  meter that was skipped. Names and units are snapshotted on each entry, so
  renaming a slot never rewrites old history. The task sensor exposes the
  newest values as `last_readings` (`{name: value}`; `last_reading` for
  single-value tasks, plus `last_reading_at`), the completion event carries
  `reading_value` / `reading_values`, and the `complete` service takes
  `reading_values` keyed by reading name. WS: `task/create|update`
  `readings`, `task/complete` `reading_values: {slot_id: value}`,
  `task/history/update` `reading_value` + `reading_values`. Slots round-trip
  through JSON export/import (ids kept) and CSV (ids regenerated).

  Follow-up: the single `reading_value` is refused on a task with slots
  (`reading_slots_required`), a slot without a unit inherits the task's
  `reading_unit` into the snapshot, duplicate slot names are dropped (the
  dialog flags them), a backdated completion compares its "last" hint
  against the value before its own date, the quick-actions dialog's history
  shows readings and photos, and the logbook line carries the readings.

- **Battery fleet: batteries without a level sensor (discussion #162).**
  Battery Notes lets you record type, quantity and last replacement for a
  device that reports no battery level at all — such a note used to be
  invisible to the fleet. The roster and the low list now carry these
  batteries as *No sensor* rows (type, quantity, last replaced, typical
  forecast, shopping list), the roster row gets a Replaced action (presses
  the note's *Battery replaced* button), and a passed forecast counts as
  *Due*: the *Low batteries* task fires and the notification names the
  battery. Per-fleet toggle *Treat a passed forecast as due when a battery
  has no sensor* (default on, stored only as an opt-out, round-trips through
  JSON export/import); rechargeable types never turn due by forecast. Rows
  that already have a sensor are untouched. New write command
  `battery_fleet/set_due_without_sensor`; `battery_fleet/overview` gains
  `due_without_sensor` plus `no_sensor` / `last_replaced` per row. 92 WS
  commands.

### 🐛 Fixed

**Completion photos, readings, logbook**
- **JSON import re-points document references** — restoring an object from
  a JSON export now maps the exported document ids to the freshly created
  ones, so completion photos and spare-part documents (`part.doc_id`) no
  longer dangle after a restore; a failed import drops the documents it had
  already recreated instead of leaving orphans.
- **Cancelled completions leave no orphan photos** — photos uploaded in the
  complete dialog (or the history edit dialog) are deleted again when the
  dialog is cancelled or a tile is removed before saving.
- **Logbook attribution** — completions, skips and resets now show up in
  the HA logbook under the task's own sensor (the entity's logbook card
  and the `?entity=` filter): the lifecycle events carry the sensor's
  `entity_id`, which is also what keeps the attribution after a task is
  deleted and hands automations the entity to act on.
- **State-change latch recovers on a "from X to any" pattern** (#167): a
  single-transition trigger with only a From-state set (`from: ok` on a
  dock/error sensor with a dozen fault states) fired fine but never
  recovered — the recovery was hard-wired to a To-state — so
  *Auto-complete when the sensor recovers* never ran and the task stayed
  due until completed by hand. The latch now clears when the entity
  returns to its From-state (fault → fault keeps it), and the restart
  reconcile applies the same rule. The task dialog explains the latch
  semantics under the transition count.

**Trigger state and flows**

- **Editing a trigger baseline in the panel no longer resurrects the
  adopted first-setup value.** `clear_trigger_runtime` dropped only the
  per-entity slot; the first-setup snapshot was reshaped into live state
  whenever that slot was empty, so a baseline edited in the panel was
  silently replaced and a switched runtime entity inherited the old hours.
- **The options-flow trigger edit keeps the panel-managed keys.** A plain
  re-save in the options flow dropped the recovery flag (#53), the baseline
  (#102) and the session cap (#149) because the edit started from an empty
  working task. The stored trigger config seeds the edit now.
- **JSON restore keeps sensor trigger state.** The import validator
  stripped the exported `_trigger_state`, so every restored sensor trigger
  started from zero; it is kept aside and re-attached. The same block lost
  earlier object failures whenever a later task carried a valid trigger;
  dropped triggers are now reported in the entry's warnings.

**Skip / services / notifications**

- **Skip refuses archived, disabled and paused tasks** with its own
  `task_inactive_skip` reason (the gate `complete` already had), and clears
  the notification state and double-tap window only once the skip actually
  happens — a refused skip used to re-arm the overdue push and forget the
  just-recorded completion.
- **Multi-entity services:** a foreign integration's entity no longer
  aborts a multi-entity `complete`/`reset`/`skip` with a bare error, an
  explicit `via_tag_scan: false` is accepted in a multi-entity call, and an
  empty entity list is rejected instead of reporting success.
- **Runtime session cap (#149):** `reset` starts a fresh session — a
  still-ON entity could not book a single second after a completion until
  it next turned off.
- **Notifications:** no "Skip" button for skip-locked tasks (#150); the
  persistent-notification link text follows the UI language like every
  other string (pt-BR / zh-Hans fell through to English).

**Battery fleet and discovery**

- **Suggested setups:** a longer catalog key that ends in a shorter one
  (Dreame `secondary_filter_left` vs `filter_left`) owns its entity — the
  secondary filter had been adopted into "Replace Filter" as a second
  source.
- **Deleted `batt_<type>` parts stay deleted.** Deleting a fleet part
  tombstones it, the start-up reconcile honours the tombstone, an explicit
  Battery-Fleet setup clears it, and JSON export/import round-trips the list.
- **Part/stock matching by full unique_id suffix** — `_part_batt_aa` was a
  prefix of `_part_batt_aaa`, and an object slug containing `_part_` looked
  orphaned to the start-up sweep.
- **Native `device_class: battery` rows use the household floor** — the
  sparkline line, level bars and trend regression crossed at the 20 %
  default while `low` fired at the configured setting.
- **The legacy "unknown battery" prune leaves customised parts alone**
  (renamed, annotated, priced, re-thresholded, document-linked or wired into
  a task's consumption).
- **A part added by the start-up reconcile gets its stock sensor in the
  same start** (one reload, like the trigger heal).
- **Signatures pinning exactly 10 %** no longer follow the household
  consumable floor (the default marker was the literal 10);
  docs/INTEGRATIONS.md regenerated.

**Panel and cards**

- **Split view:** the docked detail refetches history/details after a push
  like the full task page; its breadcrumb opens the full page with a history
  entry and scrolled to the top.
- **In-app deep links take over HA's history entry.** A dashboard button or
  notification tap while the panel is open (`?entry_id&task_id`, `?tab=`,
  `?status=` ...) used to stack a second, state-less entry: Back from the
  linked task page needed two presses, and Back from a task opened after a
  tab link restored nothing. One entry now, and it always describes the view
  on screen.
- **`?tab=settings` / `open_settings` deep links are ignored for
  non-admin users** (the tab is admin-only).
- **Trend arrow and threshold bar:** counter targets that reset on
  completion compare the post-completion delta; the bar keeps sign and band
  for negative/decreasing triggers.
- **One settings cache for the whole page.** Panel, card and dialog bundles
  share a single cache, failed fetches are not cached, and every setting
  save invalidates it — a row-action style changed in Settings reaches the
  cards without a reload.
- **Vacation preview hides Skip** for tasks whose skip rule is off.
- **Settings thresholds:** bounded inputs (0–365 warning days, 1–90 %)
  with an out-of-range toast and snap-back instead of a silently rejected
  save; the Battery Notes hint links only the integration name (also behind
  the fullwidth colon of ja/zh); the trigger live hint formats figures in
  the profile number format.
- **KPI bar on phones (#150):** the ten counters wrap into a fixed 10-track
  grid on narrow screens (two rows of five) instead of a ragged flow; the
  outlined Skip counter stays outlined on purpose (it is the one "did not
  happen" figure in the row).

**Service strings and docs**

- **`complete.via_tag_scan` has names and descriptions in all 22
  languages** — it existed only in services.yaml, so the developer tools and
  the automation editor showed the raw key.
- **`list_tasks` description** matches the English wording (sensor
  entity_id, last completion, live reading) in the other 21 languages.
- **`complete.duration`** selector accepts up to a year, like the service
  schema (was capped at one day in the UI).
- **Every service field has a description** — `add_object` manufacturer /
  model / serial number / installation date / notes and `add_task` enabled /
  notes showed a bare label in the automation editor (wording shared with the
  setup flows, all 22 languages).
- New tripwires: services.yaml ↔ strings.json field parity (name AND
  description, both files) and number bounds vs. the schema constants;
  ARCHITECTURE.md counts refreshed.

## [2.74.0] - 2026-09-03

### ✨ Added

- **Overview deep links.** The panel's start page is now addressable:
  `/maintenance-supporter?tab=today` (also `dashboard`, `calendar`,
  `settings`) lands on that tab, `?status=overdue|due_soon|triggered|ok`
  and `?sort=<mode>` open the Dashboard task list pre-filtered / pre-sorted,
  `?view=<saved view name or id>` applies a saved view — so a dashboard
  button's `navigation_path` or a notification's `url` can open exactly the
  list you want, e.g. the Today list. `status`/`view` imply the Dashboard
  tab, an explicit `sort`/`status` wins over the saved view's own, unknown
  values are ignored, and the tab and sort are remembered like a tap on
  them. Consumed once and stripped from the address bar like the existing
  object/task links. (Discussion #160)

### 🐛 Fixed

- **Deep links now also work while the panel is already open.** An in-app
  navigation to the panel — a dashboard button's `navigation_path`, any HA
  `navigate` action — changes only the URL:
  HA neither remounts the panel nor hands it a new route for a query-only
  navigation, so every `?entry_id=…`/`?task_id=…` link was silently ignored
  unless the page was loaded fresh. The panel now listens for HA's
  `location-changed` and re-reads the parameters from the address bar.
  (Discussion #160)

## [2.73.0] - 2026-09-03

### 🐛 Fixed

- **Dates and times follow the HA profile format everywhere.** Every date,
  time and date+time input in the panel (task due/last-performed/ends/due
  time, object installation/warranty, backdated completion, history edit,
  reset date, history filters, quiet hours, vacation) used the browser's
  native picker, which renders in the *browser* locale — an English UI kept
  showing `09/02/2026` and `12:30 PM` whatever was picked under Profile →
  Date format / Time format. They now go through HA's own date/time
  selectors, so DD/MM/YYYY, YYYY-MM-DD and 12/24-hour follow the profile
  exactly like the rest of HA. Optional fields get a ✕ to clear; the
  optional "Completed at" starts as a *Set date & time* button seeded with
  the current minute. The battery fleet's predicted replacement date also
  went through a raw browser formatter and ignored the profile — fixed the
  same way, including on the standalone fleet card. Two more leaks fell out of
  the sweep: the chart crosshair tooltip showed the time in the browser's
  12/24-hour convention, and dialogs opened from an entity row on a
  strategy-generated dashboard (where no panel or card ever feeds the profile
  in) fell back to the language default. Date/time formatting now has a
  single authority (`styles.ts`), guarded by a tripwire test that fails the
  build on any native `<input type="date|time">` or direct `Intl` call outside
  it, and on any card/panel that renders dates without syncing the profile
  prefs. (#163)
- **Numbers follow the HA profile number format too.** Costs, budgets,
  averages, chart axes and tooltips, trigger progress labels, Weibull /
  seasonal figures and storage sizes were rendered with a fixed English
  decimal point (`12.50 €`) — or, in a few places, the browser locale —
  whatever Profile → Number format said, so they never matched the entity
  cards around them. They now honour `comma_decimal`, `decimal_comma`,
  `space_comma`, `none` and the language default exactly like HA's own
  formatter, and switch live without a reload. Fallout fixed on the way: the
  cost/duration chart hard-coded `€` instead of the configured currency
  symbol, and the standalone budget card never fed the profile in at all.
  The same tripwire now also refuses `toFixed`/`toPrecision`/`toLocaleString`
  outside the single formatting authority. (#163)
- **Section strategies work on any dashboard again.** Since 2.8.1 the four
  section strategies (`custom:maintenance-supporter-section` and the
  vacation / budget / groups status sections) were registered only by the
  full strategy bundle, which the boot-time shim loads lazily on the *first*
  Maintenance Supporter dashboard render. Dropped into a foreign dashboard —
  the documented use — on a freshly opened page, the section had no element
  to wait for, timed out silently and rendered empty until the Maintenance
  Supporter dashboard had been opened once in that browser session; the
  section picker didn't list them either. The shim now registers all four
  synchronously (delegating to the bundle on demand, like the dashboard
  strategy) and advertises them to the picker. Found while verifying the
  standalone budget card above on HA 2026.8.3; guarded by a registration
  test.

## [2.72.1] - 2026-09-02

### 🐛 Fixed

- **Wide split view: the docked detail is level with the list.** With
  group-by active the first group card kept its 12px top margin inside the
  grid, so it started 12px below the detail pane's top edge. The two cards
  now share one top line (ungrouped lists were already level).
- **Object page: no more horizontal scrolling.** The object page's task list
  has no object-name cell, yet it used the dashboard's seven-column grid —
  every cell sat one column too far left and the Complete/Skip pair landed
  in the fixed due column, poking past the row's right edge. As soon as the
  vertical scrollbar took its width the page grew a horizontal one. The list
  now has its own six-column grid (badges, name, chips, type, due, actions).

## [2.72.0] - 2026-09-02

### ✨ Added

- **`list_tasks` rows are actionable.** Every row now names its task sensor
  (`entity_id` — the registered id, so a renamed sensor still resolves) and
  can be handed straight to `complete` / `skip` / `reset`; no more
  reconstructing `sensor.<object>_<task>` from names. Rows also carry
  `trigger_type`, the configured limit `trigger_target` and — for delta-mode
  counters — `trigger_current_delta` (progress since the last service, what
  the panel bar shows). (#151 follow-up)
- **Deep links documented.** `?entry_id=` alone opens the object page,
  `&task_id=` the task, `&action=complete|quick_complete` the completion —
  now written up in [Examples](docs/EXAMPLES.md#deep-links--open-an-object-or-task-from-anywhere-160)
  together with where the ids come from. (#160)
- **Dreame station consumables.** The `dreame_vacuum` signature now also
  proposes *Replace Mop Pads*, *Refill Detergent*, *Replace Secondary
  Filter* and *Replace Silver-ion Module* for self-wash base stations
  (`mop_pad_left` / `detergent_left` / `secondary_filter_left` /
  `silver_ion_left`, all percent, all disabled-by-default sensors in that
  integration — enable the ones your model has). Catalog: 123 integrations
  / 235 signatures. (#150)

### 🔄 Changed

- **Phone rows are two lines, not three.** On narrow screens (and the
  "tight" tablet band) a task row now reads *task name … object name* on
  the first line and *status · chips · due · actions* on the second: the
  status pill drops its label and keeps only the icon (the label lives on
  as the tooltip / accessible name), the object name moves up beside the
  task name, and the compact Complete / Skip pair becomes two icon-only
  buttons — filled green Complete, outlined orange Skip, since with no
  word left the colour is the only cue. Rows are about a third shorter;
  bulk-select and the object page follow the same grid. (#150)
- **Complete / Skip look the same everywhere.** The labelled Skip button
  (wide task rows, the task page header, the quick-actions dialog) now
  wears the same outlined warning colour as the icon-only phone pair, and
  the task page header's Complete is the same filled green as in the rows
  and the dialog instead of the theme-blue it had. The classic "icons" row
  style stays uncoloured. (#150)
- **Banners wrap on phones.** The stale-bundle and row-style notices let
  their buttons wrap under the text instead of squeezing it into a
  one-word-per-line column.

### 🐛 Fixed

- **`trigger_unit` for runtime triggers.** `list_tasks` read the unit off
  the watched entity, so a runtime task on a switch reported `null`; runtime
  now reports `h` (it accumulates hours whatever the source is),
  state-change counts have no unit, threshold/counter keep the source
  entity's unit — the same rules the panel uses. (#151 follow-up)
- **Adopted baselines and imported runtime totals survive the first start.**
  A flat `trigger_baseline_value` / `trigger_accumulated_seconds` /
  `trigger_change_count` in a task's trigger config — written by *adopt with
  baseline* (#102, "the last service was at 20 000 km"), a backup import or
  the options flow — was parked in the store in a shape the triggers never
  read, so the first setup silently re-baselined to the current reading and
  restarted runtime at zero. The store now hands them over per entity.
- **Overlapping threshold limits are refused.** A threshold trigger's
  *above* and *below* limits are OR-combined, so *Trigger below 5* next to
  *Trigger above 0* made every reading a hit — the task stayed Triggered
  forever and *Auto-complete when the sensor recovers* never fired (this was
  the reporter's actual battery-fleet case in #156, not the missing flag
  v2.71.0 healed). The task editor now warns in the live preview and blocks
  the save, the options flow shows `overlapping_threshold`, and the WebSocket
  create/update, the JSON import and compound conditions reject
  `trigger_below > trigger_above`. Stored configs are left alone; the battery
  fleet logs a pointed warning at start that names the fix. (#156)
- **Options-flow errors are translated.** The options flow had no `error`
  block of its own, so validation errors (`invalid_threshold`,
  `min_exceeds_max`, …) surfaced as raw keys there; it now carries the same
  messages as the config flow in all 22 languages.
- **The panel scrolls again on HA 2026.8.** Home Assistant 2026.8 wraps
  every custom panel in a padded `display: block` element (safe-area
  insets); ours relied on `height: 100%` from a sized host, so the whole
  document scrolled instead of the panel’s content and every sticky surface
  — the bulk bar, the docked task detail — silently stopped sticking. The
  panel now opts out of that wrapper (`handle_safe_area`, only where the
  core offers it) and paints the insets itself; HA ≤ 2026.7 is unchanged.
- **Docked task detail: no inner scrollbar, never out of reach.** In the
  ≥ 1500 px master-detail view the detail pane used to be its own scroll
  area capped at the viewport, and clicking a task at the bottom of a long
  list opened the detail at the *top* of the page — far above where you
  were. The pane now grows with its content and docks scroll-aware: it
  hangs from the top edge, a detail taller than the window is pinned by its
  bottom edge while you scroll down and by its top edge on the way back up,
  and selecting a task parks the detail where you are looking. The pane also
  starts exactly level with the list. (#150 follow-up)
- **Group-by-object sections share one column grid.** Each object card laid
  out its own columns, so a section whose tasks were all *OK* indented
  differently from one with *Overdue* rows and the names zig-zagged down the
  page; every section now aligns to the same tracks in every layout.
  Section headers are keyboard-operable (Enter/Space) and stay collapsed
  across data refreshes. (#150 follow-up)
- **Saved-views save button sits on its row.** The 💾 icon-button next to
  the VIEWS select rendered at 48 px against 36 px selects and floated 6 px
  above them; it is now select-sized on old and new cores alike.

## [2.71.0] - 2026-09-01

### ✨ Added

- **Skip lock.** New per-task `allow_skip`: set it to *false* and the Skip
  action disappears from the panel rows, the Lovelace card and the quick
  actions — and the server refuses the `skip` service, the `task/skip` WS
  command and the voice *SkipTask* intent (`skip_disabled`, with response
  parity in all 22 languages), so automations cannot skip a locked task
  either. Travels with export/import. (#150)
- **Runtime session cap.** Runtime triggers accept
  `trigger_runtime_max_session_seconds` (1–86400): one continuous ON-run
  books at most the cap, so a sensor stuck ON — a lost connection, a
  restart while running — can no longer book a whole night as runtime.
  Booked seconds persist across restarts. (#149)
- **Group by object.** The dashboard’s GROUP BY gains *By object*:
  collapsible per-object sections instead of one flat list. (#150)
- **Master-detail split on wide panels.** On panels wider than ~1500 px the
  dashboard keeps the task list on the left and docks the full task detail
  (trigger chart, KPIs, history, actions) on the right — clicking a task
  previews it in place instead of switching pages. (#150 follow-up)
- **Trend arrows on phone-width rows.** Where the mini-sparkline would be
  squeezed to noise, the trigger label now shows a colour-coded trend arrow
  instead — heading toward the threshold ↗, holding →, easing away ↘ —
  and the due column is fixed-width so every row’s progress bar reads the
  same scale. (#150 follow-up)
- **One service call, many tasks.** `complete`, `skip` and `reset_task`
  accept a list of task sensors (or a comma-separated string). Multi-target
  calls are best-effort: refused tasks are named in a summary error while
  the others still go through; per-completion values (meter reading, cost,
  duration, tag scan) remain single-target. (#158)
- **Richer `list_tasks` + structured battery rows.** Every `list_tasks` row
  now carries `last_performed`, `days_since_last_completed`,
  `trigger_current_value` and `trigger_unit`; the *Batteries to replace*
  sensor adds a `batteries_due_detailed` attribute
  (name/type/quantity/level/rechargeable) — enough to build dashboards and
  voice answers without scraping display strings. (#151)
- **Tappable persistent notifications.** Persistent notifications now end
  with an *Open task* link (localized, all 22 languages) that jumps straight
  to the task in the panel. Mobile pushes already carried the deep link via
  `clickAction`. (#159)

### 🐛 Fixed

- **Battery fleet: recovery flag healed at start.** Fleet tasks set up
  before `auto_complete_on_recovery` joined the canonical trigger never
  auto-completed when the last low battery recovered. On start the fleet
  now adds the missing flag — and only the flag: a deliberately edited
  threshold stays untouched. (#156)
- **Orphaned part-stock sensors swept.** Registry entries left behind by
  removed fleet type parts are cleaned up at fleet start. (#148 follow-up)
- **Narrow rows align.** All task rows now share the same column tracks
  (CSS subgrid), badges stack vertically, and the progress bar and
  sparkline clamp to their own cell — the ragged narrow layout is gone.
  The Skip button is outlined so Complete reads as the primary action.
  (#150 follow-up)

### 📚 Documentation

- Every screenshot and GIF re-shot from a freshly seeded demo instance,
  including a new master-detail split capture; a permanent 1920 px
  visual-regression surface now guards the wide layout.

### 🔧 Internal

- Dev-dependency bumps: esbuild, Playwright 1.62.1 (#152–#155).

## [2.70.0] - 2026-08-31

### ✨ Added

- **Battery Notes at a glance.** *Settings → General* shows a summary of the
  Battery Notes install right under the battery-low threshold: how many
  batteries it tracks, which threshold decides (the household floor or
  Battery Notes' own), and up to five devices with their own per-device
  thresholds — each linking straight to that device, plus a link to the
  integration itself. No more guessing which threshold wins. (#146)

### 🐛 Fixed

- **Battery fleet: late-typed batteries get their spare part.** A battery
  whose type only becomes known *after* the fleet was set up — a Battery
  Notes note added later, or a lock that only exposes a typed low-battery
  binary (a Matter Level Lock+ with a CR2) — never got its type part; a
  stale "UNKNOWN battery" part lingered instead. The fleet now re-reconciles
  its type parts on every Home Assistant start, and an untouched leftover
  "UNKNOWN battery" part is cleaned up automatically (one with recorded
  stock or product data stays). (#148)
- **Narrow rows keep device names readable.** At phone widths the name
  column could be squeezed into mid-word clips ("Espresso Machi…"); it now
  wraps at word boundaries with a guaranteed minimum width, and the due
  column only claims the width it actually needs.
- **Chips stay in their lane.** In the wide task grid a long label/assignee
  chip row used to paint over the neighbouring type column (visible in the
  old duty-rotation GIF); chips now clip inside their own track — and at
  narrow widths they wrap fully instead of being cut.

### 📚 Documentation

- Every screenshot, GIF and visual baseline re-shot from a freshly seeded
  demo instance (GIFs now recorded at ≥1120 px wide), including new
  object-history and multi-limit-threshold captures.
- CONFIGURATION.md clarifies that multiple limits in one threshold trigger
  combine with OR — one battery below its floor is enough. (#147)

## [2.69.0] - 2026-08-30

### ✨ Added

- **Task-row actions are buttons now.** *Complete* and *Skip* in the panel's
  task rows (dashboard, object task table, Today tab), on the Lovelace card
  and in the quick-actions dialog are Home Assistant's own buttons — a green
  *Complete* and a plain *Skip*, the same pair the task detail already used
  — instead of two bare icons. On phones (and on tablets in portrait with
  the sidebar docked) the pair collapses to an icon-only button plus icon
  button so rows keep their height. The look is a setting under
  *Settings → General → Task row actions* (*buttons — icons only on phones*
  is the default, *buttons with text* everywhere, or the classic *icons*);
  the card has its own `action_style` option and otherwise follows the
  household setting. **Existing installs see a one-time banner** in the
  panel with *Keep buttons* / *Back to icons*, so nobody has to hunt for the
  switch. (#145)
- **Household default thresholds.** *Settings → General* gained two floors:
  the *consumable low threshold* (default 10 %) that *Suggested setups*
  pre-wires for percent-remaining consumables, and the *battery low
  threshold* (default 20 %) the battery fleet uses for batteries without
  their own Battery Notes threshold. Change them once instead of editing
  every task; existing tasks keep their values. (#146)

### 🐛 Fixed

- **Tablet portrait overflow.** With Home Assistant's sidebar docked, an
  iPad in portrait leaves the panel ~768 px inside a 1024 px viewport — not
  "narrow", yet too tight for the wide task-row grid, whose last column
  overflowed. The panel now measures its own width and switches to the
  narrow row layout below 880 px. (#145)
- **Trigger values are validated on save.** Thresholds, counter target and
  baseline must be finite numbers, *for minutes* a whole number 0–1440,
  *target changes* 1–10000, runtime hours > 0; numeric strings are
  accepted and stored as numbers. Before, a bad value (`"abc"`, a negative
  count) was stored and only failed silently at trigger setup, leaving the
  task without a working trigger. (security review follow-up)

## [2.68.0] - 2026-08-29

### ✨ Added

- **One task per cartridge for colour printers.** *Suggested setups* used to
  bundle every ink/toner sensor of a printer into a single *Replace Ink or
  Toner* task, so three colours under the floor collapsed into one duty and
  completing it for one cartridge cleared the others. The IPP marker duty
  and Brother's toner and drum duties now come as one task per entity —
  *Replace Toner — Cyan*, *— Magenta*, … named after the cartridge sensor,
  each completed on its own. A mono printer keeps the single task, and
  adopting one colour leaves the others proposable. (#145)
- **Global warning-days default may be 0.** *Settings → General → Default
  warning days* (and the integration options) accept `0` now, like the
  per-task field always did: new tasks then have no warning window and turn
  *due soon* on the due date itself. (#145)
- **State-change trigger charts show the trigger's view.** For a switch or
  problem sensor watched by a state-change trigger the task chart no longer
  draws the raw on/off history with the change target on the same axis — a
  valve that is on all week with sub-hold-time blips read as a flat 1 while
  the header said 0/1. Latch triggers plot "alert state held" (0/1, no
  target line), counting triggers plot the stepped change count since the
  last service, both honouring the hold filter. (#141)

### 🐛 Fixed

A six-perspective bug audit (v2.67 features, HA-API version probes,
completion choke point, frontend, persistence/lifecycle,
notifications/fleet/predictor) — the notable ones:

- **Live updates froze after a task edit.** Panel/card subscriptions and the
  summary sensors stayed bound to the coordinator a config-entry reload had
  replaced — every task edit reloads — so *other* clients stopped updating
  for that object until a page reload. Subscriptions now follow the reload.
- **"Notify once" statuses stayed silent after a completion.** The
  once-sentinel was never cleared, so a re-triggered status was not
  announced again until restart; completing, skipping or resetting a task
  now clears its notification state.
- **Shopping-list sync survives a hub reload** (it was created once per boot
  and torn down with the hub entry) and no longer duplicates rows when the
  provider rewrites summaries or a re-list fails mid-pass.
- **Completion rules apply on every surface.** *Earliest completion*
  windows and inactive tasks (archived, disabled, paused object) were only
  enforced by the panel; the service, dashboard button, NFC tap, to-do tick
  and notification button now refuse them too (past-dated backfills stay
  allowed). A failed save releases the double-tap guard; a pure backfill no
  longer restocks parts for the *current* cycle; `completed_by` is recorded
  from the acting user on the to-do tick, dashboard button, notification
  action and voice.
- **Notifications.** Bundling honours per-status enable and snooze; lead
  reminders get a noon retry so a quiet window ending after 08:00 no longer
  silences them for good.
- **Battery fleet.** The low-count sensor has 5 % hysteresis (a cell
  hovering at its threshold auto-completed the fleet task on every dip);
  low-only Battery Notes devices resolve their *replaced* button.
- **Sensor prediction.** Cycle boundaries need a jump that dwarfs the hourly
  noise and holds for a settle window — noisy windows without a service no
  longer fragment into pseudo-cycles.
- **Persistence.** Object `archived_at` and battery-fleet identity survive
  JSON export/import; compound-trigger runtime keys follow entity renames;
  stores sanitise malformed shapes on load; deleting a task unlinks it from
  documents; removing an HA user reconciles orphaned assignments at once.
- **Panel.** The object picker no longer leaks from *Create* into *Edit*;
  card and quick-actions completions carry the tag-scan gate, restock and
  checklist prefill; pushed updates refresh the KPIs and the open task's
  history; the QR fallback handles required completion details; rejected
  settings selects revert.
- **Compatibility.** `helpers/device_link` no longer calls a helper API that
  only exists from HA 2025.8 on the declared minimum 2025.7 (#144 class);
  repairs skip HA 2026.9 sub-devices before reading manufacturer/model.

## [2.67.0] - 2026-08-29

### ✨ Added

- **Shopping-list sync.** Pick one of your Home Assistant to-do lists (any
  `todo.*` entity — the built-in Shopping list, a Local To-do, Bring!, …)
  under Settings → General and the automatic *"Buy …"* reminders for low
  parts mirror into it. Check an item off while you're at the store and the
  reminder completes itself, restocking the part by its configured quantity;
  restock through the panel instead and the row disappears. The sync only
  ever touches its own rows (it remembers them by uid), follows entity
  renames, and needs no restart when the setting changes. This is the
  built-in version of the automation the examples used to ask you to write.
- **Proof of presence — "Only complete by scanning the tag".** A per-task
  toggle next to the NFC tag field turns the linked tag (or the printed QR
  code) into the only way to mark the task done: panel, dashboard card,
  to-do list, voice and notification buttons are refused with a clear
  message, the complete dialog announces the restriction up front, automatic
  trigger-recovery completions stay exempt, and automations reacting to a
  physical presence signal can assert it via the new `via_tag_scan` field on
  the `complete` service.
- **Markdown notes.** Task and object notes render as Markdown — bold,
  lists, links — on the task detail, the object detail and the quick-actions
  dialog (through Home Assistant's own sanitised renderer). The task notes
  field is now a real multiline editor, both note editors hint at the syntax,
  and printables deliberately stay plain text.
- **Voice knows phases and priority.** Assist answers carry a task's cycle
  phase and priority: task lists sort high-priority work first, completing
  names the phase that was performed, and the instructions intent follows
  the cycle cursor (checklist and parts of the phase currently due). New
  response strings in all 22 languages.

### 🐛 Fixed

- Includes the v2.66.2 hotfix (#144): v2.66.1 failed to set up every config
  entry on Home Assistant 2026.8.

### 🔧 Internal

- CI runs the test suite on **two Home Assistant cores** — the newest
  release including betas, and the current stable — so a change that only
  breaks the core most people actually run can no longer slip through.
- Documentation refreshed for the new features: five new screenshots, two
  new animated clips, and the full screenshot set re-shot on the extended
  demo seed.

## [2.66.2] - 2026-08-29

### 🐛 Fixed

- **v2.66.1 failed to set up on Home Assistant 2026.8 (#144).** Every config
  entry died in `async_setup_entry` with `TypeError: DeviceRegistry.async_get()
  got an unexpected keyword argument 'include_composite_devices'` and all task
  entities went unavailable. The 2026.9-readiness release keyed its
  "new registry" branch on `async_get_device_by_identifier`, which 2026.8
  already ships — while the `include_composite_devices` lookup it then uses
  only exists from 2026.9. The probe now checks for the lookup itself, and
  the resolver carries regression tests shaped like each core generation
  (2026.7, 2026.8 as shipped, 2026.9). Verified on 2026.8.3 and 2026.9.0b0.
  Thanks to @liblit for the immediate, precise report.
- **CI now tests two Home Assistant cores**: the newest core including betas
  (as before) **and** the current stable release — 2026.8 was the one core
  no test ran on.

## [2.66.1] - 2026-08-28

### 🐛 Fixed

- **Home Assistant 2026.9 readiness, second wave.** The 2026.9 betas turn
  several device-registry deprecations into hard errors; this release
  migrates the remaining call sites so the integration runs cleanly on both
  current cores and the upcoming release: composite-device links resolve via
  the new `include_composite_devices` lookup (the previous probe is
  deprecated there), device iteration in the link-repair flow follows the
  reworked registry typing, and Home Assistant no longer logs any
  "please create a bug report" deprecation notices against this integration
  on 2026.9. No functional changes on 2026.7/2026.8.

## [2.66.0] - 2026-08-28

### ✨ Added

- **Cycle-aware sensor predictions that learn from prior service cycles.**
  Consumption/accumulation sensors are sawtooths: the value drifts toward the
  trigger threshold and jumps back on a refill or service. The degradation
  analysis used to fit one line across those jumps, so a freshly refilled ink
  tank reported a *rising* trend and the chart projected the level climbing
  forever. The analysis now splits the series into service cycles at those
  jumps (the trigger's bound tells it which direction means "serviced"),
  regresses the **current** cycle on its own, and **learns the typical rate
  from up to 180 days of prior cycles** — median-based, blended in while the
  current cycle is still thin, so right after a refill the forecast is
  carried by the learned rate instead of going silent. Consistent prior
  cycles raise the prediction confidence, the prediction panel shows how many
  cycles it learned from, and the chart never draws a projection pointing
  *away* from the configured threshold.
- **Per-phase "Require on completion" editor** (#139 follow-up). Each cycle
  phase in the task dialog now carries an *"Override 'Require on completion'
  for this phase"* toggle with the same checkbox row as the task level. Off =
  the phase inherits the task's list; on with nothing checked is the
  meaningful empty override — *this phase demands nothing*, even when the
  task level requires a cost.
- **"Add past completion" in the history tab** (#142). Backdated completions
  have existed since v2.59.0 (the complete dialog's *Completed at* field
  records past work as a pure backfill), but people building up history for a
  new install looked for them in the history tab — which now carries a button
  that opens exactly that dialog. Every completion rule (required details,
  spare-part consumption, cycle phases) applies to backfilled entries too.
- **Dates follow the server's country** (#140). With the profile date format
  left on "Use language default", dates now regionalize by the Home Assistant
  *Country* setting: an English UI on an Australian instance renders
  DD/MM/YYYY instead of the hard-coded US ordering (`de`+AT, `en`+GB/NZ/CA
  etc. work the same way). An explicit profile format (DD/MM/YYYY, MM/DD/YYYY,
  YYYY-MM-DD, System) always wins — this only improves the default.

### 🐛 Fixed

- **Clicking the cycle strip did nothing for admins** (#139 follow-up). The
  click-to-repoint handler was gated on an inverted permission flag, so
  exactly the users who would re-point the cycle got a silent no-op with a
  pointing-hand cursor. Clicking another step now moves the cycle immediately
  (the server enforces permissions as before).
- **Home Assistant 2026.9 compatibility (first wave).** The upcoming HA
  release introduces sub-devices; device-registry lookups can now hand back
  child entries. All registry-touching helpers accept both shapes, so the
  integration keeps working on the 2026.9 betas (full readiness for the
  reworked registry APIs follows in the next release).

## [2.65.0] - 2026-08-26

### ✨ Added

- **Task cycle phases** (#139). One task, one cadence, **different work each
  time**: define up to 10 named phases and arrange them in a cycle of up to
  12 steps (repeats welcome) — the robot-mower blade protocol *flip, flip,
  replace* on one 30-day rhythm, or "every 4th service is the big one".
  Every completion performs the step currently due and advances the cycle,
  wrapping around. A phase can override the task's **checklist**, **consumed
  spare parts** and **required completion fields** for its step (set =
  override, unset = the task-level value applies), so the *replace* step can
  demand the new blades and a cost entry while *flip* stays lightweight.
  Every surface names the due step: the task detail shows the full cycle
  strip with each phase's last completion (operators can re-point it after a
  mis-click or when adopting a machine mid-cycle), the complete dialog, the
  dashboard card, calendar events, notifications and the task sensor
  (`current_phase`/`phase_index`/`phase_count` attributes) all carry the
  current phase, and history entries record which phase they completed.
  Skips and resets keep the cycle position — the same work stays due, only
  the clock restarts; backfilled completions never advance it. Phases are
  edited in the panel task dialog; the Integration Options flow carries a
  minimal editor too (one line per cycle step, `Name: item; item` for a
  phase checklist). JSON backups round-trip the definitions, the sequence
  AND the live cycle position, so a restore resumes mid-cycle. New
  WebSocket command `task/set_phase` (91 commands total).

### 🐛 Fixed

- **Binary/problem-sensor trigger charts drew a flat line** (#141). Entities
  without long-term statistics (binary sensors never have them) fell back to
  the sparse per-completion snapshots, so a `problem` sensor's chart showed
  a constant `1`. The detail chart now falls back to **recorder state
  history**: on/off plots as a real 0/1 step line (numeric no-statistics
  entities get their raw history, too), extended to "now", with a footnote
  naming the shorter history window (typically ~10 days).

## [2.64.0] - 2026-08-25

### ✨ Added

- **Object lifecycle history & printable service record** (#138). Every
  object's detail page gains a **"History (all tasks)"** section that merges
  the completion/skip/reset entries of *all* its tasks into one
  chronological log — "everything that has ever been done to my car",
  independent of task boundaries. Task names link straight to the task;
  filter by task and by an inclusive date range; a totals footer sums the
  completed costs. One click prints a **service record** ("vehicle service
  booklet"): object master data, every completed maintenance with date,
  cost, duration and notes, and a cost total — print or save as PDF, ready
  to hand over at resale or keep for warranty/insurance. User ids are
  resolved to display names on the sheet, and both the section and the
  record call out the 500-entries-per-task retention cap when it applies,
  so "complete" is never silently overstated. Works in light and dark
  themes; the printed sheet always carries its own light colour scheme
  (Companion WebView safe).

### 🐛 Fixed

A dedicated bug audit swept the codebase from four angles (scheduling,
trigger engine, persistence, frontend); every fix below shipped with a
regression test.

- **A one-shot postpone shifted planned-anchor schedules forever.** The
  anchor update on complete/skip used the postponed date instead of the
  planned grid date; reset also forgot to clear the postpone override.
- **One malformed schedule value took a whole object's sensors down.** An
  imported task carrying e.g. `every: "30"` (string) raised on every
  refresh. The schedule read path now coerces integral strings/floats and
  degrades garbage to "no value" instead of crashing.
- **Idle devices accumulated runtime forever.** A restored runtime anchor
  survived every path where the entity's first real state after startup was
  OFF; the periodic persist then counted wall-clock time as runtime.
- **Threshold "for X minutes" timers committed blind.** A sensor that
  crossed its threshold and then went unavailable kept the window latched
  and triggered on a value nobody had observed; the timer now re-checks the
  live value and discards a stale window.
- **Unavailable sensor blips no longer flip latched triggers.** The refresh
  sweep asserted "not triggered" during dropouts, firing state automations
  twice per blip; without a reading it now leaves the verdict alone.
- **Trigger edits in the options flow kept stale counters.** Changing a
  trigger's type/entities/baseline there never cleared the persisted
  runtime state (the WS path did).
- **An automatic trigger-recovery completion swallowed the real manual
  completion** that followed within the double-tap window; double-submitted
  backdated completions also wrote duplicate history entries.
- **History edits accepted future timestamps**, pushing next-due dates into
  the future; they are now rejected like backdated completions always were.
- **The degradation projection was invisible since the chart redesign.**
  The dashed 30-day trend line started on the chart's right edge and was
  clamped to zero width; the time axis now extends to the projection's end
  so the forecast visibly runs into the threshold zone.
- **Budget KPI tiles matched the other chips in name only.** Their amounts
  rendered at 15px next to the 24px KPI values; they now share the exact
  chip typography, with the "/ max" ratio on its own small line.
- Plus a set of smaller hardenings: multi-entity "all" trigger aggregation
  no longer quantifies over a subset; per-entity trigger state is replaced
  wholesale on persist (stale keys could survive forever); a rotation pool
  edited down to one member now corrects a removed assignee; JSON import
  reconciles buy tasks after restoring part stocks; the Lovelace card's
  "Add task" button produced an unsavable dialog; the quick-actions
  Complete bypassed required completion fields and reading values; budget
  values could never be cleared from the budget card; counter sparklines
  subtracted a baseline for non-delta counters; the reset-date prefill used
  UTC instead of the local calendar day.

## [2.63.1] - 2026-08-21

### 🐛 Fixed

Four fixes surfaced by an intensive internal DRY/drift audit:

- **Missed cycles painted green.** The calendar's past-review mode had no
  mapping for `missed` history entries, so a maintenance cycle that was NOT
  done in time showed with the green "ok" pill. It now shows as overdue,
  and the history filter chips cover the repair-flow entry types too.
- **Weblink documents on the Lovelace card** opened without the
  `http(s)`-only guard the other four openers use — the last unguarded
  `window.open` sink, now closed.
- **Runtime-trigger restart hazard.** A persisted naive `on_since`
  timestamp crashed the elapsed-time math after a restart; all three
  event triggers now share one UTC-coercing timestamp parser.
- **Options-flow task cap.** Adding tasks through the options flow
  bypassed the per-object task limit the WebSocket API enforces.
- Also: the QR SVG download used a pattern that silently fails in the
  Companion app's WebView — routed through the shared download helper.

### 🧰 Internal

- DRY consolidation across battery-fleet helpers, trigger timers, locale
  boot and document display names, plus six new drift tripwires — among
  them schema/field-map parity for the task API (the voluptuous schemas
  were never exercised by tests) and a single root for the 22-language
  lists (a language added on one side can no longer ship half-translated).
- Every docs GIF re-recorded (they predated the last three releases) and
  the adopt-dialog screenshot now shows the #136 flicker filter.

## [2.63.0] - 2026-08-21

### ✨ Added

- **Hold filter for state-change triggers** (#136, thanks @lurisin). A
  state-change trigger gains an optional *for (minutes)*: a transition only
  counts once the new state has HELD that long. Flappy problem sensors stop
  firing on second-long night-time flickers, and a flicker never counts as
  an appliance cycle. 0 (the default) counts immediately, so sensors that
  pulse only briefly keep working. The hold window survives restarts, and an
  unavailability blip restarts it. Configurable per task in the dialog and
  both config/options flows, and offered right in the problem-sensor adopt
  dialog so a flicker filter can be set at adoption time.

### 🔒 Security

- Battery-fleet manual include/exclude lists are capped at 2000 entries
  (both are write-gated, but nothing bounded their growth — config-entry
  bloat hygiene).
- Weblink documents are opened through the same `http(s)`-only guard the
  document list already applied, closing a defense-in-depth gap on two
  `window.open` call sites (the add-link path already rejects other schemes
  server-side; this covers any link stored before that check).
- Two review follow-ups recorded on the roadmap: admin-gating the
  `on_complete_action` service-call configuration, and value-level
  validation of numeric `trigger_config` fields.

## [2.62.0] - 2026-08-21

### ✨ Added

- **Battery Fleet card** (#135). `custom:maintenance-battery-fleet-card`
  puts the full fleet view on any dashboard — low now, due soon, the
  shopping line, and the complete roster with sparklines, exclude/add
  controls and the new toggle below. Optional `title`; listed in the
  Lovelace card picker.
- **Track self-charging batteries** (#135, thanks @lurisin). A roster
  toggle (and the `battery_fleet/set_track_self_charging` WebSocket
  command, 90 commands total) keeps phones, vacuums, smart rings and
  other self-recharging devices in the fleet as rechargeables: a low one
  asks for a charge — never for new cells — and the due-line attributes
  say *"— recharge"*. Off by default; excluding a device still wins.

### 🐛 Fixed

- **Manually adding a noted battery did nothing** (#135). The v2.61.0
  include bypassed the self-charging filter only for plain sensors — for
  a device with a Battery Notes note (the reporter's smart ring) the add
  was silently ignored. The include now acts device-wide: whichever of a
  device's battery entities you pick, the richest source (the note) wins
  the roster row, and an explicitly added battery stays visible even
  while it reads unavailable.
- **Raw labels after an update** ("BATTERY_FLEET_ADD"). A cached app
  shell could still load an old bundle next to the fresh panel, and its
  older translation table shadowed every new key. Bundles now merge
  their English tables instead of first-wins, and runtime locale fetches
  are version-busted like the module URLs.
- **Battery roster alignment.** The roster's right side never lined up
  across rows — every optional element (sparkline, percentage, forecast
  date) shifted its own row. Rows now share fixed columns (the task
  table's subgrid pattern), and on phones they wrap to two lines instead
  of overflowing — chips no longer overlap wrapped device names.

### 🧰 Internal

- Every docs screenshot regenerated (the imagery had drifted behind the
  last three releases); visual-regression baselines re-tied and a
  geometric roster-alignment check added to the e2e toolbox.

## [2.61.0] - 2026-08-20

### ✨ Added

- **Add a battery by hand** (#135, thanks @lurisin). The Battery Fleet's
  *All tracked batteries* roster gains a picker that adds any sensor the
  automatic discovery missed — no `device_class`, unusual naming, or a
  device the self-charging filter skipped. The manual add bypasses the
  heuristics but never the duplicate protection, and hiding a
  manually-added battery simply lifts the add again (the actions never
  stack). Also available as the `battery_fleet/set_included` WebSocket
  command (89 commands total).
- **Dashboard-ready battery due lines** (#135). The fleet's low-count
  sensor exposes `batteries_due` and `batteries_due_soon` attributes:
  one readable line per device — *"Front door lock — replace (CR2)"*
  for primaries, *"Robot dock — recharge"* for rechargeables — capped
  at 30 lines each, so a markdown card or automation can show what to
  do without templating over the roster payload.

### 🧰 Internal

- Three new journey suites walk the recent features end-to-end:
  backdated completions (invoice backfill vs. "did it three days ago"),
  the `=`/`≠` trigger operators living with real stage/mode sensors plus
  the trigger∧interval combinator, and priority-routed notifications.
- Mutation testing over the pure-logic helpers (in-house AST runner,
  periodic — see `docs/design/mutation-testing.md`): the pilot found and
  pinned two dozen boundary-case test gaps (`value == limit` on every
  trigger type, loop order with unreadable entities, status-ladder
  edges); four helper modules now score 100%.

## [2.60.0] - 2026-08-20

### ✨ Added

- **Route on priority** (Discussion #134, thanks @tracymckibben). The
  priority field was effectively write-only — now it works for you in
  three places: every task sensor exposes a `priority` attribute (tasks
  without an explicit value read `normal`), so automations can filter on
  `state_attr(..., 'priority') == 'high'`; the panel filter bar gains a
  **priority dropdown** that is captured in saved views; and since the
  notification view-scope honours a view's priority dimension, *"push me
  only about high-priority tasks"* is now two clicks — save a *High
  priority* view, pick it under Settings → Notifications → *"Notify only
  for view"*. No new setting needed.
- **`filter_priority` on the Lovelace card** — limit a card to `low` /
  `normal` / `high` (OR semantics like `filter_labels`, with checkboxes in
  the card editor), and the card's `view_id` scoping applies the view's
  priority too.
- **CSV export/import carries `priority` and `labels`.** A CSV migration
  used to silently drop both; labels ride one cell (one label per line),
  like the checklist.

### 🐛 Fixed

- **Calendar entity and the notification test button now speak all 22
  languages.** Two internal string tables had stalled at 14 languages —
  Czech, Danish, Finnish, Hindi, Japanese, Norwegian, Polish and Swedish
  users got English calendar event details and test-notification results
  while the rest of the UI was translated.

### 🧰 Internal

- Hand-maintained field/language lists are now guarded by source-derived
  parity contracts: every exported task field must round-trip or carry a
  documented exemption (the first run immediately caught six never-probed
  fields), the export probe's trigger config is generated from the WS
  allowlist, every JSON field is a CSV column or a documented exclusion,
  the in-python language tables are pinned to the locale language set, the
  entity-attribute surface is pinned to the editable-field map, and the
  editable history-entry fields are checked against both frontend edit
  surfaces.

## [2.59.0] - 2026-08-18

### ✨ Added

- **Backdate a completion** (Discussion #133, thanks @MarcoK89). The
  completion dialog gains an optional **Completed at** field (empty =
  now), and the same `completed_at` parameter exists on the
  `task/complete` WebSocket command and the
  `maintenance_supporter.complete` service — so recording work that was
  done earlier no longer needs a second edit step. If the chosen moment
  is still the task's latest completion, the cycle advances anchored on
  it (`last_performed`, next due date, adaptive learning with the real
  elapsed interval). If it is older, it is a pure backfill: the history
  entry with cost and parts is recorded, but the live cycle, an armed
  trigger, a postponed due date and the chore rotation stay untouched —
  and the task's `on_complete_action` is skipped, so backfilling old
  records can't reset a device counter today. Future dates are
  rejected; a deliberate backfill bypasses the double-tap guard and,
  for past days, the earliest-completion window.
- **`completed_at` + `backfill` in the completion event.** The
  `maintenance_supporter_task_completed` payload now carries the
  history entry's own timestamp — for a backdated completion that is
  the chosen past moment, not the moment the event fired — plus a
  `backfill` flag, so period-bucketing automations (yearly cost
  counters) attribute entries to the right year.
- **Threshold operators `=` and `≠`.** Threshold triggers can now fire
  while a sensor value *equals* — or *deviates from* — a discrete
  level (filter stages, error codes), in addition to above/below.
  Available in the task dialog, both config flows and compound
  conditions, with strings in all 22 languages.
- **Trigger ∧ interval combinator.** A trigger task with a safety
  interval can now demand **both**: with the new "Trigger and interval
  (both required)" option the task only becomes due once the trigger
  fired *and* the interval elapsed — the interval acts as a minimum
  age ("when the sensor says so, but never more often than every
  3 months"). Default stays "whichever first".

### 🐛 Fixed

- **Calendar card events are clickable on any dashboard.** Clicking an
  event opens the task quick-actions dialog (future events) or the
  history-edit dialog (past-days mode) directly — previously the click
  only worked where the dashboard-strategy bundle happened to be
  loaded, and silently did nothing on a plain dashboard.
- **Calendar card editor is localized.** The card's visual editor
  (window options, filter toggles, hints) rendered hard-coded English;
  it now follows the profile language in all 22 languages.
- A latched trigger now repaints the task entity's attributes even when
  the status does not change (visible with the new "all" combinator,
  where an armed trigger can be waiting on the interval leg).
- History-edit reconciliation now counts *missed* entries as cycle
  anchors, matching how skipping-as-missed actually moves the cycle.

## [2.58.0] - 2026-08-16

### ✨ Added

- **Settings export** — a second export for the global scope. The objects
  export deliberately carries only objects; the new "Export settings
  (JSON)" button in Settings (WS `settings/export`, 88 commands) exports
  groups, saved views, the complete vacation configuration, and every
  portable global setting. Instance-bound keys (panel-access user ids,
  the adopted-task stash) stay out. Re-import through the regular
  import, which recognizes the `global_settings` section — alone or
  alongside an objects payload — and applies it through the same
  validation as the settings UI.
- **Checklist ticks survive backups.** In-cycle checklist progress is
  now part of the JSON/YAML export and restores into the fresh
  instance's store on import.
- **Setup wizard parity.** The add-task steps of the initial setup
  wizard gained what only the options flow had: the reading-unit field,
  the interval anchor (completion vs. planned), and a backdated "last
  performed" on calendar schedules. Both flows now share one
  implementation and cannot drift again.

### 🐛 Fixed

- **Trigger state after restart** (#131, thanks @lurisin). Trigger setup
  races HA's state restoration: a problem sensor that restored after our
  setup kept a stale latch — still alerting but the task read OK, or
  recovered while HA was down but the task stayed triggered. The
  persisted latch is now reconciled when the entity appears, and an
  entity that is present but still `unavailable` at setup no longer
  counts as "recovered" (it used to quietly clear a legitimate latch) —
  the check waits for the first real state. Runtime triggers similarly
  no longer treat `unavailable` at setup as OFF, so a running device
  whose sensor connects late keeps its runtime anchor.
- **Options flow dropped the reading unit** on newly added tasks
  (collected in the form, lost on save).
- **CSV round-trip lost object notes and documentation URL** — the
  import read both columns from day one, the export never wrote them.
- **Duplicating an archived task produced an archived copy**; fresh
  copies also no longer inherit a pending postpone.
- **Re-adopting a problem sensor lost pooled part links** (#111 links
  survived on every other path).
- **Panel actions now surface the server's error message** instead of a
  generic "Action failed", every action shows its loading state, and
  snooze refreshes the view immediately.
- Smaller fixes: empty object names fall back to the entry title
  everywhere, storage access survives Safari private mode, the
  saved-views dialog fits 320-px phones, duplicate card-picker entries
  after a double bundle-load, and the settings ZIP export routes through
  the Companion-safe download path.

### 🔧 Internal

- Codebase-wide DRY consolidation (shared persistence chokepoints,
  merged-task reads, entity-id and object-name single sources, shared
  signed-URL/notification/part-link helpers) with 16 source tripwires
  and full-field export/import round-trip tests pinning it all.

## [2.57.0] - 2026-08-13

### ✨ Added

- **All-parts overview** (#130, thanks @MarcoK89). The All-objects view
  gained a sibling **All parts** view: every part across the whole
  instance in one table — owning object, live stock with low indicator,
  reorder threshold, unit price, storage location, and every consuming
  task including pooled #111 links (dashed chips) — with CSV export.
  Backed by the new read-only `parts/overview` WS command (87 commands).
- **Part consumption on history edits** (#130). The history-entry edit
  dialog now exposes the same parts inputs as the live completion dialog:
  correcting a quantity, adding parts to a backfilled entry, or clearing
  the selection reconciles the stock by the per-part difference — so the
  shelf follows the corrected history instead of silently drifting.
  Pooled parts resolve to their owning object; parts recorded on the
  entry whose catalog entry has since vanished stay visible and can be
  zeroed out. **Every completion surface now records its consumption**:
  completions without an explicit selection (service call, task button,
  QR quick-complete, to-do check-off, voice, auto-recovery) record the
  `consumes_parts` links they automatically consumed — with the pool
  owner and its catalog name — so their entries are correctable through
  the history editor exactly like dialog completions.

### 🐛 Fixed

- **Backups round-trip completely again.** `required_completion_fields`
  (v2.44) was restored by the import but never written by the export —
  a backup silently dropped which details a task demands before
  completion. And imported history entries now remap their `used_parts`
  to the part ids the import generates, so restored entries stay
  correctable through the history editor.

### 🔧 Internal

- Deprecation shim for HA 2027.8: the via-device sync prefers
  `async_get_device_by_identifier` where the core provides it (flagged
  by the hass-breakage-radar scan).
- All 33 documentation screenshots and 11 GIFs re-captured against the
  current UI; the trigger-dialog shots had silently drifted to the wrong
  dialog region and now showcase the entity/state pickers.

## [2.56.0] - 2026-08-11

### ✨ Added

- **Responsible user in actions** (#128, thanks @Neflhiem). The `complete`
  action takes an optional `completed_by` and `update_task` gained
  `responsible_user` / `clear_responsible_user` — all referencing a
  **person entity** through a validated picker (no free-text user names),
  resolved to the linked Home Assistant user. When `completed_by` is
  omitted, the user triggering the call is recorded automatically, so a
  dashboard button attributes itself. Manual assignment plays nicely with
  assignee pools: rotation simply continues from the assigned person.

### ✨ Changed

- **Dialog ⇄ config-flow parity round.** The task dialog and the
  integration's config flow are two UIs over the same task — three gaps
  between them are now closed:
  - **Adaptive scheduling moved into the dialog**: a collapsible section
    with the same controls the options flow has offered (enable, learning
    rate, min/max interval, seasonal awareness, sensor predictions),
    persisted through a new `task/set_adaptive` WS command (86 commands
    now). Labels reuse the existing flow translations in all 22 languages.
  - **The config flow can now edit the recovery flag and the counter
    baseline**: "Auto-complete when the sensor recovers" (#53) appears on
    every trigger-type step (and compound), and the counter step gained the
    counting start value — both used to be carry-only fields the flow
    preserved but could not change.
  - **Compound conditions gained an attribute selector in the dialog** —
    the same live-fetched dropdown the flat trigger editor has, per
    condition; previously a stored attribute survived edits but could not
    be changed outside the flow.
- **State pickers follow the entity pickers** (#129 follow-up): the
  state-change trigger's from/to fields and the runtime ON-states — in the
  dialog (flat and per compound condition) and in the config flow — now use
  Home Assistant's state selector, suggesting the bound entity's known
  states instead of free text (typo'd states were a real failure mode).
  The environmental-entity's attribute field gained the same live-fetched
  attribute dropdown the trigger attribute has had.
- **Entity pickers for sensor-based tasks** (#129, thanks @byoung79). The
  task dialog's trigger entity field, each compound-condition row, and the
  environmental-entity field now use Home Assistant's native entity picker
  (search, multi-select, domain filtering) instead of comma-separated text
  inputs — matching what the config flow has offered all along. The domain
  filter mirrors the config flow's and is pinned by a parity test.
- **Dashboard dialogs now mount inside Home Assistant's own dialog host**
  (`<home-assistant>`'s shadow root) instead of `document.body`. HA's
  modern components resolve data through Lit context events that must
  bubble up to providers on the HA root element — on `document.body`
  those events went nowhere and components like the entity picker (and,
  latently, the completion-action target picker) rendered empty in
  card-opened dialogs. As defense in depth, the dialog also probes the
  rendered pickers and falls back to the previous comma-separated text
  fields if they ever fail to lay out in an unknown context.

## [2.55.0] - 2026-08-09

### ✨ Added

- **Two new object templates** (template gallery → Home): **Ventilation
  System** (heat-recovery ventilation — filter replacement, air valves,
  condensate drain, heat exchanger; intervals follow manufacturer service
  plans) and **Fireplace & Wood Stove** (chimney sweep appointment —
  legally mandated in many countries, door gasket, ash pan and stove
  glass with seasonal-window hints). Fully translated into all 22
  languages. The catalog now holds 47 templates.

### ✨ Changed

- **The dashboard menu is labeled "Add" instead of "New"** — matching Home
  Assistant's own convention ("Add integration", "Add card") and reading
  more naturally for the discovery entries it contains. Same menu,
  same entries, same place.

### 🐛 Fixed

- **Battery Fleet crashed on non-conformant device identifiers** (#127,
  thanks @f-zappa for the exemplary diagnosis). Device identifiers are
  typed as `(domain, id)` pairs, but the registry doesn't enforce that —
  NissanConnect registers 3-element tuples, and strict unpacking in the
  self-charging check then took down every fleet surface for the whole
  installation (overview sensor each update cycle, panel overview,
  one-click setup) — whether or not the fleet was even set up. The check
  now reads only the domain element.

### 🔧 Internal

- DRY audit follow-up: the battery-fleet object markers became shared
  constants, the panel's three popup menus share one outside-click closer,
  panel and card ingest subscription events through one shared helper (the
  drift the module existed to prevent), and a new tripwire test pins
  esbuild's chunk `publicPath` to `PANEL_CHUNKS_URL` — the pair whose silent
  drift would 404 every dialog chunk.

## [2.54.0] - 2026-08-07

### ✨ Changed

- **Dashboard header redesign** (#125, thanks @ph-dekeyser for the report
  and the direction). The six creation/discovery buttons that had
  accumulated release by release collapse into **one primary "New ▾"
  menu** (New task / New object / From template / Adopt problem sensors /
  Suggested setups / Battery fleet setup while available). The same menu
  serves desktop and mobile — the old mobile "+ Add" collapse is gone.
  The **budget row became two KPI tiles** in the stats strip (mini
  progress bars; the #104 spent-only display survives), so the header is
  now a single controls row and the task list starts a full row earlier.
- **"Getting started" chips for young installations.** While an install
  is young (few objects/tasks — a maturity signal, deliberately not
  install age), the discovery actions additionally appear as individually
  dismissible hint chips with live counts ("Suggested setups found 3
  devices…"). They retire on their own as the setup grows; mature
  installations never see them and never pay the discovery calls. Nothing
  ever moves: the New menu is the stable home from day one, the chips are
  visibly temporary.

## [2.53.0] - 2026-08-06

### ✨ Added

- **Cost suggestion from spare parts.** When a completion consumes parts
  that carry unit prices (or a buy task restocks a priced part), the
  complete dialog offers their sum as a one-click cost suggestion under the
  cost field — following the live parts selection and quantity. A
  suggestion, never an overwrite: it disappears as soon as you type a cost
  yourself. (#104 follow-up)
- **Battery fleet: overdue forecasts are visible — and honest.** A battery
  whose predicted replacement date has passed while it still reports
  healthy now shows a warn-tinted calendar hint instead of a negative
  countdown. Deliberately NOT low and NOT a task trigger: forecasts carry
  error bars and the sensor says fine — the usual cause is a swap that was
  never recorded, which the hint's tooltip points at.
- **Object responses carry the fleet markers.** `object.battery_fleet` and
  `object.battery_fleet_excluded` are now in the WS objects response — the
  fleet was previously only detectable via a task-level flag.
- **Two new explainer GIFs** (README → FEATURES): the battery-fleet roster
  and the QR quick-complete flow, both recorded reproducibly by the
  committed harness.

### ⚡ Performance

- **The panel paints instantly on revisits.** The last known task list (and
  header stats) are cached in localStorage and rendered the moment the
  panel mounts — the live payload then replaces them through the normal
  update path. Previously every visit stared at an empty shell for however
  long the objects fetch took (~300 ms even on a LAN, much longer on a
  busy Pi or remote connection). The cache is stamped with the bundle
  version (an update discards it once), capped at 7 days of age, and all
  storage access is failure-tolerant (private-mode browsers simply load as
  before).
- **52 % smaller list payloads via compact mode.** Task summaries carry
  ~70 always-present keys, and on a real 121-task instance more than half
  the `objects` payload was keys whose value was just null/empty
  (measured live: 325 → 157 KB, per-task 2,199 → 1,079 bytes). Panel and
  card now request `compact: true` — the server strips those keys, the
  clients hydrate the handful of list/dict-typed ones back, and a contract
  test pins the two sides against each other. Everything else (your
  automations, scripts, third-party consumers) keeps the full every-field
  shape unless it asks for compact — nothing changes without the flag.
- **46 % less JavaScript on the panel's critical path.** The six dialogs
  and the settings view are now code-split chunks loaded on demand
  (prefetched during idle right after the first paint): the entry bundle
  every panel visit must download and parse dropped from 608 to 328 KB.
  On desktops the difference is within measurement noise; on slower
  hardware — wall tablets, phones, a busy Pi — parse cost scales with
  bundle size, so the panel becomes interactive correspondingly sooner.
  Opening a dialog always waits for its chunk, so nothing can race.

## [2.52.0] - 2026-08-05

### ⚡ Performance

- **The live subscription no longer storms the panel.** Every object entry
  runs its own update coordinator on the same 5-minute interval, and their
  timers cluster at startup — measured on a live instance, the panel
  received a wave of ~60 **full-payload pushes within two seconds every
  five minutes** (72.7 MB in 5.5 *idle* minutes), each one a complete
  re-render. That wave is the scroll stutter users could feel. Pushes are
  now coalesced into one trailing send per second: the same idle window
  measures 4 pushes / 1.3 MB (−98 %), and a lone real change still arrives
  within a second.
- **The panel no longer runs the battery-trend machinery just to hide a
  button.** Deciding whether to show the "Battery fleet" one-click-setup
  button used the full `battery_fleet/overview` on every panel load — which
  computes discharge-trend regressions server-side (one recorder regression
  per healthy battery on a cold cache after every Home Assistant restart).
  The check now uses the new slim `battery_fleet/status` (batteries
  present / fleet configured — no battery reads at all); the fleet detail
  section keeps loading the real overview, unchanged.

- **List payloads no longer carry full task histories.** At 150+ tasks the
  `objects` response was dominated by history entries nobody was looking at
  (906 KB measured at 40 entries per task — and the store keeps up to 500):
  every list consumer reads at most the latest few. Task summaries now carry
  only the **most recent 20 entries** plus a `history_count`, which makes the
  list payload independent of history depth; the task-detail view fetches
  the complete record lazily via the new read-tier WS **`task/history`**
  when a task is actually opened (timeline, filters and charts are unchanged
  — they just load their data on demand). Measured on the new committed
  benchmark harness (`e2e/perf-seed.mjs` + `e2e/perf-panel.mjs`): the
  907 KB heavy-history payload dropped to 640 KB and is now bounded — a
  fleet at the 500-entry cap would previously have shipped megabytes.
- **The live subscription now pushes deltas instead of full payloads.**
  Panel and card subscribe with `deltas: true`: after one full snapshot the
  server sends only the object entries whose rebuilt response actually
  changed (`{delta, removed}`), and rebuilds that are byte-identical to the
  last push are suppressed entirely — the 5-minute coordinator timer waves
  go silent instead of re-shipping an unchanged world. Clients merge
  in place via a shared helper, so an idle wall tablet neither downloads
  nor re-renders anything. Measured on the prod-analog dataset: the idle
  5.5-minute window that shipped 72.7 MB two releases ago (1.3 MB after
  coalescing) is now one 325 KB snapshot plus 21 KB of deltas. Third-party
  consumers are unaffected — subscribing without the flag keeps the
  full-payload events.

### 🔧 Fixed

- **Updates can no longer strand the dashboard card/strategy behind a stale
  browser cache** (#124). The card, strategy shim and calendar card were
  auto-loaded from unversioned URLs served without `Cache-Control`, so
  browsers cached them heuristically — after an update, a stale cached
  strategy entry kept importing chunk files the update had deleted
  (their names are content-hashed and change every release), the import
  404ed and the strategy dashboard rendered nothing until a hard refresh;
  rolling back "fixed" it by putting the old chunks back. Reproduced
  end-to-end in a container harness (`e2e/cache-repro-124.mjs`). All three
  module URLs now carry a content-hash query (`?v=<hash>`, the same
  busting the panel has used since #112) and the shim imports the strategy
  bundle version-stamped, so every release starts from a fresh entry point
  and pulls exactly its own chunks. Anyone currently stuck on 2.51: one
  hard refresh (Ctrl+Shift+F5, or "Reset frontend cache" in the Companion
  app) after updating clears it for good.
- **Battery fleet setup no longer mints an "UNKNOWN battery" spare-part.**
  Native batteries without a type fed an UNKNOWN bucket into the type-part
  discovery, producing a part with a reorder threshold sized to the whole
  untyped fleet and a shopping-search buy link for the literal word UNKNOWN
  (a real fleet showed "UNKNOWN-Batterie, 0 pcs/22" with an Amazon link).
  Only real types become parts now; give a battery a Battery Notes note and
  it gets a proper one. Existing UNKNOWN parts are left untouched — delete
  the part if you have one.
- **Battery fleet: reconcile-added type-parts start tracked at 0 stock.**
  Parts minted by a later fleet reconcile (a new battery type appearing
  after setup) were created *untracked* — no stock line in the shelf and a
  reorder threshold that could never fire — while setup-created siblings
  correctly showed "0 pcs". The reconcile path now initializes stock at 0
  exactly like the create path. Existing untracked type-parts: set any
  stock value once (or restock) and they start tracking.

## [2.51.0] - 2026-08-04

### ✨ Added

- **WashData signature now mirrors the integration's own maintenance
  taxonomy.** WashData (smart-plug cycle detection, HACS default) ships its
  own maintenance types with cycle defaults — descale 30, filter clean 50,
  drum clean 100 — but shows them only inside its panel: no entity, no
  notification. The suggested setup for a WashData appliance now offers
  exactly those three tasks (previously one generic 30-cycle tub clean), so
  what its panel counts silently becomes a real reminder with assignees,
  history, parts and voice. Catalog: 123 integrations / 231 signatures.
- **Battery fleet: discharge sparklines in the roster.** Every roster row now
  draws its battery's last 30 days from the recorder — a small inline curve
  with a faint line at the low threshold, and where the ~date comes from the
  discharge trend, a **dotted projection** from the last reading down to that
  threshold: the predicted date becomes something you can see, not something
  you must believe. History is fetched lazily when the roster is expanded
  (new read-tier WS `battery_fleet/overview_history`, ≤60 points per battery,
  recorder work cached 6 h like the trend). The roster now sorts by
  **urgency by default** (#123): low batteries first — emptiest first —
  then the soonest forecast, dateless rows last; a toggle switches to the
  alphabetical lookup list and the choice is remembered per browser. The
  mark action on a low rechargeable now reads **"Mark as recharged"** —
  same button, honest words. All strings in 22 languages.
- **Battery fleet: clickable shopping chips, level bars, and an
  unrecorded-replacement detector.** Tapping a type in the "buy now / needed
  soon" line ("4× AAA") filters the roster to the devices that need it.
  Every row shows a small level bar next to the percentage, colored against
  the battery's **own** low threshold (Battery Notes' configured value or
  the fleet floor) — a sensor set to warn at 35 % turns red at 35, not at a
  hard-coded 20. And
  when a battery's history contains a big upward step that Battery Notes
  never heard about — fresh cells went in, nobody pressed the *replaced*
  button, and the forecast silently kept anchoring on the dead battery's
  date (a real fleet carried a 21-month-old anchor this way) — the row
  offers a one-click **record this replacement**, writing the *detected*
  jump time via `battery_notes.set_battery_replaced`. Rechargeables are
  exempt from detection (they jump on every routine charge).

### 🔧 Fixed

- **Battery fleet: rechargeable batteries are charged, not bought.** Battery
  types describing rechargeable packs (Rechargeable, Li-ion, NiMH, power/
  battery packs, …) stay in the roster — a low reading still means "charge
  it" and still fires the fleet task — but they no longer enter the "buy
  now / needed soon" shopping groupings, fleet setup no longer mints a
  spare-part (with a reorder threshold!) for them, and the type-lifetime
  table no longer dates them: its lifetimes describe primary cells, and
  Battery Notes seeds `battery_last_replaced` at note creation, which had a
  real fleet advising to "replace" a vacuum's pack a year after the device
  was added. The discharge-trend forecast still applies — "charge the lock
  in ~20 days" is exactly what the roster is for — and rechargeable rows
  carry a small charging icon explaining why they never join the list.
- **Battery fleet: self-charging devices are skipped even when noted.** The
  vacuum/mower/phone skip previously spared Battery Notes entries on the
  theory that an explicit note is deliberate intent — but Battery Notes
  auto-discovery proposes notes for such devices straight from its library,
  so noted robot vacuums showed up as batteries to buy. The skip now applies
  to both pickup passes.

## [2.50.0] - 2026-08-02

### ✨ Added

- **Battery fleet: predicted dates now use each battery's real discharge
  trend where the data supports it.** The ~date in the roster (and the
  "needed soon" shopping forecast) is regressed from the battery's recorded
  level history — the same prediction engine sensor-triggered tasks use —
  asking "when does this level cross the low threshold?". Trend dates show a
  dotted underline; the tooltip names the source and confidence. Where the
  history is too thin, flat, or the battery reports no percentage, the
  familiar last-replaced + typical-lifetime estimate remains. Predictions are
  cached for six hours; a battery already reported low is never resurrected
  by a friendly trend.

## [2.49.0] - 2026-08-02

### ✨ Added

- **Checklist steps can be ticked off without completing the task**
  (discussion #73). The task-detail checklist is interactive now: ticks
  persist server-side (`task/checklist_progress`), survive restarts, show as
  *n/m* progress, and prefill the completion dialog — stop halfway, come back
  later, finish where you left off. Completing or skipping the cycle resets
  the list; the ticked state at completion time lands in the history entry
  exactly as before. Any authenticated household member can tick, same as
  completing.
- **Inventory value in the parts section** (discussion #104). The section
  header shows Σ unit price × tracked stock across the parts that have both —
  purely informational, it never enters any budget total.

## [2.48.0] - 2026-08-02

### ✨ Added

- **Attached manuals now also reach task-detail pages.** The object-manual row
  there rendered only the legacy documentation-URL field; it now falls back to
  the object's manual-category documents, same rule as the objects table and
  the object header (completes the v2.47.0 fallback).

### 🔧 Changed

- **Object nesting is written as an explicit registry pointer.** The parent
  link used DeviceInfo's `via_device` identifier tuple, which Home Assistant
  deprecates (removal 2027.8) and which resolves identifiers across config
  entries — the lookup the 2026.8 registry scoping ends. The pointer is now
  set directly after setup, in both directions, so a child object that boots
  before its parent nests correctly too (it previously stayed un-nested for
  that boot), and removing the parent link now also clears the pointer.

## [2.47.0] - 2026-08-02

### ✨ Added

- **The device-link repair notice is now fixable.** *Fix* offers two paths:
  pick the appliance's device — the best name/manufacturer match is
  pre-selected when one exists — or remove the link so the object keeps a
  device of its own. Covers both a vanished device and the new self-link case
  below.
- **Uploaded manuals count as the object's manual.** The objects-table
  "manual" column and the object header used to render only the legacy
  documentation-URL field — an object whose handbook was *attached* as a
  document (category "manual") showed a dash next to one that merely stored a
  link. Both places now fall back to the attached manuals and open them
  directly (found on a production install: one Epson with a URL looked
  "complete", one Easee with two uploaded handbooks looked "missing").

### 🐛 Fixed

- **Battery fleet: low-only batteries now show their real type** (#121) — a
  device that reports its battery only through a low binary (e.g. a Matter
  lock) gets no percentage sensor from Battery Notes, so its type metadata
  lives solely on the low binary, which the fleet never read: the roster
  showed "1× UNKNOWN" next to a device that plainly announces "Lithium
  3-volt CR2". The fleet now reads those binaries for exactly the devices
  that have no percentage note — devices with both stay one row, and roster
  exclusions stay airtight. Thanks to @liblit for the meticulous report and
  @happykawayigt for the draft fix that pointed at the right spot (#122).
- **An object can no longer be linked to its own maintenance device.** The
  device picker lists every device, including the object's own — which carries
  the appliance's exact name, so picking the wrong twin was easy and looked
  identical afterwards. Saving such a link is now rejected with a clear
  message, and existing self-links (three were found on a production install,
  months old) are detected at startup and reported as their own repair notice
  — *"linked to its own maintenance device"* — instead of the misleading
  *"device no longer exists"*. The 4→5 migration also skips shedding such a
  device: it previously deleted and restored the very device the entities
  live on, which is what made the misleading notice appear.
- **The create/setup action buttons are left-aligned again on desktop.** The
  v2.37 mobile rework packed *New Maintenance Task*, *New Object* & co. to the
  right edge, which on wide screens strands them across an otherwise empty
  row.

## [2.46.0] - 2026-07-31

### ✨ Added

- **Predicted replacement date in the battery roster** (#114 follow-up) — every
  battery with a forecast now shows *~date* next to its charge level in *All
  tracked batteries*, computed from the last replacement and the type's typical
  service life. The tilde is deliberate: it is an estimate. A battery already
  reported low shows no date — it is due now.
- **Calendar card: restrict to several objects** (discussion #83) —
  `object_filter` now also takes a list (`["Pool Pump", "Family Car"]`); the
  card then shows only those objects and its dropdown narrows within that set.
  A single value behaves exactly as before.

### 🐛 Fixed

- **Battery-fleet texts stored in the wrong language now catch up** (#115) —
  the fleet's object/task/part names and notes are written once at setup, so a
  fleet created before localized seeding existed (v2.38) kept English notes
  forever while everything around them was translated. Untouched seeded texts
  now follow the instance's server language on every start; anything you edited
  yourself is never rewritten.

## [2.45.0] - 2026-07-31

**This release makes the integration ready for Home Assistant 2026.8** ahead
of its stable release. If you use *Link to existing device*, update the
integration before (or right after) that Home Assistant update — every update
order was tested and ends well, but the one state that misbehaves is Home
Assistant 2026.8 with an older integration still installed.

### 🐛 Fixed

- **Objects linked to an existing device keep working on Home Assistant
  2026.8.** Attaching an object to an appliance's device used to work by
  claiming part-ownership of that device. Home Assistant scopes device
  identifiers per integration from 2026.8, so the old approach stopped merging
  and instead produced a **second, nameless device** holding the maintenance
  entities while the appliance's own page showed none of them. The entities are
  now attached to the device directly, which is
  [what Home Assistant documents](https://developers.home-assistant.io/blog/2025/07/18/updated-pattern-for-helpers-linking-to-devices/)
  and works on 2026.7 just as well — nothing changes for you on the current
  release, and nothing breaks on the next one.
  Existing links are repaired automatically. On 2026.8 the upgrade renumbers
  the device, so a link stored earlier points at an id that no longer names
  anything — those are repointed at the appliance's surviving device on the
  first start after the update, and any device the integration should never
  have owned is handed back. Nothing to do by hand, in either update order.
  Three side-effects worth naming: the area of a linked device still follows
  through to the object (that sync used to depend on the part-ownership); a
  linked device that no longer exists still falls back to the object's own
  device rather than leaving its entities homeless; and a link that cannot be
  resolved is **kept**, not cleared, so a JSON backup restored on another
  instance still works when it comes home.
  If you update Home Assistant to 2026.8 **before** this release, the
  maintenance entities disappear from the appliance's page until you update —
  after which they return on their own.

### ✨ Added

- **Every battery in the fleet is now listed, not just the ones that need
  something** — the fleet task's detail gains an *All tracked batteries*
  disclosure, each row tagged *Low*, *Soon* or *Healthy*, collapsed by default.
  The eye-off **exclude** action sits on every one of those rows, so a device
  can be dropped from the fleet *before* it ever reports low — a robot vacuum
  that recharges itself, or a phone that already warns you on its own.
  Previously the control existed only on rows in the *low* list, which meant a
  device could be excluded solely while it was already nagging — and not at all
  once the fleet task had auto-completed and dropped it from that list again
  (reported in discussion #113). On a 30-battery fleet that left more than half
  the devices with no way to opt out.
- **A lost device link now says so.** When the device an object was attached
  to is gone for good — deleted, or its integration removed — the object falls
  back to a device of its own, which used to happen silently. A **Repairs**
  notice now names the object and explains where to re-link; it clears itself
  the moment the link works again, and the stored link is kept so a device
  that returns re-attaches on its own. In all 22 languages.

### 🧰 Under the hood

- Restoring a JSON backup on a **different** Home Assistant instance keeps a
  device link inert rather than wrong: the foreign id attaches to nothing and
  the object uses its own device, while the id survives the round-trip so the
  same backup restored at home links up again. Pinned by tests in both
  directions.
- When a device was shared by **several** integrations before 2026.8, the
  upgrade repair now re-attaches to the split of the integration that actually
  provides the appliance, rather than an arbitrary one.
- Continuous checks against the Home Assistant **2026.8 beta** are part of CI
  and the e2e suite now: an update-order matrix replays every combination of
  updating Home Assistant and this integration, and a tripwire fails the build
  whenever Home Assistant reports the integration using a deprecated API.

## [2.44.1] - 2026-07-29

### 🐛 Fixed

- **The "reload to update the panel" notice would not go away** (#112) — 2.44.0
  shipped a frontend bundle built *before* the version was bumped, so the panel
  compared the version the integration reports against the older one stamped
  into the JavaScript, concluded the browser was holding a stale cached file,
  and said so permanently. Reloading or clearing caches could not help: the
  served bundle really did carry the older version. Nothing was actually
  missing — the bundle's *contents* were the 2.44 frontend all along, so the
  warning was a false alarm about an otherwise correct install.
  Two guards now make this class of mistake fail the build: every bundle
  carries a readable version banner that a test compares against
  `manifest.json`, and CI diffs a fresh build against the committed one, so a
  fix that lives only in the source and never reaches a browser is caught too.
- **The printable object report was unreadable on a dark phone** — the report
  and the work sheet are self-contained documents handed to the operating
  system, and in the Companion app that means a WebView, which on a dark theme
  paints a dark page. Both set a dark text colour and left the background to
  the viewer, so the report arrived black-on-black with only the pale row
  borders showing as stripes (measured contrast 1.08:1). They now declare their
  own light scheme and paint their own background — a printed sheet has no
  theme — which puts both schemes at 17.4:1. The QR print sheet got the same
  treatment; its codes carry their own quiet zone and stayed scannable.

### 📚 Documentation

- All screenshots and explainer GIFs regenerated, and six new clips: the sensor
  threshold behind a *Triggered* task, a spare part crossing its reorder point
  and creating its own *"Buy …"* reminder, the Complete button refusing to
  enable until a task's required details are filled, the schedule preview
  recomputing as the cadence changes, a shared chore rotating to the next
  person, and the per-object report.

## [2.44.0] - 2026-07-29

### ✨ Added

- **Card: one card per subject, and the manual one tap away** — `filter_labels`
  limits a card to tasks carrying a given label (previously only reachable
  through a saved view), and each row shows its linked documents plus the
  task's documentation link as chips that open them. Both are in the visual
  editor; `show_documents: false` turns the chips off. The card only asks the
  backend for documents when a visible task actually has one.
- **A task can now require details when you complete it** — a note, what it
  cost, how long it took, a photo, or who did it. Pick them per task under
  *Require on completion*; the completion dialog then marks those fields and
  keeps **Complete** disabled until they are filled.
  The rule is enforced in the backend, at the one point every completion runs
  through, so it holds on **every surface**: the panel and card dialogs, the
  QR quick-complete, the one-press button entity, the to-do list, an NFC tag
  tap, a notification button, a voice command and the `complete` service. The
  surfaces that cannot ask for anything refuse the completion and say what is
  missing instead of recording a bare tap.
  Automatic completions stay exempt — a problem sensor that clears itself has
  nobody to ask, and a required photo would strand the task overdue.
- **Check whether each household member will actually get their reminders.**
  Settings → Notifications now lists every member next to the notify services
  they resolve to, each with its own *Send test*. Tasks assigned to a person
  notify that person's Companion device rather than the household service, so
  the existing household test could report success while a housemate received
  nothing. A member with no Companion device is named as such — *"No own
  device — uses the household service"* — and their button stays disabled,
  because sending would go to the household service and land on the admin's
  own phone, which looks exactly like success. Targets are resolved through
  the same helper the real reminder path uses, so what the page shows is what
  reminders will use.
- **Ask for your own tasks, or for the room you are standing in.** *"What do I
  need to do?"* now answers with the tasks assigned to whoever is speaking —
  including whose turn it currently is on a rotating chore — and *"what needs
  doing in here?"* answers for the room the voice satellite is in. When the
  speaker or the room cannot be determined, Assist says so instead of reciting
  the whole house's list, because a plausible-sounding wrong answer is worse
  than none.
  The room also settles ambiguity: two tasks called *"change filter"* used to
  end in a read-back of both, and now the one in the room you asked from simply
  wins. That is a correctness fix as much as a convenience — completion by
  voice writes real history, so the wrong match is a wrong entry in the log.
  Two candidates in the *same* room still ask.
- **Filter a card by area** — `filter_areas` on the Lovelace card, in the
  visual editor next to the object and label filters, so a card can show one
  room's tasks.
- **Postpone and skip by voice.** *"Postpone the oil change by a week"* defers
  **this occurrence only** — the recurring cadence, the history and the
  completion count stay untouched, which is what separates it from completing
  and from snoozing. On a task that is already overdue the days count from
  today, so *"by three days"* cannot land on a date that is still in the past.
  Without a duration it asks for one instead of guessing, and a date in the
  past is refused. *"Skip the lawn mowing this time"* moves to the next cycle
  without recording work, and answers with the new due date rather than just
  acknowledging the command.

- **Several objects can share one stock of spare parts** (#111). Three robot
  vacuums and one box of dust bags: link each appliance's task to the pool and
  every completion draws on the same number, instead of splitting the pile
  across three inventories where none of them is the real one. The pool keeps a
  single owner, so there is exactly **one** reorder threshold, **one** low
  state, **one** stock sensor and **one** "Buy …" reminder for one purchase.
  Deleting the object that owns a shared pool does not strand the others: the
  part and its current stock **move** to the appliance that has been using it
  longest, every other task is repointed at the new home, and a notification
  tells you what went where so you can move it somewhere better. Only parts
  that are actually shared move — a deleted object's private inventory stays
  private. Replacing a borrowing appliance keeps it drawing on the pool.
  If a link ever cannot be resolved, the completion is still recorded (the work
  was done) and the failure is raised as a notification rather than silently
  deducting nothing.

### 🐛 Fixed

- **A second change in quick succession looked like it had done nothing.** Any
  two actions on the same object within ten seconds — assign someone and then
  postpone, complete two tasks, or any bulk action past its first item — left
  the panel showing the *old* status for up to ten seconds. The data was
  correct the whole time; only the computed view lagged, which is worse,
  because the obvious response is to do it again.
  The recompute request every user action made is coalesced into a
  ten-second window that exists to protect against sensor-driven churn. User
  actions now recompute immediately; sensor triggers keep the window.

- **The assistant now answers in your language, in all 22.** The spoken
  responses existed in English and German only; every other language heard
  English even where the intent itself worked. All 38 response texts are now
  translated, and they moved out of the code into
  `assist_sentences/responses/<lang>.json` so a translator never has to edit
  Python. A missing line falls back to English on its own, so a partial
  translation costs one sentence rather than the whole answer.
  **Which languages the assistant UNDERSTANDS is a separate, smaller list**
  (English, German and French so far): sentence patterns are grammar, not
  translation — a placeholder cannot take the case ending or particle a
  language demands of the task name inserted into it — so they ship only for
  languages verified against a live agent, and the docs say which.
- **"1 days overdue".** Shipped in English and German alike since the first
  voice release, because one string cannot inflect for the number put into it.
  Surfaced by translating into Czech, Russian and Ukrainian, where the numeral
  governs the noun's *case* and the problem is impossible to ignore. A single
  day now has its own wording in every language.

- **Every spoken command with a task name was answered by the wrong thing.**
  Our sentences used `{name}`, which is not a free-text placeholder: it is
  Home Assistant's built-in list of exposed **entity** names, and the built-in
  Assist agent resolves it against the entity registry before an integration's
  handler ever runs. So *"complete the oil change"*, *"how do I descale the
  coffee machine"*, *"when is the filter due"*, *"snooze the …"* and *"how many
  … do we have"* all replied *"Sorry, I am not aware of any device called …"*
  — on the classic agent, since v2.26. LLM-based pipelines were never
  affected, which is why it went unnoticed. The sentences now use their own
  wildcard list, and the value still arrives in the same slot, so nothing
  about the API changed. A test refuses any sentence that reaches for the
  reserved list again.

- **The voice sentence files never reached a HACS install.** They lived outside
  `custom_components/`, and the release archive carries only the integration —
  so the file the documentation told you to copy did not exist on your disk,
  and the classic (non-LLM) Assist agent matched none of the six intents. It
  failed silently: LLM-based pipelines pick the intents up as tools regardless,
  so only people using the built-in agent were affected, and nothing errored.
  The sentences now ship inside the integration, and **Settings → General →
  *Install Assist sentences*** copies them into `config/custom_sentences/` and
  reloads the conversation agent — no restart, no manual copying. Turning it
  off removes them again. A file you edited yourself is never overwritten or
  deleted: each installed file carries a checksum of its own content, and one
  that no longer matches is left alone.

## [2.43.0] - 2026-07-27

### ✨ Added

- **The Lovelace card now shows whose turn it is** (forum request): each task
  row displays its responsible user, which for a rotating chore is whoever is
  up next. Rows without an assignee stay unchanged, and `show_assignee: false`
  (or the toggle in the visual editor) turns it off. The name is resolved via
  a read-tier command, so non-admin household members see it too — and the
  card only asks for the user list when a task actually has an assignee.

### 🐛 Fixed

- **The days-until-due countdown sensor now has a language-independent
  entity id.** Its id was derived from the *translated* entity name, so a
  German install got `..._tage_bis_fallig` while the documented gauge recipe
  used `..._days_until_due` — the recipe only worked in English. The id is
  now pinned the same way the global summary sensors already are; entities
  that already exist keep their current id.

### 📚 Documentation

- **Full documentation audit against the code.** Every shipped `.md` was
  checked claim by claim; roughly 80 corrections landed. The ones that
  actually misled people: the README promised "no external dependencies"
  (the integration requires `pypdf`) and advertised two Assist intents
  (there are six); CONFIGURATION named a calendar entity that does not
  exist (`calendar.maintenance_schedule` is the real one), documented a
  spare-part search setting that has no way to be set, claimed the panel
  needs a restart to appear, inverted the `panel_enabled` default and
  credited the weekly digest with honouring quiet hours; FEATURES stated
  that discovery never proposes an already-wired entity — the exact
  behaviour v2.41 replaced with per-duty claims; and a settings table was
  malformed enough to hide five real options on GitHub.
- **Counts across the docs now match the code** — 22 languages, 45 templates
  in 9 categories, 123 integrations / 229 signatures, 80 WebSocket commands
  — and a new test keeps them there: it derives each figure from the code
  and fails on any doc sentence quoting a different one.
- **The assistant's WebSocket reference documented 44 of 80 commands**;
  it now covers all of them, including `templates` and
  `integration_setups/discover` — the two that let an assistant create
  objects from shipped templates and discover devices server-side instead
  of rebuilding both by hand.
- ARCHITECTURE was two refactors behind (file tree, entity inventory,
  bundle sizes, pinned versions) and never mentioned the signature catalog,
  Battery Fleet, voice intents, the to-do/logbook platforms or rotation;
  EXAMPLES now warns that companion entity ids are localized on non-English
  installs; CONTRIBUTING no longer tells contributors that partial
  translations are acceptable (CI rejects them) or that CI runs serially.

## [2.42.1] - 2026-07-26

### 🐛 Fixed

- **Rotation tasks without an initial assignee were invisible to user
  filters** (discussion #49): a rotation (assignee pool + strategy) resolves
  who is on duty via the task's responsible user — but configuring a
  rotation without picking a starting assignee left that field empty until
  the first completion, hiding the task from the user filter on the panel,
  Lovelace card, calendar card, saved views and per-user notifications.
  The first pool member is now seeded automatically on create/edit/import,
  a one-time migration repairs existing tasks, and editing the current
  assignee out of the pool hands the task to the next member instead of
  leaving a dangling assignment.

## [2.42.0] - 2026-07-26

### 🌍 Localization

- **Four new languages — the catalog grows from 18 to 22**: Brazilian
  Portuguese (`pt-BR`), Hungarian, Korean and Turkish, fully translated
  across all surfaces (panel + cards, HA config flow & Repairs UI,
  notification messages, template/task-name catalog, calendar and logbook
  strings). Brazilian Portuguese is a first: the one regional variant with
  its own tables — `pt-BR` users no longer silently receive the European
  Portuguese UI. Turkish and Brazilian users also get their local Amazon
  storefront as the default spare-part search. All CI language gates
  (key parity, value completeness incl. a Hangul check, placeholder
  parity) now enforce the 22-language set.

## [2.41.0] - 2026-07-26

### ✨ Added

- **Stale-frontend detection**: the panel now compares the version baked into
  its JavaScript bundle with the installed integration version (new
  `version` WS command) and shows a one-click **Reload** banner when the
  browser is still running an old cached frontend — the failure mode behind
  several "it's still broken after updating" reports (HA's service worker
  refreshes stale-while-revalidate, so a restart alone often isn't enough).
- **Days-until-due countdown sensor per task** (forum request): a numeric
  companion entity whose state is the plain number of days until the task
  is due — negative once overdue — for gauge and progress-bar cards, which
  cannot read the status sensor's `days_until_due` attribute. Disabled by
  default like the next-due timestamp twin (enable it per task in the
  entity registry), translated in all 18 languages, with a gauge-card
  recipe in EXAMPLES.md.
- **One usage sensor can now propose several maintenance duties over time**:
  discovery's "already wired" exclusion is per duty instead of per entity.
  Adopting "Replace Mower Blades" from the mower's hours counter no longer
  hides "Clean Undercarriage" (same counter) from every later discovery
  run — deselected duties stay adoptable. A task renamed away from its
  catalog name still claims the whole entity, so re-discovery never
  re-proposes against a rename.
- **Three more templates from the new template-worthiness research lens**
  (catalog now 45): **Fire Safety Equipment** (extinguisher self-check,
  professional service every 2 years, first-aid kit), **Aquarium** (partial
  water change, water tests, filter-media rinse — never under the tap —,
  activated carbon, glass), and **Hearing Aids** (deep clean & dry, wax
  guards, domes, professional check) — all fully translated into 18
  languages.
- **CPAP / sleep-therapy template** (the 42nd, opening a new *Health*
  category): weekly mask & humidifier-tub cleaning, monthly mask cushion
  and air filter, tubing every 3 months, humidifier tub and
  headgear + frame every 6 months, annual service — following ResMed's
  replacement guidance, and a good fit for any brand: a CPAP runs every
  night, so calendar intervals track real usage closely. The reviewed
  `resmed_myair` integration exposes only therapy metrics (no wear
  sensors), recorded in a new INTEGRATIONS.md "Reviewed — no usable
  signals" section pointing at this template.

### 🔋 Battery Fleet

- **One low threshold fleet-wide** (live-audit finding B2): a Battery Notes
  battery at 11.5 % counted healthy (its own threshold is 10 %) while the
  same level counted low for native batteries. The ≤ 20 % floor now applies
  to both; a higher Battery Notes threshold still wins.
- **A dead native battery no longer vanishes from the fleet**: a battery
  that was low and then goes unavailable (dead batteries take their device
  offline) is now retained from a runtime snapshot for up to 48 hours —
  previously it disappeared at the exact moment it needed replacing.
  (Battery Notes batteries always had this via their retained low flag.)
- **Batteries without a `device_class` are now found too**: a strict
  battery-name + %-unit heuristic picks up Zigbee2MQTT/ESPHome-style levels
  while keeping charging electronics and home-storage SoC sensors out.

### 🐛 Fixed

- **Ukrainian tab bar overflowed phone screens**: the four main tabs ran
  past 412 px viewports in Ukrainian (and sat tight in Hindi/German) —
  caught by the new automated overflow sweep; narrow-screen tabs now use
  tighter padding.

### 🧰 Quality / internal

- Four new regression-class guards from an 854-commit history audit: a
  task-contract roundtrip fixture (backend field map ↔ frontend dialog),
  an 18-language / 412-px automated overflow sweep (which caught the
  Ukrainian tab bar above), the stale-bundle handshake powering the Reload
  banner, and a `scripts/preflight.sh` that replicates the CI gates
  locally.

### 📚 Documentation

- **Animated "see it in action" clips**: three reproducible GIFs (create an
  object from a template, complete a task, filter the calendar card by
  object) recorded via the new `e2e/gifs-demo.mjs` pipeline against the
  demo instance — embedded in the README and FEATURES.md.

## [2.40.0] - 2026-07-25

### ✨ Added

- **Calendar card: filter by object** (Discussion #83) — a new object
  dropdown next to the user filter (shown when you have 2+ objects;
  `show_object_filter: false` hides it), plus `object_filter` to
  pre-select one object in YAML — by entry_id or simply by object name.

### 🔋 Battery Fleet

- **Forecast-only Battery Notes are no longer silently hidden** (live-audit
  finding B1 — the big one): a note without a level sensor reads `unknown`
  forever and was dropped before the forecast could see its replacement
  date. In the audited fleet this hid 15 of 27 notes, 11 already overdue.
  Such notes now survive and appear in the "needed soon" forecast, overdue
  ones sorted first.
- **A dead note no longer shadows its device's native sensor** (finding B3):
  a device carrying a broken note AND a working battery sensor was invisible
  in both passes; the native fallback now surfaces it.
- **Self-charging devices are no longer tracked** (issue #107): a robot
  vacuum's battery reads "low" mid-clean, but nobody replaces its cells.
  Devices that also expose a vacuum or lawn-mower entity, a
  `battery_charging` binary, or are Companion-app phones/tablets are now
  skipped by the native pickup (an explicit Battery Notes note always wins —
  that is user intent). And any battery can be **manually excluded** from the
  fleet via the new eye-off action on its row; excluded batteries are listed
  under the section and can be taken back in with one tap.

## [2.39.0] - 2026-07-21

### 🎨 Changed

- **Task and object detail: decluttered action buttons.** The task header now
  shows only **Complete** and **Skip**; QR code, work sheet, archive and the
  rest live in the ⋮ menu (archive was far too prominent for how rarely it is
  used). The object header shows **Add task** and **Edit**; duplicate, QR,
  report, pause, replace, archive and delete moved into a new ⋮ menu —
  delete is no longer a top-level button. Operators keep a reduced ⋮ with
  the read-safe entries (QR, work sheet / QR, report).
- **Battery Fleet detail: the battery section now renders first.** On phones
  it sat below seven KPI cards and the notes — effectively invisible. The
  low-battery list + shopping line open the page; the KPI cards follow.

## [2.38.3] - 2026-07-21

### 🐛 Fixed

- **Task detail on phones: the action row no longer overflows.** With longer
  labels (German "Überspringen", French "Archiver", …) the header buttons ran
  past the screen edge and the ⋮ menu required scrolling horizontally. The
  row now wraps on narrow viewports — verified in all 18 UI languages at
  phone width.

### 🌍 Localization

- **Battery Fleet setup now seeds in your language**: the created object
  ("Batterie-Flotte" / "Parc de piles" / …), the task ("Schwache Batterien
  ersetzen"), the per-type spare parts ("AA-Batterie") and their notes follow
  the UI language at setup time — no more manual translating of the seeded
  English names. Existing fleets keep their names.

## [2.38.2] - 2026-07-21

### 🐛 Fixed

- **Battery Fleet: the trigger can no longer be lost at all** (follow-up to
  #106). v2.38.1 fixed the edit dialog, but a browser still running a stale
  cached panel bundle could hit the old bug until its cache refreshed. The
  backend now ignores an attempt to clear the fleet task's trigger during an
  edit — no fleet UI offers removing it, so such a request can only be a
  client failing to round-trip the trigger. Every other edited field still
  applies; regular tasks are unaffected.

## [2.38.1] - 2026-07-20

### 🐛 Fixed

- **Battery Fleet task lost its sensor trigger after an unrelated edit**
  (issue #106): the task edit dialog only hydrated the singular
  `entity_id` field, so the fleet task's trigger — stored with the plural
  `entity_ids` — was silently nulled when saving any other change (e.g.
  translating the name). The dialog now falls back to `entity_ids[0]`, the
  fleet setup writes both key shapes, and re-running the (idempotent) setup
  repairs a wiped trigger or recreates a deleted fleet task while keeping
  the user's renames. The fleet detail section shows a one-click **Repair**
  banner when it detects the broken state.

### 🌍 Localization

- **270 untranslated panel strings fixed** across up to 16 languages —
  "Missed", "Snooze", "Add photo", "Last day of month", the rotation
  strategies and more had shipped with their English value copied into the
  locale files. All are now properly translated, and two new CI gates plus a
  mandatory add-key tool make this class of gap fail the build permanently.

## [2.38.0] - 2026-07-20

### 🔋 Battery Fleet (Battery Notes or native)

- With the [Battery Notes](https://github.com/andrew-codechimp/HA-Battery-Notes)
  integration, one click sets up a single **Battery Fleet** — **one object,
  one task** aggregating every battery (30–70+ devices) instead of a task per
  battery, plus one managed spare-part per battery type. The task's detail
  view shows which batteries are low, a grouped shopping list ("Buy now: 2× AA
  · 4× AAA …"), a last-replaced forecast of what's needed soon, and a
  **mark all replaced** action that presses each Battery Notes replaced button
  and consumes the spares from stock. The single task is threshold-triggered by
  a new global battery-low count sensor and auto-completes when the count
  returns to zero. Reuses the existing parts/stock and reorder machinery.
- **Native fallback:** Battery Notes is no longer required — any device with a
  native `device_class: battery` sensor or low binary is aggregated too, in a
  degraded mode (type *Unknown*, quantity 1, no forecast, low at ≤ 20 %). A
  device already covered by a Battery Notes note is never double-counted.
- **Removed / offline batteries:** an offline device that is still flagged low
  stays visible (marked *offline*) rather than vanishing when it matters most;
  an offline-but-not-low one is hidden as connectivity noise; a fully removed
  device drops out of the aggregate and lets the task auto-complete. Marking
  tolerates a battery that disappeared between opening the view and acting.

### 🧰 Catalog

- Rounds 10–13 + Rain Bird, KNX, Bosch: **123 integrations / 228 signatures**
  (Samsung fridge/hood filters, Traeger cook cycles, Tesla-Fleet/Teslemetry/
  Tessie odometers, IKEA Trådfri STARKVIND, Flexit/Duco/Venstar filters, Kohler
  generators, pool salt, Bosch/Stromer eBike drivetrain, Sunseeker blades,
  Dyson-local, WashData smart-plug cycles). Full history in
  docs/design/integration-research-2026-07.md.

## [2.37.0] - 2026-07-20

### 🚨 Adopted problem sensors: complete lifecycle

- The adopt dialog can now assign a **responsible user** to every
  adopted task in one go, and the success toast offers **Configure** —
  a direct jump to the first created task for setting priority, notes
  or documents while the sensor is still quiet.
- Automatic completions (the sensor recovering on its own) are now
  labeled **Automatic** in the history and no longer advance a rotation
  pool — nobody was credited with the work, so nobody gets skipped.
  Manual completions rotate as before.
- Un-adopting a sensor now preserves its full one-time setup
  (responsible user, priority, labels, part link — notes already
  survived); re-adopting the same sensor restores everything.
- New FEATURES.md section documenting the lifecycle end to end, and
  INTEGRATIONS.md now carries a **source-verified table of adoptable
  problem sensors** across 26 integrations — from Synology disk health
  over hOn dishwasher salt/rinse-aid binaries to the vehicle
  warning-lamp families (Volvo alone ships 28).

### 🚗 Catalog round 9 — 100 integrations / 190 verified signatures

- **Škoda (MySkoda)** and **Audi Connect**: the first cars whose service
  duties come from the vehicle's own countdown sensors — inspection and
  oil service in days *and* km (suggested at 14 days / 1,000 km lead)
  instead of an editorial odometer interval; tire rotation stays
  odometer-based.
- **Blueair** purifiers/humidifiers (filter, wick and water-refresher
  life %), **Grohe Blue** (filter cartridge % + CO₂ bottle %),
  **Coway IoCare** (pre/charcoal + MAX2/HEPA filters, model name
  variants covered) and **Winix** (filter life %).

### 📱 Mobile: the task list is back above the fold

- On phones and portrait tablets the dashboard's six filter controls and
  five create/setup buttons are now collapsed behind two compact toggle
  buttons — **Filter** (with an active-filter count) and **+ Add** (a
  menu with New task / New object / From template / Suggested setups /
  Adopt problem sensors). The budget bars compact to a single line.
  Before, the first task started at ~80 % of the screen height (small
  phones showed no task at all without scrolling); now it starts at
  ~33 % and five to six tasks are immediately visible. Desktop and
  landscape layouts are unchanged.

### 📸 Documentation refresh

- All 29 documentation screenshots regenerated from a fresh, faketime-pinned
  demo instance (English, dark mode) — they now show the current UI including
  the mobile disclosure design, the tidied desktop rows and the adopt dialog's
  responsible-user picker. FEATURES.md gained a Mobile section; the
  Suggested-Setups prose now defers to the generated INTEGRATIONS.md instead
  of a hand-maintained (and stale) integration list; README counts corrected
  (41 templates, 100 integrations / 190 signatures).

### 🖥️ Desktop: tidier task rows

- On wide screens the task-name column now sizes to its content and the
  label/user chips sit directly beside the name — the leftover width
  used to open a ragged hole in the middle of every row (name … gap …
  chips). Rows now read as a left description cluster and a right
  meta cluster (type / due / actions). Budget labels on very small
  phones stack uniformly instead of wrapping raggedly.

## [2.36.0] - 2026-07-19

### 📦 ZIP releases

- Releases now ship a `maintenance_supporter.zip` asset (built and
  attached automatically by CI) and `hacs.json` declares `zip_release`.
  HACS installs download just the integration instead of the whole
  repository archive — noticeably faster installs and updates — and the
  HACS store now shows a download counter. The three most recent
  releases were back-filled with assets.

### 🐛 Options-flow edit form: two save-blocking validation bugs

- With the advanced **schedule-time** flag enabled, saving the edit-task
  form without a time set always failed (HTTP 400): the field's empty
  default did not pass its own time validator. The empty value is now
  accepted — which also makes the documented "clear the time by leaving
  the field empty" path actually work.
- A task whose responsible user was stored as `null` — or pointed at a
  since-deleted HA user — likewise blocked the form from saving. The
  dropdown now falls back to "—" in both cases.

### 📖 New: supported-integrations reference

- `docs/INTEGRATIONS.md` lists every catalogued integration with its
  duties, trigger style and default interval — grouped by category.
  The page is GENERATED from the catalog and tripwire-tested, so it can
  never drift from what the code actually does.

### 📅 Next-dates preview in the classic config flow too

- The task-action menu of the HA-native options flow now shows the task's
  **next three due dates** (ISO, order-unambiguous) — the flow-side twin
  of the panel's live schedule preview. It re-renders after every
  schedule edit, so the effect of a change is visible immediately after
  saving. Both surfaces compute through the SAME engine helper
  (`preview_occurrences`), so they can never disagree.

### 🔥 Vaillant heating & Whirlpool washers

- **Vaillant (myVAILLANT)** joins the heating-pressure family — "Refill
  Heating Water" below 1 bar, from either the system- or device-level
  pressure sensor.
- **Whirlpool washers** get the tub-clean duty even though the
  integration has no cycle counter: the engine counts actual washing time
  (60 hours ≈ 30 typical cycles).

Catalog: **94 integrations / 174 verified signatures**.

### 🌡️ Haier hOn, four more car brands, pellet stoves, Wolf heating

- **Haier / Candy / Hoover (hOn)** — the most-requested integration from
  the community thread: purifier filter replacement and pre-filter
  cleaning by percentage, and washers get the tub-clean every 30 wash
  cycles from the lifetime counter.
- **Polestar, Ford (FordPass), Toyota and MG/SAIC** join the car lineup —
  **14 brands** now, service every 15,000 km and tire rotation every
  10,000 km from the odometer.
- **Palazzetti pellet stoves** propose emptying the ash pan every 100 kg
  of consumed pellets; **Wolf SmartSet** boilers join the
  heating-pressure family (refill below 1 bar).

Catalog: **92 integrations / 172 verified signatures**.

### 🔧 Interval audit against manufacturer guidance

- Every editorial default in the catalog was cross-checked against the
  manufacturers' own maintenance guidance. Three came back adrift and were
  corrected for NEW adoptions (existing tasks keep their configured
  values): **AC filter cleaning** 250 → 100 runtime-hours (Daikin says
  every 2 weeks), **lock cylinder lubrication** 500 → 2,000 cycles (Nuki
  says annually), **rail/rod lubrication** 500 → 200 print-hours
  (Prusa's official interval).
- Validated as-is with sources now cited in the catalog: mower blades
  100 h (Husqvarna: every 2 months), espresso backflush ~100 shots
  (4-6 weeks), robot-vacuum cleaning cadences (Roborock: biweekly),
  litter-box wash 150 cycles (Whisker: every 1-3 months), tire rotation
  10,000 km (Tesla: 6,250 mi), brush head 6 brushing-hours (Oral-B:
  3 months), STARKVIND (IKEA's own 259,200-minute budget).

### 🧂 Water softeners & humidifier wicks

- **BWT Perla** and **EcoWater** softeners propose "Refill Softener Salt"
  from the salt reserve — whichever your unit reports (percent or days of
  salt left), refilling resolves the task automatically.
- **Philips humidifiers** (CoAP) get the evaporation-wick replacement,
  percent- or hour-based like the filters.

Catalog: **85 integrations / 159 verified signatures**.

### 🪥 Oral-B toothbrushes

- The engine now counts your actual **brushing time** on the toothbrush's
  state — "Replace Brush Head" comes due after 6 hours of brushing, which
  is the dentist's three months at twice two minutes a day. (SmartTub spa
  reminders turned out to be problem-class sensors — the adopt-problem-
  sensors surface already covers them.)

Catalog: **83 integrations / 153 verified signatures**.

## [2.35.0] - 2026-07-19

### 💨 Philips air purifiers & IKEA STARKVIND

- **Philips purifiers** (CoAP integration) propose pre-filter cleaning and
  HEPA/carbon/NanoProtect replacement — whether your model reports filter
  life in percent or hours, the right trigger is wired automatically.
- **IKEA STARKVIND** (via DIRIGERA) proposes the filter change after
  IKEA's own 6-month runtime budget (259,200 minutes) elapses.

Catalog: **82 integrations / 152 verified signatures**.

### 🔥 Ten more integrations — boilers, ventilation, espresso, pets, Klipper

- **Heating water pressure** joins four more ways: the generic **OpenTherm
  Gateway** (works with every OpenTherm boiler), **Plugwise** (Anna/Adam),
  **Intergas InComfort** and **ATAG One** all propose "Refill Heating
  Water" when the loop drops below 1 bar — topping up resolves the task.
- **Ventilation (HRV) filters**: **Zehnder ComfoAirQ** and **Renson Endura
  Delta** propose the filter change when fewer than 7 days remain on the
  device's own countdown.
- **Levoit air purifiers** (VeSync) propose "Replace Filter" from the
  filter-life percentage.
- **La Marzocco espresso machines** get two duties from the lifetime shot
  counter: backflush the group every ~100 shots and replace the water
  filter every ~1000 (editorial defaults).
- **PetKit** feeders propose desiccant replacement (≤ 2 days left) and
  fountains the water-filter change; **Klipper printers via Moonraker**
  propose a nozzle change every ~1000 m of filament.

Catalog: **80 integrations / 147 verified signatures**; all upstream drift
probes green.

## [2.34.1] - 2026-07-19

### 🌐 Fixed: Polish, Czech and Swedish date formats

- Dates for the `pl`, `cs` and `sv` UI languages silently fell back to the
  US format (a Polish user saw `01/09/2027` instead of `09.01.2027`) — the
  three locales were missing from the language→locale map. Found by a live
  multi-language render check, which is now a kept script
  (`e2e/live-i18n-spotcheck.mjs`): it renders the panel in six languages
  via the real user-language setting and compares the new-feature strings
  and date formats against the shipped locale files.

## [2.34.0] - 2026-07-19

### 📅 Live schedule preview — your next three dates (#83)

- While editing a task's schedule, the dialog now shows the **next three
  concrete occurrences** the current settings produce — weekday-prefixed
  ("Sat 01/09/2027"), updating live as you change fields, with the
  schedule time appended and an "assuming on-time completion" note on
  completion-anchored intervals. Finite series show where they end;
  manual schedules show nothing.
- The dates come from the REAL scheduling engine via a new read-only
  `schedule/preview` WebSocket command — never a frontend
  reimplementation, so season windows, business-day rolls, ±offsets and
  series ends are always exact.

### 🐛 Fixed: seasonal window now preserves calendar patterns

- A calendar-pattern task (e.g. "2nd Saturday") with a seasonal window
  came due on the **1st** of the next active month instead of its pattern
  date — a "2nd Saturday of Jan+Jul" setup fired on Jan 1st. The seasonal
  roll now recomputes the pattern inside the active month (Sat Jan 9th),
  searching onward when a month lacks the pattern (e.g. a 5th Tuesday).
  Interval schedules keep the documented roll to the month's 1st.

## [2.33.0] - 2026-07-19

### 💰 Spent totals visible without a budget maximum (#104)

- With budget tracking enabled but no monthly/yearly maximum configured,
  the dashboard showed nothing — the spent money was only discoverable in
  per-object details. The dashboard now shows plain **spent lines**
  ("Monthly: 9.00 €") whenever a maximum isn't set; a configured maximum
  keeps the classic progress bar. Mixed setups show one of each.

## [2.32.2] - 2026-07-19

### 🎯 Suggested setups: pick the target object (#105)

- Every row in the Suggested-setups dialog now has a **target picker**: keep
  the default (the device-bound object, or creating a new one) or adopt the
  tasks **into any existing object** — no more duplicate objects when you
  had already created one for the device by hand.
- Adopting into an object that wasn't device-linked yet also **binds the
  device to it**, so model-aware suggestions and future discovery target
  that object from then on.

## [2.32.1] - 2026-07-18

### ⏱️ Runtime "active states" now configurable in the UI (#103)

- Runtime triggers (single and inside compound conditions) get an **"Active
  states"** field in the task dialog — devices reporting e.g. `mowing`,
  `cleaning` or `printing` instead of `on` can now be tracked without
  editing the configuration file. Empty = the default `on`.
- This also fixes a silent data-loss on edit: the dialog rebuilt the
  trigger on save **without** `trigger_on_states`, so merely renaming an
  adopted mower/vacuum task reset its active states to `on` and stopped
  the runtime accumulation. Adopted values now hydrate into the field and
  survive the roundtrip.

### 🔤 State-change matching is now case-insensitive

- The state-change trigger compared from/to states case-sensitively while
  the two editors normalized differently (the options flow lowercased on
  save, the panel kept your casing) — "Full" typed in the panel never
  matched a device reporting `full`, and a flow-saved `home` never matched
  an input_select reporting "Home". Matching now ignores case and padding
  on both sides, like the runtime trigger's active states always did.

### 🔒 Trigger-config surfaces can no longer drift apart

- A follow-up audit of the #103 class found three more silent-loss gaps and
  closed them: the **compound editor** dropped per-condition attribute,
  start value and entity logic on save (they now travel through a
  passthrough untouched, even without form fields), and the **options
  flow** dropped a task's counting start value when editing its trigger
  (now carried over, like the recovery flag).
- New parity tripwires pin the closure permanently: every WS-allowlisted
  trigger key must be known to the panel dialog AND the options flow, and
  the suggested-setups catalog may only emit allowlisted keys — a future
  field that misses one of the surfaces fails CI instead of silently
  losing data.

### 🌐 Translation-completeness audit — 13 stuck keys fixed in 16 languages

- A full audit across all i18n surfaces (frontend locales ×18, backend
  translations ×18 + strings.json, template/signature catalog ×17,
  notification texts ×18) found **13 frontend keys that were only ever
  translated into German** — recurrence extras (last day / business day /
  offset), extra reminder leads, warranty-reminder settings, shared-with
  rotation, labels help and earliest-completion. All 13 are now translated
  in the remaining 16 languages (208 new strings).
- The audit is now a repo script (`scripts/audit_translations.py`) checking
  key parity, empty values, placeholder parity and English-stuck values —
  with an audited allowlist for genuine cognates ("Filter"/"Service").

## [2.32.0] - 2026-07-18

### 🚗 Start value for km/usage tasks — "the last service was at X" (#102)

- Delta-counter tasks can now start counting from a reading you provide
  instead of the value at creation. In the **Suggested setups** dialog every
  km/usage duty gets an optional *"reading at last service"* field — a car
  at 27,000 km whose last service was at 12,000 km comes due immediately,
  as it should. In the **task dialog** the same start value is editable on
  any delta-mode counter trigger (leave empty to count from the current
  reading). Editing it re-anchors the counting; all 18 languages. When
  editing an existing task the dialog shows the **currently effective start
  value** (the live counting anchor, which moves on each completion) and
  clarifies that an empty field keeps the existing counting.

### 🚗 Fixed: fresh km/usage tasks no longer look overdue (#102)

- A freshly adopted interval task on a lifetime counter (e.g. a 27,000 km
  odometer with a 15,000 km service interval) briefly rendered its progress
  as the RAW counter against the target — a full red "27000 / 15000 km" bar
  that read as "overdue, counting from zero". Three-part fix: the baseline
  now reaches the panel within seconds of adoption, the delta-mode progress
  bar never falls back to the raw lifetime value, and a completion's
  re-baseline can no longer be lost across a Home Assistant restart on
  wear-counter tasks (which would have re-triggered the just-completed
  task).

### ❄️ Air conditioners count their real running time

- The runtime trigger can now watch an **attribute** instead of the state:
  it accumulates only while e.g. `hvac_action` reports actual
  cooling/heating — a thermostat merely set to "cool" does not count.
- **Daikin and Gree** air conditioners propose "Filter Cleaning" every
  250 hours of real compressor/fan runtime.
- **Shark IQ and TP-Link Tapo** robot vacuums (no consumable sensors
  upstream) get engine-counted filter and main-brush duties.

### 🧹 Engine-counted duties for sensor-less devices — incl. Valetudo

- Vacuums whose integrations expose **no consumable sensors at all** now get
  engine-counted cleaning-time duties (filter 15 h, main brush 30 h):
  **Roomba** (plus "Empty Dustbin" while its bin-full flag is on), **Neato,
  ROMY, Tuya, SwitchBot and SmartThings vacuums** — and **MQTT vacuums,
  which finally covers Valetudo**, plus MQTT lawn mowers (OpenMower).
- **OctoPrint and PrusaLink** printers accumulate print time on their
  printing state: rail/rod lubrication every 500 print-hours.

### 🐈 Litter-Robot, more cars, more locks — the category sweep

- **Litter-Robot** gets three duties: **empty the waste drawer** when its
  level passes 90 % (auto-resolves on emptying), **refill litter** when the
  level runs low (LR4/5), and **wash the box** every 150 cycles.
- **Subaru and Volvo** join the car lineup (now ten brands); **OpenEVSE**
  joins the wallboxes; the **BLE Automower** gets engine-counted blade and
  undercarriage duties; and six more lock integrations (Schlage, Sesame,
  Yale/August BLE, dormakaba dKey, deCONZ, Homematic KeyMatic) join the
  cycle-count family.

### 🌊 Maytronics Dolphin pool robots

- Dolphin pool cleaners propose **"Filter Cleaning" when the filter-bag
  sensor reports full** — emptying the bag resolves the task automatically.

### 🚗 VW Group via EU Data Act

- **VW, Audi, Škoda, SEAT, Cupra and Bentley** join the car lineup through
  the new EU-Data-Act portal integration (`vw_eu_data_act`) — service every
  15,000 km and tire rotation every 10,000 km from the official mileage
  data. (The unofficial WeConnect APIs were locked down upstream; this is
  the legal, read-only path.)

### 🐛 Fixes (user-reported on v2.31.0)

- **Suggested-setups dialog shows task names in your language** — the
  proposal chips displayed the English catalog names ("Replace Filter")
  even on a German instance; discovery now delivers the localized name and
  the dialog renders it.
- **Applying a template twice no longer fails silently** — creating e.g. the
  Washing Machine template while an object named "Waschmaschine" already
  exists errored with only a generic toast (the Car template worked because
  no "Auto" existed). Duplicate names now auto-number: "Waschmaschine 2",
  "3", … — which also makes owning three litter boxes a two-click affair.

## [2.31.0] - 2026-07-18

> One release later, the suggested-setups catalog stands at **45 integrations
> / 91 task-signatures across nine trigger styles** (v2.30: 27/70/7) and the
> template catalog at **41 templates in 8 categories** — this wave was driven
> by holding a real production instance against the catalog. Still **Beta**;
> missed devices → [Discussion #101](https://github.com/iluebbe/maintenance_supporter/discussions/101).

### 🌐 Localization completeness

- All six partially localized template-category names (Vehicle, Home & HVAC,
  Pool, Appliances, Pets, Tech & IT) now carry all 18 languages — previously
  eight languages silently fell back to English. A tripwire keeps every
  future category complete. All 209 template/signature strings verified
  complete ×17.


### 🔐 Locks by cycle count — and more wallboxes (incl. Matter)

- **Door locks wear by cycles, not by calendar**: "Lubricate Cylinder" every
  **500 locking cycles** — the engine counts the transitions itself (no wear
  sensor needed); completing the task restarts the count. Covered lock ways:
  **Nuki, Tedee, August, Yale, SwitchBot, LOQED, Homematic IP — and the four
  big transports: Matter, Z-Wave, Zigbee (ZHA) and MQTT/Zigbee2MQTT**, so
  virtually every smart lock qualifies regardless of vendor.
- **KEBA** and **go-e** wallboxes join Easee: cable/plug inspection every
  5,000 kWh of delivered energy (go-e's native watt-hours are converted
  automatically). TrueNAS was checked and exposes no usable percent metric
  yet (bytes-only) — documented for re-checking.

### 🐾💻 Two new template categories — Pets and Tech & IT (catalog 41)

- **Pets**: the Cat Litter Box template (scoop, litter change, wash — with a
  mild-soap note). **Tech & IT**: Printer (nozzle check, maintenance box),
  Smart Lock (battery, cylinder lubricant note, recalibration), EV Wallbox
  (**RCD test twice a year** — it only protects if it still trips — plus
  cable inspection), Home Server / NAS (**backup-restore test**, disk health,
  storage cleanup, firmware, dusting) and Security Camera (lens, mounting,
  firmware). Plus **Fitness Equipment** (wipe-down, bolts, belt/chain
  lubrication) under Household and a **Garden Pond** template (filter, water
  test, autumn leaf net, winterizing) — pond ≠ pool. Template catalog
  33 → **41**, all fully localized.

### 🗄️ NAS, wallbox & boiler — signatures from real-world registries

- **Synology and QNAP NAS**: "Storage Cleanup" fires while a volume sits
  above **85 % used** and resolves itself once the cleanup brings it back
  down. Their disk-health thresholds (shipped as `safety` binaries) are now
  adoptable too: **problem-sensor adoption accepts `safety` and `tamper`**
  classes alongside `problem`.
- **Easee wallboxes**: "Inspect Cable and Plug" every **5,000 kWh** of
  delivered lifetime energy.
- **Bosch/Buderus heating** (bosch-thermostat component): "Refill Heating
  Water" when the loop pressure drops below **1 bar** — topping up resolves
  the task. Its dynamically named, unprefixed entities required a fourth
  matcher pattern (exact object-id).
- Two new trigger styles complete the measurement pair: `alert_above` (fires
  while a value is high) and `value_below` (fires while it is low) — both
  auto-resolving, because the maintenance genuinely moves the value.

### 🖨️ Model-aware Bambu Lab maintenance

- The proposals now follow the **printer model** (Bambu's maintenance guides
  per series): CoreXY machines (X1/P1S/P1P) get **"Clean Carbon Rods" every
  100 print-hours**, the A1 bed-slingers get **"Replace Purge Wiper" every
  300 print-hours** — on top of the generic lubrication task and the
  enclosed-model chamber filter.
- **AMS units** (their own devices in Home Assistant) propose **"Replace
  Desiccant"** driven by their **measured humidity**: the task fires while
  humidity sits above 40 % and resolves itself when fresh desiccant pulls it
  back down. The AMS Lite — which has no desiccant compartment — is
  correctly excluded.

## [2.30.0] - 2026-07-18

> The suggested-setups catalog grows from 19 to **27 integrations / 70
> task-signatures across six trigger styles** in this release — including a
> style for devices that expose no counters at all (the engine measures usage
> itself), device-type-aware proposals, multi-duty sensors, and a weekly
> upstream drift watchdog. Still **Beta**: reports of missed devices are very
> welcome in [Discussion #101](https://github.com/iluebbe/maintenance_supporter/discussions/101).

### 🚫 No duplicate proposals — precise per-device, per-duty suppression

- Suggested setups never re-propose what you already have, at the right
  granularity: suppression works **per entity** (a second identical vacuum
  keeps being proposed after you adopt the first) and now also **per duty
  name** on the device-bound object — a manually created calendar task like
  "Filter ersetzen" (which watches no sensor) suppresses the equivalent
  proposal in **any catalog language**, both in the discovery list and as an
  adopt-time safety net.

### 🧹 Five more integrations — Dyson, Dreo, WeBack, Electrolux/AEG, Mercedes

- **Dyson** purifiers/fans (HACS `hass_dyson`): HEPA and carbon filter life
  (both %) feed one any-low filter-replacement task. **Dreo** humidifiers and
  **Electrolux/AEG** purifiers: filter life %. **Mercedes-Benz**
  (`mbapi2020`): service every 15,000 km and tire rotation every 10,000 km by
  odometer. **WeBack** vacuums expose no sensors at all — the engine
  accumulates cleaning time on the vacuum entity and proposes filter cleaning
  (15 h) and main-brush cleaning (30 h) instead.
- Researched negative: `daikin_onecta` currently exposes no filter/maintenance
  indicator (re-checked when upstream grows one).

### 🎯 Device-type-aware suggestions — washer tub clean, printer chamber filter

- Signatures can now gate on the **appliance type**: via type-identifying
  sibling entities or the device registry's model string. Two new proposals
  use it: **Miele washers** get "Clean Tub" every 60 accumulated wash-hours
  (the engine counts the `in_use` time; dishwashers with the identical status
  sensor are correctly excluded), and **enclosed Bambu Lab printers**
  (X1C/X1E/P1S/H2) get "Replace Filter" every 300 print-hours for the
  activated-carbon chamber filter — an open-frame A1 next to an X1C is left
  alone.

### 🔩 More duties from the same sensors — undercarriage, contacts, tires

- One source sensor can now back **several maintenance duties**: all four
  mower integrations additionally propose **"Clean Undercarriage" every 25
  mowing-hours** (Husqvarna from its cutting-time statistic, Landroid from
  total runtime, Gardena and Navimow from the same hours source as the blade
  task), Husqvarna adds **"Clean Charging Contacts" every 100 docking
  cycles**, and all three car integrations add **"Tire Rotation" every
  10,000 km** alongside the 15,000 km service — each duty with its own
  re-baselining interval.

### 🛡️ Catalog governance — weekly upstream drift watchdog

- The signature catalog now has an automated freshness check: a **weekly
  GitHub Action** verifies that every integration's signature keys still
  exist in the upstream source they were verified against, and files a
  drift issue when something changed upstream (never blocking regular CI).
  A tripwire keeps the probe list in exact sync with the catalog. Adopted
  tasks were already protected at runtime: the `missing_trigger_entity`
  Repair surfaces a vanished trigger entity natively in Home Assistant.
- Full catalog re-audit against the (new) evaluation scheme: all 22
  integrations confirmed to use the most direct available signal per duty
  (results in the research doc).

### 🌿 Mower blades by mowing hours — Gardena Sileno & Segway Navimow

- **Gardena Smart System** mowers propose "Replace Blades" every **100
  operating hours** from their lifetime mowing-hours counter — completing the
  task re-baselines, so the next change is due 100 mowing-hours after yours.
- **Segway Navimow** exposes no usage counter at all — so the engine now
  **accumulates the mowing time itself**: the new `runtime_hours` signature
  style watches the mower's state entity, counts the hours it spends
  `mowing` (restart-safe, paused while unavailable) and fires after 100
  accumulated hours. Completing the task resets the count. This unlocks
  suggested setups for any device that reports only a state, no counters.

### 🫧 Miele suggested setups — real fill levels

- **Miele** (core) appliances now propose refill tasks from their **percent
  fill-level sensors** — dishwasher salt, rinse aid and PowerDisk, and the
  washer's TwinDos detergent containers (both reservoirs feed one any-low
  "Refill Detergent" task). Unlike event-style integrations these are true
  percentages, so the task fires below 10 % and resolves itself on refill.
  The coffee-system descaling/degreasing counters count *performed*
  maintenance and are deliberately not cataloged.

## [2.29.0] - 2026-07-18

> **Suggested setups is a Beta feature.** The signature catalog (now 19
> integrations / 48 task-signatures) is verified against each integration's
> source code, but real-world device variety is large. If your device isn't
> discovered or a consumable sensor is missing, please tell us in the
> discussions — the catalog grows with your reports.

### ⏱️ Usage-interval suggested setups (Bambu Lab, ViCare service hours)

- **New `usage_delta` signature direction** — lifetime counters that never
  reset (printer usage hours, boiler burner hours) now wire a **delta counter
  trigger**: the task fires every N hours of accumulated use since it was last
  completed, and completing it re-baselines the counter.
- **Bambu Lab** printers propose "Lubricate Rails and Rods" every 500
  print-hours from `total_usage_hours`; **ViCare** boilers and heat pumps
  propose "Annual Inspection" every 2,000 operating hours from their
  burner/compressor-hours counters.
- **Car service by mileage** — **Hyundai/Kia Connect**, the **Tesla** HACS
  integration and **Renault** propose "Annual Service" every 15,000 km from
  the odometer, unit-aware (a miles odometer gets the converted target).
  Completing the service re-baselines, so the next one is due 15,000 km after
  *your* service, not at a fixed odometer mark.

### 🖨️ 3D Printer template + Midea & Xiaomi Home suggested setups

- **New "3D Printer" template** (catalog 33) — print-bed cleaning (isopropyl
  note), nozzle service, rail/rod lubrication (lubricant-spec note), belt
  tension, filament drying (hygroscopic-materials note). Researched against
  the Bambu Lab integration: filament remaining is an attribute (spool
  consumption, not device wear) and the HMS problem sensors already work via
  *Adopt problem sensors* — the calendar template covers the rest, and the
  printer's lifetime usage-hours counter drives the new usage-interval
  signature above.
- **Midea (LAN)** (HACS `midea_ac_lan`) — water-purifier filter stages
  (`filter1/2/3_life`, one any-low task) and the percent filter on other
  device types now propose filter-replacement tasks. The filter-cleaning
  reminder binaries (dehumidifiers, fresh-air units, AC dust alert) already
  surface through problem-sensor adoption.
- **Xiaomi Home** (official `xiaomi_home`) — same filter/brush percent
  signatures as Xiaomi MIoT. Its entities embed the property name mid-id with
  a `_p_…` tail and set no translation key, so the signature matcher gained a
  third matching pattern for exactly that shape.

### 🌬️ Xiaomi MIoT suggested setups (air purifiers, humidifiers, vacuums)

- **Xiaomi MIoT** (HACS `xiaomi_miot`, one of the most-installed custom
  integrations) appliances now propose maintenance tasks from their
  *filter life* and *brush life* percent sensors — air purifiers, humidifiers,
  water purifiers and robot vacuums. Matched by the MIoT spec property name, so
  it works across the whole generic device family in one entry.

### 🍽️ Home Connect suggested setups + a state-recovery fix

- **Home Connect (Bosch/Siemens/Neff/Gaggenau)** appliances now propose
  maintenance tasks from their **event sensors**: dishwasher *salt* / *rinse
  aid* nearly-empty, coffee-machine *descale* / *clean*, and cooker-hood
  *grease-filter* saturation. These are `present`/`off` state events (not
  percent or countdown values), so they wire a **state latch** that activates
  when the event appears and auto-completes when the appliance clears it.
- **Fix — auto-complete on recovery for state triggers.** Single-shot state
  triggers (adopted **problem sensors** and the new Home Connect events)
  previously latched on and **never auto-completed** when the alert cleared —
  the recovery hook only ran on the numeric-threshold path. They now recover
  correctly: leaving the alert state clears the task and, when opted in,
  records the completion. A latch whose alert cleared while Home Assistant was
  down is reconciled to inactive on startup without a phantom completion.

### 🤖 Robot Lawn Mower template + more suggested-setup signatures

- **New "Robot Lawn Mower" template** (catalog 32) — blade replacement (with a
  blade-usage-sensor hint), undercarriage cleaning, charging-contact cleaning,
  and a winter-storage task with a frost/battery note. Fully localized.
- **Ecovacs suggested setups** — the per-consumable *remaining lifespan %*
  entities (main/side brush, filter, dust bag, mop pads) map to replacement
  tasks; the **GOAT robotic mowers** are covered too via their blade lifespan.
  Verified against core `ecovacs/sensor.py` + the deebot LifeSpan enum.

### 🌱 New `usage_above` signature direction — wear counters that count up

- Some devices report a wear counter that **counts up since the last
  replacement** instead of a countdown. The new `usage_above` direction wires a
  **delta counter from a zero baseline** (default 100 usage-hours, converted
  into the entity's live unit): absolute wear semantics at adoption, the task
  auto-resolves when the counter is reset on the device after the swap — and
  completing the task manually re-baselines instead of immediately re-firing
  while the device counter still reads high.
- **Husqvarna Automower** (`cutting_blade_usage_time`) and **Worx Landroid**
  (`blade_runtime_current`) blade counters now propose a "Replace Blades" task.
  Both source-verified.

### 🔧 Suggested setups: kitchen & heating filters (LG ThinQ, ViCare)

- **LG ThinQ** (core `lg_thinq`) — AC filter (hours-remaining), air-purifier and
  RAC filters (percent-remaining), and refrigerator water filters now propose
  filter-replacement tasks. LG reuses one entity id for both an hours and a
  percent variant, so discovery now routes each sensor to the right threshold
  **by its unit**.
- **LG ThinQ via SmartThinQ** (HACS `smartthinq_sensors`) — the same filters
  plus the **washer tub-clean counter** (a "Clean Tub" `usage_above` task that
  resolves when the machine runs a tub-clean course).
- **Viessmann ViCare** — the ventilation-unit filter countdown
  (`filter_remaining_hours`) proposes a filter-replacement task, the first
  heating-domain signature. Boiler burner/compressor hours are lifetime
  counters with no reset and are deliberately **not** cataloged — a yearly
  heating-service template covers that instead.
- Home Connect (Bosch/Siemens) was researched and **declined**: its
  consumable signals are lifetime counters without reset or transient event
  sensors, neither of which fits a threshold signature.

## [2.28.0] - 2026-07-17

### 🎙️ Four more voice intents — including grounded task guidance

- **"How do I do the pump service?"** — the new
  `MaintenanceSupporterTaskInstructions` intent answers **strictly from what
  is stored on the task**: notes, checklist steps, linked documents with
  their per-task page hint (*"Pump manual, page 12"*), the required spare
  parts with storage location and live stock, and whether a documentation
  link is on file. **Grounded by design:** when a task has none of these,
  the intent says so and asks whether you want general, non-verified advice
  instead — an LLM assistant relays that question rather than inventing
  steps and presenting them as your stored procedure.
- **"When is the oil change due?"** (`MaintenanceSupporterTaskDue`),
  **"Snooze the oil change"** (`MaintenanceSupporterSnoozeTask` — mutes the
  reminders for the configured snooze duration, schedule untouched) and
  **"How many water filters do we have left?"**
  (`MaintenanceSupporterPartStock` — live stock, storage location, and a
  reorder-threshold warning).
- LLM-based Assist pipelines pick all of them up automatically as tools in
  any language; the shipped `assist/custom_sentences/` files (en/de) cover
  the classic sentence agent. Responses localised (en/de).

### 🗂️ Template gallery folds — and two more garden templates (Discussion #85)

- **The template-gallery groups in Settings are now collapsed by default** —
  six compact header rows with the category icon, an enabled/total count and
  the per-group toggle-all; click a header to expand just the group you're
  curating. Keeps the settings page short as the catalog grows.
- **Lawn Care** (mowing with a seasonal-window hint, watering with a
  sensor-trigger hint, fertilising, scarifying, aerating, overseeding,
  weeding) and **Hedge Care** (trimming with a nesting-birds note, watering,
  fertilising, mulching) join Garden & Outdoor — catalog 29 → 31, fully
  localized. Thanks @Linelore!

### 📱 Responsive: dialogs fit small phones

- The **Suggested setups**, **Adopt problem sensors** and **Group** dialogs
  kept a 360 px minimum width that pushed them past the viewport edge on
  small phones — the minimum now caps at the screen width. Found by the
  extended responsive sweep, which now also covers the panel's detail
  surfaces (object/task view, complete/task/setups dialogs) besides the
  overview tabs.

### 🧩 Pick the parts actually used when completing (#99)

- **The complete dialog now lists the object's spare parts as an editable
  "Parts used this time" selection** — prefilled from the task's fixed
  links, but adjustable per completion: tick the filter you actually
  replaced (quantities take decimals), untick everything when nothing was
  used. An explicit selection **replaces** the automatic deduction, so
  consumables that are used "as needed" no longer have to hang permanently
  on the task. The history entry records what was used (name + quantity).
  Works in the panel and on the Lovelace card; QR quick-complete and the
  To-do checkbox keep the automatic behaviour.
- **Deleting a spare part now asks for confirmation** — it drops stock
  tracking, task links and any open buy reminder, which is destructive
  enough to warrant the extra click.

### 🧴 Decimal consumable quantities (Discussion #98)

- **Spare-part stock, consumption and restock amounts now accept decimals** —
  a job that uses half a can of cleaning spray records `0.5`, the shelf can
  hold `2.5` cans, and the reorder threshold compares fractionally. This
  keeps the *can* as the natural unit (price stays 4.99 per can) instead of
  forcing a millilitre workaround that broke on price precision. Quantities
  round to 2 decimals, whole numbers stay whole, and everything rides
  through the buy-task loop, stock sensors, export/import and the part-stock
  voice intent unchanged.

### 🔌 Suggested setups — integrations with sensor triggers pre-wired

- **A new "Suggested setups" button** discovers devices of supported
  integrations whose consumable sensors can drive maintenance tasks —
  **Roborock, Xiaomi Miio and Dreame vacuums** (main/side brush, filter,
  sensors), **IPP and Brother printers** (ink/toner, drum, belt, fuser) —
  and sets them up in one click: the object is bound to the device and every
  task arrives with its **sensor threshold trigger pre-wired** (below 24 h
  of consumable left, or below 10 % remaining, unit-aware). Replacing the
  consumable resolves the task automatically, like a cleared problem sensor.
- **Every signature is verified against the integration's source code** —
  the catalog records where, and a tripwire test enforces both the source
  reference and full 18-language coverage of the task names. Discovery
  never proposes entities that are already wired to a task, and adoption
  re-runs the matching server-side so the wiring can't be spoofed by a
  client.

## [2.27.0] - 2026-07-15

### 🧰 Nine new object templates (Discussion #85 wishlist)

- **The template gallery grows from 14 to 23**, straight from the community
  wishlist: **Drinking Water Filter** (reverse osmosis — per-cartridge
  replacement cycles + yearly housing sanitising), **Espresso Machine**
  (descaling with a water-hardness note, backflush, water filter, group
  gasket), **Kitchen Knives** (sharpening + honing), **Houseplants**
  (watering / fertilizing / repotting check), **Bathroom Exhaust Fan**,
  **Lawn Irrigation System** and **Pressure Washer** (both with
  winterization tasks whose notes explain how a sensor-based threshold
  trigger below 3 °C makes the reminder **frost-aware** instead of purely
  calendar-based), plus **Robot Vacuum** and **Mopping Robot Vacuum** with
  their distinct task sets. All names, tasks and notes are localized into
  all 18 languages, and every template can be hidden via the gallery
  curation toggles as usual.
- **Template gallery moved to the end of the Settings page** — the
  frequently-tuned sections (notifications, budget, archive) now come first;
  the set-once gallery toggles live at the bottom.

### 🐛 Dates follow the Home Assistant date-format setting (#97)

- **Due dates, history timestamps and every other date now honour the HA
  profile settings** *Date format* (dd/mm/yyyy, mm/dd/yyyy, ISO, system) and
  *Time format* (12 h / 24 h). Previously the format was derived from the UI
  language alone — an English UI always showed mm/dd/yyyy even with
  dd/mm/yyyy configured in the profile. "Automatic (use language)" keeps the
  previous behaviour, so nothing changes unless you've set a format.

### 🗂️ Template catalog clustered into 6 groups + six more templates

- **The catalog is now organised into six top-level groups** so it stays
  scannable as it grows: *Vehicle*, *Home & HVAC*, **Household & Routines**
  (new), **Garden & Outdoor** (new — split out of the former "Pool & Garden"),
  *Pool*, *Appliances*. Both "From template" pickers (panel and config flow)
  section by these groups, and the Settings **template gallery is clustered
  under group headers** with an enabled-count and a per-group **toggle-all**
  — no pool? One click hides both pool templates.
- **Six more templates (catalog 23 → 29):** **Bathroom** (clean bathroom,
  change towels, refill soap dispensers, wash bath mats, check silicone
  seals), **Bedroom** (change bed linen, rotate mattress, wash pillows &
  duvets), **Kitchen** (clean refrigerator, defrost freezer, range-hood
  filter, oven cleaning), **Smoke & CO Detectors** (monthly test, yearly
  batteries, 10-year replacement note), **E-Bike** (battery-care check with
  a 30–80 % storage note, chain, tires, brakes, annual service) and **House
  Exterior** (gutters, roof inspection, windows). All localized into all 18
  languages, all curatable.

### 📱 Responsive fixes (device sweep: phones, iPad mini/10.2/Pro, Android tablets)

- **All five KPI counters now fit on phones.** The header stats grid kept a
  fixed per-item minimum on small screens, so the fifth KPI (*Triggered*)
  slid off the right edge with no visible hint (the pane silently scrolled
  sideways). The tracks now compress and labels wrap to a second line —
  verified down to 360 px wide.
- **The task-list filter bar stays readable on tablets.** With six filter
  dropdowns plus action buttons the single-line bar compressed the selects
  into unreadable stubs ("— No v…", "Al…") on iPad-class widths. The bar now
  wraps at every width and each dropdown keeps a readability floor — buttons
  flow onto their own line instead.

## [2.26.0] - 2026-07-14

### 🏷️ Label filter + view-scoped notification routing

- **Filter the panel task list by label.** A new Label dropdown in the filter
  bar (shown once any task carries a label) narrows the list to one label, and
  **saved views capture it** alongside status/user/sort/group — so *"Garden"*
  can literally be the view that filters on the `garden` label.
- **Route notifications through a saved view.** A new global setting,
  `notify_scope_view_id` (Settings → Notifications → *"Notify only for view"*),
  restricts all status-change reminders to tasks matching the selected view's
  **label and user filters** — e.g. only notify about tasks in view *"Garden"*.
  Display-only dimensions of the view (status, sorting, grouping, archived) are
  ignored, the *"current user"* sentinel means no user restriction, and a
  deleted view falls back to notifying for everything rather than going silent.
- **Scope the Lovelace card to a saved view.** New `view_id` card option (with
  a saved-view dropdown in the visual editor): the view's status/user/label
  filters apply **on top of** the card's own filters — *"the Garden view, as a
  card"*. The *"current user"* filter resolves against the logged-in user, and
  a deleted view degrades to "no view filter" instead of an empty card. This
  completes the saved-views roadmap item across all surfaces.

### 📎 Documents on spare parts

- **Attach documents to a spare part.** The paperclip on each part row opens
  the part's document list: link the object's existing documents (datasheet,
  receipt, compatibility list) to the part and open/download them right there —
  the same link/unlink flow tasks have had since 2.23. Part links ride the
  JSON export/import (ids remapped like task links), the documents archive,
  and **Replace object** (the successor's carried parts keep their datasheets).
  Read-only users can view and open, writers link/unlink.

### 📝 Notes survive un-adopting a problem sensor

- **Un-adopt → re-adopt no longer loses your notes.** Deleting an adopted
  problem-sensor task used to drop everything you'd written on it ("needs the
  small filter, reset via service menu"). The notes are now preserved keyed by
  the watched sensor and restored automatically when the same sensor is
  adopted again — even onto a different object. Consumed on restore, capped,
  and a no-op for ordinary (non-adopted) tasks.

### 🎙️ Voice & Assist intents

- **Query and complete maintenance by voice.** Two Assist intents:
  *"What maintenance is due?"* speaks the actionable tasks most-urgent-first
  (`MaintenanceSupporterListTasks`), and *"Complete the oil change"* records a
  **real completion** — history, rotation, part consumption and on-complete
  actions all fire, and the completion window is honoured
  (`MaintenanceSupporterCompleteTask`). The spoken task name is fuzzy-matched
  and may include the object (*"oil change on the car"*); ambiguous names get
  the candidate list read back instead of guessing. **LLM-based Assist
  pipelines pick both up automatically as tools in any language**; for the
  classic sentence agent, copy the shipped `assist/custom_sentences/` files
  (en/de) into your config. Responses are localised (en/de).

### ✨ Suggest a spare part when adopting a problem sensor

- **Adopting a problem sensor can now pre-link the matching spare part.** When
  the suggested target object already owns a part whose name matches the sensor
  (toner-low ↔ *Toner cartridge*), the adopt dialog shows it on the row and the
  created task carries it as its consumed part — completing the task then
  consumes/restocks the part, closing the problem → task → buy-part loop in one
  step. Conservative by design: only a meaningful shared name token matches
  (generic words like "problem"/"low" never do), and unknown part ids are
  dropped server-side.

## [2.25.0] - 2026-07-14

### 💱 New Zealand Dollar

- **NZD is now a selectable budget currency** (`NZ$`) — requested in #96. The
  symbol propagates everywhere like the other 17 currencies: KPIs, activity
  badges, history rows, cost inputs. (AUD has been available since 1.4.8.)

### ✨ Live "what happens next" hint on sensor triggers

- **The trigger form now explains itself against the live sensor.** While
  configuring a sensor-based task, an info hint below the trigger fields reads
  the bound entity's current state and spells out what will happen — e.g. *"The
  sensor reads 660 h right now. Counts from the current reading (660 h): due at
  760 h (+100 h), and the count restarts after each completion."* This clears
  the most common usage-meter confusion: a delta counter counts from the
  sensor's **current** reading (not from zero) and restarts after each
  completion. Covers threshold (current value vs above/below), counter
  (delta and absolute — with edit-mode wording, since an existing task's
  baseline is the last completion, not "now"), runtime and state-change
  triggers, honours a selected attribute, and appears in all 18 languages.

## [2.24.1] - 2026-07-13

### 🌍 Localization

- **All nine services are now translated in every language** — the task-CRUD
  services (`add_object`, `add_task`, `update_task`, `delete_task`,
  `list_tasks`, shipped in 2.19) showed English names/descriptions in the HA
  service UI regardless of language. They now carry full translations (name,
  description, every field) in all 18 languages, reusing the existing
  per-language terminology.

### 📝 Documentation

- Docs reconciled against the code: the **Saved filter views** feature section
  was added to FEATURES.md; stale WebSocket-command counts (59/49 → 72) and the
  service count (four → nine) corrected; the ARCHITECTURE command table now
  lists the problem-sensors and saved-views command families; the last two
  undocumented global settings (`disabled_template_ids`,
  `weekly_digest_enabled`) documented — CONFIGURATION.md now covers all 46.

## [2.24.0] - 2026-07-12

### 🛡️ Bug-audit fixes, round 2

- **Task times set via the Configure UI no longer collapse to midnight** — HA's
  time picker stores `HH:MM:SS`, but the calendar event, the next-due sensor and
  the same-day "overdue after HH:MM" refinement parsed only `HH:MM` and fell
  back to midnight on the extra seconds. All three now parse both formats and the
  Configure form normalises to `HH:MM`.
- **Non-Latin object names work** — a name in CJK/Cyrillic/emoji/punctuation
  slugified to an empty string, so a second such object collided on one id and
  aborted (discarding the tasks just entered). Names with no ASCII now fall back
  to a stable hash slug, so distinct names stay distinct.
- **Privacy: diagnostics redact more** — HA user UUIDs in `assignee_pool` and
  `admin_panel_user_ids` (and spare-part supplier/URL fields) are now redacted
  like `responsible_user_id`, and data-quality warnings reference task ids rather
  than names, so a diagnostics download pasted into a public issue leaks less.
- **A completion carrying a photo can't double-record** — the household
  double-tap guard was stamped only after the photo-link step, so two
  photo-completions of the same task in the same instant could both slip through
  (double rotation advance / part consume). The guard is now stamped up-front.
- **A paused object stays silent** — an event-driven auto-complete-on-recovery
  bypassed the pause gate and recorded a real completion when a paused object's
  sensor recovered. It now honours the pause like the periodic path.
- Hardening: imported history costs are scrubbed of `NaN`/`Infinity`/negative
  values (they'd poison budget totals); the status **chip** in the task-detail
  view got the same dark-text contrast fix as the badges (the tripwire now
  covers it); QR `base_url` is length-capped; `reading_unit` is CSV-escaped; an
  imported `product_url` is stored trimmed.

### 🛡️ Bug-audit fixes (correctness & hardening)

- **Documents-archive import is bomb-resistant** — the ZIP import decompressed
  each member fully into memory *before* the size cap was checked (and the
  manifest was read uncapped), so a small crafted archive could inflate to
  gigabytes and OOM Home Assistant. Members are now read through a bounded
  reader that never materialises past the remaining budget, the manifest is
  capped, and the entry count is bounded. The import also now writes back **only
  blobs a document references**, so an archive can't litter `/config` with
  orphan files that ride every backup.
- **Vacation mode now also silences *bundled* notifications** — the per-task
  path honoured vacation/exempt tasks, but the bundling path did not, so tasks
  you were away for still fired in a bundle. Silenced tasks are now filtered out
  before the bundle is formed (and no longer count toward its threshold).
- **A finished finite series can't be resurrected by a postpone** — postponing a
  task whose repeat-N-times / repeat-until had already ended re-armed it and
  flipped it back to "not done". The end condition is now checked before the
  per-occurrence override, and the override itself respects the end date.
- **Spare-part shopping links are scheme-checked** — a part's shopping/product
  URL is now rendered as a link only when it is `http(s)` (client), and a
  non-http(s) URL is dropped on JSON import (server), closing a stored-XSS gap
  via a crafted `javascript:` URL.
- Hardening: imported object pause/lineage fields are length-capped and the
  pause markers date-validated (a garbage `paused_at` no longer freezes an
  object invisibly); adopt-problem-sensors rolls back a freshly-created object
  if its task fails (no orphan); a hand-edited >50 saved-views list is no longer
  truncated on the next save; `area_id`/date columns are CSV-injection-escaped;
  the seasonal-overrides input is length-capped; and a couple of panel
  `localStorage` reads/writes are wrapped so private-mode browsers don't blank
  the panel.

### ♿ Dark-mode & contrast QA

- **Readable status badges on every theme** — the *Due Soon* (orange), *OK*
  (green) and *Archived* (grey) badges used white text at 2.2–2.8:1, below the
  3:1 WCAG floor for UI text. They now carry dark text (7.6–9.7:1), matching the
  calendar pills; the saturated *Overdue* / *Triggered* / *Paused* badges keep
  white (≥3.1:1). The *Triggered* badge colour is also now a theme token
  (`--deep-orange-color`) so it follows custom/dark themes like the others did.
  A rendering **contrast tripwire** (real-browser computed-style test) now fails
  the build if any status badge drops below 3:1.

### ✨ Saved filter views

- **Name a filter combination once, reapply it in one tap** — the panel task
  list gained a **Views** dropdown. Set the status / user / archived filters plus
  sort and group-by the way you want, then **Save current filters** under a name
  (e.g. "Kitchen overdue", "Unassigned this week"). Picking a view from the
  dropdown reapplies the whole combination; hand-editing any control clears the
  selection so the dropdown never lies. Views are **shared** across everyone who
  opens the panel (a household/team sees the same named views) and survive a
  restart. Manage (rename by re-saving, delete) from the same dialog. Three WS
  commands (`views/list` read, `views/save` + `views/delete` write); a view's id
  is a stable handle a later feature can route notifications to.

### ✨ Adopt problem sensors as tasks

- **Turn HA problem sensors into maintenance tasks** — many integrations expose
  `binary_sensor` entities with `device_class: problem` (printer errors, filter
  warnings, low-battery alerts). A new **Adopt problem sensors** button on the
  panel header discovers them, proposes a target object (the one already
  attached to the sensor's device, or a fresh one named after it), and — on an
  explicit selection — creates a task per sensor that **triggers while the
  problem is active and auto-completes when it clears**. So a one-off appliance
  fault lands in the same inbox, history and reminders as planned maintenance.
  Opt-in by design: discovery only proposes, adoption acts on your selection,
  and the integration's own per-task sensors are excluded so it can't adopt
  itself. Two WS commands (`problem_sensors/discover` read,
  `problem_sensors/adopt` write).

## [2.23.1] - 2026-07-11

### 📎 Documents under tasks

- **Task-linked documents survive a backup/restore** — a document linked to a
  task kept that link only in memory; the export/import (and the documents
  archive) dropped `task_ids`, so a restored manual reverted to object-level
  only. The links now round-trip: the old task ids are exported and **remapped
  onto the fresh task ids** on import (same mechanism as the spare-part links),
  and a same-instance archive restore keeps them too.
- **Paperclip badge on task rows** — each task row in the object view now shows
  how many documents are attached (the objects response carries a per-task
  `document_count`), so linked manuals are visible without opening the task.
- **Object view order** — the documents section now sits **below the task
  list** (Tasks → Documents → Parts), matching where the parts shelf already
  moved.

### ✨ New — flexible backup: selective export + a documents archive

- **Selective export** — the JSON, YAML and CSV exports now take an optional
  object selection (`entry_ids`), so you can move a single asset between
  installs instead of always exporting everything. Omitting the selection
  keeps the existing "export all" behaviour.
- **Documents archive (ZIP with file contents)** — the JSON/YAML/CSV backups
  carry settings only; document *file contents* rode the HA backup and went
  missing on a plain JSON import. A new admin-only archive
  (`GET`/`POST /api/maintenance_supporter/documents/archive`, fetched via a
  signed path) packs the uploaded files (content-addressed blobs) + a manifest
  into a ZIP and restores them — matching objects by id, then by name for a
  cross-instance restore, and idempotent on repeat. Pair it with a JSON export
  for a complete, portable backup. Both are reachable from **Settings →
  Import / Export** (object picker + *Download / Restore documents ZIP*).

### 🐛 Fixed (export/import completeness audit 2026-07-11)

- **Archived tasks came back ACTIVE after a backup/restore** — the JSON export
  and the importer both dropped `archived_at` / `archived_reason`, so a retired
  task reappeared as due/overdue on the restored copy. Both fields now
  round-trip; a new tripwire test keeps an archived task archived across
  export → import.
- **`created_at` now round-trips** — it is the fallback anchor for `next_due`
  when a task has no `last_performed`, so silently re-stamping it on import
  could shift due dates. It is exported and imported (a task that genuinely has
  none is still stamped on import, as before).
- **Object `documentation_url` / `notes` were lost on CSV import** — they were
  in the per-object CSV export columns but never read back. Now imported.

These close the last field-completeness gaps in JSON/CSV round-trip; the
existing tripwire that pins every persisted task field is extended to cover
`created_at`, and the parts + stock round-trip remains covered by its own test.
Document file *contents* (blobs) are still carried by the HA backup, not the
JSON export — a dedicated documents export is planned.

### 🛡️ Hardening (limits audit 2026-07-11)

- **Per-object fan-out caps** — a runaway automation or import loop could
  previously add tasks or upload documents to a single object without bound,
  inflating its stored data. Tasks are now capped at **200 per object** (at
  the shared create chokepoint, covering both the WebSocket command and the
  `add_task` service) and documents at **100 per object** (at the upload
  chokepoint). Parts already had a 50-per-object cap; this closes the matching
  gap for tasks and documents. Both limits sit far above any real device — they
  catch accidents, not real use.
- **Import byte limits are now named constants** — the CSV (1 MB) and JSON/YAML
  (10 MB — a history-heavy backup needs the headroom) payload guards read
  `MAX_IMPORT_PAYLOAD_BYTES` / `MAX_JSON_IMPORT_PAYLOAD_BYTES` instead of stray
  literals, so the two limits are visible and can't silently drift. (Existing
  guards already cap uploads at 25 MB/file and imports at 1000 objects.)

### 🐛 Fixed (bug audit 2026-07-11)

- **A pending debounced store save could silently erase completions after a
  reload** — every entry setup created a fresh Store instance, but HA only
  cancels the 60-second debounced write on HA *stop*, not on entry unload.
  After any reload (part CRUD, buy-task reconcile, pause/resume, replace,
  options) the pre-reload instance's timer fired later and wrote its stale
  full-file snapshot over everything saved since. The store is now **cached
  per entry and reused across reloads** (single writer, the late timer sees
  current memory) and **flushed on unload**; A/B-proven regression tests.
- **Two WebSocket handlers could revert concurrent writes** — `assign_user`
  and `unarchive` wrote the whole task map from a snapshot taken before an
  await; a writer landing in that window (e.g. a completing task persisting
  its rotation) was silently undone. Both now re-read after their await and
  patch only their own task (the store-migration-race pattern), with
  injected-race regression tests.
- **Skipping a postponed task now consumes the postponement** — `skip()`
  left `due_override` standing (only `complete()` cleared it), so the task
  snapped back to the postponed date instead of restarting its cycle as the
  API documents.
- **Planned-anchor monthly schedules no longer drag a month-end anchor down
  in February within a catch-up** — the marching loop multiplies from the
  original anchor (Jan 31 + 2 months = Mar 31) instead of iterating on the
  clamped result (…Feb 28 → Mar 28).
- Part stock is clamped to `MAX_PART_STOCK` at the storage chokepoint —
  additive restocks could push the sum past the documented cap.
- The task dialog now says when the parts list failed to load instead of
  silently hiding the consumes-parts options (new string, 18 languages);
  an invalid stock-adjust amount (0/empty) keeps the input open with an
  error border instead of silently closing; the per-entry reconcile lock is
  dropped when an object is deleted.

## [2.23.0] - 2026-07-11

### ✨ New

- **Spare parts & consumables inventory** — a per-object parts list closes the
  "is the filter on the shelf?" loop. Parts carry identifiers (manufacturer,
  MPN, **GTIN/EAN** — validated against the worldwide GS1 GTIN family), a
  **storage location**, product URL, unit, unit price, and an optional tracked
  stock with a reorder threshold. Completing a task that **consumes parts**
  (linked in the task dialog, quantity per part) decrements the stock; at the
  threshold an opt-in **"Buy {part}" task creates itself** — self-contained
  notes (identifiers, quantity, price, storage spot) and a link to the product
  page or a configurable shopping search. Completing the buy task **restocks**
  (quantity editable, cost prefilled) and the reminder retires itself;
  restocking any other way clears it automatically. Per-part stock sensors on
  the object device + a global *Parts to reorder* counter, edge-triggered
  low/out/restocked events for automations, a required-parts block on the
  printable work sheet, and full JSON export/import round-trip. The shelf
  follows the object through its whole lifecycle: **Replace…** carries the
  parts (fresh ids, remapped links, stock included) to the successor, a
  **paused or archived** object stops nagging (open buy reminders retire and
  come back on resume), and orphaned stock state from a crash is reconciled
  at boot.
- **Dev/CI containers now run Home Assistant 2026.7.1** (matching current
  user installs), and `scripts/seed_new_features.mjs` seeds ready-to-click
  demo data for the parts loop and the 2.22 scheduling features into a fresh
  dev instance.

### 🛠️ Internal (DRY audit follow-up)

- **Round 2** — the shared-runtime keys inside `hass.data` are constants in
  `const.py` now (the notification-manager key was a string literal in four
  call sites; the budget/event keys had no constant at all); the auto
  buy-task name table gained the language tripwire every other 18-language
  table already had; ~44 test files now import the shared WS-connection mock
  from `conftest` instead of redefining it; the nine copy-pasted Node
  WebSocket clients in `e2e/`/`scripts/` (already drifted) are one shared
  `e2e/ws-client.mjs`; EXAMPLES.md gained automation snippets for
  `part_stock_out`, `part_restocked` and the trigger events.

- **Auto-generated dashboard now wears the panel's status icons** — the
  dashboard strategy hardcoded its own icon set, so its *Overdue* view showed
  the panel's *due-soon* icon; both now read the shared `STATUS_ICONS`
  (extracted to a dependency-free `status-constants.ts`).
- **Calendar status pills follow the theme** — the calendar kept a private
  color palette (*Triggered* was even blue there); the pills now use the same
  theme tokens as the status badges everywhere else.
- **Form bounds come from the shared constants** — a dozen config-flow
  selectors and one WS schema had `max=3650`/`max=365` copy-pasted instead of
  `INTERVAL_DAYS_RANGE`/`WARNING_DAYS_RANGE`; a new source-scan tripwire test
  fails on any future hardcoded copy.
- localStorage preference keys and the native-input dialog field styles are
  now single-sourced (`helpers/storage-keys.ts`, `nativeFieldStyles`); the
  stored key values are unchanged.
- Docs: `reading_unit` was missing from the task-field table in
  CONFIGURATION.md.

### 🐛 Fixed

- **Priority chevrons now form one clean column in the dashboard** — status
  pills vary in width per status and language (`min-width` only clamps the
  short ones), so the low-priority chevron beside a short *OK* pill sat
  visibly out of the column formed by the other rows' chevrons. The auxiliary
  badges (disabled / NFC / priority) now anchor to the end of the shared
  badges track, giving one straight column in every language; the live
  geometry check now measures **both** chevron variants and asserts the
  cross-row column.
- **Object detail: tasks now sit above the parts shelf** — the task list is
  the primary content of an object page; the parts & consumables section
  moved below it.
- **Lost updates when a write raced a reload** — the store migration at entry
  setup compared its early-return against the live entry data after an await;
  a WebSocket write landing in that window (e.g. creating parts in quick
  succession) was silently reverted to the pre-await snapshot. Both the
  migration and the buy-task reconcile now apply diffs against captured
  snapshots / fresh reads, with a per-entry lock.

## [2.22.3] - 2026-07-09

### 🐛 Fixed

- **Time-based task loses its interval on save** (#88) — creating or editing a
  time-based task dropped the interval: it saved with no interval (Next Due,
  Days Until Due, Interval and the anchor reverted to defaults). A regression
  from the 2.22.0 seasonal-window / finite-series work — the task dialog began
  sending a bare recurrence carrier alongside the interval fields, and the save
  path mistook it for a complete schedule and discarded the interval. Weekday
  and other calendar schedules were unaffected. Interval tasks now save
  correctly again. (If a time-based task was saved on 2.22.0–2.22.2 and lost its
  interval, just re-open it and save once to restore it.)
- **Blocking file read on the event loop for weekday tasks** (#88) — the
  calendar built localized weekday names via babel, which lazily read locale
  files on the event loop and logged a "blocking call" warning. Those names are
  now cached and preloaded off the loop at setup.

## [2.22.2] - 2026-07-09

### 🐛 Fixed

- **Restoring a deleted global entry could fail to set up** (#86, follow-up) —
  after recreating a deleted global "Maintenance Supporter" entry (via the
  repair flow or by re-adding the integration), its setup could fail with
  `ValueError: Overwriting panel maintenance-supporter` (or a duplicate static-
  route error), leaving the entry in a "Failed to set up" state with no summary
  sensors or sidebar panel. Both the panel registration and the panel's static
  bundle route tracked their state in memos that are lost when the integration's
  shared data is torn down, so on a recreate they collided with a panel/route
  Home Assistant still held. Both are now reconciled against Home Assistant's
  actual registries, so recreating the global entry always sets up cleanly.
  Your existing maintenance objects are independent entries and are never
  affected — they reconnect automatically, nothing needs to be recreated.

## [2.22.1] - 2026-07-08

### 🐛 Fixed

- **Dashboard KPI chips read "unknown" when the global entry was deleted**
  (#86, follow-up) — if the global "Maintenance Supporter" entry is removed
  while maintenance objects remain, the summary sensors no longer exist, so the
  dashboard headline chips (which read those sensors) showed "unknown" forever.
  The chips now render the real counts straight from the statistics endpoint
  whenever a summary sensor is absent, so they stay correct regardless. (A
  summary sensor's value is never "unknown" while it exists — the earlier
  registry-resolution fix simply had no sensor to resolve in this case.)
- **Orphaned object entries are now recoverable** — deleting the global entry
  while objects remain is a broken state (no summary sensors, no sidebar panel,
  no digests). It now raises a fixable repair issue whose one-click flow
  recreates the global configuration with default settings; your objects and
  tasks are left untouched. The issue clears itself once a global entry exists
  again.

## [2.22.0] - 2026-07-08

### ✨ New — advanced scheduling

- **Finite recurring series** — a schedule can now end on its own after a set
  number of completions and/or once the next occurrence would fall after a
  given date (`schedule.ends = {count?, until?}`). When the series ends the task
  stops re-arming and reads as *done*, like a completed one-off. Round-trips
  through JSON/YAML export/import.
- **Seasonal active window** — a schedule can be restricted to certain months
  (`schedule.season_months = [4..10]`); a due date computed outside the window
  rolls forward to the 1st of the next active month, so the task pauses through
  the off-season and resumes in season. Complements the existing seasonal
  factors and manual pause.
- **Postpone a single occurrence** — defer just the current cycle's due date
  without touching the recurrence. In the panel, the task ⋮-menu gains a
  **Postpone…** action (pick a date) and a *postponed to …* badge; the WS
  command `maintenance_supporter/task/postpone` (`entry_id`, `task_id`, `until`)
  backs it via a one-shot `due_override`. Distinct from snooze (notifications
  only) and reset (re-anchors the whole recurrence): the next completion
  consumes the override and the cadence returns to normal. The active override
  is exposed on the task's WS payload (`due_override`).

The seasonal window and finite-series end are editable on **every surface** —
the panel task dialog (month picker + *Ends* selector) and the config-flow
edit-task form — and localized across all 18 languages. Dashboard task rows
show a small calendar-clock indicator when an occurrence has been postponed.

## [2.21.4] - 2026-07-08

### 🐛 Fixed

- **JSON backup lost most v2.17+ task fields** — a JSON export → import
  round-trip silently dropped `priority`, `labels`, `reading_unit`,
  `schedule_time`, `earliest_completion_days`, the rotation fields
  (`assignee_pool` / `rotation_strategy`) and the completion-action fields
  (`on_complete_action` / `quick_complete_defaults`): they were never added
  to the export builder or the importer when those features shipped. Backing
  up and restoring an install quietly reset priorities, tags, meter units and
  rotation. All persisted task fields now round-trip; a new tripwire test
  asserts the full set survives export → import so this can't regress again.
  (Same field-completeness class as #50/#67.)

## [2.21.3] - 2026-07-08

### 🐛 Fixed

- **Blocking `import_module` in the event loop during setup** (#87) — when
  the Workday integration is configured, business-day scheduling builds a
  holiday calendar via `holidays.country_holidays(...)`, which lazily
  imports the country submodule (e.g. `holidays.countries.canada`). That
  import ran on the event loop and Home Assistant flagged it as a blocking
  call. The calendar is now built in the executor. No behavioural change —
  the log warning is gone and setup no longer stalls the loop.
- **Dashboard rows: consistent bar width and badge spacing** — the
  trigger-progress bar (rows with a sensor trigger / sparkline) shrank to
  its label width and read shorter than the days-bar in neighboring rows;
  it now spans the full due-column like every other bar. The priority
  chevron (double-up = high, double-down = low priority) sat 12px from the
  status chip instead of the 6px every other badge gets — its own margin
  doubled the row's badge gap.

### 🔧 Internal

- **Loop-safety regression coverage for #87** — new tests assert the Workday
  holiday calendar is built off the event-loop thread, using the *real*
  `holidays` package, for both the with-Workday and without-Workday paths
  (the latter must not import holidays at all). CI now installs `holidays`
  in the pytest job and the docker smoke test exercises the real builder in
  the shipped HA image for both configs — so this class of blocking-import
  bug can't regress unnoticed.
- **Task detail is now a web component** — `<maintenance-task-detail-view>`
  wraps the previously extracted task-detail renderers behind a real
  element boundary (light-DOM rendering, so the panel's styles and dialog
  ownership are untouched). No visual or behavioural change; completes the
  incremental component migration started with the renderer extraction.

## [2.21.2] - 2026-07-07

Two display fixes from one great bug report (#86 — thanks @jayg37 for
the diagnostics!).

### 🐛 Fixed

- **Dashboard-strategy KPI chips could read "unknown" forever** (#86) —
  the auto-dashboard's headline counters referenced the four summary
  sensors by their documented entity_ids. Those ids are not guaranteed: a
  user rename, a `_2` collision suffix, or an install that registered the
  sensors before the ids were pinned all left the chips permanently on
  "unknown". The statistics endpoint now returns the registry-resolved
  entity_ids (looked up by the stable unique_ids) and the strategy embeds
  those, falling back to the documented defaults.
- **The Lovelace card no longer claims "No maintenance tasks yet" when
  everything is simply OK** (#86) — the default card filters to
  actionable tasks (overdue / due soon / triggered); with a healthy
  install that list is empty and the card showed the first-run empty
  state. It now says "All caught up — nothing needs attention" (in all
  18 languages) whenever tasks exist but none match the filter.

## [2.21.1] - 2026-07-07

The template catalog grows up: fully localized and with its first
EV-specific entry.

### ✨ New

- **Template catalog speaks your language** — the built-in template and
  task names (and notes) are now translated into all 18 UI languages, in
  the panel gallery, the Settings toggles, the config-flow picker AND on
  the objects/tasks actually created from a template (a German user gets
  "Ölwechsel", not "Oil Change"). One flat translation table keyed by the
  English source string; anything untranslated falls back to English.
- **Electric Car template** — a vehicle template without the combustion
  tasks: tire rotation, cabin air filter, brake service (regenerative
  braking leaves discs underused), brake fluid, and a 12V battery check.

## [2.21.0] - 2026-07-07

Two quality-of-life features grown from community threads — the printable
task work sheet and per-template gallery curation. First release with a
Python requirement (pypdf, installed automatically by Home Assistant).

### ✨ New

- **Task work sheet** — a printable one-pager per task, from the task's
  ⋮-menu: object + task details, the checklist as real tick boxes, the
  notes, and a QR pair (open the task / complete it) so the paper links
  back to the panel. When the task has a linked PDF manual with a page
  hint, the sheet embeds a **manual excerpt**: a new auth-gated endpoint
  cuts "from page X, 4 pages" out of the stored PDF (pypdf — the
  integration's first requirement), and the sheet renders those pages
  **inline as downscaled images** (two per row, vendored pdf.js legacy
  build loaded only by the sheet) — the whole work sheet prints as one
  document, with the raw PDF link as fallback.
- **Template-gallery curation** — Settings gains a "Template gallery"
  section listing every built-in template with an on/off toggle. Untick the
  ones you'll never need (no pool? hide the pool templates) and they
  disappear from the "From template" pickers in the panel AND the config
  flow. Nothing else changes: hidden templates stay functional and can be
  re-enabled any time. (From the template-wishlist discussion #85.)

## [2.20.0] - 2026-07-06

Three features from the roadmap's journey-review lane — seasonal pause,
a replace-object successor flow, and full meter readings — each verified
end-to-end in a live browser session on top of the test suites. No breaking
changes.

### ✨ New

- **Meter readings** (#83, part 2) — the *Reading* task type (introduced in
  2.18) now does what it promises: give the task a unit ("kWh", "m³", …) in
  the task dialog or config flow, and the completion dialog asks for the
  **reading value**. Every value lands on its history entry, and the timeline
  shows each reading with its **delta vs the previous one** (+123.5 kWh).
  Automations can record readings through the `complete` service and the
  `task/complete` WS command (`reading_value`); the unit round-trips through
  JSON and CSV export/import.

- **Seasonal pause** (journey N3) — pause a whole object (pool, lawn mower,
  AC) for the off-season: tasks read a new *Paused* status, schedules freeze,
  triggers tear down, nothing notifies, and the calendar / To-do list skip
  them — but the object and its history stay fully visible. Optionally set an
  auto-resume date (the object resumes itself on that day); resuming restarts
  every recurring task with a fresh cycle instead of months of fake overdue.
  Panel: Pause/Resume in the object header, a paused badge on object cards;
  WS: `object/pause` / `object/resume`.
- **Replace an object** (journey N1) — when a machine dies, *Replace…*
  retires it in place (archived; history, costs and documents stay browsable,
  marked with its successor) and creates the new unit pre-filled: same task
  configuration with fresh counters, the document library carried over
  (content-addressed blobs are refcounted, not copied), installation date set
  to today, serial number and warranty cleared. Both objects link to each
  other (`predecessor` / `replaced_by`). Panel: Replace… in the object
  header; WS: `object/replace`.

### 🐛 Fixed

- **Prompt dialogs rendered without their input field** — the shared
  confirm-dialog used `<ha-textfield>`, which Home Assistant only loads
  lazily for its own panels; inside the custom panel it could be
  unregistered and render at zero height. The pause prompt showed no
  auto-resume date, the replace prompt no successor-name field, and the
  skip-reason prompt had the same latent hole. All prompts now use a
  native input. Found by the live browser verification of this release's
  features.

## [2.19.1] - 2026-07-06

A pure bugfix release: the user-journey test methodology introduced in 2.19.0
was worked through to completion (every mapped journey is now either covered
by a test or explicitly deferred with a reason) and surfaced five more
lifecycle bugs on the way — all fixed here. No new features, no breaking
changes.

### 🐛 Fixed

- **Two people completing the same task at once counted twice** — both
  household members see "Lawn — overdue", both tap Complete within seconds:
  the task recorded two completions (duplicated history and cost) and shared
  tasks advanced the rotation twice, skipping a pool member. Duplicate
  completions within 30 seconds are now treated as one real-world action;
  deliberate later completions and completions after a reset/skip count
  normally.
- **Sensor flapping could evict real completions from the history** — the
  500-entry history cap pruned strictly oldest-first, so a chatty sensor
  trigger filled the log with activated/cleared noise until completions (and
  the statistics computed from them) fell off. Pruning is now type-aware:
  trigger noise goes first, real actions are kept.
- **A damaged storage file no longer bricks the object at boot** —
  a hand-edited or crash-truncated `.storage/maintenance_supporter.*` file
  with structurally wrong content failed the whole config entry with an
  error. Broken sections are now dropped with a log warning and the affected
  tasks degrade to "never performed"; task configuration is untouched.
- **Uninstall → reinstall without a restart crashed the integration** —
  removing every entry tears down shared runtime that Home Assistant only
  builds once per boot, so re-adding the integration in the same run failed
  its sensor setup and silently lost notifications. The shared runtime is now
  rebuilt on demand; reinstalling is a documented fresh start (export first
  to carry data over).
- **Deleted tasks leaked onto the vacation exempt list forever** — the
  global "keep reminding during vacation" list is task-id keyed and was never
  cleaned up on deletion, from any surface. All delete paths (panel/WS,
  service, options flow) now share one cleanup routine — the options-flow
  delete previously also skipped store-state, notification-state and
  repair-issue cleanup, which is fixed by the same consolidation.

### 🧪 Internal

- Journey-test backlog completed: 4 new test files, 22 sequence tests
  covering archive-cascades across restarts, document-blob lifecycle, full
  uninstall, device link/unlink round-trips, import→restart parity,
  golden-master upgrades from v1.x-shaped data, damaged-store recovery,
  foreign-instance restore, export→wipe→import→re-export equality, a
  full reminder ladder on a moving clock, schedule-type switching, DST and
  year-rollover edges, live language switching, and repair-flow lifecycles.
  Suite: 2560 backend tests, coverage 98.05%.

## [2.19.0] - 2026-07-05

Deeper Home Assistant integration — the new automation editor, device
attachment, full task CRUD from automations — plus three found-and-fixed
lifecycle bugs and a new journey-test family that hunts exactly that class.
No breaking changes.

### ✨ New

- **Automation-editor building blocks (HA 2026.7+)** — the integration
  contributes purpose-specific triggers and conditions to the new intent-based
  automation editor: *"A maintenance task became overdue / became due soon /
  returned to OK"*, *"A sensor trigger activated"*, and conditions *is overdue /
  is due soon / is triggered / needs attention*. Targetable at the whole home,
  an area, an object, or a single task; localized in all 18 languages. Older
  cores are unaffected (the platform no-ops there).
- **Attach objects to existing HA devices** — link an object to a device
  another integration provides: its task entities appear on that device's
  page instead of an own virtual device (the owning integration's metadata
  stays untouched). Plus **object hierarchy**: nest objects under each other
  (the anode rod under the water heater) via HA's native device hierarchy.
  Editable in the object dialog; cycles are rejected; round-trips through
  JSON export/import.
- **Full task CRUD services** — `update_task`, `delete_task` and `list_tasks`
  (returns a response; filterable by object and status) join
  `add_object`/`add_task`: manage everything from automations, scripts and
  voice.
- **Next-due timestamp sensor** per task (`device_class: timestamp`,
  disabled by default) — enables relative time-format displays ("in 2 days")
  on tile/entities cards and plain timestamp automations.
- **Readable activity timeline** — lifecycle events render as localized
  logbook entries ("Oil Change (Family Car) was completed — 95 €, 45 min"),
  attached to the task's sensor entity.
- **Quality scale: Silver** — honest per-rule self-assessment in
  `quality_scale.yaml`, declared in the manifest.

### 🐛 Fixed

- **Task rotation never actually rotated** (broken since its 2.17 release):
  the advanced *"whose turn is it"* pointer was never persisted and evaporated
  immediately. Completions of shared tasks now move responsibility for real.
- **Renaming an object orphaned all of its entities** on the next restart
  (dashboards/automations pointed at unavailable old entity ids). Renames now
  migrate the entity registry in place — entity ids, history and
  customisations survive. All three rename paths covered (panel, options
  flow, reconfigure).
- **NFC tag names degraded to their UUIDs after a restart** in the task
  dialog's tag picker (HA keeps tag names in the entity registry, not the tag
  store). Names now resolve like HA's own tag list does. Thanks @mnestor for
  the report!
- **Deleted HA users now leave assignee pools** — previously a deleted
  household member stayed in the rotation forever (and `least_completed`
  would keep picking the ghost). Pools are pruned at startup, rotations that
  drop below two members dissolve, and responsibility hands over to the
  surviving members.
- Crash-resilience hardening: orphaned task state from an interrupted
  deletion is pruned at boot, and a completion that crashes mid-persist can
  no longer double-advance a rotation.

### 🧪 Internals

- New **journey-test family** (`docs/design/user-journeys.md`): realistic
  multi-step user stories — mutations, corrections, retirement, multi-user,
  persistence crashes — each crossing a simulated restart. It found three of
  the bugs above on its first day.
- CI: hassfest manifest ordering fixed; the Python 3.13 test leg removed
  (HA 2026.7 requires ≥ 3.14.2 — pip silently resolved an older HA there).

## [2.18.1] - 2026-07-05

### 🐛 Fixed

- **Command palette hotkey is now `/`** — the panel's Ctrl/Cmd+K listener
  (since v2.15.0) shadowed Home Assistant's own global-search hotkey whenever
  the panel was open. The palette now opens with `/` (GitHub/Discourse
  convention; Shift+7 on a German layout works unchanged), never fires while
  you're typing in a field, and Ctrl+K is left to Home Assistant.

## [2.18.0] - 2026-07-05

Discussion #83 ships in full, plus an important localization fix for every
non-English install. No breaking changes.

### ✨ New

- **"Reading" task type** (#83) — a seventh task type for recording values:
  utility-meter readings, level checks, control readings. Behaves like every
  other type (schedules, reminders, QR, history) and pairs naturally with
  completion photos (snap the meter display) and checklists (one line per
  meter). Localized in all 18 languages.
- **End-of-month scheduling** (#83) — the *day of month* calendar schedule
  gains *last day of the month*, *business days only* (roll back over the
  weekend), and a **±N-day offset** available on every calendar pattern
  (weekdays, nth weekday, day of month). "Two days before the last working
  day of the month" is now three clicks: last day ✓, business days ✓,
  offset −2. Offsets are applied per occurrence, so month-boundary crossings
  land correctly.
- **Workday-aware business days** (#83 follow-up) — when Home Assistant's
  **Workday** integration is configured, *business day* automatically follows
  it instead of the plain Mon–Fri rule: country/region public holidays,
  custom working weekdays (e.g. Mon–Sat), and add/remove-holiday overrides
  are all respected. Without a Workday entry nothing changes. Workday config
  edits apply on the next reload/restart.

### 🐛 Fixed

- **English dialogs on localized systems** — since the v2.17.0 runtime-locale
  split, the task/complete/QR dialogs could render in English while the rest
  of the panel was correctly localized (German panel, English "Edit Task").
  Cause: the card bundle (loaded globally) defines the dialog elements
  first-wins, and each bundle carried its own locale store. The store is now
  shared across all bundles, and a failed locale fetch is retried instead of
  sticking for the whole page session. Hard-refresh (Ctrl+Shift+F5) once
  after updating.

### 📚 Docs

- **README rewritten user-story-first** — what the integration does for you,
  in six scenarios, before any technical detail; reference material split into
  `docs/FEATURES.md`, `docs/EXAMPLES.md`, and `docs/TROUBLESHOOTING.md`.
- **Every screenshot recreated** — 22 dark-mode English screenshots from a
  scripted, seeded demo instance (sparklines, user assignment + rotation,
  triggered states, documents/PDF manual, reading + end-of-month dialog,
  multi-entity/compound triggers, To-do entity, and more), embedded across
  README, FEATURES, CONFIGURATION, and EXAMPLES.

### 🧪 Internals

- The perma-red CI E2E job was root-caused (headless-shell Chromium never
  renders the HA panel on the runner) and fixed: it now runs headed under
  xvfb, green for the first time. Still non-blocking until it proves stable.
- Suites: 2447 backend + 212 frontend tests.

## [2.17.0] - 2026-07-05

A feature wave: eight roadmap items ship at once, plus two long-planned panel
refactors and a full test-coverage audit with remediation. No breaking changes.

### ✨ New

- **Task priority** — each task can be Low / Normal / High. Editable in the task
  dialog and both config-flow surfaces, shown as a compact badge on the task row
  (▲ high / ▼ low), and exposed via the WS API. Localized in all 18 languages.
- **Labels / tags** — lightweight comma-separated tags per task (e.g. safety,
  seasonal) shown as chips on task rows and searchable in the command palette.
- **Completion photos** — attach a photo when completing a task (camera capture
  supported); stored via the documents engine (deduplicated, backup-safe) and
  shown as a thumbnail in the task's history timeline.
- **Native To-do entity** — a global `todo.maintenance` list mirrors every
  active task (due state ⇢ needs-action); checking an item off completes the
  task. Works with the To-do card and Assist/voice.
- **Shared maintenance & rotation** — assign a task to several household
  members (an assignee pool) and rotate responsibility on each completion:
  round-robin, least-completed, or random. All per-user notifications keep
  working (the responsible person stays a single pointer).
- **Missed status + completion window** — skipping an overdue task records it
  as *Missed* (distinct from a deliberate skip) for honest history; an optional
  per-task *earliest completion* window blocks signing tasks off too early
  (WS returns `too_early`; the To-do check-off respects it too).
- **Multiple lead-time reminders** — an opt-in list (e.g. 14 / 3 / 0 days
  before due) fires one extra reminder on each matching day, honouring quiet
  hours, vacation mode, snooze, per-user routing, and the daily limit.
- **Warranty-expiry reminders** — opt-in: get notified once, N days before an
  object's warranty runs out (default 30, configurable 1–365).
- **Snooze from the panel** — the notification snooze is now also available in
  the task ⋮ menu.

### ⚡ Panel performance & internals

- **Virtualized task table** — above 120 rows only the visible window is in
  the DOM (honest scrollbar via spacers); a hidden sizer row pins the shared
  subgrid columns so nothing jitters while scrolling. Verified live with ~300
  tasks: 36 DOM rows, byte-identical column widths at top/middle/end.
- **Task-detail modularized** — the panel's largest render cluster moved to
  `renderers/task-detail.ts` (panel shrank ~2.9k → ~2.5k lines); dialogs stay
  panel-owned by design.
- **Parity by construction (values)** — task-field enums and numeric bounds
  (priority, anchors, rotation, warning/completion-window ranges) now come
  from one `helpers/task_fields` source consumed by the WS schemas, sanitizer,
  and every config-flow selector, with tripwires pinning the panel dialog.
- **Dark-mode tokens** — the last hardcoded status colours route through HA
  theme variables (a test blocks bare colours from reappearing).

### ✅ Test hardening (coverage audit)

- A systematic audit mapped every user story against the test suites; all ten
  identified gaps were closed: a permission-enforcement matrix over all 59 WS
  commands (frozen tier inventory + escalation-boundary proofs), daily-tick
  scheduling wrappers, To-do × completion-window, the completion dialog's
  exact payloads (incl. photo), bulk actions, command palette, Today view,
  virtualized-table rendering, QR deep-link routing, and the vacation/calendar
  Lovelace cards. Suites now at ~2,400 backend + 205 frontend tests.

### 🐛 Fixes

- **Runtime-trigger chart** now shows the current cycle correctly — a straight
  line from 0 at the last service up to the live accumulated hours, resetting to
  zero each completion — instead of plotting the entity's unrelated raw
  statistics and staying pinned near the target line.
- **Dialogs opened from the dashboard strategy** (a lazily-loaded chunk) now load
  the user's locale, so the popup is localized instead of falling back to English
  while the rest of the integration is translated.

## [2.16.0] - 2026-07-05

A hardening & maintainability release: two full code-review passes (security +
correctness), internal de-duplication and module splits, and an LLM setup-
assistant skill. No breaking changes.

### 🔒 Security (from a second review pass)

- A task **completion action** (`on_complete_action`) can no longer call
  privileged service domains (`shell_command`, `python_script`, `hassio`,
  `homeassistant`, `recorder`, `backup`) — closes an operator→admin escalation
  when operator-write is enabled. Ordinary device/notify/script services still work.
- Served **document blobs** are now sent as an opaque `attachment` unless their
  type is a known-safe inline type (PDF / PNG/JPEG/GIF/WebP), so an uploaded
  `text/html`/SVG can't execute as script on the HA origin (`nosniff` added too).
- The panel's document **web-link** open/href now enforces the same `http(s)`
  scheme guard used everywhere else (no `javascript:`/`data:` links); imported
  web-links are scheme-validated on the way in.
- CSV export wraps `nfc_tag_id` / `responsible_user_id` through the formula-
  injection guard like the other free-text fields.
- The privileged-domain denylist is also enforced at **completion-action
  dispatch** (not just on write), so an action stored before the guard existed
  can never run. JSON/YAML **import** now validates an imported `trigger_config`
  the same way the create path does (YAML is parsed with `safe_load`, and the
  import field-whitelist never carried `on_complete_action` — so import was not
  an escalation hole).

### 🐛 Fixes (from a repo review pass)

- Compound trigger `entity_logic: "all"` now requires **every** entity in a
  multi-entity condition to be met, not just the ones that have already changed
  (a never-toggling entity no longer lets the AND fire early).
- Counter (delta): re-baseline on a source-counter reset/rollover so the next
  interval isn't skipped; and defer the post-completion re-baseline when the
  source is unavailable so a stale baseline can't immediately re-trigger.
- Adaptive interval analysis is exception-guarded so a malformed history can't
  stall the whole coordinator refresh; latitude reads tolerate an un-onboarded
  HA (no crash).
- JSON import tolerates malformed (non-dict) object/task entries; apply-suggestion
  rejects an unknown task id; runtime fallback tolerates a naive timestamp;
  compound config tolerates a null logic/conditions value.
- A document's title can now be cleared (an empty title no longer read as "no
  change"); served document blobs send `X-Content-Type-Options: nosniff`.

### ♻️ Internal

- **Split the 1703-line `config_flow_options_task.py`** (one giant
  `MaintenanceOptionsFlow` class) into focused mixin modules (`_base` / `_crud`
  / `_add` / `_trigger` / `_adaptive` / `_object`), assembled in the original
  file which stays as the import surface. HA's name-based step routing and the
  8 compound-step aliases are preserved; `MaintenanceOptionsFlow` imports
  unchanged. No behaviour change — largest module is now 504 lines, not 1703.
- **Split the 1433-line `websocket/tasks.py`** into focused sibling modules
  (`tasks_validation` / `tasks_persist` / `tasks_crud` / `tasks_lifecycle` /
  `tasks_actions` / `tasks_history`), with `tasks.py` kept as a thin re-export
  shim so every `…websocket.tasks import X` path stays stable. No behaviour
  change — the largest module is now 579 lines instead of 1433.
- **De-duplicated the config-flow ↔ panel ↔ WS settings surfaces** (a wave of
  drift-proofing refactors, no behaviour change):
  - A single settings registry (`helpers/settings_registry.py`) is now the
    source of truth for global-setting validation; the WS write handler's
    allow-list + range/cap tables and the options-flow NumberSelector bounds
    are derived from it (previously three independent copies of every range).
  - The quiet-hours `HH:MM[:SS]` regex is shared via `const.TIME_HHMMSS_PATTERN`
    instead of being re-declared in two files.
  - The `object/create` and `object/update` WS schemas share one string-field
    block, and `object/update` now runs the same `cap_object_fields` sanitiser
    as the create/task write paths.
  - New tripwire tests enforce parity: WS schema ↔ sanitize caps, and the
    frontend column/currency mirrors ↔ `const.py`.
- **Unified the notify-service picker** across the two config surfaces. The
  "merge legacy notify services + notify entities minus `send_message`" list is
  now computed once server-side (`helpers/notify_targets.build_notify_targets`)
  and consumed by both the options-flow dropdown and the panel Settings picker
  (via `general.notify_targets`) instead of each recomputing it. Fixes two
  pre-existing divergences: the panel now injects the currently-saved target
  (so a configured-but-unavailable service still shows) and both surfaces now
  exclude the `notify.send_message` entity consistently.

### 📚 Docs / tooling

- **LLM setup-assistant skill** — a portable skill/playbook under
  `skills/maintenance-setup-assistant/` that lets an LLM agent stand the
  integration up from a conversation: connect to HA, discover maintenance
  candidates from the device/entity registries, propose objects + tasks with
  sensor triggers or intervals (plus a curated non-smart catalog and
  derived-usage-sensor recipes), and create everything via the public WS API
  with dry-run previews and confirm-before-write guardrails. No integration
  code change — it encodes the existing WS command contract.

## [2.15.0] - 2026-07-04

A big usability release — most of the panel UX roadmap in one go.

### ✨ New

- **"Today" focus view** — a new first tab with a mobile-first list of what
  needs attention now, grouped into Overdue / Due today / This week, each with a
  one-tap complete and an "all caught up" empty state.
- **Command palette (Ctrl/Cmd+K)** — global fuzzy search across every object and
  task; ↑↓ / Enter / Esc, jumps straight to the detail.
- **Template gallery + onboarding** — a "From template" button (and first-run
  empty-state nudge) opens the 13 object templates grouped by category; one
  click creates the object and its tasks.
- **Bulk actions** — a Select mode on the dashboard with checkboxes and a bulk
  bar to complete or archive many tasks at once (bulk archive is undoable).
- **Printable / PDF report** — a per-object maintenance report (asset data, task
  table, costs, notes) opens in a new tab to print or "Save as PDF". For
  landlords / hotels needing maintenance evidence.
- **Opt-in weekly digest** — one Monday-morning summary notification
  ("N overdue, M due this week"), silent when nothing is due.
- **Collapsible analysis sections** on the task detail (Weibull, seasonal),
  remembered per section.

### ♿ Accessibility

- Status badges now carry a **shape icon** (not colour alone), and the trigger
  chart's danger zone uses a **diagonal hatch** that reads on dark themes and
  for colour-blind users.

### ⚡ Performance

- `content-visibility` skips off-screen paint on the Today list and history
  timeline (in addition to the object cards).

## [2.14.0] - 2026-07-04

### ✨ Undo instead of a confirmation for archiving

- Archiving a task or an object now happens **immediately with an "Undo" toast**
  instead of a blocking confirmation dialog — archiving is fully reversible, so
  one tap gets it back. Deleting still asks for confirmation (it isn't
  reversible).

### ✨ Hide outliers on trigger charts

- A **filter toggle** on the sensor chart (the funnel icon next to the range
  chips) drops statistical outliers — the glitch readings that flatten a chart,
  e.g. a pressure sensor that normally sits at 1.5–3 bar spiking to 100. Uses a
  robust IQR fence and never trims the series below a drawable shape; the choice
  is remembered per browser. Purely client-side on the already-fetched data.

### 🐛 Delta-counter chart now returns to 0 after completion

- Completing a **delta counter** task (e.g. a runtime-hours meter measured
  against a service interval) left its "progress since service" chart stuck at
  the old delta instead of dropping to 0. The baseline *was* reset correctly,
  but the panel stopped receiving it during the brief post-completion cooldown
  (it was only sent alongside a live value), so the chart fell back to a stale
  baseline. The baseline is now always published, so the graph returns to 0
  immediately after you mark the task done.

### ✨ Duplicate tasks and objects

- **Clone a task within its object** from the task menu (⋮ → Duplicate). The copy
  keeps the full configuration — schedule, trigger, checklist, completion
  actions — and starts clean (no history, not yet performed). Great for
  multi-stage setups: build "Stage 1 filter", duplicate it, rename to "Stage 2".
- **Clone a whole object** (with all its tasks) from the object detail →
  Duplicate. Ideal for fleets of near-identical assets — hotel rooms, identical
  pumps. The copy is named "… (copy)"; the serial number is dropped and every
  task starts fresh. Per-task-unique fields (entity slug, NFC tag) are not
  copied in either case.

## [2.13.0] - 2026-07-04

### ✨ Compound triggers in the task dialog

- **Build AND/OR sensor triggers right in the panel.** The task dialog now
  offers a **Compound** trigger type: pick AND (all conditions must fire) or OR
  (any condition fires), then add a list of conditions — each with its own
  entity, sub-type (threshold / counter / state-change / runtime) and settings.
  Previously compound triggers could only be created through Home Assistant's
  options flow; the panel — the primary UI — is now at parity.

### 🔧 Under the hood (no behaviour change)

- **Trigger runtime state now lives entirely in the Store.** Removed the dead
  ConfigEntry fallback that could write dynamic trigger state (run counts,
  runtime hours, baselines) into static config; a tripwire test locks the
  invariant in. Verified live: a run count persists across a Home Assistant
  restart via `.storage` and is never written to the config entry.
- **Faster local test runs.** `pytest-xdist` parallelizes the backend suite
  ~3× (`-n auto --dist loadfile`) for local development; CI stays serial for
  determinism. Coverage is still gated at 98%.
- **Cleaner internals.** The refresh-time trigger evaluation and two panel
  render clusters (progress bars, history timeline) were extracted into focused,
  individually-tested modules; a new test guards that the panel dialog and the
  options flow stay at field parity.

## [2.12.1] - 2026-07-04

### 🐛 Run counts and runtime hours are now visible before the target fires

- **State-change tasks show their count.** A task counting on/off cycles via a binary sensor (e.g. "washer ran X times") kept its count internal — the UI showed nothing until the target was reached. The persisted count now surfaces on every refresh, so the new progress header reads "6 / 30 · 20 %" the whole way there. Reported in the [community thread](https://community.home-assistant.io/t/995556) (post #16) — thanks Mike!
- **Runtime tasks show their accumulated hours** the same way (including live on-time while the device is currently running), instead of staying blank until the target hours fired.
- Tip for cycle counting: set **To state: `on`** on the trigger so one washer run counts once — with no from/to filter, every transition counts (on *and* off = 2 per run).

## [2.12.0] - 2026-07-04

### ✨ Sensor charts, redesigned

The task detail's sensor graphics were rebuilt from scratch:

- **Full-width, responsive chart** with round axis ticks and gridlines, crisp labels, and year-aware date ticks (a "Jun … Feb" range can no longer read backwards).
- **Danger zone**: the area beyond a threshold is shaded and the line segments inside it turn red — a crossing is visible at a glance instead of hiding in a thin dashed line.
- **Counters tell a progress story**: "8,507 / 15,000 km · 57 %" with a colored progress bar, plotting the cumulative value since the last service against the target line — no more negative odometer axes. The same progress header now also covers **state-change counts** and **runtime hours** vs. their targets.
- **Crosshair** that follows your finger/cursor (value + date), **7d/30d/90d/1y range switching**, completion markers in a calm bottom lane, and a dashed degradation projection — now also shown when a slow "stable" slope still carries a real days-until-threshold prediction.
- Charts for entities **without long-term statistics** (input booleans, sensors without a `state_class`) now say so in a small note instead of silently showing a sparse line.
- The cost/duration chart got a true time axis, per-axis round ticks, and point tooltips.

### ✨ Auto-complete when the sensor recovers (opt-in, #53)

For sensor-triggered tasks, refilling the salt or swapping the filter IS the maintenance — a new per-task option records the completion automatically when the trigger clears itself: `last performed` and the time-between-services statistics stay real without opening the app. Off by default; manual completes are unaffected, a just-completed task never double-records, and archived/disabled tasks are ignored. Thanks @byoung79 for the request (#53).

### 🛠️ Under the hood

- The frontend TypeScript baseline was cleaned to **0 errors** and `tsc --noEmit` is now a blocking CI step.
- Object cards skip rendering while off-screen (`content-visibility`), keeping large installs (100+ objects) snappy.
- Mini-sparklines tint red while their trigger is active.
- Architecture docs synced (55 WS commands incl. the documents API); the dev-environment seeder no longer races a running HA.

## [2.11.0] - 2026-07-03

### ✨ Documents & manuals — attach files to your maintenance objects

A complete document-management feature: keep the manual, warranty, invoice, spare-part list or a photo right on the object it belongs to.

- **Attach any file** (PDF, image, …) to an object. Blobs are stored **backup-safe under `/config`** and **content-addressed with reference counting**, so uploading the same file to several objects keeps a single shared copy (you get a "deduped, no extra space" hint).
- **Categories** (Manual / Warranty / Invoice / Spare parts / Photo / Other) + free tags, with inline **edit** of title/category.
- **Open in place** — click a document to open it: images in an in-app lightbox, PDFs and other files inline in a new tab, with image thumbnails in the list and a separate download button.
- **Fast capture** — multi-file upload, drag & drop, and **camera capture** on mobile; optional **web-links** (zero storage) for manuals that live online.
- **Documents at the task** — link an object's documents to a specific task, and for a PDF set a **jump-to page** so opening it lands on the relevant section.
- **Storage overview** — a collapsible **Document storage** card on the panel overview shows the real backup footprint, the space saved by dedup, and a per-object breakdown; click an object row to jump to it, or **search every document** from the card. A `sensor.<config>_document_storage` (`device_class: data_size`) exposes the totals for automations.
- **Lifecycle & hygiene** — refcount-aware deletion (bytes freed only with the last reference), archiving keeps documents (inert), and a boot-time **repair issue** cleans up orphaned or dangling blobs after a crash or partial restore. Export/import carries document metadata + web-links (the binaries travel via the HA backup).

Documents are keyed by the object's own id (so they survive export/import) and are served only through an **authenticated** endpoint — never a public static path.

## [2.10.9] - 2026-06-28

### 🐛 Notification picker + delivery now include notify *entities*, not just services

- **Single devices reappear in the notification-service dropdown.** The picker added in v2.10.6–2.10.8 only listed legacy notify *services*, so devices exposed as notify **entities** (Home Assistant's newer model, where many mobile-app and other single devices now live) were missing — only notify groups showed up. The dropdown now merges notify services **and** entities everywhere it appears (integration options, the panel, and the setup wizard).
- **And entity targets actually receive notifications.** Delivery now picks the right path per target: a legacy notify service (mobile-app device, notify group) gets the full payload — action buttons, tag, deep link — while an entity-only target is reached via `notify.send_message` (message + title; the entity model can't carry action buttons). The test-notification button, bundled notifications, and budget alerts all use the same dual path.

## [2.10.8] - 2026-06-28

### ✨ Notification-service dropdown in the setup wizard too

- The notify-service picker — added to the integration's options flow in v2.10.6 and the panel in v2.10.7 — is now also in the **initial setup wizard**, so choosing your `notify.*` service is consistent in all three places it can be set. As before, it stays free-text so a service that registers later still works.

## [2.10.7] - 2026-06-28

### ✨ Notification-service dropdown in the panel too

- The **Maintenance panel's** notification settings now offer the same notify-service **dropdown** that the integration's options flow gained in v2.10.6: your registered `notify.*` services (mobile apps, notify groups) are suggested as you type, so you no longer have to remember the exact slug. It stays a free-text field, so a service that registers later still works. (The generic `notify.send_message` entity-action is omitted, since our actionable reminders need the legacy services.)

## [2.10.6] - 2026-06-28

### ✨ Notification service picker + missing-service repair notice

- **Pick your notification service from a dropdown.** Global settings no longer make you type `notify.…` and guess the exact slug — they now list every registered notify service (your mobile apps, notify groups, …) to choose from. Free text still works for a service that registers later.
- **A missing notification service is now surfaced, not silent.** If the configured service stops existing (a phone app removed or renamed), reminders used to fail with no trace. Home Assistant now raises a repair notice naming the service so you notice. Only the configured service itself is checked — a misconfigured member *inside* a notify group is logged by Home Assistant, not here.
- **Clearer "Test notification" result.** Success now spells out that it only confirms the service is reachable; if one specific device receives nothing, check that device in your notify group and Home Assistant's logs.

### 🐛 Fixes

- **No more `notify_service_not_found` blocking your settings.** Configuring a notify service that wasn't registered at that exact moment — common with `mobile_app_*` services that register lazily — used to block saving entirely. Settings now validate the format and save; a genuinely missing service is surfaced by the repair notice above instead. Thanks @Good-seb for the report (#77).

## [2.10.5] - 2026-06-27

### 🐛 Fixes

- **Per-user mobile notifications now reach the right phone.** User-targeted notifications resolved the Companion-app notify service by the device's internal identifier (a webhook UUID), so the lookup always missed and notifications silently fell back to the **global** notify service. They now resolve `notify.mobile_app_<device-name>` correctly (the slugified device name, matching how Home Assistant registers the service), including for devices renamed in HA. Thanks @SkipCool33 for the precise diagnosis (#75).

## [2.10.4] - 2026-06-27

### 🐛 Fixes

- **The Maintenance panel is now enabled by default.** The sidebar panel (`/maintenance-supporter`) is the hub that the auto-dashboard's **"Open Maintenance panel"** button, **QR codes**, and **notifications** all link to — but it was off by default, so on a fresh install those links returned **404** (a #69 follow-up: "Open Maintenance panel does nothing"). It now defaults on. If you had previously turned it off, it stays off; you can still toggle it under the integration's options. Existing setups that never touched the setting will gain the **Maintenance** sidebar entry after updating.

## [2.10.3] - 2026-06-26

### 🐛 Fixes

- **Fresh install: the auto-dashboard's empty state now works.** On a brand-new setup (zero objects), the onboarding screen had two issues — both fixed (#69):
  - **"Add object" did nothing.** Home Assistant's `fire-dom-event` nests the payload under `ll_custom` in the dispatched event; the handler read the wrong field and silently ignored the click. It now opens the create-object dialog in place.
  - **The page reloaded every few seconds.** The dashboard "self-heal" (which recovers a genuinely broken strategy render) mistook the legitimate single-card empty state for a broken view and bounced the page. It now recognises the rendered empty-state card as a healthy render and leaves it alone.

  Both only affected the zero-objects empty state — once at least one object existed, neither path was reachable, and objects could always be created via the sidebar panel or the integration's config flow.

## [2.10.2] - 2026-06-25

### 🐛 Fixes

- **Archive moved to the task header.** In the task-detail view, Archive / Unarchive is now a button next to QR Code (mirroring the object's "Archive object") instead of a small per-row icon in the object's task list — clearer and easier to hit.
- **Task-row column alignment.** In the object detail, a task with no assigned user no longer shifts the type / due / action columns out of line — the assigned-user slot is now always reserved (it already was on the dashboard).
- **Larger Complete / Skip buttons** in the task rows.

## [2.10.1] - 2026-06-25

### 🐛 Fixes

- **Archive a single task directly from the object view.** The object-detail task rows now have their own **Archive / Unarchive** action (next to Complete / Skip), so retiring one task no longer means reaching for the object-level button. That object button — which archives the object **and all its tasks** by design — is now labelled **"Archive object"** (with its existing "object and its tasks" confirmation) so the scope is unmistakable.

## [2.10.0] - 2026-06-25

### 🗄️ Archive & retention — retire tasks and objects without deleting

A two-stage lifecycle (**Active → Archived → optionally Deleted**) that preserves the long-term record — cost/budget, warranty, completion history, adaptive learning — instead of losing it on a delete.

- **Archive any task or object.** Archived items are **hidden by default** in the panel and on the Lovelace card; a **"Show archived" toggle** reveals them. They go **inert** — a neutral `archived` status with no triggers, notifications, calendar entries, or active status counts — with **one exception: budget**, where already-spent costs keep counting toward the period totals.
- **Archiving an object cascades** to its tasks, and unarchiving restores exactly those. **Unarchiving a recurring task starts a fresh cycle** (next due = today + interval) instead of resurfacing as retroactively overdue. Completed one-off tasks stay "done".
- **Auto-archive** completed one-off tasks a configurable number of days after completion (**Settings → Archive & Retention**, default 14, `0` = off). Recurring / sensor-triggered tasks are archived manually only.
- **Auto-delete** is a separate, opt-in setting (default: never) that applies to **auto-archived one-offs only** — manually archived items are never auto-deleted.
- New WebSocket commands `task/archive` · `task/unarchive` · `object/archive` · `object/unarchive` (operator-write permission), and Archive/Unarchive actions in the panel task & object views and the quick-action dialogs.

_Terminology: a completed one-off is now consistently called **done**; **archived** is reserved for this feature._



### 🌍 Internationalization

- **Five new languages — Danish, Finnish, Norwegian Bokmål, Japanese, Hindi.** The integration now ships **18 UI languages** across all three surfaces (sidebar panel, HA config-flow + Repairs, and phone notifications). The new translations are machine-generated and CI-checked for key + placeholder parity across every locale; native-speaker corrections via PR are very welcome.

## [2.9.2] - 2026-06-24

### 🐛 Fixes

- **Dashboard-strategy self-heal no longer reloads unrelated dashboards (#68)**: the strategy shim's self-heal — which recovers a strategy view that lost Home Assistant's element-registration race — used a too-broad "is this view broken?" check (any Lovelace view with fewer than 3 cards) without verifying the view was actually a Maintenance Supporter strategy. On a normal dashboard with few cards it wrongly "bounced" the view (navigate away + back), reloading every card on it (including unrelated HACS cards). The self-heal is now scoped: it acts only on Home Assistant's explicit *"timeout waiting for … maintenance-supporter"* error card, or on a near-empty view whose Lovelace config is genuinely our strategy.

### 🔧 Internal

- **Translation key-parity is now CI-guarded.** `tests/test_i18n.py` fails the build if any backend `translations/<lang>.json` or runtime panel locale drifts from the English key set, if `strings.json` and `translations/en.json` diverge, or on placeholder/brace errors — across all 13 languages. This caught the `panel_title` setting's label/description being present in every locale but missing from `strings.json` (now fixed).

### ⚡ Frontend

- **Panel/card translations now load on demand.** The 12 non-English UI language tables moved out of the JavaScript bundles into per-language JSON files (`frontend/locales/<lang>.json`) served by the integration and fetched at runtime in the user's language; English stays bundled as an instant fallback. The panel bundle shrinks ~50% (≈688→343 KB), the card ~63% and the calendar card ~81%, and a translation change no longer requires rebuilding the frontend bundle. Steady-state rendering is unchanged.

### 🔧 Consistency

- **Global-settings validation ranges unified across the config flow and the panel.** The Integration-Options form and the panel's Settings tab (WebSocket) had drifted to different bounds for nine notification/budget settings. They now agree: the wider panel limits are adopted everywhere (e.g. snooze up to 168 h, notification intervals up to 720 h, monthly/yearly budgets up to 10M/100M, max notifications/day up to 1000), while `notification_bundle_threshold` (2–20) and `budget_alert_threshold` (10–100) are tightened on the panel path so neither can be set below its sensible documented minimum.

## [2.9.1] - 2026-06-23

### 🐛 Fixes

- **CSV export now works in the Home Assistant Companion app**: the objects-table CSV export and the Settings JSON/YAML/CSV exports used a download pattern (detached anchor + immediate blob-URL revoke) that silently failed inside the Companion app's WebView (reported on iOS). Downloads now mirror Home Assistant's own `fileDownload` — DOM-anchored, `target="_blank"`, late blob-URL revocation — so they complete in the mobile app as well as the browser.

### 🌍 Internationalization

- **Completed panel/card translations**: the calendar card's window labels (`cal_past_windows`, `cal_forward_windows`) and the history-edit dialog (`history_edit_title`, `history_edit_timestamp`) had hardcoded English fallbacks; they are now translated in all 13 languages. The object quick-actions labels were also repointed at existing localized keys, so every `t()` reference resolves (0 gaps).

## [2.9.0] - 2026-06-22

### ✨ Warranty tracking + objects table (#67)

- **Per-object warranty date** (`warranty_expiry`): record when each object's warranty runs out. The panel shows a colour-coded status chip — green *"valid until …"*, amber *"expires in N days"* (within 60 days), or red *"expired"* — in the object detail and the new objects table. Editable everywhere objects are: the panel dialog, the config flow, the `add_object` service, and JSON/CSV import & export.
- **Objects table view**: the *All Objects* view gains a cards/table toggle. The table lists your objects in columns; on mobile it falls back to cards.
- **Configurable table columns**: pick which columns the table shows under **Settings → Objects table columns** (a global setting), from known object fields — Name (always on), Manufacturer, Model, Serial number, Installed, Warranty, Area, Manual, Notes, Tasks, and an actions column. Defaults to all except Manual/Notes.
- **Objects CSV export**: a button on the objects table downloads one row per object — including objects with no tasks (which the existing per-task CSV skips) — with the full asset record. Localized in all 13 languages.

### 🐛 Fixes

- **NFC-linked task titles no longer misaligned** (#66): a task with an NFC tag had its title (and the columns after it) shifted right of the other rows in the dashboard list. The task list now uses a shared CSS subgrid so every row's columns line up regardless of which optional badges a row carries — fixed on desktop and mobile.
- **JSON/CSV export now round-trips the full object record**: `documentation_url` and `notes` were silently dropped from object export/import (since 1.4.0 / 1.4.10) — backups now preserve and restore them (alongside the new warranty date).
- **Settings no longer bounce you out of the panel**: changing any global setting from the panel's Settings tab (a feature toggle, a table column, …) re-registered the sidebar panel, which kicked you back to the Home Assistant default dashboard. The panel is now re-registered only when the sidebar *title* actually changes.

## [2.8.4] - 2026-06-13

### ✨ Delegate write access to chosen non-admins (opt-in)

You can now let specific non-admin Home Assistant users create, edit and delete maintenance content — without making them HA admins. It's **off by default**: list the users under **Panel Access**, then turn on **"Allow selected users to create, edit and delete"** (in the panel's *Settings → Panel Access* tab, or via *Settings → Devices & Services → Maintenance Supporter → Configure → Panel Access*). Admins always have full access; everyone else stays read-only (Complete / Skip / QR). Both controls are admin-only, so an operator can never grant themselves write. Localized in all 13 languages.

### 🔒 Security hardening (audit follow-up)

A focused security review found no critical or high issues; these close the medium/low findings (least-privilege, data-minimisation, defense-in-depth):

- **Permissions are enforced server-side**, not just hidden in the UI: content create/edit/delete is admin-only (or delegated operators, see above), while global settings, import and vacation stay admin-only.
- **User list** no longer reveals admin/owner flags to non-admin callers; `tasks/by_user` is self-or-write.
- **Data export** (JSON + CSV) now requires admin.
- **Documentation-URL handling hardened** — control-character / whitespace-masked and non-`http(s)` URLs are rejected, and the panel renders the link only when it is a real `http(s)` URL.
- **Diagnostics** redact task checklists and drop the raw trigger entity state (which can carry a presence/location value) from the downloadable dump.
- Verbose task/object-name and NFC-tag completion logs demoted to debug.

### 🧹 Internal

- Fixed a stale frontend i18n-parity test (the expected-language list was missing `zh` since #64).
- **2,094 tests**, 98% coverage.

## [2.8.3] - 2026-06-12

### ✨ Simplified Chinese (zh-Hans) — 13th language (#64)

Maintenance Supporter now speaks **Simplified Chinese** across all three surfaces — the panel/card UI, Home Assistant's config-flow + Repairs UI, and phone notification messages. Thanks to **@austinclg** for the contribution. The panel/card bundles were rebuilt from source so the new strings actually ship to users.

### 🐛 Localized notifications for regional language codes

Notification messages are keyed by a 2-letter language code, but `notification_manager` read Home Assistant's full code (e.g. `zh-Hans`, `pt-BR`) without normalizing it — so localized notifications silently fell back to English for any regional code. Home Assistant always reports Chinese as `zh-Hans` / `zh-Hant`, so this was needed for the new translation to reach notifications; it also fixes Brazilian Portuguese, British English, and similar. Language normalization is now centralized in a single helper (`helpers/i18n.normalize_language`) used by every consumer, so it can't drift again.

## [2.8.2] - 2026-06-04

### 🐛 Dashboard strategy timeout — self-heal (follow-up to 2.8.1)

2.8.1 shrank the strategy module to win Home Assistant's 5 s registration race more often, but on frontends with many plugins it could still intermittently fail — and deeper investigation found the real cause: **HA's frontend swaps in a *scoped* custom-element registry during boot.** The strategy element, defined at module load, can end up on a registry the dashboard renderer no longer uses, so HA's `whenDefined` times out and leaves the dashboard blank (the error is logged to the console only).

The shim now **self-heals**: when it detects a strategy dashboard that rendered empty, it forces a fresh re-import of itself (re-registering the element on the *currently active* registry) and re-resolves the view — recovering the real dashboard automatically, without a manual reload. It only acts on a broken strategy view and never disturbs a healthy dashboard.

Verified on a live plugin-heavy system: the re-register + re-resolve recovery restored the full dashboard in every observed failure (9/9), and healthy dashboards are unaffected.

## [2.8.1] - 2026-06-04

### 🐛 Dashboard strategy: "Timeout waiting for strategy element …"

On systems with many frontend plugins (card-mod, layout-card, mushroom, …), opening the auto-generated Maintenance Supporter dashboard could intermittently fail with *"Timeout waiting for strategy element ll-strategy-dashboard-maintenance-supporter to be registered"*. Home Assistant loads custom frontend modules with a fire-and-forget, un-ordered `import()` and then only waits 5 s for a `custom:` strategy element to register — so on a cold load the full strategy bundle could lose that race against the rest of the frontend booting.

The dashboard strategy is now registered by a **tiny, zero-import shim** that defines the element synchronously and lazy-loads the full bundle on first use, so registration wins the race far more reliably. The shim also **self-heals**: if it does load late, it nudges Home Assistant to re-render the view instead of leaving the timeout error on screen.

If you still hit the error on a very busy frontend, a hard-reload (Ctrl+Shift+F5) clears it; the strategy can also be opened from the sidebar panel, which loads independently of this race.

## [2.8.0] - 2026-06-04

### ✨ Rename the sidebar panel (#63)

The sidebar panel was hard-titled **"Maintenance"**, which collides with Home Assistant's own built-in *Maintenance* dashboard (2026.5+). You can now give it any name. Set **Sidebar panel title** in **Settings → Options → General Settings**, or directly in the panel's **Settings** tab — leave it blank to keep the default "Maintenance". The change applies immediately, no restart needed.

### 🌍 Complete panel translations for 10 languages

45 panel/card strings added with the v2.1–v2.4 features (vacation status chips, budget/groups quick-actions, the history dialog, KPI tooltips, delete confirmations, the loading spinner) were only translated in English and German — Dutch, French, Italian, Spanish, Portuguese, Russian, Ukrainian, Polish, Czech and Swedish users saw English placeholders for them. All ten languages are now complete, and a parity test keeps every language block in lockstep so this can't recur.

### 🧹 Internal — DRY cleanups

Behavior-neutral refactors from a full-codebase audit: a single shared task-status helper (was duplicated across the sensor, binary-sensor, and model), one history parse/sort routine, one vacation wire-serializer, and named constants for the warning-days / interval defaults instead of scattered literals. Added cross-layer guard tests so the Python and TypeScript copies of the interval-unit and schedule-kind vocabularies can't silently drift.

## [2.7.1] - 2026-05-25

### 🐛 Compound-trigger editing in Settings → Options was broken

Editing a task's **compound** trigger from **Settings → Options → Edit Trigger** raised an internal `UnknownStep` error as soon as the logic form was submitted — the options-flow compound steps were registered under names that didn't match the form IDs Home Assistant routes to. Compound triggers can be created and edited there again. (Creating a compound trigger during initial object/task setup was unaffected — only the options-flow edit path broke.)

### 🧹 Internal — testing & CI hardening

- **Test coverage raised to 98%** (from ~95%) and enforced in CI (`--cov-fail-under=98`) on Python 3.13 and 3.14, so regressions can't slip in.
- CI now type-checks with `mypy --strict` (the schedule/calendar code is fully annotated) and provides `babel` for the localized calendar-entity labels.
- Dependency: `qs` 6.15.1 → 6.15.2 in the dev/test toolchain (Dependabot).
- Docs: refreshed test/coverage stats and replaced the stale per-module tables in ARCHITECTURE with a regenerate-on-demand command.

## [2.7.0] - 2026-05-24

### ✨ Calendar-pattern schedules

Beyond day/week/month/year intervals, a task can now follow calendar-anchored recurrence:

- **Specific weekdays** — e.g. "every Mon & Thu".
- **Nth weekday of the month** — e.g. "1st Saturday" (test the smoke alarms); 1st–5th or *last*, with an optional month restriction.
- **Day of the month** — e.g. "the 15th", clamped to the month length (so a "31" lands on Feb 28/29).

Choose the pattern from the **Schedule type** selector in the task dialog, the initial config flow, and the per-task options flow. The recurrence appears everywhere a task does — the panel, the Lovelace card, the calendar-entity event ("1st Saturday"), and the vacation projection — localized in all 12 languages. The `add_task` service accepts the new kinds, and they round-trip through **JSON/YAML import-export** intact (CSV degrades them to `manual`, since flat columns can't represent them).

### 🧹 Internal — recurrence model rebuild

A task's scheduling data moved from flat, leak-prone fields (`interval_days` / `interval_unit` / `schedule_type` / …) to a single **Schedule value object** — a discriminated union keyed by `kind`, stored as a nested `schedule` object. Consumers now read computed values (`next_due`, `span_days`) instead of raw rule fields, which makes the unit-misnomer bug class (#58/#59) structurally impossible and is what made calendar patterns expressible in the first place. **Existing tasks migrate automatically and losslessly** (config-entry `minor_version 2 → 3`); old `.storage` data and old export files keep loading unchanged.

## [2.6.4] - 2026-05-24

### 🐛 Sensor (trigger) tasks: choose the safety-interval unit (#58/#59 follow-up)

The optional time-based **safety interval** on sensor-triggered tasks could only
be set in **days** from the UI, even though the backend already supported
weeks/months/years. The unit selector (days / weeks / months / years) now appears
next to the safety interval in both the **panel task dialog** and the
**config/options-flow trigger steps** — so e.g. a "service every 6 months unless
the sensor fires first" task can be configured directly. The "Safety interval
(days)" label is now just "Safety interval", localized in all 12 languages.

A 360° sweep closed the remaining `interval_unit` / `due_date` gaps so the unit
works on **every** create/edit/round-trip path:
- the **`add_task` service** now accepts `interval_unit` + `due_date` (schema,
  handler, and `services.yaml`), so automations can create month/year/one-time tasks;
- **JSON / YAML import** now preserves `interval_unit` + `due_date` (they were
  written on export but dropped on import — round-trip is whole again).

(The Lovelace **card / dashboard** create + edit already use the shared task
dialog, so they were covered automatically.)

### 🐛 Audit fixes — unit-aware consumers

A fresh-eyes audit found three more places that still treated the interval as raw days:
- **Vacation preview** projected a 6-month task as due in 6 *days* — now calendar-aware.
- **Calendar entity** event description showed "3 days" for a 3-month task — now shows the real day-span.
- **Adaptive scheduling** (days-based by design) could corrupt a weeks/months/years task's schedule when a suggestion was applied (`interval_days` overwritten, unit left intact); adaptive is now restricted to day-unit tasks, with a defensive guard on apply.

### 🧹 Internal — DRY

Single-sourced the interval-unit plumbing that had been copy-pasted while threading the feature through every surface: shared `interval_unit_selector()` + `apply_interval_unit()` config-flow helpers, a frontend `_renderUnitSelect()`, and all unit literals now flow from `INTERVAL_UNITS`.

## [2.6.3] - 2026-05-24

### 🐛 Weeks/months/years units now render correctly in the UI (#59)

The new interval units were stored and computed correctly on the backend, but
several frontend surfaces still treated the interval as raw days — so a "1 year"
task (interval `1`) looked broken:
- the task-detail countdown bar (and overview row bar) stayed near 0 %,
- the **calendar** projected a yearly/monthly task at ~1-day steps, spamming the
  window with daily occurrences, and
- interval labels read e.g. "1 days" instead of "1 Years".

All of these now use the real, unit-aware day-span via a shared helper
(`intervalSpanDays` / `daysProgress`), so progress bars, the calendar tab, the
Lovelace calendar card, and the KPI/quick-action labels are calendar-correct for
days/weeks/months/years. New browser tests cover the projection and progress math.

### 🐛 Due-soon alerts for weeks/months/years tasks (#58 follow-up)

A weeks/months/years task didn't warn early enough: the "due soon" window was
capped at the raw interval *count* (`min(warning_days, interval_days)`), so a
6-**month** task with a 14-day warning collapsed to a 6-day window and stayed
OK until ~6 days out. The cap now measures the interval in real calendar days
(`interval_span_days`), so the warning fires exactly as configured. Pinned with
regression tests.

## [2.6.2] - 2026-05-23

### 🐛 Monthly/yearly interval reset to "days" on edit (#58)

A task set to a **weeks / months / years** interval (or a one-time `due_date`) was silently reset to **days** as soon as its dialog was reopened and saved — and its next-due date was recomputed wrongly (e.g. a half-yearly task showing "due in 12 days"). The WebSocket response builder (`_build_task_summary`) didn't echo `interval_unit` or `due_date`, so the task dialog hydrated them as empty → "days" and the next save overwrote the real schedule. Both fields are now included in the response. This is the same class of bug as #50; the field-audit tripwire test has been extended to cover `interval_unit` and `due_date` so it can't regress again.

## [2.6.1] - 2026-05-23

### 🐛 Sensor attributes for one-time tasks + interval units

The per-task sensor now exposes **`interval_unit`** and **`due_date`** as attributes, so monthly/yearly and one-time tasks read correctly in templates and automations — previously a "3 months" task showed `interval_days: 3` with no unit, and a one-time task hid its due date. Attribute display names are localized in all 12 languages.

### 📝 Docs

Updated README, CONFIGURATION and ARCHITECTURE for one-time tasks + calendar interval units (days / weeks / months / years), and corrected the sensor attribute name `next_due_date` → `next_due` in the README.

## [2.6.0] - 2026-05-23

### ✨ One-time tasks (#54, forum)

Tasks can now be scheduled as **one-time** — a single, non-recurring job with an explicit **due date**. It behaves like any other task (status, warnings, completion, history) until you complete it, then it is **archived**: it no longer counts as active, disappears from the card, and shows a muted **"Completed"** badge in the panel. Pick *One-time* as the schedule type in the task dialog, the config flow, or the options flow.

### ✨ Calendar interval units — weeks, months, years (#54)

Time-based tasks are no longer days-only. Choose an **interval unit** — *days, weeks, months* or *years* — and the next due date is computed with real calendar arithmetic (a "3 months" task due on the 31st clamps to the last valid day; leap years are handled). No external dependencies. Existing tasks keep behaving as days.

### 🔁 Round-trip everywhere

The two new fields (`interval_unit`, `due_date`) are persisted and exported/imported across **JSON, YAML and CSV**, and surfaced through the WebSocket API and the config/options flows — all 12 translations updated. New round-trip and flow tests cover every path.

## [2.5.0] - 2026-05-23

### ✨ Action buttons — act on tasks from any dashboard (#49)

Each task now exposes **action buttons** on its object device — `button.<object>_<task>_complete`, `_skip`, `_reset` — so you can complete/skip/reset a task from a chip, tile, or bubble-card pop-up without opening the panel. They run through the same coordinator action layer as the services and mobile-notification actions (no duplicated logic), and a disabled (paused) task's buttons are unavailable. For data entry (cost/notes), use the card's ✓ or the panel — a button entity completes one-tap.

### ✨ Lovelace card: add / edit / delete (panel parity)

The card gained **+ Object** and **+ Task** header buttons, and tapping a task row opens quick-actions (Complete / Skip / Reset / Edit / QR / Delete) — reusing the panel's existing dialogs, so a dashboard can now do day-to-day management without the panel.

### ✨ Create services: `add_object` and `add_task`

New `maintenance_supporter.add_object` / `add_task` actions for automations and scripts; both return the new `entry_id` / `task_id` so you can chain them. They share the object/task creation path with the WebSocket commands (DRY).

### ✨ YAML export & import are now first-class

Added a **YAML export** button next to JSON and CSV, and the importer now accepts YAML as well as JSON — so every format (JSON / YAML / CSV) round-trips.

### 🐛 Export fixes

- **CSV export** crashed (`TypeError` → "action failed, try again") when a task had no checklist (`checklist: null`); `.get("checklist", [])` returned `None`, which the CSV writer iterated. Fixed across CSV and JSON/YAML export.
- **YAML export** crashed (`RepresenterError`) on data the JSON path coerced (e.g. tuples). YAML now normalizes through JSON first, so it works whenever JSON does.

## [2.4.3] - 2026-05-22

### 🌐 i18n: localized summary sensor names in six more languages

The `Needs attention` and `Total tasks` summary-sensor names still fell back to English on **Czech, Polish, Portuguese, Russian, Swedish, and Ukrainian** installs (the other languages were already translated in 2.4.0). They're now localized — `sensor.maintenance_supporter_needs_attention` and `sensor.maintenance_supporter_total_tasks` show translated friendly names everywhere.

## [2.4.2] - 2026-05-22

### 🐛 Summary sensors update immediately when an object is deleted

Deleting a maintenance object left the global summary sensors showing the old counts until the next status event or a restart — and deleting the *last* object left them stale until restart. The summary coordinator listened for object *additions* and per-object updates but not removals; it now also reacts to entry removal (a new `SIGNAL_OBJECT_ENTRY_REMOVED` dispatched from `async_remove_entry`), recomputing instantly and detaching the removed object's listener. The panel KPI chips were always correct (they recompute live per request); this aligns the entities — and the dashboard-strategy headline that reads them — with the panel. Pinned with a regression test.

## [2.4.1] - 2026-05-21

### 🐛 Stable, language-independent summary-sensor entity IDs

The six summary sensors (2.4.0) used `has_entity_name`, which derives the entity-id slug from the **translated** entity name in Home Assistant's system language. On a non-English system language that produced localized IDs (e.g. `sensor.maintenance_supporter_überfällig`) that didn't match the documented `sensor.maintenance_supporter_overdue` namespace — defeating the point of sensors meant to be referenced in dashboards and templates. The entity IDs are now pinned to the documented English slugs on every install, while the **friendly name stays localized**. Existing English installs are unaffected (the ID is unchanged). Pinned with a regression test that registers the sensors under a German system language and asserts the IDs stay English.

## [2.4.0] - 2026-05-20

### ✨ Native summary sensors (#49)

Six aggregate count sensors on a global **Maintenance Supporter** device, so you can put the KPI numbers on chips, badges, or bubble-card pop-ups without writing template sensors:

- `sensor.maintenance_supporter_overdue`
- `sensor.maintenance_supporter_due_soon`
- `sensor.maintenance_supporter_triggered`
- `sensor.maintenance_supporter_needs_attention` (overdue + due-soon + triggered)
- `sensor.maintenance_supporter_ok`
- `sensor.maintenance_supporter_total_tasks`

They update live (object changes, sensor triggers, object add/remove).

### ♻️ One counting implementation (DRY)

Status counts now come from a single aggregator (`helpers/aggregate.py::compute_status_counts`). It feeds the new summary sensors **and** the `maintenance_supporter/statistics` endpoint that powers the panel KPI chips and the Lovelace card header. The dashboard-strategy Overview headline now renders those summary entities via a markdown template instead of counting client-side at generation time — so it's live, and the entities, panel chips, and strategy headline can never show different numbers. Verified live: entities == `/statistics` == task-sensor ground truth. A regression test pins the statistics endpoint and the aggregator to the same numbers.

## [2.3.8] - 2026-05-20

### 🐛 Sensor trigger stuck at OK after a brief `unavailable`/`unknown` blip

A threshold (or counter) trigger that had already fired would silently fall back to **OK** if the monitored sensor briefly went `unavailable` or `unknown` and then returned with the value still beyond the threshold. Reported for a heating system: `system pressure < 1.4 bar` triggered correctly, but that sensor flaps to `unknown` many times a day, and the first blip after triggering left the task stuck at OK despite the low pressure — exactly the kind of alarm you don't want silently cleared.

Root cause: the base trigger handler deactivated the trigger on `unavailable`/`unknown` but left the threshold debounce latch (`_threshold_exceeded`) set, so the next re-evaluation short-circuited and never re-armed. A transient `unavailable`/`unknown` now carries "no new data" — it no longer deactivates an active trigger (a genuinely missing trigger entity is still surfaced via the repair flow). Affects **threshold** and **counter** triggers (shared base handler); `state_change` and `runtime` already handled it correctly. Pinned with regression tests for `unknown`, `unavailable`, and non-numeric states.

## [2.3.7] - 2026-05-20

### 🐛 Lovelace card: sort by due date within a status

Reported on the community forum — a task due in 3 days could appear above one due in 1 day. The card sorted by status only (overdue / triggered / due_soon / ok), and because `Array.sort` is stable, same-status tasks kept their backend/creation order instead of their urgency. Added a secondary sort: within a status, soonest-due first; tasks with no due date sort last. Pinned with a component test (`__tests__/card-sort-due-date.test.ts`).

## [2.3.6] - 2026-05-20

### 📝 Docs: corrected entity-id naming and the "count overdue" template (#56)

The README documented entity IDs with a `sensor.maintenance_*` prefix that the integration never produces. Real task sensors are named `sensor.<object>_<task>` (Home Assistant's `has_entity_name` convention — the object is the device, the task is the entity), e.g. `sensor.family_car_oil_change`. The documented "count overdue tasks" template filtered on `match('sensor.maintenance_')` and therefore always returned 0.

Filter by integration instead — `integration_entities('maintenance_supporter') | select('match', 'sensor.') | select('is_state', 'overdue')` (verified against a 59-sensor setup). Also corrected the automation/service examples that used the bad prefix and added an **Entity naming** section. No code change: entity IDs are unchanged — renaming them would break existing automations and dashboards.

## [2.3.5] - 2026-05-12

### 🔎 Self-diagnostic logging in the dashboard strategy bundle

After v2.3.4 fixed the *initial* timeout, a follow-up report came in where the same timeout returned after a browser restart. The fix in v2.3.4 made the script tiny but did not give us any visibility into whether the script actually ran on a given page load — so we couldn't tell remote-user reports apart (cached old URL? Lovelace resource conflict? CSP block?).

Strategy bundle now emits a clear console banner on load:

```
[maintenance-supporter] strategy bundle v2.3.5 loaded — registrations: {dashboard: ok, editor: ok, section: ok} — run maintenanceSupporterDiagnose() in console for full state
```

And `window.maintenanceSupporterDiagnose()` returns a one-call snapshot of `customElements` registration, `customStrategies` entries, loaded script URLs, and matching Lovelace resources — so debugging a future timeout takes one console call instead of a six-line snippet users couldn't always run.

If `customElements.define()` silently fails (another module clobbered the tag), the bundle now logs a clear FATAL error instead of staying quiet.

## [2.3.4] - 2026-05-08

### 🐛 Dashboard strategy fails to load on slow connections (#52)

`Error: Timeout waiting for strategy element ll-strategy-dashboard-maintenance-supporter to be registered`. HA's strategy loader has a 5 s timeout on `customElements.whenDefined()` for `custom:`-prefixed strategies. The strategy bundle was 510 KB because it eagerly imported every dialog component (object / task / complete / history-edit / qr / quick-actions ×2) plus the three Phase 5 section cards (vacation / budget / groups). On slow links the file didn't finish parsing inside 5 s and the dashboard threw the timeout.

Split the bundle: the entry now is **13 KB** and registers `customElements.define()` immediately. The heavy modules — dialog-mount and the three section cards — are pulled in as separate chunks via dynamic `import()` only when actually rendered. Dashboards with the strategy now open instantly.

Bundle layout changed: strategy lives at `/maintenance_supporter_strategy/maintenance-dashboard-strategy.js` with `chunks/` siblings. Existing dashboards keep working — the strategy is identified by `custom:maintenance-supporter` (a logical name resolved via `window.customStrategies`), not by URL.

## [2.3.3] - 2026-05-02

### 🐛 Panel scroll behaviour is now consistent

Clicking a KPI tile, switching tabs (Dashboard / Calendar / Settings), or drilling into an object/task always lands you at the top of the new view — previously the Objects KPI silently no-op'd while the four filter KPIs scrolled, and tab/sub-view changes left you at the previous scroll position. Verified across 7 navigation paths via Playwright.

## [2.3.2] - 2026-05-03

### 🛡️ Test action is validate-only — no side effects

The completion-action Test button no longer fires the actual service-call. Previously it would e.g. reset a vacuum's dirty-time sensor or increment a counter for real, just from clicking Test. Now five checks run before save, none with side effects:

- Service format matches `domain.service`
- Service exists in `hass.services` (catches typos)
- Cross-domain whitelist for `homeassistant.*` / `scene.*` / `notify.*` / `persistent_notification.*`
- Otherwise entity domain must match service domain
- Target entity exists in `hass.states`

Button label is now "Validate configuration"; the action fires only when the task is marked complete.

### 🐛 Calendar past-mode shows event types instead of status

Past-mode rows (← 30 d / ← 90 d) used to label completed/skipped events with their derived status (`OK` / `DUE_SOON`) — same badge a current OK task shows, easy to mistake for "nothing happened". Now they read **Completed / Reset / Skipped / Triggered / Trigger replaced**. Forward mode is unchanged (still shows projected status). Color coding is unchanged.

Adds the missing `trigger_replaced` translation (EN + DE).

### 🎨 Calendar chips are symmetric

Was `[← 30d] [← 90d]   [7 days] [14 days] [30 days] [1 year]` — past + forward looked alike. Now `[−30d] [−90d] • [+7d] [+14d] [+30d] [+1y]` with explicit −/+ and a dot separator.

### Tests

1608 backend, 60 frontend (+1 regression test asserting no service-call on Test click).

## [2.3.1] - 2026-05-03

Patch release fixing five v2.3.0 follow-up bugs around HA's lazy-loaded form elements + missing dialog-mount feature props.

### 🐛 Object-edit dialog showed only the area picker (#46 follow-up)

Notes and every other text field on objects were invisible. `<ha-textfield>` rendered with `offsetHeight: 0` because HA lazy-loads it on first use and in the panel-custom + Lovelace contexts that load isn't always triggered.

**Fix:** new `<ms-textfield>` (`components/ms-textfield.ts`) — drop-in replacement, native `<input>` styled to match HA, identical API. Replaced in object-dialog (6×), task-dialog (25×), group-dialog (2×). Notes textarea uses native `<textarea>`.

### 🐛 Edit button broken in Lovelace / strategy dashboards (#50 follow-up)

The Edit button in the task quick-actions dialog silently crashed with `TypeError: ... 'toString'`. `dialog-mount.openEditTaskDialog` was passing a stub `{id: taskId}` to `task-dialog.openEdit`, which expected the full task.

**Fix:** `openEditTaskDialog` now fetches the full task via `maintenance_supporter/object` WS before opening.

### 🐛 Task-dialog feature sections hidden in Lovelace context (#50 follow-up)

When opened from a Lovelace card, the completion-action / quick-complete / schedule_time / checklist sections were all silently hidden. `dialog-mount` never set the corresponding feature-flag properties, so they defaulted to `false`.

**Fix:** new `fetchSettingsOnce(hass)` cache in `dialog-mount.ts` that reads `maintenance_supporter/settings` once per session and propagates feature flags + `defaultWarningDays` to the task-dialog before opening. Behaviour now identical to the panel.

### 🐛 Test action button now actually validates (#50 follow-up)

The Test action call signature diverged from the production action_listener (entity_id merged into data vs target as separate arg). Result: Test reported green for service/entity domain mismatches that would silently fail at completion time.

**Fix:** `_testAction` passes target as a separate arg, runs an up-front domain-mismatch check (with whitelist for cross-domain services like `homeassistant.*` / `scene.*`), and surfaces the real HA error message instead of a generic "failed".

### 🐛 Completion-action target picker not rendering (#50 follow-up)

The target-entity picker was invisible — same lazy-load class as `<ha-textfield>` but for `<ha-entity-picker>`.

**Fix:** replaced `<ha-entity-picker>` with `<ha-form>` configured with `selector: { entity: {} }`. ha-form is reliably registered and lazy-loads its child pickers internally. Domain restriction removed (was filtering out e.g. `counter.*` helpers); an inline hint explains the service-domain-must-match-entity-domain requirement.

### 🧪 Tripwire for the lazy-load class

New `__tests__/dialog-no-lazy-load-elements.test.ts` mounts each major dialog and asserts the shadow DOM contains none of `ha-textfield` / `ha-textarea` / `ha-entity-picker`. Forces future dialogs to use the wrappers from the start.

### Tests

- 1608 backend (unchanged from v2.3.0)
- 59 frontend (was 54 + 5 new tripwires)
- 20/20 live consistency check across 4 service/entity domain scenarios

## [2.3.0] - 2026-05-02

### 🐛 Fix — `on_complete_action` settings now persist on save (#50)

Configuring per-task **Action on completion** (press a button, run a script, etc.) appeared to fail: settings showed empty after saving + re-opening the task. Editing any other field then nulled the persisted action because the dialog re-sent its empty local state.

**Root cause:** the `on_complete_action` and `quick_complete_defaults` fields were being persisted correctly, and the action listener was firing them on completion — but the WS response builder `_build_task_summary` was missing both fields. The dialog hydrated with `undefined` on every reload.

**Fix:** add the two fields to `_build_task_summary`. Plus 3 tripwire tests pinning field-completeness across `_build_task_summary`, `_build_object_response.object`, and `_build_full_settings` so the same class of regression can't ship for any future field.

### ✨ Feat — Full Card/Strategy ↔ Panel feature parity

The Lovelace card and dashboard strategy now offer every action the panel's Task-Detail page does, in-place, without forcing a panel-roundtrip.

**Quick-actions dialog** (opens when you click any task row in the card or strategy):
- Primary: Complete (rich dialog with notes/cost/duration), Skip (inline with reason), Reset (inline with date picker)
- Admin: Edit task, QR Code, Delete (with confirm)
- Inline expansion: history (last 20 entries with per-entry edit) + stats (times performed, total cost, avg duration)
- **NEW**: "Show stats + graphs" toggle reveals adaptive panels — Recommendation card with Apply/Reanalyze buttons, Sensor-Prediction with urgency banner, Weibull reliability curve, seasonal factors. All four reuse the existing panel renderers, so the Lovelace view is identical to what's in the panel.

**Object quick-actions dialog** (clicked from a task's object breadcrumb): meta + task list + Edit/Add task/Delete.

### ✨ Feat — Interactive Vacation/Budget/Groups section cards

The 3 status sections that previously deep-linked to the panel are now fully interactive in Lovelace:

- **Vacation card** — Enable toggle, start/end/buffer date inputs, Save + End-now buttons, exempt-task count
- **Budget card** — Monthly + yearly progress bars + spent display, Set monthly/yearly inputs, Save button
- **Groups card** — Add/rename/delete groups inline with task-count chips

Available via "+ Add Card" → "Maintenance Supporter — Vacation / Budget / Groups". Also work on a HA 2026.5+ dashboard via section-strategies.

### 🐛 Fix — Complete dialog inputs now render in Lovelace

When the complete-dialog was opened from a Lovelace card (vs the panel), the notes/cost/duration `<ha-textfield>` inputs rendered with zero height because `ha-textfield` isn't always lazy-loaded in the Lovelace context. Replaced with native `<input>` elements styled to match — works regardless of which HA elements are loaded.

### 🎨 UX — Edit/QR/Delete button layout

The secondary action row in the task quick-actions dialog (Edit / QR Code / Delete) was awkwardly right-aligned, leaving an empty gap on the left. Now Edit + QR Code group on the left as natural admin tools; Delete is pushed to the far right with `margin-left:auto` for visual separation as a destructive action.

### 🔧 Refactor — DRY-audit cleanup

Three extractions identified by a systematic audit of the codebase:

- **Recommendation-card visuals** → `renderers/recommendation.ts`. The bars + confidence badge are shared between the panel's task-detail page and the Lovelace quick-actions dialog. Future visual changes happen in one place.
- **Backend entry-load helper** → `_load_object_entry(hass, connection, msg)` in `websocket/__init__.py`. Replaces 7 instances of the same `entry not None / wrong domain / global` guard across 4 WS files. Beyond LOC saved: future WS handlers can't accidentally skip one of the three checks.
- **Section-card shared CSS** → `components/section-card-shared-styles.ts`. Each of the 3 section cards was carrying ~30 LOC of identical button + header + error/loading styles. Single source of truth.

### 🧪 Tests + verification

- 1608 backend tests pass (94.67% coverage, ≥90% required)
- 52 frontend tests pass
- 3 new tripwire tests prevent the #50 regression class from recurring
- 11/11 quick-actions WS endpoints verified live in Docker
- 12/12 section-card WS write paths verified end-to-end (vacation enable/dates/buffer, budget monthly/yearly, group create/rename/delete)

### 📦 Bundle sizes

- maintenance-card.js: 365 KB → 372 KB (+2%)
- maintenance-dashboard-strategy.js: 455 KB → 504 KB (+11%, mostly the 3 interactive section cards + adaptive renderers)
- maintenance-panel.js: 607 KB → 610 KB (~unchanged)
- maintenance-calendar-card.js: 365 KB → 366 KB (~unchanged)

## [2.2.0] - 2026-05-02

### Add — Calendar past-window + History entry editing

Two related features (Discussion #49 follow-up): review the last 30 days of completed maintenance and correct mistakes in old entries.

#### Calendar past-window (Phase C)

The Calendar Card now has a dedicated *past-window* chip group (`← 30 d`, `← 90 d`) visually separated from the existing forward chips (`7 / 14 / 30 / 1 y`). Past mode walks the task **history** instead of `next_due` and buckets entries by their actual completion / reset / skip date. Past windows automatically collapse empty days (otherwise 30 rows of "no events" would drown the few real ones).

YAML config: `past_days: 30 | 90` (mutually exclusive with `window_days`).

Click on a past event opens the **history-edit dialog** in-place (no panel navigation).

#### History entry editing (Phases A + B)

New WebSocket: `maintenance_supporter/task/history/update`. Patchable fields: `timestamp`, `notes`, `cost`, `duration`, `completed_by`. Read-only fields (`type`, `trigger_value`, `checklist_state`, `feedback`) stay untouchable — those carry semantic meaning that shouldn't be silently rewritten.

Identification: by the entry's `original_timestamp` (more stable than index across concurrent mutations). If the patch moves the latest lifecycle entry's date, `last_performed` is **automatically recomputed** so `next_due` math doesn't drift onto a stale anchor.

UI:
- Task detail → History tab → each completed/reset/skipped entry gets a small Edit button (✏️) → opens `<maintenance-history-edit-dialog>` with date / notes / cost / duration fields. Triggered entries are not editable (auto-generated by sensors).
- Calendar Card past-event click → same dialog, fired via `ll-custom maintenance-supporter:edit-history` event → strategy bundle's handler mounts the dialog onto `document.body` (works from any Lovelace context).

### Tests — intensive verification

Coverage:

- **14 unit tests** (`tests/test_history_edit.py`):
  edit-notes / edit-cost+duration / clear-with-null / unknown-timestamp / unknown-task / unknown-object / invalid-timestamp / non-admin-rejected / latest-completion-bumps-last_performed / older-entry-doesn't / older-becomes-latest / non-lifecycle-doesn't / persistence / WS-contract.
- **9 frontend bucketer tests** for the past-window logic (`__tests__/calendar-bucket.test.ts`).
- **18-step live E2E roundtrip** (`docker/config-dev/verify_history_edit.py`) against HA 2026.5.0b0 covering all 6 patch scenarios + 2 error paths. **18/18 ✓.**

Total: **1604 backend tests + 52 frontend tests + 18 live E2E checks** — all green.

ruff ✓.

## [2.1.1] - 2026-05-02

### Fix — Stats-Bar lifted above the tab bar so KPIs work from every tab

v2.1.0 made the KPI numbers clickable filters (Overdue / Due Soon / Triggered) — but the stats-bar was rendered inside `_renderDashboard()`, so the KPIs disappeared whenever the user switched to the *Calendar* or *Settings* tab. The `_filterByStatus()` helper had a tab-auto-switch fallback ready, but the user could never reach it because the buttons were gone.

Fix: stats-bar moved to `_renderOverview()`, **above** the tab-bar. KPIs are now persistent across all three tabs. Click *Overdue* from the Calendar tab → the panel auto-flips to *Dashboard* with the *Overdue* filter applied, exactly as v2.1.0 promised.

The `.active` highlight on filter-status KPIs now also gates on `_overviewTab === "dashboard"` — when you're on Calendar/Settings, the highlight clears (since the filter has no visible effect there).

Verified live in headless Chromium (HA 2026.5.0b0): all 6 cross-tab checks pass — KPIs visible on Dashboard / Calendar / Settings, click-from-Calendar correctly flips tab and sets dropdown.

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [2.1.0] - 2026-05-02

### Add — All KPI numbers are now clickable filters (Discussion #49)

Direct ask from [@byoung79](https://github.com/byoung79) in [Discussion #49](https://github.com/iluebbe/maintenance_supporter/discussions/49):

> Make all the KPI numbers actionable — when I tap the number of objects it takes me to objects list. Do similar things for all numbers (i.e. auto filter list) based on selection.

Shipped:

- Tap **Objects** → opens the all-objects view (already worked).
- Tap **Tasks** → clears the status filter and shows all tasks (new).
- Tap **Overdue** → sets the filter dropdown to *Overdue* and smooth-scrolls to the task list (new).
- Tap **Due Soon** → same, filter = *Due Soon* (new).
- Tap **Triggered** → same, filter = *Triggered* (new).

Status KPIs that are the active filter get a **bottom-bar highlight** so the current filter stays visible after scrolling. Switching to the Calendar or Settings tab and clicking a KPI auto-flips back to the Dashboard tab so the filter has somewhere to apply. The filter dropdown's `value` is now bound to the panel state so it reflects KPI clicks (was unbound before).

EN + DE tooltip strings added; other 10 languages fall back to EN until next i18n pass.

Verified live in headless Chromium against HA 2026.5.0b0:
- 5 clickable KPIs detected
- Overdue click → dropdown value = "overdue", `.stat-item.active` set
- Tasks click clears the filter, `.stat-item.active` removed

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [2.0.0] - 2026-05-02

### Refactor — Panel Calendar tab now powered by the extracted Card

The panel's *Calendar* tab no longer renders the calendar inline. Instead, the panel embeds the v1.9.0 `<maintenance-supporter-calendar-card>` and intercepts its `ll-custom open-task` events to navigate within the panel as before. **Single source of truth** for all calendar rendering — same code now powers the panel tab, the standalone Lovelace card, and the dashboard strategy's `group_by: calendar` mode.

What was deleted from the panel:
- `_renderCalendar()` method (~125 lines of duplicate Lit template literals)
- `_calendarWindowDays` and `_calendarUserFilter` `@state` declarations (now lives inside the card)
- ~175 lines of `cal-*` CSS rules from `panel-styles.ts` (now lives in shared `calendar-styles.ts` only)

What stayed: the panel's tab routing (clicking on a calendar event still calls `_showTask(entry_id, task_id)` to navigate within the panel — the new `_onCalendarLlCustom` handler intercepts the card's event with `stopPropagation` so the document-level dialog-mount handler doesn't also fire and open a duplicate dialog).

No user-visible changes; same look, same controls, same behavior. **Major version bump because the panel's internal architecture changed materially** — anyone who was extending or patching `_renderCalendar` will need to point at the card instead.

Verified live on HA 2026.5.0b0 (14/14 strategy checks). Backend tests: 1590 pass · Frontend tests: 43 pass.

## [1.9.1] - 2026-05-02

### Add — Calendar Card visual editor

Pick *Maintenance Supporter — Calendar* in the Add Card dialog and click **Edit** to get a small visual editor — title input, default-window dropdown (Week / Fortnight / Month / Year), toggles for *show window chips inside the card* and *show user filter dropdown*, plus a default-user-filter selector. No more YAML for the common cases.

The editor follows the same pattern as `MaintenanceSupporterCardEditor` and the dashboard strategy editor: LitElement that exposes `setConfig()`, holds the current config in `@state`, and dispatches `config-changed` on input. Lazy-mounted via the card's `getConfigElement()` static.

Verified live on HA 2026.5.0b0 (14/14 strategy checks).

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [1.9.0] - 2026-05-02

### Add — Calendar Card + in-place dialogs (no more panel-roundtrip)

Two big pieces land together. Both follow the "no small steps" directive — the previous releases used URL deep-linking and inline calendar code; v1.9.0 extracts the calendar into its own first-class card and makes dialog-opening a true in-place operation.

#### Calendar Card

The Calendar tab from the panel is now also available as a standalone Lovelace card:

```yaml
type: custom:maintenance-supporter-calendar
title: Maintenance calendar           # optional
window_days: 30                        # 7 | 14 | 30 | 365 — default 30
show_window_chips: true                # default true
show_user_filter: true                 # default true
user_filter: ""                        # "" | "current_user" | "<uuid>"
```

Same visuals as the panel: 7/14/30/365-day window chips, per-event source icons (clock for time-based, trending-up for sensor-based, with adaptive sparkle), confidence pills (green/amber/red border), projected recurrences at 55 % opacity, today-pill highlight, empty-day collapsing in the year view. Click on an event dispatches an `ll-custom` event that the strategy bundle's handler turns into an in-place task-dialog open.

The calendar card registers in `customCards` so it shows up in HA's "Add Card" picker labelled *Maintenance Supporter — Calendar*. Implementation lives in a new file (`maintenance-calendar-card.ts`) sharing the rendering helpers (`calendar-bucket.ts`, `calendar-styles.ts`) with the panel — the panel still renders the same view, just via the same shared helpers now.

#### Strategy `group_by: calendar`

A fifth view mode for the dashboard strategy. Generates four panel-typed views — *Week / Fortnight / Month / Year* — each pinned to one of the four window sizes, with chips hidden because the tab bar already serves as the window selector:

```yaml
strategy:
  type: custom:maintenance-supporter
  group_by: calendar
```

Editor dropdown gets the matching entry "Rolling calendar (Week / Fortnight / Month / Year)".

#### In-place dialogs (no panel navigation)

`fire-dom-event` tap actions now open the maintenance object/task dialog **directly on the current dashboard** instead of navigating to the panel. Implementation:

- New `dialog-mount.ts` helper exports `openCreateObjectDialog()`, `openEditTaskDialog(entryId, taskId)`, etc. that lazy-mount the existing `<maintenance-object-dialog>` / `<maintenance-task-dialog>` LitElements onto `document.body` and inject `hass` from `<home-assistant>.hass`.
- The strategy bundle's `ll-custom` handler tries the in-place mount first; falls back to URL deep-linking if `<home-assistant>` isn't ready (e.g. dialog opened during very-early app boot).
- The empty-state's "Add object" button thus opens the dialog **without leaving the dashboard**, and clicking a calendar-card event opens the task editor likewise in-place.

Strategy bundle grew from ~6 KB to ~400 KB to bundle the dialogs; the calendar card is its own ~355 KB bundle. Both still tiny relative to the panel (~580 KB) and only loaded when the user actually visits a dashboard that uses them.

Verified live on HA 2026.5.0b0 (13/13 strategy checks): all 5 group_by modes (incl. calendar), editor (5 options), KPI header + sidebar, section strategy, fire-dom-event opens object dialog in-place, calendar card registered in `customCards`.

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [1.8.1] - 2026-05-02

### Add — fire-dom-event tap actions + Empty-state second button + cosmetic refactor

The remaining two patterns from the v1.8.0 best-practice backlog land. Now closed.

**fire-dom-event plumbing.** A document-level `ll-custom` event listener (registered once at strategy-bundle load) intercepts payloads namespaced with `maintenance-supporter:` and rewrites the URL so the panel can deep-link into a specific dialog on next navigation. Currently handled events:

- `maintenance-supporter:add-object` → `/maintenance-supporter?ms_action=add_object` → opens Add Object dialog
- `maintenance-supporter:open-task` (task_id required) → `/maintenance-supporter?ms_action=open_task&task_id=<id>` → reserved for future deep links

The empty-state view now ships a second button — *"Add object"* — using this pattern:

```yaml
tap_action:
  action: fire-dom-event
  ll_custom:
    type: maintenance-supporter:add-object
```

Two design notes: (1) the ll-custom listener is registered idempotently via a window-level flag, so the strategy file loading twice (e.g. via HACS + extra_module_url combination) doesn't double-bind; (2) the implementation uses URL-based deep linking instead of importing the dialog into a custom element — same UX, no panel-code refactor needed.

**Panel deep-link extension.** `_handleDeepLink()` now recognizes `?ms_action=add_object` and opens the create-object dialog after a frame.

**Cosmetic: `summaryCardBuilders` refactor.** The if/else chain for `group_by` modes became a `Record<GroupBy, () => ViewConfig[]>` lookup, mirroring HA core's home-overview-view-strategy. Adding a new mode is now one entry instead of editing a chain.

Verified live on HA 2026.5.0b0 — all 11 strategy checks pass (4 group_by modes, editor, KPI header, sidebar, section strategy register+generate, fire-dom-event handler routes correctly).

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [1.8.0] - 2026-05-02

### Add — Empty-state, KPI header + sidebar, and a Section Strategy

Round 4 of dashboard-strategy work picks up the patterns from HA core's `home-overview-view-strategy` (header, sidebar, empty-state) and `common-controls-section-strategy` (section as third strategy type).

**Empty state.** First-time users with zero maintenance objects no longer get a useless "no tasks" page. The strategy short-circuits to a `type: empty-state` card with a *"Open Maintenance panel"* button (`tap_action: navigate /maintenance-supporter`) — same visual pattern HA core uses for fresh-install dashboards.

**KPI header on every screen.** The Overview view now ships with a `header: { layout: responsive, card: ... }` markdown line — `🔴 N overdue · ⚡ N triggered · 🟡 N due soon · 🟢 N ok` (zero counts are pruned, "ok" always shown). Renders above the task list at any width.

**Sidebar on wide screens.** When the view has at least 2 columns (HA's `LARGE_SCREEN_CONDITION` — `condition: view_columns, min: 2`), a sidebar pinning the same KPI card appears on the right so the headline counts stay visible while scrolling long lists. Mobile / narrow screens skip it automatically — no media-query duplication.

**Section Strategy.** A new third-class strategy `custom:maintenance-supporter-section` for embedding maintenance tasks into any HA dashboard view (HA's home dashboard, the areas dashboard's per-area view, anything section-based):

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

`area_id` resolves via the WS feed at section-load time, so it follows area renames automatically. All filters are optional and additive.

Verified live on HA 2026.5.0b0 (10/10 checks pass): 4 group_by modes, editor, header, sidebar, section strategy register + generate.

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [1.7.0] - 2026-05-02

### Add — Strategy: `floor` + `due_date` group_by + visual editor

Round 3 of the dashboard-strategy work, after a deeper read of HA core's strategy zoo (`areas-dashboard`, `home-overview`, `iframe-dashboard`, `common-controls-section`, `hui-areas-dashboard-strategy-editor`). Two new layouts and an editor land:

**`group_by: floor`** — uses HA's floor registry. Each view = one floor, containing the objects whose area lives on that floor. Floors sorted by `level` then name (matches HA core's own ordering). Objects whose area has no floor (or which have no area at all) land in an *Other* view at the end.

**`group_by: due_date`** — five buckets: *Overdue / Today / This Week / This Month / Later*. Powered by two new card filters that compose with the existing `filter_status` / `filter_objects`:

```yaml
type: custom:maintenance-supporter-card
filter_due_min_days: 1     # inclusive; days_until_due >= this
filter_due_max_days: 7     # inclusive; days_until_due <= this
```

Tasks with no numeric `days_until_due` (e.g. sensor-triggered without a computed next_due) are excluded from any ranged view — they remain visible in unfiltered or status-only views.

**Visual editor** — the strategy now exposes `getConfigElement()` returning a tiny dropdown editor. When a user picks "Maintenance Supporter" in the dashboard picker and clicks *Edit*, they get a *"Group views by"* select with all four modes labelled in plain English instead of staring at YAML. Pattern matches HA core's `hui-areas-dashboard-strategy-editor` (LitElement-style `setConfig` + `config-changed` event), implemented as a plain HTMLElement so the strategy file stays Lit-free.

Verified live on HA 2026.5.0b0:
- `area` → 10 views (Overview + 8 areas + Unassigned)
- `status` → 5 views (Overview + 4 statuses)
- `floor` → 2 views (Overview + 1 floor — test environment has 1 floor)
- `due_date` → 5 views (Overview + 4 non-empty buckets — Today bucket correctly skipped when empty)
- editor → registers, preselects from `setConfig`, dispatches `config-changed` on dropdown change

ruff ✓ · 1590 backend tests pass · 43 frontend tests pass.

## [1.6.1] - 2026-05-02

### Add — Strategy `group_by` option (area / status)

Reading HA core's own ``areas-dashboard-strategy.ts`` and the new ``maintenance-view-strategy.ts`` (battery dashboard, by [@Brookke](https://github.com/Brookke)) revealed three best-practice patterns we hadn't applied in the v1.6.0 strategy. v1.6.1 brings them in.

**1. Honor the `_config` parameter.** v1.6.0's ``generate(_config, hass)`` ignored its first argument. v1.6.1 reads ``config.group_by`` so users can pick the layout from YAML:

```yaml
strategy:
  type: custom:maintenance-supporter
  group_by: status   # views: Overview + Overdue + Triggered + Due Soon + OK
  # group_by: area   # default — views: Overview + one per area + Unassigned
```

Empty groups are skipped in both modes (nobody wants an empty "Triggered" tab when nothing's triggered).

**2. Startup-state guards.** When HA is still booting (``state === "NOT_RUNNING"``) or in recovery mode, the strategy now returns the same ``{type:"starting"}`` / ``{type:"recovery-mode"}`` placeholder cards HA core uses, instead of attempting a WebSocket call that would fail with an unfriendly "not loaded" markdown.

**3. Empty-section guard for areas.** v1.6.0 already filtered the Unassigned view; v1.6.1 also skips areas that, after grouping, end up with zero objects.

Verified live on HA 2026.5.0b0: ``group_by=area`` → 10 views, ``group_by=status`` → 5 views.

## [1.6.0] - 2026-05-02

### Add — Dashboard Strategy (HA 2026.5+)

Home Assistant 2026.5 added discovery for custom dashboard strategies — integrations can now ship code that auto-generates a complete Lovelace dashboard from live data, and users find it in the *"Add Dashboard"* picker without YAML.

Maintenance Supporter ships one. Pick *"Maintenance Supporter"* in the dashboard picker and you get:

- **Overview view** — actionable tasks only (overdue + triggered + due_soon), no header bar.
- **One view per area** — sorted alphabetically, each filtered to that area's objects via the existing card.
- **Unassigned view** — objects without an `area_id`, pinned to the end so it's easy to spot what needs an area set.

The card config inside each view is generated dynamically from the `maintenance_supporter/objects` WS feed at dashboard-load time, so adding a new object or changing an area is reflected without touching YAML.

On HA versions < 2026.5 the JS still loads but the registration is a silent no-op — you just won't see the strategy in the picker. The card and panel work as before.

### Add — Disambiguator from HA's built-in *Maintenance Dashboard*

HA 2026.5 also ships a built-in *Maintenance Dashboard* (by [@Brookke](https://github.com/Brookke)) that auto-discovers battery entities. Different scope, complementary purpose. README now opens with a clear distinction so HACS users searching for "maintenance" understand which one solves which problem.

ruff ✓ · mypy strict ✓ · 1590 backend tests pass · headless-Chromium verification on HA 2026.5.0b0 confirms registration + generate() round-trip.

## [1.5.4] - 2026-05-02

### Fix — Stale-reference hardening (audit follow-up to #48)

The #48 area-sync fix exposed a broader pattern: every value the integration stores as a foreign key into HA's runtime registries (entities, users, devices) needs an explicit listener for upstream changes. A code-wide audit found three more instances and fixed them in one release.

**A. Entity-rename rewrites stored `trigger_config["entity_id"]` and `adaptive_config["environmental_entity"]`.** Triggers used `async_track_state_change_event` filtered by entity_id, so a sensor rename in HA's UI silently killed the trigger — no log, no error, just stopped firing. A new `EVENT_ENTITY_REGISTRY_UPDATED` listener walks all tasks (including nested compound conditions and per-entity `_trigger_state` keys), updates entry data + the dynamic Store, and schedules an entry reload so listeners re-subscribe to the new id.

**B. Orphaned `task.responsible_user_id` cleared at startup.** `_check_admin_panel_user_orphans` already handled the global setting; the task-level field had no equivalent check. After the cleanup, the dashboard stops rendering "Unknown user" indefinitely. Defensive: skipped when HA's auth returns 0 users (test harness without auth fixture) so synthetic test user IDs aren't pruned.

**C. `cleanup_group_refs` extended to the `async_remove_entry` path.** Removing the integration via HA's "Remove integration" button (REST `DELETE /api/config/config_entries/entry/<id>`) bypassed our WS delete and left phantom `task_refs` in groups. One-line fix at the canonical removal hook.

12 new pytest cases pin all three; verified live in Docker with synthetic `entity_registry_updated` events and a real REST DELETE.

ruff ✓ · mypy strict ✓ · 1590 tests pass.

## [1.5.3] - 2026-05-01

### Fix — Object area now stays in sync with the HA device area (#48)

Editing an object's area in the dashboard updated the object's record but never reached HA's device registry, so the device kept whatever area it got at first creation (or none). Conversely, changing the device's area in HA's UI never made it back to the dashboard. Both sides now sync after the initial creation.

`DeviceInfo.suggested_area` is a creation-only hint — HA never re-applies it to an existing device. The fix adds two listeners:

- **Forward (obj → device)**: a per-entry update listener pushes obj fields into `device_registry.async_update_device()` when the entry data changes. Covers `area_id`, `name`, `manufacturer`, `model`, `serial_number` — the dashboard had the same dual-storage bug for all five.
- **Reverse (device → obj)**: a global `EVENT_DEVICE_REGISTRY_UPDATED` listener mirrors `device.area_id` back into the object when the user changes the area in HA's device settings. Loop-prevention: each listener no-ops when both sides already match.

`name_by_user` (HA's sticky-override semantic) is intentionally left alone — only area is synced bidirectionally. Verified in Docker for all 7 in-scope sync paths and pinned with 5 new pytest cases.

ruff ✓ · mypy strict ✓ · 1578 tests pass.

## [1.5.2] - 2026-04-30

### Add — 1-year window in the Calendar tab

The Calendar tab's window chips were 7 / 14 / 30 days. Adding a 4th *"1 year"* chip lets users see annual planning at a glance — long-cycle tasks like brake-pad inspection, fire-extinguisher refill, or solar-panel cleaning that wouldn't appear in a 30-day window are now visible without leaving the panel.

Naively rendering 365 day rows would drown the few real events under 300+ italic *"No maintenance"* lines. So the year view **collapses empty days** — only days with at least one event render — keeping the list scannable at any tab width. The 7/14/30 views are unchanged (preserve the calendar-grid feel).

- `_calendarWindowDays` accepts `365`; the chip array becomes `[7, 14, 30, 365]`.
- `cal_window_365` i18n key × 12 languages (e.g. *1 year* / *1 Jahr* / *1 рік* / *1 år*).
- When `windowDays === 365`, `_renderCalendar` filters buckets to non-empty before rendering.
- 16 calendar-bucket tests still pass (no semantic change — the helper produces all 365 buckets, the view layer collapses them).

ruff ✓ · mypy strict ✓ · 39 frontend tests pass · live screenshots updated for both desktop + mobile (`calendar-tab-year.png`, `calendar-tab-mobile-year.png`).

## [1.5.1] - 2026-04-30

### Add — Source indicator + sensor-prediction confidence in the Calendar tab

The v1.5.0 Calendar tab showed *what* was due but not *why that date*. Time-based tasks (interval since last completion) and sensor-based tasks (regression-predicted threshold crossing) looked identical — same date pill, same status pill. v1.5.1 adds a small icon and an optional confidence badge so users can tell at a glance whether a calendar entry is a hard deadline or a sensor estimate.

- **Time-based** events get an `mdi:clock-outline` icon (or `mdi:clock-time-four-outline` when adaptive scheduling is on, signalling "the interval is being learned from completion history").
- **Sensor-based** events get an `mdi:trending-up` icon in the HA primary color.
- For sensor-based events that aren't already `triggered`, a small pill below the title shows *"predicted · {high|medium|low} confidence"* using the existing `threshold_prediction_confidence` from the WS payload. The pill border + text colour reflects the confidence (green / amber / red) so a low-confidence prediction is visually softer than a high-confidence one.
- Implementation is purely additive: `CalendarEvent` gains `adaptive_enabled: boolean` and `prediction_confidence: string | null`; the bucketing helper reads them from the existing task payload (`adaptive_config.enabled`, `threshold_prediction_confidence`) — no backend changes.
- 7 new i18n keys × 12 languages (`cal_source_time`, `cal_source_time_adaptive`, `cal_source_sensor`, `cal_predicted`, `cal_confidence_high/medium/low`).

### Fix — Projected recurrences of overdue tasks no longer show "OVERDUE 211d"

Caught while testing the icons: a 7-day-interval task that's currently 211 days overdue projected its next 4 occurrences with status `overdue` and *"211d overdue"* suffix — misleading, because each projection IS the assumption that the user completes today and the cycle resets. Projected slots now downgrade to `ok` status and clear `days_until_due`, so a recurring overdue task reads "OVERDUE today, then OK on May 7, OK on May 14, …" instead of "OVERDUE 211d × 5".

ruff ✓ · mypy strict ✓ · 16 calendar-bucket tests pass (added 4) · live screenshot updated.

## [1.5.0] - 2026-04-30

### Add — Calendar tab with rolling view + recurring projection

A third tab in the Maintenance panel — between *Dashboard* and *Settings* — shows upcoming maintenance as a chronological list rather than a grid. Designed for the "what's coming up?" question that the dashboard's status-grouped view doesn't answer at a glance.

- **Window chips**: 7 / 14 / 30 days (default 30). Pill toggle bar in HA primary color.
- **Recurring projection**: time-based tasks with an `interval_days` show their first due date *and* up to 4 projected subsequent occurrences within the window. Projected events render at 55% opacity with an "every N days" subtitle so they're visually distinct from the actual `next_due`. Sensor-triggered tasks intentionally show only `next_due` — projecting future sensor firings would be a guess.
- **User filter**: same "All Users / My Tasks" dropdown as the dashboard, resolves `current_user` against `hass.user.id` via the existing `UserService`.
- **Status sorting** within a day: overdue → triggered → due_soon → ok, then alphabetical.
- **Today highlighting**: today's date pill picks up the HA primary color and gets a "TODAY" badge next to the month label.
- **Empty days**: italic *"No maintenance"* — preserves vertical rhythm while making it obvious nothing is due.
- **Click on event** → existing `_showTask(entry_id, task_id)` navigation. Cost shows as right-aligned secondary text using the configured `currency_symbol`.
- **Operator-mode visible** (read-only). Settings tab is still hidden for non-admins.

Implementation:

- New `helpers/calendar-bucket.ts` — pure function `buildCalendarBuckets(objects, today, windowDays, userFilter)` returning a day-by-day event list. No backend changes needed; consumes the existing `_objects` subscription. The projection cap (`MAX_OCCURRENCES_PER_TASK = 5`) keeps a 1-day-interval task in a 30-day window from producing 30 entries.
- New `__tests__/calendar-bucket.test.ts` (12 tests) covering: window slicing, overdue → today bucket, sensor-triggered no-projection, time-based projection cap, user filter, status sort, disabled tasks excluded, ISO date arithmetic stability around month boundaries.
- 6 new i18n keys × 12 languages (`tab_calendar`, `cal_no_events`, `cal_window_7/14/30`, `cal_every_n_days`).
- `panel-styles.ts`: ~85 lines of new CSS (window chips, day pill, status pills, event row, projected style, mobile media query).

ruff ✓ · mypy strict ✓ · 39 frontend tests pass · 1573 backend tests pass · live screenshots verified (desktop + mobile).

## [1.4.11] - 2026-04-30

### Fix — Vacation status used host's timezone instead of HA's

Audit found two `date.today()` calls in vacation logic (`websocket/dashboard.py` and `websocket/vacation.py`) that returned the *host system's* local date. If HA was configured for a different timezone than the host (common in Docker/cloud setups), the vacation-active check and the "clamp end-date when ending vacation early" logic would flip on a different calendar day than the user's dashboard would suggest.

Both now use `dt_util.now().date()` which respects HA's configured timezone via `dt_util.DEFAULT_TIME_ZONE`.

### Internal — ruff ruleset gains `BLE` and `DTZ`

`pyproject.toml` now enables `flake8-blind-except` (BLE) and `flake8-datetimez` (DTZ) so future `except Exception:` and naive-datetime introductions are caught at lint time. The 6 existing intentional defensive catches got `# noqa: BLE001` annotations with one-line justifications. The naive `datetime.max` sentinel in `notification_manager.py` is documented + suppressed (`noqa: DTZ901`) — every code path guards on equality with the sentinel before any arithmetic, so the naive/aware mix never reaches a subtraction. Tests are exempt from DTZ rules (`per-file-ignores`).

ruff ✓ · 92 WS tests pass.

## [1.4.10] - 2026-04-30

### Add — Free-form `notes` field on objects (#46)

Reported in [#46](https://github.com/iluebbe/maintenance_supporter/issues/46) by B Y on GitHub: tasks already had a `notes` field, but objects didn't — so part numbers, replacement procedures, and "spare key in garage drawer" notes had nowhere natural to live. Added the parallel field on objects.

- Model (`models/maintenance_object.py`) gains a `notes: str | None` attribute alongside the existing `documentation_url`.
- Backend wiring: `CONF_OBJECT_NOTES`, sanitize cap (`MAX_TEXT_LENGTH = 2000`), WS create/update schemas + handlers in `websocket/objects.py`, and `_build_object_response` so the value reaches the panel.
- Config flow: optional multiline `TextSelector` in the *create_object*, *reconfigure*, and *object_settings* steps.
- Panel: dedicated "Notes" block under the object detail header — left-bordered card, label uppercase, body uses `white-space: pre-wrap` so newlines and indentation render exactly as typed.
- Object dialog: new `<ha-textarea>` (autogrow, 3 rows) below installation date.
- i18n: 12 languages × 2 keys (`object_notes_label`, `object_notes_optional`) plus 12 × 4 config-flow steps in `translations/*.json` and `strings.json`.

ruff ✓ · mypy strict ✓ · 24 object WS tests pass (added `test_ws_create_and_update_object_with_notes` and `test_build_object_response_exposes_notes`).

## [1.4.9] - 2026-04-27

### Refactor — Currency moved out of *Budget* into *General settings*

Currency was conceptually the wrong place under *Budget* — `currency_symbol` propagates to four call sites that have nothing to do with budgeting (Avg Cost KPI, activity badges, history rows, cost number-input units in the config flow). Users who only wanted per-task cost tracking had to enable *Advanced features → Budget*, open *Budget settings*, set the currency, and leave the budget values at 0 — three layers deep for a global display setting.

- **Maintenance panel** (`settings-view.ts`): currency dropdown moved from the Budget section to the General section. Always visible, no advanced-feature toggle required.
- **Config flow** (`config_flow_options_global.py`): currency dropdown moved from the *Budget settings* step to the *General settings* step. *Budget settings* now contains only the actual budget fields (monthly, yearly, alerts, threshold).

Storage key (`budget_currency`) is unchanged — existing setups roundtrip without migration. The displayed `currency_symbol` is still consumed exactly as before.

ruff ✓ · mypy strict ✓ · 17 currencies still selectable, WS roundtrip verified.

## [1.4.8] - 2026-04-27

### Add — 7 currencies to match the 12 supported translation languages (#45 follow-up)

Triggered by issue #45 (B Y on GitHub asking for currency selection). The feature already existed, but a coverage audit revealed a gap: 5 of the 12 translated languages had **no matching currency** in the dropdown — so a Czech, Polish, Russian, Swedish, or Ukrainian user could pick a localized panel but had to fall back to EUR for budgets.

Added in `const.py::BUDGET_CURRENCIES` and the matching frontend `CURRENCIES` list:

- **CZK** (Kč) — for `cs`
- **PLN** (zł) — for `pl`
- **RUB** (₽) — for `ru`
- **SEK** (kr) — for `sv`
- **NOK** (kr) — Norwegian users often run the `sv` translation
- **DKK** (kr) — Danish users likewise
- **UAH** (₴) — for `uk`

Now 17 currencies are selectable in both the Maintenance panel's **Settings → Currency** dropdown and the HA config flow's **Configure → Budget settings → Currency** step. The chosen `currency_symbol` propagates as before to the `Avg cost` KPI tile, activity badges, history rows, and the `unit_of_measurement` of the cost number-inputs.

Frontend bundle rebuilt; backend untouched outside the dict; ruff ✓ · mypy strict ✓.

## [1.4.7] - 2026-04-26

### Fix — All 5 KPI tiles (Objects/Tasks/Overdue/Due Soon/Triggered) stay on one row

Reported on the HA forum: the dashboard's KPI bar wrapped the 5th item ("Triggered") onto its own row, both on mobile (below ~600px) and on narrower desktop window widths. Looked like a 4+1 broken layout.

Root cause: `.stats-bar` was `display: flex; flex-wrap: wrap` with `min-width: 80px` per item. On narrow viewports the items' natural widths (driven by the longest label, *Triggered*) plus gaps exceeded the container width and the 5th wrapped.

Fix in `frontend-src/styles.ts::stats-bar`:

- Switched to `display: grid; grid-template-columns: repeat(5, 1fr)` — forces equal 1/5 distribution regardless of label length.
- Removed the `min-width: 80px` constraint on `.stat-item`; added `min-width: 0` so flex-shrink works inside the grid cell.
- Added `text-overflow: ellipsis; white-space: nowrap` on `.stat-label` so very narrow viewports gracefully truncate rather than overflow the cell.

Verified at 375 px (mobile) and 1280 px (desktop) — all 5 tiles render in one row at both widths. Updated `docs/images/mobile-overview.png` to reflect the fix.

Frontend bundle rebuilt; backend untouched; 27 component tests pass; ruff ✓ · mypy strict ✓.

## [1.4.6] - 2026-04-26

### Fix — *"Invalid time"* on disabled quiet-hours blocks the Notification Settings save (#44 follow-up)

Reported by **@byoung79** after trying to enable v1.4.0's *Object name as title*: the **Notification Settings** options-flow refused to save with red *"Invalid time specified"* errors on both *Quiet hours start* and *Quiet hours end* — even though the *Enable quiet hours* toggle was OFF.

Root cause: somewhere in earlier history (probably a config-flow round trip when quiet hours was last toggled), the `quiet_hours_start` / `quiet_hours_end` settings got persisted as empty strings. HA's `<TimeSelector>` rejects empty / non-`HH:MM[:SS]` strings as *"Invalid time"*, and that error blocks the entire form save — even when the user is here to change something else and quiet_hours is disabled.

Fixed at two layers (defence in depth):

1. **`config_flow_options_global.py`**: the `default=` for the two TimeSelector fields now goes through a new `_safe_time(value, fallback)` helper that returns the value only when it matches `HH:MM[:SS]`, else the fallback (`22:00` / `08:00`). So even if the persisted value is empty/garbage, the form renders with a valid default and the user can save without touching the time fields.
2. **`websocket/dashboard.py::ws_update_global_settings`**: dropped any incoming `quiet_hours_*` value that doesn't match `HH:MM[:SS]` before persistence. Self-heals existing bad state on next save and prevents future bad values from getting stored. Same regex-validation pattern already used for `notification_title_style` enum.

Test: `test_update_global_settings_drops_invalid_quiet_hours_times` covers the full byoung79 flow — sends each of `("", "  ", "not-a-time", "25:99", "abc:def", None, 42)` plus an unrelated `notification_title_style: "object_name"` edit, asserts the unrelated edit always lands and the bad time falls back to the default.

Backend 1559 ✓ (+1 regression test) · ruff ✓ · mypy strict ✓.

Thanks @byoung79 for the screenshot — made the diagnosis trivial.

## [1.4.5] - 2026-04-26

### UX — Better empty state for the NFC tag picker on the task dialog

The task dialog has had a behaviour-aware NFC field for a while: when HA has registered NFC tags it renders as a dropdown picker; when none are registered it falls back to a plain text field. The fallback case was confusing — a bare *"NFC tag ID (optional)"* textfield with no hint about what to put there or how to register a tag.

Now in the empty state, the textfield is followed by a small help line:

> *No NFC tags registered in Home Assistant yet.* [Open Tags settings](#) · [Refresh](#)

- **"Open Tags settings"** is a link to HA's native `/config/tags` page where the user can register their first tag
- **"Refresh"** re-runs the `maintenance_supporter/tags/list` WS call so the user can pick up newly-registered tags without closing and re-opening the dialog

The dropdown branch (when tags ARE registered) gets the same Refresh button next to it (small `↻` icon) for the same use case — added a tag in HA, want to pick it up live without dialog churn.

3 new i18n keys (`nfc_tags_empty_help`, `nfc_tags_open_settings`, `nfc_tags_refresh`) translated across all 12 panel languages.

No backend changes. Frontend bundle rebuilt; 27 component tests still pass; ruff ✓ · mypy strict ✓.

## [1.4.4] - 2026-04-26

### Fix — Print QR codes opens a clean popup window instead of printing the whole HA UI

Reported by a user: clicking *Print* on the v1.1.0 batch-QR-print page opened the browser's print dialog **inside the same HA window**. The HA top bar, sidebar, and panel chrome all ended up on the printout, and the QR grid often got partially clipped at page boundaries.

Root cause: the previous `_printQrs()` implementation called `window.print()` on the panel itself and relied on `@media print` CSS in the Lit component to hide everything else. But the HA shell (top bar, sidebar, drawer) lives **outside** the Lit component's shadow DOM, so the @media print rules in the shadow root never reach those elements.

Fix in `frontend-src/components/settings-view.ts::_printQrs`: open a fresh `window.open()` popup that contains only:
- A clean `<title>` and `@page` margin definition
- A toolbar with a re-print button (hidden in `@media print`)
- The QR grid as a 3-column `display: grid` layout with `page-break-inside: avoid` on each cell
- Auto-trigger the browser print dialog 250 ms after load so the user sees the print preview immediately

If the popup is blocked, falls back to the previous in-place `window.print()` so the user still gets *something*. Each cell renders the verbatim SVG from the backend plus three label lines (object / task / action). All user-controllable strings are HTML-escaped before injection.

Backend untouched. Frontend bundle rebuilt; existing 27 component tests still green; ruff ✓ · mypy strict ✓.

Thanks for the bug report on the HA forum.

## [1.4.3] - 2026-04-26

### Fix — Object documentation_url was persisted but never displayed (#43 follow-up)

Caught while capturing v1.4.x screenshots: the `documentation_url` field added in v1.4.0 (#43) was correctly stored by `ws_create_object` / `ws_update_object`, but `_build_object_response` (the function that builds the WS subscribe payload the panel consumes) never included it in the returned `object` dict. So the panel render code (which checks `o.documentation_url`) saw `undefined` and the manual link silently never rendered — regardless of what was set in the dialog.

One-line fix in `websocket/__init__.py:_build_object_response`. Plus a regression test (`test_build_object_response_exposes_documentation_url_value`) and a tightening of the structural test (`test_build_object_response_structure`) so this can't drift back.

Also fixed by side-effect: the v1.4.1 task-detail-page parent-manual-link uses the same WS payload, so it was also silently broken.

Backend 1558 ✓ (+1 regression test), frontend 27 ✓, ruff ✓, mypy strict ✓.

## [1.4.2] - 2026-04-26

### i18n — Czech, Swedish, Polish coverage closed across all surfaces

The previous release shipped Czech (cs) and Swedish (sv) panel translations way back (v1.0.41) but the HA config-flow / Repairs UI fell back to English; Polish (pl) had had the config-flow since v1.3.3 but phone notifications were still going out in English. v1.4.2 closes all three gaps in one pass.

**Added:**
- `translations/cs.json` (1094 keys, full parity with `strings.json`) — Czech HA config-flow + Options + Repairs UI + sensor entity attributes + service descriptions
- `translations/sv.json` (1094 keys, full parity with `strings.json`) — Swedish equivalent
- `helpers/notification_manager.py::_NOTIFICATION_STRINGS`: new blocks for `pl`, `cs`, `sv` (17 message keys each — due-soon / overdue / triggered titles + bodies, action button labels, bundled-notification text, budget alert text)

**Coverage matrix is now uniformly green:**

| Sprache | HA config-flow + Repairs | Panel UI | Phone notifications |
|---|:-:|:-:|:-:|
| de, en, es, fr, it, nl, pt, ru, uk | ✓ | ✓ | ✓ |
| pl | ✓ | ✓ | ✓ *(notifications new in 1.4.2)* |
| cs | ✓ *(new in 1.4.2)* | ✓ | ✓ *(new in 1.4.2)* |
| sv | ✓ *(new in 1.4.2)* | ✓ | ✓ *(new in 1.4.2)* |

A read-only audit script (`_i18n_audit.py`, deleted after run) verified key parity across all three layers — no missing or extra keys per language.

No code changes. Backend 1557 ✓, frontend 27 ✓, ruff ✓, mypy strict ✓.

## [1.4.1] - 2026-04-26

### UX — Surface the parent object's manual link on every task page (#43 follow-up)

The per-object `documentation_url` shipped in v1.4.0 (#43) was only visible on the object detail page. When you navigate from "I need to do this maintenance task" to the task page, you'd lose quick access to the device manual — exactly the situation where you want it most.

Now in `_renderTaskMeta` (the task-detail meta card next to notes + task documentation URL): if the parent object has a `documentation_url`, an additional row renders with a book icon and `<documentation label> (<object name>)` — e.g. *Manual (Pool Pump)* / *Handbuch (Poolpumpe)*.

Both link rows render side-by-side when both exist (task-specific docs + object-level manual), distinguished by their icon and label. Same `^https?://` defence-in-depth check the v1.4.0 code uses.

No new i18n keys — reuses `documentation_url_label` from v1.4.0.

Backend untouched (1557 ✓), frontend bundle rebuilt; component test surface unchanged (27 ✓).

## [1.4.0] - 2026-04-26

### New — Per-object documentation URL (#43)

Each maintenance object can now carry a link to its PDF manual / vendor page / setup guide. Shown as a clickable link in the object-detail header next to *Serial number* and *Installed*. Configurable via:

- the new **Manual / documentation URL** field in the panel's *New / Edit Object* dialog (placed right under *Serial number*, as requested)
- the same field in HA's native *Add object* / *Reconfigure* config-flow + the *Object settings* options-flow step

URL safety re-uses the existing `_is_safe_url()` check from the task-side `documentation_url`: only `http://` and `https://` schemes are accepted; `javascript:`, `data:`, and protocol-relative URLs are rejected with `invalid_url`. Sanitiser caps the length at `MAX_URL_LENGTH`.

Translations: the panel reuses the existing `documentation_url_optional` label across 12 languages; the new `documentation_url_label` (short prefix shown in the meta line, e.g. *Manual:* / *Handbuch:*) added across all 12. The HA config-flow translations for the field added across all 10 languages (de, en, es, fr, it, nl, pl, pt, ru, uk).

### New — Notification title style (#44)

Phones stack notifications by title. The previous title was generic per-status text ("Maintenance overdue!"), so a stack of overdue alerts collapsed to one indistinguishable line. New global setting **Notification title style** in *Settings → Notification settings*:

| Value | Title shown |
|---|---|
| `default` | Per-status title (existing behaviour — backwards-compatible) |
| `object_name` | The maintenance object's name (e.g. *Pool Pump*) |
| `task_name` | The task's name (e.g. *Filter cleaning*) |

Bundled notifications (multiple due tasks for one object) honour `object_name`; `task_name` doesn't map cleanly for multi-task bundles so they keep the count-based title.

The default stays `default` so existing installs see no behaviour change. `_global_options` validation (`websocket/dashboard.py`) drops anything outside the enum so a bogus value can't reach the ConfigEntry.

### Tests (+5 backend)

- `test_ws_objects.py::test_ws_create_and_update_object_with_documentation_url` — pins create + update + url-safety rejection + null-clear round-trip for #43
- `test_ws_roundtrip.py::test_every_allowlisted_setting_round_trips` extended to cover `notification_title_style`
- `test_notification_deep.py` adds 4 tests for #44: default style, `object_name` overrides title, `task_name` overrides title, bogus value falls back to default

Backend 1557 ✓ · frontend 27 ✓ · ruff ✓ · mypy strict ✓.

### Migration

None required. Both new fields are optional (`null` default for `documentation_url`, `"default"` for `notification_title_style`).

## [1.3.4] - 2026-04-25

### Fix — Cleared safety interval no longer reverts to 30 (#42)

When a sensor-based task had its optional **safety interval** cleared, opening the edit dialog again silently restored the field to "30". The persisted value was correctly `null`, but the form display lied — and worse, if the user touched any other field and saved, the visible "30" got persisted, overwriting the explicit clear.

**Root cause:** `frontend-src/components/task-dialog.ts:133` had

```ts
this._intervalDays = task.interval_days?.toString() || "30";
```

The `|| "30"` fallback fired on `null`, `undefined`, **and** `0`. Replaced with a strict null check:

```ts
this._intervalDays = task.interval_days != null ? String(task.interval_days) : "";
```

**Tests** (`+4`):
- `__tests__/task-dialog-interval-hydration.test.ts` (NEW, 3 tests) — pins all three branches: `null` → empty, explicit number → string of that number, missing field → empty
- `tests/test_ws_roundtrip.py::test_update_clears_safety_interval_with_none` — backend roundtrip already handled `null` correctly; new test makes regression coverage explicit

Backend 1552 ✓, frontend 27 ✓, ruff ✓, mypy strict ✓.

Thanks to **@cokeman0** for the precise repro on issue #42.

## [1.3.3] - 2026-04-25

### i18n — Polish translation for HA config flow + Repairs UI

`translations/pl.json` added — full coverage of every key already translated in the other 9 config-flow languages (1079 keys, 1:1 structural parity with `en.json`).

What's covered for Polish-language Home Assistant installs from this version on:
- Setup wizard (object creation, template flow, global setup)
- Per-task config (schedule types, all 5 trigger families, compound trigger flows)
- Options flow (general settings, advanced features, panel access, budget, notifications, groups, manage tasks)
- Adaptive scheduling configuration
- Sensor entity attribute names + state translations (overdue/due_soon/triggered/ok, Weibull failure pattern labels, etc.)
- Service descriptions (`complete`, `reset`, `skip`, `export_data`)
- Repair flow translations (missing trigger entity, orphan panel-access user, stale on-complete-action entity)
- Exception messages

The panel UI was already Polish since v1.0.41 (via `frontend-src/styles.ts`). What was previously falling back to English: HA's native config-flow dialog, the Options page under Devices & Services, and the Repairs page. All three now show in Polish.

Czech and Swedish remain English-fallback in those surfaces — translations welcome via PR.

No code changes. Backend tests 1551 ✓, frontend tests 24 ✓, ruff ✓, mypy strict ✓.

## [1.3.2] - 2026-04-25

### Refactor — DRY hotspots in coordinator + repairs + tests

Internal cleanup pass after the v1.3.0/1.3.1 feature work — no user-facing behaviour change, but the code that handles task completions, repair flows, and test boilerplate is now meaningfully shorter and harder to drift.

**Production code:**
- `coordinator.py`: extracted `_persist_and_signal_task_change(task_id, task)` — collapses three near-identical 17-line blocks (`complete_maintenance` / `reset_maintenance` / `skip_maintenance`) into one shared helper. Net `-30 LOC` and one less place where the Store-vs-ConfigEntry split, recently-completed marker, dispatcher signal and refresh request can fall out of sync.
- `coordinator.py`: extracted `_lifecycle_event_payload(task, task_id, **extra)` — guarantees that every `EVENT_TASK_COMPLETED/SKIPPED/RESET` payload carries the four envelope keys (`entry_id`, `task_id`, `task_name`, `object_name`). Listeners can now rely on them being present; variant-specific fields (`notes`, `cost`, `reason`, `reset_date`, …) ride on top.
- `repairs.py`: introduced `_entry_for_issue(hass, issue_data)` and `_entry_has_task(entry, task_id)` free helpers. The five inline copies of "look up the entry referenced by the issue and abort if it / its task has been deleted" across `MissingTriggerEntityRepairFlow` (2×), `OrphanAdminPanelUserRepairFlow` (1×) and `StaleActionEntityRepairFlow` (`_entry()` method, now a thin wrapper) all funnel through them.

**Test boilerplate:**
- `tests/conftest.py`: added `make_ws_connection()`, `assert_ws_success(conn) -> dict`, `assert_ws_error(conn, code?)` — replaces the per-file `_conn()` and result-payload-extraction snippets that were copy-pasted across `test_ws_roundtrip.py` / `test_completion_actions.py` (and ~19 other files for the assertion pattern).
- `frontend-src/__tests__/_test-utils.ts` (NEW): exports `DEFAULT_FEATURES`, `DEFAULT_SETTINGS_RESPONSE`, `createMockHass(opts)`. Replaces ~175 lines of duplicated `mockHass()` + settings-shape boilerplate that was inline in three test files (`settings-view-vacation`, `settings-view-print-qr`, `task-dialog-completion-actions`).

**Net effect:** ~250 LOC reduction, identical test counts (1551 backend + 24 frontend), ruff ✓ · mypy strict ✓.

## [1.3.1] - 2026-04-25

### UX — Service-Picker + schema-driven data form for `on_complete_action`

Quick follow-up to v1.3.0 in response to early feedback on the action UI: the service field is now an autocomplete dropdown over every HA service registered on your instance — no more typing `domain.name` from memory or copy-pasting from YAML.

**Changes in the task-dialog `On-Complete Action` section:**
- Service field: `<ha-textfield>` → `<ha-service-picker>` (HA's native autocomplete over the full service registry, with fuzzy matching by domain/service/description)
- Data field: when the picked service has `fields:` metadata in `hass.services`, those fields render as an `<ha-form>` (proper widgets per type: number sliders, color pickers, entity selectors, booleans, etc.) — no more JSON-typing for common services like `light.turn_on`, `notify.mobile_app_*`, `script.*`
- Fallback: services with no `fields:` metadata (e.g. `button.press`, custom integrations without service.yaml) still expose a JSON textfield for free-form data
- Auto-pruning: switching the service drops data keys the new service doesn't accept (so a stale `brightness` from `light.turn_on` doesn't leak into a fresh `notify.mobile_app_phone`)

**No backend changes**, no schema migration. Existing `on_complete_action.data` dicts hydrate transparently into the new form.

### Tests

Frontend component suite: 24 tests pass (was 22). Two new tests cover the schema-driven branch:
- `renders ha-form when the picked service has a schema`
- `falls back to JSON textfield when the service has no schema`

Backend: 1551 tests still pass; ruff ✓ · mypy strict ✓.

## [1.3.0] - 2026-04-25

### New — Run a Home Assistant action when a task is completed (#41)

Tasks can now fire an HA service-call when they are completed: turn on a "filter changed" indicator light, push a custom notification, increment a counter, fire any HA service. Three layers ship together so other automations can join in too:

**Layer A — completion events on the bus**
The coordinator now fires three integration-scoped events on every completion path: `maintenance_supporter_task_completed`, `_task_skipped`, `_task_reset`. Payload includes `entry_id`, `task_id`, `task_name`, `object_name`, plus the contextual fields that path supplied (`notes`, `cost`, `duration`, `feedback` for completed; `reason` for skipped; `date` for reset). User-written automations can subscribe via the `event` trigger on these names — same names whether the completion came from the panel button, a complete-QR scan, the new quick-complete QR scan, or the mobile-app action.

**Layer B — per-task `on_complete_action` (gated)**
A new field on each task carries an HA service-call config: `{service: "domain.name", target?: {...}, data?: {...}}`. A dedicated event listener (`helpers/action_listener.py`) subscribes to `EVENT_TASK_COMPLETED` and dispatches the configured call. Service-call failures are logged and swallowed — a broken action must never block a completion from being recorded.

The architecture is deliberately one-event-many-listeners: Layer A is the single source of truth, Layer B is just one of N possible subscribers. No code is duplicated between Layer B and a hypothetical user automation.

**Layer C — quick-complete QR (gated)**
A new task field, `quick_complete_defaults`, holds pre-filled `notes / cost / duration / feedback` values. New WS endpoint `maintenance_supporter/task/quick_complete` runs `complete_maintenance(...)` with those values — no dialog, no input. New `quick_complete` QR action (lightning-bolt center icon to tell it apart from the regular complete check-mark) deeplinks the panel to fire it. Tasks without `quick_complete_defaults` fall back to the normal complete dialog automatically (`no_defaults` error path).

**Repair-flow for stale `on_complete_action.target.entity_id` refs**
`StaleActionEntityRepairFlow` (in `repairs.py`) is created whenever the coordinator scan finds an action targeting an entity that no longer exists in HA. Two options offered: replace with a new entity (HA's `EntitySelector`) or remove the action entirely. Mirrors the existing `MissingTriggerEntityRepairFlow` lifecycle.

### UI

`<maintenance-task-dialog>` gets two new collapsible sections (gated behind the new feature flag). The action section has a `Test` button that fires the configured service immediately so the user can verify it before saving. The quick-complete section has the same field set as the complete dialog (notes/cost/duration/feedback) so what gets recorded is fully under user control.

`<settings-view>` adds a feature toggle `Completion actions` (description string `feat_completion_actions_desc`). Default OFF — the field is purely additive and beginners shouldn't be confronted with service-call YAML on first run.

### Sanitization

`helpers/sanitize.py` gets `cap_action_field()` and `cap_quick_complete_defaults_field()`. Service spec is regex-pinned to `[a-z][a-z0-9_]*\.[a-z0-9_]+`, target string fields capped at 200 chars, target lists capped at 50 entries, action data capped at 1 KB JSON-serialised, quick-complete numeric ranges enforced. Anything malformed is dropped silently per-field — never blocks a save.

### Tests

`tests/test_ws_roundtrip.py` gains 10 new round-trip tests in module M (every-field round-trip, sanitize-rejects-bogus, update-preserves-when-omitted, update-clears-with-None, quick-complete happy path, no-defaults error path, every event fires with the right payload). `tests/test_completion_actions.py` (new, 9 tests) exercises the live event listener — service is dispatched, errors are swallowed, unknown services don't break, unknown entry-ids are no-op, and the three repair-flow paths (init/replace/remove) plus the `async_create_fix_flow` dispatch.

`__tests__/task-dialog-completion-actions.test.ts` (new, 5 tests) pins the UI: gating, hydration on `openEdit`, Test-button dispatch, button-disabled-when-empty.

**Backend:** 1,551 unit tests pass (was 1,544); ruff ✓ · mypy strict ✓.
**Frontend:** 22 component tests pass (was 17).

### Migration

None required. Existing tasks without `on_complete_action` / `quick_complete_defaults` continue to work unchanged. The new feature flag (`advanced_completion_actions_visible`) defaults to `False` so existing dashboards see no UI change until the user opts in.

## [1.0.52] - 2026-04-22

### Tests — WebSocket roundtrip suite extended

9 additional tests in `tests/test_ws_roundtrip.py` cover the WS surfaces that v1.0.50 did not reach. No production code changes.

**Module A — `ws_update_task` roundtrips (4 tests):**
Update is a separate handler from create but shares `_validate_trigger_config`; an allowlist drift (class of bug in #37) could regress through update without failing any create-path test. Covered: swap trigger type (state_change → threshold) with new fields preserved + old fields dropped, `warning_days` update persists, partial update preserves unrelated fields, `None` clears an optional field.

**Module C — global settings roundtrip (1 test):**
Direct analogue to #37 for the settings surface. Sends every allowlisted `CONF_*` key via `ws_update_global_settings` with a representative value, reads back via `ws_get_settings`, and asserts each round-trips. Guard at the top of the test: if `_ALLOWED_SETTING_KEYS` grows, the coverage sample must grow with it (the test fails if a new allowlisted key has no sample).

**Module H — max-payload task (1 test):**
One task created with every optional field set at once (checklist, schedule_time, nfc, responsible_user, documentation_url, custom_icon, interval_anchor=planned, entity_slug, notes, last_performed, enabled). Single-field tests catch their own key being stripped; an interaction bug — "field X clobbers field Y on save" — only shows up when many fields collide in one payload.

**Module J — completion lifecycle (3 tests):**
`ws_complete_task`: writes `last_performed` + appends a `type: "completed"` history entry with notes/cost/duration. `ws_skip_task`: appends `type: "skipped"` with the reason stored as `notes` (documented that skip does stamp `last_performed` — by design, to advance the cycle). `ws_reset_task`: stamps `last_performed` at the supplied date (matches issue #31 semantics clarification), existing history survives.

### Incidental wins from writing the tests

- Pinned the concrete history-entry shape (`type` field, `duration` not `duration_minutes`, skip's reason stored as `notes`) against future coordinator refactors.
- Pinned `notify_service` normalisation on save (`persistent_notification` → `notify.persistent_notification` via `validate_notify_service`).

1,529 unit tests pass (was 1,520); ruff ✓ · mypy strict ✓ (53 source files).

## [1.2.2] - 2026-04-25

### Tests — Component test suite expanded

10 new Lit-component tests across two files, exercising UI areas the WS roundtrip suite doesn't reach:

**`__tests__/settings-view-print-qr.test.ts` (6 tests)** — pins the v1.1.0 batch-QR-print Settings section:
- Renders the section with a `Load objects` button by default.
- Click `Load objects` → calls `maintenance_supporter/objects` → renders the filter panel with one row per object.
- Toggling an action chip flips the `active` CSS class on the wrapper.
- `Generate` button disables when zero actions are selected.
- Click `Generate` → calls `maintenance_supporter/qr/batch_generate` → renders one `.qr-print-cell` per result with the right object/task/action labels.
- Filter that would produce >200 QRs marks the estimate with the `error` class and disables `Generate`.

**`__tests__/group-dialog-sort.test.ts` (4 tests)** — pins the v1.0.53 alphabetical sort fix (#40):
- Object section headers render `A→Z` regardless of the order they arrived in the `.objects` array.
- Tasks within each object render `A→Z`.
- Toggling a checkbox stores the composite `entry_id:task_id` key (verified via the rendered selected-count).
- Checked state survives a property re-render (objects array re-assigned).

**Suite runs in 3.4 s, 17 tests total** (7 from v1.2.1 + 10 new).

### Known gap

A `task-dialog-object-picker.test.ts` was attempted for the v1.0.53 picker sort but the dialog hangs the test runner — likely because it renders nested `ha-*` HA components that don't initialise cleanly outside the HA shell. Documented as TODO; the picker-sort behaviour is still covered by the WS roundtrip + manual browser verification.

### Backend regression

1,544 unit tests pass; ruff ✓ · mypy strict ✓ across 55 source files.

No production code changed.

## [1.2.1] - 2026-04-25

### Tests — Lit component test infrastructure

Adds **@web/test-runner** + **@open-wc/testing** + **@web/dev-server-esbuild** as dev dependencies. Mounts individual Lit components in real Chromium with mocked `hass` — no HA shell, no shadow-DOM-deep-piercing-races. Each test runs in ~10–50 ms; the whole suite finishes in under 2 seconds.

This fills the testing gap that earlier sessions kept hitting: WS contract has been covered by `tests/test_ws_roundtrip.py` since v1.0.50, but UI render logic / click handlers / state transitions had no test layer (Playwright-against-the-full-HA-shell repeatedly hung on shadow-DOM piercing). Component tests give us behaviour-level coverage where Playwright was unreliable.

**New files:**
- `frontend-src/web-test-runner.config.mjs` — esbuild plugin for on-the-fly TS, playwright-launcher for chromium
- `frontend-src/__tests__/settings-view-vacation.test.ts` — 7 tests covering the v1.2.0 vacation section: section renders, hydrates dates from settings response, active badge shows when `is_active=true`, enable toggle dispatches `vacation/update`, buffer change dispatches `vacation/update` with `buffer_days`, `settings-changed` event emitted on toggle, end-now button hidden when not active

**npm scripts:**
- `npm test` — one-shot suite
- `npm run test:watch` — watch mode for dev iteration

The Playwright `_smoketest-vacation.mjs` pattern (drive WS endpoints via `page.evaluate`) remains the right tool for end-to-end backend smoke tests. The new component layer covers the bit Playwright struggled with.

**Backend regression check:** 1,544 unit tests still pass; ruff ✓ · mypy strict ✓.

No production code changed.

## [1.2.0] - 2026-04-24

### Added — Vacation mode

A new **"Vacation mode"** section in Settings lets users plan a vacation, suppress non-critical maintenance notifications during the period plus a buffer, and review which tasks will be affected — with one-click actions to handle them before leaving.

**Workflow:**

1. **Plan** — toggle on, pick start + end dates, set buffer days (default 3, range 0–14). Buffer covers the "I just got back, please don't fire alerts on my arrival day" decompression window.
2. **Exempt critical tasks** — pick from the full task list (alphabetical by object → task) which tasks should still notify during the vacation. Persistent across vacations: re-used the next time you enable the mode. Use case: pool chemistry that the neighbour checks regardless.
3. **Preview impact** — projects which tasks will hit `DUE_SOON`, `OVERDUE`, or (for sensor-triggered tasks) become possible-to-fire during `[start, end + buffer]`. Per-row actions:
   - **Complete** — stamps `last_performed = today` (uses the existing complete endpoint), task moves out of the vacation window naturally.
   - **Skip** — skips the cycle (time-based only).
   - **Notify anyway** — adds the task to the exempt list inline, no need to scroll back up.
   Preview re-fetches automatically after each action.
4. **End vacation now** — disables the mode immediately and clamps `end` to today (so the historical record reflects when you actually returned). Date config is preserved for next time.

**Notification suppression:**

- Hooks into `notification_manager` after the existing quiet-hours check. Single-line addition; everything that already worked still does.
- Sensor-triggered notifications (threshold/counter/state-change/runtime/compound) follow the same path → automatically covered. Pool-alert-at-the-beach is prevented.
- Suppression is *active* iff `enabled && start ≤ today ≤ end + buffer && task not in exempt list`.
- When the window ends, `is_active` returns `False` automatically — no scheduled-task wiring needed. UI shows an "ended" badge prompting the user to disable.

**Backend:**
- New `helpers/vacation.py` with `VacationState` dataclass + `get_vacation_state(hass)` + `compute_preview(state, tasks)`. Frozen dataclass so the suppression check can't race with config updates mid-decision.
- 4 new WS endpoints: `vacation/state`, `vacation/update` (admin-only, partial patches), `vacation/preview`, `vacation/end_now` (admin-only).
- Schema validation: dates as `YYYY-MM-DD`, buffer 0..14, exempt list capped at 2000 IDs with whitespace-strip + dedup.
- `_build_full_settings` includes a `vacation` block so the panel can show the active badge / Vacation tab without an extra WS round-trip.

**Frontend:**
- Settings section with toggle, date pickers, buffer input, exempt-task list (loaded on demand), preview button, per-row action buttons, end-now button, status badges (active / ended).
- 22 new i18n keys × 12 languages (264 strings). Audit: 392 keys in sync.
- Reuses existing `qr_action_complete` / `qr_action_skip` translations for the per-row Complete / Skip buttons rather than introducing duplicates.

**Tests:**
- 9 new roundtrip tests in `test_ws_roundtrip.py`: state default, full update + read-back, end-vs-start rejection, partial update preserves fields, is_active flips inside the window, end_now clamps, preview lists time-based tasks correctly, exempt task marked `will_suppress=False`, sensor-based tasks always appear with `unpredictable` confidence.

**1,544 unit tests pass** (was 1,535); ruff ✓ · mypy strict ✓ across 55 source files.

**Out of scope** for this release (deferred):
- Multiple scheduled vacations
- Historical log
- HA-Calendar integration of vacation periods

## [1.1.1] - 2026-04-24

### Tests — WS roundtrip coverage for qr/batch_generate

6 new tests in `tests/test_ws_roundtrip.py` pin the v1.1.0 batch-QR endpoint against the class of regressions the rest of the suite already covers: silent field drops, filter combinations, limit enforcement, and edge cases.

**Coverage:**
- **Default filter** — empty `entry_ids` + single action = one QR per task in the entry. Verifies every row carries a valid SVG body and the expected `(entry_id, task_id, object_name, task_name, action)` fields.
- **Entry filter narrows** — two objects set up, filter names one → only that object's tasks appear.
- **Task filter narrows** — specific `task_ids` list returns exactly those tasks.
- **Multiple actions multiply rows** — 2 tasks × 3 actions = 6 distinct `(task_id, action)` combinations. Also pins the no-icon code path for the `skip` action by asserting the embedded-logo `<circle>` elements are absent from skip SVGs.
- **Over-limit errors** — batches producing more than `_MAX_BATCH_QRS` (200) rows are rejected with `too_many`; error message cites both the actual count and the cap.
- **Empty result** — object entry with zero tasks returns `{qrs: [], total: 0}` cleanly rather than erroring.

**1,535 unit tests pass** (was 1,529); ruff ✓ · mypy strict ✓ (53 source files).

No production code changed.

## [1.1.0] - 2026-04-24

### Added — Print QR codes for physical equipment

New **"Print QR codes"** section in Settings. Generates a printable page of multiple QR codes at once — one per (task × action) — that users can cut out and stick on their equipment (filter kit in the basement, pool pump room, 3D printer in the office). Scanning a code jumps to the task in the panel, or marks it complete / skipped, depending on the action.

**Features:**
- **Object filter** — pick any subset of objects to generate for (or leave empty = all). Objects listed alphabetically.
- **Action multi-select** — chip row for `View` / `Complete` / `Skip`. Default: `View` only.
- **Link-type chooser** — Companion App deep-link (default, most persistent), Local mDNS, or Server URL. Same three modes as the existing per-task QR dialog.
- **Live estimate** — shows the projected QR count before generating, with a hard cap at 200 per batch to keep payloads sane (~6 MB at the cap). Narrow the filter if you hit the limit.
- **Print layout** — CSS grid with a dedicated `@media print` stylesheet: 3-column A4 layout, ~48mm QR size, page-break-inside protection so a QR never splits across pages. The rest of the panel UI is hidden during print via `display: none`.
- **Browser-native print** — click `Print` to open the standard print dialog. Works with any physical printer or Save-as-PDF.

**Performance:**
- Benchmark: 60 QRs in ~2.5s (typical 20-30-task household × 2 actions), 200 QRs in ~7s.
- Server-side LRU cache keyed on `(url, icon)` — re-running the batch after a filter change is near-instant for the overlap.
- SVG-based output (~32 KB per QR) renders crisply at any print resolution and composes cleanly with the `@media print` stylesheet.

**Backend:** new WS endpoint `maintenance_supporter/qr/batch_generate` with schema validation (max 200 QRs per batch, url_mode in {`server`, `local`, `companion`}, actions in {`view`, `complete`, `skip`}).

17 new i18n keys × 12 languages (204 strings). Audit: 370 keys in sync.

Ruff ✓ · mypy strict ✓ (53 source files) · 1,529 unit tests pass (unchanged — no regressions; the new endpoint is covered by the existing QR dialog's tests for URL building + icon embed, plus manual smoke testing in docker).

## [1.0.53] - 2026-04-24

### Fixed — Task/object pickers now sort alphabetically ([#40](https://github.com/iluebbe/maintenance_supporter/issues/40))

Two dropdowns previously rendered their entries in the integration's internal creation order, forcing the user to scan a shuffled list to find a target:

- **Group dialog — task selection list**: objects (top-level section headers) and the tasks within each object are now sorted `A → Z` by `localeCompare`. Previously the order reflected config-entry creation, which on a large household (Philippe's 50-task setup) quickly stopped being navigable.
- **Task-create dialog — object picker dropdown**: the dropdown shown when clicking `+ New Maintenance Task` from the Tasks view (added in v1.0.44) now lists objects `A → Z`. The default selection is the first object after sort, so a save without explicit user action still works.

Pure frontend sort — no WS round-trip change, no i18n impact. Stable under locale (uses `localeCompare`, so German umlauts and accented characters sort sensibly per the user's browser locale).

## [1.0.51] - 2026-04-22

### Polish bundle — closes user-reported UX papercuts

Three small issues reported by [@wxym5nnh6h-prog](https://github.com/wxym5nnh6h-prog) after the v1.0.44/v1.0.49 shipments, bundled into one release since all three are frontend-only cosmetic fixes.

- **#34 — "New Maintenance Task" button shape now matches "New Object"**: the task-create button carried `appearance="plain"` while the object-create button did not, making them read as two visually different controls. Dropped the `plain` appearance so both buttons share the default filled shape.

- **#36 — Sort / Filter / Group-by dropdowns now have labels**: on both the Tasks view (4 dropdowns: Filter, User, Sort, Group by) and the Objects view (2 dropdowns: Sort, Group by), each select now carries a small uppercase label above it. Scales on mobile via `.filter-field` flex wrapping.

- **#36 — Sub-line chips (group / area / user) are now proper pills**: previously rendered as bare icon+text with only 2px internal gap and 8px inter-chip gap, which made them "stick together" per the reporter. Now: 8px horizontal padding, 10px border-radius, light `--secondary-background-color` fill, 4px internal icon-text gap. Each chip reads as its own unit at a glance.

- **#37 — Help text added under state_change trigger fields**: The "Changements cibles" (Target changes) field was opaque — the reporter wrote "I don't understand what you exactly mean by those". Added two helper strings, one explaining the count semantic (default 1) and one under the from-state explaining the HA-state-value convention + that case is normalised on save. 6 new i18n keys × 12 languages (72 strings): `filter_label`, `user_label`, `sort_label`, `group_by_label`, `state_value_help`, `target_changes_help`.

### No production-logic changes

Audit: 355 keys × 12 languages in sync. Ruff ✓ · mypy strict ✓ (53 source files) · 1,520 unit tests pass (unchanged from v1.0.50).

## [1.0.50] - 2026-04-22

### Tests — WebSocket save→read-back roundtrip suite

The bugs in #37 and #38 were both "field silently dropped between save and read" — a class that the existing test layers didn't directly cover (unit tests mock most of the WS layer; the Playwright E2E suites click through the panel UI but don't assert what gets persisted). The new `tests/test_ws_roundtrip.py` (8 tests) plugs that gap by exercising the real WS handlers against an actual `MockConfigEntry` and reading the persisted task back out of `entry.data`.

Each test follows the same shape:

1. Set up the integration (global entry + per-object entry).
2. Call `ws_create_task` via the unwrapped WS handler with a maximal payload covering every optional field for the variant under test.
3. Read the persisted task from `entry.data[CONF_TASKS][task_id]`.
4. Assert what was sent equals what was persisted (modulo documented transformations like state_change lowercasing).

Variants covered:

- **state_change**: `trigger_from_state` / `trigger_to_state` (with uppercase → lowercase normalisation pinned) + `trigger_target_changes`
- **threshold**: `trigger_for_minutes` hold-time
- **counter**: `trigger_delta_mode`
- **attribute** (used by base_trigger across all types)
- **runtime**: `trigger_on_states` list
- **compound**: recursive validation preserves inner-condition fields (one threshold + one state_change condition)
- **default_warning_days flow-through** (#38 regression): explicit value persists; documented schema-default behaviour pinned

These complement the existing static guard in `tests/test_trigger_allowlist.py` (which scans trigger source for `trigger_config.get('…')` calls and asserts each key is in the allowlist). Together they form a defence-in-depth: the static guard fails fast at the syntactic layer if a new key is read but not whitelisted; the roundtrip suite catches semantic regressions like normalisation drift, recursive validator changes, or new endpoints that bypass `_validate_trigger_config`.

**1,520 unit tests pass** (was 1,512); ruff ✓ · mypy strict ✓ across 53 source files.

No production code changed.

## [1.0.49] - 2026-04-22

### Fixed — Trigger save-path silently dropped 5 fields ([#37](https://github.com/iluebbe/maintenance_supporter/issues/37))

`websocket/tasks.py:_TRIGGER_ALLOWED_KEYS` is the WS validator's allowlist for `trigger_config` keys — anything not in the set is deleted from the payload before persistence. The set drifted out of sync with the trigger classes: 5 keys actively read by the trigger code were missing from the allowlist and got silently stripped on every save. The dead `trigger_reset_on_complete` is removed in the same pass.

| Missing key | Read by | Symptom when stripped |
|---|---|---|
| `trigger_from_state` | `state_change.py:38` | Filter ignored → every transition counted (the user-reported #37 case) |
| `trigger_to_state` | `state_change.py:39` | Same |
| `trigger_for_minutes` | `threshold.py:41`, `coordinator.py:397` | Threshold trigger fires immediately instead of after the configured hold time |
| `trigger_delta_mode` | `counter.py:36`, `coordinator.py:453` | Counter trigger silently falls back from delta to absolute mode |
| `attribute` | `base_trigger.py:44`, `coordinator.py:393`, `helpers/sensor_predictor.py:133` | Trigger evaluates the entity state instead of the configured attribute |

The allowlist is recursively applied to compound-trigger sub-conditions too, so the same 5 fields used to vanish inside any compound condition. Same fix covers both surfaces.

### Fixed — `state_change` trigger compared case-sensitively against lowercase HA states

`HA's state machine stores values lowercase ("on" / "off" / "home" / ...). The state_change trigger compared `effective_old != self._from_state` exactly, so a user typing `OFF` / `ON` (the natural casing of "off" / "on" as nouns in many languages, including French) silently never matched even after the allowlist fix above. Symmetric to how `runtime` already handles `trigger_on_states` (auto-lowercased on save in `config_flow_trigger.py` and via `state_value.lower()` at evaluation time), the WS save path and the config-flow save path now both `.strip().lower()` `trigger_from_state` / `trigger_to_state` before persistence. Whitespace-only values are dropped (= "no filter").

### Fixed — JSON / CSV import hardcoded `warning_days = 7` instead of honouring the global default ([#38](https://github.com/iluebbe/maintenance_supporter/issues/38) follow-up)

v1.0.48 fixed the panel + config-flow paths to honour `Settings → General → "Default warning days"` for new tasks. Three import sites still defaulted to the bare constant `7`:

- `websocket/io.py:279` — JSON import: missing `warning_days` field now falls back to `get_default_warning_days(hass)`.
- `websocket/io.py:304-306` — JSON import sanitisation: out-of-range values likewise.
- `helpers/csv_handler.py:173` — CSV import: missing/invalid column likewise. Function signature gained an optional `hass=None` kwarg so unit tests that exercise the parser in isolation keep working.

### Tests

New `tests/test_trigger_allowlist.py` (11 checks):

- **Static**: scans every `trigger_config.get("…")` call site in `entity/triggers/*.py` and asserts the key is in `_TRIGGER_ALLOWED_KEYS` (or in an explicit `_RUNTIME_INJECTED_KEYS` exclusion list for per-entity runtime state). The next missing key is caught at test time, not by a user.
- **Functional**: pins the 5 critical keys in the allowlist, verifies state_change `OFF`/` ON ` round-trip becomes `off`/`on` (with whitespace dropped), and pins `trigger_for_minutes` (threshold) + `trigger_delta_mode` (counter) preservation.

1,512 unit tests pass (was 1,501); ruff + mypy strict clean across 53 source files.

## [1.0.48] - 2026-04-22

### Fixed — General Settings "Default warning days" actually flows through to new tasks ([#38](https://github.com/iluebbe/maintenance_supporter/issues/38))

When a user changed Settings → General → "Default warning days" from 7 to e.g. 1, every newly created task still defaulted to 7. The setting was stored, surfaced via WS `/settings`, and the panel's settings UI displayed the saved value — but the task-create dialog initialised `_warningDays = "7"` as a hardcoded literal and the integration's options-flow form schemas defaulted to the constant `DEFAULT_WARNING_DAYS = 7` rather than the per-entry option.

Fixed at every task-create entry point:

- **Panel task-dialog** (`task-dialog.ts`): added `defaultWarningDays` property; `_resetFields()` (called from `openCreate`) now seeds `_warningDays` from it. `openEdit` is unaffected — it keeps loading the existing task's stored value.
- **Panel main view** (`maintenance-panel.ts`): the `/settings` response handler now extracts `general.default_warning_days` (with `[0..365]` validation) and passes it to `<maintenance-task-dialog>`.
- **Config Flow + Options Flow** (`config_flow.py`, `config_flow_options_task.py`, `config_flow_trigger.py`): all 18 task-create fallback sites now resolve the default via a new `get_default_warning_days(hass)` helper that reads the global config entry's options. The 2 sites that *set* the global default itself (initial setup form) continue to use the constant — they're seeding, not consuming.

New helper module `helpers/global_options.py` centralises the cross-entry lookup with sane bounds-checking (rejects non-int and out-of-[0,365] values, falls back to the constant). Existing notification_manager has its own equivalent — left untouched to avoid touching unrelated code.

Ruff ✓ · mypy ✓ (53 source files) · 12-language i18n unchanged (no new strings).

## [1.0.47] - 2026-04-22

### Fixed — Deep bug audit patch release

Seven bugs surfaced by a critical code audit, all shipped together:

1. **Repair "Dismiss" no longer silently reappears** — `repairs.py` previously exposed a `dismiss` menu option that closed the issue via HA's built-in delete but couldn't prevent the next `async_update_entry` from recreating it. The menu is removed; the repair flow now uses a single confirmation form that delegates to the `remove_user_id` step on submit. Users who want to keep the orphan entry can use HA's native **Ignore** button (which persists). 10 translation files updated.
2. **Card editor entity-picker shows all HA sensors** — `<ha-entities-picker>` received `include-domains` as an HTML attribute, which Lit did not reliably JSON-parse. Switched to property syntax (`.includeDomains=${[...]}`) and added `.includeEntities=${ourEntities}` built from the live `sensor_entity_id` / `binary_sensor_entity_id` per task, so the picker only lists maintenance_supporter entities.
3. **Card editor couldn't tell "no objects yet" from "WS failed"** — added `@state() _loadError` set by `_loadObjects()` catch. The picker list now renders a 4-arm ternary (loading → error → empty → list) with a localized red error message (`card_load_error`) if the WS call threw.
4. **Card empty state was a bare "no tasks" string** — replaced with a title + localized link CTA pointing to `/maintenance-supporter`, so a first-time user lands on the panel instead of staring at an empty card.
5. **WS dashboard accepted whitespace-only IDs** — `websocket/dashboard.py` sanitization loop now `.strip()`s every entry and skips empties, still enforces the 64-char + 50-entry caps and de-dupes via `seen`.
6. **`__init__.py` issue-registry cleanup iterated the whole registry** — stale orphan-issue IDs are now filtered by `dom == DOMAIN` before checking the prefix, preventing accidental matches against other integrations' issue IDs that happen to share the prefix.
7. **Mobile long object names overflowed the grid** — `panel-styles.ts` now line-clamps `.cell.object-name` to 2 lines with ellipsis via `-webkit-line-clamp: 2` on both `:host([narrow])` and the `@media (max-width: 600px)` fallback.

3 new i18n keys × 12 languages (`card_load_error`, `card_no_tasks_title`, `card_no_tasks_cta`) — audit: 349 keys in sync across all languages.

## [1.0.46] - 2026-04-22

### Fixed — Mobile due-cell + actions still drifted across rows

The 1.0.45 attempt anchored the due-cell with `margin-left: auto` but kept the row on flex-wrap. That left the due-cell's X-position content-dependent (sparkline rows wrapped differently from text-only rows), so e.g. `dueRight` ranged from 273-355px across visible rows on a 375-wide viewport.

Switched the mobile `.task-row` from flex-wrap to a 4-column CSS grid (`auto | 1fr | 100px | auto`), explicit grid-row placement for every cell:
- task-name spans the full top row
- badges + object-name + due-cell + actions form the middle row at deterministic columns
- chips sub-line spans the full bottom row

Verified across 8 representative rows: all `dueRight=303`, all `actionsRight=355` — zero drift. Same fallback applied in the `@media (max-width: 600px)` block for narrow desktop windows that don't get the `narrow` host attribute.

## [1.0.45] - 2026-04-22

### Added — Lovelace card UX overhaul

- **Smart `getStubConfig`** — when a user picks "Maintenance Supporter" from the card picker, the new card now starts with `filter_status: ["overdue", "triggered", "due_soon"]` and `max_items: 10` instead of an empty config. First-add experience shows the actionable tasks immediately rather than a flood of OK rows. The user can broaden the filter via the editor.
- **Visual editor with object + status pickers** — the `Edit Card` UI now includes:
  - **Status chip-row** (Overdue / Triggered / Due Soon / OK) — click to toggle, multi-select. Empty selection = show all statuses.
  - **Object multi-checkbox list** — populated live from the WS `/objects` endpoint. Empty selection = show all objects.
  - **Entity-id multi-picker** (`<ha-entities-picker>`) — HA's native sensor / binary_sensor picker, filtered to maintenance_supporter entities.
  - Existing controls (title, show_header, show_actions, compact, max_items) unchanged.
- **`entity_ids:` config support** — the card now also accepts the HA-native `entity_ids: [sensor.x, binary_sensor.y, ...]` config key. Combines additively with `filter_status` / `filter_objects`. The backend WS response now includes `sensor_entity_id` and `binary_sensor_entity_id` per task (resolved through HA's entity registry by `unique_id`) so the frontend can match without re-implementing slugify logic.
- 8 new i18n keys × 12 languages (96 strings) for the editor labels and helper texts. Also adds a previously-missing `no_objects` key (was falling back to the literal string in `group-dialog.ts`).

### Fixed — Mobile panel due-cell alignment

- The `.due-cell` (days remaining + progress bar + sparkline) had no anchor on mobile, so its X-position drifted depending on how much content the cell carried — narrow rows left-leaning, sparkline-heavy rows pushing actions over. Added `margin-left: auto`, `min-width: 75px`, `max-width: 130px`, `align-items: flex-end` on `:host([narrow]) .due-cell` (plus matching `@media (max-width: 600px)` fallback). Sparkline width also tightened from 60px to 50px on mobile to fit. All days values + actions now anchor to the right edge consistently across rows.

## [1.0.44] - 2026-04-22

### Added — Sort & Group-By for both views ([#35](https://github.com/iluebbe/maintenance_supporter/issues/35), [#36](https://github.com/iluebbe/maintenance_supporter/issues/36))
- **Tasks view sort dropdown** gained three new modes: `Area`, `Assigned user`, `Group`. The existing `Due date / Object / Type / Task name` modes are unchanged. Selection persists in `localStorage`.
- **Objects view sort dropdown** is new — `Alphabetical` (default), `Due soonest`, `Task count`. Replaces the previous fixed creation-order list.
- **Group-by dropdown** on both views: `No grouping` (default), `By area`, `By group` (only when groups feature is on), `By user`. Tasks/objects collapse into per-section `<details>` blocks with icon + count, all open by default. Empty/unassigned items go into a dedicated trailing section.

### Added — Overdue indicator on object cards ([#35](https://github.com/iluebbe/maintenance_supporter/issues/35))
- Object cards in the Objects view now show a red dot in the top-right corner and a red left border when at least one of their tasks is overdue or triggered. Lets you scan a room/area and immediately see which appliances need attention.

### Added — Quick object & task creation from any view ([#34](https://github.com/iluebbe/maintenance_supporter/issues/34))
- The Objects view header now has its own `+ New Object` button — no more bouncing back to Overview to add a new appliance while you're already browsing the list.
- The Tasks view header has a new `New Maintenance Task` button. The dialog auto-renders an Object dropdown when no parent is preset, so you can create a task without first navigating to the object's detail page. This collapses the previous 5-step "leave list → go to objects → create object → return → create task" flow into a single dialog.

### Added — Operator mode + per-user panel access ([#33](https://github.com/iluebbe/maintenance_supporter/issues/33))
- **Default behaviour:** non-admin Home Assistant users now see a read-only panel — the Settings tab, both `+ New Object` buttons, the `New Maintenance Task` button, the object detail Edit / Add Task / Delete buttons, and the per-task more-menu (Edit / Reset / Delete) are all hidden. Only the **Complete** and **Skip** buttons remain on each task. Admins (and the owner) always see the full panel.
- **Per-user override:** admins can grant full panel access to specific non-admin users via a new **Panel Access** section in the Settings tab (and in the config flow's global options menu). The QR Code button stays available to everyone since it generates read-only links.
- **Repair flow** for orphaned ids: if an admin-listed user is later deleted in Home Assistant, the integration surfaces a "Panel-access user no longer exists" repair issue with a one-click `Remove from list` action. Issues clear automatically when the offending id is removed by hand or the user is recreated.
- Use case: in shared/family setups (e.g. the hotel-manager scenario from #33) the maintainer configures everything once, leaves the household as non-admin users (HA's Settings → People), and grants only the trusted helpers full edit access via Panel Access.
- Frontend-only gating — the WS API still accepts write commands, so admins can edit via the config flow or scripts even from a non-admin device.

### Fixed — Calendar coordinator crashed with timed events
- After 1.0.41 introduced timed calendar events for tasks with `schedule_time`, the coordinator could fail to refresh whenever the event list mixed `date` (all-day) and `datetime` (timed) entries — `events.sort(key=lambda e: e.start)` raises `TypeError: '<' not supported between instances of 'datetime.date' and 'datetime.datetime'`. Normalise to a comparable datetime in the sort key.

### Fixed — Status badge width pushed object-name column out of alignment
- Each `.task-row` in the panel is its own CSS grid, so the `auto`-sized first track sized per row — meaning the narrow `OK` pill (~30px) and the wider `Overdue` pill (~70px) ended up shifting the object-name column by a few pixels per row. Added `min-width: 70px` + `justify-content: center` on `.status-badge` so all status pills are uniform width and the column lines up across rows.

### Polish
- TaskRow already carried `area_id`, `responsible_user_id`, and `group_names` since 1.0.42 — these new sort/group-by modes reuse those fields without any new server-side data plumbing.
- 14 new i18n keys × 9 languages (126 strings total) for the new dropdown labels, group-by section headers, and "Has overdue tasks" / "Unassigned" / "No area" placeholders.

### Added — 3 new languages: Polish, Czech, Swedish (panel UI)
- **Polish (`pl`)**, **Czech (`cs`)**, and **Swedish (`sv`)** — full panel translations (338 keys × 3 languages = 1014 new strings) covering every label, dialog, menu option, error message, settings view, and feature description in the side panel. Auto-detected from HA's user language preference; falls back to English if a key is missing.
- The HA config flow (the `Add Integration` setup wizard and `Configure` options menu under Settings → Devices & services) **continues to display in English** for Polish/Czech/Swedish users — Home Assistant's own translation framework falls back to `en.json` automatically when no language-specific file exists. Full config-flow translations for these three languages are planned for v1.0.45.

## [1.0.43] - 2026-04-22

### Fixed — Task-row columns now align across rows
- The 1.0.42 chip change kept the existing flex-based row layout, where `.task-name` had `flex:1` and every other cell was content-sized. As soon as some rows had chips and others didn't (or had wider/narrower trigger text in the days column), the type / due / actions columns shifted by a few pixels per row and the table looked ragged.
- Switched `.task-row` to a 7-column CSS grid with explicit tracks (`badges | object | task | chips | type | due | actions`). Empty chip cells still occupy their grid slot (`.task-sub-empty`), so all seven columns line up perfectly across rows regardless of which optional badges or chips a particular task carries.
- Mobile (`:host([narrow])`) and the `@media(max-width:600px)` fallback both override `.task-row` back to the previous flex+wrap layout, so the existing single-column-stack mobile design is unchanged. `.task-sub-empty` is `display:none` on mobile so it doesn't take a wrap slot.

## [1.0.42] - 2026-04-22

### Added — Group / area / responsible-user chips on each task row ([#36](https://github.com/iluebbe/maintenance_supporter/issues/36))
- The task list in the panel Overview now surfaces three sub-line chips next to each task: 📁 **Group(s)** (if the task is in any maintenance group), 📍 **Area** (from the parent object's HA area), 👤 **Responsible user** (from the existing user-assignment feature). Chips render only when the corresponding data is present, so unconfigured tasks look exactly as before — no visual noise on a fresh install.
- **Strategy B layout** (collapse-to-subline on narrow viewports): on desktop the chips sit inline between the task name and the type column, filling the whitespace that previous releases had. On mobile (`:host([narrow])`) the same chips wrap onto a smaller-font sub-line below the object+task name, preserving one "visual row" per task.
- All three data points were already in the model — this release just exposes them.

### Fixed — "Recent Activities" showed oldest entries instead of newest
- `_renderRecentActivities` was using `task.history.slice(0, 3)`, but the backend appends new entries to the end of the history array. The first three entries were therefore the **oldest** completions, often with stale notes/cost data. Now `slice(-3).reverse()` so the section matches its label.

### Fixed — Mobile dialogs clipped to ~60% of viewport height
- The task and group dialogs both had hard `max-height: 70vh` / `60vh` caps on the inner content pane. On a fullscreen mobile sheet (HA Android app) the inner scroll area was effectively limited to ~2/3 of the screen even though the outer `ha-dialog` was already maximised. Added `@media (max-width: 600px)` rules that drop the height + width caps on narrow viewports.

### Docs
- 14 README screenshots re-captured against a freshly seeded `ha-maint` (English locale, dark theme, populated demo data). Calendar shot now navigates one month forward so the Filter Replacement and Drum Cleaning events are actually visible in the grid.
- All German completion notes in `scripts/seed_history.py` translated to English; 8 new Drum Cleaning notes and 3 new pH Test notes added so the `task-history` and `complete-dialog` screenshots demonstrate per-completion notes instead of rendering "—" placeholders.

## [1.0.41] - 2026-04-21

### Added — Time-of-day scheduling (advanced feature)
- **New advanced feature flag `advanced_schedule_time_visible`** (default OFF). When enabled, time-based tasks can carry an optional `schedule_time` (HH:MM) so they flip from DUE_SOON to OVERDUE **at that time** on the due date instead of at midnight. Resolves the "how do I schedule a task at 9:00?" ask from [#32](https://github.com/iluebbe/maintenance_supporter/issues/32) item 2.
- **Off-behaviour is gating, not just hiding.** When the flag is OFF, the coordinator strips any stored `schedule_time` from in-memory tasks before computing status, so a task configured for 09:00 behaves like the legacy midnight task until the feature is re-enabled. Data stays on disk — flipping the flag back on re-applies the time immediately.
- **Calendar events become timed when the feature is on and `schedule_time` is set** — 30-minute block starting at HH:MM in HA's configured timezone (instead of the default all-day event). Calendar apps can now set proper reminders. With the flag off, events fall back to all-day.
- **Scope:** `schedule_time` is a field on `time_based` tasks only. `sensor_based` and `manual` tasks are unaffected.
- **UX:** Task dialog shows the new field right after "Interval anchor", only for time-based tasks and only when the global flag is on. Task detail Overview tab surfaces "at HH:MM" next to the Next Due date.
- Auto-enable: a task with a stored `schedule_time` automatically flips the global flag on at first startup (symmetric to the existing `checklists`/`adaptive`/etc. detection).

### Hardened
- WebSocket schemas (`ws_create_task`, `ws_update_task`, `ws_complete_task`) validate `schedule_time` as strict `HH:MM` (00–23 : 00–59). Malformed values rejected at the boundary.
- CSV and JSON imports sanitize the field: non-string or malformed entries are silently dropped instead of polluting `ConfigEntry.data`.
- Config-flow save handlers apply the existing `cap_task_fields` helper with a new 5-char cap on `schedule_time`, so neither the WS nor the UI path can bypass the format restriction.
- **Precision:** the 5-minute coordinator refresh means OVERDUE fires between HH:MM and HH:MM+5min. No `async_track_point_in_time` timer per task — kept simple as agreed.

### Tests
- 4 new model-level tests (`TestScheduleTimeStatus`) covering before/after sub-day transition, absent `schedule_time` preserves legacy behaviour, malformed values fall back gracefully.
- 2 new WS schema tests (valid + malformed HH:MM acceptance/rejection).
- 3 CSV/JSON round-trip + sanitize tests.
- 3 calendar unit tests (all-day without time, timed with flag on, all-day when flag off overrides).
- New Playwright E2E suite `e2e-schedule-time.mjs` — 8 checks covering feature-off → hidden field, feature-on → visible field, WS round-trip, WS rejecting malformed payloads.
- 1501 unit tests pass; ruff + mypy strict clean across 52 source files; Docker smoke test green.

### i18n
- 5 new translation keys × 9 languages for the panel (feat_schedule_time / desc, schedule_time_optional, schedule_time_help, at_time).
- Config-Flow translations: `advanced_schedule_time_visible` label + description in `strings.json` + all 9 translation files. Parity: 320/320/320/320/320/320/320/320/320 keys.

## [1.0.40] - 2026-04-21

### Added — Error-message UX
- **Validation errors are now localized for the user.** When the WS schema rejects an input (e.g. a name over 200 chars, an `interval_days` above 3650), the dialog previously surfaced the raw voluptuous text like `length of value must be at most 200 for dictionary value @ data['name']`. Now it reads **"Name: too long (max 200 characters)"** in EN, **"Name: zu lang (max. 200 Zeichen)"** in DE, etc. The translation covers the 6 most common voluptuous error shapes (too long / too short / value too high / value too low / required / wrong type / invalid choice / invalid value) across all 9 supported languages.
- New `frontend-src/ws-errors.ts` with `describeWsError(e, lang, fallback)` parses the voluptuous message, extracts the field name + constraint parameter, and renders a localized template with the translated field label (falls back to the raw field name when no label is registered, and to the raw message when the error shape isn't recognised — so debugging info is never lost).
- 8 new i18n keys × 9 languages (72 strings).
- Every dialog (`task-dialog`, `object-dialog`, `group-dialog`, `complete-dialog`, `seasonal-overrides-dialog`) now routes its catch-block through `describeWsError`.
- Verified end-to-end via Playwright in Docker (`e2e-error-messages.mjs`): oversize name → dialog shows `Name: too long (max 200 characters)`, raw voluptuous text never reaches the user.

## [1.0.39] - 2026-04-21

### Security / Hardening
- **Length caps on every WS string input** (defense against storage bloat / DoS via oversized payloads). Newly capped: `entry_id`, `task_id`, `group_id` (≤64), `area_id` (≤200), `last_performed`/`date` (≤20), `entity_slug` (≤64, also stops regex DoS on the slug check), `user_id` (≤200), `entity_id` (≤255), `environmental_entity` (≤255), `environmental_attribute` (≤200).
- **`interval_days` upper bound** added (`max=3650`). Without this, an attacker (or buggy client) could submit `10**18` and crash `next_due` via `timedelta(days=…)` OverflowError.
- **`checklist_state`** schema tightened from `vol.Any(dict, None)` to `{str(≤500): bool}` with `Length(max=100)` so completion history can't be inflated by oversized dicts.
- **JSON import** now sanitizes `checklist`: drops non-string items, caps per-item length to 500, caps total items to 100. Mirrors WS schema.
- **CSV import/export** now round-trips `checklist` (cell with `\n`-separated items, RFC 4180 quoting). Each item runs through `_csv_safe()` for formula-injection mitigation, length capped to 500, max 100 items.
- **Config-flow defensive truncation** — new `helpers/sanitize.py` with `cap_task_fields()`/`cap_object_fields()`/`cap_group_fields()` is called at every save site (initial setup, template wizard, options-flow add/edit task, object settings, add group, websocket-source step). Stops a programmatic config-flow caller from bypassing the WS-schema length limits.

### Changed — UX
- **Checklist editor moved higher in task dialog** (right after `Warning days`) so it's visible without scrolling — reported as not findable in [#32](https://github.com/iluebbe/maintenance_supporter/issues/32). Verified with Playwright E2E: textarea now at offsetTop=604px in a 630px dialog viewport (was 738px → off-screen).
- **New read-only checklist preview card** in the task detail (Overview tab) — shows a numbered list of the configured steps. Renders only when the Checklists feature flag is enabled and the task actually has steps.
- **Frontend dialogs surface the real WS error message** instead of a generic "save failed" toast. So when a length cap or value range rejects the input, the user now sees something like `length of value must be at most 200 for dictionary value @ data['name']` instead of guessing.

### Tests
- 5 new tests: `test_csv_roundtrip_preserves_checklist`, `test_csv_import_caps_checklist_length`, `test_import_json_caps_checklist`, `test_ws_create_task_rejects_oversize_strings` (4 oversize payloads incl. `interval_days=10**18`).
- 2 new E2E suites in `frontend-src/`: `e2e-checklist-visibility.mjs` (reproduces #32 item 1 — verifies textarea visible in both create + edit dialogs) and `e2e-checklist-preview.mjs` (verifies new read-only preview card).
- 1489 unit tests pass; ruff + mypy strict clean across 52 source files; Docker smoke test green.

## [1.0.38] - 2026-04-21

### Fixed
- **Lovelace card disappeared from the card picker (issue #32, item 4).** `maintenance-card.ts` and `maintenance-card-editor.ts` registered themselves with the `@customElement(...)` decorator, but esbuild's tree-shaker dropped both classes because nothing else in the bundle held a value-level reference — the same pattern that already broke `object-dialog` and `task-dialog` and was fixed there with explicit `customElements.define()` at the bottom. Same fix applied to both card files. Verified by `grep -oE 'customElements\.define\("[^"]+"' frontend/maintenance-card.js`: all 3 expected elements now appear (was missing the two card classes).
- Picker UX in dialogs:
  - **Object dialog "Area" field is now an `<ha-area-picker>`** (drop-down of Home Assistant areas) instead of a free-text field. Prevents typos that would otherwise silently land in `area_id` and break HA's area-based logic.
  - **Task dialog "Custom icon" field is now an `<ha-icon-picker>`** (browseable icon search) instead of a free-text `mdi:…` field (issue #32, item 3).

### Added — Build pipeline
- **`docker-smoke` CI job** in `.github/workflows/tests.yaml`: spins up the pinned HA image with our integration mounted, waits for `/manifest.json`, imports our top-level modules from inside the container, and grep-fails the build on any `ERROR.*maintenance_supporter` / `Setup failed for maintenance_supporter` / `Traceback`. Runs after `frontend-build` + `pytest` so a green pipeline now means "HA actually starts with this code", not just "tests pass against mocks". This is the signal that would have caught a release-time setup failure before HACS users saw it.
- **`docker/smoke-test.sh`**: local mirror of the CI job. Run before pushing a release. Handles git-bash path-mangling quirks (`MSYS_NO_PATHCONV=1` for the volume mount, in-container `PYTHONPATH=/config` for the import test, shell redirect instead of `curl -o /dev/null` so the wait loop works on Windows).

### Closed issues
- #32 (4 reported items): items 3 and 4 are bug fixes shipped here; items 1 (checklist editing visibility) and 2 (where to set the time) are documented as the existing `advanced_checklists_visible` toggle and the per-task `interval_days` / trigger configuration — both already exposed in the panel since v1.0.36/37.

## [1.0.37] - 2026-04-21

### Fixed
- **CSV / JSON imports didn't stamp `created_at` on imported tasks (issue #30 follow-up).** After v1.0.36 closed the three Config-Flow task-creation paths, a critical review of the open GitHub issues turned up two more sources of the same bug class: `ws_import_csv` (via `csv_handler.import_objects_csv()`) and `ws_import_json` both built task dicts without `created_at`. Imported tasks that had no `last_performed` in the source file reproduced the "due today forever" behavior from issue #30. Fix applied at the chokepoint `async_step_websocket` in `config_flow.py`: every task lacking `created_at` is now stamped with today's date before the entry is persisted. Preserves any user-supplied `created_at` from the import source.

### Tests
- Regression assert added to `test_import_json_valid` verifying every imported task has `created_at` set.

### Closed issues
- #30 (fixed in v1.0.34; follow-up in this release covers imports).
- #31 (fixed in v1.0.34 via clarified reset-prompt strings).

## [1.0.36] - 2026-04-20

### Fixed
- **Issue #30 redux — new tasks created via Config Flow never transitioned to OVERDUE.** `created_at` was stamped only by `ws_create_task`; the three Config-Flow task-creation paths (`_save_task_and_return` in the initial setup wizard, `async_step_template_customize` for template tasks, `_save_new_task` in per-entry Options → Add task) silently omitted the field. Without it, `next_due` fell back to `today + interval` and shifted forward every day forever. All three paths now set `"created_at": dt_util.now().date().isoformat()` consistently with the WebSocket path.
- **Test-notification drift between panel button and Integration-Options menu.** The WebSocket handler included `MS_TEST_COMPLETE/SKIP/SNOOZE` action buttons when actions were enabled; the Config-Flow step sent plain title+message. Both now share a single `send_test_notification(hass, options)` helper in `config_flow_options_global.py`, so the rendered notification is identical regardless of entry point.
- **Environmental-attribute-only change silently dropped in the task dialog.** When `_environmentalEntity` was unchanged but `_environmentalAttribute` changed, the `set_environmental_entity` WebSocket call never fired because change detection compared only the entity field. Both fields are tracked now, and their "initial" shadows are synced after a successful save so repeated saves don't re-submit identical payloads.

### Added
- **Checklist editing in the panel task dialog.** Behind the `advanced_checklists_visible` feature flag. Textarea-based editor (one step per line, empty lines stripped, max 100 items, max 500 chars per item). Previously checklist editing was Config-Flow-only; the panel and config flow are now at parity. 3 new i18n keys × 9 languages (`checklist_steps_optional`, `checklist_placeholder`, `checklist_help`).

### Tests
- 3 regression asserts added for `created_at` stamping in Config-Flow task creation (initial setup, template customize, options-flow add_task).
- All 1485 tests continue to pass; ruff + mypy strict clean across 51 source files.

## [1.0.35] - 2026-04-20

### Added — UI for previously backend-only advanced features
Every `CONF_ADVANCED_*` flag now has a working UI binding. 5 new UIs wire to backend endpoints that previously had no consumer:

- **Test notification button** in Settings — sends a test via the configured notify service and surfaces the backend message as a toast.
- **Re-analyze button** in the adaptive recommendation card (task detail) — triggers an on-demand analysis and shows recommended interval, confidence and data-point count.
- **Environmental sensor selector** in the task dialog (only for `schedule_type == "sensor_based"`) — binds an environmental entity + optional attribute to the task's `adaptive_config` for correlation-based interval adjustment.
- **Seasonal factors editor** — new "Edit seasonal factors" dialog below the seasonal chart with one number input per month (0.1–5.0, empty = learned), validation and a "clear all" button.
- **Groups management** — full CRUD in the groups section: "New group" header button, per-card edit/delete icons, unified group dialog with a multi-checkbox task selector grouped by object.

### Changed
- `ARCHITECTURE.md` / Frontend Coverage: 9 previously "Planned" endpoints are now marked "Wired"; only `task/list` and `templates` remain as documented external-API-only surfaces.

### Tests
- 38-check E2E suite (`frontend-src/e2e-new-features.mjs`) — WS roundtrips for all 5 features plus bundled-string presence checks in all 9 languages.

## [1.0.34] - 2026-04-20

### Fixed
- **Task without `last_performed` no longer "due today" forever (#30)** — `next_due` now anchors on a new `created_at` field set when the task is created. Previously, a task without history would compute `next_due = today` on every refresh, never transitioning to OVERDUE and never firing notifications.
- **Compound trigger repair flow handles sub-entities (Phase 2)** — replace/remove inside compound conditions (top-level or nested `trigger_config`); remove demotes compound to flat trigger when only 1 condition survives.
- **Timezone consistency across the codebase** — found and fixed 8 sites where `datetime.now()` (system TZ) or naive `datetime.fromisoformat` were used instead of `dt_util.now()` / TZ-aware reads. Affected adaptive scheduling (saisonal month attribution), budget calculation (year/month boundary), threshold trigger restore after restart, sensor predictor environmental analysis, history reads, and the WS create-task initial history entry. Without these fixes a HA instance whose timezone differs from the host system could see off-by-one days, wrong seasonal factors, or `TypeError` when mixing naive/aware history entries.

### Changed
- **Reset prompt strings clarified (#31)** — old "Reset this task? / New date" was ambiguous (next due date vs. last performed date). Now reads "Mark task as performed? / Last performed date (optional, defaults to today)" in all 9 supported languages.
- All time/date code now uses `homeassistant.util.dt` consistently (HA convention).

### Added
- ConfigEntry schema migration: minor_version 1 → 2 backfills `created_at` for existing tasks (prefers earliest history timestamp, falls back to today).
- 27 new timezone edge-case tests (`tests/test_timezone_edge_cases.py`) covering: year/month/leap-day/DST boundaries, anchor priority (`last_performed > created_at > today`), defensive handling (invalid strings, zero/negative interval, future `last_performed`), TZ-aware writes for all history paths, naive/aware history mix, and the budget recalculation near year boundary in non-UTC TZs.
- 8 unit tests for `created_at`/migration (3 for `next_due`, 5 for migration paths).
- 5 repair tests: replace in compound (single, multi, nested), remove demote to flat, remove keeps multi-entity condition.
- E2E suite (`frontend-src/e2e-issues-30-31.mjs`) — 28 checks covering both reported issues plus full lifecycle (create → complete/skip/reset/update → next_due/history/TZ-aware timestamps).

## [1.0.33] - 2026-04-19

### Fixed
- **Compound triggers: missing entities now create repair issues** — `normalize_entity_ids()` was flat-only, so deleted sensors referenced by compound trigger conditions were silently ignored. Now recursively collects entity IDs from all conditions (with dedup, preserving order)
- Removed duplicate compound-unpacking workaround in `_build_task_summary`

### Tests
- 6 new tests for `normalize_entity_ids` compound cases (collect, dedup, nested trigger_config, multi-entity, empty, missing conditions)
- 2 new coordinator tests for compound missing-entity repair-issue creation

## [1.0.32] - 2026-04-19

### Fixed
- **Task update failing when editing warning days or other fields (#29)** — `last_performed` field was rejected by backend update schema; now accepted so users can also manually correct the date
- **ZeroDivisionError with `interval_days <= 0`** — `next_due` property now returns `None` instead of crashing
- **Trigger stays active when entity becomes unavailable** — trigger now deactivates and fires deactivation event when monitored entity goes unavailable/unknown
- **`warning_days` exceeding `interval_days` caused permanent DUE_SOON status** — status computation now caps warning period to interval length

### Security
- **`last_performed` date format validated** — rejects malformed date strings on both create and update (must be YYYY-MM-DD)
- **JSON/CSV import data sanitized** — type and range checks for `interval_days`, `last_performed`, `warning_days`
- **`trigger_config` key whitelist** — unknown keys stripped to prevent data pollution

### Changed
- **CI: added ruff linting** with tuned config (vendored `qrcodegen.py` excluded)
- **CI: Python 3.13 + 3.14 test matrix** with 90% coverage minimum enforced
- **CI: GitHub Actions bumped to v6** (checkout, setup-python, setup-node) — fixes Node.js 20 deprecation
- **CI: Dependabot** enabled for GitHub Actions and npm dependencies
- Removed 22 unused imports across 14 source files

### Dependencies
- esbuild 0.25 → 0.28
- TypeScript 5.9 → 6.0

## [1.0.29] - 2026-04-18

### Added
- **Russian (ru) translation** — contributed by @vmakeev (#19)
- **Ukrainian (uk) translation** — contributed by @rodion981 (#23)
- Portuguese (pt) added to all hardcoded Python translation dicts (calendar, notifications, templates)
- Integration now supports **9 languages**: en, de, es, fr, it, nl, pt, ru, uk

## [1.0.28] - 2026-04-18

### Fixed
- **Date off by one day for US users (#21)** — date-only strings parsed as UTC caused timezone offset; fixed by parsing as local time
- **"Last performed" field missing in panel task dialog (#20)** — date picker now available in create/edit dialog

## [1.0.27] - 2026-04-17

### Added
- **Mobile hamburger menu button (#18)** — standard HA `ha-menu-button` in panel header on narrow screens for sidebar access

## [1.0.26] - 2026-04-17

### Fixed
- **User dropdown not showing assigned user (#16)** — Lit render timing fix with `?selected` attribute on all `<select>` dropdowns (entity logic, attribute, trigger type, interval anchor, NFC tag, responsible user)
- **Object detail task sorting (#17)** — tasks now sorted by status + due date, matching overview behavior

## [1.0.25] - 2026-04-17

### Added
- **Task sorting (#15)** — dropdown with 4 sort modes (due date, object name, type, task name); persisted to localStorage
- **All Objects view (#13)** — clickable KPI card opens grid of all objects including those without tasks; improved empty state with "Add first task" button

## [1.0.24] - 2026-04-17

### Fixed
- **Task creation from panel UI (#14)** — `enabled` field added to `ws_create_task` schema
- **Task reset with date (#12)** — frontend field name `reset_date` → `date` to match backend schema
- **Type dropdown resets to "cleaning" (#11)** — `?selected` attribute on `<option>` elements for Lit render timing

### Added
- 3 bug reproduction tests (1,430 → 1,433 tests)

## [1.0.23] - 2026-04-15

### Added
- **Serial number field (#10)** — optional `serial_number` on MaintenanceObject; displayed in panel, HA Device Registry, JSON/CSV export-import; redacted in diagnostics as PII
- 1 new diagnostics test (1,429 → 1,430 tests)

## [1.0.22] - 2026-03-16

### Added
- **Clickable entity IDs** in trigger views — entity IDs in threshold, counter, runtime, state-change triggers, compound conditions, and environmental correlations open HA's "More Info" dialog on click

## [1.0.21] - 2026-03-16

### Fixed
- **Threshold trigger `for_minutes` now survives HA restarts** — `exceeded_since` timestamp persisted to Store; on reload the timer either fires immediately (elapsed ≥ duration) or resumes with remaining time
- `hass.is_running` guards on all trigger persist/reset calls prevent writes during shutdown

### Added
- 8 new tests (1,421 → 1,429 tests) — threshold persistence unit tests + E2E restart-recovery integration tests
- mypy CI: fixed namespace-package resolution for Python 3.14

## [1.0.20] - 2026-03-16

### Fixed
- Notification action buttons (Complete, Skip, Snooze) now dismiss the notification after successful execution
- Notification action handler hardened with try/except — coordinator errors are logged instead of silently swallowed
- Notification rate-limit state (`clear_task_state`) now reset after completing/skipping a task via notification
- Deep-link URL (`url`/`clickAction`) added to all task notifications for Companion App navigation

### Added
- `async_dismiss_task_notification()` method on NotificationManager — sends `clear_notification` to Companion App
- 5 new tests (1,416 → 1,421 tests)

## [1.0.19] - 2026-03-14

### Fixed
- Dialog title and buttons rendered in content area for HA 2026.3+ compatibility (`ha-dialog` breaking change)
- Correct max history entries 50 → 500 in README

### Added
- Community section with forum link in README

## [1.0.18] - 2026-03-14

### Changed
- Refactor: replace `__wrapped__` calls with `call_ws_handler` helper in tests
- Fix: await async `_evaluate_trigger_fallback` calls in tests

## [1.0.17] - 2026-03-13

### Added
- Portuguese (pt) language support — backend translations and frontend UI (7 languages total)
- HACS one-click install button in README

## [1.0.16] - 2026-03-12

### Added
- Input validation with length limits across all WS endpoints and config flow
- WebSocket hardening: schema validation, error handling, permission checks
- Translation sync: all 6 language files aligned with English source

## [1.0.15] - 2026-03-11

### Fixed
- NaN guard for numeric inputs in frontend trigger dialogs
- Slug sanitizer for object names with special characters
- O(1) next_due computation (was O(n) history scan)
- Import logging for better error diagnostics

## [1.0.14] - 2026-03-09

### Fixed
- **HIGH**: Repair flow wrote corrupt empty-dict task data when user fixed a stale issue for an already-deleted task — now aborts gracefully
- **MEDIUM**: Budget calculation crashed with `TypeError` on string cost values (e.g. from JSON import `"cost": "50.00"`) — now casts via `float()` with fallback
- **LOW**: Deleting a task left orphaned repair issues in the issue registry — now cleans up all `missing_trigger_*` issues for the deleted task

### Added
- 5 new tests (1,364 → 1,369 tests)

## [1.0.13] - 2026-03-09

### Fixed
- **HIGH**: `async_unload_entry` cleanup race — `async_entries(DOMAIN)` still included the unloading entry, so domain data was never cleaned up on last-entry unload
- **MEDIUM**: Format-string injection in notifications — task/object names containing `{curly_braces}` caused `KeyError` crashes in `_notif_t`
- **MEDIUM**: `total_cost` crashed coordinator on non-numeric cost strings (e.g. `"invalid"`) — now silently skips unparseable values
- **LOW**: `ws_delete_task` used substring match (`task_id in unique_id`) instead of exact suffix match, potentially deleting wrong entity registry entries
- **LOW**: Threshold trigger with `for_minutes > 0` could never deactivate via fallback polling when value returned to normal range
- Dead variable `today` removed from `next_due` property

### Added
- 2 new lifecycle integration tests (1,362 → 1,364 tests)

## [1.0.12] - 2026-03-09

### Fixed
- **CRITICAL**: Planned-anchor tasks (`interval_anchor="planned"`) could never become overdue — the auto-advance logic silently moved the due date into the future, defeating the core purpose of a maintenance tracker
- Repeat notifications broken: the coordinator's `new_status != old_status` filter prevented the NotificationManager from ever re-sending reminders for tasks that remained overdue/due-soon (e.g., every 12h for overdue)
- Counter prediction produced nonsensical results with negative slope (counter decreasing) instead of returning no prediction
- Task-ID substring matching: `_get_task_id_for_entity` could match a shorter task ID as a substring of a longer unique_id, causing wrong task resolution
- Multi-entity trigger validation only checked the first entity — invalid entities in positions 2+ were silently accepted
- Frontend `parseFloat`/`parseInt` NaN values sent to backend when trigger config fields contained non-numeric text

### Added
- `NotificationManager.seed_startup_state()` — properly seeds notification timestamps on first coordinator refresh to prevent burst while preserving repeat interval functionality
- 10 new tests (1,352 → 1,362 tests)

## [1.0.11] - 2026-03-08

### Added
- JSON import via WebSocket API (`maintenance_supporter/json/import`) — re-import exported JSON backups with full task data (trigger configs, adaptive settings, checklists, history)
- Auto-detect format in Settings panel import: paste JSON or CSV and the frontend calls the correct endpoint
- 9 new JSON import tests (1343 → 1352 tests)

### Fixed
- Import count always showing 0 in Settings panel: frontend read `result.created.length` on a number instead of using it directly

## [1.0.10] - 2026-03-08

### Fixed
- NFC tag empty string bypass: empty strings now normalised to `null`, preventing duplicate empty tags from bypassing uniqueness validation
- CSV import silent failures: failed object imports now reported in response with per-object error details (`errors` array)
- Budget cost type validation: non-numeric `cost` values in history entries no longer crash the budget endpoint
- Percentile calculation: replaced truncation with proper linear interpolation in entity analyzer
- Silent exception swallowing in NFC tag listing: added logging for tag registry errors
- TypeScript type gap: added `interval_anchor` to `TaskRow` interface and removed unnecessary `as any` cast

### Added
- 100 new tests across 12 new test files (coverage 94% → 96%, 1243 → 1343 tests)

## [1.0.9] - 2026-03-08

### Changed
- Removed CSV Export / CSV Import buttons from sidebar panel (import/export remains available via WebSocket API)

### Fixed
- Remove hardcoded tokens from tracked files
- Add missing return type annotations for mypy strict mode
- Prevent notification burst on HA restart
- Make calendar entity visible by default in HA calendar panel

### Added
- `seed_recorder.py`: 13 months of hourly recorder data for sparkline charts
- Auto-update of `configuration.yaml` initial values from seed data
- 51 new integration tests (entity removal, concurrent operations, error recovery, restart resilience, calendar)

## [1.0.6] - 2026-03-06

### Fixed
- Orphaned group references when deleting objects or tasks (all three deletion paths)
- State change trigger false positives on unavailable → same-state recovery
- Counter trigger baseline not persisted when initialized from state change event
- Task dialog not clearing trigger_config / interval_days when switching schedule type

### Added
- 10 new tests covering all 4 fixes (group cleanup, trigger edge cases)
- Coverage reporting in CI pipeline (`pytest-cov`)

## [1.0.5] - 2026-03-05

### Fixed
- Sensor stale attributes after reset; compound `trigger_value` reporting
- Timezone safety for date comparisons across all modules
- Trigger state loss on HA restart; compound merge logic
- Runtime drift when entity becomes unavailable mid-accumulation
- UI interval anchor selection not persisting

## [1.0.4] - 2026-03-04

### Added
- NFC "unlinked" badge in task header for tasks without NFC tags

### Fixed
- Empty meta card guard; unused import cleanup

## [1.0.3] - 2026-03-03

### Added
- Task meta display (manufacturer, model, area) in detail view
- NFC tag dropdown selector in task dialog
- `tags/list` WebSocket endpoint

### Fixed
- Compound proxy evaluation; state_change fallback path
- Adaptive validation edge cases; sparkline rendering
- Timezone bugs in date computations; data consistency gaps

## [1.0.2] - 2026-03-02

### Added
- Binary sensor platform (`device_class: problem`) — ON when overdue or triggered
- Interval anchoring (completion-based vs. planned-date)
- Entity attribute introspection for trigger setup

## [1.0.1] - 2026-03-01

### Fixed
- Trigger persistence on HA restart; prediction cap overflow
- Progress bar and QR code UX improvements

## [1.0.0] - 2026-02-28

### Added
- QR codes with embedded icons for mobile quick-actions
- NFC tag management in panel UI
- Browser back-button navigation within panel views
- Responsive mobile layout
- Merged Overview and Analysis tabs

### Fixed
- XSS in QR print view; deep-link hardening
- 12 backend + frontend bugs from comprehensive audit
- Security hardening across all input paths

## [0.3.17] - 2026-02-20

### Fixed
- French translation: month abbreviation "Aoû" → "Août"

## [0.3.16] - 2026-02-19

### Fixed
- Trigger cooldown after completion not resetting properly
- Confirm dialog UX improvements
- Batch statistics computation edge cases

## [0.3.15] - 2026-02-18

### Fixed
- Backend state-loss and race conditions
- Frontend lifecycle bugs in LitElement components

## [0.3.14] - 2026-02-17

### Fixed
- 12 frontend panel bug fixes (dialogs, navigation, rendering)
- Data consistency fixes; sensor predictor numerical stability

## [0.3.13] - 2026-02-16

### Added
- Global settings update and test notification via WebSocket

## [0.3.12] - 2026-02-15

### Fixed
- Trigger summary key; calendar locale formatting
- Diagnostics multi-entity display; store legacy merge

## [0.3.11] - 2026-02-14

### Added
- Custom task icons (any `mdi:*` icon via HA icon picker)
- NFC tag linking for task completion

### Fixed
- Notification delivery bug

## [0.3.10] - 2026-02-13

### Improved
- Budget + calendar caching for performance
- Robust notification parsing; instance-scoped registration

### Added
- Compound + repairs legacy fallback tests (16 tests)
- Legacy coordinator fallback path tests (7 tests)

## [0.3.9] - 2026-02-12

### Fixed
- mypy --strict errors in storage, sensor, __init__

## [0.3.8] - 2026-02-11

### Added
- Store and migration test suites (41 tests)
- Store migration logic; improved sensor attributes; async export

## [0.3.7] - 2026-02-10

### Added
- Quality Scale Gold compliance documentation

## [0.3.6] - 2026-02-09

### Added
- Comprehensive test suite — 95% coverage
- mypy --strict compliance

## [0.3.5] - 2026-02-08

### Added
- Go-back navigation for all config flow and options flow forms

## [0.3.4] - 2026-02-07

### Added
- Entity pre-population in trigger setup
- Compound trigger step translations

## [0.3.3] - 2026-02-06

### Added
- Back navigation in config flow
- Compound trigger detail view
- Options flow descriptions

## [0.3.2] - 2026-02-05

### Improved
- Config flow UX improvements

### Fixed
- Missing exceptions translations across all languages

## [0.3.0] - 2026-02-03

### Added
- Multi-entity triggers for all trigger types (any/all entity logic)
- Compound triggers with AND/OR logic
- Selective entity removal from multi-entity triggers

## [0.2.4] - 2026-02-01

### Added
- Configurable ON states for runtime trigger

## [0.2.1] - 2026-01-29

### Added
- Dutch, French, Italian, Spanish translations (backend + frontend)
- Notify service validation in config flow + test notification button

### Fixed
- Notification shows "?" instead of days when value is 0

## [0.2.0] - 2026-01-27

### Added
- Runtime trigger type for tracking accumulated operating hours
- Improved analysis tab empty state messages

### Fixed
- Manifest validation errors for HACS/hassfest compliance

## [0.1.0] - 2026-01-20

### Added
- Initial release
- Time-based and sensor-based maintenance scheduling
- Threshold, counter, and state change trigger types
- Adaptive scheduling with EWA, Weibull analysis, seasonal awareness
- Notification system with rate limiting and quiet hours
- Budget tracking
- Sidebar panel + Lovelace card
- Calendar integration
- Export/import (JSON, YAML, CSV)
- 6 task types, 20+ object templates
- English and German translations
