# Context hints: the feature offered where the need arises

Status: for approval 2026-12-05 · step 6 of the feature-discoverability work (after ABA-920 settings
grouping, ABA-921 catalog, ABA-922 "For you", ABA-923 Plan tab, ABA-924 first-week card)

## Why

The five steps so far are all *places*: a catalog to open, a tab, one card on home. The owner, after
using them: "it got better, but analytics across all accounts is still not obvious — there should be
something obvious. How is a user supposed to guess that categories can be merged? Maybe suggest it
when the merchants are similar." The missing piece is the feature offered **on the screen where the
need shows up, about the specific thing in front of the user**: two categories that look alike, a
month total that silently covers one account of several, the same shop spelled three ways.

## Goals

- A small, calm hint appears inside an existing screen when the data on it makes a feature directly
  useful, and opens that feature with the specific thing already filled in.
- All accounts analytics becomes obvious to anyone with more than one account.
- Phone and desktop web (≥1024) ship together (repo rule).

## Non-goals

- Changing what the target features do (merge, transfers, subscriptions, rate alerts, saved views,
  split). Only additive entry parameters (prefill) are allowed.
- Push notifications, e-mails, chat-assistant proactive offers, a "tidy-up" screen, an "All accounts"
  mode of the switcher (considered and left out — see Approaches).
- Any LLM call.

## Anti-goals

- Numbers about the user's own behaviour ("you filtered this 3 times") — standing rule. The user's
  own data is content and may be named: category names, merchant names, currencies.
- Changing data without the user confirming: every hint opens the existing confirm flow.
- Nagging: a dismissed hint never returns for the same subject; one hint per screen.
- A wrong suggestion. High precision over recall: a missed hint costs nothing, a wrong pair costs
  trust (the shopping-list matching stance).
- Drawing a hint from data not yet loaded for the current account (web readiness rule).
- Telemetry or anything internal visible to the user.

## Approaches considered

