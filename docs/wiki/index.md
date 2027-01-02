# Wiki index

Domain-by-domain reference for the AI Budget Assistant monorepo. Start here, pick the hub for the
area you are working in, then the feature page.

Design and conventions: [`docs/superpowers/specs/2026-09-22-llm-wiki-design.md`](../superpowers/specs/2026-09-22-llm-wiki-design.md).
Ingest ritual: the `finish-aba-task` skill. Journal: [`log.md`](log.md).

> **Migration finished (2026-12-17).** Every feature once described in `CLAUDE.md` has a page here,
> and `CLAUDE.md` keeps only rules that bite outside a single feature. A feature's invariants live
> on its page alone — never copied back into `CLAUDE.md`.

## How to read a page

Every page follows one shape: **What this is** · **Entry points** · **Key concepts** ·
**Invariants** · **Known gaps** · **History**. If you are about to change code, `Invariants` is
the section you came for — it states what must not break and why. A missing section means
"not yet examined", not "nothing to say".

## Hubs

| Hub | What it covers |
|---|---|
| [api](api.md) | NestJS REST API — modules, Prisma/PostgreSQL, JWT + account-scoped auth |
| [mobile-app](mobile-app.md) | Expo / React Native offline-first app — Zustand stores, SQLite, 9-locale i18n |
| [admin-dashboard](admin-dashboard.md) | Next.js operator dashboard — users, AI usage, comms, releases |
| [auth](auth.md) | Registration, JWT lifecycle, Google sign-in, account membership and roles |
| [offline-sync](offline-sync.md) | Local-first writes, the sync queue, pull/merge, id resolution |
| [ai-features](ai-features.md) | Chat, function calling, voice (Whisper), receipt OCR |
| [analytics-insights](analytics-insights.md) | Charts, category breakdowns, insights and reports |
| [subscriptions](subscriptions.md) | Stripe, tiers, AI usage limits, paywalls |
| [telegram-bot](telegram-bot.md) · [whatsapp-bot](whatsapp-bot.md) · [slack-bot](slack-bot.md) | The three chat bots |
| [shared-types](shared-types.md) · [shared-utils](shared-utils.md) | The two shared packages |

## Feature pages

### Access control
- [two-factor-authentication](features/two-factor-authentication.md) — opt-in TOTP on password sign-in: the challenge step, recovery codes, which paths skip it
- [api-authorization](features/api-authorization.md) — what the account guards check and how a route slips past them: path account ids, inline bodies, the per-route viewer block

### Splitting a bill with people who do not have the app
- [receipt-split](features/receipt-split.md) — guest links, the `s/` unauthenticated surface,
  split-receivable accounting, payment-method resolution
- [receipt-split-item-shares](features/receipt-split-item-shares.md) — per-line claims, shared
  lines, explicit percentages, discount scaling, guest disputes and reassignment
- [shared-groups](features/shared-groups.md) — ongoing expense groups friends use from a browser
  link: the standalone model, the `g/` guest surface and its security, the ledger and settle-up,
  guest-to-account linking

### Offline-first and identity
- [offline-first-sync](features/offline-first-sync.md) — the write/push convention, `SyncService`'s
  per-entity handlers, which entity types actually travel through the queue
- [client-id-resolution](features/client-id-resolution.md) — local id vs server primary key, create
  idempotency, and why some bugs reproduce only on web
- [web-data-loading](features/web-data-loading.md) — loading with no local database: failed vs
  empty loads, retries, sign-out resets, and the proxy limit behind `Failed to fetch`
- [account-switch-reload](features/account-switch-reload.md) — why a switch must not coalesce with
  the previous account's load, and why account-scoped stores clear before loading
- [data-export](features/data-export.md) — "export all my data": one ZIP across accounts, own-rows scope for shared ones
- [account-backups](features/account-backups.md) — the user's JSON export/restore: serialized once, fresh ids, atomic restore
- [account-archive](features/account-archive.md) — archiving a finished account: read-only, out of every picker and cron, history kept
- [account-ownership-transfer](features/account-ownership-transfer.md) — handing a shared account to another member: offer and accept, one-owner invariant
- [account-restore](features/account-restore.md) — bringing a deleted account back for 30 days, and why crons must skip deleted accounts

