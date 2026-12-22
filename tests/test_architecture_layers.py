"""The layers of the integration, read from its imports.

Three layers, innermost first (``docs/design/architecture.md``):

1. **Core**: rules and arithmetic that need no running Home Assistant
   (schedules, parts, rotation, search, status, dates). A core module imports
   nothing from ``homeassistant`` at runtime, apart from the clock and time
   zone helpers in ``homeassistant.util.dt`` for the few modules named in
   ``CLOCK_BOUND``, and it imports only other core modules. That is what makes
   it testable without fixtures and worth mutation testing.
2. **Domain**: everything else below the surfaces (``helpers/``, ``domain/``,
   ``models/``, ``entity/``, the coordinator, the stores). It may use Home
   Assistant, and it never imports a surface.
3. **Surfaces**: WebSocket commands, services, voice intents, HTTP views, the
   entity platforms, the config flows. They parse, check permissions and call
   down. They do not import each other.

The imports are read with ``ast``; nothing is imported or run. Imports under
``if TYPE_CHECKING:`` are annotations, not dependencies, and do not count.

Run this file directly (``python tests/test_architecture_layers.py``) to see
what the rules find without pytest.
"""

from __future__ import annotations

import ast
from collections.abc import Iterator
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter"
PACKAGE_NAME = "custom_components.maintenance_supporter"

# ─── the lists ───────────────────────────────────────────────────────────

# Core modules that may use ``homeassistant.util.dt``: the clock and the time
# zone come from Home Assistant, and these are the modules that turn them
# into dates the rest of the core computes with.
CLOCK_BOUND = {
    "helpers.dates",
    "helpers.interval_analyzer",
    "helpers.prediction_cache",
    "helpers.status",
    "helpers.trigger_fallback",
}

# ``const`` takes two state names and the platform enum from Home Assistant.
HA_IMPORTS_ALLOWED = {
    **{module: {"homeassistant.util", "homeassistant.util.dt"} for module in CLOCK_BOUND},
    "const": {"homeassistant.const"},
}

CORE = {
    "const",
    "entity.id_change",
    "helpers",
    "helpers.climate",
    "helpers.completes_itself",
    "helpers.completion_photos",
    "helpers.coordinator_data",
    "helpers.dates",
    "helpers.file_kind",
    "helpers.history",
    "helpers.i18n",
    "helpers.intent_match",
    "helpers.interval_analyzer",
    "helpers.least_squares",
    "helpers.member_display",
    "helpers.notification_ids",
    "helpers.notify_icons",
    "helpers.numbers",
    "helpers.parts",
    "helpers.pause",
    "helpers.plain_notes",
    "helpers.prediction_cache",
    "helpers.print_pages",
    "helpers.qrcodegen",
    "helpers.reading_slots",
    "helpers.region",
    "helpers.result_check",
    "helpers.rotation_turns",
    "helpers.rounding",
    "helpers.schedule",
    "helpers.search_match",
    "helpers.settings_registry",
    "helpers.state_match",
    "helpers.status",
    "helpers.template_fingerprint",
    "helpers.trigger_fallback",
    "helpers.url_safety",
    "helpers.workday",
    "models.maintenance_object",
    "models.maintenance_type",
    "models.shapes",
    "models.task_result",
    "templates_history",
    "templates_i18n",
}

# Core functions that are handed the ``hass`` object all the same: each reads
# one setting from it and is the seam where its module meets Home Assistant.
HASS_SEAMS = {
    ("helpers.i18n", "normalize_language"),
    ("helpers.i18n", "request_language"),
    ("helpers.interval_analyzer", "hemisphere"),
    ("helpers.print_pages", "print_pages"),
    ("helpers.workday", "async_setup_business_days"),
}

# Reading the clock: in the core only the clock-bound modules do.
CLOCK_CALLS = {"dt_util.now", "dt_util.utcnow", "datetime.now", "datetime.utcnow", "date.today", "time.time", "time.monotonic"}

# The surfaces, by the first part of the module name.
SURFACES = {
    "websocket",
    "services",
    "intent",
    "intent_household",
    "views",
    "panel",
    "sensor",
    "binary_sensor",
    "button",
    "calendar",
    "todo",
    "repairs",
    "diagnostics",
    "logbook",
    "trigger",
    "condition",
}
SURFACE_PREFIXES = ("config_flow",)

