import { nextExpenseAmount } from '../itemAmountDelta';

describe('nextExpenseAmount (ABA-886)', () => {
  it('adds an added line to the total', () => {
    expect(nextExpenseAmount(141.89, 0, 1.5)).toBe(143.39);
  });

  it('moves the total by the delta of an edited line, not to the sum of the lines', () => {
    // A 100 receipt with a 10 discount: lines 60 + 50 = 110, total 100.
    // Correcting the 50 line to 45 makes the total 95 — re-summing would give 105.
    expect(nextExpenseAmount(100, 50, 45)).toBe(95);
  });

  it('takes a deleted line off the total', () => {
    expect(nextExpenseAmount(143.39, 1.5, 0)).toBe(141.89);
  });

  it('rounds to cents and never goes below zero', () => {
    expect(nextExpenseAmount(0.1, 0, 0.2)).toBe(0.3);
    expect(nextExpenseAmount(5, 10, 0)).toBe(0);
  });
});
