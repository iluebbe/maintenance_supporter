"""Review 2026-12-06, H10 part 1: an upload's form is read piece by piece.

``request.post()`` read the whole form before the view asked who was sending:
a text field was held in memory up to the size of a file, for any signed-in
user. The views now walk the parts themselves (``helpers/upload_form``): a
text field is small or the request is refused while it is read, and the file
of a sender who may not send one is not read at all.
"""

from __future__ import annotations

import tempfile
from collections.abc import Iterator
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from aiohttp import FormData, MultipartWriter
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.maintenance_supporter.helpers import documents as docmod
from custom_components.maintenance_supporter.helpers import upload_form
from custom_components.maintenance_supporter.helpers.documents import DocumentStore
from custom_components.maintenance_supporter.helpers.upload_form import MAX_FIELD_BYTES, MAX_FORM_PARTS, UploadRefused
from custom_components.maintenance_supporter.views import DOCS_ARCHIVE_URL, UPLOAD_URL

from .test_review_2026_12_06_a2 import _photo_form, _washer

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")

SPOOL = "custom_components.maintenance_supporter.helpers.upload_form._spool"
JPEG = b"\xff\xd8\xff"


@pytest.fixture
def spooled() -> Iterator[list[Any]]:
    """Every temporary file made while the test runs."""
    made: list[Any] = []
    real = tempfile.TemporaryFile

    def _tracked(*args: Any, **kwargs: Any) -> Any:
        handle = real(*args, **kwargs)
        made.append(handle)
        return handle

    with patch.object(upload_form.tempfile, "TemporaryFile", _tracked):
        yield made


def _text(form: MultipartWriter, name: str, value: str, content_type: str | None = None) -> None:
    part = form.append(value, {"Content-Type": content_type} if content_type else None)
    part.set_content_disposition("form-data", name=name)


def _file(
    form: MultipartWriter,
    content: bytes = b"%PDF-1.4 manual",
    *,
    name: str = "file",
    filename: str = "manual.pdf",
    content_type: str = "application/pdf",
    headers: dict[str, str] | None = None,
) -> None:
    part = form.append(content, {"Content-Type": content_type})
    part.set_content_disposition("form-data", name=name, filename=filename)
    # After the append: the writer itself refuses to make an encoded part.
    part.headers.update(headers or {})


def _docs(store: Any, object_id: str) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = store.for_object(object_id)
    return found


# ─── a text field is small, and judged while it is read ────────────────────


class _LongField:
    """A form part that keeps sending: a megabyte, eight kilobytes a time."""

    headers: dict[str, str] = {}

    def __init__(self) -> None:
        self.reads = 0

    async def read_chunk(self, size: int = 8192) -> bytes:
        self.reads += 1
        return b"x" * 8192 if self.reads <= 128 else b""

    def get_charset(self, default: str) -> str:
        return default


async def test_a_long_text_field_is_refused_while_it_is_read() -> None:
    part = _LongField()
    with pytest.raises(UploadRefused) as refused:
        await upload_form._read_text(part)  # type: ignore[arg-type]
    assert refused.value.status == 413
    # Not one piece more than it takes to see that it is too long.
    assert part.reads == MAX_FIELD_BYTES // 8192 + 1


async def test_a_text_field_of_the_longest_kind_is_taken(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """A description may have 2000 characters, each up to four bytes."""
    obj, store, object_id = await _washer(hass, "h10long", 0)
    client = await hass_client()
    long_text = chr(0x1F527) * 2000  # 8000 bytes
    form = FormData()
    form.add_field("entry_id", obj.entry_id)
    form.add_field("description", long_text)
    form.add_field("file", b"%PDF-1.4 manual", filename="manual.pdf", content_type="application/pdf")
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 200, await resp.text()
    assert _docs(store, object_id)[0]["description"] == long_text


@pytest.mark.parametrize("field", ["description", "title", "entry_id", "anything"])
async def test_an_upload_with_a_huge_text_field_is_refused(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any], field: str
) -> None:
    """The field comes first, so the file behind it is never read."""
    obj, store, object_id = await _washer(hass, "h10huge", 0)
    for token in (None, hass_read_only_access_token):
        client = await hass_client(token) if token else await hass_client()
        form = FormData()
        form.add_field(field, "x" * (MAX_FIELD_BYTES + 1))
        form.add_field("entry_id", obj.entry_id)
        form.add_field("tags", "photo")
        form.add_field("file", JPEG, filename="p.jpg", content_type="image/jpeg")
        resp = await client.post(UPLOAD_URL, data=form)
        assert resp.status == 413, await resp.text()
        assert (await resp.json())["message"] == "A form field is too long"
    assert spooled == []
    assert _docs(store, object_id) == []


