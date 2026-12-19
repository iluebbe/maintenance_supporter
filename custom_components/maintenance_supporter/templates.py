"""Predefined maintenance templates for the Maintenance Supporter integration.

Seasons are written for the NORTHERN hemisphere; :func:`build_template_task`
turns them round south of the equator and drops seasonal windows where there
is no cold season (see ``helpers/climate.py``). The applicability fields of
:class:`ObjectTemplate` only feed the gallery's recommendations — every
template stays available everywhere.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Protocol
from uuid import uuid4

from .const import CONF_DISABLED_TEMPLATE_IDS, DEFAULT_WARNING_DAYS
from .helpers.climate import flip_months
from .helpers.global_options import get_global_options
from .helpers.home_profile import async_climate, async_home_place
from .helpers.task_origin import ORIGIN_KEY, template_origin
from .helpers.template_fingerprint import applied_fingerprints

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

HOUSE = "house"
APARTMENT = "apartment"
ANY_DWELLING: frozenset[str] = frozenset({HOUSE, APARTMENT})
HOUSE_ONLY: frozenset[str] = frozenset({HOUSE})


@dataclass
class TaskTemplate:
    """A template for a maintenance task."""

    name: str
    type: str  # MaintenanceTypeEnum value
    schedule_type: str  # ScheduleType value
    interval_days: int | None = None
    warning_days: int = DEFAULT_WARNING_DAYS
    notes: str | None = None
    # Northern-hemisphere months the interval runs in (e.g. mowing Apr–Oct);
    # dropped where there is no winter, mirrored south of the equator.
    season_months: tuple[int, ...] = ()
    # A fixed calendar instead of the interval — a nested ``schedule`` dict
    # (day_of_month / nth_weekday) whose ``months`` are northern-hemisphere
    # months, e.g. winterize the irrigation every 15 October. The interval
    # above stays the cycle length shown in the gallery.
    schedule: dict[str, Any] | None = None
    # Extra note for homes in one country (ISO code → English note), appended
    # to ``notes`` at creation — the French boiler duty only for France. A key
    # can also be a region (ISO 3166-2, "US-NY"; helpers/region.py): the
    # region's entry wins over its country's.
    country_notes: dict[str, str] | None = None
    # A different cycle in one country or region (code → days) — the MOT is
    # yearly in the UK where most of Europe tests every two years. NOT_DUE
    # (0): no such duty there, the task is left out (no vehicle inspection in
    # Florida).
    country_intervals: dict[str, int] | None = None
    # Only where there is a cold season: winterizing a pool or an irrigation
    # system is left out in Miami or Brisbane.
    winter_only: bool = False
    # Only in these countries or regions (ISO codes, regions as "US-NY"): a
    # duty that exists in one place alone — the THG quota of an electric car
    # is German. Empty: everywhere.
    only_in: frozenset[str] = frozenset()
    # 2.118: the task's identity in the template, recorded in every task made
    # from it (helpers/task_origin) and in templates_history.py. Its English
    # name at the time; set it when renaming a task, so the tasks already
    # made from it are still recognised. Empty: the name.
    key: str = ""
    # 2.118: the day a task was added to an existing template (ISO date) —
    # objects made before it are offered the task (helpers/template_updates).
    # Tasks from before 2.118 have their day in templates_history.py.
    added: str | None = None

    def __post_init__(self) -> None:
        if not self.key:
            self.key = self.name


@dataclass
class ObjectTemplate:
    """A template for a maintenance object with pre-configured tasks."""

    id: str
    name: str
    category: str
    tasks: list[TaskTemplate] = field(default_factory=list)
    # Recommendation metadata (helpers/home_profile.py). ``dwellings``: where
    # the object usually exists; ``starter``: part of the basic set for these
    # dwellings; ``traits``: recommended when the climate/region has any of
    # them; ``countries``: recommended in these ISO countries (only for things
    # nearly every home there has); ``requires``: home features that must have
    # been detected (garage, basement, garden) — they are a reason themselves;
    # ``only_countries``: never recommended outside these countries. Both
    # country sets may name regions too ("CA-BC").
    dwellings: frozenset[str] = ANY_DWELLING
    starter: frozenset[str] = frozenset()
    traits: frozenset[str] = frozenset()
    countries: frozenset[str] = frozenset()
    requires: frozenset[str] = frozenset()
    only_countries: frozenset[str] = frozenset()


TEMPLATE_CATEGORIES: dict[str, dict[str, str]] = {
    "vehicle": {
        "icon": "mdi:car",
        "name_en": "Vehicle",
        "name_de": "Fahrzeug",
        "name_nl": "Voertuig",
        "name_fr": "Véhicule",
        "name_it": "Veicolo",
        "name_es": "Vehículo",
        "name_ru": "Транспорт",
        "name_uk": "Транспорт",
        "name_pt": "Veículo",
        "name_zh": "机动车",
        "name_zh-hant": "車輛",
        "name_pl": "Pojazd",
        "name_cs": "Vozidlo",
        "name_sk": "Vozidlá",
        "name_sv": "Fordon",
        "name_da": "Køretøj",
        "name_nb": "Kjøretøy",
        "name_fi": "Ajoneuvo",
        "name_ja": "乗り物",
        "name_hi": "वाहन",
        "name_pt-br": "Veículos",
        "name_hu": "Járművek",
        "name_ko": "차량",
        "name_tr": "Araç",
        "name_sl": "Vozila",
    },
    "home": {
        "icon": "mdi:home",
        "name_en": "Home & HVAC",
        "name_de": "Haustechnik",
        "name_nl": "Woning & HVAC",
        "name_fr": "Maison & CVC",
        "name_it": "Casa & HVAC",
        "name_es": "Hogar & HVAC",
        "name_ru": "Дом и климат",
        "name_uk": "Житло та кліматичні системи",
        "name_zh": "家",
        "name_zh-hant": "家",
        "name_pt": "Casa & AVAC",
        "name_pl": "Dom i instalacje",
        "name_cs": "Dům a technika",
        "name_sk": "Dom a technika",
        "name_sv": "Hem & VVS",
        "name_da": "Hjem & VVS",
        "name_nb": "Hjem & VVS",
        "name_fi": "Koti ja LVI",
        "name_ja": "住宅設備",
        "name_hi": "घर और HVAC",
        "name_pt-br": "Casa e HVAC",
        "name_hu": "Otthon és HVAC",
        "name_ko": "주택 및 HVAC",
        "name_tr": "Ev ve HVAC",
        "name_sl": "Hišna tehnika",
    },
    "building": {
        "icon": "mdi:shield-home",
        "name_en": "Building & Safety",
        "name_de": "Gebäude & Schutz",
        "name_nl": "Gebouw & veiligheid",
        "name_fr": "Bâtiment & sécurité",
        "name_it": "Edificio & sicurezza",
        "name_es": "Edificio y seguridad",
        "name_ru": "Здание и безопасность",
        "name_uk": "Будівля та безпека",
        "name_zh": "建筑与安全",
        "name_zh-hant": "建築與安全",
        "name_pt": "Edifício e segurança",
        "name_pl": "Budynek i bezpieczeństwo",
        "name_cs": "Budova a bezpečnost",
        "name_sk": "Budova a bezpečnosť",
        "name_sv": "Byggnad & säkerhet",
        "name_da": "Bygning & sikkerhed",
        "name_nb": "Bygning & sikkerhet",
        "name_fi": "Rakennus ja turvallisuus",
        "name_ja": "建物・安全",
        "name_hi": "भवन और सुरक्षा",
        "name_pt-br": "Construção e segurança",
        "name_hu": "Épület és biztonság",
        "name_ko": "건물 및 안전",
        "name_tr": "Bina ve Güvenlik",
        "name_sl": "Stavba in varnost",
    },
    # v2.27: two extra top-level groups keep the growing catalog scannable —
    # recurring HOUSEHOLD routines split from device-centric "home", and
    # GARDEN/outdoor split from "pool". Dict order = display order everywhere
    # (both pickers and the settings gallery group by these).
    "household": {
        "icon": "mdi:broom",
        "name_en": "Household & Routines",
        "name_de": "Haushalt & Routinen",
        "name_nl": "Huishouden & routines",
        "name_fr": "Ménage & routines",
        "name_it": "Casa & routine",
        "name_es": "Hogar & rutinas",
        "name_ru": "Быт и рутины",
        "name_uk": "Побут і рутини",
        "name_pt": "Casa & rotinas",
        "name_pl": "Gospodarstwo i rutyny",
        "name_cs": "Domácnost a rutiny",
        "name_sk": "Domácnosť a rutiny",
        "name_sv": "Hushåll & rutiner",
        "name_da": "Husholdning & rutiner",
        "name_nb": "Husholdning & rutiner",
        "name_fi": "Kotityöt ja rutiinit",
        "name_ja": "家事・ルーティン",
        "name_hi": "गृहकार्य और दिनचर्या",
        "name_zh": "家务与日常",
        "name_zh-hant": "家務與日常",
        "name_pt-br": "Lar e rotinas",
        "name_hu": "Háztartás és rutinok",
        "name_ko": "가사 및 루틴",
        "name_tr": "Ev İşleri ve Rutinler",
        "name_sl": "Gospodinjstvo in rutine",
    },
    "garden": {
        "icon": "mdi:tree",
        "name_en": "Garden & Outdoor",
        "name_de": "Garten & Außenbereich",
        "name_nl": "Tuin & buiten",
        "name_fr": "Jardin & extérieur",
        "name_it": "Giardino & esterni",
        "name_es": "Jardín & exterior",
        "name_ru": "Сад и участок",
        "name_uk": "Сад і подвір'я",
        "name_pt": "Jardim & exterior",
        "name_pl": "Ogród i otoczenie",
        "name_cs": "Zahrada a exteriér",
        "name_sk": "Záhrada a exteriér",
        "name_sv": "Trädgård & utomhus",
        "name_da": "Have & udendørs",
        "name_nb": "Hage & utendørs",
        "name_fi": "Piha ja ulkotilat",
        "name_ja": "庭・屋外",
        "name_hi": "बगीचा और बाहरी क्षेत्र",
        "name_zh": "花园与户外",
        "name_zh-hant": "花園與戶外",
        "name_pt-br": "Jardim e área externa",
        "name_hu": "Kert és szabadtér",
        "name_ko": "정원 및 야외",
        "name_tr": "Bahçe ve Dış Mekân",
        "name_sl": "Vrt in okolica",
    },
    "pool": {
        "icon": "mdi:pool",
        "name_en": "Pool",
        "name_de": "Pool",
        "name_nl": "Zwembad",
        "name_fr": "Piscine",
        "name_it": "Piscina",
        "name_es": "Piscina",
        "name_ru": "Бассейн",
        "name_uk": "Басейн",
        "name_pt": "Piscina",
        "name_zh": "泳池",
        "name_zh-hant": "泳池",
        "name_pl": "Basen",
        "name_cs": "Bazén",
        "name_sk": "Bazén",
        "name_sv": "Pool",
        "name_da": "Pool",
        "name_nb": "Basseng",
        "name_fi": "Uima-allas",
        "name_ja": "プール",
        "name_hi": "पूल",
        "name_pt-br": "Piscina",
        "name_hu": "Medence",
        "name_ko": "수영장",
        "name_tr": "Havuz",
        "name_sl": "Bazen",
    },
    "appliance": {
        "icon": "mdi:washing-machine",
        "name_en": "Appliances",
        "name_de": "Haushaltsgeräte",
        "name_nl": "Huishoudapparaten",
        "name_fr": "Appareils ménagers",
        "name_it": "Elettrodomestici",
        "name_es": "Electrodomésticos",
        "name_ru": "Бытовая техника",
        "name_uk": "Побутова техніка",
        "name_pt": "Eletrodomésticos",
        "name_zh": "家用电器",
        "name_zh-hant": "家用電器",
        "name_pl": "Sprzęt AGD",
        "name_cs": "Spotřebiče",
        "name_sk": "Spotrebiče",
        "name_sv": "Vitvaror",
        "name_da": "Hvidevarer",
        "name_nb": "Hvitevarer",
        "name_fi": "Kodinkoneet",
        "name_ja": "家電",
        "name_hi": "उपकरण",
        "name_pt-br": "Eletrodomésticos",
        "name_hu": "Háztartási gépek",
        "name_ko": "가전제품",
        "name_tr": "Ev Aletleri",
        "name_sl": "Gospodinjski aparati",
    },
    "pets": {
        "icon": "mdi:paw",
        "name_en": "Pets",
        "name_de": "Haustiere",
        "name_nl": "Huisdieren",
        "name_fr": "Animaux",
        "name_it": "Animali",
        "name_es": "Mascotas",
        "name_ru": "Питомцы",
        "name_uk": "Улюбленці",
        "name_pt": "Animais",
        "name_zh": "宠物",
        "name_zh-hant": "寵物",
        "name_pl": "Zwierzęta",
        "name_cs": "Mazlíčci",
        "name_sk": "Domáce zvieratá",
        "name_sv": "Husdjur",
        "name_da": "Kæledyr",
        "name_nb": "Kjæledyr",
        "name_fi": "Lemmikit",
        "name_ja": "ペット",
        "name_hi": "पालतू जानवर",
        "name_pt-br": "Pets",
        "name_hu": "Háziállatok",
        "name_ko": "반려동물",
        "name_tr": "Evcil Hayvanlar",
        "name_sl": "Hišni ljubljenčki",
    },
    "tech": {
        "icon": "mdi:server",
        "name_en": "Tech & IT",
        "name_de": "Technik & IT",
        "name_nl": "Techniek & IT",
        "name_fr": "Technique & IT",
        "name_it": "Tecnologia & IT",
        "name_es": "Tecnología e IT",
        "name_ru": "Техника и ИТ",
        "name_uk": "Техніка та ІТ",
        "name_pt": "Tecnologia e TI",
        "name_zh": "科技与IT",
        "name_zh-hant": "科技與IT",
        "name_pl": "Technika i IT",
        "name_cs": "Technika a IT",
        "name_sk": "Technika a IT",
        "name_sv": "Teknik & IT",
        "name_da": "Teknik & IT",
        "name_nb": "Teknikk & IT",
        "name_fi": "Tekniikka ja IT",
        "name_ja": "テクノロジー・IT",
        "name_hi": "टेक और IT",
        "name_pt-br": "Tecnologia e TI",
        "name_hu": "Technika és IT",
        "name_ko": "기술 및 IT",
        "name_tr": "Teknoloji ve BT",
        "name_sl": "Tehnika in IT",
    },
    "health": {
        "icon": "mdi:heart-pulse",
        "name_en": "Health",
        "name_de": "Gesundheit",
        "name_nl": "Gezondheid",
        "name_fr": "Santé",
        "name_it": "Salute",
        "name_es": "Salud",
        "name_ru": "Здоровье",
        "name_uk": "Здоров'я",
        "name_pt": "Saúde",
        "name_zh": "健康",
        "name_zh-hant": "健康",
        "name_pl": "Zdrowie",
        "name_cs": "Zdraví",
        "name_sk": "Zdravie",
        "name_sv": "Hälsa",
        "name_da": "Sundhed",
        "name_nb": "Helse",
        "name_fi": "Terveys",
        "name_ja": "健康",
        "name_hi": "स्वास्थ्य",
        "name_pt-br": "Saúde",
        "name_hu": "Egészség",
        "name_ko": "건강",
        "name_tr": "Sağlık",
        "name_sl": "Zdravje",
    },
}

# Periodic roadworthiness tests (checked 2026-09): the note names the local
# test and its rhythm; ``country_intervals`` pick the cycle most vehicles of
# that kind are on — for cars (older fleet) the yearly one where it applies.
_CAR_TEST_NOTES: dict[str, str] = {
    "AT": "Austria: §57a inspection (Pickerl) 3 years after first registration, 2 years later, then every year — from 19 May 2027 (law passed in 2026): after 4, 2, 2 and 2 years, then every year; this also applies to motorcycles and to trailers up to 3.5 t.",
    "CH": "Switzerland: vehicle inspection (MFK) after 5 years (at the latest after 6), 3 years later, then every 2 years.",
    "DE": "Germany: HU (TÜV, DEKRA …) 3 years after first registration, then every 2 years.",
    "ES": "Spain: ITV from 4 years every 2 years, from 10 years every year.",
    "FR": "France: contrôle technique 4 years after first registration, then every 2 years.",
    "GB": "UK: MOT 3 years after first registration (Northern Ireland: 4), then every year.",
    "IT": "Italy: revisione 4 years after first registration, then every 2 years.",
    "NL": "Netherlands: APK for petrol and electric cars after 4 years, then every 2 years and from 8 years every year; diesel, LPG and CNG cars after 3 years, then every year; cars from 30 years every 2 years, from 50 years exempt.",
    "PL": "Poland: przegląd techniczny after 3 years, after 5 years, then every year; cars with LPG or CNG every year from the start.",
    "SE": "Sweden: besiktning after 3 years, after 5 years, then every 14 months.",
    "AU": "Australia: only NSW has a regular check — a yearly safety inspection (pink slip) for most light vehicles older than 5 years; the other states and territories inspect on sale, transfer or re-registration.",
    "NZ": "New Zealand: Warrant of Fitness 3 years after first registration, then every year (cars from before 2000: every 6 months) — planned from 1 November 2026: after 4 years, then every 2 years until the car is 14, then every year.",
    "BE": "Belgium: first test after 4 years, then every year in Wallonia and Brussels; Flanders tests every 2 years from 1 September 2026.",
    "LU": "Luxembourg: contrôle technique (SNCT) after 4 years, after 6 years, then every year — also for motorcycles and trailers of 0.75–3.5 t.",
    "IE": "Ireland: NCT after 4 years, then every 2 years, every year from 10 years; cars aged 30–39 years every 2 years, from 40 exempt.",
    "PT": "Portugal: inspeção (IPO) after 4 years, every 2 years until the car is 8, then every year.",
    "GR": "Greece: KTEO test after 4 years, then every 2 years.",
    "MT": "Malta: VRT after 4 years, then every 2 years — every year once the car has done over 160,000 km.",
    "NO": "Norway: EU-kontroll after 4 years, then every 2 years; cars aged 30–50 years every 5 years.",
    "DK": "Denmark: syn after 4 years, then every 2 years.",
    "FI": "Finland: katsastus after 4 years, then every 2 years, every year once the car is older than 10 years.",
    "IS": "Iceland: vehicle test after 4 years, after 2 and 2 more years, then every year.",
    "EE": "Estonia: technical inspection after 4 years, every 2 years until the vehicle is 10, then every year.",
    "LV": "Latvia: new cars within 3 years, then three times every 2 years, then every year.",
    "LT": "Lithuania: technical inspection after 3 years, then every 2 years.",
    "CZ": "Czechia: STK after 4 years, then every 2 years.",
    "SK": "Slovakia: technical inspection after 4 years, then every 2 years.",
    "HU": "Hungary: roadworthiness test after 4 years, then every 2 years.",
    "SI": "Slovenia: technical inspection after 4 years, every 2 years until the vehicle is 8, then every year.",
    "HR": "Croatia: new vehicles are first tested after 2 years, then every year.",
    "RO": "Romania: ITP after 3 years, then every 2 years, every year from 12 years.",
    "BG": "Bulgaria: technical inspection at the end of the 3rd and the 5th year, then every year.",
    "LI": "Liechtenstein: vehicle inspection after 4 years, then every 2 years.",
    "US": "US: depends on the state — a yearly safety inspection in e.g. New York, Pennsylvania, Massachusetts, Virginia, North Carolina, Maine, Vermont, Hawaii and Delaware, every 2 years in West Virginia, Missouri and Rhode Island, only emissions tests in California, New Jersey, Connecticut, DC and some counties; about 20 states have no periodic test.",
    "CA": "Canada: Prince Edward Island inspects every year, Nova Scotia and New Brunswick every 2 years (new vehicles first after 3 years); the other provinces inspect only on sale or import.",
}
_MOTORCYCLE_TEST_NOTES: dict[str, str] = {
    "AT": _CAR_TEST_NOTES["AT"],
    "CH": "Switzerland: vehicle inspection (MFK) after 5 years, 3 years later, then every 2 years.",
    "DE": "Germany: HU every 2 years, the first one 2 years after first registration.",
    "ES": "Spain: ITV from 4 years every 2 years (mopeds from 3 years).",
    "FR": "France: contrôle technique for motorcycles and scooters since 15 April 2024 — in the 6 months before the 5th anniversary, then every 3 years; older bikes follow a transition calendar.",
    "GB": _CAR_TEST_NOTES["GB"],
    "IT": _CAR_TEST_NOTES["IT"],
    "NL": "Netherlands: motorcycles have no APK.",
    "PL": "Poland: przegląd techniczny after 3 years, after 5 years, then every year.",
    "SE": "Sweden: besiktning within 4 years, then every 2 years.",
    "LU": _CAR_TEST_NOTES["LU"],
    "GR": _CAR_TEST_NOTES["GR"],
    "HU": _CAR_TEST_NOTES["HU"],
    "SI": _CAR_TEST_NOTES["SI"],
    "HR": _CAR_TEST_NOTES["HR"],
    "EE": _CAR_TEST_NOTES["EE"],
    "LT": _CAR_TEST_NOTES["LT"],
    "IS": _CAR_TEST_NOTES["IS"],
    "LI": _CAR_TEST_NOTES["LI"],
    "US": _CAR_TEST_NOTES["US"],
    "CA": _CAR_TEST_NOTES["CA"],
    "AU": _CAR_TEST_NOTES["AU"],
    "NZ": "New Zealand: Warrant of Fitness every year (motorcycles from before 2000: every 6 months until 31 October 2026).",
    "BE": "Belgium: motorcycles have no periodic test — only on resale (over 125 cc) or after an accident.",
    "NO": "Norway: motorcycles have no periodic test.",
    "DK": "Denmark: private motorcycles have no periodic test.",
    "FI": "Finland: motorcycles have no periodic test.",
    "PT": "Portugal: the periodic test for motorcycles over 250 cc is not in force yet.",
    "MT": "Malta: the periodic test for motorcycles over 125 cc is not in force yet.",
    "CZ": "Czechia: STK for motorcycles after 6 years, then every 4 years.",
    "SK": "Slovakia: technical inspection for motorcycles after 4 years, then every 4 years.",
    "BG": "Bulgaria: motorcycles are tested every 2 years.",
    "LV": "Latvia: motorcycles, trailers and caravans after 2 years, then every 2 years.",
}
_CARAVAN_TEST_NOTES: dict[str, str] = {
    "AT": _CAR_TEST_NOTES["AT"],
    "LU": _CAR_TEST_NOTES["LU"],
    "HU": _CAR_TEST_NOTES["HU"],
    "LT": _CAR_TEST_NOTES["LT"],
    "LV": _MOTORCYCLE_TEST_NOTES["LV"],
    "DE": "Germany: HU for caravans and trailers up to 3.5 t every 2 years (up to 750 kg: first after 3 years); motorhomes up to 3.5 t after 3 years, then every 2 years.",
    "CH": "Switzerland: motorhomes after 4 years, 3 years later, then every 2 years; trailers over 750 kg after 5, then 3, then every 2 years; lighter trailers have no test.",
    "LI": "Liechtenstein: motorhomes after 4 years, then every 2 years; trailers over 750 kg after 5 years, then every 3 years.",
    "FR": "France: motorhomes up to 3.5 t follow the car rules (after 4 years, then every 2 years); caravans up to 3.5 t have no test.",
    "ES": "Spain: caravans over 750 kg have their first ITV after 6 years, then every 2 years; lighter trailers have none.",
    "SE": "Sweden: caravans and light trailers within 4 years, then every 2 years.",
    "BE": "Belgium: camping trailers every 2 years; other trailers over 750 kg and motorhomes every year.",
    "NO": "Norway: caravans are exempt unless approved for 100 km/h (Tempo 100); motorhomes follow the car rules.",
    "DK": "Denmark: caravans are only tested when approved for 100 km/h (Tempo 100).",
    "FI": "Finland: caravans are tested every 2 years.",
    "IS": "Iceland: travel trailers are tested every 2 years.",
    "EE": "Estonia: caravans (class O2) are tested every year.",
    "SK": "Slovakia: trailers over 750 kg after 4 years, then every 4 years.",
    "RO": "Romania: caravans are tested every 3 years.",
    "BG": "Bulgaria: caravans are tested every year.",
    "GR": "Greece: light trailers have no periodic test.",
    "NL": "Netherlands: caravans have no periodic test.",
    "MT": "Malta: trailers after 2 years, then every 2 years.",
    "GB": "UK: towed caravans have no MOT; motorhomes follow the car rules.",
}
_TEST_NOTE = "The first test and the cycle depend on the country and the vehicle's age — the due date is on the registration papers or the inspection sticker."


TEMPLATES: list[ObjectTemplate] = [
    # --- Vehicle ---
    ObjectTemplate(
        id="vehicle_car",
        name="Car",
        category="vehicle",
        tasks=[
            TaskTemplate("Change Oil", "service", "time_based", 365, 30, "Change engine oil and filter.", key="Oil Change"),
            TaskTemplate("Rotate Tires", "service", "time_based", 180, 14, key="Tire Rotation"),
            TaskTemplate("Inspect Brakes", "inspection", "time_based", 365, 30, key="Brake Inspection"),
            TaskTemplate("Replace Air Filter", "replacement", "time_based", 730, 60, key="Air Filter"),
            TaskTemplate("Replace Cabin Air Filter", "replacement", "time_based", 365, 30, key="Cabin Air Filter"),
            TaskTemplate("Change Brake Fluid", "replacement", "time_based", 730, 60, key="Brake Fluid"),
            TaskTemplate("Replace Wiper Blades", "replacement", "time_based", 365, 30, key="Wiper Blades"),
            TaskTemplate(
                "Book Roadworthiness Test",
                "inspection",
                "time_based",
                730,
                60,
                _TEST_NOTE,
                country_notes=_CAR_TEST_NOTES,
                country_intervals={"AT": 365, "AU": 365, "ES": 365, "GB": 365, "NL": 365, "NZ": 365, "PL": 365, "SE": 426, "BE": 365, "BG": 365, "EE": 365, "FI": 365, "HR": 365, "IE": 365, "IS": 365, "LU": 365, "LV": 365, "PT": 365, "RO": 365, "SI": 365, "US-DE": 365, "US-HI": 365, "US-MA": 365, "US-ME": 365, "US-NC": 365, "US-NY": 365, "US-PA": 365, "US-TX": 365, "US-VA": 365, "US-VT": 365, "US-AK": 0, "US-AL": 0, "US-AR": 0, "US-FL": 0, "US-IA": 0, "US-ID": 0, "US-KS": 0, "US-KY": 0, "US-MI": 0, "US-MN": 0, "US-MS": 0, "US-MT": 0, "US-ND": 0, "US-NE": 0, "US-OK": 0, "US-SC": 0, "US-SD": 0, "US-TN": 0, "US-WA": 0, "US-WY": 0, "CA-PE": 365, "CA-AB": 0, "CA-BC": 0, "CA-MB": 0, "CA-NL": 0, "CA-ON": 0, "CA-QC": 0, "CA-SK": 0, "AU-QLD": 0, "AU-SA": 0, "AU-TAS": 0, "AU-VIC": 0, "AU-WA": 0, "BE-VLG": 730},
                key="Roadworthiness Test",
            ),
        ],
    ),
    ObjectTemplate(
        id="vehicle_ev",
        name="Electric Car",
        category="vehicle",
        tasks=[
            TaskTemplate("Rotate Tires", "service", "time_based", 180, 14, key="Tire Rotation"),
            TaskTemplate("Replace Cabin Air Filter", "replacement", "time_based", 365, 30, key="Cabin Air Filter"),
            TaskTemplate(
                "Service Brakes",
                "service",
                "time_based",
                365,
                30,
                "Regenerative braking leaves the discs underused — have them cleaned and exercised.",
                key="Brake Service",
            ),
            TaskTemplate("Change Brake Fluid", "replacement", "time_based", 730, 60, key="Brake Fluid"),
            TaskTemplate("Check 12V Battery", "inspection", "time_based", 365, 30, key="12V Battery Check"),
            TaskTemplate(
                "Book Roadworthiness Test",
                "inspection",
                "time_based",
                730,
                60,
                _TEST_NOTE,
                country_notes=_CAR_TEST_NOTES,
                country_intervals={"GB": 365, "BE": 365, "HR": 365, "US-DE": 365, "US-HI": 365, "US-MA": 365, "US-ME": 365, "US-NC": 365, "US-NY": 365, "US-PA": 365, "US-VA": 365, "US-VT": 365, "US-AK": 0, "US-AL": 0, "US-AR": 0, "US-FL": 0, "US-IA": 0, "US-ID": 0, "US-KS": 0, "US-KY": 0, "US-MI": 0, "US-MN": 0, "US-MS": 0, "US-MT": 0, "US-ND": 0, "US-NE": 0, "US-OK": 0, "US-SC": 0, "US-SD": 0, "US-TN": 0, "US-WA": 0, "US-WY": 0, "US-CA": 0, "US-CT": 0, "US-DC": 0, "US-NJ": 0, "US-TX": 0, "CA-PE": 365, "CA-AB": 0, "CA-BC": 0, "CA-MB": 0, "CA-NL": 0, "CA-ON": 0, "CA-QC": 0, "CA-SK": 0, "AU-QLD": 0, "AU-SA": 0, "AU-TAS": 0, "AU-VIC": 0, "AU-WA": 0, "BE-VLG": 730},
                key="Roadworthiness Test",
            ),
            # D#85: the quota year is the calendar year — a reminder early in it.
            TaskTemplate(
                "Claim GHG Quota (THG-Quote)",
                "custom",
                "time_based",
                365,
                30,
                "Germany: the greenhouse-gas savings of a fully electric car (THG-Quote) can be certified and sold once per calendar year — usually through a quota service, with a copy of the registration certificate (Part I). Quota services set their own deadlines — check yours.",
                schedule={"kind": "day_of_month", "day": 15, "months": [1]},
                only_in=frozenset({"DE"}),
                key="GHG Quota (THG-Quote)",
            ),
        ],
    ),
    ObjectTemplate(
        id="vehicle_bicycle",
        name="Bicycle",
        category="vehicle",
        tasks=[
            TaskTemplate("Lubricate Chain", "service", "time_based", 30, 7, key="Chain Lubrication"),
            TaskTemplate("Check Tire Pressure", "inspection", "time_based", 14, 3, key="Tire Pressure Check"),
            TaskTemplate("Adjust Brakes", "inspection", "time_based", 90, 14, key="Brake Adjustment"),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, key="Annual Service"),
        ],
    ),
    ObjectTemplate(
        id="vehicle_motorcycle",
        name="Motorcycle",
        category="vehicle",
        tasks=[
            TaskTemplate("Change Oil", "service", "time_based", 365, 30, key="Oil Change"),
            TaskTemplate("Clean and Lubricate Chain", "service", "time_based", 30, 7, key="Chain Maintenance"),
            TaskTemplate("Inspect Tires", "inspection", "time_based", 90, 14, key="Tire Inspection"),
            TaskTemplate("Change Brake Fluid", "replacement", "time_based", 730, 60, key="Brake Fluid"),
            TaskTemplate(
                "Book Roadworthiness Test",
                "inspection",
                "time_based",
                730,
                60,
                _TEST_NOTE,
                country_notes=_MOTORCYCLE_TEST_NOTES,
                country_intervals={"AT": 365, "AU": 365, "FR": 1095, "GB": 365, "NZ": 365, "PL": 365, "CZ": 1461, "SK": 1461, "HR": 365, "LU": 365, "US-HI": 365, "US-MA": 365, "US-ME": 365, "US-NY": 365, "US-PA": 365, "US-VA": 365, "US-VT": 365, "US-AK": 0, "US-AL": 0, "US-AR": 0, "US-FL": 0, "US-IA": 0, "US-ID": 0, "US-KS": 0, "US-KY": 0, "US-MI": 0, "US-MN": 0, "US-MS": 0, "US-MT": 0, "US-ND": 0, "US-NE": 0, "US-OK": 0, "US-SC": 0, "US-SD": 0, "US-TN": 0, "US-WA": 0, "US-WY": 0, "US-CA": 0, "US-CT": 0, "US-NJ": 0, "US-TX": 0, "CA-PE": 365, "CA-AB": 0, "CA-BC": 0, "CA-MB": 0, "CA-NL": 0, "CA-ON": 0, "CA-QC": 0, "CA-SK": 0, "AU-QLD": 0, "AU-SA": 0, "AU-TAS": 0, "AU-VIC": 0, "AU-WA": 0},
                key="Roadworthiness Test",
            ),
        ],
    ),
    ObjectTemplate(
        id="vehicle_ebike",
        name="E-Bike",
        category="vehicle",
        tasks=[
            TaskTemplate(
                "Check Battery Charge for Storage",
                "inspection",
                "time_based",
                30,
                7,
                "Store the battery at 30–80% charge and away from frost — long-term storage full or empty ages the cells.",
                key="Battery Care Check",
            ),
            TaskTemplate("Lubricate Chain", "service", "time_based", 30, 7, key="Chain Lubrication"),
            TaskTemplate("Check Tire Pressure", "inspection", "time_based", 14, 3, key="Tire Pressure Check"),
            TaskTemplate("Adjust Brakes", "inspection", "time_based", 90, 14, key="Brake Adjustment"),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, key="Annual Service"),
        ],
    ),
    # --- Home & HVAC ---
    ObjectTemplate(
        id="home_hvac",
        name="HVAC System",
        category="home",
        countries=frozenset({"US", "CA"}),
        tasks=[
            TaskTemplate("Replace Filter", "replacement", "time_based", 90, 14, key="Filter Replacement"),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, key="Annual Service"),
            TaskTemplate(
                "Flush Condensate Drain",
                "cleaning",
                "time_based",
                90,
                14,
                "Hot and humid climates: monthly, with a cup of white vinegar, so algae cannot clog the line.",
            ),
            TaskTemplate("Clean Outdoor Unit Coil", "cleaning", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [4]}),
            TaskTemplate("Clean Ducts", "cleaning", "time_based", 1095, 60, key="Duct Cleaning"),
        ],
    ),
    ObjectTemplate(
        id="home_water_heater",
        name="Water Heater",
        category="home",
        countries=frozenset({"AU", "CA", "CH", "CY", "ES", "FR", "GB", "GR", "IE", "IN", "IT", "MT", "NZ", "PT", "US", "ZA"}),
        tasks=[
            TaskTemplate("Inspect Anode Rod", "inspection", "time_based", 365, 30, key="Anode Rod Inspection"),
            TaskTemplate("Flush Tank", "cleaning", "time_based", 365, 30),
            TaskTemplate(
                "Test Pressure Relief Valve",
                "inspection",
                "time_based",
                365,
                14,
                country_notes={
                    "FR": "France: installers recommend operating the safety group (groupe de sécurité) once a month so scale cannot block it.",
                    "AU": "Australia and New Zealand: manufacturers call for easing the relief-valve lever every 6 months and replacing the valve at least every 5 years.",
                    "NZ": "Australia and New Zealand: manufacturers call for easing the relief-valve lever every 6 months and replacing the valve at least every 5 years.",
                    "GB": "UK: have an unvented cylinder serviced every year by a G3-qualified installer, including its safety valves.",
                },
                country_intervals={"FR": 30, "AU": 182, "NZ": 182},
                key="Pressure Relief Valve Test",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_solar_water_heater",
        name="Solar Water Heater",
        category="home",
        # Solar water heating is near-universal in Cyprus and Greece (IEA SHC,
        # Solar Heat Worldwide 2025) and standard in Israel and Turkey; Spain's
        # RITE requires a yearly service of small solar thermal systems.
        countries=frozenset({"CY", "ES", "GR", "IL", "TR"}),
        tasks=[
            TaskTemplate(
                "Clean Collector Glass",
                "cleaning",
                "time_based",
                182,
                14,
                "Dust and limescale cut the yield — rinse the glass in the early morning or evening, never when it is hot.",
            ),
            TaskTemplate(
                "Check Collectors, Pipes and Insulation",
                "inspection",
                "time_based",
                365,
                30,
                "Look for leaks, cracked glass and pipe insulation damaged by the sun.",
            ),
            TaskTemplate("Inspect Anode Rod", "inspection", "time_based", 365, 30, key="Anode Rod Inspection"),
            TaskTemplate(
                "Book Annual Service",
                "service",
                "time_based",
                365,
                30,
                "Heat-transfer fluid, pressure, valves and the backup heater — before winter where it freezes.",
                country_notes={"ES": "Spain: solar thermal systems up to 14 kW must be serviced by an authorised company every year (RITE)."},
                key="Annual Service",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_water_softener",
        name="Water Softener",
        category="home",
        tasks=[
            TaskTemplate("Refill Salt", "service", "time_based", 30, 7, key="Salt Refill"),
            TaskTemplate("Clean Resin", "cleaning", "time_based", 180, 14, key="Resin Cleaning"),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, key="Annual Service"),
        ],
    ),
    ObjectTemplate(
        id="home_heating",
        name="Heating System",
        category="home",
        traits=frozenset({"freeze"}),
        tasks=[
            TaskTemplate("Book Annual Inspection", "inspection", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [9]}, country_notes={"FR": "France: annual boiler maintenance is mandatory for 4–400 kW; keep the certificate for at least two years.", "GB": "UK: have it serviced by a Gas Safe registered engineer (oil boilers: an OFTEC technician); landlords need a gas safety check every year.", "IT": "Italy: flue-gas check every 4 years for gas boilers of 10–100 kW, every 2 years for oil, wood or pellet boilers; some regions are stricter (e.g. Lombardy and Emilia-Romagna: gas every 2 years).", "DE": "Germany: the chimney sweep's measuring and inspection dates are set in your Feuerstättenbescheid — oil and gas boilers are measured every 3rd year, every 2nd once they are older than 12 years; every heating appliance is also inspected twice in seven years (Feuerstättenschau).", "AT": "Austria: each state sets the inspection intervals — oil and solid-fuel heating every 2 years almost everywhere, small gas units under 26 kW every 3–4 years (Lower Austria: 6–50 kW every 3 years for all fuels; Vorarlberg: every 2 years).", "CH": "Switzerland: the Clean Air Ordinance (LRV) requires an emissions check every 2 years for oil and every 4 years for gas and for wood boilers up to 70 kW; the canton or municipality carries it out.", "BE": "Belgium: oil and solid-fuel boilers every year; gas boilers every 2 years in Flanders and Brussels (there gas water heaters too), every 3 years in Wallonia (up to 100 kW).", "ES": "Spain: gas boilers up to 70 kW must be serviced by an authorised company every 2 years (RITE); the gas installation is inspected every 5 years.", "CZ": "Czechia: solid-fuel central-heating boilers of 10–300 kW need an inspection by a certified technician every 3 years.", "PL": "Poland: the gas installation and the chimneys must be checked every year, single-family homes included (Building Law, Art. 62).", "RU": "Russia: in-house gas equipment must be serviced under a maintenance contract at least once a year.", "AU": "Australia: Energy Safe Victoria recommends servicing gas heaters at least every 2 years, including a carbon-monoxide test.", "LI": "Liechtenstein: oil and gas heating needs a yearly firing control; gas appliances also need a service contract.", "RO": "Romania: boilers up to 400 kW need an ISCIR technical check every 2 years; the gas installation is verified every 2 years and revised every 10 years.", "IE": "Ireland: have gas boilers serviced every year by a Registered Gas Installer (RGI) and fit a CO alarm in every room with a fuel-burning appliance.", "NL": "Netherlands: servicing is not mandatory for owners, but since April 2023 only CO-certified companies may install or maintain gas appliances; the fire service advises a yearly check.", "LV": "Latvia: gas appliances must be serviced every year.", "SI": "Slovenia: a licensed chimney sweep of your choice measures the emissions of oil and open-flue gas heating every year."}, key="Annual Inspection"),
            TaskTemplate("Bleed Radiators", "service", "time_based", 365, 14, schedule={"kind": "day_of_month", "day": 1, "months": [10]}),
            TaskTemplate("Replace Filter", "replacement", "time_based", 180, 14, key="Filter Replacement"),
        ],
    ),
    # v2.55: heat-recovery ventilation + fireplace. Intervals: filters checked
    # quarterly / replaced <=6 months and full service every 24 months per
    # manufacturer guidance (Zehnder service plan); chimney sweep cadence is
    # regulated (DE KÜO: 1-4x/year by fuel and usage; US NFPA 211: annual inspection).
    ObjectTemplate(
        id="home_ventilation",
        name="Ventilation System",
        category="home",
        countries=frozenset({"JP", "KR"}),
        tasks=[
            TaskTemplate(
                "Replace Ventilation Filters",
                "replacement",
                "time_based",
                180,
                21,
                "Check quarterly and replace at the latest every 6 months (manufacturer guidance) — sooner during pollen season or in dusty areas.",
            ),
            TaskTemplate("Clean Air Valves", "cleaning", "time_based", 180, 14),
            TaskTemplate("Check Condensate Drain", "inspection", "time_based", 365, 21),
            TaskTemplate(
                "Clean Heat Exchanger",
                "cleaning",
                "time_based",
                730,
                30,
                "Part of the full service every 2 years — many manufacturers recommend a professional for this.",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_fireplace",
        name="Fireplace & Wood Stove",
        category="home",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Book Chimney Sweep",
                "service",
                "time_based",
                365,
                30,
                "Legally regulated in many countries — follow your chimney sweep's schedule or the local rules.",
                country_notes={
                    "FR": "France: sweep the flue at least once a year (many départements still require twice, once in the heating season); since October 2023 stoves, inserts and closed fireplaces also need a yearly service; keep the certificates.",
                    "PL": "Poland: solid-fuel flues must be cleaned every 3 months (gas and oil every 6, ventilation ducts every year) — you may do it yourself in your own house; plus a chimney sweep's inspection every year.",
                    "SE": "Sweden: the municipality's sweep does fire-safety inspections every 3 years for solid fuel and every 6 years for other fireplaces.",
                    "DE": "Germany: the sweeping dates are set in your Feuerstättenbescheid (usually 1–4 times a year depending on fuel and use); the chimney sweep also inspects every fireplace twice in seven years (Feuerstättenschau).",
                    "AT": "Austria: the sweeping intervals are set by state law.",
                    "FI": "Finland: sweeping every year, for holiday homes every 3 years (Rescue Act).",
                    "DK": "Denmark: the chimney sweep comes at least once a year; wood stoves made before 2003 must be removed when the house is sold.",
                    "CZ": "Czechia: solid fuels up to 50 kW — clean the flue 3 times a year (twice with seasonal use) and have it inspected once a year.",
                    "IT": "Italy: have the flue and a pellet or wood stove cleaned by a qualified technician every year (UNI 10683 standard; required by law in Lombardy).",
                    "US": "US: NFPA 211 calls for a chimney inspection at least once a year.",
                    "AU": "Australia: fire services advise cleaning the flue once a year (e.g. ACT Fire & Rescue).",
                    "NO": "Norway: the municipality sweeps and inspects based on risk; the owner checks the fireplace and gives the sweep access.",
                    "EE": "Estonia: clean the stove and flue every year (you may do it yourself) and have a certified chimney sweep check them every 5 years.",
                    "LV": "Latvia: solid-fuel flues must be cleaned before 1 November each year.",
                    "HU": "Hungary: the free state chimney service checks solid- and liquid-fuel flues every year, gas and room-sealed ones every 2 years, holiday homes every 4 years.",
                    "SI": "Slovenia: a licensed chimney sweep of your choice inspects every year; solid-fuel flues are cleaned 4 times per heating season (3 on the coast).",
                    "SK": "Slovakia (up to 50 kW): solid and liquid fuels every 4 months, gas every 6 months (lined flues every 12); fireplaces used only occasionally every 2 years.",
                    "LI": "Liechtenstein: sweeping twice a year for solid fuel, once for oil.",
                    "NL": "Netherlands: the fire service advises sweeping the chimney at least once a year.",
                    "GB": "UK: HETAS advises sweeping at least twice a year for wood or house coal, once for smokeless fuel.",
                    "CA": "Canada (Ontario): the Fire Code requires chimneys, flues and flue pipes to be inspected at least every 12 months and after a chimney fire; insurers often ask for a WETT inspection of wood stoves.",
                },
                country_intervals={"PL": 91, "GB": 182},
                key="Chimney Sweep Appointment",
            ),
            TaskTemplate(
                "Service Stove",
                "service",
                "time_based",
                365,
                30,
                "Have a qualified technician service the stove or insert — seals, baffle plates, flue connection and combustion air.",
                country_notes={"FR": "France: since October 2023 stoves, inserts and closed fireplaces must be serviced by a professional every year (décret 2023-641); keep the certificate."},
                key="Stove Service",
            ),
            TaskTemplate("Inspect Door Gasket", "inspection", "time_based", 365, 21),
            TaskTemplate(
                "Empty Ash Pan",
                "cleaning",
                "time_based",
                7,
                1,
                "During the heating season — preset to October–April (mirrored in the southern hemisphere); adjust it in the task dialog.",
                season_months=(10, 11, 12, 1, 2, 3, 4),
            ),
            TaskTemplate(
                "Clean Stove Glass",
                "cleaning",
                "time_based",
                30,
                7,
                "During the heating season — soot builds up faster when burning at low temperatures or with damp wood.",
                season_months=(10, 11, 12, 1, 2, 3, 4),
            ),
        ],
    ),
    # v2.27 wishlist wave (Discussion #85): RO filter, houseplants, bathroom
    # fan, kitchen knives — the freeze-sensitive garden/appliance ones live in
    # their categories below.
    ObjectTemplate(
        id="home_ro_filter",
        name="Drinking Water Filter",
        category="home",
        countries=frozenset({"CN", "TW", "IN"}),
        tasks=[
            TaskTemplate("Replace Sediment Pre-Filter", "replacement", "time_based", 180, 14, key="Sediment Pre-Filter"),
            TaskTemplate("Replace Carbon Pre-Filter", "replacement", "time_based", 270, 21, key="Carbon Pre-Filter"),
            TaskTemplate("Replace RO Membrane", "replacement", "time_based", 730, 30, key="RO Membrane"),
            TaskTemplate("Replace Post-Carbon Filter", "replacement", "time_based", 365, 30, key="Post-Carbon Filter"),
            TaskTemplate("Sanitize Filter Housings", "cleaning", "time_based", 365, 14),
        ],
    ),
    ObjectTemplate(
        id="home_houseplants",
        name="Houseplants",
        category="household",
        tasks=[
            TaskTemplate("Water Plants", "service", "time_based", 7, 1, key="Watering"),
            TaskTemplate("Fertilize Plants", "service", "time_based", 30, 7, key="Fertilizing"),
            TaskTemplate("Check If Repotting Is Needed", "inspection", "time_based", 365, 30, key="Repotting Check"),
        ],
    ),
    ObjectTemplate(
        id="home_bathroom_fan",
        name="Bathroom Exhaust Fan",
        category="home",
        starter=frozenset({APARTMENT}),
        tasks=[
            TaskTemplate("Clean Fan and Grille", "cleaning", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="home_smoke_detectors",
        name="Smoke & CO Detectors",
        category="building",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate(
                "Test Detectors",
                "inspection",
                "time_based",
                30,
                7,
                country_notes={
                    "DE": "Germany: smoke alarms are required in homes in all 16 states; the yearly check follows DIN 14676.",
                    "FR": "France: every home needs at least one smoke alarm (DAAF) since March 2015; the occupant keeps it working.",
                    "NL": "Netherlands: a smoke alarm on every floor with a living space or escape route is mandatory since 1 July 2022.",
                    "BE": "Belgium: a smoke alarm on every floor is mandatory in Flanders and Wallonia; Brussels requires sealed 10-year or mains-powered alarms since 2025, interconnected by 2028 where four or more are needed.",
                    "JP": "Japan: residential fire alarms are mandatory in all homes; the fire agency recommends replacing them after 10 years.",
                    "AU": "Australia: the rules differ by state — e.g. in Queensland every home needs interconnected photoelectric alarms in each bedroom, hallway and storey from 1 January 2027.",
                    "GB": "UK: in Scotland every home needs interlinked smoke alarms in the living room and every hall or landing, a heat alarm in the kitchen and a CO alarm by fuel-burning appliances; elsewhere in the UK the duty falls on landlords.",
                    "NO": "Norway: every home and holiday home needs a smoke alarm on each floor plus a fire hose or an extinguisher (6 kg powder or 9 l foam); the owner tests them.",
                    "FI": "Finland: since 1 January 2026 the building owner (the housing company for flats) must fit smoke alarms — at least one per started 60 m² on every floor.",
                    "SE": "Sweden: smoke alarms are only required in new homes; test them every month.",
                    "LV": "Latvia: every home needs a smoke alarm on each floor (since 2020), every house also a fire extinguisher.",
                    "LU": "Luxembourg: every home needs smoke alarms in the bedrooms and along the escape route (since 2023); the owner fits them, the occupant maintains them.",
                    "AT": "Austria: only Carinthia requires smoke alarms in existing homes (since 2013); the other states require them in new buildings.",
                    "US": "US (NFPA): test smoke alarms every month and replace them after 10 years; California, New York, Maryland and Illinois require sealed 10-year batteries in battery-only alarms.",
                    "CA": "Canada: Ontario's Fire Code requires a smoke alarm on every storey and outside sleeping areas, owner-occupied homes included; Saskatchewan and Yukon require smoke and CO alarms too, Quebec leaves it to the municipalities.",
                },
            ),
            TaskTemplate("Replace Detector Batteries", "replacement", "time_based", 365, 30),
            TaskTemplate(
                "Replace Detectors",
                "replacement",
                "time_based",
                3650,
                90,
                "Smoke detectors expire — most sensors are rated for 10 years from the date printed on the unit.",
            ),
            TaskTemplate(
                "Replace CO Alarms",
                "replacement",
                "time_based",
                2555,
                90,
                "CO sensors age faster than smoke sensors — depending on the model after 5–10 years; the end-of-life date is printed on the unit.",
                country_notes={"US": "US: California, New York, Illinois, Minnesota, Wisconsin, Massachusetts, Alaska and DC require CO alarms in existing homes with a fuel-burning appliance or an attached garage.", "CA": "Canada (Ontario): with a fuel-burning appliance, a fireplace or an attached garage, CO alarms are required next to every sleeping area."},
            ),
        ],
    ),
    # --- Household & Routines (v2.27) ---
    ObjectTemplate(
        id="household_bathroom",
        name="Bathroom",
        category="household",
        tasks=[
            TaskTemplate("Clean Bathroom", "cleaning", "time_based", 7, 1),
            TaskTemplate("Change Towels", "cleaning", "time_based", 7, 1),
            TaskTemplate("Refill Soap Dispensers", "service", "time_based", 30, 7),
            TaskTemplate("Wash Bath Mats", "cleaning", "time_based", 30, 7),
            TaskTemplate("Check Silicone Seals", "inspection", "time_based", 365, 30),
            TaskTemplate(
                "Replace Toothbrushes and Brush Heads",
                "replacement",
                "time_based",
                90,
                14,
                "Every 3–4 months for everyone in the household, sooner when the bristles are frayed.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Clean Under Freestanding Bathtub",
                "cleaning",
                "time_based",
                365,
                30,
                "Dust and hair collect under a freestanding tub, where the weekly clean does not reach. Use a flat duster or the vacuum's crevice nozzle, then wipe the floor. Look at the drain connection for damp spots while you are there.",
                added="2026-12-18",
            ),
            TaskTemplate(
                "Replace Shower Curtain",
                "replacement",
                "time_based",
                180,
                14,
                "How long a curtain lasts depends on its material and how well the room airs. Replace it when mildew spots no longer wash out or it stays stiff and discoloured; a fabric curtain can often be machine-washed first. Set the interval to what fits yours.",
                added="2026-12-18",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_bedroom",
        name="Bedroom",
        category="household",
        tasks=[
            TaskTemplate("Change Bed Linen", "cleaning", "time_based", 14, 3),
            TaskTemplate("Rotate Mattress", "service", "time_based", 90, 14),
            TaskTemplate("Wash Pillows and Duvets", "cleaning", "time_based", 180, 14),
            TaskTemplate(
                "Tighten Bed Frame Screws",
                "service",
                "time_based",
                180,
                14,
                "Wooden and flat-pack beds: wood shrinks in the dry heating season and the joints work loose. Tighten the bolts and screws with the supplied key — snug, not so hard the wood cracks. If it still squeaks, put a felt pad or a little wax where the parts rub.",
                added="2026-11-22",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_kitchen",
        name="Kitchen",
        category="household",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate(
                "Quick-Clean Refrigerator",
                "cleaning",
                "time_based",
                7,
                1,
                "Throw out anything spoiled or past its date, wipe up spills and wipe the door handles.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Deep-Clean Refrigerator",
                "cleaning",
                "time_based",
                90,
                14,
                "Move the food to a cool box, wash the shelves, drawers and door bins in warm soapy water, wipe out the inside and clean the door seals. Vacuum the coils and the floor behind and under the fridge where you can reach them: dusty coils cost electricity.",
                key="Clean Refrigerator",
            ),
            TaskTemplate(
                "Quick-Clean Freezer",
                "cleaning",
                "time_based",
                30,
                7,
                "Throw out anything freezer-burnt or past its date, wipe up spills and wipe the handle. Check that the door seal is clean and closes tight.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Defrost and Clean Freezer",
                "cleaning",
                "time_based",
                180,
                21,
                "Move the frozen food to a cool box, switch the freezer off and let the ice melt; never chip it off with a knife. Wash and dry the inside, and vacuum the coils of a stand-alone freezer, before switching it back on. Upright freezers about every 6 months, chest freezers once a year. A frost-free freezer needs no defrosting, only the wash.",
                key="Defrost Freezer",
            ),
            TaskTemplate(
                "Clean Range Hood Filter",
                "cleaning",
                "time_based",
                90,
                14,
                "Metal filters: soak in hot water with dish soap or wash them in the dishwasher, and let them dry. Fleece or paper filters cannot be washed — replace them instead. Clean more often if you fry a lot.",
                key="Range Hood Filter",
            ),
            TaskTemplate("Clean Oven", "cleaning", "time_based", 90, 14, key="Oven Cleaning"),
            TaskTemplate(
                "Clean Microwave",
                "cleaning",
                "time_based",
                30,
                7,
                "Heat a microwave-safe bowl of water with a little lemon juice or vinegar for 3–5 minutes and leave the door shut for a few more, so the steam loosens the dirt; take the bowl out carefully, it is hot. Then wipe out the inside, wash the turntable and clean the door seal. Never run the microwave empty.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Oil Wood Cutting Boards",
                "service",
                "time_based",
                30,
                7,
                "Rub in food-safe mineral oil, leave it overnight and wipe off the excess. Oil sooner when the wood looks pale or dry.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Descale Kettle",
                "cleaning",
                "time_based",
                90,
                14,
                "Fill with water and a spoon of citric acid (or half water, half white vinegar), boil, leave it for 20 minutes, then rinse and boil fresh water once. Every 3 months with soft water, monthly with hard water.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Clean Coffee Grinder",
                "cleaning",
                "time_based",
                30,
                7,
                "Burr grinders: take out the burrs and brush away old grounds and coffee oil; unplug an electric grinder first. Keep water off steel burrs, or dry them at once. Oily, dark roasts need it more often.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Empty Toaster Crumb Tray",
                "cleaning",
                "time_based",
                30,
                7,
                "Unplug it and let it cool, then pull out the crumb tray and empty it. No tray: turn it upside down over the sink and shake it out, never poke inside with a knife. Built-up crumbs can catch fire.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Replace or Regenerate Hood Carbon Filter",
                "replacement",
                "time_based",
                120,
                14,
                "Recirculating hoods (air not ducted outside): replace a disposable carbon filter every 3–4 months, sooner if you fry often. A regenerable one is washed or baked in the oven as the manual says instead, and replaced after 3–5 years.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Replace Refrigerator Water Filter",
                "replacement",
                "time_based",
                180,
                21,
                "Only fridges with a water or ice dispenser: replace the filter every 6 months or when the indicator asks, then run about 10 litres through it and throw away the first ice.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Replace Refrigerator Carbon Filter",
                "replacement",
                "time_based",
                180,
                21,
                "Only fridges with an activated-carbon odour filter (usually behind a small flap near the fan): replace it every 6 months or when the fridge asks for it.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Replace Baking Soda in Refrigerator and Freezer",
                "replacement",
                "time_based",
                90,
                14,
                "An open box or small dish of baking soda (bicarbonate of soda) in the fridge and in the freezer absorbs smells. Replace it every 3 months, sooner if it starts to smell.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Check Medicines and Expiry Dates",
                "inspection",
                "time_based",
                180,
                14,
                "Expired medicines can lose their effect or become unsafe: dispose of them as your country advises (in many countries pharmacies take them back), and don't flush them unless the leaflet says so. Check opened drops, syrups and ointments too; many keep only weeks after opening. Restock what you use, and store medicines dry and cool, not above the stove or in a humid bathroom.",
                added="2026-11-22",
            ),
        ],
    ),
    # A template cannot know the pickup day: weekly works out of the box, and
    # the note says how to pin it to a weekday or a waste collection calendar.
    ObjectTemplate(
        id="household_bins",
        name="Bins & Recycling",
        category="household",
        starter=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Put the Bins Out",
                "service",
                "time_based",
                7,
                1,
                "Pickup day: set the schedule type to “Weekdays” and tick the day you put the bins out, or to “Calendar entity” to follow a waste collection calendar (offset -1 = the evening before).",
            ),
            TaskTemplate("Clean the Bins", "cleaning", "time_based", 30, 7, season_months=(4, 5, 6, 7, 8, 9, 10)),
        ],
    ),
    ObjectTemplate(
        id="home_knives",
        name="Kitchen Knives",
        category="household",
        tasks=[
            TaskTemplate("Sharpen Knives", "service", "time_based", 75, 7, key="Knife Sharpening"),
            TaskTemplate("Hone Knives", "service", "time_based", 14, 3, key="Honing"),
        ],
    ),
    # --- Pool & Garden ---
    ObjectTemplate(
        id="pool_pump",
        name="Pool Pump",
        category="pool",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Clean Filter", "cleaning", "time_based", 14, 3, season_months=(5, 6, 7, 8, 9), key="Filter Cleaning"),
            TaskTemplate("Clean Pump Basket", "cleaning", "time_based", 7, 2, season_months=(5, 6, 7, 8, 9), key="Basket Cleaning"),
            TaskTemplate("Inspect Seals", "inspection", "time_based", 180, 14, key="Seal Inspection"),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [4]}, key="Annual Service"),
        ],
    ),
    ObjectTemplate(
        id="pool_water",
        name="Pool Water Treatment",
        category="pool",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Test Water", "inspection", "time_based", 7, 2, season_months=(5, 6, 7, 8, 9), key="Water Test"),
            TaskTemplate("Shock Pool Water", "cleaning", "time_based", 14, 3, season_months=(5, 6, 7, 8, 9), key="Shock Treatment"),
            TaskTemplate("Backwash Filter", "cleaning", "time_based", 7, 2, season_months=(5, 6, 7, 8, 9), key="Filter Backwash"),
            TaskTemplate(
                "Check Pool Safety Barrier or Alarm",
                "inspection",
                "time_based",
                30,
                7,
                "Gates must close and latch by themselves, nothing to climb on near the fence; test the alarm.",
                country_notes={
                    "FR": "France: private in-ground pools must have one of four standardised safety devices — barrier, cover, shelter or alarm (Code de la construction, L134-10).",
                    "AU": "Australia: barrier rules differ by state — e.g. Victoria requires a compliance certificate every 4 years and Western Australia inspects at least every 4 years; NSW and Queensland need a certificate on sale or lease.",
                    "NZ": "New Zealand: residential pool barriers must be inspected at least every 3 years.",
                },
            ),
            TaskTemplate(
                "Close Pool for Winter",
                "service",
                "time_based",
                365,
                21,
                "Balance the water, lower it below the skimmer, drain the pump and filter, then cover the pool.",
                schedule={"kind": "day_of_month", "day": 1, "months": [10]},
                winter_only=True,
            ),
            TaskTemplate(
                "Open Pool for the Season",
                "service",
                "time_based",
                365,
                21,
                "Remove the cover, top up the water, restart the filter and shock-treat the water.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
                winter_only=True,
            ),
            TaskTemplate(
                "Clean Salt Cell",
                "cleaning",
                "time_based",
                91,
                14,
                "Salt chlorinators only: inspect the cell every 3 months and descale it when white deposits show — scale cuts the chlorine output.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_lawn_mower",
        name="Lawn Mower",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Sharpen Blade", "service", "time_based", 90, 14, season_months=(3, 4, 5, 6, 7, 8, 9, 10), key="Blade Sharpening"),
            TaskTemplate("Change Oil", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [3]}, key="Oil Change"),
            TaskTemplate("Replace Air Filter", "replacement", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [3]}, key="Air Filter"),
            TaskTemplate("Replace Spark Plug", "replacement", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [3]}, key="Spark Plug"),
        ],
    ),
    ObjectTemplate(
        id="garden_irrigation",
        name="Lawn Irrigation System",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Winterize System",
                "service",
                "time_based",
                365,
                21,
                "Blow out and drain before the first frost. Tip: a sensor-based threshold trigger (below 3 °C on an outdoor temperature entity) makes this reminder frost-aware.",
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
                winter_only=True,
            ),
            TaskTemplate("Start Up for Spring and Check for Leaks", "inspection", "time_based", 365, 21, schedule={"kind": "day_of_month", "day": 15, "months": [4]}, winter_only=True, key="Spring Startup and Leak Check"),
            TaskTemplate("Inspect Sprinkler Heads", "inspection", "time_based", 180, 14, key="Sprinkler Head Inspection"),
        ],
    ),
    ObjectTemplate(
        id="garden_pressure_washer",
        name="Pressure Washer",
        category="garden",
        tasks=[
            TaskTemplate(
                "Store for Winter",
                "service",
                "time_based",
                365,
                21,
                "Move to a frost-free spot before the first frost — trapped water cracks the pump. Tip: a sensor-based threshold trigger (below 3 °C) makes this reminder frost-aware.",
                schedule={"kind": "day_of_month", "day": 1, "months": [11]},
                winter_only=True,
                key="Winter Storage",
            ),
            TaskTemplate("Clean Nozzles and Filter", "cleaning", "time_based", 180, 14, key="Nozzle and Filter Cleaning"),
            TaskTemplate("Check Pump Oil", "inspection", "time_based", 365, 30, key="Pump Oil Check"),
        ],
    ),
    ObjectTemplate(
        id="garden_robot_mower",
        name="Robot Lawn Mower",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Replace Blades",
                "replacement",
                "time_based",
                60,
                7,
                "Dull pivoting blades tear the grass instead of cutting it — supported integrations expose blade-usage sensors that can trigger this instead of the calendar.",
                season_months=(4, 5, 6, 7, 8, 9, 10),
            ),
            TaskTemplate("Clean Undercarriage", "cleaning", "time_based", 30, 7, season_months=(4, 5, 6, 7, 8, 9, 10)),
            TaskTemplate("Clean Charging Contacts", "cleaning", "time_based", 90, 14),
            TaskTemplate(
                "Store for Winter",
                "service",
                "time_based",
                365,
                21,
                "Store indoors over winter with the battery at partial charge — frost and a fully drained battery both age the cells.",
                schedule={"kind": "day_of_month", "day": 1, "months": [11]},
                winter_only=True,
                key="Winter Storage",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_lawn",
        name="Lawn Care",
        category="garden",
        dwellings=HOUSE_ONLY,
        requires=frozenset({"garden"}),
        tasks=[
            TaskTemplate(
                "Mow Lawn",
                "service",
                "time_based",
                10,
                2,
                "During the growing season — preset to April–October (mirrored in the southern hemisphere, all year where there is no winter); adjust it in the task dialog.",
                season_months=(4, 5, 6, 7, 8, 9, 10),
                key="Mowing",
            ),
            TaskTemplate(
                "Water Lawn",
                "service",
                "time_based",
                7,
                1,
                "In dry periods — a soil-moisture or rain sensor makes a good sensor trigger instead of the fixed interval.",
                season_months=(5, 6, 7, 8, 9),
                key="Watering",
            ),
            TaskTemplate("Fertilize Lawn", "service", "time_based", 120, 14, season_months=(3, 4, 5, 6, 7, 8, 9, 10), key="Fertilising"),
            TaskTemplate("Scarify Lawn", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [4]}, key="Scarifying"),
            TaskTemplate("Aerate Lawn", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [9]}, key="Aerating"),
            TaskTemplate("Overseed Lawn", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [9]}, key="Overseeding"),
            TaskTemplate("Weed Lawn", "service", "time_based", 90, 14, season_months=(4, 5, 6, 7, 8, 9), key="Weeding"),
        ],
    ),
    ObjectTemplate(
        id="garden_hedge",
        name="Hedge Care",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Trim Hedge",
                "service",
                "time_based",
                180,
                21,
                "1–3 times per year depending on the species — mind local rules protecting nesting birds in spring.",
                schedule={"kind": "day_of_month", "day": 15, "months": [6, 9]},
                key="Trimming",
            ),
            TaskTemplate("Water Hedge", "service", "time_based", 7, 1, season_months=(5, 6, 7, 8, 9), key="Watering"),
            TaskTemplate("Fertilize Hedge", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [4]}, key="Fertilising"),
            TaskTemplate("Mulch Hedge", "service", "time_based", 365, 30, key="Mulching"),
        ],
    ),
    ObjectTemplate(
        id="garden_house_exterior",
        name="House Exterior",
        category="garden",
        dwellings=HOUSE_ONLY,
        starter=frozenset({HOUSE}),
        tasks=[
            TaskTemplate("Clean Gutters", "cleaning", "time_based", 180, 21, schedule={"kind": "day_of_month", "day": 1, "months": [4, 11]}),
            TaskTemplate("Inspect Roof", "inspection", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [4]}, key="Roof Inspection"),
            TaskTemplate("Clean Windows", "cleaning", "time_based", 90, 14),
            TaskTemplate(
                "Clean Outdoor Light Covers",
                "cleaning",
                "time_based",
                180,
                14,
                "Switch off and let them cool. Take off the glass or plastic cover, tip out the dead insects and wash it in warm soapy water. Let it dry fully before refitting so no water gets into the fitting, and check the seal while it is off.",
                schedule={"kind": "day_of_month", "day": 1, "months": [4, 10]},
                added="2026-11-22",
            ),
        ],
    ),
    # --- Appliances ---
    ObjectTemplate(
        id="appliance_washing_machine",
        name="Washing Machine",
        category="appliance",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate("Clean Drum", "cleaning", "time_based", 30, 7, key="Drum Cleaning"),
            TaskTemplate("Clean Filter", "cleaning", "time_based", 30, 7, key="Filter Cleaning"),
            TaskTemplate("Descale", "cleaning", "time_based", 90, 14, key="Descaling"),
            TaskTemplate("Inspect Door Seal", "inspection", "time_based", 180, 14, key="Door Seal Inspection"),
        ],
    ),
    ObjectTemplate(
        id="appliance_dishwasher",
        name="Dishwasher",
        category="appliance",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate("Clean Filter", "cleaning", "time_based", 30, 7, key="Filter Cleaning"),
            TaskTemplate("Clean Spray Arms", "cleaning", "time_based", 90, 14, key="Spray Arm Cleaning"),
            TaskTemplate("Descale", "cleaning", "time_based", 90, 14, key="Descaling"),
            TaskTemplate(
                "Run Hot Cleaning Cycle",
                "cleaning",
                "time_based",
                30,
                7,
                "If you mostly use eco or low-temperature programmes, run the empty dishwasher on a hot programme (at least 65 °C, e.g. Intensive) once a month, ideally with a dishwasher cleaner, to remove grease, biofilm and odours. Not needed if your machine has an automatic hygiene setting switched on or you run hot programmes regularly. Skip it if the dishwasher reminds you itself (Home Connect Machine Care).",
                added="2026-11-22",
            ),
        ],
    ),
    ObjectTemplate(
        id="appliance_dryer",
        name="Dryer",
        category="appliance",
        countries=frozenset({"US", "CA"}),
        tasks=[
            TaskTemplate("Clean Lint Filter", "cleaning", "time_based", 1, 0, key="Lint Filter Cleaning"),
            TaskTemplate("Clean Condenser", "cleaning", "time_based", 30, 7, key="Condenser Cleaning"),
            TaskTemplate("Inspect Vents", "inspection", "time_based", 365, 30, key="Vent Inspection"),
        ],
    ),
    ObjectTemplate(
        id="appliance_espresso",
        name="Espresso Machine",
        category="appliance",
        tasks=[
            TaskTemplate(
                "Descale",
                "cleaning",
                "time_based",
                90,
                14,
                "Interval depends on water hardness — descale more often with hard water.",
                key="Descaling",
            ),
            TaskTemplate("Backflush Brew Group", "cleaning", "time_based", 14, 3),
            TaskTemplate("Replace Water Filter", "replacement", "time_based", 60, 7, key="Water Filter"),
            TaskTemplate("Replace Group Gasket", "replacement", "time_based", 365, 30, key="Group Gasket"),
        ],
    ),
    ObjectTemplate(
        id="appliance_robot_vacuum",
        name="Robot Vacuum",
        category="appliance",
        tasks=[
            TaskTemplate("Clean Main Brush", "cleaning", "time_based", 14, 3),
            TaskTemplate("Clean Filter", "cleaning", "time_based", 14, 3, key="Filter Cleaning"),
            TaskTemplate(
                "Replace Dust Bag",
                "replacement",
                "time_based",
                90,
                14,
                "Many docks don't warn when the bag is full — a schedule beats a surprise.",
            ),
            TaskTemplate("Clean Sensors", "cleaning", "time_based", 30, 7),
        ],
    ),
    ObjectTemplate(
        id="appliance_robot_mop",
        name="Mopping Robot Vacuum",
        category="appliance",
        tasks=[
            TaskTemplate("Clean Filter", "cleaning", "time_based", 14, 3, key="Filter Cleaning"),
            TaskTemplate("Empty Dirty Water Tank", "cleaning", "time_based", 7, 2),
            TaskTemplate("Clean Mop Tray", "cleaning", "time_based", 30, 7),
            TaskTemplate("Wash Mop Pads", "cleaning", "time_based", 60, 7),
        ],
    ),
    ObjectTemplate(
        id="appliance_cordless_vacuum",
        name="Cordless Vacuum",
        category="appliance",
        tasks=[
            TaskTemplate(
                "Clean Main Brush",
                "cleaning",
                "time_based",
                14,
                3,
                "Cut hair and threads off the brush roll — scissors or a seam ripper help. Weekly with pets.",
            ),
            TaskTemplate(
                "Empty and Wash the Dust Bin",
                "cleaning",
                "time_based",
                30,
                7,
                "Lukewarm water and a damp cloth; let it dry completely before it goes back in.",
            ),
            TaskTemplate(
                "Clean Filter",
                "cleaning",
                "time_based",
                30,
                7,
                "Tap it out, rinse it if it is washable, and let it dry for at least 24 hours.",
                key="Filter Cleaning",
            ),
            TaskTemplate("Clean Pre-Filter, Cyclone and Mesh", "cleaning", "time_based", 60, 7),
            TaskTemplate("Check Nozzles and Tube for Blockages", "inspection", "time_based", 30, 7),
            TaskTemplate("Clean Charging Contacts", "cleaning", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="pets_litter_box",
        name="Cat Litter Box",
        category="pets",
        tasks=[
            TaskTemplate("Scoop Litter", "cleaning", "time_based", 2, 1),
            TaskTemplate("Change Litter", "replacement", "time_based", 14, 3),
            TaskTemplate(
                "Wash Litter Box",
                "cleaning",
                "time_based",
                30,
                7,
                "Mild soap and hot water — strong chemicals can drive cats away from the box.",
            ),
        ],
    ),
    ObjectTemplate(
        id="tech_printer",
        name="Printer",
        category="tech",
        tasks=[
            TaskTemplate(
                "Run Nozzle Check",
                "inspection",
                "time_based",
                30,
                7,
                "A monthly test print keeps inkjet nozzles from drying out — supported printers also report ink/toner levels for automatic triggers.",
                key="Nozzle Check",
            ),
            TaskTemplate("Replace Maintenance Box", "replacement", "time_based", 365, 30),
            TaskTemplate("Clean Printer", "cleaning", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="tech_smart_lock",
        name="Smart Lock",
        category="tech",
        tasks=[
            TaskTemplate("Charge Battery", "service", "time_based", 60, 7),
            TaskTemplate(
                "Lubricate Cylinder",
                "service",
                "time_based",
                180,
                14,
                "Graphite or PTFE lock lubricant only — oil gums up the pins.",
            ),
            TaskTemplate("Recalibrate Lock", "service", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="tech_wallbox",
        name="EV Wallbox",
        category="tech",
        tasks=[
            TaskTemplate(
                "Test RCD",
                "inspection",
                "time_based",
                183,
                14,
                "Press the test button twice a year — a residual-current device only protects if it still trips.",
            ),
            TaskTemplate("Inspect Cable and Plug", "inspection", "time_based", 90, 7),
            TaskTemplate("Clean Housing", "cleaning", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="tech_nas",
        name="Home Server / NAS",
        category="tech",
        tasks=[
            TaskTemplate(
                "Test Backup Restore",
                "inspection",
                "time_based",
                90,
                14,
                "A backup only exists once a restore has been proven to work.",
            ),
            TaskTemplate("Check Disk Health", "inspection", "time_based", 30, 7),
            TaskTemplate("Free Up Disk Space", "cleaning", "time_based", 90, 14, key="Storage Cleanup"),
            TaskTemplate("Update Firmware", "service", "time_based", 60, 7),
            TaskTemplate("Dust Out Device", "cleaning", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="tech_camera",
        name="Security Camera",
        category="tech",
        tasks=[
            TaskTemplate("Clean Lens", "cleaning", "time_based", 90, 14),
            TaskTemplate("Check Mounting", "inspection", "time_based", 183, 14),
            TaskTemplate("Update Firmware", "service", "time_based", 90, 14),
        ],
    ),
    ObjectTemplate(
        id="household_fitness",
        name="Fitness Equipment",
        category="household",
        tasks=[
            TaskTemplate("Wipe Down Equipment", "cleaning", "time_based", 7, 2),
            TaskTemplate("Check Bolts and Fasteners", "inspection", "time_based", 90, 14),
            TaskTemplate(
                "Lubricate Moving Parts",
                "service",
                "time_based",
                90,
                14,
                "Treadmill belts, trainer chains and pivots — follow the manufacturer's lubricant spec.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_pond",
        name="Garden Pond",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Clean Pond Filter", "cleaning", "time_based", 30, 7, season_months=(4, 5, 6, 7, 8, 9, 10)),
            TaskTemplate("Test Water", "inspection", "time_based", 30, 7, season_months=(4, 5, 6, 7, 8, 9, 10), key="Water Test"),
            TaskTemplate(
                "Install Leaf Net",
                "service",
                "time_based",
                365,
                21,
                "Before autumn leaf fall — decomposing leaves feed algae and sludge.",
                schedule={"kind": "day_of_month", "day": 1, "months": [10]},
            ),
            TaskTemplate("Winterize System", "service", "time_based", 365, 21, schedule={"kind": "day_of_month", "day": 1, "months": [11]}, winter_only=True),
        ],
    ),
    ObjectTemplate(
        id="appliance_3d_printer",
        name="3D Printer",
        category="appliance",
        tasks=[
            TaskTemplate(
                "Clean Print Bed",
                "cleaning",
                "time_based",
                14,
                3,
                "Grease and dust ruin first-layer adhesion — clean with isopropyl alcohol, not household cleaners.",
            ),
            TaskTemplate("Clean or Replace Nozzle", "service", "time_based", 90, 14),
            TaskTemplate(
                "Lubricate Rails and Rods",
                "service",
                "time_based",
                180,
                21,
                "Follow the manufacturer's lubricant spec — the wrong grease attracts dust and wears the bearings faster.",
            ),
            TaskTemplate("Check Belt Tension", "inspection", "time_based", 180, 21),
            TaskTemplate(
                "Dry Filament Stock",
                "service",
                "time_based",
                90,
                14,
                "Moist filament pops and strings — hygroscopic materials (PETG, PA, TPU) need drying well before PLA does.",
            ),
        ],
    ),
    # --- Health ---
    # Roadmap 3a (the resmed_myair lesson): CPAP machines have real,
    # manufacturer-specified upkeep but their integrations expose only
    # therapy metrics — no wear sensors. Because a CPAP runs every night,
    # calendar intervals track usage almost perfectly, so a static template
    # IS the right trigger here. Intervals follow ResMed's replacement
    # guidance; they suit other brands (Löwenstein, Philips) too.
    ObjectTemplate(
        id="health_cpap",
        name="CPAP Machine",
        category="health",
        tasks=[
            TaskTemplate(
                "Clean Mask & Humidifier Tub",
                "cleaning",
                "time_based",
                7,
                2,
                "Wash the mask cushion and humidifier tub in warm soapy water; air-dry away from direct sunlight.",
            ),
            TaskTemplate("Replace Mask Cushion", "replacement", "time_based", 30, 7),
            TaskTemplate(
                "Replace Air Filter",
                "replacement",
                "time_based",
                30,
                7,
                "Replace sooner if it looks discolored or dusty.",
                key="Air Filter",
            ),
            TaskTemplate("Replace Tubing", "replacement", "time_based", 90, 14),
            TaskTemplate("Replace Humidifier Tub", "replacement", "time_based", 180, 21),
            TaskTemplate("Replace Headgear & Frame", "replacement", "time_based", 180, 21),
            TaskTemplate("Book Annual Service", "inspection", "time_based", 365, 30, key="Annual Service"),
        ],
    ),
    ObjectTemplate(
        id="health_hearing_aids",
        name="Hearing Aids",
        category="health",
        tasks=[
            TaskTemplate(
                "Deep Clean & Dry",
                "cleaning",
                "time_based",
                7,
                2,
                "Brush off earwax and use a drying capsule or electronic dryer overnight.",
            ),
            TaskTemplate("Replace Wax Guards", "replacement", "time_based", 30, 7),
            TaskTemplate("Replace Domes", "replacement", "time_based", 90, 14),
            TaskTemplate("Book Professional Check & Adjustment", "inspection", "time_based", 365, 30, key="Professional Check & Adjustment"),
        ],
    ),
    # --- Template-worthiness lens (roadmap 3b): device classes with real,
    # manufacturer/guideline-specified maintenance and NO smart signals at
    # all — the class the signature sweeps can never surface. ---
    ObjectTemplate(
        id="home_fire_safety",
        name="Fire Safety Equipment",
        category="building",
        tasks=[
            TaskTemplate(
                "Inspect Fire Extinguisher",
                "inspection",
                "time_based",
                180,
                14,
                "Check the pressure gauge, seal and pin; make sure it is accessible and undamaged.",
                country_notes={"NO": "Norway: every home must have a fire hose or an extinguisher; check it yourself every 6 months."},
            ),
            TaskTemplate(
                "Service Fire Extinguisher",
                "service",
                "time_based",
                730,
                60,
                "Professional inspection per the label — commonly every 2 years; replace the unit after 10-15 years.",
                country_intervals={"NO": 1826, "LV": 1826},
                country_notes={"NO": "Norway: an expert check every 5 years is advised.", "LV": "Latvia: every house must have an extinguisher — check it yourself every year and have it serviced every 5 years."},
                key="Fire Extinguisher Service",
            ),
            TaskTemplate(
                "Check First-Aid Kit",
                "inspection",
                "time_based",
                180,
                14,
                "Replace expired sterile items and restock anything used.",
            ),
        ],
    ),
    ObjectTemplate(
        id="pets_aquarium",
        name="Aquarium",
        category="pets",
        tasks=[
            TaskTemplate(
                "Do a Partial Water Change",
                "cleaning",
                "time_based",
                14,
                3,
                "Change 20-30 % of the water; match temperature and treat tap water with conditioner.",
                key="Partial Water Change",
            ),
            TaskTemplate("Test Water Values", "inspection", "time_based", 14, 3),
            TaskTemplate(
                "Clean Filter Media",
                "cleaning",
                "time_based",
                30,
                7,
                "Rinse media in removed tank water - never under the tap, that kills the bacteria culture.",
            ),
            TaskTemplate("Replace Activated Carbon", "replacement", "time_based", 30, 7),
            TaskTemplate("Clean Glass & Decor", "cleaning", "time_based", 30, 7),
        ],
    ),
    # --- v2.93 home profile wave 1 (DACH + North America) ---
    # Months are northern-hemisphere; build_template_task mirrors them south
    # of the equator and drops seasonal windows where there is no winter.
    ObjectTemplate(
        id="home_heat_pump",
        name="Heat Pump",
        category="home",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Clear Outdoor Unit",
                "inspection",
                "time_based",
                14,
                3,
                "Leaves, snow and plants must not block the outdoor unit — the air has to flow freely.",
                season_months=(10, 11, 12, 1, 2, 3),
            ),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [9]}, country_notes={"FR": "France: heat pumps of 4–70 kW must be serviced every 2 years; the EU F-gas rules add a yearly leak check from 5 t CO₂-equivalent of refrigerant (every 2 years with leak detection).", "IT": "Italy: heat pumps and air conditioners over 12 kW need an efficiency check every 4 years and a system logbook (libretto di impianto).", "ES": "Spain: heat pumps and air conditioners up to 12 kW must be serviced by an authorised company every 4 years (RITE).", "AT": "Austria: Vienna and Burgenland require a check of heat pumps and air conditioners from 12 kW every 3 years.", "CH": "Switzerland: units with more than 3 kg of refrigerant need a leak check at every service and a logbook."}, key="Annual Service"),
            TaskTemplate(
                "Check for Refrigerant Leaks",
                "inspection",
                "time_based",
                365,
                30,
                "EU F-gas rules (2024/573): units from 5 t CO₂-equivalent of refrigerant (about 2.4 kg of R410A; hermetically sealed units from 10 t) need a leak check by certified staff every 12 months, every 24 with leak detection — a typical R32 split unit stays below that.",
                key="Refrigerant Leak Check",
            ),
            TaskTemplate("Check Heating Water Pressure", "inspection", "time_based", 90, 7),
        ],
    ),
    ObjectTemplate(
        id="home_solar_pv",
        name="Solar PV System",
        category="home",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Check Yield and Inverter Errors", "inspection", "time_based", 30, 7),
            TaskTemplate("Visually Inspect Panels", "inspection", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [4]}, key="Visual Inspection"),
            TaskTemplate(
                "Clean Panels",
                "cleaning",
                "time_based",
                365,
                30,
                "Only when the yield drops — rain usually does the job; dusty or desert sites need it 2–4 times a year.",
            ),
            TaskTemplate(
                "Book Electrical Safety Inspection",
                "inspection",
                "time_based",
                1461,
                60,
                "An electrician's inspection every 4 years is common practice (DIN VDE 0105-100 in Germany) and often asked for by insurers.",
                key="Electrical Safety Inspection",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_garage_door",
        name="Garage Door",
        category="building",
        dwellings=HOUSE_ONLY,
        requires=frozenset({"garage"}),
        tasks=[
            TaskTemplate(
                "Test Auto-Reverse and Photo Eye",
                "inspection",
                "time_based",
                30,
                7,
                "Close the door on a piece of wood: it must reverse on contact. The door industry (DASMA) recommends testing monthly.",
            ),
            TaskTemplate(
                "Lubricate Hinges, Rollers and Springs",
                "service",
                "time_based",
                365,
                30,
                "Silicone spray or white lithium grease; leave a belt drive dry.",
            ),
            TaskTemplate("Book Professional Service", "service", "time_based", 365, 30, key="Professional Service"),
        ],
    ),
    ObjectTemplate(
        id="home_standby_generator",
        name="Standby Generator",
        category="home",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"cyclone"}),
        tasks=[
            TaskTemplate(
                "Check Weekly Exercise Run",
                "inspection",
                "time_based",
                7,
                1,
                "Most standby units run a short self-test every week — check that it actually ran.",
            ),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, key="Annual Service"),
            TaskTemplate("Check Starter Battery", "inspection", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="pool_hot_tub",
        name="Hot Tub",
        category="pool",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Test Water", "inspection", "time_based", 7, 2, key="Water Test"),
            TaskTemplate("Rinse Filter", "cleaning", "time_based", 7, 2),
            TaskTemplate("Deep Clean Filter", "cleaning", "time_based", 30, 7),
            TaskTemplate("Drain and Refill", "service", "time_based", 90, 14, "Every 3–4 months, sooner with heavy use."),
            TaskTemplate("Clean Cover", "cleaning", "time_based", 30, 7),
        ],
    ),
    ObjectTemplate(
        id="home_backflow_lifting",
        name="Backflow Valve & Lifting Station",
        category="building",
        dwellings=HOUSE_ONLY,
        requires=frozenset({"basement"}),
        only_countries=frozenset({"DE", "AT", "CH"}),
        tasks=[
            TaskTemplate(
                "Check Backflow Valve",
                "inspection",
                "time_based",
                30,
                7,
                "DIN 1986-3: look at the valve once a month and operate the emergency closure.",
            ),
            TaskTemplate(
                "Service Backflow Valve",
                "service",
                "time_based",
                182,
                21,
                "DIN 1986-3: service by a qualified person twice a year.",
                key="Backflow Valve Service",
            ),
            TaskTemplate(
                "Service Lifting Station",
                "service",
                "time_based",
                365,
                30,
                "DIN EN 12056-4: by a qualified person every 12 months in a single-family home, every 6 months in a multi-family building.",
                key="Lifting Station Service",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_septic_tank",
        name="Septic System",
        category="building",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Book Septic Inspection",
                "inspection",
                "time_based",
                1095,
                60,
                "Every 1–3 years; systems with pumps or float switches every year (US EPA).",
                country_notes={"FR": "France: the SPANC inspects non-collective sanitation at most every 10 years (often every 4–8).", "US": "US: Washington requires an inspection every 3 years for gravity systems and every year for all others, Wisconsin a visual inspection at least every 3 years; Massachusetts (Title 5) and Delaware inspect when the house is sold."},
                key="Septic Inspection",
            ),
            TaskTemplate("Pump Out Tank", "service", "time_based", 1095, 60, "Typically every 3–5 years, depending on tank size and household.", country_intervals={"GB": 365, "CA": 730, "GB-SCT": 1095, "GB-WLS": 1095, "GB-NIR": 1095}, country_notes={"GB": "UK: in England the tank must be emptied at least once a year, or as the manufacturer says, by a registered waste carrier (General Binding Rules); in Scotland it must be registered with SEPA.", "IE": "Ireland: septic tanks must be registered and emptied by an authorised collector — keep the receipts for 5 years; how often depends on tank size and household (e.g. 3.5 m³ with 3 people: every 4 years).", "PL": "Poland: you need a contract with an emptying company and must keep the receipts; the municipality sets how often.", "CZ": "Czechia: keep the receipts of the emptying for 2 years.", "FR": "France: empty the tank when the sludge reaches half of its useful volume.", "CA": "Canada (Quebec): pump out at least every 2 years for a home lived in all year, every 4 years for a seasonal one."}),
            TaskTemplate("Check Drain Field", "inspection", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="home_treatment_plant",
        name="Small Sewage Treatment Plant",
        category="building",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Run Operator Check",
                "inspection",
                "time_based",
                30,
                7,
                "The visual checks the plant's approval asks of the owner — note them in the operator log.",
                key="Operator Check",
            ),
            TaskTemplate(
                "Book Specialist Maintenance",
                "service",
                "time_based",
                182,
                21,
                "As the plant's approval or your service contract requires — technical plants usually twice a year, nature-based plants once a year.",
                country_notes={
                    "DE": "Germany: technical plants twice a year (three times for classes +P/+H), nature-based plants once a year.",
                    "DK": "Denmark: mini treatment plants need a service agreement.",
                    "FR": "France: the SPANC inspects non-collective sanitation at most every 10 years (often every 4–8).",
                    "AU": "Australia: aerated wastewater treatment systems are serviced as the council approval requires — every 3 months in NSW, usually every 3 months in Queensland too; the servicer reports to the owner and the council.",
                    "US": "US: aerobic treatment units need a maintenance contract — Texas: a service report every 4 months (6 with remote monitoring), Florida: an inspection twice a year; Maryland: nitrogen-removal units every year.",
                },
                country_intervals={"AU": 91, "US-TX": 122, "US-MD": 365},
                key="Maintenance by a Specialist Company",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_radon",
        name="Radon Protection",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"radon"}),
        tasks=[
            TaskTemplate(
                "Test for Radon",
                "reading",
                "time_based",
                730,
                30,
                "Retest after renovations or when you start using a lower floor; with a mitigation system, every two years (US EPA).",
                country_notes={"DE": "Germany: the reference level is 300 Bq/m³; there is no duty to measure in existing homes.", "CH": "Switzerland: above 300 Bq/m³ the owner must remediate at their own cost.", "FI": "Finland: measure for at least 2 months between September and May; the reference level is 300 Bq/m³.", "FR": "France: in radon zone 3 buyers and tenants must be informed; measure for at least 2 months between mid-September and April; the reference level is 300 Bq/m³.", "IE": "Ireland: testing is recommended in High Radon Areas; retest after remediation.", "GB": "UK: in radon-affected areas a 3-month test is advised; retest after remediation.", "NO": "Norway: rented homes must stay below 200 Bq/m³.", "BE": "Belgium: radon is mainly found in the province of Luxembourg; test for 3 months between October and April.", "CA": "Canada (Health Canada): test for at least 3 months in the heating season on the lowest lived-in floor; reduce the level if it is above 200 Bq/m³; with a mitigation system retest every 5 years."},
                country_intervals={"CA": 1826},
                key="Radon Test",
            ),
            TaskTemplate("Check Mitigation Fan and Manometer", "inspection", "time_based", 90, 7),
        ],
    ),
    ObjectTemplate(
        id="home_sump_pump",
        name="Sump Pump",
        category="building",
        dwellings=HOUSE_ONLY,
        requires=frozenset({"basement"}),
        only_countries=frozenset({"US", "CA"}),
        tasks=[
            TaskTemplate(
                "Test Sump Pump",
                "inspection",
                "time_based",
                90,
                7,
                "Pour water into the pit until the float lifts — the pump must start and drain it.",
            ),
            TaskTemplate("Clean Pit and Inlet Screen", "cleaning", "time_based", 365, 30),
            TaskTemplate("Test Backup Battery", "inspection", "time_based", 180, 14),
            TaskTemplate(
                "Check Backwater Valve",
                "inspection",
                "time_based",
                365,
                30,
                "Open the clean-out cover, clear any debris and make sure the flap moves freely — a stuck valve lets sewage back into the basement.",
                country_notes={"CA": "Canada: Montréal requires backwater valves in new buildings and advises checking them twice a year; Winnipeg requires them in homes built after 1979, and Toronto subsidises them."},
            ),
            TaskTemplate(
                "Check Discharge Line Before Winter",
                "inspection",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 1, "months": [11]},
            ),
        ],
    ),
    ObjectTemplate(
        id="home_frost_protection",
        name="Frost Protection",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"freeze"}),
        tasks=[
            TaskTemplate(
                "Shut Off and Drain Outdoor Faucets",
                "service",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
            ),
            TaskTemplate(
                "Reopen Outdoor Faucets",
                "service",
                "time_based",
                365,
                14,
                "After the last frost — check for split pipes when the water is back on.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
            ),
            TaskTemplate(
                "Check Pipe Insulation and Heat Tape",
                "inspection",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 1, "months": [11]},
            ),
            TaskTemplate("Empty Rain Barrels", "service", "time_based", 365, 21, schedule={"kind": "day_of_month", "day": 1, "months": [11]}),
        ],
    ),
    ObjectTemplate(
        id="garden_snow_blower",
        name="Snow Blower",
        category="garden",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"snow"}),
        only_countries=frozenset({"US", "CA", "SE", "NO", "FI", "RU"}),
        tasks=[
            TaskTemplate(
                "Service Before the Season",
                "service",
                "time_based",
                365,
                30,
                "Change the oil and check spark plug, shear pins and belts before the first snow.",
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
                key="Pre-Season Service",
            ),
            TaskTemplate(
                "Store for Summer",
                "service",
                "time_based",
                365,
                21,
                "Run the tank dry or add fuel stabilizer before storing.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
                key="Summer Storage",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_windows_doors",
        name="Windows & Doors",
        category="building",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate("Lubricate Hinges and Fittings", "service", "time_based", 365, 30),
            TaskTemplate(
                "Check Seals and Weatherstripping",
                "inspection",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 1, "months": [10]},
            ),
            TaskTemplate(
                "Clean Window Tracks and Drain Holes",
                "cleaning",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 1, "months": [4]},
            ),
            TaskTemplate("Check Roller Shutters", "inspection", "time_based", 365, 30),
            TaskTemplate(
                "Check Walls for Cracks",
                "inspection",
                "time_based",
                365,
                30,
                "Fine hairline cracks in the plaster: fill them and repaint. Cracks wider than about 5 mm, ones that keep growing or run diagonally from window and door corners: have a builder look at them.",
                added="2026-11-22",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_drains",
        name="Drains & Fixtures",
        category="household",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate("Clean Sink and Shower Drains", "cleaning", "time_based", 60, 7),
            TaskTemplate("Descale Showerheads and Aerators", "cleaning", "time_based", 90, 14),
            TaskTemplate("Check Under-Sink Pipes for Leaks", "inspection", "time_based", 180, 14),
            TaskTemplate(
                "Check Washing Machine Hoses",
                "inspection",
                "time_based",
                365,
                30,
                "Replace them after about 5 years, or at the first bulge or crack.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_wood_deck",
        name="Wooden Deck & Facade",
        category="garden",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Clean Deck", "cleaning", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [4]}),
            TaskTemplate("Oil or Stain Deck", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [5]}),
            TaskTemplate(
                "Check Siding and Sealant Joints",
                "inspection",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 1, "months": [4]},
            ),
            TaskTemplate(
                "Repaint Wooden Facade",
                "service",
                "time_based",
                3285,
                90,
                "Opaque paint typically lasts 8–12 years (Nordic guidance); stains need it sooner.",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_emergency_kit",
        name="Emergency Supplies",
        category="household",
        traits=frozenset({"cyclone", "wildfire", "earthquake"}),
        tasks=[
            TaskTemplate("Rotate Drinking Water", "replacement", "time_based", 182, 14),
            TaskTemplate("Check Food Supplies and Expiry Dates", "inspection", "time_based", 182, 14),
            TaskTemplate("Check Flashlights, Radio and Batteries", "inspection", "time_based", 182, 14),
            TaskTemplate("Review Emergency Plan and Contacts", "inspection", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="home_storm_prep",
        name="Storm & Hurricane Preparation",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"cyclone"}),
        tasks=[
            TaskTemplate(
                "Test Storm Shutters",
                "inspection",
                "time_based",
                365,
                30,
                "Before the storm season starts — 1 June for the Atlantic, November in the southern hemisphere.",
                schedule={"kind": "day_of_month", "day": 1, "months": [5]},
                country_notes={"US": "Florida: a wind-mitigation inspection (valid for up to 5 years) can lower the home-insurance premium."},
            ),
            TaskTemplate(
                "Trim Trees and Secure Outdoor Items",
                "service",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 15, "months": [5]},
            ),
            TaskTemplate(
                "Check Roof and Gutters for Storm Season",
                "inspection",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 1, "months": [5]},
            ),
            TaskTemplate(
                "Test Generator Under Load",
                "inspection",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 15, "months": [5]},
            ),
        ],
    ),
    ObjectTemplate(
        id="home_termite",
        name="Termite & Pest Protection",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"termites"}),
        tasks=[
            TaskTemplate(
                "Book Termite Inspection",
                "inspection",
                "time_based",
                365,
                30,
                "Once a year by a licensed pest professional — before the spring swarming season.",
                schedule={"kind": "day_of_month", "day": 1, "months": [3]},
                key="Professional Termite Inspection",
            ),
            TaskTemplate("Check Foundation for Mud Tubes", "inspection", "time_based", 90, 7),
            TaskTemplate("Book Perimeter Pest Treatment", "service", "time_based", 90, 7, key="Pest Perimeter Treatment"),
        ],
    ),
    ObjectTemplate(
        id="home_split_ac",
        name="Split AC / Air-to-Air Heat Pump",
        category="home",
        traits=frozenset({"hot_summer", "hot_humid"}),
        # Air-to-air heat pumps heat most Nordic homes (SSB: >60 % in Norway);
        # reverse-cycle split systems are the Australian standard and New
        # Zealand's most common heating ("heat pump").
        countries=frozenset({"NO", "SE", "FI", "AU", "NZ"}),
        tasks=[
            TaskTemplate(
                "Clean Indoor Unit Filters",
                "cleaning",
                "time_based",
                30,
                7,
                "All year when the unit also heats — and keep the outdoor unit free of snow and ice in winter.",
            ),
            TaskTemplate(
                "Flush Condensate Drain",
                "cleaning",
                "time_based",
                90,
                14,
                "Hot and humid climates: monthly, with a cup of white vinegar, so algae cannot clog the line.",
            ),
            TaskTemplate("Clean Outdoor Unit Coil", "cleaning", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [4]}),
            TaskTemplate("Book Annual Service", "service", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [5]}, country_notes={"IT": "Italy: heat pumps and air conditioners over 12 kW need an efficiency check every 4 years and a system logbook (libretto di impianto).", "ES": "Spain: heat pumps and air conditioners up to 12 kW must be serviced by an authorised company every 4 years (RITE).", "AT": "Austria: Vienna and Burgenland require a check of heat pumps and air conditioners from 12 kW every 3 years.", "CH": "Switzerland: units with more than 3 kg of refrigerant need a leak check at every service and a logbook."}, key="Annual Service"),
        ],
    ),
    ObjectTemplate(
        id="home_evaporative_cooler",
        name="Evaporative Cooler",
        category="home",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"hot_dry"}),
        tasks=[
            TaskTemplate(
                "Start Up for Spring",
                "service",
                "time_based",
                365,
                21,
                "Clean the reservoir, test the pump and float valve, check the belt and open the winter damper.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
                key="Spring Startup",
            ),
            TaskTemplate(
                "Replace Cooler Pads",
                "replacement",
                "time_based",
                365,
                21,
                "Aspen pads every season; rigid media pads last 3–5 years.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
            ),
            TaskTemplate("Run Mid-Season Check", "inspection", "time_based", 30, 7, season_months=(5, 6, 7, 8, 9), key="Mid-Season Check"),
            TaskTemplate(
                "Shut Down and Drain for Fall",
                "service",
                "time_based",
                365,
                21,
                "Drain and dry the pan, disconnect the water line and close the damper — prevents scale and frost damage.",
                schedule={"kind": "day_of_month", "day": 1, "months": [10]},
                key="Fall Shutdown and Drain",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_dehumidifier",
        name="Dehumidifier",
        category="household",
        traits=frozenset({"hot_humid"}),
        tasks=[
            TaskTemplate("Empty and Clean Water Tank", "cleaning", "time_based", 14, 3),
            TaskTemplate("Clean Air Filter", "cleaning", "time_based", 30, 7),
            TaskTemplate("Check Drain Hose", "inspection", "time_based", 90, 7),
        ],
    ),
    ObjectTemplate(
        id="household_humidifier",
        name="Humidifier",
        category="household",
        tasks=[
            TaskTemplate("Clean Tank", "cleaning", "time_based", 7, 1, season_months=(11, 12, 1, 2, 3)),
            TaskTemplate("Replace Wick Filter", "replacement", "time_based", 60, 7, season_months=(11, 12, 1, 2, 3)),
            TaskTemplate("Descale", "cleaning", "time_based", 30, 7, season_months=(11, 12, 1, 2, 3), key="Descaling"),
        ],
    ),
    ObjectTemplate(
        id="vehicle_seasonal_tires",
        name="Seasonal Tires",
        category="vehicle",
        traits=frozenset({"snow"}),
        countries=frozenset({"AT", "BG", "CA-BC", "CA-QC", "CH", "CZ", "DE", "EE", "FI", "HR", "IS", "LT", "LV", "NO", "RO", "SE", "SK"}),
        tasks=[
            TaskTemplate(
                "Fit Winter Tires",
                "service",
                "time_based",
                365,
                21,
                "Fit them before the first snow or frost; several countries require winter tires by law — see the note for your country.",
                country_notes={"DE": "German rule of thumb: from October to Easter — winter tires are required on wintry roads.", "AT": "Austria: winter tires are required from 1 November to 15 April when the roads are wintry.", "CZ": "Czechia: winter tires are required from 1 November to 31 March when the roads are wintry.", "SE": "Sweden: winter tires are required from 1 December to 31 March when there are winter road conditions.", "FI": "Finland: winter tires are mandatory from December to February; studded tires may be used from November to March.", "NO": "Norway: there is no fixed winter-tire date — the tires must suit the road conditions.", "BG": "Bulgaria: winter tires are mandatory from 15 November to 1 March.", "CA": "Canada: Quebec requires winter tires from 1 December to 15 March; British Columbia requires winter tires (M+S or mountain snowflake, at least 3.5 mm tread) on signed routes from 1 October to 30 April."},
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
            ),
            TaskTemplate("Fit Summer Tires", "service", "time_based", 365, 21, schedule={"kind": "day_of_month", "day": 15, "months": [4]}),
            TaskTemplate("Check Tread Depth and Tire Age", "inspection", "time_based", 182, 14),
        ],
    ),
    ObjectTemplate(
        id="home_heating_oil_tank",
        name="Heating Oil Tank",
        category="home",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate("Check Tank and Collecting Tray", "inspection", "time_based", 90, 7),
            TaskTemplate("Check Leak Detector and Level Gauge", "inspection", "time_based", 365, 30),
            TaskTemplate(
                "Book Expert Inspection",
                "inspection",
                "time_based",
                1826,
                60,
                "Inspection duties depend on the country, the tank size and the location (water protection or flood areas) — see the note for your country.",
                country_notes={"DE": "Germany (AwSV): every 5 years for underground tanks and above-ground tanks over 10,000 l — in water protection and flood areas from 1,000 l. A typical cellar tank below that is exempt.", "AT": "Austria: the rules differ by state — e.g. Tyrol: tanks over 1,000 l need their overfill device and leak detector checked at least every 6 years (every 3 with a liquid leak detector).", "BE": "Belgium: in Flanders buried tanks under 5,000 kg are checked every 5 years, above-ground ones not at all; in Wallonia buried single-wall tanks of 3,000–25,000 l are checked every 10, 5 or 3 years depending on their age.", "CH": "Switzerland: tanks that need a permit (over 2,000 l in endangered areas, over 450 l in groundwater zones) must be checked at least every 10 years.", "DK": "Denmark: tanks have a legal lifetime — above-ground steel tanks under 6,000 l 30 years (40 if type-approved), plastic ones 25 (40), buried tanks 40–50 years; a tank of unknown age must be taken out of use.", "NO": "Norway: heating with fossil oil is banned since 2020; buried steel tanks over 3,200 l are checked from 15 years of age, then every 5 years.", "FI": "Finland: tanks in groundwater areas are first inspected at 10 years, then every 2–10 years depending on their condition.", "SE": "Sweden: tanks over 1 m³ — in water-protection areas from 150 l — fall under the Environmental Protection Agency's rules (NFS 2021:10).", "GB": "UK: tanks over 3,500 l (Scotland: 2,500 l) need a bund; OFTEC advises a yearly service of the boiler and the tank.", "FR": "France: there is no periodic re-test, but an overfill device is required and a disused tank must be decommissioned by a professional.", "CA": "Canada: Newfoundland and Labrador limit the life of single-wall steel tanks to 10–25 years, Prince Edward Island stops deliveries after the expiry year on the tank tag, and in Ontario the fuel distributor inspects the tank at least every 10 years."},
                country_intervals={"AT-7": 2191, "CA-ON": 3652},
                key="Expert Inspection",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_water_meters",
        name="Water & Heat Meters",
        category="home",
        tasks=[
            TaskTemplate("Record Meter Readings", "reading", "time_based", 365, 14),
            TaskTemplate(
                "Replace Meters When Calibration Expires",
                "replacement",
                "time_based",
                2191,
                90,
                "The calibration validity depends on the country and the meter type — check the date on the meter.",
                country_notes={
                    "DE": "Germany: calibration is valid for 6 years for cold-water meters and 5 years for hot-water and heat meters.",
                    "RU": "Russia: the verification interval is usually 6 years for cold-water and 4 years for hot-water meters.",
                    "PL": "Poland: water meters must be replaced or re-verified every 5 years.",
                    "CZ": "Czechia: mechanical water meters every 5 years, static ones every 8.",
                    "HU": "Hungary: water meters every 8 years.",
                },
                country_intervals={"CZ": 1826, "HU": 2922, "PL": 1826},
            ),
        ],
    ),
    ObjectTemplate(
        id="home_balcony",
        name="Balcony & Terrace",
        category="building",
        tasks=[
            TaskTemplate("Clear Balcony Drain", "cleaning", "time_based", 182, 14, schedule={"kind": "day_of_month", "day": 1, "months": [4, 11]}),
            TaskTemplate("Check Railings and Sealing", "inspection", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 1, "months": [4]}),
            TaskTemplate(
                "Clean Outdoor Light Covers",
                "cleaning",
                "time_based",
                180,
                14,
                "Switch off and let them cool. Take off the glass or plastic cover, tip out the dead insects and wash it in warm soapy water. Let it dry fully before refitting so no water gets into the fitting, and check the seal while it is off.",
                schedule={"kind": "day_of_month", "day": 1, "months": [4, 10]},
                added="2026-11-22",
            ),
        ],
    ),
    # --- v2.93 home profile waves 2–4 (maritime Europe, Nordics, Mediterranean,
    # Australia, South Asia, Latin America, Japan, seismic regions) ---
    ObjectTemplate(
        id="household_damp_mould",
        name="Damp & Mould Prevention",
        category="household",
        traits=frozenset({"damp", "hot_humid"}),
        tasks=[
            TaskTemplate(
                "Check for Mould and Condensation",
                "inspection",
                "time_based",
                30,
                7,
                "Look behind furniture, in window reveals and in the corners of outside walls.",
                season_months=(10, 11, 12, 1, 2, 3, 4),
            ),
            TaskTemplate("Clean Extractor Fans and Trickle Vents", "cleaning", "time_based", 180, 14),
            TaskTemplate(
                "Check Indoor Humidity",
                "reading",
                "time_based",
                30,
                7,
                "Aim for 40–60 % relative humidity; air rooms briefly and fully rather than tilting windows all day.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_roof_moss",
        name="Roof Moss & Algae",
        category="garden",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"damp"}),
        tasks=[
            TaskTemplate(
                "Remove Roof Moss",
                "service",
                "time_based",
                730,
                30,
                "Brush off or treat moss before it lifts the tiles — don't pressure-wash the roof.",
            ),
            TaskTemplate("Clean Paths and Patio", "cleaning", "time_based", 365, 30, schedule={"kind": "day_of_month", "day": 15, "months": [4]}),
        ],
    ),
    ObjectTemplate(
        id="home_sauna",
        name="Sauna",
        category="home",
        countries=frozenset({"FI"}),
        tasks=[
            TaskTemplate("Wash Benches and Floor", "cleaning", "time_based", 30, 7),
            TaskTemplate(
                "Restack Sauna Stones",
                "service",
                "time_based",
                365,
                30,
                "Once a year: restack the stones and replace any that crumble or discolour (heater manufacturers' advice).",
            ),
            TaskTemplate("Check Heater, Guard and Thermostat", "inspection", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="home_roof_snow",
        name="Snow & Ice on the Roof",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"severe_winter"}),
        tasks=[
            TaskTemplate("Check Roof Snow Load and Ice Dams", "inspection", "time_based", 14, 3, season_months=(12, 1, 2, 3)),
            TaskTemplate(
                "Test Roof and Gutter Heating Cables",
                "inspection",
                "time_based",
                365,
                21,
                schedule={"kind": "day_of_month", "day": 1, "months": [11]},
            ),
        ],
    ),
    ObjectTemplate(
        id="home_flat_roof",
        name="Flat Roof & Roof Terrace",
        category="building",
        traits=frozenset({"mediterranean", "hot_dry"}),
        tasks=[
            TaskTemplate("Clear Roof Drains", "cleaning", "time_based", 182, 14, schedule={"kind": "day_of_month", "day": 1, "months": [4, 10]}),
            TaskTemplate(
                "Check Waterproofing Before the Rainy Season",
                "inspection",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 15, "months": [9]},
            ),
            TaskTemplate(
                "Recoat Waterproofing",
                "service",
                "time_based",
                1642,
                60,
                "Elastic roof coatings usually need a fresh coat every 4–5 years.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_mosquito",
        name="Mosquito Prevention",
        category="garden",
        traits=frozenset({"hot_humid", "mediterranean"}),
        tasks=[
            TaskTemplate(
                "Empty Standing Water",
                "inspection",
                "time_based",
                7,
                1,
                "Plant saucers, buckets, gutters and rain barrels — a week is enough for larvae to hatch.",
                season_months=(5, 6, 7, 8, 9, 10),
            ),
            TaskTemplate(
                "Check Window and Door Screens",
                "inspection",
                "time_based",
                365,
                30,
                schedule={"kind": "day_of_month", "day": 1, "months": [4]},
            ),
        ],
    ),
    ObjectTemplate(
        id="home_wildfire_prep",
        name="Wildfire Preparation",
        category="building",
        dwellings=HOUSE_ONLY,
        traits=frozenset({"wildfire"}),
        tasks=[
            TaskTemplate(
                "Clear Defensible Space",
                "service",
                "time_based",
                365,
                30,
                "Cut back dry vegetation; keep the first 1.5 m (5 ft) around the house free of anything that burns (CAL FIRE Zone 0).",
                schedule={"kind": "day_of_month", "day": 1, "months": [5]},
                country_notes={"US": "California (PRC 4291): keep 100 ft (30 m) of defensible space around the house all year in the state responsibility area; selling a home in a high or very high fire hazard zone needs proof of it.", "CA": "Canada (FireSmart): keep the first 1.5 m around the house free of anything that burns, plant fire-resistant within 10 m and thin the trees out to 30 m."},
            ),
            TaskTemplate(
                "Clear Leaves from Roof and Gutters",
                "cleaning",
                "time_based",
                182,
                14,
                schedule={"kind": "day_of_month", "day": 1, "months": [5, 9]},
            ),
            TaskTemplate(
                "Check Ember-Proof Vent Screens",
                "inspection",
                "time_based",
                365,
                30,
                "Vents covered with 3 mm (⅛ in) metal mesh keep embers out.",
            ),
        ],
    ),
    ObjectTemplate(
        id="garden_rainwater_tank",
        name="Rainwater Tank",
        category="garden",
        dwellings=HOUSE_ONLY,
        requires=frozenset({"garden"}),
        only_countries=frozenset({"AU", "NZ", "BE"}),
        tasks=[
            TaskTemplate("Clean Leaf Screens and First-Flush Diverter", "cleaning", "time_based", 90, 7),
            TaskTemplate(
                "Check Tank for Sediment",
                "inspection",
                "time_based",
                730,
                60,
                "Australian health guidance: check for sediment every 2–3 years and clean the tank once the bottom is covered.",
            ),
            TaskTemplate("Check Pump and Filter", "inspection", "time_based", 180, 14),
        ],
    ),
    ObjectTemplate(
        id="home_water_storage_tank",
        name="Water Storage Tank",
        category="home",
        countries=frozenset({"BR", "MX", "IN", "PK", "NG", "EG", "JO", "LB", "SA", "AE"}),
        tasks=[
            TaskTemplate(
                "Clean and Disinfect Tank",
                "cleaning",
                "time_based",
                182,
                14,
                "Brazil: at least every 6 months (Ministry of Health guidance).",
            ),
            TaskTemplate("Check Lid, Overflow and Float Valve", "inspection", "time_based", 90, 7),
        ],
    ),
    ObjectTemplate(
        id="tech_inverter_battery",
        name="Inverter Battery Backup",
        category="tech",
        countries=frozenset({"IN", "ZA", "PK", "BD", "NG"}),
        tasks=[
            TaskTemplate(
                "Top Up Distilled Water",
                "service",
                "time_based",
                90,
                14,
                "Every 2–4 months — distilled water only, never tap water.",
            ),
            TaskTemplate("Clean Battery Terminals", "cleaning", "time_based", 90, 14),
            TaskTemplate("Test Backup Runtime", "inspection", "time_based", 30, 7),
        ],
    ),
    ObjectTemplate(
        id="home_holiday_home",
        name="Holiday Home / Cabin",
        category="building",
        countries=frozenset({"RU", "UA", "BY", "FI", "NO", "SE"}),
        tasks=[
            TaskTemplate(
                "Close for Winter",
                "service",
                "time_based",
                365,
                21,
                "Drain pipes, pump and water heater before the frosts — best while the daily mean is still +5 to +10 °C.",
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
            ),
            TaskTemplate(
                "Open for the Season",
                "service",
                "time_based",
                365,
                14,
                "Flush the water system and check for frost and pest damage.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
            ),
            TaskTemplate("Check for Storm and Snow Damage", "inspection", "time_based", 30, 7, season_months=(11, 12, 1, 2, 3)),
        ],
    ),
    ObjectTemplate(
        id="household_tatami",
        name="Tatami & Futon Care",
        category="household",
        countries=frozenset({"JP"}),
        tasks=[
            TaskTemplate(
                "Air Tatami and Futons",
                "service",
                "time_based",
                182,
                14,
                "Twice a year on a dry, sunny day.",
                schedule={"kind": "day_of_month", "day": 1, "months": [5, 10]},
            ),
            TaskTemplate("Vacuum Tatami Along the Grain", "cleaning", "time_based", 7, 1),
            TaskTemplate(
                "Check for Mould in the Rainy Season",
                "inspection",
                "time_based",
                14,
                3,
                "During tsuyu keep the humidity below 60 % — a dehumidifier helps in tatami rooms.",
                season_months=(6, 7),
                key="Mould Check in the Rainy Season",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_earthquake",
        name="Earthquake Preparedness",
        category="building",
        traits=frozenset({"earthquake"}),
        tasks=[
            TaskTemplate("Check Water Heater Straps and Furniture Anchors", "inspection", "time_based", 365, 30, country_notes={"US": "US: California requires every water heater to be strapped (Health and Safety Code 19211) and the seller to certify it; Washington requires straps on new or replaced water heaters."}),
            TaskTemplate(
                "Check Gas Shut-Off Tool and Location",
                "inspection",
                "time_based",
                365,
                30,
                "Know where the valve is and keep the wrench next to it; once shut off, let the gas utility turn it back on.",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_private_well",
        name="Private Well",
        category="home",
        dwellings=HOUSE_ONLY,
        tasks=[
            TaskTemplate(
                "Test Well Water",
                "reading",
                "time_based",
                365,
                30,
                "US EPA: test for bacteria and nitrates every year, a full chemical panel every 3–5 years.",
                country_notes={"CA": "Canada (Health Canada): test for bacteria at least twice a year — in spring and autumn — and after a flood.", "IE": "Ireland (EPA): test for bacteria every year and a chemical panel every 3 years.", "SE": "Sweden (Livsmedelsverket): test every 3 years — every year if children under 5 drink the water.", "DE": "Germany: tell the health office when you build, use, change or shut down a well; there is no routine test duty, a yearly test is advised.", "FR": "France: declare the well to the town hall and have the water analysed if you drink it."},
                country_intervals={"CA": 182, "SE": 1095, "CA-ON": 122, "CA-NS": 365, "CA-SK": 365},
            ),
            TaskTemplate("Check Pump and Pressure Tank", "inspection", "time_based", 365, 30),
            TaskTemplate("Inspect Wellhead and Cap", "inspection", "time_based", 365, 30),
        ],
    ),
    # --- 2026-09 gap audit: electrical safety, domestic water, air purifier,
    # UPS, caravan, balcony solar, gas cooker (sources in the notes) ---
    ObjectTemplate(
        id="home_electrical",
        name="Electrical Safety",
        category="building",
        starter=ANY_DWELLING,
        tasks=[
            TaskTemplate(
                "Test RCD / GFCI",
                "inspection",
                "time_based",
                182,
                14,
                "Press the test button — the device must trip at once. Manufacturers call for this every 6 months.",
                country_notes={
                    "CA": "US and Canada: test GFCIs and AFCIs every month, as their labels say.",
                    "US": "US and Canada: test GFCIs and AFCIs every month, as their labels say.",
                    "AU": "Australia: Queensland, Victoria and Western Australia recommend testing safety switches every 3 months, NSW at least every 6 months.",
                },
                country_intervals={"CA": 30, "US": 30, "AU": 91},
            ),
            TaskTemplate(
                "Check Surge Protectors",
                "inspection",
                "time_based",
                182,
                14,
                "Check the indicator on every surge protector: the surge protection modules (SPD) in the distribution board and power strips with surge protection. What the colours mean differs by product, so check the label or manual. On most modules green means OK and red means the module must be replaced; on power strips the protection light usually goes out once it no longer protects. Replace a power strip that no longer protects, smells burnt, is discoloured or damaged; have an electrician replace a module in the board. Check again after a thunderstorm.",
                added="2026-11-22",
            ),
            TaskTemplate(
                "Check Sockets, Plugs and Extension Leads",
                "inspection",
                "time_based",
                365,
                30,
                "Look for scorch marks, loose or warm sockets, damaged cables and power strips plugged into each other.",
            ),
            TaskTemplate(
                "Book Electrical Installation Inspection",
                "inspection",
                "time_based",
                3650,
                90,
                "Recommended about every 10 years for an owner-occupied home — sooner for an old installation or after water damage.",
                country_notes={
                    "DE": "Germany: the electrical trade recommends an E-Check of the fixed installation every 4 years (voluntary for private homes).",
                    "GB": "UK: Electrical Safety First recommends an EICR at least every 10 years for an owner-occupied home; landlords in all four nations need one every 5 years.",
                    "PL": "Poland: the electrical and lightning-protection installation must be checked every 5 years, single-family homes included (Building Law, Art. 62).",
                    "BE": "Belgium: the electrical installation is inspected when the home is sold (the buyer then has 18 months to fix defects) and every 25 years.",
                    "LV": "Latvia: the electrical installation must be checked every 10 years.",
                },
                country_intervals={"DE": 1461, "PL": 1826},
                key="Electrical Installation Inspection",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_water_installation",
        name="Domestic Water Installation",
        category="home",
        dwellings=HOUSE_ONLY,
        # A filter after the water meter is standard in DACH houses (DIN 1988-200).
        countries=frozenset({"DE", "AT", "CH"}),
        tasks=[
            TaskTemplate(
                "Backwash House Water Filter",
                "cleaning",
                "time_based",
                60,
                7,
                "DIN EN 806-5: at least every 6 months — manufacturers recommend about every 2 months. A filter without backwash: replace the cartridge every 6 months.",
            ),
            TaskTemplate(
                "Service Pressure Reducer",
                "service",
                "time_based",
                365,
                30,
                "DIN EN 806-5: inspect and service it once a year — check the outlet pressure on the gauge and clean the strainer.",
                key="Pressure Reducer Maintenance",
            ),
            TaskTemplate(
                "Operate Shut-Off Valves",
                "service",
                "time_based",
                182,
                14,
                "Close and reopen the main valve and the floor valves once or twice a year so they cannot seize.",
            ),
            TaskTemplate(
                "Test Leak Protection",
                "inspection",
                "time_based",
                182,
                14,
                "Wet each water sensor and check that the shut-off valve closes and the alert arrives.",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_air_purifier",
        name="Air Purifier",
        category="household",
        traits=frozenset({"wildfire"}),
        countries=frozenset({"CN", "KR"}),
        tasks=[
            TaskTemplate("Clean Pre-Filter", "cleaning", "time_based", 30, 7, "Vacuum or rinse it every 2–4 weeks."),
            TaskTemplate(
                "Replace Main Filter",
                "replacement",
                "time_based",
                180,
                14,
                "HEPA and carbon filters last 6–12 months — less with smoke, heavy pollution or pets. Many purifiers report the filter life to Home Assistant.",
            ),
            TaskTemplate("Wipe Housing and Air-Quality Sensor", "cleaning", "time_based", 90, 14),
        ],
    ),
    ObjectTemplate(
        id="tech_ups",
        name="Uninterruptible Power Supply (UPS)",
        category="tech",
        requires=frozenset({"ups"}),
        tasks=[
            TaskTemplate(
                "Run Self-Test and Check Runtime",
                "inspection",
                "time_based",
                90,
                14,
                "Compare the estimated runtime with the connected load — a shrinking runtime announces a tired battery.",
            ),
            TaskTemplate(
                "Replace UPS Battery",
                "replacement",
                "time_based",
                1461,
                60,
                "Lead-acid UPS batteries last 3–5 years — less in a warm room.",
            ),
            TaskTemplate("Clean Vents", "cleaning", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="vehicle_caravan",
        name="Caravan & Motorhome",
        category="vehicle",
        tasks=[
            TaskTemplate(
                "Test LPG System",
                "inspection",
                "time_based",
                730,
                60,
                "Have hoses, regulator and appliances checked by an expert; replace hoses and the regulator by the date printed on them.",
                country_notes={"DE": "Germany: the gas test (DVGW G 607) is mandatory every 2 years since 19 June 2025 — separately from the HU."},
                key="LPG System Test",
            ),
            TaskTemplate(
                "Book Damp and Habitation Check",
                "inspection",
                "time_based",
                365,
                30,
                "Moisture readings along roof seams, windows and floor — most manufacturers require a yearly check to keep the water-ingress warranty.",
                key="Damp and Habitation Check",
            ),
            TaskTemplate("Check Roof Seals and Windows", "inspection", "time_based", 182, 14),
            TaskTemplate(
                "Winterize Water System",
                "service",
                "time_based",
                365,
                21,
                "Drain the tanks, the boiler and all pipes and leave the taps open — frost cracks pumps and fittings.",
                schedule={"kind": "day_of_month", "day": 15, "months": [10]},
                winter_only=True,
            ),
            TaskTemplate(
                "Sanitize Fresh Water System",
                "cleaning",
                "time_based",
                365,
                21,
                "Before the season: disinfect the tank and pipes, then flush them with fresh water.",
                schedule={"kind": "day_of_month", "day": 15, "months": [4]},
            ),
            TaskTemplate(
                "Check Tire Age",
                "inspection",
                "time_based",
                365,
                30,
                "Caravan tires age before they wear out — replace them after about 6 years whatever the tread.",
                country_notes={"DE": "Germany: the 100 km/h approval for trailers requires tires younger than 6 years."},
            ),
            TaskTemplate(
                "Book Roadworthiness Test",
                "inspection",
                "time_based",
                730,
                60,
                _TEST_NOTE,
                country_notes=_CARAVAN_TEST_NOTES,
                country_intervals={"AT": 365, "BG": 365, "EE": 365, "LU": 365, "RO": 1095, "SK": 1461},
                key="Roadworthiness Test",
            ),
        ],
    ),
    ObjectTemplate(
        id="home_balcony_solar",
        name="Balcony Solar",
        category="home",
        tasks=[
            TaskTemplate("Check Yield and Inverter Errors", "inspection", "time_based", 30, 7),
            TaskTemplate(
                "Check Mounting, Cable and Plug",
                "inspection",
                "time_based",
                182,
                14,
                "And after every storm — a loose panel on a balcony railing endangers the people below.",
                schedule={"kind": "day_of_month", "day": 1, "months": [3, 10]},
            ),
            TaskTemplate("Clean Panels", "cleaning", "time_based", 365, 30),
        ],
    ),
    ObjectTemplate(
        id="household_gas_cooker",
        name="Gas Cooker & LPG Cylinder",
        category="household",
        countries=frozenset({"BR", "ES", "IN", "MX", "PL", "PT", "RO"}),
        tasks=[
            TaskTemplate(
                "Check Gas Hose for Leaks",
                "inspection",
                "time_based",
                30,
                7,
                "Brush soapy water over the hose and its connections with the valve open — bubbles mean a leak. Never test with a flame.",
            ),
            TaskTemplate(
                "Replace Gas Hose",
                "replacement",
                "time_based",
                1826,
                60,
                "By the date printed on the hose — at once if it is cracked or brittle.",
                country_notes={
                    "BR": "Brazil: hose and regulator are valid for 5 years (INMETRO) — the date follows \"VAL.\" on the part.",
                    "CN": "China: plain rubber hoses last only about 18 months — metal hoses are recommended.",
                    "FR": "France: plain rubber tubes last 5 years, reinforced hoses with screw ends 10 years; stainless-steel hoses have no expiry date.",
                    "IN": "India: the Suraksha hose lasts 5 years; replace a plain rubber tube with one.",
                },
                country_intervals={"CN": 548},
            ),
            TaskTemplate(
                "Replace Gas Regulator",
                "replacement",
                "time_based",
                3652,
                60,
                "By the date printed on the regulator.",
                country_notes={"BR": "Brazil: hose and regulator are valid for 5 years (INMETRO) — the date follows \"VAL.\" on the part."},
                country_intervals={"BR": 1826},
            ),
            TaskTemplate(
                "Book Gas Installation Inspection",
                "inspection",
                "time_based",
                1826,
                60,
                "Have a qualified fitter check the whole installation.",
                country_notes={
                    "ES": "Spain: piped-gas installations are inspected by the distributor every 5 years; bottled-gas installations need a revisión by an authorised installer every 5 years.",
                    "IN": "India: your LPG distributor's mandatory inspection is due every 5 years.",
                    "PT": "Portugal: gas installations are inspected every 5 years (older installations for the first time by August 2028); if the inspection is missed, the supply is cut.",
                    "RO": "Romania: every household gas installation needs a verification every 2 years and a revision every 10 years.",
                    "PL": "Poland: the gas installation must be checked every year, single-family homes included (Building Law, Art. 62).",
                    "AT": "Austria: gas installation checks are set by state law — e.g. Tyrol every 2 years, Vorarlberg every 6; Upper Austria every 15 years for natural gas and every 6 for LPG.",
                },
                country_intervals={"RO": 730, "PL": 365, "AT-2": 1826, "AT-4": 2191, "AT-5": 1826, "AT-7": 730, "AT-8": 2191},
                key="Gas Installation Inspection",
            ),
        ],
    ),
    ObjectTemplate(
        id="household_shoes_clothing",
        name="Shoes & Outdoor Clothing",
        category="household",
        tasks=[
            TaskTemplate(
                "Clean Shoes",
                "cleaning",
                "time_based",
                60,
                7,
                "Brush off dry dirt, wipe the uppers and soles with a damp cloth and let the shoes dry at room temperature, not on a heater. In winter wipe off road salt soon: it leaves white marks and dries out leather.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Inspect Shoes for Wear",
                "inspection",
                "time_based",
                90,
                14,
                "Look at the soles and heels, the seams, the laces and the insoles. A cobbler can replace worn heels and soles as long as the rest of the shoe is sound; replace tired insoles and frayed laces yourself.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Waterproof Shoes",
                "service",
                "time_based",
                120,
                14,
                "Spray clean, dry shoes with a waterproofing spray that suits the material (leather, suede, fabric), outdoors or by an open window, and let them dry for a day. Do it sooner when water soaks in instead of beading.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Condition Leather Shoes",
                "service",
                "time_based",
                120,
                14,
                "Smooth leather: clean it, rub in a little shoe cream or leather conditioner, let it soak in and buff. Suede and nubuck get no cream: brush them and use a care spray made for them.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Inspect Clothing for Damage",
                "inspection",
                "time_based",
                180,
                21,
                "Check seams, zips, buttons and cuffs, above all on the jackets and trousers you rely on outdoors. A small tear or a loose button is quick to mend now, and a sticking zip often runs again with a little candle wax.",
                added="2026-12-05",
            ),
            TaskTemplate(
                "Re-Waterproof Outdoor Clothing",
                "service",
                "time_based",
                180,
                21,
                "Sprinkle water on jackets and trousers: if it soaks in instead of beading, wash them with a cleaner for technical fabrics and treat them with a wash-in or spray-on waterproofer. Gentle warmth afterwards (tumble dryer on low, if the care label allows) revives the coating.",
                added="2026-12-05",
            ),
        ],
    ),
]


def get_templates_by_category(category: str) -> list[ObjectTemplate]:
    """Return all templates for a given category."""
    return [t for t in TEMPLATES if t.category == category]


def get_template_by_id(template_id: str) -> ObjectTemplate | None:
    """Return a template by its ID."""
    for t in TEMPLATES:
        if t.id == template_id:
            return t
    return None


# A ``country_intervals`` value: the duty does not exist there.
NOT_DUE = 0


def _for_place(values: dict[str, Any] | None, country: str | None, region: str | None) -> Any:
    """The region's entry, else the country's, else None."""
    if not values:
        return None
    if region and region in values:
        return values[region]
    return values.get(country or "")


def template_tasks(
    template: ObjectTemplate, *, has_winter: bool = True, country: str | None = None, region: str | None = None
) -> list[TaskTemplate]:
    """The tasks ``template`` creates in this home — winter-only ones are left
    out where there is no cold season, a legal check where no such duty
    exists (``NOT_DUE``: no car inspection in Florida), a duty of one country
    everywhere else and where the country is unknown (``only_in``)."""
    return [
        tt
        for tt in template.tasks
        if (has_winter or not tt.winter_only)
        and task_interval(tt, country, region) != NOT_DUE
        and (not tt.only_in or country in tt.only_in or region in tt.only_in)
    ]


def task_interval(tt: TaskTemplate, country: str | None, region: str | None = None) -> int | None:
    """The cycle in days for the home's region or country (the MOT is yearly
    in the UK, New York inspects every year)."""
    value = _for_place(tt.country_intervals, country, region)
    return tt.interval_days if value is None else int(value)


def task_country_note(tt: TaskTemplate, country: str | None, region: str | None = None) -> str | None:
    """The English legal note for the home's region or country."""
    note = _for_place(tt.country_notes, country, region)
    return str(note) if note else None


