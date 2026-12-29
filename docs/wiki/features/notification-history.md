# Notification history

## What this is
The list of pushes the app has sent a user, in the bell inbox (`/alerts`, "Notifications" tab, and the
desktop bell panel). It is how a dismissed alert is found again, and the only way a web-only user sees one.

## Entry points
- `apps/api/src/modules/notifications/notification-history.service.ts` — record, list, cleanup.
- `apps/api/src/modules/notifications/notifications.service.ts` — where `sendToUser`/`sendToUsers` record.
- `apps/mobile/src/stores/notificationHistoryStore.ts`, `src/features/notifications/openNotification.ts`,
  `src/components/alerts/NotificationRow.tsx`.

## Key concepts
An entry is written after the away-mode and preference gates and before the push-token check and quiet
hours, so it exists for a user with no device, and before a held push is delivered. It stores the text
in the user's language at that moment, the push `data`, and three visibility scopes (account, group,
expense). The list is per user, not per account.

## Invariants
- **A new push goes through `sendToUser`/`sendToUsers`**, or it is missing from the history.
- **A cron must not require `pushToken` to decide whom to notify**, or web-only users get nothing. The
  exception is a sender that spends money to build the push (leaflet promo).
- **A push whose text names something in an account carries `accountId`** in `data`, or an entity id
  that `accountIdOf` resolves. Without it the entry stays readable after the member is removed. A new
  entity id needs its branch there.
- **A sender that retries on `false` needs a `historyDedupKey`.** `sendToUser` returns false for every
  user with no token, so such a sender calls again and again.
- Access is checked when reading, not when membership changes, so no removal path has to remember it.
- Recording never throws.
- Notices about losing an account (`account_*`) are not account-scoped, or their reader could not see them.
- The text is built on the server, so privacy mode masks numbers in the client row.

## Known gaps
- The `/alerts` tabs are a scrolling row of `FormChip`s and "Mark all read" is a header icon (ABA-1096): words there break or run into
  the title in most of the 11 languages. The Alerts and Notifications tabs must not share a name in any of them.
- Logging nudges, anomaly alerts and invitations are not recorded (the last two have their own tabs).
- Bot users' digests and e-mails are not listed.
- A tap on an entry of a type with no push route only marks it read.

## History
[ABA-1052](https://github.com/micode-ai/ai-budget-assistant/issues/1095).
