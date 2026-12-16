"""Outside review of 2026-12-06, lane A1: search in every script (H1), part
quantities that are no numbers (H3), compound trigger validation (H11) and a
one-time task that also has a trigger (H8).

The matcher's own H1 cases are in ``tests/test_search_match.py`` and in the
fixture it shares with the panel's suite; here are the callers.
"""

from __future__ import annotations

import json
from datetime import timedelta
from pathlib import Path
from typing import Any
from unittest.mock import MagicMock

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.maintenance_supporter.config_flow import MaintenanceSupporterConfigFlow
from custom_components.maintenance_supporter.const import (
    CONF_PARTS,
    CONF_TASKS,
    DOCUMENT_STORE_KEY,
    DOCUMENT_TEXT_INDEX_KEY,
    DOMAIN,
    MAX_DOCS_PER_OBJECT,
)
from custom_components.maintenance_supporter.helpers.document_text import (
    STATUS_EMPTY,
    STATUS_TEXT,
    DocumentTextIndex,
    extract_text_sync,
)
from custom_components.maintenance_supporter.helpers.documents import MAX_TAG_LEN, MAX_TAGS, DocumentStore
from custom_components.maintenance_supporter.helpers.object_names import object_named
from custom_components.maintenance_supporter.helpers.parts import (
    MAX_CONSUME_QUANTITY,
    MAX_CONSUMES_PER_TASK,
    clean_batches,
    portable_stock,
    sanitize_consumes_parts,
)
from custom_components.maintenance_supporter.helpers.schedule import FLAT_RECURRENCE_KEYS, normalize_task_storage, read_legacy_fields
from custom_components.maintenance_supporter.websocket.documents import ws_documents_search, ws_search
from custom_components.maintenance_supporter.websocket.io import _import_order, ws_import_json
from custom_components.maintenance_supporter.websocket.tasks_history import ws_delete_history_entry
from custom_components.maintenance_supporter.websocket.tasks_validation import (
    _MAX_COMPOUND_CONDITIONS,
    _validate_compound_trigger,
    _validate_trigger_config,
)

from .conftest import (
    OBJECT_ID_1,
    TASK_ID_1,
    assert_ws_success,
    build_object_data,
    build_task_data,
    call_ws_handler,
    make_global_entry,
    make_object_entry,
    make_ws_connection,
    setup_integration,
)

TODAY_ENTRY = MaintenanceSupporterConfigFlow.MINOR_VERSION

# ─── H1: search and the documents' text in every script ─────────────────────


class _Page:
    def __init__(self, text: str) -> None:
        self._text = text

    def get(self, _key: str) -> None:
        """No drawing instructions to measure (the page is a stand-in)."""
        return None

    def extract_text(self, **_how: Any) -> str:
        return self._text


def _reader_of(pages: list[str]) -> type:
    """A stand-in for pypdf's reader: the suite's PDF builder writes Latin-1
    only, and what is tested here is what happens with the text afterwards."""

    class _Reader:
        is_encrypted = False

        def __init__(self, _handle: Any) -> None:
            self.pages = [_Page(text) for text in pages]

    return _Reader


@pytest.mark.parametrize(
    "page",
    [
        "Инструкция по эксплуатации: замена фильтра посудомоечной машины",
        "洗碗機說明書 請定期更換濾網 清潔噴臂",
        "食洗機の取扱説明書 フィルター交換 ポンプの点検",
        "식기세척기 사용 설명서 필터 교체 방법",
        "डिशवॉशर का फ़िल्टर हर महीने बदलें और साफ़ करें",
        "Bedienungsanleitung Geschirrspüler Modell SN65",
    ],
)
def test_h1_a_pdf_in_any_script_has_a_text_layer(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, page: str) -> None:
    """Only Latin words counted, so a Russian or Chinese manual was filed as a
    scan "without text layer" and never indexed."""
    path = tmp_path / "manual.pdf"
    path.write_bytes(b"%PDF-1.4")
    monkeypatch.setattr("pypdf.PdfReader", _reader_of([page, ""]))
    result = extract_text_sync(path, "application/pdf")
    assert result["status"] == STATUS_TEXT
    assert result["text"].split("\f")[0] == page and result["chars"] == len(page)


