"""Authenticated HTTP views for document upload + download.

Document blobs live under ``/config`` so they ride along in every Home Assistant
backup — which means they must NOT be reachable through an unauthenticated static
path (that is exactly why ``/config/www`` → ``/local`` is unsuitable). These two
views mirror HA's own ``image_upload`` precedent:

* :class:`DocumentUploadView` — ``POST`` a multipart file → stored as a
  content-addressed, reference-counted blob (write permission required).
* :class:`DocumentServeView` — ``GET`` a document's binary content, auth-gated.
  The path parameter is a document id, resolved server-side to a blob whose name
  is a validated hex digest, so ``../`` traversal is structurally impossible.

The frontend fetches served documents through HA's signed-path mechanism
(``auth/sign_path``), so an ``<a>``/download works without exposing a token.
"""

from __future__ import annotations

import io as _io
import os
import re
from http import HTTPStatus
from typing import cast
from urllib.parse import quote

from aiohttp import hdrs, web
from homeassistant.core import HomeAssistant
from homeassistant.helpers.http import HomeAssistantView

from .const import DOCUMENT_STORE_KEY, DOMAIN, MAX_DOCS_PER_OBJECT, MAX_NAME_LENGTH
from .helpers import documents as docmod
from .helpers.aggregate import is_object_entry, object_id_for_entry
from .helpers.completion_requirements import MAX_UNATTACHED_PHOTOS_PER_OBJECT, unattached_photo_ids
from .helpers.doc_archive import MAX_ARCHIVE_BYTES, ArchiveTooLarge, async_build_documents_archive_file, import_documents_archive
from .helpers.documents import KIND_FILE, MAX_TAG_LEN, MAX_TAGS
from .helpers.file_kind import GENERIC_TYPE, is_photo, settled_type
from .helpers.permissions import user_can_write
from .helpers.print_pages import print_pages, unpacked_page
from .helpers.upload_form import UploadForm, UploadRefused, async_read_upload_form

UPLOAD_URL = "/api/maintenance_supporter/document/upload"
SERVE_URL = "/api/maintenance_supporter/document/{doc_id}"
EXCERPT_URL = "/api/maintenance_supporter/document/{doc_id}/excerpt"
# Documents archive (ZIP with blobs) — the one export carrying file contents.
DOCS_ARCHIVE_URL = "/api/maintenance_supporter/documents/archive"
# A page to print, left by the panel for whoever cannot open a tab.
PRINT_URL = "/api/maintenance_supporter/print/{page_id}"

# The documents archive is streamed out in pieces of this size.
_ARCHIVE_CHUNK_BYTES = 1024 * 1024

# An upload is spooled a little past what may be kept: the store (a document)
# and the restore (an archive) judge the size and say so in their own words.
_SPOOL_MARGIN_BYTES = 1024 * 1024

# Survives the hass.data[DOMAIN] pop on last-entry unload (see registrar).
_VIEWS_REGISTERED_KEY = f"{DOMAIN}_views_registered"


# MIME types safe to render inline on the HA origin. Anything else (notably
# text/html and image/svg+xml, which can carry active content) is served as an
# opaque attachment so a write-capable user's upload can't become stored XSS.
_INLINE_SAFE_MIMES = frozenset({"application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"})


def _content_disposition(filename: str, *, inline: bool = True) -> str:
    """Build a safe ``Content-Disposition`` header value for ``filename``.

    ``inline`` (PDFs/known-safe images) previews in the browser; otherwise
    ``attachment`` forces a download. A plain ASCII fallback plus the RFC 5987
    ``filename*`` form together handle non-ASCII names without letting quotes or
    control chars break the header.
    """
    # Printable ones only: a tab or an escape character has no place in a
    # header either (review 2026-12-06, M21).
    ascii_name = "".join(c for c in filename if c.isascii() and c.isprintable() and c not in '"\\').strip() or "document"
    kind = "inline" if inline else "attachment"
    return f"{kind}; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(filename)}"


def _get_store(hass: HomeAssistant) -> docmod.DocumentStore:
    """Return the loaded document store. The views outlive the integration
    (Home Assistant cannot unregister them): after its last entry went, a
    document link answered with a KeyError 500 (bug audit 2026-10-16) —
    now a 404."""
    store: docmod.DocumentStore | None = hass.data.get(DOMAIN, {}).get(DOCUMENT_STORE_KEY)
    if store is None:
        raise web.HTTPNotFound
    return store