### Receipts
- [receipt-ocr](features/receipt-ocr.md) — the model reading of a receipt: entry points, prompt, result normalization
- [receipt-vault](features/receipt-vault.md) — browse and find saved receipts by merchant, date, amount; phone grid and desktop table
- [expense-documents](features/expense-documents.md) — attach invoice PDFs / warranty photos (3 x 5 MB) to an expense
- [income-documents](features/income-documents.md) — payslips and issued invoices on an income, readable by its author only
- [receipt-duplicate-warning](features/receipt-duplicate-warning.md) — warning before the same receipt
  is recorded twice (same file before OCR, same receipt after)
- [receipt-confirm-items](features/receipt-confirm-items.md) — the editable line-item list on the receipt confirm card, with quantity
- [receipt-price-check](features/receipt-price-check.md) — comparing each scanned line against the
  median of what this user paid for it before, at that store
- [inbound-e-receipts](features/inbound-e-receipts.md) — forwarding e-receipts to a private
  address: the receive-only SMTP container, the internal API and its three guards, the staging
  table the user confirms from, dedup, quota, Gmail forwarding codes, E2EE tiers, the two switches
- [share-to-capture](features/share-to-capture.md) — Android "Share → AI Budget": shared images and
  PDFs become expenses on the receipt confirm card, one after another
- [receipt-line-discounts](features/receipt-line-discounts.md) — a line's shelf price and paid price,
  the discount row under it, and why the receipt discount includes line discounts
- [receipt-category-split](features/receipt-category-split.md) — splitting one receipt's line items
  across categories at scan time, the deposit group, category proposals
- [long-receipt](features/long-receipt.md) — a receipt too long for one photo, read from 2–4
  overlapping photos as one expense: parts storage, one model call, billing per part, the bots'
  continuation flow
- [receipt-image-memory](features/receipt-image-memory.md) — downscaling receipt photos to stay
  under Google Play's memory thresholds
- [categorize-uncategorized](features/categorize-uncategorized.md) — one batched review that turns a
  pile of uncategorized expenses into a handful of categories, reviewed before anything is written
- [bot-categorize-command](features/bot-categorize-command.md) — the same review as a sequential
  Yes/Skip/Stop chat flow for Telegram, WhatsApp and Slack
- [merchant-category-rules](features/merchant-category-rules.md) — learning a merchant's category
  from a manual edit or a bulk recategorization, and applying it at import and categorize time
- [batch-receipt-scanning](features/batch-receipt-scanning.md) — the session count and the non-blocking checkpoint every fifteen receipts
- [first-receipt-result](features/first-receipt-result.md) — what the first saved receipt shows, once per user

### Web, marketing site and growth
- [android-launcher-shortcuts](features/android-launcher-shortcuts.md) — long-press app icon shortcuts: add expense, scan receipt, voice.
- [web-build-and-hosting](features/web-build-and-hosting.md) — the Expo web build, platform splits,
  the two nginx containers, and the deploy traps that have bitten
- [marketing-site](features/marketing-site.md) — the three static generators, nine blog languages (eleven on the landing and help), and
  the regeneration commands that must not be run with the wrong environment
- [growth-digest](features/growth-digest.md) — the Monday ops-channel report: signups by source, activation, active users, transactions with imports split out
- [acquisition-tracking](features/acquisition-tracking.md) — link tagging, first-touch capture,
  GA4 events, Play install referrer
- [directory-badges](features/directory-badges.md) — the footer badge row and its width arithmetic
- [community-posting](features/community-posting.md) — the `community-post` skill: rules check and
  Go/No-Go before any community post, the target tracker and the post log

### Documentation and content
- [help-content-pipeline](features/help-content-pipeline.md) — one markdown source feeding the
  in-app help screen and the public help center, and the three places a new section is registered

### AI chat
- [ai-engineering-conventions](features/ai-engineering-conventions.md) — rules for any OpenAI call: model selection, usage metering, prompt languages, what to reuse
- [chat-suggested-questions](features/chat-suggested-questions.md) — tappable starter questions from the user's own data
- [chat-conversation-search](features/chat-conversation-search.md) — keyword search over past conversations.
- [chat-conversation-management](features/chat-conversation-management.md) — rename, delete, pin,
  and the sharing control
- [chat-pinned-questions](features/chat-pinned-questions.md) — pin habitual questions, one-tap re-ask
- [chat-spending-questions](features/chat-spending-questions.md) — split-aware category answers and
  line-item product search
