"""Every stored field is either redacted in a diagnostics download or
decided to be safe.

A diagnostics file is made to be attached to a public issue. ``TO_REDACT``
used to grow one finding at a time: a new field went out in the clear until
someone noticed. Here every field name the integration stores is on one of
two lists, so a new field fails this test until somebody decides which.

What counts as private: anything a person typed (names, notes, texts,
addresses), anything that names a person (Home Assistant user ids), and
anything derived from those (a slug of a name).

What is safe: ids the integration made up, entity ids and area ids (one
debugs with them), numbers, dates, switches and values from a fixed list.
"""

from __future__ import annotations

import typing
from typing import Any

from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.maintenance_supporter import const
from custom_components.maintenance_supporter.const import CONF_OBJECT, CONF_TASKS, DOMAIN
from custom_components.maintenance_supporter.diagnostics import REDACTED, TO_REDACT, async_get_config_entry_diagnostics
from custom_components.maintenance_supporter.helpers.parts import clean_batches, normalize_part, portable_order
from custom_components.maintenance_supporter.helpers.sanitize import sanitize_group
from custom_components.maintenance_supporter.helpers.saved_views import sanitize_view
from custom_components.maintenance_supporter.helpers.settings_registry import ALLOWED_SETTING_KEYS
from custom_components.maintenance_supporter.models import shapes

# Decided to be safe, by where the field lives.
SAFE = {
    # ── task ────────────────────────────────────────────────────────────
    "adaptive_config", "allow_skip", "archived_at", "archived_reason", "ask_result", "battery_fleet_task",
    "battery_installed_cells", "battery_low_latch", "battery_replacements", "checklist_progress",
    "complete_when", "consumes_parts", "created_at", "custom_icon", "due_date", "due_override",
    "earliest_completion_days", "enabled", "history", "id", "interval_anchor", "interval_days",
    "interval_unit", "labels", "last_performed", "last_planned_due", "mirror_todo_entities",
    "mirror_todo_use_default", "next_history_ref", "notify_enabled", "notify_icon", "object_id",
    "on_complete_action", "on_fail", "origin", "part_ref", "paused_at", "paused_for", "paused_until", "phase_cursor",
    "phase_sequence", "phases", "planned_day", "priority", "quick_complete_defaults", "reading_unit",
    "readings", "ref_no", "require_tag_scan", "required_completion_fields", "rotation_strategy",
    "schedule", "schedule_time", "schedule_type", "trigger_config", "type", "warning_days",
    # ── what follows a failed result (D#321): task ids and a switch ──────
    "due", "pause", "pause_self",
    # ── schedule ────────────────────────────────────────────────────────
    "anchor", "business", "day", "ends", "entity_id", "every", "kind", "months", "nth", "offset",
    "season_months", "unit", "weekday", "weekdays", "count", "until",
    # ── trigger ─────────────────────────────────────────────────────────
    "_trigger_state", "attribute", "auto_complete_on_recovery", "compound_logic", "conditions",
    "detail_attribute", "entity_ids", "entity_logic", "trigger_above", "trigger_accumulated_seconds",
    "trigger_baseline_value", "trigger_below", "trigger_change_count", "trigger_combinator",
    "trigger_days_before", "trigger_delta_mode", "trigger_equals", "trigger_for_minutes",
    "trigger_from_state", "trigger_hold_until_done", "trigger_idle_days", "trigger_idle_mode",
    "trigger_not_equals", "trigger_on_since", "trigger_on_states", "trigger_runtime_hours",
    "trigger_runtime_max_session_seconds", "trigger_target_changes", "trigger_target_value",
    "trigger_to_state", "any_time", "for_minutes", "to_state",
    # ── adaptive interval ───────────────────────────────────────────────
    "environmental_attribute", "environmental_entity", "ewa_alpha", "feedback_count",
    "max_interval_days", "min_interval_days", "seasonal_enabled", "seasonal_overrides",
    "sensor_prediction_enabled", "smoothed_interval", "average_actual", "confidence_interval_high",
    "confidence_interval_low", "data_points", "ewa_prediction", "reason", "seasonal_factor",
    "seasonal_factors", "seasonal_reason", "weibull_beta", "weibull_eta", "weibull_r_squared",
    # ── history entry ───────────────────────────────────────────────────
    "auto", "checklist_state", "completed_via", "cost", "cost_basis", "duration", "feedback",
    "parts_cost", "phase_id", "photo_doc_id", "photo_doc_ids", "purchase", "reading_value",
    "reading_values", "reset_date", "result", "timestamp", "trigger_change", "trigger_value", "used_parts",
    "entry_id", "part_id", "quantity", "unit_cost", "value",
    # ── object ──────────────────────────────────────────────────────────
    "area_id", "installation_date", "object", "objects_table_columns", "place", "remind_on_site",
    "warranty_expiry",
    # ── part ────────────────────────────────────────────────────────────
    "cost_mode", "package_size", "reorder_threshold", "restock_quantity", "reuse",
    "shelf_life_days", "auto_buy_task", "doc_id", "on_order", "expected", "ordered_at", "expires", "warned",
    # ── settings ────────────────────────────────────────────────────────
    "action_complete_enabled", "action_skip_enabled", "action_snooze_enabled",
    "advanced_adaptive_visible", "advanced_budget_visible", "advanced_checklists_visible",
    "advanced_completion_actions_visible", "advanced_environmental_visible", "advanced_groups_visible",
    "advanced_places_visible", "advanced_schedule_time_visible", "advanced_seasonal_visible",
    "archive_oneoff_days", "battery_auto_record_recovery", "battery_lifetime_months",
    "battery_low_delay_minutes", "battery_low_percent", "battery_recovered_percent",
    "budget_alert_threshold", "budget_alerts_enabled", "budget_currency", "budget_monthly",
    "budget_yearly", "currency_decimals", "default_consumable_threshold", "default_warning_days",
    "delete_archived_oneoff_days", "disabled_template_ids", "home_region", "home_type",
    "install_assist_sentences", "max_notifications_per_day", "mirror_todo_default_entities",
    "notification_bundle_threshold", "notification_bundling_enabled", "notification_language",
    "notification_title_style", "notification_walk_enabled", "notifications_enabled", "notify_completed",
    "notify_completed_people", "notify_due_soon_enabled",
    "notify_due_soon_interval_hours", "notify_event_only", "notify_overdue_enabled",
    "notify_overdue_interval_hours", "notify_scope_view_id", "notify_triggered_enabled",
    "notify_triggered_interval_hours", "operator_write_enabled", "panel_enabled", "parts_cost_mode",
    "quiet_hours_enabled", "quiet_hours_end", "quiet_hours_start", "quiet_hours_weekend_days",
    "quiet_hours_weekend_enabled", "quiet_hours_weekend_end", "quiet_hours_weekend_start",
    "ref_numbers_in_lists", "reminder_lead_days", "row_action_style",
    "shopping_list_entity", "snooze_duration_hours", "warranty_reminder_days",
    "warranty_reminder_enabled", "weekly_digest_enabled",
    # ── groups and saved views (a view's label like a task's labels) ─────
    "task_refs", "task_id", "filters", "status", "label", "archived", "sort_mode", "group_by",
}


