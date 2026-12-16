"""Row-action style setting (#145).

Task rows show Complete / Skip as HA buttons. The style is a global setting:
``buttons_compact`` (round buttons without text on phones, the default) or
``buttons`` (labelled everywhere). Until 2.127.0 there was a third style,
plain icons, and from 2.116.0 on it was what rows showed while nobody had
chosen one; a one-time panel banner told existing installs about the buttons.
Pinned here: what a stored "icons" reads as, that nobody can store it any
more, that the options form and the settings answer show the same style, and
that the banner's flag is neither raised nor refused.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter import async_migrate_entry
from custom_components.maintenance_supporter.const import (
    CONF_DEFAULT_WARNING_DAYS,
    CONF_ROW_ACTION_STYLE,
    CONF_TASKS,
    DEFAULT_ROW_ACTION_STYLE,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    ROW_ACTION_STYLES,
)
from custom_components.maintenance_supporter.helpers.settings_registry import shown_row_action_style
from custom_components.maintenance_supporter.websocket.dashboard import (
    ws_get_settings,
    ws_update_global_settings,
)

from .conftest import (
    TASK_ID_1,
    build_global_entry_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_ws_connection,
    setup_integration,
)


def _global(minor: int) -> MockConfigEntry:
    return make_global_entry(None, minor_version=minor)


#: The flag of the banner that is gone (2.127.0).
NOTICE = "row_action_notice_pending"


async def test_the_migration_to_minor_6_raises_no_banner_flag(hass: HomeAssistant) -> None:
    """5 → 6 used to set the flag; the number stays, the flag does not."""
    entry = _global(5)
    entry.add_to_hass(hass)
    assert await async_migrate_entry(hass, entry) is True
    refreshed = hass.config_entries.async_get_entry(entry.entry_id)
    assert refreshed is not None
    assert refreshed.minor_version == 6
    assert NOTICE not in refreshed.options and CONF_ROW_ACTION_STYLE not in refreshed.options


async def test_an_object_entry_migrates_to_minor_6(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(
        version=1, minor_version=5, domain=DOMAIN, title="Pool Pump",
        data=build_object_entry_data(tasks={TASK_ID_1: build_task_data()}),
        source="user", unique_id="maintenance_supporter_ras_obj",
    )
    entry.add_to_hass(hass)
    assert await async_migrate_entry(hass, entry) is True
    refreshed = hass.config_entries.async_get_entry(entry.entry_id)
    assert refreshed is not None
    assert refreshed.minor_version == 6
    assert TASK_ID_1 in refreshed.data[CONF_TASKS]


async def _general(hass: HomeAssistant) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(ws_get_settings, hass, conn, {"id": 1, "type": "maintenance_supporter/settings"})
    general: dict[str, Any] = conn.send_result.call_args[0][1]["general"]
    return general


@pytest.mark.parametrize(
    ("options", "shown"),
    [
        ({}, "buttons_compact"),
        ({CONF_ROW_ACTION_STYLE: "icons"}, "buttons_compact"),
        ({CONF_ROW_ACTION_STYLE: "icons", NOTICE: True}, "buttons_compact"),
        ({CONF_ROW_ACTION_STYLE: "buttons"}, "buttons"),
    ],
)
async def test_the_settings_answer_names_a_style_that_exists(hass: HomeAssistant, options: dict[str, Any], shown: str) -> None:
    entry = _global(6)
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(entry, options={**entry.data, **options})
    await setup_integration(hass, entry)
    general = await _general(hass)
    assert general["row_action_style"] == shown
    assert NOTICE not in general
    # A browser tab from before the update draws icons when it reads that
    # nobody chose a style; without the field it takes the style above.
    assert "row_action_style_set" not in general


async def test_update_takes_the_two_styles_and_refuses_the_one_that_is_gone(hass: HomeAssistant) -> None:
    entry = _global(6)
    entry.add_to_hass(hass)
    await setup_integration(hass, entry)

    async def update(settings: dict[str, Any]) -> Any:
        conn = make_ws_connection()
        await call_ws_handler(
            ws_update_global_settings, hass, conn,
            {"id": 1, "type": "maintenance_supporter/global/update", "settings": settings},
        )
        return conn

    assert ROW_ACTION_STYLES == ("buttons_compact", "buttons") and DEFAULT_ROW_ACTION_STYLE == "buttons_compact"
    for style in ROW_ACTION_STYLES:
        conn = await update({CONF_ROW_ACTION_STYLE: style})
        assert conn.send_result.call_args[0][1]["general"]["row_action_style"] == style
    for gone in ("icons", "neon"):
        conn = await update({CONF_ROW_ACTION_STYLE: gone})
        assert conn.send_error.called and conn.send_error.call_args[0][1] == "invalid_input"
        assert entry.options[CONF_ROW_ACTION_STYLE] == "buttons"

    # The banner of a tab that was open during the update: its "Keep
    # buttons" writes the flag alone and is answered like a write that worked.
    conn = await update({NOTICE: False})
    assert not conn.send_error.called
    assert NOTICE not in entry.options


async def test_the_migration_leaves_settings_kept_in_data_readable(hass: HomeAssistant) -> None:
    """Older installs keep their settings in entry.data with empty options
    (every reader uses `options or data`)."""
    entry = MockConfigEntry(
        version=1, minor_version=5, domain=DOMAIN, title="Maintenance Supporter",
        data=build_global_entry_data(warning_days=11), source="user", unique_id=GLOBAL_UNIQUE_ID,
    )
    entry.add_to_hass(hass)
    assert await async_migrate_entry(hass, entry) is True
    refreshed = hass.config_entries.async_get_entry(entry.entry_id)
    assert refreshed is not None
    assert (refreshed.options or refreshed.data)[CONF_DEFAULT_WARNING_DAYS] == 11


_STYLE_VECTORS = (
    Path(__file__).parent.parent
    / "custom_components"
    / "maintenance_supporter"
    / "frontend-src"
    / "__tests__"
    / "fixtures"
    / "row-action-style-vectors.json"
)


def test_the_options_flow_reads_the_style_as_the_panel_does() -> None:
    """row-actions-default.test.ts checks the same vectors against the
    panel's shownRowActionStyle."""
    vectors = json.loads(_STYLE_VECTORS.read_text(encoding="utf-8"))["vectors"]
    assert len(vectors) > 5
    for v in vectors:
        assert shown_row_action_style(v["options"]) == v["expected"], v["note"]