def test_h1_a_pdf_of_page_numbers_and_marks_stays_without_text(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "scan.pdf"
    path.write_bytes(b"%PDF-1.4")
    monkeypatch.setattr("pypdf.PdfReader", _reader_of(["- 1 -", "•  •  •", "- 2 - ™ №"]))
    result = extract_text_sync(path, "application/pdf")
    assert result["status"] == STATUS_EMPTY and result["text"] == ""


_RU_NOTE = "Заменил фильтр и уплотнитель, насос проверен"
_ZH_NOTE = "已更換濾網，清潔噴臂"


async def _searchable(hass: HomeAssistant) -> tuple[DocumentTextIndex, dict[str, str]]:
    """An object with notes in two scripts and four documents: two text files
    (their words reach the index) and two whose title alone can match."""
    task = build_task_data()
    task["history"] = [
        {"type": "completed", "timestamp": "2026-05-01T10:00:00", "notes": _RU_NOTE},
        {"type": "completed", "timestamp": "2026-04-01T10:00:00", "notes": _ZH_NOTE},
        {"type": "completed", "timestamp": "2026-03-01T10:00:00", "notes": "Sieb gereinigt"},
    ]
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, object_data=build_object_data(name="Посудомоечная машина"))
    await setup_integration(hass, make_global_entry(hass), entry)
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    ids = {}
    for key, name, text in (
        ("ru", "a.txt", "Код ошибки E24: проверьте подачу воды и очистите фильтр насоса."),
        ("zh", "b.txt", "故障代碼 E24：請檢查進水並更換濾網。"),
    ):
        doc = await store.async_add_file(OBJECT_ID_1, content=text.encode("utf-8"), filename=name, mime="text/plain")
        ids[key] = doc["id"]
    ids["ru_title"] = (await store.async_add_weblink(OBJECT_ID_1, url="https://x/ru", title="Гарантийный талон"))["id"]
    ids["zh_title"] = (await store.async_add_weblink(OBJECT_ID_1, url="https://x/zh", title="洗碗機保固卡"))["id"]
    await hass.async_block_till_done(wait_background_tasks=True)
    index: DocumentTextIndex = hass.data[DOMAIN][DOCUMENT_TEXT_INDEX_KEY]
    return index, ids


async def test_h1_the_text_index_finds_words_of_any_script(hass: HomeAssistant) -> None:
    index, ids = await _searchable(hass)
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    digest = {key: store.documents[ids[key]]["hash"] for key in ("ru", "zh")}

    async def found(query: str) -> list[str]:
        return [hit["digest"] for hit in await index.async_search(query)]

    assert await found("фильтр") == [digest["ru"]]
    assert await found("Насос фильтр") == [digest["ru"]]
    assert await found("фильтер") == [digest["ru"]]  # one typo
    assert await found("холодильник") == []
    # No spaces between Chinese words: two characters inside a longer run.
    assert await found("濾網") == [digest["zh"]]
    assert await found("E24 濾網") == [digest["zh"]]
    assert await found("E25 濾網") == []
    assert await found("冰箱") == []
    assert sorted(await found("e24")) == sorted(digest.values())
    hit = (await index.async_search("濾網"))[0]
    assert hit["page"] == 1 and "更換濾網" in hit["snippet"]


async def test_h1_both_search_commands_answer_a_query_in_any_script(hass: HomeAssistant) -> None:
    """``query_tokens`` gave no token, and both commands answer an empty
    result for a query without tokens."""
    _index, ids = await _searchable(hass)

    async def documents(query: str) -> list[str]:
        conn = make_ws_connection()
        await call_ws_handler(ws_documents_search, hass, conn, {"id": 1, "type": "x", "query": query})
        return [row["id"] for row in conn.send_result.call_args[0][1]["results"]]

    async def everything(query: str) -> dict[str, Any]:
        conn = make_ws_connection()
        await call_ws_handler(ws_search, hass, conn, {"id": 1, "type": "x", "query": query, "limit": 8})
        result: dict[str, Any] = conn.send_result.call_args[0][1]
        return result

    assert await documents("гарантийный") == [ids["ru_title"]]
    assert await documents("талон гарант") == [ids["ru_title"]]
    assert await documents("保固") == [ids["zh_title"]]
    assert await documents("保固 冰箱") == []

    res = await everything("фильтр")
    assert [(d["id"], d["match"]) for d in res["documents"]] == [(ids["ru"], "content")]
    assert [h["snippet"] for h in res["history"]] == [_RU_NOTE]

    res = await everything("濾網")
    assert [(d["id"], d["match"]) for d in res["documents"]] == [(ids["zh"], "content")]
    assert "更換濾網" in res["documents"][0]["snippet"]
    assert [h["snippet"] for h in res["history"]] == [_ZH_NOTE]

    res = await everything("保固卡")
    assert [(d["id"], d["match"]) for d in res["documents"]] == [(ids["zh_title"], "meta")]
    assert res["history"] == []

    res = await everything("холодильник")
    assert res == {"documents": [], "history": []}


# ─── Second round: words that carry combining marks ─────────────────────────

# Hindi as it is typed: vowel signs, the nukta and the virama are combining
# marks between the consonants. "filter", "water", "of", "tank".
_HI_FILTER = "फ़िल्टर"
_HI_TANK = "पानी की टंकी"
_TH_CHANGE_FILTER = "เปลี่ยนไส้กรอง"
_TH_FILTER = "ไส้กรอง"


