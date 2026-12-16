/** Reactive state for a Lit ReactiveController.
 *
 * `@state()` only works on the element. A controller that keeps state of
 * its own has to ask its host for an update after each change, and a bare
 * `host.requestUpdate()` leaves the host's changed-properties map empty: a
 * host that decides in `shouldUpdate` / `updated` by what changed (the
 * panel holds back an update whose only change is `hass.states`, see
 * helpers/hass-changes) could not tell the controller's change from none.
 *
 * `reactiveState` turns the listed fields into accessors that behave as
 * `@state()` does: a write of the same value (Object.is) does nothing, any
 * other write stores the value and requests an update that names the
 * change `<scope>.<field>` in the host's changed properties.
 */

/** A host whose `requestUpdate` takes the name of what changed (LitElement). */
export interface NamedUpdateHost {
  requestUpdate(name?: PropertyKey, oldValue?: unknown): void;
}

/** The "old value" handed to the host. The host has no property of the
 *  change's name, so Lit compares `undefined` with this and always finds a
 *  change; the real old value stays with the controller. */
const CHANGED = Symbol("controller state changed");

/** Call at the end of the controller's constructor (the fields hold their
 *  initial values by then). */
export function reactiveState<T extends object>(
  target: T,
  host: NamedUpdateHost,
  scope: string,
  fields: ReadonlyArray<keyof T & string>,
): void {
  for (const field of fields) {
    let value = target[field];
    Object.defineProperty(target, field, {
      configurable: true,
      enumerable: true,
      get: () => value,
      set: (next: T[typeof field]) => {
        if (Object.is(next, value)) return;
        value = next;
        host.requestUpdate(`${scope}.${field}`, CHANGED);
      },
    });
  }
}
