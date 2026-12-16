"""The edges of helpers/schedule.py the weekly mutation run asks for.

The companion of test_mutation_boundaries.py, which says what belongs here
(docs/design/mutation-testing.md). 10 March 2026, the day these cases stand
on, is the second Tuesday of a month that begins on a Sunday.
"""

from __future__ import annotations

from collections.abc import Generator
from dataclasses import FrozenInstanceError
from datetime import date, timedelta
from typing import Any

import pytest

from custom_components.maintenance_supporter.const import MAX_SERIES_COUNT
from custom_components.maintenance_supporter.helpers import schedule as engine
from custom_components.maintenance_supporter.helpers.schedule import Schedule

TODAY = date(2026, 3, 10)


@pytest.fixture(autouse=True)
def mock_dependencies() -> None:
    """Nothing here needs Home Assistant, so a mutant costs no setup of it."""


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations() -> None:
    """See mock_dependencies."""


@pytest.fixture(autouse=True)
def _no_calendar() -> Generator[None]:
    yield
    engine.set_calendar_occurrence_provider(None)


def _day(text: str | None) -> date | None:
    return date.fromisoformat(text) if text else None


def _due(
    rule: dict[str, Any],
    *,
    done: str | None = None,
    created: str | None = None,
    planned: str | None = None,
    override: str | None = None,
    times: int = 0,
    planned_day: int | None = None,
) -> str | None:
    result = Schedule.from_dict(rule).next_due(
        last_performed=_day(done),
        created_at=_day(created),
        last_planned_due=_day(planned),
        today=TODAY,
        times_performed=times,
        due_override=_day(override),
        planned_day=planned_day,
    )
    return result.isoformat() if result else None


# ─── reading what is stored ──────────────────────────────────────────────


@pytest.mark.parametrize(
    ("raw", "value"),
    [(3, 3), (3.0, 3), (3.5, None), (" 4 ", 4), ("4.0", 4), ("4.5", None), ("x", None), (True, None), (False, None), (None, None), ([1], None)],
)
def test_whole_numbers_however_they_were_stored(raw: Any, value: int | None) -> None:
    assert engine._coerce_int(raw) == value


@pytest.mark.parametrize(
    ("every", "unit", "kept"),
    [
        (1, "days", 1),
        (0, "days", None),
        (-1, "days", None),
        (3650, "days", 3650),
        (3651, "days", 3650),
        (521, "weeks", 521),
        (522, "weeks", 521),
        (120, "months", 120),
        (121, "months", 120),
        (10, "years", 10),
        (11, "years", 10),
        (4000, "fortnights", 3650),
    ],
)
def test_interval_count_is_one_to_ten_years(every: int, unit: str, kept: int | None) -> None:
    assert engine._sanitize_every(every, unit) == kept


@pytest.mark.parametrize(
    ("clean", "allowed", "refused"),
    [
        (engine._sanitize_nth, [-1, 1, 5], [-2, 0, 6, None]),
        (engine._sanitize_weekday, [0, 6], [-1, 7, None]),
        (engine._sanitize_day, [-1, 1, 31], [-2, 0, 32, None]),
    ],
)
def test_pattern_numbers_at_their_limits(clean: Any, allowed: list[int], refused: list[int | None]) -> None:
    assert [clean(value) for value in allowed] == allowed
    assert [clean(value) for value in refused] == [None] * len(refused)


def test_pattern_lists_are_sorted_and_hold_only_what_exists() -> None:
    assert engine._sanitize_weekdays([6, 0, "3", 6, 7, -1]) == (0, 3, 6)
    assert engine._sanitize_months([12, 1, "3", 12, 13, 0]) == (1, 3, 12)
    assert engine._sanitize_weekdays((2,)) == (2,)
    assert engine._sanitize_months((2,)) == (2,)
    assert engine._sanitize_weekdays("12") == engine._sanitize_months("12") == ()


def test_offset_unit_and_anchor() -> None:
    assert [engine._sanitize_offset(raw) for raw in (-16, -15, 0, 15, 16, None, "x")] == [-15, -15, 0, 15, 15, 0, 0]
    assert [engine._sanitize_unit(raw) for raw in ("weeks", "fortnights", None, ["days"])] == ["weeks", "days", "days", "days"]
    assert [engine._sanitize_anchor(raw) for raw in ("planned", "completion", "other", None)] == ["planned", "completion", "completion", "completion"]


def test_calendar_entity_id() -> None:
    longest = "calendar." + "a" * 246  # 255, the longest entity id
    assert engine._sanitize_calendar_entity(longest) == longest
    assert engine._sanitize_calendar_entity(longest + "a") is None
    assert engine._sanitize_calendar_entity(" calendar.a ") == "calendar.a"
    for nothing in ("calendar.", "sensor.waste", "", None, 7):
        assert engine._sanitize_calendar_entity(nothing) is None


