"""The browser scripts under ``e2e/`` reach into the panel by name.

Assigning a member that is gone raises nothing in JavaScript: after the panel
was split (2.127), ``shots-demo.mjs`` still set ``panel._objBulkMode`` and
reported a picture of a select mode that was not on it, and three live checks
waited for a toast text nobody wrote any more. So every ``panel._name`` of a
script has to be a member of the panel, and every ``panel._controller.name``
one of that controller's.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parent.parent
_E2E = _ROOT / "e2e"
_SRC = _ROOT / "custom_components" / "maintenance_supporter" / "frontend-src"

# One-off pictures of a rework from before the split, kept for the record.
_RETIRED = {"shots-ux-mobile-after.mjs"}

_USE = re.compile(r"\b(?:panel|__panel)\??\.(_[A-Za-z]\w*)(?:\??\.([A-Za-z]\w*))?")
_CONTROLLER = re.compile(r"readonly (_\w+) = new (\w+)\(this\)")


def _stale_uses(script: str, panel: str, controllers: dict[str, str]) -> set[str]:
    """What ``script`` names on the panel that is not there."""
    stale = set()
    for member, inner in _USE.findall(script):
        if not re.search(rf"\b{member}\b", panel):
            stale.add(member)
        elif inner and member in controllers and not re.search(rf"\b{inner}\b", controllers[member]):
            stale.add(f"{member}.{inner}")
    return stale


def _controllers(panel: str) -> dict[str, str]:
    """The panel's controllers: member name to the source of its module."""
    modules = {path: path.read_text(encoding="utf-8") for path in (_SRC / "panel").glob("*.ts")}
    return {
        member: source
        for member, cls in _CONTROLLER.findall(panel)
        for source in modules.values()
        if f"export class {cls} " in source or f"export class {cls}<" in source
    }


def test_the_check_sees_a_member_that_is_gone() -> None:
    panel = "class P { readonly _bulk = new Bulk(this); _view = 1; }"
    bulk = {"_bulk": "export class Bulk { mode = false; }"}
    assert _stale_uses("panel._view = 2; window.__panel._bulk.mode = true;", panel, bulk) == set()
    assert _stale_uses("panel._bulkMode = true; panel?._bulk.objMode = 1;", panel, bulk) == {"_bulkMode", "_bulk.objMode"}


def test_the_browser_scripts_name_members_the_panel_has() -> None:
    if not _E2E.is_dir():
        pytest.skip("e2e/ not mounted in this environment (enforced in CI)")
    panel = (_SRC / "maintenance-panel.ts").read_text(encoding="utf-8")
    controllers = _controllers(panel)
    assert "_bulk" in controllers, "the panel's controllers are found"
    stale = {
        path.name: sorted(names)
        for path in sorted(_E2E.glob("*.mjs"))
        if not path.name.startswith(".") and path.name not in _RETIRED
        if (names := _stale_uses(path.read_text(encoding="utf-8"), panel, controllers))
    }
    assert not stale, f"gone from the panel: {stale}"
