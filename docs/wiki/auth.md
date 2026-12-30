# Authentication

*Related: [restore-credentials](features/restore-credentials.md),
[last-active-tracking](features/last-active-tracking.md),
[public-api](features/public-api.md) (OAuth for third-party apps),
[mcp-connector](features/mcp-connector.md) (dynamic client registration for AI assistants),
[two-factor-authentication](features/two-factor-authentication.md) (opt-in TOTP on password sign-in)*

## What this is
The end-to-end authentication system spanning the NestJS API (`modules/auth/`) and the mobile app (`app/(auth)/`). Handles registration, email verification, login, Google sign-in, JWT lifecycle, password reset, email change, and account context injection.

## Entry points
- `apps/api/src/modules/auth/auth.controller.ts` — public endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/google`; JWT-guarded: `POST /auth/change-email/request`, `POST /auth/change-email/confirm`, `POST /auth/change-password`, `POST /auth/logout-all`
- `apps/api/src/modules/auth/auth.service.ts` — token generation, bcrypt hashing, the 6-digit code flows, `googleLogin`, `buildAuthResponse`
- `apps/api/src/modules/auth/google-token-verifier.ts` — `GoogleTokenVerifier`, the server-side ID-token check
- `apps/api/src/modules/auth/guards/jwt-auth.guard.ts` — `JwtAuthGuard` (validates Bearer token)
- `apps/api/src/modules/auth/strategies/jwt.strategy.ts` — Passport JWT strategy; also stamps last-activity (see [last-active-tracking](features/last-active-tracking.md))
- `apps/mobile/app/(auth)/` — login, register, forgot-password, reset-password screens
- `apps/mobile/src/features/auth/useGoogleAuth.ts` — the Google sign-in hook (web and native paths)
- `apps/mobile/app/oauth.tsx` — the native Google relay landing route
- `apps/mobile/app/settings/change-email.tsx` — the email-change screen
- `apps/mobile/src/components/settings/security/ChangePasswordCard.tsx` — Settings → Security, phone and desktop
- `apps/mobile/src/stores/authStore.ts` — persists tokens, exposes `login()`, `googleLogin()`, `logout()`, `refreshToken()`
- `apps/mobile/src/services/http-client.ts` — base `HttpClient` used by every `*.api.ts` module; auto-injects `Authorization` header, catches 401 → calls `refreshToken()` → retries. Composed into the `api` singleton in `services/api.ts`.

Migration: `20260621000000_add_google_auth` (`User.googleId String? @unique`, `passwordHash` made nullable).

## Key concepts
- **Second factor** — for an enrolled user a password yields a challenge, not tokens: [two-factor-authentication](features/two-factor-authentication.md).
- **JWT pair** — access token (`JWT_EXPIRES_IN`, 7 days in prod) + refresh token; refresh is transparent to the user via `HttpClient`.
- **Account context** — after auth, every account-scoped request carries an `X-Account-Id` header; `AccountContextGuard` resolves membership and injects `accountId` + `accountRole`.
- **6-digit code flows** — password reset (`forgot-password` → `reset-password`), email verification, and email change all send a random 6-digit code by email, store only its bcrypt hash plus an expiry on the user row, and compare with `bcrypt.compare`. `forgotPassword` rate-limits *before* the user lookup and always returns the same message, so neither timing nor response reveals whether an email is registered.
- **Email change** — `change-email/request` requires the current password and sends a code to the new address; `change-email/confirm` swaps the email and returns a fresh token pair (the old access token carries the old email).
- **Google sign-in (ABA-282)** — the client obtains a Google **ID token** via `expo-auth-session` (no native module) and posts it to `POST /auth/google`. `GoogleTokenVerifier` checks it against the audiences in `GOOGLE_OAUTH_CLIENT_IDS` (unset → 503 "not configured"), and `googleLogin` requires `email_verified === true`. Resolution order: by `googleId` → **auto-link by verified email** (sets `googleId`; a deactivated account is rejected and not linked; an account that was never verified is claimed through `claimUnverifiedForGoogle`, which also drops its password and pending codes — ABA-808) → otherwise create a verified, passwordless user (name and email from Google, language and currency from the client, default USD) plus a default account. The response has the same shape as `/auth/login`, built by `buildAuthResponse`.
- **Two client paths for Google** — web uses the generic `useAuthRequest` with `responseType: IdToken`; native opens a browser on a URL it builds itself, redirecting through the `https://ai-budget.pl/oauth/callback/` relay, which bounces the token to `budget://oauth` → `app/oauth.tsx`.
- **Admin auth** — the admin dashboard uses the same `POST /auth/login` endpoint but stores tokens in localStorage under `admin_token` / `admin_refresh_token`.

