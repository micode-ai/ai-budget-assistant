# AI Budget Assistant

## This file is the schema; the knowledge lives in `docs/wiki/`

Start at **[`docs/wiki/index.md`](docs/wiki/index.md)** — a hub per domain, a page per feature,
one shape per page whose `Invariants` section states what must not break and why.

This file keeps only what belongs to no single feature: repo-wide rules and conventions,
cross-cutting patterns, environment variables, deploy and release procedure. **Do not add a
feature's description or its invariants here** — not even as a "carried here" pointer; they go on its
wiki page. The migration out of this file is finished: per-feature pointers grew it back to 12k
words loaded into every session, so they were removed once every rule was confirmed on its page.

Three rituals keep it alive, one per operation:

- **Ingest** — the `finish-aba-task` skill: issue → wiki page → one line in
  [`docs/wiki/log.md`](docs/wiki/log.md) → this file only if a repo-wide rule changed → user docs.
- **Query** — the `wiki-query` skill: **read the wiki before the code**, answer with the page path
  cited, and file the finding back when the investigation cost real effort — *even if no code
  changed*. A diagnosis ending in "this is working correctly" leaves no commit and no issue behind
  it, so without this it leaves nothing at all and gets re-investigated.
- **Lint** — `python scripts/wiki-lint.py` (links, cited paths, orphans) and
  `scripts/wiki-staleness.py` (pages the code has moved past) run weekly via `wiki-audit.yml` and
  comment on the **Wiki audit** issue. They run no model — this project's Claude Code is on a
  subscription, so CI has no key. The reading half is the `wiki-audit` skill, run in a session.

Why: this file reached 77k words (~104k tokens) loaded whole into every session, while
`docs/wiki/` — bootstrapped once in May and never ingested into again — had drifted into stating
"11 AI functions" when there were 18. The artifact was never the problem; the missing loop was.
Design: [`docs/superpowers/specs/2026-09-22-llm-wiki-design.md`](docs/superpowers/specs/2026-09-22-llm-wiki-design.md).

## Architecture

Turborepo monorepo with 5 packages:

| Package | Tech | Purpose |
|---|---|---|
| `apps/api` | NestJS 10 + Prisma 5 + PostgreSQL + Redis | REST API backend |
| `apps/mobile` | Expo 54 + React Native 0.81 + Zustand + SQLite/Drizzle | Mobile app (iOS/Android/Web) |
| `apps/admin` | Next.js 16 + React 19 + TailwindCSS 4 + shadcn/ui + Recharts | Admin web dashboard (port 3001) |
| `packages/shared-types` | TypeScript interfaces | Entities and DTOs shared between api and mobile |
| `packages/shared-utils` | Zod schemas + formatting + constants | Validation and utilities shared between api and mobile |

## Key Patterns

Only rules that bite outside a single feature live here. A rule about one feature lives on its wiki
page, in `Invariants` — find the page from [`docs/wiki/index.md`](docs/wiki/index.md) before touching
that feature. Every feature that used to be described here has a page.

