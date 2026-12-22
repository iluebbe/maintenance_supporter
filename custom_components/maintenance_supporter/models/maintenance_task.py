"""Maintenance task model."""

from __future__ import annotations

import random
from collections.abc import Collection, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any, cast
from uuid import uuid4

from homeassistant.util import dt as dt_util

from ..const import (
    DEFAULT_MAX_HISTORY_ENTRIES,
    DEFAULT_WARNING_DAYS,
    HistoryEntryType,
    MaintenanceStatus,
    MaintenanceTypeEnum,
    ScheduleType,
)
from ..helpers.dates import parse_iso_date, stamp_instant
from ..helpers.history import completed_entries, finite_amount, latest_anchor_stamp, signed_amount, trim_history
from ..helpers.numbers import is_whole
from ..helpers.phases import clamp_phase_cursor, current_phase
from ..helpers.rotation_turns import BY_WEEKDAY, pool_of, present, sanitize_weekday_assignees, weekday_turn
from ..helpers.schedule import KIND_ONE_TIME, Schedule, read_legacy_fields
from ..helpers.status import compute_status, effective_warning_days, is_past_schedule_time, needs_both_legs
from .shapes import (
    AdaptiveConfig,
    CompleteWhen,
    HistoryEntry,
    ReadingSlot,
    ReadingValue,
    StoredTask,
    TaskSchedule,
    TriggerConfig,
    UsedPart,
)


def _planned_day_of(raw: Any) -> int | None:
    """``planned_day`` from stored data: a day of month, anything else None."""
    return raw if is_whole(raw) and 1 <= raw <= 31 else None


