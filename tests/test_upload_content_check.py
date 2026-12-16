"""What an upload is, its first bytes say (migration plan, phase 3).

The type of an uploaded file was the one its sender named. It decides how the
file is served (a PDF and five image types open in the browser), whether its
text is read, and it was the whole test of "this is a photo" for somebody who
may send nothing else: any file that called itself ``image/…`` passed.

Now the first bytes are looked at (``helpers/file_kind``): a photo has to be
a picture, and a file is stored as what it is.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import Any

import pytest
from aiohttp import FormData
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.maintenance_supporter.helpers import upload_form
from custom_components.maintenance_supporter.helpers.file_kind import HEAD_BYTES, MARKED_TYPES, RASTER_IMAGES, canonical, is_photo, settled_type, sniff
from custom_components.maintenance_supporter.helpers.upload_form import UploadForm, UploadRefused
from custom_components.maintenance_supporter.views import _INLINE_SAFE_MIMES, SERVE_URL, UPLOAD_URL

from .test_review_2026_12_06_a2 import _washer

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\rIHDR" + b"\x00" * 20
JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + b"\x00" * 20
GIF = b"GIF89a" + b"\x00" * 20
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 20
HEIC = b"\x00\x00\x00\x18ftypheic\x00\x00\x00\x00mif1heic" + b"\x00" * 20
# A phone that names its own brand first and the picture's among the others.
HEIC_OWN_BRAND = b"\x00\x00\x00\x1cftypMiHE\x00\x00\x00\x00mif1MiHEheic" + b"\x00" * 20
AVIF = b"\x00\x00\x00\x1cftypavif\x00\x00\x00\x00avifmif1miaf" + b"\x00" * 20
VIDEO = b"\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2" + b"\x00" * 20
TIFF = b"II*\x00\x08\x00\x00\x00" + b"\x00" * 20
BMP = b"BM" + b"\x00" * 30
PDF = b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj"
HTML = b"<!DOCTYPE html><html><body><script>alert(1)</script></body></html>"
SVG = b'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'


# ─── the marks ───────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("head", "kind"),
    [
        (PNG, "image/png"),
        (JPEG, "image/jpeg"),
        (GIF, "image/gif"),
        (b"GIF87a..", "image/gif"),
        (WEBP, "image/webp"),
        (HEIC, "image/heic"),
        (HEIC_OWN_BRAND, "image/heic"),
        (AVIF, "image/avif"),
        (TIFF, "image/tiff"),
        (b"MM\x00*\x00\x00\x00\x08", "image/tiff"),
        (PDF, "application/pdf"),
        # A PDF's mark may follow other bytes, within the first 1024.
        (b"\xef\xbb\xbf\r\n" + PDF, "application/pdf"),
        (b"x" * (HEAD_BYTES - 5) + b"%PDF-", "application/pdf"),
    ],
)
def test_a_file_is_known_by_its_mark(head: bytes, kind: str) -> None:
    assert sniff(head) == kind
    assert kind in MARKED_TYPES


@pytest.mark.parametrize(
    "head",
    [
        b"",
        HTML,
        SVG,
        VIDEO,
        b"PK\x03\x04 a zip, a docx",
        b"\x89PNG",  # cut short
        b"RIFF\x24\x00\x00\x00WAVEfmt ",  # a sound file is a RIFF too
        b"GIF",
        b"\xff\xd8",
        b"x" * (HEAD_BYTES - 4) + b"%PDF-",  # past the first 1024 bytes
        BMP,  # two letters prove nothing on their own
    ],
)
def test_anything_else_has_no_mark(head: bytes) -> None:
    assert sniff(head) is None


def test_a_bitmap_counts_only_where_it_says_so() -> None:
    assert sniff(BMP, weak=True) == "image/bmp"
    assert sniff(b"BM", weak=True) is None
    assert settled_type("image/bmp", BMP) == "image/bmp"
    assert settled_type("application/octet-stream", BMP) == "application/octet-stream"
    assert settled_type("text/plain", b"BMW M3 service notes, 14 bytes and more") == "text/plain"


@pytest.mark.parametrize(
    ("named", "head", "stored"),
    [
        # What it says and is.
        ("image/png", PNG, "image/png"),
        ("application/pdf", PDF, "application/pdf"),
        ("IMAGE/JPEG; q=1", JPEG, "image/jpeg"),
        # Another name for the same type.
        ("image/jpg", JPEG, "image/jpeg"),
        ("image/heif", HEIC, "image/heic"),
        ("application/x-pdf", PDF, "application/pdf"),
        # A picture under another picture's name is what it is.
        ("image/png", JPEG, "image/jpeg"),
        ("image/jpeg", WEBP, "image/webp"),
        ("image/svg+xml", PNG, "image/png"),
        # Named nothing: what it is.
        ("application/octet-stream", PDF, "application/pdf"),
        ("", JPEG, "image/jpeg"),
        ("binary/octet-stream", PNG, "image/png"),
        # A type without a mark stays what its sender says.
        ("text/plain", b"notes", "text/plain"),
        ("text/html", HTML, "text/html"),
        ("image/svg+xml", SVG, "image/svg+xml"),
        ("application/zip", b"PK\x03\x04", "application/zip"),
        ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", b"PK\x03\x04", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        ("application/octet-stream", b"\x00\x01\x02", "application/octet-stream"),
        ("", b"", "application/octet-stream"),
        # ...also when its bytes happen to carry a mark: it said what it is.
        ("text/plain", b"How a %PDF- header looks", "text/plain"),
        ("application/zip", PNG + b"PK\x03\x04", "application/zip"),
        # Names a type that has a mark, and carries none.
        ("image/png", HTML, None),
        ("image/jpeg", SVG, None),
        ("application/pdf", HTML, None),
        ("image/heic", VIDEO, None),
        ("image/gif", b"", None),
        ("image/webp", b"RIFF\x24\x00\x00\x00WAVEfmt ", None),
    ],
)
def test_what_an_upload_is_stored_as(named: str, head: bytes, stored: str | None) -> None:
    assert settled_type(named, head) == stored


def test_a_photo_is_a_picture_with_a_mark() -> None:
    assert all(is_photo(kind) for kind in RASTER_IMAGES)
    for other in ("application/pdf", "image/svg+xml", "text/html", "application/octet-stream", None):
        assert not is_photo(other)
    assert canonical(" Image/PJPEG ; charset=x") == "image/jpeg"
    # Every type the browser may show in place is one that is checked.
    assert _INLINE_SAFE_MIMES <= MARKED_TYPES


# ─── the form reader hands over the first bytes ──────────────────────────────


class _FilePart:
    """A form's file part, sent in pieces of the given sizes."""

    def __init__(self, pieces: list[bytes]) -> None:
        self._pieces = list(pieces)
        self.reads = 0

    async def read_chunk(self, _size: int = 8192) -> bytes:
        self.reads += 1
        return self._pieces.pop(0) if self._pieces else b""