def test_series_end() -> None:
    assert engine._parse_ends({"count": 1, "until": "2026-12-31"}) == (1, date(2026, 12, 31))
    assert engine._parse_ends({"count": 0, "until": "never"}) == (None, None)
    assert engine._parse_ends({"count": MAX_SERIES_COUNT, "until": 7}) == (MAX_SERIES_COUNT, None)
    assert engine._parse_ends({"count": MAX_SERIES_COUNT + 1}) == (MAX_SERIES_COUNT, None)
    assert engine._parse_ends(None) == engine._parse_ends("soon") == (None, None)


# ─── keep_month_filter ───────────────────────────────────────────────────


def _months_after_edit(new: dict[str, Any], sent: Any, previous: Any) -> Any:
    engine.keep_month_filter(new, sent, previous)
    return new.get("months")


def test_an_edit_that_names_no_months_keeps_them() -> None:
    stored = {"kind": "day_of_month", "day": 1, "months": [9]}
    nth = {"kind": "nth_weekday", "nth": 1, "weekday": 5}
    assert _months_after_edit({"kind": "day_of_month", "day": 2}, {"day": 2}, stored) == [9]
    assert _months_after_edit({"kind": "day_of_month", "day": 2}, None, stored) == [9]
    assert _months_after_edit(dict(nth), {}, {**nth, "months": [9]}) == [9]
    # It names them, also as none at all.
    assert _months_after_edit({"kind": "day_of_month", "day": 2, "months": [4]}, {"months": [4]}, stored) == [4]
    assert _months_after_edit({"kind": "day_of_month", "day": 2}, {"months": []}, stored) is None
    # Another kind, or nothing stored to keep.
    assert _months_after_edit(dict(nth), {}, stored) is None
    assert _months_after_edit({"kind": "weekdays", "weekdays": [1]}, {}, {"kind": "weekdays", "months": [9]}) is None
    assert _months_after_edit({"kind": "day_of_month", "day": 2}, {}, None) is None
    assert _months_after_edit({"kind": "day_of_month", "day": 2}, {}, {"kind": "day_of_month", "day": 1}) is None


# ─── the length of a cycle ───────────────────────────────────────────────


@pytest.mark.parametrize(
    ("rule", "days"),
    [
        ({"kind": "interval", "every": 6, "unit": "months"}, 181),
        ({"kind": "weekdays", "weekdays": []}, 7),
        ({"kind": "weekdays", "weekdays": [0]}, 7),
        ({"kind": "weekdays", "weekdays": [0, 2, 4]}, 2),
        ({"kind": "weekdays", "weekdays": [1, 5]}, 3),
        ({"kind": "weekdays", "weekdays": [3, 5]}, 2),
        ({"kind": "weekdays", "weekdays": [0, 6]}, 1),
        ({"kind": "day_of_month", "day": 1}, 30),
        ({"kind": "day_of_month", "day": 1, "months": [9]}, 365),
        ({"kind": "nth_weekday", "nth": 1, "weekday": 0, "months": [3, 9]}, 182),
        ({"kind": "nth_weekday", "nth": 1, "weekday": 0, "months": [2, 9]}, 152),
        ({"kind": "day_of_month", "day": 1, "months": [1, 12]}, 30),
        ({"kind": "one_time", "due_date": "2026-04-01"}, 0),
        ({"kind": "manual"}, 0),
    ],
)
def test_span_of_a_cycle(rule: dict[str, Any], days: int) -> None:
    assert Schedule.from_dict(rule).span_days() == days


def _calendar(*days: Any) -> dict[str, Any]:
    engine.set_calendar_occurrence_provider(lambda entity_id: list(days) if entity_id == "calendar.waste" else [])
    return {"kind": "calendar", "entity_id": "calendar.waste"}


def test_span_of_a_calendar_is_the_usual_gap_between_its_events() -> None:
    days = [date(2026, 3, 2), date(2026, 3, 9), date(2026, 3, 23), date(2026, 3, 24)]
    assert Schedule.from_dict(_calendar()).span_days() == 7
    assert Schedule.from_dict(_calendar(days[0])).span_days() == 7
    assert Schedule.from_dict(_calendar(*days[:2])).span_days() == 7
    assert Schedule.from_dict(_calendar(*days[1:3])).span_days() == 14
    assert Schedule.from_dict(_calendar(*days[2:])).span_days() == 1
    assert Schedule.from_dict(_calendar(*days[:3])).span_days() == 10  # 7 and 14


