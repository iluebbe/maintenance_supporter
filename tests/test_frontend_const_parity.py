"""Cross-language parity tripwires: frontend TS mirrors ↔ Python const.py.

Several lists are hand-maintained in BOTH const.py and the TypeScript frontend
(the objects-table column catalog and the budget-currency codes). The TS files
carry "keep in lockstep with const.py" comments but nothing enforced it — so a
change to one side could silently drift from the other.

These tests parse the TS source as text and assert the mirrored lists match
const.py exactly (order included, since both are ordered for display). If you
change one side, update the other or this fails.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from custom_components.maintenance_supporter.const import (
    BUDGET_CURRENCIES,
    DEFAULT_OBJECTS_TABLE_COLUMNS,
    KNOWN_OBJECT_TABLE_COLUMNS,
    MaintenanceTypeEnum,
    ScheduleType,
    TaskPriority,
    TriggerType,
)
from custom_components.maintenance_supporter.helpers.settings_registry import INT_RANGES

_FRONTEND = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter" / "frontend-src"
_OBJECT_COLUMNS_TS = _FRONTEND / "helpers" / "object-columns.ts"
_SETTINGS_VIEW_TS = _FRONTEND / "components" / "settings-view.ts"


def _settings_view_source() -> str:
    """The settings page: the element and the modules it is split into (frontend-src/settings/)."""
    return "\n".join(p.read_text(encoding="utf-8") for p in (_SETTINGS_VIEW_TS, *sorted((_FRONTEND / "settings").glob("*.ts"))))

_TASK_DIALOG_TS = _FRONTEND / "components" / "task-dialog.ts"


def _task_dialog_source() -> str:
    """The task dialog: the element and the modules it is split into (frontend-src/task-dialog/)."""
    return "\n".join(p.read_text(encoding="utf-8") for p in (_TASK_DIALOG_TS, *sorted((_FRONTEND / "task-dialog").glob("*.ts"))))


def _task_dialog_block(anchor: str) -> str:
    """One list of the dialog's vocabulary (task-dialog/vocab.ts): declared once."""
    src = _task_dialog_source()
    assert src.count(anchor) == 1, f"one `{anchor}` for the task dialog (task-dialog/vocab.ts)"
    return _block(src, anchor)


_STYLES_TS = _FRONTEND / "styles.ts"
_SETTING_RANGES_TS = _FRONTEND / "helpers" / "setting-ranges.ts"
_TASK_CHOICES_TS = _FRONTEND / "helpers" / "task-choices.ts"
_LOCALES_DIR = _FRONTEND / "locales"


def _block(source: str, anchor: str) -> str:
    """Return the text between ``anchor`` and the next ``];``."""
    start = source.index(anchor)
    end = source.index("];", start)
    return source[start:end]


def _quoted_strings(text: str) -> list[str]:
    """Every double-quoted string in ``text``, in order."""
    return re.findall(r'"([^"]+)"', text)


def test_ts_object_columns_match_const_known_columns() -> None:
    src = _OBJECT_COLUMNS_TS.read_text(encoding="utf-8")
    # OBJECT_COLUMNS defs → the `key:` of each entry, in canonical order.
    block = _block(src, "export const OBJECT_COLUMNS")
    ts_keys = re.findall(r'key:\s*"([^"]+)"', block)
    assert ts_keys == KNOWN_OBJECT_TABLE_COLUMNS, (
        "object-columns.ts OBJECT_COLUMNS keys drifted from const.KNOWN_OBJECT_TABLE_COLUMNS"
    )


def test_ts_default_columns_match_const_defaults() -> None:
    src = _OBJECT_COLUMNS_TS.read_text(encoding="utf-8")
    block = _block(src, "export const DEFAULT_OBJECTS_TABLE_COLUMNS")
    ts_defaults = _quoted_strings(block)
    assert ts_defaults == DEFAULT_OBJECTS_TABLE_COLUMNS, "object-columns.ts DEFAULT_OBJECTS_TABLE_COLUMNS drifted from const.py"


def test_ts_currencies_match_const_budget_currencies() -> None:
    src = _settings_view_source()
    assert src.count("const CURRENCIES") == 1, "one CURRENCIES list for the settings page (settings/section-general.ts)"
    block = _block(src, "const CURRENCIES")
    ts_currencies = _quoted_strings(block)
    assert ts_currencies == list(BUDGET_CURRENCIES), "the settings page's CURRENCIES drifted from const.BUDGET_CURRENCIES keys"


def test_ts_maintenance_type_keys_match_enum() -> None:
    """task-dialog MAINTENANCE_TYPE_KEYS must equal the Python enum (order incl.)."""
    keys = _quoted_strings(_task_dialog_block("const MAINTENANCE_TYPE_KEYS"))
    assert keys == [e.value for e in MaintenanceTypeEnum], "task-dialog.ts MAINTENANCE_TYPE_KEYS drifted from MaintenanceTypeEnum"


def test_ts_trigger_type_keys_match_enum() -> None:
    """TRIGGER_TYPE_KEYS = the non-compound trigger types; the WITH_COMPOUND
    superset = the full enum."""
    flat = _quoted_strings(_task_dialog_block("const TRIGGER_TYPE_KEYS ="))
    all_types = [t.value for t in TriggerType]
    assert flat == [t for t in all_types if t != TriggerType.COMPOUND], (
        "task-dialog.ts TRIGGER_TYPE_KEYS drifted from TriggerType (minus compound)"
    )
    assert [*flat, "compound"] == all_types, "TRIGGER_TYPE_KEYS + compound must equal the full TriggerType enum"


def _ts_string_tuple(source: str, name: str) -> list[str]:
    """The strings of ``export const NAME = [...] as const``."""
    m = re.search(rf"export const {name} = \[([^\]]*)\]", source)
    assert m, f"could not locate {name}"
    return _quoted_strings(m.group(1))


def test_ts_priority_keys_match_enum() -> None:
    """helpers/task-choices.ts TASK_PRIORITIES must equal the Python
    TaskPriority enum — every dialog, filter and editor reads it (DRY audit
    2026-10-12: four copies, one pinned)."""
    src = _TASK_CHOICES_TS.read_text(encoding="utf-8")
    keys = _ts_string_tuple(src, "TASK_PRIORITIES")
    assert keys == [e.value for e in TaskPriority], "task-choices.ts TASK_PRIORITIES drifted from TaskPriority"


def test_ts_rotation_strategies_match_const() -> None:
    """helpers/task-choices.ts ROTATION_STRATEGIES must equal the Python
    tuple (helpers/task_fields routes every Python surface through it; the
    task dialog and the bulk edit read the TS one)."""
    from custom_components.maintenance_supporter.helpers.task_fields import (
        ROTATION_STRATEGY_VALUES,
    )

    src = _TASK_CHOICES_TS.read_text(encoding="utf-8")
    ts_values = _ts_string_tuple(src, "ROTATION_STRATEGIES")
    assert ts_values == list(ROTATION_STRATEGY_VALUES), (
        f"task-choices.ts ROTATION_STRATEGIES {ts_values} drifted from ROTATION_STRATEGIES {list(ROTATION_STRATEGY_VALUES)}"
    )


def test_task_choice_lists_are_not_spelled_out_again() -> None:
    """No surface writes the priority or rotation list out again — the bulk
    edit, the panel filter and the card editor each had their own copy."""
    hits = []
    for path in _FRONTEND.rglob("*.ts"):
        if "__tests__" in path.parts or "node_modules" in path.parts or path == _TASK_CHOICES_TS:
            continue
        src = path.read_text(encoding="utf-8")
        compact = re.sub(r"\s+", "", src)
        for literal in ('["low","normal","high"]', '["high","normal","low"]', '["round_robin","least_completed","random"]'):
            if literal in compact:
                hits.append(f"{path.relative_to(_FRONTEND)}: {literal}")
    assert not hits, f"use helpers/task-choices.ts instead: {hits}"


