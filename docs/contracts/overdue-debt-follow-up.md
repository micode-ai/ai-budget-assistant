# Contract: overdue debt follow-up

Extends [debt-notifications](debt-notifications.md).

## Storage (`debt_follow_ups`)
`id`, `debtId` (unique; server PK of the lent expense or borrowed income), `accountId` (cascade),
`snoozedUntil` (date, null), `muted` (default false). No row = defaults.

## API (`DebtsModule`; JwtAuthGuard + AccountContextGuard)
- `GET /debts/follow-ups` -> `DebtFollowUp[]`: `{ debtId, clientId, snoozedUntil: 'YYYY-MM-DD'|null, muted }`.
- `PUT /debts/:debtId/follow-up` (viewer blocked), body `{ snoozedUntil?: 'YYYY-MM-DD'|null, muted?: boolean }`;
  an omitted field is unchanged. `:debtId` may be the server id or `clientId`. Returns `DebtFollowUp`.
  400: not a real date, not after today (UTC), or more than 365 days ahead. 404: no live debt of this account.

## Cron (`DebtReminderCron`, 09:00 UTC, UTC days)
| Pass | Debts | Copy | Skipped when |
|---|---|---|---|
| upcoming | due today+3 | upcoming | muted, snoozedUntil >= today |
| overdue | due today-1 | overdue | muted, snoozedUntil >= today |
| follow-up | due today-7 or today-30 | still unpaid | muted, snoozedUntil >= today, away mode |
| snooze end | snoozedUntil = today, due < today | still unpaid | muted |

A settled debt (remaining <= 0) or a deleted account is never reminded about.

## Mobile
`debtStore.followUps` is `null` until loaded (controls hidden), keyed by both ids. Changes need
the network; nothing is queued offline.