- [chat-undo-last-action](features/chat-undo-last-action.md) — revert the most recent confirmed
- [private-expense](features/private-expense.md) — hide an expense's details in a shared account; central server redaction
- [e2ee-write-contract](features/e2ee-write-contract.md) — what an encrypted client sends and keeps, and how write routes keep the ciphertext from going stale
- [recently-deleted](features/recently-deleted.md) — list and restore soft-deleted transactions for 30 days
  chat or bot write
- [worth-it-rating](features/worth-it-rating.md) — one-tap "worth it?" rating on a purchase and
  the regret-share-by-category/merchant summary
- [transaction-cleared-mark](features/transaction-cleared-mark.md) — tick expenses as matched with the bank, unchecked filter, bulk tick
- [tip-tracking](features/tip-tracking.md) — optional tip recorded separately on an expense.
- [payment-method](features/payment-method.md) — optional cash/card/transfer tag per expense with a card label.
- [deposit-and-discount-totals](features/deposit-and-discount-totals.md) — deposit and discount
  answers from the columns, in chat and on the Analytics tab
- [amount-expression-input](features/amount-expression-input.md) — type a sum like 12.50+3.20*2 into the amount field
- [shared-expense-push](features/shared-expense-push.md) — push to members when a shared-account expense is created; Redis dedup
- [shared-conversations](features/shared-conversations.md) — group chat per conversation,
  mentions that silence the AI, presence, polling, the cold-start deep link
- [display-currency-conversion](features/display-currency-conversion.md) — one display currency for
  every server-side total and narration, `common/utils/fx.ts`, currency-aware caches
- [home-currency-equivalent](features/home-currency-equivalent.md) — the "≈ home amount" line under foreign-currency rows, null on unknown rate
- [chat-architecture](features/chat-architecture.md) — one chat turn end to end: service boundaries, the confirmation flow, the read cache, `UserContext`, language detection, endpoints
- [chat-answer-feedback](features/chat-answer-feedback.md) — thumbs up/down with a reason on chat answers, no text stored, reviewed in the admin dashboard
- [goals](features/goals.md) — savings goals, the `update_goal_balance` tool, the contribution log
- [chat-show-receipt](features/chat-show-receipt.md) — the `show_receipt` tool: a saved receipt as photos in the bots and a card in the app; encrypted accounts refused

### Bots
- [bot-charts](features/bot-charts.md) — `/stats` and the `show_chart` chat tool: five branded PNG charts
- [adhoc-charts](features/adhoc-charts.md) — the `draw_chart` tool: a chart of a project, category, tag, store or
  word, or of income, in the app (with Share) and the bots
- [scheduled-chart-digest](features/scheduled-chart-digest.md) — a favourite bot chart delivered weekly/monthly (Telegram `/chartdigest`)
  delivered by all three bots, tier gating before the cache, encryption refusals
- [bot-receipt-editing](features/bot-receipt-editing.md) — typed line-item and total corrections to a
  scanned receipt, on all three bots
- [voice-digest](features/voice-digest.md) — the opt-in weekly voice note, deterministic facts
  narrated by a cheap model, the WhatsApp 24h-window/template split, the channel registry

### Screens and platform surfaces
- [desktop-web-shell](features/desktop-web-shell.md) — the top bar and content area every desktop
  screen sits in, and the one width gate
- [travel-currency-suggestion](features/travel-currency-suggestion.md) - local-currency chip on the create form
- [expense-location-and-map](features/expense-location-and-map.md) — geocoding, the pin picker, and
  a map with no native map module
- [saved-transaction-views](features/saved-transaction-views.md) — one-tap saved filter combinations on the transactions screen
- [phone-transactions-screen](features/phone-transactions-screen.md) — the phone list: three rows of
  controls, filters in one sheet, applied filters as chips
- [desktop-transactions-screen](features/desktop-transactions-screen.md) — the reference screen of
  the desktop design language
- [desktop-dashboard](features/desktop-dashboard.md) — the home tab's rail layout, its readiness
  rules, and the chart traps behind them
- [desktop-chat-screen](features/desktop-chat-screen.md) — the conversation rail and reading column
- [desktop-file-drop](features/desktop-file-drop.md) — dropping a statement, receipt or proof file onto
  the desktop web app
- [desktop-keyboard-shortcuts](features/desktop-keyboard-shortcuts.md) — the fixed key bindings, the
  registry behind them, and the cheat sheet