def test_ts_part_twins_match_backend() -> None:
    """parts-section.ts REUSE_KINDS / MAX_PART_NOTES and object-history.ts
    HISTORY_RETENTION_CAP mirror the backend; nothing compared them."""
    from custom_components.maintenance_supporter.const import DEFAULT_MAX_HISTORY_ENTRIES
    from custom_components.maintenance_supporter.helpers.parts import MAX_PART_NOTES, REUSE_KINDS

    parts_src = (_FRONTEND / "components" / "parts-section.ts").read_text(encoding="utf-8")
    assert _ts_string_tuple(parts_src, "REUSE_KINDS") == list(REUSE_KINDS)
    m = re.search(r"export const MAX_PART_NOTES = (\d+);", parts_src)
    assert m and int(m.group(1)) == MAX_PART_NOTES, "parts-section.ts MAX_PART_NOTES drifted from helpers/parts.py"
    history_src = (_FRONTEND / "helpers" / "object-history.ts").read_text(encoding="utf-8")
    m = re.search(r"export const HISTORY_RETENTION_CAP = (\d+);", history_src)
    assert m and int(m.group(1)) == DEFAULT_MAX_HISTORY_ENTRIES, "HISTORY_RETENTION_CAP drifted from const.py"


def test_python_enum_surfaces_share_task_fields_source() -> None:
    """Parity by construction (Python side): the WS schemas and every
    config-flow priority selector must consume TASK_PRIORITIES /
    INTERVAL_ANCHORS / the shared ranges from helpers/task_fields — no
    re-hardcoded literal option lists. A literal reappearing here means a
    surface was edited without the registry and can drift."""
    cc = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"
    surfaces = [
        cc / "websocket" / "tasks_crud.py",
        cc / "config_flow.py",
        cc / "config_flow_options_task_add.py",
        cc / "config_flow_options_task_crud.py",
    ]
    offenders: list[str] = []
    for path in surfaces:
        src = path.read_text(encoding="utf-8")
        if '"low", "normal", "high"' in src:
            offenders.append(f"{path.name}: hardcoded priority list")
        if '["completion", "planned"]' in src:
            offenders.append(f"{path.name}: hardcoded anchor list")
    assert not offenders, f"Task-field enums must come from helpers/task_fields: {offenders}"


def test_ts_schedule_type_keys_cover_every_enum_value() -> None:
    """SCHEDULE_TYPE_KEYS mixes ScheduleType values with calendar kinds; it must
    at least offer every ScheduleType value so no schedule kind is unreachable."""
    keys = set(_quoted_strings(_task_dialog_block("const SCHEDULE_TYPE_KEYS")))
    missing = {s.value for s in ScheduleType} - keys
    assert not missing, f"SCHEDULE_TYPE_KEYS is missing ScheduleType values: {missing}"


def test_supported_langs_match_locale_files() -> None:
    """SUPPORTED_LANGS (helpers/locale-core.ts, re-exported by styles.ts) must
    list exactly the shipped locales/*.json files (minus 'en', the bundled
    default) — else a new language silently serves English because
    ensureLocale never fetches it."""
    src = (_FRONTEND / "helpers" / "locale-core.ts").read_text(encoding="utf-8")
    start = src.index("const SUPPORTED_LANGS")
    block = src[start : src.index("])", start)]
    ts_langs = set(_quoted_strings(block))
    locale_files = {p.stem for p in _LOCALES_DIR.glob("*.json")} - {"en"}
    assert ts_langs == locale_files, f"SUPPORTED_LANGS {ts_langs} != shipped locales {locale_files}"


def test_status_colors_are_theme_token_based() -> None:
    """Dark-mode tripwire: every STATUS_COLORS value must resolve through an HA
    theme variable (``var(--…)``), never a bare hex/rgb literal. A bare colour
    ignores the active theme and can render low-contrast in dark mode.
    STATUS_COLORS lives in status-constants.ts since the 2026-07-10 DRY pass
    (dependency-free so the dashboard strategy can share it)."""
    src = (_FRONTEND / "status-constants.ts").read_text(encoding="utf-8")
    start = src.index("STATUS_COLORS")
    block = src[start : src.index("};", start)]
    # Collect the right-hand side of each `key: "value",` entry.
    values = re.findall(r':\s*"([^"]+)"', block)
    assert values, "could not parse STATUS_COLORS values"
    offenders = [v for v in values if "var(--" not in v]
    assert not offenders, f"STATUS_COLORS entries must use a theme token (var(--…)); bare colours break dark mode: {offenders}"


def test_status_palettes_cover_every_maintenance_status() -> None:
    """Coverage tripwire (drift audit 2026-08): the theme-token tests above
    check the palette VALUES but never that the KEY SET covers the enum — a
    7th MaintenanceStatus would render with no colour and no icon, silently.
    The calendar pills and the card editor are DELIBERATE subsets (actionable
    statuses only) and are asserted as such below, the _ATTR_EXEMPT way."""
    from custom_components.maintenance_supporter.const import MaintenanceStatus

    statuses = {s.value for s in MaintenanceStatus}
    src = (_FRONTEND / "status-constants.ts").read_text(encoding="utf-8")
    for name in ("STATUS_COLORS", "STATUS_ICONS"):
        start = src.index(name)
        block = src[start : src.index("};", start)]
        keys = set(re.findall(r"^\s*(\w+)\s*:", block, re.M))
        missing = statuses - keys
        assert not missing, f"{name} lacks entries for MaintenanceStatus values: {sorted(missing)}"

    # The deliberate subsets. STATUS_ORDER = the live statuses (archived /
    # paused are states of the object, not a place in the queue); the card
    # editor's filter and the calendar's pills are exactly that set.
    order = _ts_string_tuple(src, "STATUS_ORDER")
    assert set(order) <= statuses, f"STATUS_ORDER names unknown statuses: {sorted(set(order) - statuses)}"
    assert set(order) == statuses - {MaintenanceStatus.ARCHIVED, MaintenanceStatus.PAUSED}, (
        f"STATUS_ORDER {order} must be every live MaintenanceStatus (all but archived/paused)"
    )
    editor = (_FRONTEND / "maintenance-card-editor.ts").read_text(encoding="utf-8")
    assert "STATUS_ORDER.map(" in editor, "the card editor's status filter must render status-constants STATUS_ORDER"
    pills = set(re.findall(r"\.cal-status-(\w+)\s*\{", (_FRONTEND / "calendar-styles.ts").read_text(encoding="utf-8"))) - {"pill"}
    assert pills == set(order), f"calendar status pills {sorted(pills)} != STATUS_ORDER {order}"
    bucket = (_FRONTEND / "helpers" / "calendar-bucket.ts").read_text(encoding="utf-8")
    start = bucket.index("HISTORY_TYPE_TO_STATUS")
    mapped = set(re.findall(r':\s*"(\w+)"', bucket[start : bucket.index("};", start)]))
    assert mapped <= set(order), f"HISTORY_TYPE_TO_STATUS maps to statuses without a calendar pill: {sorted(mapped - set(order))}"


def _ts_string_tuple(src: str, name: str) -> list[str]:
    """The quoted members of ``export const NAME = [ ... ] as const``."""
    m = re.search(rf"export const {name} = \[([^\]]*)\]", src)
    assert m, f"could not parse {name}"
    return _quoted_strings(m.group(1))


def test_actionable_statuses_match_backend() -> None:
    """status-constants ACTIONABLE_STATUSES (the card's default filter, the
    strategy's overview) is the backend's notifiable/actionable set — the
    same three statuses the to-do mirror and Assist's "what is due" use —
    and ranks in STATUS_ORDER's urgency order (DRY audit 2026-09-26: four
    hand-kept copies, one in a different order)."""
    from custom_components.maintenance_supporter.const import NOTIFIABLE_STATUSES

    src = (_FRONTEND / "status-constants.ts").read_text(encoding="utf-8")
    actionable = _ts_string_tuple(src, "ACTIONABLE_STATUSES")
    order = _ts_string_tuple(src, "STATUS_ORDER")
    assert set(actionable) == set(NOTIFIABLE_STATUSES), (
        f"ACTIONABLE_STATUSES {actionable} drifted from const.NOTIFIABLE_STATUSES {sorted(NOTIFIABLE_STATUSES)}"
    )
    assert actionable == [s for s in order if s in actionable], "ACTIONABLE_STATUSES must follow STATUS_ORDER"
    # No surface keeps its own rank map or status list any more.
    offenders = [
        p.name
        for p in _FRONTEND.rglob("*.ts")
        if "__tests__" not in p.parts
        and "node_modules" not in p.parts
        and p.name != "status-constants.ts"
        and re.search(r"overdue:\s*0,\s*triggered:\s*1|\[\s*\"overdue\",\s*\"(?:triggered|due_soon)\"", p.read_text(encoding="utf-8"))
    ]
    assert not offenders, f"hand-kept status rank/list in {offenders} — use status-constants STATUS_ORDER / statusRank / ACTIONABLE_STATUSES"


