# Notification history — plan

Contract: `docs/contracts/notification-history-inbox.md`. Idea: `docs/product-ideas/notification-history-inbox.md`.

## Decisions
- The history lives in the EXISTING bell / `/alerts` inbox as a third tab (no second bell).
- Excluded types: `tracking_gap_reminder`, `activation_nudge` (nudges), `spending_anomaly` (Alerts tab is its history), `account_invitation` (Invitations tab). Away-mode-suppressed and preference-disabled pushes are not recorded.
- Access loss and private expenses are enforced at read time.
- Retry-on-false senders are deduplicated by `dedupKey`.
- Leaflet promo keeps its push-token filter (it spends LLM calls).

## Tasks
- [x] shared-types: `UserNotification`, list response
- [x] Prisma model + migration
- [x] API: recording in `sendToUser`/`sendToUsers`, history service, controller, 60-day cleanup, specs
- [x] API: crons stop requiring a push token; senders pass `accountId`/`expenseId`
- [x] Mobile: API client, store, `/alerts` tab, desktop panel, bell badge (phone + desktop), tap routing
- [x] i18n (11 locales), user_docs (11 languages), regenerate help
- [x] Verify: typecheck, tests, lint; review
- [x] Idea status, wiki, issue (finish-aba-task), commit
