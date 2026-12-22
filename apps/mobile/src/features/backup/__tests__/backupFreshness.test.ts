import { backupAge, shouldShowBackupCard } from '../backupFreshness';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-22T12:00:00Z');
const ago = (days: number) => new Date(now - days * DAY).toISOString();
const base = {
  status: { lastBackupAt: null, transactionCount: 101, encryptionTier: 0 },
  canEdit: true,
  dismissedAt: null,
  now,
};

describe('backupAge', () => {
  it('has no backup when the date is missing or unreadable', () => {
    expect(backupAge(null, now)).toEqual({ kind: 'never', stale: true });
    expect(backupAge('nope', now).kind).toBe('never');
  });
  it('reads today, days and months', () => {
    expect(backupAge(ago(0), now).kind).toBe('today');
    expect(backupAge(ago(-1), now).kind).toBe('today');
    expect(backupAge(ago(29), now)).toEqual({ kind: 'days', count: 29, stale: false });
    expect(backupAge(ago(89), now)).toEqual({ kind: 'months', count: 2, stale: false });
    expect(backupAge(ago(90), now)).toEqual({ kind: 'months', count: 3, stale: true });
  });
});

describe('shouldShowBackupCard', () => {
  it('shows for enough data with no backup', () => expect(shouldShowBackupCard(base)).toBe(true));
  it('stays hidden before the status loads and for a viewer', () => {
    expect(shouldShowBackupCard({ ...base, status: null })).toBe(false);
    expect(shouldShowBackupCard({ ...base, canEdit: false })).toBe(false);
  });
  it('needs more than 100 transactions, or 20 when encrypted', () => {
    expect(shouldShowBackupCard({ ...base, status: { ...base.status, transactionCount: 100 } })).toBe(false);
    const e2ee = { lastBackupAt: null, transactionCount: 21, encryptionTier: 2 };
    expect(shouldShowBackupCard({ ...base, status: e2ee })).toBe(true);
  });
  it('hides while the backup is fresh', () => {
    expect(shouldShowBackupCard({ ...base, status: { ...base.status, lastBackupAt: ago(10) } })).toBe(false);
    expect(shouldShowBackupCard({ ...base, status: { ...base.status, lastBackupAt: ago(120) } })).toBe(true);
  });
  it('returns 60 days after a dismissal', () => {
    expect(shouldShowBackupCard({ ...base, dismissedAt: now - 59 * DAY })).toBe(false);
    expect(shouldShowBackupCard({ ...base, dismissedAt: now - 60 * DAY })).toBe(true);
  });
});
