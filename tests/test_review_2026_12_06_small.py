"""Review 2026-12-06, four small leftovers.

- L4: a yes/no is no number of days
- L5: the documents archive answers 404 once the integration is gone
- M21: a file name's control characters stay out of the header
- M1: a link is kept without control characters, on every way in
"""

from __future__ import annotations

import io
import zipfile
from typing import Any
from urllib.parse import unquote

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from custom_components.maintenance_supporter.const import CONF_OBJECT, DOCUMENT_STORE_KEY, DOMAIN
from custom_components.maintenance_supporter.helpers import doc_archive
from custom_components.maintenance_supporter.helpers.sanitize import cap_task_fields
from custom_components.maintenance_supporter.helpers.url_safety import stored_link
from custom_components.maintenance_supporter.views import DOCS_ARCHIVE_URL, _content_disposition
from custom_components.maintenance_supporter.websocket.documents import ws_documents_add_link

from .conftest import call_ws_handler, make_global_entry, make_ws_connection, setup_integration
from .test_bug_audit_2026_10_16_t2 import TASK, _live, _setup, _task

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")

BROKEN = "https://example.org/manual\r\nSecond line\t.pdf"
KEPT = "https://example.org/manualSecond line.pdf"

# ─── L4 ─────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("key", ["interval_days", "warning_days"])
@pytest.mark.parametrize("flag", [True, False])
def test_l4_a_yes_or_no_is_no_number_of_days(key: str, flag: bool) -> None:
    """``True`` is an int to Python: it was kept and read as one day."""
    assert key not in cap_task_fields({"name": "Filter", key: flag})


def test_l4_a_number_of_days_is_kept_inside_its_range() -> None:
    assert cap_task_fields({"interval_days": 30, "warning_days": 7}) == {"interval_days": 30, "warning_days": 7}
    assert cap_task_fields({"interval_days": 0, "warning_days": -3}) == {"interval_days": 1, "warning_days": 0}
    assert cap_task_fields({"interval_days": 1, "warning_days": 400}) == {"interval_days": 1, "warning_days": 365}


# ─── L5 ─────────────────────────────────────────────────────────────────────


async def test_l5_no_archive_once_the_integration_is_gone(hass: HomeAssistant, hass_client: ClientSessionGenerator) -> None:
    """The view outlives the integration. Without the store it answered 200
    with an archive that held a manifest and nothing else."""
    g = make_global_entry(hass)
    await setup_integration(hass, g)
    client = await hass_client()
    resp = await client.get(DOCS_ARCHIVE_URL)
    assert resp.status == 200
    with zipfile.ZipFile(io.BytesIO(await resp.read())) as zf:
        assert doc_archive.MANIFEST_NAME in zf.namelist()

    assert await hass.config_entries.async_unload(g.entry_id)
    await hass.async_block_till_done()
    assert DOCUMENT_STORE_KEY not in hass.data.get(DOMAIN, {})
    resp = await client.get(DOCS_ARCHIVE_URL)
    assert resp.status == 404


# ─── M21 ────────────────────────────────────────────────────────────────────


def test_m21_a_file_names_control_characters_stay_out_of_the_header() -> None:
    name = "ma\x00nu\tal\x1b\x7f \"2026\".pdf"
    header = _content_disposition(name)
    assert header.startswith('inline; filename="manual 2026.pdf"; filename*=UTF-8\'\''), header
    assert all(32 <= ord(ch) < 127 for ch in header), header
    # The full name still travels, in the encoded form.
    assert unquote(header.split("filename*=UTF-8''")[1]) == name


def test_m21_a_plain_name_is_as_before() -> None:
    assert _content_disposition("Boiler manual (v2).pdf", inline=False).startswith('attachment; filename="Boiler manual (v2).pdf";')
    assert _content_disposition("\r\n\t").startswith('inline; filename="document";')


# ─── M1 ─────────────────────────────────────────────────────────────────────


