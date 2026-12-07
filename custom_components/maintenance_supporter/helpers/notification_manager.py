"""Notification manager for maintenance reminders."""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable, Mapping
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
from homeassistant.util import slugify

from ..const import (
    BUDGET_CURRENCIES,
    COMPLETION_SOURCES_AUTOMATIC,
    CONF_ACTION_COMPLETE_ENABLED,
    CONF_ACTION_SKIP_ENABLED,
    CONF_ACTION_SNOOZE_ENABLED,
    CONF_MAX_NOTIFICATIONS_PER_DAY,
    CONF_NOTIFICATION_LANGUAGE,
    CONF_NOTIFICATION_TITLE_STYLE,
    CONF_NOTIFICATIONS_ENABLED,
    CONF_NOTIFY_COMPLETED,
    CONF_NOTIFY_DUE_SOON_INTERVAL,
    CONF_NOTIFY_EVENT_ONLY,
    CONF_NOTIFY_OVERDUE_INTERVAL,
    CONF_NOTIFY_SERVICE,
    CONF_NOTIFY_TRIGGERED_INTERVAL,
    CONF_QUIET_HOURS_ENABLED,
    CONF_QUIET_HOURS_END,
    CONF_QUIET_HOURS_START,
    CONF_QUIET_HOURS_WEEKEND_DAYS,
    CONF_QUIET_HOURS_WEEKEND_ENABLED,
    CONF_QUIET_HOURS_WEEKEND_END,
    CONF_QUIET_HOURS_WEEKEND_START,
    CONF_SNOOZE_DURATION_HOURS,
    CONF_TASK_NOTIFICATION_TEXTS,
    CONF_TASK_PRIORITY,
    CONF_TASKS,
    DEFAULT_BUDGET_CURRENCY,
    DEFAULT_CURRENCY_DECIMALS,
    DOMAIN,
    NOTIFIABLE_STATUSES,
    NOTIFICATION_LANGUAGE_NAMES,
    NOTIFICATION_TEXT_PLACEHOLDERS,
    NOTIFICATION_TITLE_STYLES,
    MaintenanceStatus,
)
from .aggregate import priority_rank, store_of, task_results_of
from .assignees import person_display_name, task_user_ids
from .completes_itself import completes_itself
from .global_options import get_global_options, global_option
from .history import cycle_token
from .i18n import format_text, normalize_language
from .intent_speech import spoken_iso_date
from .notification_gates import STATUS_ENABLED_KEYS, status_reminder_enabled, task_may_notify
from .notification_ids import (
    DIGEST_TAG,
    PANEL_PATH,
    PART_EXPIRY_TAG,
    QUIET_END_TAG,
    WARRANTY_TAG,
    action_id,
    budget_tag,
    bundle_tag,
    panel_url,
    place_tag,
    task_tag,
)
from .notify_hooks import (
    KIND_BUDGET,
    KIND_BUNDLE,
    KIND_COMPLETED,
    KIND_DIGEST,
    KIND_LEAD_TIME,
    KIND_PART_EXPIRY,
    KIND_PLACE_ARRIVAL,
    KIND_QUIET_END,
    KIND_STATUS,
    KIND_WARRANTY,
    async_emit_and_dispatch,
    notification_context,
)
from .parts import part_quantity_text
from .places import reminds_on_site
from .rotation_turns import rotates_by_weekday
from .settings_registry import setting_default
from .task_trace import KIND_REMINDER, KIND_REMINDER_CLEARED, KIND_SNOOZED
from .task_trace import record as record_trace
from .trigger_detail import trigger_detail

_LOGGER = logging.getLogger(__name__)

# Repair-issue id raised when the *configured* global notify service does not
# exist (e.g. the mobile app or notify group it points at was removed), so
# notifications would silently fail. Scope is the top-level service only — a
# broken member *inside* a notify group is invisible here (HA dispatches to the
# working members and only logs the bad one), so we never flag that case.
_NOTIFY_SERVICE_MISSING_ISSUE_ID = "notify_service_missing"

# Sentinel value: interval=0 means "notify once, never repeat".
# A naive datetime.max is intentionally NOT comparable with the timezone-aware
# values stored elsewhere in self._last_notified — every code path that touches
# this sentinel guards on equality (`last == _SENT_ONCE` / `last != _SENT_ONCE`)
# BEFORE attempting any subtraction, so the naive/aware mix never reaches an
# arithmetic operation. Replacing with a tz-aware version would still work but
# adds noise; the sentinel is a singleton, not a real timestamp.
_SENT_ONCE = datetime.max  # noqa: DTZ901 - intentional naive sentinel, see comment above

# A "notify once" status re-arms when the task leaves it — a threshold that
# recovered without a completion, an overdue task that was postponed — so the
# next time it gets there it is announced again (bug audit 2026-09-26: the
# freezer alarm fired once, ever). The stamp then holds the re-arm time and
# a new push waits at least this long: a sensor flapping around its limit
# cannot turn "once" into a stream.
_REARM_MIN_SECONDS = 3600


def _elapsed_seconds(stamp: datetime) -> float:
    """Real seconds since ``stamp``. Against ``utcnow``, not ``now``: two
    times in the local zone subtract by the wall clock, and in the hour the
    clocks go back a reminder sent at 01:50 looked 40 minutes in the future
    at 01:10 standard time (and a repeat waited an hour more). The stamps
    stay local times; only the difference is taken in real time."""
    return (dt_util.utcnow() - stamp).total_seconds()

# The manager's bookkeeping survives a restart (2026-09-13): what was sent when
# (incl. the "once" marks), snoozes, the daily counter, the lead dedup, the
# fairness sets and the reminders quiet hours are holding. Without it every
# restart re-announced everything once the trigger entities came back.
STATE_STORE_KEY = f"{DOMAIN}.notification_state"
STATE_STORE_VERSION = 1
_STATE_SAVE_DELAY = 5

