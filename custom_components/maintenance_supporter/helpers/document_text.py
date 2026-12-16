"""Full-text index over uploaded documents (#171, stage 2).

What it does: for every content-addressed blob the :class:`DocumentStore`
holds, the TEXT LAYER of a PDF (born-digital manuals and invoices, scans that
a scanner app or Paperless already OCR'd) or the bytes of a ``text/*`` file
are extracted once into a sidecar
``<config>/maintenance_supporter/docs/text/<sha256>.txt`` and folded into an
in-memory inverted index (word → blob → count). A search then finds the
manual that mentions ``E24`` and hands back the page and a snippet.

What it does NOT do: OCR. There is no recognition engine in a Home
Assistant container; photos and scans without a text layer stay invisible
to the search and are counted as "without text layer" so the user can see
why. Extraction is CPU work (pypdf, pure Python — a 300-page manual takes
tens of seconds on a Pi), so it always runs in the executor, one blob at a
time, never inline with an upload, and existing blobs are backfilled a
couple of minutes after Home Assistant started.

Lifecycle: the store calls :meth:`schedule` when a blob appears (upload or
archive restore) and :meth:`async_forget` when the last reference goes; the
sidecar dies with the blob (``DocumentStore._delete_blob_sync``).
"""

from __future__ import annotations

import asyncio
import bisect
import logging
import os
import zlib
from pathlib import Path
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from ..const import DOMAIN
from .managed_timer import ManagedTimer
from .search_match import query_tokens, snippet, substring_allowed, word_score, words

if TYPE_CHECKING:
    from .documents import DocumentStore

_LOGGER = logging.getLogger(__name__)

TEXT_STORE_KEY = f"{DOMAIN}.document_text"
TEXT_STORE_VERSION = 1
TEXT_SUBDIR = "text"
#: Bump when the extraction changes shape — see _is_current for what is
#: read again.
EXTRACT_VERSION = 2

#: Caps keep a single 800-page manual from eating the executor and the RAM.
MAX_PAGES = 150
MAX_CHARS = 120_000
#: Unpacked bytes of drawing instructions (the page's own, the forms it draws
#: and its fonts' character maps) one page may carry and still be read.
#: pypdf turns every instruction into objects before it looks for text.
#: Measured on pypdf 6.21.4, per megabyte: 20 to 50 MB of memory and half a
#: second for a drawing; its own limit (two million instructions) is reached
#: near 4 MB of the densest instructions, at 210 MB. A page of text carries
#: some ten kilobytes, an exploded drawing in a manual 2.5 MB.
MAX_PAGE_CONTENT_BYTES = 4 * 1024 * 1024
#: The same over a whole document: reading stops there, like at MAX_PAGES.
MAX_DOC_CONTENT_BYTES = 32 * 1024 * 1024
#: How deep a form may draw another form and still be measured.
_MAX_FORM_DEPTH = 8
#: How often a blob is tried whose reading never came to an end (the process
#: died under it: out of memory, power). Once more, then it is left alone:
#: a file that brings Home Assistant down would do so after every start.
MAX_INTERRUPTED_TRIES = 2
#: Page separator inside a sidecar; the page of an offset = separators before it + 1.
PAGE_BREAK = "\f"

STATUS_TEXT = "text"  # extracted, has words
STATUS_EMPTY = "empty"  # a PDF without a text layer (scan / image-only)
STATUS_UNSUPPORTED = "unsupported"  # image or other binary — nothing to extract
STATUS_ERROR = "error"  # pypdf refused it (encrypted, corrupt)


def _is_current(meta: dict[str, Any] | None) -> bool:
    """Whether a blob's record stands as it is. Version 2 changed only what
    counts as a word (every script, review 2026-12-06): of the version 1
    records only "no text layer" can come out differently (a PDF in
    Cyrillic, Chinese or Hindi had no words by the old rule), so only those
    are read again, not the whole library."""
    if meta is None:
        return False
    version = meta.get("v")
    return version == EXTRACT_VERSION or (version == 1 and meta.get("status") != STATUS_EMPTY)

