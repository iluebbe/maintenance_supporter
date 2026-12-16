"""A page to print, for whoever cannot open a tab (migration plan, phase 3).

Home Assistant's iOS and macOS apps give a page no window: the work sheet,
the report, the booklet and the QR sheets, built in the browser and opened
in a new tab, could not be printed there (#299; review 2026-12-06, L7f).
The panel leaves such a page with the server for a few minutes and offers a
signed link to it (``helpers/print_pages``, ``views.PrintPageView``).

The page is HTML a signed-in user sent, served under Home Assistant's own
address: what these tests hold is that it comes back to its sender only, has
no right at all there, and that the memory it takes is bounded.
"""

from __future__ import annotations

import base64
import gzip
import os
import random
import zlib
from typing import Any
from unittest.mock import MagicMock

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator, WebSocketGenerator

from custom_components.maintenance_supporter.helpers import print_pages as pp
from custom_components.maintenance_supporter.helpers.print_pages import (
    MAX_PAGE_BYTES,
    MAX_PAGE_UNPACKED_BYTES,
    MAX_PAGES_PER_USER,
    MAX_TOTAL_BYTES,
    PAGE_SECONDS,
    NotAPage,
    PageTooLarge,
    PrintPages,
    checked_page,
    packed_page,
    print_pages,
    unpacked_page,
)
from custom_components.maintenance_supporter.views import PRINT_URL, _print_page_policy

from .conftest import call_ws_handler, make_global_entry, make_ws_connection, setup_integration

PAGE = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Work sheet</title></head><body><h1>Entkalken</h1><script>alert(1)</script></body></html>'


class _Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


# ─── the waiting pages ───────────────────────────────────────────────────────


def _p(html: str) -> bytes:
    return packed_page(html)


def test_a_page_comes_back_to_the_one_who_left_it() -> None:
    pages = PrintPages()
    page_id = pages.put("anna", _p(PAGE))
    kept = pages.get(page_id, "anna")
    assert kept is not None and unpacked_page(kept) == PAGE.encode()
    assert pages.get(page_id, "ben") is None
    assert pages.get("not-an-id", "anna") is None
    assert pages.get("", "anna") is None
    # Fetched more than once: a browser asks again when the page is reloaded.
    assert pages.get(page_id, "anna") == kept


def test_an_id_cannot_be_guessed() -> None:
    pages = PrintPages()
    ids = {pages.put(f"user-{n}", _p(PAGE)) for n in range(50)}
    assert len(ids) == 50 and all(len(page_id) >= 32 for page_id in ids)


def test_a_page_waits_as_long_as_its_address_is_signed() -> None:
    clock = _Clock()
    pages = PrintPages(clock)
    page_id = pages.put("anna", _p(PAGE))
    clock.now += PAGE_SECONDS - 1
    assert pages.get(page_id, "anna") is not None
    clock.now += 1
    assert pages.get(page_id, "anna") is None
    assert len(pages) == 0 and pages.total_bytes == 0


