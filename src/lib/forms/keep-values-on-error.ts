import type { FormEvent } from 'react';

/**
 * Stops React 19 from wiping an admin form when its action returns an error.
 *
 * React schedules an unconditional native `form.reset()` for EVERY
 * `<form action={fn}>` submission — it is requested before the action even
 * runs, and nothing in the chain branches on the outcome
 * (`startHostTransition` → `requestFormReset` → `recursivelyResetForms` →
 * `stateNode.reset()` in react-dom). So a rejected save cleared the form
 * along with a red banner asking the operator to fix it.
 *
 * Measured in this project's own dev server, two identical `useActionState`
 * forms, action returning an error string:
 *
 *   without guard:  "Maria" → ""            edited field → back to defaultValue
 *   with guard:     "Maria" → "Maria"       edited field → kept
 *
 * The worst case was /admin/calendario/nuevo, whose client fields carry no
 * `defaultValue` at all: on "Ese horario ya está ocupado" the name, surname
 * and phone just typed — usually with the client waiting on the phone —
 * were gone. On the edit forms the damage is quieter but the same shape:
 * every field snaps back to the stored row, silently discarding the edits
 * behind a message about one of them.
 *
 * The `reset` event is cancelable per the HTML spec, so preventing it is a
 * browser guarantee rather than a bet on React internals. Nothing here
 * relies on a successful save resetting the form: the forms that navigate
 * away don't need it, the edit forms want their values kept, and the one
 * that genuinely clears itself (exceptions-panel) calls `reset()` on
 * purpose and opens the gate below first.
 */
export function preventFormResetOnAction(event: FormEvent<HTMLFormElement>): void {
  event.preventDefault();
}
