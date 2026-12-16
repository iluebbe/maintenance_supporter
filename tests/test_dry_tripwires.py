"""Tripwires for the drift classes the 2026-08 DRY audit found.

Each consolidation from that audit exists because hand-copied blocks had
silently diverged (a fix or parameter landing in one copy but not its twins).
These tests pin the consolidations two ways: source scans that fail when a
forbidden pattern is re-introduced, and behavior tests for the drifts that
were actual bugs.
"""

from __future__ import annotations

import ast
import re
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import CONF_TASKS, DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.helpers.sanitize import strip_task_runtime_state

from .conftest import (
    TASK_ID_1,
    build_global_entry_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_ws_connection,
    setup_integration,
)

COMPONENT = Path(__file__).parent.parent / "custom_components" / "maintenance_supporter"
FRONTEND = COMPONENT / "frontend-src"


def _frontend_sources() -> list[Path]:
    """Our TS sources — never node_modules, never the built frontend/."""
    return [p for p in FRONTEND.rglob("*.ts") if "node_modules" not in p.parts]


# ─── Source scans ─────────────────────────────────────────────────────────


def test_ws_modules_do_not_enumerate_entries_inline() -> None:
    """WS handlers resolve entries via the shared helpers (_load_object_entry,
    _get_object_entries, _load_global_options, get_global_entry) — the audit
    found six inline re-implementations, two of them re-typed verbatim."""
    offenders = [
        p.name
        for p in (COMPONENT / "websocket").glob("*.py")
        if p.name != "__init__.py" and "async_entries(DOMAIN)" in p.read_text(encoding="utf-8")
    ]
    assert not offenders, f"inline config-entry enumeration in websocket/: {offenders} — use the shared helpers"


def test_only_the_setup_imports_the_websocket_package() -> None:
    """The WS package is the outermost layer. What it shares with the
    services, the flows, the views and the helpers (the task and object write
    paths, the settings sanitizer, object ids, the group clean-up) lives in
    helpers/, so nothing else reaches into a command module. The setup
    imports it only to register the commands."""
    offenders = []
    for path in sorted(COMPONENT.rglob("*.py")):
        rel = path.relative_to(COMPONENT)
        if rel.parts[0] == "websocket" or "node_modules" in rel.parts or "__pycache__" in rel.parts:
            continue
        # the package root, seen from this file: one dot per directory level
        root_level = len(rel.parts)
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.ImportFrom) or node.level != root_level:
                continue
            module = node.module or ""
            names = {alias.name for alias in node.names}
            if module.split(".")[0] != "websocket" and not (not module and "websocket" in names):
                continue
            if rel == Path("__init__.py") and module == "websocket" and names == {"async_register_commands"}:
                continue
            offenders.append(f"{rel.as_posix()}:{node.lineno}")
    assert not offenders, f"imports from websocket/ outside it: {offenders} — move the shared code to helpers/"


def test_lang_getters_delegate_to_langof() -> None:
    """Every component's _lang getter delegates to langOf (helpers/
    locale-core, re-exported by styles) — the 23 hand-copied getters had
    drifted into three different resolution rules."""
    for p in _frontend_sources():
        text = p.read_text(encoding="utf-8")
        idx = 0
        while True:
            idx = text.find("get _lang(): string {", idx)
            if idx == -1:
                break
            body = text[idx : idx + 200]
            assert "return langOf(this.hass);" in body, f"{p.name}: _lang getter does not delegate to langOf()"
            idx += 1
        if p.name != "locale-core.ts":  # langOf's docstring names the old variant
            assert "navigator.language" not in text, f"{p.name}: hand-rolled language resolution — use langOf()"


def test_localstorage_only_via_guarded_helper() -> None:
    """localStorage can throw (Safari private mode) — the audit found two
    unguarded writes. All access goes through lsGet/lsSet in storage-keys.ts.

    Call syntax only (comments may mention localStorage); tests stub it."""
    calls = ("localStorage.getItem(", "localStorage.setItem(", "localStorage.removeItem(", "localStorage.clear(")
    offenders = [
        p.name
        for p in _frontend_sources()
        if p.name != "storage-keys.ts"
        and "__tests__" not in p.parts
        and any(c in p.read_text(encoding="utf-8") for c in calls)
    ]
    assert not offenders, f"direct localStorage use in {offenders} — use lsGet/lsSet from helpers/storage-keys"


