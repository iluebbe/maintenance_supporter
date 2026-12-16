"""Document storage for maintenance objects — manuals/PDFs + web-links.

Files are **content-addressed** (SHA-256) under
``<config>/maintenance_supporter/docs/blobs/<hash>`` so identical uploads dedupe
to a single reference-counted blob. All document metadata + the blob registry
live in one global Store (``.storage/maintenance_supporter.documents``); the
binaries live on disk under ``/config`` so they're included in Home Assistant
backups (unlike ``/media``/``/share`` which are separate backup toggles).

Design notes: see the project memory ``project_documents_feature_concept``.
This is the v1 backend foundation — pure storage + dedup + lifecycle; WS,
serving view, sensor and frontend build on top of it.
"""

from __future__ import annotations

import asyncio
import hashlib
import io
import logging
import math
import os
import re
from collections.abc import Callable, Collection, Mapping
from pathlib import Path
from typing import IO, TYPE_CHECKING, Any
from uuid import uuid4

from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from ..const import (
    CONF_PARTS,
    CONF_TASKS,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    MAX_DOCS_PER_OBJECT,
    MAX_NAME_LENGTH,
    MAX_TEXT_LENGTH,
    SIGNAL_DOCUMENTS_UPDATED,
)
from ..models.shapes import HistoryEntry
from .aggregate import store_of
from .completion_photos import history_photo_ids
from .document_text import text_sidecar_path
from .numbers import is_number, is_whole
from .url_safety import is_safe_link, stored_link

if TYPE_CHECKING:
    from .document_text import DocumentTextIndex

_LOGGER = logging.getLogger(__name__)

DOC_STORE_VERSION = 1
DOC_STORE_KEY = f"{DOMAIN}.documents"
DOCS_SUBDIR = "docs"
BLOBS_SUBDIR = "blobs"

# Predefined document categories (localized in the frontend; stored as keys).
DOC_CATEGORIES = ("manual", "warranty", "invoice", "spare_parts", "photo", "other")

# Per-file cap — guards against runaway backup growth (docs live in /config and
# are therefore duplicated into every retained backup). Was 25 MB; a scanned
# manual is easily 45 MB (#209), and since a file is never held in memory
# whole (copied and hashed in pieces, served from disk) the cap is about
# backups only.
MAX_DOC_BYTES = 100 * 1024 * 1024  # 100 MB
# Tags per document and characters per tag — the WS schema and the upload
# view cap the same way.
MAX_TAGS = 20
MAX_TAG_LEN = 64
# A stored file is copied and hashed in pieces of this size.
_COPY_CHUNK_BYTES = 1024 * 1024

KIND_FILE = "file"
KIND_WEBLINK = "weblink"
# A photo uploaded for a completion (the complete dialog, a non-writer's
# upload) rather than filed in the Documents section. Only such a photo is
# an orphan to sweep while nothing points at it: the Documents section's
# "Photo" category carries the same ``photo`` tag (bug audit 2026-10-16).
COMPLETION_PHOTO_KEY = "completion_photo"


def doc_wire_dict(doc: dict[str, Any], *, include_id: bool) -> dict[str, Any]:
    """A document's portable metadata — the record the JSON export AND the
    documents ZIP archive write, and ``async_import_documents`` reads back.

    One builder so the two cannot drift: the archive used to omit ``id``
    (so a ZIP restore never filled the import's id map and completion
    photos / part ``doc_id`` links were only re-pointed on a JSON restore)
    and ``task_pages``. ``include_id`` is False only for callers that
    deliberately anonymise (none today — the parameter documents the choice).
    """
    out: dict[str, Any] = {}
    if include_id:
        out["id"] = doc.get("id")
    if doc.get("kind") == KIND_WEBLINK:
        out.update({"kind": KIND_WEBLINK, "url": doc.get("url")})
    else:
        out.update({"kind": KIND_FILE, "hash": doc.get("hash")})
    out["title"] = doc.get("title")
    if doc.get("kind") != KIND_WEBLINK:
        out.update({"filename": doc.get("filename"), "mime": doc.get("mime"), "size": doc.get("size")})
    out.update(
        {
            "tags": doc.get("tags") or [],
            "description": doc.get("description") or "",
            "task_ids": doc.get("task_ids") or [],
            "part_ids": doc.get("part_ids") or [],
        }
    )
    pages = doc.get("task_pages")
    if isinstance(pages, dict) and pages:
        out["task_pages"] = dict(pages)
    # When it was added — a restore used to stamp every document with the
    # import time (round-trip audit 2026-09-29).
    if isinstance(doc.get("added_at"), str):
        out["added_at"] = doc["added_at"]
    return out


def imported_added_at(meta: dict[str, Any]) -> str:
    """The ``added_at`` of an imported record: the exported moment when it
    parses and is not in the future, else now."""
    now = dt_util.utcnow()
    raw = meta.get("added_at")
    parsed = dt_util.parse_datetime(raw) if isinstance(raw, str) else None
    if parsed is not None and parsed.tzinfo is not None and parsed <= now:
        return dt_util.as_utc(parsed).isoformat()
    return now.isoformat()