class DocumentUploadView(HomeAssistantView):
    """Upload a file for a maintenance object (multipart, write-gated)."""

    url = UPLOAD_URL
    name = "api:maintenance_supporter:document:upload"

    def __init__(self, hass: HomeAssistant) -> None:
        """Store the hass reference (the view outlives any single request)."""
        self.hass = hass

    async def post(self, request: web.Request) -> web.Response:
        """Store the uploaded file as a content-addressed blob + metadata.

        Writers may upload anything. Every other signed-in user may upload a
        completion PHOTO — completing is open to them, and a task demanding
        a photo could otherwise not be completed by the household member who
        did the work (bug audit 2026-09-26): an image, tagged exactly
        ``photo``, under the same per-object caps.

        What a file is, its first bytes say (helpers/file_kind), not the
        type its sender names: a photo has to be a picture, and a file is
        stored and served as what it is.
        """
        user = request["hass_user"]
        if user is None:
            return self.json_message("Not authorized", HTTPStatus.FORBIDDEN)
        may_write = user_can_write(self.hass, user)

        def _a_photo_at_most(form: UploadForm, content_type: str) -> None:
            """Asked before the file is read. Whoever may not write may send
            a completion photo and nothing else: an image, tagged ``photo``
            and nothing else. The tag has to come before the file (the panel
            sends it so): with the file first, all of it was spooled before
            the form said what it was (review 2026-12-06, follow-up B7)."""
            if not may_write and not (content_type.startswith("image/") and form.getall("tags") == ["photo"]):
                raise UploadRefused(HTTPStatus.FORBIDDEN, "Not authorized")

        def _what_the_file_is(form: UploadForm) -> None:
            """Asked when the file's first bytes are there. The type was
            the sender's word alone: any file that called itself an image
            passed as a photo, and a web page that called itself a PDF was
            stored as one."""
            kind = settled_type(form.content_type, form.head)
            if not may_write and not is_photo(kind):
                raise UploadRefused(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "A photo has to be a picture")
            # Somebody who may write may keep any file: one that is not
            # what it says is kept as a plain download.
            form.content_type = kind or GENERIC_TYPE

        # The form is read piece by piece: a text field is small or refused,
        # and the file is spooled only for a sender who may send one.
        # request.post() read all of it first, a text field held in memory up
        # to the size of a file, for any signed-in user (review 2026-12-06,
        # H10).
        try:
            form = await async_read_upload_form(
                self.hass,
                request,
                max_file_bytes=docmod.MAX_DOC_BYTES + _SPOOL_MARGIN_BYTES,
                before_file=_a_photo_at_most,
                after_head=_what_the_file_is,
            )
        except UploadRefused as err:
            return self.json_message(err.message, err.status)
        try:
            return await self._put_on_record(form, may_write)
        finally:
            await form.async_close(self.hass)

    async def _put_on_record(self, form: UploadForm, may_write: bool) -> web.Response:
        """Store the upload that was read (the caller closes its file)."""
        entry_id = form.get("entry_id")
        if entry_id is None or form.file is None:
            return self.json_message("entry_id and file are required", HTTPStatus.BAD_REQUEST)
        tags_sent = form.getall("tags")
        # Once more with the whole form: a tag may follow the file.
        if not may_write and not (tags_sent == ["photo"] and form.content_type.startswith("image/")):
            return self.json_message("Not authorized", HTTPStatus.FORBIDDEN)

        entry = self.hass.config_entries.async_get_entry(entry_id)
        if entry is None or not is_object_entry(entry):
            return self.json_message("Object not found", HTTPStatus.NOT_FOUND)

        if not may_write:
            # A non-writer's photos are meant for a completion; a runaway
            # (or hostile) client could otherwise fill any object's document
            # slots with orphans nobody but a writer could remove (bug audit
            # 2026-09-27, R SEC-3). Unattached ones are capped per object —
            # documents/discard_upload and the retention sweep clear them.
            pending = unattached_photo_ids(self.hass, object_id_for_entry(entry), strict=False) or []
            if len(pending) >= MAX_UNATTACHED_PHOTOS_PER_OBJECT:
                return self.json_message(
                    f"At most {MAX_UNATTACHED_PHOTOS_PER_OBJECT} photos per object may wait for a completion",
                    HTTPStatus.CONFLICT,
                )

        # Multipart fields bypass the voluptuous caps of the WS document
        # paths, so cap them here to the SAME limits (title = MAX_NAME_LENGTH,
        # tag = MAX_TAG_LEN): the filename is echoed back in every
        # Content-Disposition header and the title/tags land in the global
        # store verbatim (bug audit 2026-09-12).
        filename = (form.filename or "document")[:MAX_NAME_LENGTH]
        mime = form.content_type

        title = form.get("title")
        if title is not None:
            title = title[:MAX_NAME_LENGTH]
        tags = [t.strip()[:MAX_TAG_LEN] for t in tags_sent if t.strip()][:MAX_TAGS]
        description = form.get("description")

        try:
            # The upload was spooled into a temporary file; the store copies
            # it from there in pieces. Never read() whole: a file can be
            # 100 MB, on a Pi with 1 GB of memory.
            doc = await _get_store(self.hass).async_add_file(
                object_id_for_entry(entry),
                content=form.file,
                filename=filename,
                mime=mime,
                title=title.strip() if title is not None and title.strip() else None,
                tags=tags,
                description=description,
                # A non-writer may only upload completion photos; a writer's
                # complete dialog says so. A photo filed in the Documents
                # section is neither, so the sweep leaves it alone.
                completion_photo=not may_write or form.get("purpose") == "completion",
                # Counted again where the photo is put on record: uploads
                # sent together all pass the check above (review 2026-12-06,
                # H10).
                waiting_photo_cap=None if may_write else MAX_UNATTACHED_PHOTOS_PER_OBJECT,
            )
        except ValueError as err:
            if str(err) == "too_many_waiting_photos":
                return self.json_message(
                    f"At most {MAX_UNATTACHED_PHOTOS_PER_OBJECT} photos per object may wait for a completion",
                    HTTPStatus.CONFLICT,
                )
            if str(err) == "too_many_documents":
                return self.json_message(
                    f"At most {MAX_DOCS_PER_OBJECT} documents per object",
                    HTTPStatus.CONFLICT,
                )
            return self.json_message("File too large", HTTPStatus.REQUEST_ENTITY_TOO_LARGE)

        return self.json(doc)