def test_trigger_entities_read_through_the_helper() -> None:
    """A trigger stores its entities as ``entity_ids``, the legacy single
    ``entity_id``, or both. Reading one of them directly missed the other
    shape: the detail chart, the overview sparkline and the trend arrow read
    only ``entity_id``, so an adopted problem sensor (stored with just the
    list) showed none of them (same-class audit 2026-10-04). All reads go
    through helpers/trigger-entities.ts (the twin of the backend's
    normalize_entity_ids / primary_entity_id). Object keys that BUILD a
    config (``entity_id: ids[0]``) are not reads and do not match."""
    read = re.compile(r"\b(?:trigger_config|tc|cond)\??\.entity_ids?\b")
    offenders = [
        f"{p.name}:{n}"
        for p in _frontend_sources()
        if p.name != "trigger-entities.ts" and "__tests__" not in p.parts
        for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1)
        if read.search(line)
    ]
    assert not offenders, f"direct trigger entity read in {offenders} — use helpers/trigger-entities"


def test_signed_document_urls_single_source() -> None:
    """The auth/sign_path dance lives ONLY in helpers/document-url.ts — nine
    hand-copied call sites had drifted (page-fragment handling, popup close,
    one anchor download bypassing the Companion-safe helper)."""
    offenders = [
        p.name
        for p in _frontend_sources()
        if p.name != "document-url.ts"
        and "__tests__" not in p.parts
        and 'type: "auth/sign_path"' in p.read_text(encoding="utf-8")
    ]
    assert not offenders, f"inline auth/sign_path call in {offenders} — use helpers/document-url"


def test_custom_card_registration_single_source() -> None:
    """window.customCards is only touched by registerCustomCard — of the five
    hand-rolled pushes only the calendar card deduplicated, so a double
    bundle-load duplicated the other picker entries."""
    offenders = [
        p.name
        for p in _frontend_sources()
        if p.name != "register-card.ts"
        and "__tests__" not in p.parts
        and ".customCards" in p.read_text(encoding="utf-8")
    ]
    assert not offenders, f"direct customCards access in {offenders} — use registerCustomCard"


def test_currency_fallback_single_source() -> None:
    """The currency-symbol fallback lives ONLY in styles.currencySymbolOf —
    seven call sites had forked into "€" (panel) vs "" (cards, complete
    dialog), so the cards rendered a bare "12" where the panel showed
    "12 €" (DRY audit 2026-09-12)."""
    offenders = [
        p.name
        for p in _frontend_sources()
        if p.name != "styles.ts" and "__tests__" not in p.parts and "currency_symbol ||" in p.read_text(encoding="utf-8")
    ]
    assert not offenders, f"currency fallback forked in {offenders} — use currencySymbolOf()"


def test_cost_figures_go_through_format_cost() -> None:
    """Every money figure renders via formatCost (symbol + the global
    currency_decimals) — three sites had bypassed it with formatNumber(cost,
    L, 2) and one rendered `${cost} ${currency}` raw, so they ignored the
    decimals setting and dropped/duplicated the symbol."""
    bypass = re.compile(r"formatNumber\(\s*[^,()]*(?:cost|spent)")
    offenders = [
        f"{p.name}: {m.group(0)}"
        for p in _frontend_sources()
        if p.name != "styles.ts" and "__tests__" not in p.parts
        for m in bypass.finditer(p.read_text(encoding="utf-8"))
    ]
    assert not offenders, f"cost formatted without formatCost: {offenders}"