def test_urgent_statuses_match_backend() -> None:
    """status-constants URGENT_STATUSES is const.URGENT_STATUSES, and no
    surface spells the pair out again (DRY audit 2026-10-30)."""
    from custom_components.maintenance_supporter.const import URGENT_STATUSES

    src = (_FRONTEND / "status-constants.ts").read_text(encoding="utf-8")
    assert set(_ts_string_tuple(src, "URGENT_STATUSES")) == set(URGENT_STATUSES)
    pair = re.compile(r"status === \"overdue\" \|\| \w+(?:\.status)? === \"triggered\"|status === \"triggered\" \|\| \w+(?:\.status)? === \"overdue\"")
    offenders = [
        p.name
        for p in _FRONTEND.rglob("*.ts")
        if "__tests__" not in p.parts and "node_modules" not in p.parts and pair.search(p.read_text(encoding="utf-8"))
    ]
    assert not offenders, f"overdue/triggered spelled out in {offenders} — use status-constants isUrgentStatus"


def test_history_type_map_covers_every_history_entry_type() -> None:
    """The calendar's past-mode map and the history filter chips must know
    every HistoryEntryType — `missed` was absent from the map and fell
    through to a green "ok" pill (real bug, drift audit 2026-08)."""
    from custom_components.maintenance_supporter.const import HistoryEntryType

    types = {t.value for t in HistoryEntryType}

    src = (_FRONTEND / "helpers" / "calendar-bucket.ts").read_text(encoding="utf-8")
    start = src.index("HISTORY_TYPE_TO_STATUS")
    block = src[start : src.index("};", start)]
    keys = set(re.findall(r"^\s*(\w+)\s*:", block, re.M))
    missing = types - keys
    assert not missing, f"HISTORY_TYPE_TO_STATUS lacks: {sorted(missing)} (falls through to a green 'ok')"

    hist = (_FRONTEND / "renderers" / "history.ts").read_text(encoding="utf-8")
    m = re.search(r"_FILTER_TYPES = \[([^\]]+)\]", hist)
    assert m, "could not parse _FILTER_TYPES"
    filter_types = set(re.findall(r'"(\w+)"', m.group(1)))
    missing = types - filter_types
    assert not missing, f"history filter chips lack: {sorted(missing)}"


def test_calendar_status_pills_are_theme_token_based() -> None:
    """Same dark-mode rule for the calendar's status pills: they used to keep a
    private hardcoded palette (triggered was even blue there) — every
    ``.cal-status-*`` background must go through a theme token now."""
    src = (_FRONTEND / "calendar-styles.ts").read_text(encoding="utf-8")
    rules = re.findall(r"\.cal-status-\w+\s*\{\s*background:\s*([^;]+);", src)
    assert rules, "could not parse .cal-status-* rules"
    offenders = [v for v in rules if "var(--" not in v]
    assert not offenders, f".cal-status-* pills must use theme tokens: {offenders}"


def test_status_chip_pills_are_theme_token_based() -> None:
    """The task-detail `.status-chip.*` set (panel-styles.ts) — the third status
    palette — must also route its background through a theme token. It predated
    STATUS_COLORS' token migration and kept bare hex, so it alone ignored custom/
    dark themes (the 3-palette drift the DRY audit surfaced)."""
    src = (_FRONTEND / "panel-styles.ts").read_text(encoding="utf-8")
    rules = re.findall(r"\.status-chip\.\w+\s*\{[^}]*?background:\s*([^;]+);", src)
    assert rules, "could not parse .status-chip.* rules"
    offenders = [v for v in rules if "var(--" not in v]
    assert not offenders, f".status-chip.* pills must use theme tokens (bare hex ignores the theme): {offenders}"


# === Every localized top-level surface must load its locale =================


def test_every_top_level_surface_loads_locale() -> None:
    """Every top-level UI surface that renders localized text (imports ``t`` from
    styles) must also call ``ensureLocale`` (directly or via the
    ``syncLocaleFromHass`` wrapper) — otherwise it paints in English
    until some *other* surface happens to fetch the locale. This is the class of
    bug where a dashboard-strategy-opened dialog / section card showed English
    while the rest of HA was translated.

    Top-level surfaces = the esbuild entry points, the dialog mounter (which
    loads the locale for every strategy-opened dialog), and the strategy-mounted
    section cards. Child components inherit the loaded locale from their parent
    and are intentionally excluded.
    """
    surfaces = [
        _FRONTEND / "maintenance-panel.ts",
        _FRONTEND / "maintenance-card.ts",
        _FRONTEND / "maintenance-calendar-card.ts",
        _FRONTEND / "dialog-mount.ts",
        *sorted((_FRONTEND / "components").glob("*-section-card.ts")),
    ]
    imports_t = re.compile(r'import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*"\.{1,2}/styles"')
    offenders = []
    for f in surfaces:
        assert f.exists(), f"surface missing: {f}"
        src = f.read_text(encoding="utf-8")
        renders_localized = bool(imports_t.search(src))
        # syncLocaleFromHass (styles.ts) wraps ensureLocale and additionally feeds
        # the HA profile date/time/number formats in (#163) — surfaces that
        # render formatted values use that instead of a bare ensureLocale.
        loads_locale = "ensureLocale" in src or "syncLocaleFromHass" in src
        if renders_localized and not loads_locale:
            offenders.append(f.name)
    assert not offenders, (
        f"top-level surfaces render localized text (import t) but never call ensureLocale — they'll show English: {offenders}"
    )


# === Saved-view filter value-sets (panel allowlists ↔ saved_views.py) ========

_PANEL_TS = _FRONTEND / "maintenance-panel.ts"


def _panel_source() -> str:
    """The panel: its shell and the modules it is split into (frontend-src/panel/)."""
    return "\n".join(p.read_text(encoding="utf-8") for p in (_PANEL_TS, *sorted((_FRONTEND / "panel").glob("*.ts"))))


def test_ts_saved_view_sort_group_allowlists_match_python() -> None:
    """The panel validates a saved view's sort_mode / group_by (localStorage, a
    saved view, a `?sort=` deep link) against the module-level SORT_MODES /
    GROUP_BY_MODES lists (single source since v2.74.0; before that the same
    allowlist was restated inline ~4×). They MUST match the Python
    VALID_SORT_MODES / VALID_GROUP_BY the sanitiser coerces against — else a
    view the panel offers gets silently reset to due_date/none on save (a
    non-crashing data loss). Any inline `[...].includes(` allowlist that
    reappears is checked too."""
    from custom_components.maintenance_supporter.helpers.saved_views import (
        VALID_GROUP_BY,
        VALID_SORT_MODES,
    )

    src = _panel_source()

    def const_values(name: str) -> set[str]:
        m = re.search(rf"const {name}\b[^=]*=\s*\[([^\]]*)\]", src)
        assert m, f"const {name} = [...] not found in maintenance-panel.ts or panel/*.ts"
        return set(re.findall(r'"([^"]+)"', m.group(1)))

    assert const_values("SORT_MODES") == set(VALID_SORT_MODES)
    assert const_values("GROUP_BY_MODES") == set(VALID_GROUP_BY)
    # The lists must actually be what the panel validates against.
    assert "(SORT_MODES as readonly string[]).includes(" in src
    assert "(GROUP_BY_MODES as readonly string[]).includes(" in src

    for body in re.findall(r"\[((?:\s*\"[^\"]+\",?)+)\s*\]\.includes\(", src):
        values = set(re.findall(r'"([^"]+)"', body))
        if "due_date" in values:  # a sort-mode allowlist
            assert values == set(VALID_SORT_MODES), f"inline sort allowlist {values} != VALID_SORT_MODES"
        elif "none" in values and "user" in values:  # a group-by allowlist
            assert values == set(VALID_GROUP_BY), f"inline group allowlist {values} != VALID_GROUP_BY"


