"""What counts as a number is decided in ``helpers/numbers.py`` only.

Three mistakes kept coming back one site at a time: a boolean taken for 1, a
``NaN`` that passes every range check, an infinity that ``vol.Coerce(int)``
turns into an unknown error. The helpers answer them once; the last tests
keep new code from spelling the checks out again.
"""

from __future__ import annotations

import ast
import math
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
import voluptuous as vol

from custom_components.maintenance_supporter.helpers.numbers import (
    finite_number,
    is_number,
    is_whole,
    not_bool_float,
    not_bool_int,
    not_bool_number,
    strict_float,
)

PACKAGE = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"
NUMBERS = PACKAGE / "helpers" / "numbers.py"

NAN = float("nan")
INF = float("inf")


# ─── the questions ───────────────────────────────────────────────────────


@pytest.mark.parametrize(("value", "number", "whole"), [
    (3, True, True),
    (0, True, True),
    (-2, True, True),
    (2.5, True, False),
    (2.0, True, False),
    (NAN, True, False),
    (INF, True, False),
    (True, False, False),
    (False, False, False),
    ("3", False, False),
    (None, False, False),
    ([3], False, False),
])
def test_is_number_and_is_whole(value: Any, number: bool, whole: bool) -> None:
    assert is_number(value) is number
    assert is_whole(value) is whole


@pytest.mark.parametrize(("value", "expected"), [
    (3, 3.0),
    (2.5, 2.5),
    (-0.0, 0.0),
    (True, None),
    (NAN, None),
    (INF, None),
    (-INF, None),
    ("3", None),
    (None, None),
])
def test_finite_number(value: Any, expected: float | None) -> None:
    assert finite_number(value) == expected
    if expected is not None:
        assert isinstance(finite_number(value), float)


# ─── the schema validators ───────────────────────────────────────────────


def test_not_bool_number_hands_the_value_on_unchanged() -> None:
    """A whole number stays one: what is stored reads as it was sent."""
    assert not_bool_number(3) == 3 and isinstance(not_bool_number(3), int)
    assert not_bool_number(2.5) == 2.5


@pytest.mark.parametrize("value", [True, False, NAN, INF, -INF, "3", None, [1]])
def test_not_bool_number_refuses(value: Any) -> None:
    with pytest.raises(ValueError):
        not_bool_number(value)


def test_strict_float_takes_json_numbers_only() -> None:
    assert strict_float(3) == 3.0 and isinstance(strict_float(3), float)
    assert strict_float(2.5) == 2.5
    for bad in (True, NAN, INF, "3", "2.5", None):
        with pytest.raises(ValueError):
            strict_float(bad)


@pytest.mark.parametrize(("value", "expected"), [(3, 3.0), (2.5, 2.5), ("2.5", 2.5), (" 4 ", 4.0), ("1e3", 1000.0)])
def test_not_bool_float_takes_what_coerce_took(value: Any, expected: float) -> None:
    result = not_bool_float(value)
    assert result == expected and isinstance(result, float)


@pytest.mark.parametrize("value", [True, False, NAN, INF, "nan", "inf", "-Infinity", "abc", "", None, [1], "1" * 400])
def test_not_bool_float_refuses(value: Any) -> None:
    with pytest.raises(ValueError):
        not_bool_float(value)


@pytest.mark.parametrize(("value", "expected"), [(3, 3), ("3", 3), (2.7, 2), (-2.7, -2), (" 5 ", 5)])
def test_not_bool_int_takes_what_coerce_took(value: Any, expected: int) -> None:
    result = not_bool_int(value)
    assert result == expected and type(result) is int


@pytest.mark.parametrize("value", [True, False, NAN, INF, -INF, "2.5", "abc", "", None, [1]])
def test_not_bool_int_refuses(value: Any) -> None:
    with pytest.raises(ValueError):
        not_bool_int(value)


def test_not_bool_int_refuses_an_infinity_that_is_no_float() -> None:
    """``int()`` of an infinite Decimal is an OverflowError, not a ValueError:
    it comes out as the same refusal (a YAML service call can carry one)."""
    with pytest.raises(ValueError):
        not_bool_int(Decimal("Infinity"))


def test_a_refused_value_reads_as_an_invalid_value_in_a_schema() -> None:
    """voluptuous turns the ValueError into its own error, with the path."""
    schema = vol.Schema({vol.Required("cost"): vol.All(not_bool_float, vol.Range(min=0, max=100))})
    assert schema({"cost": "2.5"}) == {"cost": 2.5}
    for bad in (True, NAN, "nan", INF):
        with pytest.raises(vol.Invalid) as err:
            schema({"cost": bad})
        assert err.value.path == ["cost"]


# ─── what comes in from outside ──────────────────────────────────────────


