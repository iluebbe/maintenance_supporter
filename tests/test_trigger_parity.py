"""Every trigger type is known on every surface.

A trigger type is spread over a dozen places: the class that listens, the
evaluation while the listener is not up, the validation of what comes in, the
sensor's attributes, the service's reading of a target, the two setup flows
and the panel's editor. A type added in some of them and forgotten in one is
a task that saves and then never fires, or fires and shows nothing.

``TriggerType`` is the reference. The first half goes through each type
doing the real thing (validate a smallest valid rule, build its trigger); the
second half reads the surfaces that only name the types.

``test_trigger_surface_parity.py`` is the companion for the *keys* of a
trigger config; this file is about the *types*.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import pytest
from homeassistant.core import HomeAssistant

from custom_components.maintenance_supporter.const import TriggerType
from custom_components.maintenance_supporter.entity.triggers import create_trigger
from custom_components.maintenance_supporter.entity.triggers.base_trigger import BaseTrigger
from custom_components.maintenance_supporter.helpers import trigger_fallback
from custom_components.maintenance_supporter.websocket.tasks_validation import (
    _TRIGGER_REQUIRED_FIELDS,
    _VALID_TRIGGER_TYPES,
    _validate_trigger_config,
)

PACKAGE = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"
FRONTEND = PACKAGE / "frontend-src"

ALL = {t.value for t in TriggerType}
# A compound rule is made of the others and is handled on its own everywhere.
SIMPLE = ALL - {TriggerType.COMPOUND.value}

# The smallest rule of each type that the validation takes. A new type gets
# its line here first; the tests below then say where else it is missing.
SMALLEST: dict[str, dict[str, Any]] = {
    "threshold": {"type": "threshold", "entity_id": "sensor.level", "trigger_above": 30},
    "counter": {"type": "counter", "entity_id": "sensor.level", "trigger_target_value": 100},
    "state_change": {"type": "state_change", "entity_id": "binary_sensor.door", "trigger_target_changes": 3},
    "runtime": {"type": "runtime", "entity_id": "binary_sensor.door", "trigger_runtime_hours": 100},
    "due_date": {"type": "due_date", "entity_id": "sensor.due"},
    "idle": {"type": "idle", "entity_id": "sensor.level", "trigger_idle_days": 7},
    "template": {"type": "template", "value_template": "{{ states('sensor.level') | float(0) > 5 }}"},
    "compound": {
        "type": "compound",
        "compound_logic": "AND",
        "conditions": [
            {"type": "threshold", "entity_id": "sensor.level", "trigger_above": 30},
            {"type": "state_change", "entity_id": "binary_sensor.door", "trigger_target_changes": 3},
        ],
    },
}


def test_there_is_a_smallest_rule_for_every_type() -> None:
    assert set(SMALLEST) == ALL


# ─── doing the real thing ────────────────────────────────────────────────


@pytest.mark.parametrize("trigger_type", sorted(SMALLEST))
async def test_the_validation_takes_every_type(hass: HomeAssistant, trigger_type: str) -> None:
    hass.states.async_set("sensor.level", "10", {"unit_of_measurement": "%"})
    hass.states.async_set("binary_sensor.door", "off")
    hass.states.async_set("sensor.due", "2027-03-01", {"device_class": "date"})
    errors, _warnings = _validate_trigger_config(hass, json.loads(json.dumps(SMALLEST[trigger_type])))
    assert errors == []


def test_the_validation_knows_exactly_the_types() -> None:
    assert _VALID_TRIGGER_TYPES == ALL
    assert set(_TRIGGER_REQUIRED_FIELDS) == ALL


@pytest.mark.parametrize("trigger_type", sorted(SMALLEST))
async def test_every_type_builds_its_trigger(hass: HomeAssistant, trigger_type: str) -> None:
    host = MagicMock()
    host._task_id = "task1"
    host.entity_id = "sensor.task"
    host.coordinator = MagicMock()
    host.coordinator.async_persist_trigger_runtime = AsyncMock()
    trigger = create_trigger(hass, host, json.loads(json.dumps(SMALLEST[trigger_type])))
    assert isinstance(trigger, BaseTrigger)
    assert type(trigger).__name__.lower().startswith(trigger_type.replace("_", "")), type(trigger).__name__
    await trigger.async_teardown()


def test_every_simple_type_can_be_evaluated_without_its_listener() -> None:
    """While a trigger's entity is not there yet (a restart, a late
    integration), the coordinator evaluates the rule from the state machine."""
    missing = [t for t in sorted(SIMPLE) if not callable(getattr(trigger_fallback, f"evaluate_{t}", None))]
    assert missing == []


# ─── surfaces that name the types ────────────────────────────────────────


def _names(text: str, trigger_type: TriggerType) -> bool:
    return f"TriggerType.{trigger_type.name}" in text or re.search(rf"""["']{trigger_type.value}["']""", text) is not None


def _missing_in(path: Path, expected: set[str]) -> list[str]:
    text = path.read_text(encoding="utf-8")
    return sorted(t.value for t in TriggerType if t.value in expected and not _names(text, t))


# surface → (file, the types it must name, why some are left out)
BACKEND_SURFACES: dict[str, tuple[str, set[str]]] = {
    "the trigger factory and its restored state": ("entity/triggers/__init__.py", ALL),
    "the sensor's attributes": ("sensor.py", ALL),
    "the coordinator's evaluation without a listener": ("coordinator_refresh.py", ALL),
    "the validation of a rule": ("websocket/tasks_validation.py", ALL),
    "the setup flow": ("config_flow_trigger.py", ALL),
    "the flow's texts": ("strings.json", ALL),
    # A threshold is what is left when no other type matched.
    "the service's reading of a target": ("services.py", ALL - {"threshold"}),
}

FRONTEND_SURFACES: dict[str, tuple[str, set[str]]] = {
    "the panel's type": ("types.ts", ALL),
    "the rule list of the editor": ("helpers/task-rules.ts", ALL),
    # A compound rule has no fields of its own; its conditions have.
    "the fields of a rule": ("helpers/trigger-fields.ts", SIMPLE),
}


@pytest.mark.parametrize("surface", sorted(BACKEND_SURFACES))
def test_a_backend_surface_names_every_type(surface: str) -> None:
    file, expected = BACKEND_SURFACES[surface]
    assert _missing_in(PACKAGE / file, expected) == [], surface


@pytest.mark.parametrize("surface", sorted(FRONTEND_SURFACES))
def test_a_frontend_surface_names_every_type(surface: str) -> None:
    file, expected = FRONTEND_SURFACES[surface]
    assert _missing_in(FRONTEND / file, expected) == [], surface


def _frontend_sources() -> str:
    return "\n".join(
        path.read_text(encoding="utf-8")
        for path in sorted(FRONTEND.rglob("*.ts"))
        if "node_modules" not in path.parts and "__tests__" not in path.parts
    )


def _list_literal(name: str) -> set[str]:
    """The string members of ``const NAME ... = [ ... ]``, wherever in the
    panel's sources it is defined."""
    found = re.findall(rf"\b{name}\b[^=\n]*=\s*\[([^\]]*)\]", _frontend_sources())
    assert found, f"{name} is not defined in the panel's sources"
    return {member for body in found for member in re.findall(r"""["']([a-z_]+)["']""", body)}


def test_the_editor_offers_every_type() -> None:
    assert _list_literal("TRIGGER_TYPE_KEYS") >= SIMPLE
    assert _list_literal("ADD_TRIGGER_TYPES") == ALL


def test_the_panel_type_is_exactly_the_types() -> None:
    declared = re.search(r"export type TriggerType\s*=\s*([^;]+);", (FRONTEND / "types.ts").read_text(encoding="utf-8"))
    assert declared is not None
    assert set(re.findall(r'"([a-z_]+)"', declared.group(1))) == ALL