def build_template_task(
    tt: TaskTemplate,
    lang: str,
    *,
    hemisphere: str = "north",
    has_winter: bool = True,
    country: str | None = None,
    region: str | None = None,
) -> dict[str, Any]:
    """The task a template task creates (without ids) — shared by the config
    flow and the panel gallery.

    Name and notes are localized; a note for the home's ``region`` or
    ``country`` is appended and its interval used (legal duties differ per
    country, some per state or province). The
    recurrence is a nested ``schedule`` when the template carries a fixed
    calendar or a seasonal window (months mirrored south of the equator; the
    window is dropped where there is no cold season, so a Miami lawn is
    mowed all year), else the flat interval.
    """
    task: dict[str, Any] = {
        "name": localize_template_text(tt.name, lang) or tt.name,
        "type": tt.type,
        "enabled": True,
        "warning_days": tt.warning_days,
    }
    notes = [localize_template_text(n, lang) or n for n in (tt.notes, task_country_note(tt, country, region)) if n]
    if notes:
        task["notes"] = "\n\n".join(notes)
    interval = task_interval(tt, country, region)
    if tt.schedule is not None:
        schedule = dict(tt.schedule)
        if schedule.get("months"):
            schedule["months"] = list(flip_months(schedule["months"], hemisphere))
        task["schedule"] = schedule
    elif tt.season_months and has_winter and interval:
        task["schedule"] = {
            "kind": "interval",
            "every": interval,
            "season_months": list(flip_months(tt.season_months, hemisphere)),
        }
    else:
        task["schedule_type"] = tt.schedule_type
        if interval is not None:
            task["interval_days"] = interval
    return task


