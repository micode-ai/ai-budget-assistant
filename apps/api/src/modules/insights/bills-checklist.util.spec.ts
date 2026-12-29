import { resolveBills, matchBill, type BillInput, type BillExpense, namesMatch } from './bills-checklist.util';

const d = (s: string) => new Date(`${s}T00:00:00`);
const start = d('2026-12-01');
const end = d('2026-12-31');
const bill = (o: Partial<BillInput> = {}): BillInput => ({
  key: 'b1', label: 'Netflix', dueDate: d('2026-12-10'), amount: 50, currencyCode: 'PLN', ...o,
});
const exp = (o: Partial<BillExpense> = {}): BillExpense => ({
  id: 'e1', amount: 50, currencyCode: 'PLN', date: d('2026-12-09'), merchant: 'NETFLIX.COM', ...o,
});

describe('bills checklist matching', () => {
  it('ticks on name + amount within band', () => {
    expect(matchBill(bill(), [exp({ amount: 55 })], start, end)).toEqual({ status: 'paid', expenseId: 'e1' });
  });
  it('only suggests when the name matches but the amount is out of band', () => {
    expect(matchBill(bill(), [exp({ amount: 120 })], start, end).status).toBe('suggested');
  });
  it('only suggests on category + amount without a name match', () => {
    const r = matchBill(bill({ categoryId: 'c' }), [exp({ merchant: 'Other', categoryId: 'c' })], start, end);
    expect(r.status).toBe('suggested');
  });
  it('never matches another currency or a payment long before the due date', () => {
    expect(matchBill(bill(), [exp({ currencyCode: 'EUR' })], start, end).status).toBe('none');
    expect(matchBill(bill({ dueDate: d('2026-12-28') }), [exp()], start, end).status).toBe('none');
  });
  it('one expense settles at most one bill', () => {
    const r = resolveBills([bill({ key: 'a' }), bill({ key: 'b', dueDate: d('2026-12-12') })], [exp()], d('2026-12-05'), start, end);
    expect(r.map((x) => x.status)).toEqual(['paid', 'due']);
  });
  it('marks unpaid past-due bills overdue', () => {
    const r = resolveBills([bill()], [], d('2026-12-20'), start, end);
    expect(r[0].status).toBe('overdue');
  });

  describe('recurring bills (ABA-945)', () => {
    const rec = (o: Partial<BillInput> = {}) => bill({ label: 'Electricity', amount: 140, anyAmount: true, recurringId: 'r1', ...o });
    it('tick on a name match at any amount', () => {
      expect(matchBill(rec(), [exp({ merchant: 'Electricity', amount: 410 })], start, end).status).toBe('paid');
    });
    it('tick on an instance of the same series, whatever its name, amount or currency', () => {
      const e = exp({ merchant: 'Something else', amount: 9, currencyCode: 'EUR', recurringId: 'r1' });
      expect(matchBill(rec(), [e], start, end)).toEqual({ status: 'paid', expenseId: 'e1' });
    });
    it('still need a name match or the series: category and amount alone only suggest', () => {
      const r = matchBill(rec({ categoryId: 'c' }), [exp({ merchant: 'Other', amount: 140, categoryId: 'c' })], start, end);
      expect(r.status).toBe('suggested');
    });
    it('a series keeps its own expense when an earlier bill matches it by name', () => {
      const gaz = rec({ key: 'gaz', label: 'Gaz', dueDate: d('2026-12-20'), amount: 475, recurringId: 'r1' });
      const gen = rec({ key: 'gen', label: 'G.EN. GAZ ENERGIA', dueDate: d('2026-12-29'), amount: 691, recurringId: 'r2' });
      const paid = exp({ merchant: 'G.EN. GAZ ENERGIA', amount: 691, date: d('2026-12-29'), recurringId: 'r2' });
      const r = resolveBills([gaz, gen], [paid], d('2026-12-29'), start, end);
      expect(r.map((x) => [x.key, x.status])).toEqual([['gaz', 'overdue'], ['gen', 'paid']]);
    });
    it('keep the early-payment window', () => {
      expect(matchBill(rec({ dueDate: d('2026-12-28') }), [exp({ merchant: 'Electricity', recurringId: 'r1' })], start, end).status).toBe('none');
    });
  });
});

describe('namesMatch (ABA-1038)', () => {
  it('a short name matches a whole word, never the inside of another word', () => {
    expect(namesMatch('Gaz', 'SUPERTHINGS-MAGAZYN1')).toBe(false);
    expect(namesMatch('Gaz', null, 'PGNiG gaz grudzień')).toBe(true);
    expect(namesMatch('Magazyn Extra', 'GAZ')).toBe(false);
  });

  it('a longer name still matches as part of a word', () => {
    expect(namesMatch('Spotify', 'SPOTIFYAB')).toBe(true);
    expect(namesMatch('Netflix', 'NETFLIX.COM')).toBe(true);
  });
});
