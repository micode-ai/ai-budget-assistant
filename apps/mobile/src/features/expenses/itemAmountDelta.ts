/**
 * ABA-886: the expense total after a hand edit of one receipt line.
 *
 * The total moves by the line's DELTA (new price − old price), never becomes
 * Σ lines: a receipt's total is net of a basket discount and includes a bottle
 * deposit that is not a line, so re-summing the lines would silently drop or
 * add exactly those amounts. Pass `0` for the side that does not exist — an
 * added line has no old price, a deleted one no new price.
 *
 * Rounded to cents, never below zero.
 */
export function nextExpenseAmount(current: number, oldLinePrice: number, newLinePrice: number): number {
  const next = Math.round((current - oldLinePrice + newLinePrice) * 100) / 100;
  return next > 0 ? next : 0;
}
