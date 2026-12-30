# Admin Dashboard (Next.js)

*Related: [admin-revenue-metrics](features/admin-revenue-metrics.md),
[app-version-gate](features/app-version-gate.md),
[last-active-tracking](features/last-active-tracking.md), [web-telemetry](features/web-telemetry.md),
[shared-groups](features/shared-groups.md)*

## What this is
An internal web dashboard for operators — user management, AI usage monitoring, subscription and revenue oversight, push/email communications, and app-version releases. A separate Next.js app (`apps/admin`, port 3001) over an admin-only API module (`apps/api/src/modules/admin/`).

## Entry points
- `apps/admin/src/app/` — Next.js 16 App Router pages, one folder per page; the nav list lives in `apps/admin/src/components/layout/`
- `apps/admin/src/hooks/use-*.ts` — one React Query hook module per page
- `apps/admin/src/lib/api-client.ts` — ky-based HTTP client; auto-injects Bearer token, 401 → logout; base URL from `NEXT_PUBLIC_API_URL`
- `apps/admin/src/lib/auth.ts` — login via `POST /auth/login`; tokens stored in localStorage (`admin_token`, `admin_refresh_token`)
- `apps/admin/src/lib/socket.ts` + `src/hooks/use-realtime.ts` — Socket.io client on namespace `/admin` (`NEXT_PUBLIC_SOCKET_URL`)
- API: `apps/api/src/modules/admin/admin.controller.ts`, `admin.guard.ts`, `admin.gateway.ts`, and the four services below

## Key concepts

### API side — the admin module (ABA-175)
Four focused services, each injected directly into `AdminController` (no facade layer):
- `AdminService` — user management, audit log (`logAction`), system health. Injects `PrismaService`, `CacheService`.
- `AdminAnalyticsService` — dashboard KPIs, analytics overview, AI-usage trends, subscription stats. Injects `PrismaService`. Exports `estimateCost()` and the per-feature cost constants, imported by `AdminService.getUserDetail` and by the investor-metrics AI-COGS margin.
- `AdminNotificationService` — push, email and broadcast delivery, the scheduled-notification cron (every minute), notification history. Injects `PrismaService`, `MailService`, `NotificationsService`.
- `AdminInvestorMetricsService` — the investor-metrics endpoint (see [admin-revenue-metrics](features/admin-revenue-metrics.md)).

`AdminController` also injects `ReferralsService` for the referrals page. `AdminGateway` injects `AdminService` + `AdminAnalyticsService`.

**Who is an admin.** `AdminGuard` (HTTP) and `AdminGateway.handleConnection` (socket) both check the caller's email against the `ADMIN_EMAILS` env list — there is no admin role column.

### Pages
Dashboard (`/`), Login (`/login`), Investor Metrics (`/metrics`), Activation (`/activation`), Acquisition (`/acquisition`), Users (`/users`, `/users/[id]`), AI Usage (`/ai-usage`), Subscriptions (`/subscriptions`), Communications (`/communications`), App Versions (`/app-versions`), Referrals (`/referrals`), Groups (`/groups`), Telemetry (`/telemetry`), Audit Log (`/audit-log`), Settings (`/settings`). `ls apps/admin/src/app` for the current set.

