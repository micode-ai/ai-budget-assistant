# Debt reminders

*Hub: [api](../api.md) · related: [debts](debts.md), [recurring-expenses](recurring-expenses.md),
[gamification](gamification.md), [shared-groups](shared-groups.md)*

## What this is

A daily push about money lent or borrowed: three days before a debt's due date, the day after
it became overdue, then 7 and 30 days overdue, then silence. A debt can be snoozed or muted. Only
debts with something still outstanding are mentioned.

## Entry points

- `apps/api/src/modules/debts/debt-reminder.cron.ts` — `DebtReminderCron.handleDebtReminders`
  (`@Cron('0 9 * * *')`), `notifyLentDebts`, `notifyBorrowedDebts`, `notifyEndedSnoozes`
- `apps/api/src/modules/debts/debts.service.ts` — `getFollowUps`, `setFollowUp`
  (`GET /debts/follow-ups`, `PUT /debts/:debtId/follow-up`); date rules in `debt-follow-up.util.ts`
- `apps/mobile/src/components/debts/DebtReminderControls.tsx` — "Remind me later" and mute on the
  debt card; state in `debtStore.followUps`
- `apps/api/src/modules/notifications/notifications.service.ts` — `sendToUser`, where the
  preference gate lives
- `apps/mobile/src/components/settings/notifications/NotificationsSettings.tsx` — the toggle
  (rendered by `app/settings/notifications.tsx`)

## Key concepts

**What a debt is.** A lent debt is an `Expense` with `isDebt: true`; a borrowed debt is an
`Income` with `isDebt: true`. Repayments are rows on the opposite side flagged `isDebtRepayment`
and linked back to the debt (`relatedDebtExpenseId` for a lent debt).

**Passes per run** — for lent and for borrowed: due in three days, due yesterday, due 7 or 30 days
ago, and snooze ending today. Each streams through `paginateById`; days are UTC days.

**Follow-up state** is one optional `debt_follow_ups` row per debt (`debtId` is the lent expense's or
borrowed income's server id): `snoozedUntil` and `muted`. The due date is never moved, so the debt
keeps reading as overdue. A snooze silences the debt up to and including its date, and on that date
one "still unpaid" push goes out if the debt is past due.

**Away mode** (see [away-mode](away-mode.md)) skips the 7 and 30 day repeats only. It is checked in
the cron; `debt_reminder` is not in `PAUSABLE_NOTIFICATION_TYPES`.

**Remaining balance per batch.** For each batch the repayments are fetched for that batch's debt ids
only, summed per debt, and a debt whose remaining amount is `<= 0` is skipped. The push names the
contact and the remaining amount, localized server-side.

**Preference.** `User.notifyDebtReminders` (default `true`), exposed as `debtReminders` on
`GET/PATCH /users/me/notification-preferences`; enforced by `sendToUser` for the `debt_reminder`
type, not by the cron.

## Invariants

**Scope the repayment lookup to the batch.** Fetching repayments for the whole day's debt set is
what the pagination was introduced to avoid; the per-batch `in: debtIds` keeps memory bounded.

**The day a snooze ends belongs to the snooze pass alone**, so the other passes skip
`snoozedUntil >= today`; otherwise a snooze ending on day 7 sends two pushes.

**Snooze is offered only on an overdue debt.** Before the due date it would swallow the upcoming
reminder and send nothing when it ends.

**Unloaded follow-up settings are not defaults.** `debtStore.followUps` is `null` until the server
answers, and the controls stay hidden; changes need the network and are not queued offline.

**A fully repaid debt is never reminded about**, even if its due date is in the window — the
reminder is about money still owed.

**The push goes to the debt's owner only, never to the other party.** The contact is a free-text
name with no account behind it. Help pages and adverts must not show the other person being
notified.

**The body must word `lent` and `borrowed` differently in every language.** The recipient can be
either side. Polish once shipped the lender's sentence for both, telling borrowers "Pożyczyłeś…"
(you lent) about money they owe (ABA-628); `notification-i18n.spec.ts` fails on any locale whose two
branches are equal.

**Sends are fire-and-forget with a logged rejection** (`logFireAndForget`), so one failed push does
not stop the run.

## Known gaps

- Only the debt's creator (`userId`) is notified, not other members of a shared account.
- The windows are computed on UTC days, not `user.timezone`.
- No action buttons on the push, and no reminder link to send to the borrower (debts have no public
  page).
- Snooze and mute are not part of data export or backup restore.
- A missed cron run loses that day's reminder. Group balances
  are reminded about by a separate cron with its own toggle: weekly, at most 4 per open balance
  (`GroupReminderCron`, ABA-653, see [shared-groups](shared-groups.md)).
- The body prints the currency CODE (`50 PLN`), not the app's display symbol.

## History

ABA-1019 (7 and 30 day repeats, snooze, mute) · ABA-457 (paginated; per-batch repayment lookup) · ABA-628 (Polish borrowed-debt copy; spec for all
locales).
