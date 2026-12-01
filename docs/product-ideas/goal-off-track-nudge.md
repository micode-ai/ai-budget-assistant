---
id: goal-off-track-nudge
title: 'Proactive "falling behind pace" push for savings goals'
status: dropped
priority: P2
created_at: 2026-09-24
jira_ticket:
---

# Proactive "falling behind pace" push for savings goals

## User story
As a user with a savings goal and a deadline, I want the app to warn me while there's still time to react — "at your current pace you won't hit this goal by its deadline" — rather than only ever celebrating milestones I've already reached, so that I can course-correct instead of finding out I missed the goal after the fact.

## Value hypothesis
The filed idea `goal-milestone-notifications` is explicitly scoped to celebratory thresholds (50/90/100% reached) and its own open questions flag this exact gap as unresolved and deliberately out of scope for that ticket. Meanwhile the linear on-pace projection this needs already exists as a computation — the Financial Health Score's goal-progress component (`useFinancialHealthScore.ts`) already computes "% of active goals on-track by deadline" using a linear-pace-to-deadline check, and Safe-to-Spend's engine does the same kind of linear-pace math for goal contributions. Today that on-track/off-track signal is buried inside an aggregate score and a spend-affordability formula — it never surfaces as its own notification pointed at the specific goal that's slipping. A negative nudge is a different UX moment than a celebration (it needs to feel encouraging, not naggy, and needs its own cadence so it doesn't compete with the milestone pushes), which is why this is better scoped as its own idea rather than folded into the celebratory one.

## Sketch
- Reuse the existing linear-pace projection logic (already implemented twice — `useFinancialHealthScore.ts` client-side, and the Safe-to-Spend goal-contribution pacing server-side) rather than inventing a third copy; extract or call through to one shared formula.
- A periodic check (weekly, not per-contribution) per active goal: if projected-amount-at-deadline < targetAmount by more than some tolerance (e.g. 10%), and the goal hasn't already been nudged in the last N days, fire a push.
- Dedup/cooldown table mirroring the pattern `GoalMilestoneAlert` already establishes for celebratory alerts, so the two notification types can share infrastructure without colliding.
- Copy should suggest a concrete lever ("add ~$X/month to stay on track") rather than just stating the problem — the same shape as the Affordability Oracle's `reasonCode` pattern of giving the model/user something actionable, not just a verdict.
- Respects a user notification preference, same convention as every other push type in this app (`notifyGoalPace` or folded into an existing goals preference).

## Open questions
- Should this ship together with `goal-milestone-notifications` (same alert table, same settings toggle) or fully standalone — there's real infrastructure overlap but a real UX-tone difference.
- What tolerance/threshold avoids nagging on goals that are only marginally behind early in their timeline (a goal 2 days old with 1% saved isn't "off track" yet)?
- Does the nudge suggest a contribution amount, or just flag the risk and let the user open the goal to decide?

## Cost estimate
3–5 days — the pace-projection math already exists in two places; this is mostly the cron, dedup table, push copy, and preference wiring.
