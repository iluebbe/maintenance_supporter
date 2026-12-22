"""Spare parts & consumables — pure domain logic.

Maintenance consumes things (filters, seals, descaler, salt). This module owns
the part model and every rule around it, hass-free so it is trivially
unit-testable:

- normalization/validation of the part dict stored in ``entry.data["parts"]``
- reusable parts (#208): a used one is not gone but waits to be ready again
  (charged, sharpened, cleaned, dried, refilled); it still counts as owned
- GTIN validation (GS1 check digit; the GTIN family covers EAN-13/UPC-A/EAN-8)
- edge-triggered stock transitions (``low`` / ``out`` / ``restocked``)
- the **declarative buy-task reconciler**: an auto "Buy {part}" task exists
  exactly while its part opts in AND is low. Computing the desired set and
  diffing against reality makes idempotence and self-healing fall out as
  properties instead of special cases.
- the shopping-search URL resolver (product_url wins; otherwise a configurable
  ``{q}`` template with query precedence GTIN → "{vendor} {mpn}" → name).

Static part definitions live in ``entry.data["parts"]`` (like ``tasks``); the
mutable stock count lives in the per-entry Store (like ``last_performed``) and
is passed in here as a plain ``{part_id: stock}`` map.
"""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Collection, Iterator, Mapping, Sequence
from datetime import date, timedelta
from typing import Any, TypeGuard
from urllib.parse import quote, quote_plus
from uuid import uuid4

from ..const import DEFAULT_CURRENCY_DECIMALS, MAX_TEXT_LENGTH, PARTS_COST_MODES
from .i18n import normalize_language_code
from .numbers import is_number, is_whole
from .pause import is_task_inert
from .rounding import round2

# ── Limits (mirrored in the WS schemas + panel dialog) ──────────────────────
MAX_PARTS_PER_OBJECT = 50
MAX_PART_NAME = 100
MAX_PART_MPN = 64
MAX_PART_VENDOR = 64
MAX_PART_STORAGE_LOCATION = 120
MAX_PART_NOTES = 500
MAX_PART_UNIT = 16
MAX_PART_URL = 500
MAX_PART_COST = 100_000.0
# #294: further barcodes of one part (another brand, another pack size).
MAX_PART_ALT_GTINS = 20
# D#292: how long a newly bought one keeps, and how many dated batches of a
# part the Store holds (purchases with different expiry dates).
MAX_PART_SHELF_LIFE_DAYS = 36_500
MAX_PART_BATCHES = 50
#: A batch is "expiring soon" this many days before its date: the panel
#: marks it and the morning pass announces it once.
PART_EXPIRY_WARNING_DAYS = 14
# Stock counts the part's unit — with a package size (#98 follow-up) that is
# millilitres or grams, where 25 kg of salt is 25 000.
MAX_PART_STOCK = 100_000
MAX_CONSUMES_PER_TASK = 10
MAX_CONSUME_QUANTITY = 10_000

# #208: what happens to a used reusable part before it is ready again. A
# part without ``reuse`` is used up as before. Rechargeable cells and
# swappable packs are charged, mower blades sharpened, washable filters
# cleaned, desiccant dried, gas bottles refilled; "restore" covers the rest.
REUSE_KINDS = ("charge", "sharpen", "clean", "dry", "refill", "restore")

# Marker on auto-created buy tasks: {"part_id": "..."} — the reconciler
# exclusively owns tasks carrying it. Detached (popped) from a COMPLETED buy
# task once its part is restocked, so the task survives as a plain done
# one-off (its cost history stays in the statistics) while the next low
# episode is free to create a fresh reminder.
PART_REF_FIELD = "part_ref"
# What the reconcile changes of a reminder that stays (#323).
RENAMED_FIELDS = ("name", "custom_icon")
def buy_task_part_id(task: Mapping[str, Any]) -> str | None:
    """The part a buy reminder restocks (its ``part_ref``), or None."""
    ref = task.get(PART_REF_FIELD)
    part_id = ref.get("part_id") if isinstance(ref, Mapping) else None
    return str(part_id) if part_id else None


def is_open_buy_task(task: Mapping[str, Any], obj: Mapping[str, Any], last_performed: str | None) -> bool:
    """A buy reminder still to do: it restocks a part, is live (not retired,
    disabled or frozen with its object) and not completed. The shopping list
    and voice "bought …" each spelled this out, and voice took a completed
    reminder for an open one and completed it again (DRY audit 2026-10-12,
    BR5-A8)."""
    return buy_task_part_id(task) is not None and last_performed is None and not is_task_inert(dict(task), dict(obj))


# Set by the buy-task reconcile on a buy task of a paused or archived owner
# whose pool live objects still draw on (#111): the owner's pause does not
# freeze it (helpers.pause.pauses_with_object).
POOL_IN_USE_FIELD = "pool_in_use"

# Label + icon stamped on auto-created buy tasks (design decision: existing
# ``custom`` task type + label instead of a new task-type enum).
BUY_TASK_LABEL = "shopping"
BUY_TASK_ICON = "mdi:cart"
# #323: the same reminder while its part is on order.
RECEIVE_TASK_ICON = "mdi:package-variant-closed"

# Localized "Buy {name}" templates (HA config language; EN fallback). Kept as
# a flat table like templates_i18n — the backend can't reach strings.json for
# runtime-generated names.
_BUY_NAME_TEMPLATES = {
    "en": "Buy {name}",
    "de": "{name} kaufen",
    "fr": "Acheter {name}",
    "es": "Comprar {name}",
    "it": "Acquistare {name}",
    "nl": "{name} kopen",
    "pl": "Kup {name}",
    "pt": "Comprar {name}",
    "cs": "Koupit {name}",
    "sk": "Kúpiť {name}",
    "sl": "Kupi {name}",
    "da": "Køb {name}",
    "fi": "Osta {name}",
    "hi": "{name} खरीदें",
    "ja": "{name}を購入",
    "nb": "Kjøp {name}",
    "ru": "Купить {name}",
    "sv": "Köp {name}",
    "uk": "Купити {name}",
    "zh": "购买{name}",
    "zh-hant": "購買{name}",
    "pt-br": "Comprar {name}",
    "hu": "{name} vásárlása",
    "ko": "{name} 구매",
    "tr": "{name} satın al",
}