# ─── the rights are asked before the file is read ──────────────────────────


async def test_a_file_that_is_no_photo_is_not_read_for_a_reader(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any]
) -> None:
    obj, store, object_id = await _washer(hass, "h10pdf", 0)
    client = await hass_client(hass_read_only_access_token)
    form = FormData()
    form.add_field("entry_id", obj.entry_id)
    form.add_field("tags", "photo")
    form.add_field("file", b"%PDF-1.4 manual", filename="manual.pdf", content_type="application/pdf")
    with patch(SPOOL, AsyncMock()) as spool:
        resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 403, await resp.text()
    assert spool.await_count == 0 and spooled == []
    assert _docs(store, object_id) == []


async def test_an_image_under_another_tag_is_not_read_for_a_reader(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any]
) -> None:
    obj, store, object_id = await _washer(hass, "h10tag", 0)
    client = await hass_client(hass_read_only_access_token)
    form = FormData()
    form.add_field("entry_id", obj.entry_id)
    form.add_field("tags", "photo")
    form.add_field("tags", "manual")
    form.add_field("file", JPEG, filename="p.jpg", content_type="image/jpeg")
    with patch(SPOOL, AsyncMock()) as spool:
        resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 403, await resp.text()
    assert spool.await_count == 0 and spooled == []
    assert _docs(store, object_id) == []


async def test_a_readers_file_before_its_tag_is_not_read(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any]
) -> None:
    """With the file first, all of it was spooled before the form said what
    it was (review 2026-12-06, follow-up B7): the tag comes first, as the
    panel sends it."""
    obj, store, object_id = await _washer(hass, "h10first", 0)
    client = await hass_client(hass_read_only_access_token)
    for late in (["photo"], ["manual"], []):
        form = FormData()
        form.add_field("entry_id", obj.entry_id)
        form.add_field("file", JPEG, filename="p.jpg", content_type="image/jpeg")
        for tag in late:
            form.add_field("tags", tag)
        with patch(SPOOL, AsyncMock()) as spool:
            resp = await client.post(UPLOAD_URL, data=form)
        assert resp.status == 403, (late, await resp.text())
        assert spool.await_count == 0
    assert spooled == []
    assert _docs(store, object_id) == []


async def test_a_tag_sent_after_the_file_is_still_judged(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any]
) -> None:
    """What the form says after the file cannot be known before it: the
    whole form is judged once more, and the file read meanwhile is dropped."""
    obj, store, object_id = await _washer(hass, "h10late", 0)
    client = await hass_client(hass_read_only_access_token)
    for late in ("manual", "photo"):
        form = FormData()
        form.add_field("entry_id", obj.entry_id)
        form.add_field("tags", "photo")
        form.add_field("file", JPEG, filename="p.jpg", content_type="image/jpeg")
        form.add_field("tags", late)
        resp = await client.post(UPLOAD_URL, data=form)
        assert resp.status == 403, (late, await resp.text())
    assert len(spooled) == 2 and all(handle.closed for handle in spooled)
    assert _docs(store, object_id) == []


async def test_a_reader_still_sends_a_completion_photo(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str, spooled: list[Any]
) -> None:
    obj, store, object_id = await _washer(hass, "h10photo", 0)
    client = await hass_client(hass_read_only_access_token)
    # In the panel's order, and with the object named last.
    other = FormData()
    other.add_field("tags", "photo")
    other.add_field("purpose", "completion")
    other.add_field("file", JPEG + b"2", filename="q.jpg", content_type="image/jpeg")
    other.add_field("entry_id", obj.entry_id)
    for form in (_photo_form(obj), other):
        resp = await client.post(UPLOAD_URL, data=form)
        assert resp.status == 200, await resp.text()
    assert sorted(d["filename"] for d in _docs(store, object_id)) == ["p.jpg", "q.jpg"]
    assert len(spooled) == 2 and all(handle.closed for handle in spooled)


