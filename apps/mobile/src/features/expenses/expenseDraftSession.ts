import { useExpenseDraftStore } from '@/stores/expenseDraftStore';
import {
  changesSignature,
  hasDraftContent,
  type ExpenseDraft,
  type ExpenseDraftValues,
} from './expenseDraft';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';

interface SessionOptions {
  /** The form was opened from the stored draft. */
  resumed: boolean;
  /** A receipt-scan hand-off: keep it even before the user touches anything. */
  keepUntouched: boolean;
  prefill: ExpenseCreatePrefill;
}

/**
 * One mounted add-expense form's relationship with the draft slot: what it may write, what it may
 * delete, and what it has to put back.
 */
export function createExpenseDraftSession({ resumed, keepUntouched, prefill }: SessionOptions) {
  let baseline: string | null = null;
  let written: string | null = null;
  let ownedKey: string | null = null;
  let ownsDraft = resumed;
  /** An older draft this form wrote over. It returns if this expense is saved or emptied. */
  let displaced: ExpenseDraft | null = null;
  let released = false;

  const letGo = () => {
    if (!ownsDraft || !ownedKey) return;
    const store = useExpenseDraftStore.getState();
    if (displaced) store.write(ownedKey, displaced);
    else store.remove(ownedKey);
    ownsDraft = false;
    displaced = null;
    written = null;
  };

  return {
    /** Call with the form's state on mount and after every change. */
    update(key: string | null, values: ExpenseDraftValues) {
      if (released || !key) return;
      if (ownedKey && ownedKey !== key) return;
      ownedKey = key;
      // `signature` answers "did the user change something", `payload` "is the stored copy stale".
      const signature = changesSignature(values);
      const payload = JSON.stringify(values);
      if (baseline === null) {
        baseline = signature;
        if (resumed) {
          written = payload;
          return;
        }
      }
      if (payload === written) return;
      const worthKeeping =
        hasDraftContent(values) && (resumed || keepUntouched || signature !== baseline);
      if (!worthKeeping) {
        letGo();
        return;
      }
      const store = useExpenseDraftStore.getState();
      if (!ownsDraft) {
        displaced = store.read(key);
        ownsDraft = true;
      }
      written = payload;
      store.write(key, { savedAt: Date.now(), prefill, values });
    },

    /** The expense was created: stop writing and free the slot. A failed save never calls this. */
    release() {
      letGo();
      released = true;
    },
  };
}
