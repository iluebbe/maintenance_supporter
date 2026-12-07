"""A part's barcodes (#294).

"If a phone could be used to scan the UPC symbol of a product and search for
that item, she would only have to add the number purchased. There may need
to be additional UPC symbols available for a part, different brands she may
buy."

A part keeps its GTIN and gets further barcodes (``alt_gtins``): the same
thing from another brand or in another pack size. The panel finds a part by
any of them (frontend-src/helpers/part-codes.ts, the find field of All
parts); two codes are compared in their 14-digit form, so the UPC-A one
scanner reads and the EAN-13 of the next are one product.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter.const import CONF_PARTS, DOMAIN
from custom_components.maintenance_supporter.helpers.parts import (
    MAX_PART_ALT_GTINS,
    PartValidationError,
    gtin_key,
    normalize_part,
    order_lines,
    part_codes,
    search_query,
    validate_gtin,
)
from custom_components.maintenance_supporter.websocket.parts import ws_create_part, ws_parts_overview, ws_update_part

from .conftest import (
    assert_ws_error,
    assert_ws_success,
    build_object_data,
    build_object_entry_data,
    call_ws_handler,
    make_global_entry,
    make_ws_connection,
    setup_integration,
)

_VECTORS = (
    Path(__file__).resolve().parents[1]
    / "custom_components"
    / "maintenance_supporter"
    / "frontend-src"
    / "__tests__"
    / "fixtures"
    / "part-code-vectors.json"
)

EAN = "4006381333931"
UPC = "036000291452"
UPC_AS_EAN = "0036000291452"  # the same product, as a scanner reads it in EAN-13 form
OTHER = "5012345678900"
EAN8 = "96385074"


def _code(raw: str) -> str | None:
    try:
        return validate_gtin(raw)
    except PartValidationError:
        return None


def test_the_rule_gives_what_the_panel_gives() -> None:
    """frontend-src/__tests__/part-codes.test.ts checks the same vectors
    against cleanGtin and gtinKey."""
    vectors = json.loads(_VECTORS.read_text(encoding="utf-8"))["codes"]
    assert len(vectors) > 10
    for v in vectors:
        code = _code(v["raw"])
        assert code == v["code"], v["note"]
        assert (gtin_key(code) if code else None) == v["key"], v["note"]


def test_one_product_is_one_key_in_any_length() -> None:
    assert gtin_key(UPC) == gtin_key(UPC_AS_EAN) == "00036000291452"
    assert gtin_key(EAN) != gtin_key(UPC)


# ─── digits that are not ASCII (bug review 2026-12-05, U10-9) ───────────────


def _full_width(code: str) -> str:
    """The digits as an input method in full-width mode types them."""
    return code.translate({ord(str(d)): 0xFF10 + d for d in range(10)})


def test_full_width_digits_are_stored_as_the_digits_a_scanner_sends() -> None:
    """They were stored as typed: a scan of that very product, which sends
    ASCII digits, never found the part that showed the number."""
    typed = _full_width(EAN)
    assert typed != EAN and typed.isdecimal() and not typed.isascii()
    assert validate_gtin(typed) == EAN
    spaced = f" {typed[:1]} {typed[1:7]}-{typed[7:]} "
    assert validate_gtin(spaced) == EAN, "with the spaces and the dash under the bars"
    part = normalize_part({"name": "Pods", "gtin": typed, "alt_gtins": [_full_width(UPC), EAN, _full_width(UPC_AS_EAN)]})
    assert (part["gtin"], part["alt_gtins"]) == (EAN, [UPC]), "and the same product is kept once, however it was typed"
    # a wrong check digit is wrong in any width
    with pytest.raises(PartValidationError, match="check digit"):
        validate_gtin(_full_width("4006381333932"))


@pytest.mark.parametrize("raw", ["400638133393¹", "⁴006381333931", "①②③④⑤⑥⑦⑧"])
def test_a_superscript_is_no_digit(raw: str) -> None:
    """isdigit() is True for them and int() refuses them: a plain ValueError
    left the command without an answer the form can show."""
    assert raw.isdigit()
    with pytest.raises(PartValidationError, match="8, 12, 13 or 14 digits"):
        validate_gtin(raw)
    with pytest.raises(PartValidationError):
        normalize_part({"name": "Pods", "alt_gtins": [raw]})


def test_a_code_stored_before_is_compared_by_its_ascii_digits() -> None:
    """No migration: a part saved with full-width digits answers to the
    scan as it is, and is stored in ASCII with its next save."""
    stored = {"name": "Pods", "gtin": _full_width(EAN), "alt_gtins": [_full_width(UPC), UPC_AS_EAN]}
    assert part_codes(stored) == [gtin_key(EAN), gtin_key(UPC)]


# ─── the stored part ───────────────────────────────────────────────────────


def test_a_part_answers_to_all_its_barcodes() -> None:
    part = normalize_part({"name": "Dishwasher pods", "gtin": EAN, "alt_gtins": [UPC, f" {OTHER[:1]} {OTHER[1:7]}-{OTHER[7:]} "]})
    assert (part["gtin"], part["alt_gtins"]) == (EAN, [UPC, OTHER])
    assert part_codes(part) == [gtin_key(EAN), gtin_key(UPC), gtin_key(OTHER)]
    # what the shop search and an order say is the part's own GTIN, as before
    assert search_query(part) == EAN
    assert f"GTIN: {EAN}" in order_lines(part)[1] and UPC not in order_lines(part)[1]


def test_a_barcode_is_kept_once() -> None:
    """Again in the list, as the part's own GTIN, or as the same product in
    another length: one entry."""
    part = normalize_part({"name": "Pods", "gtin": UPC, "alt_gtins": [UPC_AS_EAN, OTHER, UPC, OTHER, EAN8]})
    assert part["alt_gtins"] == [OTHER, EAN8]


def test_the_first_barcode_a_part_learns_is_its_own() -> None:
    """A part without a GTIN is taught one by a scan: it becomes its GTIN,
    which the shop search and the order lines read."""
    part = normalize_part({"name": "Oil filter", "alt_gtins": [EAN, UPC]})
    assert (part["gtin"], part["alt_gtins"]) == (EAN, [UPC])


@pytest.mark.parametrize("empty", [None, "", []])
def test_a_part_without_further_barcodes(empty: Any) -> None:
    part = normalize_part({"name": "Seal", "gtin": EAN, "alt_gtins": empty})
    assert part["alt_gtins"] == [] and part_codes(part) == [gtin_key(EAN)]
    assert part_codes(normalize_part({"name": "Seal"})) == []
    # a part stored before 2.126 has no such key
    assert part_codes({"name": "Seal", "gtin": EAN}) == [gtin_key(EAN)]


def test_a_typed_list_is_split_at_commas_not_at_spaces() -> None:
    part = normalize_part({"name": "Pods", "alt_gtins": f"{EAN}, 0 36000-291452;\n{EAN8}"})
    assert (part["gtin"], part["alt_gtins"]) == (EAN, [UPC, EAN8])


@pytest.mark.parametrize("bad", [["4006381333932"], ["12345"], ["HEPA"], {"a": 1}, 4006381333931])
def test_what_is_no_barcode_is_refused(bad: Any) -> None:
    with pytest.raises(PartValidationError):
        normalize_part({"name": "Pods", "alt_gtins": bad})


def test_a_part_has_room_for_twenty_more() -> None:
    def body(n: int) -> str:
        digits = f"20000000{n:04d}"
        total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(digits)))
        return digits + str((10 - total % 10) % 10)

    codes = [body(n) for n in range(MAX_PART_ALT_GTINS + 1)]
    assert len(normalize_part({"name": "Pods", "gtin": EAN, "alt_gtins": codes[:-1]})["alt_gtins"]) == MAX_PART_ALT_GTINS
    with pytest.raises(PartValidationError, match="at most"):
        normalize_part({"name": "Pods", "gtin": EAN, "alt_gtins": codes})


# ─── the commands the panel uses ───────────────────────────────────────────


def _dishwasher(hass: HomeAssistant, **part: Any) -> MockConfigEntry:
    data = build_object_entry_data(object_data=build_object_data(name="Dishwasher"), tasks={})
    data[CONF_PARTS] = {"p1": normalize_part({"id": "p1", "name": "Dishwasher pods", **part})}
    entry = MockConfigEntry(version=1, minor_version=1, domain=DOMAIN, title="Dishwasher", data=data, source="user", unique_id="maintenance_supporter_dishwasher_codes")
    entry.add_to_hass(hass)
    return entry


async def _update(hass: HomeAssistant, entry: MockConfigEntry, **fields: Any):
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/part/update", "entry_id": entry.entry_id, "part_id": "p1", "name": "Dishwasher pods", **fields}
    # through the schema: an unknown key would be refused there
    await call_ws_handler(ws_update_part, hass, conn, ws_update_part._ws_schema(msg))
    await hass.async_block_till_done()
    return conn


def _stored(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    return hass.config_entries.async_get_entry(entry.entry_id).data[CONF_PARTS]["p1"]


async def test_the_panel_adds_a_scanned_barcode_to_a_part(hass: HomeAssistant) -> None:
    """All parts → an unknown barcode → "Add barcode to this part": the
    panel sends the part's name (the command wants it) and the list."""
    g = make_global_entry(hass)
    entry = _dishwasher(hass, gtin=EAN)
    await setup_integration(hass, g, entry)
    assert_ws_success(await _update(hass, entry, alt_gtins=[UPC]))
    assert _stored(hass, entry)["alt_gtins"] == [UPC]
    assert_ws_success(await _update(hass, entry, alt_gtins=[UPC, OTHER]))
    assert (_stored(hass, entry)["gtin"], _stored(hass, entry)["alt_gtins"]) == (EAN, [UPC, OTHER])
    # an edit that says nothing about barcodes leaves them
    assert_ws_success(await _update(hass, entry, storage_location="Pantry"))
    assert _stored(hass, entry)["alt_gtins"] == [UPC, OTHER]