async def async_home_template_tasks(hass: HomeAssistant, template: ObjectTemplate) -> list[TaskTemplate]:
    """The tasks ``template`` creates in THIS home — winter-only ones need a
    cold season, legal checks a duty in its region (the list the config flow
    shows before creating, 2.94)."""
    climate = await async_climate(hass)
    country, region = await async_home_place(hass)
    return template_tasks(template, has_winter=climate.has_winter if climate else True, country=country, region=region)


async def async_build_template_tasks(
    hass: HomeAssistant, template: ObjectTemplate, lang: str, object_id: str
) -> dict[str, dict[str, Any]]:
    """Every task ``template`` creates in THIS home, keyed by a fresh task id.

    The one builder behind the config flow's template step and the panel's
    ``object/from_template`` (DRY audit 2026-09-26 B: both resolved the
    climate and the country themselves). Seasons follow the home's
    hemisphere and climate (helpers/climate.py; no climate data = northern
    hemisphere with winter), legal intervals and notes its country.
    """
    climate = await async_climate(hass)
    hemisphere = climate.hemisphere if climate else "north"
    has_winter = climate.has_winter if climate else True
    country, region = await async_home_place(hass)
    tasks: dict[str, dict[str, Any]] = {}
    for tt in template_tasks(template, has_winter=has_winter, country=country, region=region):
        task_id = uuid4().hex
        built = build_template_task(tt, lang, hemisphere=hemisphere, has_winter=has_winter, country=country, region=region)
        tasks[task_id] = {
            "id": task_id,
            "object_id": object_id,
            **built,
            # 2.95: the fingerprint — which template task this is, whatever
            # the user renames it to (helpers/task_origin.py); 2.118: in which
            # language, and what the template gave it, so a later template
            # change is told from the user's own (helpers/template_updates.py).
            ORIGIN_KEY: template_origin(template.id, tt.key, lang=lang, applied=applied_fingerprints(built)),
        }
    return tasks


