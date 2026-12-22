"""Template trigger: active while a template is true.

The other kinds watch an entity and compare its reading; this one renders a
template the user wrote and takes its answer. It is a level, like a
threshold: the rule starts when the template turns true and ends when it
turns false, so everything a level can do applies (ending by itself,
recording the task as done when it ends, holding until the task is done).

What counts as an answer is in helpers/template_rule.py: only a real true
or false, and a false only while every entity the template read has a
state. Anything else changes nothing; the reason is kept as the rule's
``problem`` for the panel.

Home Assistant's template tracker does the listening: it renders again when
an entity the template read changes (and once a minute for ``now()``), and
reports a result only when it differs from the one before. Three things
follow from "only when it differs", and all are handled here:

* A false held back for an unavailable entity is not reported again when the
  entity returns with the result still false. While one is held back, the
  trigger listens to those entities itself and renders again.
* The tracker compares with ``==``, and ``1 == True``: a template that gave 1
  (no verdict) and then true reports nothing, and neither does 0, then
  false. After a result that is not true or false the trigger listens to
  the entities the template read, too.
* A template that is still true after the task was completed reports
  nothing more. The trigger looks again once the pause after a completion
  is over, the way a threshold meets its sensor's next reading.
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers.event import (
    TrackTemplate,
    TrackTemplateResult,
    TrackTemplateResultInfo,
    async_track_state_change_event,
    async_track_template_result,
)
from homeassistant.helpers.template import Template

from ...const import CONF_TRIGGER_VALUE_TEMPLATE, TRIGGER_COMPLETION_COOLDOWN_SECONDS
from ...helpers.managed_timer import ManagedTimer
from ...helpers.template_rule import TemplateVerdict, classify, render_verdict
from .base_trigger import BaseTrigger

if TYPE_CHECKING:
    from .base_trigger import TriggerHost

_LOGGER = logging.getLogger(__name__)

#: After a completion the look at a template that stayed true waits for the
#: pause in which the task reads done, and this much longer.
RECHECK_MARGIN_SECONDS = 1.0


def _quiet(_level: int, _message: str) -> None:
    """The tracker's render errors: the trigger reports them itself, once."""


