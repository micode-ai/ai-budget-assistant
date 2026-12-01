---
id: seed-categories-every-new-account
title: 'Seed default categories into every new account, not only the users first one'
status: building
priority: P2
created_at: 2026-09-25
jira_ticket:
orchestration_run: 7b250153-cb5a-4a06-8924-67f18209eb13
---

# Seed default categories into every new account, not only the user's first one

## User story
As a user creating a second (or third) account — a shared family account, a business account, a trip wallet that gets converted to permanent — I want it to start with the same sensible default categories (Groceries, Transport, Rent, ...) my first account had, so that I'm not immediately logging expenses into an empty category list.

## Value hypothesis
`getDefaultCategories()` only seeds a brand-new *user's* very first account; every account created after that — inviting a partner into a new shared account, spinning up a `business` account type, or any additional personal account — starts with zero categories. This is exactly the gap that made the categorize-uncategorized pass (ABA-589) necessary in the first place for receipt scans, and it's explicitly flagged as out of scope in that feature's own wiki page: "seeding default categories into non-first accounts." A user who already knows what "Groceries" and "Transport" mean to them (because their first account has them) gets no benefit from that on account #2 — they either retype the same category names by hand or fall back on the AI categorize pass to invent them from scratch, burning one of the account's limited daily AI-categorize passes on something that could be free and instant.

## Sketch
- On account creation (`AccountsService.create`, and the account-creation step of the shared-account invite flow), seed the same localized `getDefaultCategories()` set used for a user's first account — respecting the creating user's `language`.
- For an account type where the default set doesn't obviously fit (e.g. `investment`), consider a smaller/no default set rather than forcing groceries-style categories onto it — needs a quick pass over `AccountType` values.
- No migration: this only changes what happens at account-creation time, same shape as the existing first-account seed.
- Existing empty accounts are not backfilled — a one-time "seed my categories" action on the categories settings screen could optionally cover that gap for accounts created before this ships, but isn't required for v1.

## Open questions
- Should a `trip` account (short-lived, expense-split-focused) get the full category set, or none/a trimmed travel-relevant subset?
- Does seeding duplicate categories in a shared account if two owners' languages differ (invite flow creates the account under one user's language) — should the seed language be the account creator's, not each invitee's?
- Is there a UX moment (empty-state banner) worth adding for existing already-empty accounts, or is silent going-forward seeding enough?

## Cost estimate
1–2 days: extend the existing first-account seed call to run on every account create, plus a quick per-`AccountType` decision on which types get seeded.