# --- Notification message translations ---
_NOTIFICATION_STRINGS: dict[str, dict[str, str]] = {
    "de": {
        "open_task_link": "Aufgabe öffnen",
        "due_soon_title": "Wartung bald fällig",
        "due_soon_message": "{task} für {object} ist in {days} Tag(en) fällig (Fällig: {due}).",
        "due_today_title": "Wartung heute fällig",
        "due_today_message": "{task} für {object} ist heute fällig.",
        "overdue_title": "Wartung überfällig!",
        "overdue_message": "{task} für {object} ist {days} Tag(e) überfällig!",
        "triggered_title": "Wartung ausgelöst",
        "triggered_message": "{task} für {object} wurde durch Sensordaten ausgelöst.",
        "action_complete": "Erledigt",
        "action_skip": "Überspringen",
        "action_snooze": "Später",
        "bundled_title": "Wartung: {count} Aufgaben",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Wartung vor Ort: {place}",
        "place_arrival_message": "Hier fällig: {task_list}",
        "quiet_end_title": "{count} Erinnerungen aus der Ruhezeit",
        "digest_title": "Wöchentliche Wartungsübersicht",
        "digest_message": "{overdue} überfällig, {due_soon} diese Woche fällig.",
        "warranty_title": "Garantie läuft bald ab",
        "warranty_message": "{count} Objekt(e) mit Garantie-Ablauf in {days} Tagen: {names}",
        "part_expiry_title": "Teile laufen ab",
        "part_expiring_message": "Laufen in {days} Tagen ab: {names}",
        "part_expired_message": "Abgelaufen und aus dem Bestand genommen: {names}",
        "completed_title": 'Aufgabe erledigt',
        "completed_message": '{task} für {object}: {reason}{who}',
        "completed_by": ' — von {name}',
        "reason_panel": 'im Panel erledigt',
        "reason_qr": 'per QR-Scan erledigt',
        "reason_nfc": 'per NFC-Tag erledigt',
        "reason_button": 'über die Button-Entität erledigt',
        "reason_todo": 'in der To-do-Liste abgehakt',
        "reason_voice": 'per Sprache erledigt',
        "reason_notification_action": 'aus der Benachrichtigung erledigt',
        "reason_shopping_list": 'über die Einkaufsliste nachgefüllt',
        "reason_todo_mirror": 'in einer gespiegelten To-do-Liste erledigt',
        "reason_service": 'von einer Automation erledigt',
        "reason_auto_recovery": 'automatisch erledigt, der Sensor hat sich erholt',
        "reason_auto_entity": 'automatisch erledigt, eine Entität hat ihren Zustand erreicht',
        "reason_unknown": 'erledigt',
        "bundled_overdue": "{task} (überfällig)",
        "bundled_due_soon": "{task} (bald fällig)",
        "bundled_due_today": "{task} (heute fällig)",
        "bundled_triggered": "{task} (ausgelöst)",
        "budget_alert_title": "Wartungsbudget-Warnung",
        "budget_alert_monthly": "Monatsbudget zu {pct}% ausgeschöpft ({spent} von {budget})",
        "budget_alert_yearly": "Jahresbudget zu {pct}% ausgeschöpft ({spent} von {budget})",
    },
    "nl": {
        "open_task_link": "Taak openen",
        "due_soon_title": "Onderhoud binnenkort",
        "due_soon_message": "{task} voor {object} is over {days} dag(en) te doen (Vervaldatum: {due}).",
        "due_today_title": "Onderhoud vandaag",
        "due_today_message": "{task} voor {object} moet vandaag gebeuren.",
        "overdue_title": "Onderhoud achterstallig!",
        "overdue_message": "{task} voor {object} is {days} dag(en) achterstallig!",
        "triggered_title": "Onderhoud geactiveerd",
        "triggered_message": "{task} voor {object} is geactiveerd door sensordata.",
        "action_complete": "Voltooid",
        "action_skip": "Overslaan",
        "action_snooze": "Later",
        "bundled_title": "Onderhoud: {count} taken",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Onderhoud ter plaatse: {place}",
        "place_arrival_message": "Hier te doen: {task_list}",
        "quiet_end_title": "{count} herinneringen uit de stille uren",
        "digest_title": "Wekelijks onderhoudsoverzicht",
        "digest_message": "{overdue} achterstallig, {due_soon} deze week.",
        "warranty_title": "Garantie verloopt binnenkort",
        "warranty_message": "{count} object(en) met garantie die binnen {days} dagen verloopt: {names}",
        "part_expiry_title": "Onderdelen verlopen",
        "part_expiring_message": "Verlopen binnen {days} dagen: {names}",
        "part_expired_message": "Verlopen en uit de voorraad gehaald: {names}",
        "completed_title": 'Taak voltooid',
        "completed_message": '{task} voor {object}: {reason}{who}',
        "completed_by": ' — door {name}',
        "reason_panel": 'voltooid in het paneel',
        "reason_qr": 'voltooid via QR-scan',
        "reason_nfc": 'voltooid via NFC-tag',
        "reason_button": 'voltooid via de knop-entiteit',
        "reason_todo": 'afgevinkt in de takenlijst',
        "reason_voice": 'voltooid via spraak',
        "reason_notification_action": 'voltooid vanuit de notificatie',
        "reason_shopping_list": 'aangevuld via de boodschappenlijst',
        "reason_todo_mirror": 'afgevinkt in een gespiegelde takenlijst',
        "reason_service": 'voltooid door een automatisering',
        "reason_auto_recovery": 'automatisch voltooid, de sensor is hersteld',
        "reason_auto_entity": 'automatisch voltooid, een entiteit bereikte haar status',
        "reason_unknown": 'voltooid',
        "bundled_overdue": "{task} (achterstallig)",
        "bundled_due_soon": "{task} (binnenkort)",
        "bundled_due_today": "{task} (vandaag)",
        "bundled_triggered": "{task} (geactiveerd)",
        "budget_alert_title": "Onderhoudsbudget waarschuwing",
        "budget_alert_monthly": "Maandbudget op {pct}% ({spent} van {budget})",
        "budget_alert_yearly": "Jaarbudget op {pct}% ({spent} van {budget})",
    },
    "fr": {
        "open_task_link": "Ouvrir la tâche",
        "due_soon_title": "Maintenance bientôt due",
        "due_soon_message": "{task} pour {object} est dû dans {days} jour(s) (Échéance : {due}).",
        "due_today_title": "Maintenance due aujourd'hui",
        "due_today_message": "{task} pour {object} est dû aujourd'hui.",
        "overdue_title": "Maintenance en retard !",
        "overdue_message": "{task} pour {object} est en retard de {days} jour(s) !",
        "triggered_title": "Maintenance déclenchée",
        "triggered_message": "{task} pour {object} a été déclenchée par les données du capteur.",
        "action_complete": "Terminé",
        "action_skip": "Ignorer",
        "action_snooze": "Reporter",
        "bundled_title": "Maintenance : {count} tâches",
        "bundled_message": "{object} : {task_list}",
        "place_arrival_title": "Entretien sur place : {place}",
        "place_arrival_message": "À faire ici : {task_list}",
        "quiet_end_title": "{count} rappels des heures calmes",
        "digest_title": "Récapitulatif hebdomadaire d'entretien",
        "digest_message": "{overdue} en retard, {due_soon} cette semaine.",
        "warranty_title": "Garantie bientôt expirée",
        "warranty_message": "{count} objet(s) dont la garantie expire dans {days} jours : {names}",
        "part_expiry_title": "Pièces bientôt périmées",
        "part_expiring_message": "Expirent dans {days} jours : {names}",
        "part_expired_message": "Périmé et retiré du stock : {names}",
        "completed_title": 'Tâche terminée',
        "completed_message": '{task} pour {object} : {reason}{who}',
        "completed_by": ' — par {name}',
        "reason_panel": 'terminée dans le panneau',
        "reason_qr": 'terminée par scan QR',
        "reason_nfc": 'terminée par tag NFC',
        "reason_button": "terminée via l'entité bouton",
        "reason_todo": 'cochée dans la liste de tâches',
        "reason_voice": 'terminée à la voix',
        "reason_notification_action": 'terminée depuis la notification',
        "reason_shopping_list": 'réapprovisionnée via la liste de courses',
        "reason_todo_mirror": 'cochée dans une liste de tâches miroir',
        "reason_service": 'terminée par une automatisation',
        "reason_auto_recovery": "terminée automatiquement, le capteur s'est rétabli",
        "reason_auto_entity": 'terminée automatiquement, une entité a atteint son état',
        "reason_unknown": 'terminée',
        "bundled_overdue": "{task} (en retard)",
        "bundled_due_soon": "{task} (bientôt dû)",
        "bundled_due_today": "{task} (aujourd'hui)",
        "bundled_triggered": "{task} (déclenché)",
        "budget_alert_title": "Alerte budget maintenance",
        "budget_alert_monthly": "Budget mensuel à {pct}% ({spent} sur {budget})",
        "budget_alert_yearly": "Budget annuel à {pct}% ({spent} sur {budget})",
    },
    "it": {
        "open_task_link": "Apri l'attività",
        "due_soon_title": "Manutenzione in scadenza",
        "due_soon_message": "{task} per {object} è in scadenza tra {days} giorno/i (Scadenza: {due}).",
        "due_today_title": "Manutenzione in scadenza oggi",
        "due_today_message": "{task} per {object} scade oggi.",
        "overdue_title": "Manutenzione scaduta!",
        "overdue_message": "{task} per {object} è scaduta da {days} giorno/i!",
        "triggered_title": "Manutenzione attivata",
        "triggered_message": "{task} per {object} è stata attivata dai dati del sensore.",
        "action_complete": "Completato",
        "action_skip": "Salta",
        "action_snooze": "Posticipa",
        "bundled_title": "Manutenzione: {count} attività",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Manutenzione sul posto: {place}",
        "place_arrival_message": "Da fare qui: {task_list}",
        "quiet_end_title": "{count} promemoria dalle ore di silenzio",
        "digest_title": "Riepilogo settimanale manutenzione",
        "digest_message": "{overdue} scadute, {due_soon} questa settimana.",
        "warranty_title": "Garanzia in scadenza",
        "warranty_message": "{count} oggetto/i con garanzia in scadenza entro {days} giorni: {names}",
        "part_expiry_title": "Ricambi in scadenza",
        "part_expiring_message": "In scadenza entro {days} giorni: {names}",
        "part_expired_message": "Scaduto e tolto dalla scorta: {names}",
        "completed_title": 'Attività completata',
        "completed_message": '{task} per {object}: {reason}{who}',
        "completed_by": ' — da {name}',
        "reason_panel": 'completata nel pannello',
        "reason_qr": 'completata con scansione QR',
        "reason_nfc": 'completata con tag NFC',
        "reason_button": "completata tramite l'entità pulsante",
        "reason_todo": 'spuntata nella lista delle cose da fare',
        "reason_voice": 'completata a voce',
        "reason_notification_action": 'completata dalla notifica',
        "reason_shopping_list": 'rifornita dalla lista della spesa',
        "reason_todo_mirror": 'spuntata in una lista di cose da fare specchiata',
        "reason_service": "completata da un'automazione",
        "reason_auto_recovery": 'completata automaticamente, il sensore si è ripristinato',
        "reason_auto_entity": "completata automaticamente, un'entità ha raggiunto il suo stato",
        "reason_unknown": 'completata',
        "bundled_overdue": "{task} (scaduta)",
        "bundled_due_soon": "{task} (in scadenza)",
        "bundled_due_today": "{task} (oggi)",
        "bundled_triggered": "{task} (attivata)",
        "budget_alert_title": "Avviso budget manutenzione",
        "budget_alert_monthly": "Budget mensile al {pct}% ({spent} di {budget})",
        "budget_alert_yearly": "Budget annuale al {pct}% ({spent} di {budget})",
    },
    "es": {
        "open_task_link": "Abrir la tarea",
        "due_soon_title": "Mantenimiento próximo",
        "due_soon_message": "{task} para {object} vence en {days} día(s) (Vencimiento: {due}).",
        "due_today_title": "Mantenimiento para hoy",
        "due_today_message": "{task} para {object} vence hoy.",
        "overdue_title": "¡Mantenimiento vencido!",
        "overdue_message": "¡{task} para {object} está vencido por {days} día(s)!",
        "triggered_title": "Mantenimiento activado",
        "triggered_message": "{task} para {object} ha sido activado por datos del sensor.",
        "action_complete": "Completar",
        "action_skip": "Omitir",
        "action_snooze": "Posponer",
        "bundled_title": "Mantenimiento: {count} tareas",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Mantenimiento en el lugar: {place}",
        "place_arrival_message": "Pendiente aquí: {task_list}",
        "quiet_end_title": "{count} recordatorios de las horas de silencio",
        "digest_title": "Resumen semanal de mantenimiento",
        "digest_message": "{overdue} vencidas, {due_soon} esta semana.",
        "warranty_title": "Garantía a punto de vencer",
        "warranty_message": "{count} objeto(s) con garantía que vence en {days} días: {names}",
        "part_expiry_title": "Piezas a punto de caducar",
        "part_expiring_message": "Caducan en {days} días: {names}",
        "part_expired_message": "Caducado y retirado de las existencias: {names}",
        "completed_title": 'Tarea completada',
        "completed_message": '{task} para {object}: {reason}{who}',
        "completed_by": ' — por {name}',
        "reason_panel": 'completada en el panel',
        "reason_qr": 'completada por escaneo QR',
        "reason_nfc": 'completada por etiqueta NFC',
        "reason_button": 'completada mediante la entidad botón',
        "reason_todo": 'marcada en la lista de tareas',
        "reason_voice": 'completada por voz',
        "reason_notification_action": 'completada desde la notificación',
        "reason_shopping_list": 'repuesta desde la lista de la compra',
        "reason_todo_mirror": 'marcada en una lista de tareas reflejada',
        "reason_service": 'completada por una automatización',
        "reason_auto_recovery": 'completada automáticamente, el sensor se recuperó',
        "reason_auto_entity": 'completada automáticamente, una entidad alcanzó su estado',
        "reason_unknown": 'completada',
        "bundled_overdue": "{task} (vencido)",
        "bundled_due_soon": "{task} (próximo)",
        "bundled_due_today": "{task} (hoy)",
        "bundled_triggered": "{task} (activado)",
        "budget_alert_title": "Alerta de presupuesto de mantenimiento",
        "budget_alert_monthly": "Presupuesto mensual al {pct}% ({spent} de {budget})",
        "budget_alert_yearly": "Presupuesto anual al {pct}% ({spent} de {budget})",
    },
    "en": {
        "open_task_link": "Open task",
        "due_soon_title": "Maintenance Due Soon",
        "due_soon_message": "{task} for {object} is due in {days} day(s) (Due: {due}).",
        "due_today_title": "Maintenance Due Today",
        "due_today_message": "{task} for {object} is due today.",
        "overdue_title": "Maintenance Overdue!",
        "overdue_message": "{task} for {object} is {days} day(s) overdue!",
        "triggered_title": "Maintenance Triggered",
        "triggered_message": "{task} for {object} has been triggered by sensor data.",
        "action_complete": "Complete",
        "action_skip": "Skip",
        "action_snooze": "Snooze",
        "bundled_title": "Maintenance: {count} tasks",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Maintenance at {place}",
        "place_arrival_message": "Due here: {task_list}",
        "quiet_end_title": "{count} reminders held during quiet hours",
        "digest_title": "Weekly maintenance digest",
        "digest_message": "{overdue} overdue, {due_soon} due this week.",
        "warranty_title": "Warranty expiring soon",
        "warranty_message": "{count} object(s) with warranty expiring within {days} days: {names}",
        "part_expiry_title": "Parts expiring",
        "part_expiring_message": "Expiring within {days} days: {names}",
        "part_expired_message": "Expired and taken off the stock: {names}",
        "completed_title": 'Task completed',
        "completed_message": '{task} for {object}: {reason}{who}',
        "completed_by": ' — by {name}',
        "reason_panel": 'completed in the panel',
        "reason_qr": 'completed by QR scan',
        "reason_nfc": 'completed by NFC tag',
        "reason_button": 'completed via the button entity',
        "reason_todo": 'ticked off in the to-do list',
        "reason_voice": 'completed by voice',
        "reason_notification_action": 'completed from the notification',
        "reason_shopping_list": 'restocked from the shopping list',
        "reason_todo_mirror": 'checked off in a mirrored to-do list',
        "reason_service": 'completed by an automation',
        "reason_auto_recovery": 'auto-completed, the sensor recovered',
        "reason_auto_entity": 'auto-completed, an entity reached its state',
        "reason_unknown": 'completed',
        "bundled_overdue": "{task} (overdue)",
        "bundled_due_soon": "{task} (due soon)",
        "bundled_due_today": "{task} (due today)",
        "bundled_triggered": "{task} (triggered)",
        "budget_alert_title": "Maintenance Budget Warning",
        "budget_alert_monthly": "Monthly budget at {pct}% ({spent} of {budget})",
        "budget_alert_yearly": "Yearly budget at {pct}% ({spent} of {budget})",
    },
    "da": {
        "open_task_link": "Åbn opgaven",
        "due_soon_title": "Vedligeholdelse snart forfalden",
        "due_soon_message": "{task} for {object} forfalder om {days} dag(e) (Forfalder: {due}).",
        "due_today_title": "Vedligeholdelse forfalder i dag",
        "due_today_message": "{task} for {object} forfalder i dag.",
        "overdue_title": "Vedligeholdelse forfalden!",
        "overdue_message": "{task} for {object} er {days} dag(e) forsinket!",
        "triggered_title": "Vedligeholdelse udløst",
        "triggered_message": "{task} for {object} blev udløst af sensordata.",
        "action_complete": "Udført",
        "action_skip": "Spring over",
        "action_snooze": "Senere",
        "bundled_title": "Vedligeholdelse: {count} opgaver",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Vedligeholdelse på stedet: {place}",
        "place_arrival_message": "Skal gøres her: {task_list}",
        "quiet_end_title": "{count} påmindelser fra de stille timer",
        "digest_title": "Ugentlig vedligeholdelsesoversigt",
        "digest_message": "{overdue} forfaldne, {due_soon} denne uge.",
        "warranty_title": "Garantien udløber snart",
        "warranty_message": "{count} objekt(er) med garanti, der udløber inden for {days} dage: {names}",
        "part_expiry_title": "Dele udløber",
        "part_expiring_message": "Udløber inden for {days} dage: {names}",
        "part_expired_message": "Udløbet og taget ud af lageret: {names}",
        "completed_title": 'Opgave fuldført',
        "completed_message": '{task} for {object}: {reason}{who}',
        "completed_by": ' — af {name}',
        "reason_panel": 'fuldført i panelet',
        "reason_qr": 'fuldført via QR-scanning',
        "reason_nfc": 'fuldført via NFC-tag',
        "reason_button": 'fuldført via knap-entiteten',
        "reason_todo": 'afkrydset på to-do-listen',
        "reason_voice": 'fuldført med stemmen',
        "reason_notification_action": 'fuldført fra notifikationen',
        "reason_shopping_list": 'genopfyldt fra indkøbslisten',
        "reason_todo_mirror": 'afkrydset på en spejlet to-do-liste',
        "reason_service": 'fuldført af en automatisering',
        "reason_auto_recovery": 'fuldført automatisk, sensoren kom sig',
        "reason_auto_entity": 'fuldført automatisk, en entitet nåede sin tilstand',
        "reason_unknown": 'fuldført',
        "bundled_overdue": "{task} (forfalden)",
        "bundled_due_soon": "{task} (snart forfalden)",
        "bundled_due_today": "{task} (i dag)",
        "bundled_triggered": "{task} (udløst)",
        "budget_alert_title": "Advarsel om vedligeholdelsesbudget",
        "budget_alert_monthly": "Månedsbudget på {pct}% ({spent} af {budget})",
        "budget_alert_yearly": "Årsbudget på {pct}% ({spent} af {budget})",
    },
    "fi": {
        "open_task_link": "Avaa tehtävä",
        "due_soon_title": "Huolto erääntyy pian",
        "due_soon_message": "{task} kohteelle {object} erääntyy {days} päivän kuluttua (Eräpäivä: {due}).",
        "due_today_title": "Huolto erääntyy tänään",
        "due_today_message": "{task} kohteelle {object} erääntyy tänään.",
        "overdue_title": "Huolto myöhässä!",
        "overdue_message": "{task} kohteelle {object} on {days} päivää myöhässä!",
        "triggered_title": "Huolto käynnistetty",
        "triggered_message": "{task} kohteelle {object} käynnistyi anturitietojen perusteella.",
        "action_complete": "Valmis",
        "action_skip": "Ohita",
        "action_snooze": "Myöhemmin",
        "bundled_title": "Huolto: {count} tehtävää",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Huolto paikan päällä: {place}",
        "place_arrival_message": "Tehtävänä täällä: {task_list}",
        "quiet_end_title": "{count} muistutusta hiljaisilta tunneilta",
        "digest_title": "Viikoittainen huoltokooste",
        "digest_message": "{overdue} myöhässä, {due_soon} tällä viikolla.",
        "warranty_title": "Takuu päättymässä pian",
        "warranty_message": "{count} kohdetta, joiden takuu päättyy {days} päivän sisällä: {names}",
        "part_expiry_title": "Osia vanhenee",
        "part_expiring_message": "Vanhenee {days} päivän sisällä: {names}",
        "part_expired_message": "Vanhentunut ja poistettu varastosta: {names}",
        "completed_title": 'Tehtävä valmis',
        "completed_message": '{task} kohteelle {object}: {reason}{who}',
        "completed_by": ' — tekijä {name}',
        "reason_panel": 'suoritettu paneelissa',
        "reason_qr": 'suoritettu QR-skannauksella',
        "reason_nfc": 'suoritettu NFC-tunnisteella',
        "reason_button": 'suoritettu painike-entiteetillä',
        "reason_todo": 'kuitattu tehtävälistalla',
        "reason_voice": 'suoritettu puheella',
        "reason_notification_action": 'suoritettu ilmoituksesta',
        "reason_shopping_list": 'täydennetty ostoslistalta',
        "reason_todo_mirror": 'kuitattu peilatussa tehtävälistassa',
        "reason_service": 'suoritettu automaatiolla',
        "reason_auto_recovery": 'suoritettu automaattisesti, anturi palautui',
        "reason_auto_entity": 'suoritettu automaattisesti, entiteetti saavutti tilansa',
        "reason_unknown": 'suoritettu',
        "bundled_overdue": "{task} (myöhässä)",
        "bundled_due_soon": "{task} (pian)",
        "bundled_due_today": "{task} (tänään)",
        "bundled_triggered": "{task} (käynnistetty)",
        "budget_alert_title": "Huoltobudjetin varoitus",
        "budget_alert_monthly": "Kuukausibudjetti {pct}% ({spent} / {budget})",
        "budget_alert_yearly": "Vuosibudjetti {pct}% ({spent} / {budget})",
    },
    "nb": {
        "open_task_link": "Åpne oppgaven",
        "due_soon_title": "Vedlikehold forfaller snart",
        "due_soon_message": "{task} for {object} forfaller om {days} dag(er) (Forfaller: {due}).",
        "due_today_title": "Vedlikehold forfaller i dag",
        "due_today_message": "{task} for {object} forfaller i dag.",
        "overdue_title": "Vedlikehold forfalt!",
        "overdue_message": "{task} for {object} er {days} dag(er) forsinket!",
        "triggered_title": "Vedlikehold utløst",
        "triggered_message": "{task} for {object} ble utløst av sensordata.",
        "action_complete": "Fullført",
        "action_skip": "Hopp over",
        "action_snooze": "Senere",
        "bundled_title": "Vedlikehold: {count} oppgaver",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Vedlikehold på stedet: {place}",
        "place_arrival_message": "Skal gjøres her: {task_list}",
        "quiet_end_title": "{count} påminnelser fra de stille timene",
        "digest_title": "Ukentlig vedlikeholdsoversikt",
        "digest_message": "{overdue} forfalt, {due_soon} denne uken.",
        "warranty_title": "Garantien utløper snart",
        "warranty_message": "{count} objekt(er) med garanti som utløper innen {days} dager: {names}",
        "part_expiry_title": "Deler utløper",
        "part_expiring_message": "Utløper innen {days} dager: {names}",
        "part_expired_message": "Utløpt og tatt ut av lageret: {names}",
        "completed_title": 'Oppgave fullført',
        "completed_message": '{task} for {object}: {reason}{who}',
        "completed_by": ' — av {name}',
        "reason_panel": 'fullført i panelet',
        "reason_qr": 'fullført via QR-skanning',
        "reason_nfc": 'fullført via NFC-tagg',
        "reason_button": 'fullført via knapp-entiteten',
        "reason_todo": 'huket av i gjøremålslisten',
        "reason_voice": 'fullført med stemme',
        "reason_notification_action": 'fullført fra varselet',
        "reason_shopping_list": 'etterfylt fra handlelisten',
        "reason_todo_mirror": 'krysset av i en speilet gjøremålsliste',
        "reason_service": 'fullført av en automasjon',
        "reason_auto_recovery": 'fullført automatisk, sensoren kom seg',
        "reason_auto_entity": 'fullført automatisk, en entitet nådde sin tilstand',
        "reason_unknown": 'fullført',
        "bundled_overdue": "{task} (forfalt)",
        "bundled_due_soon": "{task} (snart)",
        "bundled_due_today": "{task} (i dag)",
        "bundled_triggered": "{task} (utløst)",
        "budget_alert_title": "Varsel om vedlikeholdsbudsjett",
        "budget_alert_monthly": "Månedsbudsjett på {pct}% ({spent} av {budget})",
        "budget_alert_yearly": "Årsbudsjett på {pct}% ({spent} av {budget})",
    },
    "ja": {
        "open_task_link": "タスクを開く",
        "due_soon_title": "メンテナンス期限間近",
        "due_soon_message": "{object} の {task} はあと {days} 日で期限です（期限: {due}）。",
        "due_today_title": "メンテナンス本日期限",
        "due_today_message": "{object} の {task} は本日が期限です。",
        "overdue_title": "メンテナンス期限超過！",
        "overdue_message": "{object} の {task} は {days} 日超過しています！",
        "triggered_title": "メンテナンス起動",
        "triggered_message": "{object} の {task} がセンサーデータにより起動されました。",
        "action_complete": "完了",
        "action_skip": "スキップ",
        "action_snooze": "後で",
        "bundled_title": "メンテナンス: {count} 件のタスク",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "現地のメンテナンス: {place}",
        "place_arrival_message": "ここでの作業: {task_list}",
        "quiet_end_title": "静音時間中の{count}件のリマインダー",
        "digest_title": "週間メンテナンスまとめ",
        "digest_message": "期限切れ {overdue} 件、今週 {due_soon} 件。",
        "warranty_title": "保証期限が近づいています",
        "warranty_message": "{count}件の保証が{days}日以内に切れます: {names}",
        "part_expiry_title": "部品の使用期限",
        "part_expiring_message": "{days}日以内に期限切れ: {names}",
        "part_expired_message": "期限切れのため在庫から除外: {names}",
        "completed_title": 'タスク完了',
        "completed_message": '{object} の {task}：{reason}{who}',
        "completed_by": '（{name}）',
        "reason_panel": 'パネルで完了',
        "reason_qr": 'QR スキャンで完了',
        "reason_nfc": 'NFC タグで完了',
        "reason_button": 'ボタンエンティティで完了',
        "reason_todo": 'To-do リストでチェック',
        "reason_voice": '音声で完了',
        "reason_notification_action": '通知から完了',
        "reason_shopping_list": '買い物リストから補充',
        "reason_todo_mirror": 'ミラーされたToDoリストで完了',
        "reason_service": 'オートメーションで完了',
        "reason_auto_recovery": 'センサー回復により自動完了',
        "reason_auto_entity": 'エンティティが指定の状態になり自動完了',
        "reason_unknown": '完了',
        "bundled_overdue": "{task}（超過）",
        "bundled_due_soon": "{task}（間近）",
        "bundled_due_today": "{task}（本日）",
        "bundled_triggered": "{task}（起動）",
        "budget_alert_title": "メンテナンス予算の警告",
        "budget_alert_monthly": "月間予算が {pct}%（{budget} 中 {spent}）",
        "budget_alert_yearly": "年間予算が {pct}%（{budget} 中 {spent}）",
    },
    "hi": {
        "open_task_link": "कार्य खोलें",
        "due_soon_title": "रखरखाव जल्द देय",
        "due_soon_message": "{object} के लिए {task} {days} दिन में देय है (देय: {due})।",
        "due_today_title": "रखरखाव आज देय",
        "due_today_message": "{object} के लिए {task} आज देय है।",
        "overdue_title": "रखरखाव अतिदेय!",
        "overdue_message": "{object} के लिए {task} {days} दिन अतिदेय है!",
        "triggered_title": "रखरखाव ट्रिगर हुआ",
        "triggered_message": "{object} के लिए {task} सेंसर डेटा द्वारा ट्रिगर हुआ।",
        "action_complete": "पूर्ण",
        "action_skip": "छोड़ें",
        "action_snooze": "बाद में",
        "bundled_title": "रखरखाव: {count} कार्य",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "मौके पर रखरखाव: {place}",
        "place_arrival_message": "यहाँ करने के काम: {task_list}",
        "quiet_end_title": "शांत घंटों के {count} अनुस्मारक",
        "digest_title": "साप्ताहिक रखरखाव सारांश",
        "digest_message": "{overdue} अतिदेय, {due_soon} इस सप्ताह।",
        "warranty_title": "वारंटी जल्द समाप्त हो रही है",
        "warranty_message": "{count} वस्तु(ओं) की वारंटी {days} दिनों में समाप्त हो रही है: {names}",
        "part_expiry_title": "पुर्ज़ों की समाप्ति",
        "part_expiring_message": "{days} दिनों में समाप्त: {names}",
        "part_expired_message": "समाप्त, स्टॉक से हटाया गया: {names}",
        "completed_title": 'कार्य पूरा हुआ',
        "completed_message": '{object} के लिए {task}: {reason}{who}',
        "completed_by": ' — {name} द्वारा',
        "reason_panel": 'पैनल में पूरा किया',
        "reason_qr": 'QR स्कैन से पूरा किया',
        "reason_nfc": 'NFC टैग से पूरा किया',
        "reason_button": 'बटन एंटिटी से पूरा किया',
        "reason_todo": 'टू-डू सूची में टिक किया',
        "reason_voice": 'आवाज़ से पूरा किया',
        "reason_notification_action": 'सूचना से पूरा किया',
        "reason_shopping_list": 'खरीदारी सूची से पुनः भरा',
        "reason_todo_mirror": 'मिरर की गई टू-डू सूची में पूरा किया गया',
        "reason_service": 'ऑटोमेशन द्वारा पूरा किया',
        "reason_auto_recovery": 'स्वतः पूरा, सेंसर ठीक हो गया',
        "reason_auto_entity": 'स्वतः पूरा, एक एंटिटी अपनी स्थिति में पहुँची',
        "reason_unknown": 'पूरा किया',
        "bundled_overdue": "{task} (अतिदेय)",
        "bundled_due_soon": "{task} (जल्द देय)",
        "bundled_due_today": "{task} (आज देय)",
        "bundled_triggered": "{task} (ट्रिगर)",
        "budget_alert_title": "रखरखाव बजट चेतावनी",
        "budget_alert_monthly": "मासिक बजट {pct}% पर ({budget} में से {spent})",
        "budget_alert_yearly": "वार्षिक बजट {pct}% पर ({budget} में से {spent})",
    },
    "zh": {
        "open_task_link": "打开任务",
        "due_soon_title": "维护即将到期",
        "due_soon_message": "{object} 的 {task} 将在 {days} 天后到期（到期日期：{due}）。",
        "due_today_title": "维护今天到期",
        "due_today_message": "{object} 的 {task} 今天到期。",
        "overdue_title": "维护已超期！",
        "overdue_message": "{object} 的 {task} 已超期 {days} 天！",
        "triggered_title": "维护已触发",
        "triggered_message": "传感器数据已触发 {object} 的 {task}。",
        "action_complete": "完成",
        "action_skip": "跳过",
        "action_snooze": "稍后提醒",
        "bundled_title": "维护：共有 {count} 项任务",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "现场维护：{place}",
        "place_arrival_message": "此处待办：{task_list}",
        "quiet_end_title": "静音时段积累的 {count} 条提醒",
        "digest_title": "每周维护摘要",
        "digest_message": "逾期 {overdue} 项，本周 {due_soon} 项。",
        "warranty_title": "保修即将到期",
        "warranty_message": "{count} 个对象的保修将在 {days} 天内到期：{names}",
        "part_expiry_title": "配件即将过期",
        "part_expiring_message": "{days} 天内过期：{names}",
        "part_expired_message": "已过期并从库存中移除：{names}",
        "completed_title": '任务已完成',
        "completed_message": '{object} 的 {task}：{reason}{who}',
        "completed_by": '（{name}）',
        "reason_panel": '在面板中完成',
        "reason_qr": '通过二维码扫描完成',
        "reason_nfc": '通过 NFC 标签完成',
        "reason_button": '通过按钮实体完成',
        "reason_todo": '在待办清单中勾选',
        "reason_voice": '通过语音完成',
        "reason_notification_action": '从通知中完成',
        "reason_shopping_list": '从购物清单补货',
        "reason_todo_mirror": '在镜像的待办清单中勾选完成',
        "reason_service": '由自动化完成',
        "reason_auto_recovery": '传感器恢复，自动完成',
        "reason_auto_entity": '实体达到指定状态，自动完成',
        "reason_unknown": '已完成',
        "bundled_overdue": "{task}（超期）",
        "bundled_due_soon": "{task}（即将到期）",
        "bundled_due_today": "{task}（今天到期）",
        "bundled_triggered": "{task}（已触发）",
        "budget_alert_title": "维护预算警报",
        "budget_alert_monthly": "月度预算已达 {pct}%（已支出 {spent} / 总预算 {budget}）",
        "budget_alert_yearly": "年度预算已达 {pct}%（已支出 {spent} / 总预算 {budget}）",
    },
    "zh-hant": {
        "open_task_link": "開啟任務",
        "due_soon_title": "維護即將到期",
        "due_soon_message": "{object} 的 {task} 將在 {days} 天後到期（到期日期：{due}）。",
        "due_today_title": "維護今天到期",
        "due_today_message": "{object} 的 {task} 今天到期。",
        "overdue_title": "維護已逾期！",
        "overdue_message": "{object} 的 {task} 已逾期 {days} 天！",
        "triggered_title": "維護已觸發",
        "triggered_message": "感測器資料已觸發 {object} 的 {task}。",
        "action_complete": "完成",
        "action_skip": "略過",
        "action_snooze": "稍後提醒",
        "bundled_title": "維護：共有 {count} 項任務",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "現場維護：{place}",
        "place_arrival_message": "此處待辦：{task_list}",
        "quiet_end_title": "靜音時段積累的 {count} 則提醒",
        "digest_title": "每週維護摘要",
        "digest_message": "逾期 {overdue} 項，本週 {due_soon} 項。",
        "warranty_title": "保固即將到期",
        "warranty_message": "{count} 個物件的保固將在 {days} 天內到期：{names}",
        "part_expiry_title": "配件即將過期",
        "part_expiring_message": "{days} 天內過期：{names}",
        "part_expired_message": "已過期並從庫存中移除：{names}",
        "completed_title": "任務已完成",
        "completed_message": "{object} 的 {task}：{reason}{who}",
        "completed_by": "（{name}）",
        "reason_panel": "在面板中完成",
        "reason_qr": "透過 QR 碼掃描完成",
        "reason_nfc": "透過 NFC 標籤完成",
        "reason_button": "透過按鈕實體完成",
        "reason_todo": "在待辦事項列表中勾選",
        "reason_voice": "透過語音完成",
        "reason_notification_action": "從通知中完成",
        "reason_shopping_list": "從購物清單補貨",
        "reason_todo_mirror": "在鏡像的待辦事項列表中勾選完成",
        "reason_service": "由自動化完成",
        "reason_auto_recovery": "感測器恢復，自動完成",
        "reason_auto_entity": "實體達到指定狀態，自動完成",
        "reason_unknown": "已完成",
        "bundled_overdue": "{task}（逾期）",
        "bundled_due_soon": "{task}（即將到期）",
        "bundled_due_today": "{task}（今天到期）",
        "bundled_triggered": "{task}（已觸發）",
        "budget_alert_title": "維護預算警報",
        "budget_alert_monthly": "月度預算已達 {pct}%（已支出 {spent} / 總預算 {budget}）",
        "budget_alert_yearly": "年度預算已達 {pct}%（已支出 {spent} / 總預算 {budget}）",
    },
    "ru": {
        "open_task_link": "Открыть задачу",
        "due_soon_title": "Обслуживание скоро требуется",
        "due_soon_message": "{task} для {object} требуется через {days} дн. (Срок: {due}).",
        "due_today_title": "Обслуживание сегодня",
        "due_today_message": "{task} для {object} требуется сегодня.",
        "overdue_title": "Обслуживание просрочено!",
        "overdue_message": "{task} для {object} просрочено на {days} дн.!",
        "triggered_title": "Обслуживание сработало",
        "triggered_message": "{task} для {object} было запущено по данным датчика.",
        "action_complete": "Выполнить",
        "action_skip": "Пропустить",
        "action_snooze": "Отложить",
        "bundled_title": "Обслуживание: {count} задач",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Обслуживание на месте: {place}",
        "place_arrival_message": "Здесь нужно сделать: {task_list}",
        "quiet_end_title": "{count} напоминаний за тихие часы",
        "digest_title": "Еженедельная сводка обслуживания",
        "digest_message": "{overdue} просрочено, {due_soon} на этой неделе.",
        "warranty_title": "Гарантия скоро истекает",
        "warranty_message": "У {count} объект(ов) гарантия истекает в течение {days} дн.: {names}",
        "part_expiry_title": "Срок годности деталей",
        "part_expiring_message": "Срок истекает в течение {days} дн.: {names}",
        "part_expired_message": "Срок истёк, снято с запаса: {names}",
        "completed_title": 'Задача выполнена',
        "completed_message": '{task} для {object}: {reason}{who}',
        "completed_by": ' — {name}',
        "reason_panel": 'выполнено в панели',
        "reason_qr": 'выполнено по QR-коду',
        "reason_nfc": 'выполнено по NFC-метке',
        "reason_button": 'выполнено через кнопку',
        "reason_todo": 'отмечено в списке дел',
        "reason_voice": 'выполнено голосом',
        "reason_notification_action": 'выполнено из уведомления',
        "reason_shopping_list": 'пополнено из списка покупок',
        "reason_todo_mirror": 'отмечено в зеркальном списке дел',
        "reason_service": 'выполнено автоматизацией',
        "reason_auto_recovery": 'выполнено автоматически: датчик восстановился',
        "reason_auto_entity": 'выполнено автоматически: объект перешёл в заданное состояние',
        "reason_unknown": 'выполнено',
        "bundled_overdue": "{task} (просрочено)",
        "bundled_due_soon": "{task} (скоро)",
        "bundled_due_today": "{task} (сегодня)",
        "bundled_triggered": "{task} (сработало)",
        "budget_alert_title": "Предупреждение о бюджете обслуживания",
        "budget_alert_monthly": "Месячный бюджет: {pct}% ({spent} из {budget})",
        "budget_alert_yearly": "Годовой бюджет: {pct}% ({spent} из {budget})",
    },
    "uk": {
        "open_task_link": "Відкрити завдання",
        "due_soon_title": "Незабаром термін обслуговування",
        "due_soon_message": "{task} для {object} через {days} день(днів) (Термін: {due}).",
        "due_today_title": "Обслуговування сьогодні",
        "due_today_message": "{task} для {object} потрібно сьогодні.",
        "overdue_title": "Обслуговування прострочено!",
        "overdue_message": "{task} для {object} прострочено на {days} день(днів)!",
        "triggered_title": "Обслуговування спрацювало",
        "triggered_message": "{task} для {object} спрацювало за даними сенсора.",
        "action_complete": "Виконати",
        "action_skip": "Пропустити",
        "action_snooze": "Відкласти",
        "bundled_title": "Обслуговування: {count} завдань",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Обслуговування на місці: {place}",
        "place_arrival_message": "Тут потрібно зробити: {task_list}",
        "quiet_end_title": "{count} нагадувань за тихі години",
        "digest_title": "Щотижневий огляд обслуговування",
        "digest_message": "{overdue} прострочено, {due_soon} цього тижня.",
        "warranty_title": "Гарантія скоро закінчується",
        "warranty_message": "У {count} об'єкт(ів) гарантія закінчується протягом {days} дн.: {names}",
        "part_expiry_title": "Термін придатності деталей",
        "part_expiring_message": "Термін спливає протягом {days} дн.: {names}",
        "part_expired_message": "Термін сплив, знято із запасу: {names}",
        "completed_title": 'Завдання виконано',
        "completed_message": '{task} для {object}: {reason}{who}',
        "completed_by": ' — {name}',
        "reason_panel": 'виконано в панелі',
        "reason_qr": 'виконано за QR-кодом',
        "reason_nfc": 'виконано за NFC-міткою',
        "reason_button": 'виконано через кнопку',
        "reason_todo": 'позначено в списку справ',
        "reason_voice": 'виконано голосом',
        "reason_notification_action": 'виконано зі сповіщення',
        "reason_shopping_list": 'поповнено зі списку покупок',
        "reason_todo_mirror": 'відмічено у дзеркальному списку справ',
        "reason_service": 'виконано автоматизацією',
        "reason_auto_recovery": 'виконано автоматично: датчик відновився',
        "reason_auto_entity": 'виконано автоматично: обʼєкт перейшов у заданий стан',
        "reason_unknown": 'виконано',
        "bundled_overdue": "{task} (прострочено)",
        "bundled_due_soon": "{task} (незабаром)",
        "bundled_due_today": "{task} (сьогодні)",
        "bundled_triggered": "{task} (спрацювало)",
        "budget_alert_title": "Попередження про бюджет обслуговування",
        "budget_alert_monthly": "Щомісячний бюджет використано на {pct}% ({spent} з {budget})",
        "budget_alert_yearly": "Щорічний бюджет використано на {pct}% ({spent} з {budget})",
    },
    "pt": {
        "open_task_link": "Abrir a tarefa",
        "due_soon_title": "Manutenção em breve",
        "due_soon_message": "{task} para {object} é necessário em {days} dia(s) (Prazo: {due}).",
        "due_today_title": "Manutenção para hoje",
        "due_today_message": "{task} para {object} é necessário hoje.",
        "overdue_title": "Manutenção atrasada!",
        "overdue_message": "{task} para {object} está atrasado em {days} dia(s)!",
        "triggered_title": "Manutenção acionada",
        "triggered_message": "{task} para {object} foi acionado por dados do sensor.",
        "action_complete": "Concluir",
        "action_skip": "Ignorar",
        "action_snooze": "Adiar",
        "bundled_title": "Manutenção: {count} tarefas",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Manutenção no local: {place}",
        "place_arrival_message": "A fazer aqui: {task_list}",
        "quiet_end_title": "{count} lembretes das horas de silêncio",
        "digest_title": "Resumo semanal de manutenção",
        "digest_message": "{overdue} atrasadas, {due_soon} esta semana.",
        "warranty_title": "Garantia a expirar em breve",
        "warranty_message": "{count} objeto(s) com garantia a expirar dentro de {days} dias: {names}",
        "part_expiry_title": "Peças a expirar",
        "part_expiring_message": "Expiram dentro de {days} dias: {names}",
        "part_expired_message": "Expirado e retirado do stock: {names}",
        "completed_title": 'Tarefa concluída',
        "completed_message": '{task} para {object}: {reason}{who}',
        "completed_by": ' — por {name}',
        "reason_panel": 'concluída no painel',
        "reason_qr": 'concluída por leitura QR',
        "reason_nfc": 'concluída por etiqueta NFC',
        "reason_button": 'concluída através da entidade botão',
        "reason_todo": 'assinalada na lista de tarefas',
        "reason_voice": 'concluída por voz',
        "reason_notification_action": 'concluída a partir da notificação',
        "reason_shopping_list": 'reposta a partir da lista de compras',
        "reason_todo_mirror": 'concluída numa lista de tarefas espelhada',
        "reason_service": 'concluída por uma automação',
        "reason_auto_recovery": 'concluída automaticamente, o sensor recuperou',
        "reason_auto_entity": 'concluída automaticamente, uma entidade atingiu o seu estado',
        "reason_unknown": 'concluída',
        "bundled_overdue": "{task} (atrasado)",
        "bundled_due_soon": "{task} (em breve)",
        "bundled_due_today": "{task} (hoje)",
        "bundled_triggered": "{task} (acionado)",
        "budget_alert_title": "Alerta de orçamento de manutenção",
        "budget_alert_monthly": "Orçamento mensal em {pct}% ({spent} de {budget})",
        "budget_alert_yearly": "Orçamento anual em {pct}% ({spent} de {budget})",
    },
    # v1.4.2: Polish notifications (panel + config-flow have been pl since v1.3.3
    # but phone notifications still went out in English).
    "pl": {
        "open_task_link": "Otwórz zadanie",
        "due_soon_title": "Wkrótce wymagana konserwacja",
        "due_soon_message": "{task} dla {object} wymagane za {days} dni (Termin: {due}).",
        "due_today_title": "Konserwacja na dziś",
        "due_today_message": "{task} dla {object} wymagane dzisiaj.",
        "overdue_title": "Konserwacja przeterminowana!",
        "overdue_message": "{task} dla {object} jest przeterminowane o {days} dni!",
        "triggered_title": "Konserwacja wyzwolona",
        "triggered_message": "{task} dla {object} zostało wyzwolone przez dane z czujnika.",
        "action_complete": "Zakończ",
        "action_skip": "Pomiń",
        "action_snooze": "Drzemka",
        "bundled_title": "Konserwacja: {count} zadań",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Konserwacja na miejscu: {place}",
        "place_arrival_message": "Do zrobienia tutaj: {task_list}",
        "quiet_end_title": "{count} przypomnień z godzin ciszy",
        "digest_title": "Cotygodniowe podsumowanie konserwacji",
        "digest_message": "{overdue} zaległych, {due_soon} w tym tygodniu.",
        "warranty_title": "Gwarancja wkrótce wygasa",
        "warranty_message": "{count} obiekt(y) z gwarancją wygasającą w ciągu {days} dni: {names}",
        "part_expiry_title": "Części tracą ważność",
        "part_expiring_message": "Tracą ważność w ciągu {days} dni: {names}",
        "part_expired_message": "Przeterminowane i zdjęte ze stanu: {names}",
        "completed_title": 'Zadanie ukończone',
        "completed_message": '{task} dla {object}: {reason}{who}',
        "completed_by": ' — przez {name}',
        "reason_panel": 'ukończone w panelu',
        "reason_qr": 'ukończone przez skan QR',
        "reason_nfc": 'ukończone przez tag NFC',
        "reason_button": 'ukończone przez encję przycisku',
        "reason_todo": 'odhaczone na liście zadań',
        "reason_voice": 'ukończone głosowo',
        "reason_notification_action": 'ukończone z powiadomienia',
        "reason_shopping_list": 'uzupełnione z listy zakupów',
        "reason_todo_mirror": 'odhaczone na lustrzanej liście zadań',
        "reason_service": 'ukończone przez automatyzację',
        "reason_auto_recovery": 'ukończone automatycznie, czujnik wrócił do normy',
        "reason_auto_entity": 'ukończone automatycznie, encja osiągnęła swój stan',
        "reason_unknown": 'ukończone',
        "bundled_overdue": "{task} (przeterminowane)",
        "bundled_due_soon": "{task} (wkrótce)",
        "bundled_due_today": "{task} (dzisiaj)",
        "bundled_triggered": "{task} (wyzwolone)",
        "budget_alert_title": "Ostrzeżenie o budżecie konserwacji",
        "budget_alert_monthly": "Budżet miesięczny na poziomie {pct}% ({spent} z {budget})",
        "budget_alert_yearly": "Budżet roczny na poziomie {pct}% ({spent} z {budget})",
    },
    # v1.4.2: Czech notifications (panel UI is cs since v1.0.41; closing the
    # config-flow + notification gap together).
    "cs": {
        "open_task_link": "Otevřít úkol",
        "due_soon_title": "Údržba se blíží",
        "due_soon_message": "{task} pro {object} je třeba za {days} dní (Termín: {due}).",
        "due_today_title": "Údržba dnes",
        "due_today_message": "{task} pro {object} je třeba dnes.",
        "overdue_title": "Údržba po termínu!",
        "overdue_message": "{task} pro {object} je {days} dní po termínu!",
        "triggered_title": "Údržba spuštěna",
        "triggered_message": "{task} pro {object} bylo spuštěno daty ze senzoru.",
        "action_complete": "Hotovo",
        "action_skip": "Přeskočit",
        "action_snooze": "Odložit",
        "bundled_title": "Údržba: {count} úkolů",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Údržba na místě: {place}",
        "place_arrival_message": "Zde je potřeba udělat: {task_list}",
        "quiet_end_title": "{count} připomínek z tichých hodin",
        "digest_title": "Týdenní přehled údržby",
        "digest_message": "{overdue} po termínu, {due_soon} tento týden.",
        "warranty_title": "Záruka brzy vyprší",
        "warranty_message": "{count} objekt(ů) se zárukou končící do {days} dnů: {names}",
        "part_expiry_title": "Dílům končí trvanlivost",
        "part_expiring_message": "Trvanlivost končí do {days} dnů: {names}",
        "part_expired_message": "Prošlé a odebrané ze zásoby: {names}",
        "completed_title": 'Úkol dokončen',
        "completed_message": '{task} pro {object}: {reason}{who}',
        "completed_by": ' — {name}',
        "reason_panel": 'dokončeno v panelu',
        "reason_qr": 'dokončeno skenem QR',
        "reason_nfc": 'dokončeno NFC tagem',
        "reason_button": 'dokončeno přes entitu tlačítka',
        "reason_todo": 'odškrtnuto v seznamu úkolů',
        "reason_voice": 'dokončeno hlasem',
        "reason_notification_action": 'dokončeno z oznámení',
        "reason_shopping_list": 'doplněno z nákupního seznamu',
        "reason_todo_mirror": 'odškrtnuto v zrcadleném seznamu úkolů',
        "reason_service": 'dokončeno automatizací',
        "reason_auto_recovery": 'dokončeno automaticky, senzor se zotavil',
        "reason_auto_entity": 'dokončeno automaticky, entita dosáhla svého stavu',
        "reason_unknown": 'dokončeno',
        "bundled_overdue": "{task} (po termínu)",
        "bundled_due_soon": "{task} (brzy)",
        "bundled_due_today": "{task} (dnes)",
        "bundled_triggered": "{task} (spuštěno)",
        "budget_alert_title": "Upozornění na rozpočet údržby",
        "budget_alert_monthly": "Měsíční rozpočet na {pct}% ({spent} z {budget})",
        "budget_alert_yearly": "Roční rozpočet na {pct}% ({spent} z {budget})",
    },
    "sk": {
        "open_task_link": "Otvoriť úlohu",
        "due_soon_title": "Blíži sa termín údržby",
        "due_soon_message": "{task} pre {object}: termín o {days} dní (termín: {due}).",
        "due_today_title": "Údržba dnes",
        "due_today_message": "{task} pre {object}: termín je dnes.",
        "overdue_title": "Údržba po termíne!",
        "overdue_message": "{task} pre {object} je {days} dní po termíne!",
        "triggered_title": "Údržba spustená",
        "triggered_message": "{task} pre {object} bola spustená údajmi senzora.",
        "action_complete": "Dokončiť",
        "action_skip": "Preskočiť",
        "action_snooze": "Odložiť",
        "bundled_title": "Údržba: úlohy ({count})",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Údržba v mieste {place}",
        "place_arrival_message": "Treba urobiť tu: {task_list}",
        "quiet_end_title": "Pripomienky zadržané počas tichých hodín: {count}",
        "digest_title": "Týždenný súhrn údržby",
        "digest_message": "Po termíne: {overdue}, termín tento týždeň: {due_soon}.",
        "warranty_title": "Záruka čoskoro končí",
        "warranty_message": "Objekty so zárukou končiacou do {days} dní ({count}): {names}",
        "part_expiry_title": "Dielom končí trvanlivosť",
        "part_expiring_message": "Trvanlivosť končí do {days} dní: {names}",
        "part_expired_message": "Po dátume spotreby, odobraté zo zásoby: {names}",
        "completed_title": "Úloha dokončená",
        "completed_message": "{task} pre {object}: {reason}{who}",
        "completed_by": " – urobil(a) {name}",
        "reason_panel": "dokončené v paneli",
        "reason_qr": "dokončené skenom QR",
        "reason_nfc": "dokončené NFC tagom",
        "reason_button": "dokončené entitou tlačidla",
        "reason_todo": "odškrtnuté v zozname úloh",
        "reason_voice": "dokončené hlasom",
        "reason_notification_action": "dokončené z upozornenia",
        "reason_shopping_list": "doplnené z nákupného zoznamu",
        "reason_todo_mirror": "odškrtnuté v zrkadlenom zozname úloh",
        "reason_service": "dokončené automatizáciou",
        "reason_auto_recovery": "automaticky dokončené, senzor sa vrátil do normálu",
        "reason_auto_entity": "automaticky dokončené, entita dosiahla svoj stav",
        "reason_unknown": "dokončené",
        "bundled_overdue": "{task} (po termíne)",
        "bundled_due_soon": "{task} (čoskoro)",
        "bundled_due_today": "{task} (dnes)",
        "bundled_triggered": "{task} (spustené)",
        "budget_alert_title": "Výstraha rozpočtu údržby",
        "budget_alert_monthly": "Mesačný rozpočet na {pct} % ({spent} z {budget})",
        "budget_alert_yearly": "Ročný rozpočet na {pct} % ({spent} z {budget})",
    },
    # v1.4.2: Swedish notifications.
    "sv": {
        "open_task_link": "Öppna uppgiften",
        "due_soon_title": "Underhåll snart",
        "due_soon_message": "{task} för {object} förfaller om {days} dag(ar) (Förfaller: {due}).",
        "due_today_title": "Underhåll i dag",
        "due_today_message": "{task} för {object} förfaller i dag.",
        "overdue_title": "Underhåll försenat!",
        "overdue_message": "{task} för {object} är {days} dag(ar) försenat!",
        "triggered_title": "Underhåll utlöst",
        "triggered_message": "{task} för {object} har utlösts av sensordata.",
        "action_complete": "Slutför",
        "action_skip": "Hoppa över",
        "action_snooze": "Snooza",
        "bundled_title": "Underhåll: {count} uppgifter",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Underhåll på plats: {place}",
        "place_arrival_message": "Att göra här: {task_list}",
        "quiet_end_title": "{count} påminnelser från de tysta timmarna",
        "digest_title": "Veckovis underhållssammanfattning",
        "digest_message": "{overdue} försenade, {due_soon} denna vecka.",
        "warranty_title": "Garantin går snart ut",
        "warranty_message": "{count} objekt med garanti som går ut inom {days} dagar: {names}",
        "part_expiry_title": "Delar går ut",
        "part_expiring_message": "Går ut inom {days} dagar: {names}",
        "part_expired_message": "Utgånget och borttaget ur lagret: {names}",
        "completed_title": 'Uppgift slutförd',
        "completed_message": '{task} för {object}: {reason}{who}',
        "completed_by": ' — av {name}',
        "reason_panel": 'slutförd i panelen',
        "reason_qr": 'slutförd via QR-skanning',
        "reason_nfc": 'slutförd via NFC-tagg',
        "reason_button": 'slutförd via knappentiteten',
        "reason_todo": 'avbockad i att-göra-listan',
        "reason_voice": 'slutförd med rösten',
        "reason_notification_action": 'slutförd från aviseringen',
        "reason_shopping_list": 'påfylld via inköpslistan',
        "reason_todo_mirror": 'avbockad i en speglad att-göra-lista',
        "reason_service": 'slutförd av en automation',
        "reason_auto_recovery": 'slutförd automatiskt, sensorn återhämtade sig',
        "reason_auto_entity": 'slutförd automatiskt, en entitet nådde sitt tillstånd',
        "reason_unknown": 'slutförd',
        "bundled_overdue": "{task} (försenat)",
        "bundled_due_soon": "{task} (snart)",
        "bundled_due_today": "{task} (i dag)",
        "bundled_triggered": "{task} (utlöst)",
        "budget_alert_title": "Varning för underhållsbudget",
        "budget_alert_monthly": "Månadsbudget på {pct}% ({spent} av {budget})",
        "budget_alert_yearly": "Årsbudget på {pct}% ({spent} av {budget})",
    },
    "pt-br": {
        "open_task_link": "Abrir a tarefa",
        "due_soon_title": "Manutenção em breve",
        "due_soon_message": "{task} de {object} vence em {days} dia(s) (vencimento: {due}).",
        "due_today_title": "Manutenção para hoje",
        "due_today_message": "{task} de {object} vence hoje.",
        "overdue_title": "Manutenção atrasada!",
        "overdue_message": "{task} de {object} está {days} dia(s) atrasada!",
        "triggered_title": "Manutenção acionada",
        "triggered_message": "{task} de {object} foi acionada por dados de sensor.",
        "action_complete": "Concluir",
        "action_skip": "Pular",
        "action_snooze": "Adiar",
        "bundled_title": "Manutenção: {count} tarefas",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Manutenção no local: {place}",
        "place_arrival_message": "Pendente aqui: {task_list}",
        "quiet_end_title": "{count} lembretes das horas de silêncio",
        "digest_title": "Resumo semanal de manutenção",
        "digest_message": "{overdue} atrasadas, {due_soon} vencem nesta semana.",
        "warranty_title": "Garantia expirando em breve",
        "warranty_message": "{count} objeto(s) com garantia expirando em {days} dias: {names}",
        "part_expiry_title": "Peças vencendo",
        "part_expiring_message": "Vencem em {days} dias: {names}",
        "part_expired_message": "Vencido e retirado do estoque: {names}",
        "completed_title": 'Tarefa concluída',
        "completed_message": '{task} para {object}: {reason}{who}',
        "completed_by": ' — por {name}',
        "reason_panel": 'concluída no painel',
        "reason_qr": 'concluída por leitura de QR',
        "reason_nfc": 'concluída por tag NFC',
        "reason_button": 'concluída pela entidade de botão',
        "reason_todo": 'marcada na lista de tarefas',
        "reason_voice": 'concluída por voz',
        "reason_notification_action": 'concluída pela notificação',
        "reason_shopping_list": 'reposta pela lista de compras',
        "reason_todo_mirror": 'concluída em uma lista de tarefas espelhada',
        "reason_service": 'concluída por uma automação',
        "reason_auto_recovery": 'concluída automaticamente, o sensor se recuperou',
        "reason_auto_entity": 'concluída automaticamente, uma entidade atingiu seu estado',
        "reason_unknown": 'concluída',
        "bundled_overdue": "{task} (atrasada)",
        "bundled_due_soon": "{task} (em breve)",
        "bundled_due_today": "{task} (hoje)",
        "bundled_triggered": "{task} (acionada)",
        "budget_alert_title": "Alerta de orçamento de manutenção",
        "budget_alert_monthly": "Orçamento mensal em {pct}% ({spent} de {budget})",
        "budget_alert_yearly": "Orçamento anual em {pct}% ({spent} de {budget})",
    },
    "hu": {
        "open_task_link": "Feladat megnyitása",
        "due_soon_title": "Karbantartás hamarosan esedékes",
        "due_soon_message": "{object} – {task} {days} nap múlva esedékes (határidő: {due}).",
        "due_today_title": "Karbantartás ma esedékes",
        "due_today_message": "{object} – {task} ma esedékes.",
        "overdue_title": "Karbantartás lejárt!",
        "overdue_message": "{object} – {task} {days} napja esedékes!",
        "triggered_title": "Karbantartás aktiválódott",
        "triggered_message": "{object} – {task} feladatot érzékelőadatok aktiválták.",
        "action_complete": "Kész",
        "action_skip": "Kihagyás",
        "action_snooze": "Halasztás",
        "bundled_title": "Karbantartás: {count} feladat",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Karbantartás a helyszínen: {place}",
        "place_arrival_message": "Itt esedékes: {task_list}",
        "quiet_end_title": "{count} emlékeztető a csendes órákból",
        "digest_title": "Heti karbantartási összefoglaló",
        "digest_message": "{overdue} lejárt, {due_soon} esedékes ezen a héten.",
        "warranty_title": "Hamarosan lejáró garancia",
        "warranty_message": "{count} objektum garanciája jár le {days} napon belül: {names}",
        "part_expiry_title": "Lejáró alkatrészek",
        "part_expiring_message": "{days} napon belül lejár: {names}",
        "part_expired_message": "Lejárt, levéve a készletről: {names}",
        "completed_title": 'Feladat elvégezve',
        "completed_message": '{task} ({object}): {reason}{who}',
        "completed_by": ' — {name}',
        "reason_panel": 'a panelen elvégezve',
        "reason_qr": 'QR-beolvasással elvégezve',
        "reason_nfc": 'NFC-címkével elvégezve',
        "reason_button": 'a gomb-entitáson keresztül elvégezve',
        "reason_todo": 'kipipálva a teendőlistán',
        "reason_voice": 'hanggal elvégezve',
        "reason_notification_action": 'az értesítésből elvégezve',
        "reason_shopping_list": 'a bevásárlólistáról feltöltve',
        "reason_todo_mirror": 'kipipálva egy tükrözött teendőlistán',
        "reason_service": 'automatizálás végezte el',
        "reason_auto_recovery": 'automatikusan elvégezve, az érzékelő helyreállt',
        "reason_auto_entity": 'automatikusan elvégezve, egy entitás elérte az állapotát',
        "reason_unknown": 'elvégezve',
        "bundled_overdue": "{task} (lejárt)",
        "bundled_due_soon": "{task} (hamarosan)",
        "bundled_due_today": "{task} (ma)",
        "bundled_triggered": "{task} (aktiválva)",
        "budget_alert_title": "Karbantartási keret figyelmeztetés",
        "budget_alert_monthly": "Havi keret {pct}%-on ({spent} / {budget})",
        "budget_alert_yearly": "Éves keret {pct}%-on ({spent} / {budget})",
    },
    "ko": {
        "open_task_link": "작업 열기",
        "due_soon_title": "곧 예정된 유지보수",
        "due_soon_message": "{object}의 {task}이(가) {days}일 후 예정입니다 (기한: {due}).",
        "due_today_title": "오늘 예정된 유지보수",
        "due_today_message": "{object}의 {task}이(가) 오늘 예정입니다.",
        "overdue_title": "유지보수 기한 초과!",
        "overdue_message": "{object}의 {task}이(가) {days}일 지났습니다!",
        "triggered_title": "유지보수 트리거됨",
        "triggered_message": "{object}의 {task}이(가) 센서 데이터로 트리거되었습니다.",
        "action_complete": "완료",
        "action_skip": "건너뛰기",
        "action_snooze": "미루기",
        "bundled_title": "유지보수: 작업 {count}개",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "현장 유지보수: {place}",
        "place_arrival_message": "여기서 할 일: {task_list}",
        "quiet_end_title": "방해 금지 시간 동안 쌓인 알림 {count}건",
        "digest_title": "주간 유지보수 요약",
        "digest_message": "기한 초과 {overdue}건, 이번 주 예정 {due_soon}건.",
        "warranty_title": "보증 기간 만료 임박",
        "warranty_message": "{days}일 이내에 보증이 만료되는 객체 {count}개: {names}",
        "part_expiry_title": "부품 유효기한",
        "part_expiring_message": "{days}일 이내 만료: {names}",
        "part_expired_message": "만료되어 재고에서 제외: {names}",
        "completed_title": '작업 완료',
        "completed_message": '{object}의 {task}: {reason}{who}',
        "completed_by": ' — {name}',
        "reason_panel": '패널에서 완료',
        "reason_qr": 'QR 스캔으로 완료',
        "reason_nfc": 'NFC 태그로 완료',
        "reason_button": '버튼 엔티티로 완료',
        "reason_todo": '할 일 목록에서 체크',
        "reason_voice": '음성으로 완료',
        "reason_notification_action": '알림에서 완료',
        "reason_shopping_list": '쇼핑 목록에서 보충',
        "reason_todo_mirror": '미러링된 할 일 목록에서 완료',
        "reason_service": '자동화가 완료',
        "reason_auto_recovery": '센서 복구로 자동 완료',
        "reason_auto_entity": '엔티티가 지정된 상태가 되어 자동 완료',
        "reason_unknown": '완료',
        "bundled_overdue": "{task} (기한 초과)",
        "bundled_due_soon": "{task} (곧 예정)",
        "bundled_due_today": "{task} (오늘)",
        "bundled_triggered": "{task} (트리거됨)",
        "budget_alert_title": "유지보수 예산 경고",
        "budget_alert_monthly": "월 예산 {pct}% 사용 ({budget} 중 {spent})",
        "budget_alert_yearly": "연 예산 {pct}% 사용 ({budget} 중 {spent})",
    },
    "tr": {
        "open_task_link": "Görevi aç",
        "due_soon_title": "Bakım zamanı yaklaşıyor",
        "due_soon_message": "{object} için {task}, {days} gün içinde yapılmalı (Tarih: {due}).",
        "due_today_title": "Bakım bugün",
        "due_today_message": "{object} için {task} bugün yapılmalı.",
        "overdue_title": "Bakım gecikti!",
        "overdue_message": "{object} için {task}, {days} gün gecikti!",
        "triggered_title": "Bakım tetiklendi",
        "triggered_message": "{object} için {task}, sensör verileriyle tetiklendi.",
        "action_complete": "Tamamla",
        "action_skip": "Atla",
        "action_snooze": "Ertele",
        "bundled_title": "Bakım: {count} görev",
        "bundled_message": "{object}: {task_list}",
        "place_arrival_title": "Yerinde bakım: {place}",
        "place_arrival_message": "Burada yapılacaklar: {task_list}",
        "quiet_end_title": "Sessiz saatlerden {count} hatırlatma",
        "digest_title": "Haftalık bakım özeti",
        "digest_message": "{overdue} gecikmiş, {due_soon} bu hafta yapılacak.",
        "warranty_title": "Garanti yakında sona eriyor",
        "warranty_message": "{days} gün içinde garantisi sona erecek {count} nesne: {names}",
        "part_expiry_title": "Süresi dolan parçalar",
        "part_expiring_message": "{days} gün içinde süresi doluyor: {names}",
        "part_expired_message": "Süresi doldu ve stoktan çıkarıldı: {names}",
        "completed_title": 'Görev tamamlandı',
        "completed_message": '{object} için {task}: {reason}{who}',
        "completed_by": ' — {name} tarafından',
        "reason_panel": 'panelde tamamlandı',
        "reason_qr": 'QR taramayla tamamlandı',
        "reason_nfc": 'NFC etiketiyle tamamlandı',
        "reason_button": 'düğme varlığıyla tamamlandı',
        "reason_todo": 'yapılacaklar listesinde işaretlendi',
        "reason_voice": 'sesle tamamlandı',
        "reason_notification_action": 'bildirimden tamamlandı',
        "reason_shopping_list": 'alışveriş listesinden yenilendi',
        "reason_todo_mirror": 'yansıtılmış bir yapılacaklar listesinde tamamlandı',
        "reason_service": 'bir otomasyon tarafından tamamlandı',
        "reason_auto_recovery": 'otomatik tamamlandı, sensör toparlandı',
        "reason_auto_entity": 'otomatik tamamlandı, bir varlık durumuna ulaştı',
        "reason_unknown": 'tamamlandı',
        "bundled_overdue": "{task} (gecikmiş)",
        "bundled_due_soon": "{task} (yaklaşıyor)",
        "bundled_due_today": "{task} (bugün)",
        "bundled_triggered": "{task} (tetiklendi)",
        "budget_alert_title": "Bakım bütçesi uyarısı",
        "budget_alert_monthly": "Aylık bütçe %{pct} ({spent} / {budget})",
        "budget_alert_yearly": "Yıllık bütçe %{pct} ({spent} / {budget})",
    },
}