def test_calendar_dates_are_sorted_single_days_and_never_raise(caplog: pytest.LogCaptureFixture) -> None:
    _calendar(date(2026, 3, 9), "2026-03-01", date(2026, 3, 2), date(2026, 3, 9))
    assert engine.calendar_occurrences("calendar.waste") == (date(2026, 3, 2), date(2026, 3, 9))
    engine.set_calendar_occurrence_provider(lambda _entity_id: [TODAY])
    assert engine.calendar_occurrences("") == (), "no calendar is not asked for"

    def broken(_entity_id: str) -> list[date]:
        raise RuntimeError

    engine.set_calendar_occurrence_provider(broken)
    assert engine.calendar_occurrences("calendar.a") == engine.calendar_occurrences("calendar.a") == ()
    assert engine.calendar_occurrences("calendar.b") == ()
    assert caplog.text.count("Calendar dates of calendar.a could not be read") == 1
    assert caplog.text.count("Calendar dates of calendar.b could not be read") == 1
    assert "RuntimeError" in caplog.text, "the log says what went wrong"


# ─── the next due date ───────────────────────────────────────────────────


WEEKLY = {"kind": "interval", "every": 1, "unit": "weeks"}


def test_the_first_cycle_counts_from_the_day_the_task_was_made() -> None:
    assert _due(WEEKLY) == "2026-03-17"
    assert _due(WEEKLY, created="2026-03-01") == "2026-03-08"
    planned = {**WEEKLY, "anchor": "planned"}
    assert _due(planned) == "2026-03-17"
    assert _due(planned, created="2026-03-01") == "2026-03-08"
    assert _due({"kind": "interval", "every": 2, "unit": "months", "anchor": "planned"}) == "2026-05-10"
    assert _due({"kind": "weekdays", "weekdays": [1]}) == "2026-03-10"
    assert _due({"kind": "weekdays", "weekdays": [1]}, created="2026-03-01") == "2026-03-03"
    assert _due({"kind": "interval", "every": None}) is None
    assert _due({"kind": "manual"}, done="2026-03-01") is None


def test_one_time_is_its_date_until_it_is_done() -> None:
    rule = {"kind": "one_time", "due_date": "2026-04-01"}
    assert _due(rule) == "2026-04-01"
    assert _due(rule, done="2026-03-01") is None
    assert _due({"kind": "one_time"}) is None
    # Put off, the new date counts.
    assert _due(rule, override="2026-04-05") == "2026-04-05"


@pytest.mark.parametrize(
    ("done", "planned", "due"),
    [
        ("2026-03-08", "2026-03-10", "2026-03-17"),  # early: one week on from the plan
        ("2026-03-10", "2026-03-10", "2026-03-17"),
        ("2026-03-16", "2026-03-10", "2026-03-17"),  # late, the week is not over
        ("2026-03-17", "2026-03-10", "2026-03-24"),  # late by a whole one
        ("2026-03-18", "2026-03-10", "2026-03-24"),
        ("2026-03-10", None, "2026-03-17"),
    ],
)
def test_a_planned_weekly_grid_does_not_drift(done: str, planned: str | None, due: str) -> None:
    assert _due({**WEEKLY, "anchor": "planned"}, done=done, planned=planned) == due
    assert _due({"kind": "interval", "every": 7, "anchor": "planned"}, done=done, planned=planned) == due


@pytest.mark.parametrize(
    ("done", "planned", "day", "due"),
    [
        ("2026-01-31", "2026-01-31", None, "2026-02-28"),
        ("2026-02-28", "2026-02-28", 31, "2026-03-31"),
        ("2026-02-28", "2026-02-28", None, "2026-03-28"),
        ("2026-02-28", "2026-02-28", 28, "2026-03-28"),
        ("2026-02-28", None, 31, "2026-03-28"),  # no plan to carry a day for
        ("2026-03-28", "2026-02-28", None, "2026-04-28"),  # done on the next date: covered
        ("2026-03-27", "2026-02-28", None, "2026-03-28"),
        ("2026-06-01", "2026-02-28", 31, "2026-06-30"),
    ],
)
def test_a_planned_monthly_grid_keeps_its_day(done: str, planned: str | None, day: int | None, due: str) -> None:
    rule = {"kind": "interval", "every": 1, "unit": "months", "anchor": "planned"}
    assert _due(rule, done=done, planned=planned, planned_day=day) == due


def test_a_planned_grid_gives_up_after_two_thousand_steps() -> None:
    rule = {"kind": "interval", "every": 1, "unit": "months", "anchor": "planned"}
    assert _due(rule, done="2192-08-15", planned="2026-01-15") == "2192-09-15"
    assert _due(rule, done="2300-01-01", planned="2026-01-15") == "2192-09-15"


def test_a_date_past_the_calendar_is_no_date() -> None:
    assert _due(WEEKLY, done="9999-12-30") is None
    assert _due({"kind": "interval", "every": 1, "unit": "months"}, done="9999-12-30") is None


# ─── put off ─────────────────────────────────────────────────────────────


def test_a_postponed_date_counts_until_the_task_is_done_after_it() -> None:
    assert _due(WEEKLY, done="2026-03-03", override="2026-03-12") == "2026-03-12"
    assert _due(WEEKLY, override="2026-03-12") == "2026-03-12"
    assert _due(WEEKLY, done="2026-03-12", override="2026-03-12") == "2026-03-19"
    assert _due(WEEKLY, done="2026-03-13", override="2026-03-12") == "2026-03-20"