async def async_rewrite_doc_refs(hass: HomeAssistant, rewrite: Callable[[str], str | None]) -> int:
    """Apply ``rewrite`` to every document reference held OUTSIDE the
    document store: completion photos on history entries (the per-object
    Store) and the spare parts' ``doc_id`` (entry data). ``rewrite(old)``
    returns the id to keep, or ``None`` to drop the reference. Returns the
    number of references changed. The one walker behind
    :func:`async_forget_doc_ids` (document delete) and the archive import's
    re-pointing of restored documents.
    """
    changed_total = 0
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.unique_id == GLOBAL_UNIQUE_ID:
            continue
        store = store_of(entry)
        if store is not None:
            store_changed = False
            for task_id in list(entry.data.get(CONF_TASKS) or {}):
                history = store.get_history(task_id)
                new_history: list[HistoryEntry] = []
                task_changed = False
                for hist_entry in history:
                    photos = history_photo_ids(hist_entry) if isinstance(hist_entry, dict) else []
                    if not photos:
                        new_history.append(hist_entry)
                        continue
                    kept: list[str] = []
                    entry_changed = False
                    for old in photos:
                        new = rewrite(old)
                        if new != old:
                            entry_changed = True
                            changed_total += 1
                        if new is not None and new not in kept:
                            kept.append(new)
                    if not entry_changed and "photo_doc_id" not in hist_entry:
                        new_history.append(hist_entry)
                        continue
                    patched = hist_entry.copy()
                    patched.pop("photo_doc_id", None)
                    if kept:
                        patched["photo_doc_ids"] = kept
                    else:
                        patched.pop("photo_doc_ids", None)
                    new_history.append(patched)
                    task_changed = task_changed or entry_changed
                if task_changed:
                    store.set_history(task_id, new_history)
                    store_changed = True
            if store_changed:
                await store.async_save()
        parts = entry.data.get(CONF_PARTS) or {}
        new_parts: dict[str, Any] = {}
        parts_changed = False
        for pid, part in parts.items():
            old_doc = part.get("doc_id") if isinstance(part, dict) else None
            if isinstance(old_doc, str) and old_doc:
                new_doc = rewrite(old_doc)
                if new_doc != old_doc:
                    part = {**part, "doc_id": new_doc}
                    parts_changed = True
                    changed_total += 1
            new_parts[pid] = part
        if parts_changed:
            hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_PARTS: new_parts})
    return changed_total


async def async_forget_doc_ids(hass: HomeAssistant, doc_ids: set[str]) -> int:
    """Strip deleted document ids from every history entry's completion
    photos and every part's ``doc_id`` — the reverse cascade a document
    delete lacked (the ids dangled: a missing picture, a part link to
    nothing). Returns the number of references dropped."""
    if not doc_ids:
        return 0
    return await async_rewrite_doc_refs(hass, lambda old: None if old in doc_ids else old)


# type/subtype — what a served file's Content-Type may be.
_MIME_RE = re.compile(r"[A-Za-z0-9][\w.+-]{0,63}/[A-Za-z0-9][\w.+-]{0,127}")


def _text_or_none(raw: Any, limit: int) -> str | None:
    """A non-empty imported text, capped; ``None`` for anything else."""
    return raw.strip()[:limit] or None if isinstance(raw, str) else None


def _safe_size(raw: Any) -> int:
    """Byte size from an exported record — a non-numeric / negative / bool
    value degrades to 0 instead of raising (an unchecked ``int(...)`` here
    aborted the whole JSON import on one bad record; bug audit 2026-09-12).
    """
    if not is_number(raw):
        return 0
    if isinstance(raw, float) and not math.isfinite(raw):
        return 0
    return max(0, int(raw))


def counts_toward_cap(doc: dict[str, Any]) -> bool:
    """Whether a document counts toward ``MAX_DOCS_PER_OBJECT``. A photo
    attached to a completion does not: it is the record of work done, as
    many as there were completions. Counted, a daily task that asks for a
    photo could not be completed any more after about a hundred days
    (bug audit 2026-10-16, F3). Photos waiting to be attached still count —
    the cap is what stops a runaway upload loop."""
    is_photo = doc.get(COMPLETION_PHOTO_KEY) is True or list(doc.get("tags") or []) == ["photo"]
    return not (is_photo and doc.get("task_ids"))


class _ObjectFull(Exception):
    """An imported document that found no room on its object; carries its title."""


