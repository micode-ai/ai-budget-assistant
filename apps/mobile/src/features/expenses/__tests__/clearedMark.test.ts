import { clearedProgress, uncheckedIds } from '../clearedMark';

const row = (id: string, date: string, o: Record<string, boolean> = {}) =>
  ({ id, date: new Date(date), isCleared: false, isPlanned: false, isDeleted: false, ...o }) as any;

describe('clearedMark', () => {
  it('counts checked over non-planned, non-deleted rows', () => {
    const rows = [row('a', '2026-12-01', { isCleared: true }), row('b', '2026-12-02'), row('c', '2026-12-03', { isPlanned: true }), row('d', '2026-12-04', { isDeleted: true })];
    expect(clearedProgress(rows)).toEqual({ checked: 1, total: 2 });
  });
  it('uncheckedIds returns only the unchecked rows', () => {
    const rows = [row('a', '2026-12-01T12:00:00'), row('b', '2026-12-09T12:00:00'), row('c', '2026-12-10T12:00:00', { isCleared: true })];
    expect(uncheckedIds(rows)).toEqual(['a', 'b']);
  });
  it('uncheckedIds is null when everything is checked', () => {
    expect(uncheckedIds([row('a', '2026-12-01', { isCleared: true })])).toBeNull();
  });
});