def test_no_translation_literal_fallbacks() -> None:
    """`t(key) || "Literal"` is dead code — styles.t() never returns "" (it
    falls back to English, then to the key) — and the ~90 literals had
    drifted from en.json (16 differed, three were German). Strip the tail;
    a missing key belongs in en.json, not inline. Any quote style counts:
    two `` t(...) || `Delete "${name}"?` `` template-literal tails had
    slipped past the double-quote-only pattern (DRY audit 2026-09-26)."""
    fallback = re.compile(r"""(?<![\w.])t\([^()]*\)\s*\|\|\s*["'`]""")
    offenders = {
        p.name: n
        for p in _frontend_sources()
        if "__tests__" not in p.parts
        for n in [len(fallback.findall(p.read_text(encoding="utf-8")))]
        if n
    }
    assert not offenders, f'`t(...) || "literal"` fallbacks remain: {offenders} — drop the literal (add the key to en.json if missing)'


def test_settings_view_ws_errors_go_through_run_ws() -> None:
    """settings-view.ts routes every toast-bearing WS call through helpers/ws-run
    (DRY round 2026-09): before, 16 hand-written try/catch blocks all showed
    the generic `action_error` toast, hiding the server's reason ("Limit
    reached", "Invalid date", …). A catch block that reaches for the generic
    key again is the regression this pins."""
    src = (FRONTEND / "components" / "settings-view.ts").read_text(encoding="utf-8")
    assert 'from "../helpers/ws-run"' in src, "settings-view.ts no longer imports runWs"
    # The page's sections are drawn by modules (frontend-src/settings/); they
    # call the element's actions and send nothing themselves.
    senders = sorted(p.name for p in (FRONTEND / "settings").glob("*.ts") if "sendMessagePromise" in p.read_text(encoding="utf-8"))
    assert not senders, f"settings/ modules with a WS call of their own: {senders} — the call belongs to the element (this._ws())"
    # Per method: a raw sendMessagePromise next to the generic toast is the
    # old pattern. (The REST/fetch document-archive methods legitimately keep
    # action_error — they are not WS calls.)
    methods = re.split(r"^\s{2}(?:private |public )?(?:async )?_?\w+\(", src, flags=re.MULTILINE)
    offenders = [
        body.split("\n", 1)[0][:60]
        for body in methods
        if "this.hass.connection.sendMessagePromise" in body and "action_error" in body
    ]
    assert not offenders, f"settings-view.ts methods pairing a raw WS call with the generic action_error toast: {offenders} — use this._ws()"
    # The silent best-effort loaders (notify targets, settings, saved views,
    # templates) and the test-notification button keep their raw call —
    # anything beyond those five is a toast-bearing call that belongs in _ws().
    raw_calls = src.count("this.hass.connection.sendMessagePromise")
    assert raw_calls <= 5, f"{raw_calls} raw sendMessagePromise calls in settings-view.ts — route new ones through this._ws()"


# A method header of a TS class member: `private async _save(`, `_adopt = async (`.
_TS_METHOD_HEADER = re.compile(
    r"^\s{2}(?:private |public |protected )?(?:static )?(?:async )?(?:get )?(\w+)\s*(?:=\s*async\s*)?\(",
    re.MULTILINE,
)
# A catch that puts a message in front of the user (error line or toast).
_CATCH_SHOWING_ERROR = re.compile(
    r"catch\s*(?:\(\s*\w+(?:\s*:\s*\w+)?\s*\))?\s*\{[^{}]*?(?:this\._error\s*=|_showToast\(|this\._toast\s*=)",
    re.S,
)
# Hand-written WS error blocks that stay on purpose: the QR dialog maps the
# no_url code to its own sentence, and the test-notification button reports
# "Test notification failed" by design (the self-test, not a server reason).
_RAW_WS_ERROR_ALLOWLIST = {("qr-dialog.ts", "_generate"), ("settings-view.ts", "_sendTestNotification")}


def _ts_methods(src: str) -> list[tuple[str, str]]:
    """(name, body) of every class member — crude but stable for our style."""
    heads = list(_TS_METHOD_HEADER.finditer(src))
    return [(m.group(1), src[m.start() : (heads[i + 1].start() if i + 1 < len(heads) else len(src))]) for i, m in enumerate(heads)]