def test_a_postponed_date_and_the_end_of_the_series() -> None:
    until = {**WEEKLY, "ends": {"until": "2026-03-12"}}
    # The last date of the series, moved past its end, is still that date.
    assert _due(until, done="2026-03-03", override="2026-03-20") == "2026-03-20"
    assert _due(until, done="2026-03-03", override="2026-03-12") == "2026-03-12"
    # There was none left to move, but a date inside the series is one.
    assert _due(until, done="2026-03-06", override="2026-03-20") is None
    assert _due(until, done="2026-03-06", override="2026-03-12") == "2026-03-12"
    three = {**WEEKLY, "ends": {"count": 3}}
    assert _due(three, done="2026-03-03", override="2026-03-20", times=2) == "2026-03-20"
    assert _due(three, done="2026-03-03", override="2026-03-20", times=3) is None


def test_a_series_ends_with_its_last_date_or_its_last_completion() -> None:
    assert _due({**WEEKLY, "ends": {"until": "2026-03-10"}}, done="2026-03-03") == "2026-03-10"
    assert _due({**WEEKLY, "ends": {"until": "2026-03-09"}}, done="2026-03-03") is None
    assert _due({**WEEKLY, "ends": {"count": 2}}, done="2026-03-03", times=1) == "2026-03-10"
    assert _due({**WEEKLY, "ends": {"count": 2}}, done="2026-03-03", times=2) is None


# ─── fixed patterns ──────────────────────────────────────────────────────


TUESDAYS = {"kind": "weekdays", "weekdays": [1]}


@pytest.mark.parametrize(
    ("done", "planned", "due"),
    [
        ("2026-03-03", None, "2026-03-10"),
        ("2026-03-08", None, "2026-03-10"),
        ("2026-03-08", "2026-03-10", "2026-03-17"),  # done early for the 10th
        ("2026-03-08", "2026-03-17", "2026-03-24"),  # and for the one after it
        ("2026-03-10", "2026-03-10", "2026-03-17"),
        ("2026-03-11", "2026-03-10", "2026-03-17"),  # done late: the next is a new one
        ("2026-03-08", "2026-03-11", "2026-03-10"),  # no date of this pattern covers nothing
    ],
)
def test_done_early_covers_the_date_it_was_done_for(done: str, planned: str | None, due: str) -> None:
    assert _due(TUESDAYS, done=done, planned=planned) == due


@pytest.mark.parametrize(
    ("rule", "done", "due"),
    [
        ({"kind": "nth_weekday", "nth": 2, "weekday": 1}, "2026-03-09", "2026-03-10"),
        ({"kind": "nth_weekday", "nth": 2, "weekday": 1}, "2026-03-10", "2026-04-14"),
        ({"kind": "nth_weekday", "nth": 2, "weekday": 1, "months": [9]}, "2026-03-09", "2026-09-08"),
        ({"kind": "nth_weekday", "nth": -1, "weekday": 1}, "2026-03-10", "2026-03-31"),
        ({"kind": "nth_weekday", "nth": 2}, "2026-03-09", None),
        ({"kind": "nth_weekday", "weekday": 2}, "2026-03-09", None),
        ({"kind": "day_of_month", "day": 10}, "2026-03-09", "2026-03-10"),
        ({"kind": "day_of_month", "day": 10}, "2026-03-10", "2026-04-10"),
        ({"kind": "day_of_month", "day": 31, "months": [4]}, "2026-03-10", "2026-04-30"),
        ({"kind": "day_of_month"}, "2026-03-09", None),
        ({"kind": "weekdays"}, "2026-03-09", None),
        # An offset moves the date, and what counts as before it.
        ({"kind": "day_of_month", "day": 10, "offset": -2}, "2026-03-07", "2026-03-08"),
        ({"kind": "day_of_month", "day": 10, "offset": -2}, "2026-03-08", "2026-04-08"),
        ({"kind": "day_of_month", "day": 10, "offset": 3}, "2026-03-12", "2026-03-13"),
        ({"kind": "day_of_month", "day": 10, "offset": 3}, "2026-03-13", "2026-04-13"),
        # The last day of May 2026 is a Sunday: a business day rolls it back.
        ({"kind": "day_of_month", "day": -1, "business": True}, "2026-05-28", "2026-05-29"),
        ({"kind": "day_of_month", "day": -1, "business": True}, "2026-05-29", "2026-06-30"),
        ({"kind": "day_of_month", "day": -1, "business": True}, "2026-05-30", "2026-06-30"),
        ({"kind": "day_of_month", "day": -1, "business": "yes"}, "2026-05-28", "2026-05-31"),
        ({"kind": "day_of_month", "day": -1, "business": True, "offset": -1}, "2026-05-27", "2026-05-28"),
    ],
)
def test_next_date_of_a_pattern(rule: dict[str, Any], done: str, due: str | None) -> None:
    assert _due(rule, done=done) == due