# #323: while the part is on order its reminder says the next step. "Buy" is
# placing the order; a list that still says so on the way through a shop gets
# the part bought twice.
_RECEIVE_NAME_TEMPLATES = {
    "en": "Receive {name}",
    "de": "{name} entgegennehmen",
    "fr": "Réceptionner {name}",
    "es": "Recibir {name}",
    "it": "Ricevere {name}",
    "nl": "{name} ontvangen",
    "pl": "Odbierz {name}",
    "pt": "Receber {name}",
    "cs": "Převzít {name}",
    "sk": "Prevziať {name}",
    "sl": "Prevzemi {name}",
    "da": "Modtag {name}",
    "fi": "Vastaanota {name}",
    "hi": "{name} प्राप्त करें",
    "ja": "{name}を受け取る",
    "nb": "Motta {name}",
    "ru": "Получить {name}",
    "sv": "Ta emot {name}",
    "uk": "Отримати {name}",
    "zh": "接收{name}",
    "zh-hant": "接收{name}",
    "pt-br": "Receber {name}",
    "hu": "{name} átvétele",
    "ko": "{name} 수령",
    "tr": "{name} teslim al",
}

# Default shopping-search templates (the "Amazon as fallback" decision);
# overridable via the global ``part_search_url_template`` setting. D#182: the
# HA COUNTRY decides first (an English UI in Germany shops at amazon.de); the
# UI language is the fallback while the country is unset.
_COUNTRY_SEARCH_TEMPLATES = {
    "DE": "https://www.amazon.de/s?k={q}",
    "AT": "https://www.amazon.de/s?k={q}",
    "CH": "https://www.amazon.de/s?k={q}",
    "FR": "https://www.amazon.fr/s?k={q}",
    "IT": "https://www.amazon.it/s?k={q}",
    "ES": "https://www.amazon.es/s?k={q}",
    "NL": "https://www.amazon.nl/s?k={q}",
    "BE": "https://www.amazon.nl/s?k={q}",
    "PL": "https://www.amazon.pl/s?k={q}",
    "SE": "https://www.amazon.se/s?k={q}",
    "TR": "https://www.amazon.com.tr/s?k={q}",
    "BR": "https://www.amazon.com.br/s?k={q}",
    "GB": "https://www.amazon.co.uk/s?k={q}",
    "UK": "https://www.amazon.co.uk/s?k={q}",
    "IE": "https://www.amazon.co.uk/s?k={q}",
    "CA": "https://www.amazon.ca/s?k={q}",
    "AU": "https://www.amazon.com.au/s?k={q}",
    "JP": "https://www.amazon.co.jp/s?k={q}",
    "IN": "https://www.amazon.in/s?k={q}",
    "MX": "https://www.amazon.com.mx/s?k={q}",
    "US": "https://www.amazon.com/s?k={q}",
}
_DEFAULT_SEARCH_TEMPLATES = {
    "de": "https://www.amazon.de/s?k={q}",
    "fr": "https://www.amazon.fr/s?k={q}",
    "it": "https://www.amazon.it/s?k={q}",
    "es": "https://www.amazon.es/s?k={q}",
    "nl": "https://www.amazon.nl/s?k={q}",
    "pl": "https://www.amazon.pl/s?k={q}",
    "sv": "https://www.amazon.se/s?k={q}",
    "ja": "https://www.amazon.co.jp/s?k={q}",
    "pt-br": "https://www.amazon.com.br/s?k={q}",
    "tr": "https://www.amazon.com.tr/s?k={q}",
}
_FALLBACK_SEARCH_TEMPLATE = "https://www.amazon.com/s?k={q}"


class PartValidationError(ValueError):
    """A part payload failed validation."""


# ── GTIN ─────────────────────────────────────────────────────────────────────


def validate_gtin(raw: Any) -> str | None:
    """Normalize + validate a GTIN (EAN-13 / UPC-A / EAN-8 / GTIN-14).

    The GS1 GTIN family is the worldwide standard — EAN-13 is GTIN-13, the
    North-American UPC-A is GTIN-12 (an EAN-13 with a leading zero). Accepts
    8/12/13/14 digits (spaces/dashes tolerated), verifies the GS1 mod-10 check
    digit, and returns the normalized digit string. ``None`` for empty input;
    raises :class:`PartValidationError` for malformed input.

    The digits are stored as ASCII whatever they were typed as: an input
    method in full-width mode gave full-width digits, which were stored as
    typed and never equalled what a scanner sends. Decimal digits only
    (``isdecimal``): ``isdigit`` also took a superscript, which then failed
    in ``int`` with a plain ValueError (bug review 2026-12-05, U10-9).
    """
    if raw is None:
        return None
    s = re.sub(r"[\s-]", "", str(raw))
    if not s:
        return None
    if not s.isdecimal() or len(s) not in (8, 12, 13, 14):
        raise PartValidationError("gtin must be 8, 12, 13 or 14 digits (EAN/UPC/GTIN)")
    s = _ascii_digits(s)
    digits = [int(c) for c in s]
    check = digits[-1]
    total = 0
    # GS1: number positions from the RIGHT starting at 1 (the check digit);
    # even positions weigh 3, odd weigh 1.
    for i, d in enumerate(reversed(digits[:-1]), start=2):
        total += d * (3 if i % 2 == 0 else 1)
    if (10 - total % 10) % 10 != check:
        raise PartValidationError("gtin check digit is invalid")
    return s


def _ascii_digits(text: str) -> str:
    """The decimal digits of ``text`` as ASCII digits, whatever they were
    typed as (full-width ones from an input method); the rest as it is."""
    return "".join(str(int(c)) if c.isdecimal() else c for c in text)


def gtin_key(code: str) -> str:
    """One product, one key: a GTIN in its 14-digit form (#294).

    The same barcode reads as 12 digits from one scanner (UPC-A) and as 13
    from the next (EAN-13 with a leading zero); GS1 pads them all to 14.
    Panel twin: helpers/part-codes.ts gtinKey.
    """
    return code.zfill(14)


def part_codes(part: Mapping[str, Any]) -> list[str]:
    """Every barcode a part answers to, as keys: its GTIN and the further
    ones (#294). The purchase by barcode finds the part through these.

    A code stored before full-width digits were turned into ASCII ones is
    read as its ASCII digits here, so the part is found without anybody
    saving it again (bug review 2026-12-05, U10-9). Panel twin:
    helpers/part-codes.ts partCodeKeys."""
    codes = [part.get("gtin"), *(part.get("alt_gtins") or [])]
    return list(dict.fromkeys(gtin_key(_ascii_digits(code)) for code in codes if isinstance(code, str) and code))