- [feature-catalog](features/feature-catalog.md) — the "All features" catalog, its search over
  features, settings and help, the device-local status ledger, and the desktop command palette
- [sample-data-explore-mode](features/sample-data-explore-mode.md) — local-only sample data for new users
- [first-run-onboarding](features/first-run-onboarding.md) — routing a brand-new user, and the web
  dashboard state that replaces it there
- [settings-desktop-shell](features/settings-desktop-shell.md) — the two-pane settings layout and
  its pane-vs-link rule
- [report-periods](features/report-periods.md) — range selection, report generation, file export
- [first-week-card](features/first-week-card.md) — the six-step checklist for a new user's first 7 days on home, phone and desktop
- [context-hints](features/context-hints.md) — one dismissible in-screen suggestion per screen (all accounts, similar categories, merchant variants, move the rest), the dismiss ledger and `GET /insights/hints`
- [home-screen](features/home-screen.md) — the phone home tab: widget order, quick actions, the decomposition, the shared visibility-store factory
- [app-version-gate](features/app-version-gate.md) — the update-available / update-required check and the release rows behind it

### Auth
- [restore-credentials](features/restore-credentials.md) — WebAuthn so a session survives an Android
  device transfer
- [last-active-tracking](features/last-active-tracking.md) — `lastSyncAt` as the activity stamp, set on every authenticated request, throttled through Redis
- [public-api](features/public-api.md) — the OAuth server and `/public/v1` for third-party apps:
  opaque hashed tokens, per-request grant checks, encryption tiers, the expenses changes feed
- [mcp-connector](features/mcp-connector.md) — read-only MCP endpoint for Claude/ChatGPT over the same
  OAuth server: dynamic client registration, resource-bound tokens, one rate-limit unit per tool call

### Telling users about things, and asking them for something
- [faster-capture-suggestion](features/faster-capture-suggestion.md) — the one-time nudge toward receipt,
  voice, bots and import after ten manual expenses
- [whats-new-spotlight](features/whats-new-spotlight.md) — the one-time nudge for already-shipped
  features
- [referral-program](features/referral-program.md) — the share link, and the one moment the app
  asks a user to invite a friend
- [store-rating-prompt](features/store-rating-prompt.md) — the Play rating request, its two
  throttles, and why it is marked before it fires
- [notification-quiet-hours](features/notification-quiet-hours.md) — hold non-urgent pushes overnight
- [notification-history](features/notification-history.md) — the bell inbox list of pushes sent, kept 60 days, web users included
- [away-mode](features/away-mode.md) — pause logging nudges for a holiday or illness
- [debt-reminders](features/debt-reminders.md) — the daily due-soon / overdue push for lent and borrowed money
- [installment-plans](features/installment-plans.md) — instalment / BNPL schedules, paid-per-payment expense booking, reminders
- [gamification](features/gamification.md) — achievements, the tracking streak, the every-third-day lapse reminder

### Appearance
- [theme-customization](features/theme-customization.md) — mode and accent colour, derived brand
  tokens, and the precedence rule between server and device
- [shared-ui-primitives](features/shared-ui-primitives.md) — the shared Button, IconButton, EmptyState and Skeleton,
  contrast-tested; adopt them where a task touches a screen
- [screen-captures](features/screen-captures.md) — one command that pictures 12 screens in PL and DE, both
  themes, phone and desktop, on sample data
- [plural-forms](features/plural-forms.md) — own plural rules instead of `Intl.PluralRules`, and the forms
  every Slavic string needs
- [text-size-setting](features/text-size-setting.md) — in-app Text size multiplier applied in Text.render, device-local, capped 1.4× with OS scale
- [haptic-feedback](features/haptic-feedback.md) — wrapper + device-local toggle for save/delete/budget-cross taps
- [typography](features/typography.md) — every text style in Montserrat: a weight is a family, never
  a `fontWeight`, and the guard that fails on a size without a family

### Working in the mobile app
- [date-pickers](features/date-pickers.md) — the one date component (the native library renders
  nothing on web), and converting date-only values without UTC
- [mobile-test-infrastructure](features/mobile-test-infrastructure.md) — how the Jest suite is
  wired, why nothing renders a component, and how module-scope side effects leak between files