def test_next_event_of_a_calendar() -> None:
    rule = _calendar(date(2026, 3, 10), date(2026, 3, 24))
    assert _due(rule) == "2026-03-10"
    assert _due(rule, done="2026-03-09") == "2026-03-10"
    assert _due(rule, done="2026-03-10") == "2026-03-24"
    assert _due(rule, done="2026-03-24") is None
    assert _due({"kind": "calendar"}) is None
    # Bins out the evening before.
    assert _due({**rule, "offset": -1}, done="2026-03-10") == "2026-03-23"


# ─── the season ──────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("rule", "done", "due"),
    [
        ({**WEEKLY, "season_months": [3]}, "2026-03-03", "2026-03-10"),
        ({**WEEKLY, "season_months": [4, 5]}, "2026-03-03", "2026-04-01"),
        ({**WEEKLY, "season_months": [12]}, "2026-03-03", "2026-12-01"),
        ({**WEEKLY, "season_months": [1]}, "2026-03-03", "2027-01-01"),
        ({**WEEKLY, "season_months": [2]}, "2026-03-03", "2027-02-01"),
        # A pattern keeps its pattern in the season.
        ({"kind": "nth_weekday", "nth": 2, "weekday": 1, "season_months": [6]}, "2026-03-03", "2026-06-09"),
        ({"kind": "day_of_month", "day": 1, "season_months": [6]}, "2026-03-03", "2026-06-01"),
        # April 2026 has no fifth Friday, May has.
        ({"kind": "nth_weekday", "nth": 5, "weekday": 4, "season_months": [4, 5]}, "2026-03-03", "2026-05-29"),
        # Moved out of the season by its offset, it is the next one inside.
        ({"kind": "day_of_month", "day": 1, "offset": -1, "season_months": [6]}, "2026-03-03", "2026-06-30"),
        # A planned interval stays on its grid.
        ({**WEEKLY, "anchor": "planned", "season_months": [4, 5]}, "2026-03-03", "2026-04-07"),
        ({**WEEKLY, "anchor": "planned", "season_months": [3]}, "2026-03-03", "2026-03-10"),
        ({"kind": "interval", "every": 1, "unit": "months", "anchor": "planned", "season_months": [5]}, "2026-03-03", "2026-05-03"),
        ({"kind": "interval", "every": 2, "unit": "months", "anchor": "planned", "season_months": [1]}, "2026-03-31", "2027-01-31"),
        # A yearly grid that never meets the season: its first day.
        ({"kind": "interval", "every": 1, "unit": "years", "anchor": "planned", "season_months": [6]}, "2026-03-03", "2027-06-01"),
    ],
)
def test_season(rule: dict[str, Any], done: str, due: str) -> None:
    assert _due(rule, done=done, planned=done) == due


def test_season_and_a_calendar_that_ran_out() -> None:
    rule = _calendar(date(2026, 3, 10), date(2026, 4, 7))
    assert _due({**rule, "season_months": [4]}, done="2026-03-01") == "2026-04-07"
    assert _due({**rule, "season_months": [6]}, done="2026-03-01") is None


def test_a_planned_series_in_season_from_its_first_day() -> None:
    rule = {"kind": "interval", "every": 1, "unit": "months", "anchor": "planned", "season_months": [6, 7]}
    assert _due(rule) == "2026-06-10"


# ─── the day a monthly series stands for ─────────────────────────────────


@pytest.mark.parametrize(
    ("intended", "grid", "carried"),
    [
        (31, "2026-02-28", 31),
        (29, "2026-02-28", 29),
        (28, "2026-02-28", None),  # its own day
        (31, "2026-03-30", None),  # not the end of that month
        (31, "2026-03-31", None),
        (31, "2026-04-30", 31),
        (32, "2026-02-28", None),
        (None, "2026-02-28", None),
        (0, "2026-02-28", None),
    ],
)
def test_carried_day(intended: int | None, grid: str, carried: int | None) -> None:
    day = date.fromisoformat(grid)
    for unit in ("months", "years"):
        assert Schedule(kind="interval", every=1, unit=unit, anchor="planned").carry_planned_day(intended, day) == carried
    for other in (
        Schedule(kind="interval", every=1, unit="weeks", anchor="planned"),
        Schedule(kind="interval", every=1, unit="months"),
        Schedule(kind="day_of_month", day=31, unit="months", anchor="planned"),
    ):
        assert other.carry_planned_day(intended, day) is None


# ─── stored and read back ────────────────────────────────────────────────