#: The delay after Home Assistant started before the backfill begins.
BACKFILL_DELAY = 120
#: Pause between two backfilled blobs — keeps a Pi responsive.
BACKFILL_PAUSE = 0.5


def text_sidecar_path(hass: HomeAssistant, digest: str) -> Path:
    """Where the extracted text of a blob lives (validated hex digest)."""
    if not digest or not all(c in "0123456789abcdef" for c in digest):
        raise ValueError(f"invalid blob digest: {digest!r}")
    from .documents import DOCS_SUBDIR

    return Path(hass.config.path(DOMAIN, DOCS_SUBDIR, TEXT_SUBDIR)) / f"{digest}.txt"


def _stream_bytes(stream: Any, room: int) -> int:
    """How many bytes a PDF stream unpacks to, counted up to ``room + 1``.

    A stream packed with Flate alone (nearly all of them) is unpacked only
    as far as the count goes, so measuring a page that is far too large
    costs no more than a page that just fits. Anything else is unpacked by
    pypdf, within its own limits.
    """
    raw = getattr(stream, "_data", None)
    if not isinstance(raw, (bytes, bytearray)):
        return 0
    packing = stream.get("/Filter")
    if packing is not None and hasattr(packing, "get_object"):
        packing = packing.get_object()
    names = [str(name) for name in packing] if isinstance(packing, list) else ([str(packing)] if packing is not None else [])
    if not names:
        return len(raw)
    if names in (["/FlateDecode"], ["/Fl"]):
        try:
            # Never 0, which would mean "all of it".
            return len(zlib.decompressobj().decompress(bytes(raw), max(room, 0) + 1))
        except zlib.error:
            pass  # damaged: pypdf has ways around it, and limits of its own
    return len(stream.get_data())


def _page_content_bytes(page: Any, limit: int) -> int:
    """What reading ``page`` makes pypdf unpack and take apart: the page's
    instructions, those of the forms it draws (and the forms those draw) and
    its fonts' character maps. Counted up to just past ``limit``; a page
    that cannot be measured counts as too large."""
    total = 0
    seen: set[int] = set()

    def resolved(value: Any) -> Any:
        return value.get_object() if hasattr(value, "get_object") else value

    def add(stream: Any) -> None:
        nonlocal total
        stream = resolved(stream)
        if stream is None or id(stream) in seen or not hasattr(stream, "get_data"):
            return
        seen.add(id(stream))
        total += _stream_bytes(stream, limit - total)

    def resources(holder: Any, depth: int) -> None:
        found: Any = resolved(holder.get("/Resources")) if hasattr(holder, "get") else None
        if found is None or not hasattr(found, "get"):
            return
        fonts = resolved(found.get("/Font"))
        for font in fonts.values() if hasattr(fonts, "values") else ():
            font = resolved(font)
            if hasattr(font, "get"):
                add(font.get("/ToUnicode"))
                add(font.get("/Encoding"))
        forms = resolved(found.get("/XObject"))
        for form in forms.values() if hasattr(forms, "values") else ():
            form = resolved(form)
            if total > limit:
                return
            if not hasattr(form, "get") or str(form.get("/Subtype")) != "/Form" or id(form) in seen:
                continue
            add(form)
            if depth < _MAX_FORM_DEPTH:
                resources(form, depth + 1)

    try:
        contents = resolved(page.get("/Contents"))
        for stream in contents if isinstance(contents, list) else [contents]:
            add(stream)
            if total > limit:
                return total
        resources(page, 0)
    except Exception as err:  # noqa: BLE001 - a page that cannot be measured is not read
        _LOGGER.debug("A PDF page could not be measured: %s", err)
        return limit + 1
    return total


class _EnoughText(Exception):
    """A page has given more text than is kept."""


