# End-to-end tests

User-story E2E tests that drive a **real Home Assistant** with the integration
installed, in a **real browser**, via [`@playwright/test`]. They catch the class
of bug unit tests can't — frontend ↔ HA contract and rendering/interaction
regressions (e.g. issue #69).

## User stories covered

| Spec | Story | CI |
|------|-------|----|
| `specs/lifecycle.spec.ts` | **The full life of an object**, driven through the **Maintenance panel** (`/maintenance-supporter`): create it via the dialog → a seeded overdue task surfaces → completing it records history and resets the cycle → archiving hides it → deleting removes it. | ✅ `e2e-lifecycle` job |
| `specs/dialogs.spec.ts` | **The central dialogs by real clicks and keystrokes**, on a desktop (1400 px) and on a phone (390 px): the create button's menu and the object dialog; a new task from the start screen through the rule rows to Save; completing from a task's row, Home Assistant's toast and its Undo. What a click did is read back over the API; a dialog that leaves the window or a page that scrolls sideways fails. | 🟡 `e2e-lifecycle` job, not blocking yet |
| `specs/onboarding.spec.ts` | A new user opens the auto-dashboard with **zero objects** (#69): empty-state renders, **"Add object" opens the dialog**, the page **does not self-heal-bounce**, "Open Maintenance panel" navigates. | ⚠️ local-only (see below) |

## Why the lifecycle drives the panel

The **panel** is a registered custom panel — no lovelace **strategy**
`whenDefined` / scoped-registry race — so its navigation and rendering are
deterministic. (The dashboard *strategy* loses that race on cold loads — the
condition the shim's self-heal recovers in production — which makes tight-window
navigation assertions non-deterministic in automation; that's why the
onboarding spec, which must use the strategy empty-state, stays local-only. The
#69 *handler* bug is already gated reliably by the unit tripwire,
`__tests__/ll-custom-payload.test.ts`, run by `npm test` in CI.)

The panel is **off by default** (`panel_enabled`); `global-setup` flips it on
via the `global/update` WS so the lifecycle spec can reach it.

## How it works

- `global-setup.ts` onboards the fresh HA (or logs in), ensures the integration
  is set up, **enables the panel**, creates a shared strategy dashboard, and
  saves an authenticated `storageState` every spec reuses.
- `helpers.ts` provides `ws()` (seed/inspect over the live `hass` connection),
  `gotoPanel()` (reliable panel nav), and `seedObject`/`seedTask` (which wait
  until the object/task is actually queryable, so the panel's first fetch
  doesn't miss it).
- The lifecycle spec loads the panel **once per test** and seeds/mutates over
  WebSocket, asserting the panel renders/re-renders **live**.

## Running

**Locally** — two ways:

```bash
./e2e/run-local.sh                          # docker playwright-server (full Chromium)
# or, mirroring CI (fresh local Chromium against a host-mapped HA):
E2E_HA_URL=http://localhost:8129 npx playwright test specs/lifecycle.spec.ts
```

Validated green in Docker across repeated runs (retries=0, ~20s/run) before
wiring to CI.

**In CI** — the `e2e-lifecycle` job boots HA via `docker run`, installs Chromium
(`npx playwright install --with-deps chromium`), and runs the lifecycle spec
with `retries: 2`. It is a **hard gate** since its record on CI Linux (60 master
runs without a failed step, 2026-10), next to the unit suite (`npm test`), and
uploads traces on failure. The migration round trip below gates the same way.

The config has three projects. `chromium` is the gate above (Desktop Chrome's
1280 x 720, every spec but the dialogs). `desktop-1400` and `phone-390` run
the lifecycle and the dialogs at those widths; CI runs them in a second step
(`--project=desktop-1400 --project=phone-390`), which gates the job like the
first (green in Docker in five rounds without retries, 2026-12). Name a project
when you run a spec by hand, or all three run.

## Environment knobs

| Var | Meaning | Default |
|-----|---------|---------|
| `E2E_HA_URL` | URL the **browser** uses (and storageState origin) | `http://localhost:8123` |
| `E2E_HA_REST_URL` | URL the **setup process** uses for onboarding REST | = `E2E_HA_URL` |
| `E2E_PW_WS` | `ws://` endpoint of a playwright server; connect instead of launching | _(launch)_ |
| `HA_PORT` | host port `run-local.sh` maps its throwaway HA to | `8129` |
| `HA_TOKEN` | long-lived token for the scripted checks below (also in `docker/.env`) | _(required)_ |
| `MS_LANGS` | comma-separated languages for the language-aware checks | see below |

## Moving to another Home Assistant (`migration/`)

`node e2e/migration/run.mjs` starts two Home Assistant containers, seeds the
first through the public API (`migration/seed.json`, document uploads, a
completion with a photo), exports the objects, the settings and the
documents ZIP, imports them into the second one — the people re-created
under new user ids — stops both so Home Assistant flushes its stores, and
compares every stored value with ids translated to names. What deliberately
stays behind is listed in `tests/fixtures/migration_expectations.json`,
shared with the in-process twin `tests/test_migration_roundtrip.py`. The
`migration-roundtrip` CI job runs it in both import orders.

| Var | Meaning | Default |
|-----|---------|---------|
| `MIGRATION_IMAGE` | Home Assistant image for both containers | `ghcr.io/home-assistant/home-assistant:2026.10.4` |
| `ORDER` | `objects-first` imports the objects before the settings | settings first |
| `SOURCE_CONTAINER`, `SOURCE_URL`, `SOURCE_USER`, `SOURCE_PASS` | move an existing instance (e.g. the demo) instead of a seeded one; it is stopped briefly for the flush | _(seeded)_ |
| `KEEP=1` | leave the containers for inspection | removed |

Snapshots of both sides land in `e2e/migration/.run/`.

## A year in ten minutes (`timelapse/`)

`node e2e/timelapse/run.mjs` runs one Home Assistant under libfaketime
(`docker/Dockerfile.ha-faketime`) with its clock a year back, sets up a
household (`timelapse/seed.json`), adopts the demo robots
(`docker/demo_roborock_fixture`, wearing down with the clock via
`ROBOROCK_DEMO_WEAR=1`) and a battery fleet, then lives the year week by
week: the clock moves, sensors drift, the coordinators refresh through the
real path, and a seeded "household" completes, skips, misses, postpones,
snoozes, swaps batteries, pauses the pool for the winter and goes on
vacation. It fails when the year leaves no trace of a feature (history types,
phases, buy reminders, catalog resets, notifications, fleet swap log) and
keeps the instance (`ms-timelapse`, port 8163) for probing; `MIGRATE=1`
moves it to a fresh instance with `migration/run.mjs` afterwards. The weekly
`Timelapse` workflow does both.

| Var | Meaning | Default |
|-----|---------|---------|
| `TIMELAPSE_IMAGE` | an image with libfaketime | `docker-homeassistant-dev:latest` |
| `WEEKS` | how long the year is | `52` |
| `SEED` | the household's dice | `1` |
| `MIGRATE=1` | move the year to a fresh instance and compare | off |
| `KEEP=0` | remove the instance at the end | kept |

Faketime notes: the clock file lives inside the container (a bind-mounted
file is briefly missing while it is replaced on a Windows host, and
libfaketime aborts Home Assistant on a failed read); interval timers run on
the real monotonic clock, so each week waits out the 10 s refresh cooldown;
daily jobs (retention sweep, the 08:00 digest) do not fire on a jump.

## Scripted checks against the dev instance

Beside the two specs, `e2e/` holds ~50 single-purpose `.mjs` scripts that drive
the **running `ha-maint` dev instance** over WebSocket + Playwright. They are
run by hand (or before a release), not in CI, and share `ws-client.mjs` for
token auth. The ones worth knowing:

| Script | What it checks |
|---|---|
| `live-overflow-sweep.mjs` | Layout overflow on 4 panel surfaces × phone/tablet × the longest-label languages. `MS_LANGS` overrides the set (default `de,uk,hi,hu,en`). |
| `live-lang-check.mjs` | A language actually renders — fails on a silent English fallback — and saves a screenshot per language. `MS_LANGS` default `pt-BR,hu,ko,tr`. |
| `live-card-assignee-check.mjs` | Renders the Lovelace card in a throwaway dashboard and asserts the responsible user shows up on the row (and that `show_assignee: false` hides it). |
| `live-battery-fleet-check.mjs`, `seed-battery-fleet.mjs` | Battery-fleet aggregation against seeded Battery Notes devices. |
| `live-tag-scan-check.mjs` | Proof of presence (2.67): WS complete refused, QR quick-complete and the NFC `tag_scanned` event pass, the complete dialog shows the notice. |
| `live-md-notes-check.mjs` | Markdown notes (2.67) render through `<ha-markdown>` on task and object detail. |
| `live-shopping-sync-check.mjs` | Shopping-list sync (2.67) against a real Local To-do list: low part → row, check-off → complete + restock, foreign rows untouched. |
| `demo-history.mjs` | Five weeks of real sensor states for the screenshot demo, written under a fast fake clock in a throwaway container before `shots-demo.mjs` seeds. |
| `shots-*.mjs` | The committed documentation screenshots (`shots-demo.mjs` is the canonical one). |
| `gifs-demo.mjs` | The README/FEATURES animations (needs `ffmpeg-static`). |

Run them from the **repo root**, e.g.:

```bash
docker restart playwright-server        # it wedges after ha-maint restarts
MS_LANGS="pt-BR,hu,ko,tr" node e2e/live-lang-check.mjs
```

## Adding a spec

Drop a `specs/<story>.spec.ts` in, `gotoPanel`, seed with `seedObject` /
`seedTask`, and assert on rendered text + `getObject`. Keep each test
self-cleaning (`deleteAllObjects`) so order doesn't matter.

[`@playwright/test`]: https://playwright.dev/docs/test-intro
