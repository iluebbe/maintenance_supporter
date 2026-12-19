# Contributing to Maintenance Supporter

Thanks for considering a contribution! This document covers the dev setup, conventions, and how to get a PR landed.

## Quick start

```bash
git clone https://github.com/iluebbe/maintenance_supporter
cd maintenance_supporter
```

## Development environment (Docker)

The repo ships with a Docker Compose setup that boots a real Home Assistant with the integration mounted, plus a Playwright server for E2E smoke tests.

```bash
cd docker
docker compose up -d              # ha-maint container on port 8125
docker compose --profile testing up -d   # adds playwright-server (3000) + ha-maint-fresh (8126)
```

HA at <http://localhost:8125>. Token in `docker/.env` as `HA_TOKEN=…`.

The `custom_components/maintenance_supporter/` directory is volume-mounted, so Python edits hit immediately on HA restart. Frontend bundle changes require a rebuild (see below).

## Building the panel + card

```bash
cd custom_components/maintenance_supporter/frontend-src
npm install                       # first time
npm run build                     # builds panel, card, calendar-card + strategy-shim bundles
```

The built bundles live at `custom_components/maintenance_supporter/frontend/`. All are committed (HACS distributes the integration as-is, no build step on user machines).

After a frontend rebuild, hard-refresh the browser (Ctrl+Shift+F5) to bypass HA's cache.

## Tests

Three layers, run independently or together:

### 1. Backend (pytest)

```bash
docker exec ha-maint sh -c 'cd /config && python -m pytest tests/'
```

~2,960 unit + integration tests. Includes 45 WebSocket roundtrip tests in `tests/test_ws_roundtrip.py` that exercise the WS contract end-to-end.

**Parallel runs:** `pytest-xdist` parallelizes the suite ~3× —
`python -m pytest tests/ -n auto --dist loadfile`. CI runs the same way; the
`--dist loadfile` mode is what keeps it deterministic (the documents feature's
blob dir lives under pht-cc's shared `testing_config`, so document-writing
tests must stay together on one worker rather than being split across them).

### 2. Component (Lit, web-test-runner)

```bash
cd custom_components/maintenance_supporter/frontend-src
npm test               # one-shot
npm run test:watch     # dev iteration
```

~500 component tests across ~80 files, runs in seconds. Mounts individual Lit components in real Chromium with mocked `hass`. See `__tests__/` for examples.

### 3. End-to-end smoke (Playwright + WS)

```bash
# Requires playwright-server profile up (see Docker section above)
cd e2e
./run-local.sh                     # the CI lifecycle + onboarding specs
```

`e2e/specs/*.spec.ts` drive the real panel in a real browser — including
through HA's shadow DOM — and the `e2e-lifecycle` job runs them in CI.
Alongside them `e2e/` holds a family of scripted checks against the dev
instance: `live-overflow-sweep.mjs` (layout overflow per language and
viewport), `live-lang-check.mjs` (panel renders in a given language rather
than falling back to English), the `shots-*.mjs` screenshot tooling and
`gifs-demo.mjs`. Several accept `MS_LANGS="pt-BR,hu,ko,tr"` to pick the
languages to exercise. `e2e/migration/run.mjs` moves a seeded Home Assistant
to a fresh one through the real export/import paths and compares every
stored value (CI job `migration-roundtrip`; its in-process twin is
`tests/test_migration_roundtrip.py`), and `e2e/timelapse/run.mjs` lives a
year of a household under libfaketime through the public API (weekly
`Timelapse` workflow). See `e2e/README.md`.

## Code quality

```bash
./scripts/preflight.sh    # replicates the CI gates in one command
```

Or individually, mirroring what CI runs:

```bash
docker exec ha-maint sh -c 'cd /config && ruff check custom_components/maintenance_supporter/ tests/'
docker exec ha-maint sh -c 'cd /config && ruff format --check custom_components/maintenance_supporter/ tests/'
docker exec ha-maint sh -c 'cd /config && mypy --config-file mypy.ini custom_components/maintenance_supporter'
cd custom_components/maintenance_supporter/frontend-src && npm run typecheck   # sources + tests, blocking, baseline 0
```

`mypy.ini` runs the strict profile Home Assistant core uses for its own strict
integrations (`warn_unreachable`, `truthy-iterable`, `ignore-without-code`,
`deprecated`) against both the minimum supported core and the newest one.

All must be clean before commit. CI pins `ruff==0.17.3` — a newer ruff can
flag different rules, so match the pin when in doubt.

### The architecture doc keeps itself current

The file tree in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#file-structure) — line
and file counts, each WebSocket module's command list, the intent lists, the list of
modules itself — is written by `scripts/sync_architecture_doc.py`. A pre-commit hook
runs it on every commit; enable it once per clone (`scripts/init-dev.sh` does it too):

```bash
git config core.hooksPath .githooks
```

A new module appears with its own docstring as the description — worth a glance
before you push. Without the hook, run `py -X utf8 scripts/sync_architecture_doc.py`
yourself: CI fails when the tree misses a module or its figures drifted.

## Translations