# === WS command names (frontend literals ⊆ backend handlers) =================


def _backend_ws_commands() -> set[str]:
    """Every `maintenance_supporter/…` command the backend registers, parsed from
    the websocket modules (both f"{DOMAIN}/…" and literal forms)."""
    ws_dir = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter" / "websocket"
    cmds: set[str] = set()
    for f in ws_dir.glob("*.py"):
        src = f.read_text(encoding="utf-8")
        cmds.update("maintenance_supporter/" + m for m in re.findall(r'f"\{DOMAIN\}/([a-z_][a-z_/]*)"', src))
        cmds.update(re.findall(r'"(maintenance_supporter/[a-z_][a-z_/]*)"', src))
    return cmds


def test_ws_command_names_frontend_subset_of_backend() -> None:
    """Every `maintenance_supporter/…` command string the frontend sends must
    have a backend handler — a typo or a renamed handler is otherwise a silent
    runtime 'unknown command'. (Backend-only commands are fine; the check is a
    subset, not equality.)"""
    backend = _backend_ws_commands()
    assert len(backend) > 30, f"backend command parse looks wrong: {len(backend)}"
    frontend: set[str] = set()
    for f in _FRONTEND.rglob("*.ts"):
        if "__tests__" in f.parts:
            continue
        frontend.update(re.findall(r'"(maintenance_supporter/[a-z_][a-z_/]*)"', f.read_text(encoding="utf-8")))
    orphans = frontend - backend
    assert not orphans, f"frontend sends WS commands with no backend handler: {sorted(orphans)}"


# === Settings keys (settings-view.ts ⊆ ALLOWED_SETTING_KEYS) =================


def test_settings_view_keys_subset_of_allowed() -> None:
    """Every key the settings page (settings-view.ts and its section modules)
    writes via _updateSetting must be an allowed global-settings key —
    otherwise the UI offers a control the backend rejects."""
    from custom_components.maintenance_supporter.helpers.settings_registry import ALLOWED_SETTING_KEYS

    src = _settings_view_source()
    written = set(re.findall(r'_updateSetting\(\s*"([a-z_][a-z_0-9]*)"', src))
    assert written, "no _updateSetting(\"key\", …) calls parsed from settings-view.ts"
    unknown = written - set(ALLOWED_SETTING_KEYS)
    assert not unknown, f"settings-view.ts writes keys not in ALLOWED_SETTING_KEYS: {sorted(unknown)}"


def test_panel_chunks_public_path_matches_const() -> None:
    """esbuild's publicPath and PANEL_CHUNKS_URL / CARD_CHUNKS_URL must stay
    in sync (DRY audit 2026-08; the cards since perf 2026-11-05).

    The panel entry and the two card entries import their code-split chunks
    by ABSOLUTE URL: esbuild rewrites the specifiers to ``<publicPath>/
    <chunkNames dir>/...`` while the backend mounts the static dir at the
    constant. The build config and the constants live in different files with
    only a comment tying them together — drift means every dialog chunk
    404s in production.
    """
    from custom_components.maintenance_supporter.const import CARD_CHUNKS_URL, PANEL_CHUNKS_URL

    esbuild = (
        Path(__file__).parent.parent
        / "custom_components"
        / "maintenance_supporter"
        / "frontend-src"
        / "esbuild.mjs"
    ).read_text(encoding="utf-8")

    pairs = re.findall(r'chunkNames:\s*"([^"]+)/\[name\]-\[hash\]",\s*publicPath:\s*"([^"]+)"', esbuild)
    assert len(pairs) == 2, f"two absolute-url builds expected (panel, cards), found {pairs}"
    assert {f"{public}/{chunks}" for chunks, public in pairs} == {PANEL_CHUNKS_URL, CARD_CHUNKS_URL}


def test_ts_trigger_picker_domains_match_config_flow() -> None:
    """#129: the dialog's entity pickers and the config flow's EntitySelector
    are two UIs over the same trigger field — a domain usable in one must be
    pickable in the other."""
    from custom_components.maintenance_supporter.config_flow_trigger import TRIGGER_ENTITY_DOMAINS

    src = (_FRONTEND / "helpers" / "trigger-domains.ts").read_text(encoding="utf-8")
    block = _block(src, "export const TRIGGER_PICKER_DOMAINS")
    assert _quoted_strings(block) == list(TRIGGER_ENTITY_DOMAINS), (
        "trigger-domains.ts TRIGGER_PICKER_DOMAINS drifted from config_flow_trigger.TRIGGER_ENTITY_DOMAINS"
    )


def test_ts_environmental_picker_filter_matches_options_flow() -> None:
    """The environmental-entity picker mirrors the adaptive options step's
    EntitySelectorConfig, parsed from the Python source since the config is
    inline. Neither filters by device_class any more: any sensor with
    statistics feeds the correlation (audit after #215)."""
    flow_src = (
        Path(__file__).parents[1]
        / "custom_components"
        / "maintenance_supporter"
        / "config_flow_options_task_adaptive.py"
    ).read_text(encoding="utf-8")
    m = re.search(r"EntitySelectorConfig\(\s*domain=\[([^\]]+)\],(.*?)\)", flow_src, re.S)
    assert m, "adaptive EntitySelectorConfig not found in config_flow_options_task_adaptive.py"
    py_domains = re.findall(r'"([^"]+)"', m.group(1))
    assert "device_class" not in m.group(2), "the adaptive step filters by device_class again"

    ts_src = (_FRONTEND / "helpers" / "trigger-domains.ts").read_text(encoding="utf-8")
    ts_domains = _quoted_strings(_block(ts_src, "export const ENVIRONMENTAL_PICKER_DOMAINS"))
    assert ts_domains == py_domains, "ENVIRONMENTAL_PICKER_DOMAINS drifted from the adaptive options step"
    assert "ENVIRONMENTAL_PICKER_DEVICE_CLASSES" not in ts_src, "the dialog filters by device_class again"


def test_ts_setting_int_ranges_match_registry() -> None:
    """helpers/setting-ranges.ts mirrors settings_registry.INT_RANGES key for
    key and tuple for tuple — the settings view binds every number input's
    min/max (and its client-side reject) to the TS copy, while the WS
    sanitiser silently DROPS a value outside the Python range. The panel
    had drifted to max=100 for max_notifications_per_day (backend 1000) and
    min=1 for budget_alert_threshold (backend 10)."""
    src = _SETTING_RANGES_TS.read_text(encoding="utf-8")
    start = src.index("export const SETTING_INT_RANGES")
    block = src[start : src.index("};", start)]
    ts_ranges = {k: (int(lo), int(hi)) for k, lo, hi in re.findall(r"^\s*(\w+):\s*\[(\d+),\s*(\d+)\],?$", block, re.MULTILINE)}
    assert ts_ranges, "no ranges parsed from setting-ranges.ts"
    assert ts_ranges == INT_RANGES, "setting-ranges.ts SETTING_INT_RANGES drifted from settings_registry.INT_RANGES"