# The line of one task inside a bundled / held-reminder summary, per status
# (unknown statuses read as due soon). The bundle and the quiet-hours summary
# each spelled this map (DRY audit 2026-09-26 B).
_BUNDLED_LINE_KEYS: dict[str, str] = {
    MaintenanceStatus.OVERDUE: "bundled_overdue",
    MaintenanceStatus.DUE_SOON: "bundled_due_soon",
    MaintenanceStatus.TRIGGERED: "bundled_triggered",
}


#: #280 / D#283: the due-soon reminder on the due date itself. It speaks of
#: today ("due in 0 day(s)" before), has a text of its own, and goes out
#: once on the due day whatever the due-soon repeat interval is. Not a
#: status: the task stays due soon until it is overdue.
DUE_TODAY = "due_today"


def reminder_kind(status: Any, days_until_due: int | None) -> str:
    """The kind of text a reminder about ``status`` speaks: ``due_today``
    for a task due soon on its due date, else the status itself."""
    status = str(status or "")
    return DUE_TODAY if status == MaintenanceStatus.DUE_SOON and days_until_due == 0 else status


def _bundled_line(status: Any, lang: str, task_name: str, detail: str | None = None, days_until_due: int | None = None) -> str:
    """One task's line in a bundle / quiet-hours summary; a triggered task's
    detail (#228) follows it."""
    if reminder_kind(status, days_until_due) == DUE_TODAY:
        line = _notif_t("bundled_due_today", lang, task=task_name)
    else:
        line = _notif_t(_BUNDLED_LINE_KEYS.get(str(status or ""), "bundled_due_soon"), lang, task=task_name)
    return f"{line} · {detail}" if detail else line


