# Architecture

Last updated: 2026-09-27

## System Overview

AI Budget Assistant follows a monorepo architecture with two main applications and shared packages.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    Expo Mobile App                         │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │   Screens   │  │   Stores    │  │  Local Database │   │  │
│  │  │ (Expo Router)│  │  (Zustand)  │  │ (SQLite/Drizzle)│   │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS / REST API
                              │ X-Account-Id header
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Server Layer                             │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                     NestJS Backend                         │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │ Controllers │  │  Services   │  │     Guards      │   │  │
│  │  │   (REST)    │  │  (Business) │  │ (JWT + Account) │   │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────┬───────┼───────┬──────────────┐
        ▼             ▼       ▼       ▼              ▼
┌────────────┐ ┌──────────┐ ┌──────┐ ┌───────────┐ ┌──────────┐
│ PostgreSQL │ │  Redis   │ │OpenAI│ │ Expo Push │ │ Telegram │
│  (Prisma)  │ │ (Cache)  │ │ API  │ │    API    │ │   Bot    │
└────────────┘ └──────────┘ └──────┘ └───────────┘ └──────────┘
```

### Surfaces

- **Mobile app** (`apps/mobile`) — iOS and Android, offline-first on SQLite.
- **Web app** — the **same** Expo codebase built for the browser and served at `app.ai-budget.pl`, with a desktop layout at ≥ 1024 px (see Desktop Web Layer below). Deployed on every push to `development` by `web-deploy.yml`.
- **Admin dashboard** (`apps/admin`) — Next.js 16 at `admin.ai-budget.pl`, talking to the same API (`/admin/*` routes, Socket.io namespace `/admin`).
- **Chat bots** — Telegram, WhatsApp and Slack, all inside the API process and reusing the same chat, OCR, Whisper and expense services.
- **Public pages** — receipt-split guest links (`/s/...`) and shopping-list guest links (`/sl/...`), server-rendered HTML with no authentication; plus the static marketing site and help centre (`docs/marketing/`, `docs/wiki/features/marketing-site.md`).

## Knowledge Base (`docs/wiki/`)

Feature-level knowledge lives in an LLM-maintained wiki, not in this file: [`docs/wiki/index.md`](../wiki/index.md) links a hub per domain (api, mobile-app, admin-dashboard, auth, offline-sync, ai-features, analytics-insights, subscriptions, the three bots, shared packages) and a page per feature. Every page has one shape — *What this is · Entry points · Key concepts · Invariants · Known gaps · History* — and its **Invariants** section states what must not break and why. This document keeps the system-level picture and points to those pages instead of repeating them.

Three rituals keep it current:

- **Ingest** — the `finish-aba-task` skill: at the end of every task the learning goes onto a wiki page and one line into [`docs/wiki/log.md`](../wiki/log.md); `CLAUDE.md` changes only when a repo-wide rule changes.
- **Query** — the `wiki-query` skill: read the wiki before the code, cite the page, and file an expensive finding back even when no code changed.
- **Lint** — `python scripts/wiki-lint.py` (links, cited paths, orphans) and `scripts/wiki-staleness.py` (pages the code has moved past) run weekly in `.github/workflows/wiki-audit.yml` and comment on the *Wiki audit* issue; they run no model. The reading half is the `wiki-audit` skill, run in a session.

Design: `docs/superpowers/specs/2026-09-22-llm-wiki-design.md`.

## Multi-Account System

The application supports multi-account access with role-based control:

- **Account types**: `personal`, `business`, `shared`, `investment`, `trip` (a temporary shared wallet with multi-way splits and settle-up — `docs/wiki/features/trip-wallet.md`)
- **Roles**: `owner` (full access), `editor` (create/edit), `viewer` (read-only)
- **Account scoping**: All data requests include `X-Account-Id` header; `AccountContextGuard` resolves membership and role
- **Invitations**: Users can be invited to accounts via invite codes with expiration, or found by name/e-mail and invited by push (`docs/wiki/features/invite-by-search.md`)

### Role-Based Access Control

Write access is enforced at multiple layers so a `viewer` can never mutate account-scoped data:

- **`AccountContextGuard`** resolves membership from the `X-Account-Id` header and sets `req.accountId` + `req.accountRole`
- **`AccountRoleGuard` + `@RequireRole('owner'|'editor')`** — DI-based guard (needs `AccountsModule`) for endpoints that require a specific role
- **`ViewerBlockGuard`** — a zero-dependency guard (no `AccountsModule` import) applied as `@UseGuards(new ViewerBlockGuard())` on any POST/PATCH/PUT/DELETE that mutates account-scoped data; reads `req.accountRole`
- **AI chat & bots**: viewer write-actions are blocked in `chat.service.ts` before a pending action is queued; Telegram/WhatsApp user state carries `accountRole` and write handlers check it before executing
- **Mobile UI gating**: `useAccountStore(s => s.canEdit())` returns `false` for viewers; reference-data and write-action screens hide `+`/pencil/trash controls and disable row press feedback (UI-only — the API still enforces server-side)

## Mobile Application

### Technology Stack

- **Framework**: Expo SDK 54 with React Native 0.81 (React 19, New Architecture); bare workflow — `android/` is committed
- **Platforms**: iOS, Android and **web** (`react-native-web` + Metro, deployed as `app.ai-budget.pl`)
- **Navigation**: Expo Router 6 (file-based routing)
- **State Management**: Zustand 4.5
- **Data Fetching**: TanStack React Query 5.17
- **Local Database**: SQLite (`expo-sqlite`) with Drizzle ORM 0.29; a no-op mock on web
- **Key-value storage**: MMKV for small persisted preferences (widget order, quick actions, dismissals)
- **Authentication**: JWT with secure storage

### Screen Structure

```
app/
├── (auth)/
│   ├── _layout.tsx
│   ├── login.tsx
│   ├── register.tsx
│   ├── verify-email.tsx
│   ├── forgot-password.tsx
│   └── reset-password.tsx
├── (tabs)/
│   ├── _layout.tsx
│   ├── index.tsx          # Dashboard
│   ├── expenses.tsx       # Expense list
│   ├── budgets.tsx        # Budget management
│   ├── analytics.tsx      # Charts and reports
│   └── chat.tsx           # AI assistant
├── account/
│   ├── [id].tsx           # Account details
│   ├── create.tsx         # Create account
│   ├── list.tsx           # List accounts
│   ├── join.tsx           # Join via invite code
│   └── invite.tsx         # Invite members
├── budget/
│   ├── [id].tsx           # Budget details
│   └── new.tsx            # Create budget
├── expense/
│   ├── [id].tsx           # Expense details
│   ├── new.tsx            # Add expense
│   ├── receipt.tsx        # Receipt scanner
│   └── voice.tsx          # Voice input
├── income/
│   ├── [id].tsx           # Income details
│   └── new.tsx            # Add income
├── tags/
│   └── index.tsx          # Tag management
├── projects/
│   ├── index.tsx          # Project list
│   ├── [id].tsx           # Project details & analytics
│   └── new.tsx            # Create project
├── wallet/
│   ├── index.tsx          # Wallet balances
│   ├── exchange.tsx       # Currency exchange
│   ├── set-balance.tsx    # Set wallet balance
│   ├── transfer.tsx       # Transfer between accounts
│   ├── transfers.tsx      # Transfer history with filters
│   ├── exchanges.tsx      # Exchange history with filters
│   └── [id].tsx           # Transfer details
├── debts/
│   └── index.tsx          # Debts & loans screen with FAB
├── analytics/
│   └── drill-down.tsx    # Chart drill-down explorer
├── calendar/
│   └── index.tsx          # Full-screen calendar with categories/wallets/transactions tabs
├── achievements.tsx       # Achievements & gamification
├── story.tsx              # AI spending story dashboard
├── fat-finder.tsx         # AI Expense Audit — finds savings opportunities
├── scenario-simulator.tsx # What-if simulator: adjust sliders to project savings over 3/6/12 months
├── admin.tsx              # Admin dashboard
├── settings/              # Settings screens (profile, appearance, notifications, bots, import, …)
├── get-started.tsx        # First-run onboarding
├── real-salary/           # Real salary (index, setup, settings)
├── wrapped/               # Financial Wrapped year-in-review
├── shopping-list/         # Shared shopping lists
├── purchase-requests/     # Group purchase approval
├── family-feed/           # Shared-account activity feed
├── trip/                  # Trip wallet (settle-up, payment settings, map)
├── goals/                 # Savings goals
├── inflation-shield/      # Stock-up recommendations
├── price-history/         # Personal inflation index
├── alerts/                # Anomaly alert feed
├── subscriptions/         # Subscription manager (user's recurring charges)
├── help/                  # In-app help (generated from user_docs/)
└── _layout.tsx            # Root layout
```

The tree is an excerpt; `ls apps/mobile/app` is the list. Every new screen needs a navigation header (title + back), and nothing under `src/` may import from `app/`.

### Desktop Web Layer

The mobile app's Expo web build (`app.ai-budget.pl`) renders a desktop layout at
window widths **>= 1024px** (`DESKTOP_MIN_WIDTH`, alongside `FACET_RAIL_MIN_WIDTH`,
in `src/components/webLayout.constants.ts`). This is not a second product — it is
the same screens, the same stores, the same API, laid out for a mouse and a wide
window instead of a thumb. Below the threshold, and on native, rendering is
unchanged.

- **The split is component-level and enforced by the bundler, not a route-level
  branch.** Each screen keeps one thin route file; a sibling `*.web.tsx` decides
  mobile vs. desktop on width alone, and a `*Mobile.tsx` holds the phone's JSX in
  exactly one definition, imported by both platform files. Nothing under `src/`
  may import from `app/`.
- **`WebShell` / `WebTopBar` / `WebSidebar`** supply the chrome (top-bar
  navigation, no left column, one page scroll per screen). Below
  `DESKTOP_MIN_WIDTH`, `WebShell` returns its children untouched — the mechanism
  that guarantees the phone rendering cannot drift, rather than a promise to keep
  it in sync by hand.
- **Screens with a desktop layout today**: the transactions list (a facet-rail
  filter with counts, day-grouped rows), the dashboard, Settings (a two-pane
  shell — a left nav plus the selected screen as the right pane), and Chat (a
  conversation rail plus a width-bounded reading column).
- **A dialog hosts an existing component through a ref handle; it never
  reimplements the edit.** A desktop "detail" or "create" dialog calls the same
  component's `triggerSave()` the mobile route already calls, so an edit cannot
  behave differently depending on which platform opened it.
- **Nothing renders a component in this repo's CI** (no `react-test-renderer`),
  so any rule that is numerically decidable — a breakpoint, a facet count, a
  day-grouped subtotal — lives in a pure, unit-tested module, and the desktop
  layer calls that module rather than re-stating the rule inline.

The full design language — including per-wave retrospectives and the defects each
one caught — is `docs/contracts/desktop-web-design-language.md`.

### Web Build

The web build shares every screen and store with native; what differs is structural and lives in `.web.ts(x)` siblings, never in route-level branches. SQLite is a no-op mock on web, so the stores load from the API (`docs/wiki/features/web-data-loading.md` — a failed load and a successful empty load must never leave the same state); product telemetry is **web-only** (`telemetry.web.ts` → `POST /telemetry/events`, `docs/wiki/features/web-telemetry.md`); the build is an installable PWA with no service worker, and shows `<version>+<short sha>` from `EXPO_PUBLIC_BUILD_SHA`. Hosting and deploy traps: `docs/wiki/features/web-build-and-hosting.md`.

### State Management

Zustand stores manage application state:

| Store | Purpose |
|-------|---------|
| `useAuthStore` | Authentication state, tokens, user profile |
| `useExpenseStore` | Expense CRUD operations, filters |
| `useIncomeStore` | Income CRUD, per-currency monthly totals |
| `useBudgetStore` | Budget management, progress tracking |
| `useAccountStore` | Multi-account management, switching |
| `useChatStore` | AI chat conversations |
| `useWalletStore` | Wallet balances, currency exchange, net worth computation |
| `useExchangeRateStore` | Live exchange rates, base currency, `convertedIncomeTotal`, `convertedExpenseTotal` |
| `useThemeStore` | Theme preferences, dark mode |
| `useWidgetVisibilityStore` | Dashboard widget visibility toggles, persisted via MMKV |
| `useInsightsStore` | AI insights loading, caching, dismissal |
| `useTagStore` | Tag CRUD, expense/income tag associations, AI suggestions |
| `useProjectStore` | Project CRUD, expense/income assignment, archiving |
| `useCategoryStore` | Category management, loading from DB |
| `useGamificationStore` | Achievements, streaks, XP/levels, new badge modal |
| `useReportStore` | Report generation, monthly digest, share/download, backups, email preferences |
| `useDebtStore` | Debt tracking — lent/borrowed debts, repayments, status computation |
| `useGoalStore` | Savings goals tracking |
| `useInvestmentStore` | Investment portfolio summary |
| `useEncryptionStore` | Client-side encryption state |
| `useSubscriptionStore` | Subscription tier, limits, paywall |

The table is an excerpt, not an inventory — `ls apps/mobile/src/stores` is the list, and `docs/wiki/mobile-app.md` documents the naming conventions. `*Actions.ts` / `*Sync.ts` / `*Progress.ts` files in `src/stores/` are function modules extracted from a composing store (`walletStore`, `authStore`, `budgetStore`, `expenseStore`), not stores; `orderedVisibilityStore.ts` is the factory behind `quickActionStore` and `widgetVisibilityStore`.

### Local Database Schema

```typescript
// expenses table
{
  localId: integer (PK, autoincrement),
  serverId: text (nullable),
  clientId: text (unique),
  accountId: text,
  categoryId: text,
  amount: real,
  discountAmount: real (nullable),
  currencyCode: text,
  description: text,
  date: text (ISO),
  time: text (nullable),
  locationLat: real (nullable),
  locationLng: real (nullable),
  notes: text (nullable),
  receiptUrl: text (nullable),
  isRecurring: integer (boolean),
  recurringId: text (nullable),
  source: text (manual|voice|ocr|import),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: text,
  updatedAt: text
}

// categories table
{
  localId: integer (PK),
  serverId: text (nullable),
  accountId: text,
  name: text,
  icon: text,
  color: text,
  type: text (expense|income),
  isSystem: integer (boolean),
  parentId: text (nullable),
  isDeleted: integer (boolean),
  syncStatus: text,
  syncVersion: integer
}

// budgets table
{
  localId: integer (PK),
  serverId: text (nullable),
  clientId: text (unique),
  accountId: text,
  name: text,
  amount: real,
  currencyCode: text,
  period: text (daily|weekly|monthly|yearly|custom),
  startDate: text,
  endDate: text (nullable),
  alertThreshold: integer (0-100),
  isActive: integer (boolean),
  isDeleted: integer (boolean),
  syncStatus: text,
  syncVersion: integer
}

// incomes table
{
  id: text (PK),
  localId: text,
  serverId: text (nullable),
  userId: text,
  accountId: text,
  amount: real,
  currencyCode: text,
  description: text (nullable),
  notes: text (nullable),
  categoryId: text (nullable),
  date: integer (timestamp),
  createdAt: integer,
  updatedAt: integer,
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer
}

// tags table
{
  id: text (PK),
  serverId: text (nullable),
  accountId: text,
  name: text,
  color: text (nullable),
  icon: text (nullable),
  usageCount: integer (default 0),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// expense_tags table
{
  id: text (PK),
  expenseId: text,
  tagId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// income_tags table
{
  id: text (PK),
  incomeId: text,
  tagId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// projects table
{
  id: text (PK),
  localId: text,
  serverId: text (nullable),
  accountId: text,
  name: text,
  description: text (nullable),
  color: text (nullable),
  icon: text (nullable),
  startDate: integer (nullable),
  endDate: integer (nullable),
  budget: real (nullable),
  currencyCode: text (nullable),
  isArchived: integer (boolean),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// project_expenses table
{
  id: text (PK),
  projectId: text,
  expenseId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// expense_category_splits table
{
  id: text (PK),
  expenseId: text,
  categoryId: text,
  amount: real,
  percentage: real,
  notes: text (nullable),
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// sync_queue table
{
  id: integer (PK),
  entityType: text (expense|category|budget|tag|project|...),
  entityLocalId: integer,
  operation: text (create|update|delete),
  payload: text (JSON),
  createdAt: text,
  attempts: integer,
  lastError: text (nullable)
}
```

## Backend API

### Technology Stack

- **Framework**: NestJS 10.3
- **Database**: PostgreSQL with Prisma ORM 5.8
- **Cache**: Redis with ioredis 5.3
- **Authentication**: Passport JWT
- **Validation**: class-validator, Zod
- **AI Integration**: OpenAI SDK 4.24
- **Push Notifications**: Expo Push API
- **Scheduling**: `@nestjs/schedule` (`@Cron` jobs — see Scheduled Jobs below)
- **Billing**: Stripe SDK (apiVersion pinned)
- **Bots**: Telegraf (Telegram), Meta Cloud API (WhatsApp), Slack Web API
- **Auth extras**: `google-auth-library` (Google ID tokens), `@simplewebauthn/server` (restore credentials)
- **Real-time**: Socket.io gateway for the admin dashboard
- **Errors**: `@sentry/node` 8 (no-op without `SENTRY_DSN`)

### Module Structure

```
src/
├── modules/
│   ├── auth/                    # Authentication (JWT)
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── jwt.strategy.ts
│   │   └── guards/
│   │       └── jwt-auth.guard.ts
│   ├── users/                   # User management
│   │   ├── users.controller.ts
│   │   └── users.service.ts
│   ├── accounts/                # Multi-account system
│   │   ├── accounts.controller.ts
│   │   ├── accounts.service.ts
│   │   └── dto/
│   ├── expenses/                # Expense tracking
│   │   ├── expenses.controller.ts
│   │   ├── expenses.service.ts
│   │   └── dto/
│   ├── incomes/                 # Income tracking
│   │   ├── incomes.controller.ts
│   │   ├── incomes.service.ts
│   │   └── dto/
│   ├── budgets/                 # Budget management
│   │   ├── budgets.controller.ts
│   │   ├── budgets.service.ts
│   │   ├── budget-alert.service.ts
│   │   └── dto/
│   ├── categories/              # Category management
│   │   ├── categories.controller.ts
│   │   └── categories.service.ts
│   ├── tags/                     # Tag management
│   │   ├── tags.controller.ts
│   │   ├── tags.service.ts
│   │   └── tags.module.ts
│   ├── projects/                 # Project management
│   │   ├── projects.controller.ts
│   │   ├── projects.service.ts
│   │   └── projects.module.ts
│   ├── ai/                      # AI services
│   │   ├── ai.controller.ts
│   │   ├── ai.module.ts
│   │   ├── embedding.module.ts
│   │   ├── services/
│   │   │   ├── chat.service.ts                 # OpenAI call lifecycle orchestrator
│   │   │   ├── chat-conversation.service.ts    # Presence + conversation CRUD
│   │   │   ├── chat-action-lifecycle.service.ts # Confirm / reject / undo of write actions
│   │   │   ├── user-context-builder.service.ts # Assembles UserContext for the prompt
│   │   │   ├── ai-tools.service.ts             # executeAction dispatcher + read cache
│   │   │   ├── ai-tool-schemas.ts              # data-only function schemas (the chat tool list)
│   │   │   ├── ai-{expense,budget,debt-goal,shopping,undo}-tools.service.ts  # handlers by domain
│   │   │   ├── prompt-builder.service.ts       # System prompt, language detection, action i18n
│   │   │   ├── whisper.service.ts              # Voice transcription
│   │   │   ├── ocr.service.ts                  # Receipt OCR
│   │   │   ├── categorization.service.ts
│   │   │   ├── tag-suggestion.service.ts
│   │   │   ├── project-suggestion.service.ts
│   │   │   ├── receipt-category-split.service.ts
│   │   │   ├── receipt-finalizer.service.ts
│   │   │   ├── categorize-suggestions.service.ts / categorize-income-suggestions.service.ts
│   │   │   ├── geocoding.service.ts            # Nominatim, one DI instance (instance-level throttle)
│   │   │   ├── goal-planner.service.ts
│   │   │   ├── embedding.service.ts
│   │   │   ├── model-resolver.ts
│   │   │   └── response-mode.helper.ts
│   │   └── utils/                              # Currency symbol mapping, etc.
│   ├── analytics/               # Spending analytics
│   │   ├── analytics.controller.ts
│   │   └── analytics.service.ts
│   ├── insights/                # AI insights, stories, anomalies
│   │   ├── insights.controller.ts
│   │   ├── insights.service.ts
│   │   ├── ai-insights.service.ts    # GPT-4 insight generation
│   │   ├── story.service.ts          # AI story narrative generation
│   │   ├── fat-finder.service.ts     # AI expense audit (Pro)
│   │   ├── safe-to-spend.service.ts  # + safe-to-spend.util.ts (pure formula)
│   │   ├── wrapped.service.ts        # + wrapped.util.ts (pure assembly)
│   │   ├── inflation-shield*.ts      # stock-up engine, tracking, notify cron
│   │   └── real-salary/              # Real salary: Eurostat HICP, COICOP classifier, PDF brief
│   ├── subscriptions/           # Subscription tiers & AI usage
│   │   ├── subscriptions.service.ts
│   │   ├── guards/
│   │   │   ├── subscription-tier.guard.ts
│   │   │   └── ai-usage.guard.ts
│   │   └── decorators/
│   │       ├── require-tier.decorator.ts
│   │       └── track-ai-usage.decorator.ts
│   ├── admin/                   # Admin dashboard
│   │   ├── admin.controller.ts
│   │   └── admin.service.ts
│   ├── wallet/                  # Multi-currency wallets
│   │   ├── wallet.controller.ts
│   │   ├── wallet.service.ts
│   │   └── wallet-currency.service.ts  # leaf: ensures a row exists per held currency
│   ├── currency-exchange/       # Currency exchange tracking
│   │   ├── currency-exchange.controller.ts
│   │   ├── currency-exchange.service.ts
│   │   └── exchange-rate.service.ts
│   ├── exchange-rate-alerts/    # "Notify me when EUR/PLN hits 4.35" — personal, user-scoped
│   │   ├── exchange-rate-alerts.controller.ts
│   │   ├── exchange-rate-alerts.service.ts
│   │   └── exchange-rate-alert.cron.ts   # hourly, groups watches by fromCurrency
│   ├── sync/                    # Data synchronization
│   │   ├── sync.controller.ts
│   │   └── sync.service.ts
│   ├── gamification/              # Achievements & streaks
│   │   ├── gamification.module.ts
│   │   ├── gamification.controller.ts
│   │   ├── gamification.service.ts
│   │   ├── streak.service.ts
│   │   ├── achievement-definitions.ts
│   │   └── tracking-gap-reminder.cron.ts  # Daily cron — nudge when no expense logged 3+ days
│   ├── referrals/               # Referral program
│   │   ├── referrals.controller.ts
│   │   ├── referrals.service.ts
│   │   └── referral-qualification.cron.ts
│   ├── notifications/           # Push notifications (Expo)
│   │   ├── notifications.service.ts
│   │   └── shared-activity.service.ts
│   ├── mail/                    # Email infrastructure
│   │   └── mail.service.ts
│   ├── telegram/                # Telegram bot integration
│   │   ├── telegram.service.ts
│   │   ├── telegram-bot.service.ts
│   │   ├── telegram-bot.controller.ts
│   │   ├── telegram-link.service.ts
│   │   ├── types.ts
│   │   ├── handlers/
│   │   │   ├── chat.handler.ts
│   │   │   ├── command.handler.ts
│   │   │   ├── expense.handler.ts
│   │   │   ├── income.handler.ts
│   │   │   ├── voice.handler.ts
│   │   │   └── photo.handler.ts
│   │   └── helpers/
│   │       ├── format-telegram.ts
│   │       ├── parse-amount.ts
│   │       └── resolve-account.ts
│   ├── import-wise/             # Wise CSV statement import
│   │   ├── import-wise.module.ts
│   │   ├── import-wise.controller.ts
│   │   ├── import-wise.service.ts
│   │   └── dto/index.ts
│   ├── import-bank/             # Polish bank CSV/PDF statement import (strategy registry)
│   │   ├── import-bank.controller.ts
│   │   ├── import-bank.service.ts
│   │   ├── parsers/            # per-bank parsers (mbank, pko, revolut, ing, millennium, pekao, erste, alior, universal)
│   │   ├── merchants/         # merchants-pl.ts brand→category hints
│   │   ├── mapping/           # saved column mappings
│   │   └── utils/             # polish-amount, polish-date, encoding, fx-pairing, pdf-text
│   ├── import-batches/         # Import batch history + rollback
│   │   ├── import-batches.controller.ts
│   │   └── import-batches.service.ts
│   ├── backups/                # Full account snapshot export/restore
│   │   ├── backups.controller.ts
│   │   ├── backups.service.ts
│   │   └── dto/index.ts
│   ├── reports/                # Reports, digests, scheduled emails
│   │   ├── reports.controller.ts
│   │   ├── reports.service.ts
│   │   ├── digest.service.ts
│   │   └── generators/        # csv / pdf / excel generators
│   ├── account-transfers/      # Transfers between accounts
│   ├── debts/                  # Debts & loans, repayments, reminder cron
│   ├── encryption/             # Client-side E2EE key management
│   ├── app-versions/           # App version gate (update prompt)
│   ├── health/                 # Public health check (SELECT 1)
│   ├── anomaly/                # Rule-based on-write anomaly detection → AnomalyAlert feed
│   ├── price-history/          # Personal Inflation Index — Laspeyres index over OCR receipt items
│   │   ├── price-history.module.ts
│   │   ├── price-history.controller.ts
│   │   └── price-history.service.ts
│   ├── shopping-list/          # Smart Shopping List — shared offline-first lists + basket compare (ABA-330)
│   │   ├── shopping-list.module.ts
│   │   ├── shopping-list.controller.ts
│   │   ├── shopping-list.service.ts
│   │   ├── restock-predictor.ts     # pure predictRestock
│   │   ├── deal-detector.ts         # pure detectDeals
│   │   └── shopping-reminder.cron.ts
│   ├── receipt-split/          # Receipt splitting + public guest links
│   │   ├── receipt-split.module.ts
│   │   ├── receipt-split.controller.ts   # payer-facing /expenses/:id/receipt-split*
│   │   ├── guest.controller.ts           # public, unauthenticated /s/:token*
│   │   ├── receipt-split.service.ts
│   │   ├── split-calculator.ts           # pure resolveItemSplit / resolveEqualSplit
│   │   └── helpers/                      # guest-page.ts, guest-page-i18n.ts
│   ├── community-prices/       # Crowdsourced k-anonymised price map (reads dark by default)
│   ├── family-feed/            # Shared-account activity feed + reactions
│   ├── investments/            # Investment portfolio (see Investment Portfolio below)
│   ├── merchant-rules/         # Learned merchant → category rules
│   ├── purchase-requests/      # Group purchase approval
│   ├── restore-credentials/    # WebAuthn restore credential (Android session restore)
│   ├── slack/                  # Slack DM bot, multi-workspace OAuth
│   ├── telemetry/              # Web-only product telemetry + admin funnel
│   ├── trip-settle-up/         # Trip wallet balances and settle-up payments
│   ├── user-subscriptions/     # Subscription manager (user's own recurring charges) + renewal cron
│   ├── voice-digest/           # Weekly voice digest: facts, narrator, TTS, channel registry, cron
│   └── whatsapp/               # WhatsApp Business Cloud bot
│       ├── whatsapp-bot.service.ts
│       ├── whatsapp-bot.controller.ts
│       ├── whatsapp-client.service.ts
│       ├── whatsapp-link.service.ts
│       ├── handlers/
│       └── helpers/
├── common/
│   ├── bot-i18n/                # shared-messages.ts — dictionary + createBotT() for all three bots
│   ├── cache/                   # CacheService (@Global ioredis wrapper), RedisThrottlerStorage
│   ├── filters/
│   ├── middleware/
│   │   └── account-context.middleware.ts   # AccountContextGuard / AccountRoleGuard / ViewerBlockGuard
│   ├── types/
│   └── utils/                   # fire-and-forget.ts, paginate.ts, fx.ts, financial-month.ts, budget-projection.ts, …
├── database/
│   └── prisma.service.ts
├── global-prefix-exclusions.ts  # routes served without /api/v1 (webhooks, /s/*, /sl/*)
├── instrument.ts                # Sentry init — imported first in main.ts
└── main.ts
```

The tree is a map, not an inventory: the authoritative module list is `apps/api/src/modules/` itself (mirrored by the API-modules list in `CLAUDE.md`), and the domain hubs in [`docs/wiki/`](../wiki/index.md) describe each module's behaviour and invariants.

### Cross-Cutting Backend Patterns

- **Service signature**: `(accountId, userId, dto)`; every Prisma query filters by `accountId`, taken from the guard-validated `X-Account-Id` — never from a path parameter or a client-supplied identity field.
- **Resolved ids**: a client may address a row by server PK or by its local `clientId`; a service resolves it once and uses the **resolved** PK in every following write (`docs/wiki/features/client-id-resolution.md`).
- **Fire-and-forget side effects** (family feed, anomaly checks, gamification, pushes, community-price contributions): `void call().catch(logFireAndForget(this.logger, 'Class.method'))` from `common/utils/fire-and-forget.ts`, which logs at `warn`. A bare `.catch(() => {})` is not allowed — a silent failure there leaves no trace.
- **Unbounded scans in crons**: `paginateById(fetchPage, batchSize = 500)` from `common/utils/paginate.ts` streams a `findMany` in `id`-ordered batches instead of loading a whole table; every daily notification cron uses it.
- **Redis primitives**: `CacheService` swallows Redis errors except `incrementWindow(key, windowMs)` (rate limits that must fail closed) and `setIfAbsent(key, ttlSec)` (`SET … NX`, returns `false` when Redis is down) — the latter throttles `LastActiveService.touch`, which `JwtStrategy.validate()` calls on every authenticated request to keep `User.lastSyncAt` a real last-activity stamp.
- **Display currency**: every server-side total or narration is in the caller's `user.currencyCode`, converted through `common/utils/fx.ts`; an amount with no rate is excluded and flagged `fxApproximate`, never summed unconverted (`docs/wiki/features/display-currency-conversion.md`).
- **Shared packages are type-only at runtime**: the API has no build step for `packages/*`, so it may `import type` from `@budget/shared-*` but never import a runtime value (an ESLint rule and the pre-deploy script `check-no-shared-utils-runtime-import.sh` enforce it). Logic both sides need is a deliberately duplicated pair — canonical in `apps/api/src/common/utils/`, mirror in `packages/shared-utils` — changed together.
- **Routes outside `/api/v1`**: webhooks and guest pages are listed once in `global-prefix-exclusions.ts`; the guest subtrees are wildcards so a new guest route cannot fall behind.
- **Route order**: a literal segment (`bulk`, `templates`, `settings/...`) must be declared before a sibling `:id` route, or Express captures it as an id.
- **Keeping services small**: large services have been split along their seams (chat, AI tools, expenses, anomaly, admin); a new feature extends the matching focused service rather than growing the orchestrator back.

### Scheduled Jobs

All jobs are `@Cron` methods in the API process (times are server time, UTC in production):

| Schedule | Job | Purpose |
|----------|-----|---------|
| every 30 s | `AdminGateway` | Live stats broadcast to the admin dashboard |
| every minute | `AdminNotificationService` | Send due scheduled notifications |
| hourly (`0 * * * *`) | `exchange-rate-alert.cron.ts` | Check rate watches, grouped by base currency |
| hourly at :05 | `voice-digest.cron.ts` | Send weekly voice digests that are due in each user's timezone |
| 03:00 daily | `referral-qualification.cron.ts`; clean-ups in `exchange-rate-alert.cron.ts`, `FamilyFeedService`, `shopping-reminder.cron.ts`, `inflation-shield-notify.cron.ts`, `report-scheduler.service.ts`, `telemetry-cleanup.cron.ts` | Qualify referrals; prune rate-watch history, old feed events, notification logs, expired reports and telemetry |
| 06:00 on the 1st and 15th | `OfficialInflationService` | Refresh Eurostat HICP rates for Real Salary |
| 08:00 daily | `expense-recurring.cron.ts`, `subscription-renewal.cron.ts` (booking), `report-scheduler.service.ts` (weekly e-mails, each user's chosen weekday) | Clone due recurring expenses, book subscription renewals, weekly report e-mails |
| 09:00 daily | `debt-reminder.cron.ts`, `trip-settle-up-reminder.cron.ts`, `subscription-renewal.cron.ts` (reminders) | Due-date reminders |
| 09:00 on the 1st | `report-scheduler.service.ts` | Monthly digests |
| 10:00 daily | `tracking-gap-reminder.cron.ts`, `shopping-reminder.cron.ts`, `trial-reminder.cron.ts` | Engagement pushes |
| 11:00 daily | `inflation-shield-notify.cron.ts` | Stock-up recommendation pushes |

`grep -rn "@Cron(" apps/api/src` is the authoritative list.

### Database Schema (PostgreSQL)

```prisma
// Enums
enum AccountType { personal, business, shared, investment, trip }
enum AccountRole { owner, editor, viewer }
enum InvitationStatus { pending, accepted, declined, expired }

model User {
  id                   String    @id @default(uuid())
  email                String    @unique
  passwordHash         String?   // null for a Google-only account
  googleId             String?   @unique
  language             String    @default("en")
  inflationCountry     String?   // Real salary country override
  name                 String
  currencyCode         String    @default("USD")
  timezone             String    @default("UTC")
  pushToken            String?
  notifyBudgetAlerts   Boolean   @default(true)
  notifySharedActivity Boolean   @default(true)
  isActive             Boolean   @default(true)
  defaultAccountId     String?
  lastSyncAt           DateTime?
  aiResponseMode       String    @default("balanced")  // simple | balanced | expert
  aiModel              String    @default("balanced")  // fast | balanced | quality
  isVerified           Boolean   @default(false)
  emailVerificationCode String?
  emailVerificationExpiresAt DateTime?
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  expenses          Expense[]
  incomes           Income[]
  budgets           Budget[]
  categories        Category[]
  chatConversations ChatConversation[]
  budgetAlerts      BudgetAlert[]
  syncLogs          SyncLog[]
  ownedAccounts     Account[]
  accountMembers    AccountMember[]
  walletBalances    WalletBalance[]
  currencyExchanges CurrencyExchange[]
}

model Account {
  id           String      @id @default(uuid())
  name         String
  type         AccountType
  currencyCode String      @default("USD")
  ownerId      String
  icon         String?
  isActive     Boolean     @default(true)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt

  owner       User                @relation(fields: [ownerId], references: [id])
  members     AccountMember[]
  invitations AccountInvitation[]
  expenses    Expense[]
  incomes     Income[]
  budgets     Budget[]
  categories  Category[]
  syncLogs    SyncLog[]
  walletBalances    WalletBalance[]
  currencyExchanges CurrencyExchange[]
}

model AccountMember {
  id        String      @id @default(uuid())
  accountId String
  userId    String
  role      AccountRole
  joinedAt  DateTime    @default(now())

  account Account
  user    User

  @@unique([accountId, userId])
}

model AccountInvitation {
  id           String           @id @default(uuid())
  accountId    String
  invitedBy    String
  invitedEmail String?
  inviteCode   String           @unique
  role         AccountRole      @default(editor)
  status       InvitationStatus @default(pending)
  expiresAt    DateTime
  acceptedBy   String?

  account Account
}

model Category {
  id          String   @id @default(uuid())
  userId      String?
  accountId   String?
  name        String
  icon        String?
  color       String?
  type        String   @default("expense")
  isSystem    Boolean  @default(false)
  parentId    String?
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  user     User?
  account  Account?
  parent   Category?  @relation("CategoryHierarchy")
  children Category[] @relation("CategoryHierarchy")
  expenses Expense[]
  incomes  Income[]
  budgets  Budget[]

  @@unique([accountId, name, type])
}

model Income {
  id           String   @id @default(uuid())
  userId       String
  accountId    String
  clientId     String
  categoryId   String?
  amount       Decimal  @db.Decimal(12, 2)
  currencyCode String   @default("USD")
  description  String?
  notes        String?
  date         DateTime @db.Date
  isDeleted    Boolean  @default(false)
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  user     User
  account  Account
  category Category?

  @@unique([accountId, clientId])
  @@index([accountId, date(sort: Desc)])
}

model Expense {
  id             String   @id @default(uuid())
  userId         String
  accountId      String
  clientId       String
  categoryId     String?
  amount         Decimal  @db.Decimal(12, 2)
  discountAmount Decimal? @db.Decimal(12, 2)
  currencyCode   String   @default("USD")
  description    String?
  notes          String?
  date           DateTime @db.Date
  time           String?
  locationLat    Decimal? @db.Decimal(10, 8)
  locationLng    Decimal? @db.Decimal(11, 8)
  receiptUrl     String?
  receiptImage   Bytes?
  isRecurring    Boolean  @default(false)
  recurringId    String?
  source         String   @default("manual")
  isDeleted      Boolean  @default(false)
  syncVersion    Int      @default(0)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  user     User
  account  Account
  category Category?
  items    ExpenseItem[]

  @@unique([accountId, clientId])
  @@index([accountId, date(sort: Desc)])
}

model ExpenseItem {
  id            String   @id @default(uuid())
  expenseId     String
  description   String
  canonicalName String?  // normalised product name set by OCR service or user alias (migration 20260702160001)
  quantity      Decimal  @default(1) @db.Decimal(10, 3)
  unitPrice     Decimal  @default(0) @db.Decimal(12, 2)
  totalPrice    Decimal  @db.Decimal(12, 2)
  sortOrder     Int      @default(0)
  isDeleted     Boolean  @default(false)
  syncVersion   Int      @default(0)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  expense Expense
}

model ProductAlias {
  id            String   @id @default(uuid())
  accountId     String
  rawName       String
  canonicalName String
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  account Account @relation(fields: [accountId], references: [id])

  @@unique([accountId, rawName])
  @@map("product_aliases")
}

model Budget {
  id             String    @id @default(uuid())
  userId         String
  accountId      String
  clientId       String
  name           String
  amount         Decimal   @db.Decimal(12, 2)
  currencyCode   String    @default("USD")
  period         String    @default("monthly")
  startDate      DateTime  @db.Date
  endDate        DateTime? @db.Date
  alertThreshold Int       @default(80)
  isActive       Boolean   @default(true)
  isDeleted      Boolean   @default(false)
  syncVersion    Int       @default(0)
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  user     User
  account  Account
  category Category?
  alerts   BudgetAlert[]

  @@unique([accountId, clientId])
}

model BudgetAlert {
  id                  String   @id @default(uuid())
  budgetId            String
  userId              String
  thresholdPercentage Int
  triggeredAt         DateTime
  currentSpent        Decimal  @db.Decimal(12, 2)
  isRead              Boolean  @default(false)
  notificationSent    Boolean  @default(false)

  budget Budget
  user   User
}

model ChatConversation {
  id        String   @id @default(uuid())
  userId    String
  title     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     User
  messages ChatMessage[]
}

model ChatMessage {
  id             String   @id @default(uuid())
  conversationId String
  role           String   // user, assistant, system
  content        String
  tokensUsed     Int?
  createdAt      DateTime @default(now())

  conversation ChatConversation
}

// Per-viewer pin, not a column on ChatConversation — the conversation list is
// heterogeneous (it can hold another member's shared conversation), so a
// column would either deny the pin to a non-creator or turn one member's pin
// into a shared write nobody else can undo. Composite PK IS the
// one-pin-per-person-per-conversation uniqueness (no separate unique index).
model ChatConversationPin {
  userId         String
  conversationId String
  pinnedAt       DateTime @default(now())  // migration 20260907120000_add_chat_conversation_pins

  user         User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  conversation ChatConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@id([userId, conversationId])
  @@index([userId])
  @@map("chat_conversation_pins")
}

model SyncLog {
  id                 String   @id @default(uuid())
  userId             String
  accountId          String?
  entityType         String
  entityId           String
  operation          String
  clientVersion      Int
  serverVersion      Int
  conflictResolved   Boolean  @default(false)
  resolutionStrategy String?
  createdAt          DateTime @default(now())

  user    User
  account Account?
}

model WalletBalance {
  id            String   @id @default(uuid())
  accountId     String
  userId        String
  clientId      String
  currencyCode  String
  initialAmount Decimal  @db.Decimal(12, 2)
  isDeleted     Boolean  @default(false)
  syncVersion   Int      @default(0)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  account Account
  user    User

  @@unique([accountId, currencyCode])
  @@unique([accountId, clientId])
}

model CurrencyExchange {
  id           String   @id @default(uuid())
  accountId    String
  userId       String
  clientId     String
  fromCurrency String
  toCurrency   String
  fromAmount   Decimal  @db.Decimal(12, 2)
  toAmount     Decimal  @db.Decimal(12, 2)
  exchangeRate Decimal  @db.Decimal(12, 6)
  date         DateTime @db.Date
  notes        String?
  isDeleted    Boolean  @default(false)
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  account Account
  user    User

  @@unique([accountId, clientId])
}

model Tag {
  id          String   @id @default(uuid())
  accountId   String
  name        String
  color       String?
  icon        String?
  usageCount  Int      @default(0)
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  account     Account
  expenseTags ExpenseTag[]
  incomeTags  IncomeTag[]

  @@unique([accountId, name])
}

model ExpenseTag {
  id          String   @id @default(uuid())
  expenseId   String
  tagId       String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  expense Expense
  tag     Tag

  @@unique([expenseId, tagId])
}

model IncomeTag {
  id          String   @id @default(uuid())
  incomeId    String
  tagId       String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  income Income
  tag    Tag

  @@unique([incomeId, tagId])
}

model Project {
  id           String    @id @default(uuid())
  accountId    String
  clientId     String
  name         String
  description  String?
  color        String?
  icon         String?
  startDate    DateTime? @db.Date
  endDate      DateTime? @db.Date
  budget       Decimal?  @db.Decimal(12, 2)
  currencyCode String?
  isArchived   Boolean   @default(false)
  isDeleted    Boolean   @default(false)
  syncVersion  Int       @default(0)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  account         Account
  projectExpenses ProjectExpense[]
  projectIncomes  ProjectIncome[]

  @@unique([accountId, clientId])
}

model ProjectExpense {
  id          String   @id @default(uuid())
  projectId   String
  expenseId   String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project Project
  expense Expense

  @@unique([projectId, expenseId])
}

model ProjectIncome {
  id          String   @id @default(uuid())
  projectId   String
  incomeId    String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project Project
  income  Income

  @@unique([projectId, incomeId])
}

model ExpenseCategorySplit {
  id          String   @id @default(uuid())
  expenseId   String
  categoryId  String
  amount      Decimal  @db.Decimal(12, 2)
  percentage  Decimal  @db.Decimal(5, 2)
  notes       String?
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  expense  Expense
  category Category
}

model Subscription {
  id               String   @id @default(uuid())
  userId           String   @unique
  tier             SubscriptionTier @default(free)
  status           String   @default("active")
  aiRequestsUsed   Int      @default(0)
  aiCostUnitsUsed  Float    @default(0)
  periodStart      DateTime
  periodEnd        DateTime
  trialEndsAt      DateTime?
  // ... relations
}

model GeneratedInsight {
  id               String   @id @default(uuid())
  accountId        String
  insightType      String
  title            String
  description      String
  severity         String
  chartConfig      Json
  actionSuggestion String?
  periodStart      DateTime
  periodEnd        DateTime
  isExpired        Boolean  @default(false)
  expiresAt        DateTime
  createdAt        DateTime @default(now())
}

model SpendingStory {
  id          String   @id @default(uuid())
  accountId   String
  periodLabel String
  periodStart DateTime
  periodEnd   DateTime
  blocks      Json
  summary     String
  expiresAt   DateTime
  createdAt   DateTime @default(now())
  @@unique([accountId, periodStart, periodEnd])
}
```

### Models Not Shown Above

The block above is an excerpt of the core tables. `apps/api/prisma/schema.prisma` is the source of truth; the remaining models, grouped by area (feature detail on the linked wiki pages):

| Area | Models |
|------|--------|
| Accounts, auth, users | `UserPaymentMethod`, `RestoreCredential`, `UserEncryptionProfile`, `AccountEncryptionKey`, `SystemConfig`, `AdminAuditLog` |
| Transactions and structure | `BudgetCategory`, `MerchantCategoryRule`, `ProductCategoryRule`, `AccountTransfer`, `TripExpenseShare`, `SettleUpTransaction`, `GeocodeCache` |
| Import | `ImportBatch`, `CsvImportMapping`, `BankStatementSignature` |
| Receipt splitting | `ReceiptSplitParticipant`, `ReceiptSplitFlag` |
| Shopping | `ShoppingList`, `ShoppingListItem`, `ShoppingListTemplate`, `ShoppingListTemplateItem`, `ShoppingNotificationLog` |
| Prices and inflation | `CommunityPriceObservation`, `CommunityStoreGeo`, `InflationShieldRecommendation`, `OfficialInflationRate`, `SalaryProfile` |
| Insights and alerts | `AnomalyAlert`, `FatFinderReport`, `InsightNotificationLog`, `MonthlyDigestCache`, `GeneratedReport`, `ExchangeRateWatch` |
| Shared accounts | `FamilyFeedEvent`, `FeedReaction`, `PurchaseRequest`, `PurchaseRequestVote` |
| Goals, gamification, referrals | `SavingsGoal`, `GoalContribution`, `UserAchievement`, `UserStreak`, `Referral` |
| Billing and usage | `UsageLog`, `UserSubscription` (the user's own recurring charges), `BackupHistory` |
| Notifications | `NotificationLog`, `ScheduledNotification` |
| Bots | `TelegramLink`, `TelegramLinkCode`, `WhatsAppLink`, `WhatsAppLinkCode`, `SlackLink`, `SlackLinkCode`, `SlackInstallation` |
| Telemetry and releases | `TelemetryEvent`, `AppVersion` |

Plus the investment models described under Investment Portfolio below.

**A `schema.prisma` field change must land with its migration in the same commit.** Nothing in the pipeline catches a missing one: lint, typecheck, tests and the deploy all pass, `prisma migrate deploy` has nothing to apply, and the first query that selects the new column fails in production. `/health` runs `SELECT 1` and never touches an application table, so monitoring stays green — Sentry is the only signal (this took down the transactions list once, ABA-558). Recovery goes through the standard `migrator` service, never a hand-edited database. Columns use `@map("snake_case")`.

## Synchronization

### Strategy

The application uses optimistic version-based synchronization with last-write-wins conflict resolution.

### Sync Flow

```
┌─────────────────┐                    ┌─────────────────┐
│  Mobile Client  │                    │     Server      │
└────────┬────────┘                    └────────┬────────┘
         │                                      │
         │  1. User creates expense offline     │
         │  ┌───────────────────────────┐       │
         │  │ Save to SQLite            │       │
         │  │ Add to sync_queue         │       │
         │  │ syncStatus = "pending"    │       │
         │  └───────────────────────────┘       │
         │                                      │
         │  2. Network available                │
         │  ──────────────────────────────────► │
         │  POST /sync/push                     │
         │  X-Account-Id: <account-uuid>        │
         │  { changes: [...] }                  │
         │                                      │
         │                                      │  3. Process changes
         │                                      │  ┌─────────────────────┐
         │                                      │  │ Validate versions   │
         │                                      │  │ Apply changes       │
         │                                      │  │ Increment versions  │
         │                                      │  └─────────────────────┘
         │                                      │
         │  ◄────────────────────────────────── │
         │  { processed: [...], conflicts: [] } │
         │                                      │
         │  4. Update local state               │
         │  ┌───────────────────────────┐       │
         │  │ Update serverId           │       │
         │  │ syncStatus = "synced"     │       │
         │  │ Remove from queue         │       │
         │  └───────────────────────────┘       │
         │                                      │
         │  5. Pull server changes              │
         │  ──────────────────────────────────► │
         │  GET /sync/pull?since=timestamp      │
         │                                      │
         │  ◄────────────────────────────────── │
         │  { expenses: [...], budgets: [...] } │
         │                                      │
         │  6. Merge server changes             │
         │  ┌───────────────────────────┐       │
         │  │ Upsert by serverId        │       │
         │  │ Handle conflicts          │       │
         │  └───────────────────────────┘       │
         │                                      │
```

### Conflict Resolution

1. **Version Comparison**: Each entity has a `syncVersion` field
2. **Last Write Wins**: By default, the latest change wins
3. **Conflict Detection**: If local and server versions diverge, mark as conflict
4. **Resolution Strategy**: Stored in SyncLog for auditability
5. **Manual Resolution**: User can choose which version to keep (future feature)

### Bulk Expense Operations

`PATCH /expenses/bulk` (`BulkUpdateExpensesDto`) powers mobile multi-select bulk **delete / recategorize / tag** in one round-trip. Because the mobile client may send rows that have not yet synced, both the expense `ids` and the `tagIds` are resolved against **server PKs and local `clientId`s** via `OR: [{ id }, { clientId }]` (`Expense.clientId`, `Tag.clientId`), so synced and unsynced rows are matched alike. `isDeleted: true` soft-deletes; otherwise `categoryId` and/or `tagIds` are applied (tags appended).

## Bank & Statement Import

### Bank Import (strategy registry)

The `import-bank` module imports CSV/PDF bank statements through a **strategy registry** of per-bank parsers. Each parser in `parsers/*.parser.ts` implements `BankParser { id, displayName, format?: 'csv'|'pdf', detect(), parse() }` and is registered in `registry.ts`.

- **Banks**: `mbank`, `pko`, `revolut`, `ing`, `millennium`, `pekao` (CSV) + `erste`, `alior` (PDF) + a `universal` column-mapping fallback (`detect()` always returns `false`)
- **Visible vs hidden** (mobile `BANKS` list): Wise, mBank, PKO, Revolut, Erste (PDF), Alior (PDF), Other are shown; ING / Millennium / Pekao exist in the registry but are hidden until validated against real exports
- **Revolut** (`parsers/revolut.parser.ts`): CSV export `Type, Product, Started Date, Completed Date, Description, Amount, Fee, Currency, State, Balance`. Only `State = COMPLETED` rows are kept; `Amount` is signed (negative = expense) with `Fee` already folded in; `EXCHANGE` rows are paired into FX via `pairFxRows`
- **Flow** (`ImportBankService`): `decodeCsvBuffer` (UTF-8 / Windows-1250 auto-detect via `iconv-lite`) → parser dispatch (mappingId → bankId → saved fingerprint → auto-detect) → normalized rows → `pairFxRows` (same date, opposite sign, different currency) → `buildExternalRef` → dedup. PDF statements are detected by a `%PDF` header, text-extracted via `pdf-parse`, and routed to PDF parsers (CSV header/mapping/fingerprint steps skipped)
- **Two dedup layers** in `buildPreviewResponse`: (1) exact `externalRef` match (re-import of the same file); (2) content match on `(date, signedAmountCents, currency)` against all account Expense/Income regardless of source (greedy 1-to-1, FX excluded). Matched rows are flagged `alreadyImported` and auto-unchecked in the preview
- **Dedup key**: `bank:<bankId>:<isoDate>:<signedAmountCents>:<sha256(normalize(desc)).slice(0,8)>`
- **Saved mappings**: `csv_import_mappings` table (`@@unique([accountId, headerFingerprint])`) persists a column mapping so a recognized layout auto-applies on the next import
- **Request-a-bank**: `POST /import/bank/request-bank` forwards an optional sample file + bank name to the **ops Telegram chat** (`TELEGRAM_CHAT_ID`), never to the user

Endpoints are guarded by `JwtAuthGuard + AccountContextGuard`. Wise CSV import (`import-wise`) follows the same preview/commit + `externalRef` dedup model, emitting in-wallet FX rows as `CurrencyExchange`.

### Import Batch History & Rollback

Every Wise and bank commit creates an `ImportBatch` row (table `import_batches`) inside the same transaction and stamps each created record with `importBatchId`.

- `GET /import/batches` returns the last 20 batches; each carries `canRollback` (`status === 'committed'` and within a 30-day window)
- `DELETE /import/batches/:id` rolls back: sets `isDeleted = true` and **clears `externalRef`** on linked rows (so the same file can be re-imported) and marks the batch `rolled_back`

## AI Integration

### Model Selection

Users can choose their preferred AI model in Settings → **AI Model**. The preference applies globally to all text and vision AI features (Whisper transcription is excluded):

| Preference | Model | Max Tokens | Cost Multiplier |
|------------|-------|-----------|-----------------|
| `fast` | `gpt-6-luna` | 1500 | ×0.75 |
| `balanced` (default) | `gpt-6-luna` | 2000 | ×1.0 |
| `quality` | `gpt-6-sol` | 3000 | ×1.5 |

The cost multiplier scales the AI quota consumed per request. For example, with the Free plan (50 AI requests/month), a "quality" request costs 1.5 units and a "fast" request costs 0.75 units.

**Implementation:** `apps/api/src/modules/ai/services/model-resolver.ts` — exports `resolveAiModel(pref?)` and `getAiCostMultiplier(pref?)`. The `AiUsageGuard` applies the multiplier centrally before recording quota usage.

### Services

| Service | OpenAI Model | Purpose |
|---------|--------------|---------|
| Transcription | `gpt-transcribe` (fixed) | Convert audio to text |
| Expense Parsing | User-selected model | Extract expense data from text |
| Categorization | User-selected model | Suggest expense categories |
| Receipt Scanner | User-selected model | Extract data from receipt images (incl. structured store address) |
| Geocoding | — (OpenStreetMap/Nominatim) | Resolve a scanned receipt's store address to map coordinates (structured query, cached, fail-silent) |
| Chat Assistant | User-selected model | Financial advice and insights |
| AI Insights | User-selected model | Analyze patterns, generate insight cards |
| Story Generation | User-selected model | Create narrative spending dashboards |
| Investment Insights | User-selected model | Portfolio analysis, concentration risks, performance alerts |
| Tag Suggestions | User-selected model | Suggest tags based on expense description (history-first, AI fallback) |
| Project Suggestions | User-selected model | Match expenses to active projects by date range and semantic analysis |
| Receipt Category Auto-Split | User-selected model | Assign each scanned receipt line to a category (labels only, never amounts) — see below |
| Categorize Uncategorized | Cheap model, after merchant rules | Suggest categories for uncategorized expenses/incomes; read-only, own daily ceiling (`AI_CATEGORIZE_MAX_PER_DAY`) — `docs/wiki/features/categorize-uncategorized.md` |
| AI Statement Import | User-selected model | Infer a CSV/XLSX column mapping or extract PDF rows when no bank parser matches — `docs/wiki/features/ai-statement-import.md` |
| Voice Digest | Cheap model + `gpt-audio-1.5` | Narrate deterministic weekly facts (output number-checked, template fallback) and voice them — `docs/wiki/features/voice-digest.md` |
| Real Salary | Cheap model (classification only) | Map categories to COICOP price groups; the figures themselves are deterministic — `docs/wiki/features/real-salary.md` |


### Receipt Category Auto-Split

Splits a scanned receipt's own line items across expense categories — a 240 zł
supermarket trip becomes groceries + household + alcohol instead of one lump.
Computed once at scan time inside the OCR funnel: no endpoint of its own, and no
LLM in any write path. `ReceiptExpense.categorySplits` is **always present** (an
empty array when there is no split), so every scan path and all three bots
receive it without extra wiring.

**Classification chain, cheapest first.** Per-account learned rules answer first
and cost nothing; only the lines they do not cover go to the model.

- Rules live in `product_category_rules` and are keyed on **the receipt's own
  printed line**, normalized to letters and digits only (spacing, punctuation,
  case and diacritics discarded). They are deliberately *not* keyed on the
  model's `canonicalName`: that string is invented per scan and is not stable,
  so the cache never hit and contradictory rules accumulated.
- Rules are taught at **save** time, from the category the expense actually
  saved with — never at scan time, or an abandoned scan would teach the cache.
- A model answer costs one inference against `AI_SPLIT_MAX_INFERENCES_PER_DAY`
  (default 20/account/day, a Redis counter kept outside the monthly AI quota).
  A rule hit costs nothing.

**The model never emits money.** It receives each line's index and label plus
the account's category *names*, and returns `{itemIndex, categoryName}` only —
no amount, percentage or total appears anywhere in the exchange. Responses are
validated against the account's real category names and the real index range;
anything invented is dropped rather than trusted.

**Arithmetic** is the pure `buildCategorySplits` — a deliberately duplicated
pair (`apps/api/src/common/utils/receipt-category-split.ts` canonical, mirrored
in `packages/shared-utils` because the API cannot import that package at
runtime). Group cent-values sum to the receipt total exactly by integer
construction.

**The tolerance gate** compares `Sum(lines) - discount + deposit` against the
total and refuses to split at all when they differ by more than 5%:

- *discount* — a basket discount: the lines keep their full price and only the
  total reflects it. Spread across the groups in proportion to what each
  contributed.
- *deposit* — returnable-packaging charges (Polish `kaucja`), printed in their
  own block, never as line items, yet included in the amount due. It is never
  spread across groups the way the discount is, and never absorbs the
  residual — both those adjustments touch only the item groups, before the
  deposit is appended (see below).

Refusing is the intended answer, not a failure: smearing an unexplained
difference across a user's categories would be worse than leaving the receipt
whole. A split also requires at least two distinct categories. Whatever the
assigned lines do not account for — an unassigned line, rounding — goes to the
largest group.

**The deposit is its own category, not only a gate adjustment.** When the
receipt reports one, it is appended as an exact group of its own — after the
discount has been spread and the residual assigned, so it shares in neither —
and it counts toward the two-category minimum on both the automatic split and
a user's manual line reassignment, so a receipt that would otherwise be one
category (typically groceries) now splits into that category plus deposit.
The category name comes from a small table baked into the API, one word per
locale (`Deposit`/`Kaucja`/`Pfand`/…), resolved from the **account owner's**
language — never the scanning member's — so a shared account converges on one
deposit category regardless of who scanned; an existing category with that
exact name is reused rather than duplicated. It is deliberately never routed
through the model-proposal path, so it never has to clear the 10% materiality
floor a proposed category needs: a deposit is typically 1–2% of a receipt and
would be dropped by that floor every time, which would have made the whole
feature silently never appear. Independent of whether a split is produced at
all, the deposit amount is persisted on the expense itself, so it remains
visible even on a receipt whose line items don't reconcile closely enough to
produce a split.

**Re-reading.** Extraction is not reproducible: the same receipt and the same
prompt yield different line totals and sometimes a different reading of the
printed discount. When the arithmetic above fails, the identical request is
re-issued **once** and the reading that reconciles is kept (a tie or an
unmeasurable second reading keeps the first, so a re-read can only rescue a
scan, never degrade one). The extra call is only ever spent on a scan already
headed for no split.

**Category proposals.** When no existing category fits a group of lines, the
model may propose up to three new ones, named in the account owner's language.
Nothing is created until the user saves — an abandoned scan leaves the taxonomy
as it found it.

**Budgets deliberately ignore these splits** and keep reading the expense's own
single category, exactly as they already do for splits made by hand. Only
category analytics counts them.

Each scan logs exactly one `[CategorySplit]` line naming the outcome
(`few_lines`, `no_categories`, `no_assignments`, `one_category`,
`refused_by_arithmetic`, or `ok groups=N`).

### Data Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    Client    │────►│   Backend    │────►│   OpenAI     │
│              │     │   (Proxy)    │     │    API       │
│              │◄────│              │◄────│              │
└──────────────┘     └──────────────┘     └──────────────┘

1. Client sends request to backend
2. Backend adds API key and context
3. Backend calls OpenAI API
4. Response processed and returned
```

### Context Injection

The chat assistant receives user context for personalized responses:

```typescript
const context = {
  monthlySpending: number,
  budgetLimits: { category: string, limit: number, spent: number }[],
  topCategories: { category: string, amount: number }[],
  recentExpenses: { description: string, amount: number, date: string }[]
};
```

All user-controlled string fields (expense descriptions, project names, tag names, category names, goal names) are sanitized before inclusion using `sanitizeForPrompt()` from `@budget/shared-utils`. This prevents prompt injection attacks where malicious text stored in user data could override AI instructions.

User context is passed to the model as a structurally isolated JSON data block delimited by `--- USER FINANCIAL DATA ---` / `--- END USER FINANCIAL DATA ---` markers, so the model treats it as data rather than instructions.

### Shared AI Chat

Conversations support a per-conversation opt-in group mode for shared accounts. `ChatConversation` carries `accountId` + `isShared`; chat history is account-scoped (`accountId = X-Account-Id AND (isShared OR userId = me)`).

- **Sharing toggle**: `isShared` is **creator-only** to set — any account member may share/unshare a conversation **they created** (via `PATCH /ai/chat/conversations/:id/shared` or `chat()`'s `initialIsShared`). The endpoint checks `conversation.userId === caller`, not the account role, so a member cannot change the sharing flag on someone else's conversation (even an owner's). Shared conversations are visible to all members; private ones stay creator-only
- **Mentions**: a message that `@mentions` a member (`{userId}[]`, validated, self excluded) **silences the AI** and pushes a `chat_mention` notification (gated by `notifySharedActivity`) to each mentioned member who is not currently present; a message with no mention gets a normal AI reply
- **Presence**: tracked in Redis under `chat:presence:{conversationId}:{userId}` (TTL 45s); mobile polls `…/poll?since=` every 4s while a shared conversation is focused and refreshes its own presence key
- **AI history**: each member's message is prefixed with a sanitized `[Name]: ` so the model can attribute turns
- **Deep-link**: tapping a `chat_mention` push switches `accountId` and opens the conversation

### Shared AI Chat Tool Set

The chat's function-calling tools are defined, data only, in `ai/services/ai-tool-schemas.ts`, and handled by domain providers (`ai-expense-tools`, `ai-budget-tools`, `ai-debt-goal-tools`, `ai-shopping-tools`, `ai-undo-tools`) behind the thin `ai-tools.service.ts` dispatcher. The schema file is the list — do not keep a count of it anywhere. Write tools go through the confirm/reject pipeline in `chat-action-lifecycle.service.ts` (viewer-blocked); read tools run immediately behind a 10-minute cache that `invalidateExpenseChatCache` busts per tool. See `docs/wiki/ai-features.md`, `docs/wiki/features/chat-undo-last-action.md`, `docs/wiki/features/chat-spending-questions.md`.

## Notifications

### Push Notifications (Expo Push API)

The application uses Expo Push API for sending push notifications. No Firebase configuration is required.

**Notification types:**
- `budget_alert` — triggered when spending exceeds budget threshold
- `spending_anomaly` — triggered by the anomaly module (category spike, price increase, duplicate charge, recurring suggestion); capped at 3 per account per day
- `shared_expense` — triggered when a member creates an expense in a shared account
- `debt_reminder` — upcoming or overdue debt due-date reminder
- `recurring_expense` — auto-created recurring expense notification
- `subscription_renewal` — subscription renewal reminder or auto-charge notification
- `chat_mention` — user was @mentioned in a shared AI conversation
- `tracking_gap_reminder` — nudge sent when no expense has been logged for 3+ days (fires on day 3, 6, 9…)
- `purchase_request_created` / `_voted` / `_approved` / `_rejected`, `trip_settle_up`, `account_invitation`, `shopping_reminder`, `shopping_deal`, `inflation_shield`, `split_payment_claimed`, `split_item_flagged`, `rate_watch_hit`, `voice_digest_disabled`

The authoritative list is the `NotificationType` union in `packages/shared-types/src/entities/primitives.ts`.

**User preferences** (`GET/PATCH /users/me/notification-preferences`)
- `budgetAlerts` — controls `budget_alert` notifications
- `sharedActivity` — controls `shared_expense` and `chat_mention` notifications
- `debtReminders` — controls `debt_reminder` notifications
- `recurringExpenses` — controls `recurring_expense` notifications
- `subscriptionRenewals` — controls `subscription_renewal` notifications
- `anomalyAlerts` — controls `spending_anomaly` push notifications from the anomaly module (default `true`)
- `trackingGap` — controls `tracking_gap_reminder` notifications (default `true`)
- `purchaseRequests`, `tripSettleUp`, `shoppingReminders`, `shoppingDeals`, `inflationShield` — control the matching feature pushes
- One-off action requests (`account_invitation`, `split_payment_claimed`) deliberately have no preference toggle

**Batch processing:** Notifications are sent in batches of 100 messages.

### Telegram Integration

The Telegram module provides two services:

1. **TelegramService** — ops notifications for system events (new registrations, subscriptions, referrals, request-a-bank), sent through the **separate ops bot** (`OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID`, optional `OPS_PROJECT_NAME` prefix) and skipped entirely when those are unset — never through the user-facing assistant bot
2. **TelegramBotService** — full-featured user-facing bot with AI chat, expense/income commands, voice transcription, and receipt OCR

**Bot Architecture:**
- **Middleware**: Resolves `TelegramLink` → sets `ctx.userState` (userId, accountId, conversationId) before every handler
- **Handlers**: `ChatHandler` (AI chat), `CommandHandler` (`/start`, `/link`, `/help`, `/unlink`, `/account`, `/newchat`, `/usage`, `/digest`), `ExpenseHandler` (`/expense`), `IncomeHandler` (`/income`), `CategoryHandler` (`/category`, `/categories`), `CategorizeHandler` (`/categorize`), `PurchaseRequestHandler` (voting), `VoiceHandler` (Whisper transcription), `PhotoHandler` (OCR receipt scanning, typed line-item and date corrections before saving)
- **Pending state in Redis**: AI-confirmation data (`telegram:pa:*`) and pending receipts (`telegram:receipt:*`, `telegram:awaiting_date:*`) live in `CacheService` with a TTL, so a deploy restart no longer orphans an in-flight confirmation
- **Account linking**: 6-char codes with 10-minute TTL, stored in `TelegramLinkCode` table. One-to-one mapping: Telegram user ↔ App user
- **Account context resolution**: `resolve-account.ts` helper detects account names in user messages and overrides the default accountId for that query (without permanently switching). This allows users to query different accounts by mentioning the account name (e.g., "Show expenses in Family")
- **Webhook/Polling**: Uses webhook mode when `TELEGRAM_WEBHOOK_URL` is set (inbound requests must carry `X-Telegram-Bot-Api-Secret-Token` = `TELEGRAM_WEBHOOK_SECRET`), otherwise falls back to long polling for development

### WhatsApp Integration

The WhatsApp module is a `@Global()` bot on the **Meta Business Cloud API**, running in parallel to Telegram and reusing the same shared services (`ChatService`, `WhisperService`, `OcrService`, `ExpensesService`, `IncomesService`, `CategoriesService`, `SubscriptionsService`). It exposes the same feature set: AI chat, voice transcription, and receipt OCR.

Key differences from Telegram:

- **Webhook-only**: `POST /whatsapp/webhook` (excluded from the `/api/v1` global prefix in `main.ts`). No polling mode
- **Signature verification**: HMAC-SHA256 over `req.rawBody` (key = `WHATSAPP_APP_SECRET`) on every inbound request
- **State in Redis** (not in-memory): `wa:msg:{id}` (idempotency, 24h), `wa:pa:{shortId}` (pending actions, 1800s), `wa:receipt:{shortId}` + `wa:awaiting_date:{phone}`, `wa:cat:{shortId}`
- **Callback IDs use `--` separator** (UUIDs contain single `-`)
- **Interactive UI**: `WhatsAppClientService.sendButtons` (max 3 × 20 char) / `sendList` (max 10 rows); WhatsApp markdown (`*bold*`, `_italic_`) via `markdownToWhatsApp`
- **Account linking**: 6-hex code — mobile shows a QR + `wa.me/{phone}?text=link%20{code}` deep link; `CommandHandler.handleLink` is the only command accepted from an unlinked number
- **Localization**: 9 languages; the shared strings come from `common/bot-i18n/shared-messages.ts` (see Shared Bot i18n below), `helpers/i18n.ts` keeps only the WhatsApp-specific copy

### Email (Mail)

Mail module provides email sending infrastructure for transactional emails.

### Slack Integration

A DM bot with the same feature set as Telegram and WhatsApp, webhook-only (`POST /slack/events`, `POST /slack/interactivity`, both outside `/api/v1`), verified with Slack's `v0=` HMAC over the raw body (`SLACK_SIGNING_SECRET`). Multi-workspace install goes through `GET /slack/install` → `GET /slack/oauth/callback`; each workspace's bot token is stored AES-256-GCM-encrypted (`SLACK_TOKEN_ENC_KEY`) in `SlackInstallation`. Two traps: the inbound guard must let `subtype === 'file_share'` through (every uploaded file carries it — receipts, voice, PDFs), and a placeholder's `chat.update` must pass no `blocks`. The `files:write` scope is needed to upload the voice-digest audio (without it the digest falls back to text). Details: `docs/wiki/slack-bot.md`.

### Shared Bot i18n

`common/bot-i18n/shared-messages.ts` holds the dictionary shared by all three bots (errors, confirmations, menu labels, category-flow copy) in nine languages, plus `createBotT(messages, { markup, defaultParams })`. Canonical markup is HTML (Telegram's `parse_mode`); `markup: 'markdown'` converts it to WhatsApp/Slack syntax at read time, and `defaultParams` fills per-platform placeholders such as `{{platform}}`. Each bot's `helpers/i18n.ts` is `{ ...sharedMessages, ...platformMessages }` and holds only genuinely platform-specific copy. A new string used by two or more bots belongs in the shared file.

### Voice Digest

An opt-in weekly voice note (with the text alongside) summarising the account's last seven days, delivered through whichever bot the user linked. `VoiceDigestCron` runs hourly and asks `isDue` for each enabled user in their own timezone (day + hour from `GET/PATCH /users/me/voice-digest`). The facts are computed deterministically (`voice-digest-facts.service.ts` → pure `assembleDigestFacts`); a cheap model only narrates them and its output is rejected if it introduces a number that is not in the facts; `tts.service.ts` voices it.

Delivery goes through the **channel registry**: `DigestChannelRegistry` maps a `VoiceDigestChannel` (`telegram`, `whatsapp`, `slack`) to a `DigestSender` (`send`, `isLinked`, `accountIdFor`). Each bot module registers its own sender (`modules/<bot>/digest/*.sender.ts`) from `onModuleInit`, so `VoiceDigestModule` never imports the bot modules. A sender throws `DigestBlockedError` when the user blocked the bot (the digest is disabled and a `voice_digest_disabled` push explains why) or `DigestUnavailableError` when the channel cannot deliver right now. WhatsApp can only reach a user outside its 24-hour window through an approved template, so it is offered only when `WHATSAPP_DIGEST_TEMPLATE` is set. Details: `docs/wiki/features/voice-digest.md`.

## Subscription System

The application uses a tiered subscription model to manage access to AI-powered features:

- **Three tiers**: free, pro, business
- **AI usage tracking**: Each AI request is tracked per user with cost units (fractional)
- **Model cost multiplier**: Applied by `AiUsageGuard` before recording usage — fast=0.75×, balanced=1.0×, quality=1.5×
- **Trial periods**: New users receive trial access with reduced limits
  - Trial limits: free = 50, pro = 300, business = unlimited (`TRIAL_REQUEST_LIMITS` in `subscriptions.service.ts`)
  - Active limits: free = 50, pro = 300, business = unlimited
- **Guards**:
  - `SubscriptionTierGuard` checks that the user's subscription tier meets the minimum required tier for the endpoint
  - `AiUsageGuard` checks that the user has not exceeded their AI usage limit for the current billing period; applies model cost multiplier
- **Pro-gated features** (`@RequireTier('pro')`, business passes by rank): AI insight charts, Spending Story, Fat Finder, the Real Salary PDF brief, basket comparison and community prices. Everything else — including safe-to-spend, Wrapped, Inflation Shield, Real Salary itself and report generation — is free. A `403` with `code: 'TIER_REQUIRED'` opens the app-wide paywall. Pricing: `docs/wiki/features/subscription-pricing.md`

## Dashboard Widgets (in-app)

The home screen (`app/(tabs)/index.tsx`) renders financial overview widgets from `src/components/widgets/`:

### Net Profit Widget (`NetProfitWidget`)
- **Data**: Calls `GET /analytics/summary` for each of the last 6 months in parallel via `Promise.all`
- **Stores**: `useAccountStore` (account scope), `useAuthStore` (base currency)
- **Chart**: `InteractiveLineChart` with `lineColor` green (positive) or red (negative)
- **Refresh**: Accepts `refreshKey: number` prop; increments on pull-to-refresh to re-trigger `useEffect`
- **Formula**: `netSavings = totalIncome - totalExpenses` computed server-side in `analytics.service.ts`

### Net Capital Widget (`NetCapitalWidget`)
- **Data**: Reads `walletStore.walletSummary` (already loaded) — no additional API calls
- **Computation**: `totalNetCapital = Σ convertAmount(s.currentBalance, s.currencyCode, baseCurrency, rates)` using `convertAmount()` from `exchangeRateStore`
- **Display**: Total in base currency + per-currency breakdown list
- **Empty state**: Shown when `walletSummary.length === 0` (no initial balances set)

### Calendar Widget (`CalendarWidget`)
- **Hook**: Uses shared `useCalendarData()` hook from `src/hooks/useCalendarData.ts`
- **Data**: Reads `expenseStore`, `incomeStore`, `categoryStore`, `exchangeRateStore` — no API calls, all local
- **Display**: Monthly calendar grid with colored dots (green = income, red = expense), month navigation, income/expense/net profit summary
- **Navigation**: Tapping the widget opens full-screen `app/calendar/index.tsx` with three tabs:
  - **Categories** — income/expense breakdown by category with icons, percentages, amounts
  - **Wallets** — wallet balances from `walletStore.walletSummary` with percentage of total
  - **Transactions** — merged expense/income list, filterable by tapping a specific day
- **Multi-currency**: All amounts converted via `convertAmount()` from `exchangeRateStore`
- **Week start**: Monday (matches `getStartOfWeek()` convention in shared-utils)

## Home Screen Widgets

Android home screen widgets provide quick access to financial data without opening the app:

- **Technology**: `react-native-android-widget` for native Android widget rendering
- **4 widgets**:
  - **Small** (110×40 dp, `BudgetWidgetSmall`): Today's spending total with delta vs yesterday
  - **Medium** (250×110 dp, `BudgetWidgetMedium`): Weekly spending bar chart + today's total
  - **Large** (250×180 dp, `BudgetWidgetLarge`): Budget progress bars + top spending categories
  - **Quick Add** (250×60 dp, `QuickActionWidget`): Three deep-link buttons — 🎤 Voice, 📷 Scan, ✏️ Add
- **Data bridge**: `widgetData.ts` service serializes data from API responses and local SQLite storage into a format suitable for widget rendering
- **Background refresh**: `expo-background-fetch` triggers data updates every 30 minutes for data widgets; Quick Add is static (`updatePeriodMillis: 0`)
- **Deep links**: Quick Add uses `clickAction="OPEN_URI"` with the `budget:///` scheme to open specific app screens directly
- **Widget task handler**: Registered in `index.js` to handle widget update requests from the Android system
- **Developer docs**: See [`docs/en/WIDGETS.md`](./WIDGETS.md) for full architecture and how to add new widgets

## Insights & Anomaly Detection

The Insights module provides:

1. **Spending Anomalies**: Compares current month's category spending against 3-month average. Categories with >30% increase are flagged.
2. **Budget Predictions**: Forecasts budget exhaustion dates based on daily burn rate and projects end-of-period totals.

### Proactive Anomaly Alerts (`anomaly` module)

The `anomaly` module (37th API module) runs **rule-based on-write detection** and persists results to the `anomaly_alerts` feed table. Unlike the passive Insights endpoint, alerts are pushed to users as they happen.

**4 detectors:**

| Detector | Trigger condition |
|----------|-------------------|
| `category_spike` | The expense's category total for the current calendar month (per currency) is ≥30% above the average of the previous ≥2 months. No budget required. |
| `price_increase` | An active tracked `UserSubscription` (matched by normalized name) or a `recurringId` series is charged **>10%** more than before, same currency. |
| `duplicate_charge` | Same **payee** (merchant, or description when no merchant) + amount + currency within **±1 calendar day**; pairs from the same import batch are excluded. |
| `recurring_suggestion` | 3+ same-amount charges from an **untracked** merchant on a regular cadence (monthly 25–35 days / weekly 6–8 days); fires once ever per merchant. |

**Dedup:** each alert has a deterministic `dedupKey` with a `@@unique([accountId, dedupKey])` constraint — the same event cannot produce duplicate rows regardless of retry or race conditions.

**Push cap:** at most 3 `spending_anomaly` push notifications are sent per account per calendar day; further alerts are written to the feed but not pushed. Gate: the `anomalyAlerts` notification preference (`user.notifyAnomalyAlerts`, default `true`).

**Hooks:** `ExpensesService.create` calls `AnomalyService.analyzeExpense(expense)` synchronously after the expense row is committed. Import commit endpoints (`import-wise`, `import-bank`) call `AnomalyService.analyzeExpenseBatch(expenses)` asynchronously (fire-and-forget) so import throughput is unaffected.

**API:** `GET /alerts`, `PATCH /alerts/read-all`, `PATCH /alerts/:id/read`, `DELETE /alerts/:id` — all behind `JwtAuthGuard + AccountContextGuard`; write endpoints guarded by `ViewerBlockGuard`.

## Safe-to-Spend

The `insights` module (ABA-293) computes a single "safe to spend today" number that powers both the home-screen hero figure and the `check_affordability` AI chat function — one formula, two consumers.

### How It Works

1. **Formula**: `safeToSpendToday = max(0, (walletBalance + expectedIncome − obligations − buffer) / daysRemaining)`, where `buffer` is `0` in v1.
2. **Inputs**: current wallet balance (`WalletService.getSummary`), upcoming subscription charges (active `UserSubscription` rows projected forward within the horizon), upcoming recurring expenses (same grouping logic as the recurring-expense cron — latest row per `recurringId`, next due date), on-track goal contributions (linear pace to each goal's deadline), and inferred monthly income (a 25–35-day cadence heuristic over 90 days of income history — the same detector used by the `recurring_suggestion` anomaly).
3. **Horizon**: `min(end of the current calendar month, next expected income date)`, clamped to a minimum of 1 day.
4. **Currency**: every input is converted to the account's display currency via `getRatesSafe`/`convertAmount`, with an `fxApproximate` flag when a rate is stale or missing.
5. **Sharing**: the pure formula helper (`computeSafeToSpend`) is a **deliberately duplicated pair**, the same convention as `financial-month.ts` and `receipt-category-split.ts` — the service imports its own canonical copy at `apps/api/src/modules/insights/safe-to-spend.util.ts`, while a hand-kept mirror in `packages/shared-utils` is what the mobile offline fallback (`useSafeToSpend.ts`) actually imports. It is **not** one shared function: the API has no build step for workspace packages, so a runtime import of `@budget/shared-utils` from `apps/api/src` crash-loops production with `ERR_UNSUPPORTED_DIR_IMPORT` — which is why `scripts/check-no-shared-utils-runtime-import.sh` fails the deploy over it. Change one copy, change the other.

### Caching

Result is cached in Redis under `sts:{accountId}:{baseCurrency}`, TTL 300 s. No database migration — everything is computed from existing tables (wallet, subscriptions, recurring expenses, goals, income history).

### AI Chat Integration

`check_affordability(amount, currencyCode?, description?)` is a **read** AI chat function (no confirmation) that returns a deterministic `AffordabilityVerdict` — `affordable: boolean` plus a `reasonCode` (`within_safe`, `within_available_tight`, `over_available`, `delays_goal`, `wait_until_income`). The model narrates the verdict verbatim rather than computing its own judgment.

### Mobile Integration

- **`useSafeToSpend`** hook + MMKV-cached `insightsStore.loadSafeToSpend()` — paints instantly from cache.
- **Home hero number**: tapping it opens a breakdown bottom sheet showing each input that fed the total.
- **`safeToSpend`** home-screen widget (`WidgetKey`).
- **`check_affordability`** chat result renders as a yes/no chip with the `reasonCode`.

### API Endpoints

`GET /insights/safe-to-spend` — behind `JwtAuthGuard + AccountContextGuard`. No `SubscriptionTierGuard` — available on the free plan.

## Financial Wrapped

The `insights` module (ABA-336) assembles a Spotify-Wrapped-style year-in-review entirely from existing data — no new tables, no LLM cost for the numbers themselves.

### How It Works

1. **Assembly**: the pure, unit-tested `assembleWrapped` (`wrapped.util.ts`, mirrors `safe-to-spend.util.ts`) builds an ordered discriminated-union list of `WrappedCard`s — `intro`, `total_tracked`, `top_merchant` (by visit count, tie-broken by spend), `biggest_month`, `top_category`, `category_mix`, `receipts_scanned` (OCR/notification-sourced expenses), `savings` (net + rate + year-over-year comparison), `personal_inflation` (reuses the Personal Inflation Index's rolling-12-month index, current/previous year only), and `streak` (from the gamification `StreakService`). Only cards backed by real data are included.
2. **Data floor**: `hasEnoughData: false` (with an empty card list) when the account has fewer than 5 tracked rows for the year, or when the account uses full (tier-2) end-to-end encryption.
3. **Currency**: every amount is FX-converted to the user's display currency via `getRatesSafe`/`convertAmount`, with an `fxApproximate` flag when a rate is unavailable (the amount is excluded from the affected sum rather than reported wrong).
4. **`wrapped.service.ts`** is a thin IO wrapper around `assembleWrapped` — it fetches the raw rows and hands them to the pure function, keeping the interesting logic unit-testable without a database.

### Caching

Result is cached in Redis under `wrapped:{accountId}:{baseCurrency}:{year}`, TTL 3600 s. The `year` query param is clamped to `[2000, currentYear]`.

### Mobile Integration

- **`useWrapped`** hook + `api.getWrapped(year)`.
- **`app/wrapped/index.tsx`**: a full-screen, swipeable gradient card deck — built with zero new native modules (a paging `ScrollView` + `expo-linear-gradient`), progress dots, and an amount-hiding toggle.
- **Sharing**: a plain-text share (`Share.share`) composed from `wrapped.share*` i18n strings, plus a **shareable image** — `WrappedShareCard.tsx` renders a hidden `react-native-webview` hosting a self-contained HTML/canvas story card (1080×1920), exports it to PNG via `canvas.toDataURL`, and shares it through `expo-sharing`; falls back to the text share on web or on any failure.
- **Entry point**: a banner in the Analytics tab.

### API Endpoints

`GET /insights/wrapped?year=YYYY` — behind `JwtAuthGuard + AccountContextGuard`. No `SubscriptionTierGuard` — free, for shareability (same precedent as Safe-to-Spend).

## Personal Inflation Index

The `price-history` module (ABA-307) computes a Laspeyres price index over the account's receipt line items, enabling users to track how their personal "shopping basket" prices change over time without any AI cost.

### How It Works

1. **Data capture**: The OCR service (`ocr.service.ts`) sets `ReceiptItem.canonicalName` for each scanned line item via a `buildCanonicalNameFallback(description)` heuristic. User-defined aliases (`product_aliases` table, `@@unique([accountId, rawName])`) can override raw OCR names to a clean canonical form.
2. **Storage**: `ExpenseItem.canonicalName` (migration `20260702160001_add_expense_item_canonical_name`) persists the resolved canonical name alongside the raw `description`.
3. **Index calculation**: `PriceHistoryService.getInflationIndex(accountId, period)` fetches the earliest and latest unit prices per canonical product within the period, computes a Laspeyres index (`Σ(p₁ × q₀) / Σ(p₀ × q₀)`), and caches the result in Redis (`ph:{accountId}:{period}`, TTL 300 s).
4. **Product management**: Users can view per-product price trends, create/update raw→canonical aliases, and merge duplicate product variants (5 endpoints, all free-tier, `ViewerBlockGuard` on write paths).

### Database Tables

- `expense_items.canonical_name TEXT` — nullable column added to the existing `expense_items` table (migration `20260702160001`)
- `product_aliases` — new table: `id`, `accountId`, `rawName`, `canonicalName`, `createdAt`, `updatedAt`; `@@unique([accountId, rawName])` (migration `20260702160002_add_product_aliases`)

### Mobile Integration

- **`priceHistoryStore.ts`**: server-only Zustand store (no SQLite cache — prices require cross-device consistency)
- **`priceHistory.api.ts`**: API client methods for all 5 endpoints
- **`InflationIndexSection`**: component in the Analytics tab showing the current index value and per-product price changes
- **`app/settings/products.tsx`**: product alias management screen; accessible from the reference-data hub

### API Endpoints

`GET /price-history`, `GET /price-history/products`, `PATCH /price-history/products/alias`, `DELETE /price-history/products/alias/:rawName`, `POST /price-history/products/merge` — all behind `JwtAuthGuard + AccountContextGuard`; write endpoints guarded by `ViewerBlockGuard`. No `SubscriptionTierGuard` — available on the free plan.

## Inflation Shield

The `insights` module (ABA-346) builds on the Personal Inflation Index's per-product price series to forecast which tracked products are about to get more expensive and recommends stocking up on them **now**, plus tracks how much money that advice has actually saved. Fully deterministic — no LLM cost.

### How It Works

1. **Forecast engine** (`inflation-shield.util.ts`, pure and unit-tested): `forecastProductTrend` runs a least-squares regression over a `SHIELD_FORECAST_LOOKBACK_WEEKS` (12) window, gated by a minimum time span (`minSpanDays`, 14) and a `hasSignal` flag for products with too little history. `estimateCadenceDays` derives how often a product is typically bought. `isStockpileable` conservatively excludes short-cadence perishables (e.g. milk) below `SHIELD_MIN_CADENCE_DAYS` (14) and stays silent on unknown cadence rather than guessing.
2. **Recommendation**: `recommendStockUp` sizes the stock-up quantity as weekly consumption × `min(horizon, SHIELD_MAX_STOCK_WEEKS)` (8), capped at `SHIELD_MAX_UNITS` (12). `projectedSaving` is deliberately **halved** — a linear-ramp avoided-cost model `(projectedPrice − currentPrice) / 2 × quantity`, not the full end-of-horizon price gap, since the user won't hold every unit until the price fully rises.
3. **Assembly**: `assembleShield` keeps only products that are rising at least `SHIELD_MIN_MONTHLY_RISE_PCT` (5%) per month, are stockpileable, and have ≥3 price points (`SHIELD_MIN_POINTS`). Every amount is FX-converted to the account's display currency (with an `fxApproximate` flag), and the basket-wide forecast percentage weights only products with `hasSignal: true`. All thresholds are env-tunable via `SHIELD_*` variables, with defaults in `SHIELD_DEFAULTS`.
4. **Data sources**: `PriceHistoryService.getProductTrends(accountId)` supplies each product's price series (reusing the Personal Inflation Index's private row-fetching); `SafeToSpendService.compute` supplies each item's `affordableToday` flag (stock-up cost ≤ projected available safe-to-spend).
5. **Scope**: Plan 1 is **personal-only** — the engine accepts an optional community `store`/`currentBestPrice` input, but the community-boost integration (resolving the cheapest store via `CommunityPriceService`) is deferred until the Community Price Map's anti-Sybil hardening is validated and its read kill-switch is turned on.

### Realized Savings Tracking

A separate leaf module, `InflationShieldTrackingService`, is Prisma-only (no service dependencies) and is imported by both `InsightsModule` and `ExpensesModule` to stay cycle-free:

- **`recordRecommendations`**: snapshots the current recommendation set once per `(accountId, canonicalName, periodMonth)` — idempotent via create + catch-`P2002` outside any transaction, so the first snapshot of the month wins.
- **`reconcilePurchase`**: fired from `ExpensesService.create`'s post-create hook (`@Optional()` injection, same fire-and-forget pattern as `familyFeed`/`communityPrices`) whenever a new expense is created. Matches an `active` recommendation by exact `canonicalName`, quantity ≥ half the recommended amount, and a calendar-day date gate (`expense.date >= floor(recommendedAt)`) — never a cross-currency price comparison. A match is marked `acted` and credits a proportional share of `projectedSaving` toward `savedSoFar`.
- **`getShield`** fire-and-forgets `recordRecommendations` before populating the Redis cache, and returns a real FX-summed `savedSoFar` (flagging `fxApproximate` if any acted recommendation needed currency conversion).
- **Cache invalidation**: a new expense busts both `shield:{accountId}:*` and the AI tool's `chat:get_inflation_shield:*` cache keys, so the shield is never served stale right after a stock-up purchase.

### Database Tables

- `inflation_shield_recommendations` — snapshot of recommendations per `(accountId, canonicalName, periodMonth)`, with a `ShieldStatus` enum (`active` | `acted` | `expired`).

### AI Chat Integration

`get_inflation_shield` is a **read** AI chat function (not in `isWriteAction` — it executes immediately through the cached/narrated read path, same as `get_expenses`/`get_budget_status`). It takes no parameters. The prompt instructs the model to report numbers verbatim, frame savings as an **estimate**, and always use the response's `baseCurrency` rather than each item's `currencyOriginal`.

### Mobile Integration

- **`inflationShieldStore`**: MMKV-cached, server-only Zustand store — paints instantly from cache, keeps the last known state on a fetch error, no upgrade gate (the feature is free).
- **`useInflationShield`** hook + `api.getInflationShield()`.
- **`InflationShieldWidget`**: home-screen widget (`WidgetKey: 'inflationShield'`, ordered after `safeToSpend`); hidden when there's no data.
- **`app/inflation-shield/index.tsx`**: full screen — hero "saved so far" estimate, basket-wide forecast, buy-ahead cards with an affordability badge, pull-to-refresh, empty state.
- **Share image**: `InflationShieldShareCard.tsx` mirrors the Financial Wrapped share card's architecture (an off-screen WebView renders an HTML/canvas story image, exported as PNG via `expo-sharing`) with a distinct green gradient; a `Share.share` text fallback covers web and any failure.

### API Endpoints

`GET /insights/inflation-shield` — behind `JwtAuthGuard + AccountContextGuard`. No `SubscriptionTierGuard` — available on the free plan (same precedent as Safe-to-Spend and Financial Wrapped).

## Real Salary

"Is my raise keeping up with what my own money buys": the caller's confirmed salary series (12 months vs the prior 12) against a personal inflation rate built from official Eurostat HICP data for their country plus their own receipt price index, weighted by their spend across COICOP divisions. Deterministic and free; only the one-page PDF brief is Pro. `OfficialInflationService` is the only writer of `official_inflation_rates` (refreshed on the 1st and 15th); `SalaryProfile` stores the confirmed salary series; `Category.coicopDivision` and `User.inflationCountry` are user overrides. Endpoints: `GET /insights/real-salary`, `GET/PUT /insights/real-salary/profile`, `GET /insights/real-salary/categories`, `POST /insights/real-salary/brief` (see [API.md](API.md#real-salary)). Details: `docs/wiki/features/real-salary.md`.

## Receipt Price Check

ABA-373. A receipt-scan-time check that compares each line item against this user's own **median** price for that same product at that same store, and surfaces lines that cost measurably more — while the user is still standing at the register. Fully deterministic (no LLM cost) and required no database migration; it reads the same `expense_items.canonical_name` corpus the Personal Inflation Index already populates.

### How It Works

The entire comparison lives in one pure, unit-tested module: `modules/price-history/receipt-check.util.ts`, exporting `checkReceiptPrices(input)`.

1. **Grouping**: `groupReceiptLines` collapses a receipt's line items by normalized product name into a quantity-weighted average unit price, so one product produces at most one finding even if a receipt lists it on several lines.
2. **Baseline**: for each grouped line, `PriceHistoryService.getProductTrendsFor(accountId, canonicalNames, merchantNormalized, since, currencyCode, excludeExpenseId?)` fetches this account's own prior `ExpenseItem` rows for that exact product **at that exact merchant**, in the same currency, within a `RECEIPT_CHECK_LOOKBACK_WEEKS` (default 12) window. The baseline is the **median** of those prior unit prices — median rather than mean specifically to resist a single outlier purchase skewing the comparison.
3. **Threshold**: a line is only reported when it costs at least `RECEIPT_CHECK_MIN_RISE_PCT` (default 15%) above the baseline **and** the absolute overpaid amount clears `RECEIPT_CHECK_MIN_AMOUNT` (default 1.0, in the receipt's own currency) — a 20% rise on a $0.10 item is not worth surfacing. A rise above `RECEIPT_CHECK_MAX_RISE_PCT` (default 100%) is dropped rather than reported: an enormous jump is far more likely to be a different product (or a misread OCR line) than a genuine price change, and reporting it would erode trust in every other finding.
4. **Confidence**: a product needs at least `RECEIPT_CHECK_MIN_POINTS` (default 2) prior purchases at that store before it says anything at all. `confidence: 'low'` when the baseline rests on exactly the minimum (2 points); `'high'` on 3 or more. The mobile card renders a "based on only two earlier purchases" caveat on `'low'` findings.
5. **Scope discipline**: the comparison is **same product, same store, same currency, always** — `getProductTrendsFor` filters both merchant and currency in JS before a price ever reaches the median calculation, and a product with history in a different currency than the current receipt is simply skipped, never converted. Different pack sizes are already different products, because the OCR-assigned `canonicalName` keeps the size in the string (e.g. `"Mleko Łaciate 3,2% 1L"` vs the 0.5 L variant) — no separate pack-size gate is needed.
6. **Output cap**: at most `RECEIPT_CHECK_MAX_FINDINGS` (default 5) findings are returned per receipt, sorted by `overpaidAmount` descending.
7. **Wording discipline**: `ReceiptCheckFinding` (`packages/shared-types/src/dto/receipt-check.ts`) and every consumer of it are deliberately framed as "this costs more than usual — worth checking the receipt", never as a claim that the user was overcharged or that a discount was withheld — a receipt cannot prove either of those, and a silently-unapplied promotion is the most common real cause. The response's running total is named `overpaidAmount`/"found", never "saved".
8. **Community baseline (reserved, unused)**: the engine accepts an optional `community: CommunityBaseline[]` input as a fallback when personal history is too thin, but no caller supplies it yet — every finding today has `source: 'personal'`. This mirrors the same deferred-until-validated posture as the Inflation Shield's community-boost and the Community Price Map's anti-Sybil hardening.

### Two Call Sites

The same deterministic engine is called from exactly two places, for two different reasons:

1. **Scan time** — `OcrService.finalizeReceipt()` (the single funnel every one of the four scan paths — mobile camera/gallery/PDF and all three chat bots — passes through before returning a `ReceiptExpense`) calls a private `runPriceCheck(accountId, receipt)` and sets `receipt.priceFindings`. This runs **before the expense exists**, so there is no expense id yet to build a dedup key from or to attach the finding to — the result is returned inline in the scan response and rendered immediately, without ever touching the database.
2. **Post-create** — `AnomalyService.detectPriceOvercharge(accountId, userId, expense)`, called from `checkExpense()` alongside the other anomaly detectors once the expense (and its `ExpenseItem` rows) are committed. This pass persists one `price_overcharge` feed row per receipt (see **Feed & Summary** below) so the finding survives after the scan screen is closed and powers the Analytics-tab yearly total.

Both call sites run the identical `checkReceiptPrices()` function, so they can never disagree about what counts as a finding — the only difference is what each does with the result (render vs. persist). **The post-create pass must exclude the receipt under examination from its own baseline**: by the time `detectPriceOvercharge` runs, `ExpensesService.create` has already committed the new expense's `ExpenseItem` rows, so without `excludeExpenseId: expense.id` on the `getProductTrendsFor` call, the receipt being checked would count as one of its own prior purchases — inflating (or in a single-prior-purchase case, fabricating) its own baseline and silently disagreeing with the scan-time result for the same receipt.

### Feed & Summary

- **Alert type**: `price_overcharge` is written via the same `AnomalyService.createAlert()` path as every other anomaly type, but with `skipPush: true` — it is feed-only and never sent as a push notification, because a push arriving after the user has left the store has nothing actionable in it. `params` holds `{ merchant, currencyCode, totalAmount, findings }`.
- **Release gate**: `AnomalyService.receiptCheckAlertsEnabled()` reads `RECEIPT_CHECK_ALERTS_ENABLED` (default off). This gate covers **only the write** — when off, `detectPriceOvercharge` computes the findings, logs them, and returns without creating an alert row; the scan-time inline card and the bot summary line are unaffected, since neither goes through this gate. The gate exists because the alerts-feed UI for `price_overcharge` ships in a mobile release that must roll out first — turning the write on before that release reaches users would show already-installed apps a card titled with the raw `price_overcharge` type string and an empty body.
- **Summary endpoint**: `GET /alerts/price-check-summary` (`AnomalyController`, declared before the `:id` routes — same ordering rule as `bulk`/`read-all` elsewhere in this codebase) sums `overpaidAmount` across all non-dismissed `price_overcharge` alerts created since the start of the current UTC calendar year, grouped **per currency** (never blended — this feature converts nothing). Powers the Analytics tab's "Found X above your usual prices this year" line, which itself picks a single currency to display (`pickFoundTotal`: the user's own display currency if anything was found in it, else the largest total) rather than ever summing across currencies.

### Configuration

All thresholds are env-tunable via `resolveReceiptCheckConfig(env)`, with defaults in `RECEIPT_CHECK_DEFAULTS`:

| Env var | Default | Meaning |
|---|---|---|
| `RECEIPT_CHECK_LOOKBACK_WEEKS` | 12 | How far back prior purchases are pulled for the baseline |
| `RECEIPT_CHECK_MIN_POINTS` | 2 | Minimum prior purchases at that store before any finding is reported |
| `RECEIPT_CHECK_MIN_RISE_PCT` | 15 | Minimum % above the median baseline to qualify as a finding |
| `RECEIPT_CHECK_MAX_RISE_PCT` | 100 | Rises above this are dropped as "probably a different product", not reported |
| `RECEIPT_CHECK_MIN_AMOUNT` | 1.0 | Minimum absolute overpaid amount (receipt's own currency) to bother reporting |
| `RECEIPT_CHECK_MAX_FINDINGS` | 5 | Cap on findings returned per receipt |
| `RECEIPT_CHECK_ALERTS_ENABLED` | off | Release gate — see **Feed & Summary** above; a negative or malformed override is clamped to 0, never inverted |

### Mobile & Bot Integration

- **Scan-confirmation screen**: `PriceFindingsCard.tsx` renders a collapsed card ("N items cost more than usual · about X more") that expands to per-product rows (usual price, paid price, difference, and a low-confidence caveat where relevant). It is purely informational — it never blocks saving the receipt and never edits any amount.
- **Chat bots** (Telegram, WhatsApp, Slack): each bot's `photo.handler.ts` calls a shared `buildPriceCheckLine(receipt, lang)` helper that appends one extra line to the receipt confirmation message when `receipt.priceFindings` is non-empty, worded identically to the mobile card's honest framing, localized via each bot's own `helpers/i18n.ts` (`priceCheckSummary` key, 9 languages).
- **Alerts bell**: `app/alerts/index.tsx` renders `price_overcharge` alerts with title/body from `alerts.priceCheckTitle`/`alerts.priceCheckBody` — gated end-to-end by `RECEIPT_CHECK_ALERTS_ENABLED`, since no such alert rows exist while the gate is off.
- **Analytics tab**: `InflationIndexSection.tsx` calls `GET /alerts/price-check-summary` and renders the yearly "found" total via `pickFoundTotal`, only when at least one currency has a positive total.

### API Endpoints

`GET /alerts/price-check-summary` — behind `JwtAuthGuard + AccountContextGuard`, no `ViewerBlockGuard` (reading the summary mutates nothing). See [API.md](./API.md#price-check-summary).

## Smart Shopping List

The `shopping-list` module (ABA-330) provides shared, offline-first shopping lists plus a Pro-gated basket price comparison, all built on the receipt price-history corpus.

### Offline-First Sync

Unlike most entities, shopping lists do **not** use the generic `/sync/push|pull` machinery. The mobile app keeps its own SQLite mirror (`shopping_lists` / `shopping_list_items`, each row carrying a `sync_status`) and reconciles through the REST CRUD endpoints directly:

1. Load local rows → paint the screen instantly.
2. Push pending rows via `POST/PATCH/DELETE /shopping-list…` (create then update, so an offline rename/archive isn't reverted).
3. Pull the full server state via `GET /shopping-list`, merge-upsert, and tombstone-by-absence.

A local row's `id` is permanently its `clientId` (it never adopts the server PK), and a row is marked synced only on the server ack. The server CRUD resolves every list/item by `OR: [{ id }, { clientId }]`, and direct-POST creates are idempotent on `clientId`, so a retried or duplicated create returns the existing row instead of duplicating it. `getLists` also returns archived lists, so a cross-device archive is never mistaken for a delete.

### Pure Calculators

Three pure, unit-tested functions drive the intelligence (no AI cost):

- **`computeBasket`** (`price-history/basket-calculator.ts`) — prices a basket per store from each store's latest unit price, coverage-gates the "cheapest" badge (full coverage, else the best store ≥80% covered), flags stale prices, and (with an optional origin) adds per-store `distanceKm` / `nearby` via haversine. Backs the Pro-gated `POST /price-history/basket`.
- **`predictRestock`** (`shopping-list/restock-predictor.ts`) — median gap between purchases of a canonical product (≥3 points) → free `GET /shopping-list/suggestions`.
- **`detectDeals`** (`shopping-list/deal-detector.ts`) — a store's recent unit price ≥15% below the product's 90-day average within a 14-day window → free `GET /shopping-list/deals`.

A daily cron (`shopping-reminder.cron.ts`, `0 10 * * *`) pushes the top due restock (`shopping_reminder`) and the top price drop (`shopping_deal`) per account, each gated by its own preference (`notifyShoppingReminders` / `notifyShoppingDeals`).

### Database Tables

- `shopping_lists` / `shopping_list_items` — `@@unique([accountId, clientId])`, soft-delete + `sync_version`, cascade FKs (migration `20260707173751_add_shopping_lists`)

### API Endpoints

`GET/POST /shopping-list`, `PATCH/DELETE /shopping-list/:id`, `POST /shopping-list/:id/items`, `PATCH/DELETE /shopping-list/items/:itemId`, `POST /shopping-list/:id/clear-checked`, `GET /shopping-list/suggestions`, `GET /shopping-list/deals` — all behind `JwtAuthGuard + AccountContextGuard`. Item writes are collaborative (**not** `ViewerBlockGuard`-gated); only `DELETE /shopping-list/:id` requires an editor or owner role. The basket comparison `POST /price-history/basket` additionally carries `SubscriptionTierGuard` + `@RequireTier('pro')`.

## Receipt Splitting

The `receipt-split` module lets the payer of a shared bill split it among people who don't have the app, via a public, tokenized guest link — no account, no JWT, no `X-Account-Id`.

### How It Works

1. The payer assigns each scanned receipt's line items to a named participant, or splits the whole bill evenly when there are no line items, via `POST /expenses/:id/receipt-split`. The splitting math (`split-calculator.ts`'s pure `resolveItemSplit`/`resolveEqualSplit`) works in integer cents and always leaves the rounding remainder with the payer.
2. That write creates one `receipt_split_participants` row **and** one `isDebt: true, isSplitReceivable: true` Expense per participant — the receivable — alongside the original receipt Expense (the outflow), all in a single transaction.
3. Each participant gets their own 128-bit random token and a public URL: `GUEST_LINK_BASE + /s/<token>?lang=<payer's user.language>`. `GUEST_LINK_BASE` is `APP_PUBLIC_URL` if set, else `https://api.ai-budget.pl` (which already serves the route) — the pretty apex form needs a `location /s/` nginx block that does not ship with the code (see `docs/ops/receipt-split-rollout.md`).
4. A guest opens `GET /s/:token` and sees only their own name, amount, assigned items, the payer's name, and a payment link/instructions — never another participant's data, the receipt image, or any account identifier. An unknown, expired, and cancelled token all produce byte-identical responses.
5. The guest's `POST /s/:token/paid` flips their status to `claimed` and pushes `split_payment_claimed` to the payer. The payer reviews the per-participant status list (`sent → opened → claimed → settled`) and calls `PATCH /expenses/:id/receipt-split/:participantId/confirm`, which runs the debt through the exact same `DebtsService.recordRepayment` path a manual repayment takes, under an atomic `settledAt IS NULL` claim.

### Accounting Correctness

Splitting a 200 bill among three guests creates the 200 receipt Expense **plus** three 50 `isSplitReceivable` Expenses. Counting both would report 350 of spend for one dinner. `common/utils/expense-filters.ts` exports `EXCLUDE_SPLIT_RECEIVABLE = { isSplitReceivable: false }`, the single shared predicate spread into every user-facing total in `analytics.service.ts`, `budget-alert.service.ts`, `safe-to-spend.service.ts`, and `wallet.service.ts`. The filter is deliberately on `isSplitReceivable`, never `isDebt` — for a standalone cash loan the debt row IS the outflow, so filtering on `isDebt` would silently rewrite the numbers of every user who already tracks debts. Mobile mirrors this with `filterConsumption()` (`apps/mobile/src/utils/consumption.ts`), consumed by seven client-side surfaces (`NetProfitWidget`, `useFilteredTransactions`, `useSafeToSpend`, `useScenarioProjection`, `useCalendarData`, `widgetData`, `budgetStore`).

### Database Tables

- `receipt_split_participants` — `id`, `accountId`, `expenseId` (FK `onDelete: Cascade`, which only fires on a genuine hard delete — the app soft-deletes expenses, so `ExpensesService.remove` explicitly expires a deleted expense's split), `seq`, `name`, `token` (`@unique`), `amount`, `currencyCode`, `itemIds` (`Json?`), `debtExpenseId`, `openedAt`/`claimedAt`/`settledAt`/`cancelledAt`/`expiresAt` (migrations `20260726120000_add_receipt_split`, `20260726130000_add_receipt_split_cancelled_at`).
- Partial unique index `receipt_split_live_slot` on `(expense_id, seq) WHERE cancelled_at IS NULL` (migration `20260727120000_add_receipt_split_participant_seq`) — enforces at most one **live** split per expense: a concurrent double-create collides on it (caught outside the `$transaction`), and a re-split after cancellation is free to reuse `seq 0` because the cancelled rows have dropped out of the index.
- `expenses.is_split_receivable` (`Boolean @default(false)`) — marks a participant's receivable Expense so it can be excluded from totals (see Accounting Correctness above).
- `users.payment_method` / `users.payment_handle` (`SettleMethod?` / `String?`) — added in the same first migration; the guest page's payment link resolves the payer's user-level payment info first, falling back to their `AccountMember`-level trip-wallet payment info when either is unset at the user level.

### API Endpoints

`POST/GET/PATCH/DELETE /expenses/:id/receipt-split*` — all behind `JwtAuthGuard + AccountContextGuard` (class) plus `ViewerBlockGuard` + `TripArchivedGuard` (route), including the `GET`. `GET /s/:token` and `POST /s/:token/paid` are the only unauthenticated surface in the app — both excluded from the `/api/v1` prefix in `main.ts`, throttled 20/60s and 10/60s per IP respectively. See [API.md](./API.md#receipt-splitting).

## Expense Geo-Location & Map

Expenses can carry a location (`{ lat, lng, name? }`), and any filtered set of expenses can be shown on a map. Added in ABA-310 (feature) with ABA-311 (structured geocoding).

### How It Works

1. **Coordinate sources** (priority: manual pin > receipt address > device GPS):
   - **Receipt address** — during `POST /ai/scan-receipt`, `OcrService` extracts the store's structured address (`merchantStreet`/`merchantCity`/`merchantPostalCode`/`merchantCountry`, deliberately ignoring the seller company's registered office) and `GeocodingService` resolves it. Needs no device permission.
   - **Device GPS** — opt-in only (default off; toggle in Settings → Data & Reports). Attached at creation time to expenses added manually, by voice, or by bank-notification capture. Requires the location permission.
   - **Manual pin** — the user places/adjusts the pin on the expense location screen; sending `location: null` clears it.
2. **Geocoding** (`modules/ai/services/geocoding.service.ts`): uses OpenStreetMap/Nominatim's **structured** endpoint (separate `street`/`city`/`postalcode`/`country` params — far more robust than free text on Polish receipts that print the store address AND the company's registered seat), strips the street-type prefix (`ul.`, `al.`, Cyrillic `вул.`/`ул.`…) that the structured `street` param rejects, and falls back to a town/postcode centroid when the exact building is not found. Results, including "not found" negatives, are cached in `geocode_cache`; identifying User-Agent, ≥1.1 s request spacing, 5 s timeout, and fail-silent (a lookup failure never blocks receipt scanning).
3. **Map rendering** — client-side only, no server-side geo queries. `ExpenseMapView` renders OpenStreetMap tiles + clustered pins inside a WebView (native) / iframe (web) using an inlined Leaflet bundle — no native map module and no API key. Pins are built from the locally-held expense list.

### Database Tables

- `expenses.location_lat` / `location_lng` (`Decimal`) + `location_name` (`TEXT`) — location columns on the existing `expenses` table (`lat`/`lng` existed dormant since an early schema; `location_name` added in migration `20260703161013_add_expense_location_name_and_geocode_cache`). `location_lat`/`location_lng` are in the E2EE **tier-2** field set, `location_name` in **tier-1**.
- `geocode_cache` — global (not account-scoped) address→coordinate cache: `id`, `queryNormalized` (`@unique`), `lat`/`lng` (`Decimal?`, NULL = negative "no match" entry), `displayName`, `createdAt` (same migration).

### Mobile Integration

- **`locationCapture.ts`** + **`locationSettingsStore.ts`** (MMKV, default off): opt-in GPS capture (`expo-location`), 4 s timeout, never blocks a save.
- **`ExpenseMapView`** (`src/components/map/`): WebView/iframe Leaflet map. The HTML is a committed, self-contained asset generated by `scripts/build-map-html.js` (`npm run generate:map-html`) with Leaflet, markercluster and the marker icons inlined as base64 data URIs — never edit `mapHtml.generated.ts` by hand.
- **Surfaces**: List/Map toggle on the Expenses tab (inherits the period/category/merchant filters), a mini-map + pin editor on the expense detail screen, and a "Trip map" entry on trip accounts.

### API Endpoints

No new REST endpoints — the map is rendered entirely on the client from expense data. Location flows through the existing expense create/update/list endpoints (`location` request field; `locationLat`/`locationLng`/`locationName` response fields) and the `POST /ai/scan-receipt` `location` response field.

## Merchant Tracking

`Expense.merchant` is a free-text column (Prisma `merchant String?` + `@@index([accountId, merchant])`; mobile SQLite `merchant TEXT`). Income has no merchant field.

- **Auto-fill**: populated from receipt OCR (mobile + Telegram/WhatsApp photo handlers) and bank/Wise import commit; manually editable via the shared `MerchantInput` component (free text + autocomplete from `getDistinctMerchants()`)
- **Encryption**: encrypted client-side **like `description`** — it lives in `ENCRYPTION_FIELDS.expense.tier1`, so push paths run it through `maybeEncrypt` and the pull merge reads `decrypted.merchant`
- **Management**: a Settings → **Merchants** screen lists distinct merchants with counts and supports rename / merge / delete (`renameMerchant(from, to|null)` → in-memory update + one account-scoped `bulkRenameMerchant` SQL `UPDATE` → re-sync, which re-encrypts for E2EE)
- **Capture reconciliation**: OCR and voice pre-fill the merchant via `resolveExistingMerchant()` (exact case-insensitive match snaps to the canonical value)
- **Filtering is client-side only** (no `?merchant=` API param): `ExpenseFilters.merchants: string[]` multi-select; the Expenses-tab search box also matches merchant substring

## Gamification

The gamification system encourages consistent financial tracking through achievements, streaks, and XP progression.

### Components

- **Achievement Definitions**: 14 static achievements defined in code (not DB), categorized as milestone, budget, streak, and savings
- **XP System**: 100 XP per level, achievement XP ranges from 10 (common) to 500 (legendary)
- **Daily Streak**: Tracks consecutive days of expense/income activity using user's timezone
- **Rarity Tiers**: common, rare, epic, legendary — with distinct visual styling

### Architecture

- **Server-side computation**: Achievements are evaluated on the API using Prisma queries, then synced to mobile SQLite cache
- **Fire-and-forget triggers**: `GamificationService.checkAchievements()` is called after expense/income/budget creation, wrapped in try/catch to never block core operations
- **Module integration**: `GamificationModule` is imported by `ExpensesModule`, `IncomesModule`, and `BudgetsModule`

### Mobile Components

| Component | Purpose |
|-----------|---------|
| `AchievementBadge` | Single badge display with rarity colors and progress bar |
| `StreakWidget` | Streak count with fire emoji and longest streak |
| `LevelProgress` | XP progress bar with level indicator |
| `NewBadgeModal` | Celebration overlay when achievement is unlocked |

### Database Tables

- `UserAchievement` — tracks per-user achievement progress and completion (unique on `[userId, accountId, achievementId]`)
- `UserStreak` — tracks daily tracking streak per user/account (unique on `[userId, accountId, streakType]`)

## Investment Portfolio

Investment portfolio tracking enables users to monitor stocks, ETFs, crypto, bonds, and commodities with real-time market data.

### Technology

- **Price Data**: Twelve Data API for real-time and historical prices
- **Account Type**: Requires `investment` type account
- **Asset Support**: Stocks, ETFs, crypto, bonds, commodities

### Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Mobile Client  │────►│  NestJS Backend │────►│  Twelve Data    │
│  (Analytics)    │     │  (investments/) │     │  API            │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                               │
                               ▼
                        ┌─────────────────┐
                        │   PostgreSQL    │
                        │  (Price Cache)  │
                        └─────────────────┘
```

### Module Structure

```
src/modules/investments/
├── investments.module.ts
├── investments.controller.ts
├── investments.service.ts
├── investment-insights.service.ts  # GPT-4 portfolio insights generation
├── twelve-data.service.ts          # External API integration
└── dto/
    └── index.ts                    # CreateHolding, CreateTransaction, Analytics DTOs
```

### Data Model

```prisma
model Asset {
  id             String    @id @default(uuid())
  symbol         String    @unique
  name           String
  type           AssetType // stock, crypto, etf, bond, commodity
  exchange       String?
  currentPrice   Decimal?  @db.Decimal(18, 8)
  priceCurrency  String    @default("USD")
  logoUrl        String?
  lastPriceUpdate DateTime?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  holdings      PortfolioHolding[]
  priceHistory  AssetPriceHistory[]
}

model PortfolioHolding {
  id              String    @id @default(uuid())
  localId         String
  accountId       String
  userId          String
  assetId         String
  quantity        Decimal   @db.Decimal(18, 8)
  averageCostBasis Decimal  @db.Decimal(18, 8)
  totalInvested   Decimal   @db.Decimal(18, 2)
  notes           String?
  isDeleted       Boolean   @default(false)
  syncStatus      String    @default("pending")
  syncVersion     Int       @default(0)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  account      Account
  user         User
  asset        Asset
  transactions InvestmentTransaction[]

  @@unique([accountId, localId])
}

model InvestmentTransaction {
  id           String   @id @default(uuid())
  localId      String
  holdingId    String
  accountId    String
  userId       String
  type         String   // buy, sell
  quantity     Decimal  @db.Decimal(18, 8)
  pricePerUnit Decimal  @db.Decimal(18, 8)
  totalAmount  Decimal  @db.Decimal(18, 2)
  fee          Decimal  @default(0) @db.Decimal(18, 2)
  date         DateTime @db.Date
  notes        String?
  isDeleted    Boolean  @default(false)
  syncStatus   String   @default("pending")
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  holding PortfolioHolding
  account Account
  user    User

  @@unique([accountId, localId])
}

model AssetPriceHistory {
  id         String   @id @default(uuid())
  assetId    String
  date       DateTime @db.Date
  openPrice  Decimal  @db.Decimal(18, 8)
  closePrice Decimal  @db.Decimal(18, 8)
  highPrice  Decimal  @db.Decimal(18, 8)
  lowPrice   Decimal  @db.Decimal(18, 8)
  volume     BigInt?
  createdAt  DateTime @default(now())

  asset Asset

  @@unique([assetId, date])
}
```

### Analytics Calculations

| Metric | Formula |
|--------|---------|
| Portfolio Return % | `((End Value - Start Value) / Start Value) × 100` |
| P&L | `Current Value - Total Invested` |
| P&L % | `(P&L / Total Invested) × 100` |
| Allocation % | `(Holding Value / Total Portfolio Value) × 100` |
| Benchmark Return | API returns normalized values (first = 0, subsequent = cumulative %) |

### Price Update Strategy

1. **Automatic**: Prices refresh every 15 minutes for active portfolios
2. **Manual**: Users can trigger immediate refresh via `POST /investments/refresh-prices`
3. **Caching**: Historical prices stored in `AssetPriceHistory` table to minimize API calls
4. **Fallback**: Last known price used when current price unavailable

### Mobile Screens

```
app/investment/
├── index.tsx           # Portfolio overview (holdings list, summary)
├── analytics.tsx       # Performance charts, benchmark comparison
├── holding/
│   ├── [id].tsx        # Holding details with transactions
│   └── new.tsx         # Add new holding (asset search)
└── transaction/
    └── new.tsx         # Add buy/sell transaction
```

### Mobile Store

```typescript
// useInvestmentStore
{
  holdings: PortfolioHolding[],
  summary: PortfolioSummary | null,
  analytics: PortfolioPerformance | null,
  aiInsights: AIInsightChart[],
  insightsLoading: boolean,

  loadHoldings: () => Promise<void>,
  loadSummary: () => Promise<void>,
  loadAnalytics: (period, benchmark?) => Promise<void>,
  createHolding: (dto) => Promise<void>,
  createTransaction: (dto) => Promise<void>,
  refreshPrices: () => Promise<void>,
  loadInvestmentInsights: (language?) => Promise<void>,
  dismissInsight: (id: string) => void,
}
```

### AI Portfolio Insights

The investment module includes GPT-4-powered portfolio insights that analyze holdings and provide actionable recommendations.

**Insight Types:**

| Type | Description | Severity Triggers |
|------|-------------|-------------------|
| `concentration_risk` | Single asset dominates portfolio | Critical: >40%, Warning: >25% |
| `sector_imbalance` | Portfolio heavily weighted to one asset type | Critical: >70%, Warning: >50% |
| `underperformer` | Asset significantly lagging benchmark | Critical: <-30%, Warning: <-15% |
| `overperformer` | Asset significantly beating benchmark | Info: >+20% (rebalance opportunity) |
| `benchmark_deviation` | Portfolio straying from benchmark | Critical: >25%, Warning: >15% |
| `diversification_gap` | Missing asset types | Critical: <2 types, Warning: <3 types |
| `cost_basis_alert` | Tax-relevant unrealized gains/losses | Critical: >50% or <-30% |
| `fee_impact` | Transaction fees eating returns | Critical: >5%, Warning: >2% |

**Architecture:**
- **Caching**: Insights are cached for 24 hours per account
- **Subscription**: Requires Pro+ tier (2.5 AI credits per request)
- **Localization**: Supports all 9 app languages
- **Charts**: Each insight includes appropriate visualization (donut, bar, line)

## Contact the Developer (Support Chat)

A one-thread-per-user support chat from the app to the developer (ABA-856, ABA-857, ABA-858). The user writes in any language; the developer reads and answers in his own language (`SUPPORT_DEVELOPER_LANGUAGE`, default `ru`) — in the admin dashboard or by replying to a card in a **separate** Telegram support bot. Each side sees the other's text translated, with the original one tap away. Design and invariants: `docs/wiki/features/contact-developer.md`; bot runbook: `docs/ops/support-bot.md`.

### Message Flow

```
App (Settings → Write to the developer, or the Help screen card)
  │ POST /support/messages { body, context }
  ▼
SupportService ── stores SupportMessage (author=user, bodyLang, translatedBody)
  │                └─ rate limit: 10 messages / 24 h per user (Redis window, fails open)
  ├─► admin:support-unread (Socket.io) → admin dashboard /support
  └─► SupportForwarder (= SupportTelegramService, optional injection)
         └─ card to SUPPORT_TELEGRAM_CHAT_ID; its message_id → SupportMessage.telegramMessageId

Developer reply
  ├─ admin: POST /admin/support/threads/:id/reply
  └─ Telegram: "reply" to a card → POST /support-telegram/webhook
         └─ thread resolved ONLY via reply_to_message.message_id
  ▼
SupportAdminService.reply ── translates into the user's language, stores, sends a push
  └─ e-mail fallback for unread replies (see below)
```

### Components

| Part | Location |
|---|---|
| User routes (`JwtAuthGuard` only) | `apps/api/src/modules/support/support.controller.ts` |
| Admin routes (`JwtAuthGuard` + `AdminGuard`) | `support-admin.controller.ts`, `support-admin.service.ts` |
| Telegram webhook (outside `/api/v1`) | `support-telegram.controller.ts`, `support-telegram.service.ts` |
| Translation | `support-translation.service.ts` — logged as `support_translation` through `logUsageWithoutLimit`, so it never counts against the user's AI limit |
| E-mail fallback | `support-email.service.ts`, `support-email.cron.ts` (hourly, at minute 15) |
| Unsubscribe | `modules/mail/mail-unsubscribe.controller.ts` — `GET`/`POST /mail/unsubscribe/support` |
| Admin page | `apps/admin/src/app/support/page.tsx` |
| App screen | `apps/mobile/app/support.tsx`, `src/components/support/` (phone + desktop web), `src/features/support/` (`useSupportThread`, `collectSupportContext`, `supportPolling`, `openSupport`) |

### Database Tables

- `support_threads` (`SupportThread`) — one per user (unique `userId`, cascades from `User`): `status` (`open`/`closed`), `muted`, `autoTranslate`, unread counters for both sides, `firstUnreadReplyAt`, `lastEmailedAt`, `emailEnabled`
- `support_messages` (`SupportMessage`) — `author`, `body` (the original, never overwritten), `bodyLang`, `translatedBody`, `context` (JSON), unique `telegramMessageId`, `readAt`

### Key Rules

- **User-scoped, not account-scoped**: no `AccountContextGuard`, every query filters by `userId`; the app sends `skipAccountScope` so a stale `X-Account-Id` cannot block the user.
- **Strict context DTO**: `context` accepts only `appVersion`, `buildSha`, `platform`, `osVersion`, `locale`, `tier`, `accountType`, `fromRoute` — an extra key is a 400.
- **Never guess a Telegram reply's recipient**: there is no "last active thread" fallback; an unrelated message gets a "reply to a card" hint. Only `SUPPORT_TELEGRAM_CHAT_ID` is listened to.
- **Webhook**: the secret is checked with `timingSafeEqual` (unset → a random per-process secret), 200 is ACKed first, updates are deduplicated on `update_id` (`support-tg:update:<id>`, 24 h). The path stays in `global-prefix-exclusions.ts` and `SMALL_BODY_PATHS`.
- **Shadow mute**: a muted thread stores messages but forwards nothing and bumps no counters; the user sees exactly the same response as when unmuted.
- **Deactivation** hard-deletes the thread; a reply to an inactive user returns an "inactive" notice to the developer.
- **Separate bot**: the support bot never uses `OPS_TELEGRAM_*` or the assistant bot.

### E-mail Fallback for Unread Replies

An unread reply must not stay unseen: a web user has no push token, and a push can be dismissed.

- When `userUnreadCount` goes 0 → 1, `firstUnreadReplyAt` is stamped. A user **without** a push token gets the e-mail right after the reply transaction commits (fire-and-forget).
- A user **with** push gets it from `SupportEmailCron` (`paginateById`) once the reply has been unread for 12 hours.
- One e-mail per unread batch: claimed with a conditional `updateMany` on `lastEmailedAt: null` **before** sending (released on failure), and cleared only when the user reads the thread.
- Eligibility: unread > 0, `lastEmailedAt` null, `emailEnabled`, not muted, user active with an e-mail address.
- The unsubscribe is purpose-scoped: an HMAC over `unsubscribe:support:<userId>` sets only `SupportThread.emailEnabled = false`; onboarding tokens are not accepted there, and vice versa.

### Web Specifics

The transcript is marked `translate="no"` / `notranslate` and every bubble carries `lang`: the screen translates on its own, and Chrome's page translator wrapped React text nodes in `<font>`, crashing the 20-second reply poll with `removeChild` (ABA-858).

## Public API, OAuth Server and MCP Connector

A versioned public REST API (`/public/v1`) that other products use on a user's behalf, our own OAuth 2.0 authorization server in front of it (ABA-707, ABA-709, ABA-713), and a read-only MCP endpoint (`/mcp`) that lets AI assistants (Claude, ChatGPT) read the same data through the same server (ABA-750). Any user can register an app; API access is free, the user's own tier still applies. Gated by `PUBLIC_API_ENABLED`, and the MCP half additionally by `MCP_ENABLED` (both must be exactly `true`). Design and invariants: `docs/wiki/features/public-api.md`, `docs/wiki/features/mcp-connector.md`; runbooks `docs/ops/public-api.md`, `docs/ops/mcp.md`.

### Flow

```
Third-party app                          AI assistant (MCP)
  │                                        │ POST /mcp (no token) → 401 + resource_metadata
  │                                        │ GET /.well-known/oauth-protected-resource/mcp
  │                                        │ GET /.well-known/oauth-authorization-server
  │                                        │ POST /oauth/register → public client (source=mcp_dcr)
  ▼                                        ▼
app.ai-budget.pl/authorize  (consent page, PKCE S256 for every client; MCP adds resource=)
  │ GET  /api/v1/oauth/authorize/preview   (user's JWT)
  │ POST /api/v1/oauth/authorize/approve   → OAuthGrant (+ OAuthGrantAccount rows)
  │                                         one-time code in Redis, 10 min (carries the resource)
  ▼
POST /oauth/token  → access 1 h + refresh 90 d (opaque, stored as SHA-256), bound to a resource
  │
  ├─ resource = null ──────────► /public/v1/*   PublicApiAuthGuard ─┐
  └─ resource = MCP_RESOURCE_URL ► /mcp (tools)  authenticateMcp ───┤
                                                                    ▼
                         PublicApiAuthorizer.authorize(token, {scopes, account, resource, …})
                         reads token, grant, client, user, membership, encryption tier from the DB
                                                                    ▼
                         public-read.views.ts / write adapters → ExpensesService, IncomesService, BudgetsService
```

### Components

| Part | Location |
|---|---|
| Consent backend, developer apps, connected apps (`/api/v1`, `JwtAuthGuard`) | `apps/api/src/modules/oauth/oauth.module.ts` — `oauth-authorize.controller.ts`, `developer-apps.controller.ts`, `connected-apps.controller.ts` |
| Token endpoint (`/oauth/token`, `/oauth/revoke`, outside `/api/v1`) | `oauth-public.module.ts`, `oauth-token.controller.ts`, `oauth-token.service.ts` (code exchange, refresh rotation, revoke) |
| Grants, clients, scopes, codes | `oauth-grants.service.ts`, `oauth-clients.service.ts`, `oauth-scopes.ts`, `oauth-code.ts`, `oauth-crypto.util.ts`, `redirect-uri.util.ts`, `app-name.util.ts` |
| Flags | `oauth.config.ts` (`isPublicApiEnabled`), `mcp.config.ts` (`isMcpEnabled`, issuer/resource/authorize URL defaults), `guards/public-api-enabled.guard.ts`, `guards/mcp-enabled.guard.ts` |
| MCP additions on the auth server | `oauth-metadata.controller.ts` (`.well-known`), `oauth-register.controller.ts` + `oauth-register.service.ts` (DCR), `oauth-resource.util.ts`, `oauth-scope-policy.ts`, `ip-bucket.util.ts`, `register-body-limit.ts` |
| Cleanup cron | `oauth-token-cleanup.cron.ts` — daily 03:30: expired token rows, zero-account grants, unused DCR clients |
| Resource server | `apps/api/src/modules/public-api/` — controllers for account(s), categories, expenses, incomes, budgets, analytics |
| Shared authorization | `public-api-authorizer.service.ts`; `guards/public-api-auth.guard.ts` (thin REST adapter), `guards/public-write.guard.ts`, decorators `@RequireScopes`, `@TokenOnly`, `@ConnectionLevel`, `@PublicWrite` |
| Reads and writes | `public-read.views.ts` (shared by REST and MCP), `public-*.query.ts`, `public-*-write.adapter.ts`, `public-analytics.service.ts`, `public-idempotency.util.ts`, `list-feed.util.ts`, `cursor.util.ts`, `public-encryption-fields.ts` |
| Errors and limits | `public-api-error.ts`, `filters/public-api-exception.filter.ts`, `public-api-rate-limit.service.ts` |
| Reference docs | `public-api/docs/` — Swagger UI per language (`texts.{en,pl,ru}.ts`, `guide.{en,pl,ru}.md`), `openapi.ts`, `public-docs.controller.ts` |
| MCP endpoint | `apps/api/src/modules/mcp/` — `mcp.controller.ts` (stateless, one SDK server per request), `mcp-auth.ts`, `mcp-body-limit.ts`, `mcp-server.factory.ts`, `mcp-tools.ts` (nine read tools) |
| Admin "API apps" | `apps/api/src/modules/admin/admin-oauth-clients.controller.ts`, `apps/admin/src/app/api-apps/page.tsx` |
| App screens | `apps/mobile/app/authorize.tsx` over `src/components/oauth-consent/`, `src/features/oauth-consent/`, `src/hooks/useOAuthConsentResume.ts`; `app/settings/developers.tsx`, `app/settings/connected-apps.tsx`; stores `developerAppsStore.ts`, `connectedAppsStore.ts` |
| Routing and CORS | `apps/api/src/global-prefix-exclusions.ts` (`public/(.*)` plus each OAuth/MCP path named one by one), `apps/api/src/cors-options.ts`, nginx `docker/nginx/api-public.conf` |

### Database Tables

- `oauth_clients` (`OAuthClient`) — public `clientId` (`aba_ci_…`), `secretHash` (null for public clients), `redirectUris`, `status` (`active`/`blocked`), `isVerified`, per-client rate-limit overrides, `source` (`manual`/`mcp_dcr`), nullable `ownerUserId` (null for self-registered clients), soft `deletedAt`
- `oauth_grants` (`OAuthGrant`) — client × user, `scopes`, `lastUsedAt`, `revokedAt`, `revokedBy` (`user`/`client`/`admin`/`reuse_detected`/`client_deleted`); one active grant per client × user through the partial unique index `oauth_grants_active_client_user_key`, which exists only in migration SQL
- `oauth_grant_accounts` (`OAuthGrantAccount`) — the accounts a connection may address
- `oauth_tokens` (`OAuthToken`) — `kind` (`access`/`refresh`), unique `tokenHash`, `expiresAt`, `rotatedAt`, `resource`
- Authorization codes live only in Redis (`oauth:code:<sha256>`). `Expense`, `Income` and `Budget` gain `createdByOAuthClientId`; `ExpenseSource`/`IncomeSource` gain `api`

### Key Rules

- **One authorization core.** `PublicApiAuthorizer.authorize` is the only thing that decides whether a bearer may act; the REST guard passes `resource: null`, `/mcp` passes `MCP_RESOURCE_URL`. Never add a second check in the MCP layer.
- **Opaque tokens, read from the DB on every request, never cached** — token row, grant `revokedAt`, client status, user `isActive`, the grantor's current membership, the encryption tier — so a revoke, block or demotion stops access on the next request. Tokens, codes and secrets are stored only as SHA-256 hashes and never logged; `scrubSentryEvent` strips them from Sentry.
- **A token works on exactly one surface.** No resource = `/public/v1` only; `MCP_RESOURCE_URL` = `/mcp` only; any other `resource` is `invalid_target`. A self-registered client must send `resource`, so it can never reach the REST API.
- **A grant works only while its grantor is owner or editor** of the addressed account, re-checked per request and at the token endpoint.
- **Scopes are deny-by-default.** A `/public/v1` route without `@RequireScopes` is refused; `@TokenOnly()` sits on individual methods, never at class level. The grant's current scopes, not the token's, are authoritative.
- **Codes are single-use and fail closed** (`setStrict` / `takeOnce`); refresh rotates both tokens, and reuse of a rotated refresh token revokes the whole grant.
- **Encryption tiers.** Tier ≥ 2 is refused; tier 1 is read-only and every tier-1 text field is returned `null` and listed in `encrypted_fields` (`public-encryption-fields.ts`, guarded by its spec).
- **Writes go through the app's services**, so anomaly checks, family feed and cache busts fire as for an app write. `createdByOAuthClientId` is set by the server only, never a DTO field; `Idempotency-Key` is scoped to the app and the account.
- **The changes feed** is keyset on `(updated_at, id)` with a 10-second DB-clock lag; every child edit bumps the parent through `touchExpenses` / `touchIncomes`.
- **`/mcp` is read-only because of its tool set**, not a scope check — adding a write tool needs a scope-policy decision first. Each tool call costs one rate-limit unit (the connection pre-check passes `consumeRateLimit: false`); `initialize` and `tools/list` are unmetered.
- **DCR is abuse-bounded and fails closed**: 10/hour per IP (IPv6 per /64), 300/hour globally, through `CacheService.incrementWindow`; the product name (with confusables) is refused in `client_name`. The consent page never shows a self-registered client's logo or homepage link, only the validated redirect host.
- **Dark means 404**, including the route-scoped body parsers of `/mcp` (128 KB) and `/oauth/register` (16 KB), which check the flag per request. The published OpenAPI document includes only `PublicApiModule` and `OAuthPublicModule`.
- **The consent page must not be framable** (`frame-ancestors 'none'`, `X-Frame-Options: DENY` on `app.ai-budget.pl`).

## Shared Expense Groups

Ongoing groups (a flat, a trip, shared groceries) that an app user creates and friends **without an account** use from a browser link (ABA-640 … ABA-661). Free on every tier; abuse is bounded by hard caps and write ceilings, not a paywall. Design and invariants: `docs/wiki/features/shared-groups.md`.

Groups are a **standalone model, not an `AccountType`**. A member is an `ExpenseGroupMember` row whose `userId` is nullable (NULL = guest), and every payer, share and settlement references a member id. An `Account` would have dragged in categories, budgets, wallet, `/sync`, analytics and the AI context, and its user columns are non-null FKs a guest could not fill. So groups are not account-scoped: `GroupMemberGuard` replaces `AccountContextGuard`, and the group ledger writes no `Expense` or `Income` row — no personal total ever sees group money.

### Surfaces

```
App (JWT)                       Browser guest (no account)          Bots (Telegram / WhatsApp / Slack)
  /groups/*                       /g/:token  (HTML, no script)        "group <amount> …"
  GroupMemberGuard → 404            abg_m cookie → member               GroupBotService
       │                            CSRF + write ceilings (Redis)            │
       └──────────────┬─────────────────┘                                    │
                      ▼                                                      │
               GroupsService (facade) ◄──────────────────────────────────────┘
                 ├─ GroupSettlementsService, GroupItemizedExpenseService (built by the facade)
                 ├─ group-ledger.ts (pure: shares, balances, simplifyDebts)
                 └─ every ledger write: one $transaction that bumps ExpenseGroup.ledgerVersion
                      │ post-commit (opt-in only)
                      ▼
               GroupBudgetMirrorService → my share as Expense rows in my own account
```

Ledger math reuses the trip calculators (`resolveShares`, `computeBalances`, `simplifyDebts`) with the member id as the opaque user id; a non-voided settlement is fed in as a synthetic entry so it nets into the same balances. A foreign-currency expense is converted once, at write time, through the existing `ExchangeRateService` singleton.

### Components

| Part | Location |
|---|---|
| App routes (`JwtAuthGuard` + `GroupMemberGuard` / `GroupOwnerGuard` / `GroupActiveGuard`) | `apps/api/src/modules/groups/groups.controller.ts` |
| Facade: lifecycle, membership, plain expenses, link codes, `group_activity` push, ledger primitives | `groups.service.ts` |
| Settlements; itemised expenses | `group-settlements.service.ts`, `group-itemized-expense.service.ts` |
| Pure ledger and currency math | `group-ledger.ts`, `group-fx.ts` (+ `group-fx.service.ts`) |
| Line items and claims (receipt-split's calculator, imported) | `group-items.ts`, `group-items.service.ts` |
| Ownership transfer, succession, orphan adoption | `group-ownership.service.ts` |
| Member merge | `group-merge.ts`, `group-merge.service.ts` |
| Balance reminder cron (`0 17 * * *`) | `group-reminder.cron.ts`, `group-reminder.ts` |
| Guest page (outside `/api/v1`, `'g/(.*)'`) | `group-guest.controller.ts`, `group-guest.service.ts`, `helpers/group-guest-page*.ts` (11 locales) |
| Bots | `group-bot.service.ts`, `group-bot.ts`; rendered by each bot's `handlers/group.handler.ts` |
| Budget mirror (own module; sweep `30 3 * * *`) | `group-budget-mirror.*.ts` |
| Shared types | `packages/shared-types/src/entities/group.ts`, `packages/shared-types/src/dto/group.ts` |
| App | `apps/mobile/app/groups/`, `src/components/groups/` (phone + desktop), `src/stores/groupStore.ts` (server-only, online-only), `src/features/groups/` |

### Database Tables

- `expense_groups` (`ExpenseGroup`) — `name`, `currencyCode`, `status` (`active`/`archived`), `guestToken` (128-bit bearer credential), `guestAccess`, `ownerUserId` (FK `SetNull`), `orphanedAt`, `ledgerVersion`, `archivedAt`
- `expense_group_members` (`ExpenseGroupMember`) — nullable `userId`, `displayName`, `claimTokenHash` (sha256 of the guest cookie secret), payout details, reminder state, `removedAt`, `mergedIntoMemberId`, budget-mirror opt-in
- `group_expenses`, `group_expense_shares` — the expense (always in the group currency; original amount and rate kept for display) and one share per member
- `group_expense_items`, `group_item_claims` — lines of an itemised expense and who claimed them
- `group_settlements` — payments, voidable, never deleted
- `group_member_events` — `owner_transferred`, `member_merged`, `claim_reset`
- `group_cash_links`, `group_cash_suggestions` — budget mirror: links between group cash legs and personal rows, and pending suggestions

### Key Rules

- **Never fold groups into `Account`/`Expense`.** A ledger write never creates a personal row; the only exception is the opt-in budget mirror, run after the commit for the member who asked for it.
- **Every incoming member, expense, settlement and item id is re-scoped to the group** (`{ id, groupId }`, members also `removedAt: null`). The group comes from the guard (app) or the token (guest), never a body field.
- **The guest actor comes only from the hashed `abg_m` cookie secret**, never a form field. The restore code travels in a POST body, never a URL; nothing mutates on a GET. Unknown, disabled and deleted tokens render byte-identical pages.
- **Settling**: validated against the current balances before any write and committed with a CAS on `ledgerVersion`. A payment only shrinks both balances and never flips a sign (stored clamped). Every ledger write bumps `ledgerVersion` inside its transaction.
- **Guest write ceilings fail closed** (`CacheService.incrementWindow`) and are charged only after the actor and CSRF checks.
- **Rotation resets every claim**; a claim reset touches one row only.
- **A group never cascades away with its owner**: every path that ends an account calls `GroupOwnershipService` first, and every owner change is a CAS on the current `ownerUserId`.
- **FX is converted once, at write time, never on read**; an unknown rate is refused (`FX_RATE_UNAVAILABLE`), a manual rate is bounded to 3× the provider's.
- **Claims are materialised as ordinary share rows** in the same transaction that bumps `ledgerVersion`; the ledger never reads items.
- **Reminders**: app users only (never guests), at most one push per user per UTC day, weekly per episode, 4 per episode; the cron never writes the ledger.
- **Copy never promises "the minimum number of transfers"** — `simplifyDebts` is greedy.


## Recently Deleted

A 30-day window in which a soft-deleted expense or income can be listed and restored. The server side is live; the app UI is not built yet. Details: `docs/wiki/features/recently-deleted.md`.

### Components

| Part | Location |
|---|---|
| Routes (`JwtAuthGuard` + `AccountContextGuard`; restore adds `ViewerBlockGuard`) | `apps/api/src/modules/recently-deleted/recently-deleted.controller.ts` |
| List and restore | `recently-deleted.service.ts` |
| Retention constant (30 days) | `recently-deleted.constants.ts` |

### Database Tables

None of its own. It reads `expenses` and `incomes` rows with `isDeleted = true`; there is no `deletedAt` column — `updatedAt` is the deletion time, because every delete path bumps it and a deleted row is never edited afterwards.

### Key Rules

- **No purge, on purpose**: soft-deleted rows are also sync tombstones, and a hard delete would hit `Restrict` FKs (`AccountTransfer.linkedIncome`, `PurchaseRequest.plannedExpense`). Rows past 30 days just stop being listed or restorable.
- **Do not write to a soft-deleted row**, or its window restarts.
- Ids resolve as `OR: [{ id }, { clientId }]` and the resolved server PK is written.
- A repayment is not restored while its debt is still deleted (`debt_deleted`); an income is not restored while its linked `AccountTransfer` is deleted (`transfer_deleted`).
- Restore bumps `syncVersion` so other devices pull the row back.
- Known gaps: a restored split receivable does not revive its guest links, and a restore writes no transaction revision.


## Transaction Edit History

On a shared account (2+ members), every edit that changes a tracked field of an expense or income — `amount`, `currencyCode`, `categoryId`, `description`, `merchant`, `date` — writes a revision with the editor and a `{ field: { from, to } }` diff, so members can see "edited by Anna, 12 → 15". API only; the app UI is not built yet. Details: `docs/wiki/features/transaction-edit-history.md`.

### Components

| Part | Location |
|---|---|
| Recording and listing (`TransactionRevisionsService`, no controller of its own) | `apps/api/src/modules/transaction-revisions/transaction-revisions.service.ts` |
| Pure diff of tracked fields | `transaction-revision.util.ts` |
| Read routes `GET /expenses/:id/revisions`, `GET /incomes/:id/revisions` | `expenses.controller.ts`, `incomes.controller.ts` |
| Callers of `record()` | `ExpensesService.update`, `IncomesService.update` — reached from the controllers and from the `/sync` handlers (`sync/handlers/expense.handler.ts`, `income.handler.ts`) |

### Database Tables

- `transaction_revisions` (`TransactionRevision`) — `accountId` (cascade), `entityType` (`expense`/`income`), `entityId`, `userId` (`SetNull`), `changes` (JSON), `createdAt`; only the newest 20 per transaction are kept

### Key Rules

- **Recorded inside the update `$transaction`**, never fire-and-forget.
- **Both update paths must pass the editor id** (controller `req.user.id`, the `/sync` handlers' `userId`); a caller that omits it silently records nothing.
- **E2EE rows are skipped**: a row with `encryptedPayload` on either side has zeroed plaintext columns, and plaintext history must never copy encrypted values. At `encryptionTier >= 1`, `description` and `merchant` are ciphertext and are left out of the diff.
- Single-member accounts record nothing.
- The service is `@Optional()` in both services so positionally constructed specs still compile.


## All-Accounts Analytics

Spending and income across every account the user belongs to, in the display currency, for a chosen period: totals with a previous-period comparison, a row per account, categories merged by name, monthly bars, optional **account groups** (Pro), and one consolidated PDF / Excel / CSV report whose figures match the screen. Details: `docs/wiki/features/all-accounts-analytics.md`.

### Components

| Part | Location |
|---|---|
| `GET /all-accounts/analytics`, `POST /all-accounts/reports` (`JwtAuthGuard` only) | `apps/api/src/modules/all-accounts/all-accounts.controller.ts` (period capped at 1096 days) |
| `/account-groups` CRUD and per-group analytics (`@RequireTier('pro')`) | `account-groups.controller.ts`, `account-groups.service.ts` |
| Ledger loading (`loadLedger`, cached 120 s) | `all-accounts.service.ts` |
| Pure aggregation (`aggregateLedger`) | `all-accounts.util.ts` |
| Consolidated report | `consolidated-report.service.ts` |
| Shared types | `packages/shared-types/src/dto/all-accounts.ts` |
| App | `app/all-accounts` → `src/components/all-accounts/` (phone + desktop), `src/features/all-accounts/`, `src/components/reports/ReportScopePicker.tsx` |

### Database Tables

- `account_groups` (`AccountGroup`) — per user (cascade), `name`; at most 20 per user
- `account_group_accounts` (`AccountGroupAccount`) — `(groupId, accountId)` join, cascading from both sides
- A consolidated report is an ordinary `generated_reports` (`GeneratedReport`) row with `accountId = null`, owned by `userId`, expiring after 7 days

### Key Rules

- **Membership is the only scope.** The controllers have no `AccountContextGuard`; `exclude` and a group's account ids only narrow the caller's memberships, never act as an allow-list.
- **Screen and file come from the same `loadLedger` + `aggregateLedger`** — never compute totals a second way.
- **Noted rows** (planned, split receivable, transfer between two included accounts) are listed but never totalled.
- Categories merge by **displayed name**, never by id; a subcategory rolls up to its parent.
- Tier-2 encrypted accounts are listed but never queried.
- Groups are Pro on every route (the report service repeats the check for `groupId`); a downgraded user keeps their groups, hidden until they upgrade.
- Amounts convert through `common/utils/fx.ts`; one without a rate is left out and flags `fxApproximate`.


## Net Worth

Cash + investments + money owed to the user − the user's debts, across every account the user belongs to, now and at the last 12 month-ends, in the display currency (ABA-799). The home Net Capital widget (current account's wallet only) opens this screen. Details: `docs/wiki/features/net-worth.md`.

### Components

| Part | Location |
|---|---|
| `GET /net-worth?exclude=` (`JwtAuthGuard` only) | `apps/api/src/modules/insights/net-worth.controller.ts` |
| History reconstruction and conversion (cached 10 min under `nw:{userId}:{currency}:{excluded}`) | `net-worth.service.ts`, pure `net-worth.util.ts` |
| App | `app/net-worth.tsx` → `src/components/net-worth/NetWorthView.tsx`, `src/features/net-worth/` |

### Database Tables

None of its own. **History is rebuilt, not stored**: a month-end balance is today's wallet balance minus every movement dated after it; holdings are rebuilt from `InvestmentTransaction` and priced from `AssetPriceHistory` (else average cost, and the month is `approximate`); debts count from their date minus repayments made by then.

### Key Rules

- **Never read `req.accountId`**, and never treat `exclude` as an allow-list — memberships are the scope. Tier-2 accounts are listed, never summed.
- **The movement sources must stay identical to `buildWalletBalanceRow`**, or the history and today's figure stop meeting at the current month.
- Past months convert at that month's closing rates (`HistoricalRateService.getMonthEndRates`); an unknown rate leaves the amount out and sets `fxApproximate`.
- Investments use the stored `Asset.currentPrice`; no Twelve Data call on this path.

## Household Costs (Vehicles, Pets, Children, Utilities)

Four modules answer "what does this thing cost me": a car (`vehicles`), a pet (`pets`), a child (`children`) and the utility bills of a home (`utilities`). None of them creates money of its own — each attaches a typed record to an **existing expense** and reads totals back from it. Feature pages: `docs/wiki/features/vehicle-fuel-log.md`, `docs/wiki/features/pet-costs.md`, `docs/wiki/features/child-costs.md`, `docs/wiki/features/utility-bill-readings.md`. Utilities have one exception to "no money of its own": marking a payment of an advance-payment plan paid books an expense (see *Utility Bills and Payment Plans* below).

### The Shared Pattern

```
Expense (encrypted under E2EE, on the sync hot path — never altered)
  ├─ FuelLog        1:1  litres, odometer, full tank        (vehicles)
  ├─ VehicleCost    1:1  kind: fuel|service|insurance|...   (vehicles)
  ├─ PetCost        1:1  kind: food|vet|grooming|...        (pets)
  ├─ UtilityReading 1:1  consumption, unit, unitPrice       (utilities)
  ├─ ExpenseChild   n:m  share per child                    (children)
  └─ ExpenseItem.childId  one receipt line → one child      (children)

Category rules (vehicles, pets, children):
  entity.categoryRules / Child.categoryIds
    └─ apply*CategoryRules ── writes rows with source = 'category'
         ├─ after expense create / update / bulk and sync pushes (fire-and-forget)
         └─ daily catch-up cron for imports and other crons
```

- **Side tables, not `Expense` columns**: the expense row is encrypted and synced constantly, so a feature record beside it cannot break the transactions list.
- **Vehicles, pets and children are three deliberately parallel implementations**, not one generalised "tracked entity" layer; that refactor touches live features and is a separate task.
- **Vehicles, pets and utilities are online-only** in the app (no SQLite mirror; a failed load is an error with a retry, never an empty list or a zero). **Children are offline-first**: SQLite tables, the device `sync_queue` and `/sync` pull/push.

### Components

| Part | Location |
|---|---|
| Vehicles | `apps/api/src/modules/vehicles/` — `vehicles.service.ts`, pure `fuel-stats.util.ts`, `vehicle-history.util.ts`, `vehicle-cost-rules.util.ts`, `service-interval.util.ts`, `vehicle-renewal.util.ts` |
| Vehicle crons | `expenses/category-rules.cron.ts` (04:30, one catch-up for child, vehicle and pet category rules), `vehicle-renewal.cron.ts` (08:00 — insurance / inspection / service dates and the km service nudge) |
| Bot fuel log | `apps/api/src/common/bot-receipt-fuel.ts` — "Add to fuel log" after a scanned fuel receipt in Telegram, WhatsApp and Slack |
| Pets | `apps/api/src/modules/pets/` — `pets.service.ts`, `pet-history.util.ts`, `pet-cost-rules.util.ts` |
| Pet crons | `expenses/category-rules.cron.ts` (04:30, one catch-up for child, vehicle and pet category rules), `pet-reminder.cron.ts` (08:15 — vaccination and parasite-treatment dates) |
| Children | `apps/api/src/modules/children/` — `children.service.ts`, `child-product-rules.service.ts`, `child-statement.service.ts` + `child-statement.pdf.ts`; `ExpenseChildrenController` mounts the attribution routes under `/expenses` |
| Child crons and sync | `expenses/category-rules.cron.ts` (04:30, one catch-up for child, vehicle and pet category rules); `modules/sync/handlers/child.handler.ts`, `expense-child.handler.ts` |
| Child attribution maths | `apps/api/src/common/utils/child-attribution.ts`, mirrored in `packages/shared-utils` |
| Utilities | `apps/api/src/modules/utilities/` — `utilities.service.ts`, `utility-document.service.ts` (reads a bill), `service-cost.service.ts` (cost by service), pure `utility-stats.util.ts`, `common/utils/service-payments.ts`, `common/utils/detect-service.ts` |
| Payment plans | `apps/api/src/modules/installments/` — `installments.service.ts`, `payment-bill.service.ts`, `installment-schedule.util.ts`, `installment-reminder.cron.ts` (09:00) |
| Bills in the Telegram bot | `apps/api/src/common/bot-receipt-utility.ts` |
| App | `src/components/{vehicles,pets,children}/` (phone + `desktop/`), `src/features/{vehicles,pets,children}/`, `app/utilities/index.tsx`; vehicle and pet lists share `src/utils/accountListCache.ts` |

### Database Tables

- `vehicles` (`Vehicle`) — `name`, `fuelType`, `categoryRules` (JSON `[{ categoryId, kind }]`), renewal dates, `nextServiceOdometer`, `serviceOdometerNudgedFor`, `serviceIntervalKm`, `lastServiceKm`, `isDeleted`
- `fuel_logs` (`FuelLog`) — unique `expenseId`, `vehicleId`, `liters`, `odometerKm`, `isFullTank`
- `vehicle_costs` (`VehicleCost`) — unique `expenseId`, `vehicleId`, `kind`, `source`
- `pets` (`Pet`) — `name`, `species`, `birthday`, `nextVaccinationDate`, `nextParasiteTreatmentDate`, `categoryRules`, `isDeleted`
- `pet_costs` (`PetCost`) — unique `expenseId`, `petId`, `kind`, `source`
- `children` (`Child`) — `name` (tier-1 encrypted), `color`, `archivedAt`, `categoryIds`, `clientId`, sync and encryption fields; unique `(accountId, name)` and `(accountId, clientId)`
- `expense_children` (`ExpenseChild`) — unique `(expenseId, childId)`, `share` (shares on one expense sum to 1), `source`, soft delete
- `product_child_rules` (`ProductChildRule`) — learned product → child suggestion, unique `(accountId, productKey)`; server-only
- `expense_items.child_id` — line attribution
- `utility_readings` (`UtilityReading`) — unique `expenseId`, `kind`, `consumption`, `unit`, `propertyLabel`, `unitPrice`, period, meter readings, `fixedCost`, `bill` (JSON: seller, tariff, charges)
- `installment_plans` (`InstallmentPlan`) — `name`, `totalAmount`, `currencyCode`, `paymentCount`, `categoryId`, `status`, `service` (null = a purchase in instalments), `propertyLabel`
- `installment_payments` (`InstallmentPayment`) — unique `(planId, seq)`, `dueDate`, `amount`, `status`, `expenseId` (plain id, no FK), `payoffId`, `payoffAmount`, `payoffLinked`
- `installment_payment_bills` (`InstallmentPaymentBill`) — the file and reading of a bill that is not paid yet, by `paymentId`
- `bill_service_rules` (`BillServiceRule`) — unique `(accountId, key)`, `service`; the user's answer to "what is this bill for"

### Key Rules

- **Account-scoped**: every query filters by `accountId`; an expense id is accepted as PK or `clientId` and the **resolved PK** is written, never the raw route param. Every write is behind `ViewerBlockGuard`.
- **Display currency from the caller**: totals convert to `req.user.currencyCode` through `common/utils/fx.ts`; an amount with no known rate is listed but left out of every total and flags `fxApproximate`. Soft-deleted expenses never count; utilities and children also drop planned expenses, children drop split receivables (`isSplitReceivable`, never `isDebt`).
- **Never undo a person's decision**: a manual write stores `source: null`; a rule only touches rows with no record or a `source = 'category'` one. A removal leaves a `kind = 'none'` (or soft-deleted, for children) person-owned row so the rule does not put it back — vehicles always, pets only when a live pet's rule claims the category. `none` is filtered out of every figure.
- **One expense, one vehicle record**: an expense is a fill-up or another car cost, never both — each write deletes the other row. Fuel-log reads also filter on the expense's current `accountId`, so an expense moved to another account leaves the source account's stats.
- **Whole and line child attribution are mutually exclusive** per expense; the last write wins.
- **Children carry the strictest privacy**: `Child` stores only name, colour and archive state; the name is never logged or sent to telemetry, a model or the community layers, and on an encrypted account the server holds only `enc:<clientId>`. No model call anywhere in the feature; learned product rules are only suggestions.
- **Child statement**: Pro, editors only, `encryptionTier === 0`, at most 24 months, sent once through `@Res()`; receipt appendix capped at 150 receipts, 40 MB in all, 3 MB per image. It states what the user entered and is not a legal document.
- **Move to another account** (vehicles, children): only an entity with nothing attributed on live expenses, only to an account where the caller is owner or editor; category rules and product rules do not travel.
- **Route order**: `GET`/`DELETE /vehicles/fuel-logs/:expenseId`, `DELETE /vehicles/costs/:expenseId` and `GET`/`DELETE /pets/costs/:expenseId` are declared before `:id`.
- **Reminders** (vehicles, pets) page with `paginateById`, push under the `subscription_renewal` switch, and the `@Cron` method takes no argument — the cron library calls its tick with its own arguments, so a defaulted `today` parameter would receive one of them. Past dates never fire; dates are not rolled forward by the server.

### Utility Bills and Payment Plans

```
PDF / photo ── POST /utilities/read-document ── one AI request, nothing is stored
   ├─ bill, paid        → UtilityReading on the expense
   ├─ bill, not paid    → InstallmentPlan with one payment + InstallmentPaymentBill
   └─ payment schedule  → InstallmentPlan with one payment per row

InstallmentPayment ── mark paid ──► books an Expense, or links a recorded one
                                     └─ the waiting bill moves to that expense
```

- **One plan entity**: `service` decides whether a plan is a purchase (Debts screen) or a household service (Utilities). Unpaid payments count in the budget, the cash-flow forecast and Safe-to-Spend.
- **An unpaid bill is not spend**: it is a pending payment, never an expense and never `isPlanned`.
- **Tying a recorded expense**: `GET /installments/:id/matches` offers expenses in the same currency, within 1 unit or 1% of the amount, from 15 days before to 31 days after the due date. Nothing is tied until the user confirms.
- **Cost by service** (`GET /utilities/costs`, 12 months by month of payment): an expense counts once, under the first of the user's choice for it, its reading, its plan, the user's choice for the supplier, its name, `other`. Names are read by fixed word lists, not a model. Outside the bills category only a supplier, a clear phrase or the whole name counts.
- **A choice is not remembered for the supplier** when the expense is private, encrypted, or a bank notification without a merchant.
- **Bills of the month** (`insights/bills-checklist`): a plan payment and a repeating expense for the same money are one row.

## Credit Card Statement Cycle

An account can be marked as a credit card: a statement day, a payment due day and an optional credit limit. The wallet screen shows this cycle's spend, the statement and due dates and a utilisation bar; the API pushes a reminder 3 days before the due date with the closed statement's amount. Paying the card stays an ordinary account transfer. Design and invariants: `docs/wiki/features/card-statement-cycle.md`.

### Components

| Part | Location |
|---|---|
| Routes `GET`/`PUT`/`DELETE /card-cycles` (`JwtAuthGuard` + `AccountContextGuard`, writes `ViewerBlockGuard`) | `apps/api/src/modules/card-cycles/card-cycles.controller.ts` |
| Summary (current cycle, spend, utilisation, due date, closed statement) | `card-cycles.service.ts` |
| Reminder (daily 09:00, `paginateById`, push to the account owner) | `card-cycle-reminder.cron.ts` |
| Cycle date rules (duplicated pair) | `apps/api/src/common/utils/card-cycle.ts` ↔ `packages/shared-utils/src/formatting/card-cycle.ts`, parity in `cardCycleParity.test.ts` |
| App | `apps/mobile/src/components/wallet/CardCycleSection.tsx` |

### Database Tables

- `card_cycle_settings` (`CardCycleSetting`) — one row per account (unique `accountId`, cascades from `Account`): `currencyCode`, `statementDay`, `dueDay`, `creditLimit` (nullable), `lastRemindedDueDate`

### Key Rules

- **Its own table, not a field on `WalletBalance`**: a balance row is per currency, a card is per account. Server-only — no SQLite mirror, so web works unchanged.
- **The cut-off is the transaction date (`Expense.date`)**; banks that cut off by posting date may differ by a day or two.
- **A statement day 29–31 clamps to the month's last day**; the statement day itself belongs to the closing cycle.
- **Spend** excludes soft-deleted, planned and split-receivable rows and counts only the card's currency — no conversion.
- **The reminder fires at most once per due date**: `lastRemindedDueDate` is written BEFORE the push, so a lost push does not repeat daily; a schedule edit resets it. An empty statement sends nothing. It reuses the `debt_reminder` type, so the debt-reminders switch gates it.
- **`card-cycle.ts` is a duplicated pair** (the API cannot import shared-utils at runtime) — change both.
- No interest or minimum-payment advice.

## Merchant Spending Caps

A monthly cap for one merchant, with a progress bar on the Merchants settings screen and a push at 80% and 100%. Independent of budgets: it changes no budget total and writes no expense. Design and invariants: `docs/wiki/features/merchant-spending-caps.md`.

### Components

| Part | Location |
|---|---|
| Routes `GET`/`PUT /merchant-caps`, `DELETE /merchant-caps/:id` (`JwtAuthGuard` + `AccountContextGuard`, writes `ViewerBlockGuard`) | `apps/api/src/modules/merchant-caps/merchant-caps.controller.ts` |
| CRUD, progress, the alert hook `checkAccount` | `merchant-caps.service.ts` |
| Hook caller (on every expense write, `@Optional()` injection) | `apps/api/src/modules/budgets/budget-alert.service.ts` — `checkBudgetsForAccount` |
| Push copy | `merchantCapTitle` / `merchantCapBody` in `notification-i18n.ts` |
| App | `apps/mobile/src/components/settings/merchants/MerchantCapsCard.tsx`, `src/features/merchants/` |

### Database Tables

- `merchant_spending_caps` (`MerchantSpendingCap`) — unique `(accountId, merchantNormalized)`: `merchantLabel`, `amount`, `currencyCode`, `userId` (push recipient), alert state `lastAlertPeriod` (`YYYY-MM`) + `lastAlertThreshold`

### Key Rules

- **Merchant key** is `trim().toLowerCase()`, the same as the merchant category rules; the spend query matches `merchant` with a case-insensitive `equals`.
- **Spend** is the full `Expense.amount` in the cap's currency for the calendar month (category splits are not used), net of linked same-currency refunds (`sumRefundsForExpenses`), floored at zero; deleted, planned and split-receivable rows excluded.
- **Alert claim before the push**: a conditional `updateMany` on the previous alert state is the CAS, so concurrent writes push once; it is rolled back if the send fails. Push type `budget_alert`, so quiet hours and the budget-alert switch apply.
- **`checkAccount` never throws** — it runs inside the expense write path.
- Every query filters by `accountId`; delete matches `{id, accountId}`. Hard ceiling 30 caps per account, no tier gate.

## Gazetka Match (Promo Leaflets)

The user shares screenshots or a PDF of a store promo leaflet; the server reads the promo lines with the vision model and the app shows **only the promos on products this user already buys**, next to what they usually pay. Admins can upload a leaflet from the dashboard, review it and publish it; an opt-in community layer turns confirmed promos into a daily push. The server never fetches a leaflet itself. Design and invariants: `docs/wiki/features/gazetka-match.md`; runbook: `docs/ops/leaflets.md`.

### Flow

```
App (shopping list "Check a leaflet", Android share chooser, desktop drop zone)
  │ POST /leaflets → POST /leaflets/:id/pages (one image each)  or  POST /leaflets/:id/pdf (202, background)
  ▼
LeafletsService ── account checks (tier >= 2 refused, empty basket refused)
  │                └─ 10-page cap, then LeafletBudgetService.consume (admins exempt)
  ▼
LeafletReaderService (vision) ── chain, validity, promo lines
  └─ closed-set match against the numbered usual basket (index or null) → LeafletItem rows
  └─ CommunityPromoService.contribute (if COMMUNITY_PROMOS_ENABLED and the user consented)

Admin dashboard → POST /admin/leaflets (images or one PDF) → review → publish
  └─ CommunityPromoObservation rows (isAdmin, confirm alone)

LeafletPromoPushCron (09:00) ── confirmed promos valid today
  └─ users with notifyLeafletPromos who bought at that chain in 90 days, ≤ 1 push/day
```

### Components

| Part | Location |
|---|---|
| User routes (`JwtAuthGuard` + `AccountContextGuard`, no viewer block) | `apps/api/src/modules/leaflets/leaflets.controller.ts`, `leaflets.service.ts` |
| Admin routes (`JwtAuthGuard` + `AdminGuard`, a separate controller) | `leaflets-admin.controller.ts`, `leaflets-admin.service.ts` |
| Vision read | `leaflet-reader.service.ts`, `leaflet-page.util.ts` |
| Usual basket, usual price, closed-set match | `leaflet-basket.util.ts`, `leaflet-basket.loader.ts` |
| Page budget (`LEAFLET_PAGES_FREE`/`PRO`/`BUSINESS`, default 20/200/500) | `leaflet-budget.service.ts` |
| Community layer | `community-promo.service.ts`, `community-promo.util.ts` |
| Push | `leaflet-promo-push.cron.ts` (09:00; log cleanup 03:15, 90 days), `leaflet-push-match.service.ts`, `leaflet-notification-ledger.service.ts` |
| Prune (03:30: expired personal leaflets, ended promos) | `leaflet-prune.cron.ts` |
| App | `apps/mobile/app/leaflets/index.tsx`, `src/components/leaflets/` (phone + desktop), `src/features/leaflets/`, `src/services/leaflets.api.ts` |
| Admin page | `apps/admin/src/app/leaflets/page.tsx`, `components/leaflets/` |

### Database Tables

- `leaflets` (`Leaflet`) — `kind` `personal` (account-scoped) or `admin` (`accountId` null); `source`, `chain`, `validFrom`/`validTo`, `status` (`reading`/`done`/`failed`), page counters, `publishedAt`/`unpublishedAt`, `expiresAt`
- `leaflet_items` (`LeafletItem`) — extracted promo lines: `canonicalName`, `promoPrice`, `regularPrice`, `condition`, `basketName`, `usualPrice`, `addedToListAt`
- `community_promo_observations` (`CommunityPromoObservation`) — no account or user id: chain, product, price, validity, a one-way `contributorKey`, `trusted`, `isAdmin`, `adminLeafletId`; unique per contributor per promo; pruned the day after `validTo`
- `leaflet_notification_log` (`LeafletNotificationLog`) — one row per (account, promo) pushed; `id` is the push's `pushKey`, `openedAt`

### Key Rules

- **Never fetch a leaflet** from a retailer or aggregator site; input is only what a user or admin uploads. **Images are never stored** — only extracted facts.
- **Matching is closed-set**: an index into the numbered basket or `null`, never a string-similarity fallback. A product the user does not buy is never shown.
- **The page budget is separate from the AI limit**, and the 10-page cap is checked before the budget is consumed. Admins (`ADMIN_EMAILS`) skip the budget and write no COGS row.
- **The admin contributor key is derived per leaflet** (`<adminUserId>:<leafletId>`); a per-admin key made two leaflets collide on the unique constraint.
- **A published admin leaflet is read-only**: unpublish first, then edit.
- **A `reading` leaflet with no progress for 30 minutes is treated as failed** — progress is in memory and assumes one API instance.
- **`COMMUNITY_PROMOS_ENABLED` defaults off**: nothing contributes, confirms or pushes; admin publishes still write rows that wait. Confirmation needs `COMMUNITY_PROMO_K` (3) contributors, `COMMUNITY_PROMO_MIN_TRUSTED` (2) of them trusted.
- **The push has a 20-hour floor**, not a calendar day, so a drifting 09:00 cron still pushes daily but at most once. Tier-1 accounts never match (encrypted merchant); tier 2 is refused in the reader.
- **Copy** says "according to a leaflet — check in store", never "buy now".

## E-mail Receipts (Inbound Mail)

Forwarding e-receipts by e-mail (ABA-644). A user creates a private address (`<token>@in.ai-budget.pl`) and points a mailbox forwarding rule at it; every forwarded message becomes a **pending** item in an in-app inbox and is saved only when the user confirms it. Mail is received by our own receive-only SMTP container. **It ships dark**: `INBOUND_MAIL_ENABLED` defaults off and the container profile runs only with `INBOUND_MAIL_CONTAINER=true`. Design and invariants: `docs/wiki/features/inbound-e-receipts.md`; runbook: `docs/ops/inbound-mail.md`.

### Message Flow

```
sender MTA ──SMTP :25──▶ inbound-mail container (inbound-mail-net only, no spool)
   RCPT TO → POST /api/v1/internal/inbound-mail/rcpt { token, remoteIp } → accept | unknown | limited
   DATA    → byte caps → SPF/DKIM/DMARC/ARC → MIME parse in a worker → pick ONE document
           → POST /api/v1/internal/inbound-mail/messages
   reply   → 250 only after 202 / 409 / 422; 451 on API down; 452 cap; 550 unknown token / auth fail
API → InboundReceipt(status=received) → fire-and-forget process():
        dedup → text pre-filter → charge one scan → extract (OCR) → pending + push
App → banner / push → inbox → receipt confirm card → normal expense create
    → POST /inbound-receipts/:id/confirm { expenseId }
```

### Components

| Part | Location |
|---|---|
| User routes (`InboundMailEnabledGuard` + `JwtAuthGuard` + `AccountContextGuard`, writes `ViewerBlockGuard`) | `apps/api/src/modules/inbound-mail/inbound-mail.controller.ts` |
| Internal routes (`InternalSecretGuard`: secret, private-CIDR socket peer, no proxy headers) | `inbound-mail-internal.controller.ts`, `guards/internal-secret.guard.ts` |
| Address and the RCPT decision | `inbound-mail-address.service.ts` |
| Ingest, inbox, confirm, dismiss, retry | `inbound-receipt.service.ts` |
| Dedup, pre-filter, quota, extraction | `inbound-receipt-processor.service.ts` |
| Crons (requeue every 10 min; purge daily 03:30, also with the flag off) | `inbound-mail.cron.ts` |
| Limits and retention | `inbound-mail.config.ts` |
| SMTP container | `apps/inbound-mail/`, `docker/Dockerfile.inbound-mail`, service `inbound-mail` (profile `inbound-mail`) in `docker-compose.prod.yml` |
| App | `app/settings/email-receipts.tsx`, `app/inbox/email-receipts.tsx`, `app/inbox/email-receipt.tsx`, `src/components/inboundMail/`, `src/stores/inboundReceiptStore.ts` |

### Database Tables

- `inbound_mail_addresses` (`InboundMailAddress`) — one per user (unique `userId`, unique 16-char `token`), `targetAccountId`, `disabledAt`, `rotatedAt`
- `inbound_receipts` (`InboundReceipt`) — `kind` (`receipt`/`forwarding_verification`), `status` (`received` → `processing` → `pending` → `confirmed`/`dismissed`, or `duplicate`, `not_a_receipt`, `quota_exceeded`, `unsupported`, `failed`), unique `(userId, messageIdHash)`, auth verdicts, the one chosen `document`/`documentText` (nulled at confirm/dismiss), `extraction`, `verificationCode`, `expenseId`, `expiresAt`; excluded from account backups

### Key Rules

- **Never auto-save an expense from mail.** Mail is attacker-writable; the user's confirm is the security boundary, and the client creates the expense (`source: 'ocr'`) through the normal offline-first path.
- **The SMTP reply is `250` only after the API persisted the message**; the container has no queue, and a `451` costs nothing because the sender retries. **Never bounce** — rejections happen in-session.
- **The internal API is protected three ways**: nginx answers 404 for `/api/v1/internal/` with a **case-insensitive regex**; `InternalSecretGuard` reads the peer from the socket, never a header; the container shares only `inbound-mail-net` with the API.
- **Per-address caps (20/hour, 60/day) reserve with `incrementWindow` before comparing and fail closed** — a Redis outage is `503` → SMTP `451`.
- **No AI request before dedup and the text pre-filter**; a "not a receipt" result is refunded.
- **Nothing named in a mail is fetched, and the subject never reaches the model.**
- **The dedup key hashes Message-ID and content**, so a reused Message-ID cannot suppress a later receipt.
- **A Gmail forwarding code** is trusted only after strict header and DKIM checks, kept 30 minutes and shown only in Settings — never in a push.
- **Tier-2 encryption is refused** at create, at RCPT and at processing; raising an account to tier 2 disables its addresses in the same transaction. Tier 1 is allowed, with a 7-day retention instead of 30.
- **Every user-facing `:id` route filters on `id AND userId AND accountId`**; a miss is `404`.
- **The expiry purge keeps running with the flag off.**

## Security

### Authentication Flow

```
┌─────────────────┐                    ┌─────────────────┐
│     Client      │                    │     Server      │
└────────┬────────┘                    └────────┬────────┘
         │                                      │
         │  POST /auth/login                    │
         │  { email, password }                 │
         │  ──────────────────────────────────► │
         │                                      │
         │  ◄────────────────────────────────── │
         │  { accessToken, refreshToken }       │
         │                                      │
         │  Store tokens securely               │
         │  (expo-secure-store)                 │
         │                                      │
         │  GET /expenses                       │
         │  Authorization: Bearer <token>       │
         │  X-Account-Id: <account-uuid>        │
         │  ──────────────────────────────────► │
         │                                      │
         │  Token expired? Refresh              │
         │  POST /auth/refresh                  │
         │  { refreshToken }                    │
         │  ──────────────────────────────────► │
         │                                      │
```

### Security Measures

- **JWT Tokens**: access tokens live `JWT_EXPIRES_IN` (default `7d`), refresh tokens 30 days; every refresh returns a fresh refresh token (sliding session), and JWTs are stateless with no revocation list
- **Google Sign-In**: the client sends a Google ID token; the server verifies audience (`GOOGLE_OAUTH_CLIENT_IDS`) and `email_verified`, then resolves by `googleId` or auto-links by verified e-mail
- **Restore credentials**: a WebAuthn credential registered on every authenticated Android launch lets a session survive a device transfer — `docs/wiki/features/restore-credentials.md`
- **Rate limits**: `ThrottlerGuard` must be paired explicitly with `@Throttle` (no global guard is registered); security-sensitive limits outside it use `CacheService.incrementWindow`, which fails closed on a Redis outage
- **Secure Storage**: Tokens stored in device keychain/keystore
- **Biometric Auth**: Optional fingerprint/face unlock
- **API Key Proxy**: OpenAI key never exposed to client
- **Account Scoping**: All data access filtered by accountId + role check
- **CORS**: Configured origin restrictions
- **Input Validation**: Zod schemas and class-validator
- **Prompt Injection Protection**: All user-controlled strings are sanitized via `sanitizeForPrompt()` before being included in AI prompts; user context data is structurally isolated in a JSON data block separate from model instructions; `userPrompt` on the `/ai/scan-receipt` endpoint is validated (max 300 chars) and reframed as a passive note rather than instructions

## Performance Optimizations

### Client-Side

- **SQLite**: Local data for instant access
- **Optimistic Updates**: UI updates before server confirmation
- **Lazy Loading**: Screens load on demand (Expo Router)
- **Image Caching**: Receipt images cached locally
- **Query Caching**: React Query with stale-while-revalidate

### Server-Side

- **Turbo Caching**: Build outputs cached across runs
- **Redis Cache**: Frequently accessed data cached
- **Database Indexes**: Optimized queries on accountId, date, categoryId
- **Batch Operations**: Sync processes multiple changes at once; notifications sent in batches of 100
- **Connection Pooling**: Prisma manages DB connections; prod `DATABASE_URL` pins `connection_limit=10` to cap the pool

### Caching & Throttling Layer

- **`CacheService`** (`common/cache/cache.service.ts`): a `@Global()` ioredis wrapper. `delByPrefix` uses cursor-based `SCAN` (not the blocking `KEYS`) for safe prefix invalidation
- **`RedisThrottlerStorage`**: implements the `ThrottlerStorage` v5 interface (INCR + PEXPIRE NX + PTTL pipeline, `keyPrefix: 'throttle:'`), registered via `ThrottlerModule.forRootAsync` so rate limits survive API restarts
- **UserContext cache**: `UserContextBuilder.build()` caches its result under `uc:{accountId}` (TTL 60s); expense/income mutations call `CacheService.del('uc:{accountId}')` so the next AI request rebuilds promptly
- **Parallel sync batches**: `SyncService.pushChanges()` processes the `changes[]` array in parallel batches of 10, speeding large resyncs without unbounded contention
