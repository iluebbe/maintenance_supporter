/** The date fields of a form, asked before it saves.
 *
 *  A date typed into `<ms-date-field>` that is no date stays in the field,
 *  in red, and the field keeps the value it had. A form that saved then
 *  stored that old value without a word: the Save click only blurs the
 *  field. Every form with a Save or confirm button asks here first and does
 *  not save while a field holds such an entry.
 *
 *  `root` is the form's own shadow root: the date fields of a component
 *  inside it are that component's to ask.
 */
import type { MsDateField } from "../components/ms-date-field";

/** True when a date field in `root` holds a typed entry that is no date: the
 *  form does not save. That field gets the focus, its red line says what is
 *  wrong. A field takes an entry still being typed when it is asked
 *  (`settle`); one defined by an older bundle of this window has no
 *  `settle` and is read by what its blur left. */
export function focusInvalidDate(root: ParentNode | null | undefined): boolean {
  const fields = [...(root?.querySelectorAll<MsDateField>("ms-date-field") ?? [])];
  const wrong = fields.find((f) => (typeof f.settle === "function" ? !f.settle() : !!f.invalid));
  wrong?.focus();
  return !!wrong;
}
