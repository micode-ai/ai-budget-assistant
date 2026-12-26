# Contract: notification history

## Storage (`UserNotification`, table `user_notifications`)
`userId` (cascade), `type?`, `title`, `body` (as pushed, in the user's language), `data?` (the push data),
`accountId?`, `groupId?`, `expenseId?` (visibility scope), `dedupKey?` unique per user, `readAt?`, `createdAt`.

## Writing — `NotificationHistoryService.record(userId, {type, title, body, data})`
- Called by `NotificationsService.sendToUser`/`sendToUsers` AFTER away-mode and preference gates, BEFORE the push-token check and quiet hours.
- Never throws. Skips excluded types. A duplicate `dedupKey` is a silent no-op.
- `accountId` comes from `data.accountId`, else is resolved from the entity id in `data`; `account_*` notices are not account-scoped.
- `sendToUser`'s boolean result is unchanged (false for a user with no token).

## Reading — JWT only, user-scoped (not `X-Account-Id`)
- `GET /notifications` -> `{ items: UserNotification[] (newest 100), unreadCount }`
- `POST /notifications/:id/read` -> `{ success: true }`
- `POST /notifications/read-all` -> `{ success: true }`

Visible = own, younger than 60 days, and: account-scoped → still a member of a non-deleted account;
group-scoped → still an active member; expense-scoped → the expense is not another user's private one.

## Retention
Daily cron deletes rows older than 60 days.

## Client
`notificationHistoryStore` (user-scoped, reset on sign-out). Bell badge = unread alerts + invitations + history unread.
A tap marks read, switches to `accountId` when it is one of the user's accounts, then runs the push tap routing.
