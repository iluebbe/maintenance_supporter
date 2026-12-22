"""What a person or an automation does to a task: complete, skip, reset, postpone, undo.

Every method here reads the task snapshot (``_get_merged_tasks_data``) and
writes it back (``_persist_dynamic_state`` /
``_persist_and_signal_task_change`` / ``write_task``) with NO ``await`` in
between: two actions on one task must not interleave between the read and
the write. Keep it that way when editing.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Mapping
from dataclasses import replace
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from .const import (
    BATTERY_FLEET_TASK_FLAG,
    COMPLETION_SOURCES_UNMANNED,
    CONF_PARTS,
    CONF_TASKS,
    DOCUMENT_STORE_KEY,
    DOMAIN,
    EVENT_TASK_COMPLETED,
    EVENT_TASK_RESET,
    EVENT_TASK_SKIPPED,
    MANUAL_COMPLETION_DEDUP_SECONDS,
    MAX_INTERVAL_DAYS,
    NOTIFIABLE_STATUSES,
    NOTIFICATION_MANAGER_KEY,
    CompletionResult,
    HistoryEntryType,
    MaintenanceStatus,
)
from .coordinator_base import CoordinatorBase, _double_tap_age, _takes_day_suggestion
from .helpers.assignees import async_refresh_away_users, credited_user, keeps_turn_for, named_person
from .helpers.completion_requirements import missing_completion_fields, quick_complete_values, unattended_missing_fields
from .helpers.dates import is_past_dated, local_moment, stamp_instant
from .helpers.entry_tasks import write_task, write_tasks
from .helpers.history import completed_entries
from .helpers.i18n import plain_number
from .helpers.interval_analyzer import IntervalAnalyzer
from .helpers.notification_manager import NotificationManager, SentMarks
from .helpers.parts import MAX_PART_COST, PART_REF_FIELD, on_hand
from .helpers.parts_cost import COST_BASIS_USE, annotate_completion, averaged_price, part_cost_mode, parts_cost_mode
from .helpers.pause import resume_task_data
from .helpers.phases import effective_field as _phase_effective
from .helpers.phases import task_label
from .helpers.reference_numbers import next_history_ref
from .helpers.result_check import PAUSED_FOR_KEY, clean_result, follow_up_day, on_fail_of, waiting_for
from .helpers.rotation_turns import BY_WEEKDAY
from .helpers.schedule import FLAT_RECURRENCE_KEYS, KIND_INTERVAL, Schedule, read_legacy_fields
from .helpers.task_trace import KIND_DONE_WHEN
from .helpers.task_trace import record as record_trace
from .models.maintenance_task import MaintenanceTask
from .models.shapes import OnFail, ReadingValue, UsedPart
from .parts_runtime import async_handle_completion_parts, ordered_packages, part_link_name

# The coordinator's one logger, under the old module's name (see coordinator_base).
_LOGGER = logging.getLogger(f"{__package__}.coordinator")


_LIFECYCLE_TYPES = (HistoryEntryType.COMPLETED, HistoryEntryType.SKIPPED, HistoryEntryType.MISSED, HistoryEntryType.RESET)


def _recorded_tap_age(task_data: Mapping[str, Any], entry_type: str, before: datetime) -> float | None:
    """Seconds since the task's newest completion / skip / reset when that is
    a manual ``entry_type`` inside the double-tap window, recorded before
    ``before`` (this coordinator's start); None otherwise.

    The window lived only in the coordinator's memory, and a reload of the
    object hands out a fresh coordinator: a second tap of the same action
    (a second phone, or the same person while the UI stalled during the
    reload the first completion caused) was recorded again, with its parts
    consumed twice and the rotation handed on twice (A9-4, bug audit
    2026-11-14). What this coordinator recorded itself, its memory knows. A
    reset or the other action in between ends the window, as in memory; an
    automatic completion has its own guard."""
    newest: Mapping[str, Any] | None = None
    newest_at = None
    for entry in task_data.get("history") or []:
        if not isinstance(entry, Mapping) or entry.get("type") not in _LIFECYCLE_TYPES:
            continue
        at = stamp_instant(entry.get("timestamp"))
        if newest_at is None or at >= newest_at:
            newest, newest_at = entry, at
    if newest is None or newest_at is None or newest.get("auto") or newest_at >= before:
        return None
    # The skip of an overdue task is written as "missed": the same tap, and
    # the newest entry for a completion that follows it (review 2026-12-06,
    # M13).
    kind = HistoryEntryType.SKIPPED if newest.get("type") == HistoryEntryType.MISSED else newest.get("type")
    if kind != entry_type:
        return None
    age = (dt_util.utcnow() - newest_at).total_seconds()
    return age if 0 <= age < MANUAL_COMPLETION_DEDUP_SECONDS else None


class LifecycleMixin(CoordinatorBase):
    """Completion, skip, reset, postpone and undo of a task."""

    def _window_open(self, task_id: str, task: Mapping[str, Any]) -> bool:
        """Whether the completion window (earliest_completion_days) lets the
        task be completed now. A task its sensor triggered is due: the
        window looked only at the date, which for a sensor task is its
        safety interval, so a counter task triggered on day 100 of 365
        with "not earlier than 30 days before" was refused as too early
        on every surface (bug audit 2026-11-08, T8-5)."""
        if MaintenanceTask.from_dict(dict(task)).can_complete_now:
            return True
        live = self.task_results.get(task_id)
        return live is not None and bool(live.trigger_active)

    def completion_blocked(self, task_id: str) -> bool:
        """True iff the task's completion window (earliest_completion_days)
        forbids completing it right now. The friendly pre-check of the WS, the
        to-do list and voice; complete_maintenance enforces the same rule."""
        task = self.merged_task(task_id)
        if not task:
            return False
        return not self._window_open(task_id, task)

    def unattended_refusal(self, task_id: str, *, source: str) -> str | None:
        """Why :meth:`complete_maintenance` would refuse completing the task
        now from a surface that asks nobody (``unattended``, no tag scan,
        dated now): the translation key it raises, or None. The reminder's
        Complete button asks this; the notification manager restated the
        gates and missed the inert one (DRY audit 2026-10-30, BR6-B7).
        tests/test_dry_audit_2026_11_07 pins the two against each other."""
        task = self.merged_task(task_id)
        if not task:
            return None
        prefill = quick_complete_values(task) if source not in COMPLETION_SOURCES_UNMANNED else {}
        if unattended_missing_fields(task, prefill=prefill):
            return "completion_details_required"
        if task.get("require_tag_scan"):
            return "tag_scan_required"
        if self._is_inert(task):
            return "task_inactive"
        try:
            if not self._window_open(task_id, task):
                return "too_early"
        except (KeyError, TypeError, ValueError):
            return None
        return None

    # --- Mutation Methods ---

    async def async_add_trigger_history_entry(
        self,
        task_id: str,
        trigger_value: float | None = None,
        trigger_change: dict[str, str] | None = None,
    ) -> None:
        """Add a TRIGGERED history entry to a task and persist (with the
        transition a state rule fired on, ``trigger_change``)."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            return
        # An inert task records nothing (bug audit 2026-09-26) — the sensor
        # platform no longer wires its triggers, this is the backstop for a
        # trigger that outlives a disable/archive/pause until the reload.
        if self._is_inert(merged[task_id]):
            return

        task = MaintenanceTask.from_dict(merged[task_id])
        task.add_history_entry(
            entry_type=HistoryEntryType.TRIGGERED,
            notes="Sensor trigger activated",
            trigger_value=trigger_value,
            trigger_change=trigger_change,
        )

        self._persist_dynamic_state(task_id, task)

    async def async_link_completion_photo(self, photo_doc_id: str, task_id: str) -> None:
        """Link an uploaded completion photo to its task (best-effort).

        The photo is already stored object-scoped by the upload view; this just
        appends the task to the doc's ``task_ids`` so it also surfaces under the
        task's documents and is deref'd on cleanup. Any failure (unknown id,
        store not loaded) is swallowed — it must never fail the completion.
        """
        try:
            store = self.hass.data[DOMAIN][DOCUMENT_STORE_KEY]
            doc = store.get(photo_doc_id)
            if doc is None:
                return
            linked = list(doc.get("task_ids") or [])
            if task_id not in linked:
                linked.append(task_id)
                await store.async_update(photo_doc_id, task_ids=linked)
        except (KeyError, AttributeError, OSError, ValueError):
            _LOGGER.debug("Could not link completion photo %s", photo_doc_id)

    async def complete_maintenance(
        self,
        task_id: str,
        notes: str | None = None,
        cost: float | None = None,
        duration: int | None = None,
        checklist_state: dict[str, bool] | None = None,
        feedback: str | None = None,
        completed_by: str | None = None,
        photo_doc_ids: list[str] | None = None,
        reading_value: float | None = None,
        reading_values: list[ReadingValue] | None = None,
        restock_quantity: float | None = None,
        used_parts: list[UsedPart] | None = None,
        consume_linked_parts: bool = False,
        auto: bool = False,
        unattended: bool = False,
        completed_at: datetime | None = None,
        tag_verified: bool = False,
        source: str | None = None,
        quick: bool = False,
        trigger_change: dict[str, str] | None = None,
        done_by: str | None = None,
        keep_turn: bool | None = None,
        restock_expires: date | None = None,
        restock_undated: bool = False,
        completed_by_named: bool = False,
        result: str | None = None,
    ) -> None:
        """Mark a task as completed and persist.

        ``restock_expires`` (D#292): the date on the package of what a buy
        task brought in; ``restock_undated``: it has none, whatever the
        part's shelf life says.

        ``completed_by`` is the account the completion comes from.
        ``done_by`` and ``keep_turn`` (#293) are the completion dialog's
        answers on a rotation: who did it, when that is not the account's
        person, and whether the person on duty keeps the turn. Without them
        the turn stays when another person of the rotation did it
        (helpers/assignees.keeps_turn_for).

        ``completed_by_named``: ``completed_by`` is a person the surface
        named (the action's ``completed_by``, the owner of a ticked to-do
        list), not the account in use. Shared with the task, they are who
        did it, as with the dialog's ``done_by`` (helpers/assignees.named_person).

        ``source`` (#173 follow-up) names the surface: panel, qr, nfc, button,
        todo, voice, notification_action, shopping_list, service,
        auto_recovery — carried by the completed event and by the optional
        completion notification (``notify_completed``).

        ``unattended`` marks a surface that cannot ask a human for anything —
        a button press, a to-do tick, an NFC tap, a notification button, a
        voice command. Those paths attach a canned provenance note
        ("Completed via NFC tag"), which must NOT be mistaken for the note a
        task demands: the point of a required note is that somebody wrote it.

        ``completed_at`` (#133) records the completion at a past moment
        (dialog date field / service parameter). Validated HERE — the one
        point the WS command and the HA service both funnel through. See
        :meth:`MaintenanceTask.complete` for the latest-vs-backfill split.

        ``quick`` (#233) is a one-tap completion (the task's *Quick
        complete*, from the QR code, the panel or a card). It and every
        unattended completion a person made record the task's prefill for
        what the caller did not pass: a note beats the canned provenance
        one, and a required note, cost or duration the prefill holds is
        answered. Automatic completions get none of it, nobody did the work.

        ``result`` (D#321): ``passed`` or ``failed``, where somebody said so
        (the dialog of a task that asks, the action). A failed one makes the
        task's follow-up task due and pauses the tasks that wait for it
        (helpers/result_check); the completion itself counts like any other.
        """
        # A deactivated account takes no turn: it keeps none here and is
        # passed by when the task is handed on (R10-7). Read BEFORE the
        # snapshot below: nothing may wait between it and the write, or a
        # change made meanwhile is overwritten by the snapshot (review
        # 2026-12-06, H7).
        rotates = bool((self.entry.data.get(CONF_TASKS, {}).get(task_id) or {}).get("rotation_strategy"))
        away = await async_refresh_away_users(self.hass) if rotates else frozenset()
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return

        if completed_at is not None:
            # Every date derived below (last_performed, the past-dated window
            # check, the cycle anchor) is the LOCAL day.
            completed_at = local_moment(completed_at)
            if completed_at > dt_util.now():
                raise ServiceValidationError(
                    "The completion date cannot be in the future",
                    translation_domain=DOMAIN,
                    translation_key="completed_at_in_future",
                )

        # #161 phase 2: a task with reading slots records the per-slot
        # snapshot, never the single scalar — refused HERE so an old cached
        # bundle or an automation cannot mix the two shapes on one entry.
        if reading_value is not None and merged[task_id].get("readings"):
            raise ServiceValidationError(
                "This task records named readings — use reading_values instead of reading_value",
                translation_domain=DOMAIN,
                translation_key="reading_slots_required",
            )

        # A shared device (a kitchen tablet) credits whoever is on duty, the
        # dialog's "done by" whoever it names; the history keeps the account
        # (#233 follow-up, #293).
        on_duty = merged[task_id]
        if on_duty.get("rotation_strategy") == BY_WEEKDAY:
            # The person the due date names, not a stored one (R10-1).
            on_duty = {**on_duty, "responsible_user_id": MaintenanceTask.from_dict(dict(on_duty)).responsible_user_id}
        if completed_by_named and not done_by:
            # A person somebody named, not an account several people use: the
            # shared-device rule has nothing to guess (R10-4).
            done_by = named_person(merged[task_id], completed_by)
        completed_by, completed_via = credited_user(self.hass, on_duty, completed_by, done_by)
        # #293: somebody stood in, so the person on duty keeps the turn.
        stands_in_for = None if auto else keeps_turn_for(merged[task_id], completed_by, keep_turn, away)
        prefill = (
            quick_complete_values(merged[task_id])
            if not auto and (quick or (unattended and (source or "") not in COMPLETION_SOURCES_UNMANNED))
            else {}
        )
        if prefill.get("notes"):
            notes = prefill["notes"]
        if cost is None:
            cost = prefill.get("cost")
        if duration is None:
            duration = prefill.get("duration")
        if feedback is None:
            feedback = prefill.get("feedback")

        # Required completion details. Checked HERE — the one point every
        # surface funnels through — so a task demanding a note cannot be
        # closed out from a button, the to-do list, an NFC tag, a
        # notification action, voice or a service call.
        #
        # Deliberately BEFORE the double-complete guard below: a rejected
        # attempt must not stamp that guard, or the corrected completion the
        # user makes seconds later (after filling in the dialog) would be
        # silently swallowed as a duplicate.
        #
        # Automatic completions are exempt — a self-clearing problem sensor
        # has nobody to ask, and a required photo would strand the task.
        if not auto:
            if unattended:
                # Nobody was asked, so nothing the caller attached counts as
                # an answer — a canned "Completed from the To-do list" note is
                # provenance, not the note the task demands. The task's own
                # prefill is (#233).
                missing = unattended_missing_fields(merged[task_id], prefill=prefill)
            else:
                missing = missing_completion_fields(
                    merged[task_id],
                    notes=notes,
                    cost=cost,
                    duration=duration,
                    photo_doc_ids=photo_doc_ids,
                    completed_by=completed_by,
                )
            if missing:
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="completion_details_required",
                    translation_placeholders={
                        "task_name": str(merged[task_id].get("name", task_id)),
                        "fields": ", ".join(missing),
                    },
                )

        # Proof of presence: a task flagged require_tag_scan only completes
        # from a surface that proves someone stood at the thing — an NFC tap
        # or the QR quick-complete. Checked at THIS choke point so every
        # other surface (panel, card, to-do, voice, notification button)
        # gets the same refusal. Automatic completions are exempt (a
        # recovered trigger has nobody to send to the machine), and
        # automations may assert the scan via the service's `via_tag_scan`.
        if not auto and not tag_verified and merged[task_id].get("require_tag_scan"):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="tag_scan_required",
                translation_placeholders={
                    "task_name": str(merged[task_id].get("name", task_id)),
                },
            )

        # Inert tasks (bug audit 2026-08-29): the auto path refuses archived /
        # disabled tasks and paused objects (see async_auto_complete_on_recovery),
        # but the manual path let an NFC sticker on a retired machine, a stale
        # panel or a voice command record a completion on a task nobody can
        # see any more - rotation advanced, parts consumed. Same gate here.
        if not auto:
            self._require_active(task_id, merged[task_id], translation_key="task_inactive")

        # Completion window (earliest_completion_days) - at the choke point like
        # every other rule. The WS / to-do / voice surfaces pre-check it for a
        # friendly code, but the service, the dashboard button, an NFC tap and a
        # notification button reached this method with no gate at all (bug audit
        # 2026-08-29). A completion dated on a PAST day is a history correction,
        # not early work, and bypasses the window exactly like the WS pre-check.
        if not auto:
            if not is_past_dated(completed_at) and not self._window_open(task_id, merged[task_id]):
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="too_early",
                    translation_placeholders={"task_name": str(merged[task_id].get("name", task_id))},
                )

        # Household double-complete guard (journey M1): two people seeing the
        # same overdue task and both tapping Complete within seconds would
        # record two completions — duplicated history/cost and a DOUBLE
        # rotation advance (skipping a pool member). Within a short window the
        # second completion is treated as the same real-world action and
        # dropped; the tap still "succeeds" from the user's perspective
        # because the task is already completed. Deliberately a SEPARATE map
        # from _recently_completed: that one is also stamped by skip/reset,
        # and a complete right after a date-correction reset must go through.
        # An explicit completed_at is a deliberate backfill, not a double-tap
        # — it neither checks nor stamps the guard (a stamped guard would
        # swallow a normal completion made right after backfilling, and a
        # normal completion's stamp must not swallow the backfill).
        if completed_at is None and not auto:
            age = _double_tap_age(self._recent_manual_completions.get(task_id))
            if age is None:
                # A9-4: the window survives a reload of the object (the first
                # completion's part reconcile can cause one) — the record says
                # it as well as the memory of this coordinator did.
                age = _recorded_tap_age(merged[task_id], HistoryEntryType.COMPLETED, self._started_at)
            if age is not None:
                _LOGGER.info("Ignoring duplicate completion of %s within %.0fs (double-tap from a second device?)", task_id, age)
                return
            # Stamp the guard NOW, before any await (the photo-link below yields the
            # loop). Stamping only at the end let two photo-carrying completions in
            # the same tick both pass the check and interleave → double rotation /
            # part-consume / history entry.
            self._recent_manual_completions[task_id] = time.monotonic()

        if completed_at is not None:
            backfill_key = (task_id, completed_at.isoformat())
            if _double_tap_age(self._recent_backfills.get(backfill_key)) is not None:
                _LOGGER.info(
                    "Ignoring duplicate backdated completion of %s @ %s (double submit)",
                    task_id,
                    completed_at.isoformat(),
                )
                return
            self._recent_backfills[backfill_key] = time.monotonic()

        task = MaintenanceTask.from_dict(merged[task_id])
        pre_rotation_responsible = task.responsible_user_id
        effective_ts = completed_at if completed_at is not None else dt_util.now()
        # The label of the occurrence being completed — captured BEFORE the
        # phase cursor advances and the refresh moves on to the next events:
        # the completion notification names the step that was done (#139)
        # and the events it covered (#189), not the bare task name (bug audit
        # 2026-09-26).
        published_result = self.task_result(task_id)
        done_label = task_label(merged[task_id], published_result.next_event_titles if published_result is not None else None)

        # Compute actual interval before updating last_performed. Anchored on
        # the EFFECTIVE moment: "did it three days ago" must feed the real
        # elapsed interval into adaptive learning, and a pure backfill yields
        # a negative interval the learning guard below already rejects.
        actual_interval: int | None = None
        if task.last_performed:
            try:
                last = date.fromisoformat(task.last_performed)
                actual_interval = (effective_ts.date() - last).days
            except (ValueError, TypeError):
                actual_interval = None

        # #99: enrich the per-completion parts selection with names so the
        # history entry is readable without a part-id lookup. Since #130 the
        # AUTOMATIC path records too: with no explicit selection, the task's
        # consumes_parts links — exactly what async_handle_completion_parts
        # will consume below — go on the record, so completions from the
        # no-dialog surfaces (service, button, QR, to-do, voice, recovery)
        # stay correctable through the history editor like dialog ones.
        # A pure backfill (dated before the last completion) performed no work
        # in the CURRENT cycle: the automatic consumes_parts / buy-task restock
        # must not run for it (bug audit 2026-08-29) - an explicit used_parts
        # selection is still honoured. Mirrors MaintenanceTask.complete's
        # is_latest split (ISO-date string compare).
        # The very same split MaintenanceTask.complete makes (timestamp
        # anchors, not the bare date): a same-day completion dated BEFORE the
        # latest one recorded "used parts" in history while the stock stayed
        # untouched (bug audit 2026-09-12).
        _is_backfill = completed_at is not None and not task.would_be_latest(effective_ts)
        # The battery fleet task consumes per device, never its own links
        # (parts_runtime, #181): recorded anyway, they showed as used, were
        # valued in the budget and went back to the shelf on a history
        # delete, though they never left it (bug audit 2026-10-17, S-5).
        _automatic = not _is_backfill and not merged[task_id].get(BATTERY_FLEET_TASK_FLAG)
        # D#264: a surface without a parts list (the complete action) can ask
        # for the task's linked parts by name. They then count as an explicit
        # selection, which a backfill honours: an oil change entered for a
        # past date books its oil and filter like the panel's dialog does.
        if consume_linked_parts and used_parts is None and not merged[task_id].get(BATTERY_FLEET_TASK_FLAG):
            used_parts = [dict(link) for link in (_phase_effective(merged[task_id], "consumes_parts") or [])]  # type: ignore[misc]
        record_links = (
            used_parts
            if used_parts is not None
            else ((_phase_effective(merged[task_id], "consumes_parts") or []) if _automatic else [])
        )
        enriched_used: list[UsedPart] | None = None
        if used_parts is not None or record_links:

            def _part_name(link: Mapping[str, Any]) -> str:
                return part_link_name(self.hass, self.entry, link)

            enriched_used = [
                {
                    "part_id": link["part_id"],
                    "name": _part_name(link),
                    "quantity": link.get("quantity", 1),
                    # #130: keep the pool owner on the record so a later
                    # history edit can resolve the part without guessing.
                    **({"entry_id": link["entry_id"]} if link.get("entry_id") else {}),
                }
                for link in record_links
                if isinstance(link, dict) and link.get("part_id")
            ]

        is_latest = task.complete(
            notes=notes,
            cost=cost,
            duration=duration,
            checklist_state=checklist_state,
            feedback=feedback,
            completed_by=completed_by,
            photo_doc_ids=photo_doc_ids,
            reading_value=reading_value,
            reading_values=reading_values,
            used_parts=enriched_used,
            auto=auto,
            completed_at=completed_at,
            keep_turn=stands_in_for is not None,
            away=away,
        )
        # #170: the completion's reference number ("8.3-2") — handed out here,
        # in the one place every completion path passes, from the task's
        # high-water counter, so a deleted or backdated entry never renumbers.
        if task.history:
            task.history[-1]["ref_no"] = next_history_ref(self._store, task_id, task.history)
            if completed_via:
                task.history[-1]["completed_via"] = completed_via
            # What a state rule saw end the task by itself (the sensor, its
            # state, an update's versions): the history names the device.
            if trigger_change:
                task.history[-1]["trigger_change"] = dict(trigger_change)
            # #104: what the parts of this completion cost at this moment,
            # whether it was a purchase, and how it is booked — decided now,
            # so a later change of the setting never re-values it.
            annotate_completion(self.hass, self.entry, merged[task_id], task.history[-1])
        # D#321: how it went, where somebody said so. Nobody did when a
        # trigger completed it.
        answer = None if auto else clean_result(result)
        if answer is not None and task.history:
            task.history[-1]["result"] = answer
        # #73: a completed cycle retires its in-cycle checklist ticks — the
        # snapshot that matters is in the history entry above. A pure backfill
        # closed no current cycle, so the live ticks stay.
        if is_latest:
            self._store.clear_checklist_progress(task_id)

        # Update adaptive scheduling if enabled. Gated on is_latest: a pure
        # backfill is not a fresh service interval (its negative
        # actual_interval would be rejected below anyway — the gate makes the
        # intent explicit).
        if is_latest and task.adaptive_config and task.adaptive_config.get("enabled"):
            if actual_interval is not None and actual_interval > 0:
                analyzer = IntervalAnalyzer()
                try:
                    updated_config = analyzer.update_on_completion(task.adaptive_config, actual_interval, feedback)
                    task.adaptive_config = updated_config
                except (TypeError, ValueError, ZeroDivisionError):  # hand-edited / imported adaptive_config
                    _LOGGER.warning("Adaptive learning skipped for %s: malformed adaptive_config", task_id)

        try:
            # A pure backfill closed no current cycle: the triggers keep their
            # progress (runtime hours, delta baseline, counts, an active
            # trigger) and no cooldown starts. It used to send the reset
            # signal like a fresh completion (bug audit 2026-10-16).
            sent_before = self._sent_marks(task_id)
            await self._persist_and_signal_task_change(task_id, task, occurrence_done=is_latest)
            if is_latest:
                self._completion_cooldown.add(task_id)
                # A new cycle: a skip right after it skips that one, it is
                # no double tap of a skip made before the completion.
                self._recent_skips.pop(task_id, None)
        except Exception:
            # The completion did not land on disk - release the double-tap
            # guard stamped above, or the user's retry within 30 s would be
            # swallowed as a duplicate of a completion that never happened
            # (bug audit 2026-08-29).
            if completed_at is None and not auto:
                self._recent_manual_completions.pop(task_id, None)
            elif completed_at is not None:
                self._recent_backfills.pop((task_id, completed_at.isoformat()), None)
            raise

        # Link the completion photos to this task so they also surface under
        # the object's documents and are deref'd correctly on cleanup.
        # Best-effort: a bad/removed doc_id must never block the completion.
        # AFTER the task is persisted: the model above is a snapshot of the
        # merged task, and this await used to sit between snapshot and write —
        # a trigger activation or a history edit landing during the document
        # store write was overwritten by the stale snapshot (bug audit
        # 2026-09-27).
        for photo_doc_id in photo_doc_ids or ():
            await self.async_link_completion_photo(photo_doc_id, task_id)

        # Shared-task rotation: advance_rotation() (inside task.complete)
        # mutates responsible_user_id, which is a STATIC config field — the
        # Store's dynamic overlay deliberately doesn't carry it. Persist the
        # rotated pointer to entry.data or the rotation evaporates with this
        # model object (the pointer never actually moved in released 2.17).
        # Ordered AFTER the store flush (journey I1): a crash between the two
        # writes then loses only the rotation — the completion is recorded,
        # and a retried completion can't double-advance the pointer.
        if task.responsible_user_id != pre_rotation_responsible:
            # A rotation by weekday derives its person on every read and
            # stores none (bug review 2026-12-05, R10-1).
            if task.rotation_strategy != BY_WEEKDAY:
                td = dict(self.entry.data.get(CONF_TASKS, {}).get(task_id, {}))
                td["responsible_user_id"] = task.responsible_user_id
                write_task(self.hass, self.entry, task_id, td)
            # The refresh inside the persist above ran before this write: its
            # data named the previous person until the next refresh, five
            # minutes on (bug audit 2026-10-16, C-M).
            published = self.task_result(task_id)
            if published is not None:
                published.task["responsible_user_id"] = task.responsible_user_id
                self.async_update_listeners()

        # Invalidate the budget cache when the entry carries money: a cost,
        # or the value of the parts it used ("when used", #104) — that one
        # alone left the totals stale until the next refresh hour (DRY audit
        # 2026-10-12, BR5-A9).
        last_entry = task.history[-1] if task.history else None
        if cost is not None or (last_entry is not None and last_entry.get("parts_cost") is not None):
            self.recalculate_budget_cache()

        # Spare parts: consume linked parts / restock a completed buy task.
        # Best-effort side effect — a broken part link must never fail the
        # completion. Runs AFTER persistence so a crash loses only stock math.
        # A buy reminder completed without an amount is the receipt of what
        # is on order, when something is (audit 2026-11-14, S9-2).
        if restock_quantity is None and is_latest:
            restock_quantity = ordered_packages(self.entry, merged[task_id])
        try:
            if is_latest or used_parts is not None:
                await async_handle_completion_parts(
                    self.hass,
                    self.entry,
                    merged[task_id],
                    restock_quantity=restock_quantity,
                    used_parts=used_parts,
                    restock_expires=restock_expires,
                    restock_undated=restock_undated,
                    restock_day=effective_ts.date(),
                )
        except Exception:
            _LOGGER.exception("Part consumption failed for task %s", task_id)

        # #104 "when used" bookkeeping: a purchase is stock, not spending —
        # what was actually paid becomes the part's price, so the parts it
        # bought are valued at that price when they are used.
        if is_latest and cost is not None and cost > 0:
            self._record_purchase_price(merged[task_id], float(cost), restock_quantity)

        # A status configured to notify ONCE (interval 0) stays silenced by the
        # _SENT_ONCE sentinel until something clears it; nothing did after a
        # completion, so a sensor task that re-triggered weeks later was never
        # announced again until HA restarted (bug audit 2026-08-29).
        # A rotation that handed the task on: the refresh inside the persist
        # still named the previous person, so a reminder of the new cycle it
        # sent went to them. Everything goes, and the next refresh tells the
        # next person (audit 2026-11-14, R9-2).
        # A rotation by weekday hands nothing on: the refresh inside the
        # persist already read the next person off the new due date, and
        # what it told them stays (review 2026-12-06, H4).
        if is_latest:
            handed_on = task.rotation_strategy != BY_WEEKDAY and task.responsible_user_id != pre_rotation_responsible
            self._clear_notification_state(task_id, reminded=merged[task_id], since=None if handed_on else sent_before)

        _LOGGER.debug("Maintenance completed: %s on %s", task.name, self.maintenance_object.name)

        # #173 follow-up: which surface completed it (see COMPLETION_SOURCES);
        # a trigger recovery names itself.
        effective_source = source or ("auto_recovery" if auto else None)

        # Fire event after persistence — power users wire HA automations on
        # this; the integration's own action_listener also subscribes here
        # to dispatch the per-task on_complete_action service-call.
        self.hass.bus.async_fire(
            EVENT_TASK_COMPLETED,
            self._lifecycle_event_payload(
                task,
                task_id,
                notes=notes,
                cost=cost,
                duration=duration,
                feedback=feedback,
                # D#321: "passed" or "failed" where somebody said so, else None.
                result=answer,
                completed_by=completed_by,
                source=effective_source,
                # Recorded readings (#83 scalar / #161 phase 2 slots) so an
                # automation can forward a meter value without reading history.
                reading_value=reading_value,
                reading_values=reading_values,
                # #104: the value of the parts this completion used (None
                # when none carried a price) — the same figure the history
                # entry records.
                parts_cost=(task.history[-1].get("parts_cost") if task.history else None),
                # #133: the history entry's own timestamp — identical to what
                # the history records, so automations can attribute backdated
                # completions to the right period instead of time_fired.
                completed_at=effective_ts.isoformat(),
                # True when this completion was OLDER than the latest one (a
                # pure history backfill): the action listener skips
                # on_complete_action for those, and automations can filter.
                backfill=not is_latest,
            ),
        )
        # #173 follow-up: the opt-in completion notification (household news).
        # A backfill is bookkeeping, not news.
        if is_latest:
            await self._async_notify_completed(task_id, done_label, effective_source, completed_by, effective_ts.isoformat())

        # D#321: what follows a failed result, and the tasks that waited for
        # this one to be done. The last step: it may ask for a reload of the
        # object, and nothing of this completion is left to run under it.
        if is_latest:
            await self._async_apply_result_follow_ups(task_id, merged[task_id], answer)

    async def _async_apply_result_follow_ups(self, task_id: str, completed: Mapping[str, Any], result: str | None) -> None:
        """D#321, after a completion that closed the task's cycle
        (helpers/result_check): a failed result makes the task's follow-up
        task due and pauses the tasks that wait for it; the completion of a
        task others waited for starts those again, each with a fresh cycle
        from today (the rule of every resume). A skip does the second half
        (``result`` None).

        Best effort, like the parts: the completion is recorded, and what
        goes wrong here is logged, not raised at whoever completed.
        """
        try:
            today = dt_util.now().date()
            reload = False
            rule = on_fail_of(completed, own_id=task_id) if result == CompletionResult.FAILED else None
            if rule is not None and await self._async_make_due(rule["due"], today):
                reload = self._pause_for(task_id, rule)
            # Read afresh, and written with nothing awaited in between. The
            # tasks paused just now are not among them: they wait for the
            # follow-up task, which is another one.
            tasks = self.entry.data.get(CONF_TASKS) or {}
            waiting = waiting_for(tasks, task_id)
            if waiting:
                write_tasks(
                    self.hass,
                    self.entry,
                    {tid: resume_task_data(tid, dict(tasks[tid]), self._store, today.isoformat()) for tid in waiting},
                )
                await self._store.async_save()
                reload = True
            if reload:
                # A paused sensor task has no triggers and a resumed one needs
                # them: only a reload takes them down or wires them.
                self.hass.config_entries.async_schedule_reload(self.entry.entry_id)
        except Exception:
            _LOGGER.exception("What follows the completion of task %s failed", task_id)

    async def _async_make_due(self, follow_id: str, today: date) -> bool:
        """Make the task *follow_id* due at once (D#321). False when there is
        nothing to make due: it is gone, retired, disabled, paused, or a
        one-time task that is done.

        A task that is due already keeps its date: one overdue since last
        week is not "due today". The date is a postponement to today, so the
        task's next completion returns it to its own rhythm.
        """
        data = self._get_merged_tasks_data().get(follow_id)
        if data is None or self._is_inert(data):
            return False
        follow = MaintenanceTask.from_dict(data)
        if follow.is_done:
            return False
        day = follow_up_day(follow.last_performed, today)
        due = follow.next_due
        if due is not None and due <= day:
            return True
        follow.due_override = day.isoformat()
        # Only the date moves, as for a postponement: no reset signal.
        await self._persist_and_signal_task_change(follow_id, follow, occurrence_done=False)
        return True

    def _pause_for(self, task_id: str, rule: OnFail) -> bool:
        """Pause the tasks *rule* names until its follow-up task is done
        (D#321); True when one was paused. Read and written in one go."""
        tasks = self.entry.data.get(CONF_TASKS) or {}
        wanted = [*rule.get("pause", []), *([task_id] if rule.get("pause_self") else [])]
        now_iso = dt_util.now().isoformat()
        paused: dict[str, dict[str, Any]] = {}
        for tid in wanted:
            stored = tasks.get(tid)
            # One that is gone or retired has nothing to pause, and a pause
            # somebody set stays theirs: it does not end with the follow-up.
            if not isinstance(stored, Mapping) or stored.get("archived_at") is not None or stored.get("paused_at") is not None:
                continue
            paused[tid] = {**stored, "paused_at": now_iso, "paused_until": None, PAUSED_FOR_KEY: rule["due"]}
        if paused:
            write_tasks(self.hass, self.entry, paused)
        return bool(paused)

    async def async_auto_complete_on_recovery(
        self, task_id: str, trigger_value: float | None, *, change: dict[str, str] | None = None
    ) -> None:
        """Record a completion because the task's trigger cleared itself (#53).

        Called from ``BaseTrigger._on_trigger_deactivated`` when the task opted
        in via ``trigger_config.auto_complete_on_recovery``: the sensor
        recovering (salt refilled, filter swapped) IS the maintenance being
        done, so ``last_performed`` and the time-between-services statistics
        should reflect it. Runs through the canonical complete path (history,
        adaptive learning, events, on_complete_action). ``change`` is what a
        state rule saw end it (the sensor, its state, an update entity's
        versions); the history entry keeps it as its ``trigger_change``.
        """
        # A compound trigger has no single value, a state-change trigger only
        # its reset count — neither is a reading (None).
        if trigger_value is None:
            notes = "Auto-completed: sensor recovered"
        else:
            # A history note is read to find out what happened: four
            # decimals, where a reminder rounds to two.
            notes = f"Auto-completed: sensor recovered ({plain_number(trigger_value, digits=4)})"
        await self._async_auto_complete(task_id, notes, trigger_change=change)

    async def async_auto_complete_from_entity(self, task_id: str, entity_name: str, to_state: str, *, any_time: bool = False) -> None:
        """Record a completion because the task's ``complete_when`` entity
        changed to its state (D#229): the washer's door opened, so the laundry
        is out. Only while the task is due — opening the door between washes
        records nothing — unless the rule says any time (D#240): every run of
        the robot vacuum counts, and the weekly reminder only comes when it
        has not run for a week. ``helpers.complete_when`` matches the change;
        this decides on the task, from the read model the panel shows.
        """
        task_result = self.task_result(task_id)
        status = task_result.status if task_result is not None else None
        if not any_time and status not in NOTIFIABLE_STATUSES:
            _LOGGER.debug("Not completing %s from %s: the task is not due (%s)", task_id, entity_name, status)
            record_trace(self.hass, self.entry.entry_id, task_id, KIND_DONE_WHEN, entity=entity_name, state=to_state, result="not_due", status=str(status))
            return
        await self._async_auto_complete(
            task_id, f"Auto-completed: {entity_name} changed to {to_state}", source="auto_entity", done_when=(entity_name, to_state)
        )

    async def _async_auto_complete(
        self,
        task_id: str,
        notes: str,
        *,
        source: str | None = None,
        done_when: tuple[str, str] | None = None,
        trigger_change: dict[str, str] | None = None,
    ) -> None:
        """The automatic completions' shared gates: an inert task records
        nothing, and a completion moments ago is not repeated. ``done_when``
        (entity name, state) traces what a Done-when change came to."""

        def _trace(result: str) -> None:
            if done_when is not None:
                record_trace(self.hass, self.entry.entry_id, task_id, KIND_DONE_WHEN, entity=done_when[0], state=done_when[1], result=result)

        merged = self._get_merged_tasks_data()
        task_data = merged.get(task_id)
        if task_data is None:
            return
        # Inert tasks never auto-complete. A paused object fires nothing — the
        # periodic evaluator gates on this, but this event-driven recovery
        # path must too (else a paused object whose sensor recovers records a
        # real completion, defeating the pause). Silent, unlike the manual gates.
        if self._is_inert(task_data):
            _trace("inert")
            return
        # Race guard: if a completion was recorded moments ago (e.g. a manual
        # complete whose trigger reset crossed paths with a queued state
        # change, or the door opening as the sensor recovers), don't record a
        # second one.
        for entry in reversed(completed_entries(task_data.get("history"))):
            # parse_persisted_utc, NOT dt_util.parse_datetime: history can
            # hold NAIVE timestamps (the history-edit dialog sends
            # datetime-local without an offset), and `aware - naive` raised
            # TypeError OUTSIDE the old try — the recovery coroutine died and
            # the auto-completion was silently never recorded (bug audit
            # 2026-08-22). The UTC assumption is harmless for a 120 s guard.
            # Naive stamps are local time: read as UTC (the old rule) one lay
            # hours ahead east of UTC and blocked the auto-completion for
            # those hours (bug audit 2026-10-16).
            age = (dt_util.utcnow() - stamp_instant(entry.get("timestamp"))).total_seconds()
            if 0 <= age < 120:
                _LOGGER.debug("Skipping auto-complete for %s: completed %.0fs ago", task_id, age)
                _trace("recent")
                return
            break

        _LOGGER.info("Auto-completing task %s on %s: %s", task_id, self.maintenance_object.name, notes)
        _trace("counted")
        await self.complete_maintenance(task_id, notes=notes, auto=True, source=source, trigger_change=trigger_change)

    async def reset_maintenance(
        self,
        task_id: str,
        date: date | None = None,
    ) -> None:
        """Reset the last performed date of a task."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return
        # Same gate as complete/skip: a retired / disabled / paused task gets
        # no new cycle from a stale notification button or an old NFC sticker.
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_reset")
        # A reset says when the task was last done — a day that has not come
        # yet is no answer. The service (any user, read tier) accepted
        # 9999-12-20: the next due date overflowed the calendar inside the
        # refresh and the object stayed dead across restarts (bug audit
        # 2026-09-27). Refused here, the choke point of the service, the WS
        # command and voice; same message as a future completion date.
        if date is not None and date > dt_util.now().date():
            raise ServiceValidationError(
                "The reset date cannot be in the future",
                translation_domain=DOMAIN,
                translation_key="completed_at_in_future",
            )

        # A reset starts a new cycle — a following completion or skip is a
        # NEW real-world action, never a double-tap of the previous one.
        self._recent_manual_completions.pop(task_id, None)
        self._recent_skips.pop(task_id, None)

        task = MaintenanceTask.from_dict(merged[task_id])
        task.reset(reset_date=date)
        # Like skip (#73): the checklist ticks belonged to the cycle the
        # reset ended (bug audit 2026-10-16, C-L).
        self._store.clear_checklist_progress(task_id)

        sent_before = self._sent_marks(task_id)
        await self._persist_and_signal_task_change(task_id, task)
        # After the persist, as complete does it: cleared before, a refresh
        # already running on the old snapshot saw the task overdue and
        # unstamped and sent the reminder again, its buttons carrying the
        # new cycle's token (bug audit 2026-10-17, C-4).
        self._clear_notification_state(task_id, reminded=merged[task_id], since=sent_before)

        _LOGGER.debug("Maintenance reset: %s on %s", task.name, self.maintenance_object.name)

        self.hass.bus.async_fire(
            EVENT_TASK_RESET,
            self._lifecycle_event_payload(
                task,
                task_id,
                # `date` is what the logbook and the docs read — the event
                # only carried `reset_date`, so every reset showed as "reset
                # to ?" since 2.19 (audit 2026-09-29). `reset_date` stays for
                # automations written against the old payload.
                date=task.last_performed,
                reset_date=task.last_performed,
            ),
        )

    async def async_postpone_task(self, task_id: str, until: date) -> None:
        """Postpone just the current occurrence to ``until`` (per-occurrence
        defer). Sets a one-shot ``due_override`` that the next completion clears;
        the cadence is untouched."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_postpone")
        # At most one maximum interval out, like the panel — enforced HERE so
        # voice ("postpone by 900 days" is one sentence away) cannot write the
        # override the WS pre-check refuses (voice audit 2026-09-30). Beyond
        # it the calendar's "next day" arithmetic overflowed (audit 2026-09-27).
        if until > dt_util.now().date() + timedelta(days=MAX_INTERVAL_DAYS):
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="postpone_too_far",
                translation_placeholders={"days": str(MAX_INTERVAL_DAYS)},
            )
        # A day already gone is no postponement: the task read as overdue
        # since then (bug audit 2026-10-16).
        if until < dt_util.now().date():
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="postpone_in_past")
        task = MaintenanceTask.from_dict(merged[task_id])
        # A done one-time task has nothing left to postpone: the override
        # brought it back as due (bug audit 2026-10-16, C-K).
        if task.is_done:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="postpone_done",
                translation_placeholders={"task_name": task.name},
            )
        task.due_override = until.isoformat()
        # Only the due date moves: the sensor triggers keep their progress
        # (runtime hours, counter baseline) — no reset signal, no cooldown.
        await self._persist_and_signal_task_change(task_id, task, occurrence_done=False)
        _LOGGER.debug("Occurrence postponed to %s: %s on %s", until, task.name, self.maintenance_object.name)

    async def async_restore_task_fields(
        self,
        task_id: str,
        dynamic: dict[str, Any],
        static: dict[str, Any],
    ) -> None:
        """Put a task back the way it was before one action (undo — by voice,
        or the panel's and the card's Undo after Complete).

        ``dynamic`` maps Store fields to their earlier values (``None`` = the
        field was absent); ``static`` does the same for the entry-level
        fields a voice action writes (the rotation pointer, the notes).
        Everything else is left as it is now — see ``helpers.voice_undo``
        for which fields those are and why.
        """
        if task_id not in (self.entry.data.get(CONF_TASKS) or {}):
            return
        self._store.update_task_state(task_id, **dynamic)
        current = dict(self.entry.data[CONF_TASKS][task_id])
        if any(current.get(key) != value for key, value in static.items()):
            for key, value in static.items():
                if value is None:
                    current.pop(key, None)
                else:
                    current[key] = value
            write_task(self.hass, self.entry, task_id, current)
        # The undone completion must not swallow the real one that follows it
        # as a double tap, nor hold the triggers in their post-completion
        # cooldown. That holds for a back-dated one too: undone and sent again
        # with the same moment (to add the forgotten note), it was dropped as
        # a "double submit" for 30 s.
        self._recent_manual_completions.pop(task_id, None)
        self._recent_skips.pop(task_id, None)
        self._recent_backfills = {key: ts for key, ts in self._recent_backfills.items() if key[0] != task_id}
        self._recently_completed.pop(task_id, None)
        self._completion_cooldown.discard(task_id)
        await self._store.async_save()
        # The undone entry's cost leaves the budget too: the undo bypassed
        # the budget refresh every other history write runs (BR5-A9).
        self.recalculate_budget_cache()
        await self.async_refresh_now()

    def _sent_marks(self, task_id: str) -> SentMarks | None:
        """What went out about the task, taken before a completion, skip or
        reset stores the new cycle (NotificationManager.sent_marks)."""
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        return nm.sent_marks(self.entry.entry_id, task_id) if isinstance(nm, NotificationManager) else None

    def _clear_notification_state(
        self, task_id: str, *, reminded: Mapping[str, Any] | None = None, since: SentMarks | None = None
    ) -> None:
        """Forget the per-status notification bookkeeping for a task.

        With ``reminded`` — the task as it was when its reminder went out,
        BEFORE a completion hands a rotation on — a reminder sent in this
        cycle is also taken off the phones. Only the reminder's own buttons
        did that: one closed in the panel, by voice or a tag stayed on the
        phones, and its Complete button then completed the NEXT cycle (bug
        audit 2026-10-16, N1; the buttons now also carry the cycle).
        ``since``: :meth:`_sent_marks` from before the new cycle was stored;
        a reminder of the new cycle sent meanwhile stays (N8-1).

        The notification manager lives on the shared runtime; it may be absent
        in tests or during teardown - then there is nothing to clear.
        """
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if nm is None:
            return
        if reminded is None:
            nm.clear_task_state(self.entry.entry_id, task_id)
        else:
            nm.clear_and_dismiss(self.entry.entry_id, task_id, reminded, since=since)

    async def skip_maintenance(
        self,
        task_id: str,
        reason: str | None = None,
        as_missed: bool = False,
    ) -> None:
        """Skip the current maintenance cycle for a task."""
        merged = self._get_merged_tasks_data()
        if task_id not in merged:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return

        # #150: the per-task skip lock is enforced HERE — the choke point
        # every surface funnels through (WS, voice, vacation preview).
        if merged[task_id].get("allow_skip") is False:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="skip_disabled",
                translation_placeholders={"task_name": str(merged[task_id].get("name", task_id))},
            )

        # Same gate as complete_maintenance: a retired / disabled / paused
        # task must not get a new cycle from a stale notification button or
        # an old NFC sticker (bug review 2026-09-04).
        self._require_active(task_id, merged[task_id], translation_key="task_inactive_skip")

        # A second skip inside the double-tap window is the same tap (bug
        # audit 2026-10-16, C-G) — dropped like a doubled completion.
        age = _double_tap_age(self._recent_skips.get(task_id))
        if age is None:
            age = _recorded_tap_age(merged[task_id], HistoryEntryType.SKIPPED, self._started_at)  # A9-4
        if age is not None:
            _LOGGER.info("Ignoring duplicate skip of %s within %.0fs", task_id, age)
            return

        # Only now that the skip is going to happen: like reset, skipping
        # restarts the cycle — clear the double-tap window so a follow-up
        # completion counts. Doing this BEFORE the gates re-armed the "task
        # overdue" push for a locked task on every refused skip (bug review
        # 2026-09-04); the notification bookkeeping goes after the persist
        # (C-4, see reset_maintenance).
        self._recent_manual_completions.pop(task_id, None)

        task = MaintenanceTask.from_dict(merged[task_id])
        if not self._is_schedule_time_feature_enabled():
            # The refresh's rule: a stored time of day counts only while
            # the feature is on — read anyway, a task due later today was
            # recorded as missed (bug audit 2026-10-16).
            task.schedule_time = None
        # Skipping an already-overdue task means it lapsed → record it as MISSED
        # (not a deliberate skip). An explicit as_missed=True always wins.
        missed = as_missed or task.status == MaintenanceStatus.OVERDUE
        task.skip(reason=reason, as_missed=missed)
        # #73: skipping restarts the cycle — the ticks belong to the old one.
        self._store.clear_checklist_progress(task_id)

        # Stamped right before the first await, so a second tap waiting on
        # this one finds it; released when the skip did not land on disk,
        # or the retry would be swallowed as a duplicate of nothing.
        self._recent_skips[task_id] = time.monotonic()
        sent_before = self._sent_marks(task_id)
        try:
            await self._persist_and_signal_task_change(task_id, task)
        except Exception:
            self._recent_skips.pop(task_id, None)
            raise
        self._clear_notification_state(task_id, reminded=merged[task_id], since=sent_before)

        _LOGGER.debug("Maintenance skipped: %s on %s", task.name, self.maintenance_object.name)

        self.hass.bus.async_fire(
            EVENT_TASK_SKIPPED,
            self._lifecycle_event_payload(task, task_id, reason=reason),
        )

        # D#321: the tasks that paused until this one is done start again. It
        # is off the list either way, and its next turn may be years away: a
        # smoke alarm's test must not stay silent that long.
        await self._async_apply_result_follow_ups(task_id, merged[task_id], None)

    def _record_purchase_price(self, task_data: Mapping[str, Any], cost: float, packages: float | None) -> None:
        """A buy reminder's paid cost goes into its part's price (per package
        with a package size, else per unit) — for a part that counts when
        used (its own choice, else the household's; #222). Averaged with the
        stock already there (#238); the purchase is in the stock by now."""
        ref = task_data.get(PART_REF_FIELD)
        parts = dict(self.entry.data.get(CONF_PARTS) or {})
        part = parts.get(ref.get("part_id")) if isinstance(ref, dict) else None
        if not isinstance(part, dict) or part_cost_mode(part, parts_cost_mode(self.hass), owner=self.entry) != COST_BASIS_USE:
            return
        owned = on_hand(part, self._store.get_part_stock(part["id"]), self._store.get_part_restoring(part["id"]))
        price = averaged_price(part, cost, packages, owned)
        if price is None or price > MAX_PART_COST or price == part.get("cost"):
            return
        parts[part["id"]] = {**part, "cost": price}
        self.hass.config_entries.async_update_entry(self.entry, data={**self.entry.data, CONF_PARTS: parts})

    async def _async_notify_completed(self, task_id: str, label: str, source: str | None, completed_by: str | None, completed_at: str) -> None:
        nm = self.hass.data.get(DOMAIN, {}).get(NOTIFICATION_MANAGER_KEY)
        if not isinstance(nm, NotificationManager):
            return
        try:
            await nm.async_task_completed(
                entry_id=self.entry.entry_id,
                task_id=task_id,
                task_name=label,
                object_name=self.maintenance_object.name,
                source=source,
                completed_by=completed_by,
                completed_at=completed_at,
                task_data=(self.entry.data.get(CONF_TASKS) or {}).get(task_id),
            )
        except Exception:  # a notification must never fail the completion
            _LOGGER.debug("Completion notification failed for %s", task_id, exc_info=True)

    def double_tap_age(self, task_id: str) -> float | None:
        """Seconds since the task's last manual completion while that is
        inside the double-tap window, else None. complete_maintenance drops a
        completion in that window; a surface that asks first can say so
        instead of reporting a plain success (the second tap read as done and
        recorded nothing, live 2026-11-01)."""
        return _double_tap_age(self._recent_manual_completions.get(task_id))

    async def async_apply_suggested_interval(self, task_id: str, interval: int) -> bool:
        """Apply a suggested interval to a task (static config → ConfigEntry);
        False when it was not applied — the panel said "applied" either way
        (bug audit 2026-10-16)."""
        tasks_data = dict(self.entry.data.get(CONF_TASKS, {}))
        if task_id not in tasks_data:
            _LOGGER.error("Task %s not found in entry %s", task_id, self.entry.title)
            return False

        task_dict = dict(tasks_data[task_id])
        schedule = Schedule.parse(task_dict)
        if not _takes_day_suggestion(schedule):
            # Refused rather than rewritten: the suggestion is a day count
            # and the task's cadence is not (see _takes_day_suggestion).
            _LOGGER.warning(
                "Adaptive: suggested interval of %s days not applied to task %s — its schedule is not a day interval",
                interval,
                task_id,
            )
            return False
        fields = read_legacy_fields(task_dict)
        old_interval = fields["interval_days"]
        # The suggested interval is expressed in days; only the count (and, for
        # a sensor task without a safety interval, the kind) changes. Adaptive
        # is gated to day-based tasks upstream, so this can't reinterpret a
        # weeks/months/years task. The schedule was rebuilt from the flat
        # fields, which cannot say "only in season" or "ends after 5": the
        # seasonal window and the series end were lost (bug audit
        # 2026-10-16, W2).
        for key in FLAT_RECURRENCE_KEYS:
            task_dict.pop(key, None)
        task_dict["schedule"] = replace(schedule, kind=KIND_INTERVAL, every=interval, unit="days").to_dict()
        # The one task-write chokepoint (normalizes to the nested schedule).
        write_task(self.hass, self.entry, task_id, task_dict)
        await self.async_refresh_now()

        _LOGGER.info(
            "Adaptive: interval %s→%s for task %s",
            old_interval,
            interval,
            task_id,
        )
        return True