def test_marks_a_pdf_of_three_hindi_words_has_a_text_layer(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """A word fell apart at every vowel sign, and what was left of "water
    tank" were single consonants: too short to count, so the manual was filed
    as a scan without text."""
    path = tmp_path / "manual.pdf"
    path.write_bytes(b"%PDF-1.4")
    monkeypatch.setattr("pypdf.PdfReader", _reader_of([_HI_TANK]))
    result = extract_text_sync(path, "application/pdf")
    assert result["status"] == STATUS_TEXT and result["text"] == _HI_TANK


async def test_marks_the_text_index_keeps_a_word_with_its_marks(hass: HomeAssistant) -> None:
    await setup_integration(hass, make_global_entry(hass), make_object_entry(hass))
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    digest = {}
    for key, text in (
        ("hi", f"{_HI_TANK}: {_HI_FILTER} बदलें"),
        ("th", _TH_CHANGE_FILTER + " E24"),
        # A letter in pieces, as a PDF or a macOS file name may hold it.
        ("de", "Seite 1 " + "und weiter " * 12 + "den Ku\u0308hlschrank abtauen"),
    ):
        doc = await store.async_add_file(OBJECT_ID_1, content=text.encode("utf-8"), filename=f"{key}.txt", mime="text/plain")
        digest[key] = doc["hash"]
    await hass.async_block_till_done(wait_background_tasks=True)
    index: DocumentTextIndex = hass.data[DOMAIN][DOCUMENT_TEXT_INDEX_KEY]

    async def found(query: str) -> list[str]:
        return [hit["digest"] for hit in await index.async_search(query)]

    assert await found(_HI_FILTER) == [digest["hi"]]
    assert await found("\u095eिल्टर") == [digest["hi"]], "the precomposed letter is the same letter"
    assert await found(_HI_FILTER[:4]) == [digest["hi"]]
    # What the word used to end in after the split is no word of the index.
    assert await found("टर") == []
    assert await found(_TH_FILTER) == [digest["th"]]
    assert await found("E24 " + _TH_FILTER) == [digest["th"]]
    assert await found("Kühlschrank") == [digest["de"]]
    assert await found("kuhlschrank abtauen") == [digest["de"]]

    hit = (await index.async_search(_HI_FILTER))[0]
    assert hit["page"] == 1 and _HI_FILTER in hit["snippet"]
    hit = (await index.async_search("Kühlschrank"))[0]
    assert hit["page"] == 1 and "den Ku\u0308hlschrank abtauen" in hit["snippet"]


# ─── H3: a quantity or a stock that is no number ────────────────────────────

# What a file or a text field can say in place of a number. float() takes the
# words, and Python's JSON reader takes NaN and Infinity as they stand.
_NO_NUMBERS: tuple[Any, ...] = ("nan", "NaN", float("nan"), "inf", "-inf", "Infinity", float("inf"), float("-inf"), "1e999", 10**400)


def test_h3_a_link_quantity_that_is_no_number_counts_as_one() -> None:
    """``float("nan")`` succeeds, ``nan <= 0`` is false and ``min(nan, cap)``
    is nan: it went into the entry and from there into the stock."""
    for quantity in _NO_NUMBERS:
        (link,) = sanitize_consumes_parts([{"part_id": "p1", "quantity": quantity}])
        assert link == {"part_id": "p1", "quantity": 1}, repr(quantity)[:12]
        json.dumps(link, allow_nan=False)
    # What is a number stays what it was.
    links = sanitize_consumes_parts(
        [
            {"part_id": "a", "quantity": 2},
            {"part_id": "b", "quantity": "0.5"},
            {"part_id": "c", "quantity": 1e9},
            {"part_id": "d", "quantity": 0},
            {"part_id": "e"},
        ]
    )
    assert [link["quantity"] for link in links] == [2, 0.5, MAX_CONSUME_QUANTITY, 1, 1]


def test_h3_a_stock_that_is_no_number_stays_behind() -> None:
    """``nan < 0`` is false, so the range test of a backup's stock let it pass."""
    cell = {"reuse": True}
    for bad in (float("nan"), float("inf"), 10**400):
        assert portable_stock({}, {"stock": bad}) == {}, repr(bad)[:12]
        assert portable_stock(cell, {"stock": 4, "restoring": bad}) == {"stock": 4}, repr(bad)[:12]
    assert portable_stock({}, {"stock": 0}) == {"stock": 0}
    assert portable_stock({}, {"stock": 2.5}) == {"stock": 2.5}
    assert portable_stock(cell, {"stock": 4, "restoring": 2}) == {"stock": 4, "restoring": 2}
    for no_stock in (-1, True, "3", None):
        assert portable_stock({}, {"stock": no_stock}) == {}


async def test_h3_an_imported_part_link_is_stored_as_a_live_write_stores_it(hass: HomeAssistant) -> None:
    """The import copied a link's quantity as the file had it. Own parts, a
    pool that comes with the file, a pool of an object that is here already,
    and a phase's own links: each kept link has a quantity that is a number
    and nothing the file added to it."""
    shelf = make_object_entry(hass, name="Shelf", uid="shelf", object_id="objid_shelf", minor_version=TODAY_ENTRY)
    hass.config_entries.async_update_entry(shelf, data={**shelf.data, CONF_PARTS: {"here-fuse": {"id": "here-fuse", "name": "Fuse"}}})
    await setup_integration(hass, make_global_entry(hass), shelf)
    nan = float("nan")
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "parts": [{"id": "p-oil", "name": "Oil", "stock": 3}, {"id": "p-rag", "name": "Rag", "stock": nan}],
                "tasks": [
                    {
                        "name": "Grease spindle",
                        "interval_days": 30,
                        "consumes_parts": [
                            {"part_id": "p-oil", "quantity": nan},
                            {"part_id": "p-rag", "quantity": "2.5"},
                            {"entry_id": "old-workshop", "part_id": "p-bearing", "quantity": "nan", "comment": "from the file"},
                            {"entry_id": shelf.entry_id, "part_id": "here-fuse", "quantity": float("inf"), "comment": ["from", "the", "file"]},
                        ],
                        "phases": {"a": {"name": "Grease", "consumes_parts": [{"part_id": "p-oil", "quantity": "NaN"}]}, "b": {"name": "Check"}},
                        "phase_sequence": ["a", "b"],
                    }
                ],
            },
            {
                "entry_id": "old-workshop",
                "object": {"name": "Workshop"},
                "parts": [{"id": "p-bearing", "name": "Bearing 6204"}],
                "tasks": [{"name": "Sweep", "interval_days": 7}],
            },
        ]
    }
    text = json.dumps(payload)
    assert "NaN" in text and "Infinity" in text, "the file says them as JSON does"
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": f"{DOMAIN}/json/import", "json_content": text})
    await hass.async_block_till_done()
    assert assert_ws_success(conn)["created"] == 2

    lathe, workshop = object_named(hass, "Lathe"), object_named(hass, "Workshop")
    assert lathe is not None and workshop is not None
    own = {part["name"]: part_id for part_id, part in lathe.data[CONF_PARTS].items()}
    (bearing,) = workshop.data[CONF_PARTS]
    (task,) = lathe.data[CONF_TASKS].values()
    assert task["consumes_parts"] == [
        {"part_id": own["Oil"], "quantity": 1},
        {"part_id": own["Rag"], "quantity": 2.5},
        {"part_id": bearing, "quantity": 1, "entry_id": workshop.entry_id},
        {"part_id": "here-fuse", "quantity": 1, "entry_id": shelf.entry_id},
    ]
    assert task["phases"]["a"]["consumes_parts"] == [{"part_id": own["Oil"], "quantity": 1}]
    # Strict JSON, as a stricter writer than Home Assistant's would need it.
    json.dumps(dict(lathe.data), allow_nan=False)
    store = lathe.runtime_data.store
    assert store.get_part_stock(own["Oil"]) == 3
    assert store.get_part_stock(own["Rag"]) is None, "a stock that is no number is no stock"


