import type { Expense } from '@budget/shared-types';
import { addableExpenses, chunkAssignIds, planProjectAssign } from '../bulkAssignProject';

const row = (id: string, over: Partial<Expense> = {}) =>
  ({ id, userId: 'me', amount: 10, currencyCode: 'PLN', date: new Date(2026, 4, 10, 12), isDeleted: false, ...over }) as Expense;

describe('planProjectAssign', () => {
  const rows = [
    row('a'),
    row('b', { projectId: 'other', currencyCode: 'EUR', amount: 5 }),
    row('c', { projectId: 'p' }),
    row('d', { isDebt: true }),
    row('e', { isPrivate: true, userId: 'partner' }),
  ];
  const all = new Set(rows.map((r) => r.id));

  it('leaves out rows already there and counts the ones that move', () => {
    expect(planProjectAssign(rows, all, 'p', 'me')).toEqual({
      ids: ['a', 'b', 'd'],
      moved: 1,
      totals: [
        { currencyCode: 'PLN', amount: 10 },
        { currencyCode: 'EUR', amount: 5 },
      ],
    });
  });

  it('removing takes only rows that are in a project', () => {
    expect(planProjectAssign(rows, all, null, 'me')).toMatchObject({ ids: ['b', 'c'], moved: 0 });
  });
});

describe('addableExpenses', () => {
  const rows = [
    row('before', { date: new Date(2026, 3, 30, 12) }),
    row('first', { date: new Date(2026, 4, 1, 0, 30) }),
    row('last', { date: new Date(2026, 4, 31, 23, 30) }),
    row('taken', { projectId: 'x' }),
    row('planned', { isPlanned: true }),
    row('debt', { isDebt: true }),
    row('receivable', { isSplitReceivable: true }),
  ];
  const project = { startDate: new Date(2026, 4, 1, 12), endDate: new Date(2026, 4, 31, 12) };

  it('keeps unassigned spend inside the project days, newest first', () => {
    expect(addableExpenses(rows, project, true, 'me').map((e) => e.id)).toEqual(['last', 'first']);
  });

  it('drops the date limit when asked', () => {
    expect(addableExpenses(rows, project, false, 'me').map((e) => e.id)).toEqual(['last', 'first', 'before']);
  });
});

describe('chunkAssignIds', () => {
  it('splits at the server cap', () => {
    const ids = Array.from({ length: 1001 }, (_, i) => String(i));
    expect(chunkAssignIds(ids).map((c) => c.length)).toEqual([500, 500, 1]);
  });
});