class DocumentServeView(HomeAssistantView):
    """Serve a stored document's binary content (auth-gated, path-validated)."""

    url = SERVE_URL
    name = "api:maintenance_supporter:document"

    def __init__(self, hass: HomeAssistant) -> None:
        """Store the hass reference (the view outlives any single request)."""
        self.hass = hass

    async def get(self, request: web.Request, doc_id: str) -> web.StreamResponse:
        """Return the blob behind ``doc_id`` (404 for links / missing blobs)."""
        store = _get_store(self.hass)
        doc = store.get(doc_id)
        if doc is None or doc.get("kind") != KIND_FILE:
            return web.Response(status=HTTPStatus.NOT_FOUND)

        try:
            path = store.blob_path(cast(str, doc.get("hash")))
        except (ValueError, TypeError):
            return web.Response(status=HTTPStatus.NOT_FOUND)

        if not await self.hass.async_add_executor_job(path.is_file):
            return web.Response(status=HTTPStatus.NOT_FOUND)

        # Only preview known-safe types inline; serve anything else (text/html,
        # image/svg+xml, unknown) as an opaque attachment so a malicious upload
        # can't execute as script on the HA origin. nosniff blocks sniffing on
        # top of the declared type.
        raw_mime = doc.get("mime") or "application/octet-stream"
        inline_safe = raw_mime in _INLINE_SAFE_MIMES
        # Streamed from disk, never read whole into memory (a file can be
        # 100 MB); range requests come with it, so a PDF viewer can fetch the
        # pages it shows. The explicit Content-Type wins over the guess from
        # the (extension-less) blob name.
        return web.FileResponse(
            path,
            headers={
                hdrs.CONTENT_TYPE: raw_mime if inline_safe else "application/octet-stream",
                hdrs.CONTENT_DISPOSITION: _content_disposition(doc.get("filename") or "document", inline=inline_safe),
                "X-Content-Type-Options": "nosniff",
            },
        )


