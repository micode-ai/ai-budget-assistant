import { getMoveTargets, moveErrorMessageKey } from '../moveTargets';

const acc = (id: string, myRole: 'owner' | 'editor' | 'viewer') => ({ id, myRole });

describe('getMoveTargets', () => {
  it('excludes the current account and viewer accounts', () => {
    const result = getMoveTargets([acc('a', 'owner'), acc('b', 'editor'), acc('c', 'viewer')], 'a');
    expect(result.map((x) => x.id)).toEqual(['b']);
  });

  it('is empty when the only other account is a viewer one', () => {
    expect(getMoveTargets([acc('a', 'owner'), acc('c', 'viewer')], 'a')).toEqual([]);
  });

  it('keeps every writable account when no current account is set', () => {
    expect(getMoveTargets([acc('a', 'owner'), acc('b', 'editor')], null)).toHaveLength(2);
  });
});

describe('moveErrorMessageKey', () => {
  it('explains a 409 EXPENSE_ALREADY_IN_TARGET', () => {
    const err = Object.assign(new Error('x'), { status: 409, code: 'EXPENSE_ALREADY_IN_TARGET' });
    expect(moveErrorMessageKey(err)).toBe('expenseDetail.moveAlreadyInTarget');
  });

  it('falls back to the generic retry message', () => {
    expect(moveErrorMessageKey(new Error('Network'))).toBe('expenseDetail.moveError');
    expect(moveErrorMessageKey(null)).toBe('expenseDetail.moveError');
  });
});
