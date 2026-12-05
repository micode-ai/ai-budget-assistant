import { isDemoAccountId } from '../demo/demoAccount';

/**
 * "Counted accounts" on the device: the accounts the all-accounts screen sums — the switcher's
 * visible list (archived trips are not counted) minus the device exclusion list
 * (`resolveExcludedAccounts`). Viewer accounts count: reading a total is not a write. Demo
 * (sample-data) accounts never count, so a sample-data session cannot add an extra account.
 *
 * Encryption is not known per account on the device; the server leaves encrypted accounts out of
 * `otherAccountsActive`, which is what decides H2.
 */
export function countedAccounts(
  accounts: readonly { id: string; type: string; tripStatus?: string | null }[],
  excluded: readonly string[],
): string[] {
  const skip = new Set(excluded);
  return accounts.filter((a) => a.tripStatus !== 'archived' && !isDemoAccountId(a.id) && !skip.has(a.id)).map((a) => a.id);
}