def _clean_alt_gtins(raw: Any, primary: str | None) -> list[str]:
    """The further barcodes of a part (#294): the same thing from another
    brand or in another pack size, so a purchase is found whichever was
    bought. Each a valid GTIN; one that repeats the part's own GTIN or
    another entry (in any length) is dropped."""
    if raw in (None, ""):
        return []
    if isinstance(raw, str):
        raw = [code for code in re.split(r"[,;\n]+", raw) if code.strip()]
    if not isinstance(raw, (list, tuple)):
        raise PartValidationError("alt_gtins must be a list of barcodes")
    seen = {gtin_key(primary)} if primary else set()
    codes: list[str] = []
    for item in raw:
        code = validate_gtin(item)
        if code is None or gtin_key(code) in seen:
            continue
        seen.add(gtin_key(code))
        codes.append(code)
    if len(codes) > MAX_PART_ALT_GTINS:
        raise PartValidationError(f"at most {MAX_PART_ALT_GTINS} further barcodes per part")
    return codes


# ── Part normalization ───────────────────────────────────────────────────────


def _clean_str(raw: Any, field: str, max_len: int) -> str:
    s = str(raw or "").strip()
    if len(s) > max_len:
        raise PartValidationError(f"{field} must be at most {max_len} characters")
    return s


_HTTP_URL = re.compile(r"^https?://", re.IGNORECASE)


def is_http_url(url: str) -> bool:
    """An absolute http(s) URL of at most MAX_PART_URL characters — a part's
    shop page and the shopping-search template. The scheme in any case, as
    the panel's isSafeHttpUrl reads it: the JSON import's own pre-filter let
    "HTTPS://…" through, this check refused it, and the whole part was
    dropped (DRY audit 2026-10-12)."""
    return len(url) <= MAX_PART_URL and bool(_HTTP_URL.match(url))


# #265: a supplier without a web shop is ordered from by e-mail.
_MAILTO_URL = re.compile(r"^mailto:[^\s@?,;]+@[^\s@?,;]+\.[^\s@?,;]+(\?\S*)?$", re.IGNORECASE)
_BARE_EMAIL = re.compile(r"^[^\s@?,;:/]+@[^\s@?,;:/]+\.[^\s@?,;:/]+$")


def is_mailto_url(url: str) -> bool:
    """A ``mailto:`` link to one address, optionally with its own
    ``?subject=…`` part, of at most MAX_PART_URL characters (#265)."""
    return len(url) <= MAX_PART_URL and bool(_MAILTO_URL.match(url))


def is_part_url(url: str) -> bool:
    """What a part's ``product_url`` may be: a shop page or an order address."""
    return is_http_url(url) or is_mailto_url(url)


def _clean_url(raw: Any) -> str:
    s = str(raw or "").strip()
    if not s:
        return ""
    # A bare address typed into the field is meant as one to write to.
    if _BARE_EMAIL.match(s):
        s = f"mailto:{s}"
    if not is_part_url(s):
        raise PartValidationError("product_url must be an http(s) URL or a mailto: address")
    return s


def _is_count(value: Any) -> TypeGuard[float]:
    """A number a stock can be: an int or a float, no bool, and finite. A
    file can say ``NaN`` or ``Infinity``, and ``nan < 0`` is false, so a range
    test alone lets it pass (review 2026-12-06, H3). An integer too large for
    a float is none either."""
    if not is_number(value):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def portable_stock(part: Mapping[str, Any], raw: Any) -> dict[str, Any]:
    """The stock a backup row carries for the normalized ``part``, with a
    reusable part's used ones waiting (#208): a count from 0 for the stock,
    above 0 for the pile, anything else stays behind. The fresh entry's first
    setup moves both into the Store (storage.async_migrate_to_store). The JSON
    import and the flow step it hands over to each spelled this out (DRY
    audit 2026-10-12)."""
    if not isinstance(raw, Mapping):
        return {}
    stock = raw.get("stock")
    if not _is_count(stock) or stock < 0:
        return {}
    out: dict[str, Any] = {"stock": stock}
    waiting = raw.get("restoring")
    if part.get("reuse") and _is_count(waiting) and waiting > 0:
        out["restoring"] = waiting
    # D#292: the dated part of the stock goes along with it. Not for a
    # reusable part, which has no expiry date (bug review 2026-12-05, P10-6).
    batches = [] if part.get("reuse") else clean_batches(raw.get("batches"), stock)
    if batches:
        out["batches"] = batches
    return out


def portable_order(raw: Any) -> dict[str, Any]:
    """The open order (#261) a backup row carries, as ``{"on_order": …}``
    or nothing. It lives in the Store next to the stock and was left out
    of the backup: restored, the part was not on order and its reminder
    went or came due (audit 2026-11-14, L9-2). A part whose stock is not
    counted can be on order too, so this does not depend on the stock."""
    order = raw.get("on_order") if isinstance(raw, Mapping) else None
    if not isinstance(order, Mapping):
        return {}
    quantity = order.get("quantity")
    if not is_number(quantity) or not 0 < quantity <= MAX_PART_STOCK:
        return {}
    expected = order.get("expected")
    try:
        expected = date.fromisoformat(expected).isoformat() if isinstance(expected, str) else None
    except ValueError:
        expected = None
    ordered_at = order.get("ordered_at")
    note = order.get("note")
    return {
        "on_order": {
            "quantity": float(quantity),
            "expected": expected,
            "ordered_at": ordered_at[:40] if isinstance(ordered_at, str) else None,
            "note": (note.strip()[:MAX_TEXT_LENGTH] or None) if isinstance(note, str) else None,
        }
    }


def _clean_cost(raw: Any) -> float | None:
    if raw in (None, ""):
        return None
    try:
        v = round2(float(raw))
    except (TypeError, ValueError) as err:
        raise PartValidationError("cost must be a number") from err
    if not 0 <= v <= MAX_PART_COST:
        raise PartValidationError("cost out of range")
    return v


def round_qty(v: float) -> float | int:
    """Canonical quantity rounding (#98 decimal consumables): 2 decimals,
    whole numbers collapse back to int so exports/UI stay clean."""
    r = round2(float(v))
    return int(r) if r.is_integer() else r


def _clean_package_size(raw: Any) -> float | int | None:
    """How many units one bought package holds (a 500 ml can), or None.

    With a package size a part is BOUGHT in packages and USED in its unit:
    stock, consumption and the reorder threshold count units (ml), while the
    restock amount counts packages and the price is per package — the split
    Discussion #98 asked for, so a 500 ml can at 4.99 prices a 30 ml job
    without a per-millilitre price nobody can type.
    """
    size = _clean_stock(raw, "package_size")
    if size is None or size == 0:
        return None
    return size