def test_a_service_call_refuses_a_boolean_and_nan_and_keeps_taking_text() -> None:
    from custom_components.maintenance_supporter.services import SERVICE_COMPLETE_SCHEMA, SERVICE_PART_RESTOCK_SCHEMA

    base = {"entity_id": ["sensor.x"]}
    assert SERVICE_COMPLETE_SCHEMA({**base, "cost": "12.5", "duration": "30"})["cost"] == 12.5
    assert SERVICE_COMPLETE_SCHEMA({**base, "duration": "30"})["duration"] == 30
    for field, bad in (("cost", True), ("cost", "nan"), ("cost", NAN), ("duration", True), ("reading_value", NAN)):
        with pytest.raises(vol.Invalid):
            SERVICE_COMPLETE_SCHEMA({**base, field: bad})
    # An infinity was an OverflowError out of vol.Coerce(int): an unknown
    # error for the caller instead of a refused value.
    with pytest.raises(vol.Invalid):
        SERVICE_COMPLETE_SCHEMA({**base, "duration": INF})
    with pytest.raises(vol.Invalid):
        SERVICE_COMPLETE_SCHEMA({**base, "reading_values": {"Water": NAN}})
    with pytest.raises(vol.Invalid):
        SERVICE_PART_RESTOCK_SCHEMA({**base, "delta": True})


def test_a_websocket_command_refuses_a_boolean_and_nan() -> None:
    from custom_components.maintenance_supporter.websocket.parts import ws_create_part, ws_restock_part
    from custom_components.maintenance_supporter.websocket.tasks_actions import ws_complete_task

    restock = {"id": 1, "type": "maintenance_supporter/part/restock", "entry_id": "e1", "part_id": "p1"}
    assert ws_restock_part._ws_schema({**restock, "delta": 2})["delta"] == 2.0
    for bad in (True, NAN, INF, "2"):
        with pytest.raises(vol.Invalid):
            ws_restock_part._ws_schema({**restock, "delta": bad})

    create = {"id": 1, "type": "maintenance_supporter/part/create", "entry_id": "e1", "name": "Filter"}
    made = ws_create_part._ws_schema({**create, "stock": 3, "cost": 2.5})
    assert made["stock"] == 3 and isinstance(made["stock"], int), "a whole stock stays whole"
    assert ws_create_part._ws_schema({**create, "stock": None})["stock"] is None
    for field in ("stock", "cost", "reorder_threshold", "package_size"):
        for bad in (True, NAN):
            with pytest.raises(vol.Invalid):
                ws_create_part._ws_schema({**create, field: bad})

    done = {"id": 1, "type": "maintenance_supporter/task/complete", "entry_id": "e1", "task_id": "t1"}
    for field, bad in (("cost", True), ("cost", NAN), ("duration", True), ("duration", INF), ("reading_value", NAN)):
        with pytest.raises(vol.Invalid):
            ws_complete_task._ws_schema({**done, field: bad})


# ─── the rule ────────────────────────────────────────────────────────────


def _sources() -> list[Path]:
    return [p for p in sorted(PACKAGE.rglob("*.py")) if p != NUMBERS and "frontend" not in p.parts and "frontend-src" not in p.parts]


def _isinstance_of(node: ast.AST) -> tuple[str, str] | None:
    """(what is asked, of which type) for ``isinstance(x, T)`` and
    ``not isinstance(x, T)``; the type as source text."""
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
        node = node.operand
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "isinstance" and len(node.args) == 2:
        return ast.unparse(node.args[0]), ast.unparse(node.args[1])
    return None


NUMBER_TYPES = {"int", "float", "(int, float)", "(float, int)", "int | float", "float | int"}


def test_no_number_check_is_spelled_out_outside_the_helpers() -> None:
    """``isinstance(x, (int, float)) and not isinstance(x, bool)`` and its
    relatives are ``is_number(x)`` / ``is_whole(x)``."""
    offenders = []
    for path in _sources():
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.BoolOp):
                continue
            asked = [found for found in map(_isinstance_of, node.values) if found]
            bools = {subject for subject, kind in asked if kind == "bool"}
            numbers = {subject for subject, kind in asked if kind in NUMBER_TYPES}
            if bools & numbers:
                offenders.append(f"{path.relative_to(PACKAGE).as_posix()}:{node.lineno}")
    assert offenders == []


def test_no_schema_takes_numbers_the_old_way() -> None:
    """``vol.Any(int, float)`` takes ``true`` for 1; ``vol.Coerce(float)``
    takes ``"nan"``; ``vol.Coerce(int)`` fails on an infinity."""
    offenders = []
    for path in _sources():
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name) and node.func.value.id == "vol"):
                continue
            args = [ast.unparse(a) for a in node.args]
            if node.func.attr == "Coerce" and args and args[0] in {"int", "float"}:
                offenders.append(f"{path.relative_to(PACKAGE).as_posix()}:{node.lineno} vol.Coerce({args[0]})")
            if node.func.attr == "Any" and ({"int", "float"} & set(args)):
                offenders.append(f"{path.relative_to(PACKAGE).as_posix()}:{node.lineno} vol.Any({', '.join(args)})")
    assert offenders == []


def test_the_helpers_need_nothing_but_the_standard_library() -> None:
    imported = set()
    for node in ast.walk(ast.parse(NUMBERS.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            imported |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            imported.add((node.module or ".").split(".")[0] if not node.level else ".")
    assert imported <= {"__future__", "math", "typing"}, imported
    assert math.isfinite(1.0)