## Invariants
- **A passwordless account must never reach a bcrypt compare.** `login()` rejects a null `passwordHash` with "Use Google sign-in for this account", and `changeEmailRequest()` rejects it too — there is no password to verify, and `bcrypt.compare` against `null` would throw rather than fail cleanly.
- **The web Google request must carry a `nonce` (ABA-291).** Google's OpenID implicit flow requires one; the generic `useAuthRequest` (unlike `providers/Google`) does not add it, and without it web sign-in failed with `Error 400: invalid_request / GeneralOAuthFlow`. `useGoogleAuth` generates it once with `useMemo` and passes `extraParams: { nonce }`; the native path adds its own in `signInNative()`.
- **The relay URI keeps its trailing slash.** `/oauth/callback` (no slash) 301-redirects with a scheme downgrade, and the `#id_token` fragment is lost across that hop.
- **Auto-link only on a Google-verified email.** Linking on an unverified address would let anyone who controls a Google account with that address string take over the password account.
- **`app/oauth.tsx` must exist as a route.** expo-router's linking captures the `budget://oauth` deep link before `WebBrowser.openAuthSessionAsync` can, and an unregistered path renders "Unmatched route".
- **Acquisition fields are written in `googleLogin` too.** A Google signup never passes through `register()`/`verifyEmail()`, so omitting them there makes every Google signup read as unattributed.

- **A Google auto-link of a never-verified account drops its password ([ABA-808](https://github.com/micode-ai/ai-budget-assistant/issues/846)).** Anyone can register any address with a password of their choosing; it stays unverified and cannot log in. Marking it verified on the owner's Google sign-in while keeping that password would hand the account to whoever pre-registered it — including an `ADMIN_EMAILS` address with no account yet. An already verified account keeps its password.
- **Auth rate limits live in Redis ([ABA-808](https://github.com/micode-ai/ai-budget-assistant/issues/846)).** `checkRateLimit(bucket, key, max, failOpen)` counts through `CacheService.incrementWindow` under `auth:rl:<bucket>:<key>`, shared by every process and surviving deploys. Login (10 per e-mail, 50 per client IP per 15 min) fails OPEN on a Redis outage, so an outage cannot lock everyone out; the code checks (verify, reset, e-mail change) fail CLOSED, because an uncounted guess at a 6-digit code is the attack itself.

- **Every JWT carries `tv`, the user's `tokenVersion` ([ABA-809](https://github.com/micode-ai/ai-budget-assistant/issues/847)).** `JwtStrategy`, `refreshToken` and the admin socket reject a token whose `tv` differs from the row (`token-version.util.ts`). A password reset and an e-mail change increment the column, so every earlier session ends; e-mail change returns fresh tokens at the new version. A token without `tv` predates ABA-809 and reads as 0 — the column's default — which is why nobody was signed out by the deploy. Never issue a token without passing `user.tokenVersion` to `generateTokens`.
- **"Sign out of all other devices" ([ABA-979](https://github.com/micode-ai/ai-budget-assistant/issues/1020)) is one `tokenVersion` increment plus a fresh pair for the caller.** `POST /auth/logout-all` returns tokens signed at the NEW version (`UsersService.bumpTokenVersion` returns the row) — signing at the old version would log out the device that asked. The rate limit (`logout-all`, per user) fails CLOSED. The mobile row lives in `ProfileSettings`, which serves both the phone screen and the desktop pane, and stores the pair with `setTokens`. It does NOT touch OAuth connected-app / MCP tokens (own revoke list) or Telegram/WhatsApp/Slack links; the confirm copy says so. Restore credentials mint a session at the user's current `tokenVersion`, so they cannot resurrect a revoked token. A device list would need a device table that does not exist.

- **Changing the password from Settings (ABA-1047) checks the password before the second factor**, so a mistyped password never spends a recovery code. The hash, the `tokenVersion` bump, restore-credential removal and the clearing of pending reset and e-mail-change codes are one write (`setPasswordAndRevoke`). Its limit fails CLOSED (with a stolen session the route is a password oracle), and wrong input answers 400, because the clients read 401 as an expired session.
- **A Google-only account has no password to change**, so the card is hidden; "Forgot password" is how such a user sets one.

- **The sign-up form puts Google first and asks for the password once** ([ABA-1114](https://github.com/micode-ai/ai-budget-assistant/issues/1157)). `auth.googleTermsNote` stays beside the Google button: that path has no terms checkbox.
- **A new user's currency comes from the device, time zone first ([ABA-1104](https://github.com/micode-ai/ai-budget-assistant/issues/1147)).** `features/auth/deviceCurrency.ts` pre-selects it on the form and `googleLoginAction` sends it; before that every Google sign-up got USD. The zone beats the locale because a phone in Warsaw set to English (US) reports USD as its locale currency. What was picked on the form before tapping Google is parked in memory (`setSignupChoice`), since the native flow returns to `app/oauth.tsx`. A malformed referral code is dropped there: the API answers 400 and would block the sign-in itself.

## Known gaps
- The password-change limit is per 15 minutes with no daily cap, a session revocation leaves OAuth/MCP tokens alive, and the reset flow sends no "password changed" e-mail.
- A stranger can exhaust someone's password-reset quota (keyed by e-mail), and register's 409 and login's Google-only message reveal that an address is registered.
- `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` is read nowhere — native sign-in uses the web OAuth client through the relay.

## Cross-references
- Talks to: `mail` module — the code flows send through `MailService`
- Guards: all non-public API routes use `JwtAuthGuard` then `AccountContextGuard`

## History
ABA-282 (Google sign-in) · ABA-291 (web nonce) · ABA-389 (last-activity stamping moved into `JwtStrategy`) · ABA-464/465 ([restore credentials](features/restore-credentials.md)) · ABA-979 (sign out of all other devices) · ABA-1004 ([two-factor sign-in](features/two-factor-authentication.md)) · [ABA-1047](https://github.com/micode-ai/ai-budget-assistant/issues/1090) (change the password while signed in).
