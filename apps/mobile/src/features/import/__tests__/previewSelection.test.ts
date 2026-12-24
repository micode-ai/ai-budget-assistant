import type { ImportRow } from '@budget/shared-types';
import {
  seedSelected,
  toggleSelected,
  ensureSelected,
  deselect,
  rowsToCommit,
} from '../previewSelection';

const row = (idx: number, alreadyImported = false) => ({ idx, alreadyImported }) as ImportRow;

describe('previewSelection', () => {
  const rows = [row(0), row(1, true), row(2)];

  it('seeds every row except already-imported ones', () => {
    expect([...seedSelected(rows)]).toEqual([0, 2]);
    expect(seedSelected([]).size).toBe(0);
  });

  it('toggles without mutating the input', () => {
    const a = new Set([0]);
    const b = toggleSelected(a, 2);
    expect([...b].sort()).toEqual([0, 2]);
    expect([...a]).toEqual([0]);
    expect([...toggleSelected(b, 0)]).toEqual([2]);
  });

  it('ensureSelected keeps identity when already ticked', () => {
    const a = new Set([1]);
    expect(ensureSelected(a, 1)).toBe(a);
    const b = ensureSelected(a, 3);
    expect(b).not.toBe(a);
    expect(b.has(3)).toBe(true);
    expect(a.has(3)).toBe(false);
  });

  it('deselect removes without mutating', () => {
    const a = new Set([0, 1]);
    expect([...deselect(a, 0)]).toEqual([1]);
    expect(a.size).toBe(2);
  });

  it('rowsToCommit never includes an already-imported row, even if ticked', () => {
    expect(rowsToCommit(rows, new Set([0, 1, 2])).map((r) => r.idx)).toEqual([0, 2]);
    expect(rowsToCommit(rows, new Set())).toEqual([]);
  });
});

describe('seedSelected with a skipReason', () => {
  it('leaves a card bill payment unticked but still committable once ticked', () => {
    const rows = [row(0), { ...row(1), skipReason: 'card_bill_payment' } as ImportRow];
    expect([...seedSelected(rows)]).toEqual([0]);
    expect(rowsToCommit(rows, new Set([0, 1]))).toHaveLength(2);
  });
});