@dataclass
class MaintenanceTask:
    """Represents a specific maintenance task belonging to an object.

    Examples: 'Filter Cleaning' for Pool Pump, 'Oil Change' for Car.
    """

    # --- Identity ---
    id: str = field(default_factory=lambda: uuid4().hex)
    object_id: str = ""
    name: str = ""
    type: str = MaintenanceTypeEnum.CUSTOM
    enabled: bool = True

    # --- Schedule ---
    schedule_type: str = ScheduleType.TIME_BASED
    interval_days: int | None = None
    interval_unit: str = "days"  # days | weeks | months | years (calendar-aware)
    warning_days: int = DEFAULT_WARNING_DAYS
    # Completion window: max days *before* the due date a task may be completed.
    # None = no restriction (complete any time). 0 = only on/after the due date.
    earliest_completion_days: int | None = None
    last_performed: str | None = None  # ISO format YYYY-MM-DD
    created_at: str | None = None  # ISO date: fallback anchor for next_due when last_performed is None
    interval_anchor: str = "completion"  # "completion" or "planned"
    last_planned_due: str | None = None  # ISO date: anchor for planned mode
    # The day of month a clamped planned anchor stands for (a monthly series
    # on the 31st anchored on 28 February); None when the anchor's own day is
    # meant. See Schedule.carry_planned_day.
    planned_day: int | None = None
    schedule_time: str | None = None  # "HH:MM" in HA's configured TZ; None = midnight (default)
    due_date: str | None = None  # ISO date: one-time task due date (ScheduleType.ONE_TIME)
    # Per-occurrence postpone: an ISO date that overrides just the CURRENT
    # cycle's due date (see Schedule.next_due). Cleared on completion so the
    # next cycle returns to the normal cadence. Dynamic (lives in the Store).
    due_override: str | None = None
    # Raw nested schedule dict (schedule-model v2). The source of truth for the
    # calendar kinds (weekdays/nth_weekday/day_of_month), which the flat fields
    # above can't represent. None for legacy/flat-only data.
    schedule_raw: TaskSchedule | None = None

    # --- Trigger ---
    trigger_config: TriggerConfig | None = None

    # --- Phases (#139): a cyclic sequence of different activities on ONE
    # shared cadence. Definitions + sequence are STATIC config (dict-only,
    # like consumes_parts — the model carries them read-only so complete()
    # can rotate); the cursor is DYNAMIC (Store, like the rotation pointer).
    phases: dict[str, Any] | None = None
    phase_sequence: list[str] = field(default_factory=list)
    phase_cursor: int = 0

    # --- Metadata ---
    notes: str | None = None
    documentation_url: str | None = None
    custom_icon: str | None = None
    nfc_tag_id: str | None = None
    priority: str = "normal"
    labels: list[str] = field(default_factory=list)
    # D#183: external ``todo.*`` lists the task is mirrored into while due
    # (helpers/todo_mirror.py). Static config; the row bookkeeping lives in
    # the Store under ``todo_mirror``.
    mirror_todo_entities: list[str] = field(default_factory=list)
    # #231: False keeps a task without its own lists off the default lists
    # (Settings → General); stored only when False.
    mirror_todo_use_default: bool = True
    # D#229: {"entity_id", "to_state"} — the task completes itself when that
    # entity changes to the state while the task is due
    # (helpers/complete_when.py). Static config.
    complete_when: CompleteWhen | None = None
    # --- Meter readings (v2.20, #83) ---
    # Display unit for the recorded value of a `reading`-type task ("kWh",
    # "m³", …). The value itself lives per completion in the history entry
    # (`reading_value`), so the unit is task-level config, not state.
    reading_unit: str | None = None
    # #161 phase 2: named reading slots [{id, name, unit}] — a task with
    # slots records `reading_values` (a per-slot snapshot) on each
    # completion instead of the single `reading_value` scalar. Shapes and
    # caps: helpers/reading_slots.py.
    readings: list[ReadingSlot] = field(default_factory=list)

    # --- Archive (v2.10.0) ---
    # archived_at is an ISO timestamp; None means active. When set, the task
    # reads the ARCHIVED status (highest precedence) and goes inert everywhere
    # except budget/cost history. archived_reason is one of ARCHIVE_REASON_*
    # (manual | auto | object) and drives the auto-delete + object-cascade rules.
    archived_at: str | None = None
    archived_reason: str | None = None
    # #193: a pause for this one task (the object's pause, per task):
    # paused_at set = paused; paused_until (ISO date) optionally ends it.
    paused_at: str | None = None
    paused_until: str | None = None

    # --- User Assignment ---
    responsible_user_id: str | None = None  # HA user UUID (current pointer)
    assignee_pool: list[str] = field(default_factory=list)  # HA user UUIDs
    rotation_strategy: str | None = None  # round_robin | least_completed | random | by_weekday
    # D#284: by_weekday's person per weekday (0 = Monday; None = anyone).
    weekday_assignees: list[str | None] = field(default_factory=list)

    # --- Checklist ---
    checklist: list[str] = field(default_factory=list)

    # --- Adaptive Scheduling ---
    adaptive_config: AdaptiveConfig | None = None

    # --- History ---
    history: list[HistoryEntry] = field(default_factory=list)

    # #170: reference number within the object ("8.3" = object 8, task 3) —
    # assigned once by the coordinator's refresh, never reused.
    ref_no: int | None = None

    # --- Runtime (not persisted) ---
    _trigger_active: bool = field(default=False, repr=False)
    _trigger_current_value: float | None = field(default=None, repr=False)
    _trigger_problem: str | None = field(default=None, repr=False)

    # --- Computed Properties ---

    @property
    def next_due(self) -> date | None:
        """Calculate the next due date.

        - ``one_time`` tasks are due on ``due_date`` and return ``None`` once
          completed (they archive instead of re-arming).
        - Otherwise the date is ``last_performed (or created_at) + interval``,
          where the interval honours ``interval_unit`` (days/weeks/months/years).
          With ``interval_anchor == "planned"`` the date is computed from the
          previously planned due date to avoid drift for strictly periodic tasks.

        Example (30-day interval, planned for March 1):
          - Completed March 5 → next due: March 31 (not April 4)
          - If never completed the date may be in the past → OVERDUE.
        """
        # Recurrence is computed by the Schedule value object
        # (helpers/schedule.py, Phase 2). ISO parsing stays here at the boundary;
        # a *malformed* last_performed preserves the historical "no next_due".
        last: date | None = None
        if self.last_performed:
            try:
                last = date.fromisoformat(self.last_performed)
            except (ValueError, TypeError):
                return None
        return self._schedule().next_due(
            last_performed=last,
            created_at=parse_iso_date(self.created_at),
            last_planned_due=parse_iso_date(self.last_planned_due),
            today=dt_util.now().date(),
            times_performed=self.times_performed,
            due_override=parse_iso_date(self.due_override),
            planned_day=self.planned_day,
        )

    @property
    def current_phase_name(self) -> str | None:
        """Name of the cycle phase currently due (#139), or None — the model's
        view of ``helpers.phases.current_phase`` (the cursor clamp lives there)."""
        phase = current_phase({"phases": self.phases, "phase_sequence": self.phase_sequence, "phase_cursor": self.phase_cursor})
        return phase.get("name") if phase is not None else None

    def _planned_grid_due(self) -> date | None:
        """``next_due`` WITHOUT the postpone override — the drift-free grid.

        The planned-anchor update in complete()/skip() must anchor on the
        GRID date, not on ``next_due``: that property returns ``due_override``
        when one is set, so anchoring on it made a one-shot postpone shift
        the whole cadence permanently (bug audit 2026-08-22 — a 19-day
        postpone moved every future occurrence by 19 days forever).
        """
        last: date | None = None
        if self.last_performed:
            try:
                last = date.fromisoformat(self.last_performed)
            except (ValueError, TypeError):
                return None
        return self._schedule().next_due(
            last_performed=last,
            created_at=parse_iso_date(self.created_at),
            last_planned_due=parse_iso_date(self.last_planned_due),
            today=dt_util.now().date(),
            times_performed=self.times_performed,
            due_override=None,
            planned_day=self.planned_day,
        )

    def _advance_planned_anchor(self, grid: date) -> None:
        """Make ``grid`` (the occurrence just completed or skipped) the planned
        anchor, remembering the day of month it stands for when it is a
        clamped month end."""
        previous = parse_iso_date(self.last_planned_due) or parse_iso_date(self.last_performed) or parse_iso_date(self.created_at)
        intended = self.planned_day or (previous.day if previous else None)
        self.planned_day = self._schedule().carry_planned_day(intended, grid)
        self.last_planned_due = grid.isoformat()

    def _cover_occurrence(self, day: date) -> None:
        """Closing the cycle on *day* covers the coming occurrence of a
        planned series or a calendar kind: that one becomes the anchor.

        Not when the task had been brought forward (a failed test makes its
        follow-up task due at once, D#321) and *day* is nearer to the
        occurrence before: an alarm planned for 2032 and replaced in 2026
        was due again in 2042. The series then keeps its coming date (bug
        audit 2026-12-22, R7).
        """
        schedule = self._schedule()
        if self.interval_anchor != "planned" and not schedule.is_calendar_kind:
            return
        grid = self._planned_grid_due()
        if grid is None:
            return
        override = parse_iso_date(self.due_override)
        if override is None or override >= grid or (grid - day).days * 2 <= schedule.span_days():
            self._advance_planned_anchor(grid)
            return
        if schedule.is_calendar_kind:
            return
        # An interval counts from its anchor: without one it would count
        # from the day it was done.
        previous = parse_iso_date(self.last_planned_due) or parse_iso_date(self.last_performed) or parse_iso_date(self.created_at)
        if previous is not None:
            self._advance_planned_anchor(previous)

    def _schedule(self) -> Schedule:
        """The recurrence as a value object (see docs/design/schedule-model-v2.md).

        A nested ``schedule_raw`` is authoritative — it's the only representation
        that carries the calendar kinds (weekdays / nth_weekday / day_of_month).
        Otherwise fall back to the flat fields (legacy / old exports)."""
        if isinstance(self.schedule_raw, dict) and self.schedule_raw.get("kind"):
            return Schedule.from_dict(self.schedule_raw)
        return Schedule.from_legacy(
            schedule_type=self.schedule_type,
            interval_days=self.interval_days,
            interval_unit=self.interval_unit,
            interval_anchor=self.interval_anchor,
            due_date=self.due_date,
        )

    @property
    def days_until_due(self) -> int | None:
        """Calculate days until the task is due. Negative means overdue."""
        due = self.next_due
        if due is None:
            return None
        return (due - dt_util.now().date()).days

    def _is_past_schedule_time(self) -> bool:
        """True iff a `schedule_time` is set AND current local time is past it.

        Used as a sub-day refinement of the OVERDUE transition: when `days_until_due`
        is exactly 0, the task is considered overdue once the configured HH:MM has
        passed (in HA's configured TZ). Returns False when no `schedule_time` is set
        — that preserves the historical "due at midnight" semantic.
        """
        return is_past_schedule_time(self.schedule_time)

    @property
    def effective_warning_days(self) -> int:
        """The warning window capped at one interval in real days (#58) —
        what the status ladder compares ``days_until_due`` against; published
        to the coordinator payload for the dict twin (helpers.status)."""
        return effective_warning_days(self.warning_days, self._schedule().span_days())

    @property
    def archived(self) -> bool:
        """True iff the task is archived (retired but retained)."""
        return self.archived_at is not None

    @property
    def status(self) -> MaintenanceStatus:
        """Determine the current status of this task.

        The ladder itself is ``helpers.status.compute_status`` — shared with
        the dict twin the entities use after a live trigger update — so the
        two cannot drift; this property only supplies the model's inputs.
        """
        return compute_status(
            archived=self.archived_at is not None,
            # The task's own pause; the model does not know its object's.
            # Left out, a paused task read due or overdue wherever the model
            # is asked without the coordinator (review 2026-12-06, M14).
            paused=self.paused_at is not None,
            enabled=self.enabled,
            days_until_due=self.days_until_due,
            trigger_active=self._trigger_active,
            all_mode=needs_both_legs(self.trigger_config),
            warning_days=self.effective_warning_days,
            past_schedule_time=self._is_past_schedule_time(),
        )

    @property
    def can_complete_now(self) -> bool:
        """Whether completion is currently allowed by the completion window.

        A task with ``earliest_completion_days`` set may only be completed once
        it's within that many days of its due date (or overdue). Tasks without
        a schedule (``days_until_due is None``) are always completable.
        """
        if self.earliest_completion_days is None:
            return True
        days = self.days_until_due
        if days is None:
            return True
        return days <= self.earliest_completion_days

    @property
    def is_done(self) -> bool:
        """True for a completed one-time task, or a finite series that has ended.

        ("Done" is the terminal state of a one-off. It is distinct from
        "archived" — see ``archived`` — which is the retire-but-retain state
        added in v2.10.0 and reserved for that feature.)
        """
        # The schedule's kind, not the derived label: that reads sensor_based
        # once a trigger exists, and a completed one-time task with a trigger
        # was never done — a postpone brought it back (bug audit 2026-10-17,
        # C-9).
        if self._schedule().kind == KIND_ONE_TIME and self.last_performed is not None:
            return True
        # A finite recurring series (repeat N times / recur until a date) is
        # terminally done once it has been performed and no longer re-arms.
        if self.last_performed is not None and self._schedule().is_finite() and self.next_due is None:
            return True
        return False

    @property
    def times_performed(self) -> int:
        """Count the number of completed maintenance entries in history."""
        return len(completed_entries(self.history))

    @property
    def total_cost(self) -> float:
        """What this task's history counts as spending (#104: a completion
        booked "when used" counts its parts, a purchase booked so counts
        nothing — helpers.parts_cost.entry_spend decides for every total)."""
        from ..helpers.parts_cost import entry_spend

        # Completions only, like the budget and the area totals: a cost
        # typed onto a skip or a reset entry counted here and nowhere else,
        # so the task's total and the budget disagreed (bug audit
        # 2026-10-16, S5).
        return sum(entry_spend(entry, signed_amount) for entry in completed_entries(self.history))

    @property
    def average_cost(self) -> float | None:
        """What a completion costs on average — the credits (#200) left out
        on both sides, a sale is no job. None without a completion."""
        from ..helpers.parts_cost import entry_spend

        spends = [entry_spend(entry, signed_amount) for entry in completed_entries(self.history)]
        jobs = [spend for spend in spends if spend >= 0]
        return sum(jobs) / len(jobs) if jobs else None

    @property
    def average_duration(self) -> float | None:
        """Average duration of completed maintenance in minutes."""
        durations = [
            minutes
            for entry in completed_entries(self.history)
            if (minutes := finite_amount(entry.get("duration"))) is not None
        ]
        if not durations:
            return None
        return sum(durations) / len(durations)

    @property
    def last_entry(self) -> HistoryEntry | None:
        """Return the most recent history entry."""
        if not self.history:
            return None
        return self.history[-1]

    # --- Methods ---

    def would_be_latest(self, ts: datetime) -> bool:
        """Whether a completion stamped ``ts`` would be the task's LATEST one
        (else it is a backfill). String comparison, deliberately - history
        timestamps mix TZ-aware (live completions) and naive (hand-edited)
        values, and the edit reconciliation already compares them as strings.
        last_performed (date-only ISO) joins the anchors: an imported or
        history-trimmed task has a cycle anchor but no lifecycle entries, and
        a backfill must not drag that anchor backwards either. A full
        timestamp on the same day sorts after the bare date, so a same-day
        completion still counts as latest. A reset to an earlier day anchors
        on that day, not on when it was recorded
        (``helpers.history.anchor_stamp``)."""
        # Only string stamps: an imported history carrying an epoch number
        # made max() compare int with str and every completion of the task
        # raised TypeError (bug audit 2026-09-27).
        anchors = [latest_anchor_stamp(self.history)]
        if self.last_performed:
            anchors.append(self.last_performed)
        # By instant, not by text (bug audit 2026-10-16): a completion after
        # the clocks went back, or after a backup restored in UTC, sorted
        # before the latest entry and was recorded as a backfill.
        return stamp_instant(ts.isoformat()) >= max(stamp_instant(a) for a in anchors)

    def complete(
        self,
        notes: str | None = None,
        cost: float | None = None,
        duration: int | None = None,
        checklist_state: dict[str, bool] | None = None,
        feedback: str | None = None,
        completed_by: str | None = None,
        photo_doc_ids: list[str] | None = None,
        reading_value: float | None = None,
        reading_values: list[ReadingValue] | None = None,
        used_parts: list[UsedPart] | None = None,
        auto: bool = False,
        completed_at: datetime | None = None,
        keep_turn: bool = False,
        away: Collection[str] = (),
    ) -> bool:
        """Mark this task as completed.

        ``keep_turn`` (#293): somebody stood in for the person on duty, so
        the rotation stays where it is and the history says for whom
        (helpers/assignees.keeps_turn_for decides).

        ``away``: the deactivated accounts, which the rotation passes by
        (:meth:`advance_rotation`).

        ``auto`` marks a completion nobody performed in the UI (a trigger
        recovering on its own): the history entry is flagged so surfaces can
        label it, and the rotation pointer stays put — advancing it would
        credit/skip a pool member for work nobody attributed.

        ``completed_at`` (#133) records the completion at a past moment
        instead of now. When that moment is still the LATEST lifecycle entry
        ("did it three days ago, logging it now") the cycle advances exactly
        like a normal completion. When it is OLDER than the latest lifecycle
        entry it is a pure backfill: only the history entry is written — the
        cycle anchor, trigger latch, postpone override, planned anchor and
        rotation pointer all stay put (moving them would throw the live cycle
        backwards). Mirrors the history-edit reconciliation's
        max-by-timestamp rule (websocket/tasks_history.py).

        Returns True when the completion advanced the cycle (it was the
        latest lifecycle entry), False for a pure backfill.
        """
        ts = completed_at if completed_at is not None else dt_util.now()
        ts_iso = ts.isoformat()
        # String comparison, deliberately — history timestamps mix TZ-aware
        # (live completions) and naive (hand-edited) values, and the edit
        # reconciliation already compares them as strings. last_performed
        # (date-only ISO) joins the anchors: an imported or history-trimmed
        # task has a cycle anchor but no lifecycle entries, and a backfill
        # must not drag that anchor backwards either. A full timestamp on the
        # same day sorts after the bare date, so a same-day completion still
        # counts as latest.
        is_latest = self.would_be_latest(ts)

        # Phases (#139): the step being completed is the one currently due.
        # Resolved BEFORE the cursor advances; a pure backfill gets no phase
        # attribution (we cannot know which step it was) and never rotates.
        completed_phase_id: str | None = None
        if is_latest and self.phases and self.phase_sequence:
            cursor = clamp_phase_cursor(self.phase_cursor, len(self.phase_sequence))
            completed_phase_id = self.phase_sequence[cursor]
            self.phase_cursor = (cursor + 1) % len(self.phase_sequence)

        if is_latest:
            # Save the PLANNED grid date as the anchor before resetting — not
            # next_due, which returns a postpone override and would shift the
            # cadence permanently (see _planned_grid_due). Calendar kinds keep
            # it too: it is the occurrence this completion covers (early
            # completion — Schedule.next_due).
            self._cover_occurrence(ts.date())

            self.last_performed = ts.date().isoformat()
            self._trigger_active = False
            self._trigger_current_value = None
            # A postponed occurrence is consumed by completing it — the next
            # cycle returns to the normal cadence.
            self.due_override = None

        self.add_history_entry(
            entry_type=HistoryEntryType.COMPLETED,
            notes=notes,
            cost=cost,
            duration=duration,
            checklist_state=checklist_state,
            feedback=feedback,
            completed_by=completed_by,
            photo_doc_ids=photo_doc_ids,
            reading_value=reading_value,
            reading_values=reading_values,
            used_parts=used_parts,
            auto=auto,
            timestamp=ts_iso,
            phase_id=completed_phase_id,
            stood_in_for=self.responsible_user_id if keep_turn and not auto and is_latest else None,
        )

        # Shared tasks: rotate the "currently responsible" pointer to the next
        # assignee for the coming cycle (after this completion is recorded, so
        # least_completed sees it). Auto-completions don't rotate — see above.
        # Pure backfills don't either: the coming cycle's assignee was already
        # decided by the real latest completion. And not when somebody stood
        # in (#293): the person on duty still has their turn to do.
        if not auto and is_latest and not keep_turn:
            self.advance_rotation(away)

        return is_latest

    def advance_rotation(self, away: Collection[str] = ()) -> None:
        """Advance ``responsible_user_id`` to the next pool member.

        No-op unless a rotation strategy is set and the pool has ≥2 members.
        - ``round_robin``: next after the current pointer (wraps).
        - ``least_completed``: the pool member credited with the fewest
          completions in history (tie-break by pool order).
        - ``random``: a random *other* member (falls back to the pool if the
          current pointer is the only entry left).

        ``away`` are the deactivated accounts: none of them is handed the
        turn while anybody else is there to take it (bug review 2026-12-05,
        R10-7; :func:`rotation_turns.present` is the one rule).
        """
        pool = [u for u in self.assignee_pool if u]
        if len(pool) < 2 or not self.rotation_strategy:
            return
        here = present(pool, away)
        current = self.responsible_user_id
        if self.rotation_strategy == "round_robin":
            idx = pool.index(current) if current in pool else -1
            order = [pool[(idx + step) % len(pool)] for step in range(1, len(pool) + 1)]
            self.responsible_user_id = next(u for u in order if u in here)
        elif self.rotation_strategy == "least_completed":
            counts = dict.fromkeys(pool, 0)
            for h in self.history:
                who = h.get("completed_by")
                if who in counts:
                    counts[who] += 1
            self.responsible_user_id = min(here, key=lambda u: counts[u])
        elif self.rotation_strategy == "random":
            others = [u for u in here if u != current] or here
            self.responsible_user_id = random.choice(others)
        elif self.rotation_strategy == BY_WEEKDAY:
            self.apply_weekday_turn()

    def apply_weekday_turn(self) -> None:
        """D#284: under the by-weekday rotation the person on duty is the one
        whose weekday the due date falls on (nobody's day: everyone it is
        shared with). It follows the due date, so every read derives it."""
        if self.rotation_strategy == BY_WEEKDAY and len([u for u in self.assignee_pool if u]) >= 2:
            self.responsible_user_id = weekday_turn(
                {"rotation_strategy": BY_WEEKDAY, "assignee_pool": self.assignee_pool, "weekday_assignees": self.weekday_assignees},
                self.next_due,
            )

    def reset(self, reset_date: date | None = None) -> None:
        """Reset last performed to a specific date."""
        if reset_date is None:
            reset_date = dt_util.now().date()
        self.last_performed = reset_date.isoformat()
        # Clear BOTH cycle modifiers so next_due is computed from the reset
        # date. due_override was forgotten here (bug audit 2026-08-22): a
        # postponed task that was reset kept the override, so the reset
        # visibly did nothing to the due date. Mirrors skip() and
        # helpers/pause.clear_cycle_modifiers ("both must go when a task is
        # re-anchored").
        self.last_planned_due = None
        self.planned_day = None
        self.due_override = None

        # reset_date: the entry is stamped now, the cycle restarts on this day
        # — what the history edit / delete re-derive the anchor from (W1).
        self.add_history_entry(
            entry_type=HistoryEntryType.RESET,
            notes=f"Reset to {reset_date.isoformat()}",
            reset_date=reset_date.isoformat(),
        )

    def skip(self, reason: str | None = None, *, as_missed: bool = False) -> None:
        """Skip the current maintenance cycle.

        ``as_missed=True`` records the cycle as MISSED (was due and never done)
        rather than a deliberate SKIPPED — clearer history + compliance views.
        The cycle restarts either way.
        """
        # Save the PLANNED grid date as the anchor before resetting — not
        # next_due, which returns a postpone override (same cadence-shift bug
        # as complete(); see _planned_grid_due). Calendar kinds: the skipped
        # occurrence (see complete()).
        self._cover_occurrence(dt_util.now().date())

        # Move last_performed to today to restart the cycle
        self.last_performed = dt_util.now().date().isoformat()
        self._trigger_active = False
        # A postponed occurrence is consumed by skipping it too — otherwise the
        # override (> last_performed) would keep winning in next_due and the
        # "cycle restarts either way" promise above would be false.
        self.due_override = None

        self.add_history_entry(
            entry_type=HistoryEntryType.MISSED if as_missed else HistoryEntryType.SKIPPED,
            notes=reason,
        )

    def add_history_entry(
        self,
        entry_type: str,
        notes: str | None = None,
        cost: float | None = None,
        duration: int | None = None,
        trigger_value: float | None = None,
        trigger_change: dict[str, str] | None = None,
        checklist_state: dict[str, bool] | None = None,
        feedback: str | None = None,
        completed_by: str | None = None,
        photo_doc_ids: list[str] | None = None,
        reading_value: float | None = None,
        reading_values: list[ReadingValue] | None = None,
        used_parts: list[UsedPart] | None = None,
        auto: bool = False,
        timestamp: str | None = None,
        phase_id: str | None = None,
        reset_date: str | None = None,
        stood_in_for: str | None = None,
    ) -> None:
        """Add an entry to the maintenance history.

        ``timestamp`` overrides the default "now" (backdated completions,
        #133). Entries are APPENDED regardless of chronology — consumers that
        need order sort defensively, same as after a history-edit."""
        entry: HistoryEntry = {
            "timestamp": timestamp or dt_util.now().isoformat(),
            "type": entry_type,
        }
        if auto:
            entry["auto"] = True
        # Phases (#139): which cycle step this completion performed — the key
        # per-phase statistics and "last done" lines pool by.
        if phase_id is not None:
            entry["phase_id"] = phase_id
        if reset_date is not None:
            entry["reset_date"] = reset_date
        if notes is not None:
            entry["notes"] = notes
        if cost is not None:
            entry["cost"] = cost
        if duration is not None:
            entry["duration"] = duration
        if trigger_value is not None:
            entry["trigger_value"] = trigger_value
        # A state rule's firing: the transition it counted ("off" → "on")
        # and an update entity's versions; its trigger_value is only a count.
        if trigger_change:
            entry["trigger_change"] = dict(trigger_change)
        if checklist_state is not None:
            entry["checklist_state"] = checklist_state
        if feedback is not None:
            entry["feedback"] = feedback
        if completed_by is not None:
            entry["completed_by"] = completed_by
        if stood_in_for:
            entry["stood_in_for"] = stood_in_for
        # Completion photos (#161): a capped list of document ids. Entries
        # from before v2.75 carry a single `photo_doc_id` — readers accept
        # both via helpers.completion_photos.history_photo_ids.
        if photo_doc_ids:
            entry["photo_doc_ids"] = list(photo_doc_ids)
        # Meter readings (v2.20, #83): the recorded value rides on the
        # completion entry — the delta view derives from consecutive entries.
        if reading_value is not None:
            entry["reading_value"] = reading_value
        # #161 phase 2: per-slot snapshot [{id, name, unit, value}] — name and
        # unit copied so a later slot rename never rewrites old entries.
        if reading_values:
            entry["reading_values"] = [ReadingValue(**v) for v in reading_values]
        if used_parts:
            # #99: the parts actually used on THIS completion ([{part_id,
            # name, quantity}]) — explicit per-completion consumption record.
            entry["used_parts"] = used_parts

        self.history.append(entry)

        # Trim history to max entries — TYPE-AWARE (journey K1): trigger
        # noise is evicted first, so a flapping sensor (hundreds of
        # `triggered` entries) can never push out the completion record that
        # `times_performed` / `total_cost` / adaptive learning are computed
        # from; completions go last (helpers.history.trim_history).
        self.history = trim_history(self.history, DEFAULT_MAX_HISTORY_ENTRIES)

    # --- Serialization ---

    def to_dict(self) -> StoredTask:
        """Serialize to dictionary for config entry storage."""
        data: StoredTask = {
            "id": self.id,
            "object_id": self.object_id,
            "name": self.name,
            "type": self.type,
            "enabled": self.enabled,
            "warning_days": self.warning_days,
            "history": self.history,
        }
        # Recurrence as the nested `schedule` value object (schedule-model v2).
        # Sensor-ness stays in trigger_config; schedule_type is derived on read
        # via read_legacy_fields, so it is no longer stored.
        data["schedule"] = self._schedule().to_dict()
        if self.last_planned_due is not None:
            data["last_planned_due"] = self.last_planned_due
        if self.planned_day is not None:
            data["planned_day"] = self.planned_day
        if self.due_override is not None:
            data["due_override"] = self.due_override
        if self.schedule_time is not None:
            data["schedule_time"] = self.schedule_time
        if self.last_performed is not None:
            data["last_performed"] = self.last_performed
        if self.created_at is not None:
            data["created_at"] = self.created_at
        if self.trigger_config is not None:
            data["trigger_config"] = self.trigger_config
        if self.notes is not None:
            data["notes"] = self.notes
        if self.documentation_url is not None:
            data["documentation_url"] = self.documentation_url
        if self.custom_icon is not None:
            data["custom_icon"] = self.custom_icon
        if self.nfc_tag_id is not None:
            data["nfc_tag_id"] = self.nfc_tag_id
        if self.reading_unit is not None:
            data["reading_unit"] = self.reading_unit
        if self.readings:
            data["readings"] = self.readings
        # Only persist a non-default priority to keep stored dicts lean.
        if self.priority and self.priority != "normal":
            data["priority"] = self.priority
        if self.labels:
            data["labels"] = self.labels
        if self.mirror_todo_entities:
            data["mirror_todo_entities"] = self.mirror_todo_entities
        if not self.mirror_todo_use_default:
            data["mirror_todo_use_default"] = False
        if self.complete_when:
            data["complete_when"] = CompleteWhen(**self.complete_when)
        if self.earliest_completion_days is not None:
            data["earliest_completion_days"] = self.earliest_completion_days
        if self.ref_no is not None:
            data["ref_no"] = self.ref_no
        if self.archived_at is not None:
            data["archived_at"] = self.archived_at
        if self.archived_reason is not None:
            data["archived_reason"] = self.archived_reason
        if self.paused_at is not None:
            data["paused_at"] = self.paused_at
        if self.paused_until is not None:
            data["paused_until"] = self.paused_until
        if self.responsible_user_id is not None:
            data["responsible_user_id"] = self.responsible_user_id
        if self.assignee_pool:
            data["assignee_pool"] = self.assignee_pool
        if self.rotation_strategy:
            data["rotation_strategy"] = self.rotation_strategy
        if self.weekday_assignees:
            data["weekday_assignees"] = list(self.weekday_assignees)
        if self.checklist:
            data["checklist"] = self.checklist
        if self.adaptive_config is not None:
            data["adaptive_config"] = self.adaptive_config
        # Phases (#139): defs + sequence are static config (like
        # trigger_config), the cursor is the dynamic pointer — emitted only
        # for phase-carrying tasks so plain tasks stay lean.
        if self.phases and self.phase_sequence:
            data["phases"] = self.phases
            data["phase_sequence"] = self.phase_sequence
            data["phase_cursor"] = self.phase_cursor
        return data

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> MaintenanceTask:
        """Deserialize from dictionary.

        Accepts both the nested ``schedule`` storage (Phase 3) and the flat
        v2.6.x fields via :func:`read_legacy_fields` — the recurrence is held
        in flat attributes in memory either way, so every existing reader of
        ``task.interval_days`` etc. is unaffected.
        """
        sched = read_legacy_fields(data)
        raw_phases = data.get("phases")
        raw_seq = data.get("phase_sequence")
        raw_cursor = data.get("phase_cursor", 0)
        task = cls(
            id=data.get("id", uuid4().hex),
            object_id=data.get("object_id", ""),
            name=data.get("name", ""),
            type=data.get("type", MaintenanceTypeEnum.CUSTOM),
            enabled=data.get("enabled", True),
            schedule_type=sched["schedule_type"],
            interval_days=sched["interval_days"],
            interval_unit=sched["interval_unit"],
            due_date=sched["due_date"],
            schedule_raw=data.get("schedule") if isinstance(data.get("schedule"), dict) else None,
            warning_days=data.get("warning_days", DEFAULT_WARNING_DAYS),
            earliest_completion_days=data.get("earliest_completion_days"),
            ref_no=data.get("ref_no"),
            last_performed=data.get("last_performed"),
            created_at=data.get("created_at"),
            interval_anchor=sched["interval_anchor"],
            last_planned_due=data.get("last_planned_due"),
            planned_day=_planned_day_of(data.get("planned_day")),
            due_override=data.get("due_override"),
            schedule_time=data.get("schedule_time"),
            trigger_config=data.get("trigger_config"),
            notes=data.get("notes"),
            documentation_url=data.get("documentation_url"),
            custom_icon=data.get("custom_icon"),
            nfc_tag_id=data.get("nfc_tag_id"),
            reading_unit=data.get("reading_unit"),
            readings=data.get("readings") or [],
            priority=data.get("priority", "normal"),
            labels=data.get("labels", []),
            mirror_todo_entities=list(data.get("mirror_todo_entities") or []),
            mirror_todo_use_default=data.get("mirror_todo_use_default") is not False,
            complete_when=cast("CompleteWhen", dict(data["complete_when"])) if isinstance(data.get("complete_when"), dict) else None,
            archived_at=data.get("archived_at"),
            archived_reason=data.get("archived_reason"),
            paused_at=data.get("paused_at"),
            paused_until=data.get("paused_until"),
            responsible_user_id=data.get("responsible_user_id"),
            assignee_pool=data.get("assignee_pool", []),
            rotation_strategy=data.get("rotation_strategy"),
            weekday_assignees=sanitize_weekday_assignees(data.get("weekday_assignees"), pool_of(data)) or [],
            checklist=data.get("checklist", []),
            adaptive_config=data.get("adaptive_config"),
            history=data.get("history", []),
            phases=raw_phases if isinstance(raw_phases, dict) else None,
            phase_sequence=list(raw_seq) if isinstance(raw_seq, list) else [],
            phase_cursor=raw_cursor if isinstance(raw_cursor, int) else 0,
        )
        task.apply_weekday_turn()
        return task