# ─── M5: the parts a history entry recorded, on import ──────────────────────


async def _import(hass: HomeAssistant, payload: dict[str, Any]) -> dict[str, Any]:
    conn = make_ws_connection()
    await call_ws_handler(ws_import_json, hass, conn, {"id": 1, "type": f"{DOMAIN}/json/import", "json_content": json.dumps(payload)})
    await hass.async_block_till_done()
    return assert_ws_success(conn)


async def test_m5_a_history_entry_follows_the_pool_it_used_through_a_restore(hass: HomeAssistant) -> None:
    """Only the object's own parts were mapped to their new ids. An entry that
    used a part of another object's pool kept the ids of the old instance, so
    deleting or editing it after a restore booked nothing back. Here the pool
    is named by the history alone (the task draws on nothing by now) and its
    owner comes later in the file."""
    await setup_integration(hass, make_global_entry(hass))
    stamp = "2026-05-01T10:00:00+00:00"
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "parts": [{"id": "p-oil", "name": "Oil", "stock": 3}],
                "tasks": [
                    {
                        "name": "Grease spindle",
                        "interval_days": 30,
                        "history": [
                            {
                                "type": "completed",
                                "timestamp": stamp,
                                "used_parts": [
                                    {"part_id": "p-oil", "name": "Oil", "quantity": 2, "unit_cost": 3.5},
                                    {"entry_id": "old-workshop", "part_id": "p-bearing", "name": "Bearing 6204", "quantity": 1},
                                ],
                            }
                        ],
                    }
                ],
            },
            {
                "entry_id": "old-workshop",
                "object": {"name": "Workshop"},
                "parts": [{"id": "p-bearing", "name": "Bearing 6204", "stock": 5}],
                "tasks": [{"name": "Sweep", "interval_days": 7}],
            },
        ]
    }
    assert (await _import(hass, payload))["created"] == 2
    lathe, workshop = object_named(hass, "Lathe"), object_named(hass, "Workshop")
    assert lathe is not None and workshop is not None
    (oil,) = lathe.data[CONF_PARTS]
    (bearing,) = workshop.data[CONF_PARTS]
    (task_id,) = lathe.data[CONF_TASKS]
    (entry,) = lathe.runtime_data.store.get_history(task_id)
    assert entry["used_parts"] == [
        {"part_id": oil, "name": "Oil", "quantity": 2, "unit_cost": 3.5},
        {"part_id": bearing, "name": "Bearing 6204", "quantity": 1, "entry_id": workshop.entry_id},
    ]

    # What it is for: the entry is deleted, and both parts are back on the shelf.
    conn = make_ws_connection()
    await call_ws_handler(
        ws_delete_history_entry, hass, conn, {"id": 2, "type": "x", "entry_id": lathe.entry_id, "task_id": task_id, "timestamp": stamp}
    )
    await hass.async_block_till_done()
    assert assert_ws_success(conn)["parts_returned"] is True
    assert lathe.runtime_data.store.get_part_stock(oil) == 5
    assert workshop.runtime_data.store.get_part_stock(bearing) == 6


