"""Template round of 2026-11-27 (discussion #85).

Kitchen: fridge and freezer each get a quick clean beside the thorough one,
and baking soda is new. The two old tasks were renamed and got a note, so an
object made from the template before must still be recognised by the old
name, be offered the new name and the note once, and be offered the new
tasks. New template: Shoes & Outdoor Clothing.
"""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_TASKS
from custom_components.maintenance_supporter.helpers import template_updates as tu
from custom_components.maintenance_supporter.helpers.task_origin import ORIGIN_KEY, template_origin
from custom_components.maintenance_supporter.helpers.template_fingerprint import applied_fingerprints
from custom_components.maintenance_supporter.templates import TaskTemplate, get_template_by_id
from custom_components.maintenance_supporter.templates_i18n import _T, localize_template_text

from .test_i18n import _FRONTEND_LANGUAGES

NORTH = tu.Home(hemisphere="north", has_winter=True, country="DE", region=None)
# The day these tasks shipped (2.126.0): a template task is dated by its release.
DAY = "2026-12-05"
LANGUAGES = _FRONTEND_LANGUAGES - {"en"}
KITCHEN = "household_kitchen"
SHOES = "household_shoes_clothing"
NEW_KITCHEN_TASKS = {
    "Quick-Clean Refrigerator",
    "Quick-Clean Freezer",
    "Replace Baking Soda in Refrigerator and Freezer",
}
RENAMED = (
    ("Clean Refrigerator", "Deep-Clean Refrigerator", 90, 14),
    ("Defrost Freezer", "Defrost and Clean Freezer", 180, 21),
)


def _tt(template_id: str, key: str) -> TaskTemplate:
    template = get_template_by_id(template_id)
    assert template is not None
    return next(tt for tt in template.tasks if tt.key == key)


def _before_2118(key: str, name: str, every: int, warning: int) -> dict[str, Any]:
    """A kitchen task as a release before 2.118 made it: no note, no base."""
    return {
        "id": "t1",
        "object_id": "o1",
        "type": "cleaning",
        "enabled": True,
        "name": name,
        "warning_days": warning,
        "schedule": {"kind": "interval", "every": every},
        "created_at": "2026-08-01",
        ORIGIN_KEY: {"kind": "template", "template": KITCHEN, "task": key},
    }


def _since_2118(key: str, old_name: str, created: str) -> dict[str, Any]:
    """The task as 2.125 built it: the old name, no note, and that as its base."""
    built = dict(tu.built_task(_tt(KITCHEN, key), "en", NORTH))
    built["name"] = old_name
    built.pop("notes", None)
    task = {"id": "t1", "object_id": "o1", "created_at": created, **built}
    task[ORIGIN_KEY] = template_origin(KITCHEN, key, lang="en", applied=applied_fingerprints(built))
    return task


# ─── the two renamed kitchen tasks ─────────────────────────────────────────


@pytest.mark.parametrize(("key", "name", "every", "warning"), RENAMED)
def test_a_renamed_task_keeps_its_key_and_its_cycle(key: str, name: str, every: int, warning: int) -> None:
    tt = _tt(KITCHEN, key)
    assert (tt.name, tt.interval_days, tt.warning_days) == (name, every, warning)
    assert tt.notes, "it says what to do now"
    assert tt.added is None, "not a new task: an object that has it is not offered it again"


@pytest.mark.parametrize(("key", "name", "every", "warning"), RENAMED)
def test_the_old_name_stays_translated(key: str, name: str, every: int, warning: int) -> None:
    """Tasks made before read the old entry, and so does the fridge signature
    of the integration catalog ("Clean Refrigerator")."""
    assert set(_T[key]) == set(_T[name]) == LANGUAGES
    assert localize_template_text(key, "de") != key


@pytest.mark.parametrize(("key", "name", "every", "warning"), RENAMED)
def test_an_old_task_is_offered_the_new_name_and_the_note(key: str, name: str, every: int, warning: int) -> None:
    synced = tu.sync_bases({CONF_TASKS: {"t1": _before_2118(key, key, every, warning)}}, NORTH, "en")
    assert synced is not None
    changes = {c.field: c for c in tu.task_changes("t1", synced[CONF_TASKS]["t1"], NORTH, "en")}
    assert set(changes) == {"name", "notes"}, "the cycle is the same"
    assert (changes["name"].before, changes["name"].after, changes["name"].conflict) == (key, name, False)
    assert changes["notes"].after == _tt(KITCHEN, key).notes and not changes["notes"].conflict


