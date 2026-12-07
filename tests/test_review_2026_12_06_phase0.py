"""Review 2026-12-06, what its follow-up left for later (the leftovers list
of the migration plan, phase 0).

- search: a dotted capital I before a hit, a needle typed in pieces over
  plain text, a Greek accent, a Han word of one character in the documents
- calendar: a window inside a day, a cached current event that has ended
- the last entry's unload and a setup at the same moment
- rotation by weekday: the notify gate asks whose day it is, an edit that
  moves the due date to somebody else's weekday hands the reminder over
- a use of a reusable part announces no restock
"""

from __future__ import annotations

import asyncio
from datetime import date, datetime, timedelta
from typing import Any
from unittest.mock import patch

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

import custom_components.maintenance_supporter as ms
from custom_components.maintenance_supporter.const import (
    CONF_ADVANCED_SCHEDULE_TIME,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    EVENT_PART_RESTOCKED,
    EVENT_UNSUBS_KEY,
    NOTIFICATION_MANAGER_KEY,
)
from custom_components.maintenance_supporter.helpers import notification_gates, task_apply
from custom_components.maintenance_supporter.helpers.assignees import task_is_for
from custom_components.maintenance_supporter.helpers.document_text import PAGE_BREAK
from custom_components.maintenance_supporter.helpers.documents import DocumentStore
from custom_components.maintenance_supporter.helpers.notification_manager import NotificationManager
from custom_components.maintenance_supporter.helpers.notify_hooks import KIND_BUNDLE, KIND_COMPLETED, KIND_STATUS
from custom_components.maintenance_supporter.helpers.rotation_turns import BY_WEEKDAY
from custom_components.maintenance_supporter.helpers.search_match import field_score, fold, query_tokens, snippet, words
from custom_components.maintenance_supporter.parts_runtime import _use_edge
from custom_components.maintenance_supporter.websocket.tasks import ws_complete_task

from .conftest import (
    OBJECT_ID_1,
    TASK_ID_1,
    assert_ws_success,
    build_object_data,
    build_object_entry_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_ws_connection,
    setup_integration,
)
from .test_bug_audit_2026_11_14 import _coordinator, _late_weekly
from .test_bug_review_2026_12_05_behaviour import ANNA, MUM
from .test_dry_round5_own_gaps import CELLS, _reusable_object
from .test_review_2026_12_06_a1 import _searchable
from .test_review_2026_12_06_rotation import _by_weekday

# ─── search ────────────────────────────────────────────────────────────────

DOTTED = "İ"  # the Turkish capital I with a dot


def _score(query: str, text: str) -> int:
    """The score of a query of one word against a text."""
    (variants,) = query_tokens(query)
    return field_score(variants, text)


def test_a_dotted_capital_i_keeps_the_snippet_and_the_page() -> None:
    """Its lower case is two characters. Every one before a hit moved the
    offset by one: far enough, and a hit at the start of a page was counted
    onto the page before."""
    first_page = f"{DOTTED}stanbul {DOTTED}zmir {DOTTED}negöl servis"
    text = first_page + PAGE_BREAK + "Pumpe reinigen"
    assert len(fold(text)) == len(text)
    cut, at = snippet(text, "pumpe")
    assert at == text.index("Pumpe"), "the offset is the place in the text itself"
    assert text[:at].count(PAGE_BREAK) + 1 == 2
    assert "Pumpe reinigen" in cut
    # The letter itself is found as the plain one, in the fold and in a word.
    assert fold(f"{DOTTED}stanbul") == "istanbul"
    assert words(f"{DOTTED}ZM{DOTTED}R") == ["izmir"]
    assert snippet(text, "izmir")[1] == text.index(f"{DOTTED}zmir")


