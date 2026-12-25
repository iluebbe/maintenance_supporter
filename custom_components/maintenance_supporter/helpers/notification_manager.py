"""Notification manager for maintenance reminders."""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable, Mapping
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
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
    CONF_NOTIFY_COMPLETED_PEOPLE,
    CONF_NOTIFY_DUE_SOON_INTERVAL,
    CONF_NOTIFY_EVENT_ONLY,
    CONF_NOTIFY_EXTRA_DATA,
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
    NOTIFY_COMPLETED_PEOPLE_EVERYONE,
    NOTIFY_COMPLETED_PEOPLE_OTHERS,
    MaintenanceStatus,
)
from .aggregate import priority_rank, store_of, task_results_of
from .assignees import away_user_ids, person_display_name, task_people, task_user_ids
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
from .string_tables import StringTable
from .string_tables import async_load as async_load_string_tables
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
# One file per language in data/notification_strings/ (a dict literal here
# before). NotificationManager.async_load reads them in the executor, so a
# push is never written from a file read in the event loop.
_NOTIFICATION_STRINGS = StringTable("notification_strings")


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
    services: list[str] = []
    for entry in hass.config_entries.async_entries("mobile_app"):
        if entry.data.get("user_id") != user_id:
            continue
        for service in _registration_services(hass, entry):
            if service not in services:
                services.append(service)
                _LOGGER.debug("Found notify service %s for user %s", service, user_id)
    return services


def _registration_services(hass: HomeAssistant, entry: ConfigEntry) -> list[str]:
    """The notify services of one ``mobile_app`` registration (one device).

    mobile_app registers its notify service as ``notify.mobile_app_<slug>``
    where <slug> = slugify(device name): the legacy notify platform
    slugifies each target, and mobile_app's target is
    ``entry.data[ATTR_DEVICE_NAME]`` ("device_name"). The previous code
    used the device IDENTIFIER (a webhook UUID) instead, so the lookup
    never matched and user notifications silently fell back to the global
    service (#75). Use the entry's device_name (authoritative), plus the
    device-registry names as a safety net (older entries without
    device_name, or a device the user renamed).
    """
    names = [entry.data.get("device_name")]
    for device in dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id):
        names += [device.name_by_user, device.name]
    services = dict.fromkeys(f"mobile_app_{slugify(name)}" for name in names if name)
    return [f"notify.{service}" for service in services if hass.services.has_service("notify", service)]


#: ``os_name`` of the Companion apps for computers, lower case, by its start.
_COMPUTER_OS = ("mac", "windows", "linux")


def _computer_services(hass: HomeAssistant) -> set[str]:
    """The notify services of the computers a Companion app runs on. A
    registration that does not name a system we know counts as a phone, and
    so does a service a phone shares its name with: rather one message too
    many than one that never comes (#330)."""
    computers: set[str] = set()
    phones: set[str] = set()
    for entry in hass.config_entries.async_entries("mobile_app"):
        is_computer = str(entry.data.get("os_name") or "").lower().startswith(_COMPUTER_OS)
        (computers if is_computer else phones).update(_registration_services(hass, entry))
    return computers - phones


