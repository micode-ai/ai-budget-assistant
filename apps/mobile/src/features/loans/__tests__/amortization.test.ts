import {
  annuityPayment,
  buildSchedule,
  instalmentDate,
  loanStatus,
  matchedInstalments,
  overpaymentEffect,
  overpaymentHistory,
  parseLoanNumber,
  rateChangeEffects,
  type LoanTerms,
} from '../amortization';

const loan: LoanTerms = {
  principal: 100000,
  annualRate: 6,
  termMonths: 360,
  startDate: '2025-01-15',
  paymentDay: 10,
  balanceOverride: null,
  balanceAsOf: null,
};

const sum = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;

describe('loan amortisation', () => {
  it('matches the textbook annuity and repays exactly the principal', () => {
    expect(annuityPayment(100000, 6, 360)).toBe(599.55);
    const rows = buildSchedule(loan);
    expect(rows).toHaveLength(360);
    expect(rows[0]).toMatchObject({ date: '2025-02-10', payment: 599.55, interest: 500, principal: 99.55 });
    expect(rows[359].balance).toBe(0);
    expect(sum(rows.map((r) => r.principal))).toBe(100000);
  });

  it('handles a zero rate', () => {
    const rows = buildSchedule({ ...loan, principal: 1000, annualRate: 0, termMonths: 3 });
    expect(rows.map((r) => r.payment)).toEqual([333.33, 333.33, 333.34]);
  });

  it('clamps the payment day to the month and crosses years', () => {
    expect(instalmentDate('2025-01-31', 31, 1)).toBe('2025-02-28');
    expect(instalmentDate('2025-11-05', 31, 3)).toBe('2026-02-28');
  });

  it('counts an instalment as paid on its date', () => {
    expect(loanStatus(loan, '2025-02-09').paidCount).toBe(0);
    const status = loanStatus(loan, '2025-02-10');
    expect(status).toMatchObject({ paidCount: 1, remaining: 99900.45, interestPaid: 500, monthsLeft: 359 });
    expect(status.payoffDate).toBe('2055-01-10');
  });

  it('re-amortises from a trued-up balance over the remaining term', () => {
    const trued = { ...loan, balanceOverride: 50000, balanceAsOf: '2025-03-20' };
    const status = loanStatus(trued, '2025-03-20');
    expect(status).toMatchObject({ remaining: 50000, percentRepaid: 50, monthsLeft: 358 });
    expect(status.next?.payment).toBe(annuityPayment(50000, 6, 358));
    expect(buildSchedule(trued)).toHaveLength(360);
  });

  it('still owes a balance trued up after the term ended', () => {
    const short = { ...loan, termMonths: 3, balanceOverride: 3000, balanceAsOf: '2025-09-20' };
    const status = loanStatus(short, '2025-09-20');
    expect(status).toMatchObject({ remaining: 3000, monthsLeft: 1 });
    expect(status.next?.date).toBe('2025-10-10');
  });

  it('reads grouped amounts and refuses ambiguous ones', () => {
    expect(parseLoanNumber('1 250\u00a0000,50')).toBe(1250000.5);
    expect(parseLoanNumber('7.125', 3)).toBe(7.125);
    for (const bad of ['250,000', '1.250,50', '12abc', '']) expect(parseLoanNumber(bad)).toBeNaN();
  });

  it('closes a loan trued up to zero', () => {
    const status = loanStatus({ ...loan, balanceOverride: 0, balanceAsOf: '2025-03-20' }, '2025-04-01');
    expect(status).toMatchObject({ remaining: 0, percentRepaid: 100, monthsLeft: 0, next: null });
  });

  it('shortens the term and saves interest when overpaying', () => {
    expect(overpaymentEffect(loan, 0, '2025-02-10')).toMatchObject({ monthsSaved: 0, interestSaved: 0 });
    const effect = overpaymentEffect(loan, 100, '2025-02-10');
    expect(effect.monthsSaved).toBeGreaterThan(90);
    expect(effect.interestSaved).toBeGreaterThan(30000);
    expect(effect.payoffDate! < '2048-01-01').toBe(true);
  });

  it('marks one instalment per payment, ignoring small ones', () => {
    const rows = buildSchedule(loan);
    const matched = matchedInstalments(rows, [
      { date: '2025-02-09', amount: 599.55 },
      { date: '2025-02-20', amount: 12 },
      { date: '2025-04-14', amount: 600 },
    ]);
    expect([...matched].sort()).toEqual([1, 3]);
  });
});

