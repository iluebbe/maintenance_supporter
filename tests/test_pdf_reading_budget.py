"""What reading a PDF's text may cost (deferred from the bug audit 2026-09-12).

``page.extract_text()`` unpacks a page's drawing instructions and turns every
one of them into objects before it looks for text; the text was cut to
MAX_CHARS afterwards. Measured on pypdf 6.21.4: one megabyte of instructions
takes about eight seconds and 70 MB, and pypdf's own limit (two million
instructions) lets a page of 60 kB on disk hold a gigabyte. Anybody who may
upload a document could take Home Assistant down with it, and the backfill
read the same file again two minutes after every start.

Now a page is measured before it is read (its own instructions, the forms it
draws, its fonts' character maps), a page over MAX_PAGE_CONTENT_BYTES is left
out with its place kept, a document stops at MAX_DOC_CONTENT_BYTES, and a
reading that never came to an end is on record, tried once more and then left
alone.
"""

from __future__ import annotations

import asyncio
import shutil
import time
import zlib
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import DOCUMENT_STORE_KEY, DOCUMENT_TEXT_INDEX_KEY, DOMAIN, GLOBAL_UNIQUE_ID
from custom_components.maintenance_supporter.helpers import document_text as dt
from custom_components.maintenance_supporter.helpers.document_text import (
    MAX_INTERRUPTED_TRIES,
    MAX_PAGE_CONTENT_BYTES,
    PAGE_BREAK,
    STATUS_EMPTY,
    STATUS_ERROR,
    STATUS_TEXT,
    DocumentTextIndex,
    extract_text_sync,
)
from custom_components.maintenance_supporter.helpers.documents import DocumentStore

from .conftest import build_global_entry_data, setup_integration

MB = 1024 * 1024
LINE = b"BT /F1 12 Tf 72 720 Td (Filter E24 replace cartridge) Tj ET\n"