### API (NestJS)
- **Module structure**: `modules/<feature>/` contains `<feature>.module.ts`, `<feature>.controller.ts`, `<feature>.service.ts`, `dto/index.ts`, `guards/`. Service signature `(accountId, userId, dto)`; every Prisma query filters by `accountId`.
- **Auth and account scoping**: JWT via `@UseGuards(JwtAuthGuard)`, request type `AuthenticatedRequest` (`common/types/index.ts`). `AccountContextGuard` (a guard, despite living in `common/middleware/account-context.middleware.ts`) reads `X-Account-Id`, resolves membership and sets `req.accountId`/`req.accountRole`. `AccountRoleGuard` + `@RequireRole('owner'|'editor')` needs `AccountsModule`; `ViewerBlockGuard` is zero-dependency — `@UseGuards(new ViewerBlockGuard())` on every POST/PATCH/PUT/DELETE that mutates account-scoped data. Auth flows: `docs/wiki/auth.md`.
- **What the guards do NOT cover (ABA-807)**: they check the HEADER account — a route acting on an `:accountId` path param checks membership and role on that account itself. An inline-typed `@Body()` skips the `ValidationPipe` whitelist — never spread one into a Prisma `data`. Ids for writes come from the guard (`req.accountId`, `req.user.id`), never from a raw param or a client-supplied identity field. `docs/wiki/features/api-authorization.md`.
- **Admin access** is the `ADMIN_EMAILS` list, not a role column (`docs/wiki/admin-dashboard.md`).
- **Database**: Prisma, schema `apps/api/prisma/schema.prisma`, `@map("snake_case")` columns. **A `schema.prisma` change lands with its migration in the same commit (ABA-558)** — nothing in the pipeline catches a missing one, and the first query on the column fails in production; recover only through the `migrator` compose service. A `prisma migrate dev` will propose dropping `categories_account_system_key_type_live_key` — delete that line from the migration. `docs/wiki/features/prisma-migrations.md`, `features/category-system-keys.md`.
- **Hot-path `upsert` on a unique key is not atomic**: catch P2002 and re-fetch the row the concurrent request created (ABA-314).
- **A new `Expense` column** goes in `buildExpenseColumns` (`expense-columns.util.ts`, both branches of the create upsert) and in `ExpensesService.update()`, and is listed in `findAll`'s explicit `select`. A column missing from the upsert's `update:` branch has silently dropped data on offline retry more than once (location, trip payer, time). New "after create" side effects go in `onExpenseCreated`. `docs/wiki/features/expenses-service.md`.
- **Archived categories**: anything that CHOOSES a category (a picker, AI, a learned rule) skips `isArchived`; anything that shows or resolves existing records does not. `docs/wiki/features/category-archive.md`.
- **Deleted and archived accounts**: a cron that creates rows or notifies about an account filters with `LIVE_ACCOUNT` (`common/utils/account-state.ts`); a write path that names an account without `AccountContextGuard` checks `archivedAt` itself. `docs/wiki/features/account-restore.md`, `account-archive.md`.
- **Client ids**: device-created rows reach the server with their local id as `clientId`; resolve an incoming id as `OR: [{ id }, { clientId }]` and write the RESOLVED server PK, never the raw param. A bug that reproduces only on web is an id-resolution mismatch until proven otherwise. `docs/wiki/features/client-id-resolution.md`.
- **Private expenses**: redaction is a Prisma middleware, so a new read path is covered — except `$queryRaw`, a result shared between members (build it in `runRedacted`) and code that COPIES expense text elsewhere (skip `isPrivate`). `docs/wiki/features/private-expense.md`.
- **What counts as spend**: a planned expense (`isPlanned`) never does, and split-receivable rows are excluded by `isSplitReceivable`, never by `isDebt` (a standalone cash loan's debt row IS the outflow).
- **Receipt discounts (ABA-986)**: `ExpenseItem.totalPrice` is the shelf price, `lineDiscount` is money off that line, and `Expense.discountAmount` is the WHOLE discount, line ones included — code that nets lines by `lineDiscount` spreads only `discount − Σ lineDiscount`, never the whole discount. `docs/wiki/features/receipt-line-discounts.md`.
- **Money in the caller's currency**: a server-side narration or cross-currency total is in `user.currencyCode` from the controller, never a row's currency; an amount with an unknown rate is excluded and flagged `fxApproximate`; FX goes through `common/utils/fx.ts`; any cache of a converted result keys on the currency. `docs/wiki/features/display-currency-conversion.md`.
- **Twin pairs (API ↔ `packages/shared-utils`)**: the API has no build step for shared packages, so logic both sides run is deliberately duplicated — change both copies together. Current pairs: `financial-month`, `budget-projection`, `budget-period-limit`, `category-attribution`, `safe-to-spend`, `cash-flow-dates`, `buildCategorySplits`, `resolveWalletCurrencies`, `app-locale`. Never import a runtime value from `@budget/shared-*` in `apps/api` (`import type` is fine; the deploy guard fails otherwise).
- **Cross-cutting utilities** (`docs/wiki/features/api-cross-cutting-utilities.md`): `CacheService` swallows Redis errors except `incrementWindow`, so a security rate limit built on it fails closed; a fire-and-forget `void call().catch(...)` logs through `logFireAndForget(this.logger, 'Class.what')`, never an empty catch; a cron or batch over an unbounded table streams with `paginateById`.
- **Route order**: a literal route (`@Patch('bulk')`) is declared before `@Patch(':id')`, or `:id` captures it.
- **Unauthenticated surfaces**: guest pages `s/`, `sl/`, `g/` and the WhatsApp/Slack webhooks are excluded from `/api/v1` in `global-prefix-exclusions.ts`.
- **API modules** (the list is the count — do not restate it as a numeral): `account-transfers`, `accounts`, `admin`, `ai`, `all-accounts`, `analytics`, `anomaly`, `app-versions`, `auth`, `backups`, `budgets`, `card-cycles`, `categories`, `chart-digest`, `charts`, `children`, `close-out`, `community-prices`, `currency-exchange`, `debts`, `encryption`, `exchange-rate-alerts`, `expenses`, `family-feed`, `gamification`, `groups`, `health`, `import-bank`, `import-batches`, `import-wise`, `inbound-mail`, `incomes`, `insights`, `installments`, `investments`, `leaflets`, `loans`, `mail`, `mcp`, `merchant-caps`, `merchant-rules`, `notifications`, `oauth`, `pets`, `price-history`, `projects`, `public-api`, `purchase-requests`, `receipt-split`, `recently-deleted`, `referrals`, `reports`, `restore-credentials`, `shopping-list`, `slack`, `subscriptions`, `support`, `sync`, `tags`, `telegram`, `telemetry`, `transaction-comments`, `transaction-revisions`, `trip-settle-up`, `user-subscriptions`, `users`, `utilities`, `vehicles`, `voice-digest`, `wallet`, `whatsapp`, `wishlist`
- **AI chat** (`docs/wiki/features/chat-architecture.md`): `chat.service.ts` is an orchestrator — a new tool is a schema in `ai-tool-schemas.ts`, a handler on its domain provider and a `case` in `AiToolsService.executeAction`, never inline in `chat()`. Writes go through the confirm flow (`pending_action` → `POST /ai/chat/confirm`), viewer-blocked. Chat read-cache keys are built only through `buildChatCacheKey`, or they are never invalidated. An account at `encryptionTier >= 2` never reaches the model.
  - **AI functions** (the list is the count): `create_expense`, `create_expenses`, `create_income`, `create_budget`, `create_category`, `get_expenses`, `get_budget_status`, `get_category_breakdown`, `record_debt_repayment`, `create_debt`, `get_debt_summary`, `update_goal_balance`, `check_affordability`, `add_to_shopping_list`, `remove_from_shopping_list`, `get_shopping_suggestions`, `get_inflation_shield`, `get_deposit_total`, `get_discount_total`, `get_utility_bills`, `undo_last_action`, `show_chart`, `draw_chart`, `show_receipt`, `search_help`
- **Bots** (Telegram, WhatsApp, Slack — `docs/wiki/telegram-bot.md`, `whatsapp-bot.md`, `slack-bot.md`): mid-flow state lives in `CacheService` TTL keys, never a module-level `Map` (wiped on deploy), and a mutated cached object is written back with `cache.set`. Copy shared by 2+ bots goes in `common/bot-i18n/shared-messages.ts`.

### Mobile (React Native/Expo)
- **One codebase, two products**: iOS/Android and the web build at `app.ai-budget.pl`. A platform split is a component-level `.web.ts(x)` sibling, never a route-level file, and a native no-op is real, not a re-export of the web file. SQLite is a no-op on web, so anything gating on a local-row count reads as an empty account there. `docs/wiki/features/web-build-and-hosting.md`.
- **Phone and desktop web stay in sync (ABA-964)**: anything added to a phone surface ships on its desktop twin (≥1024) in the same task, preferably as one shared component. "Desktop" never goes under an issue's Out of scope. Desktop gate: `isDesktopWeb`; desktop pages: `docs/wiki/features/desktop-*.md`.
- **Never present unloaded data as fact**: a failed load and a successful empty load must not leave the same state, and a widget does not draw a figure before its data is in. Account-scoped stores clear module-scope caches in `reset()`. An opaque `TypeError: Failed to fetch` on web is the proxy rate limit until proven otherwise. `docs/wiki/features/web-data-loading.md`.
- **Count a user's transactions from SQLite, never the Zustand stores** — the stores fill after the cold-start gate, so an established user reads as new.
- **Code layout**: nothing under `src/` imports from `app/` (`@/*` maps to `./src/*`). A new route file gets a row in `src/navigation/routes.ts` (header and title; a test enforces it). A route file stays thin — extend the owning hook or component (`docs/wiki/features/mobile-screen-decompositions.md`). `app/_layout.tsx` is a composition of hooks in `src/hooks/`; a new cross-cutting concern gets its own hook; do not add `usePathname()` to `RootNavigator`. Do not keep counts or enumerations of stores, hooks or repositories anywhere — `ls` the directory. `docs/wiki/mobile-app.md`.
- **Web-less native APIs**: `@react-native-community/datetimepicker` is imported only by `src/components/DatePicker.tsx`; `expo-file-system` is never called from a store; a multipart file goes through `appendFormDataFile`. A date-only value never goes through `toISOString()`/`new Date(string)` — use `toDateInputValue`/`fromDateInputValue`.
- **Native constraints** (`docs/wiki/features/mobile-native-constraints.md`): `MainActivity` calls `super.onCreate(null)` (ABA-188) — do not let `expo prebuild` regress it; keyboard handling is pure JS — no keyboard native module (Windows path limit); a bottom-anchored `Modal` adds `insets.bottom` to its padding or its last row lands under the nav bar; do not widen Metro's `watchFolders` past the `blockList`.
- **Offline-first**: write SQLite first, queue via `syncQueue`, push when online (`docs/wiki/features/offline-first-sync.md`). A failed push while offline is `console.warn`, never `console.error` (LogBox shows an error as a crash overlay).
- **Viewer role**: wrap write affordances in `{canEdit && …}`; the gate is UI-only, the API enforces it regardless.
- **Theme and type**: every text token pair stays at or above WCAG AA 4.5:1 for every accent in both modes (`contrast.test.ts`); never hardcode white ink — `textInverse` on `primary`, `onSemantic` on semantic fills, `readableOn(color)` on a user colour. A text style that sets `fontSize` sets a Montserrat `fontFamily` (weight through the family, never `fontWeight`) and uses a `FONT_SIZE_STEPS` size. Buttons, empty states and loading placeholders in new or touched screens use `components/shared/Button`/`EmptyState`/`Skeleton`. `docs/wiki/features/theme-customization.md`, `typography.md`, `shared-ui-primitives.md`.
- **i18n**: 11 locales in `src/i18n/locales/` — `en.ts` (source), `de`, `es`, `fr`, `pl`, `ru`, `ua`, `be`, `nl`, `pt` (European Portuguese), `br` (Brazilian Portuguese). Adding keys updates ALL 11 (a missing key renders the key string, not English). Registered in `src/i18n/index.ts` and in BOTH `localeLoaders.ts` (native, all static) and `localeLoaders.web.ts` (web, only `en` static — a static import puts a locale back in the main bundle). Never pass `br` raw to `Intl.*` (Breton) — use `toIntlLocale`; external tags go through `resolveAppLocale`. Glossary: `apps/mobile/src/i18n/PT_BR_GLOSSARY.md`. BRL is a supported currency (15 total).
- **Help system**: `user_docs/<lang>/NN-slug.md` × 11 feeds the in-app help and the public help center. Never edit `apps/mobile/src/help/content.ts` or `content/<lang>.ts` by hand (`npm run generate:help`); a NEW section is registered in three places. `docs/wiki/features/help-content-pipeline.md`, skill `add-help-section`.
- **Marketing site regeneration** needs `LANDING_BASE= ROBOTS="index,follow,max-image-preview:large"` — the env-less default emits a `noindex` preview over production. `docs/wiki/features/marketing-site.md`.

### Admin (Next.js)
- **Tech**: Next.js 16 App Router, React Query 5, shadcn/ui, Recharts, Socket.io-client, ky. Pages and per-page decompositions: `docs/wiki/admin-dashboard.md` — a new per-page action or tab gets its own component, not inline in `page.tsx`.
- **API client**: `src/lib/api-client.ts` — ky instance, auto-injects Bearer token, 401 → logout. Base URL from `NEXT_PUBLIC_API_URL` (default `http://localhost:3000/api/v1`)
- **Auth**: `src/lib/auth.ts` — login via `POST /auth/login`, tokens in localStorage (`admin_token`, `admin_refresh_token`)

### Shared Types
- Entities: one file per domain under `packages/shared-types/src/entities/`, re-exported by `index.ts` — add to the domain file, not the barrel
- DTOs: `packages/shared-types/src/dto/index.ts` — API request/response shapes
- API types: `packages/shared-types/src/api/index.ts` — API endpoint types
- Types use `PascalCase` interfaces, enums use string literal unions (e.g., `type AccountRole = 'owner' | 'editor' | 'viewer'`)
- Key enums: `Currency` (USD/EUR/PLN/GBP/UAH/RUB/BRL/BYN/CZK/SEK/NOK/DKK/HUF/RON/CHF), `AccountRole` (owner/editor/viewer), `AccountType` (personal/business/shared/investment/trip), `ExpenseSource` (manual/voice/ocr/import/telegram/whatsapp/slack/notification) — source of truth: `packages/shared-types/src/entities/primitives.ts`, `BudgetPeriod` (daily/weekly/monthly/yearly/custom), `SubscriptionTier` (free/pro/business), `SyncStatus` (pending/synced/conflict/error)
- **Sync DTOs** (ABA-177): `packages/shared-types/src/dto/sync.ts` — `SyncChange` is a **discriminated union** keyed on `entityType`. Each entity type has its own payload interface (e.g. `SyncTagPayload`, `SyncProjectPayload`, `SyncPortfolioHoldingPayload`). `sync.service.ts` handlers take `Extract<SyncChange, { entityType: '...' }>` for compile-time payload validation. Do NOT add a local `SyncChange` interface in the API — always import from `@budget/shared-types`.

### Shared Utils
- Validation: `packages/shared-utils/src/validation/index.ts` — Zod schemas for auth, expenses, incomes, budgets, categories, tags, projects, sync
- Formatting: `packages/shared-utils/src/formatting/index.ts`
- Constants: `packages/shared-utils/src/constants/index.ts`

## Dependency Order for Changes

When modifying features that span multiple packages, follow this order:

1. `packages/shared-types` — entity interfaces and DTOs
2. `packages/shared-utils` — Zod validation schemas (if needed)
3. `apps/api/prisma/schema.prisma` — database schema, then `npx prisma migrate dev --name <name>` + `npx prisma generate`
4. `apps/api/src/modules/*` — API services, controllers, guards
5. `apps/mobile/src/db/schema/index.ts` — SQLite schema (independent from API DB)
6. `apps/mobile/src/db/*Repository.ts` — data access layer
7. `apps/mobile/src/stores/*` — Zustand stores
8. `apps/mobile/src/services/api.ts` — API client methods
9. `apps/mobile/app/*` — screens and UI
10. `apps/mobile/src/i18n/locales/*.ts` — translations (all 11 files)

Mobile SQLite changes (step 5-6) are independent from API Prisma changes (step 3-4) and can run in parallel.

A cross-cutting design is written first to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`. Subagents are for independent work or a fresh read of a finished change (`aba-code-reviewer`, `aba-security`), not a fixed team — see `.claude/README.md`.

## Commands

```bash
npm install                    # Install all dependencies
npm run dev                    # Start all dev servers (turbo)
npm run build                  # Build all packages
npm run lint                   # Lint all code
npm run typecheck              # TypeScript check all code
npm run test                   # Run tests
npm run format                 # Prettier format
npm run clean                  # Clean all builds + node_modules
npm run dev:web                # Start mobile app in browser (Expo web on http://localhost:8081)

# API specific (run from apps/api/)
npx prisma generate            # Regenerate Prisma client
npx prisma migrate dev --name X  # Create DB migration
npx prisma studio              # Visual DB editor

# Mobile specific (run from apps/mobile/)
npx expo start                 # Start Expo dev server
npx expo start --web           # Start web preview

# Admin specific (run from apps/admin/)
npm run dev                    # Start admin dashboard on port 3001

# Help content (run from project root)
npm run generate:help          # Regenerate apps/mobile/src/help/content.ts from user_docs/
```

## Environment Variables

See `.env.example`:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET`, `JWT_EXPIRES_IN` — JWT token config
- `TOTP_ENC_KEY` — 32-byte key (`openssl rand -hex 32`) encrypting two-factor (TOTP) secrets at rest. Unset = nobody can enrol, and enrolled users can only sign in with a recovery code; never change it once used. See `docs/wiki/features/two-factor-authentication.md`.
- `GOOGLE_OAUTH_CLIENT_IDS` — comma-separated Google OAuth client IDs (web,ios,android) accepted as ID-token audiences for `POST /auth/google` (ABA-282). Client-side IDs are baked into the app via `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`
- `OPENAI_API_KEY` — OpenAI for AI features (speech, GPT)
- `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL` — push notifications
- `EXPO_PUBLIC_API_URL` — API URL for mobile app
- `STRIPE_SECRET_KEY` — Stripe API key (apiVersion pinned to `2026-01-28.clover`, must match SDK in `package-lock.json`)
- `ADMIN_EMAILS` — comma-separated emails with admin access. It is the ONLY admin check (`AdminGuard`, `AdminGateway`, the `isAdmin` flag on `/users/me`); there is no role column. It also defines an "internal" account: the admin telemetry funnel leaves these out by default (ABA-680). Parse it with `admin/admin-emails.util.ts`.
- `TELEGRAM_WEBHOOK_URL`, `TELEGRAM_WEBHOOK_SECRET` — webhook mode for the assistant bot when the URL is set (registers `<url>/telegram/webhook`), long-polling otherwise. The secret is Telegram's `secret_token`; when it is unset the bot registers a random per-process one, so the public webhook never runs unauthenticated (ABA-626).
- `NEXT_PUBLIC_SOCKET_URL` — admin dashboard Socket.io base URL (default `http://localhost:3000`), next to `NEXT_PUBLIC_API_URL`.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — the **user-facing assistant bot** (`MiCodeAIBudgetAssistantBot`, `TelegramBotService`): expenses, chat, voice, photo. `TELEGRAM_CHAT_ID` is now legacy/unused by the API (ops moved to the ops bot below).
- **Ops bot split (ABA-319)**: `OPS_TELEGRAM_BOT_TOKEN`, `OPS_TELEGRAM_CHAT_ID` — the separate ops bot and channel for ALL operational alerts (API `TelegramService` plus the same-named GitHub secrets for the workflows). **No fallback**: unset means ops alerts are skipped, never sent to the assistant bot. Optional `OPS_PROJECT_NAME` prefixes every message. Details: `docs/wiki/features/production-operations.md`.
- `SUPPORT_TELEGRAM_BOT_TOKEN`, `SUPPORT_TELEGRAM_CHAT_ID` — the **separate support bot** for contact-the-developer messages and the developer's private chat id; never the assistant or ops bot. Unset = forwarding skipped. See `docs/wiki/features/contact-developer.md` and `docs/ops/support-bot.md`.
- `SUPPORT_TELEGRAM_WEBHOOK_URL`, `SUPPORT_TELEGRAM_WEBHOOK_SECRET` — public API base (no `/api/v1`) the support bot webhook is registered under, and its `secret_token`; when it is unset a random per-process one is registered (like the assistant bot), so the webhook is never unauthenticated but you cannot match it by hand. Details: `docs/ops/support-bot.md`.
- `SUPPORT_DEVELOPER_LANGUAGE` (default `ru`), `SUPPORT_ADMIN_URL` (default `https://admin.ai-budget.pl`) — the language the developer reads (an app locale code) and the admin link base on forwarded cards. See `docs/wiki/features/contact-developer.md`.
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_BUSINESS_PHONE_NUMBER`, `WHATSAPP_API_VERSION` — WhatsApp Business Cloud API. Token scope `whatsapp_business_messaging` only. `WHATSAPP_APP_SECRET` is the HMAC key for inbound webhook signature verification. `WHATSAPP_BUSINESS_PHONE_NUMBER` is shown in the mobile app as a `wa.me` deep link. Webhook URL is `https://api.ai-budget.pl/whatsapp/webhook` (no `/api/v1` prefix — excluded in `apps/api/src/global-prefix-exclusions.ts`).
- `WHATSAPP_DIGEST_TEMPLATE` — name of the Meta-approved template for the weekly voice digest (ABA-610) outside the 24h window. Unset → WhatsApp digests cannot be enabled. See `docs/wiki/features/voice-digest.md`.
- `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET`, `SLACK_APP_ID`, `SLACK_BOT_USER` — Slack bot. `SLACK_SIGNING_SECRET` is the HMAC key for inbound webhook signature verification (`v0=` scheme). Bot is a no-op when these are unset. `POST /slack/events`, `POST /slack/interactivity` and the OAuth install/callback routes are excluded from the `/api/v1` prefix in `apps/api/src/global-prefix-exclusions.ts`. `main.ts` also registers `express.urlencoded({ verify })` so that `rawBody` is available on the urlencoded interactivity endpoint for HMAC verification. Prod event URL: `https://api.ai-budget.pl/slack/events`.
- `SLACK_CLIENT_ID` — OAuth app Client ID (from Slack App Settings → Basic Information); required for multi-workspace install.
- `SLACK_CLIENT_SECRET` — OAuth app Client Secret (same page); used server-side in the `oauth.v2.access` code exchange; never exposed to clients.
- `SLACK_OAUTH_REDIRECT_URL` — must match exactly what is registered under OAuth & Permissions → Redirect URLs in the Slack App dashboard (prod value: `https://api.ai-budget.pl/slack/oauth/callback`).
- `SLACK_TOKEN_ENC_KEY` — 32-byte (256-bit) random hex key for AES-256-GCM encryption of `SlackInstallation.accessToken` at rest; generate with `openssl rand -hex 32`; rotation requires re-encrypting existing rows.
- `PUBLIC_API_ENABLED` — default off; gates `/public/*`, `/oauth/token|revoke`, authorize, developer and connected-apps routes and docs; see `docs/wiki/features/public-api.md`.
- `MCP_ENABLED` — MCP endpoint for AI assistants, read-only unless the user allows changes (`/mcp`, `/oauth/register`, the `.well-known` documents). Default OFF and it also needs `PUBLIC_API_ENABLED=true`; both must be exactly `true` or those routes 404. See `docs/wiki/features/mcp-connector.md`.
- `MCP_RESOURCE_URL` — the MCP resource identifier a token must be bound to (default `https://api.ai-budget.pl/mcp`); see `docs/wiki/features/mcp-connector.md`.
- `OAUTH_ISSUER` — the issuer in the OAuth metadata documents (default `https://api.ai-budget.pl`); see `docs/wiki/features/mcp-connector.md`.
- `OAUTH_AUTHORIZE_URL` — the consent-page URL advertised as the authorization endpoint (default `https://app.ai-budget.pl/authorize`); see `docs/wiki/features/mcp-connector.md`.
- `INBOUND_MAIL_ENABLED` — feature flag for e-receipts by e-mail forwarding (ABA-644). Default OFF: every `/inbound-mail*` and `/inbound-receipts*` route 404s and the processing path no-ops unless the value is exactly `true`.
- `INBOUND_MAIL_DOMAIN` — the receiving subdomain the address is built on (`<token>@<domain>`); default `in.ai-budget.pl`. Also read by the SMTP container.
- `INBOUND_MAIL_HOSTNAME` — the SMTP banner / MX target host of the inbound-mail container (default `mail-in.ai-budget.pl`); the API does not read it.
- `INBOUND_MAIL_SHARED_SECRET` — shared secret (`openssl rand -hex 32`) the SMTP container sends as `X-Inbound-Secret` to `/api/v1/internal/inbound-mail/*`. Must be at least 32 characters: unset or shorter means the API rejects every internal call, and the container refuses to start without one.
- `INBOUND_MAIL_INTERNAL_CIDR` — comma-separated CIDRs the internal inbound-mail routes accept as the TCP peer (`req.socket.remoteAddress`, never a header); default RFC1918 (`10.0.0.0/8,172.16.0.0/12,192.168.0.0/16`), invalid entries are skipped with a warning.
- `INBOUND_MAIL_CONTAINER` — `true` makes `scripts/deploy.sh` build and start the `inbound-mail` compose profile and `scripts/infra-check.sh` watch it and its TLS cert; read by those scripts only, never by the API. Unset/false keeps port 25 closed. Flip it only after the activation steps in `docs/ops/inbound-mail.md`.
- `GROUP_SHARE_BASE_URL` (ABA-649) — optional base for the expense-group guest/share/QR links (`GroupsService.buildGuestUrl` only); unset = `APP_PUBLIC_URL`, else `https://api.ai-budget.pl`. `https://ai-budget.pl` is the apex short link, an nginx **302 redirect (not a proxy)** to the API guest page — set it only after the nginx block is live and verified, never change `APP_PUBLIC_URL` for it. Runbook `docs/ops/group-short-link.md`; **active since 2026-10-13** (set to `https://ai-budget.pl` in prod).
- `LEAFLET_PAGES_FREE`, `LEAFLET_PAGES_PRO`, `LEAFLET_PAGES_BUSINESS` — monthly promo-leaflet page budget per tier (defaults 20/200/500), separate from the AI limit; `LEAFLET_ADMIN_MAX_PAGES`, `LEAFLET_ADMIN_MAX_MB` — admin dashboard upload caps (60 / 50). See `docs/wiki/features/gazetka-match.md`.
- `COMMUNITY_PROMOS_ENABLED` — default OFF; gates contribution, confirmation and the daily push of community promos. `COMMUNITY_PROMO_K` (default 3) and `COMMUNITY_PROMO_MIN_TRUSTED` (default 2) set the confirmation threshold. Runbook `docs/ops/leaflets.md`; page `docs/wiki/features/gazetka-match.md`.
- `SENTRY_DSN` — optional. When set, `apps/api/src/instrument.ts` initializes `@sentry/node` (must be imported FIRST in `main.ts`, before any other module). When unset, Sentry is a no-op.

## Production

Hetzner VPS, Docker Compose (`docker-compose.prod.yml`): `budget-db-prod`, `budget-redis-prod`, `budget-api-prod`, `budget-admin-prod`, behind the shared nginx. The detail (memory sizing, backups, deploy guards, disk pressure, CORS) is on `docs/wiki/features/production-operations.md`. The rules:
- **Deploy**: a push to `development` touching `apps/api/**`, `apps/admin/**`, `packages/**`, `docker/**`, `docker-compose.prod.yml` or `scripts/deploy.sh` runs `deploy.yml`: images are built on GitHub, then `scripts/deploy.sh` pulls them, runs `prisma migrate deploy` and recreates `api`/`admin`. A version that does not answer is replaced by the previous one, but its migration stays, so **a migration must also work with the version before it** (ABA-1117).
- **Quality gate (ABA-1021)**: the deploy first runs `api-quality.yml` (lint, typecheck, unit tests for api/admin/inbound-mail); a red one stops it. The web deploy does the same with `mobile-quality.yml` (ABA-1109). CI has no `.env`, so a spec sets any key it needs.
- **Pre-deploy guards fail the deploy**: a runtime import of `@budget/shared-utils` in `apps/api/src` (ABA-317; `import type` is fine), any relative import from `apps/api/src` into `packages/` or `apps/`, specs included (ABA-751), and a runtime package nested under `apps/api/node_modules/` in the lockfile (ABA-810; fix by deleting the entry and re-running `npm install --legacy-peer-deps`).
- **API memory (ABA-163)**: `NODE_OPTIONS=--max-old-space-size=768` and a 1G container limit — keep them in sync.
- **Inbound mail container (ABA-644)**: behind the `inbound-mail` profile, started only when `.env.production` has `INBOUND_MAIL_CONTAINER=true`; it publishes port 25. Runbook `docs/ops/inbound-mail.md`.
- **Backups (ABA-163)**: nightly `backup-db.yml` (`pg_dump`, `age`-encrypted with an offline private key, published to a private repo, GFS retention); failures alert ops. Redis is not backed up. Restore: `docs/ops/restore-runbook.md`.
- **One Docker daemon is shared with other projects**: `docker volume prune` (any filter) and `docker image prune -a` are forbidden. Volumes `ai-budget_postgres_data` / `ai-budget_redis_data` must survive deploys. Disk pressure is bounded by `docker-gc.yml`, because `deploy.yml` is path-filtered. Runbook `docs/ops/disk-pressure.md`.
- **Snap-installed Docker stays held and disabled** — only the apt-installed `dockerd` owns prod state (2026-04-27 incident).
- **Adding env vars**: `docker restart` does NOT reload `env_file`; use `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --force-recreate <service>`.
- **CORS (ABA-151)**: `CORS_ORIGIN` must be an explicit comma-separated origin list — never `*`, which becomes a literal origin and silently breaks admin login.

## Mobile releases (Android)

Reasons and history: `docs/wiki/features/android-releases.md`.
- **Bare Expo workflow**: Play shows `versionName` from `apps/mobile/android/app/build.gradle`, not `app.json`. EAS remote `autoIncrement` owns `versionCode` — never hand-edit it.
- **Before each release**: bump `versionName` in `build.gradle` AND `version` in `app.json` to the same value. `check-release-version.js` fails a production build if they differ or are not above the latest `v*.*.*` tag; both build workflows must check out with `fetch-tags: true`.
- **One semver, two cadences (ABA-514)**: the web shows `<version>+<short sha>` (`EXPO_PUBLIC_BUILD_SHA`, `displayVersion.ts`), native the bare version. Do NOT add a `web` platform to the app-versions gate.
- **Publish**: *Mobile Build & Publish* (`mobile-build.yml`, profile `production`, submit `true`), then add the version in **admin → App Versions**.
- **A Play submit failing at the track-update step with "Foreground Service permissions"** is a Play Console form, not a retryable error; see `docs/wiki/features/shopping-mode.md`.
- **Samsung Galaxy Store (ABA-495)** is a separately signed channel (upload key, installs exclusive with Play). Runbook `docs/ops/samsung-galaxy-store-rollout.md`.

## Observability

- **Health**: `GET /api/v1/health` (public, no auth) — runs `SELECT 1` on Postgres, returns `{status, db, uptimeSeconds, timestamp}`. 503 if DB fails. Used by Docker `HEALTHCHECK` (requires HTTP 200) and CI verify-step.
- **External uptime (UptimeRobot)**: the primary outage signal — 5-minute checks of the API `/health` (keyword `"status":"ok"`), the web app, admin and landing, e-mail alerts (Telegram is paid-only there). GitHub throttles the cron below to a few runs a day, so it is only a backup. Runbook: `docs/ops/uptimerobot.md`.
- **Uptime**: `.github/workflows/uptime-check.yml` runs every 5 min via cron, hits the public `/api/v1/health`. On non-200, sends a Telegram alert to the ops bot (GitHub secrets `OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID`, see Ops bot split) with HTTP code, response body, and a link to the failed run.
- **Backup alerts (ABA-163)**: `backup-db.yml` posts a Telegram alert on any failed nightly DB backup (`OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID`), same channel as the uptime check. A silent backup failure is the classic way to discover at restore time that there are no backups — so failures, not successes, are alerted.
- **Infra watch (ABA-165)**: `.github/workflows/infra-watch.yml` — cron every 30 min, SSHes to the VPS and pipes `scripts/infra-check.sh` (`ssh … 'bash -s' < script`) to check root-disk usage (> 85% alerts) and that all 4 prod containers are running and not `unhealthy`; non-zero exit → Telegram alert. Complements `uptime-check.yml` (5-min `/health`) with disk pressure + per-container granularity. Reuses SSH + Telegram secrets (no new ones).
- **Log rotation (ABA-165, ABA-432)**: compose limits logs on its 4 containers only; the hand-created `ai-budget-web-prod`, `ai-budget-app-prod` and `shared-nginx` still have no limit (not yet fixed). Details: `docs/wiki/features/production-operations.md`.
- **Search Console weekly (ABA-688)**: `.github/workflows/gsc-snapshot.yml` (Wednesday 06:00 UTC) runs `scripts/gsc-snapshot.py` against the Search Console API with the read-only `GSC_SERVICE_ACCOUNT_JSON` secret, comments on the "Search Console weekly" issue and sends an ops Telegram alert when a site section's weekly impressions drop sharply. Read GSC through this script, not the browser, when re-measuring. Details: `docs/wiki/features/marketing-site.md`.
- **Growth digest and reminders (ABA-740)**: `.github/workflows/growth-digest.yml` (Monday 07:00 UTC) pipes `scripts/growth-digest.sh` over SSH — SELECTs only, in a READ ONLY transaction, `ADMIN_EMAILS` accounts excluded — and sends signups by source, last week's cohort activation, active users and transactions to the ops Telegram channel. `.github/workflows/reminders.yml` (daily 07:30 UTC) sends the lines of `docs/ops/reminders.tsv` (`YYYY-MM-DD<TAB>text`) that fall due; put anything with a date on it there rather than in someone's memory.
- **Disaster recovery**: `docs/ops/restore-runbook.md` (DB-only restore) and `docs/ops/disaster-recovery-runbook.md` (full server rebuild after total VPS loss). Both need the offline `age` private key; full rebuild also needs an **offline copy of `.env.production`** (prod secrets live only on the VPS). Redis is cache-only and intentionally not persisted.
- **Errors**: `@sentry/node` v8 captures unhandled exceptions and Express 5xx errors. Init must remain at the top of `main.ts` via `import './instrument'` — moving it after other imports breaks instrumentation.
- **No Prometheus / Datadog / external APM** at this time.