def _shape_fields() -> set[str]:
    fields: set[str] = set()
    for name in dir(shapes):
        shape = getattr(shapes, name)
        if isinstance(shape, type) and typing.is_typeddict(shape):
            fields |= set(shape.__annotations__)
    return fields


def _object_fields() -> set[str]:
    return {value for key, value in vars(const).items() if key.startswith("CONF_OBJECT") and isinstance(value, str)}


def _part_fields() -> set[str]:
    part = normalize_part({"name": "Filter"})
    order = portable_order({"on_order": {"quantity": 2, "expected": "2027-01-01", "note": "from the shop", "ordered_at": "2026-12-01"}})
    batches = clean_batches([{"quantity": 1, "expires": "2027-01-01", "warned": True}], 3)
    assert order and batches, "the sample order and batch must be valid ones"
    return set(part) | set(order) | set(order["on_order"]) | {key for batch in batches for key in batch}


def _group_and_view_fields() -> set[str]:
    group = sanitize_group({"name": "Kitchen", "task_refs": [{"entry_id": "e1", "task_id": "t1"}]})
    view = sanitize_view({"name": "Mine"})
    assert group and view, "the sample group and view must be valid ones"
    return set(group) | set(group["task_refs"][0]) | set(view) | set(view["filters"])


def stored_fields() -> set[str]:
    return _shape_fields() | _object_fields() | _part_fields() | _group_and_view_fields() | set(ALLOWED_SETTING_KEYS)


def test_every_stored_field_is_redacted_or_decided_safe() -> None:
    undecided = stored_fields() - TO_REDACT - SAFE
    assert sorted(undecided) == [], "new stored field: redact it in diagnostics.TO_REDACT, or list it as safe here"