async def test_a_part_without_a_gtin_takes_the_scanned_one(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    entry = _dishwasher(hass)
    await setup_integration(hass, g, entry)
    assert_ws_success(await _update(hass, entry, alt_gtins=[EAN]))
    assert (_stored(hass, entry)["gtin"], _stored(hass, entry)["alt_gtins"]) == (EAN, [])


async def test_a_wrong_barcode_changes_nothing(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    entry = _dishwasher(hass, gtin=EAN, alt_gtins=[UPC])
    await setup_integration(hass, g, entry)
    assert_ws_error(await _update(hass, entry, alt_gtins=[UPC, "4006381333932"]), "invalid_input")
    assert _stored(hass, entry)["alt_gtins"] == [UPC]


async def test_the_form_stores_full_width_digits_as_ascii(hass: HomeAssistant) -> None:
    """Bug review 2026-12-05, U10-9: what the part form sends goes through
    the same rule."""
    g = make_global_entry(hass)
    entry = _dishwasher(hass)
    await setup_integration(hass, g, entry)
    assert_ws_success(await _update(hass, entry, gtin=_full_width(EAN), alt_gtins=[_full_width(UPC)]))
    assert (_stored(hass, entry)["gtin"], _stored(hass, entry)["alt_gtins"]) == (EAN, [UPC])
    # a superscript is refused like any other wrong barcode
    assert_ws_error(await _update(hass, entry, gtin="400638133393¹"), "invalid_input")
    assert _stored(hass, entry)["gtin"] == EAN


async def test_a_new_part_comes_with_its_barcodes(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    entry = _dishwasher(hass)
    await setup_integration(hass, g, entry)
    conn = make_ws_connection()
    msg = {"id": 1, "type": "maintenance_supporter/part/create", "entry_id": entry.entry_id, "name": "Rinse aid", "gtin": EAN8, "alt_gtins": [OTHER]}
    await call_ws_handler(ws_create_part, hass, conn, ws_create_part._ws_schema(msg))
    await hass.async_block_till_done()
    part_id = assert_ws_success(conn)["part_id"]
    made = hass.config_entries.async_get_entry(entry.entry_id).data[CONF_PARTS][part_id]
    assert (made["gtin"], made["alt_gtins"]) == (EAN8, [OTHER])


async def test_all_parts_carries_the_barcodes_the_find_field_reads(hass: HomeAssistant) -> None:
    g = make_global_entry(hass)
    entry = _dishwasher(hass, gtin=EAN, alt_gtins=[UPC], mpn="POD-60")
    await setup_integration(hass, g, entry)
    conn = make_ws_connection()
    await call_ws_handler(ws_parts_overview, hass, conn, {"id": 1, "type": "maintenance_supporter/parts/overview"})
    (row,) = assert_ws_success(conn)["parts"]
    assert (row["gtin"], row["alt_gtins"], row["mpn"], row["name"]) == (EAN, [UPC], "POD-60", "Dishwasher pods")
