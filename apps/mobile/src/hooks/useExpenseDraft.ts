import { useEffect, useRef, useState } from 'react';
import { createExpenseDraftSession } from '@/features/expenses/expenseDraftSession';
import type { ExpenseDraft, ExpenseDraftValues } from '@/features/expenses/expenseDraft';
import { expenseDraftScopeKey, useExpenseDraftStore } from '@/stores/expenseDraftStore';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useProjectStore } from '@/stores/projectStore';
import { useTagStore } from '@/stores/tagStore';
import { useChildStore } from '@/stores/childStore';
import { petsCache } from '@/features/pets/petsCache';
import { vehiclesCache } from '@/features/vehicles/vehiclesCache';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';

/**
 * The stored draft a form is asked to reopen. A category, project, tag, child, pet or car archived or deleted
 * since the draft was written is dropped here, so the resumed form cannot save onto something it
 * no longer shows. A list that is not loaded yet drops nothing.
 */
export function readResumedDraft(initial?: ExpenseCreatePrefill): ExpenseDraft | null {
  if (initial?.resumeDraft !== '1') return null;
  const accountId = useAccountStore.getState().currentAccount()?.id;
  const key = expenseDraftScopeKey(useAuthStore.getState().user?.id, accountId);
  const draft = key ? useExpenseDraftStore.getState().read(key) : null;
  if (!draft) return null;
  const { categories } = useCategoryStore.getState();
  const usable = (id: string) =>
    categories.length === 0 || categories.some((c) => c.id === id && !c.isArchived);
  const { projects } = useProjectStore.getState();
  const { tags } = useTagStore.getState();
  const { children, isLoaded: childrenLoaded } = useChildStore.getState();
  const { categoryId, splits, projectId, tagIds, childIds, pet, car } = draft.values;
  const listed = (list: { id: string; archivedAt?: string | null }[] | undefined, id: string) =>
    !list || list.some((x) => x.id === id && !x.archivedAt);
  const petList = accountId ? petsCache.get(accountId) : undefined;
  const carList = accountId ? vehiclesCache.get(accountId) : undefined;
  return {
    ...draft,
    values: {
      ...draft.values,
      categoryId: categoryId && usable(categoryId) ? categoryId : '',
      splits: splits.every((s) => usable(s.categoryId)) ? splits : [],
      pet: pet && listed(petList, pet.petId) ? pet : null,
      car: car && listed(carList, car.vehicleId) ? car : null,
      projectId:
        projectId && (projects.length === 0 || projects.some((p) => p.id === projectId && !p.isArchived && !p.isDeleted))
          ? projectId
          : null,
      tagIds: tags.length === 0 ? tagIds : tagIds.filter((id) => tags.some((t) => t.id === id)),
      childIds: childrenLoaded ? childIds.filter((id) => children.some((c) => c.id === id && !c.archivedAt)) : childIds,
    },
  };
}

interface Options {
  scopeKey: string | null;
  resumed: boolean;
  keepUntouched: boolean;
  prefill: ExpenseCreatePrefill;
  values: ExpenseDraftValues;
}

/** Keeps the add-expense form's state as a device-only draft while it is being typed. */
export function useExpenseDraft({ scopeKey, resumed, keepUntouched, prefill, values }: Options) {
  const [session] = useState(() => {
    // Neither flag belongs to the hand-off a later resume replays.
    const { resumeDraft: _resume, ...kept } = prefill;
    return createExpenseDraftSession({ resumed, keepUntouched, prefill: kept });
  });
  // The scope the form opened in: an account switch or logout under an open form must not
  // write its figures into another scope.
  const openedIn = useRef(scopeKey);
  openedIn.current ??= scopeKey;

  // Written on every change, not on leave: an app killed during a call runs no unmount.
  useEffect(() => {
    if (scopeKey === openedIn.current) session.update(scopeKey, values);
  });

  return session;
}