class DocumentExcerptView(HomeAssistantView):
    """Serve a page range of a stored PDF as its own small PDF (v2.21).

    Backs the task work sheet's "manual excerpt": the documents feature
    stores a per-task page hint (``task_pages``), and this view cuts pages
    ``start .. start+count-1`` out of the attached manual so the user can
    print exactly the relevant section alongside the work sheet. Requires
    ``pypdf`` (a manifest requirement); auth-gated like the serve view and
    reachable through HA's signed-path mechanism.
    """

    url = EXCERPT_URL
    name = "api:maintenance_supporter:document:excerpt"

    def __init__(self, hass: HomeAssistant) -> None:
        """Store the hass reference (the view outlives any single request)."""
        self.hass = hass

    async def get(self, request: web.Request, doc_id: str) -> web.StreamResponse:
        """Return pages ``start``..``start+count-1`` of the blob as a PDF."""
        store = _get_store(self.hass)
        doc = store.get(doc_id)
        if doc is None or doc.get("kind") != KIND_FILE:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        if (doc.get("mime") or "") != "application/pdf":
            return web.Response(status=HTTPStatus.UNSUPPORTED_MEDIA_TYPE)

        try:
            start = int(request.query.get("start", "1"))
            count = int(request.query.get("count", "4"))
        except ValueError:
            return web.Response(status=HTTPStatus.BAD_REQUEST)
        if start < 1 or not 1 <= count <= 20:
            return web.Response(status=HTTPStatus.BAD_REQUEST)

        try:
            path = store.blob_path(cast(str, doc.get("hash")))
        except (ValueError, TypeError):
            return web.Response(status=HTTPStatus.NOT_FOUND)
        if not await self.hass.async_add_executor_job(path.is_file):
            return web.Response(status=HTTPStatus.NOT_FOUND)

        def _extract() -> bytes | None:
            from pypdf import PdfReader, PdfWriter

            # An open file, not the path: pypdf reads a path into memory
            # whole, a file only as far as the pages it needs.
            with path.open("rb") as handle:
                reader = PdfReader(handle)
                total = len(reader.pages)
                if start > total:
                    return None
                writer = PdfWriter()
                for i in range(start - 1, min(start - 1 + count, total)):
                    writer.add_page(reader.pages[i])
                buf = _io.BytesIO()
                writer.write(buf)
                return buf.getvalue()

        try:
            content = await self.hass.async_add_executor_job(_extract)
        except Exception:  # noqa: BLE001 - a damaged PDF must 4xx, not 500-trace
            return web.Response(status=HTTPStatus.UNPROCESSABLE_ENTITY)
        if content is None:
            return web.Response(status=HTTPStatus.BAD_REQUEST)

        filename = f"excerpt-p{start}-{doc.get('filename') or 'document'}"
        return web.Response(
            body=content,
            content_type="application/pdf",
            headers={
                hdrs.CONTENT_DISPOSITION: _content_disposition(filename, inline=True),
                "X-Content-Type-Options": "nosniff",
            },
        )


class DocumentsArchiveView(HomeAssistantView):
    """Export/import the documents archive — a ZIP that carries file BLOBS.

    ``GET`` streams a ZIP (manifest + blobs) for all objects, or a selection
    via ``?entry_ids=a,b``. ``POST`` a ZIP restores blobs + re-attaches
    metadata. Admin-only both ways (it moves file contents in and out).
    """

    url = DOCS_ARCHIVE_URL
    name = "api:maintenance_supporter:documents:archive"

    def __init__(self, hass: HomeAssistant) -> None:
        """Store the hass reference (the view outlives any single request)."""
        self.hass = hass

    def _require_admin(self, request: web.Request) -> bool:
        user = request.get("hass_user")
        return bool(user and user.is_admin)

    async def get(self, request: web.Request) -> web.StreamResponse:
        """Stream the documents archive ZIP (all objects or ?entry_ids=…).

        Written to a temporary file and streamed from there in chunks — the
        whole archive used to be built in memory with no ceiling (bug audit
        2026-09-26). A selection larger than an import accepts is refused
        with 413 and a message saying so.
        """
        if not self._require_admin(request):
            return web.Response(status=HTTPStatus.FORBIDDEN)
        # A 404 once the integration is gone, as the other document views:
        # the answer was an archive with nothing in it, which looks like a
        # backup (review 2026-12-06, L5).
        _get_store(self.hass)

        raw = request.query.get("entry_ids")
        entry_ids = {e for e in raw.split(",") if e} if raw else None
        try:
            path = await async_build_documents_archive_file(self.hass, entry_ids)
        except ArchiveTooLarge as err:
            return self.json_message(str(err), HTTPStatus.REQUEST_ENTITY_TOO_LARGE)

        run = self.hass.async_add_executor_job
        try:
            response = web.StreamResponse(
                headers={
                    hdrs.CONTENT_DISPOSITION: _content_disposition("maintenance-documents.zip", inline=False),
                    "X-Content-Type-Options": "nosniff",
                }
            )
            response.content_type = "application/zip"
            response.content_length = await run(os.path.getsize, path)
            await response.prepare(request)
            handle = await run(open, path, "rb")
            try:
                while chunk := await run(handle.read, _ARCHIVE_CHUNK_BYTES):
                    await response.write(chunk)
            finally:
                await run(handle.close)
            await response.write_eof()
            return response
        finally:
            await run(os.unlink, path)

    async def post(self, request: web.Request) -> web.Response:
        """Restore a documents archive ZIP (blobs + metadata)."""
        if not self._require_admin(request):
            return self.json_message("Not authorized", HTTPStatus.FORBIDDEN)

        try:
            form = await async_read_upload_form(self.hass, request, max_file_bytes=MAX_ARCHIVE_BYTES + _SPOOL_MARGIN_BYTES)
        except UploadRefused as err:
            return self.json_message(err.message, err.status)
        try:
            if form.file is None:
                return self.json_message("file is required", HTTPStatus.BAD_REQUEST)
            # The spooled upload file itself, read in pieces by the restore (F5).
            result = await import_documents_archive(self.hass, form.file)
            if "error" in result:
                return self.json_message(result["error"], HTTPStatus.BAD_REQUEST, message_code=result.get("code"))
            return self.json(result)
        finally:
            await form.async_close(self.hass)


