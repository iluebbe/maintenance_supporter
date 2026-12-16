"""The documents archive gives an object as many documents as an upload does
(migration plan, phase 3; deferred from the review 2026-12-06, L5b).

An upload, a new link and the JSON import stop at ``MAX_DOCS_PER_OBJECT``
(completion photos aside). The ZIP restore did not: an archive made by hand
put any number of documents into the one store every object shares.

A completion's photo does not count, and it is known by the task it hangs on.
The restore lands on an object whose tasks may have other ids (made again by
a JSON import), so the photos lose their task on the way: they are judged by
what the archive says, or the cap would leave out the manuals behind them.
"""

from __future__ import annotations

import hashlib
import io
import json
import zipfile
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import DOCUMENT_STORE_KEY, DOMAIN, MAX_DOCS_PER_OBJECT
from custom_components.maintenance_supporter.helpers.doc_archive import import_documents_archive
from custom_components.maintenance_supporter.helpers.documents import DocumentStore, counts_toward_cap

from .conftest import TASK_ID_1, build_task_data, make_global_entry, make_object_entry, setup_integration

pytestmark = pytest.mark.usefixtures("isolated_docs_dir")

OID = "oid_cap"


async def _boiler(hass: HomeAssistant) -> tuple[MockConfigEntry, DocumentStore]:
    obj = make_object_entry(hass, tasks={TASK_ID_1: build_task_data(name="Descale")}, name="Boiler", unique_id="maintenance_supporter_cap", object_id=OID)
    await setup_integration(hass, make_global_entry(hass), obj)
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    return obj, store


def _link(n: int, **extra: Any) -> dict[str, Any]:
    return {"id": f"link-{n}", "kind": "weblink", "url": f"https://example.com/manual/{n}", "title": f"Manual {n}", "tags": ["manual"], **extra}


def _photo(n: int, **extra: Any) -> tuple[dict[str, Any], bytes]:
    content = b"\xff\xd8\xff photo %d" % n
    digest = hashlib.sha256(content).hexdigest()
    meta = {
        "id": f"photo-{n}",
        "kind": "file",
        "hash": digest,
        "title": f"p{n}.jpg",
        "filename": f"p{n}.jpg",
        "mime": "image/jpeg",
        "size": len(content),
        "tags": ["photo"],
        "task_ids": ["a-task-of-the-instance-the-archive-came-from"],
        **extra,
    }
    return meta, content


def _archive(documents: list[dict[str, Any]], files: list[bytes] = (), *, name: str = "Boiler") -> bytes:  # type: ignore[assignment]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("manifest.json", json.dumps({"version": 2, "objects": [{"object_id": "an-id-from-elsewhere", "object_name": name, "documents": documents}]}))
        for content in files:
            zf.writestr(f"blobs/{hashlib.sha256(content).hexdigest()}", content)
    return buf.getvalue()


def _counted(store: DocumentStore) -> int:
    return sum(1 for d in store.for_object(OID) if counts_toward_cap(d))


async def test_an_archive_made_by_hand_stops_at_the_cap(hass: HomeAssistant) -> None:
    _obj, store = await _boiler(hass)
    result = await import_documents_archive(hass, _archive([_link(n) for n in range(MAX_DOCS_PER_OBJECT + 50)]))
    assert result["documents_created"] == MAX_DOCS_PER_OBJECT
    assert result["documents_left_out"] == 50 and result["documents_cap"] == MAX_DOCS_PER_OBJECT
    assert len(store.for_object(OID)) == MAX_DOCS_PER_OBJECT
    # The first hundred of the file, in its order.
    assert {d["title"] for d in store.for_object(OID)} == {f"Manual {n}" for n in range(MAX_DOCS_PER_OBJECT)}


async def test_the_documents_already_there_count(hass: HomeAssistant) -> None:
    _obj, store = await _boiler(hass)
    for n in range(MAX_DOCS_PER_OBJECT - 2):
        await store.async_add_weblink(OID, url=f"https://example.com/own/{n}", title=f"Own {n}")
    result = await import_documents_archive(hass, _archive([_link(n) for n in range(5)]))
    assert result["documents_created"] == 2 and result["documents_left_out"] == 3
    assert _counted(store) == MAX_DOCS_PER_OBJECT