def _reached_services(hass: HomeAssistant, target: str, depth: int = 0) -> set[str]:
    """Every notify service whose device a message to ``target`` reaches:
    the leaves of a service or notify group, and for a notify *entity* (the
    newer model; its group entities too) the ``mobile_app`` service of the
    same registration. The two were taken for two devices, so one phone got
    the same news twice (#330)."""
    reached: set[str] = set()
    for leaf in _notify_leaves(hass, target):
        reached.add(leaf)
        domain, _, name = leaf.partition(".")
        if hass.services.has_service(domain, name):
            continue
        state = hass.states.get(leaf)
        members = state.attributes.get("entity_id") if state is not None else None
        if isinstance(members, (list, tuple)) and depth < 3:
            for member in members:
                reached |= _reached_services(hass, str(member), depth + 1)
        registered = er.async_get(hass).async_get(leaf)
        if registered is not None and registered.platform == "mobile_app" and registered.config_entry_id:
            entry = hass.config_entries.async_get_entry(registered.config_entry_id)
            if entry is not None:
                reached.update(_registration_services(hass, entry))
    return reached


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
        # Dismissals waiting for the completion news (release_dismissal):
        # task key → the reminder's people, and the services that keep it.
        self._held_dismissals: dict[str, tuple[list[str], list[str]]] = {}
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
        # The texts of every push, read off the event loop before the first
        # one can be written.
        await async_load_string_tables(self.hass, _NOTIFICATION_STRINGS)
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
        walk: bool = False,
    ) -> None:
        """Handle status change / repeat check and send notification if appropriate.

        ``task_data`` is the task's config dict for the per-task gates (mute,
        saved-view scope); looked up from the entry when not given.
        ``trigger_active`` is the trigger's live verdict (the coordinator's
        result); unknown, a triggered status stands for it. ``walk`` is the
        reminder a tap on another reminder's button asked for
        (helpers/notification_walk): it does not wait for the repeat
        interval, and quiet hours drop it instead of holding it.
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

        if not walk and not _due():
            return

        # Quiet hours: hold the reminder — it goes out in the one summary at
        # the end (not as a burst of single pushes on the first refresh after).
        if self._is_quiet_hours():
            if walk and not _due():
                # Not this task's turn by its own interval: the walk ends
                # here, and nothing is added to the morning's summary.
                return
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
        if await self.async_flush_quiet_held() and not walk and not _due():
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
        reached: list[str] | None = None,
    ) -> bool:
        """#173 follow-up: "activity" notification for a completion — household
        news, nothing to do. Off by default; ``automatic`` announces only
        completions no person made on the spot (sensor recovery, shopping-list
        sync, an automation's service call), ``all`` every one. Gates: the
        per-task mute, the saved-view scope, quiet hours and the daily cap —
        no repeat, no snooze (see the notification matrix). Routed to the
        household service: a completion is shared news.

        D#298 (``notify_completed_people``): the task's people hear of it
        on their own phones as well (:meth:`_completion_people_services`),
        under the same gates and with the same payload. One completion is
        one event and counts once against the daily cap, however many
        phones it reaches. Without a household service the people still
        get it, as a reminder reaches a person's phones without one.

        ``reached`` collects the services it went to, for
        :meth:`release_dismissal`.
        """
        mode = str(self._opt(CONF_NOTIFY_COMPLETED))
        if mode == "off" or not self.enabled:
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
        cfg = task_data if task_data is not None else self._task_config(entry_id, task_id)
        # Somewhere to go: the household service (or event-only mode), or
        # the phones of the task's people (D#298).
        people = await self._completion_people_services(cfg, completed_by)
        if not self._has_target and not people:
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
        went_to = [self.notify_service] if sent else []
        # D#298: the task's people, on their own phones. Copies of the same
        # news: no second event, and a phone that fails does not keep it
        # from the others.
        for service in people:
            try:
                if await async_emit_and_dispatch(self.hass, service, service_data, context, emit=False):
                    went_to.append(service)
            except (HomeAssistantError, ValueError, TypeError):
                _LOGGER.exception("Failed to send the completion news to %s", service)
        sent = sent or bool(went_to)
        # With "only fire the event" nothing of ours is on a phone, and with
        # a tag from the extra data the news does not replace the reminder.
        if reached is not None and not self.event_only and "tag" not in str(self._opt(CONF_NOTIFY_EXTRA_DATA) or ""):
            reached.extend(went_to)
        if sent:
            # Once, however many services it reached.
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

    async def _completion_people_services(self, task: Mapping[str, Any], completed_by: str | None) -> list[str]:
        """D#298: the own notify services of the people a completion's news
        goes to besides the household service; none unless
        ``notify_completed_people`` asks for it.

        The people are the task's (:func:`task_people`: its rotation or
        *Shared with* and its responsible person), the same before and
        after the completion hands a rotation on. ``others`` leaves out
        the person who completed it (nobody, when no person did),
        ``everyone`` always tells that person, also on a task that is not
        theirs: it is the confirmation. A deactivated account gets nothing. Each
        service once, and none the household message reaches anyway: the
        household service itself, or a phone in its notify group, by
        whichever of its two notify targets (:func:`_reached_services`).
        Their own phones, so not their computers; somebody with nothing
        but a computer gets it there (#330).
        """
        mode = self._opt(CONF_NOTIFY_COMPLETED_PEOPLE)
        if mode not in (NOTIFY_COMPLETED_PEOPLE_OTHERS, NOTIFY_COMPLETED_PEOPLE_EVERYONE):
            return []
        people = task_people(task)
        if mode == NOTIFY_COMPLETED_PEOPLE_OTHERS:
            people = [user_id for user_id in people if user_id != completed_by]
        elif completed_by and completed_by not in people:
            people = [*people, completed_by]
        away = away_user_ids(self.hass)
        computers = _computer_services(self.hass)
        services: list[str] = []
        for user_id in people:
            if user_id not in away:
                own = await self._user_services([user_id])
                services.extend([s for s in own if s not in computers] or own)
        household = _reached_services(self.hass, self.notify_service)
        return [service for service in dict.fromkeys(services) if service not in household]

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
        hold: bool = False,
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
        for changed, N8-2). ``hold``: the reminder leaves the phones with
        :meth:`release_dismissal`, once it is known where the completion
        news went."""
        people = list(task_user_ids(reminded))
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
                    self._dismiss_reminder(entry_id, task_id, people, keep=self._pushed_to[tkey], hold=hold)
                return
            self._on_phones.pop(tkey, None)
            # Only held: the pushes that list the old cycle lose it. A
            # bundle that went out since lists the new one.
            if not any(new is not None and new != old for old, new in zip(since[1], now[1], strict=True)):
                self._leave_group_pushes(tkey)
            self._dirty()
            record_trace(self.hass, entry_id, task_id, KIND_REMINDER_CLEARED, reason=reason)
            self._dismiss_reminder(entry_id, task_id, people, hold=hold)
            return
        dismiss = self.was_reminded(entry_id, task_id)
        self.clear_task_state(entry_id, task_id)
        if dismiss:
            record_trace(self.hass, entry_id, task_id, KIND_REMINDER_CLEARED, reason=reason)
            self._dismiss_reminder(entry_id, task_id, people, hold=hold)

    def _dismiss_reminder(self, entry_id: str, task_id: str, people: list[str], *, keep: Iterable[str] = (), hold: bool = False) -> None:
        """Take a task's reminder off the phones now, or (``hold``) when
        :meth:`release_dismissal` says so."""
        self._held_dismissals[task_key_of(entry_id, task_id)] = (people, list(keep))
        if not hold:
            self.release_dismissal(entry_id, task_id)

    def release_dismissal(self, entry_id: str, task_id: str, *, keep: Iterable[str] = ()) -> None:
        """Send the held dismissal of a completed task's reminder, except to
        ``keep``: the services its completion news went to. The news has
        the reminder's tag and replaces it there. Both went out side by
        side, and a dismissal that arrived last took the news off the phone
        (#330)."""
        held = self._held_dismissals.pop(task_key_of(entry_id, task_id), None)
        if held is None:
            return
        people, kept = held
        self.hass.async_create_task(
            self.async_dismiss_task_notification(task_id, user_ids=people, keep=[*kept, *keep]),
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