Panel strings live in `custom_components/maintenance_supporter/frontend-src/locales/<lang>.json` (25 languages; runtime-loaded, only `en.json` is bundled). Config-flow strings live in `custom_components/maintenance_supporter/translations/<lang>.json`. The texts of the notifications and of the calendar events live in `custom_components/maintenance_supporter/data/notification_strings/<lang>.json` and `data/calendar_strings/<lang>.json` (lowercase codes: `pt-br`, `zh`, `zh-hant`); `tests/test_i18n.py` holds them to the same keys, placeholders and languages.

When adding a key:

1. Add it to **all 25 languages** — this is enforced, not aspirational. CI
   checks both key parity *and* that the value was actually translated
   (an English string copied into every file fails the gate).
2. Use the helper rather than editing every file by hand; it refuses to run
   unless every language has a value:
   ```bash
   py -X utf8 scripts/add_locale_key.py my_new_key values.json   # {"en": "…", "de": "…", …}
   ```
3. Run the parity + value tests:
   ```bash
   docker exec ha-maint sh -c 'cd /config && python -m pytest tests/test_i18n.py'
   ```
4. A correction to an existing translation needs no more than the file itself; the [Translation correction issue template](.github/ISSUE_TEMPLATE/translation.yml) lists where the files live.

### Adding a language

A language is more than its JSON files: tables in the code, the answers of the voice assistant, the template catalog, the region names and a few choices (does it write a decimal comma?) have an entry per language too. Nobody has to know that list. Start with one line and let the tests name the rest:

1. Add the code to `_EXPECTED_LANGUAGES` in `tests/test_i18n.py`, in Home Assistant's spelling (`pt-BR`, `zh-Hans`). It is the one list of languages; every other place is held to it.
2. Run the language tests. Every failure names a place that has no entry for the language yet:
   ```bash
   docker exec ha-maint sh -c 'cd /config && python -m pytest tests/test_i18n.py tests/test_language_coverage.py tests/test_template_i18n.py tests/test_release_zip.py tests/test_docs_counts_in_sync.py'
   ```
   - the files: the four folders above and `assist_sentences/responses/<lang>.json`
   - the tables in the code: the logbook, the settings and test notification texts, the sidebar title, the names of the buy reminders, the template categories and the template catalog (`templates_i18n.py`), the region names (`data/regions/names_i18n.json`)
   - the frontend: `SUPPORTED_LANGS` in `helpers/locale-core.ts`, the language's own name in `helpers/notification-languages.ts` and `const.py`, its date format in `langToLocale` (`styles.ts`)
   - the choices, kept in `DECIDED` in `tests/test_language_coverage.py`: each list there (a decimal comma, a blank before `%`, filler words of its own for voice, …) needs the new language on one side
   - the documents that count or list the languages
3. Rebuild the frontend (`npm run build`): the panel reads `frontend/locales/<lang>.json`, which the build copies there.

`tests/test_language_coverage.py` searches the sources for every list and table of languages by itself, so a table added later is covered without being registered anywhere.

A pull request with only the translated JSON files is welcome too. Say so in its description; the rest can be added on top of it. CI does not run on a first pull request until a maintainer has approved it, so a missing check there is not a passed one.

## Commit messages

Keep them short. Conventional-Commit-ish prefixes are nice but not required. The CHANGELOG is hand-written, not generated, so it's the message body that matters more than the prefix.

Examples that work well:
- `release: v1.2.2 — Component test suite expanded`
- `fix: bump to v1.0.53 (v1.0.52 tag already in use)`
- `chore: remove tracked frontend-src/screenshots/ dev debris`
- `docs: recapture 14 README screenshots`

## Pull requests

The PR template walks through the basic checks. The TL;DR:

1. Tests pass (all three layers if relevant)
2. Translations stay in sync if you touched i18n
3. CHANGELOG entry under a `## [Unreleased]` block (or, if you're confident on versioning, the actual release section)

We squash-merge by default; one commit lands per PR.

## Releases

Maintainer-only. Sequence:

1. Bump `manifest.json` version
2. Move CHANGELOG `[Unreleased]` block to the new version heading
3. `git commit + push`
4. `gh release create v<version> --notes "..."` — HACS picks up new versions from GitHub Releases, not commits/tags alone.
5. The **Release ZIP** workflow then attaches `maintenance_supporter.zip` automatically (built by `scripts/build_release_zip.py`: the integration folder without `frontend-src/`; `tests/test_release_zip.py` builds the same ZIP on every CI run). This asset is mandatory: `hacs.json` declares `zip_release`, so HACS installs *only* from the asset — verify the workflow ran green before announcing a release. If it failed, attach manually: `git archive v<version>:custom_components/maintenance_supporter --format=zip -o maintenance_supporter.zip && gh release upload v<version> maintenance_supporter.zip`.

## Reporting issues

Use the [issue templates](.github/ISSUE_TEMPLATE/). For "how do I…" questions, prefer [Discussions](https://github.com/iluebbe/maintenance_supporter/discussions) over Issues.

## Security

See [SECURITY.md](SECURITY.md) for vulnerability disclosure.

## License

MIT — see [LICENSE](LICENSE). By contributing you agree your contribution is under the same license.