def test_m1_a_link_is_kept_without_control_characters() -> None:
    assert stored_link(f"  {BROKEN}\n") == KEPT
    assert stored_link("obsidian://open?vault=Home&file=Boiler manual") == "obsidian://open?vault=Home&file=Boiler manual"
    # Nothing a browser keeps is taken out: a joiner inside a name, a
    # no-break space.
    family = "https://example.org/\U0001f468" + chr(0x200D) + "\U0001f469" + chr(0xA0) + "x"
    assert stored_link(family) == family
    assert stored_link("\x00\x1f\x7f \t") == ""


def _store(hass: HomeAssistant) -> Any:
    return hass.data[DOMAIN][DOCUMENT_STORE_KEY]


async def test_m1_a_new_link_is_stored_as_it_is_kept(hass: HomeAssistant) -> None:
    entry = await _setup(hass, {TASK: _task()})
    add = {"type": "maintenance_supporter/documents/add_link", "entry_id": entry.entry_id}

    conn = make_ws_connection()
    await call_ws_handler(ws_documents_add_link, hass, conn, {"id": 1, **add, "url": BROKEN})
    assert conn.send_error.call_count == 0
    assert conn.send_result.call_args[0][1]["url"] == KEPT
    object_id = _live(hass, entry).data[CONF_OBJECT]["id"]
    assert [d["url"] for d in _store(hass).for_object(object_id)] == [KEPT]

    # What is left after the cleaning is what is judged.
    for refused in ("\r\n\t", "java\tscript:alert(1)", "\x00manual.pdf"):
        conn = make_ws_connection()
        await call_ws_handler(ws_documents_add_link, hass, conn, {"id": 2, **add, "url": refused})
        assert conn.send_error.call_args[0][1] == "invalid_url", refused
    assert len(_store(hass).for_object(object_id)) == 1


async def test_m1_an_imported_link_is_stored_as_it_is_kept(hass: HomeAssistant) -> None:
    entry = await _setup(hass, {TASK: _task()})
    object_id = _live(hass, entry).data[CONF_OBJECT]["id"]
    created = await _store(hass).async_import_documents(object_id, [{"kind": "weblink", "url": BROKEN, "title": "Manual"}])
    assert created == 1
    assert [d["url"] for d in _store(hass).for_object(object_id)] == [KEPT]


def test_m1_a_second_restore_knows_the_link_again() -> None:
    """The restore leaves out what the object already holds, by the address
    for a link: the manifest's address with its line break is the kept one."""
    assert doc_archive._doc_key({"kind": "weblink", "url": BROKEN}) == doc_archive._doc_key({"kind": "weblink", "url": KEPT})
    assert doc_archive._doc_key({"kind": "weblink", "url": KEPT}) != doc_archive._doc_key({"kind": "weblink", "url": KEPT + "x"})
    # A file's identity is its content, untouched.
    assert doc_archive._doc_key({"kind": "file", "hash": " ab\t"}) == ("file", " ab\t")
    assert doc_archive._doc_key({"kind": "weblink", "url": ["x"]}) == ("weblink", None)


async def test_m1_links_txt_has_one_line_per_title_and_address(hass: HomeAssistant) -> None:
    """A link stored by an earlier version keeps its line break in the store:
    the list for people is written without it."""
    entry = await _setup(hass, {TASK: _task()})
    object_id = _live(hass, entry).data[CONF_OBJECT]["id"]
    store = _store(hass)
    doc = await store.async_add_weblink(object_id, url="https://example.org/a", title="Wiring\ndiagram")
    store.documents[doc["id"]]["url"] = "https://example.org/a\r\nb"  # as an earlier version stored it
    await store.async_add_weblink(object_id, url="https://example.org/c", title="Parts  list")

    path = await doc_archive.async_build_documents_archive_file(hass, None)
    try:
        with zipfile.ZipFile(path) as zf:
            links = next(n for n in zf.namelist() if n.endswith(doc_archive.LINKS_NAME))
            text = zf.read(links).decode("utf-8")
    finally:
        await hass.async_add_executor_job(__import__("os").unlink, path)
    assert sorted(block.split("\n") for block in text.strip().split("\n\n")) == [
        ["Parts list", "https://example.org/c"],
        ["Wiring diagram", "https://example.org/a b"],
    ]