async def test_m5_the_parts_of_an_imported_history_entry_are_stored_as_a_completion_stores_them(hass: HomeAssistant) -> None:
    """The lists were copied as the file had them: a quantity that is no
    number (the edit's stock difference is computed from it), the same part
    twice, as many links as the file liked, or no list at all."""
    shelf = make_object_entry(hass, name="Shelf", uid="shelf", object_id="objid_shelf", minor_version=TODAY_ENTRY)
    hass.config_entries.async_update_entry(shelf, data={**shelf.data, CONF_PARTS: {"here-fuse": {"id": "here-fuse", "name": "Fuse"}}})
    await setup_integration(hass, make_global_entry(hass), shelf)

    def at(hour: int) -> str:
        return f"2026-05-01T{hour:02d}:00:00+00:00"

    mixed = [
        {"part_id": "p-oil", "name": "Oil", "quantity": float("nan")},
        "junk",
        {"name": "no id", "quantity": 2},
        {"entry_id": shelf.entry_id, "part_id": "here-fuse", "name": "Fuse", "quantity": float("inf")},
        # Its owner is in no file and not here: the record stays, by name.
        {"entry_id": "gone-entry", "part_id": "gone-part", "name": "Seal", "quantity": "abc"},
        {"part_id": "gone-own", "name": "Old rag", "quantity": 1e9},
        # The same part again, once naming its own object: one link, the last.
        {"entry_id": "old-lathe", "part_id": "p-oil", "name": "Oil", "quantity": "2.5"},
    ]
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "parts": [{"id": "p-oil", "name": "Oil", "stock": 3}],
                "tasks": [
                    {
                        "name": "Grease spindle",
                        "interval_days": 30,
                        "history": [
                            {"type": "completed", "timestamp": at(8), "used_parts": mixed},
                            {"type": "completed", "timestamp": at(9), "used_parts": [{"part_id": f"x{n}", "name": f"X{n}"} for n in range(14)]},
                            {"type": "completed", "timestamp": at(10), "used_parts": "two filters"},
                            {"type": "completed", "timestamp": at(11), "used_parts": [None, {"quantity": 3}]},
                            {"type": "completed", "timestamp": at(12), "notes": "no parts"},
                        ],
                    }
                ],
            }
        ]
    }
    assert (await _import(hass, payload))["created"] == 1
    lathe = object_named(hass, "Lathe")
    assert lathe is not None
    (oil,) = lathe.data[CONF_PARTS]
    (task_id,) = lathe.data[CONF_TASKS]
    history = {entry["timestamp"]: entry for entry in lathe.runtime_data.store.get_history(task_id)}
    assert history[at(8)]["used_parts"] == [
        {"part_id": oil, "name": "Oil", "quantity": 2.5},
        {"part_id": "here-fuse", "name": "Fuse", "quantity": 1, "entry_id": shelf.entry_id},
        {"part_id": "gone-part", "name": "Seal", "quantity": 1, "entry_id": "gone-entry"},
        {"part_id": "gone-own", "name": "Old rag", "quantity": MAX_CONSUME_QUANTITY},
    ]
    assert [link["part_id"] for link in history[at(9)]["used_parts"]] == [f"x{n}" for n in range(MAX_CONSUMES_PER_TASK)]
    assert all(link["quantity"] == 1 for link in history[at(9)]["used_parts"])
    for hour in (10, 11, 12):
        assert "used_parts" not in history[at(hour)], hour
    json.dumps(list(history.values()), allow_nan=False)


async def test_m5_an_imported_list_of_part_links_is_capped_and_has_one_link_per_part(hass: HomeAssistant) -> None:
    """Each kept link was cleaned on its own, so the list stayed as long as
    the file made it and could name one part twice."""
    await setup_integration(hass, make_global_entry(hass))
    links = [{"part_id": "p0", "quantity": 1}, {"part_id": "p0", "quantity": 3}, *({"part_id": f"p{n}", "quantity": 1} for n in range(1, 13))]
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "parts": [{"id": f"p{n}", "name": f"Part {n}"} for n in range(13)],
                "tasks": [{"name": "Overhaul", "interval_days": 365, "consumes_parts": links}],
            }
        ]
    }
    assert (await _import(hass, payload))["created"] == 1
    lathe = object_named(hass, "Lathe")
    assert lathe is not None
    new = {part["name"]: part_id for part_id, part in lathe.data[CONF_PARTS].items()}
    (task,) = lathe.data[CONF_TASKS].values()
    # The first ten of the file, the doubled part once with its last quantity.
    assert task["consumes_parts"] == [
        {"part_id": new["Part 0"], "quantity": 3},
        *({"part_id": new[f"Part {n}"], "quantity": 1} for n in range(1, 9)),
    ]