async def test_an_archive_within_the_cap_says_nothing_about_it(hass: HomeAssistant) -> None:
    _obj, store = await _boiler(hass)
    archive = _archive([_link(n) for n in range(MAX_DOCS_PER_OBJECT)])
    result = await import_documents_archive(hass, archive)
    assert result["documents_created"] == MAX_DOCS_PER_OBJECT and "documents_left_out" not in result and "documents_cap" not in result
    # Restored again: what is there is skipped, not counted as left out.
    again = await import_documents_archive(hass, archive)
    assert again["documents_created"] == 0 and "documents_left_out" not in again


async def test_completion_photos_do_not_use_up_the_room_of_the_manuals(hass: HomeAssistant) -> None:
    """A year of a weekly task that asks for a photo, and the manuals: on an
    object made again by a JSON import the photos' tasks have other ids, so
    the photos arrive without a task. Counted as they arrive, the cap took
    the first hundred documents and left the rest out."""
    _obj, store = await _boiler(hass)
    photos = [_photo(n) for n in range(60)]
    documents = [meta for meta, _content in photos] + [_link(n) for n in range(MAX_DOCS_PER_OBJECT)]
    result = await import_documents_archive(hass, _archive(documents, [content for _meta, content in photos]))
    assert result["documents_created"] == 60 + MAX_DOCS_PER_OBJECT
    assert "documents_left_out" not in result
    assert result["blobs_written"] == 60
    restored = store.for_object(OID)
    assert sum(1 for d in restored if d["kind"] == "file") == 60
    assert sum(1 for d in restored if d["kind"] == "weblink") == MAX_DOCS_PER_OBJECT
    # The task of the other instance is not kept: it names nothing here.
    assert all(d["task_ids"] == [] for d in restored)


async def test_a_photo_that_hung_on_no_task_counts(hass: HomeAssistant) -> None:
    """A photo filed in the Documents section is a document."""
    _obj, store = await _boiler(hass)
    photos = [_photo(n, task_ids=[]) for n in range(MAX_DOCS_PER_OBJECT + 4)]
    result = await import_documents_archive(hass, _archive([meta for meta, _c in photos], [content for _m, content in photos]))
    assert result["documents_created"] == MAX_DOCS_PER_OBJECT and result["documents_left_out"] == 4


async def test_a_link_is_not_taken_at_its_word_as_a_photo(hass: HomeAssistant) -> None:
    """A file has to be in the archive, whose size is bounded; a link tagged
    as a completion's photo costs a line of the manifest."""
    _obj, store = await _boiler(hass)
    links = [_link(n, tags=["photo"], task_ids=["some-task"]) for n in range(MAX_DOCS_PER_OBJECT + 7)]
    result = await import_documents_archive(hass, _archive(links))
    assert result["documents_created"] == MAX_DOCS_PER_OBJECT and result["documents_left_out"] == 7


async def test_on_the_same_instance_a_photo_keeps_its_task_and_does_not_count(hass: HomeAssistant) -> None:
    _obj, store = await _boiler(hass)
    photos = [_photo(n, task_ids=[TASK_ID_1]) for n in range(5)]
    documents = [meta for meta, _content in photos] + [_link(n) for n in range(MAX_DOCS_PER_OBJECT)]
    result = await import_documents_archive(hass, _archive(documents, [content for _meta, content in photos]))
    assert result["documents_created"] == 5 + MAX_DOCS_PER_OBJECT and "documents_left_out" not in result
    assert sum(1 for d in store.for_object(OID) if d["task_ids"] == [TASK_ID_1]) == 5
    assert _counted(store) == MAX_DOCS_PER_OBJECT


async def test_the_json_import_counts_a_photo_as_it_arrives(hass: HomeAssistant) -> None:
    """Unchanged: there the tasks' new ids are known, a photo keeps its task."""
    _obj, store = await _boiler(hass)
    left_out: list[str] = []
    created = await store.async_import_documents(
        OID, [_link(n, tags=["photo"], task_ids=["gone"]) for n in range(MAX_DOCS_PER_OBJECT + 3)], capped=True, left_out=left_out
    )
    assert created == MAX_DOCS_PER_OBJECT and len(left_out) == 3
    files = [_photo(n)[0] for n in range(3)]
    left_out.clear()
    assert await store.async_import_documents(OID, files, capped=True, left_out=left_out) == 0
    assert len(left_out) == 3