def packages_bought(part: Mapping[str, Any], packages: float | None = None) -> float:
    """How many packages a purchase counts (units without a package size):
    ``packages`` when it is a positive number, else the part's restock
    amount when that is one, else one. The purchase, voice "bought", the
    restock and the price paid each spelled it out, and disagreed on a
    negative count (DRY audit 2026-10-30, BR6-B2). Panel twin:
    parts-cost.ts packagesBought."""
    for value in (packages, part.get("restock_quantity")):
        if is_number(value) and 0 < value < float("inf"):
            return float(value)
    return 1.0


def restock_units(part: Mapping[str, Any], packages: float | None = None) -> float:
    """What a purchase adds to the stock, in the part's unit.

    ``packages`` is what was actually bought (a completion's
    ``restock_quantity``), else the part's own restock amount, else one.
    Without a package size a "package" is one unit — the old behaviour.
    """
    count = packages_bought(part, packages)
    size = part.get("package_size")
    return round_qty(count * float(size)) if size else round_qty(count)


def unit_price(part: Mapping[str, Any]) -> float | None:
    """The price of ONE stock unit: the package price spread over its
    contents, or the plain price without a package size."""
    cost = part.get("cost")
    if cost is None:
        return None
    size = part.get("package_size")
    return float(cost) / float(size) if size else float(cost)


def _clean_stock(raw: Any, field: str) -> float | int | None:
    """Stock-ish number or None. ``stock: None`` = inventory not tracked.

    Decimal quantities are allowed (#98 — half a can of spray is 0.5),
    rounded to 2 decimals.
    """
    if raw in (None, ""):
        return None
    try:
        v = float(raw)
    except (TypeError, ValueError) as err:
        raise PartValidationError(f"{field} must be a number") from err
    if not 0 <= v <= MAX_PART_STOCK:
        raise PartValidationError(f"{field} out of range (0-{MAX_PART_STOCK})")
    return round_qty(v)


def _clean_cost_mode(raw: Any) -> str | None:
    """#222: when this part counts as spending (one of PARTS_COST_MODES), or
    None to follow the household setting."""
    if raw in (None, ""):
        return None
    if raw not in PARTS_COST_MODES:
        raise PartValidationError(f"cost_mode must be one of {', '.join(PARTS_COST_MODES)}")
    return str(raw)


def _clean_shelf_life(raw: Any) -> int | None:
    """Days a newly bought one keeps (D#292), or None: it does not expire."""
    if raw in (None, "", 0, "0", False):
        return None
    try:
        days = int(float(raw))
    except (TypeError, ValueError) as err:
        raise PartValidationError("shelf_life_days must be a number of days") from err
    if not 1 <= days <= MAX_PART_SHELF_LIFE_DAYS:
        raise PartValidationError(f"shelf_life_days out of range (1-{MAX_PART_SHELF_LIFE_DAYS})")
    return days


# ── Dated batches (D#292) ────────────────────────────────────────────────────
#
# "Two identical parts with different expiration dates." The stock stays one
# number. Beside it the Store keeps the part of it that has a date:
# ``[{"quantity": 2, "expires": "2027-03-01"}, ...]``; what is left has none.
# Use takes what expires first, so nobody has to say which box was opened.


def clean_batches(raw: Any, stock: float | None) -> list[dict[str, Any]]:
    """Dated batches as the Store keeps them: an ISO day and a quantity
    above zero each, one entry per day, the earliest first, and together
    never more than ``stock`` (the earliest give way: they were used)."""
    if not isinstance(raw, (list, tuple)) or not stock or stock <= 0:
        return []
    by_day: dict[str, float] = {}
    warned: set[str] = set()
    for item in raw:
        if not isinstance(item, Mapping):
            continue
        quantity, expires = item.get("quantity"), item.get("expires")
        # A quantity that is no number is that batch's fault alone: "nan <= 0"
        # is false, so it went into the sum below, and with the sum no number
        # every batch of the part was taken away (review 2026-12-06).
        if not _is_count(quantity) or quantity <= 0 or not isinstance(expires, str):
            continue
        try:
            day = date.fromisoformat(expires[:10]).isoformat()
        except ValueError:
            continue
        # No batch holds more than the stock. Without the bound one absurd
        # number (1e300) swallows the others in the float arithmetic below.
        by_day[day] = by_day.get(day, 0) + min(float(quantity), float(stock))
        if item.get("warned"):
            warned.add(day)
    batches: list[dict[str, Any]] = []
    for day, quantity in sorted(by_day.items()):
        batch: dict[str, Any] = {"quantity": round_qty(quantity), "expires": day}
        if day in warned:
            batch["warned"] = True
        batches.append(batch)
    batches = take_from_batches(batches, sum(float(b["quantity"]) for b in batches) - float(stock))
    return batches[-MAX_PART_BATCHES:]


def take_from_batches(batches: Sequence[Mapping[str, Any]], quantity: float) -> list[dict[str, Any]]:
    """``batches`` (earliest first) after ``quantity`` was used: what expires
    first goes first. More than they hold empties them; the rest came from
    the stock without a date."""
    left = round2(float(quantity))
    kept: list[dict[str, Any]] = []
    for batch in batches:
        if left <= 0:
            kept.append(dict(batch))
            continue
        rest = round_qty(float(batch["quantity"]) - left)
        left = round2(left - float(batch["quantity"]))
        if rest > 0:
            kept.append({**batch, "quantity": rest})
    return kept


def batch_expiry(part: Mapping[str, Any], bought_on: date, on_package: date | None = None, *, undated: bool = False) -> date | None:
    """When a purchase expires: the date on the package when one was given,
    else the day it was bought plus the part's shelf life, else never. A
    reusable part (charged, sharpened and used again) has no such date, and
    neither has a purchase booked as ``undated`` (the form's date field was
    emptied: the date shown is the date booked)."""
    if part.get("reuse") or undated:
        return None
    if on_package is not None:
        return on_package
    days = part.get("shelf_life_days")
    return bought_on + timedelta(days=int(days)) if is_whole(days) and days > 0 else None


def part_quantity_text(quantity: Any, unit: Any) -> str:
    """An amount of a part as a notification says it: "2 pcs", "0.5 l",
    and "3×" for a part without a unit."""
    amount = round_qty(float(quantity))
    return f"{amount} {unit}" if unit else f"{amount}×"


def valid_expiry(expires: date, bought_on: date) -> bool:
    """A date a purchase may carry: not before the day it was bought, and
    within what a shelf life may be (a year 9999 overflows date math)."""
    return bought_on <= expires <= bought_on + timedelta(days=MAX_PART_SHELF_LIFE_DAYS)


def expired_quantity(batches: Sequence[Mapping[str, Any]], today: date) -> float:
    """How much of the stock is past its date. The date itself is the last
    good day, as on a package."""
    day = today.isoformat()
    return float(round_qty(sum(float(b["quantity"]) for b in batches if b["expires"] < day)))


