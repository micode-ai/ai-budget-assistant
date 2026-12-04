# "For you" slot: one contextual suggestion on the home screen

Status: approved 2026-12-04 · 2026-12-04 · step 3 of the feature-discoverability work (after ABA-920
settings grouping and ABA-921 feature catalog)

## Why

Users do not find features the app already has. The catalog (ABA-921) fixes this for someone who
goes looking. "For you" is the other half: the app itself points at one feature the user has not
tried, at a moment when it is relevant to what they already do. It is aimed at the established
user who never opened half the app; the first-week basics belong to the later first-week card.

## Goals

- At most one suggestion on the home screen at a time, chosen because of something the user
  already does ("you scan receipts → receipt price check").
- Quiet: it goes away when the user opens the feature, "Not now" silences it, and a new one does
  not appear right after the last.
- Phone home and desktop dashboard both show it (repo rule: every screen ships both layouts).

## Non-goals

- A rotating "tip of the day" — the user chose contextual-only (approach A). When no rule fires,
  the slot is not rendered at all; there is no fallback queue.
- Core basics (first expense, first budget, first receipt) — the first-week card's job.
- Push notifications, e-mail, or any server-side recommendation.
- Changing What's New, the Analytics discovery strip or the catalog.

## Anti-goals

- Numbers about the user's own behaviour in the copy ("you scanned 12 receipts") — forbidden by
  the same rule as the catalog: word statuses only, no counters. "You scan receipts" is fine.
- Suggesting a feature the user cannot use (tier, flag, account type, role) — the catalog's
  conditions apply unchanged.
- Nagging: the same suggestion re-appearing right after "Not now", or a new card every day.
- Any of this leaving the device.

## Approaches considered

- **On-device rules over the ABA-921 registry — chosen.** Each rule pairs a registry feature with
  a trigger read from local data; a pure selector picks one. Works offline and on web, reuses the
  catalog's visibility conditions, "tried" status and probes; nothing is sent anywhere.
- Server-side picker — would see more data, but adds an endpoint and sends behaviour off the
  device, against the user's rule. Rejected.
- Extend the What's New spotlight — a once-per-session modal about new releases; mixing
  contextual suggestions into it makes it intrusive and blurs "new in this version". Rejected.

## Design

### Rules (approved list)

| # | Trigger (local data) | Suggests (registry id) |
|---|---|---|
| 1 | has receipt-scanned expenses (`receiptExpenses` probe) | `receipt-price-check` |
| 2 | has receipt-scanned expenses | `inflation-index` |
| 3 | has debts (`debts` probe) | `installments` |
| 4 | belongs to 2+ accounts (`multipleAccounts` condition) | `all-accounts` |
| 5 | has expenses in 2+ currencies (new probe `multiCurrencyExpenses`) | `rate-alerts` |
| 6 | has recurring expenses (new probe `recurringExpenses`: a live expense with a `recurringId`) | `subscriptions` |
| 7 | current account is shared (`sharedAccount` condition) | `purchase-requests` |
| 8 | has shopping-list items (`shoppingItems` probe) | `basket-compare` |
| 9 | has incomes (`incomes` probe) | `real-salary` |
| 10 | today is in the last 3 days of the user's financial month | `close-out` |

