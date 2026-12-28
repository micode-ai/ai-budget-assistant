import { budgetProgressStatus } from '../budgetProgressStatus';

const web = { isWeb: true, expensesPulled: false, categoriesReady: false, hydrating: false, attempted: false };

describe('budgetProgressStatus (ABA-1072)', () => {
  it('never waits on native, which reads SQLite', () => {
    expect(budgetProgressStatus({ ...web, isWeb: false })).toBe('ready');
  });

  it('is loading on web until the expenses are pulled, also before the first pull starts', () => {
    expect(budgetProgressStatus(web)).toBe('loading');
    expect(budgetProgressStatus({ ...web, hydrating: true, attempted: true })).toBe('loading');
  });

  it('waits for the categories of the same cycle, but not for ever', () => {
    expect(budgetProgressStatus({ ...web, expensesPulled: true, hydrating: true })).toBe('loading');
    expect(budgetProgressStatus({ ...web, expensesPulled: true, hydrating: true, categoriesReady: true })).toBe('ready');
    expect(budgetProgressStatus({ ...web, expensesPulled: true })).toBe('ready');
  });

  it('fails when the pull ended without an answer', () => {
    expect(budgetProgressStatus({ ...web, attempted: true })).toBe('failed');
  });
});