describe('loan rate changes', () => {
  // Instalments fall on the 10th from 2025-02-10.
  const change = (date: string, annualRate: number, keep: 'term' | 'instalment' = 'term') => ({ date, annualRate, keep });
  const original = buildSchedule(loan);

  it('leaves earlier rows alone and keeps the term', () => {
    const rows = buildSchedule({ ...loan, rateChanges: [change('2026-01-01', 8)] });
    expect(rows.slice(0, 11)).toEqual(original.slice(0, 11));
    expect(rows[11]).toMatchObject({ date: '2026-01-10', annualRate: 8 });
    expect(rows[11].payment).toBe(annuityPayment(rows[10].balance, 8, 349));
    expect(rows).toHaveLength(360);
    expect(sum(rows.map((r) => r.principal))).toBe(100000);
  });

  it('starts the new rate after an instalment dated the same day', () => {
    const rows = buildSchedule({ ...loan, rateChanges: [change('2025-02-10', 8)] });
    expect(rows[0].annualRate).toBe(6);
    expect(rows[1].annualRate).toBe(8);
  });

  it('keeps the instalment and moves the end', () => {
    const up = buildSchedule({ ...loan, rateChanges: [change('2026-01-01', 6.5, 'instalment')] });
    const down = buildSchedule({ ...loan, rateChanges: [change('2026-01-01', 5, 'instalment')] });
    expect(up[11].payment).toBe(599.55);
    expect(up.length).toBeGreaterThan(360);
    expect(down.length).toBeLessThan(360);
    expect(down[down.length - 1].balance).toBe(0);
    expect(sum(up.map((r) => r.principal))).toBe(100000);
  });

  it('keeps the term instead when the instalment would not cover the interest', () => {
    const rows = buildSchedule({ ...loan, rateChanges: [change('2026-01-01', 20, 'instalment')] });
    expect(rows).toHaveLength(360);
    expect(rows[11].payment).toBeGreaterThan(rows[11].interest);
  });

  it('caps a kept instalment at 600 rows', () => {
    const rows = buildSchedule({ ...loan, rateChanges: [change('2025-01-20', 7.19, 'instalment')] });
    expect(rows).toHaveLength(600);
    expect(rows[599].balance).toBe(0);
  });

  it('keeps the instalment last charged, not one that was replaced before any row', () => {
    const rows = buildSchedule({
      ...loan,
      rateChanges: [change('2026-01-01', 8), change('2026-01-05', 6, 'instalment')],
    });
    expect(rows[11].payment).toBe(599.55);
    expect(rows).toHaveLength(360);
  });

  it('applies several changes in date order', () => {
    const rows = buildSchedule({ ...loan, rateChanges: [change('2027-01-01', 4), change('2026-01-01', 8)] });
    expect([rows[0], rows[11], rows[23]].map((r) => r.annualRate)).toEqual([6, 8, 4]);
  });

  it('combines with a true-up on either side of it', () => {
    const trued = { ...loan, balanceOverride: 50000, balanceAsOf: '2025-06-20' };
    const before = buildSchedule({ ...trued, rateChanges: [change('2025-03-01', 8)] });
    expect(before[4].annualRate).toBe(8);
    expect(before[5].payment).toBe(annuityPayment(50000, 8, 355));

    const after = buildSchedule({ ...trued, rateChanges: [change('2025-09-01', 8)] });
    expect(after[5].payment).toBe(annuityPayment(50000, 6, 355));
    expect(after[7].payment).toBe(annuityPayment(after[6].balance, 8, 353));
  });

  it('reports the instalment from X to Y', () => {
    const [effect] = rateChangeEffects({ ...loan, rateChanges: [change('2026-01-01', 8)] });
    expect(effect.before).toBe(599.55);
    expect(effect.after).toBe(buildSchedule({ ...loan, rateChanges: [change('2026-01-01', 8)] })[11].payment);
    expect(effect.payoffAfter).toBe(effect.payoffBefore);
  });

  it('computes an overpayment at the new rate', () => {
    const changed = { ...loan, rateChanges: [change('2026-01-01', 8)] };
    const today = '2026-02-15';
    const effect = overpaymentEffect(changed, 100, today);
    expect(effect.monthsSaved).toBeGreaterThan(0);
    expect(effect.interestSaved).toBeGreaterThan(overpaymentEffect(loan, 100, today).interestSaved);
  });
});

