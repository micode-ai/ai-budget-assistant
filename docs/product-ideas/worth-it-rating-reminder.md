---
id: worth-it-rating-reminder
title: 'Nudge to rate a large purchase as worth it a few days later'
status: idea
priority: P3
created_at: 2026-12-01
jira_ticket:
---

# Nudge to rate a large purchase as worth it a few days later

## User story
As a user, I want a gentle reminder to say whether a bigger purchase was worth it once I have used it, so that the rating reflects real experience rather than the moment of buying.

## Value hypothesis
The Worth it? rating (ABA-875) only produces a regret summary if people actually rate. Rating at purchase time is meaningless and a manual hunt through history is rarely done. One well-timed prompt is what turns the field into data.

## Sketch
- A daily job picks unrated expenses above a personal threshold (for example the user's 90th percentile) that are 5-7 days old.
- At most one push a week with Worth it / Not worth it action buttons, no app open needed.
- A matching card on the home screen for users with pushes disabled.
- Skip debts, transfers, recurring rows and groceries-type categories.

## Open questions
- Quiet hours and the existing notification preferences must apply.
- Is one prompt a week enough to reach a useful sample?
- Threshold per currency: use the base-currency amount.

## Cost estimate
About 3 days: cron with paginateById, push action handling, one card.
