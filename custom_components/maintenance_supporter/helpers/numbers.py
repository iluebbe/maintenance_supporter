"""What counts as a number, in one place.

Python makes this easy to get wrong three ways, and each has been a bug here
more than once:

* ``True`` is an ``int``. ``isinstance(value, (int, float))`` takes a stray
  boolean for 1, and ``vol.Any(int, float)`` and ``vol.Coerce(float)`` do too.
* ``NaN`` passes every range check (``NaN < 0`` and ``NaN > 100`` are both
  false), so ``vol.Range`` lets it through. Stored, it breaks the JSON file.
* ``int(float("inf"))`` raises ``OverflowError``, which ``vol.Coerce(int)``
  does not catch: an unknown error instead of a refused value.

Two kinds of helpers:

* **Questions** for stored or computed values, where a wrong one is skipped:
  :func:`is_number`, :func:`is_whole`, :func:`finite_number`.
* **Schema validators** for values that come in from outside (WebSocket
  commands, service calls, voice), where a wrong one is refused:
  :func:`not_bool_number`, :func:`strict_float`, :func:`not_bool_float`,
  :func:`not_bool_int`.
  They raise ``ValueError``, which voluptuous reports as an invalid value, so
  this module needs nothing but the standard library.

``tests/test_number_validation.py`` holds the rule that code elsewhere asks
these instead of spelling the checks out again.
"""

from __future__ import annotations

import math
from typing import Any, TypeGuard

__all__ = [
    "finite_number",
    "is_number",
    "is_whole",
    "not_bool_float",
    "not_bool_int",
    "not_bool_number",
    "strict_float",
]


def is_number(value: object) -> TypeGuard[int | float]:
    """An ``int`` or a ``float``, and not a boolean.

    Says nothing about ``NaN`` or infinity: a caller that goes on to compare
    the value (``0 < value <= limit``) has refused them already. One that
    stores or shows it asks :func:`finite_number`.
    """
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_whole(value: object) -> TypeGuard[int]:
    """An ``int``, and not a boolean. A float is not one, also not ``2.0``."""
    return isinstance(value, int) and not isinstance(value, bool)


def finite_number(value: object) -> float | None:
    """The value as a float when it is a number one can count with, else None.

    A boolean, ``NaN``, an infinity, a string and None are all "no number".
    """
    if not is_number(value):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _refuse(value: object, wanted: str) -> ValueError:
    return ValueError(f"expected {wanted}, got {value!r}")


def not_bool_number(value: Any) -> int | float:
    """Schema validator: a finite ``int`` or ``float``, handed on unchanged.

    For fields that took ``vol.Any(int, float)``: a whole number stays a whole
    number, so what is stored and exported reads as it was sent.
    """
    if not is_number(value) or not math.isfinite(value):
        raise _refuse(value, "a number")
    return value


def strict_float(value: Any) -> float:
    """Schema validator: a finite ``int`` or ``float`` as a float; no text.

    For fields that took ``vol.Any(int, float)`` and then
    ``vol.Coerce(float)``: a WebSocket command sends JSON numbers, and
    text there is a mistake of the caller.
    """
    return float(not_bool_number(value))


def not_bool_float(value: Any) -> float:
    """Schema validator: a finite number as a float.

    For fields that took ``vol.Coerce(float)``. Text that reads as a number is
    still taken (a service call from a template sends text); ``true``,
    ``"nan"`` and ``"inf"`` are not.
    """
    if isinstance(value, bool):
        raise _refuse(value, "a number")
    try:
        number = float(value)
    except (TypeError, ValueError, OverflowError):
        raise _refuse(value, "a number") from None
    if not math.isfinite(number):
        raise _refuse(value, "a number")
    return number


def not_bool_int(value: Any) -> int:
    """Schema validator: a whole number.

    For fields that took ``vol.Coerce(int)``, with the same reading of what
    comes in: text that reads as a whole number is taken, and a float loses
    its fraction as before. ``true``, ``NaN`` and the infinities are refused.
    """
    if isinstance(value, bool):
        raise _refuse(value, "a whole number")
    if isinstance(value, float) and not math.isfinite(value):
        raise _refuse(value, "a whole number")
    try:
        return int(value)
    except (TypeError, ValueError, OverflowError):
        raise _refuse(value, "a whole number") from None