def text_ops(size: int) -> bytes:
    """``size`` bytes of drawing instructions that draw text: whole
    instructions, filled up with blanks."""
    lines = LINE * (size // len(LINE))
    return lines + b" " * (size - len(lines))


def flate(data: bytes) -> bytes:
    return zlib.compress(data, 9)


def stream(data: bytes, *, packed: bool = True, extra: bytes = b"") -> bytes:
    """A stream object's body, Flate-packed or plain."""
    body = flate(data) if packed else data
    head = b"<< /Length %d" % len(body) + (b" /Filter /FlateDecode" if packed else b"") + extra + b" >>"
    return head + b"\nstream\n" + body + b"\nendstream"


def build(objs: dict[int, bytes]) -> bytes:
    """A PDF file of the numbered objects; object 1 is the catalog."""
    out = bytearray(b"%PDF-1.4\n")
    offsets: dict[int, int] = {}
    for number in sorted(objs):
        offsets[number] = len(out)
        out += b"%d 0 obj\n" % number + objs[number] + b"\nendobj\n"
    size = max(objs) + 1
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % size
    for number in range(1, size):
        out += b"%010d 00000 n \n" % offsets[number] if number in offsets else b"0000000000 65535 f \n"
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (size, xref)
    return bytes(out)


FONT = b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"


def pdf_of_pages(contents: list[bytes], *, packed: bool = True) -> bytes:
    """One page per entry of ``contents`` (its drawing instructions)."""
    count = len(contents)
    objs: dict[int, bytes] = {
        1: b"<< /Type /Catalog /Pages 2 0 R >>",
        2: b"<< /Type /Pages /Kids [" + b" ".join(b"%d 0 R" % (10 + 2 * i) for i in range(count)) + b"] /Count %d >>" % count,
        3: FONT,
    }
    for i, data in enumerate(contents):
        objs[10 + 2 * i] = (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>" % (11 + 2 * i)
        )
        objs[11 + 2 * i] = stream(data, packed=packed)
    return build(objs)


@pytest.fixture
def read_pages(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """How many bytes of instructions pypdf was given, per page it read."""
    from pypdf._page import PageObject

    seen: list[int] = []
    real = PageObject.extract_text

    def spy(self: Any, *args: Any, **kwargs: Any) -> str:
        seen.append(dt._page_content_bytes(self, 10**9))
        return real(self, *args, **kwargs)

    monkeypatch.setattr(PageObject, "extract_text", spy)
    return seen


def write(tmp_path: Path, data: bytes) -> Path:
    path = tmp_path / "doc.pdf"
    path.write_bytes(data)
    return path


# ─── a page is measured before it is read ────────────────────────────────────


def test_an_ordinary_document_is_read_as_before(tmp_path: Path, read_pages: list[int]) -> None:
    pages = [text_ops(4000), text_ops(9000), text_ops(300)]
    result = extract_text_sync(write(tmp_path, pdf_of_pages(pages)), "application/pdf")
    assert result["status"] == STATUS_TEXT
    assert result["pages"] == 3 and result["indexed_pages"] == 3
    assert "skipped_pages" not in result
    assert result["text"].count(PAGE_BREAK) == 2
    # Measured to the byte, packed or not.
    assert read_pages == [4000, 9000, 300]
    plain = extract_text_sync(write(tmp_path, pdf_of_pages(pages, packed=False)), "application/pdf")
    assert plain["text"] == result["text"]


def test_a_page_made_to_be_huge_is_left_out_and_never_handed_to_pypdf(tmp_path: Path, read_pages: list[int]) -> None:
    """8 MB of instructions in 30 kB on disk, between two ordinary pages."""
    data = pdf_of_pages([text_ops(2000), text_ops(8 * MB), b"BT /F1 12 Tf 72 720 Td (Zulauf pruefen Sieb reinigen) Tj ET"])
    assert len(data) < 100 * 1024
    began = time.monotonic()
    result = extract_text_sync(write(tmp_path, data), "application/pdf")
    took = time.monotonic() - began
    assert result["status"] == STATUS_TEXT
    assert result["skipped_pages"] == 1
    assert result["pages"] == 3 and result["indexed_pages"] == 3
    # The page after it keeps its number: page 3 is behind two page breaks.
    first, second, third = result["text"].split(PAGE_BREAK)
    assert first.startswith("Filter E24") and second == "" and third == "Zulauf pruefen Sieb reinigen"
    # pypdf saw the two small pages only. Read, the large one takes a minute.
    assert len(read_pages) == 2 and max(read_pages) == 2000
    assert took < 20


def test_a_page_just_within_the_budget_is_read_and_one_byte_more_is_not(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, read_pages: list[int]) -> None:
    monkeypatch.setattr(dt, "MAX_PAGE_CONTENT_BYTES", 5000)
    within = extract_text_sync(write(tmp_path, pdf_of_pages([text_ops(5000)])), "application/pdf")
    assert "skipped_pages" not in within and within["status"] == STATUS_TEXT
    over = extract_text_sync(write(tmp_path, pdf_of_pages([text_ops(5001)])), "application/pdf")
    assert over["skipped_pages"] == 1 and over["status"] == STATUS_EMPTY
    assert read_pages == [5000]


def test_the_measure_unpacks_no_further_than_it_counts() -> None:
    """A page far too large costs no more to measure than one just too large."""

    class Stream(dict[str, Any]):
        def __init__(self, raw: bytes) -> None:
            super().__init__({"/Filter": "/FlateDecode"})
            self._data = raw

        def get_data(self) -> bytes:
            raise AssertionError("unpacked in full")

    bomb = Stream(flate(b" " * (60 * MB)))
    assert dt._stream_bytes(bomb, 1000) == 1001
    # No room left is not "all of it" (zlib reads a limit of 0 that way).
    assert dt._stream_bytes(bomb, 0) == 1
    assert dt._stream_bytes(bomb, -5) == 1
    assert dt._stream_bytes(Stream(flate(b"x" * 700)), 1000) == 700


def test_a_stream_packed_another_way_is_unpacked_by_pypdf(tmp_path: Path, read_pages: list[int]) -> None:
    """ASCIIHex over Flate: rare, and measured through pypdf's own unpacking."""
    data = text_ops(3000)
    body = flate(data).hex().encode() + b">"
    objs = {
        1: b"<< /Type /Catalog /Pages 2 0 R >>",
        2: b"<< /Type /Pages /Kids [10 0 R] /Count 1 >>",
        3: FONT,
        10: b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 11 0 R >>",
        11: b"<< /Length %d /Filter [/ASCIIHexDecode /FlateDecode] >>\nstream\n" % len(body) + body + b"\nendstream",
    }
    result = extract_text_sync(write(tmp_path, build(objs)), "application/pdf")
    assert result["status"] == STATUS_TEXT and read_pages == [3000]


def _page_drawing_a_form(form: bytes, *, form_resources: bytes = b" /Resources << /Font << /F1 3 0 R >> >>") -> dict[int, bytes]:
    return {
        1: b"<< /Type /Catalog /Pages 2 0 R >>",
        2: b"<< /Type /Pages /Kids [10 0 R] /Count 1 >>",
        3: FONT,
        10: b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> /XObject << /Fm0 12 0 R >> >> /Contents 11 0 R >>",
        11: stream(b"q /Fm0 Do Q"),
        12: stream(form, extra=b" /Type /XObject /Subtype /Form /BBox [0 0 612 792]" + form_resources),
    }


def test_a_form_the_page_draws_counts(tmp_path: Path, read_pages: list[int]) -> None:
    """Eleven bytes of page that draw a form of 6 MB: the form is what pypdf
    takes apart."""
    small = extract_text_sync(write(tmp_path, build(_page_drawing_a_form(text_ops(2000)))), "application/pdf")
    assert small["status"] == STATUS_TEXT and "Filter E24" in small["text"]
    assert read_pages == [11 + 2000]
    huge = extract_text_sync(write(tmp_path, build(_page_drawing_a_form(text_ops(6 * MB)))), "application/pdf")
    assert huge["skipped_pages"] == 1 and len(read_pages) == 1


def test_a_form_inside_a_form_counts_and_a_form_that_draws_itself_ends(tmp_path: Path, read_pages: list[int]) -> None:
    objs = _page_drawing_a_form(b"q /Fm1 Do Q", form_resources=b" /Resources << /XObject << /Fm1 13 0 R >> >>")
    objs[13] = stream(text_ops(6 * MB), extra=b" /Type /XObject /Subtype /Form /BBox [0 0 612 792]")
    nested = extract_text_sync(write(tmp_path, build(objs)), "application/pdf")
    assert nested["skipped_pages"] == 1 and read_pages == []

    circle = _page_drawing_a_form(b"q /Fm0 Do Q", form_resources=b" /Resources << /XObject << /Fm0 12 0 R >> >>")
    began = time.monotonic()
    result = extract_text_sync(write(tmp_path, build(circle)), "application/pdf")
    assert time.monotonic() - began < 20
    assert "skipped_pages" not in result


def test_an_image_the_page_draws_does_not_count(tmp_path: Path, read_pages: list[int]) -> None:
    """A scan is one large picture per page: pypdf does not unpack it to
    find text, so it is not measured either."""
    objs = _page_drawing_a_form(b"")
    objs[11] = stream(b"q /Fm0 Do Q " + text_ops(500))
    objs[12] = stream(b"\x00" * (5 * MB), extra=b" /Type /XObject /Subtype /Image /Width 2290 /Height 2290 /ColorSpace /DeviceGray /BitsPerComponent 8")
    result = extract_text_sync(write(tmp_path, build(objs)), "application/pdf")
    assert "skipped_pages" not in result and result["status"] == STATUS_TEXT
    assert read_pages == [12 + 500]


def test_a_fonts_character_map_counts(tmp_path: Path, read_pages: list[int]) -> None:
    objs = {
        1: b"<< /Type /Catalog /Pages 2 0 R >>",
        2: b"<< /Type /Pages /Kids [10 0 R] /Count 1 >>",
        3: b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /ToUnicode 4 0 R >>",
        4: stream(b"% " + b"x" * (5 * MB)),
        10: b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 11 0 R >>",
        11: stream(text_ops(500)),
    }
    result = extract_text_sync(write(tmp_path, build(objs)), "application/pdf")
    assert result["skipped_pages"] == 1 and read_pages == []


def test_a_page_that_cannot_be_measured_is_not_read() -> None:
    class Odd:
        def get(self, _key: str) -> Any:
            raise RuntimeError("damaged")

    assert dt._page_content_bytes(Odd(), 1000) == 1001


def test_a_document_stops_at_its_own_budget(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, read_pages: list[int]) -> None:
    """Many pages that each fit: reading ends like at MAX_PAGES, the pages
    read so far are kept."""
    monkeypatch.setattr(dt, "MAX_DOC_CONTENT_BYTES", 10_000)
    result = extract_text_sync(write(tmp_path, pdf_of_pages([text_ops(4000)] * 6)), "application/pdf")
    assert result["status"] == STATUS_TEXT
    assert result["pages"] == 6 and result["indexed_pages"] == 3
    assert read_pages == [4000, 4000, 4000]
    assert "skipped_pages" not in result


def test_the_budgets_leave_room_for_real_documents() -> None:
    """An exploded drawing in a real manual carries 2.5 MB (one page, 259
    characters of labels); a manual of 150 pages of text some megabytes in
    all."""
    assert MAX_PAGE_CONTENT_BYTES >= 3 * MB
    assert dt.MAX_DOC_CONTENT_BYTES >= 8 * MAX_PAGE_CONTENT_BYTES
    # At 4 MB of the densest instructions pypdf's own limit is reached, at
    # 210 MB of memory: no page is read past that.
    assert MAX_PAGE_CONTENT_BYTES <= 4 * MB


def test_a_page_of_far_more_text_than_is_kept_is_left_early(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """pypdf builds a page's text slower the longer it gets: 2 MB of text
    instructions took 17 seconds, for text that was cut afterwards."""
    monkeypatch.setattr(dt, "MAX_CHARS", 3000)
    pieces = 0
    real = dt._page_text

    def counted(page: Any, room: int) -> str:
        nonlocal pieces
        text = real(page, room)
        pieces = len(text)
        return text

    monkeypatch.setattr(dt, "_page_text", counted)
    began = time.monotonic()
    result = extract_text_sync(write(tmp_path, pdf_of_pages([text_ops(2 * MB)])), "application/pdf")
    assert time.monotonic() - began < 10
    assert result["status"] == STATUS_TEXT and result["chars"] == 3000
    assert result["text"].startswith("Filter E24 replace cartridge")
    # Left soon after twice what is kept, not after the page's million.
    assert 6000 < pieces < 12_000


def test_the_text_of_a_page_read_in_full_is_what_pypdf_gives(tmp_path: Path) -> None:
    """The pieces are only counted: an ordinary page reads as without them."""
    from pypdf import PdfReader

    path = write(tmp_path, pdf_of_pages([b"BT /F1 12 Tf 72 720 Td (Zulauf pruefen) Tj 0 -20 Td (Sieb reinigen) Tj ET"]))
    with path.open("rb") as handle:
        page = PdfReader(handle).pages[0]
        assert dt._page_text(page, 1000) == page.extract_text() != ""


# ─── a reading that never came to an end ─────────────────────────────────────


@pytest.fixture(autouse=True)
def _clean_docs_dir(hass: HomeAssistant, _isolate_document_blobs: None) -> Iterator[None]:
    docs = Path(hass.config.path("maintenance_supporter", "docs"))
    shutil.rmtree(docs, ignore_errors=True)
    yield
    shutil.rmtree(docs, ignore_errors=True)


@pytest.fixture
async def index(hass: HomeAssistant) -> DocumentTextIndex:
    entry = MockConfigEntry(
        version=1, minor_version=1, domain=DOMAIN, title="Maintenance Supporter", data=build_global_entry_data(), source="user", unique_id=GLOBAL_UNIQUE_ID
    )
    entry.add_to_hass(hass)
    await setup_integration(hass, entry)
    found: DocumentTextIndex = hass.data[DOMAIN][DOCUMENT_TEXT_INDEX_KEY]
    return found


async def _blob(hass: HomeAssistant, index: DocumentTextIndex, data: bytes) -> str:
    """A PDF in the store that nothing has read yet."""
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    store.text_index = None
    doc = await store.async_add_file("obj-1", content=data, filename="manual.pdf", mime="application/pdf")
    store.text_index = index
    return str(doc["hash"])


async def test_a_reading_is_on_record_before_it_begins_and_replaced_when_it_ends(
    hass: HomeAssistant, index: DocumentTextIndex, monkeypatch: pytest.MonkeyPatch
) -> None:
    digest = await _blob(hass, index, pdf_of_pages([text_ops(900)]))
    during: list[dict[str, Any]] = []
    saved: list[dict[str, Any]] = []
    real = dt.extract_text_sync
    real_save = index._meta_store.async_save

    async def save(data: dict[str, Any]) -> None:
        saved.append({k: dict(v) for k, v in data["blobs"].items()})
        await real_save(data)

    def spy(path: Path, mime: str) -> dict[str, Any]:
        during.append(dict(index.meta[digest]))
        return real(path, mime)

    monkeypatch.setattr(index._meta_store, "async_save", save)
    monkeypatch.setattr(dt, "extract_text_sync", spy)
    meta = await index.async_extract(digest)

    assert during == [{"status": STATUS_ERROR, "pages": 0, "indexed_pages": 0, "chars": 0, "v": dt.EXTRACT_VERSION, "seen": True, "interrupted": True, "tries": 1}]
    # Written to disk before the file was opened, not only kept in memory.
    assert saved[0][digest]["interrupted"] is True
    assert meta is not None and meta["status"] == STATUS_TEXT
    assert "interrupted" not in index.meta[digest] and "tries" not in index.meta[digest]
    assert "interrupted" not in saved[-1][digest]


async def test_a_reading_the_process_died_under_is_tried_once_more_and_then_left_alone(
    hass: HomeAssistant, index: DocumentTextIndex, monkeypatch: pytest.MonkeyPatch
) -> None:
    digest = await _blob(hass, index, pdf_of_pages([text_ops(900)]))
    calls = 0

    def dies(_path: Path, _mime: str) -> dict[str, Any]:
        nonlocal calls
        calls += 1
        raise MemoryError

    monkeypatch.setattr(dt, "extract_text_sync", dies)
    monkeypatch.setattr(dt, "BACKFILL_PAUSE", 0)
    # What is left after the process was killed in the middle of the first
    # reading: the record written before it.
    await index._begin_reading(digest)
    assert index.meta[digest]["tries"] == 1
    assert index._needs_extraction(digest)
    assert index.summary()["pending"] == 1

    # The start after it: tried again. It ends badly again.
    with pytest.raises(MemoryError):
        await index.async_extract(digest)
    assert calls == 1
    assert index.meta[digest]["interrupted"] is True and index.meta[digest]["tries"] == MAX_INTERRUPTED_TRIES == 2

    # And every start after that leaves it alone.
    assert not index._needs_extraction(digest)
    assert await index.async_backfill() == {"extracted": 0, "stale": 0}
    index.schedule(digest)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert calls == 1
    summary = index.summary()
    assert summary["pending"] == 0 and summary["no_text"] == 1


async def test_a_second_try_that_works_clears_the_record(hass: HomeAssistant, index: DocumentTextIndex) -> None:
    """The first end was a power cut."""
    digest = await _blob(hass, index, pdf_of_pages([text_ops(900)]))
    await index._begin_reading(digest)
    meta = await index.async_extract(digest)
    assert meta is not None and meta["status"] == STATUS_TEXT and "interrupted" not in meta
    assert (await index.async_search("cartridge"))[0]["digest"] == digest


async def test_an_orderly_stop_is_no_try(hass: HomeAssistant, index: DocumentTextIndex, monkeypatch: pytest.MonkeyPatch) -> None:
    """Home Assistant shuts down while a long manual is read: nothing is
    wrong with the file, the next start reads it."""
    digest = await _blob(hass, index, pdf_of_pages([text_ops(900)]))
    started = asyncio.Event()
    loop = asyncio.get_running_loop()
    release: list[bool] = []

    def slow(_path: Path, _mime: str) -> dict[str, Any]:
        loop.call_soon_threadsafe(started.set)
        while not release:
            time.sleep(0.01)
        return {"status": STATUS_EMPTY, "text": "", "pages": 0, "indexed_pages": 0, "chars": 0}

    monkeypatch.setattr(dt, "extract_text_sync", slow)
    task = hass.async_create_task(index.async_extract(digest))
    await started.wait()
    assert index.meta[digest]["interrupted"] is True
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    release.append(True)
    assert digest not in index.meta
    assert index._needs_extraction(digest)
    await hass.async_block_till_done()


async def test_a_blob_deleted_while_it_is_read_leaves_no_record(hass: HomeAssistant, index: DocumentTextIndex, monkeypatch: pytest.MonkeyPatch) -> None:
    digest = await _blob(hass, index, pdf_of_pages([text_ops(900)]))
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    doc_id = next(iter(store.documents))
    real = dt.extract_text_sync
    loop = asyncio.get_running_loop()

    def spy(path: Path, mime: str) -> dict[str, Any]:
        result = real(path, mime)
        asyncio.run_coroutine_threadsafe(store.async_remove(doc_id), loop).result(10)
        return result

    monkeypatch.setattr(dt, "extract_text_sync", spy)
    assert await index.async_extract(digest) is None
    assert digest not in index.meta


# ─── the measure, on streams no file of ours holds ───────────────────────────


class _Stream(dict[str, Any]):
    """What the measure asks of a pypdf stream: its packed bytes, how they
    are packed, and pypdf's own unpacking."""

    def __init__(self, raw: Any, unpacked: bytes = b"", **entries: Any) -> None:
        super().__init__(**entries)
        self._data = raw
        self._unpacked = unpacked
        self.unpacked_by_pypdf = 0

    def get_data(self) -> bytes:
        self.unpacked_by_pypdf += 1
        return self._unpacked


def test_a_stream_without_bytes_counts_nothing() -> None:
    assert dt._stream_bytes(_Stream(None), 100) == 0


def test_a_damaged_flate_stream_is_left_to_pypdf() -> None:
    """pypdf has ways around a damaged stream, and limits of its own: the
    measure asks it instead of calling the page unreadable."""
    damaged = _Stream(b"this is no flate stream", b"x" * 37, **{"/Filter": "/FlateDecode"})
    assert dt._stream_bytes(damaged, 100) == 37
    assert damaged.unpacked_by_pypdf == 1


def test_the_forms_after_the_one_that_fills_the_budget_are_not_measured() -> None:
    first = _Stream(b"a" * 50, **{"/Subtype": "/Form"})
    second = _Stream(b"b" * 50, **{"/Subtype": "/Form"})
    page = {"/Contents": None, "/Resources": {"/XObject": {"/Fm1": first, "/Fm2": second}}}
    assert dt._page_content_bytes(page, 10) == 50, "the second form was measured too"
    assert dt._page_content_bytes(page, 1000) == 100
