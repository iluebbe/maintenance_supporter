/** A list or map setting as changed while its writes are out, by setting key
 *  (bug review 2026-12-05, F10-7).
 *
 *  A tap on the weekend's day chips sends the whole list, and the list came
 *  from the last render: Fri on and Sun off in quick succession sent
 *  [4, 5, 6] and then [5], and Friday was lost. The draft shows a tap at
 *  once, the next tap starts from it, and it is dropped when the last write
 *  of its key has answered or was refused: from then on the server's value
 *  shows again. `write` resolves as its write does, for a caller that has to
 *  wait for it (M22).
 *
 *  One instance per settings view: the drafts are that view's, never module
 *  state (each bundle has its own module scope). */

export interface SettingDraftsHost {
  requestUpdate(): void;
}

export class SettingDrafts {
  private readonly _drafts = new Map<string, { value: unknown; writes: number }>();

  /** `send` writes one setting and resolves true when the server took it. */
  constructor(
    private readonly host: SettingDraftsHost,
    private readonly send: (key: string, value: unknown) => Promise<boolean>,
  ) {}

  /** What a section shows for `key`: its draft while a write is out, else
   *  the stored value. */
  drafted<T>(key: string, stored: T): T {
    const draft = this._drafts.get(key);
    return draft ? (draft.value as T) : stored;
  }

  /** Change `key` starting from its draft (or the stored value), show the
   *  result at once and send it. */
  write<T>(key: string, stored: T, change: (current: T) => T): Promise<boolean> {
    const value = change(this.drafted(key, stored));
    this._drafts.set(key, { value, writes: (this._drafts.get(key)?.writes ?? 0) + 1 });
    this.host.requestUpdate();
    const answered = (): void => {
      const draft = this._drafts.get(key);
      if (!draft) return;
      if (draft.writes > 1) this._drafts.set(key, { ...draft, writes: draft.writes - 1 });
      else this._drafts.delete(key);
      this.host.requestUpdate();
    };
    return this.send(key, value).finally(answered);
  }
}