def test_no_field_is_on_both_lists() -> None:
    assert sorted(SAFE & TO_REDACT) == []


def test_the_safe_list_names_only_fields_that_exist() -> None:
    """A removed field leaves the list, or the list stops meaning anything."""
    assert sorted(SAFE - stored_fields()) == []


def test_what_names_a_person_or_was_typed_is_redacted() -> None:
    """The ones found missing when this list was first checked against every
    stored field: user ids in the history, a part order's note, the slug of
    a task's name, two texts from the settings, and the title and message
    of a notification text of the user's own."""
    for field in ("completed_by", "stood_in_for", "note", "entity_slug", "notification_title_prefix", "panel_title", "title", "message"):
        assert field in TO_REDACT, field


def _strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [text for item in value.values() for text in _strings(item)]
    if isinstance(value, (list, tuple)):
        return [text for item in value for text in _strings(item)]
    return []


async def test_a_download_carries_none_of_the_private_values(hass: HomeAssistant) -> None:
    """End to end: every redacted field filled with a value one can look
    for, at every depth the data has."""
    secret = "PRIVATE-9f3a"
    task = {
        "id": "t1",
        "name": f"{secret} task",
        "entity_slug": f"{secret}_task",
        "notes": f"{secret} notes",
        "checklist": [f"{secret} step"],
        "responsible_user_id": f"{secret}-user",
        "assignee_pool": [f"{secret}-user"],
        "weekday_assignees": {"0": f"{secret}-user"},
        "documentation_url": f"https://example.com/{secret}",
        "nfc_tag_id": f"{secret}-tag",
        "notification_texts": {"overdue": {"title": secret, "message": secret}},
        "on_complete_action": {"service": "notify.notify", "configured_by": f"{secret}-user", "data": {"message": secret}},
        "history": [
            {"type": "completed", "timestamp": "2026-12-01T10:00:00+00:00", "notes": secret, "completed_by": f"{secret}-user", "stood_in_for": f"{secret}-user", "used_parts": [{"part_id": "p1", "name": secret, "quantity": 1}]}
        ],
        "readings": [{"id": "r1", "name": secret, "unit": "kWh"}],
        "type": "cleaning",
        "schedule_type": "time_based",
        "interval_days": 30,
    }
    obj = {
        "name": f"{secret} object",
        "manufacturer": secret,
        "model": secret,
        "serial_number": secret,
        "notes": secret,
        "documentation_url": f"https://example.com/{secret}",
        "parts": [
            {"id": "p1", "name": secret, "vendor": secret, "mpn": secret, "gtin": secret, "alt_gtins": [secret], "product_url": f"https://example.com/{secret}", "storage_location": secret, "notes": secret, "on_order": {"quantity": 1, "note": secret}}
        ],
    }
    entry = MockConfigEntry(domain=DOMAIN, title=f"{secret} object", unique_id=f"maintenance_supporter_{secret}", data={CONF_OBJECT: obj, CONF_TASKS: {"t1": task}})
    entry.add_to_hass(hass)

    download = await async_get_config_entry_diagnostics(hass, entry)

    leaked = [text for text in _strings(download) if secret in text]
    assert leaked == []
    assert download["data"][CONF_OBJECT]["name"] == REDACTED
    assert download["data"][CONF_TASKS]["t1"]["type"] == "cleaning", "what one debugs with stays"


async def test_the_main_entry_names_nobody_in_its_groups_and_views(hass: HomeAssistant) -> None:
    secret = "PRIVATE-9f3a"
    group = sanitize_group({"name": secret, "description": f"Key at {secret}", "task_refs": [{"entry_id": "e1", "task_id": "t1"}]})
    view = sanitize_view({"name": secret, "filters": {"user_id": secret, "status": "overdue"}})
    entry = MockConfigEntry(domain=DOMAIN, title="Maintenance Supporter", unique_id=const.GLOBAL_UNIQUE_ID, options={const.CONF_GROUPS: {"g1": group}, const.CONF_SAVED_FILTER_VIEWS: [view]})
    entry.add_to_hass(hass)

    options = (await async_get_config_entry_diagnostics(hass, entry))["options"]

    assert [text for text in _strings(options) if secret in text] == []
    assert options[const.CONF_GROUPS]["g1"]["task_refs"] == [{"entry_id": "e1", "task_id": "t1"}]
    assert options[const.CONF_SAVED_FILTER_VIEWS][0]["filters"]["status"] == "overdue"
