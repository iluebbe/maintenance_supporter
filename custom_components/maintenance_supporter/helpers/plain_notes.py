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
_LIST_ITEM = re.compile(r"\s*(?:[-*+]|\d+[.)])\s+")
_LINE_MARK = re.compile(r"^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)")
_INLINE = (
    (re.compile(r"(\*\*|__)(.+?)\1"), r"\2"),
    (re.compile(r"~~(.+?)~~"), r"\1"),
    (re.compile(r"`([^`]+)`"), r"\1"),
    (re.compile(r"(^|[^\w*])\*(?!\s)([^*]*?\S)\*(?!\w)"), r"\1\2"),
    (re.compile(r"(^|[^\w])_(?!\s)([^_]*?\S)_(?!\w)"), r"\1\2"),
)


def notes_plain_text(notes: str | None) -> str:
    """The words of a note, without its Markdown marks and line breaks."""
    if not notes:
        return ""
    for pattern, kept in _LINKS:
        notes = pattern.sub(kept, notes)
    text = ""
    in_list = False
    for line in re.split(r"\r?\n", notes):
        if _FENCE.match(line) or _RULE.match(line):
            continue
        item = _LIST_ITEM.match(line) is not None
        words = _LINE_MARK.sub("", line).strip()
        if text and words:
            # The points of a list ran into each other without their marks.
            text += ", " if item and in_list and not text.endswith((".", ",", ":", ";", "!", "?")) else " "
        text += words
        in_list = item
    for pattern, kept in _INLINE:
        text = pattern.sub(kept, text)
    return " ".join(text.split())