async def _general_form(hass: HomeAssistant, entry_id: str) -> dict[str, Any]:
    result = await hass.config_entries.options.async_init(entry_id)
    return await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "general_settings"})


def _style_default(result: dict[str, Any]) -> str:
    marker = next(m for m in result["data_schema"].schema if str(getattr(m, "schema", m)) == CONF_ROW_ACTION_STYLE)
    return marker.default()


@pytest.mark.parametrize("stored", [None, "icons"])
async def test_the_general_form_offers_the_style_the_rows_have(hass: HomeAssistant, stored: str | None) -> None:
    """With a style stored that is gone the form shows the default, and
    saving it replaces the old value."""
    g = make_global_entry(hass, options={CONF_ROW_ACTION_STYLE: stored} if stored else None)
    await setup_integration(hass, g)
    result = await _general_form(hass, g.entry_id)
    assert _style_default(result) == "buttons_compact"
    marker = next(m for m in result["data_schema"].schema if str(m) == CONF_ROW_ACTION_STYLE)
    assert result["data_schema"].schema[marker].config["options"] == ["buttons_compact", "buttons"]
    result = await hass.config_entries.options.async_configure(result["flow_id"], {})
    assert result["type"] == FlowResultType.MENU
    assert g.options[CONF_ROW_ACTION_STYLE] == "buttons_compact"

    result = await _general_form(hass, g.entry_id)
    await hass.config_entries.options.async_configure(result["flow_id"], {CONF_ROW_ACTION_STYLE: "buttons"})
    assert g.options[CONF_ROW_ACTION_STYLE] == "buttons"
    assert _style_default(await _general_form(hass, g.entry_id)) == "buttons"