class HomeLike(Protocol):
    """What the recommendation needs from ``helpers.home_profile.HomeProfile``
    (read-only — the profile is a frozen dataclass)."""

    @property
    def dwelling(self) -> str: ...

    @property
    def country(self) -> str | None: ...

    @property
    def region(self) -> str | None: ...

    @property
    def traits(self) -> frozenset[str]: ...

    @property
    def features(self) -> frozenset[str]: ...


def recommend_template(template: ObjectTemplate, profile: HomeLike | None, *, set_up: bool = False) -> dict[str, Any]:
    """Whether the gallery recommends ``template`` for this home, and why.

    ``reasons`` are codes the panel translates: ``starter`` (part of the basic
    set for the home's dwelling type), a climate/region trait (``freeze``,
    ``termites``, ``radon`` …), ``country``, or ``feature_<x>`` (equipment
    seen in the home: a garage, a basement, a garden). Equipment templates
    wait for their feature — a garage door is suggested where a garage was
    found, not to every house in a country. A template the dwelling does not
    usually have (a pool in an apartment) is never recommended and is flagged
    ``dwelling_mismatch`` — it stays available, just further down.

    ``set_up`` (2.94): the home already has an object for it
    (helpers.template_usage) — echoed, and never recommended again; the
    reasons stay, so the card can still say why it fits.
    """
    result = _recommendation(template, profile)
    if set_up:
        result = {**result, "recommended": False}
    return {**result, "set_up": set_up}


