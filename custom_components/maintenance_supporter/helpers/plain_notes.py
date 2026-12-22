"""Notes as one line of plain text: what a spoken answer or a line of the
activity log can carry.

Notes are Markdown in the panel (a task's and an object's since 2.67, a part's
and a completion's since D#320). Read out or put into one line the marks are
noise: "asterisk asterisk filter". The frontend's one-line places have the same
function (``helpers/notes-markdown.ts`` ``notesPlainText``); both are held to
``frontend-src/__tests__/fixtures/plain-notes-vectors.json``.
"""

from __future__ import annotations

import re

_LINKS = (
    (re.compile(r"!\[([^\]]*)\]\([^)]*\)"), r"\1"),
    (re.compile(r"\[([^\]]+)\]\([^)]*\)"), r"\1"),
    (re.compile(r"<((?:https?|mailto):[^>\s]+)>"), r"\1"),
)
_FENCE = re.compile(r"\s*(```|~~~)")
_RULE = re.compile(r"\s*([-*_])(\s*\1){2,}\s*$")
_BULLET = re.compile(r"\s*[-*+]\s+")
_NUMBERED = re.compile(r"^\s*\d+[.)]\s+")
_LINE_MARK = re.compile(r"^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?)")
# An address; marks and punctuation at its end are the sentence's.
_ADDRESS = re.compile(r"(?:https?://|mailto:)\S*[^\s*_~`.,;:!?)]")
_ASIDE = re.compile("\ue000(\\d+)\ue001")
_INLINE = (
    (re.compile(r"(\*\*|__)(.+?)\1"), r"\2"),
    (re.compile(r"~~(.+?)~~"), r"\1"),
    (re.compile(r"`([^`]+)`"), r"\1"),
    (re.compile(r"(^|[^\w*])\*(?!\s)([^*]*?\S)\*(?!\w)"), r"\1\2"),
    (re.compile(r"(^|[^\w])_(?!\s)([^_]*?\S)_(?!\w)"), r"\1\2"),
)


def _without_inline_marks(text: str) -> str:
    """The marks inside a line dropped. Addresses stand aside meanwhile: "_"
    and "*" inside one belong to it."""
    addresses: list[str] = []

    def aside(match: re.Match[str]) -> str:
        addresses.append(match[0])
        return f"\ue000{len(addresses) - 1}\ue001"

    def back(match: re.Match[str]) -> str:
        at = int(match[1])
        return addresses[at] if at < len(addresses) else match[0]

    text = _ADDRESS.sub(aside, text)
    for pattern, kept in _INLINE:
        text = pattern.sub(kept, text)
    return _ASIDE.sub(back, text)


def _numbered_points(lines: list[str]) -> set[int]:
    """The lines that are points of a numbered list: at least two in a row
    (blank lines between them aside). A number that stands alone is a date or
    an ordinal ("15. Dezember", "2. Versuch") and stays."""
    points: set[int] = set()
    before: int | None = None
    for at, line in enumerate(lines):
        if not line.strip():
            continue
        numbered = _NUMBERED.match(line) is not None
        if numbered and before is not None:
            points |= {before, at}
        before = at if numbered else None
    return points


def notes_plain_text(notes: str | None) -> str:
    """The words of a note, without its Markdown marks and line breaks."""
    if not notes:
        return ""
    for pattern, kept in _LINKS:
        notes = pattern.sub(kept, notes)
    lines = [line for line in re.split(r"\r?\n", notes) if not (_FENCE.match(line) or _RULE.match(line))]
    points = _numbered_points(lines)
    text = ""
    in_list = False
    for at, line in enumerate(lines):
        item = at in points or _BULLET.match(line) is not None
        words = (_NUMBERED if at in points else _LINE_MARK).sub("", line).strip()
        if text and words:
            # The points of a list ran into each other without their marks.
            text += ", " if item and in_list and not text.endswith((".", ",", ":", ";", "!", "?")) else " "
        text += words
        in_list = item
    return " ".join(_without_inline_marks(text).split())
