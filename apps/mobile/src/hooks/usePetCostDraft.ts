import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Expense, PetCostKind, PetCostLink } from '@budget/shared-types';
import { api } from '@/services/api';
import { usePets } from '@/features/pets/usePets';
import { errorStatus, useExpenseLink, type LinkSaveResult, type NewExpenseTarget } from './useExpenseLink';

const fetchCost = (id: string): Promise<PetCostLink | null> => api.getExpensePetCost(id).then((r) => r.cost ?? null);

export interface PetCostValues {
  petId: string;
  kind: PetCostKind;
}

/**
 * Which pet an expense is for and the kind of cost, as an unsaved draft (ABA-833). Shared by the
 * Pet section's sheet and the edit form's "Concerns" block. Nothing is written until `save()`, and
 * only when the user touched the draft: the server stores a manual write as a person's decision, so
 * an untouched save must not turn a category rule's cost into one.
 *
 * Without an `expense` (the create form) it starts from `seed` (a resumed draft) and `save()` takes
 * the row that was just created.
 */
export function usePetCostDraft(expense?: Expense, seed?: PetCostValues | null) {
  const { t } = useTranslation();
  const { allPets, loadFailed, reload: reloadPetList } = usePets();
  const expenseId = expense ? (expense.serverId ?? expense.id) : null;
  const { link: cost, setLink, status, reload: reloadLink } = useExpenseLink(expenseId, fetchCost, 'Pet cost');

  const [petId, setPetId] = useState<string | null>(seed?.petId ?? null);
  const [kind, setKind] = useState<PetCostKind>(seed?.kind ?? 'food');
  const touched = useRef(!!seed);

  const reset = useCallback(() => {
    touched.current = false;
    setPetId(cost?.petId ?? null);
    setKind(cost?.kind ?? 'food');
  }, [cost]);

  useEffect(() => {
    if (!touched.current) reset();
  }, [reset]);

  // A past pet is offered only on the expense that already belongs to it.
  const pets = allPets.filter((p) => !p.archivedAt || p.id === cost?.petId);

  const pick = (id: string | null) => {
    touched.current = true;
    setPetId(id);
  };
  const pickKind = (k: PetCostKind) => {
    touched.current = true;
    setKind(k);
  };

  const write = async (next: PetCostValues | null, id = expenseId): Promise<LinkSaveResult> => {
    if (!id) return { ok: false, message: t('pets.notSyncedYet') };
    try {
      if (next) await api.setPetCost(next.petId, id, next.kind);
      else if (cost) await api.removePetCost(id);
      touched.current = false;
      setLink(next ? { ...next, source: null } : null);
      return { ok: true };
    } catch (e) {
      console.warn('[pets] cost save failed:', e instanceof Error ? e.message : String(e));
      return { ok: false, message: errorStatus(e) === 404 ? t('pets.notSyncedYet') : t('pets.saveFailed') };
    }
  };

  return {
    cost,
    pets,
    petId,
    kind,
    pick,
    pickKind,
    reset,
    status,
    loadFailed: loadFailed || status === 'failed',
    reload: () => {
      if (loadFailed) void reloadPetList();
      if (status === 'failed') reloadLink();
    },
    isDirty: () => touched.current,
    /** What is chosen, or null: the create form's stored draft, and whether there is a link to save. */
    values: petId ? { petId, kind } : null,
    save: async (target?: NewExpenseTarget): Promise<LinkSaveResult> =>
      touched.current ? write(petId ? { petId, kind } : null, target ? target.serverId : expenseId) : { ok: true },
    remove: () => write(null),
  };
}

export type PetCostDraft = ReturnType<typeof usePetCostDraft>;