def _page_text(page: Any, room: int) -> str:
    """The text of ``page``, as far as ``room`` characters need it.

    pypdf puts a page's text together piece by piece, and slower the longer
    it gets: a page of 2 MB of text instructions took 17 seconds and one of
    8 MB four minutes, for text that was cut to ``room`` afterwards. The
    pieces are counted as they come and the page is left once it has given
    twice what is kept (blanks are folded later, so more is taken than
    kept).
    """
    pieces: list[str] = []
    taken = 0

    def piece(text: str, *_where: Any) -> None:
        nonlocal taken
        pieces.append(text)
        taken += len(text)
        if taken > 2 * room + 2048:
            raise _EnoughText

    try:
        return page.extract_text(visitor_text=piece) or ""
    except _EnoughText:
        return "".join(pieces)


def extract_text_sync(path: Path, mime: str) -> dict[str, Any]:
    """Extract the text layer of a blob (executor-only).

    Returns ``{status, text, pages, indexed_pages, chars}``, and
    ``skipped_pages`` when pages were left unread for their size; ``text``
    uses :data:`PAGE_BREAK` between pages and collapsed whitespace within.
    """
    mime = (mime or "").lower()
    if mime.startswith("text/"):
        try:
            # Only what is kept: the whole file (up to 100 MB) was read
            # to keep its first 480 kB (review 2026-12-06, M19).
            with path.open("rb") as handle:
                raw = handle.read(MAX_CHARS * 4)
        except OSError:
            return {"status": STATUS_ERROR, "text": "", "pages": 0, "indexed_pages": 0, "chars": 0}
        text = " ".join(raw.decode("utf-8", errors="replace").split())[:MAX_CHARS]
        status = STATUS_TEXT if text else STATUS_EMPTY
        return {"status": status, "text": text, "pages": 1, "indexed_pages": 1, "chars": len(text)}
    if mime != "application/pdf":
        return {"status": STATUS_UNSUPPORTED, "text": "", "pages": 0, "indexed_pages": 0, "chars": 0}
    try:
        from pypdf import PdfReader

        pages: list[str] = []
        chars = 0
        content_bytes = 0
        skipped = 0
        # An open file, not the path: pypdf reads a path into memory whole,
        # a file only as far as the pages it extracts (manuals go up to 100 MB).
        with path.open("rb") as handle:
            reader = PdfReader(handle)
            if reader.is_encrypted:
                try:
                    reader.decrypt("")
                except Exception:  # noqa: BLE001 — any decrypt failure = unreadable
                    return {"status": STATUS_ERROR, "text": "", "pages": 0, "indexed_pages": 0, "chars": 0}
            total = len(reader.pages)
            for i, page in enumerate(reader.pages):
                if i >= MAX_PAGES or chars >= MAX_CHARS or content_bytes >= MAX_DOC_CONTENT_BYTES:
                    break
                # Measured before it is read: the text was cut to MAX_CHARS
                # only after pypdf had unpacked and taken apart all of the
                # page, and a page made for it held a gigabyte of memory
                # (deferred from the bug audit 2026-09-12).
                page_bytes = _page_content_bytes(page, MAX_PAGE_CONTENT_BYTES)
                if page_bytes > MAX_PAGE_CONTENT_BYTES:
                    # Left out, its place kept: the pages after it keep
                    # their numbers.
                    skipped += 1
                    pages.append("")
                    continue
                content_bytes += page_bytes
                try:
                    page_text = " ".join(_page_text(page, MAX_CHARS - chars).split())
                except Exception:  # noqa: BLE001 — a broken page must not sink the document
                    page_text = ""
                if chars + len(page_text) > MAX_CHARS:
                    page_text = page_text[: MAX_CHARS - chars]
                pages.append(page_text)
                chars += len(page_text)
        text = PAGE_BREAK.join(pages)
        has_words = sum(1 for w in words(text[:50_000]) if len(w) >= 2) >= 3
        result: dict[str, Any] = {
            "status": STATUS_TEXT if has_words else STATUS_EMPTY,
            "text": text if has_words else "",
            "pages": total,
            "indexed_pages": len(pages),
            "chars": chars if has_words else 0,
        }
        if skipped:
            result["skipped_pages"] = skipped
            _LOGGER.info("Document text: %d page(s) of %s are too large to read and were left out", skipped, path.name[:12])
        return result
    except Exception as err:  # noqa: BLE001 — corrupt PDFs are user data, log and move on
        _LOGGER.debug("Text extraction failed for %s: %s", path.name, err)
        return {"status": STATUS_ERROR, "text": "", "pages": 0, "indexed_pages": 0, "chars": 0}