class DocumentStore:
    """Global store for maintenance-object documents (metadata + blob registry).

    ``documents``: ``{doc_id: {object_id, kind, hash|url, title, filename, mime,
    size, tags, task_ids, added_at}}``.
    ``blobs``: ``{sha256: {size, mime, refcount}}`` — the content-addressed
    registry backing ``kind == "file"`` documents (shared across objects).
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the document store."""
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, DOC_STORE_VERSION, DOC_STORE_KEY)
        self._data: dict[str, Any] = {"documents": {}, "blobs": {}}
        # The full-text index (#171) follows the blob lifecycle: told about
        # every new blob, told when the last reference goes. Optional so the
        # store stays usable on its own (tests, tooling).
        self.text_index: DocumentTextIndex | None = None
        # Serialises every blob-registry transition that spans an await (the
        # executor write/delete). Without it an upload of content whose last
        # document was being deleted at the same moment registered the blob
        # while the delete removed the file underneath it — a document
        # pointing at nothing (bug audit 2026-09-26, SEC-6).
        self._blob_lock = asyncio.Lock()

    @property
    def blob_lock(self) -> asyncio.Lock:
        """The blob-registry lock, for a caller that writes blobs AND
        registers them itself (the documents-archive restore)."""
        return self._blob_lock

    # ------------------------------------------------------------------
    # Paths
    # ------------------------------------------------------------------

    @property
    def _blobs_dir(self) -> Path:
        return Path(self.hass.config.path(DOMAIN, DOCS_SUBDIR, BLOBS_SUBDIR))

    def blob_path(self, digest: str) -> Path:
        """Absolute path to a blob file (validated hex digest — no traversal)."""
        if not digest or not all(c in "0123456789abcdef" for c in digest):
            raise ValueError(f"invalid blob digest: {digest!r}")
        return self._blobs_dir / digest

    # ------------------------------------------------------------------
    # Load / save
    # ------------------------------------------------------------------

    async def async_load(self) -> None:
        """Load persisted metadata + blob registry."""
        raw = await self._store.async_load()
        if raw is not None:
            self._data = self._sanitize_loaded(raw)
        self._data.setdefault("documents", {})
        self._data.setdefault("blobs", {})

    @staticmethod
    def _sanitize_loaded(raw: Any) -> dict[str, Any]:
        """Coerce a loaded payload to the ``{"documents": {}, "blobs": {}}`` shape.

        Mirrors ``storage.MaintenanceStore._sanitize_loaded``: HA quarantines
        syntactically corrupt files, but a hand-edited/partially written file
        can be valid JSON of the wrong SHAPE — and this is a GLOBAL store, so
        an AttributeError here would fail the whole integration setup, not
        just one object. Wrong-shaped sections degrade to empty; non-dict
        records are dropped, the rest kept.
        """
        if not isinstance(raw, dict):
            _LOGGER.warning("Document store payload is %s, expected dict — resetting", type(raw).__name__)
            return {"documents": {}, "blobs": {}}
        data = dict(raw)
        for section in ("documents", "blobs"):
            value = data.get(section)
            if value is None:
                continue
            if not isinstance(value, dict):
                _LOGGER.warning("Document store %r is %s, expected dict — resetting", section, type(value).__name__)
                data[section] = {}
                continue
            kept = {key: rec for key, rec in value.items() if isinstance(rec, dict)}
            if len(kept) != len(value):
                _LOGGER.warning("Dropping %d malformed document store %r record(s)", len(value) - len(kept), section)
            data[section] = kept
        return data

    async def _async_save(self) -> None:
        # Doc mutations are infrequent → immediate save keeps metadata and the
        # on-disk blobs consistent (a crash between the two only ever leaves an
        # orphan blob, which the hygiene scan reclaims).
        await self._store.async_save(self._data)
        # Nudge the storage sensor (and any other listener) to refresh. Sent
        # after the save so listeners always read post-mutation state.
        async_dispatcher_send(self.hass, SIGNAL_DOCUMENTS_UPDATED)

    # ------------------------------------------------------------------
    # Accessors
    # ------------------------------------------------------------------

    @property
    def documents(self) -> dict[str, dict[str, Any]]:
        """The raw ``{doc_id: metadata}`` map."""
        docs: dict[str, dict[str, Any]] = self._data["documents"]
        return docs

    @property
    def blobs(self) -> dict[str, dict[str, Any]]:
        """The raw ``{hash: {size, mime, refcount}}`` registry."""
        blobs: dict[str, dict[str, Any]] = self._data["blobs"]
        return blobs

    def get(self, doc_id: str) -> dict[str, Any] | None:
        """Return a document's metadata (with its ``id``), or None."""
        doc = self.documents.get(doc_id)
        return {"id": doc_id, **doc} if doc is not None else None

    @staticmethod
    def clean_description(raw: Any) -> str:
        """A document's free-text description (#164): one string, trimmed,
        capped like every other note; anything else is the empty string."""
        return raw.strip()[:MAX_TEXT_LENGTH] if isinstance(raw, str) else ""

    def for_object(self, object_id: str) -> list[dict[str, Any]]:
        """All documents attached to an object, newest first."""
        return self.for_objects({object_id})

    def for_objects(self, object_ids: Collection[str]) -> list[dict[str, Any]]:
        """All documents attached to any of these objects, newest first."""
        docs = [{"id": did, **d} for did, d in self.documents.items() if d.get("object_id") in object_ids]
        docs.sort(key=lambda d: d.get("added_at", ""), reverse=True)
        return docs

    # ------------------------------------------------------------------
    # Add
    # ------------------------------------------------------------------

    async def async_add_file(
        self,
        object_id: str,
        *,
        content: bytes | IO[bytes],
        filename: str,
        mime: str,
        title: str | None = None,
        tags: list[str] | None = None,
        description: str | None = None,
        completion_photo: bool = False,
        waiting_photo_cap: int | None = None,
    ) -> dict[str, Any]:
        """Store an uploaded file (content-addressed + deduped) for an object.

        ``content`` is the bytes, or a binary file read from where it stands
        (the upload view hands over the temporary file aiohttp spooled the
        upload into): either way it is copied to disk and hashed in pieces,
        so a 100 MB manual never sits in memory whole. Raises
        ``ValueError("file_too_large")`` past MAX_DOC_BYTES and
        ``ValueError("too_many_documents")`` at the per-object cap.

        Returns the new document dict plus ``deduped`` (the blob already existed)
        and ``duplicate_in_object`` (the id of an existing doc on the *same*
        object with identical content, if any — the caller surfaces a hint).

        ``completion_photo`` marks a photo taken for a completion: until a
        history entry points at it, the retention sweep and
        ``documents/discard_upload`` may remove it (see
        ``completion_requirements.is_unattached_photo``).

        ``waiting_photo_cap``: refuse the file, with
        ``ValueError("too_many_waiting_photos")``, when the object already
        has that many photos waiting for a completion (the cap on what
        somebody who may not write can leave behind).
        """
        # The type a client names is stored and served back as the
        # Content-Type: only a plain type/subtype, as the archive import
        # takes it (review 2026-12-06, H10). Parameters are left off
        # ("text/plain; charset=utf-8" stays a text file).
        mime = mime.split(";", 1)[0].strip()
        if not _MIME_RE.fullmatch(mime):
            mime = "application/octet-stream"
        if isinstance(content, bytes):
            if len(content) > MAX_DOC_BYTES:
                raise ValueError("file_too_large")
            content = io.BytesIO(content)

        async with self._blob_lock:
            # Checked under the lock: two uploads racing past a check made
            # before it both got in at the 99th document (F13).
            self._check_object_cap(object_id)
            if waiting_photo_cap is not None:
                # Under the lock too: the upload view counts before it calls,
                # and the photo is on record only after the copy, so uploads
                # sent together all passed at one below the cap (review
                # 2026-12-06, H10).
                from .completion_requirements import is_unattached_photo, photo_references

                references = photo_references(self.hass, strict=False) or set()
                waiting = sum(
                    1
                    for doc_id, known in self.documents.items()
                    if known.get("object_id") == object_id and is_unattached_photo(known, doc_id, references)
                )
                if waiting >= waiting_photo_cap:
                    raise ValueError("too_many_waiting_photos")
            digest, wrote_new, size = await self.hass.async_add_executor_job(self._store_stream_sync, content, MAX_DOC_BYTES)

            # Register / adopt the blob and bump its refcount — in the same
            # critical section as the write, so a concurrent last-reference
            # delete cannot remove the file between the two.
            blob = self.blobs.get(digest)
            deduped = blob is not None
            if blob is None:
                blob = {"size": size, "mime": mime, "refcount": 0}
                self.blobs[digest] = blob
            blob["refcount"] += 1

        duplicate_in_object = next(
            (did for did, d in self.documents.items() if d.get("object_id") == object_id and d.get("hash") == digest),
            None,
        )

        doc_id = uuid4().hex
        doc = {
            "object_id": object_id,
            "kind": KIND_FILE,
            "hash": digest,
            "title": title or filename,
            "filename": filename,
            "mime": mime,
            "size": size,
            "tags": list(tags or []),
            "description": self.clean_description(description),
            "task_ids": [],
            "part_ids": [],
            "added_at": dt_util.utcnow().isoformat(),
        }
        if completion_photo:
            doc[COMPLETION_PHOTO_KEY] = True
        self.documents[doc_id] = doc
        await self._async_save()
        if not wrote_new and not deduped:
            _LOGGER.debug("Adopted pre-existing blob %s into registry", digest[:12])
        self.notify_blob_added(digest)
        return {
            "id": doc_id,
            "deduped": deduped,
            "duplicate_in_object": duplicate_in_object,
            **doc,
        }

    def notify_blob_added(self, digest: str) -> None:
        """A blob is (now) referenced — let the text index extract it in the
        background. Idempotent: an already-extracted blob is a no-op."""
        if self.text_index is not None:
            self.text_index.schedule(digest)

    def _store_stream_sync(
        self, source: IO[bytes], max_bytes: int | None = None, accept: Callable[[str], bool] | None = None
    ) -> tuple[str, bool, int]:
        """Copy ``source`` into a blob, hashing it on the way, in pieces.

        Returns ``(digest, wrote_new, size)``. The copy lands in a temporary
        file next to the blobs and is renamed to its digest only when that
        blob is absent — and, given ``accept``, only when it accepts the
        digest (the archive restore checks it against the manifest). Past
        ``max_bytes`` it stops and raises ``ValueError("file_too_large")``;
        the temporary file never outlives the call.
        """
        self._blobs_dir.mkdir(parents=True, exist_ok=True)
        # A temp name of its own per write: two uploads of the same content
        # shared "<digest>.tmp", and the second os.replace found it already
        # moved away — a 500 for a perfectly good upload (bug audit
        # 2026-09-26). Not a 64-hex name, so the orphan scan never sees it.
        tmp = self._blobs_dir / f"upload.{uuid4().hex}.tmp"
        hasher = hashlib.sha256()
        size = 0
        try:
            with tmp.open("wb") as out:
                while chunk := source.read(_COPY_CHUNK_BYTES):
                    size += len(chunk)
                    if max_bytes is not None and size > max_bytes:
                        raise ValueError("file_too_large")
                    hasher.update(chunk)
                    out.write(chunk)
            digest = hasher.hexdigest()
            path = self.blob_path(digest)
            if path.exists() or (accept is not None and not accept(digest)):
                return digest, False, size
            os.replace(tmp, path)  # atomic
            return digest, True, size
        finally:
            tmp.unlink(missing_ok=True)

    def _check_object_cap(self, object_id: str) -> None:
        """Per-object document cap — a runaway loop must not be able to bloat
        the (single, global) documents store without bound. Uploads only had
        it; a link is a document too (DRY audit 2026-10-12, BI5-A11 / F13).
        Raises ``ValueError("too_many_documents")``."""
        count = sum(1 for d in self.documents.values() if d.get("object_id") == object_id and counts_toward_cap(d))
        if count >= MAX_DOCS_PER_OBJECT:
            raise ValueError("too_many_documents")

    async def async_add_weblink(
        self,
        object_id: str,
        *,
        url: str,
        title: str | None = None,
        tags: list[str] | None = None,
        description: str | None = None,
    ) -> dict[str, Any]:
        """Attach an external web-link (0 storage, NOT in backups). Raises
        ``ValueError("too_many_documents")`` at the per-object cap."""
        self._check_object_cap(object_id)
        doc_id = uuid4().hex
        doc = {
            "object_id": object_id,
            "kind": KIND_WEBLINK,
            "url": url,
            "title": title or url,
            "tags": list(tags or []),
            "description": self.clean_description(description),
            "task_ids": [],
            "part_ids": [],
            "added_at": dt_util.utcnow().isoformat(),
        }
        self.documents[doc_id] = doc
        await self._async_save()
        return {"id": doc_id, **doc}

    async def async_import_documents(
        self,
        object_id: str,
        docs: list[Any],  # untrusted import records, shape-checked below
        task_id_map: dict[str, str] | None = None,
        part_id_map: dict[str, str] | None = None,
        id_map: dict[str, str] | None = None,
        *,
        capped: bool = False,
        cap_as_exported: bool = False,
        left_out: list[str] | None = None,
    ) -> int:
        """Recreate document metadata for an imported object (P6).

        Web-links round-trip fully. File docs are restored as metadata + a blob
        refcount; the binary itself is not in the JSON export (it rides the
        /config backup), so unless a matching backup was restored the blob is
        absent and the hygiene scan flags the doc as dangling. ``task_ids`` /
        ``part_ids`` are remapped through their old→new id maps so a doc's
        task and spare-part links survive the import; ids with no mapping are
        dropped. ``id_map`` (if given) is filled with old→new document ids
        for every doc whose export carried an ``id`` — the importer uses it
        to re-point completion photos and part ``doc_id`` links. Returns the
        number created.

        ``capped``: the object takes as many documents as through an upload
        or a new link (``MAX_DOCS_PER_OBJECT``, completion photos aside). For
        a file from outside: it could fill the one store that every object
        shares without a bound (review 2026-12-06, L5b). ``left_out`` (if
        given) gets the title of each document that found no room. Not for
        Replace object, which carries what one object already holds (and
        must carry all of it, also the documents of an object that got past
        the cap before there was one).

        ``cap_as_exported``: a photo counts as the file says it was, not as
        it arrives. A completion's photo does not count (it is the record of
        work done), and it is known by the task it hangs on. The documents
        archive restores onto an object whose tasks may have other ids (the
        object was made again by a JSON import): the photos lose their task
        on the way and would all count, and the cap would leave out the
        manuals behind them. Only a file is taken at the archive's word: it
        has to be in the archive, whose size is bounded, while a link
        tagged as a photo costs a line.
        """

        def _counts(record: dict[str, Any], meta: dict[str, Any]) -> bool:
            if cap_as_exported and record.get("kind") == KIND_FILE and isinstance(meta.get("task_ids"), list):
                return counts_toward_cap({**record, "task_ids": meta["task_ids"]})
            return counts_toward_cap(record)

        def _remember(meta: dict[str, Any], new_id: str) -> None:
            old_id = meta.get("id")
            if id_map is not None and isinstance(old_id, str) and old_id:
                id_map[old_id] = new_id

        def _remap(meta: dict[str, Any]) -> list[str]:
            if not task_id_map:
                return []
            return [task_id_map[t] for t in (meta.get("task_ids") or []) if t in task_id_map]

        def _remap_parts(meta: dict[str, Any]) -> list[str]:
            if not part_id_map:
                return []
            return [part_id_map[p] for p in (meta.get("part_ids") or []) if p in part_id_map]

        def _remap_pages(meta: dict[str, Any]) -> dict[str, int]:
            """``task_pages`` (page hints) follow the task-id remap; a page
            for a task that did not survive the remap is dropped with it."""
            pages = meta.get("task_pages")
            if not task_id_map or not isinstance(pages, dict):
                return {}
            return {task_id_map[t]: int(p) for t, p in pages.items() if t in task_id_map and is_whole(p) and p >= 1}

        created = 0
        counted = sum(1 for d in self.documents.values() if d.get("object_id") == object_id and counts_toward_cap(d))
        for meta in docs:
            if not isinstance(meta, dict):
                continue
            # One malformed record (tags not a list, size a string, …) must
            # skip THAT record, not abort the caller's whole import — the
            # JSON importer calls this outside its per-object try
            # (bug audit 2026-09-12).
            try:
                new_id = self._import_one_document(
                    meta, object_id, _remember, _remap, _remap_parts, _remap_pages, full=capped and counted >= MAX_DOCS_PER_OBJECT, counts=_counts
                )
            except _ObjectFull as full:
                if left_out is not None:
                    left_out.append(str(full))
                continue
            except (TypeError, ValueError, AttributeError):
                _LOGGER.warning("Skipping malformed document record %r during import", meta.get("id"))
                continue
            if new_id is not None:
                created += 1
                counted += _counts(self.documents[new_id], meta)
        if created:
            await self._async_save()
        return created

    def _import_one_document(
        self,
        meta: dict[str, Any],
        object_id: str,
        remember: Callable[[dict[str, Any], str], None],
        remap: Callable[[dict[str, Any]], list[str]],
        remap_parts: Callable[[dict[str, Any]], list[str]],
        remap_pages: Callable[[dict[str, Any]], dict[str, int]],
        *,
        full: bool = False,
        counts: Callable[[dict[str, Any], dict[str, Any]], bool] = lambda record, _meta: counts_toward_cap(record),
    ) -> str | None:
        """Recreate ONE exported document record; returns its new id, or None
        when the record is none. ``full``: the object has no room for another
        document that counts toward its cap (``counts(record, meta)``); such
        a record raises :class:`_ObjectFull` and leaves nothing behind."""
        # As many tags, and as long, as the upload and the edit take (review
        # 2026-12-06, L5b).
        tags = [x[:MAX_TAG_LEN] for x in (meta.get("tags") or []) if isinstance(x, str)][:MAX_TAGS]
        # Text where text belongs: a number as title or file name broke the
        # panel's list, and a list as MIME type the file view (a 500) — the
        # record was stored as it came (bug audit 2026-10-16, F8).
        title = _text_or_none(meta.get("title"), MAX_NAME_LENGTH)
        filename = _text_or_none(meta.get("filename"), MAX_NAME_LENGTH)
        pages = remap_pages(meta)
        if meta.get("kind") == KIND_WEBLINK:
            url = meta.get("url")
            # The add-link WS path's rule (#207): web and app links pass, so
            # an obsidian:// link survives Replace object and a backup; a
            # crafted export still can't smuggle a javascript:/data: URL that
            # the frontend would later open.
            if not isinstance(url, str) or not is_safe_link(url):
                return None
            url = stored_link(url)
            record: dict[str, Any] = {
                "object_id": object_id,
                "kind": KIND_WEBLINK,
                "url": url,
                "title": title or url,
                "tags": tags,
                "description": self.clean_description(meta.get("description")),
                "task_ids": remap(meta),
                "part_ids": remap_parts(meta),
                **({"task_pages": pages} if pages else {}),
                "added_at": imported_added_at(meta),
            }
            if full and counts(record, meta):
                raise _ObjectFull(record["title"])
            new_id = uuid4().hex
            remember(meta, new_id)
            self.documents[new_id] = record
            return new_id
        if meta.get("kind") == KIND_FILE:
            digest = meta.get("hash")
            if not isinstance(digest, str) or len(digest) != 64 or not all(c in "0123456789abcdef" for c in digest):
                return None
            size = _safe_size(meta.get("size"))
            raw_mime = meta.get("mime")
            mime = raw_mime if isinstance(raw_mime, str) and _MIME_RE.fullmatch(raw_mime) else "application/octet-stream"
            record = {
                "object_id": object_id,
                "kind": KIND_FILE,
                "hash": digest,
                "title": title or filename or "document",
                "filename": filename or "document",
                "mime": mime,
                "size": size,
                "tags": tags,
                "description": self.clean_description(meta.get("description")),
                "task_ids": remap(meta),
                "part_ids": remap_parts(meta),
                **({"task_pages": pages} if pages else {}),
                "added_at": imported_added_at(meta),
            }
            # Before the file is counted as used once more.
            if full and counts(record, meta):
                raise _ObjectFull(record["title"])
            blob = self.blobs.get(digest)
            if blob is None:
                blob = {"size": size, "mime": mime, "refcount": 0}
                self.blobs[digest] = blob
            blob["refcount"] += 1
            new_id = uuid4().hex
            remember(meta, new_id)
            self.documents[new_id] = record
            return new_id
        return None

    # ------------------------------------------------------------------
    # Update
    # ------------------------------------------------------------------

    async def async_update(
        self,
        doc_id: str,
        *,
        title: str | None = None,
        tags: list[str] | None = None,
        task_ids: list[str] | None = None,
        task_pages: dict[str, int] | None = None,
        part_ids: list[str] | None = None,
        description: str | None = None,
    ) -> bool:
        """Update editable metadata (title / tags / description / task+part links / per-task page).

        ``task_pages`` is a ``{task_id: page}`` map merged into the doc: a page
        ``>= 1`` sets the jump-to page for that task's link, ``0`` clears it. Page
        hints are always pruned to the currently linked tasks so an unlink also
        forgets its page, and an empty map is dropped to keep the record clean.
        ``part_ids`` (v2.26) links the doc to spare parts, mirroring task links.
        """
        doc = self.documents.get(doc_id)
        if doc is None:
            return False
        if title is not None:
            doc["title"] = title
        if tags is not None:
            doc["tags"] = list(tags)
        if description is not None:
            doc["description"] = self.clean_description(description)
        if task_ids is not None:
            doc["task_ids"] = list(task_ids)
        if part_ids is not None:
            doc["part_ids"] = list(part_ids)
        if task_pages is not None:
            merged = dict(doc.get("task_pages") or {})
            for tid, page in task_pages.items():
                if isinstance(page, int) and page >= 1:
                    merged[tid] = page
                else:
                    merged.pop(tid, None)
            doc["task_pages"] = merged
        pages = doc.get("task_pages")
        if pages is not None:
            linked = set(doc.get("task_ids") or [])
            pruned = {t: p for t, p in pages.items() if t in linked}
            if pruned:
                doc["task_pages"] = pruned
            else:
                doc.pop("task_pages", None)
        await self._async_save()
        return True

    # ------------------------------------------------------------------
    # Remove
    # ------------------------------------------------------------------

    async def async_remove(self, doc_id: str) -> int:
        """Remove a document. Returns bytes freed (0 if shared or a web-link).

        For a shared file (refcount > 1) the blob stays — only the last
        reference frees the bytes.
        """
        doc = self.documents.pop(doc_id, None)
        if doc is None:
            return 0
        freed = await self._deref_blob(doc)
        await self._async_save()
        return freed

    async def async_unlink_task(self, task_id: str) -> int:
        """Drop every document link to a deleted task. Returns the docs touched.

        The task-delete cleanup counterpart of :meth:`async_remove_object`:
        ``task_ids`` / ``task_pages`` are task-id keyed and persistent, so
        without this a deleted task's id lingers in the document metadata
        forever (and the panel's "linked tasks" chips point at nothing).
        Task ids are uuids, so no object filter is needed.
        """
        touched = 0
        for doc in self.documents.values():
            linked = doc.get("task_ids")
            pages = doc.get("task_pages")
            hit = False
            if isinstance(linked, list) and task_id in linked:
                doc["task_ids"] = [t for t in linked if t != task_id]
                hit = True
            if isinstance(pages, dict) and task_id in pages:
                remaining = {t: p for t, p in pages.items() if t != task_id}
                if remaining:
                    doc["task_pages"] = remaining
                else:
                    doc.pop("task_pages", None)
                hit = True
            if hit:
                touched += 1
        if touched:
            await self._async_save()
        return touched

    def task_links(self, task_id: str) -> dict[str, int | None]:
        """``{doc_id: page hint or None}`` for every document linked to a task.

        The snapshot ``task/move`` takes BEFORE its delete leg runs
        :meth:`async_unlink_task`, so the links can be restored afterwards.
        """
        links: dict[str, int | None] = {}
        for doc_id, doc in self.documents.items():
            linked = doc.get("task_ids")
            if isinstance(linked, list) and task_id in linked:
                pages = doc.get("task_pages")
                page = pages.get(task_id) if isinstance(pages, dict) else None
                links[doc_id] = page if isinstance(page, int) and page >= 1 else None
        return links

    async def async_relink_task(
        self,
        task_id: str,
        links: dict[str, int | None],
        *,
        rehome_doc_ids: set[str] | None = None,
        object_id: str | None = None,
    ) -> int:
        """Restore task links dropped by :meth:`async_unlink_task`; optionally
        re-home some of the docs to another object. Returns the docs touched.

        ``task/move`` (bug audit 2026-09-12): the moved task's completion
        photos are documents owned by the SOURCE object — when that object is
        later deleted, ``async_remove_object`` takes the photos with it and
        the history entries' ``photo_doc_ids`` dangle. Documents carry only
        an ``object_id``, so re-homing is a plain re-stamp; the caller decides
        which docs move (photos linked to nothing but this task) and which
        merely keep their link (a manual shared with the object's other
        tasks). Unknown doc ids are skipped.
        """
        touched = 0
        rehome = rehome_doc_ids or set()
        for doc_id, page in links.items():
            doc = self.documents.get(doc_id)
            if doc is None:
                continue
            linked = list(doc.get("task_ids") or [])
            if task_id not in linked:
                linked.append(task_id)
            doc["task_ids"] = linked
            if page is not None:
                pages = dict(doc.get("task_pages") or {})
                pages[task_id] = page
                doc["task_pages"] = pages
            if object_id and doc_id in rehome:
                doc["object_id"] = object_id
            touched += 1
        if touched:
            await self._async_save()
        return touched

    async def async_remove_object(self, object_id: str) -> int:
        """Remove every document of an object (on object delete). Bytes freed."""
        doc_ids = [did for did, d in self.documents.items() if d.get("object_id") == object_id]
        if not doc_ids:
            return 0
        freed = 0
        for did in doc_ids:
            doc = self.documents.pop(did, None)
            if doc is not None:
                freed += await self._deref_blob(doc)
        await self._async_save()
        return freed

    async def _deref_blob(self, doc: dict[str, Any]) -> int:
        """Decrement a file doc's blob refcount; delete the blob at 0.

        Under the blob lock (see ``_blob_lock``): the file delete must not
        interleave with an upload adopting the same content.
        """
        if doc.get("kind") != KIND_FILE:
            return 0
        digest = doc.get("hash")
        if not isinstance(digest, str):
            return 0
        async with self._blob_lock:
            blob = self.blobs.get(digest)
            if blob is None:
                return 0
            blob["refcount"] = blob.get("refcount", 1) - 1
            if blob["refcount"] <= 0:
                size = int(blob.get("size", 0))
                self.blobs.pop(digest, None)
                if self.text_index is not None:
                    await self.text_index.async_forget(digest)
                await self.hass.async_add_executor_job(self._delete_blob_sync, digest)
                return size
            return 0

    async def async_rehome(self, doc_ids: set[str], object_id: str) -> int:
        """Re-stamp documents onto another object. Returns the docs moved.

        A shared spare-part pool that moves to a borrower when its owner is
        deleted (#111) takes its manual along: the part keeps its ``doc_id``,
        and the document must not go down with the old owner (bug audit
        2026-09-26, SEC-10). Unknown ids are skipped.
        """
        moved = 0
        for doc_id in doc_ids:
            doc = self.documents.get(doc_id)
            if doc is not None and doc.get("object_id") != object_id:
                doc["object_id"] = object_id
                moved += 1
        if moved:
            await self._async_save()
        return moved

    async def async_follow_parts(self, source_object_id: str, target_object_id: str, moved: Mapping[str, str]) -> int:
        """The documents attached to parts in the panel go where the parts
        go (``moved``: old to new part id). Returns the documents touched.

        The panel links a part's documents through the document's
        ``part_ids``; only the older ``doc_id`` on the part was followed, so
        a moved part lost its manual, and a pool handed on at its owner's
        delete lost it for good when the owner's documents went (audit
        2026-11-14, S9-3). A document that is still used where it is (by
        another part, or by a task) stays, and the moved parts get their
        own record of the same file."""
        def _forget(_meta: dict[str, Any], _new_id: str) -> None:
            return None

        def _no_tasks(_meta: dict[str, Any]) -> list[str]:
            return []

        def _no_pages(_meta: dict[str, Any]) -> dict[str, int]:
            return {}

        touched = 0
        for doc in list(self.documents.values()):
            if doc.get("object_id") != source_object_id:
                continue
            linked = [p for p in (doc.get("part_ids") or []) if p in moved]
            if not linked:
                continue
            stays = [p for p in (doc.get("part_ids") or []) if p not in moved]
            there = [moved[p] for p in linked]
            if stays or doc.get("task_ids"):

                def _parts(_meta: dict[str, Any], ids: list[str] = there) -> list[str]:
                    return ids

                self._import_one_document(dict(doc), target_object_id, _forget, _no_tasks, _parts, _no_pages)
                doc["part_ids"] = stays
            else:
                doc["object_id"] = target_object_id
                doc["part_ids"] = there
            touched += 1
        if touched:
            await self._async_save()
        return touched

    def _delete_blob_sync(self, digest: str) -> None:
        """Delete a blob file and its extracted-text sidecar (executor)."""
        try:
            self.blob_path(digest).unlink(missing_ok=True)
        except OSError:
            _LOGGER.warning("Could not delete blob %s", digest[:12])
        try:
            text_sidecar_path(self.hass, digest).unlink(missing_ok=True)
        except (OSError, ValueError):
            _LOGGER.debug("Could not delete text sidecar %s", digest[:12])

    # ------------------------------------------------------------------
    # Storage summary (backs the sensor + the panel overview)
    # ------------------------------------------------------------------

    def storage_summary(self) -> dict[str, Any]:
        """Aggregate storage usage.

        ``total_bytes`` is the **physical** footprint (unique blobs) — the real
        backup cost. ``logical_bytes`` counts each file doc's size (shared blobs
        multiple times); the difference is the dedup saving.
        """
        total_bytes = sum(int(b.get("size", 0)) for b in self.blobs.values())
        logical_bytes = 0
        file_count = 0
        link_count = 0
        by_object: dict[str, dict[str, int]] = {}
        by_category: dict[str, int] = {}

        for doc in self.documents.values():
            obj = doc.get("object_id", "")
            slot = by_object.setdefault(obj, {"bytes": 0, "files": 0, "links": 0})
            if doc.get("kind") == KIND_FILE:
                size = int(doc.get("size", 0))
                logical_bytes += size
                file_count += 1
                slot["bytes"] += size
                slot["files"] += 1
                for tag in doc.get("tags") or ["other"]:
                    by_category[tag] = by_category.get(tag, 0) + size
            else:
                link_count += 1
                slot["links"] += 1

        return {
            "total_bytes": total_bytes,
            "logical_bytes": logical_bytes,
            "dedup_savings_bytes": max(0, logical_bytes - total_bytes),
            "blob_count": len(self.blobs),
            "file_count": file_count,
            "link_count": link_count,
            "document_count": len(self.documents),
            "by_object": by_object,
            "by_category": by_category,
        }

    # ------------------------------------------------------------------
    # Hygiene (backs the repair-issue scan)
    # ------------------------------------------------------------------

    async def async_find_issues(self) -> dict[str, list[str]]:
        """Detect storage anomalies for the repair-issue / cleanup flow.

        - ``orphan_blobs``: blob files on disk not referenced by the registry.
        - ``zero_refcount``: registry blobs whose refcount fell to 0 (a crash
          between deref and delete).
        - ``dangling_docs``: file documents whose blob is missing (external
          delete / partial restore).
        """
        on_disk: set[str] = await self.hass.async_add_executor_job(self._list_blob_files)
        registered = set(self.blobs)
        orphan_blobs = sorted(on_disk - registered)
        zero_refcount = sorted(h for h, b in self.blobs.items() if int(b.get("refcount", 0)) <= 0)
        dangling_docs = sorted(
            did
            for did, d in self.documents.items()
            if d.get("kind") == KIND_FILE and (d.get("hash") not in self.blobs or d.get("hash") not in on_disk)
        )
        return {
            "orphan_blobs": orphan_blobs,
            "zero_refcount": zero_refcount,
            "dangling_docs": dangling_docs,
        }

    def _list_blob_files(self) -> set[str]:
        # Only our own blobs (a 64-char sha256 hex name) count — a foreign file
        # dropped into the dir is none of our business and must never be
        # reported as an orphan (the cleanup would otherwise try to delete it).
        d = self._blobs_dir
        try:
            entries = list(d.iterdir())
        except FileNotFoundError:
            # Dir absent, or removed between the check and the scan (a
            # concurrent delete / shared test config dir) — nothing to list.
            return set()
        return {p.name for p in entries if p.is_file() and len(p.name) == 64 and all(c in "0123456789abcdef" for c in p.name)}

    # ------------------------------------------------------------------
    # Cleanup (backs the repair-issue fix flow)
    # ------------------------------------------------------------------

    async def async_cleanup_issues(self) -> dict[str, int]:
        """Reclaim the anomalies found by :meth:`async_find_issues`.

        Deletes orphaned blob files and stale (zero-refcount) blobs to reclaim
        disk/backup space, and prunes dangling document records whose blob is
        already gone (nothing left to serve). Files still referenced by a live
        document are never touched. Returns per-category counts + bytes freed.
        """
        issues = await self.async_find_issues()
        freed = 0
        orphans = zero = dangling = 0
        # Every deletion re-checks its finding UNDER the blob lock: the scan
        # above ran without it, and an upload of the same content (file
        # written, registry entry pending) looked like an orphan — the
        # cleanup deleted the file under the fresh document (bug audit
        # 2026-09-27; uploads and deletes already serialised on the lock).
        for digest in issues["orphan_blobs"]:
            async with self._blob_lock:
                if digest in self.blobs:
                    continue  # registered meanwhile — not an orphan any more
                freed += await self.hass.async_add_executor_job(self._reclaim_blob_sync, digest)
                orphans += 1
        for digest in issues["zero_refcount"]:
            async with self._blob_lock:
                blob = self.blobs.get(digest)
                if blob is None or int(blob.get("refcount", 0)) > 0:
                    continue  # adopted by an upload meanwhile
                self.blobs.pop(digest, None)
                freed += int(blob.get("size", 0))
                await self.hass.async_add_executor_job(self._delete_blob_sync, digest)
                zero += 1
        for did in issues["dangling_docs"]:
            doc = self.documents.get(did)
            if doc is None:
                continue
            async with self._blob_lock:
                doc_hash = doc.get("hash")
                if isinstance(doc_hash, str) and doc_hash in self.blobs:
                    if await self.hass.async_add_executor_job(self._blob_file_exists, doc_hash):
                        continue  # its content arrived meanwhile (upload / restore)
                self.documents.pop(did, None)
            # Reconcile the now over-counted blob refcount so no phantom
            # registry entry lingers; the file is already gone (0 real bytes).
            # Outside the lock: _deref_blob takes it itself.
            await self._deref_blob(doc)
            dangling += 1
        if any(issues.values()):
            await self._async_save()
        return {
            "orphans_deleted": orphans,
            "zero_refcount_cleared": zero,
            "dangling_removed": dangling,
            "bytes_freed": freed,
        }

    def _blob_file_exists(self, digest: str) -> bool:
        """Whether the blob file is on disk (executor; invalid digest = no)."""
        try:
            return self.blob_path(digest).is_file()
        except ValueError:
            return False

    def _reclaim_blob_sync(self, digest: str) -> int:
        """Delete an orphan blob file, returning its size (0 if already gone)."""
        try:
            size = self.blob_path(digest).stat().st_size
        except OSError:
            size = 0
        self._delete_blob_sync(digest)
        return size
