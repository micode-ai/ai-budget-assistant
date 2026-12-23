# Restore a deleted account

## What this is
An owner who deleted a whole account can bring it back for 30 days. Before this, deletion only cleared
`isActive`, yet the app presented it as permanent and nothing could undo it.

## Entry points
- `apps/api/src/modules/accounts/accounts.service.ts` — `remove`, `findDeletedForUser`, `restore`, `RESTORE_WINDOW_DAYS`
- `apps/mobile/src/components/settings/accounts/RecentlyDeletedAccounts.tsx` — the list, phone and desktop
- `apps/mobile/src/components/settings/accounts/confirmDeleteAccount.ts` — the one delete confirmation

## Key concepts
`Account.deletedAt` marks a deletion; `isActive=false` is set alongside it. Memberships are never removed,
so restore only clears the two fields and everyone regains access. Connected-app grants are dropped at
deletion (`dropAccountFromGrants`) and are not brought back.

Restore is owner-only and applies the same plan limit and one-per-owner type rule as creating an account.

## Invariants
- A cron that creates rows or notifies about an account skips `deletedAt != null`. Otherwise a deleted
  account keeps auto-charging subscriptions and pushing reminders.
- Filter on `deletedAt`, not `isActive`: archived trips are listed whatever `isActive` says.
- A repeated delete must not move `deletedAt`, or the window restarts.
- No text promises permanent erasure: nothing purges the data.

## Known gaps
- No purge job and no "Delete now". After the window the rows stay, only restore is refused.
- Members of a shared account are not told about deletion or restore.
- `AccountContextGuard` does not look at `deletedAt`, so a device that still sends the id can read and write it.
- After a restore, subscription auto-charge catches up the missed periods one per day.

## History
[ABA-1016](https://github.com/micode-ai/ai-budget-assistant/issues/1059).
