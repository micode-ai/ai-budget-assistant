import type { Expense } from '@budget/shared-types';

type Place = NonNullable<Expense['location']>;

interface PendingPick {
  expenseId: string;
  initial: Place | null;
  onPick: (place: Place) => void;
}

let pending: PendingPick | null = null;

/**
 * The location picker is a route, so an edit form cannot hand it a callback through params. The form
 * leaves one here and opens the picker with `draft=1`; the picker then returns the place to the form
 * instead of writing it, so Cancel in the form still undoes it. With nothing pending (the process was
 * restarted under the picker) the picker falls back to saving directly.
 */
export function requestLocationPick(pick: PendingPick): void {
  pending = pick;
}

export function pendingLocationPick(expenseId: string | undefined): PendingPick | null {
  return pending && pending.expenseId === expenseId ? pending : null;
}

export function clearLocationPick(): void {
  pending = null;
}
