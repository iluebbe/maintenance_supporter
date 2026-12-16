"""Setting and ending the vacation."""

from __future__ import annotations

from collections.abc import Mapping
from datetime import timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from ..const import (
    CONF_VACATION_BUFFER_DAYS,
    CONF_VACATION_ENABLED,
    CONF_VACATION_END,
    CONF_VACATION_EXEMPT_TASK_IDS,
    CONF_VACATION_START,
    MAX_INTERVAL_DAYS,
)
from ..helpers.dates import parse_iso_date
from ..helpers.global_options import get_global_entry
from ..helpers.vacation import clean_exempt_task_ids
from .errors import DomainError, parse_day

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant


def _global_options(hass: HomeAssistant) -> tuple[ConfigEntry, dict[str, Any]]:
    entry = get_global_entry(hass)
    if entry is None:
        raise DomainError("not_found", "Global config entry not found")
    return entry, dict(entry.options or entry.data)


def update_vacation(hass: HomeAssistant, changes: Mapping[str, Any]) -> None:
    """Change the vacation; only the fields in ``changes``.

    ``enabled``, ``start`` and ``end`` (``YYYY-MM-DD`` or None),
    ``buffer_days`` and ``exempt_task_ids``.
    """
    entry, options = _global_options(hass)

    if "enabled" in changes:
        options[CONF_VACATION_ENABLED] = bool(changes["enabled"])

    # A vacation is a stretch of days, not a lifetime: a date more than
    # MAX_INTERVAL_DAYS (10 years) out is refused. 9999-12-31 plus the
    # return buffer overflowed the calendar inside every object's refresh
    # and took the objects down for the whole "vacation" (bug audit
    # 2026-09-27; helpers.vacation also clamps what is already stored).
    latest = dt_util.now().date() + timedelta(days=MAX_INTERVAL_DAYS)
    for field, key in (("start", CONF_VACATION_START), ("end", CONF_VACATION_END)):
        if field not in changes:
            continue
        value = changes[field]
        if value is not None:
            parsed = parse_day(value, field=field)
            if parsed > latest:
                raise DomainError(
                    "invalid_range",
                    f"{field} must be within {MAX_INTERVAL_DAYS} days from today",
                    translation_key="postpone_too_far",
                    translation_placeholders={"days": str(MAX_INTERVAL_DAYS)},
                )
            value = parsed.isoformat()  # stored YYYY-MM-DD, not as typed
        options[key] = value

    # End against start, when both are there after the change. A stored value
    # that does not parse is skipped; a malformed incoming one was refused
    # above.
    start = parse_iso_date(options.get(CONF_VACATION_START))
    end = parse_iso_date(options.get(CONF_VACATION_END))
    if start is not None and end is not None and end < start:
        raise DomainError("invalid_range", "end must be on or after start", translation_key="range_end_before_start")

    if "buffer_days" in changes:
        options[CONF_VACATION_BUFFER_DAYS] = int(changes["buffer_days"])

    if "exempt_task_ids" in changes:
        options[CONF_VACATION_EXEMPT_TASK_IDS] = clean_exempt_task_ids(changes["exempt_task_ids"])

    hass.config_entries.async_update_entry(entry, options=options)


def end_vacation_now(hass: HomeAssistant) -> None:
    """Back early: the vacation is off, and one that had begun ends today,
    so the record says when the household returned. "Today" is the day in
    Home Assistant's time zone, the one the dashboard shows."""
    entry, options = _global_options(hass)
    options[CONF_VACATION_ENABLED] = False
    today = dt_util.now().date()
    start = parse_iso_date(options.get(CONF_VACATION_START))
    if start is not None and start <= today:
        options[CONF_VACATION_END] = today.isoformat()
    hass.config_entries.async_update_entry(entry, options=options)