- [mobile-screen-decompositions](features/mobile-screen-decompositions.md) — which hook or component owns each split screen today
- [share-image-card](features/share-image-card.md) — the one WebView-canvas mechanism behind every shareable image
- [share-transaction](features/share-transaction.md) — text share of one expense with privacy toggles
- [claude-code-mods](features/claude-code-mods.md) — the four Claude Code mods every MiCode project
  loads: prod radar, VPS/git guard, read-only prod SQL with consent, the commit-time wiki reminder

### Money movement and lists
- [debts](features/debts.md) — lent/borrowed money as flagged expenses/incomes, repayments, the
  contact as a plain name
- [card-statement-cycle](features/card-statement-cycle.md) — card statement day, due day, limit; cycle spend, 3-day
  due push
- [wallet-balance-true-up](features/wallet-balance-true-up.md) — typing the real balance records one
  signed adjustment that moves only the wallet, never spend or budgets
- [wallet-currencies](features/wallet-currencies.md) — which currencies get a balance card, and why a
  hidden one stays hidden
- [account-transfers](features/account-transfers.md) — moving money between accounts, and the only
  feature with its own offline write queue
- [shopping-list](features/shopping-list.md) — offline-first lists, basket comparison, restock and
  deal pushes, receipt reconciliation, the three AI chat tools
- [transaction-edit-history](features/transaction-edit-history.md) — who edited a shared transaction and the before/after diff (API only)
- [expenses-service](features/expenses-service.md) — which expenses service owns which write path, the create hook chain, `createdByUserName`
- [expense-bulk-operations](features/expense-bulk-operations.md) — bulk category/tag/delete for expenses and incomes, and the two traps behind every silent no-op
- [selection-running-total](features/selection-running-total.md) — combined amount of the multi-selected expenses, FX-approximate, tap to copy
- [move-expense-between-accounts](features/move-expense-between-accounts.md) — re-homing an expense, what crosses the account boundary and what does not
- [expense-detail-editing](features/expense-detail-editing.md) — project links, currency relabel, extracting items from a receipt attached later
- [expense-drafts](features/expense-drafts.md) — the unfinished add-expense form kept on the device and resumed from the list
- [offline-receipt-queue](features/offline-receipt-queue.md) — a receipt photographed without signal, kept on the device and read on tap
- [unusual-amount-confirm](features/unusual-amount-confirm.md) — entry-time "did you mean 12.50?" typo prompt
- [wallet-balance-history](features/wallet-balance-history.md) — monthly per-currency net change as signed bars, the wallet-local currency toggle
- [base-currency](features/base-currency.md) — changing `user.currencyCode` on the client, optimistically and through one action
- [portuguese-locales](features/portuguese-locales.md) — European (`pt`) and Brazilian (`br`) Portuguese: internal vs external codes, never `br` into `Intl`, the chat variant
- [supported-currencies](features/supported-currencies.md) — the currency list and every place that copies it

### Capturing expenses automatically
- [bank-notification-capture](features/bank-notification-capture.md) — Android bank pushes parsed on
  the device, the spend gate, and reconciliation with receipts and imports
- [income-voice-and-receipt-capture](features/income-voice-and-receipt-capture.md) — voice and receipt capture for incomes, `POST /ai/parse-income`, `Income.source`

### Importing
- [bank-statement-import](features/bank-statement-import.md) — Polish banks, Revolut and Wise: the
  parser registry, dedup, the commit transaction, batch rollback
- [password-protected-pdf](features/password-protected-pdf.md) — locked statement and receipt PDFs: ask, retry, never store the password
- [ai-statement-import](features/ai-statement-import.md) — inferring a column mapping when no bank
  parser recognises the file, and extracting PDF rows
- [competitor-app-migration](features/competitor-app-migration.md) — Monefy, Wallet and Money
  Manager exports, carrying the user's own categories across

### Alerts and insights
- [contact-developer](features/contact-developer.md) — one support thread per user to the developer, translated both ways, answered from the admin page or a separate Telegram bot
- [exchange-rate-alerts](features/exchange-rate-alerts.md) — a personal one-shot watch on a currency
  pair
- [community-prices](features/community-prices.md) — the k-anonymized crowdsourced price map,
  currently dark in production
- [gazetka-match](features/gazetka-match.md) — shared promo leaflets matched to what the user buys,
  the opt-in community layer and its daily push, admin upload