async def test_a_content_type_is_read_in_any_case(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, hass_read_only_access_token: str
) -> None:
    """IMAGE/JPEG is an image and TEXT/PLAIN is text (RFC 9110); the type is
    stored in lower case, as every reader of it compares it."""
    obj, store, object_id = await _washer(hass, "h10case", 0)
    client = await hass_client(hass_read_only_access_token)
    form = MultipartWriter("form-data")
    _text(form, "entry_id", obj.entry_id, content_type="TEXT/PLAIN; charset=UTF-8")
    _text(form, "tags", "photo", content_type="Text/Plain")
    _file(form, JPEG, filename="p.jpg", content_type="IMAGE/JPEG")
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 200, await resp.text()
    doc = _docs(store, object_id)[0]
    assert (doc["mime"], doc["tags"]) == ("image/jpeg", ["photo"])


async def test_a_writer_sends_the_fields_in_any_order(hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any]) -> None:
    obj, store, object_id = await _washer(hass, "h10order", 0)
    client = await hass_client()
    form = FormData()
    form.add_field("file", b"%PDF-1.4 manual", filename="manual.pdf", content_type="application/pdf")
    form.add_field("title", "  Boiler manual  ")
    form.add_field("tags", "manual")
    form.add_field("tags", "  ")
    form.add_field("entry_id", obj.entry_id)
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 200, await resp.text()
    doc = _docs(store, object_id)[0]
    assert (doc["title"], doc["tags"], doc["mime"], doc["filename"]) == ("Boiler manual", ["manual"], "application/pdf", "manual.pdf")
    assert len(spooled) == 1 and spooled[0].closed


# ─── the file ──────────────────────────────────────────────────────────────


async def test_a_file_past_the_limit_is_refused_while_it_is_read(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    obj, store, object_id = await _washer(hass, "h10size", 0)
    client = await hass_client()
    monkeypatch.setattr(docmod, "MAX_DOC_BYTES", 4)
    form = FormData()
    form.add_field("entry_id", obj.entry_id)
    form.add_field("file", b"12345", filename="a.pdf", content_type="application/pdf")
    with (
        patch("custom_components.maintenance_supporter.views._SPOOL_MARGIN_BYTES", 0),
        patch.object(DocumentStore, "async_add_file", AsyncMock()) as add,
    ):
        resp = await client.post(UPLOAD_URL, data=form)
        assert resp.status == 413, await resp.text()
        assert add.await_count == 0
        # At the limit it goes on to the store.
        ok = FormData()
        ok.add_field("entry_id", obj.entry_id)
        ok.add_field("file", b"1234", filename="a.pdf", content_type="application/pdf")
        add.return_value = {"id": "d1"}
        resp = await client.post(UPLOAD_URL, data=ok)
        assert resp.status == 200, await resp.text()
        assert add.await_count == 1
    assert len(spooled) == 2 and all(handle.closed for handle in spooled)
    assert _docs(store, object_id) == []


async def test_one_file_in_the_field_named_file(hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any]) -> None:
    obj, store, object_id = await _washer(hass, "h10one", 0)
    client = await hass_client()

    two = MultipartWriter("form-data")
    _text(two, "entry_id", obj.entry_id)
    _file(two)
    _file(two, b"%PDF-1.4 another", filename="b.pdf")
    resp = await client.post(UPLOAD_URL, data=two)
    assert resp.status == 400, await resp.text()

    other = MultipartWriter("form-data")
    _text(other, "entry_id", obj.entry_id)
    _file(other, name="attachment")
    resp = await client.post(UPLOAD_URL, data=other)
    assert resp.status == 400, await resp.text()

    assert all(handle.closed for handle in spooled)
    assert _docs(store, object_id) == []


@pytest.mark.parametrize("header", [{"Content-Transfer-Encoding": "base64"}, {"Content-Encoding": "deflate"}])
async def test_an_encoded_part_is_refused(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any], header: dict[str, str]
) -> None:
    obj, store, object_id = await _washer(hass, "h10enc", 0)
    client = await hass_client()
    form = MultipartWriter("form-data")
    _text(form, "entry_id", obj.entry_id)
    _file(form, headers=header)
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 400, await resp.text()
    assert spooled == [] and _docs(store, object_id) == []


