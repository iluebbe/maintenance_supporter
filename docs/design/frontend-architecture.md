# Frontend: how the panel is put together

The frontend is Lit and TypeScript under
`custom_components/maintenance_supporter/frontend-src/`, bundled by esbuild
into `frontend/`. This page says how the three large elements are divided,
what a render function may do, and when the panel redraws. The tests named
here hold the rules.

## One element, many modules

The panel, the task dialog and the settings page are one custom element
each. Each was one file of several thousand lines; each is now a shell with
a directory of modules beside it:

| Element | Shell | Modules |
|---|---|---|
| The panel | `maintenance-panel.ts` | `panel/` |
| The task dialog | `components/task-dialog.ts` | `task-dialog/` |
| The settings page | `components/settings-view.ts` | `settings/` |

**The split made no new custom elements.** A custom element is a boundary
with a price: its own shadow root, its own styles, properties to pass down
and events to pass up, and in Home Assistant a registry where the first
definition wins across bundles. The modules are plain functions and
controllers instead.

- **A render module** exports functions `(host, …) => TemplateResult`. The
  host type is a `Pick<>` of the element, so a module names exactly what it
  reads and calls, and the element's members it uses are not `private`.
- **A controller** (a Lit `ReactiveController`) owns a piece of state with a
  lifecycle: the command palette, multi-select, the virtual list's window,
  the sticky detail pane, deep links. Its state is declared with
  `helpers/controller-state.ts` (`reactiveState`), which behaves like
  `@state()` and names the change when it asks the host to update; the
  redraw gate below needs that name.
- **The shell keeps** the properties, the lifecycle, data loading and the
  subscription, navigation, and the one choke point every action goes
  through.

Where the lazy chunks are imported (`import("./components/…")`) stays in
the shell: the path is relative to the file, and esbuild splits on it.

## Render has no effect

A render function reads and returns a template. It does not send a
WebSocket message, write a reactive property or change what it was given.
What a section needs is asked for when it is about to be drawn
(`willUpdate`), and a booking replaces an object instead of editing it in
place.

The reason is practical. Lit calls render whenever it likes; a request sent
from render is sent again on a redraw that has nothing to do with it, and an
object edited in place has changed without Lit seeing a change.

Held by `phase4-settings-render-pure.test.ts`,
`phase4-task-dialog-render-pure.test.ts` (render on a prepared element sends
nothing; the reads still happen once, where they did) and
`phase4-parts-immutable.test.ts`.

Known leftovers, listed so nobody takes them for the pattern: the overview
resets its tab during render when a non-admin sits on the settings tab, the
area pages ask for their lazy chunk on first render, and the task table
writes the virtual list's bookkeeping (not reactive state) as it draws.

## When the panel redraws

Home Assistant hands every panel and card a new `hass` object on each state
change anywhere in the home, sharing every other field with the one before.
In a busy home that is many a second, and a panel that redraws for each
spends its time diffing templates that did not change.

`helpers/hass-changes.ts` has the rule:

- An update whose **only** change is a `hass` with new `states` is held back
  until one second after the last draw, then drawn once with the newest
  `hass`.
- Any other change draws at once: another field of `hass` (the language,
  the user, the theme), a property, a named change from a controller.
- A surface that can say what it draws from the states (`reads`, the
  settings page) has no timer: such a change is held for as long as `reads`
  gives what it gave at the last draw, and draws at once when it gives
  something else.
- A held change is not lost: the next update that draws takes it along as
  the changed `hass`.

Held by `phase4-settings-redraw-gate.test.ts` and the panel performance
tests.

## State across bundles

The panel, the cards and the dashboard strategy are separate bundles, and a
browser window can hold two versions of one after an update. Module scope
exists once per bundle, and a custom element name is taken by whoever
defines it first. State that all of them must share lives on
`window.__ms…`, keyed by the bundle version where two versions must not see
each other's.

## Gates

`tsc --noEmit` and `tsc -p tsconfig.test.json` (the tests reach into
members, which is where a dropped member shows), the esbuild build, and the
test suite in a real browser (`npm test`). All four, in that order; a green
type check says nothing about the bundle.