def next_expiry(batches: Sequence[Mapping[str, Any]]) -> str | None:
    """The earliest date among the batches (ISO), or None."""
    return min((str(b["expires"]) for b in batches), default=None)


def usable_on(stock: float | None, batches: Sequence[Mapping[str, Any]], day: date) -> float | None:
    """What of the stock is still good on ``day`` (a task's due date)."""
    if stock is None:
        return None
    return float(round_qty(max(0.0, float(stock) - expired_quantity(batches, day))))


def short_for_tasks(
    part_id: str, stock: float | None, batches: Sequence[Mapping[str, Any]], tasks: Sequence[Mapping[str, Any]]
) -> list[dict[str, Any]]:
    """The tasks that will find too little of a part still good on their due
    date, although there is enough of it today (D#292): "an epoxy about to
    expire right before I need it".

    ``tasks`` are the object's task summaries (``id``, ``name``, ``next_due``,
    ``consumes_parts``; an archived or disabled one is skipped). Returns
    ``[{task_id, task_name, due, needed, usable}]``, the earliest due first.
    Only dated stock can run short this way; without batches the list is
    empty, and a part that is short today already has its low mark.
    """
    if stock is None or not batches:
        return []
    short: list[dict[str, Any]] = []
    for task in tasks:
        if task.get("archived") or task.get("enabled") is False:
            continue
        due_raw = task.get("next_due")
        if not isinstance(due_raw, str):
            continue
        try:
            due = date.fromisoformat(due_raw[:10])
        except ValueError:
            continue
        needed = sum(
            float(link.get("quantity", 1) or 1)
            for link in task.get("consumes_parts") or []
            if isinstance(link, Mapping) and link.get("part_id") == part_id and not link.get("entry_id")
        )
        if needed <= 0 or needed > float(stock):
            continue
        usable = usable_on(stock, batches, due)
        if usable is not None and usable < needed:
            short.append(
                {"task_id": task.get("id"), "task_name": task.get("name"), "due": due.isoformat(), "needed": round_qty(needed), "usable": round_qty(usable)}
            )
    return sorted(short, key=lambda row: row["due"])


def _clean_reuse(raw: Any) -> str | None:
    """One of :data:`REUSE_KINDS`, or None for a part that is used up."""
    if raw in (None, "", False):
        return None
    if raw not in REUSE_KINDS:
        raise PartValidationError(f"reuse must be one of {', '.join(REUSE_KINDS)}")
    return str(raw)


def normalize_part(raw: Mapping[str, Any]) -> dict[str, Any]:
    """Validate + normalize one part definition (the stored static shape).

    ``stock`` is intentionally NOT part of this dict — the mutable count lives
    in the per-entry Store. A part with no tracked stock is a catalog-only
    entry (identifiers + links), which is a valid, useful state.
    """
    if not isinstance(raw, Mapping):
        raise PartValidationError("part must be an object")
    name = _clean_str(raw.get("name"), "name", MAX_PART_NAME)
    if not name:
        raise PartValidationError("part name must not be empty")
    gtin = validate_gtin(raw.get("gtin"))
    alt_gtins = _clean_alt_gtins(raw.get("alt_gtins"), gtin)
    if gtin is None and alt_gtins:
        # The first barcode a part learns is its own: the shop search and
        # the order lines read "gtin".
        gtin = alt_gtins.pop(0)
    part: dict[str, Any] = {
        "id": str(raw.get("id") or uuid4().hex),
        "name": name,
        "mpn": _clean_str(raw.get("mpn"), "mpn", MAX_PART_MPN),
        "gtin": gtin,
        # #294: further barcodes this part answers to.
        "alt_gtins": alt_gtins,
        "vendor": _clean_str(raw.get("vendor"), "vendor", MAX_PART_VENDOR),
        "storage_location": _clean_str(raw.get("storage_location"), "storage_location", MAX_PART_STORAGE_LOCATION),
        "product_url": _clean_url(raw.get("product_url")),
        "notes": _clean_str(raw.get("notes"), "notes", MAX_PART_NOTES),
        "unit": _clean_str(raw.get("unit"), "unit", MAX_PART_UNIT),
        "cost": _clean_cost(raw.get("cost")),
        "reorder_threshold": _clean_stock(raw.get("reorder_threshold"), "reorder_threshold"),
        "restock_quantity": _clean_stock(raw.get("restock_quantity"), "restock_quantity"),
        # #98 follow-up: bought in packages, used and stocked in the unit.
        "package_size": _clean_package_size(raw.get("package_size")),
        "auto_buy_task": bool(raw.get("auto_buy_task")),
        "reuse": _clean_reuse(raw.get("reuse")),
        # D#292: days a newly bought one keeps; None = it does not expire.
        "shelf_life_days": _clean_shelf_life(raw.get("shelf_life_days")),
        # #222: purchase / use, or None = the household setting.
        "cost_mode": _clean_cost_mode(raw.get("cost_mode")),
        # Receipt/datasheet via the refcounted DocumentStore (not inline files).
        "doc_id": _clean_str(raw.get("doc_id"), "doc_id", 64) or None,
    }
    return part


def link_quantity(raw: Any) -> float | int:
    """A part link's quantity as it is stored: 0.01..MAX_CONSUME_QUANTITY,
    and 1 for anything that is no such number. One rule for a task's links
    and for the parts an imported history entry recorded (review 2026-12-06,
    M5)."""
    try:
        qty = float(raw)
    except (TypeError, ValueError, OverflowError):
        qty = 1.0
    # Decimal consumption is allowed (#98). Zero/negative behaves like
    # invalid input (falls back to 1), matching the old integer clamp.
    # So does what is no number at all: float("nan") succeeds, "nan <= 0"
    # is false and min(nan, cap) is nan, which went into the entry and
    # from there into the stock (review 2026-12-06, H3).
    if not math.isfinite(qty) or qty <= 0:
        qty = 1.0
    # Two decimals are kept: 0.001 rounded to 0, a link that used nothing
    # (review 2026-12-06, follow-up B6).
    return round_qty(min(qty, MAX_CONSUME_QUANTITY)) or 1