def scored_words(vocab: list[str], variants: tuple[str, ...]) -> list[tuple[str, int]]:
    """The words of ``vocab`` (sorted) that one token of a query matches,
    each with its score. Plain data in, plain data out: run in a worker,
    the costly part of a search (a pass over the whole vocabulary for the
    substring and typo candidates, and a score for each candidate)."""
    candidates: set[str] = set()
    for tok in variants:
        if not tok:
            continue
        # Prefix range via bisect (covers exact too).
        lo = bisect.bisect_left(vocab, tok)
        hi = bisect.bisect_left(vocab, tok + "￿")
        candidates.update(vocab[lo:hi])
        # The matcher's own rule, so a two-character Chinese query reaches
        # the run it sits in (review 2026-12-06, H1).
        if substring_allowed(tok):
            # Substring + typo candidates: a linear pass over the vocabulary.
            n = len(tok)
            for w in vocab:
                if tok in w or (n >= 5 and abs(len(w) - n) <= 1) or (n >= 5 and len(w) > n and w[0] == tok[0]):
                    candidates.add(w)
    scored = [(w, s) for w in candidates if (s := word_score(variants, w)) > 0]
    # A set has no order: the same query gives the same answer every time.
    scored.sort()
    return scored


class DocumentTextIndex:
    """Sidecars + meta store + the in-memory inverted index."""

    def __init__(self, hass: HomeAssistant, store: DocumentStore) -> None:
        self.hass = hass
        self.store = store
        self._meta_store: Store[dict[str, Any]] = Store(hass, TEXT_STORE_VERSION, TEXT_STORE_KEY)
        self._meta: dict[str, dict[str, Any]] = {}
        # word -> {digest: count}
        self._index: dict[str, dict[str, int]] = {}
        self._vocab: list[str] = []  # sorted keys of _index (prefix scans)
        self._vocab_dirty = False
        self._loaded = False
        self._load_lock = asyncio.Lock()
        self._work_lock = asyncio.Lock()
        self._pending: set[str] = set()
        # The backfill timer AND every extraction task; closed by cancel(),
        # after which a queued schedule_backfill can no longer re-arm it.
        self._timer = ManagedTimer(hass, f"{DOMAIN}_doc_text")

    # ------------------------------------------------------------------
    # Meta store
    # ------------------------------------------------------------------

    async def async_load(self) -> None:
        """Load the extraction meta (cheap; the sidecars are read lazily)."""
        raw = await self._meta_store.async_load()
        blobs = raw.get("blobs") if isinstance(raw, dict) else None
        self._meta = {k: dict(v) for k, v in blobs.items() if isinstance(v, dict)} if isinstance(blobs, dict) else {}

    async def _async_save_meta(self) -> None:
        await self._meta_store.async_save({"blobs": self._meta})

    @property
    def meta(self) -> dict[str, dict[str, Any]]:
        return self._meta

    def _needs_extraction(self, digest: str) -> bool:
        m = self._meta.get(digest)
        if m is None or not _is_current(m):
            return True
        # A reading that never came to an end is tried once more, not for
        # ever (see _begin_reading).
        if m.get("interrupted"):
            return int(m.get("tries") or 1) < MAX_INTERRUPTED_TRIES
        # An error recorded before the file check (``seen``) may have been a
        # missing file, not an unreadable one: tried once more (F4).
        return m.get("status") == STATUS_ERROR and not m.get("seen")

    # ------------------------------------------------------------------
    # Index maintenance
    # ------------------------------------------------------------------

    def _add_to_index(self, digest: str, text: str) -> None:
        counts: dict[str, int] = {}
        for w in words(text):
            # A word of one character says nothing, except where one
            # character is a word: a Han, kana or Hangul one ("泵"), which a
            # query may be, too (the matcher's own rule).
            if len(w) < 2 and not substring_allowed(w):
                continue
            counts[w] = counts.get(w, 0) + 1
        for w, n in counts.items():
            bucket = self._index.get(w)
            if bucket is None:
                self._index[w] = {digest: n}
                self._vocab_dirty = True
            else:
                bucket[digest] = n

    def _drop_from_index(self, digest: str) -> None:
        empty: list[str] = []
        for w, bucket in self._index.items():
            if bucket.pop(digest, None) is not None and not bucket:
                empty.append(w)
        for w in empty:
            del self._index[w]
        if empty:
            self._vocab_dirty = True

    def _vocabulary(self) -> list[str]:
        if self._vocab_dirty:
            self._vocab = sorted(self._index)
            self._vocab_dirty = False
        return self._vocab

    def _read_sidecar_sync(self, digest: str) -> str:
        try:
            return text_sidecar_path(self.hass, digest).read_text(encoding="utf-8")
        except (OSError, ValueError):
            return ""

    def _write_sidecar_sync(self, digest: str, text: str) -> None:
        path = text_sidecar_path(self.hass, digest)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(text, encoding="utf-8")
        os.replace(tmp, path)

    def _is_loaded(self) -> bool:
        return self._loaded

    async def async_ensure_loaded(self) -> None:
        """Read every extracted sidecar into the index — once, on demand."""
        if self._loaded:
            return
        async with self._load_lock:
            # Another caller may have finished while this one waited (read
            # through a call: mypy keeps the check above narrowed across await).
            if self._is_loaded():
                return
            digests = [d for d, m in self._meta.items() if m.get("status") == STATUS_TEXT and d in self.store.blobs]

            def _read_all() -> dict[str, str]:
                return {d: self._read_sidecar_sync(d) for d in digests}

            texts = await self.hass.async_add_executor_job(_read_all)
            for digest, text in texts.items():
                if text:
                    self._add_to_index(digest, text)
                else:
                    # Sidecar vanished (manual cleanup) — re-extract on the next backfill.
                    self._meta.pop(digest, None)
            self._loaded = True

    # ------------------------------------------------------------------
    # Extraction
    # ------------------------------------------------------------------

    async def async_extract(self, digest: str) -> dict[str, Any] | None:
        """Extract + index one blob (idempotent; returns the meta or None)."""
        blob = self.store.blobs.get(digest)
        if blob is None:
            return None
        async with self._work_lock:
            if not self._needs_extraction(digest):
                return self._meta.get(digest)
            path = self.store.blob_path(digest)
            # No file (yet): a backup restore registers the documents before
            # their files arrive, or a file went missing. Recorded, that read
            # as "unreadable" with the current version and the document was
            # never searched again (bug audit 2026-10-16, F4) — nothing is
            # recorded, the restore's own schedule or the next backfill tries.
            if not await self.hass.async_add_executor_job(path.is_file):
                return None
            await self._begin_reading(digest)
            try:
                result = await self.hass.async_add_executor_job(extract_text_sync, path, str(blob.get("mime") or ""))
            except asyncio.CancelledError:
                # Stopped in an orderly way (Home Assistant shuts down, the
                # integration is unloaded): nothing went wrong with the file.
                # Any other end (no memory left) stays on record as a try.
                self._meta.pop(digest, None)
                self._meta_store.async_delay_save(lambda: {"blobs": self._meta}, 1)
                raise
            text = result.pop("text", "")
            # Deleted while it was read (a long PDF): the sidecar and the
            # meta written now belonged to nothing and stayed for good (bug
            # audit 2026-10-16, F12).
            if digest not in self.store.blobs:
                return None
            if result["status"] == STATUS_TEXT:
                await self.hass.async_add_executor_job(self._write_sidecar_sync, digest, text)
                if digest not in self.store.blobs:
                    await self.hass.async_add_executor_job(lambda: text_sidecar_path(self.hass, digest).unlink(missing_ok=True))
                    return None
                if self._loaded:
                    self._drop_from_index(digest)
                    self._add_to_index(digest, text)
            meta = {**result, "v": EXTRACT_VERSION, "seen": True}
            self._meta[digest] = meta
            await self._async_save_meta()
            return meta

    async def _begin_reading(self, digest: str) -> None:
        """Put on record that ``digest`` is being read, before it is.

        The record is replaced when the reading ends. It stays only when the
        process dies under it, and then says how often that happened: a file
        that takes Home Assistant down (memory) was read again two minutes
        after every start, a crash each time. It is tried
        :data:`MAX_INTERRUPTED_TRIES` times (the first end may have been a
        power cut) and then counted as unreadable.
        """
        before = self._meta.get(digest) or {}
        tries = int(before.get("tries") or 0) + 1 if before.get("interrupted") else 1
        self._meta[digest] = {
            "status": STATUS_ERROR,
            "pages": 0,
            "indexed_pages": 0,
            "chars": 0,
            "v": EXTRACT_VERSION,
            "seen": True,
            "interrupted": True,
            "tries": tries,
        }
        await self._async_save_meta()

    @callback
    def schedule(self, digest: str) -> None:
        """Extract a freshly stored blob in the background (upload / restore)."""
        if digest in self._pending or not self._needs_extraction(digest):
            return
        self._pending.add(digest)

        async def _run() -> None:
            try:
                await self.async_extract(digest)
            except Exception:
                _LOGGER.exception("Document text extraction failed for %s", digest[:12])
            finally:
                self._pending.discard(digest)

        if self._timer.track_task(_run(), name=f"{DOMAIN}_doc_text_{digest[:12]}", background=True) is None:
            self._pending.discard(digest)  # closed — nothing will run

    async def async_forget(self, digest: str) -> None:
        """The last reference to a blob went — drop its words and meta."""
        self._pending.discard(digest)
        self._drop_from_index(digest)
        if self._meta.pop(digest, None) is not None:
            await self._async_save_meta()

    async def async_backfill(self) -> dict[str, int]:
        """Extract every blob that has no (current) extraction, one at a time."""
        await self.async_ensure_loaded()
        stale = [d for d in self._meta if d not in self.store.blobs]
        for d in stale:
            self._meta.pop(d, None)
            self._drop_from_index(d)
        todo = [d for d in self.store.blobs if self._needs_extraction(d)]
        done = 0
        for digest in todo:
            if digest not in self.store.blobs:
                continue
            await self.async_extract(digest)
            done += 1
            await asyncio.sleep(BACKFILL_PAUSE)
        if stale:
            await self._async_save_meta()
        if done or stale:
            s = self.summary()
            _LOGGER.info(
                "Document search index: %d blob(s) extracted, %d stale dropped — %d indexed, %d without text layer",
                done,
                len(stale),
                s["indexed"],
                s["no_text"],
            )
        return {"extracted": done, "stale": len(stale)}

    @callback
    def schedule_backfill(self, delay: float = BACKFILL_DELAY) -> None:
        """Run the backfill ``delay`` seconds from now (called at HA start).
        Re-arming replaces the pending timer; a no-op after :meth:`cancel`."""
        self._timer.schedule(delay, self._run_backfill)

    @callback
    def _run_backfill(self, _now: Any) -> None:
        async def _go() -> None:
            try:
                await self.async_backfill()
            except Exception:
                _LOGGER.exception("Document search backfill failed")

        self._timer.track_task(_go(), name=f"{DOMAIN}_doc_text_backfill")

    @callback
    def cancel(self) -> None:
        """Teardown: drop the backfill timer, cancel running extractions and
        refuse anything scheduled afterwards."""
        self._timer.close()

    # ------------------------------------------------------------------
    # Status
    # ------------------------------------------------------------------

    def summary(self) -> dict[str, int]:
        """Counts for the storage card: how much of the library is searchable."""
        indexed = no_text = unsupported = pending = 0
        for digest in self.store.blobs:
            m = self._meta.get(digest)
            # Being read right now, or about to be tried once more.
            if m is None or not _is_current(m) or (m.get("interrupted") and self._needs_extraction(digest)):
                pending += 1
            elif m.get("status") == STATUS_TEXT:
                indexed += 1
            elif m.get("status") == STATUS_UNSUPPORTED:
                unsupported += 1
            else:
                no_text += 1
        return {
            "total": len(self.store.blobs),
            "indexed": indexed,
            "no_text": no_text,
            "unsupported": unsupported,
            "pending": pending,
        }

    # ------------------------------------------------------------------
    # Search
    # ------------------------------------------------------------------

    def _match_words(self, variants: tuple[str, ...]) -> dict[str, tuple[int, str]]:
        """All indexed words a token matches → {digest: (best score, word)}."""
        return self._hits_of(scored_words(self._vocabulary(), variants))

    def _hits_of(self, scored: list[tuple[str, int]]) -> dict[str, tuple[int, str]]:
        """The documents behind the words :func:`scored_words` found →
        {digest: (best score, word)}. On the event loop, which owns the
        index: a word that left it since the vocabulary was read is passed
        over."""
        hits: dict[str, tuple[int, str]] = {}
        for w, s in scored:
            for digest, count in (self._index.get(w) or {}).items():
                bonus = min(count, 5)  # a term that recurs is more "about" that term
                cur = hits.get(digest)
                total = s * 10 + bonus
                if cur is None or total > cur[0]:
                    hits[digest] = (total, w)
        return hits

    async def async_search(self, query: str, limit: int = 8) -> list[dict[str, Any]]:
        """Content hits: ``[{digest, score, page, snippet, word}]`` best first."""
        tokens = query_tokens(query)
        if not tokens:
            return []
        await self.async_ensure_loaded()
        # The words are scored off the event loop. Measured on the dev
        # machine (tests/test_document_search_latency.py holds the shape):
        # a query of three words took 42 ms against 50,000 indexed words and
        # 230 ms against 200,000, a large library of manuals in several
        # languages, and several times that on a small board; the search
        # runs while the person types. The vocabulary is a list that is
        # replaced, never changed, when the index changes: the worker reads
        # its own copy of the moment.
        vocab = self._vocabulary()
        scored = await self.hass.async_add_executor_job(lambda: [scored_words(vocab, variants) for variants in tokens])
        per_digest: dict[str, tuple[int, list[str]]] = {}
        for i, found in enumerate(scored):
            hits = self._hits_of(found)
            if i == 0:
                per_digest = {d: (s, [w]) for d, (s, w) in hits.items()}
            else:
                merged: dict[str, tuple[int, list[str]]] = {}
                for d, (s, ws) in per_digest.items():
                    h = hits.get(d)
                    if h is not None:
                        merged[d] = (s + h[0], [*ws, h[1]])
                per_digest = merged
            if not per_digest:
                return []
        ranked = sorted(per_digest.items(), key=lambda kv: -kv[1][0])[:limit]

        def _snippets() -> list[dict[str, Any]]:
            out: list[dict[str, Any]] = []
            for digest, (score, matched) in ranked:
                text = self._read_sidecar_sync(digest)
                _piece, at = snippet(text, matched[0]) if text else ("", -1)
                if at < 0:
                    out.append({"digest": digest, "score": score, "page": None, "snippet": "", "word": matched[0]})
                    continue
                # The snippet stays inside the page the hit is on — a window
                # that straddles a page break would glue two unrelated
                # passages together.
                page_start = text.rfind(PAGE_BREAK, 0, at) + 1
                page_end = text.find(PAGE_BREAK, at)
                page_text = text[page_start : page_end if page_end >= 0 else len(text)]
                piece, _ = snippet(page_text, matched[0])
                page = text.count(PAGE_BREAK, 0, at) + 1
                out.append({"digest": digest, "score": score, "page": page, "snippet": piece, "word": matched[0]})
            return out

        return await self.hass.async_add_executor_job(_snippets)