def test_a_needle_in_pieces_is_found_in_plain_text() -> None:
    """A word typed as "u" plus a combining diaeresis matches "Kuhlschrank",
    but its snippet was empty: plain runs were skipped in the second look."""
    needle = "Kühlschrank"
    assert _score(needle, "Der Kuhlschrank steht") > 0
    assert snippet("Der Kuhlschrank steht", needle) == ("Der Kuhlschrank steht", 4)
    assert snippet("Der KUHLSCHRANK steht", needle)[1] == 4
    assert snippet("Der (Kuhlschrank) steht", needle)[1] == 5, "the word, not the run it sits in"
    assert snippet("Der Herd steht", needle) == ("", -1)
    # Text in pieces under a plain needle was found before and still is.
    assert snippet("Der Kühlschrank steht", "kuhlschrank")[1] == 4


def test_a_greek_accent_is_folded_and_a_cyrillic_letter_stays() -> None:
    assert fold("Αλλαγή φίλτρου") == "αλλαγη φιλτρου"
    assert _score("φιλτρου", "Αλλαγή φίλτρου") > 0
    assert _score("ΦΊΛΤΡΟΥ", "αλλαγη φιλτρου") > 0
    # "й" is a letter of its own, not an accented "и".
    assert fold("й") == "й"
    assert _score("краи", "край") < _score("край", "край")


async def test_a_han_word_of_one_character_is_in_the_text_index(hass: HomeAssistant) -> None:
    """A query of one Han character is allowed, but the documents' index
    left out every word shorter than two characters."""
    index, _ids = await _searchable(hass)
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    doc = await store.async_add_file(OBJECT_ID_1, content="泵: 清洗 a b 7".encode(), filename="pump.txt", mime="text/plain")
    await hass.async_block_till_done(wait_background_tasks=True)
    digest = store.documents[doc["id"]]["hash"]
    assert [hit["digest"] for hit in await index.async_search("泵")] == [digest]
    assert [hit["digest"] for hit in await index.async_search("清洗")] == [digest]
    # A single Latin letter or digit still says nothing.
    assert "泵" in index._index and not {"a", "b", "7"} & set(index._index)


# ─── calendar ──────────────────────────────────────────────────────────────


async def _timed_calendar(hass: HomeAssistant, *, with_overdue: bool) -> Any:
    """Tasks with a time of day on 2026-10-16: "Wipe" today at 08:00,
    "Beans" tomorrow at 07:00 and, asked for, an overdue "Descale" (shown
    on today, all day)."""
    tasks = {
        "t_wipe": build_task_data(task_id="t_wipe", name="Wipe", interval_days=1, last_performed="2026-10-15", schedule_time="08:00", object_id="espresso"),
        "t_beans": build_task_data(task_id="t_beans", name="Beans", interval_days=2, last_performed="2026-10-15", schedule_time="07:00", object_id="espresso"),
    }
    if with_overdue:
        tasks["t_descale"] = build_task_data(
            task_id="t_descale", name="Descale", interval_days=7, last_performed="2026-10-06", schedule_time="09:00", object_id="espresso"
        )
    data = build_object_entry_data(object_data=build_object_data(name="Espresso", object_id="espresso"), tasks=tasks)
    obj = MockConfigEntry(version=1, minor_version=4, domain=DOMAIN, title="Espresso", data=data, source="user", unique_id="maintenance_supporter_espresso")
    obj.add_to_hass(hass)
    await setup_integration(hass, make_global_entry(hass, options={CONF_ADVANCED_SCHEDULE_TIME: True}), obj)
    return hass.data[DOMAIN]["_calendar_entity"]


def _at(hour: int, minute: int = 0, day: int = 16) -> datetime:
    return datetime(2026, 10, day, hour, minute, tzinfo=dt_util.DEFAULT_TIME_ZONE)


