import type { Expense, Project } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { isHiddenExpense } from '@/features/expenses/privateExpense';
import { toDateInputValue } from '@/utils/dateInput';

/** The server's cap on `PATCH /expenses/bulk`. */
const CHUNK = 500;

export function chunkAssignIds(ids: string[]): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) chunks.push(ids.slice(i, i + CHUNK));
  return chunks;
}

/** The one rule for what the project screen's total counts. */
export function countsInProjectTotal(e: Pick<Expense, 'isDeleted' | 'isDebt'>): boolean {
  return !e.isDeleted && !e.isDebt;
}

export interface CurrencyTotal {
  currencyCode: string;
  amount: number;
}

/** Per currency, never added together: there is no rate the project total applies. */
export function totalsByCurrency(expenses: Expense[]): CurrencyTotal[] {
  const totals = new Map<string, number>();
  for (const e of expenses) {
    if (!countsInProjectTotal(e)) continue;
    totals.set(e.currencyCode, (totals.get(e.currencyCode) ?? 0) + e.amount);
  }
  return [...totals].map(([currencyCode, amount]) => ({ currencyCode, amount }));
}

export function formatTotals(totals: CurrencyTotal[]): string {
  return totals.map((t) => formatCurrency(t.amount, t.currencyCode)).join(' + ');
}

export interface ProjectAssignPlan {
  /** Rows the action changes: rows already where they are asked to go are left out. */
  ids: string[];
  /** How many of them leave another project. */
  moved: number;
  totals: CurrencyTotal[];
}

export function planProjectAssign(
  expenses: Expense[],
  selectedIds: Set<string>,
  projectId: string | null,
  currentUserId: string | undefined,
): ProjectAssignPlan {
  const changing = expenses.filter(
    (e) =>
      selectedIds.has(e.id) &&
      !e.isDeleted &&
      // Another member's private row: the server skips it.
      !isHiddenExpense(e, currentUserId) &&
      (projectId ? e.projectId !== projectId : !!e.projectId),
  );
  return {
    ids: changing.map((e) => e.id),
    moved: projectId ? changing.filter((e) => !!e.projectId).length : 0,
    totals: totalsByCurrency(changing),
  };
}

/**
 * What "Add expenses" on a project screen offers: spend that is in no project.
 * `withinDates` limits it to the project's start/end days, when it has them.
 */
export function addableExpenses(
  expenses: Expense[],
  project: Pick<Project, 'startDate' | 'endDate'>,
  withinDates: boolean,
  currentUserId: string | undefined,
): Expense[] {
  const from = withinDates && project.startDate ? toDateInputValue(new Date(project.startDate)) : null;
  const to = withinDates && project.endDate ? toDateInputValue(new Date(project.endDate)) : null;
  return expenses
    .filter((e) => {
      if (!countsInProjectTotal(e) || e.projectId || e.isPlanned || e.isSplitReceivable) return false;
      if (isHiddenExpense(e, currentUserId)) return false;
      const day = toDateInputValue(new Date(e.date));
      return (!from || day >= from) && (!to || day <= to);
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
