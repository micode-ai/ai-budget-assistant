# Archive a finished account

## What this is
The owner of a closed side business or an abandoned shared household can archive the account: it leaves
the switcher and every picker, becomes read-only, stops reminding, and keeps its history. Reversible.
Not the same as [deleting](account-restore.md), and trips have their own "archive trip" (`tripStatus`).

## Entry points
- `apps/api/src/modules/accounts/accounts.service.ts` — `archive`, `unarchive`, `findArchivedForUser`
- `apps/api/src/common/middleware/account-context.middleware.ts` — the read-only rule
- `apps/api/src/common/utils/account-state.ts` — `LIVE_ACCOUNT`
- `apps/api/src/common/bot-live-account.ts` — moving a bot chat off an archived account
- `apps/mobile/src/stores/accountStore.ts` — `archivedAccounts`, `asReadOnly`
- `apps/mobile/src/components/settings/accounts/ArchivedAccounts.tsx`, `confirmArchiveAccount.ts`;
  `components/account/ArchivedBanner.tsx`

## Key concepts
`Account.archivedAt` marks it; `isActive` stays `true`. `GET /accounts` omits archived accounts and
`GET /accounts/archived` lists them, so an app build that predates the feature simply stops seeing one.

In the app the archived account joins `accounts` only while it is selected, with `myRole: 'viewer'`.
`canEdit()`, `isOwner()` and every "accounts I can write to" filter then leave it out without knowing about
archiving. The real role stays on `archivedAccounts`, which is where Unarchive is offered.

An archived account counts neither against the plan's account limit nor the one-per-type rule, as a deleted
one does not. Unarchive re-checks both.

## Invariants
- Writes are refused with `403 ACCOUNT_ARCHIVED`. A new path that resolves an account without
  `AccountContextGuard` (a body or path account id, a bot button, a guest page, a delivery channel) checks
  `archivedAt` itself. MCP write tools never pass the HTTP guards: `runMcpTool` refuses them (`refuseArchived`).
- A cron that creates rows or notifies about an account filters with `LIVE_ACCOUNT`.
- `ACCOUNT_ARCHIVED` is retriable in `syncRetry.ts`. Treating it as final marks rows recorded offline as
  synced and loses them.
- Unarchive moves overdue `UserSubscription.nextRenewalDate` forward. The renewal cron books one charge per
  run for an overdue row, so without this it back-charges the whole archived period day by day.
- The owner's default account cannot be archived. A member whose default it is gets a live one when a
  request carries no `X-Account-Id`.
- Past figures stay in all-accounts analytics and net worth, labelled by `archived` on each account entry.

## Known gaps
- No zero-balance requirement: the confirm dialog says the remaining balance stays in net worth.
- Bot receipt-confirm state captured before the archive is not re-checked; it expires by its TTL.
- A receipt-split guest link shared before the archive still works.
- On native, a cold start while viewing an archived account can open a live one instead.
- The AI chat is a POST, so it cannot be asked about an archived account.

## History
[ABA-1049](https://github.com/micode-ai/ai-budget-assistant/issues/1092).
