/**
 * H8 — "mirror pair → transfer": an expense in one of the user's accounts and an income in another
 * of the same amount, a few days apart, is most likely money moved between their own accounts. The
 * server finds the pairs (`ContextHintsResponse.mirrorPairs`, one row in the current account each);
 * this module decides which pair a surface offers and runs the one action that DELETES data.
 *
 * Pure: no store or API import, the action takes its effects as `deps`, so the order is unit-tested.
 * Spec: docs/superpowers/specs/2026-12-05-context-hints-design.md ("H8's action").
 */
import type { ContextHintsResponse, Currency, MirrorPair, MirrorPairRow } from '@budget/shared-types';
import type { AddTransferInput } from '../../stores/accountTransferActions';
import type { TransferPrefill } from '../wallet/transferPrefill';
import { fromDateInputValue } from '../../utils/dateInput';
import { hintKey } from './hintTypes';

export type MirrorRowKind = 'expense' | 'income';

/** A row as the device holds it: the store's own id plus whichever server ids it knows. */
export interface MirrorLocalRow {
  id: string;
  serverId?: string | null;
  clientId?: string | null;
  /** When given, the pair is offered only while this row still has the paired amount/currency. */
  amount?: number | null;
  currencyCode?: string | null;
}

/** The transfer the action records — the transfer form's values. */
export type TransferValues = AddTransferInput & { countAsIncome: boolean };

export type MirrorTransferOutcome = 'done' | 'failed' | 'partial';

export interface MirrorTransferDeps {
  /**
   * Re-reads the CURRENT account's row before anything is written (the store, else the server):
   * true only while it is still the paired row (`rowStillMatchesPair`). False or a throw → `failed`.
   */
  checkLocalRow(kind: MirrorRowKind, row: MirrorPairRow): boolean | Promise<boolean>;
  /**
   * Re-reads the OTHER account's row on the server by its PK under its own account before anything
   * is written. The pairs come from a hints answer (the server caches that part for ten minutes),
   * so the row may have been edited, moved or deleted since. False or a throw → `failed`.
   */
  checkOtherRow(kind: MirrorRowKind, row: MirrorPairRow): Promise<boolean>;
  /** `walletStore.addTransferAwaited`: `failed` already rolled the local transfer back. */
  addTransferAwaited(d: AddTransferInput): Promise<{ status: 'saved' | 'failed' }>;
  /**
   * The CURRENT account's row: an AWAITED server delete by its PK first (web has no SQLite to
   * retry from), then the device copy is dropped without a second request. Throws when the server
   * delete failed — the device copy is then left as it was.
   */
  deleteLocalRow(kind: MirrorRowKind, row: MirrorPairRow): void | Promise<void>;
  /** `api.delete*(row.id, { accountId: row.accountId })` — the server PK, the row's own account. */
  deleteRemoteRow(kind: MirrorRowKind, row: MirrorPairRow): Promise<void>;
}

const toCents = (n: number): number => Math.round(n * 100);

/** The dismissal subject: both rows' server ids. */
export function mirrorSubject(p: MirrorPair): string {
  return `${p.expense.id}|${p.income.id}`;
}

/**
 * The pairs of the answer stamped for `accountId` only (a late answer for another account shows
 * nothing), and of those only the pairs with exactly one row in that account. A missing field is
 * no pairs.
 */
export function mirrorPairsFor(data: ContextHintsResponse | null, accountId: string | null): MirrorPair[] {
  if (!data || !accountId || data.accountId !== accountId) return [];
  const pairs = (data as Partial<ContextHintsResponse>).mirrorPairs ?? [];
  return pairs.filter((p) => (p.expense.accountId === accountId) !== (p.income.accountId === accountId));
}

/** Whether the device row is this pair row: by the server PK or by the clientId, never by a null. */
export function rowMatches(row: MirrorPairRow, local: MirrorLocalRow): boolean {
  const ids = [local.id, local.serverId, local.clientId].filter((v): v is string => !!v);
  return ids.includes(row.id) || (!!row.clientId && ids.includes(row.clientId));
}