async def test_a_window_inside_a_day_lists_what_falls_into_it(hass: HomeAssistant, freezer: Any) -> None:
    """The events are collected by day: asked for one hour, the calendar
    answered with every timed task of that day."""
    freezer.move_to(_at(6))
    calendar = await _timed_calendar(hass, with_overdue=True)

    async def named(start: datetime, end: datetime) -> list[str]:
        return sorted(e.summary.split(" (")[0].split(" ")[-1] for e in await calendar.async_get_events(hass, start, end))

    assert await named(_at(0), _at(0, day=17)) == ["Descale", "Wipe"]
    # 08:00 to 08:30 is Wipe's half hour; the overdue task is today's, all day.
    assert await named(_at(7, 30), _at(8, 15)) == ["Descale", "Wipe"]
    assert await named(_at(8, 15), _at(9)) == ["Descale", "Wipe"]
    assert await named(_at(6), _at(8)) == ["Descale"], "an event that starts as the window ends is not in it"
    assert await named(_at(8, 30), _at(10)) == ["Descale"], "an event that ended as the window starts is not in it"
    assert await named(_at(6, day=17), _at(7, 15, day=17)) == ["Beans"]
    assert await named(_at(9, day=17), _at(10, day=17)) == []


async def test_a_cached_event_that_has_ended_is_not_the_current_one(hass: HomeAssistant, freezer: Any) -> None:
    """Home Assistant asks again when the current event ends, to arm its
    alarm for the next one. Answered from the cache with the event that was
    just over, it armed nothing."""
    freezer.move_to(_at(7, 55))
    calendar = await _timed_calendar(hass, with_overdue=False)
    calendar._cache_time = None
    current = calendar.event
    assert current is not None and " Wipe (" in current.summary
    freezer.move_to(_at(8, 20))
    assert calendar.event is current, "inside the event the cache answers"
    freezer.move_to(_at(8, 30))
    after = calendar.event
    assert after is not None and " Beans (" in after.summary, f"the event that ended at 08:30 is still the current one: {after.summary}"
    assert calendar.event is after


# ─── the last entry's unload and a setup at the same moment ────────────────


async def test_a_setup_waits_for_the_unload_that_takes_the_runtime_down(hass: HomeAssistant) -> None:
    """The unload waits for the disk before it drops the shared runtime. An
    entry set up meanwhile found it in place, went on, and lost it."""
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    saving = asyncio.Event()
    real = NotificationManager.async_unload

    async def held(self: NotificationManager) -> None:
        await saving.wait()
        await real(self)

    with patch.object(NotificationManager, "async_unload", held):
        unload = hass.async_create_task(hass.config_entries.async_unload(g.entry_id))
        await asyncio.sleep(0.05)
        assert NOTIFICATION_MANAGER_KEY in hass.data[DOMAIN], "the unload is waiting, the runtime still there"
        setup = hass.async_create_task(ms._async_ensure_shared(hass))
        await asyncio.sleep(0.05)
        assert not setup.done(), "the setup took the runtime that is about to go"
        saving.set()
        assert await unload
        await setup
    assert g.state is ConfigEntryState.NOT_LOADED
    shared = hass.data.get(DOMAIN) or {}
    assert NOTIFICATION_MANAGER_KEY in shared and EVENT_UNSUBS_KEY in shared, "the setup went on without a shared runtime"
    assert not hass.data[ms._SHARED_SETUP_LOCK_KEY].locked()
    await ms._async_drop_shared(hass)
    assert DOMAIN not in hass.data


# ─── rotation by weekday ───────────────────────────────────────────────────


