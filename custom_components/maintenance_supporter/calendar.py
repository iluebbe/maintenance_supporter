"""Calendar platform for the Maintenance Supporter integration."""

from __future__ import annotations

import dataclasses
import logging
from datetime import date, datetime, time, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import (
    CONF_OBJECT,
    DOMAIN,
    GLOBAL_UNIQUE_ID,
    URGENT_STATUSES,
    MaintenanceStatus,
    ScheduleType,
)
from .entity.id_change import entity_id_changed
from .helpers.aggregate import merged_tasks, task_results_of
from .helpers.calendar_source import next_event_titles
from .helpers.dates import interval_span_days, parse_hhmm, parse_iso_date
from .helpers.global_options import is_schedule_time_enabled
from .helpers.i18n import format_text, normalize_language
from .helpers.pause import is_task_inert
from .helpers.phases import task_label
from .helpers.places import object_place, zone_name
from .helpers.status import needs_both_legs
from .models.maintenance_task import MaintenanceTask

if TYPE_CHECKING:
    from .models.runtime_data import MaintenanceSupporterConfigEntry
    from .models.task_result import TaskResult

_LOGGER = logging.getLogger(__name__)

PARALLEL_UPDATES = 0

# Status to emoji/prefix mapping
STATUS_PREFIX: dict[str, str] = {
    MaintenanceStatus.OK: "🟢",
    MaintenanceStatus.DUE_SOON: "🟡",
    MaintenanceStatus.OVERDUE: "🔴",
    MaintenanceStatus.TRIGGERED: "🔔",
}