- [anomaly-alerts](features/anomaly-alerts.md) — rule-based alerts fired on expense write
- [inflation-shield](features/inflation-shield.md) — price forecasting and stock-up advice
- [unit-price](features/unit-price.md) — price per kg or litre parsed from receipt lines, and pack-size comparison
- [personal-inflation-index](features/personal-inflation-index.md) — price history from receipt
  lines, canonical product names, the Laspeyres index
- [real-salary](features/real-salary.md) — personal inflation vs. pay: Eurostat HICP by COICOP
  division plus the personal receipt index, weighted by the account's own spend
- [analytics-tab-breakdowns](features/analytics-tab-breakdowns.md) — the by-merchant and by-income-category donuts
- [cash-flow-forecast](features/cash-flow-forecast.md) — the next 30 days of the balance: income, subscriptions, recurring expenses and a typical day of spending, on the Analytics tab
- [net-worth](features/net-worth.md) — net worth across all the user's accounts, now and the last 12 month-ends
- [all-accounts-analytics](features/all-accounts-analytics.md) — all-accounts overview, account groups (Pro) and the consolidated report
- [analytics-cash-flow](features/analytics-cash-flow.md) — income vs spending with the savings rate and monthly bars, and fixed (recurring + tracked subscriptions) vs flexible spending
- [analytics-period-comparisons](features/analytics-period-comparisons.md) — "vs last period", "vs 3-month average", avg per day, category chips and the anomaly list compare the same days while a period is in progress
- [analytics-month-movers](features/analytics-month-movers.md) — "What changed" card: top category increases and decreases vs the previous month
- [spending-by-member](features/spending-by-member.md) — the by-member donut on shared accounts
- [financial-health-score](features/financial-health-score.md) — the four-component 0–100 score, and why it lies while loading
- [scenario-simulator](features/scenario-simulator.md) — what-if projections and device-local saved scenarios
- [safe-to-spend](features/safe-to-spend.md) — the deterministic home hero number and the chat affordability check
- [bills-checklist](features/bills-checklist.md) — this month's bills ticked off by matching payments
- [needs-wants-split](features/needs-wants-split.md) — essential vs flexible share of spending, per category label
- [emergency-fund-runway](features/emergency-fund-runway.md) — months of spending the account's money would cover
- [financial-wrapped](features/financial-wrapped.md) — the year-in-review card deck, its cards and its share image
- [month-end-close-out](features/month-end-close-out.md) — the checklist and push two days before a (financial) month ends

### Budgets
- [plan-tab](features/plan-tab.md) — the third tab: short sections for budgets, goals, debts,
  subscriptions, wishlist and close-out, built from the feature registry; All budgets behind it
- [budget-period-limit](features/budget-period-limit.md) — a different limit for the current or next period only; `progress.limit`, never `budget.amount`
- [budgets](features/budgets.md) — periods, the financial month, split-aware progress, the
  projection, threshold pushes
- [category-merge](features/category-merge.md) — merge a category into another and delete it (API core)
- [category-archive](features/category-archive.md) — hide a category from pickers and AI while records keep it
- [category-hierarchy](features/category-hierarchy.md) — the two-level category tree, budget roll-up,
  the equivalence check that stops automatic duplicates
- [category-system-keys](features/category-system-keys.md) — language-independent keys for standard
  categories, the display rule, server-owned keys and the backfill

### Pricing and revenue
- [subscription-pricing](features/subscription-pricing.md) — where prices live, displayed vs
  charged, and how to change a live Stripe price
- [stripe-subscription-lifecycle](features/stripe-subscription-lifecycle.md) — webhooks, cancel-at-period-end
  vs ended, ops alerts, the admin "Cancels" badge
- [admin-revenue-metrics](features/admin-revenue-metrics.md) — investor metrics, acquisition, and
  keeping admin-granted tiers out of revenue
- [stripe-billing](features/stripe-billing.md) — SDK instances, the raw-body webhook, state-based handlers, tier guards, the trial
- [upgrade-paywall](features/upgrade-paywall.md) — `TIER_REQUIRED`, the one upgrade sheet, trial limits, the P2002 upsert race

### Shared accounts
- [purchase-requests](features/purchase-requests.md) — proposing a purchase, approval rules, voting
- [transaction-comments](features/transaction-comments.md) — comment thread on a shared-account transaction
- [wishlist-cooling-off](features/wishlist-cooling-off.md) — personal wishlist with a wait timer, affordability verdict, ready push
  from the app and the bots, planned expenses