class TemplateTrigger(BaseTrigger):
    """Active while the rule's template gives true."""

    holds_level = True

    def __init__(self, hass: HomeAssistant, entity: TriggerHost, trigger_config: dict[str, Any]) -> None:
        super().__init__(hass, entity, trigger_config)
        # No entity of its own: the history and the events name none.
        self.entity_id = ""
        self.attribute = None
        raw = trigger_config.get(CONF_TRIGGER_VALUE_TEMPLATE)
        self._text = raw.strip() if isinstance(raw, str) else ""
        self._tracker: TrackTemplateResultInfo | None = None
        self._unsub_waiting: CALLBACK_TYPE | None = None
        self._recheck_timer = ManagedTimer(hass, "TemplateTrigger:recheck")
        #: The last verdict the template gave (None before the first one).
        self._verdict: bool | None = None
        #: Why the template gives no verdict right now; None while it does.
        self.problem: str | None = None

    # ── the reading: 1 for true, 0 for false ─────────────────────────────────

    def evaluate(self, value: float) -> bool:
        return value >= 1

    def _announced_value(self, value: float) -> float | None:
        """True and false are no reading: the history and the events carry none."""
        return None

    def _recovery_reading(self, value: float) -> float | None:
        return None

    def _cleared_detail(self, value: float) -> dict[str, Any]:
        return {}

    # ── setup and results ────────────────────────────────────────────────────

    async def async_setup(self) -> None:
        """Track the template and take its first result."""
        if not self._text:
            self._note_problem("no template", waiting=False)
            return
        self._tracker = async_track_template_result(
            self.hass,
            [TrackTemplate(Template(self._text, self.hass), None)],
            self._handle_result,
            strict=True,
            log_fn=_quiet,
        )
        self._tracker.async_refresh()

    def _read_entities(self) -> set[str]:
        """The entities the last render read, as the tracker listens to them."""
        if self._tracker is None:
            return set()
        entities = self._tracker.listeners.get("entities")
        return set(entities) if isinstance(entities, (set, frozenset)) else set()

    @callback
    def _handle_result(self, _event: Event[EventStateChangedData] | None, updates: list[TrackTemplateResult]) -> None:
        """A new result of the template (the tracker reports changes only)."""
        if self._tracker is None or not updates:
            return
        self._apply(classify(self.hass, updates[-1].result, self._read_entities()))

    def _apply(self, verdict: TemplateVerdict) -> None:
        """Take one render's answer: a verdict moves the rule, anything else
        only says why not."""
        self._listen_to(verdict.listen_to)
        if verdict.verdict is not None:
            # The rule moves first. A problem that clears asks the
            # coordinator for a refresh, which starts at once and renders
            # the template itself: finding the false before the trigger
            # said so, it would end the episode without a word, and the
            # trigger's own end would no longer be the task's (no "record
            # as done", no trace).
            self._verdict = verdict.verdict
            value = 1.0 if verdict.verdict else 0.0
            self._current_value = value
            self._evaluate_and_update(value)
        self._note_problem(verdict.problem, waiting=bool(verdict.waiting_for))

    def _note_problem(self, problem: str | None, *, waiting: bool) -> None:
        """Keep the reason for "no verdict" and tell the panel. Logged once
        per stretch without a verdict, not on every render."""
        # Shown at once, like the status, and after every render: the
        # coordinator's refresh renders the template itself and may have
        # shown a reason this trigger never heard of (class lookup: a
        # mocked host has no such method).
        note = getattr(type(self.entity), "async_note_trigger_problem", None)
        if callable(note):
            note(self.entity, problem)
        if problem == self.problem:
            return
        if problem is not None and self.problem is None:
            _LOGGER.log(
                logging.INFO if waiting else logging.WARNING,
                "The template rule of %s gives no verdict, the rule keeps its state: %s",
                self.entity.entity_id,
                problem,
            )
        elif problem is None:
            _LOGGER.info("The template rule of %s gives a verdict again", self.entity.entity_id)
        self.problem = problem
        self._request_coordinator_refresh()

    def _listen_to(self, entities: tuple[str, ...]) -> None:
        """Listen to the entities a render without a verdict asks for (see
        TemplateVerdict.listen_to), and to nothing once there is a verdict."""
        if self._unsub_waiting is not None:
            self._unsub_waiting()
            self._unsub_waiting = None
        if entities:
            self._unsub_waiting = async_track_state_change_event(self.hass, list(entities), self._handle_waiting_event)

    @callback
    def _handle_waiting_event(self, _event: Event[EventStateChangedData]) -> None:
        """An entity the rule listens to itself changed: render again. Rendered
        here, not taken from the tracker: whichever of the two hears the
        change first, the answer is the current one."""
        self.evaluate_live()

    def evaluate_live(self) -> None:
        """Render the template now and take the answer."""
        if self._tracker is None:
            return
        self._apply(render_verdict(self.hass, self._text))

    def look_if_holding(self) -> bool:
        """Render once more as soon as the running refresh lets go; False
        when this rule does not hold the task (nothing to end)."""
        if self._tracker is None or not self._triggered:
            return False
        self.hass.loop.call_soon(self.evaluate_live)
        return True

    # ── completion and teardown ──────────────────────────────────────────────

    def reset(self) -> None:
        """Done. A template that is still true will not report again, so the
        trigger looks once more when the pause after the completion is over."""
        super().reset()
        if self._tracker is None or self._verdict is not True:
            self._recheck_timer.cancel()
            return
        self._recheck_timer.schedule(TRIGGER_COMPLETION_COOLDOWN_SECONDS + RECHECK_MARGIN_SECONDS, self._on_recheck)

    @callback
    def _on_recheck(self, _now: datetime) -> None:
        self.evaluate_live()

    async def async_teardown(self) -> None:
        """Stop the tracker, the listener for returning entities and the timer."""
        self._recheck_timer.close()
        if self._unsub_waiting is not None:
            self._unsub_waiting()
            self._unsub_waiting = None
        if self._tracker is not None:
            self._tracker.async_remove()
            self._tracker = None
        await super().async_teardown()