def test_ws_errors_go_through_run_ws_everywhere() -> None:
    """DRY audit 2026-09-26 (round 4): ~55 hand-written
    `busy = true; try { sendMessagePromise } catch (e) { describeWsError }`
    blocks in 20 components, plus four private wrappers (the panel's
    _runAction, the settings view's _ws, the quick-actions _runWs, the parts
    section's _send), became helpers/ws-run runWs — busy flag, the server's
    reason, optional reload + success toast in one place. Generalises the
    settings-view check above to every surface:

    1. describeWsError is called only by ws-run.ts (and defined in ws-errors.ts);
    2. no class member pairs a raw sendMessagePromise with a catch that puts
       an error line or a toast in front of the user (silent best-effort
       loaders — `catch {}` with a fallback value — stay allowed)."""
    callers = sorted(
        p.name
        for p in _frontend_sources()
        if "__tests__" not in p.parts
        and p.name not in {"ws-run.ts", "ws-errors.ts"}
        and "describeWsError(" in p.read_text(encoding="utf-8")
    )
    assert not callers, f"describeWsError called outside helpers/ws-run: {callers} — use runWs (onError gets the sentence)"

    offenders = [
        f"{p.name}:{name}"
        for p in _frontend_sources()
        if "__tests__" not in p.parts and p.name != "ws-run.ts"
        for name, body in _ts_methods(p.read_text(encoding="utf-8"))
        if "sendMessagePromise" in body
        and _CATCH_SHOWING_ERROR.search(body)
        and (p.name, name) not in _RAW_WS_ERROR_ALLOWLIST
    ]
    assert not offenders, f"hand-written WS error blocks: {offenders} — route them through helpers/ws-run runWs"


def test_fresh_task_copy_strip_list_single_source() -> None:
    """The fresh-copy strip list lives ONLY in sanitize.strip_task_runtime_state,
    and all three copy surfaces (task duplicate, object duplicate, object
    replace) route through it — the hand-copied lists had drifted."""
    tasks_crud = (COMPONENT / "websocket" / "tasks_crud.py").read_text(encoding="utf-8")
    objects = (COMPONENT / "websocket" / "objects.py").read_text(encoding="utf-8")
    assert tasks_crud.count("strip_task_runtime_state(") == 1, "task-duplicate no longer uses the shared strip helper"
    assert objects.count("strip_task_runtime_state(") == 2, "object duplicate/replace no longer use the shared strip helper"


def test_add_task_schedule_steps_single_source() -> None:
    """The anchor selector (and with it the add-task schedule schemas) exists
    once — the setup wizard, options add-task, and task-edit form carried
    drifting copies."""
    marker = "From planned date (no drift)"
    owners = sorted(p.name for p in COMPONENT.glob("*.py") if marker in p.read_text(encoding="utf-8"))
    assert owners == ["config_flow_helpers.py"], f"interval-anchor selector duplicated into: {owners}"


# ─── Behavior: the drifts that were real bugs ─────────────────────────────


def test_strip_task_runtime_state_covers_all_dynamic_keys() -> None:
    """The strip list itself: unique identity, lifecycle state, archive
    markers, AND the one-shot due_override defer all go; config stays."""
    task = {
        "id": "t1",
        "name": "Filter",
        "interval_days": 30,
        "entity_slug": "filter",
        "nfc_tag_id": "abc",
        "history": [{"type": "completed"}],
        "last_performed": "2026-01-01",
        "last_planned_due": "2026-02-01",
        "due_override": "2026-03-01",
        "adaptive_config": {"enabled": True},
        "archived_at": "2026-01-15T00:00:00",
        "archived_reason": "seasonal",
        "trigger_config": {"type": "threshold", "_trigger_state": {"active": True}},
    }
    strip_task_runtime_state(task)
    assert task == {
        "id": "t1",
        "name": "Filter",
        "interval_days": 30,
        "trigger_config": {"type": "threshold"},
    }


