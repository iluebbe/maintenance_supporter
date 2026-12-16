"""A refused change, in a form every surface can report."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from ..const import DOMAIN


class DomainError(ServiceValidationError):
    """A change that was refused, and why.

    ``code`` is the short error code a WebSocket command answers with (the
    panel keys on it). ``message`` is the English text for logs and callers
    that show no translation. With a ``translation_key`` (from
    ``strings.json`` ``exceptions``) both the panel and Home Assistant's own
    action error show the text in the user's language.

    It is a ``ServiceValidationError``, so raised out of an action it is the
    user's mistake (no stack trace in the log), which is what a refusal is.
    """

    def __init__(
        self,
        code: str,
        message: str,
        *,
        translation_key: str | None = None,
        translation_placeholders: dict[str, str] | None = None,
    ) -> None:
        super().__init__(
            message,
            translation_domain=DOMAIN if translation_key else None,
            translation_key=translation_key,
            translation_placeholders=translation_placeholders,
        )
        self.code = code
        self.message = message


def parse_day(value: Any, *, field: str, code: str = "invalid_date", not_future: bool = False) -> date:
    """``YYYY-MM-DD`` as a date, or a refusal that names the field.

    The error code is the caller's (creating and updating a task answer
    ``invalid_format``, everything else ``invalid_date``; the panel keys on
    it).

    ``not_future``: a day after today is refused. A reset day or a day of
    purchase is a day something *was* done; one in the year 9999 overflowed
    the schedule arithmetic in every refresh and kept the object in setup
    retry across restarts (bug audit 2026-09-27).
    """
    if isinstance(value, date) and not isinstance(value, datetime):
        # An action's schema hands over a date, a WebSocket command the text.
        parsed = value
    else:
        try:
            parsed = date.fromisoformat(value)
        except (TypeError, ValueError):
            raise DomainError(code, f"{field} must be a valid date (YYYY-MM-DD)") from None
    if not_future and parsed > dt_util.now().date():
        raise DomainError("invalid_date", f"{field} must not be in the future", translation_key="date_in_future")
    return parsed


def pause_until(value: Any) -> str | None:
    """A pause's optional last day as ``YYYY-MM-DD``; None for an open-ended
    pause. A day that is not ahead is refused: the pause would end before it
    began."""
    if not value:
        return None
    until = parse_day(value, field="until")
    if until <= dt_util.now().date():
        raise DomainError("invalid_date", "until must be a future date", translation_key="until_in_past")
    return until.isoformat()