# Calendar event translations (not covered by HA translation system)
_CAL_STRINGS: dict[str, dict[str, str]] = {
    "de": {
        "type": "Typ",
        "interval": "Intervall",
        "interval_days": "{days} Tage",
        "cal_last": "Letzter",
        "cal_day": "Tag",
        "last_performed": "Zuletzt durchgeführt",
        "due": "Fällig",
        "never": "Nie",
        "manually_triggered": "Manuell ausgelöste Wartungsaufgabe",
        "sensor_triggered": "Sensor-Trigger ausgelöst für {name}",
        "cleaning": "Reinigung",
        "inspection": "Inspektion",
        "replacement": "Austausch",
        "calibration": "Kalibrierung",
        "service": "Service",
        "reading": "Ablesung",
        "custom": "Benutzerdefiniert",
    },
    "nl": {
        "type": "Type",
        "interval": "Interval",
        "interval_days": "{days} dagen",
        "cal_last": "Laatste",
        "cal_day": "Dag",
        "last_performed": "Laatst uitgevoerd",
        "due": "Vervalt",
        "never": "Nooit",
        "manually_triggered": "Handmatig geactiveerde onderhoudstaak",
        "sensor_triggered": "Sensortrigger geactiveerd voor {name}",
        "cleaning": "Reiniging",
        "inspection": "Inspectie",
        "replacement": "Vervanging",
        "calibration": "Kalibratie",
        "service": "Service",
        "reading": "Aflezing",
        "custom": "Aangepast",
    },
    "fr": {
        "type": "Type",
        "interval": "Intervalle",
        "interval_days": "{days} jours",
        "cal_last": "Dernier",
        "cal_day": "Jour",
        "last_performed": "Dernière exécution",
        "due": "Échéance",
        "never": "Jamais",
        "manually_triggered": "Tâche de maintenance déclenchée manuellement",
        "sensor_triggered": "Déclencheur capteur activé pour {name}",
        "cleaning": "Nettoyage",
        "inspection": "Inspection",
        "replacement": "Remplacement",
        "calibration": "Étalonnage",
        "service": "Service",
        "reading": "Relevé",
        "custom": "Personnalisé",
    },
    "it": {
        "type": "Tipo",
        "interval": "Intervallo",
        "interval_days": "{days} giorni",
        "cal_last": "Ultimo",
        "cal_day": "Giorno",
        "last_performed": "Ultima esecuzione",
        "due": "Scadenza",
        "never": "Mai",
        "manually_triggered": "Attività di manutenzione attivata manualmente",
        "sensor_triggered": "Trigger sensore attivato per {name}",
        "cleaning": "Pulizia",
        "inspection": "Ispezione",
        "replacement": "Sostituzione",
        "calibration": "Calibrazione",
        "service": "Servizio",
        "reading": "Lettura",
        "custom": "Personalizzato",
    },
    "es": {
        "type": "Tipo",
        "interval": "Intervalo",
        "interval_days": "{days} días",
        "cal_last": "Último",
        "cal_day": "Día",
        "last_performed": "Última ejecución",
        "due": "Vence",
        "never": "Nunca",
        "manually_triggered": "Tarea de mantenimiento activada manualmente",
        "sensor_triggered": "Disparador de sensor activado para {name}",
        "cleaning": "Limpieza",
        "inspection": "Inspección",
        "replacement": "Reemplazo",
        "calibration": "Calibración",
        "service": "Servicio",
        "reading": "Lectura",
        "custom": "Personalizado",
    },
    "en": {
        "type": "Type",
        "interval": "Interval",
        "interval_days": "{days} days",
        "cal_last": "Last",
        "cal_day": "Day",
        "last_performed": "Last performed",
        "due": "Due",
        "never": "Never",
        "manually_triggered": "Manually triggered maintenance task",
        "sensor_triggered": "Sensor trigger activated for {name}",
        "cleaning": "Cleaning",
        "inspection": "Inspection",
        "replacement": "Replacement",
        "calibration": "Calibration",
        "service": "Service",
        "reading": "Reading",
        "custom": "Custom",
    },
    "ru": {
        "type": "Тип",
        "interval": "Интервал",
        "interval_days": "{days} дней",
        "cal_last": "Последний",
        "cal_day": "День",
        "last_performed": "Последнее выполнение",
        "due": "Срок",
        "never": "Никогда",
        "manually_triggered": "Задача обслуживания запущена вручную",
        "sensor_triggered": "Триггер датчика активирован для {name}",
        "cleaning": "Очистка",
        "inspection": "Осмотр",
        "replacement": "Замена",
        "calibration": "Калибровка",
        "service": "Обслуживание",
        "reading": "Показания",
        "custom": "Пользовательский",
    },
    "uk": {
        "type": "Тип",
        "interval": "Інтервал",
        "interval_days": "{days} днів",
        "cal_last": "Останній",
        "cal_day": "День",
        "last_performed": "Останнє виконання",
        "due": "Термін",
        "never": "Ніколи",
        "manually_triggered": "Завдання обслуговування запущено вручну",
        "sensor_triggered": "Спрацював сенсорний тригер для {name}",
        "cleaning": "Очищення",
        "inspection": "Огляд",
        "replacement": "Заміна",
        "calibration": "Калібрування",
        "service": "Сервіс",
        "reading": "Показання",
        "custom": "Власний",
    },
    "pt": {
        "type": "Tipo",
        "interval": "Intervalo",
        "interval_days": "{days} dias",
        "cal_last": "Último",
        "cal_day": "Dia",
        "last_performed": "Última execução",
        "due": "Vence",
        "never": "Nunca",
        "manually_triggered": "Tarefa de manutenção acionada manualmente",
        "sensor_triggered": "Gatilho do sensor ativado para {name}",
        "cleaning": "Limpeza",
        "inspection": "Inspeção",
        "replacement": "Substituição",
        "calibration": "Calibração",
        "service": "Serviço",
        "reading": "Leitura",
        "custom": "Personalizado",
    },
    "zh": {
        "type": "类型",
        "interval": "间隔",
        "interval_days": "{days} 天",
        "cal_last": "最后",
        "cal_day": "日",
        "last_performed": "最后执行时间",
        "due": "到期",
        "never": "从未",
        "manually_triggered": "手动触发维护任务",
        "sensor_triggered": "{name} 的传感器触发器已激活",
        "cleaning": "清洁",
        "inspection": "检查",
        "replacement": "更换",
        "calibration": "校准",
        "service": "服务",
        "reading": "读数",
        "custom": "自定义",
    },
    "zh-hant": {
        "type": "類型",
        "interval": "間隔",
        "interval_days": "{days} 天",
        "cal_last": "最後",
        "cal_day": "日",
        "last_performed": "最後執行時間",
        "due": "到期",
        "never": "從未",
        "manually_triggered": "手動觸發維護任務",
        "sensor_triggered": "{name} 的感測器觸發器已啟動",
        "cleaning": "清潔",
        "inspection": "檢查",
        "replacement": "更換",
        "calibration": "校準",
        "service": "服務",
        "reading": "讀數",
        "custom": "自訂",
    },
    "pt-br": {
        "type": "Tipo",
        "interval": "Intervalo",
        "interval_days": "{days} dias",
        "cal_last": "Última",
        "cal_day": "Dia",
        "last_performed": "Última realização",
        "due": "Vence",
        "never": "Nunca",
        "manually_triggered": "Tarefa de manutenção acionada manualmente",
        "sensor_triggered": "Gatilho de sensor ativado para {name}",
        "cleaning": "Limpeza",
        "inspection": "Inspeção",
        "replacement": "Substituição",
        "calibration": "Calibração",
        "service": "Manutenção",
        "reading": "Leitura",
        "custom": "Personalizado",
    },
    "hu": {
        "type": "Típus",
        "interval": "Intervallum",
        "interval_days": "{days} nap",
        "cal_last": "Utolsó",
        "cal_day": "Nap",
        "last_performed": "Utoljára elvégezve",
        "due": "Esedékes",
        "never": "Soha",
        "manually_triggered": "Kézzel indított karbantartási feladat",
        "sensor_triggered": "Érzékelő-trigger aktiválódott: {name}",
        "cleaning": "Tisztítás",
        "inspection": "Ellenőrzés",
        "replacement": "Csere",
        "calibration": "Kalibrálás",
        "service": "Szerviz",
        "reading": "Leolvasás",
        "custom": "Egyéni",
    },
    "ko": {
        "type": "유형",
        "interval": "주기",
        "interval_days": "{days}일",
        "cal_last": "마지막",
        "cal_day": "일",
        "last_performed": "마지막 수행",
        "due": "예정일",
        "never": "없음",
        "manually_triggered": "수동으로 실행된 유지보수 작업",
        "sensor_triggered": "{name} 센서 트리거 활성화됨",
        "cleaning": "청소",
        "inspection": "점검",
        "replacement": "교체",
        "calibration": "보정",
        "service": "정비",
        "reading": "검침",
        "custom": "사용자 지정",
    },
    "tr": {
        "type": "Tür",
        "interval": "Aralık",
        "interval_days": "{days} gün",
        "cal_last": "Son",
        "cal_day": "Gün",
        "last_performed": "Son yapılma",
        "due": "Vade",
        "never": "Hiç",
        "manually_triggered": "Elle tetiklenen bakım görevi",
        "sensor_triggered": "{name} için sensör tetikleyicisi etkinleşti",
        "cleaning": "Temizlik",
        "inspection": "Kontrol",
        "replacement": "Değişim",
        "calibration": "Kalibrasyon",
        "service": "Servis",
        "reading": "Sayaç okuma",
        "custom": "Özel",
    },
    "cs": {
        "type": "Typ",
        "interval": "Interval",
        "interval_days": "{days} dní",
        "cal_last": "Poslední",
        "cal_day": "Den",
        "last_performed": "Naposledy provedeno",
        "due": "Termín",
        "never": "Nikdy",
        "manually_triggered": "Ručně spuštěná úloha údržby",
        "sensor_triggered": "Spuštěno senzorem pro {name}",
        "cleaning": "Čištění",
        "inspection": "Kontrola",
        "replacement": "Výměna",
        "calibration": "Kalibrace",
        "service": "Servis",
        "reading": "Odečet",
        "custom": "Vlastní",
    },
    "sk": {
        "type": "Typ",
        "interval": "Interval",
        "interval_days": "{days} dní",
        "cal_last": "Posledný",
        "cal_day": "Deň",
        "last_performed": "Naposledy vykonané",
        "due": "Termín",
        "never": "Nikdy",
        "manually_triggered": "Ručne spustená úloha údržby",
        "sensor_triggered": "Spúšťač senzora aktivovaný pre {name}",
        "cleaning": "Čistenie",
        "inspection": "Kontrola",
        "replacement": "Výmena",
        "calibration": "Kalibrácia",
        "service": "Servis",
        "reading": "Odpočet",
        "custom": "Vlastné",
    },
    "da": {
        "type": "Type",
        "interval": "Interval",
        "interval_days": "{days} dage",
        "cal_last": "Seneste",
        "cal_day": "Dag",
        "last_performed": "Senest udført",
        "due": "Forfalder",
        "never": "Aldrig",
        "manually_triggered": "Manuelt udløst vedligeholdelsesopgave",
        "sensor_triggered": "Sensorudløst for {name}",
        "cleaning": "Rengøring",
        "inspection": "Inspektion",
        "replacement": "Udskiftning",
        "calibration": "Kalibrering",
        "service": "Service",
        "reading": "Aflæsning",
        "custom": "Brugerdefineret",
    },
    "fi": {
        "type": "Tyyppi",
        "interval": "Väli",
        "interval_days": "{days} päivää",
        "cal_last": "Viimeisin",
        "cal_day": "Päivä",
        "last_performed": "Viimeksi suoritettu",
        "due": "Erääntyy",
        "never": "Ei koskaan",
        "manually_triggered": "Manuaalisesti käynnistetty huoltotehtävä",
        "sensor_triggered": "Anturin laukaisema: {name}",
        "cleaning": "Puhdistus",
        "inspection": "Tarkastus",
        "replacement": "Vaihto",
        "calibration": "Kalibrointi",
        "service": "Huolto",
        "reading": "Lukema",
        "custom": "Mukautettu",
    },
    "hi": {
        "type": "प्रकार",
        "interval": "अंतराल",
        "interval_days": "{days} दिन",
        "cal_last": "अंतिम",
        "cal_day": "दिन",
        "last_performed": "अंतिम बार किया गया",
        "due": "देय",
        "never": "कभी नहीं",
        "manually_triggered": "मैन्युअल रूप से शुरू किया गया रखरखाव कार्य",
        "sensor_triggered": "{name} के लिए सेंसर ट्रिगर",
        "cleaning": "सफाई",
        "inspection": "निरीक्षण",
        "replacement": "बदलना",
        "calibration": "अंशांकन",
        "service": "सर्विस",
        "reading": "रीडिंग",
        "custom": "कस्टम",
    },
    "ja": {
        "type": "種類",
        "interval": "間隔",
        "interval_days": "{days}日",
        "cal_last": "前回",
        "cal_day": "日",
        "last_performed": "前回実施",
        "due": "期限",
        "never": "なし",
        "manually_triggered": "手動トリガーのメンテナンスタスク",
        "sensor_triggered": "{name} のセンサートリガー",
        "cleaning": "清掃",
        "inspection": "点検",
        "replacement": "交換",
        "calibration": "校正",
        "service": "サービス",
        "reading": "検針",
        "custom": "カスタム",
    },
    "nb": {
        "type": "Type",
        "interval": "Intervall",
        "interval_days": "{days} dager",
        "cal_last": "Siste",
        "cal_day": "Dag",
        "last_performed": "Sist utført",
        "due": "Forfaller",
        "never": "Aldri",
        "manually_triggered": "Manuelt utløst vedlikeholdsoppgave",
        "sensor_triggered": "Sensorutløst for {name}",
        "cleaning": "Rengjøring",
        "inspection": "Inspeksjon",
        "replacement": "Utskifting",
        "calibration": "Kalibrering",
        "service": "Service",
        "reading": "Avlesning",
        "custom": "Egendefinert",
    },
    "pl": {
        "type": "Typ",
        "interval": "Interwał",
        "interval_days": "{days} dni",
        "cal_last": "Ostatni",
        "cal_day": "Dzień",
        "last_performed": "Ostatnio wykonano",
        "due": "Termin",
        "never": "Nigdy",
        "manually_triggered": "Ręcznie wyzwolone zadanie konserwacji",
        "sensor_triggered": "Wyzwolone czujnikiem dla {name}",
        "cleaning": "Czyszczenie",
        "inspection": "Przegląd",
        "replacement": "Wymiana",
        "calibration": "Kalibracja",
        "service": "Serwis",
        "reading": "Odczyt",
        "custom": "Niestandardowe",
    },
    "sv": {
        "type": "Typ",
        "interval": "Intervall",
        "interval_days": "{days} dagar",
        "cal_last": "Senaste",
        "cal_day": "Dag",
        "last_performed": "Senast utförd",
        "due": "Förfaller",
        "never": "Aldrig",
        "manually_triggered": "Manuellt utlöst underhållsuppgift",
        "sensor_triggered": "Sensorutlöst för {name}",
        "cleaning": "Rengöring",
        "inspection": "Inspektion",
        "replacement": "Byte",
        "calibration": "Kalibrering",
        "service": "Service",
        "reading": "Avläsning",
        "custom": "Anpassad",
    },
}