class _Sink:
    def __init__(self) -> None:
        self.written = 0

    def write(self, data: bytes) -> int:
        self.written += len(data)
        return len(data)

    def seek(self, _at: int) -> int:
        return 0


async def _spooled(hass: HomeAssistant, pieces: list[bytes], after_head: Any) -> tuple[UploadForm, _FilePart, _Sink]:
    form, part, sink = UploadForm(), _FilePart(pieces), _Sink()
    form.file = sink  # type: ignore[assignment]
    try:
        await upload_form._spool(hass, part, form, 10**9, after_head)  # type: ignore[arg-type]
    finally:
        form.file = None
    return form, part, sink


async def test_the_head_is_the_first_kilobyte_whatever_the_pieces(hass: HomeAssistant) -> None:
    asked: list[bytes] = []
    data = bytes(range(256)) * 20  # 5120 bytes
    for size in (1, 7, 1000, 1024, 1025, 5120):
        asked.clear()
        pieces = [data[at : at + size] for at in range(0, len(data), size)]
        form, _part, sink = await _spooled(hass, pieces, lambda f: asked.append(f.head))
        assert form.head == data[:HEAD_BYTES] and asked == [data[:HEAD_BYTES]]
        assert sink.written == len(data)


async def test_a_file_shorter_than_the_head_is_asked_about_at_its_end(hass: HomeAssistant) -> None:
    asked: list[bytes] = []
    form, _part, _sink = await _spooled(hass, [b"abc", b"def"], lambda f: asked.append(f.head))
    assert form.head == b"abcdef" and asked == [b"abcdef"]
    asked.clear()
    form, _part, _sink = await _spooled(hass, [], lambda f: asked.append(f.head))
    assert form.head == b"" and asked == [b""]


async def test_a_refusal_at_the_head_reads_no_further(hass: HomeAssistant) -> None:
    """A hundred megabytes that call themselves a photo: refused after the
    piece that completes the first kilobyte, and that piece is not kept."""

    def refuse(_form: UploadForm) -> None:
        raise UploadRefused(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "no")

    form, part, sink = UploadForm(), _FilePart([b"x" * 600] * 1000), _Sink()
    form.file = sink  # type: ignore[assignment]
    with pytest.raises(UploadRefused):
        await upload_form._spool(hass, part, form, 10**9, refuse)  # type: ignore[arg-type]
    form.file = None
    assert part.reads == 2 and sink.written == 600


# ─── the upload view ─────────────────────────────────────────────────────────


def _form(entry_id: str, content: bytes, content_type: str, *, filename: str = "file.bin", tags: tuple[str, ...] = ("photo",)) -> FormData:
    form = FormData()
    form.add_field("entry_id", entry_id)
    for tag in tags:
        form.add_field("tags", tag)
    form.add_field("file", content, filename=filename, content_type=content_type)
    return form


