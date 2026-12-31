# First-week card

*Hub: [mobile-app](../mobile-app.md) · related: [feature-catalog](feature-catalog.md) ("For you"),
[home-screen](home-screen.md), [desktop-dashboard](desktop-dashboard.md),
[first-run-onboarding](first-run-onboarding.md)*

## What this is

A six-step checklist at the top of home (phone and desktop web ≥1024) for a user in their first 7
days after registration: add an expense, scan a receipt, record an income, set the wallet balance,
set a budget, set a savings goal. Each step ticks itself when real data exists (ticks and words only,
no counters) and opens its create screen. Design:
`docs/superpowers/specs/2026-12-05-first-week-card-design.md`.

It is a fixed slot outside the widget order (a temporary card does not belong in the permanent widget
settings). It is hidden for viewers, archived trips and the demo account. It is gone after all steps
are done (one "all set" line), after the 7 days, or after ✕. While it is visible, and until the day
after it ended, "For you" makes no pick. On desktop it **replaces** the old setup checklist
(`SetupChecklist`, `resolveSetupSteps`, `firstRunStore.checklistDismissed` — all deleted).

## Entry points

- `apps/mobile/src/features/firstWeek/` — `firstWeekSteps.ts` (the explicit step list: id, catalog
  feature, usage probe, create route, label key), `firstWeekCard.ts` (the pure resolver),
  `firstWeekReadiness.ts` (when the probes are settled, the window end, the all-set hold),
  `useFirstWeekCard.ts` (the one hook), `openFirstWeekStep.ts`.
- `apps/mobile/src/stores/firstWeekStore.ts` — MMKV `first-week`: dismissed, all-set shown, steps
  already seen done; device-local per signed-in user, reset on logout.
- `apps/mobile/src/components/home/FirstWeekCard.tsx` — the card, drawn by `DashboardMobile` (above
  the widget list), `DashboardRail` (below the quick actions) and `FirstRunPanel` (its band: two rows
  of three, with a title and ✕).
- Reused: the catalog's usage probes (`useFeatureContext`/`useFeatureUsageState`) and the feature
  visit ledger — see [feature-catalog](feature-catalog.md).

## Key concepts

- **A done step stays done** once seen done, for that user, on any account and if the data is later
  deleted. The card teaches that a feature exists; it does not audit the account.
- **Done means the probe sees data on the current account**, whoever created it (import, bot photo,
  shared-account member). Ticks are written only while the card would be shown and only from a probe
  settled for the current account.
- **An open step opens its create screen** (a dialog on desktop through the dashboard's
  route-to-dialog table, a route push otherwise) and marks the feature visited.
- "Done" is judged on the steps visible in this context; with none visible there is no card.
- "For you" resumes the day after the card is gone (day of ✕, of the all-set showing, or of the
  window running out).
- Desktop design: the old "no title" rule for the first-run band is retired — the card has a title
  and ✕ ([desktop-web-design-language](../../contracts/desktop-web-design-language.md) §5c/§5d).

- **"Invite your partner" is a line under the steps, not a step ([ABA-1125](https://github.com/micode-ai/ai-budget-assistant/issues/1168))** (`partnerInvite.ts`). Someone who
  budgets alone could never finish the list, so it has no tick and does not count towards "all set". It
  opens the invitation for the user's own shared account, or `/account/create?partner=1` when there is
  none, because a personal account cannot have members. It hides after an invitation is sent from this
  device (`partnerInvited`) or once the user is a member of someone else's account.

## Invariants

- **The 7-day window reads a server-only `registeredAt`, never the client `user.createdAt`.** The
  client builds every user object with `createdAt: new Date()` at sign-in, so it is "now" at every
  sign-in and the window would never close. `registeredAt` is filled only from `/users/me`; missing
  means no card. Saved-session and restore paths refresh it fire-and-forget.
- **The background `registeredAt` refresh never writes user JSON after sign-out.** Sign-out removes
  the stored tokens and user before it clears the in-memory user, so `refreshRegisteredAt` persists
  only while the access token is still stored, and removes what it wrote if the token vanished
  mid-write (ABA-925).
- **A step is undecided (skeleton) until its data answered for the CURRENT account.** Web: pull
  stamps, including `walletStore.lastPullAccountId`; native: local-load stamps, including
  `walletStore.localLoadedAccountId`; budgets and goals loaded flags. A failed load never reads as
  "not done" — a user with a budget must never be told "Set a budget".
- **The wallet step does not use the catalog's `walletBalances` probe.** The API's
  `ensureCurrencies` auto-creates zero-amount wallet rows after any expense or income, so that probe
  would tick on its own. The step needs a non-zero initial amount or an adjustment.
- **The demo (sample-data) account never ticks steps**: it is seeded with fake rows and a done step
  stays done.
- **No numbers about the user's behaviour in any copy** ("2 of 5", percentages) — pinned by a test.
- **Step ids and the `firstWeek.*` i18n keys are permanent once shipped** — the persisted MMKV
  `first-week` and the strings reference them.
- **"All set" is stamped when the hook first sees it.** Home stays mounted under other screens, so
  the user may not have looked at it — accepted.
- **One discovery card at a time**: "For you" persists nothing while the card is visible, and neither
  shows in a What's New session.
- A viewer or archived trip (`canEdit()` false) sees no card and accumulates no ticks.

## Known gaps

- Dashboard readiness and `useHomeScreenData` still read the wallet `lastPullAt` account-blind (the
  card itself uses the account-stamped fields).
- The "all set" line can be missed (see the stamp invariant).
- `accentColor` can reset if `/users/me` omits it, since that response now refreshes the stored user.
- A desktop step dialog opened during the first-run → dashboard handover has not been checked in a
  browser.
- An established desktop user with no wallet balance no longer gets the old checklist's nudge once
  their first week is over (accepted).

## History

[ABA-924](https://github.com/micode-ai/ai-budget-assistant/issues/964) — the card, its readiness and
window rules, and the removal of the desktop setup checklist. Step 5 of the discoverability work
after ABA-920..923.

[ABA-1125](https://github.com/micode-ai/ai-budget-assistant/issues/1168) — the partner line.

[ABA-925](https://github.com/micode-ai/ai-budget-assistant/issues/965) — a registration-date refresh
landing during sign-out no longer writes the signed-out user's JSON back to the device.