# What a host name in an address may consist of (a port, an IPv6 literal).
_HOST_RE = re.compile(r"[A-Za-z0-9.\-:\[\]]{1,255}")


def _print_page_policy(request: web.Request) -> str:
    """The rights a printed page has: none.

    The page is HTML that a signed-in user sent, served under Home
    Assistant's own address. Served plainly, a script in it would run as
    Home Assistant's own pages do, in the browser of whoever opens the link:
    with their sign-in in reach. ``sandbox`` gives the page an origin of its
    own and runs no script at all; ``default-src 'none'`` loads nothing but
    what is named: the page's own styles, its QR codes (``data:``) and the
    photos it shows, which are signed addresses of this server.

    The server is named twice. ``'self'`` is the rule for it; a browser that
    reads ``'self'`` as the page's own (sandboxed, empty) origin still finds
    the address the request came to.
    """
    sources = ["'self'", "data:"]
    host = request.host
    if request.scheme in ("http", "https") and _HOST_RE.fullmatch(host):
        sources.append(f"{request.scheme}://{host}")
    return "; ".join(
        (
            # A link in the page (a manual, a part's shop) opens as a page
            # of its own would, outside the sandbox.
            "sandbox allow-popups allow-popups-to-escape-sandbox",
            "default-src 'none'",
            f"img-src {' '.join(sources)}",
            "style-src 'unsafe-inline'",
            "base-uri 'none'",
            "form-action 'none'",
            "frame-ancestors 'none'",
        )
    )


class PrintPageView(HomeAssistantView):
    """Serve a page the panel left to be printed (``helpers/print_pages``).

    Reached through a signed address, like a document: the browser that
    Home Assistant's iOS or macOS app hands the link to has no sign-in.
    """

    url = PRINT_URL
    name = "api:maintenance_supporter:print"

    def __init__(self, hass: HomeAssistant) -> None:
        """Store the hass reference (the view outlives any single request)."""
        self.hass = hass

    async def get(self, request: web.Request, page_id: str) -> web.Response:
        """The page, for the one who left it; 404 for anybody else, an
        unknown id and a page whose time is over (no telling which)."""
        user = request["hass_user"]
        body = print_pages(self.hass).get(page_id, user.id)
        if body is None:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        # Kept packed and sent as it is kept: every browser takes gzip. A
        # client that does not say so gets the text.
        packing: dict[str, str] = {}
        if "gzip" in request.headers.get(hdrs.ACCEPT_ENCODING, "").lower():
            packing[hdrs.CONTENT_ENCODING] = "gzip"
        else:
            body = await self.hass.async_add_executor_job(unpacked_page, body)
        return web.Response(
            body=body,
            headers={
                **packing,
                hdrs.CONTENT_TYPE: "text/html; charset=utf-8",
                "Content-Security-Policy": _print_page_policy(request),
                "X-Content-Type-Options": "nosniff",
                # The address carries its signature: kept by no cache, and
                # told to no site a link in the page leads to.
                hdrs.CACHE_CONTROL: "no-store",
                "Referrer-Policy": "no-referrer",
            },
        )


def async_register_document_views(hass: HomeAssistant) -> None:
    """Register the upload + serve views on the HTTP component.

    Guarded outside hass.data[DOMAIN] (which is popped on last-entry unload):
    the views stay mounted on the HTTP app, so a reinstall in the same HA run
    must not add them a second time (journey O1).
    """
    if hass.data.get(_VIEWS_REGISTERED_KEY):
        return
    hass.http.register_view(DocumentUploadView(hass))
    hass.http.register_view(DocumentServeView(hass))
    hass.http.register_view(DocumentExcerptView(hass))
    hass.http.register_view(DocumentsArchiveView(hass))
    hass.http.register_view(PrintPageView(hass))
    hass.data[_VIEWS_REGISTERED_KEY] = True
