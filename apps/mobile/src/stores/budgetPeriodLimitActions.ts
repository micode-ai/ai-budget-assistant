/**
 * A limit for one period. Online-only, like the rest of a budget edit that has no offline queue:
 * the server checks the period and the account's encryption, and its rows replace the local ones.
 */
import type { Budget } from '@budget/shared-types';
import { api } from '@/services/api';
import { setBudgetPeriodOverridesInDb } from '@/db/budgetRepository';
import { loadBudgetHistoryAction, toPeriodOverrides } from './budgetSync';

type StoreSet = Parameters<typeof loadBudgetHistoryAction>[0];
type StoreGet = () => { budgets: Budget[] };

/** `GET`/`PUT` accept the server id and the device's own id alike. */
function remoteId(get: StoreGet, id: string): string {
  return get().budgets.find((b) => b.id === id)?.serverId ?? id;
}

async function apply(set: StoreSet, id: string, response: Budget): Promise<void> {
  const periodOverrides = toPeriodOverrides(response.periodOverrides);
  set((state) => ({
    budgets: state.budgets.map((b) => (b.id === id ? { ...b, periodOverrides } : b)),
  }));
  await setBudgetPeriodOverridesInDb(id, periodOverrides).catch((e) =>
    console.warn('Failed to cache period limits:', e),
  );
  await loadBudgetHistoryAction(set, id);
}

export async function setPeriodLimitAction(
  set: StoreSet,
  get: StoreGet,
  id: string,
  periodStart: string,
  amount: number,
  note?: string,
): Promise<void> {
  const response = await api.setBudgetPeriodLimit(remoteId(get, id), periodStart, {
    amount,
    ...(note && { note }),
  });
  await apply(set, id, response);
}

export async function removePeriodLimitAction(
  set: StoreSet,
  get: StoreGet,
  id: string,
  periodStart: string,
): Promise<void> {
  const response = await api.removeBudgetPeriodLimit(remoteId(get, id), periodStart);
  await apply(set, id, response);
}
