import type { ReportScope } from '../../components/reports/ReportScopePicker';
import type { HintCandidate } from './hintTypes';

/**
 * Device-decided read hints (wave 2). Both are pure: the screen hooks feed them only data loaded
 * for the CURRENT account/user, and an unsettled load answers `null`.
 */

/**
 * The wallet answered for `accountId`. Native: its SQLite read landed for this account (the local
 * read IS the answer). Web: SQLite is a mock, so only a successful server pull for this account.
 */
export function walletReadyFor(i: {
  web: boolean;
  accountId: string | null;
  localLoadedAccountId: string | null;
  lastPullAccountId: string | null;
  lastPullAt: number | null;
}): boolean {
  if (!i.accountId) return false;
  if (i.web) return i.lastPullAccountId === i.accountId && i.lastPullAt !== null;
  return i.localLoadedAccountId === i.accountId;
}

/**
 * H10: the wallet holds two or more currencies and the user has no rate watch yet. Waits for both
 * the wallet (this account) and the watches (this user). Retires by itself once a watch exists.
 * Subject: the sorted currency codes, so a reorder of the wallet is the same subject.
 */
export function rateAlertHint(i: {
  walletCurrencies: string[];
  walletReady: boolean;
  watchesLoaded: boolean;
  watchCount: number;
}): HintCandidate | null {
  if (!i.walletReady || !i.watchesLoaded) return null;
  if (i.walletCurrencies.length < 2 || i.watchCount !== 0) return null;
  const subject = [...i.walletCurrencies].sort().join(',');
  return { id: 'rateAlert', slot: 'walletCurrencies', subject, write: false };
}

/** The two currencies H10's copy names: the first two in `walletSummary` order. */
export function rateAlertCurrencies(walletCurrencies: string[]): [string, string] {
  return [walletCurrencies[0] ?? '', walletCurrencies[1] ?? ''];
}

/**
 * H12: the report covers only this account while the user has two or more counted accounts
 * (`countedAccounts`). Subject: the current account.
 */
export function reportScopeHint(i: {
  counted: number;
  scope: ReportScope;
  accountId: string | null;
}): HintCandidate | null {
  if (!i.accountId || i.counted < 2 || i.scope !== 'thisAccount') return null;
  return { id: 'reportScope', slot: 'reportScope', subject: i.accountId, write: false };
}
