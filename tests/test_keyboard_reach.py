"""What a click does in the panel, the cards and the dialogs, a key does too.

Rows, tiles, breadcrumbs, filter chips and the calendar's entries were
``div``/``span`` with a click handler only: the search was the one keyboard way
to a task (bug audit 2026-12-22, P17). This reads the templates and names every
element with ``@click`` that is neither a control by itself nor one by its
attributes (``tabindex`` and ``@keydown``), unless it is listed here with the
reason why no key is missing.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from pathlib import Path

import pytest

_FRONTEND = Path(__file__).resolve().parents[1] / "custom_components" / "maintenance_supporter" / "frontend-src"

#: Controls by themselves. An ``a`` is one only with an address.
_NATIVE = {"button", "input", "select", "textarea", "summary", "ha-button", "ha-icon-button"}

#: file, a class (or attribute) of the element: why it needs no key.
_ROW = "the row's name (or a button in it) is the control; its click reaches the row"
_BESIDE = "a button beside it does the same"
_SHIELD = "only keeps a click from reaching what lies behind it"
_BACKDROP = "a click beside the dialog; Escape and its buttons close it"
_REASONS: dict[tuple[str, str], str] = {
    ("components/adopt-problem-sensors-dialog.ts", 'class="row-main"'): "the row's checkbox is the control",
    ("components/adopt-problem-sensors-dialog.ts", 'class="row-object"'): _SHIELD,
    ("components/area-view.ts", 'class="objects-table-row"'): _ROW,
    ("components/area-view.ts", 'class="objects-table-row area-history-row"'): _ROW,
    ("components/documents-section.ts", 'class="lightbox top-layer"'): _BACKDROP,
    ("components/documents-section.ts", 'class="lightbox-img"'): _SHIELD,
    ("components/documents-section.ts", 'class="doc-thumb"'): _BESIDE,
    ("components/documents-section.ts", 'class="doc-icon'): _BESIDE,
    ("ds-host-stubs.ts", 'class="scrim"'): "the design system's stand-in for HA's dialog",
    ("helpers/menu.ts", 'role="menu"'): _SHIELD,
    ("helpers/menu.ts", 'role="menuitem"'): "its menu has the key handler",
    ("helpers/modal-shell.ts", 'class="backdrop"'): _BACKDROP,
    ("maintenance-card.ts", 'class="task-item clickable"'): _ROW,
    ("panel/command-palette-controller.ts", 'class="palette-backdrop'): _BACKDROP,
    ("panel/command-palette-controller.ts", 'class="palette"'): _SHIELD,
    ("panel/command-palette-controller.ts", 'class="palette-item'): "the arrows and Enter of the search field pick it",
    ("panel/create-menu.ts", 'class="gs-chip"'): _ROW,
    ("panel/object-detail-view.ts", 'class="task-row'): _ROW,
    ("panel/object-detail-view.ts", 'class="obj-section-title"'): _BESIDE,
    ("panel/objects-view.ts", 'class="object-card'): _ROW,
    ("panel/objects-view.ts", 'class="obj-bulk-check'): _SHIELD,
    ("panel/objects-view.ts", 'class="objects-table-row'): _ROW,
    ("panel/objects-view.ts", 'class="oc-bulk"'): _SHIELD,
    ("panel/overview-view.ts", 'class="today-row"'): _ROW,
    ("panel/parts-view.ts", 'class="objects-table-row'): _ROW,
    ("panel/parts-view.ts", 'class="ap-actions"'): _SHIELD,
    ("panel/task-table.ts", 'class="task-row'): _ROW,
    ("panel/task-table.ts", 'class="cell bulk-check"'): _SHIELD,
    ("panel/task-table.ts", 'class="cell object-name"'): "the object is the task page's breadcrumb; a second stop in every row",
    ("panel/task-table.ts", 'class="row-actions as-buttons'): _SHIELD,
    ("panel/template-gallery-controller.ts", 'class="palette-backdrop'): _BACKDROP,
    ("panel/template-gallery-controller.ts", 'class="template-gallery'): _SHIELD,
    ("settings/section-templates.ts", 'class="tpl-group-check"'): _SHIELD,
}


def _end_of_tag(src: str, start: int) -> int:
    """The index of the ``>`` that closes the tag, past ``${…}`` and quotes."""
    depth, quote, i = 0, "", start
    while i < len(src):
        if src.startswith("${", i):
            depth += 1
            i += 2
            continue
        char = src[i]
        if depth:
            depth += {"{": 1, "}": -1}.get(char, 0)
        elif quote:
            quote = "" if char == quote else quote
        elif char in "\"'":
            quote = char
        elif char == ">":
            return i
        i += 1
    return len(src)


def _clicked(src: str) -> Iterator[tuple[int, str, str]]:
    """Line, tag and attributes of every element with a click handler."""
    for match in re.finditer(r"<([a-z][a-z0-9-]*)(?=[\s>])", src):
        text = src[match.start() : _end_of_tag(src, match.end())]
        if "@click=" in text:
            yield src.count("\n", 0, match.start()) + 1, match.group(1), text


def _unreachable(src: str) -> list[tuple[int, str]]:
    found = []
    for line, tag, text in _clicked(src):
        if tag in _NATIVE or (tag == "a" and "href=" in text) or ("tabindex=" in text and "@keydown=" in text):
            continue
        found.append((line, " ".join(text.split())))
    return found


def test_every_click_has_a_key() -> None:
    if not _FRONTEND.exists():
        pytest.skip("frontend-src/ not mounted in this environment (enforced in CI)")
    missing: list[str] = []
    used: set[tuple[str, str]] = set()
    for path in sorted(_FRONTEND.rglob("*.ts")):
        rel = path.relative_to(_FRONTEND).as_posix()
        if rel.startswith(("node_modules/", "__tests__/")):
            continue
        for line, text in _unreachable(path.read_text(encoding="utf-8")):
            keys = {key for key in _REASONS if key[0] == rel and key[1] in text}
            used |= keys
            if not keys:
                missing.append(f"{rel}:{line} {text[:120]}")
    assert not missing, (
        "a click that no key reaches (role=\"button\" tabindex=\"0\" @keydown=${clickOnActivationKey}, helpers/keyboard):\n  "
        + "\n  ".join(missing)
    )
    assert not (stale := set(_REASONS) - used), f"listed, but no longer there: {sorted(stale)}"


def test_the_reader_finds_what_it_looks_for() -> None:
    src = """
      <div class="row ${a > b ? "x" : ""}" @click=${() => go()}><b>x</b></div>
      <a @click=${go}>crumb</a> <a href="#" @click=${go}>link</a> <button @click=${go}>b</button>
      <span role="button" tabindex="0" @keydown=${key} @click=${go}>chip</span> <p>no click</p>
    """
    assert [text.split()[0] for _, text in _unreachable(src)] == ["<div", "<a"]
