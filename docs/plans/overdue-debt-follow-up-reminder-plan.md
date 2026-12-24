# Overdue debt follow-up: plan

## Decisions
- Overdue reminders at 1 (existing), 7 and 30 days, then stop. Both lent and borrowed.
- Snooze and mute are a separate `debt_follow_ups` table. Moving the due date was rejected: it
  rewrites what was agreed and hides that the debt is overdue.
- Snooze silences the debt until the date, then sends one reminder on that date.
- Nagging: capped at three, per-debt mute, and the existing global "Debt Reminders" toggle.
- Away mode skips the 7/30 repeats only; due-date reminders and a requested snooze still fire.
  `PAUSABLE_NOTIFICATION_TYPES` is not touched. Quiet hours are already applied by `sendToUser`.
- Out of this pass: push action buttons, "Send a reminder link" (no public debt page exists).

## Tasks
- [x] Contract `docs/contracts/overdue-debt-follow-up.md`
- [x] shared-types: follow-up types
- [x] Prisma model + migration
- [x] API: GET /debts/follow-ups, PUT /debts/:debtId/follow-up, spec
- [x] Cron: repeats, snooze, mute, spec
- [x] Push copy in all server languages
- [x] Mobile: api client, store, reminder controls on the debt card, 11 locales
- [x] Product idea status `building`
- [x] Verify, review, wiki + help, commit (ABA-1019)
- [ ] Owner: regenerate the public help site and landing (see the run remarks file)
