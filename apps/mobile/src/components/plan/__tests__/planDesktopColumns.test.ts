import { splitPlanColumns } from '../desktop/planDesktopColumns';
import type { PlanSectionId } from '@/features/plan/planSections';

const sameColumn = (cols: [PlanSectionId[], PlanSectionId[]], a: PlanSectionId, b: PlanSectionId) =>
  cols.some((col) => col.includes(a) && col.includes(b));

describe('splitPlanColumns', () => {
  it('alternates the full list by index, budgets and goals in different columns', () => {
    const cols = splitPlanColumns(['budgets', 'goals', 'debts', 'subscriptions', 'wishlist', 'close-out']);
    expect(cols).toEqual([
      ['budgets', 'debts', 'wishlist'],
      ['goals', 'subscriptions', 'close-out'],
    ]);
    expect(sameColumn(cols, 'budgets', 'goals')).toBe(false);
  });

  it('closes the gap when wishlist is hidden, keeping budgets and goals apart', () => {
    const cols = splitPlanColumns(['budgets', 'goals', 'debts', 'subscriptions', 'close-out']);
    expect(cols).toEqual([
      ['budgets', 'debts', 'close-out'],
      ['goals', 'subscriptions'],
    ]);
    expect(sameColumn(cols, 'budgets', 'goals')).toBe(false);
  });

  it('puts a single section in the left column and leaves the right one empty', () => {
    expect(splitPlanColumns(['budgets'])).toEqual([['budgets'], []]);
  });

  it('returns two empty columns for no sections', () => {
    expect(splitPlanColumns([])).toEqual([[], []]);
  });
});
