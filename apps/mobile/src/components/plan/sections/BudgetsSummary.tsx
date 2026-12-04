import React from 'react';
import { router } from 'expo-router';
import { formatCurrency } from '@budget/shared-utils';
import type { PlanBudgetRow } from '@/features/plan/usePlanScreenData';
import { PlanRow } from '../PlanSection';

/** The budgets closest to their limit: name, spent / limit, progress (as on All budgets). */
export function BudgetsSummary({ rows }: { rows: PlanBudgetRow[] }) {
  return (
    <>
      {rows.map(({ budget, spent, limit, percent }) => (
        <PlanRow
          key={budget.id}
          title={budget.name}
          value={`${formatCurrency(spent, budget.currencyCode)} / ${formatCurrency(limit, budget.currencyCode)}`}
          percent={percent}
          onPress={() => router.push(`/budget/${encodeURIComponent(budget.id)}`)}
        />
      ))}
    </>
  );
}
