"""An upload's form, read piece by piece.

aiohttp's ``request.post()`` reads the whole form before the view sees any of
it: every file is spooled, and a text field is held in memory up to the
request's size limit, which an upload view has to raise to the size of a
file. Any signed-in user could so make Home Assistant hold a hundred megabytes
per request, before the view had asked who is sending (review 2026-12-06,
H10).

:func:`async_read_upload_form` walks the parts itself:

* a text field is small (:data:`MAX_FIELD_BYTES`) or the request is refused,
  while it is being read;
* the one file, in the field ``file``, goes to a temporary file in pieces, up
  to the limit the view names; before its first byte is read the view is asked
  (``before_file``) with what the form has said so far and the file's type,
  and may refuse; it is asked once more (``after_head``) when the file's
  first bytes are there, which say what the file is (helpers/file_kind);
* a form of more than :data:`MAX_FORM_PARTS` parts, a second file or an
  encoded part is refused.

The caller closes the form (:meth:`UploadForm.async_close`).
"""

from __future__ import annotations

import tempfile
from collections.abc import Callable
from dataclasses import dataclass, field
from http import HTTPStatus
from typing import IO

from aiohttp import BodyPartReader, hdrs, web
from homeassistant.core import HomeAssistant

from .file_kind import HEAD_BYTES

#: Parts of one form: the file, the object, a title, a description, a purpose
#: and as many tags as a document may have, with room to spare.
MAX_FORM_PARTS = 64
#: Bytes of one text field. The longest one kept is a description of 2000
#: characters, at most four bytes each.
MAX_FIELD_BYTES = 16 * 1024

_FILE_CHUNK_BYTES = 256 * 1024
_PLAIN_TRANSFER = frozenset({"", "binary", "8bit", "7bit"})


class UploadRefused(Exception):
    """The form is not taken; ``status`` and ``message`` are the answer."""

    def __init__(self, status: HTTPStatus, message: str) -> None:
        """Keep the answer's status and its text."""
        super().__init__(message)
        self.status = status
        self.message = message


@dataclass
class UploadForm:
    """What an upload's form said: its text fields in the order sent, and the
    file, spooled and rewound."""

    fields: list[tuple[str, str]] = field(default_factory=list)
    file: IO[bytes] | None = None
    filename: str | None = None
    content_type: str = "application/octet-stream"
    #: The file's first bytes (at most file_kind.HEAD_BYTES).
    head: bytes = b""

    def get(self, name: str) -> str | None:
        """The first value sent under ``name``."""
        return next((value for key, value in self.fields if key == name), None)

    def getall(self, name: str) -> list[str]:
        """Every value sent under ``name``, in order."""
        return [value for key, value in self.fields if key == name]

    async def async_close(self, hass: HomeAssistant) -> None:
        """Close the spooled file (which removes it)."""
        if self.file is not None and not self.file.closed:
            await hass.async_add_executor_job(self.file.close)


async def _read_text(part: BodyPartReader) -> str | None:
    """A text field's value; None for a field that is no text."""
    raw = bytearray()
    while chunk := await part.read_chunk():
        raw.extend(chunk)
        if len(raw) > MAX_FIELD_BYTES:
            raise UploadRefused(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "A form field is too long")
    # A media type is written in any case (RFC 9110): TEXT/PLAIN is text.
    content_type = part.headers.get(hdrs.CONTENT_TYPE)
    if content_type is not None and not content_type.lower().startswith("text/"):
        return None
    try:
        return raw.decode(part.get_charset(default="utf-8"))
    except (UnicodeDecodeError, LookupError) as err:
        raise UploadRefused(HTTPStatus.BAD_REQUEST, "Malformed form") from err


async def _spool(
    hass: HomeAssistant, part: BodyPartReader, form: UploadForm, max_bytes: int, after_head: Callable[[UploadForm], None] | None
) -> None:
    """Copy the file part into ``form.file``, at most ``max_bytes`` of it.

    ``form.head`` gets the file's first bytes, and ``after_head`` is asked
    as soon as they are there (or the file has ended): a sender who names a
    photo and sends something else is refused after a kilobyte, not after
    the hundred megabytes a file may have.
    """
    target = form.file
    assert target is not None
    size = 0
    head = bytearray()
    asked = False
    while chunk := await part.read_chunk(_FILE_CHUNK_BYTES):
        size += len(chunk)
        if size > max_bytes:
            raise UploadRefused(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "File too large")
        if not asked:
            head.extend(chunk[: HEAD_BYTES - len(head)])
            if len(head) >= HEAD_BYTES:
                asked = True
                form.head = bytes(head)
                if after_head is not None:
                    after_head(form)
        await hass.async_add_executor_job(target.write, chunk)
    if not asked:
        form.head = bytes(head)
        if after_head is not None:
            after_head(form)
    await hass.async_add_executor_job(target.seek, 0)


async def async_read_upload_form(
    hass: HomeAssistant,
    request: web.Request,
    *,
    max_file_bytes: int,
    before_file: Callable[[UploadForm, str], None] | None = None,
    after_head: Callable[[UploadForm], None] | None = None,
) -> UploadForm:
    """Read ``request``'s multipart form. Raises :class:`UploadRefused`.

    ``before_file(form, content_type)`` is called when the file part begins,
    with the fields read so far and the file's type in lower case; it refuses
    by raising :class:`UploadRefused`, and then nothing of the file is read.

    ``after_head(form)`` is called when ``form.head`` holds the file's first
    bytes. It may refuse the same way, and may set ``form.content_type`` to
    what the file is.
    """
    form = UploadForm()
    if request.content_type != "multipart/form-data":
        return form
    try:
        reader = await request.multipart()
        parts = 0
        while (part := await reader.next()) is not None:
            parts += 1
            if parts > MAX_FORM_PARTS:
                raise UploadRefused(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "Too many form fields")
            if not isinstance(part, BodyPartReader) or not part.name:
                raise UploadRefused(HTTPStatus.BAD_REQUEST, "Malformed form")
            # No browser encodes a form's parts, and a compressed one could
            # be far larger than what was counted on the way in.
            if (
                part.headers.get(hdrs.CONTENT_TRANSFER_ENCODING, "").lower() not in _PLAIN_TRANSFER
                or part.headers.get(hdrs.CONTENT_ENCODING, "").lower() not in ("", "identity")
            ):
                raise UploadRefused(HTTPStatus.BAD_REQUEST, "Encoded form parts are not accepted")
            if not part.filename:
                text = await _read_text(part)
                if text is not None:
                    form.fields.append((part.name, text))
                continue
            if part.name != "file" or form.file is not None:
                raise UploadRefused(HTTPStatus.BAD_REQUEST, "One file per upload, in the field 'file'")
            # Lower case, as every reader of a stored type compares it
            # (IMAGE/JPEG is an image, RFC 9110).
            content_type = (part.headers.get(hdrs.CONTENT_TYPE) or "application/octet-stream").lower()
            if before_file is not None:
                before_file(form, content_type)
            form.filename = part.filename
            form.content_type = content_type
            form.file = await hass.async_add_executor_job(tempfile.TemporaryFile)
            await _spool(hass, part, form, max_file_bytes, after_head)
    except ValueError as err:  # aiohttp's word for a form it cannot parse
        await form.async_close(hass)
        raise UploadRefused(HTTPStatus.BAD_REQUEST, "Malformed form") from err
    except BaseException:
        await form.async_close(hass)
        raise
    return form
