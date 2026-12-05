"""Base entity for the Maintenance Supporter integration."""

from __future__ import annotations

from typing import Any

from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from ..const import CONF_OBJECT, DOMAIN
from ..coordinator import MaintenanceCoordinator
from ..helpers import device_link
from ..helpers.coordinator_data import task_results
from ..models.shapes import StoredTask
from ..models.task_result import TaskResult


class MaintenanceEntity(CoordinatorEntity[MaintenanceCoordinator]):
    """Base class for Maintenance Supporter entities."""

    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: MaintenanceCoordinator,
        task_id: str,
    ) -> None:
        """Initialize the base entity."""
        super().__init__(coordinator)
        self._task_id = task_id
        self._object_data = coordinator.entry.data.get(CONF_OBJECT, {})

        # 2.19 device attachment — an object can live on an EXISTING device
        # owned by another integration. Home Assistant's documented way to do
        # that is to point the entity at the device and nothing else:
        # https://developers.home-assistant.io/blog/2025/07/18/updated-pattern-for-helpers-linking-to-devices/
        #
        # We used to return the device's own identifiers from `device_info`,
        # which made the registry merge our config entry onto it. HA 2026.8
        # scopes identifiers PER CONFIG ENTRY, so that no longer merges — it
        # creates a second, nameless device holding our entities while the
        # appliance's page shows none of them. Setting `device_entry` attaches
        # the entities without claiming any ownership, and works on 2026.7 too
        # (`entity_platform` uses a pre-set value when `device_info` is None).
        #
        # Resolved ONCE here so `device_info` below and the entity's device
        # cannot disagree; re-evaluated when the entry reloads, which a
        # link change already triggers.
        #
        # Resolution goes through helpers.device_link, NOT a raw
        # `async_get(stored_id)`: on HA 2026.8 `async_get` still ANSWERS for a
        # pre-migration composite id by synthesising a read-only device that
        # carries that dead id — attaching to it makes the entity registry
        # refuse the link and log a "please create a bug report" warning. The
        # resolver returns a live id or None, never the synthetic. (Called via
        # the module so tests can substitute the resolver.)
        self._linked_device: dr.DeviceEntry | None = None
        if device_id := self._object_data.get("ha_device_id"):
            resolved = device_link.resolve_linked_device_id(
                coordinator.hass, device_id, own_entry_id=coordinator.entry.entry_id
            )
            if resolved is not None:
                # Any hop: HA 2026.9 lookups return DeviceEntry |
                # ChildDeviceEntry (both attach to entities the same way);
                # 2026.7 returns the plain entry — a cast would be redundant
                # on one version and required on the other.
                resolved_device: Any = dr.async_get(coordinator.hass).async_get(resolved)
                self._linked_device = resolved_device
        if self._linked_device is not None:
            self.device_entry = self._linked_device

    @property
    def device_info(self) -> DeviceInfo | None:
        """Return device info for this maintenance object.

        Three shapes (2.19, device attachment):

        * linked to an existing device → ``None``. The entity is already
          attached via ``device_entry`` (see ``__init__``); describing a device
          here would create one of our own instead.
        * otherwise → our own device. Parent nesting (``parent_entry_id``) is
          NOT declared here: DeviceInfo's ``via_device`` identifier tuple is
          deprecated (removal HA 2027.8) and resolves identifiers across
          config entries — exactly what 2026.8's registry scoping ends.
          Setup writes ``via_device_id`` into the registry after the platforms
          load (``device_link.sync_via_device_links``).
        """
        obj = self._object_data

        if self._linked_device is not None:
            return None
        # A linked device that no longer exists falls through to an own device,
        # so the entities are never left device-less. Core helpers drop to no
        # device at all here; keeping the fallback preserves what this
        # integration already did, and an object with its own device page reads
        # better than one with none.

        identifiers = {(DOMAIN, self.coordinator.entry.unique_id or "")}

        # Collected first and handed over in ONE call: Home Assistant 2026.12
        # made DeviceInfo a dataclass, and setting a key on it afterwards is
        # deprecated (a warning at every start, gone in 2027.12). The call
        # reads the same on every core.
        info: dict[str, Any] = {"identifiers": identifiers, "name": obj.get("name", "Unknown")}
        if obj.get("manufacturer"):
            info["manufacturer"] = obj["manufacturer"]
        if obj.get("model"):
            info["model"] = obj["model"]
        if obj.get("serial_number"):
            info["serial_number"] = obj["serial_number"]
        # suggested_area is looked up by NAME: the area id passed here made
        # Home Assistant create a second area called e.g. "living_room" next
        # to "Living Room" and put the device in it (bug audit 2026-09-29).
        # An id no area has any more suggests nothing.
        if isinstance(obj.get("area_id"), str) and (area := ar.async_get(self.hass).async_get_area(obj["area_id"])):
            info["suggested_area"] = area.name

        # Called through an untyped name: under mypy the TypedDict of the
        # older cores takes no ** of a plain dict, and one ignore comment
        # cannot be right for both generations.
        build: Any = DeviceInfo
        device_info: DeviceInfo = build(**info)
        return device_info

    @property
    def _task_result(self) -> TaskResult | None:
        """This task's published result (None before the first refresh)."""
        return task_results(self.coordinator).get(self._task_id)

    @property
    def _task_data(self) -> StoredTask:
        """The task dict of the published result ({} before the first refresh)."""
        result = self._task_result
        return result.task if result is not None else {}