def test_m5_a_pool_that_only_the_history_names_is_created_first() -> None:
    def used(owner: Any) -> list[dict[str, Any]]:
        return [{"name": "t", "history": [{"type": "completed", "used_parts": [{"entry_id": owner, "part_id": "p"}]}]}]

    def draws(owner: str) -> list[dict[str, Any]]:
        return [{"name": "t", "consumes_parts": [{"entry_id": owner, "part_id": "p"}]}]

    def obj(old: str, tasks: list[dict[str, Any]]) -> dict[str, Any]:
        return {"entry_id": old, "object": {"name": old.upper()}, "tasks": tasks}

    assert _import_order([obj("a", used("b")), obj("b", [])]) == [1, 0]
    assert _import_order([obj("b", []), obj("a", used("b"))]) == [0, 1]
    # A dependency of the tasks is never the one that gives way: B's history
    # names A, and A's task draws on B. A was created first and lost its link.
    assert _import_order([obj("b", used("a")), obj("a", draws("b"))]) == [0, 1]
    assert _import_order([obj("a", draws("b")), obj("b", used("a"))]) == [1, 0]
    # Two that name each other, an object that names itself, and no lists.
    assert sorted(_import_order([obj("a", used("b")), obj("b", used("a"))])) == [0, 1]
    assert _import_order([obj("a", used("a")), obj("b", [])]) == [0, 1]
    junk = [{"history": "x"}, {"history": [5, {"used_parts": 7}, {"used_parts": [3, {"entry_id": ["b"]}, {"part_id": "p"}]}]}]
    assert _import_order([obj("a", junk), obj("b", []), "no object"]) == [0, 1, 2]


# ─── L5b: the documents of an imported backup ───────────────────────────────


async def test_l5b_an_imported_document_has_as_many_tags_as_an_upload(hass: HomeAssistant) -> None:
    """The upload and the edit cut tags to twenty of 64 characters; a record
    of a file was stored with as many and as long as the file had them."""
    store = DocumentStore(hass)
    await store.async_load()
    docs = [
        {"kind": "weblink", "url": "https://x/a", "title": "A", "tags": [f"tag{n}" for n in range(50)]},
        {"kind": "file", "hash": "a" * 64, "filename": "m.pdf", "tags": ["y" * 500, 5, "manual"]},
    ]
    assert await store.async_import_documents("obj1", docs) == 2
    link, file = store.documents.values()
    assert link["tags"] == [f"tag{n}" for n in range(MAX_TAGS)]
    assert file["tags"] == ["y" * MAX_TAG_LEN, "manual"]


def _backup_documents() -> list[dict[str, Any]]:
    """Five links more than an object takes, then three completion photos
    (attached to a task, they do not count), then a photo of no task."""
    return [
        *({"id": f"old{n}", "kind": "weblink", "url": f"https://x/{n}", "title": f"Link {n}"} for n in range(MAX_DOCS_PER_OBJECT + 5)),
        *({"kind": "file", "hash": "b" * 64, "title": f"Photo {n}", "filename": "p.jpg", "tags": ["photo"], "task_ids": ["t-old"]} for n in range(3)),
        {"kind": "file", "hash": "c" * 64, "title": "Loose photo", "filename": "l.jpg", "tags": ["photo"]},
    ]


async def test_l5b_an_imported_object_takes_as_many_documents_as_an_upload(hass: HomeAssistant) -> None:
    """A file could attach any number of documents to an object: the store
    that all objects share grew without a bound."""
    store = DocumentStore(hass)
    await store.async_load()
    left: list[str] = []
    ids: dict[str, str] = {}
    created = await store.async_import_documents("obj1", _backup_documents(), task_id_map={"t-old": "t-new"}, id_map=ids, capped=True, left_out=left)
    assert created == MAX_DOCS_PER_OBJECT + 3
    assert left == [*(f"Link {n}" for n in range(MAX_DOCS_PER_OBJECT, MAX_DOCS_PER_OBJECT + 5)), "Loose photo"]
    titles = [doc["title"] for doc in store.documents.values()]
    assert titles == [*(f"Link {n}" for n in range(MAX_DOCS_PER_OBJECT)), "Photo 0", "Photo 1", "Photo 2"]
    # What found no room left nothing behind: no id to follow, no file in use.
    assert sorted(ids) == sorted(f"old{n}" for n in range(MAX_DOCS_PER_OBJECT))
    assert store.blobs["b" * 64]["refcount"] == 3 and "c" * 64 not in store.blobs
    # The object is as full as uploads can make it, and no fuller.
    with pytest.raises(ValueError, match="too_many_documents"):
        await store.async_add_weblink("obj1", url="https://x/more")

    # What is there already counts: two more fit beside 98.
    for n in range(MAX_DOCS_PER_OBJECT - 2):
        await store.async_add_weblink("obj2", url=f"https://y/{n}")
    left = []
    assert await store.async_import_documents("obj2", _backup_documents()[:6], capped=True, left_out=left) == 2
    assert left == ["Link 2", "Link 3", "Link 4", "Link 5"]

    # Replace object carries what one object already holds, photos included.
    assert await store.async_import_documents("obj3", _backup_documents()) == MAX_DOCS_PER_OBJECT + 9