async def test_the_gate_asks_for_the_person_of_the_due_date(hass: HomeAssistant) -> None:
    """A view that names a person decides which tasks may notify. The stored
    task names nobody under this rotation, and read as stored it was
    everybody's: only the lead reminder's caller asked whose day it is."""
    obj, ann, ben, due = await _by_weekday(hass)
    stored = dict(obj.data["tasks"][TASK_ID_1])
    assert "responsible_user_id" not in stored
    asked: list[Any] = []

    def view(_hass: HomeAssistant, task: Any) -> bool:
        asked.append(task.get("responsible_user_id"))
        return True

    with patch.object(notification_gates, "scope_view_matches", view):
        # The due date in hand wins; without one the published result is read.
        assert notification_gates.task_may_notify(hass, obj.entry_id, TASK_ID_1, "overdue", stored, kind=KIND_STATUS)
        assert notification_gates.task_may_notify(
            hass, obj.entry_id, TASK_ID_1, "due_soon", stored, kind=KIND_STATUS, next_due=(due + timedelta(days=1)).isoformat()
        )
        # A task not published (another entry's id): no day known, everybody's.
        assert notification_gates.task_may_notify(hass, "no_such_entry", TASK_ID_1, "overdue", stored, kind=KIND_STATUS)
        # Another rotation keeps the person it stores.
        plain = {**stored, "rotation_strategy": "round_robin", "responsible_user_id": ben}
        assert notification_gates.task_may_notify(hass, obj.entry_id, TASK_ID_1, "overdue", plain, kind=KIND_STATUS)
        # The refresh's payload names the person already: kept.
        assert notification_gates.task_may_notify(hass, obj.entry_id, TASK_ID_1, "overdue", {**stored, "responsible_user_id": ben}, kind=KIND_STATUS)
        # The bundle reads the stored task, too. A completion is news of the
        # turn just done and is judged as stored.
        assert notification_gates.task_may_notify(hass, obj.entry_id, TASK_ID_1, "overdue", stored, kind=KIND_BUNDLE)
        assert notification_gates.task_may_notify(hass, obj.entry_id, TASK_ID_1, "due_soon", stored, kind=KIND_COMPLETED)
    assert asked == [ann, ben, None, ben, ben, ann, None]


async def test_a_view_of_one_person_holds_back_the_others_day(hass: HomeAssistant) -> None:
    """A reminder the quiet hours held is checked again when they end."""
    obj, ann, ben, _due = await _by_weekday(hass)
    nm: NotificationManager = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    held = {"entry_id": obj.entry_id, "task_id": TASK_ID_1, "status": "overdue"}
    for person, still in ((ann, True), (ben, False)):
        with patch.object(notification_gates, "scope_view_matches", lambda _hass, task, person=person: task_is_for(task, person)):
            assert nm._held_still_current(held) is still, f"the view of {'Ann' if person == ann else 'Ben'}, on Ann's day"


async def test_the_bundle_hands_its_due_date_in(hass: HomeAssistant) -> None:
    """The bundle is put together during a refresh, whose results are not
    published yet: the due date it was given is the one to ask with."""
    obj, _ann, ben, due = await _by_weekday(hass)
    nm: NotificationManager = hass.data[DOMAIN][NOTIFICATION_MANAGER_KEY]
    asked: list[Any] = []

    def view(_hass: HomeAssistant, task: Any) -> bool:
        asked.append(task.get("responsible_user_id"))
        return False

    row = {"task_id": TASK_ID_1, "task_name": "Bins", "status": "due_soon", "days_until_due": 2, "next_due": (due + timedelta(days=3)).isoformat()}
    with patch.object(notification_gates, "scope_view_matches", view):
        await nm.async_send_bundled(obj.entry_id, "Yard", [row])
    assert asked == [ben], "asked with the published due date, a day of Ann's"


async def test_a_refresh_asks_with_its_own_due_date(hass: HomeAssistant) -> None:
    """Done a day late, the next due date falls on a day nobody has: the
    task is everybody's then. The published result still named the due date
    before, Ann's day, while the refresh after the completion asked."""
    ann = await hass.auth.async_create_user("Ann")
    ben = await hass.auth.async_create_user("Ben")
    due = dt_util.now().date() - timedelta(days=1)
    obj, _phone = await _late_weekly(
        hass,
        assignee_pool=[ann.id, ben.id],
        rotation_strategy=BY_WEEKDAY,
        weekday_assignees=[ann.id if day == due.weekday() else "" for day in range(7)],
        interval_days=8,
        last_performed=(due - timedelta(days=8)).isoformat(),
    )
    asked: list[Any] = []

    def view(_hass: HomeAssistant, task: Any) -> bool:
        asked.append(task.get("responsible_user_id"))
        return True

    with patch.object(notification_gates, "scope_view_matches", view):
        await _coordinator(hass, obj).complete_maintenance(TASK_ID_1, notes="done")
        await hass.async_block_till_done()
    assert asked and ann.id not in asked, f"judged as the task of the day before's person: {asked}"


