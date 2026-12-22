"""Pages to print, kept for a few minutes for whoever cannot open a tab.

The work sheet, the report, the service booklet and the QR sheets are pages
the panel builds in the browser and opens in a new tab. Home Assistant's iOS
and macOS apps give a page no window: they hand the *address* of a new one to
the browser, and a page that exists only in the panel's memory has none the
browser could use. The print buttons did nothing there (#299, review
2026-12-06, L7f).

So the panel leaves such a page here and offers a link to it: a signed
address under Home Assistant's own API, which the browser opens like any
other. The page is kept in memory only, for :data:`PAGE_SECONDS`, and given
back only through an address signed for the one who left it, so to whoever
holds that address (``views.PrintPageView``, which also
takes every right from the page: it is text a signed-in user sent).

A page is kept and sent packed (gzip). A sheet of QR codes is the large
one: a code is 29 kB of drawing, a household's two hundred are six megabytes,
more than a WebSocket message takes (four) and more than is worth keeping,
and they pack to a tenth. The panel packs the page where the browser can
(``CompressionStream``); a page that comes as text is packed here.

Bounded on every side, as it is memory any signed-in user may fill: a page
has a size, packed and unpacked, a user a number of pages, and all of them
together a size; the oldest make room.

Nothing of Home Assistant at run time: a clock and a dictionary.
"""

from __future__ import annotations

import gzip
import secrets
import time
import zlib
from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, cast

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

#: Outside ``hass.data[DOMAIN]``, which goes with the last entry: the view
#: that serves the pages stays on the HTTP app.
_KEY = "maintenance_supporter_print_pages"

#: The largest page as it is kept and sent: packed. A WebSocket message
#: ends at four megabytes, and the panel sends the packed page as base64.
MAX_PAGE_BYTES = 2 * 1024 * 1024
#: The largest page unpacked, in bytes of UTF-8: what the browser that opens
#: the link has to hold. Two hundred QR codes with their labels are six.
MAX_PAGE_UNPACKED_BYTES = 16 * 1024 * 1024
#: Pages one user has waiting. A person prints one at a time.
MAX_PAGES_PER_USER = 3
#: All waiting pages together.
MAX_TOTAL_BYTES = 8 * 1024 * 1024
#: How long a page waits: as long as the signature of its address and of the
#: photos it shows (document-url.ts SIGNED_SECONDS).
PAGE_SECONDS = 300


class PageTooLarge(ValueError):
    """A page over :data:`MAX_PAGE_BYTES` packed or over
    :data:`MAX_PAGE_UNPACKED_BYTES` unpacked."""


class NotAPage(ValueError):
    """Bytes that are no gzip stream, or one that ends early."""


def packed_page(html: str) -> bytes:
    """``html`` as it is kept. Work for a worker: a few megabytes of text
    take a tenth of a second to pack. Raises :class:`PageTooLarge`."""
    plain = html.encode("utf-8", "replace")
    if len(plain) > MAX_PAGE_UNPACKED_BYTES:
        raise PageTooLarge
    # mtime 0: the same page packs to the same bytes.
    body = gzip.compress(plain, compresslevel=6, mtime=0)
    if len(body) > MAX_PAGE_BYTES:
        raise PageTooLarge
    return body


def checked_page(body: bytes) -> bytes:
    """A page that came packed, seen to be one: a whole gzip stream that
    unpacks to no more than a page may be. Unpacked piece by piece and only
    as far as the limit, so a stream made to unpack to gigabytes costs what
    a page costs. Work for a worker. Raises :class:`PageTooLarge` and
    :class:`NotAPage`."""
    if len(body) > MAX_PAGE_BYTES:
        raise PageTooLarge
    unpacker = zlib.decompressobj(wbits=31)
    room = MAX_PAGE_UNPACKED_BYTES
    rest = body
    try:
        while rest:
            room -= len(unpacker.decompress(rest, room + 1))
            if room < 0:
                raise PageTooLarge
            rest = unpacker.unconsumed_tail
    except zlib.error as err:
        raise NotAPage from err
    if not unpacker.eof or unpacker.unused_data:
        raise NotAPage
    return body


def unpacked_page(body: bytes) -> bytes:
    """A kept page as text again, for a client that takes no gzip."""
    return gzip.decompress(body)


@dataclass(slots=True, frozen=True)
class _Page:
    user_id: str
    body: bytes
    ends: float


class PrintPages:
    """The waiting pages, oldest first."""

    def __init__(self, now: Callable[[], float] = time.monotonic) -> None:
        self._now = now
        self._pages: dict[str, _Page] = {}

    def __len__(self) -> int:
        return len(self._pages)

    @property
    def total_bytes(self) -> int:
        return sum(len(page.body) for page in self._pages.values())

    def sweep(self) -> None:
        """Forget the pages whose time is over."""
        now = self._now()
        for page_id in [page_id for page_id, page in self._pages.items() if page.ends <= now]:
            del self._pages[page_id]

    def put(self, user_id: str, body: bytes) -> str:
        """Keep a packed page (:func:`packed_page`, :func:`checked_page`)
        for ``user_id``; the id it is fetched under.

        Raises :class:`PageTooLarge`. The id is the only way to the page and
        cannot be guessed (192 random bits).
        """
        if len(body) > MAX_PAGE_BYTES:
            raise PageTooLarge
        self.sweep()
        own = [page_id for page_id, page in self._pages.items() if page.user_id == user_id]
        for page_id in own[: max(0, len(own) - MAX_PAGES_PER_USER + 1)]:
            del self._pages[page_id]
        # A dict keeps the order of arrival: the first is the oldest.
        while self._pages and self.total_bytes + len(body) > MAX_TOTAL_BYTES:
            del self._pages[next(iter(self._pages))]
        page_id = secrets.token_urlsafe(24)
        self._pages[page_id] = _Page(user_id, body, self._now() + PAGE_SECONDS)
        return page_id

    def get(self, page_id: str, user_id: str) -> bytes | None:
        """The page ``user_id`` left under ``page_id``, packed, while it
        waits."""
        self.sweep()
        page = self._pages.get(page_id)
        if page is None or page.user_id != user_id:
            return None
        return page.body


def print_pages(hass: HomeAssistant) -> PrintPages:
    """This instance's waiting pages."""
    return cast(PrintPages, hass.data.setdefault(_KEY, PrintPages()))