def days_since_done(task: Mapping[str, Any] | None) -> str:
    """D#282: the whole days since the task was last done, for ``{days_since}``;
    "?" when it never was (or the date cannot be read)."""
    last = (task or {}).get("last_performed")
    try:
        done = date.fromisoformat(str(last)[:10])
    except (TypeError, ValueError):
        return "?"
    return str(max((dt_util.now().date() - done).days, 0))


def task_key_of(entry_id: str, task_id: str) -> str:
    """The per-task key of the daily-limit bookkeeping (status-agnostic)."""
    return f"{entry_id}_{task_id}"


def _service_payload(title: str, message: str, *, tag: str, url: str = PANEL_PATH) -> dict[str, Any]:
    """Notify payload with the deep link doubled into ``url`` (iOS) and
    ``clickAction`` (Android) — five hand-built copies each repeated the
    link string twice."""
    return {
        "title": title,
        "message": message,
        "data": {"tag": tag, "url": url, "clickAction": url},
    }


def build_action_buttons(
    hass: HomeAssistant,
    options: Mapping[str, Any],
    lang: str,
    *,
    entry_id: str | None,
    task_id: str | None,
    skip_allowed: bool,
    complete_allowed: bool = True,
    cycle: str | None = None,
) -> list[dict[str, str]]:
    """The Companion-app action buttons a reminder carries, per the three
    action toggles — translated labels, at most three (Android's cap).

    The one builder behind the status reminder AND the Settings test send
    (which hand-built the same list with hard-coded English labels and
    ignored the per-task skip lock). ``entry_id``/``task_id`` ``None`` = the
    test send: its ids are ``MS_TEST_<VERB>``, which the action listener
    ignores — a tap on a test button must not complete anything. ``hass`` is
    unused today (the caller resolves ``lang``); it keeps the signature in
    step with ``notification_context`` for a future lookup. ``cycle`` (the
    task's ``cycle_token``) rides on each id so the listener can tell a tap
    on an outdated reminder.
    """
    del hass
    is_test = entry_id is None or task_id is None

    def _id(verb: str) -> str:
        return action_id(verb, None, None) if is_test else action_id(verb, entry_id, task_id, cycle)

    actions: list[dict[str, str]] = []
    if options.get(CONF_ACTION_COMPLETE_ENABLED, setting_default(CONF_ACTION_COMPLETE_ENABLED)) and complete_allowed:
        actions.append({"action": _id("COMPLETE"), "title": f"✅ {_notif_t('action_complete', lang)}"})
    if options.get(CONF_ACTION_SKIP_ENABLED, setting_default(CONF_ACTION_SKIP_ENABLED)) and skip_allowed:
        actions.append({"action": _id("SKIP"), "title": f"⏭️ {_notif_t('action_skip', lang)}"})
    if options.get(CONF_ACTION_SNOOZE_ENABLED, setting_default(CONF_ACTION_SNOOZE_ENABLED)):
        actions.append({"action": _id("SNOOZE"), "title": f"\U0001f4a4 {_notif_t('action_snooze', lang)}"})
    return actions[:3]


def _notif_t(key: str, lang: str, **kwargs: str) -> str:
    """Get notification translation string (the shared i18n.format_text —
    values go in verbatim; the brace doubling this copy did put "{{A}}" on
    phones, bug audit 2026-09-26)."""
    return format_text(_NOTIFICATION_STRINGS, lang, key, **kwargs)


def notification_language(hass: HomeAssistant) -> str:
    """#251: the language notifications speak: the setting's, else Home
    Assistant's (``auto``, the default)."""
    chosen = global_option(hass, CONF_NOTIFICATION_LANGUAGE)
    return chosen if chosen in NOTIFICATION_LANGUAGE_NAMES else normalize_language(hass)


_PLACEHOLDER = re.compile(r"\{(\w+)\}")


def own_text_raw(task: Mapping[str, Any] | None, kind: str, field: str) -> str | None:
    """#252: the task's own title or message for one kind of notification as
    written, or None for the standard text."""
    texts = (task or {}).get(CONF_TASK_NOTIFICATION_TEXTS)
    entry = texts.get(kind) if isinstance(texts, Mapping) else None
    text = entry.get(field) if isinstance(entry, Mapping) else None
    return text if isinstance(text, str) and text.strip() else None


def fill_placeholders(text: str, kind: str, values: Mapping[str, str]) -> str:
    """An own text with the kind's placeholders filled. Anything else ("{x}",
    a lone brace) stays as written. Not ``str.format``: that reads
    attributes ("{task.__class__}") and refuses a stray brace."""
    known = NOTIFICATION_TEXT_PLACEHOLDERS.get(kind, ())
    return _PLACEHOLDER.sub(lambda m: values[m.group(1)] if m.group(1) in known and m.group(1) in values else m.group(0), text)


#: What went out about a task: how many reminders went out or were held
#: for quiet hours in this process, its status stamps, its held
#: reminders, and how many pushes went out under the task's own tag
#: (NotificationManager.sent_marks).
SentMarks = tuple[int, tuple[object, ...], tuple[object, ...], int]


def own_text(task: Mapping[str, Any] | None, kind: str, field: str, values: Mapping[str, str]) -> str | None:
    """The task's own title or message, filled, or None for the standard text:
    also when its placeholders fill to nothing ("{detail}" while the trigger
    has no detail sent a push without a text; bug audit 2026-11-08, N8-4)."""
    raw = own_text_raw(task, kind, field)
    filled = fill_placeholders(raw, kind, values) if raw else ""
    return filled if filled.strip() else None


async def get_user_notify_services(hass: HomeAssistant, user_id: str) -> list[str]:
    """Find all notify services for a user via mobile_app config entries.

    Discovery strategy:
    1. Find mobile_app config entries whose data contains matching user_id
    2. Look up associated devices in the device registry
    3. Find corresponding notify.mobile_app_* services
    4. Return list of service names
    """
    device_reg = dr.async_get(hass)
    services: list[str] = []
    seen: set[str] = set()

    # Find mobile_app config entries for this user
    for entry in hass.config_entries.async_entries("mobile_app"):
        if entry.data.get("user_id") != user_id:
            continue

        # mobile_app registers its notify service as ``notify.mobile_app_<slug>``
        # where <slug> = slugify(device name): the legacy notify platform
        # slugifies each target, and mobile_app's target is
        # ``entry.data[ATTR_DEVICE_NAME]`` ("device_name"). The previous code
        # used the device IDENTIFIER (a webhook UUID) instead, so the lookup
        # never matched and user notifications silently fell back to the global
        # service (#75). Use the entry's device_name (authoritative), plus the
        # device-registry names as a safety net (older entries without
        # device_name, or a device the user renamed).
        candidate_names: set[str] = {entry.data.get("device_name") or ""}
        for device in dr.async_entries_for_config_entry(device_reg, entry.entry_id):
            candidate_names.add(device.name_by_user or "")
            candidate_names.add(device.name or "")

        for name in candidate_names:
            if not name:
                continue
            service = f"mobile_app_{slugify(name)}"
            if service in seen or not hass.services.has_service("notify", service):
                continue
            seen.add(service)
            services.append(f"notify.{service}")
            _LOGGER.debug("Found notify service notify.%s for user %s", service, user_id)

    return services


def _notify_leaves(hass: HomeAssistant, service: str, depth: int = 0) -> list[str]:
    """The notify services behind ``service``: the members of a notify group
    (nested ones too), else the service itself. Home Assistant's group
    platform keeps the members on its service object; a group that cannot be
    read stands for itself."""
    domain, _, name = service.partition(".")
    if domain != "notify" or not name:
        return []
    members: list[str] | None = None
    if depth < 3 and not name.startswith("mobile_app_"):
        try:
            for platform in (hass.data.get("notify_services") or {}).get("group") or []:
                if getattr(platform, "_service_name", None) == name:
                    members = [str(m.get("action") or m.get("service")) for m in getattr(platform, "entities", None) or [] if isinstance(m, dict)]
                    break
        except Exception:  # another core's internals: no members, no dismissal
            _LOGGER.debug("Notify group %s unreadable", service, exc_info=True)
    if members is None:
        return [service]
    return [leaf for member in members for leaf in _notify_leaves(hass, f"notify.{member}", depth + 1)]


def _companion_phones(hass: HomeAssistant, service: str) -> list[str]:
    """The Companion phones (``notify.mobile_app_*``) behind ``service``: the
    service itself when it is one, else the phones among the members of a
    notify group."""
    return [leaf for leaf in _notify_leaves(hass, service) if _is_phone(hass, leaf)]


