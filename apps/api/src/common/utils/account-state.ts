/**
 * An account that takes writes and reminders: neither deleted nor archived. A cron or a picker
 * filters with `account: LIVE_ACCOUNT` (docs/wiki/features/account-archive.md).
 */
export const LIVE_ACCOUNT = { deletedAt: null, archivedAt: null };