def test_ts_vacation_buffer_range_matches_ws_schema() -> None:
    """The vacation buffer bound lives in the `vacation/update` WS schema,
    not the settings registry. Both editors (the panel's settings view and
    the Lovelace vacation card) validate against the TS mirror
    VACATION_BUFFER_DAYS_RANGE — one had dropped an out-of-range value
    silently, the other sent it (DRY audit 2026-09-26)."""
    import voluptuous as vol

    from custom_components.maintenance_supporter.websocket.vacation import ws_vacation_update

    schema = ws_vacation_update._ws_schema  # type: ignore[attr-defined]
    validators = schema.schema if isinstance(schema, vol.Schema) else schema
    field = next(v for k, v in validators.items() if str(k) == "buffer_days")
    ranges = [v for v in getattr(field, "validators", []) if isinstance(v, vol.Range)]
    assert len(ranges) == 1, "buffer_days no longer carries exactly one vol.Range"
    py_range = (ranges[0].min, ranges[0].max)

    src = _SETTING_RANGES_TS.read_text(encoding="utf-8")
    match = re.search(r"VACATION_BUFFER_DAYS_RANGE[^=]*=\s*\[(\d+),\s*(\d+)\]", src)
    assert match, "VACATION_BUFFER_DAYS_RANGE not found in setting-ranges.ts"
    assert (int(match.group(1)), int(match.group(2))) == py_range, (
        "setting-ranges.ts VACATION_BUFFER_DAYS_RANGE drifted from websocket/vacation.py buffer_days"
    )


# ─── DRY round 2026-09: WS error codes, document categories, reference regex ──

_WS_ERRORS_TS = _FRONTEND / "ws-errors.ts"
_WEBSOCKET_DIR = _FRONTEND.parent / "websocket"
# `connection.send_error(msg["id"], "<code>", …)` or, with a translation key
# (i18n audit 2026-09-27), `send_translated_error(connection, msg["id"], "<code>", …)`.
_SEND_ERROR_RE = re.compile(r'send_(?:translated_)?error\(\s*(?:connection,\s*)?msg\["id"\],\s*"([a-z_]+)"')


def _backend_error_codes() -> set[str]:
    codes: set[str] = set()
    for path in _WEBSOCKET_DIR.glob("*.py"):
        codes.update(_SEND_ERROR_RE.findall(path.read_text(encoding="utf-8")))
    return codes


def _ts_error_code_keys() -> dict[str, str]:
    src = _WS_ERRORS_TS.read_text(encoding="utf-8")
    start = src.index("export const WS_ERROR_CODE_KEYS")
    block = src[start : src.index("};", start)]
    return dict(re.findall(r'^\s*(\w+):\s*"([^"]+)",?$', block, re.MULTILINE))


def test_ws_error_codes_all_have_a_frontend_headline() -> None:
    """Every literal error code the WS handlers send has a row in
    ws-errors.ts WS_ERROR_CODE_KEYS, and every row's locale key exists in
    en.json — otherwise the user sees the raw code / the key with
    underscores instead of a sentence."""
    backend = _backend_error_codes()
    assert len(backend) >= 30, f"send_error scan looks broken: {sorted(backend)}"
    mapped = _ts_error_code_keys()
    assert mapped, "could not parse WS_ERROR_CODE_KEYS"
    missing = backend - set(mapped)
    assert not missing, f"backend error codes without a WS_ERROR_CODE_KEYS row: {sorted(missing)}"
    en_keys = set(json.loads((_LOCALES_DIR / "en.json").read_text(encoding="utf-8")))
    unknown_keys = {code: key for code, key in mapped.items() if key not in en_keys}
    assert not unknown_keys, f"WS_ERROR_CODE_KEYS points at locale keys missing from en.json: {unknown_keys}"


def test_ts_document_categories_match_python() -> None:
    from custom_components.maintenance_supporter.helpers.documents import DOC_CATEGORIES

    src = (_FRONTEND / "helpers" / "document-categories.ts").read_text(encoding="utf-8")
    m = re.search(r"export const CATEGORIES = \[([^\]]+)\]", src)  # `] as const;` — not the `];` _block expects
    assert m, "could not parse CATEGORIES in document-categories.ts"
    ts = _quoted_strings(m.group(1))
    assert ts == list(DOC_CATEGORIES), "document-categories.ts CATEGORIES drifted from documents.DOC_CATEGORIES"


def test_ts_reference_regex_matches_python() -> None:
    """helpers/reference.ts parseRef and helpers/reference_numbers.REF_PATTERN
    accept the same "8.3-2" grammar (#170) — a booklet printed with one
    parser must be searchable with the other."""
    from custom_components.maintenance_supporter.helpers.reference_numbers import REF_PATTERN

    src = (_FRONTEND / "helpers" / "reference.ts").read_text(encoding="utf-8")
    m = re.search(r"export function parseRef[\s\S]*?const m = /(.+?)/\.exec\(", src)
    assert m, "could not find the parseRef regex literal in reference.ts"
    assert m.group(1) == REF_PATTERN.pattern, "reference.ts parseRef regex drifted from reference_numbers.REF_PATTERN"


# ─── DRY round 4 (2026-09-26): field bounds + the archive ceiling ─────────


def _ts_range(src: str, name: str) -> tuple[float, float]:
    """``export const NAME: readonly [number, number] = [lo, hi];`` → (lo, hi)."""
    m = re.search(rf"export const {name}\b[^=]*=\s*\[(-?[\d.]+),\s*(-?[\d.]+)\]", src)
    assert m, f"{name} not found in setting-ranges.ts"
    return float(m.group(1)), float(m.group(2))


def _schema_ranges(validator: object) -> list[tuple[float, float]]:
    """Every vol.Range inside a (nested) voluptuous validator, as (min, max)."""
    import voluptuous as vol

    out: list[tuple[float, float]] = []
    if isinstance(validator, vol.Range):
        out.append((float(validator.min), float(validator.max)))
    elif isinstance(validator, vol.Schema):
        out.extend(_schema_ranges(validator.schema))
    elif isinstance(validator, dict):
        for v in validator.values():
            out.extend(_schema_ranges(v))
    elif isinstance(validator, (list, tuple)):
        for v in validator:
            out.extend(_schema_ranges(v))
    elif hasattr(validator, "validators"):
        for v in validator.validators:
            out.extend(_schema_ranges(v))
    return out


def test_ts_field_ranges_match_backend() -> None:
    """helpers/setting-ranges.ts holds the TS twins of the backend's field
    bounds — the adopt dialog's for_minutes max, the task dialog's offset
    clamp / EWA check / warning days, the part quantity ranges of the task,
    complete and history-edit dialogs, the seasonal override factor. Each
    surface had its own literal (DRY audit 2026-09-26); this pins every
    tuple to the Python source it mirrors."""
    from custom_components.maintenance_supporter.const import (
        ADAPTIVE_EWA_ALPHA_RANGE,
        COMPLETE_WHEN_FOR_MINUTES_RANGE,
        SCHEDULE_OFFSET_MAX_DAYS,
        TRIGGER_FIELD_RANGES,
    )
    from custom_components.maintenance_supporter.helpers.parts import MAX_CONSUME_QUANTITY, MAX_PART_STOCK
    from custom_components.maintenance_supporter.helpers.task_fields import WARNING_DAYS_RANGE
    from custom_components.maintenance_supporter.websocket import USED_PARTS_FIELD
    from custom_components.maintenance_supporter.websocket.tasks_actions import ws_complete_task

    src = _SETTING_RANGES_TS.read_text(encoding="utf-8")
    assert _ts_range(src, "TRIGGER_FOR_MINUTES_RANGE") == TRIGGER_FIELD_RANGES["trigger_for_minutes"]
    assert _ts_range(src, "COMPLETE_WHEN_FOR_MINUTES_RANGE") == COMPLETE_WHEN_FOR_MINUTES_RANGE
    assert _ts_range(src, "TRIGGER_TARGET_CHANGES_RANGE") == TRIGGER_FIELD_RANGES["trigger_target_changes"]
    assert _ts_range(src, "TRIGGER_DAYS_BEFORE_RANGE") == TRIGGER_FIELD_RANGES["trigger_days_before"]
    assert _ts_range(src, "TRIGGER_IDLE_DAYS_RANGE") == TRIGGER_FIELD_RANGES["trigger_idle_days"]
    m = re.search(r"export const SCHEDULE_OFFSET_MAX_DAYS = (\d+);", src)
    assert m and int(m.group(1)) == SCHEDULE_OFFSET_MAX_DAYS, "SCHEDULE_OFFSET_MAX_DAYS drifted from const.py"
    assert _ts_range(src, "EWA_ALPHA_RANGE") == ADAPTIVE_EWA_ALPHA_RANGE
    assert _ts_range(src, "WARNING_DAYS_RANGE") == WARNING_DAYS_RANGE

    # Quantities: the completion / history-edit schemas are the authority
    # (their vol.Range), the parts helper's caps must agree with them.
    part_qty = _ts_range(src, "PART_QTY_RANGE")
    assert part_qty in _schema_ranges(USED_PARTS_FIELD), f"PART_QTY_RANGE {part_qty} != the used_parts quantity schema"
    assert part_qty[1] == MAX_CONSUME_QUANTITY, "PART_QTY_RANGE max != parts.MAX_CONSUME_QUANTITY"
    schema = ws_complete_task._ws_schema  # type: ignore[attr-defined]
    validators = schema.schema if hasattr(schema, "schema") else schema
    restock_field = next(v for k, v in validators.items() if str(k) == "restock_quantity")
    restock = _ts_range(src, "RESTOCK_QTY_RANGE")
    assert restock in _schema_ranges(restock_field), f"RESTOCK_QTY_RANGE {restock} != task/complete restock_quantity"
    assert restock[1] == MAX_PART_STOCK, "RESTOCK_QTY_RANGE max != parts.MAX_PART_STOCK"

    # Seasonal override factor: checked inline in the WS handler — a literal
    # or a module-level name, both resolve against the module's namespace.
    from custom_components.maintenance_supporter.websocket import analysis as analysis_mod

    analysis = (_FRONTEND.parent / "websocket" / "analysis.py").read_text(encoding="utf-8")
    m = re.search(r"factor < ([\w.\[\]]+) or factor > ([\w.\[\]]+)", analysis)
    assert m, "seasonal override factor bound not found in websocket/analysis.py"
    namespace = vars(analysis_mod)
    bound = (float(eval(m.group(1), namespace)), float(eval(m.group(2), namespace)))  # repo source, trusted
    assert _ts_range(src, "SEASONAL_FACTOR_RANGE") == bound


