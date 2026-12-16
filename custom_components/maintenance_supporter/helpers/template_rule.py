"""The template rule (trigger type ``template``): what a render means.

A template rule is a Jinja template that gives true or false; the task's
rule is active while it is true. Three places read one: the check at save
(the WS commands, the config flow, the import), the live trigger
(entity/triggers/template.py) and the coordinator's periodic check
(helpers/trigger_fallback.evaluate_template, which is handed
``render_verdict``). They share the rules here, so
that "is this a verdict?" has one answer:

* Only a real ``True`` or ``False`` is a verdict. A text (``on``, ``yes``), a
  number, nothing, a list: none of them is, and neither is a render that
  fails. Templates are rendered strictly: a misspelled variable fails
  instead of reading as empty, which a comparison would turn into a quiet
  ``False``.
* A ``False`` counts only while every entity the template read has a state.
  With one of them unavailable, unknown or missing, the template's own
  defaults (``float(0)``) decide the result, not a reading: a sensor that
  drops out must never look like the work being done.

Without a verdict the rule keeps its state, and the reason is the rule's
*problem*: a short text the panel shows until the next verdict.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import TemplateError
from homeassistant.helpers.template import Template, is_template_string

from ..const import CONF_TRIGGER_VALUE_TEMPLATE, MAX_NOTIFY_EXTRA_DATA_LENGTH, UNAVAILABLE_STATES, TriggerType

#: The longest template a rule takes: the cap of the other template the user
#: writes (the notification's extra data).
MAX_VALUE_TEMPLATE_LENGTH = MAX_NOTIFY_EXTRA_DATA_LENGTH

#: How much of a result or an error a problem text quotes.
_QUOTE_CHARS = 120
#: How many entities a "waiting for" text names.
_NAMED_ENTITIES = 3


def _short(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= _QUOTE_CHARS else f"{text[: _QUOTE_CHARS - 1]}…"


def result_text(result: Any) -> str:
    """A render result as the refusal and the problem quote it."""
    return _short(repr(result))


def error_text(err: BaseException) -> str:
    """A render or syntax error in one line."""
    return _short(str(err)) or type(err).__name__


@dataclass(frozen=True, slots=True)
class TemplateVerdict:
    """What one render says about the rule.

    ``verdict`` is None when the render decides nothing; ``problem`` then
    says why. ``waiting_for`` names the entities a ``False`` is held back
    for (unavailable, unknown or missing): once they report, it counts.
    ``listen_to`` names the entities whose next change needs a render of
    the caller's own, because Home Assistant's template tracker would
    not report it: the tracker reports a result only when it differs
    from the one before, a false held back and the false after it do
    not differ, and neither do ``1`` and ``True`` or ``0`` and ``False``
    (it compares with ``==``).
    """

    verdict: bool | None = None
    problem: str | None = None
    waiting_for: tuple[str, ...] = ()
    listen_to: tuple[str, ...] = ()


def entities_without_state(hass: HomeAssistant, entities: Iterable[str]) -> tuple[str, ...]:
    """The entities among ``entities`` that have no reading right now."""
    missing: list[str] = []
    for entity_id in sorted(entities):
        state = hass.states.get(entity_id)
        if state is None or state.state in UNAVAILABLE_STATES:
            missing.append(entity_id)
    return tuple(missing)


def classify(hass: HomeAssistant, result: Any, entities: Iterable[str]) -> TemplateVerdict:
    """The verdict of a render ``result`` (a parsed value, or the error the
    render raised) that read ``entities``."""
    if isinstance(result, BaseException):
        return TemplateVerdict(problem=error_text(result))
    if not isinstance(result, bool):
        return TemplateVerdict(problem=f"gave {result_text(result)}, not true or false", listen_to=tuple(sorted(entities)))
    if result:
        return TemplateVerdict(verdict=True)
    waiting = entities_without_state(hass, entities)
    if waiting:
        named = ", ".join(waiting[:_NAMED_ENTITIES])
        more = f" and {len(waiting) - _NAMED_ENTITIES} more" if len(waiting) > _NAMED_ENTITIES else ""
        return TemplateVerdict(problem=f"waiting for {named}{more}: no state", waiting_for=waiting, listen_to=waiting)
    return TemplateVerdict(verdict=False)


@callback
def render_verdict(hass: HomeAssistant, text: str) -> TemplateVerdict:
    """Render ``text`` strictly, now, and classify the result. A template
    object of its own: one keeps the mode it was first rendered in."""
    template = Template(text, hass)
    try:
        info = template.async_render_to_info(None, strict=True)
    except TemplateError as err:
        return classify(hass, err, ())
    if info.exception is not None:
        return classify(hass, info.exception, ())
    return classify(hass, info.result(), info.entities)


def template_text(trigger_config: Mapping[str, Any] | None) -> str | None:
    """The template of a template rule, trimmed; None for any other rule
    (and for none)."""
    if not isinstance(trigger_config, Mapping) or trigger_config.get("type") != TriggerType.TEMPLATE:
        return None
    raw = trigger_config.get(CONF_TRIGGER_VALUE_TEMPLATE)
    return raw.strip() if isinstance(raw, str) else None


def writes_new_template(new: Mapping[str, Any] | None, stored: Mapping[str, Any] | None) -> bool:
    """Whether saving ``new`` over ``stored`` puts a template into the task
    that was not there: a template rule whose text is new or changed. Other
    edits of a task with a template rule (its name, the rule's other
    choices) do not."""
    if not isinstance(new, Mapping) or new.get("type") != TriggerType.TEMPLATE:
        return False
    text = template_text(new)
    return text is None or text != template_text(stored)


class TranslatableError(str):
    """An error text that knows its translation: the key in strings.json
    (``exceptions``, and the flows' ``error``) and its placeholders. It is the
    English sentence wherever a plain text is expected (the list of a rule's
    errors, the import's notes, the log)."""

    translation_key: str
    placeholders: dict[str, str]

    def __new__(cls, message: str, translation_key: str, placeholders: Mapping[str, str] | None = None) -> TranslatableError:
        self = super().__new__(cls, message)
        self.translation_key = translation_key
        self.placeholders = dict(placeholders or {})
        return self


@dataclass(frozen=True, slots=True)
class TemplateCheck:
    """The answer of :func:`check_value_template`: the text to store, or why not."""

    text: str = ""
    error: TranslatableError | None = None


def _refuse(message: str, key: str, placeholders: Mapping[str, str] | None = None) -> TemplateCheck:
    return TemplateCheck(error=TranslatableError(f"trigger_config.{CONF_TRIGGER_VALUE_TEMPLATE}: {message}", key, placeholders))


@callback
def check_value_template(hass: HomeAssistant, raw: Any, *, stored: str | None = None, render: bool = True) -> TemplateCheck:
    """THE check of a template rule's template, for every way one is saved.

    Always: a text, not empty, at most ``MAX_VALUE_TEMPLATE_LENGTH``
    characters, with a template in it, that compiles. With ``render``, and
    only for a text that differs from the ``stored`` one: rendered once,
    strictly, and it must give true or false. A text that stays as it is
    was accepted before; a sensor that is unavailable today must not stop
    somebody from renaming the task. The import passes ``render=False``: a
    backup is restored before its devices report.
    """
    if not isinstance(raw, str) or not raw.strip():
        return _refuse("a template is required", "template_missing")
    text = raw.strip()
    if len(text) > MAX_VALUE_TEMPLATE_LENGTH:
        return _refuse(
            f"at most {MAX_VALUE_TEMPLATE_LENGTH} characters, got {len(text)}",
            "template_too_long",
            {"max": str(MAX_VALUE_TEMPLATE_LENGTH)},
        )
    if not is_template_string(text):
        return _refuse("a fixed text is no template, it never changes", "template_missing")
    try:
        Template(text, hass).ensure_valid()
    except TemplateError as err:
        return _refuse(error_text(err), "template_invalid", {"reason": error_text(err)})
    if not render or (stored is not None and text == stored.strip()):
        return TemplateCheck(text=text)
    template = Template(text, hass)
    try:
        info = template.async_render_to_info(None, strict=True)
        if info.exception is not None:
            raise info.exception
        # Typed as text by Home Assistant; a rendered result is parsed.
        result: Any = info.result()
    except TemplateError as err:
        return _refuse(error_text(err), "template_invalid", {"reason": error_text(err)})
    if not isinstance(result, bool):
        return _refuse(f"gives {result_text(result)}, not true or false", "template_not_boolean", {"result": result_text(result)})
    return TemplateCheck(text=text)