function stillPaired(p: MirrorPair, local: MirrorLocalRow): boolean {
  if (local.amount != null && toCents(local.amount) !== toCents(p.amount)) return false;
  if (local.currencyCode != null && local.currencyCode !== p.currencyCode) return false;
  return true;
}

/** Detail screens: the pair whose row of `kind` is this row (and still has the paired amount). */
export function mirrorHintFor(
  pairs: readonly MirrorPair[],
  local: MirrorLocalRow | null,
  kind: MirrorRowKind,
): MirrorPair | null {
  if (!local) return null;
  return pairs.find((p) => rowMatches(p[kind], local) && stillPaired(p, local)) ?? null;
}

/** Wallet: the first pair not dismissed. */
export function walletMirrorPair(pairs: readonly MirrorPair[], dismissed: ReadonlySet<string>): MirrorPair | null {
  return pairs.find((p) => !dismissed.has(hintKey('mirrorTransfer', mirrorSubject(p)))) ?? null;
}

/** The pair's row in the current account and the other one; null when neither is the current. */
export function mirrorSides(
  p: MirrorPair,
  currentAccountId: string,
): { local: { kind: MirrorRowKind; row: MirrorPairRow }; other: { kind: MirrorRowKind; row: MirrorPairRow } } | null {
  if (p.expense.accountId === currentAccountId && p.income.accountId !== currentAccountId) {
    return { local: { kind: 'expense', row: p.expense }, other: { kind: 'income', row: p.income } };
  }
  if (p.income.accountId === currentAccountId && p.expense.accountId !== currentAccountId) {
    return { local: { kind: 'income', row: p.income }, other: { kind: 'expense', row: p.expense } };
  }
  return null;
}

type T = (key: string, options?: Record<string, unknown>) => string;

/** The caption: names the OTHER account, by which side is in the current one. */
export function mirrorHintText(p: MirrorPair, currentAccountId: string, t: T): string {
  return p.expense.accountId === currentAccountId
    ? t('contextHints.mirrorToAccount', { account: p.income.accountName })
    : t('contextHints.mirrorFromAccount', { account: p.expense.accountName });
}

/**
 * The transfer the pair stands for: from the expense's account to the income's, the paired amount
 * in the paired currency at rate 1, on the expense's day (a LOCAL calendar day, never a UTC parse),
 * not counted as income.
 */
export function transferValuesFromPair(p: MirrorPair): TransferValues {
  const currency = p.currencyCode as Currency;
  return {
    fromAccountId: p.expense.accountId,
    toAccountId: p.income.accountId,
    fromCurrency: currency,
    toCurrency: currency,
    fromAmount: p.amount,
    toAmount: p.amount,
    exchangeRate: 1,
    date: fromDateInputValue(p.expense.date, new Date(2000, 0, 1, 12)) ?? new Date(),
    countAsIncome: false,
  };
}

/** A transfer as the wallet store holds it — enough to tell whether it already covers a pair. */
export interface MirrorTransferLike {
  fromAccountId: string;
  toAccountId: string;
  fromCurrency: string;
  fromAmount: number;
  date: Date | string;
  isDeleted?: boolean;
}

const DAY_MS = 86_400_000;

