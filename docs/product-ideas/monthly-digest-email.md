---
id: monthly-digest-email
title: 'Automatic monthly financial digest email'
status: exploring
priority: P2
created_at: 2026-05-25
jira_ticket:
---

# Automatic monthly financial digest email

## User story
As an active user, I want to receive a monthly email summary of my finances on the 1st of each month, so that I can review my previous month without opening the app.

## Value hypothesis
The backend already has `GET /reports/digest/:month` which returns total income, total expenses, net savings, top categories, and savings rate (used by `reportStore.loadMonthlyDigest()`). The mail module (`modules/mail/`) can send HTML emails. The only missing piece is a cron job that calls the digest endpoint for each user and emails it. Monthly digests are one of the highest-engagement features in personal finance apps — they bring users back and serve as a natural touchpoint for subscription upsells.

## Sketch
- Add `@Cron('0 9 1 * *')` (9 AM on the 1st of every month) in a new `ReportDigestCron` in `modules/reports/`.
- Query all users with `notifyMonthlyDigest: true` (add preference column to `users` table via migration; default `true`).
- For each user, call the existing digest logic for the previous month, render an HTML email (income, expenses, net savings, top 3 spending categories, vs-average comparison).
- Use the existing `MailService.sendMail()` to deliver it.
- Add a `notifyMonthlyDigest` toggle to `app/settings/notifications.tsx` (existing 4-item switch list).
- i18n: email content should respect `user.language` (same 8 locales).

## Open questions
- Should the digest be sent in the user's timezone (requires storing TZ) or always at 9 AM UTC?
- What if a user has no transactions that month — send "nothing recorded, start tracking!" nudge, or skip?
- Pro/Business only, or available on free tier too?

## Cost estimate
2–3 days: migration for preference column, cron, email template (reuse HTML from existing mail templates), i18n content, notifications settings UI toggle.