def persistent_notification_id(tag: str) -> str:
    """A reminder's persistent-notification id, from its tag: a newer one
    about the same task replaces it, and the task's end dismisses it. The
    send and the dismissal each spelled it (DRY audit 2026-10-30, BR6-B13)."""
    return f"{DOMAIN}_{tag}"


def _is_phone(hass: HomeAssistant, service: str) -> bool:
    name = service.partition(".")[2]
    return name.startswith("mobile_app_") and hass.services.has_service("notify", name)


async def async_dispatch_notify(
    hass: HomeAssistant,
    target: str,
    service_data: dict[str, Any],
    *,
    blocking: bool = False,
) -> bool:
    """Send ``service_data`` to a notify target, handling both notify models.

    - A legacy notify *service* (``notify.mobile_app_<slug>``, a notify group, …)
      is called directly and carries the full payload — action buttons, tag, url.
    - A notify *entity* (the newer model — many single devices live only here)
      has no callable per-name service; it's reached via ``notify.send_message``
      with ``entity_id``, which carries only ``message`` + ``title`` (the entity
      model can't take ``data``, so action buttons / tag / url are dropped).

    Returns True if a target was dispatched, False if neither a service nor an
    entity by that name exists. Exceptions are left for the caller to handle.
    """
    domain, _, name = target.partition(".")
    if not name:
        _LOGGER.warning("Invalid notify target: %s", target)
        return False
    # #159: a persistent notification renders Markdown but never surfaces
    # data.url (the payload's deep link) — append it as a tappable line.
    if name == "persistent_notification":
        url = (service_data.get("data") or {}).get("url")
        msg = service_data.get("message", "")
        if url and "](" not in msg:
            link_text = _notif_t("open_task_link", notification_language(hass))
            service_data = {**service_data, "message": f"{msg}\n\n[{link_text}]({url})"}
        # The reminder's tag as its id: a newer reminder about the same task
        # replaces the older one, as on a phone — every repeat added one
        # more card (bug audit 2026-10-16, N8).
        tag = (service_data.get("data") or {}).get("tag")
        if tag:
            service_data = {**service_data, "data": {**(service_data.get("data") or {}), "notification_id": persistent_notification_id(tag)}}
    if hass.services.has_service(domain, name):
        await hass.services.async_call(domain, name, service_data, blocking=blocking)
        return True
    if hass.states.get(target) is not None:
        await hass.services.async_call(
            "notify",
            "send_message",
            {
                "entity_id": target,
                "title": service_data.get("title", ""),
                "message": service_data.get("message", ""),
            },
            blocking=blocking,
        )
        return True
    _LOGGER.warning("Notify target not found (no service or entity): %s", target)
    return False


# Per-status config mapping
# The per-status repeat interval (hours; 0 = notify once) — defaults live in
# the settings registry. The enabled toggles are STATUS_ENABLED_KEYS
# (notification_gates), shared with the per-task gate.
_STATUS_INTERVAL_KEYS: dict[str, str] = {
    MaintenanceStatus.DUE_SOON: CONF_NOTIFY_DUE_SOON_INTERVAL,
    MaintenanceStatus.OVERDUE: CONF_NOTIFY_OVERDUE_INTERVAL,
    MaintenanceStatus.TRIGGERED: CONF_NOTIFY_TRIGGERED_INTERVAL,
}


def notification_key(entry_id: str, task_id: str, status: str) -> str:
    """The manager's bookkeeping key for one task's status reminder — the
    ``_last_notified`` stamp and the snooze both live under it (was spelled
    out as an f-string at eight call sites)."""
    return f"{entry_id}_{task_id}_{status}"


# What kind of push about a task is on the phones (NotificationManager._on_phones).
ON_PHONES_STATUS = "status"
ON_PHONES_LEAD = "lead"


