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

## Telling the members
`remove` and `restore` call `AccountNoticeService` (push + e-mail to every member except the actor, copy in
`account-notice-i18n.ts`). `GET /accounts/removed` lists, for a non-owner, the deleted accounts they belong
to; the app reads it when its selected account vanishes (`accountStore.loadAccountsFromServer`) and
`useDeletedAccountNotice` explains. `AccountContextGuard` answers `403 ACCOUNT_DELETED`, which triggers that
reload on an already running device.

## Invariants
- A deleted account is closed to reads and writes for everyone, the owner included. Any new path that
  resolves an account without `AccountContextGuard` checks `deletedAt` itself.
- A request with no `X-Account-Id` whose DEFAULT account is deleted falls back to a live membership. Without
  this a member who had made the shared account their default is locked out of the whole app.
- Notices go out only when the call changed the state, so a repeated delete sends nothing.
- Non-owners get no export during the window; they ask the owner.
- A query over all of a user's memberships (All Accounts, wallet summaries, context hints, transfers)
  filters `account.deletedAt`; the guard does not reach it.
- A queued create or delete is sent with the row's own `X-Account-Id`. The app can change the selected
  account in the middle of a sync loop, and the row would land in another account.
- `ACCOUNT_DELETED` is retriable (`syncRetry.ts`), so a queued row waits for a restore.
- A cron that creates rows or notifies about an account skips `deletedAt != null`. Otherwise a deleted
  account keeps auto-charging subscriptions and pushing reminders.
- Filter on `deletedAt`, not `isActive`: archived trips are listed whatever `isActive` says.
- A repeated delete must not move `deletedAt`, or the window restarts.
- No text promises permanent erasure: nothing purges the data.

## Known gaps
- No purge job and no "Delete now". After the window the rows stay, only restore is refused.
- Telegram, WhatsApp and Slack links keep pointing at a deleted account and can still write to it.
- A device signed in fresh after the deletion shows no in-app explanation, only the push and e-mail did.
- Deleting and restoring repeatedly sends members a notice every time; there is no cap.
- After a restore, subscription auto-charge catches up the missed periods one per day.

## History
[ABA-1016](https://github.com/micode-ai/ai-budget-assistant/issues/1059),
[ABA-1020](https://github.com/micode-ai/ai-budget-assistant/issues/1063).