A rule is eligible when: its trigger is true, the suggested feature is visible to this user
(`isFeatureVisible` with the catalog's context — tier, flags, account type, role) and its status
is not "used" (visit ledger or its own `usedWhen` probe, exactly as the catalog computes it), and
it is not snoozed. The table order is the priority order; the first eligible rule wins.

Rules are data (one array), so adding a rule is a row plus its copy in 11 locales.

### Cadence

- The chosen suggestion is remembered as the current one and stays until it stops being eligible
  (opened → "used", or snoozed). It does not reshuffle on every render or app start.
- "Not now" snoozes that rule for 30 days.
- After the current suggestion ends (opened or snoozed), the next one appears no sooner than
  3 days later.
- State (current rule id, per-rule snooze dates, the date the last one ended) lives in a small
  device-local MMKV store, cleared on logout like the visit ledger. Never sent.
- Tapping the card body or "Try it" opens the feature (registry route via `featureHref`); the
  visit ledger then marks it used and the card goes away on its own.

### Surfaces

- **Phone:** a new home widget `forYou`, inserted near the top of `WIDGET_KEYS` order (after
  `safeToSpend`), visible by default, hideable and reorderable in widget settings like every
  widget. When nothing is eligible the widget renders nothing (no empty card).
- **Desktop (≥1024):** the same card in the dashboard rail, above the quick links.
- Card: feature icon, the feature's catalog title, one contextual sentence (the rule's "because"
  line, e.g. "You scan receipts — compare each line with what you paid before"), a primary
  "Try it" action, a "Not now" text action.

### Copy

Each rule has a `forYou.rules.<ruleId>.body` string in all 11 locales; the title reuses the
catalog's feature title. Plus `forYou.title`, `forYou.tryIt`, `forYou.notNow`, and the widget's
label in widget settings. Word-only; no numbers about the user.

### Settled after the builder check (designer's calls)

- **Pro features are not suggested to users without that tier (user's decision).** A rule whose
  feature has `tier` the user does not have is not eligible, even though the catalog shows such
  features with a Pro badge. The slot never leads to the paywall. Today this affects rule 8
  (`basket-compare`).
- **Readiness.** The selector picks only once the data it reads is loaded: on native after the
  stores are hydrated from SQLite, on web behind the dashboard readiness gate
  (`docs/wiki/features/desktop-dashboard.md`). A pick is never made, or persisted, from a
  not-yet-loaded store. Triggers read the current account's loaded rows, like the catalog's
  probes; no extra SQLite queries.
- **Ineligible current suggestion.** If the current suggestion stops being eligible for any reason
  other than being opened or snoozed (account switch, tier change, trigger turned false), it is
  hidden and dropped without starting the 3-day gap; the next eligible rule may show at once.
- **Scope of state.** Device-local, per signed-in user (cleared on logout), shared across that
  user's accounts: a snooze or the gap applies whichever account is open.
- **Placement.** One `forYou` key in `WIDGET_KEYS`, placed first (so existing users get it at the
  top via `insertMissingByPosition`); on phone it renders right under the hero header. On desktop
  it is the same reorderable widget in the rail's widget area — not a pinned slot — so the widget
  toggle hides it on both.
- **Hidden widget.** While the widget is hidden no suggestion is picked and no clock runs; the
  stored state is left as it was.
- **First launch after the update.** No delay: an established user may see a suggestion on the first
  dashboard view, except when the What's New spotlight is shown in that session (then the slot waits
  for the next session), so the two never appear together.
- **Rules 1 and 2 share a trigger** on purpose: after one is opened or snoozed, the other can follow
  after the gap. "Used" for help-backed features means the article was opened, as in the catalog.
- **Rule 10 (close-out).** Uses the current account's financial-month anchor (`readAnchorDay`); the
  window is the last 3 calendar days of the financial month, end day inclusive. Once close-out is
  "used" it is never suggested again — the slot is for discovery, not a monthly reminder.
- **Receipt price check is live**: the in-scan comparison runs in production; only the separate alert
  write (`RECEIPT_CHECK_ALERTS_ENABLED`) is off, which rule 1 does not depend on.

## Left to the builder

- File layout (expected: `src/features/forYou/` for rules + selector + store, a widget component,
  a desktop rail card) and how the selector receives probe results (reuse the catalog's
  reactive probe hook if it fits).
- Whether the two new probes join the catalog's `UsageProbe` union or stay local to the rules.
- Card visual details, following the shared primitives and typography rules.
- Help docs: extend `47-all-features` (or the dashboard section) with a short "For you" paragraph
  in 11 locales; wiki page or a section on `feature-catalog.md`.