def sanitize_consumes_parts(
    raw: Any,
    valid_part_ids: set[str] | None = None,
    *,
    foreign_part_ids: Callable[[str], set[str] | None] | None = None,
) -> list[dict[str, Any]]:
    """Cap/clean a task's ``consumes_parts`` list.

    Shape is ``[{part_id, quantity, entry_id?}]``. A link WITHOUT ``entry_id``
    consumes a part of the task's own object, which is every link written
    before 2.45 and stays the default. With ``entry_id`` it consumes a pool
    owned by another object (#111) — several appliances drawing on one box of
    filters — and ``foreign_part_ids`` is asked whether that entry really has
    that part. Without the callback, foreign links are dropped rather than
    trusted.

    Unknown ids are dropped when the corresponding validator is given; quantity
    is clamped to 1..MAX_CONSUME_QUANTITY; duplicates collapse (last wins).

    The dedupe key is the (entry_id, part_id) PAIR, not the id alone: part ids
    are uuid4 in general but the battery fleet mints deterministic ones
    (``batt_aa``), so two objects genuinely can carry the same id.
    """
    if not isinstance(raw, list):
        return []
    out: dict[tuple[str | None, str], dict[str, Any]] = {}
    for item in raw[:MAX_CONSUMES_PER_TASK]:
        if not isinstance(item, Mapping):
            continue
        part_id = str(item.get("part_id") or "").strip()
        if not part_id:
            continue
        entry_id = str(item.get("entry_id") or "").strip() or None
        if entry_id is None:
            if valid_part_ids is not None and part_id not in valid_part_ids:
                continue
        else:
            known = foreign_part_ids(entry_id) if foreign_part_ids else None
            if known is None or part_id not in known:
                continue
        link: dict[str, Any] = {
            "part_id": part_id,
            "quantity": link_quantity(item.get("quantity", 1)),
        }
        # Only written when the pool lives elsewhere, so a same-object link is
        # byte-identical to what every earlier version wrote.
        if entry_id is not None:
            link["entry_id"] = entry_id
        out[(entry_id, part_id)] = link
    return list(out.values())


# ── Link traversal (task level AND per phase) ────────────────────────────────


def iter_part_links(task: Mapping[str, Any]) -> Iterator[dict[str, Any]]:
    """Every part link of a task: its ``consumes_parts`` AND each phase's (#139).

    A phase may override which parts a completion consumes, so its links are
    as real as the task's. Replace, the shared-pool owner hand-over and the
    JSON import each walked the task level only — a phase link kept pointing
    at the retired / deleted / pre-import part (bug audit 2026-09-27). Every
    walker goes through this one.
    """
    links = task.get("consumes_parts")
    if isinstance(links, list):
        yield from (link for link in links if isinstance(link, dict))
    phases = task.get("phases")
    if isinstance(phases, Mapping):
        for pdef in phases.values():
            plinks = pdef.get("consumes_parts") if isinstance(pdef, Mapping) else None
            if isinstance(plinks, list):
                yield from (link for link in plinks if isinstance(link, dict))


def map_part_link_lists(task: Mapping[str, Any], rewrite: Callable[[list[Any]], list[Any]]) -> tuple[dict[str, Any], bool]:
    """A copy of ``task`` with each list of part links (the task's and each
    phase's, see :func:`iter_part_links`) passed through ``rewrite``; a list
    left empty is removed. Returns ``(task, changed)``, the input is never
    mutated. The one walker of where a task keeps part links: link by link
    (:func:`map_part_links`) and the battery fleet's id migration, which folds
    two links that now name one part (DRY audit 2026-10-30, BR6-B6)."""
    changed = False

    def _apply(links: list[Any]) -> list[Any]:
        nonlocal changed
        new = rewrite(links)
        if new != links:
            changed = True
        return new

    new_task = dict(task)
    links = task.get("consumes_parts")
    if isinstance(links, list):
        kept = _apply(links)
        if kept:
            new_task["consumes_parts"] = kept
        else:
            new_task.pop("consumes_parts", None)
    phases = task.get("phases")
    if isinstance(phases, Mapping):
        new_phases: dict[str, Any] = {}
        for pid, pdef in phases.items():
            if isinstance(pdef, Mapping) and isinstance(pdef.get("consumes_parts"), list):
                pdef = dict(pdef)
                kept = _apply(pdef["consumes_parts"])
                if kept:
                    pdef["consumes_parts"] = kept
                else:
                    pdef.pop("consumes_parts", None)
            new_phases[pid] = pdef
        new_task["phases"] = new_phases
    return new_task, changed


def map_part_links(
    task: Mapping[str, Any], rewrite: Callable[[dict[str, Any]], dict[str, Any] | None]
) -> tuple[dict[str, Any], bool]:
    """A copy of ``task`` with every part link (task level and per phase, see
    :func:`iter_part_links`) passed through ``rewrite``; ``None`` drops the
    link, and a list left empty is removed. Returns ``(task, changed)`` —
    the input is never mutated."""

    def _rewrite_list(links: list[Any]) -> list[Any]:
        out: list[Any] = []
        for link in links:
            new = rewrite(dict(link)) if isinstance(link, dict) else None
            if new is not None:
                out.append(new)
        return out

    return map_part_link_lists(task, _rewrite_list)


def map_used_parts(history: list[Any], rewrite: Callable[[list[Any]], list[Any]]) -> tuple[list[Any], int]:
    """A copy of a task's history with each entry's ``used_parts`` passed
    through ``rewrite``. Returns ``(history, entries changed)``. A pool's new
    home (shared_parts) and the battery fleet's id migration each walked it
    (DRY audit 2026-10-30, BR6-B6)."""
    out: list[Any] = []
    touched = 0
    for entry in history:
        used = entry.get("used_parts") if isinstance(entry, dict) else None
        if isinstance(used, list):
            new = rewrite(used)
            if new != used:
                entry = {**entry, "used_parts": new}
                touched += 1
        out.append(entry)
    return out, touched


# ── Stock rules ──────────────────────────────────────────────────────────────


def on_hand(part: Mapping[str, Any], stock: float | None, restoring: float | None = None) -> float | None:
    """What the household owns of a part: its stock, and for a reusable part
    (#208) also the used ones waiting to be ready again. Charging cells are
    not bought again, so buying, the low/out events and the reorder
    threshold all read this. None while the stock is not tracked."""
    if stock is None:
        return None
    if part.get("reuse") and restoring:
        return round_qty(float(stock) + float(restoring))
    return stock


def part_is_low(part: Mapping[str, Any], stock: float | None) -> bool:
    """Tracked stock at/below the reorder threshold (pass :func:`on_hand`
    for a reusable part)."""
    threshold = part.get("reorder_threshold")
    return stock is not None and threshold is not None and stock <= float(threshold)


def is_part_low(part: Mapping[str, Any], stock: float | None, restoring: float | None = None) -> bool:
    """Low on what the household owns: the stock plus a reusable part's used
    ones waiting (:func:`on_hand`) at or below the reorder threshold. The low
    sensors, the parts overview, the objects payload and voice each combined
    the two themselves (DRY audit 2026-10-12)."""
    return part_is_low(part, on_hand(part, stock, restoring))


