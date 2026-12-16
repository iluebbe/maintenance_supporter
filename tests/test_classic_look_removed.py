"""The classic look is gone (2.127.0), and with it the switch between the two
looks (``advanced_beta_editor_visible``). An install that had the classic
look on still carries the key: in its entry's options, in its backups, in a
browser tab that runs an older bundle. Each of them is read past it, with no
error, and nothing the household chose changes on the way."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import (
    CONF_ADVANCED_BETA_EDITOR,
    CONF_ADVANCED_BUDGET,
    CONF_DEFAULT_WARNING_DAYS,
    CONF_QUIET_HOURS_ENABLED,
    CONF_ROW_ACTION_STYLE,
    CONF_TASKS,
    DOMAIN,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.export import build_settings_export
from custom_components.maintenance_supporter.helpers.settings_registry import (
    ALLOWED_SETTING_KEYS,
    RETIRED_SETTING_KEYS,
    shown_row_action_style,
)
from custom_components.maintenance_supporter.helpers.task_trace import get_trace
from custom_components.maintenance_supporter.websocket.dashboard import ws_get_settings, ws_update_global_settings
from custom_components.maintenance_supporter.websocket.io import ws_import_json
from custom_components.maintenance_supporter.websocket.tasks import ws_task_trace

from .conftest import (
    TASK_ID_1,
    assert_ws_success,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)
from .test_settings_flow_parity import _open_step

_COMPONENT = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"

#: What an install with the classic look had stored.
CLASSIC = {CONF_ADVANCED_BETA_EDITOR: False}


async def _settings(hass: HomeAssistant) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(ws_get_settings, hass, conn, {"id": 1, "type": f"{DOMAIN}/settings"})
    return assert_ws_success(conn)


def test_the_switch_is_no_setting_any_more() -> None:
    assert CONF_ADVANCED_BETA_EDITOR not in ALLOWED_SETTING_KEYS
    assert CONF_ADVANCED_BETA_EDITOR in RETIRED_SETTING_KEYS
    assert not RETIRED_SETTING_KEYS & set(ALLOWED_SETTING_KEYS), "a retired key is in no table"


# ─── an entry that had the classic look on ───────────────────────────────


@pytest.mark.parametrize("where", ["options", "data"])
async def test_an_install_with_the_classic_look_loads(hass: HomeAssistant, where: str) -> None:
    g = make_global_entry(hass, **({"options": dict(CLASSIC)} if where == "options" else {"extra_data": dict(CLASSIC)}))
    assert await setup_integration(hass, g) is not False
    settings = await _settings(hass)
    # A browser tab on an older bundle picks its look from this flag: true
    # keeps it on the look this version has.
    assert settings["features"]["beta_editor"] is True


async def test_the_options_flow_does_not_offer_the_switch_and_saves(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, options=dict(CLASSIC))
    await setup_integration(hass, g)
    result = await _open_step(hass, g.entry_id, "advanced_features")
    fields = {str(marker) for marker in result["data_schema"].schema}
    assert CONF_ADVANCED_BETA_EDITOR not in fields
    assert CONF_ADVANCED_BUDGET in fields, "the other switches are there"
    await hass.config_entries.options.async_configure(result["flow_id"], {CONF_ADVANCED_BUDGET: True})
    assert g.options[CONF_ADVANCED_BUDGET] is True


# ─── Complete / Skip on the task rows ────────────────────────────────────


def test_rows_show_buttons_while_nobody_chose() -> None:
    assert shown_row_action_style({}) == "buttons_compact"
    # What the classic look had stored says nothing about the rows now.
    assert shown_row_action_style(dict(CLASSIC)) == "buttons_compact"


@pytest.mark.parametrize("style", ["buttons", "buttons_compact"])
def test_a_stored_row_style_stays_what_it_is(style: str) -> None:
    assert shown_row_action_style({CONF_ROW_ACTION_STYLE: style}) == style
    assert shown_row_action_style({**CLASSIC, CONF_ROW_ACTION_STYLE: style}) == style


async def test_the_buttons_of_a_classic_install_are_kept(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, options={**CLASSIC, CONF_ROW_ACTION_STYLE: "buttons"})
    await setup_integration(hass, g)
    general = (await _settings(hass))["general"]
    assert general["row_action_style"] == "buttons"
    assert g.options[CONF_ROW_ACTION_STYLE] == "buttons"


async def test_a_classic_install_that_never_chose_stores_no_choice(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, options=dict(CLASSIC))
    await setup_integration(hass, g)
    assert (await _settings(hass))["general"]["row_action_style"] == "buttons_compact"
    assert CONF_ROW_ACTION_STYLE not in g.options, "loading stores no choice"


# ─── the task trace ──────────────────────────────────────────────────────


async def test_a_classic_install_records_traces_now(hass: HomeAssistant) -> None:
    """The trace was recorded only while the new look was on."""
    g = make_global_entry(hass, extra_data={**CLASSIC, CONF_QUIET_HOURS_ENABLED: False})
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(interval_days=30)})
    await setup_integration(hass, g, obj)
    hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY].snooze_task(obj.entry_id, TASK_ID_1)
    await hass.async_block_till_done()

    trace = get_trace(hass)
    assert trace is not None
    assert [e["kind"] for e in trace.events(obj.entry_id, TASK_ID_1)] == ["snoozed"]

    conn = make_ws_connection()
    await call_ws_handler(
        ws_task_trace, hass, conn, {"id": 1, "type": f"{DOMAIN}/task/trace", "entry_id": obj.entry_id, "task_id": TASK_ID_1}
    )
    answer = assert_ws_success(conn)
    assert answer["enabled"] is True
    assert [e["kind"] for e in answer["events"]] == ["snoozed"]


# ─── a write from a browser tab on an older bundle ───────────────────────


async def _write(hass: HomeAssistant, settings: dict[str, Any]) -> Any:
    conn = make_ws_connection()
    await call_ws_handler(ws_update_global_settings, hass, conn, {"id": 2, "type": f"{DOMAIN}/global/update", "settings": settings})
    return conn


@pytest.mark.parametrize("value", [True, False])
async def test_the_old_switch_flipped_in_an_old_tab_is_answered_without_an_error(hass: HomeAssistant, value: bool) -> None:
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    conn = await _write(hass, {CONF_ADVANCED_BETA_EDITOR: value})
    answer = assert_ws_success(conn)
    assert answer["features"]["beta_editor"] is True
    assert CONF_ADVANCED_BETA_EDITOR not in g.options, "nothing is stored for it"


async def test_the_old_switch_beside_a_real_setting_stores_the_setting_only(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    conn = await _write(hass, {CONF_ADVANCED_BETA_EDITOR: False, CONF_DEFAULT_WARNING_DAYS: 9})
    assert_ws_success(conn)
    assert g.options[CONF_DEFAULT_WARNING_DAYS] == 9
    assert CONF_ADVANCED_BETA_EDITOR not in g.options


async def test_a_write_of_nothing_known_is_still_an_error(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    conn = await _write(hass, {"no_such_setting": True})
    conn.send_error.assert_called_once()
    assert conn.send_error.call_args[0][1] == "invalid_input"


# ─── backups ─────────────────────────────────────────────────────────────


@pytest.mark.parametrize("fmt", ["json", "yaml"])
async def test_a_backup_of_a_classic_install_imports(hass: HomeAssistant, fmt: str) -> None:
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    backup = {
        "version": 1,
        "global_settings": {CONF_ADVANCED_BETA_EDITOR: False, CONF_ROW_ACTION_STYLE: "buttons", CONF_DEFAULT_WARNING_DAYS: 11},
        "objects": [{"object": {"name": "Boiler"}, "tasks": [{"name": "Descale", "schedule_type": "time_based", "interval_days": 90}]}],
    }
    if fmt == "yaml":
        import yaml

        content = yaml.safe_dump(backup)
    else:
        content = json.dumps(backup)
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 3, "type": f"{DOMAIN}/json/import", "json_content": content})
    answer = assert_ws_success(conn)

    assert [o["name"] for o in answer["imported"]] == ["Boiler"]
    assert g.options[CONF_ROW_ACTION_STYLE] == "buttons", "the choice in the backup is kept"
    assert g.options[CONF_DEFAULT_WARNING_DAYS] == 11
    assert CONF_ADVANCED_BETA_EDITOR not in g.options, "the retired key is not carried over"
    entry = hass.config_entries.async_get_entry(answer["imported"][0]["entry_id"])
    assert entry is not None and len(entry.data[CONF_TASKS]) == 1


async def test_a_backup_made_now_leaves_the_key_out(hass: HomeAssistant) -> None:
    g = make_global_entry(hass, options={**CLASSIC, CONF_ROW_ACTION_STYLE: "buttons"})
    await setup_integration(hass, g)
    exported = build_settings_export(hass)["global_settings"]
    assert CONF_ADVANCED_BETA_EDITOR not in exported
    assert exported[CONF_ROW_ACTION_STYLE] == "buttons"


# ─── nothing left to translate ───────────────────────────────────────────


def test_no_text_of_the_switch_is_left() -> None:
    files = [_COMPONENT / "strings.json", *sorted((_COMPONENT / "translations").glob("*.json"))]
    assert len(files) > 20
    for path in files:
        assert CONF_ADVANCED_BETA_EDITOR not in path.read_text(encoding="utf-8"), path.name
    locales = sorted((_COMPONENT / "frontend-src" / "locales").glob("*.json"))
    assert len(locales) > 20
    for path in locales:
        keys = json.loads(path.read_text(encoding="utf-8"))
        gone = {"feat_beta_editor", "feat_beta_editor_desc", "feat_beta_editor_leaving", "beta_trace_off"}
        assert not gone & set(keys), path.name


# ─── nothing left to switch in the frontend ──────────────────────────────

# The retired switch's names. Where one of them may still stand, and why:
_LOOK_NAMES = {
    "betaUi": (),
    "setBetaUi": (),
    "setBetaUiDefault": (),
    "onBetaUiChange": (),
    "betaWith": (),
    "ms-beta-ui-changed": (),
    "helpers/beta-ui": (),
    "betaEditor": (),
    # Asserted absent from the page.
    "__msBetaUi": ("__tests__/field-wrappers-ha.test.ts",),
    # The server still sends the key for tabs on an older bundle: the parser
    # drops it, and tests feed it in (or look for it) to pin that. The
    # vectors name the stored option, which contains the word.
    "beta_editor": (
        "helpers/settings-cache.ts",
        "__tests__/_test-utils.ts",
        "__tests__/row-actions-default.test.ts",
        "__tests__/bug-audit-2026-11-08.test.ts",
        "__tests__/skeleton-from-cache.test.ts",
        "__tests__/fixtures/row-action-style-vectors.json",
    ),
    "advanced_beta_editor_visible": ("__tests__/fixtures/row-action-style-vectors.json",),
}


def test_the_frontend_has_no_switch_between_two_looks() -> None:
    """The plan's clean sweep: with the classic look gone, nothing in the
    frontend sources or their tests asks which look is on. A new use of one
    of these names is a second look coming back through a side door."""
    src = _COMPONENT / "frontend-src"
    files = [
        p
        for p in src.rglob("*")
        if p.is_file() and p.suffix in {".ts", ".json", ".mjs", ".js"} and "node_modules" not in p.parts and "locales" not in p.parts and "dist-ds" not in p.parts
    ]
    assert len(files) > 400, "the sweep found the sources"
    assert not (src / "helpers" / "beta-ui.ts").exists()
    found: list[str] = []
    for path in files:
        rel = path.relative_to(src).as_posix()
        if rel in {"package-lock.json", "package.json"}:
            continue
        text = path.read_text(encoding="utf-8")
        for name, allowed in _LOOK_NAMES.items():
            if name in text and rel not in allowed:
                found.append(f"{rel}: {name}")
    assert not found, "\n".join(found)
    # Each exception still exists: a stale entry here would hide a real hit.
    for name, allowed in _LOOK_NAMES.items():
        for rel in allowed:
            assert name in (src / rel).read_text(encoding="utf-8"), f"{rel} no longer mentions {name}: drop the exception"