def _recommendation(template: ObjectTemplate, profile: HomeLike | None) -> dict[str, Any]:
    none = {"recommended": False, "reasons": [], "dwelling_mismatch": False}
    if profile is None:
        return none
    known = profile.dwelling in (HOUSE, APARTMENT)
    if known and profile.dwelling not in template.dwellings:
        return {**none, "dwelling_mismatch": True}
    places = {p for p in (profile.country, profile.region) if p}
    if template.only_countries and not places & template.only_countries:
        return none
    if not template.requires <= profile.features:
        return none
    reasons: list[str] = []
    if known and profile.dwelling in template.starter:
        reasons.append("starter")
    reasons.extend(f"feature_{f}" for f in sorted(template.requires))
    reasons.extend(sorted(template.traits & profile.traits))
    if places & template.countries:
        reasons.append("country")
    return {"recommended": bool(reasons), "reasons": reasons, "dwelling_mismatch": False}


# Re-export: template/task names + notes are localized through one flat table
# (templates_i18n) keyed by the English source string.

# Re-export (the `as` alias marks it as intentional for linters): template/task
# names + notes are localized through one flat table keyed by the English
# source string.
from .templates_i18n import localize_template_text as localize_template_text

KNOWN_TEMPLATE_IDS: frozenset[str] = frozenset(t.id for t in TEMPLATES)


def get_disabled_template_ids(hass: HomeAssistant) -> set[str]:
    """Ids the admin hid from the template pickers (v2.21).

    Read from the global entry's options; unknown ids are ignored so a stale
    list (e.g. after a template rename) can't hide anything by accident.
    """
    raw = get_global_options(hass).get(CONF_DISABLED_TEMPLATE_IDS) or []
    return {t for t in raw if isinstance(t, str) and t in KNOWN_TEMPLATE_IDS}