async def test_l5b_the_import_says_which_documents_it_left_out(hass: HomeAssistant) -> None:
    await setup_integration(hass, make_global_entry(hass))
    payload = {
        "objects": [
            {
                "entry_id": "old-lathe",
                "object": {"name": "Lathe"},
                "tasks": [{"name": "Grease spindle", "interval_days": 30}],
                "documents": [{"kind": "weblink", "url": f"https://x/{n}", "title": f"Link {n}"} for n in range(MAX_DOCS_PER_OBJECT + 3)],
            },
            {"entry_id": "old-saw", "object": {"name": "Saw"}, "tasks": [], "documents": [{"kind": "weblink", "url": "https://x/saw"}]},
        ]
    }
    result = await _import(hass, payload)
    assert result["created"] == 2
    by_name = {row["name"]: row for row in result["imported"]}
    assert by_name["Lathe"]["warnings"] == [f"documents: 3 left out, an object takes at most {MAX_DOCS_PER_OBJECT}"]
    assert "warnings" not in by_name["Saw"]
    store: DocumentStore = hass.data[DOMAIN][DOCUMENT_STORE_KEY]
    assert len(store.documents) == MAX_DOCS_PER_OBJECT + 1


# ─── A dated batch whose quantity is no number ──────────────────────────────


def test_batches_a_quantity_that_is_no_number_costs_that_batch_alone() -> None:
    """``nan <= 0`` is false, so the batch went into the sum, and with a sum
    that is no number every dated batch of the part was taken away."""
    good = [{"quantity": 2, "expires": "2027-03-01"}, {"quantity": 3, "expires": "2027-06-01"}]
    for bad in (float("nan"), float("inf"), float("-inf"), 10**400, True, "4", None):
        for day in ("2027-01-01", "2027-03-01", "2027-04-15", "2027-12-31"):
            assert clean_batches([*good, {"quantity": bad, "expires": day}], 10) == good, (repr(bad)[:12], day)
            assert clean_batches([{"quantity": bad, "expires": day}, *good], 10) == good, (repr(bad)[:12], day)
    # A backup's stock row goes the same way.
    assert portable_stock({}, {"stock": 10, "batches": [*good, {"quantity": float("nan"), "expires": "2027-09-01"}]}) == {"stock": 10, "batches": good}
    # A number, but an absurd one: it is cut to the stock like any batch that
    # says more than there is, and the others are counted as before.
    assert clean_batches([*good, {"quantity": 1e300, "expires": "2027-12-31"}], 10) == [{"quantity": 10, "expires": "2027-12-31"}]
    assert clean_batches([{"quantity": 1e300, "expires": "2027-01-01"}, *good], 10) == [{"quantity": 5, "expires": "2027-01-01"}, *good]
    # What was right stays as it was.
    assert clean_batches([{"quantity": 4, "expires": "2027-03-01"}, {"quantity": 3, "expires": "2027-06-01"}], 5) == good
    assert clean_batches(good, 4) == [{"quantity": 1, "expires": "2027-03-01"}, {"quantity": 3, "expires": "2027-06-01"}]
    assert clean_batches([{"quantity": 7, "expires": "2027-03-01"}, {"quantity": 9, "expires": "2027-03-01"}], 5) == [{"quantity": 5, "expires": "2027-03-01"}]


# ─── H11: the compound trigger's own validation ─────────────────────────────


def _no_states() -> MagicMock:
    hass = MagicMock()
    hass.states.get.return_value = None
    return hass


def _condition(**extra: Any) -> dict[str, Any]:
    return {"type": "threshold", "entity_id": "sensor.level", "trigger_below": 10, **extra}


def test_h11_a_bad_detail_attribute_is_refused_on_a_compound_trigger_too() -> None:
    """The error was collected, then the compound branch started a list of
    its own and returned that one."""
    for bad in (3, ["low"], "x" * 256):
        tc = {"type": "compound", "detail_attribute": bad, "conditions": [_condition(), _condition()]}
        errors, _warnings = _validate_trigger_config(_no_states(), tc)
        assert len(errors) == 1 and "detail_attribute" in errors[0], repr(bad)[:12]
    # Beside what the compound branch finds itself, in the order found.
    tc = {"type": "compound", "detail_attribute": 3, "compound_logic": "XOR", "conditions": [_condition(), _condition(trigger_below="low")]}
    errors, _warnings = _validate_trigger_config(_no_states(), tc)
    assert ["detail_attribute" in errors[0], "compound_logic" in errors[1], errors[2].startswith("Condition 1:")] == [True, True, True]
    assert len(errors) == 3


def test_h11_unknown_keys_of_a_compound_trigger_are_not_stored() -> None:
    """The plain path strips them; a compound trigger kept whatever came."""
    known = {
        "type": "compound",
        "compound_logic": "OR",
        "trigger_combinator": "all",
        "detail_attribute": "low",
        "auto_complete_on_recovery": True,
    }
    tc = {**known, "junk": {"a": list(range(1000))}, "trigger_note": "x", "conditions": [_condition(note="x"), _condition()]}
    errors, _warnings = _validate_trigger_config(_no_states(), tc)
    assert errors == []
    assert {key: value for key, value in tc.items() if key != "conditions"} == known
    assert all("note" not in condition for condition in tc["conditions"])
    # Called by itself (the import does), it strips them as well.
    alone = {"type": "compound", "junk": 1, "conditions": [_condition(), _condition()]}
    assert _validate_compound_trigger(_no_states(), alone)[0] == []
    assert set(alone) == {"type", "conditions"}