def part_wants_buy_task(part: Mapping[str, Any]) -> bool:
    return bool(part.get("auto_buy_task")) and part.get("reorder_threshold") is not None


def stock_transition(part: Mapping[str, Any], old: float | None, new: float | None) -> str | None:
    """The edge this stock change crossed, if any: ``low`` / ``out`` / ``restocked``.

    Edge-triggered on purpose — a further decrease while already low never
    re-nags, and automations get exactly one event per crossing.
    """
    if new is None:
        return None
    was_low = part_is_low(part, old)
    is_low = part_is_low(part, new)
    if new == 0 and (old is None or old > 0):
        return "out"
    if is_low and not was_low:
        return "low"
    if was_low and not is_low:
        return "restocked"
    return None


# ── Shopping-search URL ──────────────────────────────────────────────────────


def default_search_template(lang: str, country: str | None = None) -> str:
    """The built-in shopping-search template: the HA country's Amazon store
    when the country is set and known (D#182), else the UI language's, else
    amazon.com."""
    code = str(country or "").strip().upper()
    if code in _COUNTRY_SEARCH_TEMPLATES:
        return _COUNTRY_SEARCH_TEMPLATES[code]
    return _DEFAULT_SEARCH_TEMPLATES.get(normalize_language_code(lang), _FALLBACK_SEARCH_TEMPLATE)


def valid_search_template(template: Any) -> bool:
    """Whether a user-supplied search template is usable: an http(s) URL
    carrying the ``{q}`` placeholder (the sanitiser's rule; "" = automatic)."""
    s = str(template or "").strip()
    return bool(s) and is_http_url(s) and "{q}" in s


def search_query(part: Mapping[str, Any]) -> str:
    """Query precedence: GTIN (most precise) → "{vendor} {mpn}" → name."""
    if part.get("gtin"):
        return str(part["gtin"])
    mpn = str(part.get("mpn") or "").strip()
    if mpn:
        vendor = str(part.get("vendor") or "").strip()
        return f"{vendor} {mpn}".strip()
    return str(part.get("name") or "")


def order_lines(part: Mapping[str, Any]) -> list[str]:
    """What to order, as the buy task's notes and an order e-mail say it:
    the amount and name, then the identifiers a supplier needs."""
    lines: list[str] = []
    qty = part.get("restock_quantity") or 1
    unit = f" {part['unit']}" if part.get("unit") else ""
    if part.get("package_size"):
        # Bought in packages: "2 × Glass cleaner (500 ml)".
        lines.append(f"{qty} × {part['name']} ({part['package_size']}{unit})")
    else:
        lines.append(f"{qty}×{unit} {part['name']}".replace("× ", "× ").strip())
    idents = " · ".join(
        p
        for p in (
            f"{part['vendor']}" if part.get("vendor") else "",
            f"MPN: {part['mpn']}" if part.get("mpn") else "",
            f"GTIN: {part['gtin']}" if part.get("gtin") else "",
        )
        if p
    )
    if idents:
        lines.append(idents)
    return lines


def order_mail_url(part: Mapping[str, Any]) -> str | None:
    """A part ordered by e-mail (#265): its ``mailto:`` address with the
    part's name as the subject and what to order as the text. A link that
    brings its own ``?subject=…`` is the user's wording and stays as it is.
    None for any other link."""
    url = str(part.get("product_url") or "")
    if not is_mailto_url(url):
        return None
    if "?" in url:
        return url
    subject = quote(str(part.get("name") or ""), safe="")
    body = quote("\n".join(order_lines(part)), safe="")
    return f"{url}?subject={subject}&body={body}"


def resolve_shopping_url(part: Mapping[str, Any], template: str | None, lang: str, country: str | None = None) -> str:
    """The link to buy this part: ``product_url`` wins; else the search
    template — the explicit one, or the default by country then language."""
    if part.get("product_url"):
        return order_mail_url(part) or str(part["product_url"])
    tpl = (template or "").strip() or default_search_template(lang, country)
    if "{q}" not in tpl:
        tpl = tpl.rstrip("/") + "?q={q}"
    return tpl.replace("{q}", quote_plus(search_query(part)))


# ── Buy-task construction + declarative reconcile ────────────────────────────


def buy_task_name(part_name: str, lang: str) -> str:
    tpl = _BUY_NAME_TEMPLATES.get(normalize_language_code(lang), _BUY_NAME_TEMPLATES["en"])
    return tpl.replace("{name}", part_name)


def receive_task_name(part_name: str, lang: str) -> str:
    """The reminder's name while its part is on order (#323)."""
    tpl = _RECEIVE_NAME_TEMPLATES.get(normalize_language_code(lang), _RECEIVE_NAME_TEMPLATES["en"])
    return tpl.replace("{name}", part_name)


def reminder_step(task_name: str, part_name: str) -> str | None:
    """Which step a reminder's name says: ``"buy"``, ``"receive"``, or None
    for a name the user gave it. In any language: a household that changed
    Home Assistant's language keeps reminders named in the old one."""
    if task_name in {tpl.replace("{name}", part_name) for tpl in _BUY_NAME_TEMPLATES.values()}:
        return "buy"
    if task_name in {tpl.replace("{name}", part_name) for tpl in _RECEIVE_NAME_TEMPLATES.values()}:
        return "receive"
    return None


def renamed_reminder(task_name: str, old_part: str, new_part: str, lang: str) -> str | None:
    """An open reminder's name after its part was renamed, or None for a name
    of the user's own. Left with the old one it was no longer known as ours,
    and said *Receive* after the order was cancelled (bug audit 2026-12-22,
    C4)."""
    step = reminder_step(task_name, old_part)
    if step is None or old_part == new_part:
        return None
    return receive_task_name(new_part, lang) if step == "receive" else buy_task_name(new_part, lang)


def _say_next_step(task: dict[str, Any], part: Mapping[str, Any], on_order: bool, lang: str) -> None:
    """Name an open reminder after its part's next step (#323): *Receive ...*
    while the part is on order, *Buy ...* again when the order fell through.
    A name of the user's own stays, and so does an icon of their own."""
    part_name = str(part.get("name") or "")
    wanted = "receive" if on_order else "buy"
    said = reminder_step(str(task.get("name") or ""), part_name)
    if said is not None and said != wanted:
        task["name"] = receive_task_name(part_name, lang) if on_order else buy_task_name(part_name, lang)
    icon, other = (RECEIVE_TASK_ICON, BUY_TASK_ICON) if on_order else (BUY_TASK_ICON, RECEIVE_TASK_ICON)
    if task.get("custom_icon") == other:
        task["custom_icon"] = icon