# What may not import a surface: everything below them.
BELOW_SURFACES = ("helpers", "models", "domain", "entity")
BELOW_SURFACES_MODULES = {
    "const",
    "coordinator",
    "coordinator_base",
    "coordinator_follow_up",
    "coordinator_lifecycle",
    "coordinator_refresh",
    "coordinator_triggers",
    "storage",
    "parts_runtime",
    "shopping_sync",
    "daily_jobs",
    "listeners",
    "export",
    "templates",
}

# Surfaces that may not reach into another kind of surface. The setup module
# (``__init__``) wires them all and is no surface itself.
SURFACE_FAMILIES = {
    "websocket": {"websocket"},
    "services": {"services"},
    "voice": {"intent", "intent_household"},
    "http": {"views"},
}


# ─── reading the imports ─────────────────────────────────────────────────


def _module_name(path: Path) -> str:
    parts = list(path.relative_to(PACKAGE).with_suffix("").parts)
    if parts[-1] == "__init__":
        parts = parts[:-1]
    return ".".join(parts) or "__init__"


def _sources() -> dict[str, Path]:
    return {
        _module_name(path): path
        for path in sorted(PACKAGE.rglob("*.py"))
        if "frontend" not in path.parts and "frontend-src" not in path.parts
    }


MODULES = _sources()


def _resolve(target: str) -> str:
    """The module a dotted first-party name lives in (``helpers.schedule.Schedule``
    is ``helpers.schedule``)."""
    parts = target.split(".")
    while parts:
        candidate = ".".join(parts)
        if candidate in MODULES:
            return candidate
        parts = parts[:-1]
    return target


def _imports(module: str) -> Iterator[tuple[str, str, int]]:
    """``(kind, target, line)`` per import of a module. ``kind`` is ``top``,
    ``lazy`` (inside a function) or ``typing`` (under ``TYPE_CHECKING``);
    ``target`` is ``ha:<module>`` or a first-party module name."""
    path = MODULES[module]
    here = [] if module == "__init__" else module.split(".")
    if path.name != "__init__.py":
        here = here[:-1]

    def of_statement(node: ast.AST, kind: str) -> Iterator[tuple[str, str, int]]:
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name.split(".")[0] == "homeassistant":
                    yield kind, "ha:" + alias.name, node.lineno
        elif isinstance(node, ast.ImportFrom):
            if node.level == 0:
                name = node.module or ""
                if name.split(".")[0] == "homeassistant":
                    yield kind, "ha:" + name, node.lineno
                elif name.startswith(PACKAGE_NAME):
                    tail = name[len(PACKAGE_NAME):].lstrip(".")
                    for alias in node.names:
                        yield kind, _resolve(f"{tail}.{alias.name}" if tail else alias.name), node.lineno
            else:
                base = here[: len(here) - (node.level - 1)] if node.level > 1 else here
                for alias in node.names:
                    yield kind, _resolve(".".join([*base, *( [node.module] if node.module else []), alias.name])), node.lineno
        else:
            yield from of_children(node, kind)

    def of_children(node: ast.AST, kind: str) -> Iterator[tuple[str, str, int]]:
        for child in ast.iter_child_nodes(node):
            if isinstance(child, ast.If) and "TYPE_CHECKING" in ast.unparse(child.test):
                for statement in child.body:
                    yield from of_statement(statement, "typing")
                for statement in child.orelse:
                    yield from of_statement(statement, kind)
            elif isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                yield from of_statement(child, kind if kind == "typing" else "lazy")
            else:
                yield from of_statement(child, kind)

    yield from of_children(ast.parse(path.read_text(encoding="utf-8")), "top")


def _runtime_imports(module: str) -> list[tuple[str, int]]:
    return [(target, line) for kind, target, line in _imports(module) if kind != "typing"]


def _is_surface(module: str) -> bool:
    top = module.split(".")[0]
    return top in SURFACES or top.startswith(SURFACE_PREFIXES)


def _is_below_surfaces(module: str) -> bool:
    return module.split(".")[0] in BELOW_SURFACES or module in BELOW_SURFACES_MODULES


# ─── what the rules find ─────────────────────────────────────────────────


def core_ha_imports() -> list[str]:
    found = []
    for module in sorted(CORE):
        allowed = HA_IMPORTS_ALLOWED.get(module, set())
        for target, line in _runtime_imports(module):
            if target.startswith("ha:") and target[3:] not in allowed:
                found.append(f"{module}:{line} imports {target[3:]}")
    return found


