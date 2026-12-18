"""The GitHub round of 18 December 2026.

#323: the buy reminder of a part on order says the next step, *Receive ...*.
Discussion #85: two tasks for the bathroom template.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_TASKS
from custom_components.maintenance_supporter.helpers import template_updates as tu
from custom_components.maintenance_supporter.helpers.parts import (
    _BUY_NAME_TEMPLATES,
    _RECEIVE_NAME_TEMPLATES,
    BUY_TASK_ICON,
    PART_REF_FIELD,
    RECEIVE_TASK_ICON,
    buy_task_name,
    receive_task_name,
    reconcile_buy_tasks,
    reminder_step,
)
from custom_components.maintenance_supporter.helpers.task_origin import ORIGIN_KEY
from custom_components.maintenance_supporter.parts_runtime import (
    async_change_part_stock,
    async_part_order,
    async_part_order_cancel,
    open_buy_task_id,
)
from custom_components.maintenance_supporter.templates import TaskTemplate, get_template_by_id
from custom_components.maintenance_supporter.templates_i18n import _T

from .test_github_round_2026_11_13 import OIL, _garage, _live
from .test_template_round_2026_11_27 import LANGUAGES, NORTH

# ─── #323: Buy ... / Receive ... ────────────────────────────────────────────


def _task(hass: HomeAssistant, garage: MockConfigEntry, task_id: str) -> dict[str, Any]:
    return dict(_live(hass, garage).data[CONF_TASKS][task_id])


def _shown_name(hass: HomeAssistant, garage: MockConfigEntry, task_id: str) -> str:
    return str(_live(hass, garage).runtime_data.coordinator._get_merged_tasks_data()[task_id]["name"])


def _sensor_names(hass: HomeAssistant) -> set[str]:
    return {str(state.attributes.get("friendly_name")) for state in hass.states.async_all("sensor")}


def test_every_language_that_says_buy_says_receive() -> None:
    assert set(_RECEIVE_NAME_TEMPLATES) == set(_BUY_NAME_TEMPLATES)
    for lang, tpl in _RECEIVE_NAME_TEMPLATES.items():
        assert "{name}" in tpl
        assert tpl != _BUY_NAME_TEMPLATES[lang], lang


def test_the_step_a_name_says() -> None:
    assert reminder_step("Buy Engine oil", "Engine oil") == "buy"
    assert reminder_step("Receive Engine oil", "Engine oil") == "receive"
    # A reminder made while Home Assistant spoke German.
    assert reminder_step("Engine oil kaufen", "Engine oil") == "buy"
    assert reminder_step("Engine oil entgegennehmen", "Engine oil") == "receive"
    # The user's own words, or a part renamed since.
    assert reminder_step("Oil from the garage shop", "Engine oil") is None
    assert reminder_step("Buy Motor oil", "Engine oil") is None


async def test_an_order_names_the_reminder_receive(hass: HomeAssistant) -> None:
    garage = await _garage(hass, stock=1)
    task_id = open_buy_task_id(_live(hass, garage), OIL)
    assert task_id is not None
    assert (_task(hass, garage, task_id)["name"], _task(hass, garage, task_id)["custom_icon"]) == ("Buy Engine oil", BUY_TASK_ICON)

    await async_part_order(hass, _live(hass, garage), OIL, expected=dt_util.now().date() + timedelta(days=3))
    await hass.async_block_till_done()

    task = _task(hass, garage, task_id)
    assert (task["name"], task["custom_icon"]) == ("Receive Engine oil", RECEIVE_TASK_ICON)
    assert task[PART_REF_FIELD] == {"part_id": OIL}, "the same reminder: the receipt still books on it"
    # What the list, the calendar and a mirrored to-do list read, and the
    # task's own entities.
    assert _shown_name(hass, garage, task_id) == "Receive Engine oil"
    assert "Garage Receive Engine oil" in _sensor_names(hass)


async def test_a_cancelled_order_says_buy_again(hass: HomeAssistant) -> None:
    garage = await _garage(hass, stock=1)
    task_id = open_buy_task_id(_live(hass, garage), OIL)
    await async_part_order(hass, _live(hass, garage), OIL)
    await hass.async_block_till_done()

    assert await async_part_order_cancel(hass, _live(hass, garage), OIL) is True
    await hass.async_block_till_done()

    task = _task(hass, garage, str(task_id))
    assert (task["name"], task["custom_icon"]) == ("Buy Engine oil", BUY_TASK_ICON)
    assert _shown_name(hass, garage, str(task_id)) == "Buy Engine oil"
    assert "Garage Buy Engine oil" in _sensor_names(hass)
    assert "Garage Receive Engine oil" not in _sensor_names(hass)


async def test_a_reminder_made_for_an_order_is_born_receive(hass: HomeAssistant) -> None:
    """Not low, so no reminder yet: the order makes one, and it never said Buy."""
    garage = await _garage(hass)
    assert open_buy_task_id(_live(hass, garage), OIL) is None

    result = await async_part_order(hass, _live(hass, garage), OIL, quantity=2)
    await hass.async_block_till_done()

    assert result is not None
    assert _task(hass, garage, result["task_id"])["name"] == "Receive Engine oil"


async def test_the_received_reminder_keeps_its_name(hass: HomeAssistant) -> None:
    """Completing it is the receipt: the done task says what was done."""
    garage = await _garage(hass)
    result = await async_part_order(hass, _live(hass, garage), OIL, quantity=2)
    await hass.async_block_till_done()
    assert result is not None

    await _live(hass, garage).runtime_data.coordinator.complete_maintenance(result["task_id"], restock_quantity=2)
    await hass.async_block_till_done()

    assert _live(hass, garage).runtime_data.store.get_part_order(OIL) is None
    assert _task(hass, garage, result["task_id"])["name"] == "Receive Engine oil"


async def test_a_name_of_the_users_own_stays(hass: HomeAssistant) -> None:
    garage = await _garage(hass, stock=1)
    task_id = str(open_buy_task_id(_live(hass, garage), OIL))
    live = _live(hass, garage)
    tasks = dict(live.data[CONF_TASKS])
    tasks[task_id] = {**tasks[task_id], "name": "Oil from the garage shop", "custom_icon": "mdi:oil"}
    hass.config_entries.async_update_entry(live, data={**live.data, CONF_TASKS: tasks})

    await async_part_order(hass, _live(hass, garage), OIL)
    await hass.async_block_till_done()

    task = _task(hass, garage, task_id)
    assert (task["name"], task["custom_icon"]) == ("Oil from the garage shop", "mdi:oil")


def _reconcile(tasks: dict[str, dict[str, Any]], *, on_order: set[str], lang: str = "en", done: set[str] | None = None) -> Any:
    parts = {OIL: {"id": OIL, "name": "Engine oil", "reorder_threshold": 2, "restock_quantity": 5, "auto_buy_task": True}}
    return reconcile_buy_tasks(
        parts,
        {OIL: 1.0},
        tasks,
        object_id="o1",
        lang=lang,
        search_template=None,
        today=dt_util.now().date(),
        is_task_done=lambda task: task["id"] in (done or set()),
        on_order=on_order,
    )


def _reminder(name: str, icon: str = BUY_TASK_ICON) -> dict[str, dict[str, Any]]:
    return {"t1": {"id": "t1", "name": name, "custom_icon": icon, PART_REF_FIELD: {"part_id": OIL}}}


def test_the_reconcile_reports_a_rename_as_a_change() -> None:
    tasks, created, removed, changed = _reconcile(_reminder("Buy Engine oil"), on_order={OIL})
    assert (tasks["t1"]["name"], created, removed, changed) == ("Receive Engine oil", [], [], True)

    # Nothing to do the second time.
    tasks, _created, _removed, changed = _reconcile(tasks, on_order={OIL})
    assert (tasks["t1"]["name"], changed) == ("Receive Engine oil", False)


def test_a_reminder_made_for_an_order_says_receive_at_once() -> None:
    """In the pass that makes it: no second round, no reload in between."""
    tasks, created, _removed, changed = _reconcile({}, on_order={OIL})
    assert len(created) == 1 and changed is True
    made = tasks[created[0]]
    assert (made["name"], made["custom_icon"]) == ("Receive Engine oil", RECEIVE_TASK_ICON)

    tasks, created, *_ = _reconcile({}, on_order=set())
    assert tasks[created[0]]["name"] == "Buy Engine oil"


def test_the_new_name_is_in_the_language_of_today() -> None:
    """A reminder named in English, Home Assistant speaks German now."""
    tasks, *_ = _reconcile(_reminder("Buy Engine oil"), on_order={OIL}, lang="de")
    assert tasks["t1"]["name"] == receive_task_name("Engine oil", "de") == "Engine oil entgegennehmen"

    tasks, *_ = _reconcile(tasks, on_order=set(), lang="de")
    assert tasks["t1"]["name"] == buy_task_name("Engine oil", "de") == "Engine oil kaufen"


def test_a_name_that_already_says_the_step_keeps_its_language() -> None:
    """No churn: a German "kaufen" stays while nothing is on order."""
    tasks, _created, _removed, changed = _reconcile(_reminder("Engine oil kaufen"), on_order=set(), lang="en")
    assert (tasks["t1"]["name"], changed) == ("Engine oil kaufen", False)


def test_a_done_reminder_is_left_alone() -> None:
    tasks, *_ = _reconcile(_reminder("Buy Engine oil"), on_order={OIL}, done={"t1"})
    assert tasks["t1"]["name"] == "Buy Engine oil"


@pytest.mark.parametrize("lang", sorted(_RECEIVE_NAME_TEMPLATES))
def test_buy_and_receive_round_trip_in_every_language(lang: str) -> None:
    tasks, *_ = _reconcile(_reminder(buy_task_name("Engine oil", lang)), on_order={OIL}, lang=lang)
    assert tasks["t1"]["name"] == receive_task_name("Engine oil", lang)
    assert tasks["t1"]["custom_icon"] == RECEIVE_TASK_ICON
    tasks, *_ = _reconcile(tasks, on_order=set(), lang=lang)
    assert tasks["t1"]["name"] == buy_task_name("Engine oil", lang)
    assert tasks["t1"]["custom_icon"] == BUY_TASK_ICON


# ─── D#85: under the tub, and the shower curtain ────────────────────────────

BATHROOM = "household_bathroom"
# The day they are dated: set to the release day when 2.128.0 ships.
BATHROOM_DAY = "2026-12-18"
TUB = "Clean Under Freestanding Bathtub"
CURTAIN = "Replace Shower Curtain"


def _bathroom_task(name: str) -> TaskTemplate:
    bathroom = get_template_by_id(BATHROOM)
    assert bathroom is not None
    return next(tt for tt in bathroom.tasks if tt.name == name)


def test_the_bathroom_has_the_two_tasks() -> None:
    tub, curtain = _bathroom_task(TUB), _bathroom_task(CURTAIN)
    assert (tub.type, tub.interval_days, tub.warning_days, tub.added) == ("cleaning", 365, 30, BATHROOM_DAY)
    assert (curtain.type, curtain.interval_days, curtain.warning_days, curtain.added) == ("replacement", 180, 14, BATHROOM_DAY)
    assert tub.notes and "drain connection" in tub.notes
    assert curtain.notes and "mildew" in curtain.notes


def test_the_two_tasks_are_translated_in_every_language() -> None:
    for tt in (_bathroom_task(TUB), _bathroom_task(CURTAIN)):
        for text in (tt.name, tt.notes):
            assert text is not None
            assert set(_T[text]) == LANGUAGES
            assert all(value.strip() and value != text for value in _T[text].values())


def _bathroom_made(created: str) -> dict[str, Any]:
    task = {
        "id": "t1",
        "object_id": "o1",
        "type": "cleaning",
        "enabled": True,
        "name": "Clean Bathroom",
        "warning_days": 1,
        "schedule": {"kind": "interval", "every": 7},
        "created_at": created,
        ORIGIN_KEY: {"kind": "template", "template": BATHROOM, "task": "Clean Bathroom"},
    }
    return {CONF_OBJECT: {"id": "o1", "name": "Bathroom", "template_id": BATHROOM, "created_at": created}, CONF_TASKS: {"t1": task}}


def test_a_bathroom_from_before_is_offered_them_once() -> None:
    offered = [tt.key for tt in tu.new_tasks(_bathroom_made("2026-12-10"), NORTH)]
    assert offered.count(TUB) == 1 and offered.count(CURTAIN) == 1
    assert [tt.key for tt in tu.new_tasks(_bathroom_made(BATHROOM_DAY), NORTH)] == []