def buy_task_notes(part: Mapping[str, Any], stock: float | None, decimals: int = DEFAULT_CURRENCY_DECIMALS) -> str:
    """Self-contained purchase notes: identifiers, qty, price, storage spot.

    Deliberately mostly language-neutral (labels are identifiers like MPN/GTIN;
    the storage location is the user's own text).
    """
    lines = order_lines(part)
    qty = part.get("restock_quantity") or 1
    unit = f" {part['unit']}" if part.get("unit") else ""
    if part.get("cost") is not None:
        lines.append(f"≈ {part['cost']:.{decimals}f} × {qty}")
    if stock is not None:
        lines.append(f"◎ {stock}{unit}")
    if part.get("storage_location"):
        lines.append(f"→ {part['storage_location']}")
    return "\n".join(lines)


def build_buy_task(
    part: Mapping[str, Any],
    stock: float | None,
    *,
    object_id: str,
    lang: str,
    search_template: str | None,
    today: date,
    decimals: int = DEFAULT_CURRENCY_DECIMALS,
    country: str | None = None,
) -> dict[str, Any]:
    """The one-off shopping reminder for a low part (due today, actionable now)."""
    return {
        "id": uuid4().hex,
        "object_id": object_id,
        "name": buy_task_name(str(part["name"]), lang),
        "type": "custom",
        "enabled": True,
        "schedule": {"kind": "one_time", "due_date": today.isoformat()},
        "warning_days": 0,
        "created_at": today.isoformat(),
        "labels": [BUY_TASK_LABEL],
        "custom_icon": BUY_TASK_ICON,
        "notes": buy_task_notes(part, stock, decimals),
        "documentation_url": resolve_shopping_url(part, search_template, lang, country),
        PART_REF_FIELD: {"part_id": str(part["id"])},
    }


def reconcile_buy_tasks(
    parts: Mapping[str, Mapping[str, Any]],
    stocks: Mapping[str, float | None],
    tasks: Mapping[str, Mapping[str, Any]],
    *,
    object_id: str,
    lang: str,
    search_template: str | None,
    today: date,
    decimals: int = DEFAULT_CURRENCY_DECIMALS,
    is_task_done: Any,
    country: str | None = None,
    on_order: Collection[str] = (),
) -> tuple[dict[str, dict[str, Any]], list[str], list[str], bool]:
    """Compute the task map with auto "buy" reminders synced to low parts.

    Declarative: a buy task is **desired** for every part that opts in
    (:func:`part_wants_buy_task`) and is low (:func:`part_is_low`). Diffing
    desired vs. the tasks carrying a ``part_ref`` yields exactly the creates
    and removals — idempotence and self-healing are properties, not bookkeeping.

    Episode semantics: an existing buy task — open OR already completed —
    occupies its part's low episode, so completing the reminder (when the
    restock didn't lift the stock above the threshold) never respawns a
    duplicate. When the part leaves the desired set (restocked / opted out /
    deleted):

    - an **open** reminder is removed (orphan cleanup), while
    - a **completed** one keeps its cost history: its ``part_ref`` is detached
      so it survives as a plain done one-off (retention applies normally) and
      the next low episode starts fresh.

    ``is_task_done(task_dict) -> bool`` is injected so this module stays free
    of the task model. Returns ``(new_tasks, created_ids, removed_ids, changed)``.
    """
    desired: set[str] = {
        part_id
        for part_id, part in parts.items()
        if part_wants_buy_task(part) and part_is_low(part, stocks.get(part_id))
    }
    # #261: a part on order keeps (or gets) its reminder whatever its stock
    # says: it is what waits for the delivery and books the receipt. Not
    # for a part whose reminders are switched off: its order is a note on
    # the part, received with Bought or a restock.
    desired |= {part_id for part_id in on_order if part_id in parts and part_wants_buy_task(parts[part_id])}

    result: dict[str, dict[str, Any]] = {tid: dict(t) for tid, t in tasks.items()}
    existing_by_part: dict[str, str] = {}
    created: list[str] = []
    removed: list[str] = []
    # Two reminders for one part (a battery alias folded into its canonical
    # part brought its own along): one stays, an open one before a done one,
    # and the other goes like an orphan. The second was simply overlooked
    # and reminded twice (bug audit 2026-10-17, S-14).
    duplicates: list[str] = []
    for tid, task in result.items():
        ref = task.get(PART_REF_FIELD)
        if isinstance(ref, Mapping) and ref.get("part_id"):
            held = existing_by_part.get(str(ref["part_id"]))
            if held is not None and not (is_task_done(result[held]) and not is_task_done(task)):
                duplicates.append(tid)
                continue
            if held is not None:
                duplicates.append(held)
            existing_by_part[str(ref["part_id"])] = tid
    for tid in duplicates:
        if is_task_done(result[tid]):
            result[tid].pop(PART_REF_FIELD, None)
        else:
            removed.append(tid)
            del result[tid]

    for part_id, tid in list(existing_by_part.items()):
        if part_id in desired:
            continue
        if is_task_done(result[tid]):
            # Keep the completed reminder (and its cost history); detach the
            # marker so the next low episode can create a fresh one.
            result[tid].pop(PART_REF_FIELD, None)
        else:
            removed.append(tid)
            del result[tid]
        existing_by_part.pop(part_id, None)

    # An order after the reminder was done (one pack bought, more ordered): the
    # done one occupied the low episode, so nothing waited for the delivery
    # (bug audit 2026-12-22, C1). It keeps its history, the order gets its own.
    for part_id in on_order:
        done_tid = existing_by_part.get(part_id)
        if done_tid is not None and is_task_done(result[done_tid]):
            result[done_tid].pop(PART_REF_FIELD, None)
            del existing_by_part[part_id]

    for part_id in sorted(desired):
        if part_id in existing_by_part:
            continue
        task = build_buy_task(
            parts[part_id],
            stocks.get(part_id),
            object_id=object_id,
            lang=lang,
            search_template=search_template,
            today=today,
            decimals=decimals,
            country=country,
        )
        result[task["id"]] = task
        created.append(task["id"])
        existing_by_part[part_id] = task["id"]

    # #323: an open reminder says the next step, the one just made included.
    for part_id, tid in existing_by_part.items():
        if part_id in parts and not is_task_done(result[tid]):
            _say_next_step(result[tid], parts[part_id], part_id in on_order, lang)

    changed = bool(created or removed) or any(
        any(tasks[tid].get(field) != result[tid].get(field) for field in (PART_REF_FIELD, *RENAMED_FIELDS))
        for tid in tasks
        if tid in result
    )
    return result, created, removed, changed