@pytest.mark.parametrize(
    ("content", "named"),
    [
        (HTML, "image/png"),
        (SVG, "image/svg+xml"),
        (SVG, "image/jpeg"),
        (PDF, "image/jpeg"),
        (VIDEO, "image/heic"),
        (b"", "image/jpeg"),
        (b"PK\x03\x04" + b"\x00" * 3000, "image/webp"),
    ],
)
async def test_what_is_no_picture_is_no_photo(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, content: bytes, named: str
) -> None:
    """Somebody who may only send a completion photo: the file called itself
    an image, and that was all that was asked."""
    obj, store, object_id = await _washer(hass, "kind-no-photo", 0)
    client = await hass_client(hass_read_only_access_token)
    resp = await client.post(UPLOAD_URL, data=_form(obj.entry_id, content, named))
    assert resp.status == 415, await resp.text()
    assert (await resp.json())["message"] == "A photo has to be a picture"
    assert store.for_object(object_id) == [] and store.blobs == {}


@pytest.mark.parametrize(
    ("content", "named", "stored"),
    [
        (JPEG, "image/jpeg", "image/jpeg"),
        (PNG, "image/png", "image/png"),
        (HEIC, "image/heic", "image/heic"),
        (HEIC_OWN_BRAND, "image/heif", "image/heic"),
        (WEBP, "image/webp", "image/webp"),
        (AVIF, "image/avif", "image/avif"),
        # A screenshot saved under the wrong ending.
        (PNG, "image/jpeg", "image/png"),
        (JPEG + b"\x00" * 5000, "image/x-whatever", "image/jpeg"),
    ],
)
async def test_a_picture_is_a_photo_under_the_type_it_is(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, content: bytes, named: str, stored: str
) -> None:
    obj, store, object_id = await _washer(hass, "kind-photo", 0)
    client = await hass_client(hass_read_only_access_token)
    resp = await client.post(UPLOAD_URL, data=_form(obj.entry_id, content, named))
    assert resp.status == 200, await resp.text()
    doc = (await resp.json())
    assert doc["mime"] == stored and doc["completion_photo"] is True
    assert [d["mime"] for d in store.for_object(object_id)] == [stored]
    assert store.blobs[doc["hash"]]["mime"] == stored


async def _served(client: Any, doc_id: str) -> tuple[str, str]:
    resp = await client.get(SERVE_URL.format(doc_id=doc_id))
    assert resp.status == 200
    return resp.headers["Content-Type"], resp.headers["Content-Disposition"].split(";")[0]


async def test_a_writers_file_that_is_not_what_it_says_is_kept_as_a_download(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """A web page saved as ``manual.pdf``: it was stored as a PDF, opened in
    the browser's PDF viewer as a broken page and its "text" was never read.
    Somebody who may write may keep any file, so it is not refused."""
    obj, store, _object_id = await _washer(hass, "kind-writer", 0)
    client = await hass_client()
    resp = await client.post(UPLOAD_URL, data=_form(obj.entry_id, HTML, "application/pdf", filename="manual.pdf", tags=("manual",)))
    assert resp.status == 200, await resp.text()
    doc = await resp.json()
    assert doc["mime"] == "application/octet-stream" and doc["filename"] == "manual.pdf"
    assert await _served(client, doc["id"]) == ("application/octet-stream", "attachment")

    fake_image = await client.post(UPLOAD_URL, data=_form(obj.entry_id, SVG, "image/png", filename="logo.png", tags=("other",)))
    assert (await fake_image.json())["mime"] == "application/octet-stream"


async def test_a_writers_file_gets_the_type_it_is(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """A PDF that a phone's file picker sends without a type was a download
    without a preview, and its text was not read."""
    obj, store, _object_id = await _washer(hass, "kind-writer-2", 0)
    client = await hass_client()
    unnamed = await (await client.post(UPLOAD_URL, data=_form(obj.entry_id, PDF, "application/octet-stream", filename="manual.pdf", tags=("manual",)))).json()
    assert unnamed["mime"] == "application/pdf"
    assert await _served(client, unnamed["id"]) == ("application/pdf", "inline")

    wrong_ending = await (await client.post(UPLOAD_URL, data=_form(obj.entry_id, JPEG, "image/png", filename="scan.png", tags=("other",)))).json()
    assert wrong_ending["mime"] == "image/jpeg"
    assert await _served(client, wrong_ending["id"]) == ("image/jpeg", "inline")

    # A type without a mark stays what the sender says.
    word = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    docx = await (await client.post(UPLOAD_URL, data=_form(obj.entry_id, b"PK\x03\x04docx", word, filename="notes.docx", tags=("other",)))).json()
    assert docx["mime"] == word
    page = await (await client.post(UPLOAD_URL, data=_form(obj.entry_id, HTML, "text/html", filename="page.html", tags=("other",)))).json()
    assert page["mime"] == "text/html"
    assert await _served(client, page["id"]) == ("application/octet-stream", "attachment")


async def test_a_writers_photo_for_a_completion_need_not_be_a_picture_to_be_kept(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """The rule for a photo binds whoever may send nothing else."""
    obj, _store, _object_id = await _washer(hass, "kind-writer-3", 0)
    client = await hass_client()
    resp = await client.post(UPLOAD_URL, data=_form(obj.entry_id, HTML, "image/png"))
    assert resp.status == 200
    assert (await resp.json())["mime"] == "application/octet-stream"