def test_h11_a_compound_trigger_takes_a_limited_number_of_conditions() -> None:
    assert _MAX_COMPOUND_CONDITIONS == 20
    full = {"type": "compound", "conditions": [_condition() for _ in range(_MAX_COMPOUND_CONDITIONS)]}
    errors, warnings = _validate_trigger_config(_no_states(), full)
    assert errors == [] and len(warnings) == _MAX_COMPOUND_CONDITIONS
    over = {"type": "compound", "conditions": [_condition() for _ in range(_MAX_COMPOUND_CONDITIONS + 1)]}
    errors, warnings = _validate_trigger_config(_no_states(), over)
    assert errors == ["Compound trigger takes at most 20 conditions, got 21"]
    assert warnings == [], "refused before a single condition was looked at"


# ─── H8: a one-time task that also has a trigger ────────────────────────────

_TRIGGER = {"type": "threshold", "entity_id": "sensor.level", "entity_ids": ["sensor.level"], "trigger_below": 10}


def _day(offset: int) -> str:
    return (dt_util.now().date() + timedelta(days=offset)).isoformat()


def test_h8_a_flat_edit_without_a_type_keeps_a_one_time_task_one_time() -> None:
    """With a trigger the flat view calls the task "sensor_based"; an edit
    that named no type was rebuilt from that, as a manual task without its
    date."""
    due, later = _day(30), _day(45)
    stored = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": due}, "trigger_config": dict(_TRIGGER)}
    assert read_legacy_fields(stored)["schedule_type"] == "sensor_based", "what the readers of the flat view get, unchanged"

    moved = normalize_task_storage({**stored, "due_date": later})
    assert moved["schedule"] == {"kind": "one_time", "due_date": later}
    assert moved["trigger_config"] == _TRIGGER and not set(FLAT_RECURRENCE_KEYS) & set(moved)
    # No date in the edit, or a null: the stored one stays.
    for flat in ({"due_date": None}, {"interval_unit": "weeks"}, {"interval_anchor": "planned"}, {"interval_days": None, "due_date": None}):
        assert normalize_task_storage({**stored, **flat})["schedule"] == {"kind": "one_time", "due_date": due}, flat
    # The same task without a trigger was one-time before and is so now.
    plain = {key: value for key, value in stored.items() if key != "trigger_config"}
    assert normalize_task_storage({**plain, "due_date": later})["schedule"] == {"kind": "one_time", "due_date": later}
    assert normalize_task_storage({**plain, "due_date": None})["schedule"] == {"kind": "one_time", "due_date": due}


def test_h8_an_edit_that_names_another_type_still_changes_the_task() -> None:
    stored = {"name": "Inspect", "schedule": {"kind": "one_time", "due_date": _day(30)}, "trigger_config": dict(_TRIGGER)}
    assert normalize_task_storage({**stored, "schedule_type": "manual"})["schedule"] == {"kind": "manual"}
    assert normalize_task_storage({**stored, "schedule_type": "sensor_based", "due_date": None})["schedule"] == {"kind": "manual"}
    interval = normalize_task_storage({**stored, "schedule_type": "sensor_based", "interval_days": 6, "interval_unit": "weeks"})["schedule"]
    assert (interval["kind"], interval["every"], interval["unit"]) == ("interval", 6, "weeks")
    assert normalize_task_storage({**stored, "schedule_type": "time_based", "interval_days": 14})["schedule"]["kind"] == "interval"


async def test_h8_the_update_task_action_moves_the_date_of_a_one_time_task_with_a_trigger(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.level", "50")
    due, later = _day(30), _day(45)
    task = build_task_data(name="Inspect", interval_days=None, trigger_config=dict(_TRIGGER))
    task.pop("schedule_type", None)
    task["schedule"] = {"kind": "one_time", "due_date": due}
    entry = make_object_entry(hass, tasks={TASK_ID_1: task}, minor_version=TODAY_ENTRY)
    await setup_integration(hass, make_global_entry(hass), entry)
    target = {"entry_id": entry.entry_id, "task_id": TASK_ID_1}

    def stored() -> dict[str, Any]:
        live = hass.config_entries.async_get_entry(entry.entry_id)
        assert live is not None
        found: dict[str, Any] = live.data[CONF_TASKS][TASK_ID_1]
        return found

    await hass.services.async_call(DOMAIN, "update_task", {**target, "due_date": later}, blocking=True)
    await hass.async_block_till_done()
    assert stored()["schedule"] == {"kind": "one_time", "due_date": later}
    assert stored()["trigger_config"]["trigger_below"] == 10

    await hass.services.async_call(DOMAIN, "update_task", {**target, "interval_unit": "weeks", "notes": "Checked"}, blocking=True)
    await hass.async_block_till_done()
    assert stored()["schedule"] == {"kind": "one_time", "due_date": later}
    assert stored()["notes"] == "Checked"
