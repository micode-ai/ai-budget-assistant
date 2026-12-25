import type { ImportRow, ImportTargetAccount } from '@budget/shared-types';

/**
 * Which account and category each previewed row goes to (ABA-1039). Pure, shared by phone and
 * desktop. The server only suggests; the client commits each account's rows separately.
 */
export interface RowTarget {
  accountId: string;
  categoryId?: string;
}

export type RowTargets = ReadonlyMap<number, RowTarget>;

/** The current account is always the first one the server lists. */
export function currentTarget(accounts: readonly ImportTargetAccount[]): string | undefined {
  return accounts[0]?.id;
}

export function targetIn(row: ImportRow, accountId: string): RowTarget {
  const categoryId = row.categorySuggestions?.[accountId];
  return categoryId ? { accountId, categoryId } : { accountId };
}

/** The server's suggestion for every row; empty when it offered no accounts. */
export function seedTargets(rows: readonly ImportRow[], accounts: readonly ImportTargetAccount[]): RowTargets {
  const current = currentTarget(accounts);
  if (!current) return new Map();
  const known = new Set(accounts.map((a) => a.id));
  return new Map(
    rows
      .filter((r) => r.kind !== 'fx')
      .map((r) => [
        r.idx,
        targetIn(r, r.suggestedAccountId && known.has(r.suggestedAccountId) ? r.suggestedAccountId : current),
      ]),
  );
}

/** The account already holds this line, so importing it there would record it twice. */
export function isRecordedIn(row: ImportRow, accountId: string | undefined): boolean {
  return row.alreadyImported || (!!accountId && !!row.duplicateAccountIds?.includes(accountId));
}

const payeeOf = (r: ImportRow) => `${r.kind}|${(r.merchant || r.description).trim().toLowerCase()}`;

/**
 * The row and every other row of its payee still to import. One already recorded where it points is
 * left out: moving it along with the rest would tick it and record the money twice.
 */
export function samePayee(rows: readonly ImportRow[], row: ImportRow, targets: RowTargets): ImportRow[] {
  const key = payeeOf(row);
  return rows.filter(
    (r) => r.idx === row.idx || (payeeOf(r) === key && !isRecordedIn(r, targets.get(r.idx)?.accountId)),
  );
}

/** Rows headed to another account, without those already recorded there. */
export function rowsElsewhere(rows: readonly ImportRow[], targets: RowTargets, current: string): ImportRow[] {
  return rows.filter((r) => {
    const id = targets.get(r.idx)?.accountId;
    return !!id && id !== current && !isRecordedIn(r, id);
  });
}

export function assign(targets: RowTargets, rows: readonly ImportRow[], targetFor: (row: ImportRow) => RowTarget): RowTargets {
  const next = new Map(targets);
  for (const r of rows) next.set(r.idx, targetFor(r));
  return next;
}

/** After rows moved: a line its new account already holds is unticked, one that became free is ticked. */
export function reselect(
  selected: ReadonlySet<number>,
  moved: readonly ImportRow[],
  before: RowTargets,
  after: RowTargets,
): Set<number> {
  const next = new Set(selected);
  for (const r of moved) {
    if (isRecordedIn(r, after.get(r.idx)?.accountId)) next.delete(r.idx);
    else if (isRecordedIn(r, before.get(r.idx)?.accountId)) next.add(r.idx);
  }
  return next;
}

export interface AccountShare {
  accountId: string;
  name: string;
  rows: ImportRow[];
}

/**
 * The ticked rows by destination, in the server's account order, each carrying its category. A row
 * accepted as a transfer stays in the current account: its pair is matched against that one.
 */
export function splitByAccount(
  rows: readonly ImportRow[],
  targets: RowTargets,
  transferRowIdxs: ReadonlySet<number>,
  accounts: readonly ImportTargetAccount[],
): AccountShare[] {
  const current = currentTarget(accounts);
  const shares = accounts.map((a): AccountShare => ({ accountId: a.id, name: a.name, rows: [] }));
  const byId = new Map(shares.map((s) => [s.accountId, s]));
  for (const row of rows) {
    const target = transferRowIdxs.has(row.idx) ? undefined : targets.get(row.idx);
    const share = byId.get(target?.accountId ?? current ?? '');
    share?.rows.push(target?.categoryId ? { ...row, categoryId: target.categoryId } : row);
  }
  return shares.filter((s) => s.rows.length > 0);
}
