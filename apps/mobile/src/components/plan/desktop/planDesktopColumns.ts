import type { PlanSectionId } from '@/features/plan/planSections';

/**
 * The desktop Plan board's two columns: sections alternate by index (left, right, left, …), each
 * column stacking its own cards so a tall section never leaves a hole beside a short one. Budgets
 * and goals are the first two sections whenever both are visible (`buildPlan`'s fixed order), so
 * alternation always puts them side by side rather than one under the other. A hidden section
 * simply closes the gap.
 */
export function splitPlanColumns(sections: PlanSectionId[]): [PlanSectionId[], PlanSectionId[]] {
  const left: PlanSectionId[] = [];
  const right: PlanSectionId[] = [];
  sections.forEach((id, i) => (i % 2 === 0 ? left : right).push(id));
  return [left, right];
}
