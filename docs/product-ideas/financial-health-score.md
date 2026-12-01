---
id: financial-health-score
title: 'Financial health score — a single weekly number for your finances'
status: building
priority: P2
created_at: 2026-05-31
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/192
orchestration_run: fb3eb54f-23b8-4efe-9b11-bd5ecd8f3bf8
---

# Financial health score — a single weekly number for your finances

## User story
As a user who tracks expenses but struggles to see the "big picture," I want a single score that tells me how healthy my finances are this month, so that I can quickly gauge whether I'm on track without digging through analytics.

## Value hypothesis
The app has rich analytics — budget usage, savings goals, debt, income vs. expenses — but no synthesized verdict. Users must mentally combine multiple signals. A health score (0–100) surfaces actionable insight at a glance on the home screen and motivates consistent good habits through the gamification layer. It can be computed entirely client-side from existing store data with no additional API calls or AI costs.

## Sketch
- Score is computed client-side in `src/features/analytics/useFinancialHealthScore.ts` from four equally-weighted components (0–25 pts each):
  1. **Budget adherence**: % of active budgets not over-limit this month (25 pts if all within; 0 if all blown).
  2. **Savings rate**: income > 0 → `(income - expenses) / income * 100`; mapped 0%→0 pts, 20%+→25 pts.
  3. **Goal progress**: % of active savings goals that are on-track per their AI plan (feasibility ≤ moderate); 25 pts if all on-track.
  4. **Debt health**: no overdue debts = 25 pts; overdue debts deduct proportionally.
- Score shown as a circular gauge on the home screen (new widget, default on) with a color: red (<40), yellow (40–70), green (70+).
- Tapping the widget opens an explanation bottom-sheet: "Your score is 72. Here's why: ✅ Budgets on track, ⚠️ Savings rate 8% (target 20%), ✅ No overdue debts…"
- Score is purely local — no server call, no AI cost, recalculates when store data updates.
- Optional: log score to a local SQLite table weekly for a score trend sparkline.

## Open questions
- Should users be able to customize the four components or weights?
- Does a score below 40 trigger a gentle push notification weekly, or is that too nagging?
- If the user has no budgets, goals, or debts, the score would be based only on savings rate — should we show "Not enough data" instead?
- Should the score be hidden for viewer-role members in shared accounts?

## Cost estimate
Roughly 3–5 days: score hook (1d), home screen widget card (1.5d), explanation bottom-sheet (1d), optional trend tracking (0.5d).
