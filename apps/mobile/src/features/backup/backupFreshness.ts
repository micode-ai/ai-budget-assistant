import type { BackupStatusResponse } from '@budget/shared-types';

export const BACKUP_STALE_DAYS = 90;
export const BACKUP_REPROMPT_DAYS = 60;
/** The card is for accounts with more than this many transactions. */
export const BACKUP_MIN_TRANSACTIONS = 100;
/** Lower for encrypted accounts, where the server cannot read its own copy. */
export const BACKUP_MIN_TRANSACTIONS_E2EE = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

export type BackupAge =
  | { kind: 'never'; stale: true }
  | { kind: 'today'; stale: false }
  | { kind: 'days' | 'months'; count: number; stale: boolean };

export function backupAge(lastBackupAt: string | null, now: number): BackupAge {
  const at = lastBackupAt ? Date.parse(lastBackupAt) : NaN;
  if (!Number.isFinite(at)) return { kind: 'never', stale: true };
  // A server clock ahead of the device reads as today, never as a negative age.
  const days = Math.max(0, Math.floor((now - at) / DAY_MS));
  if (days === 0) return { kind: 'today', stale: false };
  const stale = days >= BACKUP_STALE_DAYS;
  if (days < 30) return { kind: 'days', count: days, stale };
  return { kind: 'months', count: Math.floor(days / 30), stale };
}

export function shouldShowBackupCard(input: {
  status: BackupStatusResponse | null;
  canEdit: boolean;
  dismissedAt: number | null;
  now: number;
}): boolean {
  const { status, canEdit, dismissedAt, now } = input;
  if (!status || !canEdit) return false;
  const min = status.encryptionTier >= 2 ? BACKUP_MIN_TRANSACTIONS_E2EE : BACKUP_MIN_TRANSACTIONS;
  if (status.transactionCount <= min) return false;
  if (dismissedAt !== null && now - dismissedAt < BACKUP_REPROMPT_DAYS * DAY_MS) return false;
  return backupAge(status.lastBackupAt, now).stale;
}
