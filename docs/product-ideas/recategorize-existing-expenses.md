---
id: recategorize-existing-expenses
title: 'A "fix my categories" pass that re-reviews expenses already assigned a category'
status: building
priority: P3
created_at: 2026-09-25
jira_ticket:
orchestration_run: f1365950-20cc-46c3-8265-16d6e3948453
---

# A "fix my categories" pass that re-reviews expenses already assigned a category

## User story
As a user whose categories have drifted over time — imported expenses landed in a generic bucket before I taught the app better merchant rules, or I merged/renamed categories after the fact — I want to ask the app to re-check my *already-categorized* expenses against my current category set and merchant rules, so that old misclassified expenses get fixed too, not just the ones that were never categorized at all.

## Value hypothesis
The categorize-uncategorized pass only ever looks at expenses with `categoryId: null` — by design, and explicitly: re-reviewing already-(mis)categorized expenses is named first among the feature's stated out-of-scope items. That's the right initial scope, but it leaves a real, adjacent gap: a merchant rule taught *today* (from a manual edit or a bulk recategorization) only ever gets applied going forward — to future imports and future categorize passes — never retroactively to the dozens of past expenses from that same merchant that are already sitting in the wrong (or a too-generic) category. Anyone who did a big bank import before they'd taught the app anything, or who consolidated near-duplicate categories (a known failure mode this feature exists partly to prevent going forward), has no way to sweep the backlog clean without editing expenses one at a time.

## Sketch
- A new, separate entry point ("Review my categories" in category settings, not mixed into the existing "Categorize uncategorized" banner) that, for a chosen category or merchant, finds all expenses currently assigned to it and re-runs the same rule-then-model classification used by the uncategorized pass.
- Cheapest and safest first slice: **rule-only, no model call** — "apply my current merchant rules to all matching past expenses," which is a deterministic bulk `UPDATE` (same mechanism `ExpenseBulkService.bulkUpdate` already provides) with no AI cost and no proposal/review UI needed beyond a confirmation count ("47 expenses from Żabka will move from 'Shopping' to 'Groceries' — apply?").
- A model-assisted version (spot potential miscategorizations across a whole category, not just merchant-rule reapplication) is a natural v2, but is materially riskier — touching already-reviewed data — and should probably stay out of v1.
- Must not conflict with the existing pass's caching/daily-limit mechanics; if it uses the model at all it should share `AI_CATEGORIZE_MAX_PER_DAY`, same as the proposed bot command idea.

## Open questions
- Is the rule-only "reapply merchant rules retroactively" slice enough value on its own to ship first, deferring any model-assisted re-review indefinitely?
- Should this be scoped per-merchant (from the Merchants settings screen, next to rename/merge) rather than per-category, since merchant rules are the concrete, deterministic signal that actually changed?
- How does this interact with expenses a user *deliberately* recategorized away from what a rule would suggest — a blind reapply could undo an intentional manual override with no way to tell the two apart today.

## Cost estimate
2–3 days for the rule-only retroactive-reapply slice (mostly a new bulk query + confirmation UI reusing `ExpenseBulkService`); a model-assisted version would be its own multi-day effort on top, not included in this estimate.
