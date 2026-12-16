/** A state in words, as Home Assistant shows it: "Off", "Update available",
 *  "Due soon". A rule's row said "changes from off to on" and the history
 *  "off → on" in every language (browser walkthrough 2026-12-12).
 *
 *  HA's own `hass.formatEntityState` / `formatEntityAttributeValue` do the
 *  wording, from the entity's integration and device class. An entity that is
 *  gone, or a state the entity does not know, stays as it is stored. */

import { primaryTriggerEntity, ruleSensors } from "./trigger-entities";
import type { HomeAssistant, TriggerConfig } from "../types";

/** A stored state of an entity → its words. */
export type StateWords = (entityId: string, state: string) => string;

type Formatters = {
  formatEntityState?: (stateObj: unknown, state?: string) => string;
  formatEntityAttributeValue?: (stateObj: unknown, attribute: string, value?: unknown) => string;
};

export function stateInWords(hass: HomeAssistant | null | undefined, entityId: string, state: string, attribute?: string | null): string {
  const so = hass?.states?.[entityId];
  if (!so || !state) return state;
  const h = hass as HomeAssistant & Formatters;
  try {
    const words = attribute
      ? h.formatEntityAttributeValue?.({ ...so, attributes: { ...so.attributes, [attribute]: state } }, attribute, state)
      : h.formatEntityState?.({ ...so, state }, state);
    return words || state;
  } catch {
    return state;
  }
}

/** The words for a task's rule: each sensor's states, or its attribute's
 *  where the rule watches one. A record that names no sensor (an old entry of
 *  a rule on one sensor) is that one's. */
export function ruleStateWords(hass: HomeAssistant | null | undefined, tc: TriggerConfig | null | undefined): StateWords {
  const sensors = tc ? ruleSensors(tc) : [];
  return (entityId, state) => {
    const id = entityId || primaryTriggerEntity(tc) || "";
    return stateInWords(hass, id, state, sensors.find((s) => s.entityId === id)?.cond.attribute);
  };
}