Where hints are decided (user's choice: **C**):

- A. Everything on the device, from loaded store data (as "For you"). Cheap, but the web holds no
  full history, so history-based hints would see only recent months and stay silent there.
- B. Everything on the server, one endpoint. Same answer on every platform, but hints that react to
  an action on the screen (just saved, just changed a category, same filter again) would be slow and
  awkward through a round trip.
- **C. Mixed — chosen.** Action- and screen-driven hints are decided on the device; hints that need
  the account's whole history come from one cheap, cached server endpoint. Display, dismissal and the
  one-per-screen rule are shared.

Frequency (user's choice: **B**): **one hint per screen, no app-wide cap.** Rejected: one new hint
per session (A — too slow; the merge hint would be held back exactly when the user is in
Categories) and one per day (C).

Also considered and left out (Fable's bolder alternatives): an "All" selection in the switcher that
re-renders home aggregated (every write path assumes one account — a large change); a tidy-up inbox
(again a place to go); the chat assistant offering merges (reaches only chat users).

## Design

### The primitive and the mechanism

- **`ContextHint`** — one shared component: a single line of text, one action label, one ✕. Drawn as
  a caption inside an existing card or list header, never a modal, never a push. Phone and desktop
  styles follow the shared primitives and `docs/contracts/desktop-web-design-language.md`.
- **Slots.** Each hint names the screen slot it renders in. A slot shows at most one hint (registry
  order is priority); a screen is one or more slots, and a screen shows at most one hint in total.
- **Registry.** A list of rules, each `{ id, slot, featureId, source: 'device' | 'server', detect }`
  where `detect` returns a **subject** (a stable key, e.g. the sorted category-id pair) or nothing.
- **Dismiss ledger.** Device-local MMKV per signed-in user, keyed `hintId:subject`, reset on logout
  like the "For you" store. ✕ dismisses that subject forever; a new subject can still fire. Merchant
  variant hints share the existing `merchantSuggestionStore` fingerprint dismissals (a group
  dismissed in Settings → Merchants is dismissed here too, and vice versa).
- **Retirement.** Acting on a hint (its action completed, not merely opened) dismisses that subject.
  Structural hints (H1) never retire.
- **Silence rules.** No hint on a screen that is showing the first-week card or an anomaly alert; no
  hint for a write action when `accountStore.canEdit()` is false (viewer, archived trip); none on the
  demo account; none in a What's New spotlight session.
- **Readiness.** A device hint is decided only from data loaded for the current account (the same
  stamps the first-week card uses); a server hint only from a response for the current account. A
  failed load shows nothing, never a guess.
- **Relation to "For you".** "For you" says a feature exists, on home; a hint is about the thing on
  this screen. They coexist; the builder makes sure the same feature is not offered by both on the
  same home render.

### The server endpoint

`GET /insights/hints` under `JwtAuthGuard + AccountContextGuard`, free on every tier, no LLM,
deterministic. Returns, for the current account, the history-based candidates: similar category
pairs, unused categories, mirror expense/income pairs across the user's accounts, recurring-charge
candidates. Caching: see Settled — an account part keyed by the account version, a user part keyed by user,
both with a 10-minute TTL. The client fetches it at most once per account per session plus after a write on a screen
that has a server hint, sequentially with other loads (web proxy rate limit).

### The hints

Device = decided on the device; Server = from `/insights/hints`. Copy below is the English intent;
final wording in i18n, 11 locales.

| # | Hint | Source | Trigger | Where (phone / desktop) | Copy (intent) | Opens |
|---|---|---|---|---|---|---|
| H1 | All accounts in the switcher | Device | ≥ 2 visible accounts | First row of the `AccountSwitcher` menu (phone hero, desktop top bar). Permanent, no ✕ | "All accounts together — totals and comparison" | `/all-accounts` |
| H2 | Month total covers one account | Device | ≥ 2 accounts and another account has a transaction in the current financial month | Caption under `IncomeExpensesCard` (phone widget, desktop focus column) | "This account only. See all accounts →" | `/all-accounts` |
| H3 | Second account's first transaction | Device | The first transaction saved in an account that is not the user's only one with transactions; once | The screen the user returns to after saving (home or transactions), top slot | "You now track two accounts — see them side by side" | `/all-accounts` |
| H4 | Similar categories → merge | Server | Same type, both live, and **at least 3 distinct merchants** each have expenses in both, covering most of the smaller category's rows; OR names equal after normalisation (case, diacritics, whitespace, emoji). Suggested direction: smaller into larger | Above the list in Categories settings; caption under the pair in the Analytics category breakdown | "Food and Groceries look alike: Lidl and Biedronka appear in both. Merge them?" | `CategoryMergeSheet` with source **and target** prefilled |
| H5 | Same merchant, other category, at save | Device (uses H4 pairs) | After saving an expense whose merchant appears in the other category of an H4 pair | The screen the user returns to, top slot | "Lidl is also under Food. Merge the two categories?" | Same as H4 |
| H6 | Merchant variants | Device | `suggestMerchantGroups` returns a group containing a merchant the user picked or that is on screen | Under the merchant filter (phone `ExpenseFilterBar`, desktop `FacetRail`) | "Biedronka, BIEDRONKA 1234 and Biedronka Sp. look like one shop" | `MergeMerchantsModal` prefilled |
| H7 | Manual recategorise → move the rest | Device | The user changes an expense's category and other expenses of the same merchant are still in the old category | Inline on the expense detail after save | "Other Orlen expenses are still under Other. Move them too?" | `ReapplyMerchantRuleModal` with that merchant |
| H8 | Mirror pair → transfer | Server | An expense in account A and an income in account B (both the user's), same currency, same amount in cents, within 3 days (the `own-transfer-matcher` rule) | Caption on either row's detail screen; banner on the wallet screen | "This looks like money moved to Savings, not spending" | A confirm that turns the pair into a transfer (see Open) |
| H9 | Recurring → subscription | Server | Same merchant, similar amount, 3 consecutive months, not tracked (the anomaly `recurring_suggestion` grouping) | That expense's detail screen; the Plan tab Subscriptions section | "Netflix repeats every month. Track its renewals?" | `/subscriptions/new?name&amount&detectedFrom` |
| H10 | Several currencies → rate alert | Device | ≥ 2 live wallet currencies and no rate watch | Under the currency cards on the wallet screen | "Holding EUR and PLN? Get told when the rate hits your number" | Rate alerts screen |
| H11 | Unused category | Server | Non-system category with no transactions in 6 months while a same-type sibling has some | Row caption in Categories settings only | "No expenses here since May. Merge it into another?" | `CategoryMergeSheet` (source prefilled) |
| H12 | Report scope | Device | ≥ 2 accounts and the report scope is "this account" | Beside `ReportScopePicker` | "This report can cover all your accounts" | Switches the scope to all accounts |
| H13 | Shared receipt → split | Device | A receipt expense with ≥ 4 line items in a shared or trip account, not yet split | The expense detail, near the split action | "Bought for several people? Split it by item" | `/expense/split?expenseId` |
| H14 | Same filter again → saved view | Device | The filter applied now equals the last applied filter of the previous visit (compared with `viewMatches`; nothing counted or shown), not empty, not already a saved view | Beside `SavedViewsBar` | "Keep this filter as a view" | The save-view action |

### Delivery in two waves (one spec, two plans)

- **Wave 1:** the mechanism (primitive, registry, ledger, silence and readiness rules, the server
  endpoint with the H4 detector) plus **H1, H2, H4, H6, H7** — the five Fable ranked first and the
  owner approved.
- **Wave 2:** H3, H5, H8–H14, plus the remaining server detectors.

## Settled after the builder check (designer's calls)

- **"Accounts" means the all-accounts set.** H1, H2, H3 and H12 count the accounts the all-accounts
  screen sums: visible (not archived), not in the user's all-accounts exclusion list, viewer accounts
  included (reading them is allowed). So "This account only" is true exactly when the all-accounts
  total would differ.
- **H2/H3 data comes from the server.** `/insights/hints` carries a user-scoped part:
  `otherAccountsActive` — whether any other counted account has a transaction inside the CURRENT
  account's financial-month range (the range the card shows). The device never infers other
  accounts' activity.
- **Caching.** The response has two parts. The account part (H4, H9, H11) is keyed through
  `buildChatCacheKey` with the account version; the user part (H2/H3 activity, H8 mirror pairs,
  which span accounts) is keyed by user. Both have a 10-minute TTL as the ceiling for writes that do
  not bump the version (incomes, other accounts). Accepted: a hint may lag a write by up to the TTL;
  the chat cache's invalidation is not touched.
- **Encrypted accounts.** On an account with `encryptionTier >= 1` the server cannot read merchant
  or category names, so the server hints (H4, H5, H8, H9, H11) are silent there; device hints work
  as usual. No second on-device H4 detector.
- **Merchant dismissals.** H6 shares `merchantSuggestionStore` as it is (device-wide, not reset on
  logout) — the existing behaviour of that feature is not changed here. That it outlives a sign-out
  is a pre-existing gap, noted as a follow-up.
- **Opening merchant modals outside Settings.** The merge and re-apply confirm logic moves out of
  `MerchantsSettings` into hooks (`useMerchantMerge`, `useMerchantRuleReapply` already exist) and a
  small host, so the transactions screen, `FacetRail` and the expense detail can open them; Settings
  keeps working the same. `CategoryMergeSheet` gains an optional `target` prop.
- **H8's action.** A confirm sheet shows both rows and "Record as a transfer". It creates the
  transfer through the existing transfer write path first, and only after that succeeds deletes the
  two rows through their normal delete paths; a failure leaves both rows untouched. The transfer
  form gains optional prefill params for the "edit before saving" route.
- **H3/H5 placement.** There is no toast mechanism, so a post-save hint is queued in the hints
  store and rendered once in the top slot of the screen the user lands on (home or transactions);
  if the user does not land there within the session, it is dropped.

## Left to the builder

- Visual details within shared primitives and typography rules.
- Store, hook and file names; registry layout under `src/features/`.
- Exact normalisation for H4's name match; the "most of the smaller category" share.

## Docs

Wiki: a new `docs/wiki/features/context-hints.md`, linked from `feature-catalog.md` and the pages
of the features each hint opens. User docs: a short part in the dashboard or all-features help
section, 11 locales.