function utcDayNumber(d: Date | string): number | null {
  if (typeof d === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
    if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
  }
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

/**
 * A live transfer between the pair's two accounts (either direction), in the pair's currency, of the
 * pair's amount in cents, within three calendar days of either row — the pair was already recorded
 * (a `partial`, or another device). Defence on the device; the server stops offering such pairs too.
 */
export function pairCoveredByTransfer(p: MirrorPair, transfers: readonly MirrorTransferLike[]): boolean {
  const accounts = [p.expense.accountId, p.income.accountId];
  const days = [utcDayNumber(p.expense.date), utcDayNumber(p.income.date)].filter((d): d is number => d !== null);
  return transfers.some((tr) => {
    if (tr.isDeleted) return false;
    if (!accounts.includes(tr.fromAccountId) || !accounts.includes(tr.toAccountId)) return false;
    if (tr.fromAccountId === tr.toAccountId) return false;
    if (tr.fromCurrency !== p.currencyCode || toCents(tr.fromAmount) !== toCents(p.amount)) return false;
    const day = utcDayNumber(tr.date);
    return day !== null && days.some((d) => Math.abs(d - day) <= 3);
  });
}

/** An account as the device knows it — enough to tell whether the user may write in it. */
export interface MirrorAccountRole {
  id: string;
  myRole?: string | null;
  tripStatus?: string | null;
}

/** Owner or editor and not an archived trip — the same rule as `accountStore.canEdit()`. */
function canWriteIn(accounts: readonly MirrorAccountRole[], accountId: string): boolean {
  const a = accounts.find((x) => x.id === accountId);
  if (!a || a.tripStatus === 'archived') return false;
  return a.myRole === 'owner' || a.myRole === 'editor';
}

/**
 * Checked right before the action runs: the user may still write in BOTH accounts the device
 * knows. An account it does not know (or a viewer role, or an archived trip) runs nothing.
 */
export function mirrorEditable(p: MirrorPair, accounts: readonly MirrorAccountRole[]): boolean {
  return canWriteIn(accounts, p.expense.accountId) && canWriteIn(accounts, p.income.accountId);
}

/** "Edit before saving": the transfer form's prefill, carrying both rows so it replaces them. */
export function mirrorTransferPrefill(p: MirrorPair): TransferPrefill {
  return {
    fromAccountId: p.expense.accountId,
    toAccountId: p.income.accountId,
    amount: p.amount.toFixed(2),
    currencyCode: p.currencyCode as Currency,
    date: p.expense.date,
    mirrorExpenseId: p.expense.id,
    mirrorIncomeId: p.income.id,
  };
}

/** What the transfer form currently holds that decides whether it still stands for the pair. */
export interface MirrorFormRoute {
  fromAccountId: string;
  toAccountId: string;
  fromCurrency: string;
}

/**
 * "Edit before saving": the form still stands for the pair only while it moves money from the
 * expense's account to the income's, in the pair's currency. Another account (picked by hand or by a
 * frequent-transfer chip), a swapped direction or another currency → a plain transfer that deletes
 * nothing. The amount, rate, date and note stay the user's to edit.
 */
export function mirrorFormMatchesPair(p: MirrorPair, form: MirrorFormRoute): boolean {
  return (
    form.fromAccountId === p.expense.accountId &&
    form.toAccountId === p.income.accountId &&
    form.fromCurrency === p.currencyCode
  );
}

/**
 * The transfer form's submit: the pair to replace while the form still stands for it, else null —
 * a plain transfer that deletes nothing. The same rule drives the form's "replaces" note.
 */
export function mirrorPairForSubmit(p: MirrorPair | null, form: MirrorFormRoute): MirrorPair | null {
  return p && mirrorFormMatchesPair(p, form) ? p : null;
}

/** A row as re-read right before the action: from the store, or from the server by its PK. */
export interface MirrorCheckedRow {
  accountId?: string | null;
  amount: number | string;
  currencyCode?: string | null;
  isDeleted?: boolean | null;
}

/**
 * Whether a re-read row is still the paired row: live, in the pair row's account (when the source
 * says), of the paired amount in cents and the paired currency.
 */
export function rowStillMatchesPair(p: MirrorPair, row: MirrorPairRow, current: MirrorCheckedRow | null): boolean {
  if (!current || current.isDeleted) return false;
  if (current.accountId != null && current.accountId !== row.accountId) return false;
  const amount = Number(current.amount);
  if (!Number.isFinite(amount) || toCents(amount) !== toCents(p.amount)) return false;
  return current.currencyCode === p.currencyCode;
}

/** The pair a prefill names (both server ids), among the current account's pairs. */
export function findMirrorPair(
  pairs: readonly MirrorPair[],
  expenseId: string | undefined,
  incomeId: string | undefined,
): MirrorPair | null {
  if (!expenseId || !incomeId) return null;
  return pairs.find((p) => p.expense.id === expenseId && p.income.id === incomeId) ?? null;
}

/** What the action did, and — when it stopped half way — the entry that is still there. */
export interface MirrorTransferResult {
  outcome: MirrorTransferOutcome;
  /** `partial` only: the row that could not be deleted (the alert names its account). */
  remaining: MirrorPairRow | null;
}

/**
 * The action, in the order the spec settles:
 *
 * 0. Before anything is written: the transfer must still stand for the pair (`mirrorFormMatchesPair`
 *    on its values), and both rows are re-read (`checkLocalRow`, then `checkOtherRow`) and must
 *    still be the paired rows. Anything else → `failed`, nothing changed.
 * 1. Record the transfer and WAIT for the server. Not accepted (offline, refused, or thrown) →
 *    `failed`: nothing is deleted (the store already took the local transfer back out).
 * 2. Delete the OTHER account's row on the server, awaited. ANY failure — a 404 included, since the
 *    row may have been moved to a third account rather than deleted — → `partial`: the transfer
 *    stays (no rollback — it is a real record the user can delete), the current row is NOT
 *    deleted, nothing is retried, and the caller names the other account.
 * 3. Delete the current account's row (`deleteLocalRow`, awaited). If it throws — the fallback
 *    server delete failed, or editing is no longer allowed — → `partial` naming this account.
 *
 * A pair with no row in the current account touches nothing. Never throws.
 */
export async function recordMirrorAsTransferDetailed(
  p: MirrorPair,
  currentAccountId: string,
  t: TransferValues,
  deps: MirrorTransferDeps,
): Promise<MirrorTransferResult> {
  const sides = mirrorSides(p, currentAccountId);
  if (!sides) return { outcome: 'failed', remaining: null };
  if (!mirrorFormMatchesPair(p, t)) return { outcome: 'failed', remaining: null };

  try {
    if (!(await deps.checkLocalRow(sides.local.kind, sides.local.row))) {
      console.warn('[mirrorTransfer] this account row is no longer the paired row');
      return { outcome: 'failed', remaining: null };
    }
    if (!(await deps.checkOtherRow(sides.other.kind, sides.other.row))) {
      console.warn('[mirrorTransfer] the other account row is no longer the paired row');
      return { outcome: 'failed', remaining: null };
    }
  } catch (e) {
    console.warn('[mirrorTransfer] could not re-read the paired rows:', e);
    return { outcome: 'failed', remaining: null };
  }

  let saved: { status: 'saved' | 'failed' };
  try {
    saved = await deps.addTransferAwaited(t);
  } catch (e) {
    console.warn('[mirrorTransfer] transfer not recorded:', e);
    return { outcome: 'failed', remaining: null };
  }
  if (saved.status !== 'saved') return { outcome: 'failed', remaining: null };

  try {
    await deps.deleteRemoteRow(sides.other.kind, sides.other.row);
  } catch (e) {
    console.warn('[mirrorTransfer] transfer recorded, the other account row was not deleted:', e);
    return { outcome: 'partial', remaining: sides.other.row };
  }

  try {
    await deps.deleteLocalRow(sides.local.kind, sides.local.row);
  } catch (e) {
    console.warn('[mirrorTransfer] transfer recorded, this account row was not deleted:', e);
    return { outcome: 'partial', remaining: sides.local.row };
  }
  return { outcome: 'done', remaining: null };
}

/** `recordMirrorAsTransferDetailed`, outcome only. */
export async function recordMirrorAsTransfer(
  p: MirrorPair,
  currentAccountId: string,
  t: TransferValues,
  deps: MirrorTransferDeps,
): Promise<MirrorTransferOutcome> {
  return (await recordMirrorAsTransferDetailed(p, currentAccountId, t, deps)).outcome;
}