@pytest.mark.parametrize(
    "stored",
    [
        {"kind": "interval", "every": 3},
        {"kind": "interval", "every": 3, "unit": "weeks", "anchor": "planned", "season_months": [4, 5], "ends": {"count": 4, "until": "2027-01-01"}},
        {"kind": "one_time", "due_date": "2026-04-01"},
        {"kind": "weekdays", "weekdays": [0, 3], "offset": -1, "season_months": [4], "ends": {"count": 4}},
        {"kind": "nth_weekday", "nth": -1, "weekday": 5, "months": [2, 8], "offset": 2, "ends": {"until": "2027-01-01"}},
        {"kind": "nth_weekday", "nth": 1, "weekday": 0},
        {"kind": "day_of_month", "day": -1, "months": [2, 8], "business": True, "offset": 2, "season_months": [2]},
        {"kind": "day_of_month", "day": 1},
        {"kind": "calendar", "entity_id": "calendar.waste", "offset": -1, "season_months": [4]},
        {"kind": "manual"},
    ],
)
def test_a_stored_schedule_reads_back_as_itself(stored: dict[str, Any]) -> None:
    assert Schedule.from_dict(stored).to_dict() == stored


def test_what_a_kind_does_not_have_is_not_stored() -> None:
    everything = {"season_months": (4,), "ends_count": 2, "ends_until": TODAY, "offset_days": 2, "months": (3,), "business": True}
    assert Schedule(kind="one_time", due_date=TODAY, **everything).to_dict() == {"kind": "one_time", "due_date": "2026-03-10"}
    assert Schedule(kind="one_time").to_dict() == {"kind": "one_time"}
    assert Schedule(kind="manual", **everything).to_dict() == {"kind": "manual"}
    assert "offset" not in Schedule(kind="interval", every=1, **everything).to_dict()
    assert Schedule().is_finite() is False
    assert Schedule(ends_count=1).is_finite() is Schedule(ends_until=TODAY).is_finite() is True
    assert Schedule.from_dict({}).kind == Schedule.from_dict({"kind": "lunar"}).kind == "manual"


def test_a_schedule_is_a_value() -> None:
    """Parsed schedules are shared between readers, so none can change one."""
    with pytest.raises(FrozenInstanceError):
        Schedule().kind = "interval"  # type: ignore[misc]


def test_a_series_not_counted_yet_has_all_its_dates() -> None:
    once = Schedule(kind="interval", every=1, ends_count=1)
    assert once.next_due(last_performed=None, created_at=None, last_planned_due=None, today=TODAY) == date(2026, 3, 11)


def test_the_flat_fields_of_old_tasks() -> None:
    assert Schedule.parse({"interval_days": 30}) == Schedule(kind="interval", every=30)
    assert Schedule.parse({"interval_days": 0}) == Schedule()
    assert Schedule.parse({"schedule_type": "one_time", "due_date": "2026-04-01", "interval_days": 3}) == Schedule(kind="one_time", due_date=date(2026, 4, 1))
    assert Schedule.parse({"interval_days": 2, "interval_unit": "weeks", "interval_anchor": "planned"}) == Schedule(
        kind="interval", every=2, unit="weeks", anchor="planned"
    )


# ─── what comes next ─────────────────────────────────────────────────────


def _preview(rule: dict[str, Any], **state: Any) -> tuple[list[str], bool]:
    days, ended = engine.preview_occurrences(Schedule.from_dict(rule), last_performed=state.pop("done", None), today=TODAY, **state)
    return [day.isoformat() for day in days], ended


def test_preview_steps_on_as_if_done_in_time() -> None:
    assert _preview(WEEKLY) == (["2026-03-17", "2026-03-24", "2026-03-31"], False)
    assert _preview(TUESDAYS, count=2) == (["2026-03-10", "2026-03-17"], False)
    assert _preview({**WEEKLY, "ends": {"count": 3}}, times_performed=1) == (["2026-03-17", "2026-03-24"], True)
    assert _preview({**WEEKLY, "ends": {"count": 3}}) == (["2026-03-17", "2026-03-24", "2026-03-31"], False)
    assert _preview({"kind": "one_time", "due_date": "2026-04-01"}) == (["2026-04-01"], True)
    monthly = {"kind": "interval", "every": 1, "unit": "months", "anchor": "planned"}
    assert _preview(monthly, created_at=date(2026, 1, 31)) == (["2026-02-28", "2026-03-31", "2026-04-30"], False)
    assert _preview(monthly, done=date(2026, 2, 28), last_planned_due=date(2026, 2, 28), planned_day=31, count=1) == (["2026-03-31"], False)
    # Put off once: the dates after it stand where they stood.
    planned = {**WEEKLY, "anchor": "planned"}
    state = {"done": date(2026, 3, 3), "last_planned_due": date(2026, 3, 3)}
    assert _preview(planned, **state, due_override=date(2026, 3, 12)) == (["2026-03-12", "2026-03-17", "2026-03-24"], False)


def test_preview_of_a_calendar_that_ran_out_is_not_the_end_of_a_series() -> None:
    rule = _calendar(date(2026, 3, 10))
    assert _preview(rule) == (["2026-03-10"], False)
    assert _preview({**rule, "ends": {"count": 5}}) == (["2026-03-10"], True)