def core_leaving_the_core() -> list[str]:
    found = []
    for module in sorted(CORE):
        for target, line in _runtime_imports(module):
            if not target.startswith("ha:") and target in MODULES and target not in CORE:
                found.append(f"{module}:{line} imports {target}")
    return found


def closed_core() -> set[str]:
    """The largest set of modules that keeps both core rules: what ``CORE``
    has to be."""
    def ha_ok(module: str) -> bool:
        allowed = HA_IMPORTS_ALLOWED.get(module, set())
        return all(target[3:] in allowed for target, _line in _runtime_imports(module) if target.startswith("ha:"))

    core = {module for module in MODULES if ha_ok(module)}
    while True:
        leaving = {
            module
            for module in core
            if any(not target.startswith("ha:") and target in MODULES and target not in core for target, _line in _runtime_imports(module))
        }
        if not leaving:
            return core
        core -= leaving


def core_clock_reads() -> list[str]:
    found = []
    for module in sorted(CORE - CLOCK_BOUND):
        for node in ast.walk(ast.parse(MODULES[module].read_text(encoding="utf-8"))):
            if isinstance(node, ast.Call) and ast.unparse(node.func) in CLOCK_CALLS:
                found.append(f"{module}:{node.lineno} calls {ast.unparse(node.func)}()")
    return found


def core_hass_parameters() -> set[tuple[str, str]]:
    found = set()
    for module in CORE:
        for node in ast.walk(ast.parse(MODULES[module].read_text(encoding="utf-8"))):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                names = [a.arg for a in [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs]]
                if "hass" in names:
                    found.add((module, node.name))
    return found


def surfaces_imported_from_below() -> list[str]:
    found = []
    for module in sorted(MODULES):
        if not _is_below_surfaces(module):
            continue
        for target, line in _runtime_imports(module):
            if not target.startswith("ha:") and _is_surface(target):
                found.append(f"{module}:{line} imports {target}")
    return found


def surfaces_importing_each_other() -> list[str]:
    found = []
    for family, tops in SURFACE_FAMILIES.items():
        for module in sorted(MODULES):
            if module.split(".")[0] not in tops:
                continue
            for target, line in _runtime_imports(module):
                top = target.split(".")[0]
                other = next((name for name, members in SURFACE_FAMILIES.items() if top in members), None)
                if other is not None and other != family:
                    found.append(f"{module}:{line} ({family}) imports {target} ({other})")
    return found


# ─── the tests ───────────────────────────────────────────────────────────


def test_the_core_imports_nothing_from_home_assistant_but_the_clock() -> None:
    assert core_ha_imports() == []


def test_the_core_imports_only_the_core() -> None:
    assert core_leaving_the_core() == []


def test_the_core_list_is_what_the_imports_say() -> None:
    """Both ways: a module that left the core is taken off the list on
    purpose (and its tests and mutation gate with it), and one that could be
    core is put on it, so it stays that way."""
    actual = closed_core()
    assert sorted(CORE - actual) == [], "listed as core, but no longer is"
    assert sorted(actual - CORE) == [], "keeps the core rules, add it to CORE"


def test_only_the_clock_bound_core_reads_the_clock() -> None:
    assert core_clock_reads() == []


def test_the_core_is_handed_hass_only_at_its_named_seams() -> None:
    assert core_hass_parameters() == HASS_SEAMS


def test_nothing_below_the_surfaces_imports_a_surface() -> None:
    assert surfaces_imported_from_below() == []


def test_the_surfaces_do_not_import_each_other() -> None:
    assert surfaces_importing_each_other() == []


def test_the_named_modules_exist() -> None:
    """A renamed module must be renamed here too, or its rule checks nothing."""
    assert sorted(CORE - set(MODULES)) == []
    assert sorted(CLOCK_BOUND - CORE) == []
    assert {module for module, _name in HASS_SEAMS} <= CORE


if __name__ == "__main__":
    for title, result in (
        ("core imports from homeassistant", core_ha_imports()),
        ("core imports outside the core", core_leaving_the_core()),
        ("listed but not core", sorted(CORE - closed_core())),
        ("core but not listed", sorted(closed_core() - CORE)),
        ("clock reads in the core", core_clock_reads()),
        ("hass parameters in the core (beyond the seams)", sorted(core_hass_parameters() ^ HASS_SEAMS)),
        ("surfaces imported from below", surfaces_imported_from_below()),
        ("surfaces importing each other", surfaces_importing_each_other()),
    ):
        print(f"{title}: {len(result)}")
        for line in result:
            print("   ", line)