@pytest.mark.parametrize(("key", "name", "every", "warning"), RENAMED)
def test_an_old_german_task_is_offered_the_german_name(key: str, name: str, every: int, warning: int) -> None:
    old_de, new_de = localize_template_text(key, "de"), localize_template_text(name, "de")
    assert new_de not in (name, old_de), "translated, and not the old wording"
    synced = tu.sync_bases({CONF_TASKS: {"t1": _before_2118(key, old_de, every, warning)}}, NORTH, "en")
    assert synced is not None
    changes = {c.field: c for c in tu.task_changes("t1", synced[CONF_TASKS]["t1"], NORTH, "en")}
    assert changes["name"].after == new_de
    assert changes["notes"].after == localize_template_text(_tt(KITCHEN, key).notes, "de")


@pytest.mark.parametrize(("key", "name", "every", "warning"), RENAMED)
def test_a_task_made_last_week_is_offered_them_too(key: str, name: str, every: int, warning: int) -> None:
    task = _since_2118(key, key, "2026-11-20")
    changes = {c.field: c for c in tu.task_changes("t1", task, NORTH, "en")}
    assert set(changes) == {"name", "notes"}
    assert changes["name"].after == name and not changes["name"].conflict


def test_a_task_the_user_named_keeps_its_name() -> None:
    synced = tu.sync_bases({CONF_TASKS: {"t1": _before_2118("Clean Refrigerator", "Kühlschrank (Keller)", 90, 14)}}, NORTH, "en")
    assert synced is not None
    assert [c.field for c in tu.task_changes("t1", synced[CONF_TASKS]["t1"], NORTH, "en")] == ["notes"]


# ─── the three new kitchen tasks ───────────────────────────────────────────


def _kitchen_made(created: str) -> dict[str, Any]:
    tasks = {}
    for i, (key, _name, _every, _warning) in enumerate(RENAMED):
        task = _since_2118(key, key, created)
        task["id"] = f"t{i}"
        tasks[f"t{i}"] = task
    return {CONF_OBJECT: {"id": "o1", "name": "Kitchen", "template_id": KITCHEN}, CONF_TASKS: tasks}


def test_the_new_tasks_have_their_day_and_their_cycle() -> None:
    got = {tt.name: (tt.type, tt.interval_days, tt.warning_days, tt.added) for tt in get_template_by_id(KITCHEN).tasks if tt.name in NEW_KITCHEN_TASKS}
    assert got == {
        "Quick-Clean Refrigerator": ("cleaning", 7, 1, DAY),
        "Quick-Clean Freezer": ("cleaning", 30, 7, DAY),
        "Replace Baking Soda in Refrigerator and Freezer": ("replacement", 90, 14, DAY),
    }


def _offered(created: str) -> set[str]:
    """What a kitchen of that day is offered of this round (the release also
    brought the microwave, see test_github_round_2026_12_02)."""
    return {tt.key for tt in tu.new_tasks(_kitchen_made(created), NORTH) if tt.added == DAY} - {"Clean Microwave"}


def test_a_kitchen_from_before_is_offered_the_new_tasks() -> None:
    assert _offered("2026-11-23") == NEW_KITCHEN_TASKS, "and none of the 22 November tasks: it could have had those"


def test_a_kitchen_made_today_is_offered_nothing() -> None:
    assert _offered(DAY) == set()
    assert all(tt.added > DAY for tt in tu.new_tasks(_kitchen_made(DAY), NORTH)), "only what came after its day"


# ─── Shoes & Outdoor Clothing ──────────────────────────────────────────────


def test_shoes_and_outdoor_clothing() -> None:
    template = get_template_by_id(SHOES)
    assert template is not None
    assert (template.name, template.category) == ("Shoes & Outdoor Clothing", "household")
    assert not template.starter, "nobody gets it unasked"
    assert [(tt.name, tt.type, tt.interval_days, tt.warning_days) for tt in template.tasks] == [
        ("Clean Shoes", "cleaning", 60, 7),
        ("Inspect Shoes for Wear", "inspection", 90, 14),
        ("Waterproof Shoes", "service", 120, 14),
        ("Condition Leather Shoes", "service", 120, 14),
        ("Inspect Clothing for Damage", "inspection", 180, 21),
        ("Re-Waterproof Outdoor Clothing", "service", 180, 21),
    ]
    assert all(tt.added == DAY and tt.notes for tt in template.tasks)


def test_the_new_template_is_named_in_every_language() -> None:
    names = _T["Shoes & Outdoor Clothing"]
    assert set(names) == LANGUAGES and all(text.strip() for text in names.values())
    assert names["de"] != "Shoes & Outdoor Clothing"