class NotificationManager:
    """Manages maintenance notifications and reminders."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the notification manager."""
        self.hass = hass
        self._last_notified: dict[str, datetime] = {}
        self._snoozed_until: dict[str, datetime] = {}
        self._daily_count: int = 0
        # Tasks already logged as having nobody to tell (N11: once, not on
        # every refresh).
        self._no_target_warned: set[str] = set()
        # Daily-limit fairness (2026-09-13): which tasks got a message today,
        # which were turned away today (limit / reserve / hold), and which
        # were turned away YESTERDAY and never served — those go first today.
        # Keyed by "<entry_id>_<task_id>"; a bundle marks every member.
        self._served_today: set[str] = set()
        self._deferred_today: set[str] = set()
        self._starved: set[str] = set()
        # The tasks with a push of their own (the task's tag) on the phones,
        # and its kind: ON_PHONES_STATUS (due soon, overdue, triggered) or
        # ON_PHONES_LEAD (due in N days). Persisted, so the push still leaves
        # once the task needs no doing after a reload or a restart (DRY audit
        # 2026-10-30, BR6-A1).
        self._on_phones: dict[str, str] = {}
        # The pushes that are about several tasks (an object's bundle, the
        # quiet-hours summary): tag → the tasks it lists and the services
        # it went to. It leaves once none of them needs doing any more;
        # nothing took it back, and "3 tasks need attention on Pool"
        # stayed after all three were done (bug audit 2026-11-08, N8-7).
        self._group_pushes: dict[str, dict[str, list[str]]] = {}
        # Per task, how many reminders went out or were held in this
        # process (sent_marks; not persisted, compared within one action).
        self._sent_seq: dict[str, int] = {}
        # Per task, how many pushes went out under its own tag: only such
        # a push replaces the one standing on the phones. A reminder held
        # for quiet hours and one sent in a bundle do not (audit
        # 2026-11-14, N9-1).
        self._pushed_seq: dict[str, int] = {}
        # Per task, the services its last push went to. Not kept across a
        # restart: it is read in the moment after a completion's refresh
        # sent one (clear_and_dismiss).
        self._pushed_to: dict[str, tuple[str, ...]] = {}
        # Reminders that fell into quiet hours: key → the facts needed for the
        # one summary that goes out when the quiet hours end.
        self._quiet_held: dict[str, dict[str, Any]] = {}
        # The quiet-hours skip is logged once per quiet period, not per refresh.
        self._quiet_logged_for: str | None = None
        self._store: Store[dict[str, Any]] = Store(hass, STATE_STORE_VERSION, STATE_STORE_KEY)
        # Bug audit 2026-09-12: lead reminders run from the 08:00 tick AND a
        # noon retry (for quiet windows ending after 08:00) - this is the
        # per-day dedup the retry relies on: (entry, task, lead) -> ISO day.
        self._lead_sent: dict[str, str] = {}
        # #280 / D#283: the tasks reminded on their due date (task key → ISO
        # day): the due-today reminder goes out once per due day, by the
        # status path, a bundle, the quiet-hours summary or a lead of 0 days.
        self._due_today_sent: dict[str, str] = {}
        # Entries whose startup seed already ran this process. The manager
        # outlives every object-entry reload (each task edit reloads its
        # entry and hands the coordinator an empty _previous_statuses), and
        # re-seeding on every reload marked never-sent notifications as sent.
        self._seeded_entries: set[str] = set()
        # The previous process's bookkeeping was loaded: its stamps say what
        # was sent, so nothing is seeded (bug audit 2026-10-17, N-5).
        self._restored = False
        self._daily_reset_date: date | None = None
        # Tracks the last-known state of the "configured notify service missing"
        # repair issue. None = not yet reconciled this process; the first
        # ``async_verify_configured_service`` call forces a registry sync so a
        # stale issue persisted from a previous run is cleared on restart.
        self._notify_issue_active: bool | None = None

    @property
    def _global_options(self) -> Mapping[str, Any]:
        """Get global options from the global config entry."""
        return get_global_options(self.hass)

    def reminder_due(self, entry_id: str, task_id: str, status: str, days_until_due: int | None = None) -> bool:
        """Whether the task's ``status`` reminder would go out now (never
        sent, or its repeat interval elapsed, or it is due today and was not
        reminded today) — for counting a bundle."""
        return self._status_due(notification_key(entry_id, task_id, status), self._get_interval_hours(status)) or self._due_today_pending(
            entry_id, task_id, status, days_until_due
        )

    def _due_today_pending(self, entry_id: str, task_id: str, status: Any, days_until_due: int | None) -> bool:
        """#280 / D#283: the task is due soon on its due date and nothing
        reminded of it today — the due-today reminder goes out whatever the
        due-soon repeat interval says (with "notify once", or every three
        days, the due date itself passed without a word)."""
        return reminder_kind(status, days_until_due) == DUE_TODAY and self._due_today_sent.get(task_key_of(entry_id, task_id)) != dt_util.now().date().isoformat()

    def _note_due_today(self, entry_id: str, task_id: str) -> None:
        """The task was reminded on its due date (see ``_due_today_sent``)."""
        today = dt_util.now().date().isoformat()
        # Only today's marks count; yesterday's are dead weight.
        self._due_today_sent = {k: d for k, d in self._due_today_sent.items() if d == today}
        self._due_today_sent[task_key_of(entry_id, task_id)] = today
        self._dirty()

    def _status_due(self, key: str, interval_hours: int) -> bool:
        """Whether a status notification for ``key`` is due now: never sent,
        or the repeat interval has elapsed. A "notify once" status (interval
        0) that was sent is not due again while the task stays in it; once
        the task left the status (``rearm_left_statuses``) it is due again
        after ``_REARM_MIN_SECONDS``."""
        last = self._last_notified.get(key)
        if last is None:
            return True
        if last == _SENT_ONCE:
            return False
        min_seconds = interval_hours * 3600 if interval_hours > 0 else _REARM_MIN_SECONDS
        return _elapsed_seconds(last) >= min_seconds

    def rearm_left_statuses(self, entry_id: str, task_id: str, current_status: str | None) -> None:
        """Re-arm the "notify once" stamps of the statuses the task is no
        longer in. Checked on every refresh (not on the transition), so a
        status left while Home Assistant was down re-arms too."""
        changed = False
        for status in NOTIFIABLE_STATUSES:
            if status == current_status:
                continue
            key = notification_key(entry_id, task_id, status)
            if self._last_notified.get(key) == _SENT_ONCE:
                self._last_notified[key] = dt_util.now()
                changed = True
            # A reminder held for the quiet-hours summary is stale once the
            # task left that status (postponed, completed from elsewhere,
            # the sensor recovered): the morning summary announced "overdue"
            # for a task that no longer was (bug audit 2026-09-27).
            if self._quiet_held.pop(key, None) is not None:
                changed = True
        if changed:
            self._dirty()

    def _stamp_status_sent(self, key: str, interval_hours: int) -> None:
        self._last_notified[key] = _SENT_ONCE if interval_hours == 0 else dt_util.now()
        self._dirty()

    def _rate_limited(self, key: str, min_seconds: float) -> bool:
        """True when ``key`` fired less than ``min_seconds`` ago.

        The _SENT_ONCE sentinel never blocks here — only the status-change
        path stores it, with its own interval-hours semantics. Extracted from
        the bundle/budget copies of the elapsed check."""
        last = self._last_notified.get(key)
        if last is None or last == _SENT_ONCE:
            return False
        return _elapsed_seconds(last) < min_seconds

    async def _resolve_and_send(
        self,
        responsible_user_id: str | None,
        *,
        title: str,
        message: str,
        entry_id: str,
        task_id: str,
        context: Mapping[str, Any],
        self_completing: bool = False,
    ) -> bool:
        """Resolve targets (per-user services, else the global service) and
        fan the notification out; True when at least one send succeeded.
        ``self_completing``: the task completes itself (D#250), its push
        carries no Complete and no Skip.

        The status-change and lead-reminder paths carried drifting copies of
        this block — one logged the per-user fallback, the other was silent.
        Without a responsible person, a task shared with people reaches each
        of their phones (discussion #110: "shared, no rotation" notified
        only the global service, so one partner never heard of it).
        """
        user_ids = [responsible_user_id] if responsible_user_id else task_user_ids(self._task_config(entry_id, task_id))
        target_services = await self._user_services(user_ids)
        if user_ids:
            _LOGGER.debug("Notification for users %s goes to %s", user_ids, target_services or "the global service")
        if not target_services and self.notify_service:
            target_services = [self.notify_service]
        if not target_services:
            if self.event_only:
                # #173: "only fire the event" needs no notify service — the
                # automation IS the delivery. One event, empty target.
                target_services = [""]
            else:
                # Once per task and run: per-person routing without a
                # household service logged this on every refresh for every
                # unassigned task (bug audit 2026-10-16, N11).
                tkey = task_key_of(entry_id, task_id)
                if tkey not in self._no_target_warned:
                    self._no_target_warned.add(tkey)
                    _LOGGER.warning("No notification target for %s: nobody responsible has a phone and no household service is set", task_id)
                return False

        success = False
        for service in target_services:
            if await self._async_send_notification_to_service(
                service=service,
                title=title,
                message=message,
                entry_id=entry_id,
                task_id=task_id,
                context=context,
                self_completing=self_completing,
            ):
                success = True
        if success:
            self._pushed_to[task_key_of(entry_id, task_id)] = tuple(service for service in target_services if service)
        return success

    @property
    def _lang(self) -> str:
        """The notification language as a table key (#251: the setting's,
        else Home Assistant's)."""
        return notification_language(self.hass)

    def _skip_allowed(self, entry_id: str, task_id: str) -> bool:
        """#150: a skip-locked task gets no "Skip" action button — the tap
        could only fail in the action handler (bug review 2026-09-04).
        Unknown entries/tasks keep the button (nothing to check against)."""
        return self._task_config(entry_id, task_id).get("allow_skip") is not False

    def _complete_allowed(self, entry_id: str, task_id: str) -> bool:
        """A "Complete" button the action handler would refuse is not offered
        (audit 2026-09-29): the tap only logged the refusal. The coordinator
        says what ``complete_maintenance`` refuses from the button
        (``unattended_refusal``): a task only a tag scan may complete, one that
        demands details its prefill does not hold (#233), one that is not
        active, and one whose completion window has not opened yet (a
        lead-time reminder). Unknown entries or tasks keep the button."""
        entry = self.hass.config_entries.async_get_entry(entry_id)
        coordinator = getattr(getattr(entry, "runtime_data", None), "coordinator", None)
        if coordinator is None:
            return True
        return not isinstance(coordinator.unattended_refusal(task_id, source="notification_action"), str)

    def _cycle_token(self, entry_id: str, task_id: str) -> str | None:
        """The task's current ``cycle_token`` (``None`` when it is unknown)."""
        entry = self.hass.config_entries.async_get_entry(entry_id)
        coordinator = getattr(getattr(entry, "runtime_data", None), "coordinator", None)
        if coordinator is None:
            return None
        task = coordinator.merged_task(task_id)
        return cycle_token(task.get("history")) if task else None

    def _held_still_current(self, facts: Mapping[str, Any]) -> bool:
        """Whether a reminder quiet hours held is still one to send: the
        task's gates pass and it is still in a status worth a reminder."""
        entry_id, task_id = str(facts.get("entry_id") or ""), str(facts.get("task_id") or "")
        if not entry_id or not task_id:
            return True
        entry = self.hass.config_entries.async_get_entry(entry_id)
        if entry is None or task_id not in (entry.data.get(CONF_TASKS) or {}):
            return False
        live = task_results_of(entry).get(task_id)
        status = str(live.status) if live is not None and live.status else str(facts.get("status"))
        if status not in STATUS_ENABLED_KEYS:
            return False
        return bool(task_may_notify(self.hass, entry_id, task_id, status, self._task_config(entry_id, task_id), kind=KIND_STATUS, manager=self))

    def _trigger_detail(self, status: Any, entry_id: Any, task_id: Any, task_data: Mapping[str, Any] | None = None) -> str | None:
        """#228: what a TRIGGERED task's trigger is about (its detail
        attribute's value), for its reminder; None for any other status."""
        if str(status or "") != MaintenanceStatus.TRIGGERED or not entry_id or not task_id:
            return None

        cfg = task_data if task_data is not None else self._task_config(str(entry_id), str(task_id))
        return trigger_detail(self.hass, cfg.get("trigger_config"), self._lang)

    def _task_config(self, entry_id: str, task_id: str) -> Mapping[str, Any]:
        """The task's static config dict (``entry.data``) — carries the flags
        the computed coordinator payload drops (``notify_enabled``,
        ``allow_skip``). Empty for an unknown entry/task."""
        entry = self.hass.config_entries.async_get_entry(entry_id)
        if entry is None:
            return {}
        task: Mapping[str, Any] = (entry.data.get(CONF_TASKS) or {}).get(task_id) or {}
        return task

    def _with_last_done(self, entry_id: str, task_id: str, task: Mapping[str, Any]) -> Mapping[str, Any]:
        """``task`` with the day it was last done as the Store keeps it, for
        ``{days_since}``. A completion writes that day to the Store only;
        ``entry.data`` holds at most the copy the task dialog saved last, so
        the text read "?" or counted on from the dialog's last save (bug
        review 2026-12-05, N10-1)."""
        entry = self.hass.config_entries.async_get_entry(entry_id)
        store = store_of(entry) if entry is not None else None
        state = store.get_task_state(task_id) if store is not None else {}
        return {**task, "last_performed": state["last_performed"]} if "last_performed" in state else task

    async def _user_services(self, user_ids: Iterable[str]) -> list[str]:
        """Every notify service of these users' phones, each once."""
        services: list[str] = []
        for user_id in user_ids:
            found = await get_user_notify_services(self.hass, user_id)
            if not found:
                _LOGGER.debug("User %s has no notification services", user_id)
            services.extend(s for s in found if s not in services)
        return services

    def _opt(self, key: str) -> Any:
        """A global setting, or its registry default when unset."""
        return global_option(self.hass, key)

    @property
    def enabled(self) -> bool:
        """Check if notifications are globally enabled."""
        return bool(self._opt(CONF_NOTIFICATIONS_ENABLED))

    @property
    def notify_service(self) -> str:
        """Get the configured notify service."""
        return str(self._opt(CONF_NOTIFY_SERVICE))

    @property
    def _has_target(self) -> bool:
        """A send has somewhere to go: a notify service, or event-only mode
        (#173), where the event itself is the delivery."""
        return bool(self.notify_service) or self.event_only

    @property
    def can_bundle(self) -> bool:
        """A bundle is one message for a whole object, sent to the household
        target. Without one (every reminder goes to the people's own phones)
        the tasks go out one by one, each to whoever it is meant for."""
        return self._has_target

    @property
    def event_only(self) -> bool:
        """#165/#173: the user routes every notification through the event."""
        return bool(self._opt(CONF_NOTIFY_EVENT_ONLY))

    @property
    def title_style(self) -> str:
        """v1.4.0 (#44): how to format the notification title.

        Returns one of "default" / "object_name" / "task_name". Defaults to
        "default" so existing installs see no behaviour change. Defensive
        against a partially-initialised manager (some unit tests construct
        NotificationManager via __new__ without setting `hass`).
        """
        fallback = str(setting_default(CONF_NOTIFICATION_TITLE_STYLE))
        try:
            raw = str(self._opt(CONF_NOTIFICATION_TITLE_STYLE))
        except AttributeError:
            return fallback
        if raw not in NOTIFICATION_TITLE_STYLES:
            return fallback
        return raw

    def _configured_service_exists(self, service: str) -> bool:
        """Return True if the configured notify target exists right now.

        Either a registered ``notify.<name>`` service (legacy: mobile_app,
        notify groups) OR a notify *entity* (newer model, sent via
        ``notify.send_message``). Otherwise the repair issue would false-fire on
        a perfectly valid entity target.
        """
        domain, _, name = service.partition(".")
        if not name:
            return False
        if self.hass.services.has_service(domain, name):
            return True
        return self.hass.states.get(service) is not None

    @callback
    def async_verify_configured_service(self) -> None:
        """Raise/clear a repair issue when the configured notify service is gone.

        Notifications are sent with ``blocking=False``, so a configured service
        that no longer exists (renamed mobile app, removed notify group, …) fails
        *silently*. This surfaces that as a Home Assistant repair issue instead.

        Transition-gated and idempotent: cheap to call on every send attempt, on
        global-options changes, and once HA has started. Scope is deliberately the
        **top-level** configured service only — a broken member *inside* a notify
        group is invisible from here (HA dispatches to the working members and only
        logs the bad one in its own system log), so we never flag, nor false-alarm
        on, that case.
        """
        service = self.notify_service
        # Event-only delivery never calls the service, so a stale name is
        # not a fault to repair (bug audit 2026-09-12).
        missing = bool(service) and self.enabled and not self.event_only and not self._configured_service_exists(service)
        # None (first call) never equals a bool, so the registry is reconciled
        # once at startup — clearing any issue persisted from a previous run.
        if missing == self._notify_issue_active:
            return
        self._notify_issue_active = missing
        if missing:
            _LOGGER.warning(
                "Configured notify service '%s' is not available — notifications will silently fail; raising a repair issue",
                service,
            )
            ir.async_create_issue(
                self.hass,
                DOMAIN,
                _NOTIFY_SERVICE_MISSING_ISSUE_ID,
                is_fixable=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key="notify_service_missing",
                translation_placeholders={"service": service},
            )
        else:
            ir.async_delete_issue(self.hass, DOMAIN, _NOTIFY_SERVICE_MISSING_ISSUE_ID)

    def _is_status_enabled(self, status: str) -> bool:
        """Check if notifications for this specific status are enabled."""
        return status_reminder_enabled(self._global_options, status)

    def _get_interval_hours(self, status: str) -> int:
        """Get repeat interval for a status. 0 = single notification."""
        key = _STATUS_INTERVAL_KEYS.get(status, CONF_NOTIFY_DUE_SOON_INTERVAL)
        return int(self._opt(key))

    def _quiet_window(self, day: date) -> tuple[time, time] | None:
        """The quiet hours of ``day``: when its evening starts and when its
        morning ends (an overnight window), or the one stretch of a
        same-day window. D#277: the days picked as the weekend have their
        own, so Friday night ends on Saturday at the weekend's end. None
        when the times cannot be read."""
        start_key, end_key = self._quiet_keys(day)
        try:
            return time.fromisoformat(self._opt(start_key)), time.fromisoformat(self._opt(end_key))
        except (ValueError, TypeError):
            return None

    def _quiet_keys(self, day: date) -> tuple[str, str]:
        """The settings holding ``day``'s quiet start and end (D#277)."""
        weekend = bool(self._opt(CONF_QUIET_HOURS_WEEKEND_ENABLED)) and day.weekday() in (self._opt(CONF_QUIET_HOURS_WEEKEND_DAYS) or ())
        if weekend:
            return CONF_QUIET_HOURS_WEEKEND_START, CONF_QUIET_HOURS_WEEKEND_END
        return CONF_QUIET_HOURS_START, CONF_QUIET_HOURS_END

    def _is_quiet_hours(self) -> bool:
        """Check if current time is in quiet hours."""
        # Quiet hours default: enabled (matches config flow)
        if not self._opt(CONF_QUIET_HOURS_ENABLED):
            return False
        current = dt_util.now()
        window = self._quiet_window(current.date())
        if window is None:
            return False
        start, end = window
        now = current.time()

        if start <= end:
            if start <= now <= end:
                return True
            # Today's own window is one stretch within the day (other hours
            # on some days, with a start after midnight: Friday 22:00 to
            # 08:00, Saturday 01:00 to 10:00). Yesterday's overnight window
            # still runs to its own end: Saturday 00:30 was not quiet, and
            # the refresh just after midnight sent what the evening had held
            # (bug review 2026-12-05, N10-6).
            before = self._quiet_window((current - timedelta(days=1)).date())
            return before is not None and before[0] > before[1] and now <= before[1]
        # Overnight quiet hours (e.g., 22:00 - 08:00)
        return now >= start or now <= end

    def _check_daily_limit(self) -> bool:
        """Check if daily notification limit has been reached."""
        self._roll_day()
        max_per_day = self._opt(CONF_MAX_NOTIFICATIONS_PER_DAY)
        if max_per_day > 0 and self._daily_count >= max_per_day:
            _LOGGER.debug("Daily notification limit reached (%s/%s)", self._daily_count, max_per_day)
            return False
        return True

    def _roll_day(self) -> None:
        """Reset the daily counter at the first check of a new day; whoever was
        turned away yesterday and never served becomes today's ``_starved``."""
        today = dt_util.now().date()
        if self._daily_reset_date == today:
            return
        self._starved = {k for k in self._deferred_today if k not in self._served_today}
        self._deferred_today.clear()
        self._served_today.clear()
        self._daily_count = 0
        self._daily_reset_date = today
        self._dirty()

    # ── persistence ──────────────────────────────────────────────────────

    async def async_load(self) -> None:
        """Restore the bookkeeping saved by the previous process."""
        raw = await self._store.async_load()
        if not isinstance(raw, dict):
            return
        self._restored = True

        def _dt(value: Any) -> datetime | None:
            if value == "once":
                return _SENT_ONCE
            parsed = dt_util.parse_datetime(value) if isinstance(value, str) else None
            return parsed

        for key, value in (raw.get("last_notified") or {}).items():
            parsed = _dt(value)
            if parsed is not None:
                self._last_notified[str(key)] = parsed
        for key, value in (raw.get("snoozed_until") or {}).items():
            parsed = _dt(value)
            if parsed is not None and parsed is not _SENT_ONCE:
                self._snoozed_until[str(key)] = parsed
        on_phones = raw.get("on_phones")
        if isinstance(on_phones, dict):
            self._on_phones = {str(k): str(v) for k, v in on_phones.items()}
        groups = raw.get("group_pushes")
        if isinstance(groups, dict):
            self._group_pushes = {
                str(tag): {part: [str(x) for x in push.get(part) or []] for part in ("members", "targets")}
                for tag, push in groups.items()
                if isinstance(push, dict)
            }
        lead = raw.get("lead_sent")
        if isinstance(lead, dict):
            self._lead_sent = {str(k): str(v) for k, v in lead.items()}
        due_today = raw.get("due_today_sent")
        if isinstance(due_today, dict):
            self._due_today_sent = {str(k): str(v) for k, v in due_today.items()}
        try:
            self._daily_count = max(0, int(raw.get("daily_count") or 0))
        except (TypeError, ValueError):
            self._daily_count = 0
        reset = raw.get("daily_reset_date")
        self._daily_reset_date = date.fromisoformat(reset) if isinstance(reset, str) else None
        for name in ("served_today", "deferred_today", "starved"):
            values = raw.get(name)
            if isinstance(values, list):
                setattr(self, f"_{name}", {str(v) for v in values})
        held = raw.get("quiet_held")
        if isinstance(held, dict):
            self._quiet_held = {str(k): dict(v) for k, v in held.items() if isinstance(v, dict)}

    def _snapshot(self) -> dict[str, Any]:
        def _ser(value: datetime) -> str:
            return "once" if value == _SENT_ONCE else value.isoformat()

        return {
            "last_notified": {k: _ser(v) for k, v in self._last_notified.items()},
            "snoozed_until": {k: v.isoformat() for k, v in self._snoozed_until.items()},
            "on_phones": dict(self._on_phones),
            "group_pushes": {tag: {part: list(items) for part, items in push.items()} for tag, push in self._group_pushes.items()},
            "lead_sent": dict(self._lead_sent),
            "due_today_sent": dict(self._due_today_sent),
            "daily_count": self._daily_count,
            "daily_reset_date": self._daily_reset_date.isoformat() if self._daily_reset_date else None,
            "served_today": sorted(self._served_today),
            "deferred_today": sorted(self._deferred_today),
            "starved": sorted(self._starved),
            "quiet_held": dict(self._quiet_held),
        }

    def _dirty(self) -> None:
        """Schedule a save of the bookkeeping (debounced; nothing is lost on a
        clean shutdown because HA flushes delayed saves at stop)."""
        self._store.async_delay_save(self._snapshot, _STATE_SAVE_DELAY)

    # ── quiet hours: hold, summarise, log once ───────────────────────────

    def _quiet_period_id(self) -> str:
        """Identifies the current quiet period (the day it started + start
        time) — the unit the skip is logged per. A morning belongs to the
        period that started the evening before, at that day's start."""
        now = dt_util.now()

        def start_of(day: date) -> tuple[str, time]:
            raw = str(self._opt(self._quiet_keys(day)[0]))
            try:
                return raw, time.fromisoformat(raw)
            except (TypeError, ValueError):
                return raw, time(0, 0)

        _raw, start_t = start_of(now.date())
        day = now.date() if now.time() >= start_t else (now - timedelta(days=1)).date()
        return f"{day.isoformat()}T{start_of(day)[0]}"

    def _note_quiet_skip(self, what: str) -> None:
        """Log the quiet-hours skip ONCE per quiet period (it used to log on
        every refresh — thousands of lines a night)."""
        period = self._quiet_period_id()
        if self._quiet_logged_for == period:
            return
        self._quiet_logged_for = period
        _LOGGER.debug("Quiet hours (%s): holding %s — held reminders go out as one summary at the end", period, what)

    def _hold_for_quiet_end(self, key: str, facts: dict[str, Any]) -> None:
        # Every refresh of the night holds the same reminder again: only a
        # hold that says something new is written (review 2026-12-06, L1).
        news = self._quiet_held.get(key) != facts
        self._quiet_held[key] = facts
        if facts.get("entry_id") and facts.get("task_id"):
            self._count_sent([task_key_of(str(facts["entry_id"]), str(facts["task_id"]))])
        self._note_quiet_skip("a reminder")
        if news:
            self._dirty()

    async def _held_targets(self, facts: Mapping[str, Any]) -> tuple[str, ...]:
        """Where a held reminder would have gone: the routing of
        :meth:`_resolve_and_send` (the responsible person's phones, else the
        phones of the people the task is shared with, else the household
        target). One held from an object's bundle keeps the bundle's
        household target."""
        household = (self.notify_service,) if self.notify_service else (("",) if self.event_only else ())
        if "responsible_user_id" not in facts:
            return household
        responsible = facts.get("responsible_user_id")
        user_ids = (
            [str(responsible)]
            if responsible
            else task_user_ids(self._task_config(str(facts.get("entry_id") or ""), str(facts.get("task_id") or "")))
        )
        return tuple(await self._user_services(user_ids)) or household

    async def async_flush_quiet_held(self) -> bool:
        """Deliver what quiet hours held back: ONE summary per recipient. A
        reminder meant for a person goes to that person's phones, the rest to
        the household target. Called at the first send attempt after quiet
        hours; True when a summary went out. The members of every summary
        sent are stamped, so the per-task reminders that follow in the same
        refresh wave stay silent; the others stay held for the next attempt.

        Bug audit 2026-10-17 (N-3): the one summary went to the household
        service only and stamped every member, so a person's own reminders
        that fell into quiet hours (every midnight due date does) never
        reached their phone."""
        if not self._quiet_held or self._is_quiet_hours():
            return False
        if not self.enabled or not self._check_daily_limit():
            return False
        # Held hours ago: a task completed, muted, snoozed or paused since
        # is no news any more — the summary listed it anyway (bug audit
        # 2026-10-16, N5).
        for key, f in list(self._quiet_held.items()):
            if not self._held_still_current(f):
                del self._quiet_held[key]
        if not self._quiet_held:
            self._dirty()
            return False
        groups: dict[tuple[str, ...], dict[str, dict[str, Any]]] = {}
        for key, f in self._quiet_held.items():
            groups.setdefault(await self._held_targets(f), {})[key] = f
        sent_any = False
        for targets, members in groups.items():
            if not targets:
                # Nobody to tell (no phone, no household target): the
                # per-task path logs that once.
                continue
            if not self._check_daily_limit():
                break
            if await self._send_quiet_summary(targets, members, first=not sent_any):
                sent_any = True
        return sent_any

    async def _send_quiet_summary(self, targets: tuple[str, ...], members: dict[str, dict[str, Any]], *, first: bool = True) -> bool:
        """One quiet-hours summary of ``members`` to ``targets``; on success
        its members are stamped and leave the held set. ``first``: the
        first summary of this morning, which replaces yesterday's on the
        phones and so starts the record of what the summary lists."""
        held = list(members.values())
        lang = self._lang
        parts: list[str] = []
        for f in held:
            line = _bundled_line(
                f.get("status"),
                lang,
                str(f.get("task_name") or ""),
                self._trigger_detail(f.get("status"), f.get("entry_id"), f.get("task_id")),
                f.get("days_until_due"),
            )
            parts.append(f"{f.get('object_name') or ''}: {line}" if f.get("object_name") else line)
        title = _notif_t("quiet_end_title", lang, count=str(len(held)))
        message = "; ".join(parts)
        service_data = _service_payload(title, message, tag=QUIET_END_TAG, url=panel_url(tab="today"))
        context = notification_context(
            self.hass,
            KIND_QUIET_END,
            tasks=[
                {
                    "entry_id": f.get("entry_id"),
                    "task_id": f.get("task_id"),
                    "task_name": f.get("task_name"),
                    "object_name": f.get("object_name"),
                    "status": f.get("status"),
                    "days_until_due": f.get("days_until_due"),
                    "next_due": f.get("next_due"),
                }
                for f in held
            ],
        )
        sent = False
        for target in targets:
            try:
                if await async_emit_and_dispatch(self.hass, target, service_data, context):
                    sent = True
            except (HomeAssistantError, ValueError, TypeError):
                _LOGGER.exception("Failed to send the quiet-hours summary to %s", target or "the event")
        if not sent:
            return False
        keys: list[str] = []
        for key, f in members.items():
            self._stamp_status_sent(key, self._get_interval_hours(str(f.get("status"))))
            self._quiet_held.pop(key, None)
            if f.get("entry_id") and f.get("task_id"):
                keys.append(task_key_of(str(f["entry_id"]), str(f["task_id"])))
                if reminder_kind(f.get("status"), f.get("days_until_due")) == DUE_TODAY:
                    self._note_due_today(str(f["entry_id"]), str(f["task_id"]))
        self._mark_delivered(keys)
        # One tag for every recipient's summary: what they list adds up,
        # within one morning. Added to yesterday's as well, the summary
        # stayed until a task of an older one was done (audit 2026-11-14,
        # N9-5).
        self._note_group_push(QUIET_END_TAG, keys, list(targets), replace=first)
        _LOGGER.debug("Quiet-hours summary sent to %s: %s", ", ".join(t or "the event" for t in targets), title)
        return True

    @staticmethod
    def _priority_rank(task_data: Mapping[str, Any] | None) -> int:
        """0 = high, 1 = normal, 2 = low (unknown reads as normal)."""
        return priority_rank((task_data or {}).get(CONF_TASK_PRIORITY))

    def _admit(self, keys: list[str], rank: int) -> bool:
        """The daily-limit decision for a task (or a bundle's member tasks).

        Without a limit every send passes. With a limit the last slots are
        not first-come-first-served any more:

        * **Priority** — the last 10 % of the limit (rounded down) are kept
          for high-priority tasks; low-priority tasks stop at 20 %. Below a
          limit of 10 those reserves are 0 and priority only orders a refresh.
        * **Starved first** — a task turned away yesterday and never served
          is guaranteed today: while such tasks are still waiting and the
          remaining budget would not cover them, other normal/low tasks wait.
        * **First-timers before repeats** — a task that already got a message
          today yields its repeat while a task that was turned away today is
          still waiting.

        A refused task is not stamped, so the next refresh offers it again —
        that is how the held budget reaches the waiting tasks.
        """
        self._roll_day()
        max_per_day = int(self._opt(CONF_MAX_NOTIFICATIONS_PER_DAY) or 0)
        if max_per_day <= 0:
            return True
        remaining = max_per_day - self._daily_count
        reason: str | None = None
        if remaining <= 0:
            reason = "daily limit reached"
        elif rank == 2 and remaining <= max_per_day // 5:
            reason = "last 20 % kept for normal/high priority"
        elif rank == 1 and remaining <= max_per_day // 10:
            reason = "last 10 % kept for high priority"
        elif rank != 0:
            waiting_starved = [k for k in self._starved if k not in self._served_today]
            if waiting_starved and not any(k in self._starved for k in keys) and remaining <= len(waiting_starved):
                reason = f"{len(waiting_starved)} task(s) starved yesterday go first"
            elif all(k in self._served_today for k in keys) and any(k not in self._served_today for k in self._deferred_today):
                reason = "repeat yields to tasks still waiting today"
        if reason is not None:
            self._deferred_today.update(keys)
            self._dirty()
            _LOGGER.debug("Holding notification for %s (%s/%s sent): %s", keys, self._daily_count, max_per_day, reason)
            return False
        return True

    def _mark_delivered(self, keys: list[str]) -> None:
        """Bookkeeping after a successful send: counts, served set, starvation."""
        self._daily_count += 1
        self._count_sent(keys)
        for k in keys:
            self._served_today.add(k)
            self._deferred_today.discard(k)
            self._starved.discard(k)
        self._dirty()

    def _count_sent(self, task_keys: list[str]) -> None:
        """One more reminder sent or held for each task (sent_marks)."""
        for tkey in task_keys:
            self._sent_seq[tkey] = self._sent_seq.get(tkey, 0) + 1

    def _count_pushed(self, task_key: str) -> None:
        """One more push under the task's own tag (sent_marks)."""
        self._pushed_seq[task_key] = self._pushed_seq.get(task_key, 0) + 1

    def _is_snoozed(self, key: str) -> bool:
        """Check if a notification key is snoozed."""
        until = self._snoozed_until.get(key)
        if until is None:
            return False
        # utcnow: two times in the local zone compare by the wall clock, which
        # runs an hour back once a year (see _elapsed_seconds).
        if dt_util.utcnow() >= until:
            # Snooze expired: the reminder it put off is due again. Only
            # muted, a status told once (triggered) never came back, and
            # the default 4 hours changed nothing against a repeat of 12
            # or 24 (audit 2026-11-14, N9-2). A reminder sent after the
            # snooze ended keeps its stamp.
            del self._snoozed_until[key]
            last = self._last_notified.get(key)
            if last == _SENT_ONCE or (isinstance(last, datetime) and last < until):
                del self._last_notified[key]
            self._dirty()
            return False
        return True

    def is_snoozed(self, entry_id: str, task_id: str, status: str) -> bool:
        """Is the task's ``status`` reminder under an active snooze? (The
        per-task gate's view of the snooze state — notification_gates.)"""
        return self._is_snoozed(notification_key(entry_id, task_id, status))

    def task_snooze_state(self, entry_id: str, task_id: str) -> dict[str, datetime]:
        """The task's active snoozes, per status — what a voice undo restores."""
        state: dict[str, datetime] = {}
        for status in NOTIFIABLE_STATUSES:
            until = self._snoozed_until.get(notification_key(entry_id, task_id, status))
            if until is not None:
                state[status] = until
        return state

    def restore_task_snooze_state(self, entry_id: str, task_id: str, state: dict[str, datetime]) -> None:
        """Put a task's snoozes back to *state* (from :meth:`task_snooze_state`)."""
        for status in NOTIFIABLE_STATUSES:
            key = notification_key(entry_id, task_id, status)
            if status in state:
                self._snoozed_until[key] = state[status]
            else:
                self._snoozed_until.pop(key, None)
        self._dirty()

    def snooze_task(self, entry_id: str, task_id: str) -> datetime:
        """Snooze all notifications for a task; returns when it ends."""
        hours = self._opt(CONF_SNOOZE_DURATION_HOURS)
        # Real hours, shown in local time: local time plus a timedelta adds to
        # the wall clock, and across the autumn clock change "4 hours" lasted 5.
        until = dt_util.as_local(dt_util.utcnow() + timedelta(hours=hours))
        # Snooze for all status types
        for status in NOTIFIABLE_STATUSES:
            self._snoozed_until[notification_key(entry_id, task_id, status)] = until
            self._dirty()
        _LOGGER.debug("Snoozed task %s for %s hours (until %s)", task_id, hours, until)
        record_trace(self.hass, entry_id, task_id, KIND_SNOOZED, until=until.isoformat(), hours=hours)
        return until

    async def async_task_status_changed(
        self,
        entry_id: str,
        task_id: str,
        task_name: str,
        object_name: str,
        new_status: str,
        days_until_due: int | None = None,
        next_due: str | None = None,
        responsible_user_id: str | None = None,
        task_data: Mapping[str, Any] | None = None,
        trigger_active: bool | None = None,
    ) -> None:
        """Handle status change / repeat check and send notification if appropriate.

        ``task_data`` is the task's config dict for the per-task gates (mute,
        saved-view scope); looked up from the entry when not given.
        ``trigger_active`` is the trigger's live verdict (the coordinator's
        result); unknown, a triggered status stands for it.
        """
        # Keep the "configured notify service missing" repair issue in sync with
        # reality on every attempt (cheap; transition-gated internally).
        self.async_verify_configured_service()

        if not self.enabled:
            return

        # Only notify for certain statuses
        if new_status not in STATUS_ENABLED_KEYS:
            return

        # The per-task gates the status kind declares (status toggle, mute,
        # scope, vacation, snooze) - one place, notification_gates.
        gate = task_may_notify(
            self.hass,
            entry_id,
            task_id,
            new_status,
            task_data if task_data is not None else self._task_config(entry_id, task_id),
            kind=KIND_STATUS,
            manager=self,
            next_due=next_due,
        )
        if not gate:
            _LOGGER.debug("Skipping %s notification for %s (%s)", new_status, task_id, gate.blocked_by)
            return

        # Rate limiting / interval; the due date itself is reminded of once
        # whatever the interval (#280, D#283).
        key = notification_key(entry_id, task_id, new_status)
        interval_hours = self._get_interval_hours(new_status)

        def _due() -> bool:
            return self._status_due(key, interval_hours) or self._due_today_pending(entry_id, task_id, new_status, days_until_due)

        if not _due():
            return

        # Quiet hours: hold the reminder — it goes out in the one summary at
        # the end (not as a burst of single pushes on the first refresh after).
        if self._is_quiet_hours():
            self._hold_for_quiet_end(
                key,
                {
                    "entry_id": entry_id,
                    "task_id": task_id,
                    "task_name": task_name,
                    "object_name": object_name,
                    "status": new_status,
                    "days_until_due": days_until_due,
                    "next_due": next_due,
                    "responsible_user_id": responsible_user_id,
                },
            )
            return
        if await self.async_flush_quiet_held() and not _due():
            return  # this task was part of the summary

        # Daily limit with priority + fairness (a refusal is not stamped, so
        # the next refresh offers the task again).
        task_key = task_key_of(entry_id, task_id)
        if not self._admit([task_key], self._priority_rank(task_data if task_data is not None else self._task_config(entry_id, task_id))):
            return

        # Build translated message (#252: or the task's own texts)
        lang = self._lang
        cfg = task_data if task_data is not None else self._task_config(entry_id, task_id)
        title, message = self._build_message(
            new_status,
            lang,
            task_name,
            object_name,
            days_until_due,
            next_due,
            task=self._with_last_done(entry_id, task_id, cfg),
            # #228: a triggered task says what its trigger is about.
            detail=self._trigger_detail(new_status, entry_id, task_id, cfg),
        )
        # D#250: a task its sensor completes gets no Complete and no Skip.
        active = trigger_active if trigger_active is not None else new_status == MaintenanceStatus.TRIGGERED
        self_completing = completes_itself(cfg.get("trigger_config"), active)

        context = notification_context(
            self.hass,
            KIND_STATUS,
            status=new_status,
            entry_id=entry_id,
            task_id=task_id,
            task_name=task_name,
            object_name=object_name,
            days_until_due=days_until_due,
            next_due=next_due,
            responsible_user_id=responsible_user_id,
        )
        if not await self._resolve_and_send(
            responsible_user_id,
            title=title,
            message=message,
            entry_id=entry_id,
            task_id=task_id,
            context=context,
            self_completing=self_completing,
        ):
            return

        self._stamp_status_sent(key, interval_hours)
        if reminder_kind(new_status, days_until_due) == DUE_TODAY:
            self._note_due_today(entry_id, task_id)
        self._mark_delivered([task_key])
        self._count_pushed(task_key)
        self._on_phones[task_key] = ON_PHONES_STATUS
        record_trace(self.hass, entry_id, task_id, KIND_REMINDER, reminder="status", status=str(new_status))

        _LOGGER.debug("Notification sent: %s - %s", title, message)

    async def async_task_completed(
        self,
        *,
        entry_id: str,
        task_id: str,
        task_name: str,
        object_name: str,
        source: str | None,
        completed_by: str | None = None,
        completed_at: str | None = None,
        task_data: Mapping[str, Any] | None = None,
    ) -> bool:
        """#173 follow-up: "activity" notification for a completion — household
        news, nothing to do. Off by default; ``automatic`` announces only
        completions no person made on the spot (sensor recovery, shopping-list
        sync, an automation's service call), ``all`` every one. Gates: the
        per-task mute, the saved-view scope, quiet hours and the daily cap —
        no repeat, no snooze (see the notification matrix). Routed to the
        household service only: a completion is shared news, and the person
        who just pressed Complete needs no push about it.
        """
        mode = str(self._opt(CONF_NOTIFY_COMPLETED))
        if mode == "off" or not self.enabled or not self._has_target:
            return False
        src = source or "unknown"
        if mode == "automatic" and src not in COMPLETION_SOURCES_AUTOMATIC:
            return False
        # The per-task gates the completed kind declares (mute, scope) — only
        # with a task dict to judge (a caller without one gets no mute/scope).
        if task_data is not None and not task_may_notify(
            self.hass, entry_id, task_id, MaintenanceStatus.DUE_SOON, task_data, kind=KIND_COMPLETED, manager=self
        ):
            return False
        if self._is_quiet_hours():
            self._note_quiet_skip("a completion notification")
            return False
        if not self._check_daily_limit():
            return False
        lang = self._lang
        who = ""
        actor_name: str | None = None
        if completed_by:
            # The person's name, like voice says it (the login's otherwise).
            actor_name = await person_display_name(self.hass, completed_by)
            if actor_name:
                who = _notif_t("completed_by", lang, name=actor_name)
        reason = _notif_t(f"reason_{src}" if f"reason_{src}" in _NOTIFICATION_STRINGS["en"] else "reason_unknown", lang)
        # #252: the task's own texts, where it has them.
        cfg = task_data if task_data is not None else self._task_config(entry_id, task_id)
        values = {"task": task_name, "object": object_name, "reason": reason, "person": actor_name or ""}
        title = own_text(cfg, "completed", "title", values) or self._styled_title(_notif_t("completed_title", lang), task_name, object_name)
        message = own_text(cfg, "completed", "message", values) or _notif_t(
            "completed_message", lang, task=task_name, object=object_name, reason=reason, who=who
        )
        context = notification_context(
            self.hass,
            KIND_COMPLETED,
            entry_id=entry_id,
            task_id=task_id,
            task_name=task_name,
            object_name=object_name,
            reason=src,
            completed_by=completed_by,
            completed_by_name=actor_name,
            completed_at=completed_at,
        )
        # Same payload shape as every other kind: the per-task tag (the
        # completion replaces the task's still-standing reminder on the phone)
        # and the deep link the context already carries.
        service_data = _service_payload(title, message, tag=task_tag(task_id), url=str(context["url"]))
        sent = await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context)
        if sent:
            self._daily_count += 1
            # It stands under the task's tag now. Uncounted, the phone
            # button's own dismissal took the news off again right after
            # it went out (audit 2026-11-14, N9-3).
            tkey = task_key_of(entry_id, task_id)
            self._count_sent([tkey])
            self._count_pushed(tkey)
            # Saved like every other stamp: unsaved, a restart forgot the
            # count (bug audit 2026-10-16, N10).
            self._dirty()
        return sent

    def _build_message(
        self,
        status: str,
        lang: str,
        task_name: str,
        object_name: str,
        days_until_due: int | None,
        next_due: str | None,
        *,
        task: Mapping[str, Any] | None = None,
        detail: str | None = None,
    ) -> tuple[str, str]:
        """Build translated notification title and message.

        ``task`` (its config) brings its own texts (#252): a title replaces
        the styled one, a message the standard one. ``detail`` (#228, what a
        trigger is about) follows the message on its own line, unless an own
        text puts ``{detail}`` where it belongs. A task due soon on its due
        date speaks the due-today texts (#280, D#283)."""
        kind = reminder_kind(status, days_until_due)
        # One set of values for the standard text and the task's own: the
        # days of an overdue task count up, an unknown number reads "?".
        days = abs(days_until_due) if kind == MaintenanceStatus.OVERDUE and days_until_due is not None else days_until_due
        values = {
            "task": task_name,
            "object": object_name,
            "days": str(days) if days is not None else "?",
            # The day as the notification language writes it ("November 20",
            # "20. November", the year only when it is not this one): a
            # reminder is read at a glance, and "2026-11-20" is not. The
            # event keeps the ISO date (``next_due``).
            "due": (spoken_iso_date(next_due, lang) or next_due) if next_due is not None else "?",
            "detail": detail or "",
            "days_since": days_since_done(task),
        }
        title, message = self._standard_message(kind, lang, values)
        title = self._styled_title(title, task_name, object_name)
        if kind in NOTIFICATION_TEXT_PLACEHOLDERS:
            # Without a due-today text of its own the task's due-soon text
            # speaks on the due day too: it was written for every reminder
            # before the task is late.
            own_kinds = (DUE_TODAY, str(MaintenanceStatus.DUE_SOON)) if kind == DUE_TODAY else (kind,)
            raw = "".join(own_text_raw(task, k, field) or "" for k in own_kinds for field in ("title", "message"))
            title = next((text for k in own_kinds if (text := own_text(task, k, "title", values))), None) or title
            message = next((text for k in own_kinds if (text := own_text(task, k, "message", values))), None) or message
            if "{detail}" in raw:
                detail = None  # in its place already
        if detail:
            message = f"{message}\n{detail}"
        return title, message

    @staticmethod
    def _standard_message(status: str, lang: str, values: Mapping[str, str]) -> tuple[str, str]:
        """The translated standard title and message of a status reminder
        (or :data:`DUE_TODAY`), from the values :meth:`_build_message`
        worked out."""
        task, obj = values["task"], values["object"]
        if status == DUE_TODAY:
            title = _notif_t("due_today_title", lang)
            message = _notif_t("due_today_message", lang, task=task, object=obj)
        elif status == MaintenanceStatus.DUE_SOON:
            title = _notif_t("due_soon_title", lang)
            message = _notif_t("due_soon_message", lang, task=task, object=obj, days=values["days"], due=values["due"])
        elif status == MaintenanceStatus.OVERDUE:
            title = _notif_t("overdue_title", lang)
            message = _notif_t("overdue_message", lang, task=task, object=obj, days=values["days"])
        elif status == MaintenanceStatus.TRIGGERED:
            title = _notif_t("triggered_title", lang)
            message = _notif_t("triggered_message", lang, task=task, object=obj)
        else:
            title = "Maintenance"
            message = f"{task} ({obj})"

        return title, message

    def _styled_title(self, title: str, task_name: str, object_name: str) -> str:
        """v1.4.0 (#44): the configured title style — the object or task name
        instead of the generic title, so phone notification stacks stay
        distinguishable at a glance. One place for every per-task push."""
        style = self.title_style
        if style == "object_name" and object_name:
            return object_name
        if style == "task_name" and task_name:
            return task_name
        return title

    async def _async_send_notification_to_service(
        self,
        service: str,
        title: str,
        message: str,
        entry_id: str,
        task_id: str,
        context: Mapping[str, Any] | None = None,
        self_completing: bool = False,
    ) -> bool:
        """Send notification via specific service, optionally with action buttons.

        Args:
            service: Full service name like "notify.mobile_app_device"
            title: Notification title
            message: Notification message
            entry_id: Config entry ID for action buttons
            task_id: Task ID for action buttons
            self_completing: the task completes itself (D#250): no Complete
                and no Skip button, as on its rows (Snooze stays)

        Returns:
            True if the notification was sent successfully, False otherwise.
        """
        # Build action buttons for Companion App
        actions = build_action_buttons(
            self.hass,
            self._global_options,
            self._lang,
            entry_id=entry_id,
            task_id=task_id,
            skip_allowed=not self_completing and self._skip_allowed(entry_id, task_id),
            complete_allowed=not self_completing and self._complete_allowed(entry_id, task_id),
            cycle=self._cycle_token(entry_id, task_id),
        )

        service_data = _service_payload(
            title,
            message,
            tag=task_tag(task_id),
            url=panel_url(entry_id=entry_id, task_id=task_id),
        )
        if actions:
            service_data["data"]["actions"] = actions

        if context is None:
            context = notification_context(self.hass, KIND_STATUS, entry_id=entry_id, task_id=task_id)
        try:
            return await async_emit_and_dispatch(self.hass, service, service_data, context)
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send notification to %s", service)
            return False

    async def async_place_arrival(
        self,
        *,
        user_id: str,
        zone_id: str,
        place_name: str,
        tasks: list[dict[str, Any]],
    ) -> bool:
        """2026-10 places: what is due at ``place_name``, to the person who
        just arrived there (helpers/places.PlaceArrivals). Only that person's
        own phones, never the household service: nobody else is there. Not
        held through quiet hours (the place's reminders follow once they
        end). Each task passes the kind's per-task gates (mute, snooze).
        True when it went out."""
        self.async_verify_configured_service()
        if not self.enabled or self._is_quiet_hours():
            return False
        due = [
            t
            for t in tasks
            if task_may_notify(
                self.hass, t["entry_id"], t["task_id"], str(t["status"]), t.get("task_data") or {}, kind=KIND_PLACE_ARRIVAL, manager=self
            )
        ]
        if not due:
            return False
        targets: list[str] = await get_user_notify_services(self.hass, user_id)
        if not targets:
            if not self.event_only:
                _LOGGER.debug("Place arrival at %s: user %s has no phone to tell", zone_id, user_id)
                return False
            targets = [""]  # #173: the event IS the delivery
        lang = self._lang
        by_object: dict[str, list[str]] = {}
        for t in due:
            by_object.setdefault(str(t["object_name"]), []).append(
                _bundled_line(
                    t["status"],
                    lang,
                    str(t["task_name"]),
                    self._trigger_detail(t["status"], t["entry_id"], t["task_id"], t.get("task_data")),
                    t.get("days_until_due"),
                )
            )
        task_list = "; ".join(f"{name}: {', '.join(lines)}" for name, lines in by_object.items())
        entry_ids = sorted({str(t["entry_id"]) for t in due})
        single = entry_ids[0] if len(entry_ids) == 1 else None
        service_data = _service_payload(
            _notif_t("place_arrival_title", lang, place=place_name),
            _notif_t("place_arrival_message", lang, task_list=task_list),
            tag=place_tag(zone_id),
            url=panel_url(entry_id=single),
        )
        context = notification_context(
            self.hass,
            KIND_PLACE_ARRIVAL,
            entry_id=single,
            responsible_user_id=user_id,
            tasks=[
                {"entry_id": t["entry_id"], "task_id": t["task_id"], "task_name": t["task_name"], "status": str(t["status"])}
                for t in due
            ],
            place=zone_id,
            place_name=place_name,
        )
        sent = False
        for target in targets:
            try:
                if await async_emit_and_dispatch(self.hass, target, service_data, context):
                    sent = True
            except Exception:  # one phone failing must not stop the others
                _LOGGER.warning("Place arrival message to %s failed", target or "the event", exc_info=True)
        if sent:
            # For an object whose reminders wait for somebody on site this
            # message IS the visit's reminder: unstamped, the held reminders
            # followed on the next refresh, to everybody (at home too).
            for t in due:
                if reminds_on_site(self.hass, t["entry_id"]):
                    status = str(t["status"])
                    self._stamp_status_sent(notification_key(t["entry_id"], t["task_id"], status), self._get_interval_hours(status))
            # It leaves the phone once the tasks it lists are done there
            # (audit 2026-11-14, N9-6).
            self._note_group_push(place_tag(zone_id), [task_key_of(t["entry_id"], t["task_id"]) for t in due], targets, replace=True)
        return sent

    async def async_send_bundled(
        self,
        entry_id: str,
        object_name: str,
        tasks: list[dict[str, Any]],
    ) -> None:
        """Send a single bundled notification summarising multiple tasks."""
        self.async_verify_configured_service()
        if not self.enabled or not self._has_target:
            return

        if self._is_quiet_hours():
            for t in tasks:
                if not t.get("task_id"):
                    continue
                key = notification_key(entry_id, t["task_id"], t["status"])
                if self.reminder_due(entry_id, t["task_id"], t["status"], t.get("days_until_due")):
                    self._hold_for_quiet_end(key, {"entry_id": entry_id, "task_id": t["task_id"], "task_name": t.get("task_name"), "object_name": object_name, "status": t["status"], "days_until_due": t.get("days_until_due")})
            return
        await self.async_flush_quiet_held()

        # Rate-limit bundled notifications (once per hour)
        bundle_key = f"{entry_id}_bundled"
        if self._rate_limited(bundle_key, 3600):
            return

        # The per-task gates the bundle kind declares (mute, scope, vacation,
        # snooze) are enforced HERE, per member, so a bundle honours them even
        # without the coordinator's pre-filter (DRY review 2026-09-12).
        # Bug audit 2026-09-12: a bundle used to repeat every hour for as long
        # as N tasks were pending, ignoring the per-status repeat intervals
        # and the "notify once" statuses. It now rides the same bookkeeping as
        # the per-task path: only tasks whose own status reminder is due are
        # announced, and every announced task is stamped, so nothing is
        # re-announced when the bundle later dissolves.
        due = [
            t
            for t in tasks
            if not t.get("task_id")
            or (
                task_may_notify(
                    self.hass,
                    entry_id,
                    t["task_id"],
                    t["status"],
                    self._task_config(entry_id, t["task_id"]),
                    kind=KIND_BUNDLE,
                    manager=self,
                    next_due=t.get("next_due"),
                )
                and self.reminder_due(entry_id, t["task_id"], t["status"], t.get("days_until_due"))
            )
        ]
        if not due:
            return
        tasks = due

        member_keys = [task_key_of(entry_id, t["task_id"]) for t in tasks if t.get("task_id")]
        best_rank = min((self._priority_rank(self._task_config(entry_id, t["task_id"])) for t in tasks if t.get("task_id")), default=1)
        if not self._admit(member_keys, best_rank):
            return

        lang = self._lang
        task_parts = [
            _bundled_line(t["status"], lang, t["task_name"], self._trigger_detail(t["status"], entry_id, t.get("task_id")), t.get("days_until_due")) for t in tasks
        ]

        title = _notif_t("bundled_title", lang, count=str(len(tasks)))
        message = _notif_t("bundled_message", lang, object=object_name, task_list=", ".join(task_parts))

        # v1.4.0 (#44): for bundled notifications, "object_name" style still
        # prefers the object as the title; "task_name" doesn't map cleanly
        # for multi-task bundles, so we leave the count-based default.
        if self.title_style == "object_name" and object_name:
            title = object_name

        service_data = _service_payload(
            title,
            message,
            tag=bundle_tag(entry_id),
            url=panel_url(entry_id=entry_id),
        )

        context = notification_context(
            self.hass,
            KIND_BUNDLE,
            entry_id=entry_id,
            object_name=object_name,
            tasks=[
                {"task_id": t.get("task_id"), "task_name": t.get("task_name"), "status": t.get("status")}
                for t in tasks
            ],
        )
        try:
            if await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context):
                self._last_notified[bundle_key] = dt_util.now()
                self._dirty()
                for t in tasks:
                    if t.get("task_id"):
                        self._stamp_status_sent(notification_key(entry_id, t["task_id"], t["status"]), self._get_interval_hours(t["status"]))
                        if reminder_kind(t["status"], t.get("days_until_due")) == DUE_TODAY:
                            self._note_due_today(entry_id, t["task_id"])
                self._mark_delivered(member_keys)
                self._note_group_push(bundle_tag(entry_id), member_keys, [self.notify_service], replace=True)
                for t in tasks:
                    if t.get("task_id"):
                        record_trace(self.hass, entry_id, t["task_id"], KIND_REMINDER, reminder="bundle", status=str(t.get("status")))
                _LOGGER.debug("Bundled notification sent: %s - %s", title, message)
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send bundled notification")

    async def async_send_weekly_digest(self, overdue: int, due_soon: int) -> None:
        """Send the opt-in weekly summary notification.

        One message with the cross-object counts. Unlike the reactive per-task
        notifications this is a scheduled once-a-week send, so it deliberately
        skips the rate-limit / quiet-hours gating (it fires at a fixed morning
        hour the user chose by enabling the digest).
        """
        self.async_verify_configured_service()
        if not self.enabled or not self._has_target:
            return
        lang = self._lang
        service_data = _service_payload(
            _notif_t("digest_title", lang),
            _notif_t("digest_message", lang, overdue=str(overdue), due_soon=str(due_soon)),
            tag=DIGEST_TAG,
        )
        context = notification_context(self.hass, KIND_DIGEST, overdue=overdue, due_soon=due_soon)
        try:
            await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context)
            _LOGGER.debug("Weekly digest sent: %s overdue, %s due soon", overdue, due_soon)
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send weekly digest")

    async def async_send_warranty_reminder(self, names: list[str], days: int) -> None:
        """Send the opt-in warranty-expiry reminder — one message listing the
        objects whose warranty expires within ``days`` days. Like the digest,
        a scheduled once-a-day send that skips rate-limit / quiet-hours gating.
        """
        self.async_verify_configured_service()
        if not self.enabled or not self._has_target or not names:
            return
        lang = self._lang
        service_data = _service_payload(
            _notif_t("warranty_title", lang),
            _notif_t(
                "warranty_message",
                lang,
                count=str(len(names)),
                days=str(days),
                names=", ".join(names),
            ),
            tag=WARRANTY_TAG,
        )
        context = notification_context(self.hass, KIND_WARRANTY, names=list(names), days=days)
        try:
            await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context)
            _LOGGER.debug("Warranty reminder sent: %s object(s)", len(names))
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send warranty reminder")

    async def async_send_part_expiry(self, expiring: list[dict[str, Any]], expired: list[dict[str, Any]], days: int) -> None:
        """D#292: spare parts that reach their expiry date within ``days``
        days, and those past it that the morning pass took off the stock.
        One message for both; once a day at most, so like the warranty
        reminder it skips rate-limit and quiet-hours gating."""
        self.async_verify_configured_service()
        if not self.enabled or not self._has_target or not (expiring or expired):
            return
        lang = self._lang

        def named(rows: list[dict[str, Any]]) -> list[str]:
            # At a glance: the amount, the part, where it belongs. The dates
            # are in the panel.
            return [f"{part_quantity_text(row['quantity'], row.get('unit'))} {row['part_name']} ({row['object_name']})".strip() for row in rows]

        lines = []
        if expired:
            lines.append(_notif_t("part_expired_message", lang, names=", ".join(named(expired))))
        if expiring:
            lines.append(_notif_t("part_expiring_message", lang, days=str(days), names=", ".join(named(expiring))))
        service_data = _service_payload(_notif_t("part_expiry_title", lang), "\n".join(lines), tag=PART_EXPIRY_TAG)
        context = notification_context(self.hass, KIND_PART_EXPIRY, expiring=named(expiring), expired=named(expired), days=days)
        try:
            await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context)
            _LOGGER.debug("Part expiry notification sent: %s expiring, %s expired", len(expiring), len(expired))
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send the part expiry notification")

    async def async_send_lead_reminder(
        self,
        entry_id: str,
        task_id: str,
        task_name: str,
        object_name: str,
        days: int,
        next_due: str | None = None,
        responsible_user_id: str | None = None,
        trigger_active: bool | None = None,
    ) -> None:
        """Send one lead-time reminder (task is due in exactly ``days`` days).

        Fired by the daily lead-reminder tick when a task's days-until-due
        matches one of the configured ``reminder_lead_days``. Reuses the
        due-soon strings (same message shape) and the per-user routing of the
        status-change path. Honours quiet hours, vacation mode, snooze, and
        the daily limit. Sent at most once per task, lead and day: the 08:00
        tick and the noon retry both call this, and only a delivered reminder
        is stamped, so a quiet-hours skip at 08:00 still goes out at noon.
        """
        self.async_verify_configured_service()
        if not self.enabled:
            return
        lead_key = f"{entry_id}_{task_id}_{days}"
        today = dt_util.now().date().isoformat()
        if self._lead_sent.get(lead_key) == today:
            return
        # D#283: a lead of 0 days is the due-today reminder; when the status
        # path (or a summary) already sent that, the due day got two pings.
        if days == 0 and self._due_today_sent.get(task_key_of(entry_id, task_id)) == today:
            return
        if self._is_quiet_hours():
            self._note_quiet_skip("a lead-time reminder")
            return
        await self.async_flush_quiet_held()
        # The summary that just went out may have named this task as due
        # today: with the default quiet hours the morning pass is the first
        # to send after them, and the due day got two pings at 08:00 (bug
        # review 2026-12-05, N10-2).
        if days == 0 and self._due_today_sent.get(task_key_of(entry_id, task_id)) == today:
            return
        # The per-task gates the lead-time kind declares (mute, vacation,
        # snooze — an active snooze on the due-soon key silences leads too).
        if not task_may_notify(
            self.hass,
            entry_id,
            task_id,
            MaintenanceStatus.DUE_SOON,
            self._task_config(entry_id, task_id),
            kind=KIND_LEAD_TIME,
            manager=self,
        ):
            return
        lead_task_key = task_key_of(entry_id, task_id)
        if not self._admit([lead_task_key], self._priority_rank(self._task_config(entry_id, task_id))):
            return

        # The due-soon message of the status path, #44 title style included
        # — this copy built its own and always titled "due soon", so lead
        # reminders were the one push a stack could not tell apart (bug
        # audit 2026-09-26).
        # #252: the task's own due-soon texts, too.
        cfg = self._task_config(entry_id, task_id)
        title, message = self._build_message(
            MaintenanceStatus.DUE_SOON, self._lang, task_name, object_name, days, next_due, task=self._with_last_done(entry_id, task_id, cfg)
        )

        context = notification_context(
            self.hass,
            KIND_LEAD_TIME,
            status="due_soon",
            entry_id=entry_id,
            task_id=task_id,
            task_name=task_name,
            object_name=object_name,
            days_until_due=days,
            next_due=next_due,
            responsible_user_id=responsible_user_id,
        )
        if await self._resolve_and_send(
            responsible_user_id,
            title=title,
            message=message,
            entry_id=entry_id,
            task_id=task_id,
            context=context,
            # D#250: the live trigger state (unknown = not active: a lead is about a date).
            self_completing=completes_itself(cfg.get("trigger_config"), trigger_active),
        ):
            self._mark_delivered([lead_task_key])
            self._count_pushed(lead_task_key)
            self._on_phones[lead_task_key] = f"{ON_PHONES_LEAD}:{next_due}" if next_due else ON_PHONES_LEAD
            record_trace(self.hass, entry_id, task_id, KIND_REMINDER, reminder="lead", days=days)
            # Keep only today's stamps - yesterday's are dead weight.
            self._lead_sent = {k: d for k, d in self._lead_sent.items() if d == today}
            self._lead_sent[lead_key] = today
            if days == 0:
                # It was the due-today reminder: the status path, whose
                # due-soon repeat may fall due later today, stays silent.
                self._note_due_today(entry_id, task_id)
                self._stamp_status_sent(
                    notification_key(entry_id, task_id, MaintenanceStatus.DUE_SOON), self._get_interval_hours(MaintenanceStatus.DUE_SOON)
                )
            self._dirty()
            _LOGGER.debug("Lead reminder sent: %s due in %s day(s)", task_name, days)

    async def async_budget_alert(
        self,
        period: str,
        spent: float,
        budget: float,
        currency_symbol: str = BUDGET_CURRENCIES[DEFAULT_BUDGET_CURRENCY],
        decimals: int = DEFAULT_CURRENCY_DECIMALS,
    ) -> None:
        """Send a budget threshold alert notification."""
        if not self.enabled or not self._has_target:
            return

        if self._is_quiet_hours():
            self._note_quiet_skip("a budget alert")
            return

        # Rate-limit budget alerts (once per 24 hours per period)
        budget_key = f"_budget_{period}"
        if self._rate_limited(budget_key, 86400):
            return

        if not self._check_daily_limit():
            return

        pct = round(spent / budget * 100) if budget > 0 else 0
        lang = self._lang
        title = _notif_t("budget_alert_title", lang)
        key = f"budget_alert_{period}"
        message = _notif_t(
            key,
            lang,
            pct=str(pct),
            spent=f"{spent:.{decimals}f}{currency_symbol}",
            budget=f"{budget:.{decimals}f}{currency_symbol}",
        )

        service_data = _service_payload(title, message, tag=budget_tag(period))

        # The event carries the amounts to the cent, like the panel: a sum
        # of costs read 123.45000000000002 in an automation's own text. Not
        # to the message's decimals: those default to none, and 950.60
        # would arrive as 951.
        places = max(2, decimals)
        context = notification_context(
            self.hass, KIND_BUDGET, period=period, spent=round(spent, places), budget=round(budget, places), percent=pct
        )
        try:
            if await async_emit_and_dispatch(self.hass, self.notify_service, service_data, context):
                self._last_notified[budget_key] = dt_util.now()
                self._daily_count += 1
                # Unsaved, the alert went out again after every restart
                # (bug audit 2026-10-16, N10).
                self._dirty()
                _LOGGER.debug("Budget alert sent: %s - %s", title, message)
        except (HomeAssistantError, ValueError, TypeError):
            _LOGGER.exception("Failed to send budget alert")

    def begin_startup_seed(self, entry_id: str) -> bool:
        """True the FIRST time an entry's coordinator refreshes in this process
        - only then may it seed ``_last_notified`` for the tasks that are
        already notifiable. Every later coordinator instance (the entry is
        reloaded on each task edit) inherits the manager's live state: stamps
        of what was sent survive, and a notification that was still pending
        (quiet hours, daily cap) is not silently marked as sent (bug audit
        2026-09-12).

        Never once the previous process's bookkeeping was loaded: a reminder
        it has no stamp for was never sent. It was held by a gate (vacation,
        a mute, a status switched off) or the task got there while Home
        Assistant was down, and seeding it as sent kept a once-only status
        such as *triggered* silent for good (bug audit 2026-10-17, N-5)."""
        if self._restored or entry_id in self._seeded_entries:
            return False
        self._seeded_entries.add(entry_id)
        return True

    def seed_startup_state(self, entry_id: str, task_id: str, status: str, days_until_due: int | None = None) -> None:
        """Seed notification state for a task that is already notifiable at startup.

        Called once on first coordinator refresh to prevent a burst of stale
        notifications.  Sets the ``_last_notified`` timestamp so the repeat
        interval starts *now* rather than firing immediately. A task due
        today counts as reminded of today, too.
        """
        key = notification_key(entry_id, task_id, status)
        if key in self._last_notified:
            return  # persisted from the previous process — keep the real stamp
        # Never sent, only waiting — for a slot under the daily limit, or for
        # the end of quiet hours: stamped as sent here, it stayed silent for
        # a whole repeat interval (bug audit 2026-10-16, N6).
        tkey = task_key_of(entry_id, task_id)
        if tkey in self._deferred_today or tkey in self._starved or key in self._quiet_held:
            return
        interval_hours = self._get_interval_hours(status)
        if interval_hours == 0:
            self._last_notified[key] = _SENT_ONCE
        else:
            self._last_notified[key] = dt_util.now()
        if reminder_kind(status, days_until_due) == DUE_TODAY:
            self._note_due_today(entry_id, task_id)
        # Seeded as sent: the previous process's push is taken to be there.
        self._on_phones.setdefault(tkey, ON_PHONES_STATUS)
        self._dirty()

    def was_reminded(self, entry_id: str, task_id: str) -> bool:
        """Whether a reminder about the task went out in its current cycle:
        a status reminder, or a lead-time one (due in N days), which a
        completion left on the phones (DRY audit 2026-10-30, BR6-A3)."""
        return task_key_of(entry_id, task_id) in self._on_phones or any(
            notification_key(entry_id, task_id, status) in self._last_notified for status in NOTIFIABLE_STATUSES
        )

    def _note_group_push(self, tag: str, members: Iterable[str], targets: Iterable[str], *, replace: bool) -> None:
        """A push about several tasks went out (see ``_group_pushes``)."""
        push = {"members": [], "targets": []} if replace else self._group_pushes.get(tag, {"members": [], "targets": []})
        push["members"] = list(dict.fromkeys([*push["members"], *members]))
        push["targets"] = list(dict.fromkeys([*push["targets"], *(t for t in targets if t)]))
        if push["members"]:
            self._group_pushes[tag] = push
            self._dirty()

    def _leave_group_pushes(self, task_key: str) -> None:
        """The task needs no doing any more: it leaves the pushes that list
        it, and one that lists nothing else leaves the phones."""
        for tag in [t for t, push in self._group_pushes.items() if task_key in push["members"]]:
            push = self._group_pushes[tag]
            push["members"].remove(task_key)
            if not push["members"]:
                del self._group_pushes[tag]
                self.hass.async_create_task(self._async_dismiss_tag(tag, push["targets"]), f"{DOMAIN} dismiss {tag}")
            self._dirty()

    def take_outdated_off_phones(self, entry_id: str, task_id: str, *, inert: bool, next_due: str | None = None) -> bool:
        """Whether the task's push on the phones is outdated, now that its
        status needs no reminder, and forget it: so it leaves once.

        A status reminder is outdated (the sensor recovered, the task was
        postponed). A lead-time one still says rightly that the task comes
        up, unless the task is ``inert`` (paused, archived, disabled) or the
        day it named is no longer the task's (``next_due``): postponed by
        two weeks, the phone kept "due in 3 days" for a date that had
        moved (bug audit 2026-11-08, N8-3). Kept by
        the manager, not the coordinator: an object reloads on every edit,
        a pause and an archive too, and its coordinator starts with nothing
        known, so the reminder of a paused task stayed (BR6-A1)."""
        tkey = task_key_of(entry_id, task_id)
        self._leave_group_pushes(tkey)
        kind = self._on_phones.get(tkey)
        if kind is None:
            return False
        lead, _, announced = kind.partition(":")
        if lead == ON_PHONES_LEAD and not inert and (not announced or next_due is None or announced == next_due):
            return False
        del self._on_phones[tkey]
        self._dirty()
        record_trace(self.hass, entry_id, task_id, KIND_REMINDER_CLEARED, reason="inert" if inert else "status_left")
        return True

    def clear_task_state(self, entry_id: str, task_id: str) -> None:
        """Clear notification state for a task (after completion/reset)."""
        for status in NOTIFIABLE_STATUSES:
            key = notification_key(entry_id, task_id, status)
            self._last_notified.pop(key, None)
            self._snoozed_until.pop(key, None)
            self._quiet_held.pop(key, None)
        # The daily-limit waiting lists too: a completed (or deleted) task is
        # not waiting for a slot any more — left in, it kept reserving the
        # "starved first" budget for a reminder that would never be sent
        # (bug audit 2026-09-27).
        tkey = task_key_of(entry_id, task_id)
        self._deferred_today.discard(tkey)
        self._starved.discard(tkey)
        self._on_phones.pop(tkey, None)
        self._due_today_sent.pop(tkey, None)
        self._leave_group_pushes(tkey)
        self._dirty()

    def sent_marks(self, entry_id: str, task_id: str) -> SentMarks:
        """What went out about the task so far (:data:`SentMarks`). A
        completion, skip or reset takes them before it stores the new cycle,
        whose refresh may already remind of that one (see
        :meth:`clear_and_dismiss`)."""
        keys = [notification_key(entry_id, task_id, status) for status in NOTIFIABLE_STATUSES]
        tkey = task_key_of(entry_id, task_id)
        return (
            self._sent_seq.get(tkey, 0),
            tuple(self._last_notified.get(key) for key in keys),
            tuple(self._quiet_held.get(key) for key in keys),
            self._pushed_seq.get(tkey, 0),
        )

    def _forget_marks(self, entry_id: str, task_id: str, marks: SentMarks) -> None:
        """Forget the old cycle's ``marks`` (:meth:`sent_marks`) and keep
        what went out since: its stamp, and the push on the phones."""
        _seq, stamps, held, _pushed = marks
        keys = [notification_key(entry_id, task_id, status) for status in NOTIFIABLE_STATUSES]
        for key, stamp, hold in zip(keys, stamps, held, strict=True):
            if stamp is not None and self._last_notified.get(key) == stamp:
                del self._last_notified[key]
            if hold is not None and self._quiet_held.get(key) == hold:
                del self._quiet_held[key]
            self._snoozed_until.pop(key, None)
        self._dirty()

    def clear_and_dismiss(
        self,
        entry_id: str,
        task_id: str,
        reminded: Mapping[str, Any],
        *,
        since: SentMarks | None = None,
        reason: str = "done",
    ) -> None:
        """:meth:`clear_task_state`, and a reminder of this cycle off the
        phones of the people it went to. ``reminded`` is the task as it was
        when it went out (before a completion hands a rotation on). The one
        path for a task that is done or gone: a deleted task, a deleted
        object and a buy reminder the reconcile removed only cleared the
        bookkeeping and left the push (BR6-A2).

        ``since``: the marks taken before the new cycle was stored. When its
        refresh already reminded of the new cycle, that push replaced the old
        one under the same tag: only the old marks go. Dismissed, the fresh
        push left the phones and went out again on the next refresh (bug
        audit 2026-11-08, N8-1). A reminder of the new cycle that quiet
        hours only held, or that went out in a bundle, replaced nothing:
        the old push leaves, the new marks stay (audit 2026-11-14, N9-1).
        ``reason`` for the trace: done, or reassigned (the people it is
        for changed, N8-2)."""
        now = self.sent_marks(entry_id, task_id)
        if since is not None and since[0] != now[0]:
            tkey = task_key_of(entry_id, task_id)
            stood = tkey in self._on_phones or any(stamp is not None for stamp in since[1])
            self._forget_marks(entry_id, task_id, since)
            if since[3] != now[3] or not stood:
                # The new push replaced the old one on the phones it went
                # to. A rotation by weekday reads the next person off the
                # new due date: the push went to them, and the old one
                # stayed with the one who did the work (review 2026-12-06,
                # H4, follow-up B2). It leaves the other phones.
                if stood and since[3] != now[3] and tkey in self._pushed_to and rotates_by_weekday(reminded):
                    self.hass.async_create_task(
                        self.async_dismiss_task_notification(task_id, user_ids=task_user_ids(reminded), keep=self._pushed_to[tkey]),
                        f"{DOMAIN} dismiss the previous person's reminder {task_id}",
                    )
                return
            self._on_phones.pop(tkey, None)
            # Only held: the pushes that list the old cycle lose it. A
            # bundle that went out since lists the new one.
            if not any(new is not None and new != old for old, new in zip(since[1], now[1], strict=True)):
                self._leave_group_pushes(tkey)
            self._dirty()
            record_trace(self.hass, entry_id, task_id, KIND_REMINDER_CLEARED, reason=reason)
            self.hass.async_create_task(
                self.async_dismiss_task_notification(task_id, user_ids=task_user_ids(reminded)),
                f"{DOMAIN} dismiss reminder {task_id}",
            )
            return
        dismiss = self.was_reminded(entry_id, task_id)
        self.clear_task_state(entry_id, task_id)
        if dismiss:
            record_trace(self.hass, entry_id, task_id, KIND_REMINDER_CLEARED, reason=reason)
            self.hass.async_create_task(
                self.async_dismiss_task_notification(task_id, user_ids=task_user_ids(reminded)),
                f"{DOMAIN} dismiss reminder {task_id}",
            )

    def release_waiting(self, entry_id: str, task_id: str) -> None:
        """A task that cannot notify now (postponed out of its status, muted,
        snoozed, on vacation) leaves the daily-limit waiting lists. Only a
        completion or a delete took it off, so it kept the "starved first"
        budget from tasks that could be sent (bug audit 2026-10-17, N-11)."""
        tkey = task_key_of(entry_id, task_id)
        if tkey in self._deferred_today or tkey in self._starved:
            self._deferred_today.discard(tkey)
            self._starved.discard(tkey)
            self._dirty()

    def purge_entry(self, entry_id: str) -> None:
        """Forget every piece of bookkeeping about a deleted object's tasks —
        the stamps, snoozes, held quiet-hours reminders, daily-limit lists and
        lead-reminder dedup were persisted forever and a held reminder of a
        deleted object still went out in the next summary (bug audit
        2026-09-27). Keys all start with ``<entry_id>_``."""
        prefix = f"{entry_id}_"
        mappings: tuple[dict[str, Any], ...] = (
            self._last_notified,
            self._snoozed_until,
            self._quiet_held,
            self._on_phones,
            self._lead_sent,
            self._due_today_sent,
        )
        for mapping in mappings:
            for key in [k for k in mapping if k.startswith(prefix)]:
                del mapping[key]
        for keys in (self._served_today, self._deferred_today, self._starved):
            keys.difference_update({k for k in keys if k.startswith(prefix)})
        for member in [m for push in self._group_pushes.values() for m in push["members"] if m.startswith(prefix)]:
            self._leave_group_pushes(member)
        self._seeded_entries.discard(entry_id)
        self._dirty()

    async def async_dismiss_task_notification(self, task_id: str, user_ids: Iterable[str] = (), *, keep: Iterable[str] = ()) -> None:
        """Dismiss a task notification on Companion App devices and its
        persistent-notification card.

        ``clear_notification`` is a legacy mobile_app service feature; the notify
        *entity* model (notify.send_message) has no equivalent, so an entity-only
        target can't be dismissed and is simply skipped. Reminders for a task
        meant for people (``task_user_ids``: the responsible person, or everyone
        it is shared with) land on THEIR devices (see _resolve_and_send), so
        those are cleared too (bug audit 2026-09-12).

        Only a Companion phone (``notify.mobile_app_*``) understands the
        command: a household service that is a notify group, Telegram or a
        persistent notification posted the literal text "clear_notification"
        (bug audit 2026-10-16, N2). A notify group is cleared on the phones
        among its members (:func:`_companion_phones`) — sent to the group
        itself it reached Telegram too, skipped it left the reminder on
        every phone of a ``notify.family`` (audit 2026-10-17).

        ``keep``: services a newer push under the same tag went to. What is
        behind them keeps it.
        """
        services = [self.notify_service]
        try:
            services.extend(await self._user_services(user_ids))
        except Exception:  # a lookup failure must not keep the action from finishing
            _LOGGER.debug("User notify services unavailable for %s", user_ids, exc_info=True)
        await self._async_dismiss_tag(task_tag(task_id), services, keep=keep)

    async def _async_dismiss_tag(self, tag: str, services: Iterable[str], *, keep: Iterable[str] = ()) -> None:
        """Take the push with ``tag`` off the phones behind ``services`` (and
        its persistent-notification card): a task's reminder, an object's
        bundle or the quiet-hours summary. Not off what is behind ``keep``."""
        kept = {leaf for s in keep if s for leaf in _notify_leaves(self.hass, s)}
        leaves = [leaf for s in services if s for leaf in _notify_leaves(self.hass, s) if leaf not in kept]
        # A persistent notification carries the tag as its id (see
        # async_dispatch_notify): the card is dismissed by it. It stayed
        # forever after the task was done (bug audit 2026-10-17, N-19).
        if "notify.persistent_notification" in leaves:
            from homeassistant.components import persistent_notification

            persistent_notification.async_dismiss(self.hass, persistent_notification_id(tag))
        for service in dict.fromkeys(leaf for leaf in leaves if _is_phone(self.hass, leaf)):
            domain, _, name = service.partition(".")
            try:
                await self.hass.services.async_call(
                    domain,
                    name,
                    {"message": "clear_notification", "data": {"tag": tag}},
                    blocking=False,
                )
            except (HomeAssistantError, ValueError, TypeError):
                _LOGGER.debug("Failed to dismiss notification for tag %s on %s", tag, service)

    async def async_unload(self) -> None:
        """Clean up the notification manager (the bookkeeping is saved first —
        the next manager instance loads it)."""
        await self._store.async_save(self._snapshot())
        self._last_notified.clear()
        self._snoozed_until.clear()
        self._daily_count = 0
        self._daily_reset_date = None
        self._served_today.clear()
        self._deferred_today.clear()
        self._starved.clear()
        self._on_phones.clear()