def test_coming_dates_of_the_calendar_tab() -> None:
    coming = engine.upcoming_occurrences
    assert coming({"schedule": TUESDAYS}, today=TODAY) == ["2026-03-10", "2026-03-17", "2026-03-24", "2026-03-31", "2026-04-07"]
    assert coming({"schedule": TUESDAYS, "last_performed": "2026-03-10T08:00:00+00:00"}, today=TODAY, count=1) == ["2026-03-17"]
    # Overdue since the 3rd: the missed date is not a coming one.
    assert coming({"schedule": TUESDAYS, "last_performed": "2026-02-24"}, today=TODAY, count=2) == ["2026-03-10", "2026-03-17"]
    assert coming({"schedule": {**TUESDAYS, "ends": {"count": 2}}}, today=TODAY, times_performed=1) == ["2026-03-10"]
    assert coming({"schedule": {**TUESDAYS, "ends": {"count": 2}}}, today=TODAY) == ["2026-03-10", "2026-03-17"]
    # What cannot be read as a day counts as never done.
    assert coming({"schedule": TUESDAYS, "last_performed": 7}, today=TODAY, count=1) == ["2026-03-10"]
    # Put off from Wednesday to today: today is not overdue, and Wednesday is covered.
    wednesdays = {"schedule": {"kind": "weekdays", "weekdays": [2]}, "last_performed": "2026-03-04", "due_override": "2026-03-10"}
    assert coming(wednesdays, today=TODAY, count=2) == ["2026-03-10", "2026-03-18"]
    for other in (WEEKLY, {"kind": "one_time", "due_date": "2026-04-01"}, {"kind": "manual"}):
        assert coming({"schedule": other}, today=TODAY) == []


def test_cycle_state_reads_only_what_it_can() -> None:
    full = {"last_planned_due": "2026-03-10", "planned_day": 31, "due_override": "2026-03-12", "created_at": "2026-01-31T10:00:00+00:00"}
    assert engine.cycle_state(full) == {
        "last_planned_due": date(2026, 3, 10),
        "planned_day": 31,
        "due_override": date(2026, 3, 12),
        "created_at": date(2026, 1, 31),
    }
    nothing = dict.fromkeys(full)
    assert engine.cycle_state({}) == engine.cycle_state({"last_planned_due": 7, "planned_day": True, "due_override": 7, "created_at": 7}) == nothing


# ─── refusals, kinds, the flat view ──────────────────────────────────────


def test_refusal_of_a_schedule_that_never_comes_due() -> None:
    def refusal(rule: dict[str, Any], **fields: Any) -> str | None:
        return engine.nested_schedule_refusal(Schedule.from_dict(rule), **fields)

    bare = {"kind": "interval"}
    assert refusal(bare) == engine.TIME_BASED_NEEDS_INTERVAL
    assert refusal(bare, stored_kind="manual") == engine.TIME_BASED_NEEDS_INTERVAL
    assert refusal(bare, interval_days=7) is refusal(bare, stored_kind="interval") is refusal(WEEKLY) is None
    for rule, missing, why in (
        ({"kind": "one_time", "due_date": "2026-04-01"}, "due_date", engine.ONE_TIME_NEEDS_DATE),
        ({"kind": "weekdays", "weekdays": [0]}, "weekdays", engine.WEEKDAYS_NEED_A_DAY),
        ({"kind": "nth_weekday", "nth": 1, "weekday": 0}, "nth", engine.PATTERN_INCOMPLETE),
        ({"kind": "nth_weekday", "nth": 1, "weekday": 0}, "weekday", engine.PATTERN_INCOMPLETE),
        ({"kind": "day_of_month", "day": 1}, "day", engine.PATTERN_INCOMPLETE),
        ({"kind": "calendar", "entity_id": "calendar.a"}, "entity_id", engine.PATTERN_INCOMPLETE),
    ):
        assert refusal(rule) is None
        assert refusal({key: value for key, value in rule.items() if key != missing}) == why
    assert refusal({"kind": "manual"}) is None


def test_refusal_of_flat_fields_that_contradict_each_other() -> None:
    def refused(kind: str, interval_days: Any = None, due_date: Any = None, **stored: Any) -> bool:
        return engine.flat_recurrence_refusal(kind, interval_days=interval_days, due_date=due_date, **stored) is not None

    assert refused("hourly")
    assert refused("one_time") and not refused("one_time", due_date="2026-04-01") and not refused("one_time", stored_due="2026-04-01")
    assert refused("manual", 7) and not refused("manual")
    assert refused("time_based") and not refused("time_based", 7) and not refused("time_based", stored_kind="interval")
    assert refused("time_based", stored_kind="manual")
    assert not refused("sensor_based") and not refused("sensor_based", 7)


