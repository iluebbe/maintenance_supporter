"""WebSocket handler that takes a page to print (``helpers/print_pages``)."""

from __future__ import annotations

import base64
import binascii
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from ..const import DOMAIN
from ..helpers.print_pages import (
    MAX_PAGE_BYTES,
    PAGE_SECONDS,
    NotAPage,
    PageTooLarge,
    checked_page,
    packed_page,
    print_pages,
)

#: The longest base64 text of a packed page (four characters for three bytes).
_MAX_GZIP_TEXT = (MAX_PAGE_BYTES + 2) // 3 * 4


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/print/stash",
        # One of the two. The page as text: a character is one to four
        # bytes, so nothing longer than the size in bytes can fit, and the
        # store counts the bytes.
        vol.Exclusive("html", "page"): vol.All(str, vol.Length(min=1, max=MAX_PAGE_BYTES)),
        # The page packed by the panel (gzip), as base64: a sheet of QR
        # codes is larger than a message may be, and packs to a tenth.
        vol.Exclusive("gzip", "page"): vol.All(str, vol.Length(min=1, max=_MAX_GZIP_TEXT)),
    }
)
@websocket_api.async_response
async def ws_stash_print_page(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Keep a page the panel built, for the browser to fetch and print.

    For anybody signed in, like the pages themselves: a work sheet is
    printed by whoever does the work. The page comes back to its sender
    only, without any right (``views.PrintPageView``).
    """
    try:
        if "gzip" in msg:
            try:
                sent = base64.b64decode(msg["gzip"], validate=True)
            except (binascii.Error, ValueError) as err:
                raise NotAPage from err
            body = await hass.async_add_executor_job(checked_page, sent)
        elif "html" in msg:
            body = await hass.async_add_executor_job(packed_page, msg["html"])
        else:
            raise NotAPage
        page_id = print_pages(hass).put(connection.user.id, body)
    except PageTooLarge:
        connection.send_error(msg["id"], "page_too_large", "The page is too large to be kept for printing")
        return
    except NotAPage:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, "html, or gzip as base64 of a gzip stream, is required")
        return
    connection.send_result(msg["id"], {"page_id": page_id, "expires_in": PAGE_SECONDS})