def _next(weekday: int) -> date:
    today = dt_util.now().date()
    return today + timedelta(days=(weekday - today.weekday()) % 7 or 7)


def test_a_due_date_moved_to_another_persons_weekday_hands_the_reminder_over(hass: HomeAssistant) -> None:
    """The people and the days are the same, the due date is not: Monday is
    Anna's, every other day Mum's."""
    days = [ANNA] + [MUM] * 6
    monday, tuesday = _next(0), _next(1)
    old = build_task_data(name="Bins", schedule_type="one_time", interval_days=None) | {
        "due_date": monday.isoformat(),
        "assignee_pool": [ANNA, MUM],
        "rotation_strategy": BY_WEEKDAY,
        "weekday_assignees": days,
    }
    with patch.object(task_apply, "_hand_over_reminder") as hand_over:
        task_apply.note_task_edit(hass, "entry", "task", old, {**old, "due_date": tuesday.isoformat()})
        assert hand_over.call_count == 1, "Anna kept the reminder of a task that is Mum's now"
        # Moved by a week: Anna's day again, nothing to hand over.
        task_apply.note_task_edit(hass, "entry", "task", old, {**old, "due_date": (monday + timedelta(days=7)).isoformat()})
        assert hand_over.call_count == 1
    # Under another rotation the due date names nobody.
    kept = {**old, "rotation_strategy": "round_robin", "responsible_user_id": ANNA}
    with patch.object(task_apply, "_hand_over_reminder") as hand_over:
        task_apply.note_task_edit(hass, "entry", "task", kept, {**kept, "due_date": tuesday.isoformat()})
        assert hand_over.call_count == 0


# ─── a use announces no restock ────────────────────────────────────────────


def test_a_use_is_no_restock() -> None:
    cells = {"id": CELLS, "reuse": "charge", "reorder_threshold": 1}
    # Two cells swapped with none counted: two wait now, more than the threshold.
    assert _use_edge(cells, 2, (0, 2)) is None
    # A use taken back is stock that returns, and the other edges stay.
    assert _use_edge(cells, -2, (0, 2)) == "restocked"
    assert _use_edge(cells, 2, (2, 0)) == "out"
    assert _use_edge({**cells, "reorder_threshold": 3}, 1, (4, 3)) == "low"
    assert _use_edge(cells, 2, (4, 4)) is None


async def test_completing_with_uncounted_cells_announces_no_restock(hass: HomeAssistant) -> None:
    """0 in stock, 0 waiting, and the task swaps two: the two taken out go
    onto the pile, which is right, and an automation on the restocked event
    heard of a purchase."""
    obj = _reusable_object(threshold=1)
    obj.add_to_hass(hass)
    await setup_integration(hass, make_global_entry(hass), obj)
    store = obj.runtime_data.store
    store.set_part_stock(CELLS, 0)
    await store.async_save()
    restocked = async_capture_events(hass, EVENT_PART_RESTOCKED)

    conn = make_ws_connection()
    await call_ws_handler(ws_complete_task, hass, conn, {"id": 1, "type": "x", "entry_id": obj.entry_id, "task_id": TASK_ID_1})
    assert_ws_success(conn)
    await hass.async_block_till_done()
    assert (store.get_part_stock(CELLS), store.get_part_restoring(CELLS)) == (0, 2), "the count itself stands"
    assert restocked == [], "a use was announced as a restock"