def test_the_kind_a_create_without_one_asks_for() -> None:
    implied = engine.implied_schedule_type
    assert implied(interval_days=None, due_date=None) == "manual"
    assert implied(interval_days=7, due_date=None) == "time_based"
    assert implied(interval_days=7, due_date="2026-04-01") == "one_time"
    assert implied(interval_days=None, due_date=None, schedule=TUESDAYS) == "time_based"
    assert implied(interval_days=None, due_date=None, schedule={"kind": "one_time"}) == "one_time"
    assert implied(interval_days=7, due_date=None, schedule={"kind": "manual"}) == "manual"


def test_recurring_and_the_old_names_of_the_kinds() -> None:
    names = {
        "interval": (True, "time_based"),
        "weekdays": (True, "weekdays"),
        "nth_weekday": (True, "nth_weekday"),
        "day_of_month": (True, "day_of_month"),
        "calendar": (True, "calendar"),
        "one_time": (False, "one_time"),
        "manual": (False, "manual"),
    }
    for kind, (recurring, flat) in names.items():
        assert engine.is_recurring({"schedule": {"kind": kind}}) is recurring
        assert Schedule(kind=kind).is_calendar_kind is (recurring and kind != "interval")
        assert engine.legacy_schedule_type(Schedule(kind=kind), has_trigger=False) == flat
        assert engine.legacy_schedule_type(Schedule(kind=kind), has_trigger=True) == "sensor_based"


def _stored(task: dict[str, Any]) -> dict[str, Any]:
    return engine.normalize_task_storage(task)


def test_flat_fields_are_folded_into_the_stored_schedule() -> None:
    weekly = {"kind": "interval", "every": 2, "unit": "weeks", "season_months": [4], "ends": {"count": 3}}
    assert _stored({"name": "x"}) == {"name": "x", "schedule": {"kind": "manual"}}
    assert _stored({"schedule": weekly}) == {"schedule": weekly}
    assert _stored({"interval_days": 5, "trigger_config": None}) == {"schedule": {"kind": "interval", "every": 5}}
    assert _stored({"trigger_config": {"type": "counter"}, "schedule": weekly})["trigger_config"] == {"type": "counter"}
    # A changed count keeps the unit, the season and the end.
    assert _stored({"schedule": weekly, "interval_days": 3}) == {"schedule": {**weekly, "every": 3}}
    # A one-time task has no season to keep.
    assert _stored({"schedule": weekly, "schedule_type": "one_time", "due_date": "2026-04-01"}) == {"schedule": {"kind": "one_time", "due_date": "2026-04-01"}}
    # A pattern the flat fields cannot say stays what it is.
    assert _stored({"schedule": TUESDAYS, "interval_days": 3, "schedule_type": "time_based"}) == {"schedule": TUESDAYS}


def test_a_one_time_task_with_a_rule_stays_one_time() -> None:
    rule = {"type": "counter"}
    once = {"kind": "one_time", "due_date": "2026-04-01"}

    def edited(**flat: Any) -> dict[str, Any]:
        return _stored({"schedule": once, "trigger_config": rule, **flat})["schedule"]

    assert edited(due_date="2026-05-01") == {"kind": "one_time", "due_date": "2026-05-01"}
    assert edited(schedule_type="sensor_based") == once
    assert edited(schedule_type="sensor_based", due_date="2026-05-01") == {"kind": "one_time", "due_date": "2026-05-01"}
    assert edited(schedule_type="sensor_based", due_date=None) == {"kind": "manual"}
    assert edited(interval_days=7) == {"kind": "interval", "every": 7}
    assert edited(schedule_type="manual") == {"kind": "manual"}


def test_the_flat_view_of_both_shapes() -> None:
    assert engine.read_legacy_fields({}) == {
        "schedule_type": "time_based",
        "interval_days": None,
        "interval_unit": "days",
        "interval_anchor": "completion",
        "due_date": None,
    }
    assert engine.read_legacy_fields({"schedule": {"kind": "one_time", "due_date": "2026-04-01"}})["due_date"] == "2026-04-01"
    assert engine.read_legacy_fields({"schedule": WEEKLY, "trigger_config": {"type": "counter"}}) == {
        "schedule_type": "sensor_based",
        "interval_days": 1,
        "interval_unit": "weeks",
        "interval_anchor": "completion",
        "due_date": None,
    }


def test_two_weeks_of_holidays_do_not_stop_the_search(monkeypatch: pytest.MonkeyPatch) -> None:
    """A business day rolled back before the day asked about: the next month."""
    closed = {date(2026, 3, 31) - timedelta(days=back) for back in range(5)}
    monkeypatch.setattr(engine, "roll_back_to_business_day", lambda day: date(2026, 3, 26) if day in closed else day)
    rule = {"kind": "day_of_month", "day": -1, "business": True}
    assert _due(rule, done="2026-03-25") == "2026-03-26"
    assert _due(rule, done="2026-03-26") == "2026-04-30"