def _cal_t(key: str, lang: str, **kwargs: str) -> str:
    """Get calendar translation string (the shared i18n.format_text)."""
    return format_text(_CAL_STRINGS, lang, key, **kwargs)


# babel's get_day_names lazily reads locale data files from disk on first use
# per locale — blocking I/O that must not run on the event loop (#88). Cache the
# names per (width, locale) and warm the cache off-loop at calendar setup, so
# the synchronous state/event computation never blocks the loop.
_DAY_NAMES_CACHE: dict[tuple[str, str], Any] = {}


def _day_names(width: str, locale: str) -> Any:
    """Return babel day names for (width, locale) from the warmed cache.

    Warmed off-loop by :func:`async_warm_day_names` at setup, so this is a pure
    dict lookup on the hot path. A cold miss (a locale that was never warmed —
    not reachable when the HA language is the only locale used) falls back to a
    one-time synchronous load rather than crashing.
    """
    key = (width, locale)
    cached = _DAY_NAMES_CACHE.get(key)
    if cached is None:
        cached = _load_day_names(width, locale)
        _DAY_NAMES_CACHE[key] = cached
    return cached


def _load_day_names(width: str, locale: str) -> Any:
    """babel's day names for one of our language keys. babel writes a region
    or a script with an underscore (``pt_BR``, ``zh_Hant``) and raises for
    ``pt-br`` and ``zh-hant``: with Home Assistant in Brazilian Portuguese or
    Traditional Chinese the calendar platform's setup failed and there was no
    calendar entity (found in the bug review of 2026-12-05). A language babel
    does not know reads English, as everywhere else."""
    from babel.core import UnknownLocaleError
    from babel.dates import get_day_names

    try:
        return get_day_names(width, locale=locale.replace("-", "_"))  # type: ignore[arg-type]
    except (UnknownLocaleError, LookupError, ValueError):
        return get_day_names(width, locale="en")  # type: ignore[arg-type]