- [family-feed](features/family-feed.md) — the activity feed, grouping, live request status,
  reactions, retention
- [invite-by-search](features/invite-by-search.md) — inviting a registered user by push, and the
  three checks `respondToInvitation` must make

### Recurring charges
- [subscription-cancel-guides](features/subscription-cancel-guides.md) — "Cancel or manage" link per tracked subscription, static catalog
- [bank-loans](features/bank-loans.md) — mortgage and loan terms, device-computed schedule, true-up and overpayment what-if
- [insurance-policies](features/insurance-policies.md) — insurance premiums and renewal dates on top of tracked subscriptions
- [subscription-manager](features/subscription-manager.md) — tracking the user's own subscriptions,
  renewal reminders, auto-booked renewals (not Stripe)
- [recurring-expenses](features/recurring-expenses.md) — Repeat-marked expenses cloned by a daily cron, and why Stop is per row

### Trips
- [trip-wallet](features/trip-wallet.md) — the trip account type, multi-way splitting, settle-up
- [trip-recap](features/trip-recap.md) — the shareable recap image of an ended trip wallet

### Instrumentation
- [web-telemetry](features/web-telemetry.md) — first-party product analytics for the web build and the native app, with a "Share usage statistics" opt-out
- [client-error-reporting](features/client-error-reporting.md) — render and global JS errors from the app, stored and alerted to ops

### Categories
- [category-id-resolution](features/category-id-resolution.md) — how a category id is resolved
  between phone and server, and the five bugs that came from getting it wrong
- [default-category-seeding](features/default-category-seeding.md) — every new account (not just a
  user's first) gets the localized default category set; `investment` accounts don't
- [child-costs](features/child-costs.md) — attributing expenses and receipt lines to children, 800+ coverage, share card, Pro statement PDF
- [tags](features/tags.md) — device-created tags, `clientId`, and using the resolved PK after a lookup
- [vehicle-fuel-log](features/vehicle-fuel-log.md) — vehicles, fill-ups, l/100 km and cost per km, Settings → Vehicles and the expense Fill-up section
- [utility-bill-readings](features/utility-bill-readings.md) — kWh/m³ on a utility expense, unit price over time, year-over-year and a price-rise nudge
- [pet-costs](features/pet-costs.md) — pets and what each costs by month and kind, bulk assign from transactions (API)
- [merchants](features/merchants.md) — the merchant field, filters, capture reconciliation, rename/merge and grouping suggestions
- [merchant-spending-caps](features/merchant-spending-caps.md) — monthly per-merchant cap, progress bar and 80/100% pushes
- [refund-linked-expense](features/refund-linked-expense.md) — income marked as a refund of an expense; spend nets out in the refund's month
- [category-picker](features/category-picker.md) — the expense/income category field: most-used row, "All…" searchable sheet
- [reference-data-screens](features/reference-data-screens.md) — the shared layout of the four reference-data screens, and the viewer-role UI gate

### Platform, build and operations
- [production-operations](features/production-operations.md) — the prod stack, deploy guards, backups, disk pressure, ops alerts, log rotation
- [prisma-migrations](features/prisma-migrations.md) — why a schema change must ship with its migration, and how to recover when it did not
- [api-cross-cutting-utilities](features/api-cross-cutting-utilities.md) — `logFireAndForget`, `paginateById`, `CacheService` and fail-closed rate limits
- [android-releases](features/android-releases.md) — `versionName` vs `versionCode`, the release-version guard, the web build id, Galaxy Store
- [mobile-native-constraints](features/mobile-native-constraints.md) — `MainActivity`, no keyboard native module, Metro crawl scoping, bottom sheets and the nav bar
- [shopping-mode](features/shopping-mode.md) — Store Arrival and Shopping Mode, kept off `development` by the foreground-service declaration
- [bot-shared-i18n](features/bot-shared-i18n.md) — one dictionary and `createBotT` for the copy all three bots share
- [privacy-mode](features/privacy-mode.md) — one-tap masking of amounts through the shared formatter

## Health

[`wiki-health-trends.md`](wiki-health-trends.md) — appended by the `/wiki-health-scan` command.
Do not edit by hand.
- [chat-multiple-expenses](features/chat-multiple-expenses.md) — batch expense entry in chat (ai-features)