- **Dashboard** — `KpiCards`, `SubscriptionPieChart`, `LiveActivityFeed`, `RegistrationsChart`, `AiCostChart` (all in `src/components/dashboard/`) plus a Top AI Spenders table inline in `app/page.tsx`.
- **Users** — search (debounced 300 ms) and tier / billing / status filters over a paginated table. `SortableHead` makes Name, Email, Registered (`createdAt`) and Last Active (`lastSyncAt`) sortable: clicking toggles asc/desc, switching column resets to asc, and both reset to page 1. The table opens on Last Active, most recent first (ABA-730). `sortBy`/`order` flow through `useUsers` to `GET admin/users`, where `AdminService` allow-lists exactly those four fields (anything else falls back to `lastSyncAt`, and `order` to `desc`); `id` is a tiebreaker so pages stay stable. An Expenses column shows `expenseCount` — expenses the user created across all their accounts, soft-deleted ones excluded. Tier, status, AI requests and Expenses are not sortable — they are relation or computed fields (a relation-count `orderBy` cannot apply the `isDeleted` filter, so it would disagree with the shown number).
- **User detail** — `app/users/[id]/page.tsx` is a thin composition (`useUserDetail`, `useUserNotificationHistory`, profile/subscription/actions cards, accounts table, AI usage chart, recent expenses, notification history). Each user action is its own component under `src/components/users/`, owning its own state and mutation hook: `ChangeTierDialog`, `AiLimitCard` (inline, non-modal), `SendPushDialog`, `SendEmailDialog`, `DeactivateDeleteDialog` (deactivate + delete confirmation, the "danger zone").
- **App Versions** — per-platform tabs (Android / iOS); the newest release per platform carries a "Current" badge; a "New release" `Dialog` with semver inputs and one release-notes textarea per app locale (`LOCALES`, EN required). Clicking a release row opens a read-only detail `Dialog` (versions, store URL, notes per locale); the trash button is separate, with a `Dialog` confirm (there is no `AlertDialog` primitive). Hooks: `src/hooks/use-app-versions.ts`. What the rows mean: [app-version-gate](features/app-version-gate.md).
- **Broadcast activity filter ([ABA-742](https://github.com/micode-ai/ai-budget-assistant/issues/780))** — the Broadcast tab takes "Active within (days)", applied server-side as `lastSyncAt >= now − N days` (1–365, anything else adds no filter), so a message meant for real users skips accounts that never used the app.
- **Communications (ABA-420)** — `app/communications/page.tsx` is a thin `Tabs` shell; each tab is its own component under `src/components/communications/` — `SendPushTab`, `SendEmailTab`, `BroadcastTab`, `ScheduledTab`, `HistoryTab` — so each tab's form, filter and pagination state is local to that tab. History has summary stat cards, a type filter (push/email/broadcast), expandable rows with recipient details, body preview, broadcast filters, a delivery-success bar and relative dates.

- **Activation (ABA-731)** — `app/activation/page.tsx` over `GET admin/metrics/activation?weeks=&includeInternal=` (`useActivationReport`, typed `AdminActivationReportResponse`; `AdminActivationService` + the pure `admin-activation.util.ts`). Answers whether new users get started and stay, for **every platform** — it reads transactions on the server, where Telemetry sees only the web build. KPI cards (activated ever / in 24 h / in 7 days, median time to first transaction, never-activated with the subsets that never confirmed the e-mail and never came back after day one), a pooled retention curve W0..W12, a first-transaction-channel table (D1 share, average active weeks, W4) and activation by signup week. 12/26/52-week window; `ADMIN_EMAILS` accounts excluded unless toggled. Components live in `src/components/activation/`.

- **Groups (ABA-647)** — `app/groups/page.tsx` over `GET admin/groups/metrics?days=` (`useGroupMetrics`, typed `AdminGroupMetricsResponse`), with the 7/30/90-day selector the Acquisition page uses. `GroupKpiCards` and `GroupDailyChart` live in `src/components/groups/`: eight KPI cards (all-time totals except "Active groups", which is the window) including a derived guest → account conversion (`guestsLinked / guestMembers`, `—` when there are no guests), and a daily bar chart of groups created / guests joined / guests linked. What the figures mean, and why older members carry no provenance: [shared-groups](features/shared-groups.md#admin-metrics).

### Real-time
`AdminGateway` (namespace `/admin`, one admin room) emits `admin:new-user`, `admin:ai-request`, `admin:subscription-change`, `admin:error` and, every 30 s, `admin:stats`. `use-realtime.ts` feeds the first four into the live activity feed and merges `admin:stats` (`newUsersToday`, `activeUsersToday`, `mrr`) into the `["admin","analytics","overview"]` query with `setQueryData`, so the KPI cards tick without a refetch (`health` is carried but unused by the client).

Emitters: `admin:new-user` (auth), `admin:ai-request` (`AiUsageGuard`), `admin:subscription-change` (`StripeBillingService` webhook handling — subscription created/updated/checkout and deleted, only when the tier actually changes; `@Optional()` gateway, failures logged and swallowed), `admin:error` (`SentryExceptionFilter`, status >= 500; message is `status METHOD path` plus the truncated error message, no query string, no stack).

### Client
React Query 5 for all server state; shadcn/ui components; Recharts for charts.

## Invariants
- **A new per-page action or tab gets its own component**, under `components/users/` or `components/communications/`, not another inline dialog or tab body in the page. Both pages were split precisely because one component tracking every tab's or dialog's state had become the bottleneck.
- **Activation and retention use the Investor Metrics definitions** — activated = a first non-deleted expense or income, active in week n = one logged in the n-th week after the signup Monday (`computeWeeklyRetention` is reused) — so the two pages can never disagree about the same cohort. Change one, change both.
- **A rate on the Activation page is over the users old enough for its window** (`d1Eligible`, `d7Eligible`, `w4Eligible`): counting a two-hour-old signup in a 24 h rate would make every fresh cohort look like a failure.
- **The activation report reads aggregates, not transactions** — one row per user per active day and one first transaction per user — so its cost grows with users, not with transaction volume (the funnel-shaped OOM risk on this container is real).
- **The users sort field is allow-listed server-side.** The value comes from the query string and goes into a Prisma `orderBy`; anything outside the list must fall back, never pass through.
- **Never-active users sort last on Last Active, in both directions.** `lastSyncAt` is NULL for them and Postgres puts NULLs first on DESC — before ABA-730 that filled the top of the default view with accounts that never used the app. Keep `nulls: 'last'`.
- **The column is "Last Active", not "Last Login"** — `lastSyncAt` is stamped on every authenticated request ([last-active-tracking](features/last-active-tracking.md)).

## Known gaps
- **The admin image installs without the lockfile** (`docker/Dockerfile.admin` runs `npm install` with only the `package.json` files), so every build resolves fresh versions and an upstream release can fail a deploy with no change on our side. ABA-926 was exactly that: a Radix release imported `aria-hidden` without providing it; the fix declared it in `apps/admin/package.json`. ABA-936 repeated it two days later with `@radix-ui/number` and `@radix-ui/primitive` after the Radix releases of 2026-12-07; check a failed admin build for `Module not found` on a transitive package first. Verify a fix locally with `docker build -f docker/Dockerfile.admin --target builder .`. Moving the image to `npm ci` needs the faked `apps/api` workspace reworked.
- `admin:error` carries the raw exception message (truncated to 200 chars); a message that embeds user data would reach the admin feed.

## Cross-references
- Talks to: `api` — all data comes through the NestJS API; admin-only endpoints are behind `JwtAuthGuard` + `AdminGuard`
- Uses: `shared-types` indirectly via API response shapes

## Where to look first
Start at `apps/admin/src/app/<page>/page.tsx` for any page-level change, and `apps/admin/src/lib/api-client.ts` for auth or HTTP issues.

## History
ABA-175 (admin service split) · ABA-202 (sortable users table, app-version detail dialog) · ABA-389 ("Last Active") · ABA-420 (communications tab split) · ABA-647 (groups metrics page) · ABA-730 (default Last Active sort, nulls last, Expenses column) · ABA-731 (activation & retention page) · ABA-813 (App column: version and platform each user last ran, see [last-active-tracking](features/last-active-tracking.md)) · ABA-926 (`aria-hidden` declared after an upstream Radix release broke the image build) · ABA-936 (`@radix-ui/number`, `@radix-ui/primitive` declared for the same reason).

## Live stats (ABA-1110)

`AdminGateway` computes `admin:stats` every 30 seconds only while a socket is in the admin room, and
`admin:subscribe` joins the room only after `handleConnection` has checked the token.