async def async_warm_day_names(hass: HomeAssistant, locale: str) -> None:
    """Preload babel day-name locale data off the event loop (#88)."""

    def _load() -> None:
        for width in ("abbreviated", "wide"):
            if (width, locale) not in _DAY_NAMES_CACHE:
                _DAY_NAMES_CACHE[(width, locale)] = _load_day_names(width, locale)

    await hass.async_add_executor_job(_load)


def _recurrence_text(task: MaintenanceTask, lang: str) -> str:
    """Localized recurrence label for the calendar event description.

    Covers the calendar kinds (weekdays / nth_weekday / day_of_month) using
    babel weekday names so "1. Samstag" reads localized; falls back to the
    real day-span for interval/legacy tasks (so a 3-month task reads "~90
    days", not "3 days").
    """
    raw = task.schedule_raw if isinstance(task.schedule_raw, dict) else None
    kind = raw.get("kind") if raw else None
    if raw is not None and kind == "calendar":
        # #187: driven by another calendar entity — name it (no hass here for
        # the friendly name; the entity_id is what the user configured).
        eid = raw.get("entity_id")
        return eid if isinstance(eid, str) else ""
    if raw is not None and kind in ("weekdays", "nth_weekday", "day_of_month"):
        loc = lang or "en"
        try:
            # babel (HA-provided) gives locale-correct weekday names, served
            # from a cache warmed off-loop at setup (#88); degrade gracefully
            # (no label) if it is somehow absent, never crash.
            if kind == "weekdays":
                names = _day_names("abbreviated", loc)
                days = [d for d in raw.get("weekdays") or [] if isinstance(d, int) and 0 <= d <= 6]
                return " & ".join(names[d] for d in days)
            if kind == "nth_weekday":
                wd, nth = raw.get("weekday"), raw.get("nth")
                if not isinstance(wd, int) or not isinstance(nth, int):
                    return ""
                name = _day_names("wide", loc)[wd]
                ordinal = _cal_t("cal_last", lang) if nth == -1 else f"{nth}."
                return f"{ordinal} {name}"
            # day_of_month
            day = raw.get("day")
            return f"{_cal_t('cal_day', lang)} {day}" if isinstance(day, int) else ""
        except (ImportError, KeyError, LookupError, ValueError):
            return ""
    # interval / legacy flat → real day-span
    return (
        _cal_t("interval_days", lang, days=str(interval_span_days(task.interval_days, task.interval_unit)))
        if task.interval_days
        else ""
    )