def _photo_upload_bytes(name: str) -> int:
    """A ``export const NAME = a * b * c;`` byte constant of photo-upload.ts."""
    src = (_FRONTEND / "helpers" / "photo-upload.ts").read_text(encoding="utf-8")
    m = re.search(rf"export const {name} = ([\d\s*]+);", src)
    assert m, f"{name} not found in photo-upload.ts"
    value = 1
    for factor in m.group(1).split("*"):
        value *= int(factor.strip())
    return value


def test_ts_docs_archive_ceiling_matches_backend() -> None:
    """photo-upload.ts DOCS_ARCHIVE_MAX_BYTES names the limit in the
    archive import's "too large" message — it must be the import's real cap."""
    from custom_components.maintenance_supporter.helpers.doc_archive import MAX_ARCHIVE_BYTES

    assert _photo_upload_bytes("DOCS_ARCHIVE_MAX_BYTES") == MAX_ARCHIVE_BYTES, (
        "photo-upload.ts DOCS_ARCHIVE_MAX_BYTES drifted from doc_archive.MAX_ARCHIVE_BYTES"
    )


def test_ts_document_limit_matches_backend_and_message() -> None:
    """#209: the frontend refuses a file over DOC_MAX_BYTES before sending it,
    so it must be the upload view's real limit; and the "too large" message
    names that limit in every language ("max 25 MB")."""
    from custom_components.maintenance_supporter.helpers.documents import MAX_DOC_BYTES

    assert _photo_upload_bytes("DOC_MAX_BYTES") == MAX_DOC_BYTES, (
        "photo-upload.ts DOC_MAX_BYTES drifted from documents.MAX_DOC_BYTES"
    )
    megabytes = str(MAX_DOC_BYTES // (1024 * 1024))
    for path in sorted(_LOCALES_DIR.glob("*.json")):
        message = json.loads(path.read_text(encoding="utf-8"))["doc_too_large"]
        assert re.search(rf"(?<!\d){megabytes}(?!\d)", message), f"{path.name}: doc_too_large does not name {megabytes} MB: {message}"


def test_ts_mirror_list_cap_matches_backend() -> None:
    """#231: Settings → General stops offering default to-do lists at the cap
    the backend sanitiser keeps (a sixth tick would be dropped silently)."""
    from custom_components.maintenance_supporter.const import MAX_MIRROR_TODO_LISTS

    # Both pickers take it from helpers/mirror-lists.ts (DRY audit 2026-10-30).
    path = _SETTINGS_VIEW_TS.parent.parent / "helpers" / "mirror-lists.ts"
    m = re.search(r"export const MAX_MIRROR_TODO_LISTS = (\d+);", path.read_text(encoding="utf-8"))
    assert m and int(m.group(1)) == MAX_MIRROR_TODO_LISTS, "mirror-lists.ts MAX_MIRROR_TODO_LISTS drifted from const.py"


def test_ts_trigger_state_cap_matches_backend() -> None:
    """#167 follow-up: the task dialog takes as many From / To states per side
    as the WebSocket validation does (a ninth would be refused on save)."""
    from custom_components.maintenance_supporter.const import MAX_TRIGGER_STATES

    src = (_FRONTEND / "helpers" / "state-list.ts").read_text(encoding="utf-8")
    m = re.search(r"export const MAX_TRIGGER_STATES = (\d+);", src)
    assert m and int(m.group(1)) == MAX_TRIGGER_STATES, "state-list.ts MAX_TRIGGER_STATES drifted from const.py"


def test_ts_notification_languages_match_backend() -> None:
    """#251: the panel offers exactly the notification tables' languages, each
    by the name the options flow shows, in the same order."""
    from custom_components.maintenance_supporter.const import NOTIFICATION_LANGUAGE_AUTO, NOTIFICATION_LANGUAGE_NAMES

    src = (_FRONTEND / "helpers" / "notification-languages.ts").read_text(encoding="utf-8")
    block = _block(src, "export const NOTIFICATION_LANGUAGES")
    pairs = re.findall(r'\["([^"]+)", "([^"]+)"\]', block)
    assert pairs == list(NOTIFICATION_LANGUAGE_NAMES.items()), "notification-languages.ts drifted from const.NOTIFICATION_LANGUAGE_NAMES"
    assert f'NOTIFICATION_LANGUAGE_AUTO = "{NOTIFICATION_LANGUAGE_AUTO}"' in src


def test_ts_notification_text_placeholders_and_caps_match_backend() -> None:
    """#252: the dialog lists the placeholders the manager fills, and cuts the
    texts where the sanitiser does."""
    from custom_components.maintenance_supporter.const import (
        MAX_NOTIFICATION_TEXT_MESSAGE_LENGTH,
        MAX_NOTIFICATION_TEXT_TITLE_LENGTH,
        NOTIFICATION_TEXT_PLACEHOLDERS,
    )

    src = (_FRONTEND / "helpers" / "notification-texts.ts").read_text(encoding="utf-8")
    start = src.index("export const NOTIFICATION_TEXT_PLACEHOLDERS")
    block = src[start : src.index("};", start)]
    ts = {kind: re.findall(r'"([^"]+)"', names) for kind, names in re.findall(r"(\w+): \[([^\]]*)\]", block)}
    assert ts == {k: list(v) for k, v in NOTIFICATION_TEXT_PLACEHOLDERS.items()}, "notification-texts.ts placeholders drifted from const.py"
    assert list(ts) == list(NOTIFICATION_TEXT_PLACEHOLDERS), "kinds in the same order"
    assert f"MAX_NOTIFICATION_TEXT_TITLE_LENGTH = {MAX_NOTIFICATION_TEXT_TITLE_LENGTH};" in src
    assert f"MAX_NOTIFICATION_TEXT_MESSAGE_LENGTH = {MAX_NOTIFICATION_TEXT_MESSAGE_LENGTH};" in src


# The stored task fields the trace never names: written by the integration,
# not by an edit (an id, the history, a cycle's runtime state, the archive,
# the pause), or the template's own bookkeeping (helpers/task_apply).
_TRACE_UNLABELLED = frozenset(
    {
        "id",
        "object_id",
        "created_at",
        "ref_no",
        "origin",
        "history",
        "last_planned_due",
        "planned_day",
        "phase_cursor",
        "checklist_progress",
        "battery_replacements",
        "battery_low_latch",
        "battery_installed_cells",
        "next_history_ref",
        "part_ref",
        "battery_fleet_task",
        "archived_at",
        "archived_reason",
        "paused_at",
        "paused_until",
        "paused_for",  # D#321: the task a pause waits for, set by a failed result
    }
)


def test_ts_trace_labels_every_edited_task_field() -> None:
    """DRY audit 2026-11-07 (FE7-B7): the trace names a changed field by the
    dialog's label; a stored field without one read as "other settings" (the
    Done-when, notification and entity-name edits did). Every StoredTask key
    is labelled or listed above, and every label is a locale key."""
    from custom_components.maintenance_supporter.models.shapes import StoredTask

    src = (_FRONTEND / "helpers" / "task-trace.ts").read_text(encoding="utf-8")
    block = re.search(r"export const FIELD_LABELS: Record<string, string> = \{(.*?)\n\};", src, re.S)
    assert block, "FIELD_LABELS not found in task-trace.ts"
    labels = dict(re.findall(r"^\s*([a-z_]+): \"([a-z0-9_]+)\",", block.group(1), re.M))
    assert len(labels) > 30
    stored = set(StoredTask.__annotations__)
    missing = sorted(stored - set(labels) - _TRACE_UNLABELLED)
    assert not missing, f"stored task fields the trace calls 'other settings': {missing}"
    stray = sorted(set(labels) - stored)
    assert not stray, f"FIELD_LABELS names fields a task does not store: {stray}"
    unknown = sorted(set(_TRACE_UNLABELLED) - stored)
    assert not unknown, f"_TRACE_UNLABELLED names fields a task does not store: {unknown}"
    en = json.loads((_LOCALES_DIR / "en.json").read_text(encoding="utf-8"))
    no_text = sorted(f"{f} → {k}" for f, k in labels.items() if k not in en)
    assert not no_text, f"FIELD_LABELS keys missing from en.json: {no_text}"


def test_ts_settings_fallback_features_are_the_server_defaults() -> None:
    """DRY audit 2026-11-07 (X7-A3): a card or dialog whose settings read
    fails runs on FALLBACK_SETTINGS. Its features said the new look was off,
    the server's default is on: the classic look came up on a failed read.
    The look is no feature any more (2.127.0): the server still sends
    ``beta_editor: true`` for browser tabs on an older bundle, the panel
    reads past it."""
    from custom_components.maintenance_supporter.websocket.dashboard import _build_full_settings

    src = (_FRONTEND / "helpers" / "settings-cache.ts").read_text(encoding="utf-8")
    block = re.search(r"export const FALLBACK_SETTINGS: SettingsCache = \{.*?features: \{(.*?)\},", src, re.S)
    assert block, "FALLBACK_SETTINGS.features not found in settings-cache.ts"
    fallback = {k: v == "true" for k, v in re.findall(r"([a-z_]+): (true|false)", block.group(1))}
    server = dict(_build_full_settings({})["features"])
    assert server.pop("beta_editor") is True
    assert fallback == server


# ─── DRY audit 2026-11-07 (X7-B2..B7): twins that nothing held together ────


def test_language_codes_read_as_the_panel_reads_them() -> None:
    """language-code-vectors.test.ts checks normLang against the same vectors."""
    from custom_components.maintenance_supporter.helpers.i18n import normalize_language_code

    vectors = json.loads((_FRONTEND / "__tests__" / "fixtures" / "language-code-vectors.json").read_text(encoding="utf-8"))["vectors"]
    assert len(vectors) > 5
    for v in vectors:
        assert normalize_language_code(v["code"]) == v["expected"], v["code"]


def test_ts_template_review_knows_the_template_fields() -> None:
    """The fields a template's improvement can change: the review panel
    labels each, the server words each in the task's history."""
    from custom_components.maintenance_supporter.helpers.template_fingerprint import FIELDS
    from custom_components.maintenance_supporter.websocket.template_updates import _FIELD_WORDS

    src = (_FRONTEND / "components" / "template-updates.ts").read_text(encoding="utf-8")
    block = re.search(r"const FIELD_LABELS: Record<Field, string> = \{(.*?)\};", src, re.S)
    assert block
    assert set(re.findall(r"^\s*([a-z_]+):", block.group(1), re.M)) == set(FIELDS) == set(_FIELD_WORDS)


def test_ts_trace_knows_every_event_kind_and_done_when_result() -> None:
    from custom_components.maintenance_supporter.helpers.task_trace import DONE_WHEN_RESULTS, TRACE_KINDS

    src = (_FRONTEND / "helpers" / "task-trace.ts").read_text(encoding="utf-8")
    body = src[src.index("export function eventItem(") : src.index("/** A stored task field")]
    assert set(re.findall(r'^\s*case "([a-z_]+)":', body, re.M)) == set(TRACE_KINDS)
    block = re.search(r"const DONE_WHEN_KEYS: Record<string, string> = \{(.*?)\};", src, re.S)
    assert block
    assert set(re.findall(r"^\s*([a-z_]+):", block.group(1), re.M)) == set(DONE_WHEN_RESULTS)


def test_ts_title_prefix_field_takes_what_the_server_keeps() -> None:
    from custom_components.maintenance_supporter.const import MAX_NOTIFICATION_TITLE_PREFIX_LENGTH

    m = re.search(r'class="notify-title-prefix"[^>]*maxlength="(\d+)"', _settings_view_source())
    assert m, "the title-prefix input lost its maxlength"
    assert int(m.group(1)) == MAX_NOTIFICATION_TITLE_PREFIX_LENGTH


def test_ts_trigger_change_has_the_keys_a_firing_writes() -> None:
    """A state rule's firing names its transition (from, to), its sensor
    (entity) and an update entity's versions (installed, latest); its
    automatic completion the state it went back to (state). The history and
    the trace read them by those names, and an import keeps exactly these
    (websocket/io.py)."""
    from unittest.mock import MagicMock

    from custom_components.maintenance_supporter.entity.triggers.base_trigger import update_versions
    from custom_components.maintenance_supporter.websocket.io import _TRIGGER_CHANGE_KEYS

    state = MagicMock(entity_id="update.core", attributes={"installed_version": "1", "latest_version": "2"})
    assert {"from", "to", "entity", "state", *update_versions(state)} == set(_TRIGGER_CHANGE_KEYS)
    src = (_FRONTEND / "types.ts").read_text(encoding="utf-8")
    m = re.search(r"trigger_change\?: \{([^}]*)\}", src)
    assert m
    assert set(re.findall(r"([a-z_]+)\?:", m.group(1))) == set(_TRIGGER_CHANGE_KEYS)


# ─── DRY round 6 leftovers (2026-11-07): codes the frontend reads ──────────

_PKG_DIR = _FRONTEND.parent
_RAISED_KEY_RE = re.compile(r'ServiceValidationError\([^)]*?translation_key="([a-z_]+)"', re.S)


# The coordinator is cut into coordinator*.py parts; a refusal is raised in
# the lifecycle part or in the shared base.
_COORDINATOR_PARTS = tuple(sorted(path.name for path in _PKG_DIR.glob("coordinator*.py")))


def _raised_translation_keys(*modules: str) -> set[str]:
    keys: set[str] = set()
    for name in modules:
        keys |= set(_RAISED_KEY_RE.findall((_PKG_DIR / name).read_text(encoding="utf-8")))
    return keys


def test_quick_complete_opens_the_dialog_on_codes_the_server_sends() -> None:
    """quick-complete.ts NEEDS_DIALOG: the refusals the card, the dialog and
    the panel answer with the completion dialog. The panel kept its own
    list; a renamed translation key turned the dialog into an error (DRY
    audit 2026-10-30, X6-B3)."""
    src = (_FRONTEND / "helpers" / "quick-complete.ts").read_text(encoding="utf-8")
    m = re.search(r"export const NEEDS_DIALOG = new Set\(\[([^\]]+)\]\)", src)
    assert m, "NEEDS_DIALOG not found in quick-complete.ts"
    codes = set(_quoted_strings(m.group(1)))
    sent = _backend_error_codes() | _raised_translation_keys(*_COORDINATOR_PARTS)
    assert codes and codes <= sent, f"codes the server never sends: {sorted(codes - sent)}"
    panel = _panel_source()
    assert '"completion_details_required"' not in panel, "the panel keeps no list of its own"


def test_a_raised_refusal_has_its_words() -> None:
    """A refusal relayed with send_exception_error is coded by its
    translation key (completion_details_required, task_inactive, ...): the
    WS code scan above only reads literal codes. Each key the completion,
    skip, reset, postpone and purchase paths raise has its translated
    message, or the panel shows the raw English text (DRY audit 2026-10-30,
    X6-B4)."""
    strings = json.loads((_PKG_DIR / "strings.json").read_text(encoding="utf-8"))
    exceptions = set(strings.get("exceptions") or {})
    raised = _raised_translation_keys(*_COORDINATOR_PARTS, "parts_runtime.py")
    assert len(raised) >= 8, f"raise scan looks broken: {sorted(raised)}"
    missing = raised - exceptions
    assert not missing, f"raised without a strings.json exceptions entry: {sorted(missing)}"
    fallbacks = set()
    for path in _WEBSOCKET_DIR.glob("*.py"):
        fallbacks |= set(re.findall(r'send_exception_error\(connection, msg\["id"\], err, "([a-z_]+)"\)', path.read_text(encoding="utf-8")))
    assert fallbacks and fallbacks <= exceptions | set(_ts_error_code_keys()), sorted(fallbacks - exceptions)


def _ts_wire_paths(src: str, interface: str) -> set[str]:
    """The dotted property paths of an ``export interface`` with nested
    object types ("general.row_action_style")."""
    start = re.search(rf"export interface {interface}\b[^{{]*\{{", src)
    assert start, interface
    paths: set[str] = set()
    stack: list[str] = []
    depth, statement = 1, ""
    for ch in src[start.end() :]:
        if ch == "{":
            prop = re.match(r"\s*(\w+)\??\s*:", statement)
            stack.append(prop.group(1) if prop else "")
            depth += 1
            statement = ""
            continue
        if ch == "}":
            # The last property before the brace has no ";".
            prop = re.match(r"\s*(\w+)\??\s*:", statement)
            if prop:
                paths.add(".".join([*filter(None, stack), prop.group(1)]))
            depth -= 1
            if depth == 0:
                break
            if stack:
                stack.pop()
            statement = ""
            continue
        if ch in ";\n,":
            prop = re.match(r"\s*(\w+)\??\s*:", statement)
            if prop:
                paths.add(".".join([*filter(None, stack), prop.group(1)]))
            statement = ""
            continue
        statement += ch
    return paths


def test_ts_settings_reads_paths_the_server_sends() -> None:
    """parseSettings reads ``SettingsWire``: a key moved or renamed on the
    server fell back to the default without a word (DRY audit 2026-10-30,
    X6-B5). The defaults FALLBACK_SETTINGS holds are the server's."""
    from custom_components.maintenance_supporter.websocket.dashboard import _build_full_settings

    src = (_FRONTEND / "helpers" / "settings-cache.ts").read_text(encoding="utf-8")
    server = _build_full_settings({})
    paths = _ts_wire_paths(src, "SettingsWire")
    assert {"general.row_action_style", "budget.parts_cost_mode", "features"} <= paths, f"SettingsWire parse looks broken: {sorted(paths)}"
    missing = []
    for path in sorted(paths):
        node: object = server
        for part in path.split("."):
            if not isinstance(node, dict) or part not in node:
                missing.append(path)
                break
            node = node[part]
    assert not missing, f"settings-cache.ts reads paths the server does not send: {missing}"
    fallback = re.search(r"export const FALLBACK_SETTINGS: SettingsCache = \{(.*?)\n\};", src, re.S)
    assert fallback, "FALLBACK_SETTINGS not found"
    body = fallback.group(1)
    assert re.search(rf"defaultWarningDays: {server['general']['default_warning_days']},", body)
    assert f'partsCostMode: "{server["budget"]["parts_cost_mode"]}",' in body


def test_ts_row_styles_and_cost_modes_are_the_backends() -> None:
    """The row action styles the settings offer (#145) and the two ways a
    part counts (#104): each side kept its own list and nothing compared
    them (DRY audit 2026-10-30, X6-B6 / X6-B7)."""
    from custom_components.maintenance_supporter.const import PARTS_COST_MODES, ROW_ACTION_STYLES

    cache = (_FRONTEND / "helpers" / "settings-cache.ts").read_text(encoding="utf-8")
    m = re.search(r"export const ROW_ACTION_STYLES = \[([^\]]+)\]", cache)
    assert m, "ROW_ACTION_STYLES not found in settings-cache.ts"
    assert _quoted_strings(m.group(1)) == list(ROW_ACTION_STYLES)
    cost = (_FRONTEND / "helpers" / "parts-cost.ts").read_text(encoding="utf-8")
    m = re.search(r"export type PartsCostMode = ([^;]+);", cost)
    assert m, "PartsCostMode not found in parts-cost.ts"
    assert set(_quoted_strings(m.group(1))) == set(PARTS_COST_MODES)


def test_twin_rules_read_as_the_panel_reads_them() -> None:
    """twin-rules-vectors.test.ts checks the TS side against the same vectors
    (DRY audit 2026-10-30, X6-B8 / X6-B10 / X6-B13)."""
    from custom_components.maintenance_supporter.helpers.assignees import task_user_ids
    from custom_components.maintenance_supporter.helpers.completion_requirements import quick_complete_on
    from custom_components.maintenance_supporter.helpers.todo_mirror import mirror_lists

    vectors = json.loads((_FRONTEND / "__tests__" / "fixtures" / "twin-rules-vectors.json").read_text(encoding="utf-8"))
    for c in vectors["mirror_lists"]:
        assert mirror_lists(c["task"], c["defaults"], c.get("object_lists", []), c.get("people")) == c["lists"], c
    for c in vectors["task_user_ids"]:
        assert task_user_ids(c["task"]) == c["ids"], c
    for c in vectors["quick_complete_on"]:
        assert quick_complete_on(c["task"]) is c["on"], c



def test_ts_completion_results_match_backend() -> None:
    """D#321: the complete dialog offers the answers the server stores, in
    the order it asks them; the history entry's type names the same two, and
    each has its text."""
    from custom_components.maintenance_supporter.const import CompletionResult
    from custom_components.maintenance_supporter.helpers.result_check import COMPLETION_RESULTS

    src = (_FRONTEND / "helpers" / "result-check.ts").read_text(encoding="utf-8")
    m = re.search(r"export const COMPLETION_RESULTS: readonly CompletionResult\[\] = \[([^\]]*)\]", src)
    assert m, "COMPLETION_RESULTS not found in result-check.ts"
    assert _quoted_strings(m.group(1)) == list(COMPLETION_RESULTS) == [r.value for r in CompletionResult]
    union = re.search(r"export type CompletionResult = ([^;]+);", src)
    assert union, "CompletionResult not found in result-check.ts"
    assert _quoted_strings(union.group(1)) == list(COMPLETION_RESULTS)
    types = (_FRONTEND / "types.ts").read_text(encoding="utf-8")
    entry = re.search(r"^  result\?: ([^;]+);", types, re.M)
    assert entry, "HistoryEntry.result not found in types.ts"
    assert _quoted_strings(entry.group(1)) == list(COMPLETION_RESULTS)
    labels = re.search(r"export const RESULT_LABELS: Record<CompletionResult, string> = \{(.*?)\};", src, re.S)
    assert labels, "RESULT_LABELS not found in result-check.ts"
    keys = dict(re.findall(r"([a-z_]+): \"([a-z_]+)\"", labels.group(1)))
    assert list(keys) == list(COMPLETION_RESULTS)
    en = json.loads((_LOCALES_DIR / "en.json").read_text(encoding="utf-8"))
    assert all(en.get(key) for key in keys.values()), keys