@pytest.fixture
def global_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Maintenance Supporter",
        data=build_global_entry_data(),
        unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def object_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Pool Pump",
        data=build_object_entry_data(tasks={TASK_ID_1: build_task_data(last_performed="2026-01-01")}),
        unique_id="maintenance_supporter_pool_pump",
    )
    entry.add_to_hass(hass)
    return entry


async def test_duplicate_task_starts_unarchived_without_defer(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
    object_entry: MockConfigEntry,
) -> None:
    """Duplicating an archived, snoozed task yields an ACTIVE copy without the
    one-shot defer — the task-duplicate strip list had drifted behind the
    object-duplicate one (archive markers) and both missed due_override."""
    from custom_components.maintenance_supporter.websocket.tasks_crud import ws_duplicate_task

    await setup_integration(hass, global_entry, object_entry)

    new_data = dict(object_entry.data)
    new_tasks = dict(new_data[CONF_TASKS])
    new_tasks[TASK_ID_1] = {
        **new_tasks[TASK_ID_1],
        "archived_at": "2026-08-01T00:00:00+00:00",
        "archived_reason": "paused for summer",
        "due_override": "2026-12-24",
    }
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(object_entry, data=new_data)

    conn = make_ws_connection()
    await call_ws_handler(
        ws_duplicate_task,
        hass,
        conn,
        {"id": 1, "type": "maintenance_supporter/task/duplicate", "entry_id": object_entry.entry_id, "task_id": TASK_ID_1},
    )
    assert not conn.send_error.called, conn.send_error.call_args
    new_id = conn.send_result.call_args[0][1]["task_id"]

    copy = object_entry.data[CONF_TASKS][new_id]
    assert "archived_at" not in copy
    assert "archived_reason" not in copy
    assert "due_override" not in copy
    # The source keeps its state untouched.
    source = object_entry.data[CONF_TASKS][TASK_ID_1]
    assert source["archived_at"] == "2026-08-01T00:00:00+00:00"
    assert source["due_override"] == "2026-12-24"


async def test_checklist_progress_clean_error_when_store_missing(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
    object_entry: MockConfigEntry,
) -> None:
    """Checklist ticks live ONLY in the Store — with the Store unavailable the
    handler must answer not_loaded (the code of every Store command, BI5-A11),
    not crash with AttributeError (the audit found this as the one unguarded
    rd.store access)."""
    from custom_components.maintenance_supporter.websocket.tasks_actions import ws_checklist_progress

    await setup_integration(hass, global_entry, object_entry)
    object_entry.runtime_data.store = None

    conn = make_ws_connection()
    await call_ws_handler(
        ws_checklist_progress,
        hass,
        conn,
        {
            "id": 1,
            "type": "maintenance_supporter/task/checklist_progress",
            "entry_id": object_entry.entry_id,
            "task_id": TASK_ID_1,
            "checklist_state": {},
        },
    )
    assert conn.send_error.called
    assert conn.send_error.call_args[0][1] == "not_loaded"


async def test_readopt_restores_pooled_part_link(
    hass: HomeAssistant,
    global_entry: MockConfigEntry,
) -> None:
    """A stashed POOLED (#111) part link survives un-adopt → re-adopt.

    The adoption path's sanitize call had forgotten foreign_part_ids (the CRUD
    paths pass it), silently dropping the cross-object link on re-adopt."""
    from custom_components.maintenance_supporter.websocket.tasks_crud import ws_delete_task

    from .test_problem_sensors import _adopt, _adopted_object_and_task, _problem_sensor

    await setup_integration(hass, global_entry)

    # Another object owns the pool the link draws from.
    owner = MockConfigEntry(
        domain=DOMAIN,
        title="Supply Cabinet",
        data={
            **build_object_entry_data(tasks={}),
            "parts": {"part_salt": {"id": "part_salt", "name": "Salt pellets"}},
        },
        unique_id="maintenance_supporter_supply_cabinet",
    )
    owner.add_to_hass(hass)

    _problem_sensor(hass, "binary_sensor.softener_salt_low", "Softener salt low", "on")
    await _adopt(hass, "binary_sensor.softener_salt_low", "Softener salt low", "Water softener")
    obj, task = _adopted_object_and_task(hass, "Water softener")

    pooled_link = {"part_id": "part_salt", "quantity": 2, "entry_id": owner.entry_id}
    new_data = dict(obj.data)
    new_tasks = dict(new_data[CONF_TASKS])
    new_tasks[task["id"]] = {**task, "consumes_parts": [pooled_link]}
    new_data[CONF_TASKS] = new_tasks
    hass.config_entries.async_update_entry(obj, data=new_data)

    conn = make_ws_connection()
    await call_ws_handler(
        ws_delete_task,
        hass,
        conn,
        {"id": 1, "type": "maintenance_supporter/task/delete", "entry_id": obj.entry_id, "task_id": task["id"]},
    )
    assert not conn.send_error.called, conn.send_error.call_args
    await hass.async_block_till_done()

    await _adopt(hass, "binary_sensor.softener_salt_low", "Softener salt low", "Water softener 2")
    _, task2 = _adopted_object_and_task(hass, "Water softener 2")
    assert task2.get("consumes_parts") == [pooled_link], "pooled part link lost on re-adopt"


