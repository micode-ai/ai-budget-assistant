---
id: family-feed-weekly-digest
title: 'Weekly Family Feed digest push for members who don''t open the feed daily'
status: dropped
priority: P3
created_at: 2026-09-22
jira_ticket:
---

# Weekly Family Feed digest push for members who don't open the feed daily

## User story
As a member of a shared account who doesn't open the Family Feed every day, I want an occasional summary push of what my household did financially this week — who added what, whether a purchase request was approved — so that the feed doesn't quietly become invisible to me between the rare moments I happen to check it myself.

## Value hypothesis
Family Feed (ABA-299) is a fully-built, Instagram-style activity stream for shared accounts, but it is purely pull-based — a user only sees it if they navigate to `/family-feed` or notice the small home-screen widget. Every other write path in the feed already fires real-time events per action, but there is no cadence-based reminder pulling a lapsed member back in, unlike almost every other engagement surface in this app (`tracking-gap-reminder.cron.ts` for personal tracking, `shopping-reminder.cron.ts` for restock/deals, `inflation-shield-notify.cron.ts` for price alerts — all cron-driven pull-backs with their own preference toggle). A household where only one person actively logs expenses is the exact scenario Family Feed exists to solve (visibility for everyone, not just the person tracking) — and that's also the scenario where the other members are least likely to check the feed unprompted, since they have no habit of opening the app for their own tracking.

## Sketch
- New weekly cron (e.g. `@Cron('0 18 * * 0')`, Sunday evening) per shared account, mirroring the existing retention-cron pattern in `modules/family-feed/` or `modules/notifications/`.
- For each member with push enabled and a new preference `notifyFamilyFeedDigest` (default `true`, off entirely for `personal`-type accounts the same way `recordEvent()` already no-ops for them), query `family_feed_events` from the last 7 days for that account.
- Compose a short digest body from the same `groupEvents` grouping the live feed already uses — e.g. "3 expenses added, 1 purchase request approved this week" — no need to invent new aggregation logic, reuse what's already there.
- Skip sending entirely when there were zero events that week (an empty digest is worse than no digest) and skip a member who was themselves the sole author of every event that week (nothing new to tell them about their own household).
- Tap-through deep-links straight to `/family-feed`, same as the existing `chat_mention`/other feed-adjacent push deep-links.
- New `NotificationType = 'family_feed_digest'`, gated the same way every other type is in `NotificationsService.sendToUser`; settings toggle alongside the existing Family Feed–related preferences.

## Open questions
- Weekly is the obvious default, but should cadence be configurable (some households might prefer daily for a very active account, or monthly for a quiet one)?
- Should this respect the same `familyFeedRetentionDays` (default 5 days, ABA-303) window, given events could already be pruned before a weekly digest runs — likely needs its own longer-lived aggregate rather than reading the live event table directly, or the retention job and the digest job need explicit sequencing.
- Does this belong as a push only, or would an in-app card ("this week in your household") on next open be a lighter-weight version worth shipping first?

## Cost estimate
2–3 days: one weekly cron reusing existing event-grouping logic, one preference column + toggle, one new notification type + i18n (× 9 locales) — no new data model beyond a boolean preference, since all the underlying event data already exists.