def _noise(chars: int) -> str:
    """Text that does not pack: letters drawn at random from 64."""
    return base64.b64encode(random.Random(3).randbytes(chars * 3 // 4 + 3)).decode()[:chars]


def test_a_page_has_a_size_packed_and_a_size_unpacked() -> None:
    # Unpacked, counted in bytes: two bytes a character fill it with half
    # as many characters.
    assert len(packed_page("x" * MAX_PAGE_UNPACKED_BYTES)) < 64 * 1024
    with pytest.raises(PageTooLarge):
        packed_page("x" * (MAX_PAGE_UNPACKED_BYTES + 1))
    with pytest.raises(PageTooLarge):
        packed_page("ä" * (MAX_PAGE_UNPACKED_BYTES // 2 + 1))
    # Packed: a page within the size unpacked that does not pack.
    with pytest.raises(PageTooLarge):
        packed_page(_noise(MAX_PAGE_BYTES * 3 // 2))
    # And the shelf takes nothing larger, whoever packed it.
    pages = PrintPages()
    assert pages.put("anna", os.urandom(MAX_PAGE_BYTES))
    with pytest.raises(PageTooLarge):
        pages.put("anna", os.urandom(MAX_PAGE_BYTES + 1))
    assert len(pages) == 1


def test_a_sheet_of_two_hundred_qr_codes_is_kept() -> None:
    """A QR code is 29 kB of drawing (measured on a real instance): the two
    hundred a batch may hold are six megabytes, and a tenth of that packed.
    Kept as text under the same limit, a sheet of seventy was refused."""
    code = '<svg viewBox="0 0 65 65"><path d="' + " ".join(f"M{n % 61 + 2},{n // 61 + 2}h1v1h-1z" for n in range(1850)) + '"/></svg>'
    assert 24_000 < len(code) < 34_000
    sheet = "<!DOCTYPE html><html><body>" + "".join(f'<div class="cell">{code}<p>Object {n}</p></div>' for n in range(200)) + "</body></html>"
    assert len(sheet) > 2 * MAX_PAGE_BYTES
    body = packed_page(sheet)
    assert len(body) < MAX_PAGE_BYTES // 2
    assert checked_page(body) == body and unpacked_page(body) == sheet.encode()


def test_a_page_that_comes_packed_is_looked_at() -> None:
    body = gzip.compress(PAGE.encode())
    assert checked_page(body) == body
    for no_page in (b"", b"<p>plain</p>", PAGE.encode(), body[:-5], body[: len(body) // 2], body + b"more", b"\x1f\x8b" + b"\x00" * 30):
        with pytest.raises(NotAPage):
            checked_page(no_page)
    # Up to the size unpacked, and not a byte more.
    assert checked_page(gzip.compress(b"x" * MAX_PAGE_UNPACKED_BYTES))
    with pytest.raises(PageTooLarge):
        checked_page(gzip.compress(b"x" * (MAX_PAGE_UNPACKED_BYTES + 1)))
    with pytest.raises(PageTooLarge):
        checked_page(os.urandom(MAX_PAGE_BYTES + 1))


def test_a_stream_made_to_unpack_to_gigabytes_costs_what_a_page_costs() -> None:
    """Looked at piece by piece and only as far as a page may reach: the
    rest of it is never unpacked."""
    import time
    import tracemalloc

    # 1 GB of zeros is one megabyte packed. Packed piece by piece: the test
    # holds no gigabyte either.
    packer = zlib.compressobj(9, wbits=31)
    piece = b"\x00" * (1024 * 1024)
    bomb = b"".join(packer.compress(piece) for _ in range(1024)) + packer.flush()
    assert len(bomb) < MAX_PAGE_BYTES
    tracemalloc.start()
    started = time.perf_counter()
    with pytest.raises(PageTooLarge):
        checked_page(bomb)
    took = time.perf_counter() - started
    _now, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    assert peak < 3 * MAX_PAGE_UNPACKED_BYTES, f"{peak / 1e6:.0f} MB held"
    assert took < 5.0


def test_a_user_has_a_few_pages_and_the_oldest_makes_room() -> None:
    pages = PrintPages()
    mine = [pages.put("anna", _p(f"<p>{n}</p>")) for n in range(MAX_PAGES_PER_USER + 2)]
    other = pages.put("ben", _p("<p>ben</p>"))
    assert [pages.get(page_id, "anna") is not None for page_id in mine] == [False, False] + [True] * MAX_PAGES_PER_USER
    assert pages.get(other, "ben") is not None
    assert len(pages) == MAX_PAGES_PER_USER + 1


def test_all_pages_together_have_a_size() -> None:
    """Any signed-in user may leave pages: many users, or many sign-ins of
    one, do not add up past the limit."""
    pages = PrintPages()
    big = os.urandom(MAX_PAGE_BYTES)
    ids = [pages.put(f"user-{n}", big) for n in range(MAX_TOTAL_BYTES // MAX_PAGE_BYTES + 3)]
    assert pages.total_bytes <= MAX_TOTAL_BYTES
    assert len(pages) == MAX_TOTAL_BYTES // MAX_PAGE_BYTES
    # The newest are kept.
    assert pages.get(ids[-1], f"user-{len(ids) - 1}") is not None
    assert pages.get(ids[0], "user-0") is None


def test_pages_whose_time_is_over_make_room_first() -> None:
    clock = _Clock()
    pages = PrintPages(clock)
    for n in range(MAX_PAGES_PER_USER):
        pages.put("anna", _p(f"<p>{n}</p>"))
    clock.now += PAGE_SECONDS
    pages.put("ben", _p("<p>ben</p>"))
    assert len(pages) == 1


def test_an_instance_has_one_shelf(hass: HomeAssistant) -> None:
    assert print_pages(hass) is print_pages(hass)
    assert isinstance(print_pages(hass), PrintPages)


def test_the_page_lives_as_long_as_a_signed_document_address() -> None:
    """document-url.ts signs a document's address for 300 seconds; the page
    shows its photos by such addresses."""
    assert PAGE_SECONDS == 300
    assert MAX_PAGE_BYTES * MAX_PAGES_PER_USER <= MAX_TOTAL_BYTES
    # A WebSocket message ends at 4 MB, and JSON doubles a quote.
    assert MAX_PAGE_BYTES <= 2 * 1024 * 1024


# ─── leaving a page, and fetching it ─────────────────────────────────────────


async def _ready(hass: HomeAssistant) -> None:
    """The integration, and Home Assistant's command that signs an address."""
    assert await async_setup_component(hass, "auth", {})
    await setup_integration(hass, make_global_entry(hass))


async def _stash(ws: Any, html: str, msg_id: int = 1) -> dict[str, Any]:
    await ws.send_json({"id": msg_id, "type": "maintenance_supporter/print/stash", "html": html})
    answer: dict[str, Any] = await ws.receive_json()
    return answer


async def _signed(ws: Any, path: str, msg_id: int = 50) -> str:
    await ws.send_json({"id": msg_id, "type": "auth/sign_path", "path": path, "expires": 60})
    answer = await ws.receive_json()
    assert answer["success"], answer
    signed: str = answer["result"]["path"]
    return signed


async def test_a_left_page_is_fetched_by_its_signed_address(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_client_no_auth: ClientSessionGenerator
) -> None:
    await _ready(hass)
    ws = await hass_ws_client(hass)
    answer = await _stash(ws, PAGE)
    assert answer["success"], answer
    page_id = answer["result"]["page_id"]
    assert answer["result"] == {"page_id": page_id, "expires_in": PAGE_SECONDS}

    # The browser the app hands the link to: no sign-in, only the address.
    browser = await hass_client_no_auth()
    path = PRINT_URL.format(page_id=page_id)
    assert (await browser.get(path)).status == 401
    resp = await browser.get(await _signed(ws, path))
    assert resp.status == 200
    assert await resp.text() == PAGE
    # Sent as it is kept; the browser unpacks it.
    assert resp.headers["Content-Encoding"] == "gzip"
    assert resp.headers["Content-Type"] == "text/html; charset=utf-8"
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["Cache-Control"] == "no-store"
    assert resp.headers["Referrer-Policy"] == "no-referrer"


async def test_the_page_has_no_right_under_home_assistants_address(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_client_no_auth: ClientSessionGenerator
) -> None:
    """It is HTML a signed-in user sent. A script in it would run as Home
    Assistant's own pages do, in the browser of whoever opens the link."""
    await _ready(hass)
    ws = await hass_ws_client(hass)
    page_id = (await _stash(ws, PAGE))["result"]["page_id"]
    browser = await hass_client_no_auth()
    resp = await browser.get(await _signed(ws, PRINT_URL.format(page_id=page_id)))
    policy = dict(part.strip().split(" ", 1) for part in resp.headers["Content-Security-Policy"].split(";"))
    # An origin of its own, and no script: neither is allowed back in.
    assert policy["sandbox"].split() == ["allow-popups", "allow-popups-to-escape-sandbox"]
    assert policy["default-src"] == "'none'"
    assert "script-src" not in policy and "connect-src" not in policy
    assert policy["base-uri"] == "'none'" and policy["form-action"] == "'none'" and policy["frame-ancestors"] == "'none'"
    # Its own styles, its QR codes and the photos of this server.
    assert policy["style-src"] == "'unsafe-inline'"
    images = policy["img-src"].split()
    assert images[:2] == ["'self'", "data:"] and len(images) == 3
    assert images[2] == f"http://{resp.url.host}:{resp.url.port}"


@pytest.mark.parametrize(
    ("scheme", "host", "named"),
    [
        ("https", "ha.example.org", "https://ha.example.org"),
        ("http", "192.168.1.20:8123", "http://192.168.1.20:8123"),
        ("http", "[fd00::1]:8123", "http://[fd00::1]:8123"),
        # A Host header is the sender's word: nothing of it becomes a rule.
        ("https", "ha.example.org; script-src *", None),
        ("https", "ha.example.org 'unsafe-inline'", None),
        ("https", "a,b", None),
        ("https", "", None),
        ("javascript", "ha.example.org", None),
    ],
)
def test_only_a_plain_address_is_named_in_the_policy(scheme: str, host: str, named: str | None) -> None:
    request = MagicMock(scheme=scheme, host=host)
    policy = _print_page_policy(request)
    assert policy.count(";") == 6
    images = next(part.strip() for part in policy.split(";") if part.strip().startswith("img-src"))
    assert images == "img-src 'self' data:" + (f" {named}" if named else "")


async def test_nobody_else_gets_the_page(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_client: ClientSessionGenerator,
    hass_client_no_auth: ClientSessionGenerator,
    hass_read_only_access_token: str,
) -> None:
    await _ready(hass)
    owner = await hass_ws_client(hass)
    page_id = (await _stash(owner, PAGE))["result"]["page_id"]
    path = PRINT_URL.format(page_id=page_id)

    # Another user, signed in and with an address signed by themselves.
    other_ws = await hass_ws_client(hass, hass_read_only_access_token)
    browser = await hass_client_no_auth()
    assert (await browser.get(await _signed(other_ws, path))).status == 404
    other = await hass_client(hass_read_only_access_token)
    assert (await other.get(path)).status == 404
    # An id that names nothing reads the same.
    assert (await browser.get(await _signed(owner, PRINT_URL.format(page_id="nothing"), 51))).status == 404
    # The owner, also by their sign-in.
    assert (await (await hass_client()).get(path)).status == 200


async def test_anybody_signed_in_may_leave_a_page(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_client_no_auth: ClientSessionGenerator, hass_read_only_access_token: str
) -> None:
    """A work sheet is printed by whoever does the work."""
    await _ready(hass)
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    answer = await _stash(ws, PAGE)
    assert answer["success"], answer
    browser = await hass_client_no_auth()
    resp = await browser.get(await _signed(ws, PRINT_URL.format(page_id=answer["result"]["page_id"])))
    assert resp.status == 200 and await resp.text() == PAGE


async def test_a_client_that_takes_no_gzip_gets_the_text(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_client_no_auth: ClientSessionGenerator
) -> None:
    await _ready(hass)
    ws = await hass_ws_client(hass)
    page_id = (await _stash(ws, PAGE))["result"]["page_id"]
    browser = await hass_client_no_auth()
    resp = await browser.get(await _signed(ws, PRINT_URL.format(page_id=page_id)), headers={"Accept-Encoding": "identity"})
    assert resp.status == 200 and "Content-Encoding" not in resp.headers
    assert await resp.read() == PAGE.encode()
    assert "sandbox" in resp.headers["Content-Security-Policy"]


async def _stash_packed(ws: Any, body: bytes | str, msg_id: int = 1) -> dict[str, Any]:
    text = body if isinstance(body, str) else base64.b64encode(body).decode()
    await ws.send_json({"id": msg_id, "type": "maintenance_supporter/print/stash", "gzip": text})
    answer: dict[str, Any] = await ws.receive_json()
    return answer


async def test_the_panel_sends_a_page_packed(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_client_no_auth: ClientSessionGenerator
) -> None:
    """A sheet of QR codes is larger than a message may be: three megabytes
    of page arrive as a few kilobytes and come back whole."""
    await _ready(hass)
    ws = await hass_ws_client(hass)
    sheet = "<!DOCTYPE html><html><body>" + '<svg><path d="M2,2h1v1h-1z"/></svg>ä' * 90_000 + "</body></html>"
    assert len(sheet.encode()) > 3 * 1024 * 1024
    answer = await _stash_packed(ws, gzip.compress(sheet.encode()))
    assert answer["success"], answer
    browser = await hass_client_no_auth()
    resp = await browser.get(await _signed(ws, PRINT_URL.format(page_id=answer["result"]["page_id"])))
    assert resp.status == 200 and resp.headers["Content-Encoding"] == "gzip"
    assert await resp.text() == sheet


async def test_what_comes_packed_and_is_no_page_is_refused(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    await _ready(hass)
    ws = await hass_ws_client(hass)
    packed = gzip.compress(PAGE.encode())
    refused = {
        "no base64": "not base64 at all!",
        "no gzip": base64.b64encode(PAGE.encode()).decode(),
        "cut short": base64.b64encode(packed[:-6]).decode(),
        "something after it": base64.b64encode(packed + b"x").decode(),
    }
    for n, (what, text) in enumerate(refused.items(), start=1):
        answer = await _stash_packed(ws, text, n)
        assert not answer["success"] and answer["error"]["code"] == "invalid_format", what
    # Made to unpack to more than a page may be.
    bomb = await _stash_packed(ws, gzip.compress(b"\x00" * (MAX_PAGE_UNPACKED_BYTES + 1)), 10)
    assert not bomb["success"] and bomb["error"]["code"] == "page_too_large"
    # One of the two, not both and not neither.
    await ws.send_json({"id": 11, "type": "maintenance_supporter/print/stash", "html": PAGE, "gzip": base64.b64encode(packed).decode()})
    assert (await ws.receive_json())["error"]["code"] == "invalid_format"
    await ws.send_json({"id": 12, "type": "maintenance_supporter/print/stash"})
    assert (await ws.receive_json())["error"]["code"] == "invalid_format"
    assert len(print_pages(hass)) == 0


async def test_a_page_too_large_is_refused(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    await _ready(hass)
    from custom_components.maintenance_supporter.websocket.print_pages import ws_stash_print_page

    # Text within the count of characters that does not pack into what is
    # kept: letters at random from twenty thousand, three bytes each. (Not
    # over the wire: the test client writes such a letter as six bytes.)
    rnd = random.Random(5)
    noise = "".join(map(chr, rnd.choices(range(0x4E00, 0x9F00), k=MAX_PAGE_BYTES)))
    conn = make_ws_connection()
    await call_ws_handler(ws_stash_print_page, hass, conn, {"id": 9, "type": "maintenance_supporter/print/stash", "html": noise})
    assert conn.send_error.call_args.args[:2] == (9, "page_too_large") and not conn.send_result.called

    ws = await hass_ws_client(hass)
    empty = await _stash(ws, "", 2)
    assert not empty["success"] and empty["error"]["code"] == "invalid_format"
    no_text = await ws.send_json({"id": 3, "type": "maintenance_supporter/print/stash", "html": ["<p>"]})
    assert no_text is None
    assert (await ws.receive_json())["error"]["code"] == "invalid_format"
    assert len(print_pages(hass)) == 0


async def test_the_schema_stops_a_page_before_it_is_looked_at(hass: HomeAssistant) -> None:
    from custom_components.maintenance_supporter.websocket.print_pages import ws_stash_print_page

    schema: Any = ws_stash_print_page._ws_schema  # type: ignore[attr-defined]
    import voluptuous as vol

    with pytest.raises(vol.Invalid):
        schema({"id": 1, "type": "maintenance_supporter/print/stash", "html": "x" * (MAX_PAGE_BYTES + 1)})
    assert schema({"id": 1, "type": "maintenance_supporter/print/stash", "html": "x" * MAX_PAGE_BYTES})
    assert pp.MAX_PAGE_BYTES == MAX_PAGE_BYTES
    # A packed page of the full size fits as base64, and nothing longer.
    full = base64.b64encode(b"x" * MAX_PAGE_BYTES).decode()
    assert schema({"id": 1, "type": "maintenance_supporter/print/stash", "gzip": full})
    with pytest.raises(vol.Invalid):
        schema({"id": 1, "type": "maintenance_supporter/print/stash", "gzip": full + "AAAA"})
    # Base64 of the largest page and its JSON frame stay under the four
    # megabytes a WebSocket message of Home Assistant may have.
    assert len(full) + 200 < 4 * 1024 * 1024


def test_the_panel_knows_the_size_a_page_may_have() -> None:
    """document-url.ts does not send a page the server would refuse."""
    import re
    from pathlib import Path

    src = (Path(__file__).parent.parent / "custom_components/maintenance_supporter/frontend-src/helpers/document-url.ts").read_text(encoding="utf-8")
    found = re.search(r"export const PRINT_PAGE_MAX_BYTES = ([\d\s*]+);", src)
    assert found, "PRINT_PAGE_MAX_BYTES not found in document-url.ts"
    value = 1
    for factor in found.group(1).split("*"):
        value *= int(factor.strip())
    assert value == MAX_PAGE_BYTES
    unpacked = re.search(r"export const PRINT_PAGE_MAX_UNPACKED_BYTES = ([\d\s*]+);", src)
    assert unpacked, "PRINT_PAGE_MAX_UNPACKED_BYTES not found in document-url.ts"
    value = 1
    for factor in unpacked.group(1).split("*"):
        value *= int(factor.strip())
    assert value == MAX_PAGE_UNPACKED_BYTES
    # And it signs a document's address for as long as a page is kept.
    assert re.search(r"const SIGNED_SECONDS = (\d+);", src).group(1) == str(PAGE_SECONDS)  # type: ignore[union-attr]