describe('recorded overpayments', () => {
  // Instalments fall on the 10th from 2025-02-10.
  const paid = (date: string, amount: number, keep: 'term' | 'instalment' = 'instalment') => ({ date, amount, keep });
  const original = buildSchedule(loan);

  it('shortens the term when the instalment is kept', () => {
    const rows = buildSchedule({ ...loan, overpayments: [paid('2026-01-01', 10000)] });
    expect(rows.slice(0, 11)).toEqual(original.slice(0, 11));
    expect(rows[11].payment).toBe(599.55);
    expect(rows.length).toBeLessThan(300);
    expect(sum(rows.map((r) => r.principal))).toBe(90000);
  });

  it('lowers the instalment when the term is kept', () => {
    const rows = buildSchedule({ ...loan, overpayments: [paid('2026-01-01', 10000, 'term')] });
    expect(rows).toHaveLength(360);
    expect(rows[11].payment).toBe(annuityPayment(rows[10].balance - 10000, 6, 349));
    expect(rows[11].payment).toBeLessThan(599.55);
  });

  it('holds the lowered instalment through a rate change of the same month', () => {
    const rows = buildSchedule({
      ...loan,
      overpayments: [paid('2026-01-01', 10000, 'term')],
      rateChanges: [{ date: '2026-01-05', annualRate: 6, keep: 'instalment' }],
    });
    expect(rows[11].payment).toBeLessThan(599.55);
    expect(rows).toHaveLength(360);
  });

  it('takes the money off what is left from its date, before the next instalment', () => {
    const withIt = { ...loan, overpayments: [paid('2025-03-10', 10000)] };
    const before = loanStatus(loan, '2025-03-15').remaining;
    expect(loanStatus(withIt, '2025-03-09').remaining).toBe(99900.45);
    expect(loanStatus(withIt, '2025-03-15').remaining).toBe(Math.round((before - 10000) * 100) / 100);
    expect(loanStatus(withIt, '2025-04-10').remaining).toBe(buildSchedule(withIt)[2].balance);
  });

  it('does not take it twice from a bank balance that includes it', () => {
    const trued = { ...loan, overpayments: [paid('2025-03-20', 10000)], balanceOverride: 80000, balanceAsOf: '2025-03-20' };
    expect(loanStatus(trued, '2025-03-25').remaining).toBe(80000);
    expect(overpaymentHistory(trued).interestSaved).toBeGreaterThan(0);
  });

  it('closes the loan when it pays everything off', () => {
    const status = loanStatus({ ...loan, overpayments: [paid('2025-03-20', 500000)] }, '2025-03-20');
    expect(status).toMatchObject({ remaining: 0, monthsLeft: 0, next: null, payoffDate: '2025-03-20' });
  });

  it('reports what each one saved, adding up to the total', () => {
    const history = overpaymentHistory({
      ...loan,
      overpayments: [paid('2027-01-01', 5000), paid('2026-01-01', 10000)],
    });
    expect(history.records.map((r) => r.overpayment.date)).toEqual(['2026-01-01', '2027-01-01']);
    expect(history.records.every((r) => r.interestSaved > 0 && r.monthsSaved > 0)).toBe(true);
    expect(history.interestSaved).toBeCloseTo(sum(history.records.map((r) => r.interestSaved)), 1);
    expect(history.monthsSaved).toBe(sum(history.records.map((r) => r.monthsSaved)));
  });
});

