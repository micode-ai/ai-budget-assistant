import React from 'react';
import { router } from 'expo-router';
import { formatCurrency } from '@budget/shared-utils';
import type { SavingsGoal } from '@budget/shared-types';
import { PlanRow } from '../PlanSection';

/** Active goals, furthest along first: name, saved / target, progress. */
export function GoalsSummary({ goals }: { goals: SavingsGoal[] }) {
  return (
    <>
      {goals.map((goal) => (
        <PlanRow
          key={goal.id}
          title={goal.name}
          value={`${formatCurrency(goal.currentAmount, goal.currencyCode)} / ${formatCurrency(goal.targetAmount, goal.currencyCode)}`}
          percent={goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0}
          onPress={() => router.push(`/goals/${encodeURIComponent(goal.id)}`)}
        />
      ))}
    </>
  );
}