# ─── DRY audit 2026-10-12, wave 3: one copy of each rule ─────────────────


def _live_frontend_sources() -> list[Path]:
    """The shipped TS sources: no tests, no design-system preview data."""
    return [p for p in _frontend_sources() if "__tests__" not in p.parts and p.name != "ds-preview-kit.ts"]


@pytest.mark.parametrize(
    ("pattern", "home", "why"),
    [
        ("&amp;", "helpers/html-escape.ts", "an HTML escaper of its own (the QR dialog's left out the apostrophe)"),
        ('"maintenance_supporter/task/history"', "helpers/task-history-fetch.ts", "a task/history fetch of its own"),
        ('language || "en"', "helpers/locale-core.ts", "the UI-language rule spelled out (use langOf)"),
        ("#43a047", None, "a second success green (the theme's, #4caf50 as its fallback)"),
    ],
)
def test_frontend_rules_live_in_one_place(pattern: str, home: str | None, why: str) -> None:
    """Each of these was written out on several surfaces and one copy drifted
    (DRY audit 2026-10-12); the helper named here is the only place left."""
    offenders = [
        p.relative_to(FRONTEND).as_posix()
        for p in _live_frontend_sources()
        if pattern in p.read_text(encoding="utf-8") and p.relative_to(FRONTEND).as_posix() != home
    ]
    assert not offenders, f"{why}: {offenders}"


def test_a_store_is_read_through_store_of() -> None:
    """``getattr(rd, "store", None)`` was spelled out at some thirty sites
    (DRY audit 2026-10-12); helpers/aggregate.store_of / get_store are the
    one spelling. The three left also read the entry's coordinator."""
    allowed = {"helpers/aggregate.py", "helpers/reference_numbers.py", "helpers/todo_mirror.py", "shopping_sync.py"}
    offenders = [
        p.relative_to(COMPONENT).as_posix()
        for p in COMPONENT.rglob("*.py")
        if 'getattr(rd, "store", None)' in p.read_text(encoding="utf-8") and p.relative_to(COMPONENT).as_posix() not in allowed
    ]
    assert not offenders, f"inline Store lookups — use store_of(entry) / get_store(hass, entry_id): {offenders}"


def test_the_budget_alert_default_matches_the_backend() -> None:
    """The budget tiles and the budget card share helpers/budget-level.ts;
    its default threshold is the setting's registry default."""
    from custom_components.maintenance_supporter.const import CONF_BUDGET_ALERT_THRESHOLD
    from custom_components.maintenance_supporter.helpers.settings_registry import SETTING_SPECS

    src = (FRONTEND / "helpers" / "budget-level.ts").read_text(encoding="utf-8")
    m = re.search(r"export const DEFAULT_ALERT_THRESHOLD_PCT = (\d+);", src)
    (spec,) = [s for s in SETTING_SPECS if s.key == CONF_BUDGET_ALERT_THRESHOLD]
    assert m and int(m.group(1)) == spec.default