async def test_a_form_of_too_many_parts_is_refused(hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any]) -> None:
    obj, store, object_id = await _washer(hass, "h10many", 0)
    client = await hass_client()

    def _form(tags: int) -> FormData:
        form = FormData()
        form.add_field("entry_id", obj.entry_id)
        for n in range(tags):
            form.add_field("tags", f"t{n}")
        form.add_field("file", b"%PDF-1.4 manual", filename="manual.pdf", content_type="application/pdf")
        return form

    resp = await client.post(UPLOAD_URL, data=_form(MAX_FORM_PARTS - 1))  # one part too many
    assert resp.status == 413, await resp.text()
    assert spooled == [] and _docs(store, object_id) == []
    resp = await client.post(UPLOAD_URL, data=_form(MAX_FORM_PARTS - 2))
    assert resp.status == 200, await resp.text()
    assert len(_docs(store, object_id)[0]["tags"]) == docmod.MAX_TAGS


# ─── what is no form, or no text ───────────────────────────────────────────


async def test_what_is_no_form_names_no_file(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    obj, store, object_id = await _washer(hass, "h10json", 0)
    client = await hass_client()
    resp = await client.post(UPLOAD_URL, json={"entry_id": obj.entry_id})
    assert resp.status == 400, await resp.text()
    resp = await client.post(UPLOAD_URL, data=b"no boundary in here", headers={"Content-Type": "multipart/form-data; boundary=x"})
    assert resp.status == 400, await resp.text()
    assert (await resp.json())["message"] == "Malformed form"
    assert _docs(store, object_id) == []


async def test_a_field_that_is_no_text_is_no_value(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """As before: the object's id sent as something else than text names no
    object, and text that is no UTF-8 is refused."""
    obj, store, object_id = await _washer(hass, "h10bin", 0)
    client = await hass_client()

    form = MultipartWriter("form-data")
    _text(form, "entry_id", obj.entry_id, content_type="application/json")
    _file(form)
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 400, await resp.text()
    assert (await resp.json())["message"] == "entry_id and file are required"

    form = MultipartWriter("form-data")
    part = form.append(b"\xff\xfe\xfa", {"Content-Type": "text/plain; charset=utf-8"})
    part.set_content_disposition("form-data", name="entry_id")
    _file(form)
    resp = await client.post(UPLOAD_URL, data=form)
    assert resp.status == 400, await resp.text()
    assert (await resp.json())["message"] == "Malformed form"
    assert _docs(store, object_id) == []


# ─── the archive restore reads its form the same way ───────────────────────


async def test_the_archive_restore_takes_no_huge_text_field_either(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any]
) -> None:
    await _washer(hass, "h10zip", 0)
    client = await hass_client()
    form = FormData()
    form.add_field("note", "x" * (MAX_FIELD_BYTES + 1))
    form.add_field("file", b"PK", filename="docs.zip", content_type="application/zip")
    resp = await client.post(DOCS_ARCHIVE_URL, data=form)
    assert resp.status == 413, await resp.text()
    assert spooled == []


async def test_the_archive_restore_closes_what_it_spooled(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, spooled: list[Any]
) -> None:
    await _washer(hass, "h10zipc", 0)
    client = await hass_client()
    form = FormData()
    form.add_field("file", b"this is no archive", filename="docs.zip", content_type="application/zip")
    resp = await client.post(DOCS_ARCHIVE_URL, data=form)
    assert resp.status == 400, await resp.text()
    assert len(spooled) == 1 and spooled[0].closed

    with patch("custom_components.maintenance_supporter.views.MAX_ARCHIVE_BYTES", 4), patch(
        "custom_components.maintenance_supporter.views._SPOOL_MARGIN_BYTES", 0
    ):
        form = FormData()
        form.add_field("file", b"12345", filename="docs.zip", content_type="application/zip")
        resp = await client.post(DOCS_ARCHIVE_URL, data=form)
    assert resp.status == 413, await resp.text()
    assert len(spooled) == 2 and spooled[1].closed