async def async_setup_entry(
    hass: HomeAssistant,
    entry: MaintenanceSupporterConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up calendar entity."""
    # Only create calendar for the global entry
    if entry.unique_id != GLOBAL_UNIQUE_ID:
        # Register this object's coordinator with existing calendar
        runtime_data = entry.runtime_data
        if runtime_data and runtime_data.coordinator:
            calendar = hass.data.get(DOMAIN, {}).get("_calendar_entity")
            if calendar:
                runtime_data.coordinator.register_calendar_entity(calendar)
        return

    # Warm babel's day-name locale cache off the event loop BEFORE adding the
    # entity — HA computes the calendar state during async_add_entities, and
    # _recurrence_text would otherwise read locale files on the loop (#88).
    await async_warm_day_names(hass, normalize_language(hass))

    calendar = MaintenanceCalendar(hass)
    hass.data.setdefault(DOMAIN, {})["_calendar_entity"] = calendar
    async_add_entities([calendar])

    # Register calendar with existing coordinators
    for other_entry in hass.config_entries.async_entries(DOMAIN):
        if other_entry.unique_id == GLOBAL_UNIQUE_ID:
            continue
        other_data = getattr(other_entry, "runtime_data", None)
        if other_data and hasattr(other_data, "coordinator") and other_data.coordinator:
            other_data.coordinator.register_calendar_entity(calendar)

    _LOGGER.debug("Maintenance calendar entity created")



def _task_label(task: MaintenanceTask, hass: HomeAssistant | None = None) -> str:
    """Task name, with the due cycle phase appended for phased tasks (#139)
    and, for a calendar-driven task, the next events' titles (#189)."""
    titles = next_event_titles(hass, task._schedule(), task.next_due) if hass is not None else None
    return task_label(
        {"name": task.name, "phases": task.phases, "phase_sequence": task.phase_sequence, "phase_cursor": task.phase_cursor},
        titles,
    )

def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=dt_util.DEFAULT_TIME_ZONE)


def _timed_event_ended(event: CalendarEvent, now: datetime) -> bool:
    """Whether a timed event is over; an all-day one is not judged here."""
    end = event.end
    return isinstance(end, datetime) and _aware(end) <= now


def _in_window(event: CalendarEvent, start: datetime, end: datetime) -> bool:
    """Whether a timed event overlaps [start, end), as Home Assistant's own
    calendars answer; an all-day event was picked by its day already."""
    begins, ends = event.start, event.end
    if not isinstance(begins, datetime) or not isinstance(ends, datetime):
        return True
    return _aware(ends) > _aware(start) and _aware(begins) < _aware(end)


class MaintenanceCalendar(CalendarEntity):
    """Calendar entity aggregating all maintenance tasks."""

    _attr_name = "Maintenance Schedule"
    _attr_unique_id = "maintenance_supporter_calendar"
    _attr_translation_key = "maintenance_schedule"

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the calendar."""
        self._hass = hass
        self._cached_next_event: CalendarEvent | None = None
        self._cache_time: datetime | None = None

    _removed = False

    def invalidate_cache(self) -> None:
        """Invalidate the cached next event (called by coordinators on update)."""
        self._cache_time = None

    @property
    def is_live(self) -> bool:
        """Added to Home Assistant and not removed since."""
        return self.hass is not None and not self._removed

    async def async_added_to_hass(self) -> None:
        """Live again whenever it is added, including added back.

        Before Home Assistant 2026.11, renaming the calendar's entity_id
        removes it and adds the same object again. ``_removed`` stayed set and
        the global entry's registration was gone, so the coordinators stopped
        repainting the calendar until the next reload (#214).
        """
        await super().async_added_to_hass()
        self._removed = False
        self._hass.data.setdefault(DOMAIN, {})["_calendar_entity"] = self

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Renamed in place (HA 2026.11, #214): nothing here is keyed on its own entity_id."""
        entity_id_changed(super(), old_entity_id)

    async def async_will_remove_from_hass(self) -> None:
        """Stop the coordinators repainting a removed calendar.

        Home Assistant's calendar arms an alarm for the end of the current
        event on every state write and cancels them here. A coordinator
        refresh between a reload's unload and set-up still wrote the old
        entity — arming an alarm nobody cancelled any more (a timer left
        behind by every reload of the global entry; bug audit 2026-09-29).
        """
        self._removed = True
        await super().async_will_remove_from_hass()
        if self._hass.data.get(DOMAIN, {}).get("_calendar_entity") is self:
            self._hass.data[DOMAIN].pop("_calendar_entity", None)

    @property
    def event(self) -> CalendarEvent | None:
        """Return the next upcoming event (cached for up to 1 hour)."""
        now = dt_util.now()
        # The cached event is good until it ends. Home Assistant arms an
        # alarm for the end of the current event and reads this again when
        # it fires: answered from the cache with the event just over, it
        # armed nothing for the next one and the entity stayed "on" until
        # the next refresh (review 2026-12-06, follow-up T3).
        cached = self._cached_next_event
        if (
            self._cache_time is not None
            and (now - self._cache_time).total_seconds() < 3600
            and not (cached is not None and _timed_event_ended(cached, now))
        ):
            return cached

        # A timed event of today that has already ended is not the next one
        # (bug audit 2026-10-16): it sorted first and the entity showed it.
        events = [e for e in self._get_all_events(now, now + timedelta(days=365)) if not _timed_event_ended(e, now)]
        if events:
            # Events mix all-day (date) and timed (datetime) starts since v1.0.41.
            # Normalise to datetime for comparison so sort doesn't TypeError.
            def _key(e: CalendarEvent) -> datetime:
                s = e.start
                if isinstance(s, datetime):
                    return s if s.tzinfo else s.replace(tzinfo=dt_util.DEFAULT_TIME_ZONE)
                return datetime.combine(s, time.min, tzinfo=dt_util.DEFAULT_TIME_ZONE)

            events.sort(key=_key)
            self._cached_next_event = events[0]
        else:
            self._cached_next_event = None

        self._cache_time = now
        return self._cached_next_event

    async def async_get_events(
        self,
        hass: HomeAssistant,
        start_date: datetime,
        end_date: datetime,
    ) -> list[CalendarEvent]:
        """Return calendar events within the date range.

        The events are collected by day. A timed one is then held against
        the window itself: asked for the next hour (`calendar.get_events`,
        the calendar's HTTP view), the answer listed every timed task of
        the day (review 2026-12-06, follow-up T3). An all-day event covers
        its day and stays.
        """
        return [e for e in self._get_all_events(start_date, end_date) if _in_window(e, start_date, end_date)]

    def _get_all_events(
        self,
        start_date: datetime | date,
        end_date: datetime | date,
    ) -> list[CalendarEvent]:
        """Collect events from all maintenance objects."""
        events: list[CalendarEvent] = []

        # Convert to dates for comparison
        if isinstance(start_date, datetime):
            start_d = (dt_util.as_local(start_date) if start_date.tzinfo else start_date).date()
        else:
            start_d = start_date

        # HA asks for [start, end): an end at local midnight does not take
        # in that day. Inclusive, "what is due today" listed tomorrow's
        # tasks too (audit 2026-11-14, N9-7). An end inside a day still
        # takes that day in.
        if isinstance(end_date, datetime):
            local_end = dt_util.as_local(end_date) if end_date.tzinfo else end_date
            end_d = local_end.date()
            if local_end.time() == time(0, 0) and end_d > start_d:
                end_d -= timedelta(days=1)
        else:
            end_d = end_date - timedelta(days=1) if end_date > start_d else end_date

        entries = self._hass.config_entries.async_entries(DOMAIN)

        for entry in entries:
            if entry.unique_id == GLOBAL_UNIQUE_ID:
                continue

            obj_data = entry.data.get(CONF_OBJECT, {})
            obj_name = obj_data.get("name", "Unknown")

            # v2.10.0: an archived object contributes no calendar events (its
            # tasks are cascade-archived too, but skip the whole entry up front).
            if obj_data.get("archived_at") is not None:
                continue

            # Use live coordinator data (has trigger state) if available,
            # fall back to config entry data
            live_tasks = task_results_of(entry)

            # 2026-10 places: an object maintained away from home names its
            # place as the events' location (phone calendars show it).
            place_name = zone_name(self._hass, object_place(entry.data.get(CONF_OBJECT)))

            # Merge static (ConfigEntry) + dynamic (Store) task data
            tasks_data = merged_tasks(entry)
            schedule_time_enabled = self._is_schedule_time_feature_enabled()

            for task_id, task_dict in tasks_data.items():
                task = MaintenanceTask.from_dict(task_dict)
                # The coordinator's feature-flag gate: with time-of-day
                # scheduling switched off a stored schedule_time must not
                # count (the fallback status below would read OVERDUE after
                # HH:MM on the due day while the sensor says due soon).
                if not schedule_time_enabled:
                    task.schedule_time = None

                # Archived, disabled or paused — the task's own pause, or its
                # object's (v2.20, N3: frozen schedules would show events that
                # won't fire). The buy task of a pool other objects still draw
                # on stays live, as in the coordinator, the to-do list and the
                # vacation preview; skipping the whole paused object hid it
                # (bug audit 2026-10-17, C-6).
                if is_task_inert(task_dict, obj_data):
                    continue
                if not task.enabled:
                    continue
                # Archived task → no calendar entries (inert).
                if task.archived_at is not None:
                    continue
                # #193: a paused task's schedule is frozen, like a paused object's.
                if task.paused_at is not None:
                    continue

                # Inject live trigger state from coordinator
                live = live_tasks.get(task_id)
                if live is not None and live.trigger_active:
                    task._trigger_active = True
                if live is not None and live.trigger_current_value is not None:
                    task._trigger_current_value = live.trigger_current_value

                event = self._create_event_for_task(
                    task, obj_name, start_d, end_d, live=live
                )
                if event:
                    if place_name:
                        event = dataclasses.replace(event, location=place_name)
                    events.append(event)

        return events

    @property
    def _lang(self) -> str:
        """Get the HA UI language as a 2-letter table key."""
        return normalize_language(self._hass)

    def _create_event_for_task(
        self,
        task: MaintenanceTask,
        object_name: str,
        start_d: date,
        end_d: date,
        *,
        live: TaskResult | None = None,
    ) -> CalendarEvent | None:
        """Create a calendar event for a task if within range.

        ``live`` is the coordinator's result: its status, because the
        calendar recomputed its own, without the schedule_time feature gate,
        and its prefix disagreed with the task sensor (bug audit 2026-09-26,
        DRY BR-A9); and the due date of a task that needs its trigger AND its
        interval, the later of the two (#260). The model is only the fallback
        before the first refresh.
        """
        lang = self._lang

        if task.schedule_type == ScheduleType.MANUAL:
            # Manual tasks only show if triggered
            if not task._trigger_active:
                return None
            # Show as event for today
            today = dt_util.now().date()
            if start_d <= today <= end_d:
                return CalendarEvent(
                    summary=f"{STATUS_PREFIX.get(MaintenanceStatus.TRIGGERED, '🔔')} {_task_label(task)} ({object_name})",
                    start=today,
                    end=today + timedelta(days=1),
                    description=_cal_t("manually_triggered", lang),
                )
            return None

        # Time-based or sensor-based with interval
        next_due = task.next_due
        if live is not None and needs_both_legs(task.trigger_config):
            next_due = parse_iso_date(live.next_due)
        if next_due is None:
            if task._trigger_active:
                # Sensor triggered without fixed date: show today
                today = dt_util.now().date()
                if start_d <= today <= end_d:
                    return CalendarEvent(
                        summary=f"{STATUS_PREFIX.get(MaintenanceStatus.TRIGGERED, '🔔')} {_task_label(task)} ({object_name})",
                        start=today,
                        end=today + timedelta(days=1),
                        description=_cal_t("sensor_triggered", lang, name=task.name),
                    )
            return None

        status = (live.status if live is not None else None) or task.status
        prefix = STATUS_PREFIX.get(status, "")

        # An overdue or triggered task is something to do now: it sits on
        # today, as in the panel's Calendar tab, instead of on a due date in
        # the past where the calendar hid it (consistency audit 2026-10-16).
        # Its own due date stays in the description.
        event_day = next_due
        if status in URGENT_STATUSES:
            event_day = dt_util.now().date()
        if event_day < start_d or event_day > end_d:
            return None

        # Build translated description
        type_translated = _cal_t(task.type, lang) if task.type else task.type
        # Show the real day-span so a 3-month task reads "~90 days", not "3 days"
        # (the calendar event itself is already placed at the unit-aware next_due).
        interval_text = _recurrence_text(task, lang)
        last_perf = str(task.last_performed) if task.last_performed else _cal_t("never", lang)

        # Build event window. Default: all-day. When schedule_time is set
        # (and the global advanced flag is on), render as a 30-min timed
        # event at HH:MM in HA's configured TZ — calendar apps can then
        # set proper alarms instead of the generic "all-day" reminder.
        start: date | datetime = event_day
        end: date | datetime = event_day + timedelta(days=1)
        # An overdue task moved onto today is all-day: its time of day has
        # passed, and a timed event would end before the work is done.
        if event_day == next_due and task.schedule_time and self._is_schedule_time_feature_enabled():
            # "HH:MM" and "HH:MM:SS" alike; malformed → stays all-day.
            at = parse_hhmm(task.schedule_time)
            if at is not None:
                start_dt = datetime.combine(event_day, at, tzinfo=dt_util.DEFAULT_TIME_ZONE)
                start = start_dt
                end = start_dt + timedelta(minutes=30)

        return CalendarEvent(
            summary=f"{prefix} {_task_label(task, self.hass)} ({object_name})",
            start=start,
            end=end,
            description=(
                (f"{_cal_t('due', lang)}: {next_due.isoformat()}\n" if event_day != next_due else "")
                + f"{_cal_t('type', lang)}: {type_translated}\n"
                f"{_cal_t('interval', lang)}: {interval_text}\n"
                f"{_cal_t('last_performed', lang)}: {last_perf}"
            ),
        )

    def _is_schedule_time_feature_enabled(self) -> bool:
        """Lookup the global advanced flag — same source as the coordinator."""
        return is_schedule_time_enabled(self._hass)
