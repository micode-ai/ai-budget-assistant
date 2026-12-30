# API Reference

Last updated: 2026-12-29

Base URL: `/api/v1`

A handful of routes are served **without** the `/api/v1` prefix because their URL is registered with a third party or handed to people outside the app. The authoritative list is `GLOBAL_PREFIX_EXCLUDED_ROUTES` in `apps/api/src/global-prefix-exclusions.ts`: the Stripe, Telegram, support-bot, WhatsApp and Slack webhooks (`/webhooks/stripe`, `/telegram/webhook`, `/support-telegram/webhook`, `/whatsapp/webhook`, `/slack/events`, `/slack/interactivity`), the Slack install flow (`/slack/install`, `/slack/oauth/callback`), three guest-page subtrees covered by wildcards — `/s/...` (receipt-split guest links), `/sl/...` (shopping-list guest links) and `/g/...` (shared-group guest pages) — and the public API platform: `/public/...` (`/public/v1/*`, `/public/docs/*`), `/oauth/token`, `/oauth/revoke`, `/oauth/register`, `/mcp` and the three `/.well-known/oauth-*` documents.

Guard vocabulary used below: **JWT** = `JwtAuthGuard`; **account context** = `AccountContextGuard` (needs `X-Account-Id`); **viewer-blocked** = `ViewerBlockGuard` (403 for the `viewer` role); **Pro** = `SubscriptionTierGuard` + `@RequireTier('pro')` (403 with `code: "TIER_REQUIRED"`); **AI-metered** = `AiUsageGuard` + `@TrackAiUsage(feature, cost)` (counts against the monthly AI quota).

All endpoints except authentication require a valid JWT token in the Authorization header:
```
Authorization: Bearer <access_token>
```

## Account Context

Most endpoints (expenses, budgets, categories, wallet, analytics, insights, sync) require an account context. Pass the account ID in a header:
```
X-Account-Id: <account-uuid>
```

`AccountContextGuard` checks that the authenticated user is a member of the specified account and sets `accountId`, `accountRole` and `monthAnchorDay` on the request. Without the header the user's default account is used; when that one is deleted or archived, another live account of the user is taken instead.

Errors are `403`: no membership, `code: "ACCOUNT_DELETED"` for a deleted account, and `code: "ACCOUNT_ARCHIVED"` for any request other than a read on an archived account.

**Account roles:**
| Role | Permissions |
|------|-------------|
| `owner` | Full access, manage members and invitations |
| `editor` | Create, read, update and delete expenses/budgets/categories |
| `viewer` | Read-only access |

---

## Authentication

### Register User

```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe"
}
```

Optional fields: `currencyCode`, `timezone`, `language`, `referralCode` (`^[A-Z0-9]{4,10}$`) and `acquisition` (`{ src?, loc?, lang?, plan?, referrerRaw? }` — first-touch attribution captured by the web/landing, see `docs/wiki/features/acquisition-tracking.md`). `name` is 2–100 characters; the password follows the rules under **Reset Password**. A default personal account is created with the user. `409` when the e-mail is taken, `400` when its domain has no mail server.

**Response** `201 Created`
```json
{
  "accessToken": "",
  "refreshToken": "",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "currencyCode": "USD",
    "defaultAccountId": "uuid",
    "isVerified": false,
    "themeMode": "system",
    "accentColor": null,
    "paymentMethod": null,
    "paymentHandle": null
  },
  "accounts": []
}
```

A new user is unverified: both tokens are empty strings and `accounts` is empty until the 6-digit code e-mailed at registration is confirmed via **Verify Email** below, which returns the real tokens.

### Login

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response** `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "currencyCode": "USD",
    "defaultAccountId": "uuid",
    "isVerified": true,
    "themeMode": "system",
    "accentColor": null,
    "paymentMethod": null,
    "paymentHandle": null
  },
  "accounts": [ { "id": "uuid", "name": "Personal", "type": "personal", "myRole": "owner" } ]
}
```

An unverified user gets `200` with empty tokens and `isVerified: false` (the app routes them to verification). A deactivated account, a wrong password, and a Google-only account (no password — "Use Google sign-in for this account") are `401`. The access token lives for `JWT_EXPIRES_IN` (default `7d`); the refresh token for 30 days.

When two-factor sign-in is on, a correct password returns `200` with `{ "twoFactorRequired": true, "challengeToken": "..." }` and no tokens; finish with `POST /auth/login/2fa` (see **Two-Factor Authentication** below).

**Rate limit:** 10 attempts per e-mail and 50 per IP address in 15 minutes, then `429`.

### Refresh Token

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response** `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Sliding session**: every refresh returns a **fresh** refresh token alongside the new access token, and the clients persist it, so a user active at least once per refresh-token lifetime (30 days) is never forced to log in again. Tokens are stateless JWTs, so the previous refresh token stays valid until its own expiry. They are revoked together: each carries the user's `tokenVersion`, and a password reset or change, an e-mail change, switching two-factor sign-in on or off, signing in with a recovery code and **Sign Out of Other Devices** all raise that version, which rejects every access and refresh token issued before. Also stamps the user's last-active time. `401` for an invalid token or an inactive user.

### Forgot Password

Request a password reset code. Always returns 200 regardless of whether the email exists (prevents email enumeration).

```http
POST /auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response** `200 OK`
```json
{
  "message": "If this email is registered, a reset code has been sent"
}
```

The code is valid for 30 minutes.

**Rate limit:** 3 requests per email per 15 minutes. Returns `429 Too Many Requests` if exceeded.

### Reset Password

Verify the 6-digit code and set a new password. Every session of the user ends; log in again with the new password.

```http
POST /auth/reset-password
Content-Type: application/json

{
  "email": "user@example.com",
  "code": "123456",
  "newPassword": "NewSecurePass1"
}
```

**Response** `200 OK`
```json
{
  "message": "Password reset successfully"
}
```

**Errors:**
- `400 Bad Request` — Invalid or expired code
- `429 Too Many Requests` — Max 5 verification attempts per email per 15 minutes

**Password requirements:** Minimum 8 characters, at least one uppercase letter, one lowercase letter, and one number.

### Verify Email

```http
POST /auth/verify-email
Content-Type: application/json

{ "email": "user@example.com", "code": "123456" }
```

Confirms the 6-digit code sent at registration and returns a full session so the user proceeds without logging in again.

**Response** `200 OK` — `{ "message": "Email verified successfully", "accessToken": "...", "refreshToken": "...", "user": { ... }, "accounts": [ ... ] }` (same `user` block as Login). The code is valid for 24 hours. `400` for an invalid or expired code, `429` after 10 attempts per e-mail in 15 minutes.

### Resend Verification Code

```http
POST /auth/resend-verification
Content-Type: application/json

{ "email": "user@example.com" }
```

**Response** `200 OK` — always `{ "message": "If this email is unverified, a new code has been sent" }`, whether or not the address is registered. At most 3 requests per address per 15 minutes, then `429`, also for an address that is not registered.

### Google Sign-In

```http
POST /auth/google
Content-Type: application/json

{
  "idToken": "<Google ID token>",
  "language": "pl",
  "currencyCode": "PLN",
  "referralCode": "ABCD12",
  "acquisition": { "src": "landing", "lang": "pl" }
}
```

Public. The client obtains a Google **ID token** (mobile and web via `expo-auth-session`) and the server verifies it (`GoogleTokenVerifier`, audiences from `GOOGLE_OAUTH_CLIENT_IDS`, `email_verified` required). Resolution: by `googleId` → auto-link by verified e-mail (a deactivated account is rejected, not linked; an account that never verified its e-mail becomes verified and loses its password) → otherwise a new verified, passwordless user plus default account. Only `idToken` is required. Details: `docs/wiki/auth.md`.

**Response** `200 OK` — same shape as Login. Google sign-in never asks for the second factor.

### Change Email

Both steps are JWT-guarded.

```http
POST /auth/change-email/request
Authorization: Bearer <token>
Content-Type: application/json

{ "newEmail": "new@example.com", "currentPassword": "securePassword123" }
```

Sends a 6-digit code to the new address. **Response** `200 OK` — `{ "message": "Verification code sent to new email address" }`. The code is valid for 30 minutes. `400` for a wrong password, the same address or a Google-only account (no password), `409` when the new address is taken, `429` after 3 requests in 15 minutes.

```http
POST /auth/change-email/confirm
Authorization: Bearer <token>
Content-Type: application/json

{ "code": "123456" }
```

**Response** `200 OK` — `{ "message": "Email changed successfully", "accessToken": "...", "refreshToken": "..." }` (fresh tokens for this device; every other session ends). `400` for an invalid or expired code, `429` after 5 attempts in 15 minutes.

### Change Password

```http
POST /auth/change-password
Authorization: Bearer <token>
Content-Type: application/json

{ "currentPassword": "securePassword123", "newPassword": "NewSecurePass1", "code": "123456" }
```

`code` (an authenticator or recovery code) is needed only when two-factor sign-in is on. Ends every other session and e-mails the user a notice.

**Response** `200 OK` — `{ "accessToken": "...", "refreshToken": "..." }`, a fresh pair for this device.

Wrong input is `400`, not `401`, with a `code`: `CHANGE_PASSWORD_WRONG`, `CHANGE_PASSWORD_SAME`, `CHANGE_PASSWORD_NO_PASSWORD` (Google-only account), `CHANGE_PASSWORD_CODE_REQUIRED` or `TWO_FACTOR_INVALID_CODE`. `429` after 5 attempts in 15 minutes.

### Sign Out of Other Devices

```http
POST /auth/logout-all
Authorization: Bearer <token>
```

Rejects every token issued before and deletes the restore credentials. Connected apps and bot links stay. `429` after 5 calls in 15 minutes.

**Response** `200 OK` — `{ "message": "Signed out of all other devices", "accessToken": "...", "refreshToken": "..." }`, a fresh pair for this device.

### Two-Factor Authentication

Codes from an authenticator app (TOTP) as a second step of password sign-in. `code` accepts a 6-digit code or, everywhere except `enable`, a one-time recovery code. Setup needs `TOTP_ENC_KEY` on the server. Details: `docs/wiki/features/two-factor-authentication.md`.

| Method | Path | Body | Response `200 OK` |
|--------|------|------|-------------------|
| `GET` | `/auth/2fa` | — | `{ "enabled", "available", "hasPassword", "recoveryCodesLeft" }` (`available` is `false` without the server key) |
| `POST` | `/auth/2fa/setup` | `{ "password" }` | `{ "secret", "otpauthUri" }`; two-factor sign-in stays off until `enable` |
| `POST` | `/auth/2fa/enable` | `{ "code" }` | `{ "recoveryCodes": [...], "accessToken", "refreshToken" }`; the recovery codes are shown only this once |
| `POST` | `/auth/2fa/disable` | `{ "code" }` | `{ "accessToken", "refreshToken" }` |
| `POST` | `/auth/login/2fa` | `{ "challengeToken", "code" }` | Same shape as Login plus `recoveryCodeUsed` and `recoveryCodesLeft` |

All are JWT-guarded except `POST /auth/login/2fa`, which is public: `challengeToken` comes from Login and lives 5 minutes. `enable`, `disable` and a sign-in with a recovery code end every other session.

**Errors** carry a `code`: `TWO_FACTOR_NO_PASSWORD`, `TWO_FACTOR_WRONG_PASSWORD`, `TWO_FACTOR_NOT_PENDING`, `TWO_FACTOR_NOT_ENABLED` and `TWO_FACTOR_INVALID_CODE` (`400`; the last is `401` at `/auth/login/2fa`), `TWO_FACTOR_CHALLENGE_EXPIRED` (`401`), `TWO_FACTOR_ALREADY_ENABLED` (`409`), `TWO_FACTOR_UNAVAILABLE` (`503`). `429` after 5 wrong codes in 15 minutes or 30 in a day, and after 5 password attempts at `setup` in 15 minutes.

### Restore Credentials (Android session restore)

A WebAuthn credential that lets a signed-in session survive an Android device transfer (Google Play requirement). Registration is JWT-guarded; the sign-in ceremony is public because the restored device has no token yet. `503` when the relying party is not configured. Details: `docs/wiki/features/restore-credentials.md`.

```http
GET /auth/restore/register/options
Authorization: Bearer <token>
```
Returns WebAuthn `PublicKeyCredentialCreationOptionsJSON` (from `@simplewebauthn/server`).

```http
POST /auth/restore/register
Authorization: Bearer <token>
Content-Type: application/json

{ "response": { /* RegistrationResponseJSON */ } }
```
**Response** `201 Created` — `{ "ok": true }`. `401` if no registration is pending or verification fails.

```http
DELETE /auth/restore
Authorization: Bearer <token>
```
Deletes the caller's restore credential (sign-out cleanup; works even when the relying party is not configured).

```http
GET /auth/restore/options
```
Public, throttled 20/min per IP. Returns `PublicKeyCredentialRequestOptionsJSON`.

```http
POST /auth/restore
Content-Type: application/json

{ "response": { /* AuthenticationResponseJSON */ } }
```
Public, throttled 10/min per IP. **Response** `201 Created` — same shape as Login. `401` for an unknown/expired challenge, an unknown credential, a failed assertion, or a deactivated/unverified user.

---

## Users

### Get Current User

```http
GET /users/me
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "currencyCode": "USD",
  "timezone": "UTC",
  "aiResponseMode": "balanced",
  "aiModel": "balanced",
  "contributeCommunityPrices": false,
  "themeMode": "system",
  "accentColor": null,
  "paymentMethod": null,
  "paymentHandle": null,
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ],
  "inflationCountry": null,
  "leafletConsentNoticeAt": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "isAdmin": false
}
```

`paymentMethods` is the ordered list (by `sortOrder`) a friend's [Receipt Splitting](#receipt-splitting) guest link offers as payment options; empty when the user hasn't set any up. See **Replace Payment Methods** below for how it's written. `paymentMethod`/`paymentHandle` is the older single pair. `leafletConsentNoticeAt` is when the user saw the promo-leaflet notice.

### Update Profile

```http
PATCH /users/me
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "John Smith",
  "currencyCode": "EUR",
  "timezone": "Europe/London",
  "language": "en",
  "themeMode": "dark",
  "accentColor": "#FF8A00",
  "contributeCommunityPrices": true,
  "inflationCountry": "PL"
}
```

All fields optional: `name`, `currencyCode`, `timezone`, `language`, `contributeCommunityPrices`, `themeMode` (`light`, `dark`, `system`), `accentColor` (`#RRGGBB`, `null` resets it), `paymentMethod`/`paymentHandle` (legacy single pair — prefer **Replace Payment Methods**), `inflationCountry` (country for [Real Salary](#real-salary), `null` = guess from the timezone), `leafletConsentNoticeAt` (only the string `"now"`; the server sets the time, as it also does when `contributeCommunityPrices` is `true`). An invalid value is `400`; any other key is ignored. Notification toggles are **not** here — they live on `PATCH /users/me/notification-preferences` (see [Alerts](#alerts)).

**Response** `200 OK` — the updated profile: the fields above plus `id` and `email`, without `language`.

### Update AI Response Mode

```http
PATCH /users/me/ai-response-mode
Authorization: Bearer <token>
Content-Type: application/json

{
  "mode": "balanced"
}
```

**Mode values**: `simple`, `balanced`, `expert`

**Response** `200 OK`
```json
{ "success": true, "mode": "balanced" }
```

### Update AI Model

```http
PATCH /users/me/ai-model
Authorization: Bearer <token>
Content-Type: application/json

{
  "model": "fast"
}
```

**Model values**: `fast`, `balanced`, `quality`

| Value | OpenAI Model | Max Tokens | Cost Multiplier |
|-------|-------------|-----------|-----------------|
| `fast` | `gpt-6-luna` | 1500 | ×0.75 |
| `balanced` | `gpt-6-luna` | 2000 | ×1.0 |
| `quality` | `gpt-6-sol` | 3000 | ×1.5 |

**Response** `200 OK`
```json
{ "success": true, "model": "fast" }
```

### Replace Payment Methods

```http
PUT /users/me/payment-methods
Authorization: Bearer <token>
Content-Type: application/json

{
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ]
}
```

Replaces the caller's entire payment-method list in one atomic call — at most 5 entries, one per `method` (`blik`, `revolut`, `paypal`, `cash`, `other`; a duplicate method in the array is rejected with `400`), each `handle` validated against the same handle format used by the trip-wallet payment settings. An empty array is valid and clears the list. Also clears the legacy `paymentMethod`/`paymentHandle` pair on the user in the same transaction, so a value set before this endpoint existed can never resurface once the list has been saved (even saved empty).

This is what a [Receipt Splitting](#receipt-splitting) guest link resolves first, at the moment the guest opens it, when deciding which pay button(s) to show — so changing it here also fixes links already sent out.

**Response** `200 OK`
```json
{
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ]
}
```

### Update Push Token

```http
PATCH /users/me/push-token
Authorization: Bearer <token>
Content-Type: application/json

{ "pushToken": "ExponentPushToken[...]" }
```

`null` clears it. **Response** `200 OK` — `{ "success": true }`.

### Record Acquisition Source

```http
PATCH /users/me/acquisition
Authorization: Bearer <token>
Content-Type: application/json

{ "src": "referral", "loc": "hero", "lang": "pl", "plan": "pro", "referrerRaw": "https://..." }
```

First-touch attribution for a user who has none yet (all fields optional). Once a source is stored, later calls change nothing. **Response** `204 No Content`. See `docs/wiki/features/acquisition-tracking.md`.

### Search Users

```http
GET /users/search?q=anna
Authorization: Bearer <token>
```

Finds active users (never the caller) by name or e-mail substring, case-insensitive, for inviting them to an account. Fewer than 2 characters returns `[]`. Throttled 20/min.

**Response** `200 OK` — up to 20 `{ "id", "name", "email" }` rows. See `docs/wiki/features/invite-by-search.md`.

### Voice Digest Settings

The weekly voice digest — a short spoken summary of the week sent to a linked bot (Telegram, WhatsApp or Slack). User-level: **no** `X-Account-Id` needed. Details: `docs/wiki/features/voice-digest.md`.

```http
GET /users/me/voice-digest
Authorization: Bearer <token>
```

**Response** `200 OK` — `VoiceDigestSettings` (`packages/shared-types/src/dto/voice-digest.ts`):
```json
{
  "enabled": true,
  "day": 0,
  "hour": 19,
  "channel": "telegram",
  "availableChannels": ["telegram", "slack"],
  "whatsappAvailable": false
}
```

`day` is 0 = Sunday … 6 = Saturday and `hour` 0–23, both in the user's own timezone. `availableChannels` lists only the bots the user has linked; `channel` is `null` when the stored one is no longer linked. `whatsappAvailable` is `false` until WhatsApp is linked **and** `WHATSAPP_DIGEST_TEMPLATE` is configured.

```http
PATCH /users/me/voice-digest
Authorization: Bearer <token>
Content-Type: application/json

{ "enabled": true, "day": 5, "hour": 18, "channel": "slack" }
```

All fields optional. `400` when `channel` is not linked, when WhatsApp is chosen before its template is configured, or when enabling with no deliverable channel (with no `channel` given, the first deliverable linked one is picked). **Response** `200 OK` — the updated settings.

### Export All My Data

```http
GET /users/me/export?includeReceipts=true
Authorization: Bearer <token>
```

One ZIP with everything the server holds about the caller, across every account; no `X-Account-Id`. It contains `README.txt`, `profile.json`, `user-data.json`, `transactions.csv` and `accounts/<name>_<id>/backup.json` per account. Accounts the caller owns are exported whole, other accounts only with the caller's own entries. `includeReceipts=true` adds receipt images and attached files, up to 100 MB; past that the archive holds `export-incomplete.txt`. Details: `docs/wiki/features/data-export.md`.

**Response** `200 OK` — `application/zip`, streamed as `ai-budget-export_<date>.zip`. `429` with `code: "EXPORT_BUSY"` while another export runs, or `"EXPORT_RATE_LIMITED"` after 5 exports in an hour.

### Delete Account

```http
DELETE /users/me
Authorization: Bearer <token>
```

Deactivates the caller's user; every token stops working. The accounts and their data are kept. Shared groups the user owned pass to another member, and the user's support conversation is deleted. **Response** `200 OK` — `{ "success": true }`.

---

## Notifications

The caller's notification history: the push notifications sent to them, across all their accounts. JWT only — no `X-Account-Id`, and viewers may mark entries read. Details: `docs/wiki/features/notification-history.md`.

### List Notifications

```http
GET /notifications
Authorization: Bearer <token>
```

**Response** `200 OK` — `UserNotificationListResponse` (`packages/shared-types/src/entities/notification.ts`):
```json
{
  "items": [
    {
      "id": "uuid",
      "type": "budget_alert",
      "title": "Budget alert",
      "body": "Food: 80% of the limit is used",
      "data": { "type": "budget_alert", "budgetId": "uuid" },
      "accountId": "uuid",
      "readAt": null,
      "createdAt": "2024-01-15T12:35:00.000Z"
    }
  ],
  "unreadCount": 1
}
```

The newest 100 entries of the last 60 days. `type` and `accountId` may be `null`; `data` decides where a tap leads. Entries of an account or a shared group the caller can no longer open, and of another member's private expense, are left out. Tracking reminders, anomaly alerts and account invitations are not recorded here: alerts and invitations have their own lists.

### Mark Notifications Read

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/notifications/:id/read` | Mark one of the caller's entries read; an unknown id changes nothing |
| `POST` | `/notifications/read-all` | Mark all of the caller's entries read |

**Response** `201 Created` — `{ "success": true }`.

---

## Accounts

### Create Account

```http
POST /accounts
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Family Budget",
  "type": "shared",
  "currencyCode": "USD",
  "icon": "family"
}
```

**Type values**: `personal`, `business`, `shared`, `investment`, `trip`. Only `name` and `type` are required; `currencyCode` defaults to `USD`. A `trip` also needs `tripEndDate` and may have `tripStartDate` (default today).

`409` when the user already owns a live `personal`, `business` or `investment` account (one of each). `403` at the plan's limit of owned accounts: Free 3, Pro 5, Business unlimited; deleted and archived accounts do not count. Every type except `investment` starts with the default categories.

**Response** `201 Created`
```json
{
  "id": "uuid",
  "name": "Family Budget",
  "type": "shared",
  "currencyCode": "USD",
  "ownerId": "user-uuid",
  "icon": "family",
  "isActive": true,
  "createdAt": "2024-01-15T10:30:00Z"
}
```

### List Accounts

```http
GET /accounts
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "name": "Personal",
    "type": "personal",
    "currencyCode": "USD",
    "ownerId": "user-uuid",
    "icon": null,
    "isActive": true,
    "monthAnchorDay": null,
    "fixedCategoryIds": [],
    "createdAt": "2024-01-15T10:30:00.000Z",
    "myRole": "owner"
  }
]
```

Each row is the whole account (the example is shortened) plus the caller's role in `myRole`. Deleted and archived accounts are left out; a closed trip stays in the list.

### Get Account

```http
GET /accounts/:id
Authorization: Bearer <token>
```

The account with `myRole` and `members` (each with `user: { id, name, email }`). `404` when the caller is not a member.

### Update Account

```http
PATCH /accounts/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Name",
  "icon": "wallet",
  "monthAnchorDay": 10
}
```

**Owner-only**; `403` with `code: "ACCOUNT_ARCHIVED"` on an archived account. Fields, all optional: `name`, `currencyCode`, `icon`, `monthAnchorDay`. `monthAnchorDay` (1..31, or explicit `null` to reset) shifts the account's "financial month" for budget periods — e.g. `10` makes a budget's monthly period run the 10th to the 9th instead of the 1st to the last day. `null`/omitted means the calendar month. Setting it is retroactive: it re-buckets budget history for past periods too without changing any expense/income data. Anchor days above what a given month has (e.g. 31 in February) clamp to that month's last day. Besides budgets, the server uses it for Safe-to-Spend, the bills checklist, the month-end close-out, month stories, Fat Finder and Wrapped, the monthly digest and the AI chat. See `docs/wiki/features/budgets.md`.

### Mark a Category as a Fixed Cost

```http
PUT /accounts/:id/fixed-categories
Authorization: Bearer <token>
Content-Type: application/json

{ "categoryId": "uuid", "fixed": true }
```

Editors and the owner. Marks (`true`) or unmarks (`false`) one expense category as a fixed cost for this account. `categoryId` is a server id or a `clientId`; `404` when the account cannot see such a category. **Response** `200 OK` — `{ "fixedCategoryIds": ["uuid"] }`, which holds both ids of a category that has two.

### Delete Account

```http
DELETE /accounts/:id
Authorization: Bearer <token>
```

Owner-only. The account is closed to everyone but can be restored for 30 days; `400` for the caller's default account. Members are notified and connected apps lose access. See `docs/wiki/features/account-restore.md`.

**Response** `200 OK` — `{ "success": true }`

### Restore a Deleted Account

```http
GET /accounts/deleted
Authorization: Bearer <token>
```

Accounts the caller owned and deleted in the last 30 days, newest deletion first: `[{ "id", "name", "type", "icon", "currencyCode", "deletedAt", "restorableUntil", "daysLeft" }]`.

```http
GET /accounts/removed
Authorization: Bearer <token>
```

Accounts another owner deleted while the caller was a member, so the app can say why one disappeared: `[{ "id", "name", "ownerName", "restorableUntil" }]`.

```http
POST /accounts/:id/restore
Authorization: Bearer <token>
```

Owner-only. Brings the account back with its members; access of connected apps stays revoked. `404` once the 30 days are over, `403` and `409` by the same limits as creating an account. **Response** `201 Created` — the account.

### Archive an Account

An archived account is read-only and leaves the main list and every picker. Both writes are owner-only. See `docs/wiki/features/account-archive.md`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/accounts/archived` | Archived accounts the caller is a member of, in the shape of **List Accounts** |
| `POST` | `/accounts/:id/archive` | Archive. `400` for the caller's default account and for a trip, which has **Archive Trip** below |
| `POST` | `/accounts/:id/unarchive` | Make it live again; `403` and `409` by the same limits as creating an account. Subscription renewals missed meanwhile are skipped, not charged |

**Response** to the writes `201 Created` — `{ "success": true }`.

### Transfer Ownership

The owner offers the account to another member, and nothing changes until that member accepts. An offer lives 14 days; a new one replaces the previous. See `docs/wiki/features/account-ownership-transfer.md`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/accounts/ownership-transfers` | Open offers the caller made or received: `[{ "accountId", "accountName", "fromUserId", "fromUserName", "toUserId", "toUserName", "expiresAt" }]` |
| `POST` | `/accounts/:id/ownership-transfer` | Owner. Body `{ "memberId": "<member row id>" }` |
| `DELETE` | `/accounts/:id/ownership-transfer` | The owner cancels the offer, or the recipient declines it |
| `POST` | `/accounts/:id/ownership-transfer/accept` | The recipient becomes the owner and the previous owner an editor |

**Response** to the writes — `{ "success": true }` (`201` for `POST`, `200` for `DELETE`).

**Errors** carry a `code`: `TRANSFER_NOT_ALLOWED` (`400` — a personal, archived or deleted account, or a member who cannot sign in), `TRANSFER_NEEDS_KEY` (`400` — the member lacks the key of an encrypted account), `TRANSFER_GONE` (`409` — the offer is closed or expired), `TRANSFER_ACCOUNT_LIMIT` and `TRANSFER_TYPE_TAKEN` (`409` — the recipient has no room for the account).

### Create Invitation

```http
POST /accounts/:id/invitations
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "friend@example.com",
  "role": "editor",
  "expiresInDays": 7
}
```

Owner-only. All fields are optional: `email` sends the code by e-mail, `invitedUserId` (from **Search Users**) sends a push, and without either the code is yours to pass on. `role` is `editor` (default) or `viewer`; `expiresInDays` is 1–30 (default 7).

`400` for a personal or archived account, `409` when the person is already a member, `403` at the member limit of the owner's plan: Free 1 (the owner alone), Pro 5, Business unlimited.

**Response** `201 Created`
```json
{
  "id": "uuid",
  "inviteCode": "a1b2c3d4",
  "role": "editor",
  "status": "pending",
  "expiresAt": "2024-01-22T10:30:00Z"
}
```

### List Invitations

```http
GET /accounts/:id/invitations
Authorization: Bearer <token>
```

Owner-only. The account's pending invitations, newest first.

### Cancel Invitation

```http
DELETE /accounts/:id/invitations/:invitationId
Authorization: Bearer <token>
```

Owner-only. **Response** `200 OK` — the invitation, now with `status: "expired"`. `404` when it is no longer pending.

### Accept Invitation

```http
POST /accounts/invitations/accept
Authorization: Bearer <token>
Content-Type: application/json

{
  "inviteCode": "a1b2c3d4"
}
```

**Response** `201 Created` — `{ "member": {...}, "account": {...} }`. `404` for an unknown code, `400` when it is used, expired or the account is archived, `409` when the caller is already a member.

### Decline Invitation

```http
POST /accounts/invitations/decline
Authorization: Bearer <token>
Content-Type: application/json

{
  "inviteCode": "a1b2c3d4"
}
```

**Response** `201 Created` — the invitation, now with `status: "declined"`. `404` when no pending invitation has this code.

### List Members

```http
GET /accounts/:id/members
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
[
  {
    "id": "member-uuid",
    "userId": "user-uuid",
    "role": "owner",
    "joinedAt": "2024-01-01T00:00:00Z",
    "user": {
      "id": "user-uuid",
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
]
```

### Update Member Role

```http
PATCH /accounts/:id/members/:memberId
Authorization: Bearer <token>
Content-Type: application/json

{
  "role": "viewer"
}
```

Owner-only. `role` is `editor` or `viewer`; the owner's own role changes only through **Transfer Ownership** (`400` here).

### Remove Member

```http
DELETE /accounts/:id/members/:memberId
Authorization: Bearer <token>
```

Owner-only; the owner cannot be removed (`400`). On an encrypted account the member's key is deleted too and `keyRotationNeeded` is set. **Response** `200 OK` — `{ "success": true }`.

### Leave Account

```http
POST /accounts/:id/leave
Authorization: Bearer <token>
```

`400` for the owner, who must transfer the ownership or delete the account. **Response** `201 Created` — `{ "success": true }`.

### My Pending Invitations

```http
GET /accounts/invitations/mine
Authorization: Bearer <token>
```

Pending invitations addressed to the caller, by user id or by e-mail, newest first: `[{ "id", "accountId", "accountName", "accountType", "inviterName", "role", "createdAt" }]`. Expired invitations and those to a deleted account are left out; answering one is `400`.

### Respond to Invitation

```http
PATCH /accounts/invitations/:id/respond
Authorization: Bearer <token>
Content-Type: application/json

{ "action": "accept" }
```

`action` is `accept` or `decline`. The invitation must be addressed to the caller (`403` otherwise) and not expired (`400`); accepting an invitation to an archived account is `400`. **Response** `200 OK` — on accept `{ "member", "account" }`, on decline the invitation.

### Update My Payment Info (trip wallet)

```http
PATCH /accounts/:id/members/me/payment-info
Authorization: Bearer <token>
Content-Type: application/json

{ "paymentMethod": "blik", "paymentHandle": "+48 600 100 200" }
```

The caller's own per-account payment details used by trip settle-up. `paymentMethod`: `blik`, `revolut`, `paypal`, `cash`, `other`; `paymentHandle` matches `^[A-Za-z0-9+ ._-]{1,50}$`. **Response** `200 OK` — the saved pair.

### Archive Trip

```http
PATCH /accounts/:id/archive-trip
Authorization: Bearer <token>
Content-Type: application/json

{ "force": false }
```

Owner only (`403` otherwise). Closes a `trip` account: its expenses can no longer be added, edited, deleted or moved (`403`). `400` while settle-up transactions are still unconfirmed unless `force: true`. See `docs/wiki/features/trip-wallet.md`.

### Trip Settle-Up

JWT + account context. The account id is always taken from the guard-validated `X-Account-Id`, never from the `:id` path segment.

```http
GET /accounts/:id/settle-up
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `SettleUpResponse` (`packages/shared-types/src/dto/expense.ts`):
```json
{
  "balances": [ { "userId": "uuid", "userName": "Anna", "netAmount": -42.50 } ],
  "suggestedTransfers": [ { "fromUserId": "uuid-a", "toUserId": "uuid-b", "amount": 42.50 } ],
  "currencyCode": "EUR",
  "fxApproximate": false,
  "pendingTransactions": []
}
```

`netAmount` is in the account currency — positive = is owed, negative = owes.

```http
POST /accounts/:id/settle-up/pay
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "fromUserId": "uuid-a", "toUserId": "uuid-b", "amount": 42.50 }
```

`fromUserId` must be the caller (`403`), and the payment must match one of `suggestedTransfers` (`400`). Blocked by `TripArchivedGuard` once the trip is archived (allowed while `settling`). **Response** `201 Created` — `{ "transactionId", "paymentLink", "manualInstructions", "paymentHandle" }` (`paymentLink` is a Revolut/PayPal deep link when the receiver has one; `manualInstructions` is `true` for BLIK).

```http
PATCH /accounts/:id/settle-up/:txnId/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Only the receiving member can confirm. Deliberately not archive-guarded, so an in-flight payment on a force-archived trip can still be confirmed.

```http
GET /accounts/:id/settle-up/recap
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The trip in figures, for the whole group and never per member; `400` until the trip has ended. **Response** `200 OK` — `TripRecap` (`packages/shared-types/src/dto/expense.ts`): `{ "currencyCode", "fxApproximate", "total", "memberCount", "dayCount", "perPerson", "perPersonPerDay", "biggestDay": { "date", "amount" }, "topCategories": [{ "name", "amount", "percent" }], "expenseCount" }`. See `docs/wiki/features/trip-recap.md`.

```http
GET /trip-budget-estimate?days=7&travellers=2
Authorization: Bearer <token>
```

A budget for a new trip, from the median daily cost per person of the caller's finished trips, in the caller's currency. JWT only. `days` (1–365) and `travellers` (1–50) are required; `accountIds` (comma-separated) narrows the trips used. **Response** `200 OK` — `TripBudgetEstimate`: `{ "available": false }` without a usable trip, otherwise `{ "available": true, "currencyCode", "basedOnTrips", "confidence", "perPersonPerDay", "total", "days", "travellers", "fxApproximate", "categories" }`, with `confidence` `low` for a single trip and `ok` for more.

---

## Expenses

All expense endpoints require `X-Account-Id` header. Every write is viewer-blocked, and `:id` accepts the server id or the device's `clientId`. On an archived trip, writes to the expense itself and its documents are `403`.

Amounts, quantities and coordinates in stored rows come back as **strings** (`"29.99"`), and dates as ISO 8601 date-times. Another member's private expense comes back with its details hidden, and changing it is refused; see `docs/wiki/features/private-expense.md`.

### List Expenses

```http
GET /expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 | Filter from date |
| `endDate` | ISO 8601 | Filter to date |
| `categoryId` | UUID | Filter by category |
| `search` | string | Text in the description or notes |
| `isDebt` | boolean | Only debts (`true`) or no debts (`false`) |
| `isDebtRepayment` | boolean | The same for debt repayments |
| `page` | number | Page number, from 1 (default: 1) |
| `limit` | number | Rows per page, 1–10000 (default: 20) |

**Response** `200 OK`
```json
{
  "data": [
    {
      "id": "uuid",
      "clientId": "client-uuid",
      "categoryId": "uuid",
      "amount": "29.99",
      "discountAmount": null,
      "currencyCode": "USD",
      "description": "Lunch at restaurant",
      "date": "2024-01-15T00:00:00.000Z",
      "time": "12:30",
      "locationLat": "40.7128",
      "locationLng": "-74.006",
      "locationName": "Whole Foods, 123 Main St",
      "notes": "Business lunch",
      "receiptUrl": null,
      "isRecurring": false,
      "source": "manual",
      "syncVersion": 1,
      "createdAt": "2024-01-15T12:35:00Z",
      "category": {
        "id": "uuid",
        "name": "Food & Dining",
        "icon": "utensils",
        "color": "#FF6B6B"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

Newest first. The example is shortened: a row also carries the other fields of **Create Expense** (never the receipt image), and `items`, `expenseTags`, `expenseChildren`, `categorySplits`, `projectExpenses`, `createdByUserName` and `createdByApp`. An unknown query parameter is `400`; `source` is accepted but does not filter.

### Create Expense

```http
POST /expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "categoryId": "uuid",
  "amount": 29.99,
  "discountAmount": 5.00,
  "currencyCode": "USD",
  "description": "Lunch at restaurant",
  "date": "2024-01-15",
  "time": "12:30",
  "location": { "lat": 40.7128, "lng": -74.0060, "name": "Whole Foods, 123 Main St" },
  "notes": "Business lunch",
  "isRecurring": false,
  "source": "manual",
  "tagIds": ["tag-uuid-1", "tag-uuid-2"]
}
```

**Required:** `localId` (a UUID made by the client, stored as `clientId`), `amount` (≥ 0), `currencyCode`, `date` and `source`. Sending the same `localId` again updates that expense instead of adding a second one. Tags the server does not know are skipped.

**Other optional fields** (`CreateExpenseDto`, `apps/api/src/modules/expenses/dto/index.ts`):

| Fields | Meaning |
|--------|---------|
| `merchant`, `projectId`, `categoryName` | `categoryName` is used only when `categoryId` does not resolve |
| `depositAmount`, `tipAmount` | Bottle deposit and tip, both included in `amount` |
| `paymentMethod`, `paymentCard` | `cash`, `card`, `transfer` or `other`; a card label up to 40 characters |
| `items`, `splits` | Receipt lines and category splits |
| `receiptImageBase64`, `receiptMimeType`, `receiptImageParts` | The receipt photo and up to 3 further parts of a long receipt |
| `isRecurring`, `recurringId`, `recurringPeriod`, `recurringEndsOn` | A repeating expense and its last day |
| `isDebt`, `isDebtRepayment`, `debtContactName`, `debtDueDate`, `relatedDebtIncomeId` | Debts, see [Debts](#debts) |
| `isPrivate`, `privateUntil`, `isCleared`, `worthIt` | Hidden from other members, matched with the bank, "worth it?" rating |
| `paidByUserId`, `splitType`, `shares` | Who paid for a trip expense and how it is shared |
| `mergeWithExpenseId`, `externalRef`, `scanAttestation` | A bank-captured expense this receipt replaces, the bank's reference, the scan token |
| `encryptedPayload`, `encryptionKeyVersion` | End-to-end encryption |

**Receipt fingerprint:** `receiptFingerprint` (optional, 64-char lowercase SHA-256 hex, returned by [Scan Receipt](#scan-receipt)) is stored so a later upload of the same file is flagged before OCR — see [Receipt Duplicate Check](#receipt-duplicate-check).

**Location:** `location` is an optional `{ lat, lng, name? }` object (persisted as the flat `locationLat`/`locationLng`/`locationName` columns returned by read endpoints). On `PATCH /expenses/:id`, send `"location": null` to clear it. It is set automatically from a scanned receipt's store address (see [Scan Receipt](#scan-receipt)) or, when the user opts in, from the device's GPS at creation time.

**Response** `201 Created`

### Get Single Expense

```http
GET /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Update Expense

```http
PATCH /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 35.50,
  "description": "Lunch at Italian restaurant"
}
```

All fields are optional, and what is left out does not change. `tagIds` replaces the whole tag set. `localId`, `source`, `items`, `splits`, `categoryName` and the receipt fields are not accepted (`400`): lines, splits and images have their own routes. A changed amount re-derives the category split from the receipt lines. **Response** `200 OK` — the expense.

### Delete Expense

```http
DELETE /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft delete. **Response** `200 OK` — `{ "success": true }`

### Bulk Update Expenses

Bulk update or soft-delete multiple expenses in one call. Powers the mobile multi-select bulk delete / recategorize / tag / project actions.

```http
PATCH /expenses/bulk
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "ids": ["uuid-1", "uuid-2"],
  "categoryId": "uuid",
  "tagIds": ["tag-uuid-1"],
  "projectId": "uuid",
  "isDeleted": false
}
```

**Guards:** `JwtAuthGuard` + `AccountContextGuard` + `ViewerBlockGuard` + `TripArchivedGuard`.

**Body** (`BulkUpdateExpensesDto`)
| Field | Type | Description |
|-------|------|-------------|
| `ids` | string[] | Required. 1–500 expense identifiers. |
| `categoryId` | string \| null | Optional. Reassign category; `null` clears it. |
| `tagIds` | string[] | Optional. Tags to append to each expense. |
| `projectId` | string \| null | Optional. Move to this project; `null` removes the expenses from their project. `404` when the project is unknown. |
| `isDeleted` | boolean | Optional. When `true`, soft-deletes the expenses (overrides the other fields). |

**Behaviour:** Ids that do not belong to the account, and other members' private expenses, are skipped. When `isDeleted: true`, the matched expenses are soft-deleted; otherwise the supplied fields are applied (tags are appended, not replaced). A category that does not resolve changes nothing.

**Note:** `ids`, `tagIds` and `projectId` may be **server PKs or the mobile's local `clientId`s** (offline-first). The service resolves both via `OR: [{ id }, { clientId }]`, so synced and unsynced rows are matched alike.

**Response** `200 OK`
```json
{ "updated": 2 }
```

### Mark Expenses as Checked

```http
PATCH /expenses/cleared
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "ids": ["uuid-1", "uuid-2"], "cleared": true }
```

Sets or removes the "matched with my bank" mark on exactly these expenses. Viewer-blocked and archive-guarded. Up to 5000 ids (server ids or `clientId`s); `cleared` defaults to `true`. Planned expenses are skipped. See `docs/wiki/features/transaction-cleared-mark.md`.

**Response** `200 OK` — `{ "updated": 2 }`, the number of expenses whose mark changed.

### Expense Items

#### List Items

```http
GET /expenses/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "description": "Organic Apples",
    "quantity": "2",
    "unitPrice": "3.99",
    "totalPrice": "7.98",
    "lineDiscount": "0",
    "sortOrder": 0
  }
]
```

#### Create Item

```http
POST /expenses/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Almond Milk",
  "quantity": 1,
  "unitPrice": 4.49,
  "totalPrice": 4.49,
  "lineDiscount": 0.50,
  "sortOrder": 1
}
```

`lineDiscount` (optional, ≥ 0, also accepted on update) is the discount printed against that line; receipt splitting scales shares by it. When the lines' discounts add up to more than the receipt's `discountAmount`, that is raised to match.

`expenseAmount` (optional, ≥ 0, on create and update) is the expense's new total after this change, written in the same transaction as the line. Without it the expense's amount stays as it is. Every line change re-derives the category split. **Response** `201 Created` — the item.

#### Update Item

```http
PATCH /expenses/:id/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "quantity": 2,
  "totalPrice": 8.98
}
```

#### Delete Item

```http
DELETE /expenses/:id/items/:itemId?expenseAmount=7.98
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`expenseAmount` is optional, as above. **Response** `200 OK` — `{ "success": true }`.

### Receipt Image

#### Get Receipt Image

```http
GET /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response:**
```json
{
  "imageBase64": "/9j/4AAQ...",
  "mimeType": "image/jpeg"
}
```

`mimeType` is `image/jpeg` for photos or `application/pdf` for PDF receipts (e.g. from Telegram). `404` when the expense has no receipt image.

#### Save Receipt Image

```http
PUT /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "imageBase64": "/9j/4AAQ...",
  "mimeType": "image/jpeg"
}
```

`imageBase64` is plain base64, without a `data:` prefix; `mimeType` defaults to `image/jpeg`. The further parts of an earlier long receipt are deleted. **Response** `200 OK` — `{ "success": true }`.

#### Delete Receipt Image

```http
DELETE /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Deletes every part of the receipt. **Response** `200 OK` — `{ "success": true }`.

### Receipt Parts

A long receipt photographed in up to 4 parts, top to bottom. Part 1 is the receipt image above. See `docs/wiki/features/long-receipt.md`.

```http
GET /expenses/:id/receipt-parts
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `[{ "index": 1, "imageBase64": "...", "mimeType": "image/jpeg" }]`, or `[]` without a receipt. `?from=2` leaves out part 1.

```http
PUT /expenses/:id/receipt-parts
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "parts": [ { "imageBase64": "/9j/4AAQ...", "mimeType": "image/jpeg" } ] }
```

Viewer-blocked. Replaces the whole receipt with 1–4 images (JPEG, PNG or WebP, up to 8 MB each; no PDF). **Response** `200 OK` — `{ "success": true }`.

### Expense Documents

Files attached to an expense, such as an invoice or a warranty: at most 3 per expense, up to 5 MB each, PDF, JPEG, PNG or WebP. See `docs/wiki/features/expense-documents.md`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/expenses/:id/documents` | List: `[{ "id", "name", "mimeType", "sizeBytes", "createdAt" }]` |
| `POST` | `/expenses/:id/documents` | Attach. Body `{ "name", "mimeType", "dataBase64" }`; `201` with the new entry |
| `GET` | `/expenses/:id/documents/:docId` | One document with `dataBase64` |
| `DELETE` | `/expenses/:id/documents/:docId` | Delete; `{ "success": true }` |

Writes are viewer-blocked and archive-guarded. `400` with the message `document_name`, `document_mime`, `document_empty` or `document_size`; `409` with `documents_limit`, or `documents_encrypted` for an end-to-end encrypted expense.

### Receipt Vault

Every expense that has a receipt image, without the images themselves. See `docs/wiki/features/receipt-vault.md`.

```http
GET /expenses/receipts?search=lidl&page=1&limit=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters** (all optional)
| Parameter | Description |
|-----------|-------------|
| `search` | Text in the merchant or description |
| `merchant` | Exact merchant, case-insensitive |
| `categoryId`, `categoryName` | A category by id or `clientId`; the name is used only without an id |
| `startDate`, `endDate` | Date range, both days included |
| `minAmount`, `maxAmount` | Amount range, in each expense's own currency |
| `page`, `limit` | Page from 1; 1–60 rows (default 30) |

**Response** `200 OK` — `{ "data": [{ "id", "clientId", "merchant", "description", "amount", "currencyCode", "date", "encrypted", "isPdf" }], "pagination": {...} }`; `amount` is a number here. End-to-end encrypted rows drop out of any text, merchant or amount filter.

```http
GET /expenses/receipts/merchants
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `[{ "name", "count" }]`: up to 300 merchants for the filter, most receipts first.

```http
GET /expenses/receipts/export?startDate=2024-01-01&endDate=2024-12-31&includeIncome=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The same filters as one streamed ZIP: the images and `index.csv`, for at most 100 expenses and 100 MB. `includeIncome=true` adds the caller's own income documents for the same dates. An archive cut short by size holds `export-incomplete.txt`.

**Response** `200 OK` — `application/zip` with the headers `X-Export-Count`, `X-Export-Truncated`, `X-Export-Skipped-Encrypted` and `X-Export-Income-Truncated`. `404` when nothing matches, `409` with `code: "RECEIPT_EXPORT_ENCRYPTED"` when every match is encrypted.

### Worth It?

Whether a purchase was worth the money, rated through `worthIt` on the expense (`true`, `false` or `null`). Planned expenses, debts and split receivables are left out. See `docs/wiki/features/worth-it-rating.md`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/expenses/worth-it/summary` | Query `from`, `to` (optional dates). `{ "byCategory", "byMerchant" }`, each a list of `{ "key", "label", "currencyCode", "ratedSpend", "notWorthSpend", "regretShare", "ratedCount" }`, highest `regretShare` (0–1) first; currencies are never mixed |
| `GET` | `/expenses/worth-it/check-in` | Unrated purchases of the last 14 days, largest first. Query `minAmount` (default 10) and `limit` (1–10, default 3) |

### Stop Recurring

```http
PATCH /expenses/:id/stop-recurring
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. Sets `isRecurring: false` on every expense of the series, so the daily recurring-expense cron stops adding new ones; history is kept. **Response** `200 OK` — `{ "id": "uuid", "isRecurring": false }`.

### Set the End of a Series

```http
PATCH /expenses/:id/recurring-end
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "endsOn": "2025-06-30" }
```

Viewer-blocked. The last day of the repeating expense, included; `null` means it never ends. Applies to the whole series. `400` when the expense is not part of one. See `docs/wiki/features/recurring-expenses.md`.

**Response** `200 OK` — `{ "id": "uuid", "recurringEndsOn": "2025-06-30T00:00:00.000Z" }`.

### Move Expense to Another Account

```http
POST /expenses/:id/move
Authorization: Bearer <token>
X-Account-Id: <source-account-uuid>
Content-Type: application/json

{ "targetAccountId": "uuid" }
```

Viewer-blocked and archive-guarded on the source; the caller must be a non-viewer member of the target. The categories of the expense and its lines are remapped by case-insensitive name into the target (else cleared); tags, project links, category splits, trip shares and child links are dropped; a `clientId` clash in the target is resolved with a fresh UUID. `400` for an end-to-end encrypted expense or one tied to a group (`code: "EXPENSE_LINKED"`), `409` with `code: "EXPENSE_ALREADY_IN_TARGET"` when the target already holds the same bank transaction.

**Response** `201 Created` — `{ "id": "uuid", "accountId": "target-uuid", "categoryId": "uuid-or-null" }`.

### Merge Two Expenses

```http
POST /expenses/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "keepId": "uuid",
  "mergeId": "uuid",
  "fieldChoices": { "merchant": true, "notes": false, "categoryId": true, "projectId": false, "tagIds": true, "receiptImage": true }
}
```

Viewer-blocked. Folds `mergeId` into `keepId` (e.g. an auto-captured bank notification and the scanned receipt of the same charge). The survivor keeps its own amount and currency and takes `merchant`, `notes`, `categoryId`, the project and the receipt image from the merged row when it has none; a `fieldChoices` flag set to `true` takes the field even when it has one. Tags of both rows are always combined, so `tagIds` changes nothing. Line items move to the survivor when it has none. `400` when either expense is private.

**Response** `201 Created` — `{ "keptId": "uuid", "mergedId": "uuid" }`.

---

## Incomes

All income endpoints require `X-Account-Id` header. Every write is viewer-blocked, and `:id` accepts the server id or the device's `clientId`. Amounts in stored rows come back as strings and dates as ISO 8601 date-times, as for expenses.

### List Incomes

```http
GET /incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 | Filter from date |
| `endDate` | ISO 8601 | Filter to date |
| `categoryId` | UUID | Filter by category |
| `search` | string | Text in the description or notes |
| `isDebt` | boolean | Only debts (`true`) or no debts (`false`) |
| `isDebtRepayment` | boolean | The same for debt repayments |
| `page` | number | Page number, from 1 (default: 1) |
| `limit` | number | Rows per page, 1–10000 (default: 20) |

**Response** `200 OK`
```json
{
  "data": [
    {
      "id": "uuid",
      "clientId": "client-uuid",
      "categoryId": "uuid",
      "amount": "5000",
      "currencyCode": "USD",
      "description": "Freelance payment",
      "date": "2024-01-15T00:00:00.000Z",
      "notes": "January invoice",
      "syncVersion": 1,
      "createdAt": "2024-01-15T10:00:00Z",
      "category": {
        "id": "uuid",
        "name": "Freelance",
        "color": "#4CAF50"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 10,
    "totalPages": 1,
    "hasNext": false,
    "hasPrev": false
  }
}
```

Newest first. The example is shortened: a row holds every stored column plus `incomeTags`, `projectIncomes`, `createdByUserName` and `createdByApp`.

### Create Income

```http
POST /incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "amount": 5000.00,
  "currencyCode": "USD",
  "description": "Freelance payment",
  "notes": "January invoice",
  "categoryId": "uuid",
  "date": "2024-01-15T00:00:00Z"
}
```

**Required:** `localId`, `amount` (≥ 0), `currencyCode` and `date`; sending the same `localId` again updates that income. **Other optional fields:** `source` (default `manual`), `categoryName` (used only when `categoryId` does not resolve), `tagIds`, `projectId`, `isDebt`, `isDebtRepayment`, `debtContactName`, `debtDueDate`, `relatedDebtExpenseId`, `childBenefitChildId` (a child this benefit is for), `encryptedPayload`, `encryptionKeyVersion`.

**Response** `201 Created`

### Get Single Income

```http
GET /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Update Income

```http
PATCH /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 5500.00,
  "description": "Freelance payment (updated)"
}
```

All fields of **Create Income** except `localId`, `source` and `categoryName`, each optional. **Response** `200 OK` — the income.

### Delete Income

```http
DELETE /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft delete. **Response** `200 OK` — `{ "success": true }`

### Bulk Update Incomes

```http
PATCH /incomes/bulk
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "ids": ["uuid-1", "uuid-2"], "categoryId": "uuid" }
```

Viewer-blocked. 1–500 ids (server PKs or `clientId`s), scoped to the account; used to apply the reviewed result of `POST /ai/categorize-uncategorized-income`.

**Response** `200 OK` — `{ "updated": 2 }`.

### Income Documents

Payslips, invoices and other files attached to an income. The types and limits are those of **Expense Documents**. Only the member who added the income can see or change its files: everyone else, the account owner included, gets `403`. See `docs/wiki/features/income-documents.md`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/incomes/:id/documents` | List: `[{ "id", "name", "mimeType", "sizeBytes", "createdAt" }]` |
| `POST` | `/incomes/:id/documents` | Attach (viewer-blocked). Body `{ "name", "mimeType", "dataBase64" }`; `201` with the new entry |
| `GET` | `/incomes/:id/documents/:docId` | One document with `dataBase64` |
| `DELETE` | `/incomes/:id/documents/:docId` | Delete (viewer-blocked); `{ "success": true }` |
| `GET` | `/incomes/document-marks` | `{ "incomeIds": [...] }` — server ids and `clientId`s of the caller's incomes that have a file |
| `GET` | `/incomes/documents` | All documents of the caller's incomes. Query, all optional: `search` (file name or description), `startDate`, `endDate`, `minAmount`, `maxAmount`, `page`, `limit` (1–60, default 30). `{ "data": [{ "documentId", "incomeId", "name", "mimeType", "sizeBytes", "date", "description", "category", "amount", "currencyCode", "encrypted" }], "pagination": {...} }` |
| `GET` | `/incomes/documents/export` | The same filters as one streamed ZIP with `income-index.csv`, at most 300 files and 100 MB. Headers `X-Export-Count`, `X-Export-Truncated`, `X-Export-Skipped-Encrypted`; `404` and `409` as in the receipt export |

### Link a Refund

Marks an income as money back for an earlier expense. See `docs/wiki/features/refund-linked-expense.md`.

```http
GET /incomes/:id/refund-candidates
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Up to 20 expenses this income could refund, best match first: the same currency, from the 180 days up to the income's date, with enough left to refund. **Response** `200 OK` — `[{ "id", "description", "merchant", "amount", "currencyCode", "date", "categoryId", "refundedAmount", "refundableAmount", "score" }]`.

```http
PUT /incomes/:id/refund-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "expenseId": "uuid" }
```

Viewer-blocked. `400` when the currencies differ, the refunds would exceed the expense, or either side does not qualify (debts, planned expenses, split receivables, encrypted rows). **Response** `200 OK` — the income with `refundOfExpenseId`.

```http
DELETE /incomes/:id/refund-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. Removes the link. **Response** `200 OK` — the income.

---

## Transaction Comments

A comment thread on an expense or income of a shared account. JWT + account context; viewers may comment. Personal and end-to-end encrypted accounts answer `403`, and another member's private expense `404`. See `docs/wiki/features/transaction-comments.md`.

### List Comments

```http
GET /transaction-comments?entityType=expense&entityId=<uuid>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`entityType` is `expense` or `income`; `entityId` is the server id or the `clientId`.

**Response** `200 OK` — up to 200 comments, oldest first:
```json
[
  {
    "id": "uuid",
    "entityType": "expense",
    "entityId": "uuid",
    "authorUserId": "uuid",
    "authorName": "Anna",
    "body": "Was this for the birthday?",
    "createdAt": "2024-01-15T12:35:00.000Z"
  }
]
```

### Count Comments

```http
GET /transaction-comments/counts?entityType=expense&ids=<uuid-1>,<uuid-2>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

For the badges of a list; the first 200 ids are counted. **Response** `200 OK` — `{ "<uuid-1>": 3 }`, keyed by the ids sent and without those that have no comments. `{}` where comments are not available.

### Add Comment

```http
POST /transaction-comments
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "entityType": "expense", "entityId": "uuid", "body": "Was this for the birthday?" }
```

`body` is 1–1000 characters. The member who added the transaction gets a push, unless they wrote the comment. **Response** `201 Created` — the comment.

### Delete Comment

```http
DELETE /transaction-comments/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Authors delete only their own comments (`403` otherwise). **Response** `200 OK` — `{ "deleted": true }`.

---

## Budgets

All budget endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes are viewer-blocked. `:id` is the server id or the client's `clientId`. Money columns of the budget itself (`amount`) come back as strings, computed figures as numbers.

### List Budgets

```http
GET /budgets?isActive=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`isActive` is optional. Newest first. A budget with no `categoryAllocations` covers all spending.

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "Monthly Food Budget",
    "amount": "500",
    "currencyCode": "USD",
    "period": "monthly",
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": null,
    "alertThreshold": 80,
    "isActive": true,
    "syncVersion": 1,
    "categoryAllocations": [
      {
        "categoryId": "uuid",
        "amount": "500",
        "category": {
          "id": "uuid",
          "name": "Food & Dining",
          "icon": "utensils",
          "color": "#FF6B6B"
        }
      }
    ],
    "periodOverrides": []
  }
]
```

### Create Budget

```http
POST /budgets
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "name": "Monthly Food Budget",
  "amount": 500.00,
  "currencyCode": "USD",
  "period": "monthly",
  "startDate": "2024-01-01",
  "alertThreshold": 80,
  "categories": [{ "categoryId": "uuid", "amount": 500.00 }]
}
```

**Period Values**: `daily`, `weekly`, `monthly`, `yearly`, `custom`

`localId`, `name`, `amount`, `currencyCode`, `period` and `startDate` are required. Optional: `endDate`, `alertThreshold` (percent, default 80) and `categories`; each `categoryId` is a server id, a `clientId` or a category name, and an entry that matches no category of the account is skipped. Create is **idempotent on `localId`**: a resend returns the existing budget.

**Response** `201 Created` — the budget, as in the list.

### Get Budget Progress

```http
GET /budgets/:id/progress
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Progress of the current period; a monthly period follows the account's financial-month anchor day. `limit` is the limit of this period: the budget's `amount`, or the period limit when one is set (then `periodOverride` holds that row). `spent` leaves out planned expenses and split receivables and is net of refunds. `projectedTotal` is the forecast for the period plus `scheduledPayments` (unpaid plan payments due in it); `spent` stands in for the forecast while too little of the period has passed. `estimatedExhaustionDate` is present only when the money would run out before the period ends; `categoryBreakdown` only for a budget with category allocations. See `docs/wiki/features/budgets.md`.

**Response** `200 OK`
```json
{
  "budget": { "id": "uuid", "name": "Monthly Food Budget", "amount": "500", "period": "monthly" },
  "periodStart": "2024-01-01T00:00:00.000Z",
  "periodEnd": "2024-01-31T23:59:59.999Z",
  "limit": 500,
  "spent": 325.50,
  "remaining": 174.50,
  "overBy": 0,
  "percentageUsed": 65.1,
  "isOverBudget": false,
  "daysRemaining": 16,
  "projectedTotal": 672.70,
  "scheduledPayments": 0,
  "dailyBurnRate": 21.70,
  "estimatedExhaustionDate": "2024-01-24T09:00:00.000Z",
  "categoryBreakdown": [
    {
      "categoryId": "uuid",
      "categoryName": "Food & Dining",
      "categoryColor": "#FF6B6B",
      "allocated": 500,
      "spent": 325.50,
      "remaining": 174.50,
      "percentageUsed": 65.1,
      "isOverBudget": false,
      "ownSpent": 325.50,
      "subcategories": []
    }
  ]
}
```

### Update Budget

```http
PATCH /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 600.00,
  "alertThreshold": 75
}
```

Any field of create except `localId`, plus `isActive`. `categories` replaces the whole list of allocations. Changing `currencyCode` removes the budget's period limits.

**Response** `200 OK` — the updated budget.

### Delete Budget

```http
DELETE /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`

### Get Budget

```http
GET /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Limit for one period

```http
PUT /budgets/:id/period-limits/:periodStart
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "amount": 1500, "note": "holidays" }
```

Replaces the limit of the current or the next period only; `amount` of the budget is unchanged. `note` is optional (up to 200 characters). Returns the budget with `periodOverrides`. `400` for a `custom` budget, a `periodStart` that is not the first day of the current or next period, encryption tier 2+, or a note on tier 1. Viewers get `403`. `DELETE /budgets/:id/period-limits/:periodStart` removes it and returns the budget. `amount` is from 0.01. Progress returns the resolved `limit`; history entries carry `limit`, `baseLimit`, `isAdjusted`, `note`. See `docs/wiki/features/budget-period-limit.md`.

### Get Budget History

```http
GET /budgets/:id/history?periods=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The current period and the ones before it, oldest first. `periods` defaults to 6, clamped to 1–12; monthly periods follow the account's financial-month anchor day. A `custom` budget returns `[]`.

**Response** `200 OK`
```json
[
  {
    "periodStart": "2026-08-01T00:00:00.000Z",
    "periodEnd": "2026-08-31T23:59:59.999Z",
    "limit": 2000,
    "baseLimit": 2000,
    "isAdjusted": false,
    "note": null,
    "actual": 2140.50,
    "isOverBudget": true
  }
]
```

### Budget Suggestions

```http
GET /budgets/suggestions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Proposed monthly limits per category in the caller's display currency: the rounded median of the last three complete financial months. A category needs spending in at least two of them. With spending in fewer than two months the answer is `eligible: false` and an empty list. No AI, free.

**Response** `200 OK`
```json
{
  "eligible": true,
  "currencyCode": "PLN",
  "monthsWithData": 3,
  "suggestions": [
    { "categoryId": "uuid", "categoryName": "Groceries", "amount": 1500, "monthsWithSpend": 3, "alreadyBudgeted": false }
  ]
}
```

---

## Categories

All category endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes need the `editor` role or higher.

### List Categories

```http
GET /categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

System categories first, then the account's own, by name. Archived ones are included (`isArchived: true`).

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "accountId": "uuid",
    "name": "Food & Dining",
    "icon": "utensils",
    "color": "#FF6B6B",
    "type": "expense",
    "isSystem": false,
    "systemKey": null,
    "nameCustomized": false,
    "parentId": null,
    "isArchived": false,
    "coicopDivision": "CP01",
    "spendingNature": null,
    "syncVersion": 1
  }
]
```

### Create Category

```http
POST /categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Coffee Shops",
  "icon": "coffee",
  "color": "#8B4513",
  "type": "expense",
  "parentId": "food-category-uuid"
}
```

**Type Values**: `expense`, `income`

Only `name` and `type` are required. An optional `clientId` (the device's local id) makes the create **idempotent**: a resend with the same `clientId` returns the row created the first time. A name that already exists in the account (or is the same built-in category in another language) returns that category, brought back from the archive if needed. Every route below resolves `:id` as either the server id or that `clientId`.

The hierarchy has two levels: `400` (`Invalid parent category`) when the parent is itself a subcategory, is archived, has another `type`, or either side is the deposit category.

**Response** `201 Created` — the category.

### Update Category

```http
PATCH /categories/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Coffee & Tea",
  "color": "#654321",
  "coicopDivision": "CP01"
}
```

`coicopDivision` (`TOTAL`, `CP01` … `CP13`) sets the price group the category is weighed under in [Real Salary](#real-salary); changing it invalidates that account's real-salary cache. `spendingNature` (`essential`, `flexible` or `null` for the default) sets the side of the [essential and flexible split](#essential-and-flexible-spending). Both are `403` on a system category.

Also accepted: `type`, `icon`, `parentId` (`null` makes it a root). A category that has subcategories cannot get a parent (`400`). `409` when another category of the account, a deleted one included, already has this name and type: `details` is `{ "name", "type", "conflictIsDeleted" }`.

**Response** `200 OK` — the updated category.

### Delete Category

```http
DELETE /categories/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes a category that nothing points at.

**Response** `200 OK` — the category with `isDeleted: true`.

- `404` when the category is not found.
- `409` when it still has live related records. Move them with **Merge Category**, or archive the category.

```json
{
  "statusCode": 409,
  "message": "Category has related records",
  "details": {
    "expenses": 5,
    "incomes": 0,
    "budgetCategories": 1,
    "splits": 0,
    "children": 0
  }
}
```

A system category is one row shared by all accounts, so deleting it hides it for every account.

### Merge Category

```http
POST /categories/:id/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "targetId": "uuid" }
```

Moves the category's expenses, incomes, splits, receipt lines, learned rules, budget allocations and subcategories to `targetId`, then soft-deletes it. Allocations of both categories in one budget are summed. There is no undo. `400` when the source is a system category, the target is the same category, archived or of another `type`, or the category or its live records are encrypted. See `docs/wiki/features/category-merge.md`.

**Response** `201 Created`
```json
{
  "merged": true,
  "sourceId": "uuid",
  "targetId": "uuid",
  "moved": { "expenses": 12, "incomes": 0, "splits": 2, "budgetCategories": 1, "children": 0 }
}
```

### Archive and Restore Category

| Method and path | Effect |
|-----------------|--------|
| `POST /categories/:id/archive` | Hides the category and its subcategories from pickers and automatic categorization; existing records keep it |
| `POST /categories/:id/restore` | Brings back the category with its subcategories, and the parent of a restored subcategory |

Both answer `201 Created` with `{ "categories": [ ... ] }`: every category whose state changed, empty when nothing did. `400` for a system category. See `docs/wiki/features/category-archive.md`.

---

## Tags

All tag endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes are viewer-blocked. Tag and expense ids may be the server id or the client's `clientId`.

### List Tags

```http
GET /tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Most used first.

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "business-trip",
    "color": "#3498DB",
    "icon": "briefcase",
    "usageCount": 12,
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z"
  }
]
```

### Create Tag

```http
POST /tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "business-trip",
  "color": "#3498DB",
  "icon": "briefcase",
  "clientId": "client-generated-id"
}
```

Only `name` is required (up to 30 characters); `color` is `#RRGGBB`, `icon` up to 50 characters. Create is idempotent on the name: an existing tag is returned unchanged, a deleted one comes back.

**Response** `201 Created` — the tag.

### Update Tag

```http
PATCH /tags/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "work-trip",
  "color": "#2980B9"
}
```

### Delete Tag

```http
DELETE /tags/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — the tag with `isDeleted: true`.

### Add Tag to Expense

```http
POST /tags/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `201 Created` — `{ "success": true }`

### Remove Tag from Expense

```http
DELETE /tags/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`

There is no REST route for tagging an **income**: `TagsService.addToIncome`/`removeFromIncome` exist, but no controller exposes them.

---

## Projects

All project endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes are viewer-blocked. Project, expense and income ids may be the server id or the client's `clientId`.

### List Projects

```http
GET /projects?archived=false
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `archived` | boolean | `false` leaves archived projects out; omitted or `true` returns all of them |

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "Kitchen Renovation",
    "description": "Complete kitchen remodel",
    "color": "#E74C3C",
    "icon": "home",
    "startDate": "2026-01-01T00:00:00.000Z",
    "endDate": "2026-03-31T00:00:00.000Z",
    "budget": "5000",
    "currencyCode": "USD",
    "isArchived": false,
    "syncVersion": 1,
    "createdAt": "2026-01-01T10:00:00.000Z",
    "_count": { "projectExpenses": 8, "projectIncomes": 0 }
  }
]
```

### Get Project

```http
GET /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
The project with its links in `projectExpenses[].expense` and `projectIncomes[].income`.

### Create Project

```http
POST /projects
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "name": "Kitchen Renovation",
  "description": "Complete kitchen remodel",
  "color": "#E74C3C",
  "icon": "home",
  "startDate": "2026-01-01",
  "endDate": "2026-03-31",
  "budget": 5000.00,
  "currencyCode": "USD"
}
```

Only `localId` (UUID) and `name` (up to 100 characters) are required; `description` is up to 500, `color` is `#RRGGBB`, `icon` up to 50. Create is idempotent on `localId`: a resend updates the same project.

**Response** `201 Created` — the project.

### Update Project

```http
PATCH /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Kitchen Renovation Phase 2",
  "budget": 7500.00,
  "isArchived": false
}
```

### Delete Project

```http
DELETE /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — the project with `isDeleted: true`.

### Add Expense to Project

```http
POST /projects/:id/expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "expenseId": "expense-uuid"
}
```

`expenseId` must be a UUID.

**Response** `201 Created` — the link.

### Remove Expense from Project

```http
DELETE /projects/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — the link with `isDeleted: true`.

### Add Income to Project

```http
POST /projects/:id/incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "incomeId": "income-uuid"
}
```

`incomeId` must be a UUID.

**Response** `201 Created` — the link.

### Remove Income from Project

```http
DELETE /projects/:id/incomes/:incomeId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — the link with `isDeleted: true`.

### Get Project Analytics

```http
GET /projects/:id/analytics
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "totalExpenses": 3200.00,
  "totalIncome": 0,
  "netAmount": -3200.00,
  "expenseCount": 8,
  "incomeCount": 0,
  "budgetRemaining": 1800.00,
  "expensesByCategory": [
    {
      "categoryId": "uuid",
      "categoryName": "Materials",
      "amount": 2100.00,
      "count": 5
    }
  ],
  "timeline": [
    {
      "date": "2026-01-15",
      "expenses": 450.00,
      "income": 0
    }
  ]
}
```

Totals are in `currencyCode`: the project's own currency, or the caller's when it has none. Planned expenses do not count. An amount with no known rate is left out and `fxApproximate` is `true`. `budgetRemaining` is `null` for a project with no budget; expenses with no category are grouped under `categoryId: "uncategorized"`.

---

## Expense Category Splits

Splits allow distributing a single expense across multiple categories.

### Set Splits for Expense

```http
POST /expenses/:id/splits
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "splits": [
    {
      "categoryId": "food-uuid",
      "amount": 30.00,
      "percentage": 60,
      "notes": "Groceries"
    },
    {
      "categoryId": "household-uuid",
      "amount": 20.00,
      "percentage": 40,
      "notes": "Cleaning supplies"
    }
  ]
}
```

Viewer-blocked. The list replaces the previous splits. `:id` is the server id or the `clientId`. `categoryId` is a server id, a `clientId` or a category name; `400` when it matches no category of the account. Amounts that do not add up to the expense amount are scaled to it; all-zero amounts are `400`. An empty list removes the split. Splitting another member's private expense is refused.

**Response** `201 Created` — the full expense; its splits are in `categorySplits`:
```json
{
  "id": "expense-uuid",
  "categorySplits": [
    {
      "id": "uuid",
      "expenseId": "expense-uuid",
      "categoryId": "food-uuid",
      "amount": "30",
      "percentage": "60",
      "notes": "Groceries",
      "category": { "id": "food-uuid", "name": "Food & Dining" }
    },
    {
      "id": "uuid",
      "expenseId": "expense-uuid",
      "categoryId": "household-uuid",
      "amount": "20",
      "percentage": "40",
      "notes": "Cleaning supplies",
      "category": { "id": "household-uuid", "name": "Household" }
    }
  ]
}
```

### Remove Splits from Expense

```http
DELETE /expenses/:id/splits
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. **Response** `200 OK` — `{ "success": true }`

**Note:** When an expense has splits, analytics aggregate by split categories instead of the single expense category.

---

## Wallet

All wallet endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes are viewer-blocked.

### Set Balance

```http
POST /wallet
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "currencyCode": "USD",
  "initialAmount": 5000.00
}
```

Sets the starting balance of a currency: creates the row, or updates it and brings it back if it was removed. `localId` is optional; `initialAmount` cannot be negative.

**Response** `201 Created` — the balance row.

### List Balances

```http
GET /wallet
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "currencyCode": "USD",
    "initialAmount": "5000",
    "syncVersion": 1
  },
  {
    "id": "uuid",
    "currencyCode": "EUR",
    "initialAmount": "2000",
    "syncVersion": 1
  }
]
```

### Get Wallet Summary

```http
GET /wallet/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Returns one entry per currency the account **holds money in** — every currency
with a `wallet_balances` row, plus every currency that has movements (income,
expense, exchange, transfer) but no row yet. A derived currency reports
`initialAmount: 0`, so its `currentBalance` is exactly what the transactions add
up to, and the row is created in the background so the next read finds it.

A currency whose row was removed via `DELETE /wallet/:currencyCode` stays out of
the response even if it still has movements — removing a currency is a deliberate
"hide it", and that has to survive the next transaction in it. Set a balance for
it again to bring it back.

**Response** `200 OK`
```json
{
  "balances": [
    {
      "currencyCode": "EUR",
      "initialAmount": 2000,
      "totalIncomes": 500,
      "totalExpenses": 320.50,
      "totalExchangedIn": 0,
      "totalExchangedOut": 0,
      "totalTransferredIn": 0,
      "totalTransferredOut": 0,
      "totalAdjustments": -20,
      "currentBalance": 2159.50
    }
  ]
}
```

### Get Summaries for All My Accounts

```http
GET /wallet/summaries
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Wallet balances for **every** account the caller is a member of, in one round trip — the transfer form needs the other account's balance too. Keeps the class-level account-context guard but deliberately ignores `X-Account-Id`, enumerating memberships from the user; each row is built by the same `buildWalletBalanceRow` as `GET /wallet/summary`, so both screens quote the same balance. See `docs/wiki/features/account-transfers.md`.

**Response** `200 OK` — `{ "accounts": [ { "accountId": "uuid", "balances": [ /* as in Get Wallet Summary */ ] } ] }`.

### Correct the Balance

```http
POST /wallet/adjustments
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "currencyCode": "PLN", "actualBalance": 1214.50 }
```

Records the difference between the real balance and the calculated one. It moves the wallet only, never spending, budgets or analytics. Viewer-blocked, and `403` on an archived trip. `400` for a currency the wallet does not show. When there is no difference `adjustment` is `null` and nothing is saved. `untrackedThisMonth` is the sum of this month's downward corrections in that currency. See `docs/wiki/features/wallet-balance-true-up.md`.

**Response** `201 Created`
```json
{
  "adjustment": {
    "id": "uuid",
    "accountId": "uuid",
    "currencyCode": "PLN",
    "delta": -35.5,
    "balanceBefore": 1250,
    "balanceAfter": 1214.5,
    "createdAt": "2026-12-01T10:00:00.000Z"
  },
  "untrackedThisMonth": 35.5
}
```

`GET /wallet/adjustments` returns all corrections of the account, newest first, as an array of the same objects.

### Balance History (daily)

```http
GET /wallet/balance-history?days=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Daily per-currency balance snapshots over the last N days. `days` defaults to `30` and is capped at `90`.

> **Note:** kept for already-released app versions. The current mobile client uses the monthly endpoint below.

**Response** `200 OK`
```json
{
  "points": [
    { "date": "2026-06-01", "balances": { "USD": 5000.00, "EUR": 2000.00 } },
    { "date": "2026-06-02", "balances": { "USD": 4950.00, "EUR": 2000.00 } }
  ],
  "currencies": ["USD", "EUR"]
}
```

### Balance History (monthly)

```http
GET /wallet/balance-history/monthly?months=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Net per-currency balance change for each calendar month (income +, expense −, exchange ±, transfers ±, balance corrections ±). `months` defaults to `6`, clamped to `1`–`12`. Every month in the range is returned, including months with no activity; `deltas` lists only the currencies that moved. `adjustments` repeats the corrections, already counted in `deltas`. `monthEndRates` holds the rates of the last day of each month except the current one (`1 EUR = rate`); a month whose rates could not be fetched is absent. See `docs/wiki/features/wallet-balance-history.md`.

**Response** `200 OK`
```json
{
  "months": [
    { "month": "2026-01", "deltas": { "USD": 320.00, "EUR": -50.00 }, "adjustments": { "EUR": -50.00 } },
    { "month": "2026-02", "deltas": { "USD": -120.50 }, "adjustments": {} }
  ],
  "currencies": ["USD", "EUR"],
  "monthEndRates": { "2026-01": { "EUR": 1, "USD": 1.08 } }
}
```

### Remove Balance

```http
DELETE /wallet/:currencyCode
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Hides the currency from the wallet. This is a soft delete, and it is permanent
until the caller sets a balance for that currency again: a currency with a
removed row is **not** re-derived from its movements, unlike one that never had a
row at all (see **Get Wallet Summary**).

**Response** `200 OK` — `{ "success": true }`; `404` when the currency has no balance row.

---

## Merchant Category Rules

Learned `merchant → category` mappings. A rule is learned when a user changes the category or merchant of an expense, one by one or in bulk; private expenses teach nothing, and a one-off exception to a merchant's established category is not learned. Bank and Wise imports, receipt scanning and category suggestions apply the matching category; a rule whose category is archived is paused. The account comes from the `X-Account-Id` header (the default account when it is omitted). See `docs/wiki/features/merchant-category-rules.md`.

### List Rules

```http
GET /merchant-rules
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "merchantNormalized": "amazon",
    "categoryId": "uuid",
    "categoryName": "Shopping",
    "categoryIcon": "cart",
    "categoryArchived": false,
    "createdAt": "2026-06-15T10:00:00.000Z",
    "updatedAt": "2026-06-15T10:00:00.000Z"
  }
]
```

### Delete Rule

```http
DELETE /merchant-rules/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Stops auto-assigning that category. **Viewer role blocked** (403).

**Response** `200 OK` with an empty body; `404` when the rule is not in this account.

### Preview Re-apply Rule

```http
GET /merchant-rules/:id/reapply-preview
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

How many existing expenses from this merchant sit in other categories and would move to the rule's category. Planned, debt, split-receivable and encrypted expenses are left out.

**Response** `200 OK`
```json
{
  "ruleId": "uuid",
  "merchantNormalized": "amazon",
  "targetCategoryId": "uuid",
  "targetCategoryName": "Shopping",
  "totalCount": 7,
  "groups": [ { "categoryId": "uuid", "categoryName": "Other", "count": 5 } ]
}
```

### Re-apply Rule

```http
POST /merchant-rules/:id/reapply
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "categoryIds": ["uuid"] }
```

Viewer-blocked. Moves the merchant's expenses from the listed source categories into the rule's category. `categoryIds` needs at least one id. **Response** `201 Created` — `{ "updated": 5 }`; `0` when the rule's category is archived.

---

## Currency Exchange

All currency exchange endpoints act on the account in the `X-Account-Id` header (the user's default account when it is omitted). Writes are viewer-blocked. `:id` is the server id or the client's `clientId`. Amounts and `exchangeRate` of a stored exchange come back as strings.

### Create Exchange

```http
POST /currency-exchanges
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "fromCurrency": "USD",
  "toCurrency": "EUR",
  "fromAmount": 1000.00,
  "toAmount": 920.00,
  "exchangeRate": 0.92,
  "date": "2024-01-15",
  "notes": "Monthly exchange"
}
```

Everything except `notes` is required. `400` when both currencies are the same.

**Response** `201 Created` — the exchange.

### List Exchanges

```http
GET /currency-exchanges?startDate=2024-01-01&endDate=2024-01-31&currency=EUR
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

All filters are optional; `currency` matches either side.

**Response** `200 OK` — an array of exchanges, newest first.

### Get Exchange Rates

```http
GET /currency-exchanges/rates?base=USD
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "base": "USD",
  "rates": {
    "EUR": 0.92,
    "GBP": 0.79,
    "PLN": 3.98
  },
  "updatedAt": "2024-01-15T10:00:00.000Z"
}
```

`base` defaults to `USD`. Only the app's supported currencies are returned. Rates are cached for an hour; when the provider fails, the last known ones are returned with their old `updatedAt`.

### Get Single Exchange

```http
GET /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Delete Exchange

```http
DELETE /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`

### Update Exchange

```http
PATCH /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "toAmount": 925.00, "exchangeRate": 0.925, "notes": "Corrected" }
```

Viewer-blocked. Any of `fromCurrency`, `toCurrency`, `fromAmount`, `toAmount`, `exchangeRate`, `date`, `notes`.

---

## Exchange Rate Alerts

"Notify me when this currency pair hits my target." A **personal** resource: rows are
keyed by `userId` only, so an alert follows the user across every account they belong to
and is never visible to other members of a shared account.

All three endpoints carry `JwtAuthGuard + AccountContextGuard`, so the mobile client's
usual `X-Account-Id` header is accepted, but the service **ignores it entirely** — same
precedent as `GET /wallet/summaries`. There is no `ViewerBlockGuard`: a viewer may set a
personal rate target exactly as they may set a display currency or theme accent.

### Create Rate Alert

```http
POST /rate-watches
Authorization: Bearer <token>
Content-Type: application/json

{
  "fromCurrency": "EUR",
  "toCurrency": "PLN",
  "targetRate": 4.35,
  "direction": "above"
}
```

`direction` is `above` or `below`; the rate compared is always `1 fromCurrency =
<rate> toCurrency`. Both currencies must be in the supported list
(`USD`, `EUR`, `PLN`, `GBP`, `UAH`, `RUB`, `BYN`, `CZK`, `SEK`, `NOK`, `DKK`, `HUF`,
`RON`, `CHF`, `BRL`) and must differ. `targetRate` is
validated to `[0.000001, 999999]` — the column is `Decimal(12,6)`.

**Response** `201 Created`
```json
{
  "id": "uuid",
  "userId": "user-uuid",
  "fromCurrency": "EUR",
  "toCurrency": "PLN",
  "targetRate": 4.35,
  "direction": "above",
  "isActive": true,
  "createdAt": "2026-09-02T12:00:00Z",
  "triggeredAt": null,
  "triggeredRate": null
}
```

`400 Bad Request` on an unsupported currency, on `fromCurrency === toCurrency`, or when
the user already holds **20** active alerts (`MAX_ACTIVE_WATCHES`, an abuse guard — the
count-then-create is deliberately not atomic).

### List Rate Alerts

```http
GET /rate-watches
Authorization: Bearer <token>
```

Every alert of the authenticated user, newest first — **including those that fired in the last 90 days** (`isActive: false`), which is the only record that an alert fired. Filtering to a
single pair is done client-side.

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "userId": "user-uuid",
    "fromCurrency": "EUR",
    "toCurrency": "PLN",
    "targetRate": 4.35,
    "direction": "above",
    "isActive": false,
    "createdAt": "2026-09-02T12:00:00Z",
    "triggeredAt": "2026-09-02T15:00:00Z",
    "triggeredRate": 4.3512
  }
]
```

### Delete Rate Alert

```http
DELETE /rate-watches/:id
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
{ "success": true }
```

Deleting is also how an alert is switched off — there is no per-type notification
preference for `rate_watch_hit` (the alert's own existence is the opt-in, same precedent
as `account_invitation` / `split_payment_claimed`). A row belonging to another user
returns `404 Not Found` rather than `403`, so the response never reveals that it exists.

### How the check runs

`ExchangeRateAlertCron` runs hourly (`0 * * * *`), pages active alerts through
`paginateById`, and groups each page by `fromCurrency` before calling the shared
`ExchangeRateService` — so a run costs at most one provider call per distinct
`fromCurrency` in a page of active alerts, regardless of how many users or
alerts exist. An unknown `toCurrency` rate is skipped and retried next hour.

An alert is **one-shot**: on a hit the row is flipped to `isActive: false` with
`triggeredAt`/`triggeredRate` **before** the push is sent (so two concurrent runs cannot
double-send), and if the push fails it is rolled back to active so the next run retries —
a one-shot alert has no other surface telling the user it fired, so a lost push must not
be silently final. The push (`rate_watch_hit`, localized in every app language) carries
`{ fromCurrency, toCurrency, watchId, targetRate }` and deep-links to the mobile Exchange screen with that pair
preselected.

A daily job (`3 3 * * *`) deletes alerts that fired more than 90 days ago.

---

## Account Transfers

These endpoints carry `JwtAuthGuard + AccountContextGuard`, so the account you act as is
the one in `X-Account-Id` (the default account when it is omitted), and it must be a party to the transfer (its source or its
destination). Writes additionally require the caller to be a member of **both** accounts
and not a viewer on the paying side, and both accounts must be live and not archived — the rule is "you may create, edit or delete a
transfer only if you could have created it", checked on every write and not just when the
accounts change.

`GET` returns every transfer touching the account, **whoever created it** — the wallet
aggregates transfers by account with no user filter, so a shared account's balance already
counts a transfer made by another member. `userId` on the row is creator
attribution only.

A transfer may be re-homed to accounts that leave the acting account out of both sides —
that is how "this money actually went to House, not Family" is corrected from the Family
screen, and the row simply moves to the two accounts it now belongs to. Amounts and
`exchangeRate` come back as strings. See `docs/wiki/features/account-transfers.md`.

### Create Transfer

```http
POST /account-transfers
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "fromAccountId": "source-account-uuid",
  "fromCurrency": "USD",
  "fromAmount": 1000.00,
  "toAccountId": "destination-account-uuid",
  "toCurrency": "EUR",
  "toAmount": 920.00,
  "exchangeRate": 0.92,
  "date": "2024-01-15T00:00:00Z",
  "notes": "Monthly transfer to personal",
  "countAsIncome": false
}
```

`countAsIncome: true` additionally creates an `Income` row on the destination account
(clientId `transfer-income-<localId>`), which is then what the destination's balance counts
— an incoming transfer is only added to `transferredIn` when `countAsIncome` is `false`,
so the money is never counted twice.

Create is **idempotent on `localId`**: re-sending a create whose response was lost returns
the existing row instead of a duplicate or a `500` (the mobile write queue relies on this).

`countAsIncome` (default `false`) and `notes` (up to 500 characters) are optional.

**Response** `201 Created`
```json
{
  "id": "uuid",
  "clientId": "client-generated-uuid",
  "userId": "user-uuid",
  "fromAccountId": "source-account-uuid",
  "fromCurrency": "USD",
  "fromAmount": "1000",
  "toAccountId": "destination-account-uuid",
  "toCurrency": "EUR",
  "toAmount": "920",
  "exchangeRate": "0.92",
  "date": "2024-01-15T00:00:00.000Z",
  "notes": "Monthly transfer to personal",
  "countAsIncome": false,
  "linkedIncomeId": null,
  "createdAt": "2024-01-15T12:00:00.000Z",
  "updatedAt": "2024-01-15T12:00:00.000Z"
}
```

### List Transfers

```http
GET /account-transfers
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — an array of the same objects, newest first.

### Update Transfer

```http
PATCH /account-transfers/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "toAccountId": "other-account-uuid",
  "toCurrency": "PLN",
  "toAmount": 6000.00
}
```

All fields optional: `fromAccountId`, `toAccountId`, `fromCurrency`, `toCurrency`,
`fromAmount`, `toAmount`, `exchangeRate`, `date`, `notes`, `countAsIncome`. Currencies
travel **with** the accounts — re-homing a transfer while keeping the old currency would
store a row that means nothing.

Toggling `countAsIncome` creates or soft-deletes the linked `Income`; changing
`toAccountId` moves that income to the new destination account, or the money would stay on
an account the transfer no longer touches.

`:id` is resolved against the server id **or** the client's `clientId`, since the mobile
client addresses a row by its local id until a wallet pull backfills the server id.

**Response** `200 OK` — the updated transfer.

### Delete Transfer

```http
DELETE /account-transfers/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes the transfer and its linked income (if any). A transfer made from a recorded entry gives the entry back.

**Response** `200 OK`
```json
{ "success": true }
```

### Convert an Entry to a Transfer

Turns a saved expense or income of the current account into a transfer to or from `otherAccountId`. The caller must be a member of both accounts and a viewer in neither.

```http
GET /account-transfers/convert/preview?kind=expense&rowId=<id>&otherAccountId=<account-uuid>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Shows what the conversion would do, without writing. `rowId` is a server id or a `clientId`. `blocker` is the reason the entry cannot be converted, or `null`: `planned`, `debt`, `split`, `group`, `recurring`, `encrypted`, `private`, `linked`, `amount`. `losses` lists what the transfer will not carry: `receipt`, `documents`, `items`, `tags`, `project`. `candidates` are opposite entries of the other account with the same amount and currency within three days.

**Response** `200 OK`
```json
{
  "blocker": null,
  "losses": ["receipt"],
  "direction": "out",
  "amount": 500,
  "currencyCode": "PLN",
  "date": "2026-12-01",
  "candidates": [
    { "id": "uuid", "kind": "income", "date": "2026-12-02", "amount": 500, "currencyCode": "PLN", "description": null, "losses": [] }
  ]
}
```

```http
POST /account-transfers/convert
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "kind": "expense",
  "rowId": "expense-uuid",
  "otherAccountId": "other-account-uuid",
  "localId": "client-generated-uuid",
  "counterpartId": "income-uuid"
}
```

Soft-deletes the entry (and the `counterpartId` entry, if given) and creates the transfer; idempotent on `localId`. `otherCurrency` and `otherAmount` are optional: without them and without a counterpart the other side gets the same amount and currency, and `otherAmount` is needed when the currency differs. Viewer-blocked.

**Response** `201 Created` — the transfer. Errors carry a `code`: `400` `CONVERT_BLOCKED`, `CONVERT_BAD_COUNTERPART`, `CONVERT_AMOUNT_REQUIRED`; `409` `CONVERT_ROW_GONE`.

```http
POST /account-transfers/:id/undo-conversion
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Removes the transfer and restores the entries it was made from. Viewer-blocked. **Response** `201 Created` — `{ "success": true }`; `400` `NOT_A_CONVERSION` for an ordinary transfer.

---

## Insights

Acts on the account in the `X-Account-Id` header (the user's default account when it is omitted). Routes marked **Pro** answer `403` with `code: "TIER_REQUIRED"` on the free plan; the rest are free, and viewers may read them.

### Get Insights

```http
GET /insights
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "anomalies": [
    {
      "categoryId": "uuid",
      "categoryName": "Entertainment",
      "currentAmount": 450.00,
      "averageAmount": 200.00,
      "percentageChange": 125,
      "period": "2024-01"
    }
  ],
  "predictions": [
    {
      "budgetId": "uuid",
      "budgetName": "Monthly Food Budget",
      "estimatedExhaustionDate": "2024-01-25T09:00:00.000Z",
      "dailyBurnRate": 21.70,
      "daysRemaining": 15,
      "projectedTotal": 651.50,
      "currencyCode": "USD"
    }
  ]
}
```

`anomalies` are categories at least 30% above the average of the same days of the previous three months, in the caller's display currency. `predictions` cover every active budget with the figures of its progress, in the budget's own currency; `estimatedExhaustionDate` is absent when the budget lasts the period. A fully encrypted account (tier 2) gets empty lists and `encryptionRestricted: true`.

### Get Inflation Shield

Forecasts each tracked product's price from receipt history and recommends what to **stock up on now** before it rises, plus how much the shield has **saved so far**. Deterministic (no LLM cost). No tier guard — available on the free plan. Cached in Redis under `shield:{accountId}:{baseCurrency}` with a 1-hour TTL.

```http
GET /insights/inflation-shield
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "baseCurrency": "PLN",
  "items": [
    {
      "canonicalName": "Coffee 500g",
      "monthlyChangePct": 6.4,
      "currentPrice": 24.99,
      "projectedPrice": 27.10,
      "quantity": 3,
      "projectedSaving": 3.17,
      "store": "Lidl",
      "currencyOriginal": "PLN",
      "affordableToday": true
    }
  ],
  "basketMonthlyForecastPct": 4.1,
  "totalProjectedSaving": 3.17,
  "savedSoFar": 12.40,
  "hasEnoughData": true,
  "fxApproximate": false,
  "computedAt": "2026-07-16T09:00:00Z"
}
```

`items[].projectedSaving` is a halved linear-ramp estimate `(projectedPrice − currentPrice) / 2 × quantity`, not the full end-of-horizon gap. `store` is the merchant of the latest purchase of the product, or `null`. `savedSoFar` is the realized saving credited when a recommended product was actually purchased, FX-summed into `baseCurrency`. `hasEnoughData: false` returns an empty `items` array when no product has enough price history (by default at least 3 price points over at least 14 days). See `docs/wiki/features/inflation-shield.md`.

**DTOs** (`packages/shared-types/src/dto/insights.ts`): `InflationShieldResponse`, `ShieldItem`.

### Safe-to-Spend

```http
GET /insights/safe-to-spend
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Free (no tier guard). The home hero number: `max(0, (walletBalance + expectedIncome − obligations − buffer) / daysRemaining)`, where obligations are subscriptions, recurring expenses, plan payments and goal contributions, up to the end of the account's (financial) month or the next inferred income, whichever is sooner. Cached 5 minutes per account and currency. `walletBalanceUnset: true` means no starting balance was ever set, so the wallet counts from zero.

**Response** `200 OK` — `SafeToSpendResponse` (`packages/shared-types/src/dto/insights.ts`):
```json
{
  "baseCurrency": "PLN",
  "safeToSpendToday": 84.20,
  "projectedAvailable": 1010.40,
  "daysRemaining": 12,
  "horizonDate": "2026-09-30",
  "incomeInferred": false,
  "fxApproximate": false,
  "walletBalanceUnset": false,
  "breakdown": { "walletBalance": 2400, "expectedIncome": 0, "upcomingSubscriptions": 120, "upcomingRecurring": 800, "upcomingInstallments": 0, "goalContributions": 469.60, "buffer": 0 },
  "computedAt": "2026-09-19T10:00:00.000Z"
}
```

### Cash-Flow Forecast

```http
GET /insights/cash-flow-forecast
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The account's balance for the next 30 days, day by day, in the caller's display currency: regular income, subscriptions, recurring and planned expenses, plan payments, borrowed debts and a typical day of other spending. No AI. Cached 5 minutes.

**Response** `200 OK` — `CashFlowForecastResponse`; `days` has 31 entries, today first:
```json
{
  "baseCurrency": "PLN",
  "startBalance": 2400,
  "typicalDailySpend": 62.4,
  "spendingHistoryShort": false,
  "days": [ { "date": "2026-12-01", "balance": 2400, "scheduled": 0 } ],
  "events": [ { "date": "2026-12-05", "kind": "subscription", "label": "Netflix", "amount": -43 } ],
  "lowest": { "date": "2026-12-31", "balance": 485 },
  "endBalance": 485,
  "fxApproximate": false,
  "walletBalanceUnset": false,
  "irregularDailyIncome": 0,
  "expectedInflows": [],
  "computedAt": "2026-12-01T10:00:00.000Z"
}
```

Event `kind` is `income`, `subscription`, `recurring`, `planned`, `installment` or `debt`. `expectedInflows` (money others owe the user, `kind: "owed"`) and `irregularDailyIncome` are returned apart and are not in `days`. With under 14 days of history `spendingHistoryShort` is `true` and `typicalDailySpend` is 0. A tier-2 encrypted account gets only `encryptionRestricted: true` and `baseCurrency`. See `docs/wiki/features/cash-flow-forecast.md`.

### Bills Checklist

```http
GET /insights/bills-checklist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

What is left to pay in the account's current financial month: subscriptions and recurring expenses (weekly ones excluded), plan payments and borrowed debts, with overdue debts of earlier months. `status` is `paid`, `due` or `overdue`; `source` is `subscription`, `recurring`, `installment` or `debt`.

**Response** `200 OK` — `BillsChecklistResponse`:
```json
{
  "baseCurrency": "PLN",
  "periodStart": "2026-12-01",
  "periodEnd": "2026-12-31",
  "items": [
    {
      "key": "sub:uuid:2026-12-05",
      "source": "subscription",
      "label": "Netflix",
      "dueDate": "2026-12-05",
      "amount": 43,
      "status": "due",
      "route": "/subscriptions"
    }
  ],
  "totalRemaining": 43,
  "paidCount": 0,
  "dueCount": 1,
  "fxApproximate": false
}
```

An item may also carry `paidExpenseId`, `suggestedExpenseId` (a probable payment that was not ticked), `link` (an expense that looks like a plan payment) and `recordPrefill` (what to prefill when recording a recurring bill). Tier-2 accounts get only `encryptionRestricted: true` and `baseCurrency`. See `docs/wiki/features/bills-checklist.md`.

### Essential and Flexible Spending

```http
GET /insights/needs-wants?months=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Spending split into essential, flexible and unsorted per calendar month. `months` defaults to 6, clamped to 1–12. `categories` describes the current month; `source` says where the label came from (`user`, `default`, `inherited`, `none`). Set a label with `spendingNature` on `PATCH /categories/:id`.

**Response** `200 OK` — `NeedsWantsResponse`:
```json
{
  "baseCurrency": "PLN",
  "months": [ { "month": "2026-12", "essential": 2100, "flexible": 900, "unsorted": 50 } ],
  "current": { "essential": 2100, "flexible": 900, "unsorted": 50, "essentialPct": 70 },
  "categories": [
    { "categoryId": "uuid", "name": "Groceries", "icon": "cart", "nature": "essential", "source": "default", "amount": 1400 }
  ],
  "fxApproximate": false
}
```

Tier-2 accounts get only `encryptionRestricted: true` and `baseCurrency`. See `docs/wiki/features/needs-wants-split.md`.

### Context Hints

```http
GET /insights/hints?from=2026-12-01&to=2026-12-31&exclude=<account-id>,<account-id>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Facts for small in-app hints, computed without AI and cached for 10 minutes: categories that look alike, monthly charges not tracked as subscriptions, categories unused for six months, an expense and an income that look like one transfer between own accounts, merchants usually booked on another account. `from` and `to` affect only `otherAccountsActive`, which is `false` without them. `exclude` lists accounts left out of the all-accounts view. On an encrypted account (tier 1 or 2) the lists are empty.

**Response** `200 OK` — `ContextHintsResponse` (`packages/shared-types/src/dto/hints.ts`):
```json
{
  "accountId": "uuid",
  "similarCategories": [
    { "sourceId": "uuid", "targetId": "uuid", "reason": "sharedMerchants", "sharedMerchants": ["Lidl"] }
  ],
  "recurringCandidates": [],
  "unusedCategories": [ { "categoryId": "uuid", "type": "expense", "lastUsedAt": null } ],
  "otherAccountsActive": false,
  "mirrorPairs": [],
  "otherAccountMerchants": [],
  "currentAccountHasTransactions": true,
  "otherAccountsHaveTransactions": true
}
```

See `docs/wiki/features/context-hints.md`.

### Financial Wrapped

```http
GET /insights/wrapped?year=2026
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Free. A year-in-review card deck assembled from existing data; `year` outside `[2000, current year]` becomes the current year. With `month` (`1`–`12`) the deck covers the account's financial month that starts in that month; a future or invalid month becomes the current one. Only cards that have data are included; `hasEnoughData: false` with empty `cards` below 5 tracked rows or on a tier-2 encrypted account. Cached 1 hour.

**Response** `200 OK` — `WrappedResponse`: `{ "year", "month"?, "periodStart"?, "periodEnd"?, "baseCurrency", "generatedAt", "hasEnoughData", "fxApproximate", "cards": WrappedCard[] }` where each card is a discriminated union on `type` (`intro`, `total_tracked`, `top_merchant`, `biggest_month`, `top_category`, `category_mix`, `receipts_scanned`, `savings`, `personal_inflation`, `streak`, `outro`; only in a monthly deck: `biggest_purchase`, `busiest_weekday`, `vs_last_month`). See `docs/wiki/features/financial-wrapped.md`.

### Real Salary

"Is my raise keeping up with what my own money buys": the caller's confirmed salary income (12 months vs the prior 12) against a personal inflation rate from official Eurostat HICP data plus their own receipt price index, weighted by their spend across COICOP divisions. Everything is free except the PDF brief. Details: `docs/wiki/features/real-salary.md`; types: `packages/shared-types/src/dto/real-salary.ts`.

```http
GET /insights/real-salary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `RealSalaryResponse`:
```json
{
  "status": "ready",
  "baseCurrency": "PLN",
  "country": "PL",
  "countryGuessed": false,
  "dataMonth": "2026-08",
  "nominalChangePct": 6.0,
  "personalInflationPct": 4.8,
  "realChangePct": 1.1,
  "requiredRaisePct": 4.8,
  "breakdown": [ { "division": "CP01", "weight": 0.31, "ratePct": 5.2, "source": "receipts" } ],
  "topDrivers": ["CP01", "CP04"],
  "fxApproximate": false,
  "computedAt": "2026-09-27T10:00:00.000Z"
}
```

`status` other than `ready` (`no_salary_confirmed`, `salary_history_short`, `spend_under_3_months`, `no_inflation_source`, `encrypted`) means the figures are `null`/empty and the client shows the matching setup state.

```http
GET /insights/real-salary/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "profile": { "salaryKey": "string-or-null", "manualPreviousMonthly": null }, "candidates": [ { "key", "categoryId", "categoryName", "descriptionKey", "currencyCode", "typicalAmount", "occurrences" } ] }` — the saved choice plus detected salary-like income series to pick from.

```http
PUT /insights/real-salary/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "salaryKey": "<candidate key>", "manualPreviousMonthly": 7200 }
```

Viewer-blocked. `manualPreviousMonthly` is the monthly pay a year ago, in the salary's own currency, for when the history is too short. Both fields may be `null`. **Response** `200 OK` — the saved profile.

```http
GET /insights/real-salary/categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `[{ "id", "name", "icon", "coicopDivision", "spend", "spendCurrency" }]`, the account's expense categories with their spend over the last 12 months and the COICOP price group each is weighed under (changed with `coicopDivision` on `PATCH /categories/:id`).

```http
POST /insights/real-salary/brief?lang=pl
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Pro.** Returns a one-page PDF (`Content-Type: application/pdf`, `Content-Disposition: attachment; filename="real-salary-YYYY-MM-DD.pdf"`). `409` with `{ "message", "status" }` when the figure is not `ready`.

### Fat Finder

```http
POST /insights/fat-finder
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "month": 9, "year": 2026, "language": "en", "forceRegenerate": false }
```

**Pro.** An AI audit of a month's spending; finding types are `subscription`, `recurring_splurge`, `large_one_off`, `category_excess`, `service_overuse`. All fields optional (defaults: current month; the month is the account's financial month). The report is cached for 30 days, `forceRegenerate` bypasses that. Computed and labelled in the caller's `user.currencyCode`, never a row's currency. **Response** `201 Created` — `FatFinderResponse` (`packages/shared-types/src/dto/fat-finder.ts`).

---

## Month Close-Out

A checklist of gaps in the current month's data. Acts on the account in the `X-Account-Id` header. See `docs/wiki/features/month-end-close-out.md`.

### Get Close-Out Checklist

```http
GET /close-out
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Covers the account's current financial month. `uncategorized` counts expenses with no category; `duplicates` counts groups with the same date, amount, currency, merchant and description (listed in `duplicateGroups`); `recurring_missing` counts recurring bills not yet paid according to the [bills checklist](#bills-checklist) (listed in `missingRecurring` as the same items). `daysLeft` is 0 on the last day.

**Response** `200 OK` — `CloseOutChecklist` (`packages/shared-types/src/dto/close-out.ts`):
```json
{
  "periodStart": "2026-12-01",
  "periodEnd": "2026-12-31",
  "daysLeft": 2,
  "steps": [
    { "key": "uncategorized", "count": 3 },
    { "key": "duplicates", "count": 1 },
    { "key": "recurring_missing", "count": 0 }
  ],
  "duplicateGroups": [
    {
      "key": "closeout-dup:<hash>",
      "label": "Lidl",
      "date": "2026-12-20",
      "amount": 42.5,
      "currencyCode": "PLN",
      "items": [
        { "expenseId": "uuid", "authorName": "Anna", "createdAt": "2026-12-20T10:00:00.000Z" },
        { "expenseId": "uuid", "authorName": "Anna", "createdAt": "2026-12-20T10:01:00.000Z" }
      ]
    }
  ],
  "missingRecurring": [],
  "hasWork": true
}
```

### Keep Duplicates

```http
POST /close-out/keep-duplicates
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "expenseIds": ["uuid", "uuid"] }
```

Marks a group as separate purchases for the whole account, so it is not listed again. 2 to 200 server expense ids; `400` when any is not in this account. Viewer-blocked.

**Response** `204 No Content`

`CloseOutCron` runs daily (`30 9 * * *`) and, two days before the end of the period, sends one `month_end_closeout` push to users whose default account still has work to do. Users can switch it off (`notifyMonthEndCloseout`).

---

## Wishlist

Purchases put off for a cooling-off period. The list is personal: each user sees only their own items, even in a shared account (`X-Account-Id`). Writes are viewer-blocked. See `docs/wiki/features/wishlist-cooling-off.md`.

### List Wishlist

```http
GET /wishlist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Items still open (`WAITING` or `READY`), the soonest first, up to 100. `affordability` is the verdict on buying the item now, or `null` when it could not be computed. `savedByWaiting` sums the prices of dropped items per currency.

**Response** `200 OK` — `WishlistSummary` (`packages/shared-types/src/entities/wishlist.ts`):
```json
{
  "items": [
    {
      "id": "id",
      "accountId": "uuid",
      "name": "Headphones",
      "price": 899,
      "currency": "PLN",
      "url": "https://example.com/item",
      "waitHours": 168,
      "remindAt": "2026-12-08T10:00:00.000Z",
      "status": "WAITING",
      "createdAt": "2026-12-01T10:00:00.000Z",
      "affordability": {
        "affordable": true,
        "amount": 899,
        "currencyCode": "PLN",
        "safeToSpendToday": 84.2,
        "amountInBase": 899,
        "reasonCode": "within_available_tight",
        "baseCurrency": "PLN"
      }
    }
  ],
  "savedByWaiting": { "PLN": 1250 },
  "droppedCount": 4
}
```

### Add Wishlist Item

```http
POST /wishlist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Headphones",
  "price": 899,
  "currency": "PLN",
  "url": "https://example.com/item",
  "waitHours": 168
}
```

`name` is up to 200 characters, `price` above 0, `waitHours` from 1 to 8760. `url` is optional (`http` or `https`).

**Response** `201 Created` — the item, without `affordability`.

### Decide on an Item

| Method and path | Effect |
|-----------------|--------|
| `POST /wishlist/:id/buy` | Sets the status to `BOUGHT`; does not create an expense. `201` with the item |
| `POST /wishlist/:id/drop` | Sets the status to `DROPPED`; its price goes into `savedByWaiting`. `201` with the item |
| `DELETE /wishlist/:id` | Deletes the item for good. `204 No Content` |

`404` for an item that is not the caller's; `409` when `buy` or `drop` is called on an item already decided.

`WishlistCron` runs hourly (`5 * * * *`): an item whose wait is over becomes `READY` and its owner gets one push.

---

## AI Insights

**Pro** (`403` with `code: "TIER_REQUIRED"` on the free plan). Acts on the account in the `X-Account-Id` header. A newly generated answer counts against the monthly AI quota; a cached one does not.

### Get AI-Generated Insights

```http
GET /insights/ai-charts?language=en
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `language` | string | Response language code (en, ru, de, es, fr, pl, ua, be, nl, pt, br); anything else is answered in English |

**Response** `200 OK`
```json
{
  "insights": [
    {
      "id": "uuid",
      "insightType": "anomaly_spike",
      "title": "Food spending spike",
      "description": "Your food spending increased 45% compared to the 3-month average.",
      "severity": "warning",
      "chartConfig": {
        "chartType": "bar",
        "title": "Food Spending Comparison",
        "data": [
          { "label": "Average", "value": 200, "color": "#4ECDC4" },
          { "label": "This month", "value": 290, "color": "#E74C3C" }
        ]
      },
      "actionSuggestion": "Consider setting a budget for this category.",
      "generatedAt": "2026-02-10T12:00:00Z"
    }
  ],
  "generatedAt": "2026-02-10T12:00:00Z",
  "periodStart": "2026-02-01T00:00:00Z",
  "periodEnd": "2026-02-28T00:00:00Z"
}
```

**Note:** Covers the current calendar month, up to 5 insights. `insightType` is `anomaly_spike`, `category_comparison`, `trend_change`, `budget_burndown` or `savings_opportunity`; `severity` is `info`, `warning` or `critical`. Results are cached for 24 hours per account, language and currency. A tier-2 encrypted account gets an empty list and `encryptionRestricted: true`; the list is also empty when generation fails.

---

## Spending Story

**Pro** (`403` with `code: "TIER_REQUIRED"` on the free plan). Acts on the account in the `X-Account-Id` header. A newly generated answer counts against the monthly AI quota; a cached one does not.

### Generate Spending Story

```http
POST /insights/story
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "period": "month",
  "forceRegenerate": false,
  "language": "en"
}
```

**Body Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `period` | string | `week` or `month` (default `month`) |
| `forceRegenerate` | boolean | Force regeneration (bypasses 24h cache) |
| `language` | string | Response language code |
| `month`, `year` | number | The month the period starts in; needs both, default is the current period |

A month story covers the account's financial month. Amounts are converted to the caller's display currency.

**Response** `201 Created`
```json
{
  "story": {
    "id": "uuid",
    "accountId": "uuid",
    "periodLabel": "February 2026",
    "periodStart": "2026-02-01T00:00:00Z",
    "periodEnd": "2026-02-28T00:00:00Z",
    "blocks": [
      {
        "type": "hero_metric",
        "order": 1,
        "content": {
          "title": "Total Spent",
          "metrics": [{ "label": "Total", "value": "$1,250.00", "change": -12 }],
          "tone": "positive"
        }
      }
    ],
    "summary": "Great month! You spent 12% less than last month.",
    "generatedAt": "2026-02-10T12:00:00Z"
  },
  "isStale": false
}
```

**Block types:** `hero_metric`, `narrative_text`, `chart`, `comparison`, `callout`, `achievement`

`fxConverted` and `fxApproximate` are added when amounts were converted or left out for lack of a rate. A tier-2 encrypted account gets a story with no blocks and `encryptionRestricted: true`.

---

## Analytics Drill-Down

Acts on the account in the `X-Account-Id` header (the user's default account when it is omitted).

### Get Drill-Down Data

```http
POST /analytics/drill-down
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "level": "year",
  "startDate": "2026-01-01",
  "endDate": "2026-12-31",
  "currencyCode": "USD",
  "locale": "en"
}
```

**Body Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `level` | string | `year` (totals by month), `month` (by week), `week` (by day), `day` or `transactions` (the expenses themselves) |
| `parentId` | string | Optional; the `id` of the point that was opened, returned in `breadcrumb`. It does not filter: the dates do |
| `startDate` | ISO 8601 | Period start |
| `endDate` | ISO 8601 | Period end |
| `currencyCode` | string | Optional currency filter; without it amounts of all currencies are added together unconverted |
| `locale` | string | Optional; language of month and day labels (`en-US` by default) |

**Response** `201 Created`
```json
{
  "chart": {
    "chartType": "bar",
    "title": "Monthly Spending",
    "data": [
      { "label": "Jan", "value": 1200, "id": "2026-01" },
      { "label": "Feb", "value": 980, "id": "2026-02" }
    ],
    "drillDown": {
      "enabled": true,
      "currentLevel": "year",
      "nextLevel": "month"
    },
    "formatting": { "currencyCode": "USD", "showValues": true }
  },
  "breadcrumb": [
    { "level": "year", "label": "2026" }
  ]
}
```

At `day` and `transactions` the answer also has `transactions` (`id`, `description`, `amount`, `date`, `categoryName`, `currencyCode`), largest first, and the chart shows the top 10. `title` is always in English. A tier-2 encrypted account gets `encryptionRestricted: true` and no data.

---

## AI Services

Every `/ai/*` route is guarded by `JwtAuthGuard + AccountContextGuard`. "Metered" means the call costs the stated number of AI units, multiplied by the factor of the AI model the user has chosen; over the monthly limit it is `403 Forbidden`. A body field that is not listed is rejected with `400` on routes with a validated body.

### Transcribe Audio

```http
POST /ai/transcribe
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "audio": "<base64-encoded audio file>",
  "language": "en"
}
```

`audio` is required, up to 34,000,000 base64 characters (about 25 MB of audio); the format (m4a, wav, ogg, webm, mp3, flac) is detected from the file bytes. `language` is optional, max 10 characters. Metered (`voice`, 1.0).

**Response** `201 Created`
```json
{
  "text": "I spent twenty dollars on lunch today",
  "language": "en",
  "duration": 3.5
}
```

### Parse Expense from Text

```http
POST /ai/parse-expense
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "text": "I spent twenty dollars on lunch today at the Italian place"
}
```

`text` is required, max 10,000 characters. Metered (`parse`, 1.0).

**Response** `201 Created`
```json
{
  "amount": 20.00,
  "currencyCode": "USD",
  "description": "Lunch at Italian place",
  "categoryId": "uuid",
  "categorySuggestion": "Food & Dining",
  "confidence": 0.92,
  "merchant": "Italian place"
}
```

`amount` is `0` when the text states none; a missing currency falls back to the user's own. The response carries no date.

### Auto-Categorize Expense

```http
POST /ai/categorize
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Uber ride to airport"
}
```

`description` is required, max 2,000 characters, and is the only accepted field. Metered (`categorization`, 0.5).

**Response** `201 Created`
```json
{
  "categoryId": "uuid",
  "categoryName": "Transportation",
  "confidence": 0.95
}
```

### Scan Receipt

Accepts a receipt image (camera/gallery), a long receipt photographed in several parts, or a PDF file, encoded as base64. Metered (`ocr`, 2.0 per image).

```http
POST /ai/scan-receipt
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "imageBase64": "<base64-encoded file>",
  "userPrompt": "Split equally between two people",
  "mimeType": "application/pdf"
}
```

**Body Parameters**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `imageBase64` | string | One of the two | Base64-encoded image or PDF file |
| `images` | array | One of the two | 2–4 photos of one long receipt, top to bottom: `[{ "imageBase64", "mimeType"? }]`; JPEG, PNG or WebP only, no PDF. See `docs/wiki/features/long-receipt.md` |
| `userPrompt` | string | No | A note for the AI about this receipt (max 300 chars). Treated as a passive annotation, not as an instruction. |
| `mimeType` | string | No | Set to `application/pdf` for PDF files; omit for images |
| `password` | string | No | Password of a locked PDF (max 128 chars); not stored |
| `communityBaseline` | boolean | No | Allow `priceFindings` to fall back on the community price of the same store |

**PDF processing logic:**
- Text-based PDFs (e.g. digital invoices, at least 50 meaningful characters) — text is extracted and sent to AI as plain text (cheaper)
- Scanned/image PDFs — the full PDF file is sent to AI for visual analysis

**Errors** `400`: `image_or_images` (both or neither sent), `parts_count`, `parts_empty`, `parts_with_pdf`, `parts_mime`, `PDF_PASSWORD_REQUIRED`, `PDF_PASSWORD_INCORRECT`. The AI units of a request refused with one of these codes are given back.

**Response** `201 Created`
```json
{
  "amount": 11.32,
  "discountAmount": null,
  "depositAmount": null,
  "paymentMethod": "card",
  "paymentCard": "Visa •1234",
  "currencyCode": "USD",
  "description": "Whole Foods Market (2 items)",
  "categoryId": "uuid",
  "categorySuggestion": "Groceries",
  "merchant": "Whole Foods Market",
  "date": "2024-01-15",
  "confidence": 0.88,
  "receiptItems": [
    { "description": "Organic Apples", "canonicalName": "Organic apples", "quantity": 1, "unitPrice": 5.99, "totalPrice": 5.99 },
    { "description": "Almond Milk", "canonicalName": "Almond milk", "quantity": 1, "unitPrice": 4.49, "totalPrice": 4.49 }
  ],
  "location": { "lat": 40.7484, "lng": -73.9857, "name": "123 Main St, New York" },
  "priceFindings": [],
  "categorySplits": [],
  "fuel": null,
  "documentKind": null,
  "fingerprint": "<sha-256 hex>",
  "possibleDuplicate": null
}
```

- `paymentMethod` — `cash`, `card`, `transfer`, `other`, or `null` when the receipt does not say; `paymentCard` only with `card`.
- `receiptItems[]` may also carry `lineDiscount` (money off that line, already inside `discountAmount`), `categoryId` and `categoryName`. See `docs/wiki/features/receipt-line-discounts.md`.
- `categorySplits` — always present, empty when there is nothing to split: `[{ "categoryId", "categoryName", "amount", "percentage", "itemIndexes" }]`; `categoryId` is `null` for a category that does not exist yet. See `docs/wiki/features/receipt-category-split.md`.
- `fuel` — `{ "litres", "pricePerLitre", "fuelType" }` on a fuel-station receipt whose figures add up, else `null`.
- `documentKind` — `utility_bill` or `payment_plan` when the document is not a shop receipt, else `null`.
- `fingerprint` — SHA-256 of the file's base64 text; send it back when creating the expense. `possibleDuplicate` is the match described under **Receipt Duplicate Check**, or `null`.
- `scanAttestation` — a server-signed token, present only when the scan qualifies for the community price map; send it back when creating the expense.

**`location`** is the store's geocoded position, derived from the address printed on the receipt, or `null` when the address is missing or cannot be resolved. The server extracts the store (point-of-sale) address — ignoring the seller company's registered office — and geocodes it via OpenStreetMap/Nominatim (structured query, results cached). The client attaches this `location` when creating the expense. Geocoding is fail-silent: a lookup failure never blocks receipt scanning.

**`priceFindings`** (receipt price check) — lines on this receipt that cost measurably more than this user's own **median** price for that exact product at that exact store, over the last 12 weeks. **Always present, never omitted; an empty array means there is nothing to report.** Each entry:

```json
{
  "canonicalName": "Mleko Łaciate 3,2% 1L",
  "merchant": "Biedronka",
  "currencyCode": "PLN",
  "paidUnitPrice": 5.49,
  "baselineUnitPrice": 4.29,
  "quantity": 2,
  "changePct": 28.0,
  "overpaidAmount": 2.40,
  "source": "personal",
  "confidence": "high"
}
```

`baselineUnitPrice` is the median of the user's own prior purchases (`source: "personal"`), or, when the request sent `communityBaseline: true` and that history is too thin, the community price of the same store (`source: "community"`, always `confidence: "low"`). `confidence` is otherwise `"low"` when the baseline rests on exactly the minimum of 2 prior purchases, `"high"` on 3 or more — the client renders a "based on only two earlier purchases" caveat on `"low"` findings. At most 5 lines are reported. `overpaidAmount = (paidUnitPrice − baselineUnitPrice) × quantity`. The comparison is **same product, same store, same currency only** — it is never converted or compared across stores or currencies, and a price rise larger than the configured cap is dropped as "probably a different product" rather than reported (see `RECEIPT_CHECK_MAX_RISE_PCT` in [ARCHITECTURE.md](./ARCHITECTURE.md#receipt-price-check)). This is deterministic arithmetic, not an AI call, and it never implies the user was overcharged or that a discount was withheld — only that the line costs more than usual and is worth a look.

### Geocode Search

Forward-geocode a typed query into candidate places for the expense location picker. Free (not an OpenAI call — no AI-usage cost).

```http
GET /ai/geocode/search?q=Biedronka%20Gdańsk&lat=54.35&lng=18.65
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `q` | string | Search text (required; queries shorter than 3 characters return `[]`) |
| `lat` | number | Optional. Caller's latitude — biases results toward the user's position |
| `lng` | number | Optional. Caller's longitude — biases results toward the user's position |

**Response** `200 OK`
```json
{
  "results": [
    { "lat": 54.3597, "lng": 18.5842, "name": "Biedronka, Piecewska, Gdańsk, Polska" },
    { "lat": 54.3190, "lng": 18.5824, "name": "Biedronka, Kazimierza Porębskiego, Gdańsk, Polska" }
  ]
}
```

Up to 5 candidates from OpenStreetMap/Nominatim. A query shorter than 3 characters, or any lookup failure, returns `{ "results": [] }` (fail-silent). Results are cached in Redis (1 h).

**Proximity bias:** when `lat` and `lng` are supplied (and are not `0,0`), the search is biased toward a ~150 km viewbox around that point (`bounded=0`, so far-away matches are still returned when nothing is nearby) and the returned candidates are re-sorted by distance to the origin before being trimmed to 5. The rounded origin is folded into the Redis cache key, so results are cached per location. Without `lat`/`lng` the behaviour is unchanged (backward compatible).

### Suggest Tags

```http
GET /ai/suggest-tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `description` | string | Expense description (required) |
| `merchant` | string | Merchant name (optional) |

**Response** `200 OK`
```json
{
  "tags": [
    {
      "name": "business-lunch",
      "confidence": 0.92,
      "source": "history",
      "existingTagId": "uuid"
    },
    {
      "name": "client-meeting",
      "confidence": 0.78,
      "source": "ai"
    }
  ]
}
```

Up to 5 tags. `existingTagId` is absent for a tag that does not exist yet.

**AI cost**: 0.5 units per call (`tag_suggestion`), whichever source answers

**Source values**: `history` (from similar past expenses), `embedding` (existing tags close in meaning), `ai` (generated by the model)

### Suggest Project

```http
POST /ai/suggest-project
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Paint for kitchen walls",
  "date": "2026-02-10",
  "locationName": "Home Depot"
}
```

**Response** `201 Created`
```json
{
  "projectId": "uuid",
  "projectName": "Kitchen Renovation",
  "confidence": 0.88
}
```

`description` (max 2,000 characters) and `date` (ISO 8601) are required, `locationName` (max 500) is optional. A project is looked for by its dates and name first, then by similarity in meaning, then by the model. Returns `null` when no suitable project is found (a model answer below 0.6 confidence is discarded).

**AI cost**: 0.5 units (`project_suggestion`)

### Chat with AI Assistant

Chat with the AI assistant to get financial advice and **execute actions** like creating expenses, budgets, or querying data.

```http
POST /ai/chat
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "message": "How much did I spend on food this month?"
}
```

**Body Parameters**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `message` | string | Yes | Max 10,000 characters |
| `conversationId` | string | No | Continue this conversation; omit to start a new one |
| `mentions` | array | No | Mentioned account members, `[{ "userId" }]`, max 50 |
| `isShared` | boolean | No | Make a new conversation visible to the whole account |

Metered (`chat`, 1.0). Every response also carries `aiResponded`, `userMessageId`, `userMessageCreatedAt` and, when the assistant answered, `assistantMessageId` and `assistantCreatedAt`. Mentioning another member in a shared conversation notifies them and the AI stays silent (`aiResponded: false`, empty `message`). On a fully encrypted (tier-2) account the message never reaches the model: `aiResponded: false`, `encryptionRestricted: true`. A viewer who asks for a write gets a read-only refusal as the message. See `docs/wiki/features/chat-architecture.md`.

**Response (Query)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "This month you've spent $342.50 on Food & Dining, which is 68% of your $500 budget. You have $157.50 remaining with 15 days left in the month."
}
```

**Response (Action Required - Write)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "I'd like to add expense 20.00 PLN for groceries. Please confirm or cancel this action.",
  "pendingAction": {
    "id": "action-uuid",
    "actionType": "create_expense",
    "data": {
      "amount": 20,
      "currencyCode": "PLN",
      "description": "groceries",
      "categoryName": "Shopping",
      "date": "2026-02-21"
    },
    "displaySummary": "add expense 20.00 PLN for \"groceries\" [Shopping]"
  }
}
```

**Response (Action Executed - Read)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Here are your expenses for last week...",
  "actionResult": {
    "actionType": "get_expenses",
    "success": true,
    "data": {
      "expenses": [...],
      "total": 245.50
    }
  }
}
```

**AI functions** (schemas: `apps/api/src/modules/ai/services/ai-tool-schemas.ts`)

Writes, require confirmation:
- `create_expense` — Create an expense
- `create_expenses` — Create several expenses from one message. See `docs/wiki/features/chat-multiple-expenses.md`
- `create_income` — Create an income
- `create_budget` — Create a budget
- `create_category` — Create an expense/income category
- `create_debt` — Create a lent/borrowed debt record
- `record_debt_repayment` — Record a repayment against a debt
- `update_goal_balance` — Update a savings goal's current balance
- `undo_last_action` — Undo the latest write made in this conversation in the last 15 minutes. See `docs/wiki/features/chat-undo-last-action.md`

Execute immediately:
- `get_expenses` — Query expenses; supports an optional `descriptionKeyword` for semantic product/line-item search, e.g. "how much did I spend on beer", and filters by category, payment method and card
- `get_budget_status` — Query budget status
- `get_category_breakdown` — Query spending by category
- `get_debt_summary` — Query debts with their remaining balances
- `check_affordability` — Affordability Oracle: deterministic afford/no-afford verdict from the Safe-to-Spend engine
- `add_to_shopping_list` / `remove_from_shopping_list` — Add items to the shopping list or remove them
- `get_shopping_suggestions` — What is running low, plus current deals on regular purchases
- `get_inflation_shield` — Stock-up-now recommendations and realized savings from the Inflation Shield engine
- `get_deposit_total` / `get_discount_total` — Deposits paid and discounts received over a period
- `get_utility_bills` — Utility bills and meter readings. See `docs/wiki/features/utility-bill-readings.md`
- `show_chart` — A ready-made chart, sent as a picture by the bots
- `draw_chart` — A chart built from the question. See `docs/wiki/features/adhoc-charts.md`
- `show_receipt` — A saved receipt. See `docs/wiki/features/chat-show-receipt.md`
- `search_help` — Search in the app's help

**Language Detection:**
The AI answers in the language of the message. It is detected from the message itself; when that is not enough, the user's app language is used, then the conversation history. All app languages are supported.

---

### Confirm Chat Action

Confirm a pending write action (one of the functions listed above as requiring confirmation; the rest execute immediately and never reach this endpoint). Requires the `editor` role or higher. Metered (`chat`, 0.5).

```http
POST /ai/chat/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "actionId": "action-uuid"
}
```

For `create_expenses` the body may also carry `skipIndexes` (row numbers to leave out) and `amountOverrides` (row number → corrected amount); at most 10 rows.

**Response** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Expense created successfully: 20.00 PLN for groceries.",
  "actionResult": {
    "actionType": "create_expense",
    "success": true,
    "data": {
      "id": "expense-uuid",
      "amount": 20,
      "currencyCode": "PLN",
      "description": "groceries",
      "category": "Shopping",
      "date": "2026-02-21"
    }
  }
}
```

The response also carries `assistantMessageId` and `assistantCreatedAt`. A pending action expires after 30 minutes. **Errors:** `404` — not found or expired; `400` — no row selected; `403` — viewer role, or `ACCOUNT_ARCHIVED`.

---

### Reject Chat Action

Reject a pending write action.

```http
POST /ai/chat/reject
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "actionId": "action-uuid",
  "reason": "Changed my mind"
}
```

`reason` is optional, max 500 characters. Not metered. The response also carries `assistantMessageId` and `assistantCreatedAt`.

**Response** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Action cancelled. I won't create that expense."
}
```

**Note:** `confirm`/`reject` are scoped to the user who initiated the pending action — only the sender who triggered the `pendingAction` can confirm or reject it, and only within their own account.

---

### List Chat Conversations

Returns the caller's pinned conversations (unbounded — every pinned conversation is included, however old) followed by up to 20 most-recently-updated non-pinned ones; a conversation already returned in the pinned group is not repeated. Both groups are ordered by `updatedAt` descending. Account-scoped: a conversation is visible when `accountId` matches the `X-Account-Id` header **AND** (`isShared` is true **OR** the conversation was created by the caller).

```http
GET /ai/chat/conversations
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "conversation-uuid",
    "title": "Food spending this month",
    "isShared": false,
    "isOwner": true,
    "isPinned": true,
    "createdAt": "2026-05-20T14:00:00Z",
    "updatedAt": "2026-05-20T14:30:00Z"
  }
]
```

---

### Get Conversation Messages

Returns the last 50 messages (user + assistant roles only) for a conversation. Same access predicate as the conversation list.

```http
GET /ai/chat/conversations/:id/messages
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "user",
    "content": "How much did I spend on food this month?",
    "senderUserId": "user-uuid",
    "senderName": "John",
    "mentionedUserIds": [],
    "tokensUsed": null,
    "createdAt": "2026-05-20T14:30:00Z"
  },
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "assistant",
    "content": "This month you've spent $342.50 on Food & Dining.",
    "senderUserId": null,
    "senderName": null,
    "mentionedUserIds": [],
    "tokensUsed": 512,
    "createdAt": "2026-05-20T14:30:02Z"
  }
]
```

---

### Poll Conversation

Returns messages newer than the `since` timestamp and refreshes the caller's Redis presence marker for the conversation (TTL 45s). Used by the mobile client to live-update a focused shared conversation (polled every ~4s).

```http
GET /ai/chat/conversations/:id/poll?since=2026-05-20T14:30:00Z
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `since` | ISO 8601 | Return only messages created after this timestamp (optional) |

**Response** `200 OK` — a bare array, oldest first, up to 50 messages:
```json
[
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "user",
    "content": "@John can you check this?",
    "senderUserId": "user-uuid",
    "senderName": "Anna",
    "mentionedUserIds": ["user-uuid"],
    "tokensUsed": null,
    "createdAt": "2026-05-20T14:31:00Z"
  }
]
```

---

### Toggle Conversation Sharing

Marks a conversation as shared (visible to all account members) or private (creator-only). **Creator-only** — any account member may share/unshare a conversation **they created**; the endpoint checks `conversation.userId === caller`, not the account role, so a member cannot change the sharing flag on someone else's conversation, even an account `owner`'s. Returns `403 Forbidden` when the caller is not the creator.

```http
PATCH /ai/chat/conversations/:id/shared
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "isShared": true
}
```

**Response** `200 OK`
```json
{
  "id": "conversation-uuid",
  "isShared": true
}
```

---

### Rename Conversation

Renames a conversation. **Creator-only**, checked in the same order as sharing: the conversation is looked up by `{ id, accountId }` first — a foreign account's conversation id returns `404 Not Found`, never `403`, so existence is never disclosed across an account boundary — *then* `conversation.userId !== caller` returns `403 Forbidden`. The write sets `updatedAt` back to the conversation's own current value: Prisma's `@updatedAt` only auto-bumps a field that is *absent* from the update, so without this a rename would move the conversation to the top of both the conversation list and the pinned ordering. No `ViewerBlockGuard`, matching `/shared`.

```http
PATCH /ai/chat/conversations/:id/title
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "title": "Groceries this week"
}
```

`title` is required, non-empty, max 100 characters.

**Response** `200 OK`
```json
{
  "id": "conversation-uuid",
  "title": "Groceries this week"
}
```

---

### Delete Conversation

Hard-deletes a conversation — no soft-delete flag, no undo. Same predicate and order as rename: `404` if the conversation isn't in the caller's account, `403` if the caller isn't its creator. Its messages and every member's pins on it are removed with it (`ChatMessage.conversation` and `ChatConversationPin.conversation` are both `onDelete: Cascade`). Deleting a conversation one of the chat bots (Telegram/WhatsApp/Slack) still has linked in its own per-user state is safe: `chat()` self-heals an unresolvable `conversationId` by silently starting a new conversation. No `ViewerBlockGuard`, matching `/shared`.

```http
DELETE /ai/chat/conversations/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `204 No Content`

---

### Pin or Unpin Conversation

Pins or unpins a conversation for the **calling user only** — a per-viewer preference, not a property of the conversation itself. Unlike rename, delete and sharing, this is **not creator-gated**: the access check is read visibility — `accountId` matches the header **AND** (`isShared` is true **OR** the conversation was created by the caller) — the same predicate `GET /ai/chat/conversations` uses, rather than `/shared`'s creator-only lookup. This is deliberate: a member who reads a co-owner's shared conversation needs a way to pin it too, and reusing the creator-only lookup here would let a member confirm the existence of — by pinning — a co-member's *private* conversation. Idempotent in both directions: pinning an already-pinned conversation and unpinning one that was never pinned are both no-ops. No `ViewerBlockGuard`.

```http
PUT /ai/chat/conversations/:id/pin
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "pinned": true
}
```

**Response** `200 OK`
```json
{
  "id": "conversation-uuid",
  "isPinned": true
}
```

### Search Conversations

```http
GET /ai/chat/conversations/search?q=groceries
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Case-insensitive search in the user and assistant messages of every conversation the caller can see. `q` is trimmed and cut to 100 characters; shorter than 2 returns nothing. Up to 20 conversations with up to 3 hits each. On a tier-2 account the result is empty with `encryptionRestricted: true`. See `docs/wiki/features/chat-conversation-search.md`.

**Response** `200 OK`
```json
{
  "results": [
    {
      "conversationId": "conversation-uuid",
      "title": "Food spending this month",
      "isShared": false,
      "updatedAt": "2026-05-20T14:30:00Z",
      "hits": [
        { "messageId": "message-uuid", "role": "user", "createdAt": "2026-05-20T14:30:00Z", "snippet": "…spend on groceries this month?" }
      ]
    }
  ],
  "encryptionRestricted": false
}
```

### Pinned Questions

The caller's own saved chat questions, the same in every account. See `docs/wiki/features/chat-pinned-questions.md`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/ai/chat/pinned-questions` | `[{ "id", "text", "createdAt" }]`, oldest first |
| `POST` | `/ai/chat/pinned-questions` | Body `{ "text": "How much did I spend this week?" }` (1–500 characters, not blank). `201`; pinning the same text again changes nothing; at most 8, then `400 PIN_LIMIT_REACHED` |
| `DELETE` | `/ai/chat/pinned-questions/:id` | `204`; `404` if it is not the caller's |

### Rate an Answer

```http
PUT /ai/chat/messages/:messageId/feedback
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "rating": "down", "reason": "wrong_numbers", "comment": "The total is too low", "locale": "en" }
```

One rating per user and assistant message; sending it again replaces it. `rating` is `up` or `down`. Optional: `reason` (`wrong_numbers`, `misunderstood`, `wrong_action`, `other`) and `comment` (max 280 characters), both kept only with `down`, and `locale` (max 10). Not metered. `404` when the message is not an assistant answer in a conversation the caller can see; `403 CHAT_FEEDBACK_UNAVAILABLE` on a tier-2 account. See `docs/wiki/features/chat-answer-feedback.md`.

**Response** `200 OK` — `{ "messageId", "rating", "reason" }`.

`DELETE /ai/chat/messages/:messageId/feedback` removes the rating, `204 No Content`.

### Parse Income from Text

```http
POST /ai/parse-income
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "text": "got 5000 zł salary today" }
```

AI-metered (`parse`, 1.0). Income counterpart of Parse Expense — matches against **income-type** categories. Same limits and response, without `merchant`.

### Extract Text from Image

```http
POST /ai/extract-text
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "imageBase64": "<base64>" }
```

AI-metered (`ocr`, 2.0). Plain OCR — returns `{ "text": "..." }` without receipt parsing.

### Scan a Price Tag

```http
POST /ai/scan-price-tag
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "imageBase64": "<base64>", "mimeType": "image/jpeg" }
```

Metered (`ocr`, 1.0). Reads one shelf price tag; creates nothing.

**Response** `201 Created`
```json
{
  "productName": "Butter 82%",
  "price": 6.99,
  "currencyCode": "PLN",
  "size": "200 g",
  "unitPriceText": "34.95 / kg",
  "regularPrice": 8.49,
  "promoUntil": "2026-09-30",
  "requiresLoyaltyCard": false
}
```

Every field except `requiresLoyaltyCard` can be `null`.

### Suggest Category

```http
GET /ai/suggest-category?description=Uber%20ride
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Tries the account's own history first, then falls back to the model. **Response** `200 OK` — `{ "categoryId", "categoryName", "confidence", "source": "history" | "ai" }`. An answer from history is free; the model fallback costs half an AI credit. At most 30 requests a minute; an empty `description` is `400`.

### Receipt Duplicate Check

```http
GET /ai/receipt-duplicate?fingerprint=<sha>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Stage 1 of the duplicate-receipt warning: has this exact file been scanned and saved before? The client sends only the fingerprint it computed on the device. `fingerprint` is the SHA-256 of the file's base64 text, 64 lowercase hex characters. Deliberately **not** AI-metered. Stage 2 (a different file with the same merchant/amount/currency/date ±1 day) is reported by `POST /ai/scan-receipt` itself. See `docs/wiki/features/receipt-duplicate-warning.md`.

**Response** `200 OK`
```json
{
  "duplicate": {
    "kind": "exact",
    "expenseId": "uuid",
    "clientId": "uuid",
    "merchant": "Lidl",
    "description": null,
    "amount": 84.37,
    "currencyCode": "PLN",
    "date": "2026-09-20T00:00:00.000Z",
    "source": "ocr"
  }
}
```

`duplicate` is `null` when nothing matches. `kind` is `exact` for the same file and `likely` for a stage 2 match, which may also carry `amountOnly` and `withoutItems`.

### Categorize Uncategorized Expenses / Incomes

```http
POST /ai/categorize-uncategorized
POST /ai/categorize-uncategorized-income
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked, **read-only**: suggests categories for the account's uncategorized rows; the client applies the reviewed result through the category endpoints and `PATCH /expenses/bulk` / `PATCH /incomes/bulk`. For expenses, merchant category rules are applied first, before any model call. Outside the monthly AI quota, with its own per-account daily ceiling (`AI_CATEGORIZE_MAX_PER_DAY`, shared by both passes). See `docs/wiki/features/categorize-uncategorized.md`.

**Response** `201 Created` — `CategorizeSuggestionsResponse` (`incomes` instead of `expenses` for the income pass, `packages/shared-types/src/dto/ai.ts`):
```json
{
  "expenses": [ { "id": "uuid", "clientId": "uuid", "merchant": "Orlen", "description": null, "amount": 250, "currencyCode": "PLN", "date": "2026-09-12" } ],
  "groups": [ { "categoryId": "uuid", "proposedName": null, "expenseIds": ["uuid"] } ],
  "unassigned": [],
  "skippedEncrypted": 0,
  "remainingToday": 4,
  "limitReached": false
}
```

Income rows have `source` instead of `merchant`; in both passes the ids are in `groups[].expenseIds`. A group with `categoryId: null` carries a `proposedName` for a category that does not exist yet.

### Savings Goals

All under JWT + account context. Types: `packages/shared-types/src/dto/goal.ts`.

```http
POST /ai/goals
Content-Type: application/json

{ "name": "Vacation", "targetAmount": 5000, "currencyCode": "EUR", "deadline": "2027-06-01" }
```
Viewer-blocked, AI-metered (`goal_plan`, 2.0). Creates the goal and an AI savings plan. `name` is at most 200 characters. **Response** `201 Created` — `{ "goal": SavingsGoal, "plan": GoalPlan }`.

```http
GET /ai/goals
GET /ai/goals/:id
GET /ai/goals/:id/progress
```
`progress` returns `{ "goal", "percentComplete", "onTrack", "projectedCompletionDate", "monthlyNeeded", "behindByAmount" }`; `projectedCompletionDate` is `YYYY-MM-DD` or `"N/A"`.

```http
PATCH /ai/goals/:id
Content-Type: application/json

{ "currentAmount": 1200 }
```
Viewer-blocked. Any of `name`, `targetAmount`, `deadline`, `currentAmount`, `status` (`active`, `paused`, `completed`, `failed`). An increase of `currentAmount` is also recorded as a contribution; reaching `targetAmount` completes an active goal.

```http
DELETE /ai/goals/:id
GET /ai/goals/:id/contributions
POST /ai/goals/:id/regenerate-plan
```
`DELETE` is viewer-blocked and returns `{ "success": true }`. `contributions` returns the last 20 contributions, newest first. `regenerate-plan` is viewer-blocked and AI-metered (`goal_plan`, 2.0).

---

## Analytics

The `/analytics/*` endpoints require the `X-Account-Id` header.

### Get Spending Summary

```http
GET /analytics/summary?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 | Period start (required) |
| `endDate` | ISO 8601 | Period end (required) |

**Response** `200 OK`
```json
{
  "period": {
    "start": "2026-09-01T00:00:00.000Z",
    "end": "2026-09-30T00:00:00.000Z"
  },
  "totalIncome": 5000.00,
  "totalExpenses": 2150.75,
  "totalDiscountSavings": 34.20,
  "netSavings": 2849.25,
  "expensesByCategory": [
    {
      "categoryId": "uuid",
      "categoryName": "Food & Dining",
      "amount": 542.30,
      "percentage": 25.2,
      "count": 15
    }
  ],
  "expensesByCurrency": [
    { "currencyCode": "USD", "totalExpenses": 2150.75, "transactionCount": 47 }
  ],
  "topExpenses": [
    {
      "id": "uuid",
      "description": "Monthly Rent",
      "amount": 1200.00,
      "date": "2026-09-01T00:00:00.000Z",
      "categoryName": "Housing"
    }
  ],
  "trends": {
    "vsLastPeriod": 16.3,
    "vsAverage": 7.5
  }
}
```

`topExpenses` holds up to 10 rows. `trends` are percentages: against the preceding period and against the average of the three previous calendar months. Refunds reduce the spend. Planned expenses do not count. Totals are in the caller's currency (`currencyCode`); an amount with no known rate is left out and `fxApproximate` is `true`. `expensesByCurrency` gives the unconverted split. On a tier-2 account the same shape comes back zeroed, with `"encryptionRestricted": true`.

### Get Spending Trends

```http
GET /analytics/trends?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 | Period start (required) |
| `endDate` | ISO 8601 | Period end (required) |

**Response** `200 OK` — a bare array of daily totals; a day without expenses is absent:
```json
[
  { "date": "2026-09-01", "amount": 450.25 },
  { "date": "2026-09-03", "amount": 38.90 }
]
```

On a tier-2 account the response is `{ "encryptionRestricted": true, "data": [] }` instead.

### Get Tag Breakdown

```http
GET /analytics/by-tag?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 | Period start (required) |
| `endDate` | ISO 8601 | Period end (required) |

**Response** `200 OK` — a bare array, sorted by `amount` descending:
```json
[
  {
    "tagId": "uuid",
    "tagName": "business-trip",
    "color": "#3498DB",
    "amount": 1250.00,
    "count": 8,
    "percentage": 35.2
  }
]
```

On a fully end-to-end encrypted (tier-2) account the response is `{ "encryptionRestricted": true, "data": [] }` instead.

### Get Project Breakdown

```http
GET /analytics/by-project
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

No query parameters — totals cover each project's whole lifetime. `budget` is `null` when the project has none.

**Response** `200 OK` — a bare array (or `{ "encryptionRestricted": true, "data": [] }` on a tier-2 account):
```json
[
  {
    "projectId": "uuid",
    "projectName": "Kitchen Renovation",
    "color": "#E67E22",
    "totalExpenses": 3200.00,
    "totalIncome": 0,
    "expenseCount": 8,
    "budget": 5000.00,
    "isArchived": false
  }
]
```

### Get Item Breakdown

```http
GET /analytics/items?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Top 50 receipt line items in the period by spend, grouped by description (trimmed, lower case). Only expenses scanned from a receipt (`source: "ocr"`) count; `count` is the total quantity. On a tier-2 account the response is `{ "encryptionRestricted": true, "data": [] }`.

**Response** `200 OK`
```json
[
  { "description": "milk 2%", "totalSpent": 42.60, "count": 12, "avgPrice": 3.55 }
]
```

### All-Accounts Analytics

```http
GET /all-accounts/analytics?start=2026-09-01&end=2026-09-30&exclude=<id>,<id>
Authorization: Bearer <token>
```

Spending and income across **every** account the caller is a member of, in the caller's `user.currencyCode`. User-scoped: no `X-Account-Id` header. `start` / `end` are `YYYY-MM-DD` and the period is at most 1096 days (`400` otherwise). `exclude` is a comma-separated list of account ids to leave out (a filter over memberships, never an allow-list). Tier-2 encrypted accounts are listed but never summed. Categories are merged by displayed name; planned expenses, split-bill receivables and transfers between included accounts are not counted. Details: `docs/wiki/features/all-accounts-analytics.md`.

**Response** `200 OK` — `AllAccountsAnalyticsResponse` (`packages/shared-types/src/dto/all-accounts.ts`): `currencyCode`, `start`, `end`, `groupId`, `fxApproximate`, `computedAt`, `totals`, `accounts[]`, `months[]`, `expenseCategories[]`, `incomeCategories[]`.

### Consolidated Report (all accounts / group)

```http
POST /all-accounts/reports
Authorization: Bearer <token>
Content-Type: application/json

{ "format": "pdf", "startDate": "2026-09-01", "endDate": "2026-09-30", "exclude": [], "groupId": "<group-uuid>" }
```

One PDF / Excel / CSV across all of the caller's accounts, or one group's (`groupId`, **Pro** — `403 TIER_REQUIRED` otherwise). `format` is `pdf`, `excel` or `csv`. Optional: `includeIncomes`, `includeExpenses`, `locale`, `exclude`. The file has Account and Note columns and a subtotal per account; noted rows are listed but not totalled. The report is stored with `accountId = null`, owned by the caller, and expires after 7 days; download it with `GET /reports/:id/download`. `400` when no account is left to include.

**Response** `201 Created`: `{ "reportId", "status": "completed", "downloadUrl", "fileName", "fileSize" }`.

### Account Groups (Pro)

All routes require the **pro** tier and are user-scoped (no `X-Account-Id`). At most 20 groups per user (`400 GROUP_LIMIT`). Someone else's group is `404`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/account-groups` | List the caller's groups: `[{ id, name, accountIds }]` |
| `POST` | `/account-groups` | Create. Body `{ "name": "Rentals", "accountIds": ["<uuid>"] }` (name 1-100 chars, 1-100 ids, caller must be a member of each) |
| `PATCH` | `/account-groups/:id` | Replace name and accounts (same body) |
| `DELETE` | `/account-groups/:id` | `204`. Delete the group only; accounts and data are untouched |
| `GET` | `/account-groups/:id/analytics?start=&end=` | The all-accounts analytics restricted to the group's accounts (re-filtered by current membership) |

### Get Savings Detail (discounts / deposits)

```http
GET /analytics/savings-detail?kind=discount&startDate=2026-01-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Backs the tappable "Discount savings" / "Deposits paid" rows on the Analytics tab — the same `Expense.discountAmount` / `Expense.depositAmount` columns the chat tools `get_discount_total` / `get_deposit_total` read. `kind` is required (`discount` or `deposit`, else `400`); `startDate` defaults to all time, `endDate` to today. Amounts are converted to the caller's `user.currencyCode`; a row with no exchange rate is excluded from `total` and flagged. Details: `docs/wiki/features/deposit-and-discount-totals.md`.

**Response** `200 OK` — `SavingsSummaryResponse` (`packages/shared-types/src/dto/analytics.ts`):
```json
{
  "kind": "discount",
  "encryptionRestricted": false,
  "total": 184.20,
  "receiptCount": 37,
  "byMerchant": [ { "merchant": "Biedronka", "amount": 96.10, "receiptCount": 21 } ],
  "recent": [ { "date": "2026-09-26", "merchant": "Lidl", "amount": 4.50, "expenseId": "uuid" } ],
  "totalsByCurrency": { "PLN": 184.20 },
  "baseCurrency": "PLN",
  "fxConverted": false,
  "fxApproximate": false,
  "unconvertedCount": 0,
  "truncated": false,
  "period": { "startDate": "2026-01-01", "endDate": "2026-09-30" }
}
```

### Render a Chat Chart

```http
POST /charts/adhoc/image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "measure": "expense",
  "subject": "Groceries",
  "subjectKind": "category",
  "groupBy": "month",
  "form": "bar",
  "period": "this_year"
}
```

Draws the chart the assistant proposed with `draw_chart` as a picture. The body holds only the description of the chart; the server computes the figures itself. Read-only, so viewers may call it. See `docs/wiki/features/adhoc-charts.md`.

**Body Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `measure` | string | `expense` or `income` |
| `subject` | string | Name of the project, category, tag, merchant or product (optional, max 80 characters); omit for everything |
| `subjectKind` | string | `auto`, `project`, `category`, `tag`, `merchant`, `text` |
| `groupBy` | string | `category`, `subcategory`, `merchant`, `day`, `week`, `month` |
| `form` | string | `pie`, `bar`, `line` |
| `period` | string | `this_week`, `this_month`, `last_month`, `last_3_months`, `this_year`, `all_time`, `custom` |
| `startDate`, `endDate` | string | `YYYY-MM-DD`, for `custom` |

**Response** `200 OK` — `image/png`, `Cache-Control: no-store`.

**Errors:**
- `403 TIER_REQUIRED` — the free tier covers only expenses of the whole account or one category, by category or subcategory, for this week or this month
- `422` — `{ "refusal": "needs_clarification", "names": [...] }` when the subject fits several names, or `{ "refusal" }` with `no_data`, `encrypted_full`, `encrypted_names`, `invalid_period` or `rate_limited` (10 new pictures per 10 minutes per user)

### Scheduled Chart Digests

Charts the Telegram bot sends on a schedule. JWT only, no `X-Account-Id`: the schedules belong to the user. They are created only in the bot, with `/chartdigest <chart> <weekly|monthly>`; there is no create route. At most 5 per user, one per chart type. See `docs/wiki/features/scheduled-chart-digest.md`.

```http
GET /users/me/chart-digests
DELETE /users/me/chart-digests/:id
Authorization: Bearer <token>
```

**Response** `200 OK` (`GET`)
```json
[
  {
    "id": "uuid",
    "channel": "telegram",
    "chartType": "by_category",
    "period": "last_month",
    "cadence": "monthly",
    "day": 1,
    "hour": 8,
    "lastSentAt": "2026-09-01T06:10:00.000Z"
  }
]
```

A weekly chart is sent on Monday and covers the week that just ended; a monthly one is sent on the 1st and covers `last_month`; both at 08:00 in the user's time zone, retried for up to 3 hours after a failure. Nothing is sent once the user has left the account. `lastSentAt` is `null` until the first successful send. `DELETE` returns `{ "success": true }`, or `404` when the schedule is not the caller's.

---

## Import

Bulk-create transactions from a Wise CSV statement. Both endpoints require `X-Account-Id`.

### Preview a Wise CSV upload

```http
POST /import/wise/preview
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<wise-statement.csv>
```

Max file size: 5 MB. Parses with `papaparse`, strips BOM, classifies each row as `expense` / `income` / `fx`, pairs FX conversion rows by shared `Payment Reference + Date + opposite sign`, folds `Total fees` into the absolute amount, and dedups by checking the `externalRef = 'wise:<TransferWise ID>'` against existing `Expense`/`Income`/`CurrencyExchange` rows in the account. A missing file is `400`.

**Response** `201 Created`
```json
{
  "status": "parsed",
  "detectedBankId": "wise",
  "totalRows": 124,
  "importable": 118,
  "skipped": 6,
  "rows": [
    {
      "idx": 0,
      "kind": "expense",
      "date": "2024-10-19",
      "amount": 22.19,
      "currencyCode": "EUR",
      "description": "Reserved.com Gdansk",
      "merchant": "Reserved.com Gdansk",
      "externalRef": "wise:5478821093",
      "alreadyImported": false
    },
    {
      "idx": 7,
      "kind": "fx",
      "date": "2024-10-15",
      "amount": 120.00,
      "currencyCode": "USD",
      "description": "Currency exchange",
      "externalRef": "wise:5478811010+5478811011",
      "alreadyImported": false,
      "fxFromCurrency": "USD",
      "fxFromAmount": 120.00,
      "fxToCurrency": "EUR",
      "fxToAmount": 109.50,
      "fxRate": 0.9125
    }
  ]
}
```

`suggestedCategoryName` is present only when a category is suggested. Rows can also carry the optional fields listed under **Preview a Bank Statement Upload**.

### Commit selected rows

```http
POST /import/wise/commit
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rows": [ /* WiseImportRow[] — only rows the user kept */ ]
}
```

Viewer-blocked. Kept for installed app versions older than 1.59.0; newer ones commit a Wise statement through `POST /import/bank/commit` with `bankId: "wise"`. Wraps every insert in one `prisma.$transaction`. Rows with `alreadyImported: true` are dropped server-side. Each created record gets `source: 'import'` (on `Expense`) and the `externalRef`. An `ImportBatch` is created so the import can be rolled back.

**Response** `201 Created`
```json
{
  "createdExpenses": 96,
  "createdIncomes": 19,
  "createdExchanges": 3,
  "batchId": "batch-uuid"
}
```

---

## Bank Import

Bulk-create transactions from a bank statement (CSV, XLSX, OFX or PDF). All endpoints require `X-Account-Id` and are guarded by `JwtAuthGuard + AccountContextGuard`.

Supported `bankId` values:

| Group | Ids |
|---|---|
| Poland | `mbank`, `pko`, `ing`, `millennium`, `pekao`, `erste` (PDF), `alior` (PDF) |
| Germany | `sparkasse`, `volksbank`, `dkb`, `ing-de`, `comdirect`, `commerzbank`, `n26` |
| Ukraine | `privatbank` (XLSX/CSV), `monobank` |
| Brazil | `nubank` |
| International | `revolut`; `wise` on commit only (preview has its own route, see **Import**) |
| Other budgeting apps | `monefy`, `wallet`, `moneymanager` |
| Not tied to a bank | `ofx` (any OFX file), `universal` (column mapping), `ai` (any bank PDF, read by the model) |

CSV encoding (UTF-8, Windows-1250, Windows-1251) is auto-detected. PDF statements (detected by the `%PDF` header) skip CSV header/mapping/fingerprint handling and have their text extracted before parsing. Details: `docs/wiki/features/bank-statement-import.md`.

### Preview a Bank Statement Upload

```http
POST /import/bank/preview?bankId=mbank&mappingId=<uuid>&encoding=auto
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<statement.csv | .xlsx | .ofx | .pdf>
```

Max file size: 5 MB, throttled to 20 requests/min. An inline `mapping` wins over everything; otherwise the parser is chosen in this order: `mappingId` → `bankId` → saved header-fingerprint → auto-detect → AI (only with the account's consent). A forced parser that reads no rows falls back to detection. FX rows (same date, opposite sign, different currency) are paired into a single `fx` row (`externalRef` `bank:<bankId>:fx:<date>:<from>:<to>`). Each row gets a deterministic `externalRef` (`bank:<bankId>:<isoDate>:<signedAmountCents>:<sha256(normalizedDesc).slice(0,8)>`); an identical row repeated in the same file gets a `#2`, `#3` suffix. Two dedup layers run: (1) exact `externalRef` match (re-import of the same file); (2) content match on `(date, signedAmountCents, currency)` against all account Expense/Income regardless of source. Matched rows are returned with `alreadyImported: true` (auto-unchecked in the UI).

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `bankId` | string | Force a specific bank parser (optional) |
| `mappingId` | string | Apply a saved column mapping (optional) |
| `encoding` | string | `auto`, `utf-8`, or `windows-1250` (optional) |

**Body Fields (multipart)**
| Field | Type | Description |
|-------|------|-------------|
| `file` | file | The statement file (CSV, XLSX, OFX or PDF) |
| `password` | string | Password of a locked PDF, max 128 characters (optional) |
| `mapping` | string | Inline `ColumnMapping` JSON for the universal parser (optional) |
| `delimiter` | string | CSV delimiter override (optional) |
| `amountFormat` | string | `polish` or `standard` (optional) |
| `dateFormat` | string | `auto`, `DD.MM.YYYY`, `DD-MM-YYYY`, or `YYYY-MM-DD` (optional) |

**Response** `201 Created`
```json
{
  "status": "parsed",
  "detectedBankId": "mbank",
  "totalRows": 124,
  "importable": 118,
  "skipped": 6,
  "parseErrors": 0,
  "headerFingerprint": "<sha-256 hex>",
  "rows": [
    {
      "idx": 0,
      "kind": "expense",
      "date": "2024-10-19",
      "amount": 22.19,
      "currencyCode": "PLN",
      "description": "Biedronka Gdansk",
      "merchant": "Biedronka",
      "externalRef": "bank:mbank:2024-10-19:-2219:9f8a2b1c",
      "suggestedCategoryName": "Groceries",
      "alreadyImported": false
    }
  ]
}
```

`status` is one of:
- `parsed` — `rows` is ready to review
- `needs_mapping` — the columns must be mapped by hand; comes with `headers` and `sampleRows`
- `needs_picker` — the bank was not recognised; comes with `supportedBanks`
- `needs_ai_consent` — the AI can read the file once the account agrees (see **Grant AI Import Consent**)

Depending on the file, the response may also carry `accounts`, `transferSuggestions`, `balanceCheck`, `currencyAssumed`, `extractionWarning`, `droppedPages`, `aiInferred`, `aiMapping`, `aiBankLabel`, `delimiter`, `amountFormat` and `dateFormat`. Optional row fields: `matchedExpenseId`, `possibleMerge`, `mergeCandidateIds`, `skipReason` (`card_bill_payment`, `savings_movement`), `paymentMethod`, `paymentCard`, `suggestedAccountId`, `categorySuggestions`, `duplicateAccountIds`. Types: `packages/shared-types/src/dto/import.ts`.

**Errors** `400`: `PARSE_FAILED`, `ENCODING_UNKNOWN`, `PDF_PASSWORD_REQUIRED`, `PDF_PASSWORD_INCORRECT`.

### Commit Selected Rows

```http
POST /import/bank/commit
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rows": [ /* ImportRow[] — only rows the user kept */ ],
  "bankId": "mbank",
  "headerFingerprint": "<sha-256 hex>",
  "mapping": { "date": "Data", "amount": "Kwota", "description": "Opis" },
  "saveMapping": { "name": "My mBank export" }
}
```

Viewer-blocked. Writes every insert in one `prisma.$transaction` with `source: 'import'` and the deterministic `externalRef`. Rows with `alreadyImported: true` are dropped server-side; rows whose `externalRef` is already in the account or repeats within the request are left out and counted as `skippedDuplicates`. An `ImportBatch` is created in the same transaction so the import can be rolled back later (see **Import Batches**). The optional `saveMapping` persists the column mapping (keyed by `headerFingerprint`) for auto-application on future imports; it works only together with `mapping` and `headerFingerprint`.

**Response** `201 Created`
```json
{
  "createdExpenses": 96,
  "createdIncomes": 19,
  "createdExchanges": 3,
  "createdTransfers": 0,
  "skippedTransferPairs": 0,
  "checkedExpenses": 0,
  "skippedDuplicates": 6,
  "parseErrors": 0,
  "savedMappingId": "mapping-uuid",
  "batchId": "batch-uuid"
}
```

Other optional body fields: `importGroupId` (ties together the batches of one statement split between accounts), `transferPairs` (`[{ "rowIdx", "counterpartId" }]` — rows that are transfers between the user's own accounts), `markCleared` and `confirmedExpenseIds` (mark expenses already recorded as checked against the statement), and `delimiter`, `encoding`, `amountFormat`, `dateFormat` for the saved mapping. A row may carry a `categoryId`. `batchId` is absent when nothing was inserted.

### List Saved Mappings

```http
GET /import/bank/mappings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Returns the account's saved column mappings (one per `headerFingerprint`).

### Create a Saved Mapping

```http
POST /import/bank/mappings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "My bank export",
  "headerFingerprint": "<sha-256 hex>",
  "bankId": "universal",
  "mapping": { "date": "Data", "amount": "Kwota", "description": "Opis" },
  "delimiter": ";",
  "encoding": "windows-1250",
  "amountFormat": "polish",
  "dateFormat": "DD.MM.YYYY"
}
```

Viewer-blocked. Defaults: `bankId` `universal`, `delimiter` `;`, `encoding` `utf-8`, `amountFormat` `polish`, `dateFormat` `auto`.

**Response** `201 Created` — the saved mapping.

### Delete a Saved Mapping

```http
DELETE /import/bank/mappings/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. **Response** `204 No Content`; `404` when the mapping is not in this account.

### Request a New Bank

Forwards a bank-support request (name, optional notes, optional example statement) to the **ops Telegram chat** — never to the requesting user.

```http
POST /import/bank/request-bank
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<example-statement.csv | example-statement.pdf>   (optional)
bankName=Example Bank
notes=CSV export from the mobile app
```

Max file size: 5 MB. At most 5 requests per 10 minutes.

**Response** `201 Created`
```json
{ "ok": true }
```

`ok` is `false` when the message could not be delivered.

### Grant AI Import Consent

```http
POST /import/bank/ai-consent
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked, throttled 20/min. Records the account's one-time consent to send statement fragments to the AI provider when no bank parser recognises a file. Preview never grants it: the flow is preview → `needs_ai_consent` → user accepts → this call → preview again. Returns `{ "ok": true }` (`201`); `400 E2EE_UNSUPPORTED` on a tier-2 account. See `docs/wiki/features/ai-statement-import.md`.

---

## Import Batches

Tracks committed imports (Wise + bank) so they can be rolled back. All endpoints require `X-Account-Id` and are guarded by `JwtAuthGuard + AccountContextGuard`.

### List Import Batches

Returns the last 20 import batches for the account. `canRollback` is `true` when the batch is still `committed` and within the 30-day rollback window.

```http
GET /import/batches
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "batches": [
    {
      "id": "batch-uuid",
      "source": "bank:mbank",
      "importedAt": "2026-05-20T14:00:00Z",
      "rowCount": 118,
      "status": "committed",
      "canRollback": true
    }
  ]
}
```

`source` is `wise` or `bank:<bankId>`; `status` is `committed` or `rolled_back`. The user who imported a statement split between accounts also sees `linkedAccountNames`, the other accounts it went to.

### Get an Import Report

```http
GET /import/batches/:id/report
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

What the imported statement says about the user's money, in the caller's currency. `404` when the batch is not in this account. With fewer than 10 imported expenses, or on a tier-2 account, `hasEnoughData` is `false` and the lists are empty.

**Response** `200 OK` — `ImportReportResponse` (`packages/shared-types/src/dto/import.ts`):
```json
{
  "batchId": "batch-uuid",
  "baseCurrency": "PLN",
  "fxApproximate": false,
  "hasEnoughData": true,
  "periodStart": "2026-07-01",
  "periodEnd": "2026-09-30",
  "monthsCovered": 3,
  "expenseCount": 118,
  "totalSpent": 9420.50,
  "totalIncome": 21000.00,
  "monthlyAverageSpend": 3140.17,
  "categories": [ { "categoryId": "uuid", "name": "Groceries", "color": "#2ECC71", "amount": 2810.40, "percentage": 29.8 } ],
  "topMerchants": [ { "name": "Biedronka", "visits": 31, "amount": 1645.20 } ],
  "subscriptions": [ { "name": "Netflix", "amount": 43.00, "currencyCode": "PLN", "billingCycle": "monthly", "charges": 3, "lastDate": "2026-09-14", "nextRenewalDate": "2026-10-14", "categoryId": "uuid" } ],
  "duplicates": [ { "payee": "Orlen", "amount": 250.00, "currencyCode": "PLN", "date": "2026-08-03", "expenseIds": ["uuid", "uuid"] } ],
  "budgetSuggestions": [ { "categoryId": "uuid", "name": "Groceries", "monthlyAmount": 950 } ]
}
```

At most 6 categories and 5 entries in each of `topMerchants`, `duplicates` and `budgetSuggestions`.

### Roll Back an Import Batch

Viewer-blocked. Soft-deletes (`isDeleted: true`) every transaction created by the batch and clears their `externalRef` so the same file can be re-imported cleanly, then marks the batch `rolled_back`. Transfers between own accounts that the import created are removed and the entries they replaced come back. When one statement was split between accounts, the caller's other batches of it are rolled back too; `rolledBack` is the total.

```http
DELETE /import/batches/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{ "rolledBack": 118 }
```

**Errors:**
- `404 Not Found` — Batch not found in this account
- `403 Forbidden` — Already rolled back, or the 30-day rollback window has expired

---

## WhatsApp

The WhatsApp bot runs on the Meta Business Cloud API. The webhook endpoints are **excluded from the `/api/v1` prefix** — their full path is `/whatsapp/webhook` (no version prefix). They are not JWT-guarded; inbound events are verified by HMAC signature instead.

### Webhook Verification (Handshake)

Meta sends a GET handshake when the webhook is registered. The endpoint echoes back the `hub.challenge` only when `hub.mode=subscribe` and `hub.verify_token` matches the configured `WHATSAPP_VERIFY_TOKEN`.

```http
GET /whatsapp/webhook?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=<challenge>
```

**Response** `200 OK` — plain-text `hub.challenge` value (or `403 Forbidden` on mismatch).

### Inbound Webhook Event

Receives WhatsApp message events. The request body is verified with an HMAC-SHA256 signature (`X-Hub-Signature-256` header) computed over the raw request body using `WHATSAPP_APP_SECRET`. On a valid signature the endpoint ACKs `200` immediately and dispatches the update asynchronously (Meta retries on any non-200).

```http
POST /whatsapp/webhook
X-Hub-Signature-256: sha256=<hmac>
Content-Type: application/json

{ /* Meta WhatsApp webhook payload */ }
```

**Response** `200 OK` (empty) on success, `401 Unauthorized` on an invalid/missing signature.

### Generate WhatsApp Link Code

JWT-guarded (also requires `X-Account-Id`). Generates an 8-character linking code (upper-case letters and digits, without the look-alikes 0, O, 1, I, L) that the user sends to the bot via a `wa.me` deep link to connect their WhatsApp number. The code is valid for 10 minutes and a new one cancels the previous. One chat may try 5 codes in 15 minutes. The Telegram and Slack codes work the same way.

```http
POST /users/me/whatsapp-link-code
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `201 Created`
```json
{
  "code": "K7MP2XQ9",
  "expiresAt": "2026-05-20T14:10:00Z",
  "waPhoneNumber": "+15551234567"
}
```

### Get WhatsApp Link Status

```http
GET /users/me/whatsapp-link
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
{
  "linked": true,
  "waPhoneNumber": "+15559876543",
  "waProfileName": "John Doe",
  "linkedAt": "2026-05-19T10:00:00Z"
}
```

Returns `{ "linked": false }` when no WhatsApp number is linked.

### Unlink WhatsApp

```http
DELETE /users/me/whatsapp-link
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
{ "success": true }
```

## Telegram and Slack Bots

Both bots mirror the WhatsApp section above: an unauthenticated webhook verified by a secret, plus JWT-guarded linking endpoints under `/users/me`. Bot details: `docs/wiki/telegram-bot.md`, `docs/wiki/slack-bot.md`.

### Telegram Webhook

```http
POST /telegram/webhook
X-Telegram-Bot-Api-Secret-Token: <secret>
```

Excluded from `/api/v1`. `403` when the secret header does not match; otherwise the update is handled and `200` returned.

### Telegram Linking

```http
POST /users/me/telegram-link-code      (JWT + X-Account-Id)
GET /users/me/telegram-link            (JWT)
DELETE /users/me/telegram-link         (JWT)
```

`POST` returns `{ "code", "expiresAt", "botUsername" }` — the user sends `/link <code>` to the bot; the link is bound to the account in `X-Account-Id`. `GET` returns `{ "linked": true, "telegramUsername", "linkedAt" }` or `{ "linked": false }`. `DELETE` returns `{ "success": true }`.

### Slack Events and Interactivity

```http
POST /slack/events
POST /slack/interactivity
X-Slack-Signature: v0=<hmac>
X-Slack-Request-Timestamp: <unix>
```

Excluded from `/api/v1`. Verified with the `v0=` HMAC scheme over the raw body using `SLACK_SIGNING_SECRET` (`401` on failure); `url_verification` echoes the challenge. `interactivity` is form-encoded (button presses).

### Slack Install (multi-workspace OAuth)

```http
GET /slack/install
GET /slack/oauth/callback?code=...&state=...
```

Excluded from `/api/v1`, public. `install` stores a one-time state in Redis (10 min) and redirects to Slack's authorize URL (`503` page when OAuth is not configured); `callback` validates the state, exchanges the code and stores the encrypted installation, rendering an HTML result page.

### Slack Linking

```http
POST /users/me/slack-link-code         (JWT + X-Account-Id)
GET /users/me/slack-link               (JWT)
DELETE /users/me/slack-link            (JWT)
```

`POST` returns `{ "code", "expiresAt" }`; `GET` returns `{ "linked": true, "slackProfileName", "linkedAt" }` or `{ "linked": false }`.

---

## Synchronization

All sync endpoints require `X-Account-Id` header.

### Push Changes

```http
POST /sync/push
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "changes": [
    {
      "entityType": "expense",
      "entityId": "client-uuid",
      "operation": "create",
      "accountId": "account-uuid",
      "clientVersion": 1,
      "payload": {
        "categoryId": "uuid",
        "amount": 29.99,
        "currencyCode": "USD",
        "description": "Coffee",
        "date": "2026-09-15T10:00:00Z"
      }
    },
    {
      "entityType": "expense",
      "entityId": "client-uuid-2",
      "operation": "update",
      "accountId": "account-uuid",
      "clientVersion": 2,
      "payload": { "amount": 35.00 }
    },
    {
      "entityType": "expense",
      "entityId": "client-uuid-3",
      "operation": "delete",
      "accountId": "account-uuid",
      "clientVersion": 3,
      "payload": {}
    }
  ]
}
```

Viewer-blocked. `entityId` is the id the device gave the record; an encrypted record also carries `encryptedPayload` and `encryptionKeyVersion`. The payload of each type is defined in `packages/shared-types/src/dto/sync.ts`.

Accepted `entityType` values: `expense`, `expense_item`, `income`, `tag`, `child`, `expense_child`, `project`, `portfolio_holding`, `investment_transaction`, `shopping_list`, `shopping_list_item`, `tripExpenseShare`, and the links `expense_tag`, `income_tag`, `project_expense`, `project_income`, `expense_category_split`. `budget` and `category` changes always come back as `error`: they are written through `/budgets` and `/categories`.

**Response** `201 Created`
```json
{
  "results": [
    { "entityId": "client-uuid", "status": "success", "serverId": "server-uuid", "serverVersion": 1 },
    { "entityId": "client-uuid-2", "status": "conflict", "serverVersion": 4, "serverData": { } },
    { "entityId": "client-uuid-3", "status": "error", "error": "Entity not found" }
  ],
  "serverTimestamp": "2026-09-15T10:30:00.000Z",
  "summary": { "success": 1, "conflicts": 1, "errors": 1 }
}
```

Results are in the order of the changes, and one failed change does not stop the rest. For `expense`, `expense_item` and `income` a `clientVersion` that differs from the stored version is a `conflict`: nothing is written and `serverData` holds the server's record. See `docs/wiki/features/offline-first-sync.md`.

### Pull Changes

```http
GET /sync/pull?since=2026-09-15T10:00:00Z
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `since` | ISO 8601 | Last sync timestamp (optional; omitted = everything) |

**Response** `200 OK`
```json
{
  "changes": [
    {
      "entityType": "expense",
      "entityId": "server-uuid",
      "operation": "update",
      "data": { },
      "version": 2,
      "timestamp": "2026-09-15T10:30:00.000Z"
    },
    {
      "entityType": "expense",
      "entityId": "server-uuid-2",
      "operation": "delete",
      "data": { },
      "version": 3,
      "timestamp": "2026-09-15T10:31:00.000Z"
    }
  ],
  "serverTimestamp": "2026-09-15T10:35:00.000Z"
}
```

`operation` is `update` for new and changed records and `delete` for removed ones. Types returned: `expense`, `expense_item`, `budget`, `category`, `income`, `tag`, `project`, `expense_tag`, `project_expense`, `expense_category_split`, `portfolio_holding`, `investment_transaction`, `shopping_list`, `shopping_list_item`, `child`, `expense_child`. The receipt image is never included.

---

## Gamification

All gamification endpoints require `X-Account-Id` header. Details: `docs/wiki/features/gamification.md`.

### Get Gamification Profile

```http
GET /gamification/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "totalXp": 85,
  "level": 1,
  "levelProgress": 85,
  "currentStreak": 3,
  "longestStreak": 5,
  "lastActivityDate": "2026-02-10T00:00:00.000Z",
  "achievements": [
    {
      "achievementId": "first_expense",
      "progress": 100,
      "isCompleted": true,
      "unlockedAt": "2026-02-10T12:00:00Z"
    }
  ],
  "recentBadges": [
    {
      "achievementId": "first_expense",
      "unlockedAt": "2026-02-10T12:00:00Z"
    }
  ]
}
```

`recentBadges` holds up to 5 of the latest unlocked achievements.

### Check Achievements

Evaluates all achievement rules, updates streak, and returns newly unlocked badges.

```http
POST /gamification/check
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `201 Created`
```json
{
  "newlyUnlocked": [
    { "achievementId": "first_expense", "unlockedAt": "2026-02-10T12:00:00.000Z" }
  ],
  "updatedProgress": [
    { "achievementId": "expenses_10", "progress": 30 }
  ],
  "streakUpdated": true,
  "currentStreak": 3
}
```

**Note:** Achievement checks are also triggered automatically (fire-and-forget) when creating expenses, incomes, or budgets.

### Get Achievement Definitions

Returns all available achievement definitions. `threshold` is absent where it does not apply; `titleKey` and `descriptionKey` are translation keys of the app.

```http
GET /gamification/definitions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "first_expense",
    "category": "milestone",
    "icon": "🌟",
    "rarity": "common",
    "threshold": 1,
    "xpReward": 10,
    "titleKey": "gamification.achievements.firstExpense.title",
    "descriptionKey": "gamification.achievements.firstExpense.description"
  }
]
```

**Achievement categories:** `budget`, `tracking`, `streak`, `milestone`, `savings`, `social`

**Rarity levels:** `common`, `rare`, `epic`, `legendary`

**XP system:** 100 XP per level. Achievement XP ranges from 10 (common) to 500 (legendary).

---

## Investments

Investment portfolio tracking with prices from the Twelve Data API and Yahoo Finance as a fallback. All endpoints require JWT + `X-Account-Id` header. The app shows this section only in an **investment** account (`type: 'investment'`); the API itself does not check the account type. Every write except `POST /investments/analytics` (which only reads) is viewer-blocked.

Holdings and transactions are returned as database rows, so decimal fields (`quantity`, `averageCostBasis`, `totalInvested`, `pricePerUnit`, `totalAmount`, `fee`, `currentPrice`) arrive as **strings**; the summary and analytics return numbers. Every id (`:id`, `holdingId`) may be the server id or the client's `localId`, which the server stores and returns as `clientId`.

### Search Assets

```http
GET /investments/assets/search?q=AAPL
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `q` | string | Search query (symbol or company name) |

**Response** `200 OK`
```json
[
  {
    "symbol": "AAPL",
    "name": "Apple Inc",
    "type": "stock",
    "exchange": "NASDAQ",
    "currency": "USD",
    "isRecommended": true
  },
  {
    "symbol": "AAPL.MX",
    "name": "Apple Inc",
    "type": "stock",
    "exchange": "BMV",
    "currency": "MXN",
    "isRecommended": false
  }
]
```

Up to 20 results, best match first; only the first has `isRecommended: true`. The array is empty for an empty query, when `TWELVE_DATA_API_KEY` is not set, or when the provider fails.

### List Holdings

```http
GET /investments/holdings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "accountId": "account-uuid",
    "userId": "user-uuid",
    "assetId": "asset-uuid",
    "asset": {
      "id": "asset-uuid",
      "symbol": "AAPL",
      "name": "Apple Inc",
      "type": "stock",
      "exchange": "NASDAQ",
      "currentPrice": "178.5",
      "priceCurrency": "USD",
      "logoUrl": null,
      "lastPriceUpdate": "2026-02-14T16:00:00.000Z"
    },
    "quantity": "10",
    "averageCostBasis": "165.25",
    "totalInvested": "1652.5",
    "notes": "Long-term hold",
    "isDeleted": false,
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z",
    "updatedAt": "2026-01-15T10:00:00.000Z"
  }
]
```

Newest first. Rows also carry `encryptedPayload` and `encryptionKeyVersion`.

### Create Holding

```http
POST /investments/holdings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "assetSymbol": "AAPL",
  "assetName": "Apple Inc",
  "assetType": "stock",
  "assetExchange": "NASDAQ",
  "assetCurrency": "USD",
  "notes": "Long-term hold"
}
```

`localId` must be a UUID; `assetExchange`, `assetCurrency` (default `USD`) and `notes` are optional.

**Asset Type Values**: `stock`, `crypto`, `etf`, `bond`, `commodity`

**Response** `201 Created` — the holding in the same shape as in the list, with `quantity`, `averageCostBasis` and `totalInvested` at zero.

**Errors:**
- `400 Bad Request` — the account already has a holding for this asset (a deleted one is reactivated instead)

### Delete Holding

```http
DELETE /investments/holdings/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`; `404` when the holding is not in this account.

**Note:** Deleting a holding also deletes all associated transactions. Both are soft deletes.

### List Transactions

```http
GET /investments/transactions?holdingId=uuid
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `holdingId` | UUID | Filter by holding (optional) |

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "accountId": "account-uuid",
    "userId": "user-uuid",
    "clientId": "client-uuid",
    "holdingId": "holding-uuid",
    "type": "buy",
    "quantity": "10",
    "pricePerUnit": "165.25",
    "totalAmount": "1652.5",
    "fee": "0",
    "date": "2026-01-15T00:00:00.000Z",
    "notes": "Initial purchase",
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z"
  }
]
```

Newest date first. `totalAmount` includes the fee: added to a buy, subtracted from a sell.

### Create Transaction

```http
POST /investments/transactions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "holdingId": "holding-uuid",
  "type": "buy",
  "quantity": 10,
  "pricePerUnit": 165.25,
  "fee": 0,
  "date": "2026-01-15",
  "notes": "Initial purchase"
}
```

**Transaction Type Values**: `buy`, `sell`

`localId` must be a UUID; `quantity` and `pricePerUnit` must be above zero; `fee` (default `0`) and `notes` are optional. A repeat with the same `localId` returns the existing transaction.

**Response** `201 Created` — the transaction row.

**Errors:**
- `400 Bad Request` — selling more than the holding has
- `404 Not Found` — holding not found in this account

**Note:** Creating a transaction automatically updates the holding's `quantity`, `averageCostBasis`, and `totalInvested` fields.

### Update Transaction

```http
PATCH /investments/transactions/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "quantity": 15,
  "pricePerUnit": 164.00,
  "notes": "Adjusted purchase"
}
```

All fields are optional: `quantity`, `pricePerUnit`, `fee`, `date`, `notes`. The type and the holding cannot be changed.

**Response** `200 OK` — the updated transaction row; the holding totals are recalculated.

### Delete Transaction

```http
DELETE /investments/transactions/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`. A soft delete; the holding totals are recalculated.

### Get Portfolio Summary

Returns aggregated portfolio metrics with current market values.

```http
GET /investments/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "summary": {
    "totalValue": 1785.00,
    "totalInvested": 1652.50,
    "totalPnL": 132.50,
    "totalPnLPercent": 8.02,
    "dayChange": 0,
    "dayChangePercent": 0,
    "holdings": [
      {
        "holdingId": "uuid",
        "assetId": "asset-uuid",
        "symbol": "AAPL",
        "name": "Apple Inc",
        "assetType": "stock",
        "quantity": 10,
        "averageCostBasis": 165.25,
        "currentPrice": 178.50,
        "marketValue": 1785.00,
        "totalInvested": 1652.50,
        "pnl": 132.50,
        "pnlPercent": 8.02,
        "dayChange": 0,
        "dayChangePercent": 0,
        "allocationPercent": 100
      }
    ]
  },
  "lastPriceUpdate": "2026-02-14T16:00:00.000Z"
}
```

**Limits:** the day change fields are always `0` (the previous close is not fetched). Totals are in USD; each row stays in its own `currency`. A holding whose currency has no known rate is left out of the totals and `fxApproximate` is `true`.

### Get Portfolio Analytics

Returns historical performance data with optional benchmark comparison, the allocation by asset type, and the top gainers and losers.

```http
POST /investments/analytics
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "period": "month",
  "benchmark": "SPY"
}
```

**Body Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `period` | string | Required: `week`, `month`, `quarter`, `year`, `all` (about 5 years) |
| `benchmark` | string | Benchmark symbol (optional), any symbol the price provider knows, e.g. `SPY`, `QQQ` |

**Response** `201 Created`
```json
{
  "performance": {
    "dates": ["2026-01-15", "2026-01-16", "2026-01-17"],
    "values": [1652.50, 1701.00, 1785.00],
    "investedValues": [1652.50, 1652.50, 1652.50],
    "benchmarkValues": [0, 0.45, 1.23],
    "benchmarkName": "SPY"
  },
  "allocation": [
    { "assetType": "stock", "value": 1785.00, "percentage": 100 }
  ],
  "topGainers": [{ "symbol": "AAPL", "pnlPercent": 8.02 }],
  "topLosers": []
}
```

The values use today's quantities and invested amount for every past date: past transactions are not replayed. `topGainers` and `topLosers` hold up to 5 entries each. `benchmarkValues` and `benchmarkName` are absent without a benchmark or its data.

**Benchmark Values:** Normalized percentages relative to the first day (benchmarkValues[0] = 0, subsequent values = cumulative % change).

### Get Asset Price History

```http
GET /investments/holdings/:id/price-history?days=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `days` | number | Number of days (default: 30) |

**Response** `200 OK` — closing prices, oldest first
```json
{
  "dates": ["2026-01-15", "2026-01-16"],
  "prices": [178.50, 179.10]
}
```

When the providers return nothing, the stored history (`asset_price_history`) is used. `404` when the holding is not in this account.

### Refresh Prices

Update the stored prices of all holdings in the portfolio.

```http
POST /investments/refresh-prices
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `201 Created` — `{ "success": true }`

**Note:** There is no scheduled refresh: prices are fetched when the summary is read or this endpoint is called. A fetched price is kept in memory for 5 minutes, a historical series for 24 hours, so a refresh within that time returns the cached price.

### AI Portfolio Insights

Get AI-generated insights for investment portfolio analysis. Available on all subscription tiers. Uses AI requests from monthly allowance.

```http
GET /investments/insights?language=en
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `language` | string | Language code (`en`, `ru`, `ua`, `de`, `es`, `fr`, `pl`, `pt`, `br`, `be`); any other value gives English |

**Response** `200 OK`
```json
{
  "insights": [
    {
      "id": "uuid",
      "insightType": "concentration_risk",
      "title": "High Concentration in AAPL",
      "description": "Apple Inc represents 45% of your portfolio, which exceeds the recommended 25% threshold for single-asset concentration.",
      "severity": "warning",
      "chartConfig": {
        "chartType": "donut",
        "title": "Portfolio Allocation",
        "data": [
          { "label": "AAPL", "value": 45, "color": "#FF6B6B" },
          { "label": "GOOGL", "value": 30 },
          { "label": "Others", "value": 25 }
        ]
      },
      "actionSuggestion": "Consider diversifying by reducing AAPL position to below 25% of portfolio value.",
      "generatedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "generatedAt": "2024-01-15T10:30:00Z",
  "portfolioSnapshotAt": "2024-01-15T10:30:00Z"
}
```

**Insight Types:**
| Type | Description |
|------|-------------|
| `concentration_risk` | Single asset dominates portfolio |
| `sector_imbalance` | Portfolio heavily weighted to one asset type |
| `underperformer` | Asset with a large loss |
| `overperformer` | Asset with a large gain |
| `benchmark_deviation` | Portfolio return differs from the SPY return over a month |
| `diversification_gap` | Missing asset types |
| `cost_basis_alert` | High unrealized gains/losses |
| `fee_impact` | Transaction fees eating returns |

The model picks the type and the `severity` (`info`, `warning`, `critical`). Its guidelines: critical — one asset above 40%, a position down more than 30%, one asset type above 70%; warning — 25–40%, 15–30% and 50–70% respectively; everything else is info.

**Notes:**
- Up to 5 insights, cached per account and language for 24 hours
- Costs 2.5 AI credits per generation, multiplied by the factor of the user's AI model; a cached answer and an empty portfolio cost nothing
- `insights` is an empty array for an empty portfolio and when generation fails
- Available on all subscription tiers

---

## Reports

All report endpoints require JWT authentication and the `X-Account-Id` header. None is viewer-blocked: a report belongs to the user who made it, and nobody else can list, download or delete it.

### Generate Report

```http
POST /reports/generate
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "format": "pdf",
  "startDate": "2025-01-01",
  "endDate": "2025-01-31",
  "categoryIds": ["category-uuid-1", "category-uuid-2"],
  "tagIds": ["tag-uuid-1"],
  "projectIds": ["project-uuid-1"],
  "currencyCode": "USD",
  "includeExpenses": true,
  "includeIncomes": true,
  "locale": "en"
}
```

**Format values**: `csv`, `pdf`, `excel`

**Response** `201 Created`
```json
{
  "reportId": "uuid",
  "status": "completed",
  "downloadUrl": "/reports/uuid/download",
  "fileName": "report_2025-01-01_2025-01-31.pdf",
  "fileSize": 102400
}
```

**Notes:**
- All formats (CSV, PDF, Excel) are available on all subscription tiers
- Accounts with `encryptionTier >= 2` will receive a `403 Forbidden` response
- `categoryIds`, `tagIds`, `projectIds`, `currencyCode`, `includeExpenses`, and `includeIncomes` are all optional filters; `includeExpenses` and `includeIncomes` default to `true`
- `currencyCode` keeps only the rows recorded in that currency. Totals are in the caller's `user.currencyCode`; an amount with no known rate is left out of them
- `locale` (optional) sets the language of the PDF
- Excel files have the `.xlsx` extension
- Split receivables are listed but not counted in the totals

### List Reports

```http
GET /reports
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "reports": [
    {
      "id": "uuid",
      "format": "pdf",
      "status": "completed",
      "fileName": "report_2025-01-01_2025-01-31.pdf",
      "fileSize": 102400,
      "createdAt": "2025-02-01T08:00:00Z",
      "expiresAt": "2025-02-08T08:00:00Z"
    }
  ]
}
```

**Notes:**
- Returns the caller's last 20 reports for this account, plus their consolidated all-accounts reports
- Reports expire after 7 days and are deleted by a daily cron (03:00 UTC)

### Download Report

```http
GET /reports/:id/download
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — Binary file

The response `Content-Type` depends on the report format:
| Format | Content-Type |
|--------|-------------|
| `csv` | `text/csv` |
| `pdf` | `application/pdf` |
| `excel` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |

The response includes a `Content-Disposition: attachment; filename="<fileName>"` header. An unknown or expired report answers `404`.

### Monthly Digest

```http
GET /reports/monthly-digest?month=2025-01
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`month` is required, in `YYYY-MM` form (`400` otherwise).

**Response** `200 OK`
```json
{
  "digest": {
    "cacheVersion": 2,
    "periodLabel": "2025-01",
    "currencyCode": "USD",
    "totalIncome": 5000.00,
    "totalExpenses": 3200.00,
    "savingsRate": 36.0,
    "topCategories": [
      {
        "categoryId": "uuid",
        "name": "Rent",
        "amount": 1200.00,
        "percentage": 37.50
      },
      {
        "categoryId": "uuid",
        "name": "Groceries",
        "amount": 850.00,
        "percentage": 26.56
      }
    ],
    "incomeChange": 5.2,
    "expenseChange": -3.1,
    "fxApproximate": false
  },
  "generatedAt": "2025-02-01T08:00:00.000Z"
}
```

**Notes:**
- Available on all subscription tiers; `403` for an account with `encryptionTier >= 2`
- A calendar month in the caller's `user.currencyCode`; up to 5 top categories. Planned expenses and split receivables are left out
- `fxApproximate: true` means an amount with no known rate was left out
- A closed month is cached for 7 days; a month in progress, or a result with `fxApproximate`, for 10 minutes

### Get Report Preferences

```http
GET /reports/preferences
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "weeklyEmailEnabled": false,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

### Update Report Preferences

```http
PATCH /reports/preferences
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "weeklyEmailEnabled": true,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

**Response** `200 OK`
```json
{
  "weeklyEmailEnabled": true,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

**Notes:**
- `weeklyEmailDay` accepts values `0` (Sunday) through `6` (Saturday)
- All fields are optional. The preferences are per user, not per account, and can be saved on any tier
- The weekly e-mail (daily cron at 08:00 UTC, sent on `weeklyEmailDay`) goes only to **Business** users
- The monthly digest e-mail (daily cron at 09:00 UTC, sent on the day the account's month turns over) goes only to **Pro** and **Business** users
- Both send one e-mail per account and skip accounts with `encryptionTier >= 2`

### Delete Report

```http
DELETE /reports/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true }`; `404` for an unknown report.

### Send Weekly Report Now

```http
POST /reports/trigger-weekly
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Runs the weekly e-mail report for all the caller's accounts immediately. **Response** `201 Created` — `{ "success": true }`, also when nothing was sent because the weekly e-mail is off or the user is not on Business.

---

## Backups

All `/backups` endpoints require JWT authentication and the `X-Account-Id` header. Only the restore is viewer-blocked. See `docs/wiki/features/account-backups.md`.

### Export Backup

```http
POST /backups/export
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `201 Created` — the JSON backup file of the account, as an attachment. The `X-Backup-Filename` and `X-Backup-Id` headers carry the file name and the id of the history record.
```json
{
  "version": 1,
  "appVersion": "1.0.0",
  "exportedAt": "2025-02-15T12:00:00.000Z",
  "accountId": "account-uuid",
  "fileName": "backup_1a2b3c4d_2025-02-15.json",
  "encrypted": false,
  "encryptionTier": 0,
  "entityCounts": {
    "expenses": 245,
    "incomes": 24,
    "budgets": 5,
    "categories": 18,
    "tags": 12,
    "projects": 3,
    "walletBalances": 2,
    "currencyExchanges": 4,
    "children": 1
  },
  "data": {
    "expenses": [],
    "incomes": [],
    "budgets": [],
    "categories": [],
    "tags": [],
    "projects": [],
    "walletBalances": [],
    "currencyExchanges": [],
    "children": []
  }
}
```

**Notes:**
- Available on all subscription tiers
- The `data` arrays contain the live records of each entity type; expenses carry their items, tags, category splits, projects and child links
- Not included: receipt images, other members' private expenses, inbound e-receipts
- A file over 50 MB is refused with `400`

### Restore Backup

```http
POST /backups/restore
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "data": "{\"version\":1,\"exportedAt\":\"2025-02-15T12:00:00.000Z\",...}",
  "overwrite": false
}
```

**Response** `201 Created`
```json
{
  "restoredCounts": {
    "expenses": 240,
    "incomes": 24,
    "categories": 2
  },
  "skippedCounts": {
    "expenses": 5,
    "incomes": 0,
    "categories": 16
  },
  "errors": []
}
```

**Notes:**
- Viewer-blocked (403). Both fields are required
- `data` is the JSON string of a previously exported backup; invalid JSON, a newer `version` or a missing `data` field gives `400`
- A record that already exists in the account (matched by client id, or by name for categories, tags and children) is skipped when `overwrite` is `false` and updated when it is `true`. Records that are not in the backup are never deleted
- The counts have a key only for the entity types present in the backup
- The restore is all or nothing: if any record fails, everything is rolled back, both counts are empty and `errors` lists the failures

### Backup History

```http
GET /backups/history
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The caller's own last 20 exports of this account.

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "version": 1,
    "entityCounts": {
      "expenses": 245,
      "incomes": 24,
      "budgets": 5,
      "categories": 18,
      "tags": 12,
      "projects": 3,
      "walletBalances": 2,
      "currencyExchanges": 4,
      "children": 1
    },
    "encrypted": false,
    "fileSize": 524288,
    "createdAt": "2025-02-15T12:00:00.000Z"
  }
]
```

#### Delete a History Record

```http
DELETE /backups/history/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Removes the record of an export whose file was never saved. Works only on the caller's own record made within the last hour; anything else is left alone. **Response** `200 OK` — `{ "success": true }` in both cases.

### Backup Status

```http
GET /backups/status
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Used by the backup reminder. **Response** `200 OK`:
```json
{
  "lastBackupAt": "2025-02-15T12:00:00.000Z",
  "transactionCount": 269,
  "encryptionTier": 0
}
```

`lastBackupAt` is the caller's last export of this account, or `null`. `transactionCount` leaves out planned expenses.

To export everything the server holds about the caller, across all accounts, use [Export All My Data](#export-all-my-data).

---

## Subscriptions and Billing

Our own Stripe billing (tiers Free / Pro / Business). Every route below is JWT-guarded except `redirect` and the webhook. Pricing and tier rules: `docs/wiki/features/subscription-pricing.md`, `docs/wiki/subscriptions.md`.

### List Plans

```http
GET /subscriptions/plans
Authorization: Bearer <token>
```

Prices in the caller's `user.currencyCode`, or in USD when that currency has no price list or its Stripe prices are not configured. **Response** — `PlansResponse`: `{ "currency", "symbol", "plans": [ { "tier": "pro", "name", "monthly": { "amount", "display", "priceEnvKey" }, "yearly": { ... }, "monthlyEquivalent", "features": [] } ] }`.

### Get Current Subscription

```http
GET /subscriptions/current
Authorization: Bearer <token>
```

**Response** — `{ "id", "tier", "status", "currentPeriodStart", "currentPeriodEnd", "cancelAtPeriodEnd", "trialStart", "trialEnd" }`. The row is created on first read (`free`, `active`); dates that are not set are absent.

### Get Usage

```http
GET /subscriptions/usage
Authorization: Bearer <token>
```

**Response** — `{ "tier", "aiRequestsUsed", "aiRequestsLimit", "resetAt", "percentUsed", "isTrialing", "bonusAiRequests" }`. `aiRequestsLimit` includes the bonus requests and is `-1` when unlimited.

### Create Checkout Session

```http
POST /subscriptions/checkout
Authorization: Bearer <token>
Content-Type: application/json

{ "priceId": "STRIPE_PRO_MONTHLY_PRICE_ID_PLN", "successUrl": "https://api.ai-budget.pl/api/v1/subscriptions/redirect?target=budget://subscription/success", "cancelUrl": "https://api.ai-budget.pl/api/v1/subscriptions/redirect?target=budget://subscription/cancel" }
```

`priceId` is a `priceEnvKey` from [List Plans](#list-plans), not a Stripe price id; only the keys offered for the caller's currency and the USD ones are accepted. The checkout starts with a 7-day trial, 14 days for a referred user.

**Response** `201 Created` — `{ "sessionId", "url" }`. `400` for a key that is not offered, a price that is not configured, or when a subscription is already active (use the portal).

### Create Billing Portal Session

```http
POST /subscriptions/portal
Authorization: Bearer <token>
Content-Type: application/json

{ "returnUrl": "https://..." }
```

**Response** `201 Created` — `{ "url" }`.

### Checkout Redirect

```http
GET /subscriptions/redirect?target=budget://subscription/success
```

Public. Stripe requires `https://` return URLs, so this redirects to the app deep link. Only `budget://subscription/success`, `budget://subscription/cancel` and `budget://subscription` are honoured; anything else redirects to `budget://subscription`.

### Stripe Webhook

```http
POST /webhooks/stripe
Stripe-Signature: t=...,v1=...
```

Excluded from `/api/v1`. Verified against the raw body (`400` on a missing or bad signature). Handles `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_succeeded` and `invoice.payment_failed`; other events are a no-op. **Response** `201 Created` — `{ "received": true }`. What each event changes: `docs/wiki/features/stripe-subscription-lifecycle.md`.

---

## Subscription Manager

The user's own recurring charges (Netflix, gym, …) — **not** our Stripe billing. JWT + account context. See `docs/wiki/features/subscription-manager.md`.

```http
GET /user-subscriptions
POST /user-subscriptions
PATCH /user-subscriptions/:id
DELETE /user-subscriptions/:id
```

Writes are viewer-blocked; `DELETE` returns `204`. Create body:
```json
{
  "name": "Netflix",
  "amount": 43.00,
  "currencyCode": "PLN",
  "billingCycle": "monthly",
  "nextRenewalDate": "2026-10-05",
  "categoryId": "uuid",
  "notes": "Family plan",
  "detectedFrom": "Netflix"
}
```

`categoryId`, `notes` and `detectedFrom` (the merchant a suggestion came from) are optional, as are the policy fields `policyType`, `policyNumber`, `policyRenewalDate` and `vehicleId` (see below). `billingCycle`: `weekly`, `monthly`, `quarterly`, `yearly`. `PATCH` accepts the same fields except `detectedFrom`, plus `isActive` and `cancelledAt`; `categoryId: null` clears the category. Setting `isActive: false` stamps `cancelledAt` (today by default); reactivating clears it and moves a past `nextRenewalDate` forward.

`GET` returns active subscriptions first, then by `nextRenewalDate`. Besides the stored fields each has `monthlyEquivalent`, `daysUntilRenewal` and `renewalDate` (the next renewal of a policy, or `null`).

A daily cron (08:00 UTC) books each due renewal as an expense and advances `nextRenewalDate` in one transaction, one period per run. Another (09:00 UTC) sends members a reminder 3 days before a renewal.

### Insurance Policies

A policy is a subscription with a `policyType`: `home`, `health`, `life`, `travel`, `pet`, `car`, `other`. `vehicleId` is accepted only for a `car` policy and must be a vehicle of this account (`400` otherwise). A cron (09:15 UTC) reminds members 30 and 7 days before a policy renews. See `docs/wiki/features/insurance-policies.md`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/user-subscriptions/insurance-summary` | Yearly cost of the active policies in `user.currencyCode` and its share of the last 12 months of income |
| `GET` | `/user-subscriptions/:id/record` | Files, claims and totals of one policy (`PolicyRecord`) |
| `POST` | `/user-subscriptions/:id/documents` | Attach a file: `{ "name", "mimeType", "dataBase64" }` |
| `GET` | `/user-subscriptions/:id/documents/:docId` | One file with its contents in `dataBase64` |
| `DELETE` | `/user-subscriptions/:id/documents/:docId` | Delete a file — `{ "success": true }` |
| `POST` | `/user-subscriptions/:id/claims` | Add a claim: `{ "date", "amount", "status", "note", "incomeId" }` |
| `PATCH` | `/user-subscriptions/:id/claims/:claimId` | Change a claim; every field is optional |
| `DELETE` | `/user-subscriptions/:id/claims/:claimId` | Delete a claim — `{ "success": true }` |

Writes are viewer-blocked. The summary response:
```json
{
  "currencyCode": "PLN",
  "yearlyTotal": 3240.00,
  "policyCount": 3,
  "excludedCount": 0,
  "incomeLast12Months": 96000.00,
  "incomeShare": 3.4,
  "fxApproximate": false
}
```

- `excludedCount` is the number of policies with no known exchange rate. `incomeShare` is a percentage, or `null` when there is no income or part of it could not be converted
- **Files:** PDF, JPEG, PNG or WebP, up to 5 MB each and 5 per policy (`409` `documents_limit`). `400` codes: `document_name`, `document_mime`, `document_empty`, `document_size`, and `not_a_policy` for a subscription without `policyType`. An encrypted account (`encryptionTier >= 1`) takes no files (`409` `documents_encrypted`)
- **Claims:** `date` and `amount` (from 0.01) are required; the currency is the policy's. `status`: `sent` (default), `paid`, `rejected`. `note` is up to 500 characters and refused in an encrypted account (`409` `claim_note_encrypted`). `incomeId` links the payout; it is kept only for `paid`, must be a non-debt income of this account (`400` `unknown_income`), and one income can pay one claim (`409` `claim_income_used`)

---

## Usage Details

#### Get Usage Details

```
GET /subscriptions/usage/details?month=3&year=2026
```

Returns detailed AI usage breakdown for a specific month.

**Query Parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `month` | number | No | Month (1-12), defaults to current |
| `year` | number | No | Year, defaults to current |

**Response:**
```json
{
  "month": 3,
  "year": 2026,
  "totalCost": 24.5,
  "totalRequests": 15,
  "summary": [
    { "feature": "chat", "count": 8, "totalCost": 8.0 },
    { "feature": "story", "count": 2, "totalCost": 6.0 }
  ],
  "logs": [
    { "id": "uuid", "feature": "chat", "cost": 1.0, "date": "2026-03-15T10:30:00.000Z" }
  ]
}
```

The example is shortened: `totalCost` and `totalRequests` count every row in `logs`. `summary` is sorted by cost. A refund is a row with a negative `cost`.

---

## Referrals

All referral endpoints require JWT authentication. No `X-Account-Id` header needed.

### Get My Referral Code

```http
GET /referrals/my-code
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "code": "AB3XK7"
}
```

Generates a unique 6-character code on first call, returns existing code on subsequent calls.

### Get Referral Stats

```http
GET /referrals/stats
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "referralCode": "AB3XK7",
  "totalReferrals": 3,
  "qualifiedReferrals": 1,
  "pendingReferrals": 2,
  "bonusAiRequests": 30,
  "nextMilestone": {
    "count": 5,
    "reward": "free_pro_month"
  }
}
```

`nextMilestone` is `null` when all milestones are reached.

Milestones:
- 5 qualified referrals → `free_pro_month` (Stripe promo code sent via email; needs `STRIPE_REFERRAL_COUPON_ID`, otherwise nothing is sent)
- 10 qualified referrals → `ambassador_badge` (only the `reward` name in this response; the server grants nothing for it)

### Get Referral List

```http
GET /referrals/list
Authorization: Bearer <access_token>
```

**Response:**
```json
[
  {
    "id": "uuid",
    "referredName": "Jane Doe",
    "status": "qualified",
    "createdAt": "2026-03-28T10:00:00.000Z",
    "qualifiedAt": "2026-04-04T03:00:00.000Z"
  }
]
```

**Referral statuses:**
| Status | Description |
|---|---|
| `pending` | Registered, waiting 7 days + activity confirmation (the account is active and synced within the last 7 days) |
| `qualified` | Active user confirmed, +30 AI requests granted to referrer |
| `expired` | 30 days passed without qualification |

A daily cron (03:00 UTC) moves pending referrals to one of the other two.

### Referral Code at Registration

Referral codes are applied during user registration via the optional `referralCode` field (4–10 capital letters and digits, otherwise `400`). A sign-up through `POST /auth/google` accepts it too:

```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "Jane Doe",
  "referralCode": "AB3XK7"
}
```

When a valid code is provided:
- A referral record is created with status `pending`
- The referrer receives a push notification

An unknown code is ignored: the registration still succeeds.

---

## Alerts

Proactive anomaly alerts generated automatically on expense write events and after import commits. All endpoints require JWT + `X-Account-Id` header.

**Alert types:**
| Type | Description |
|------|-------------|
| `category_spike` | The category's current-calendar-month total (per currency) is ≥30% above the average of the previous three months (at least two of them with spending) |
| `price_increase` | A tracked subscription or `recurringId` series charged **>10%** more than before (same currency) |
| `duplicate_charge` | Same payee (merchant, or description when no merchant) + amount + currency within **±1 calendar day** (same-import-batch pairs excluded). A receipt scan and a bank notification or a hand-entered expense of the same purchase are matched more loosely by payee, and the alert offers a merge |
| `recurring_suggestion` | 3+ same-amount charges from an untracked merchant on a regular cadence (monthly 25–35 d / weekly 6–8 d) — possible untracked subscription |
| `possible_merge` | Same payee within ±1 calendar day but in a **different currency** — possibly one purchase recorded twice |
| `price_overcharge` | A receipt line costs more than this user's own median price for that product at that store ([receipt price check](./ARCHITECTURE.md#receipt-price-check)). **Feed-only — never pushed** (`skipPush: true`); written only when `RECEIPT_CHECK_ALERTS_ENABLED=true` |

**Generation:** Alerts are produced **fire-and-forget** on expense create (manual/voice/OCR and all bots, plus mobile sync) and after bank/Wise import commits. Each alert type uses a deterministic `dedupKey` (`@@unique([accountId, dedupKey])`) so the same event never produces duplicate rows. Imports skip `duplicate_charge`, `possible_merge` and `price_overcharge`. A private expense gets no alert, and deleting an expense dismisses the alerts about it. See `docs/wiki/features/anomaly-alerts.md`.

**Push notifications:** sent via the `spending_anomaly` notification type, gated by the `anomalyAlerts` user preference (`GET/PATCH /users/me/notification-preferences`), capped at 3 pushes per account per calendar day (UTC). They go to the user who recorded the expense. `price_overcharge` is the one exception — it is written to the feed but is never pushed, since a notification arriving after the user has left the store has nothing actionable in it.

### List Alerts

Returns the last 50 non-dismissed alerts for the account (newest first) plus the count of unread alerts.

```http
GET /alerts?unread=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Description |
|-----------|------|-------------|
| `unread` | boolean | When `true`, returns only alerts where `readAt` is null (optional) |

**Response** `200 OK`
```json
{
  "alerts": [
    {
      "id": "uuid",
      "accountId": "account-uuid",
      "userId": "user-uuid",
      "type": "category_spike",
      "params": {
        "categoryId": "category-uuid",
        "categoryName": "Food & Dining",
        "percent": 78
      },
      "expenseId": "expense-uuid",
      "categoryId": "category-uuid",
      "readAt": null,
      "dismissedAt": null,
      "createdAt": "2026-06-10T14:22:00Z"
    }
  ],
  "unreadCount": 3
}
```

**`params` shape by type:**
| Type | Key fields |
|------|-----------|
| `category_spike` | `categoryId`, `categoryName`, `percent` |
| `price_increase` | `merchant`, `oldAmount`, `newAmount`, `currencyCode`, `percent` |
| `duplicate_charge` | `merchant`, `amount`, `currencyCode`, `otherExpenseId`, `suggestMerge` (`true`, only when a merge is offered) |
| `recurring_suggestion` | `merchant`, `amount`, `currencyCode`, `cycle` (`monthly` \| `weekly`) |
| `possible_merge` | `expenseId`, `otherExpenseId`, `merchant`, `currencyA`, `amountA`, `currencyB`, `amountB` |
| `price_overcharge` | `merchant`, `currencyCode`, `totalAmount` (string, sum of this receipt's `findings`), `findings` (`ReceiptCheckFinding[]`, see [Scan Receipt](#scan-receipt)) |

Amounts in `params` are strings with two decimals.

### Price Check Summary

How much the receipt price check has **found** above the user's usual prices since the start of the current calendar year. Powers the Analytics tab's "Found X above your usual prices this year" line. Declared before the `:id` routes on this controller (same route-ordering rule as `bulk`/`read-all` elsewhere in this API).

```http
GET /alerts/price-check-summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{
  "totalsByCurrency": { "PLN": 42.50, "EUR": 6.20 },
  "alertCount": 5,
  "since": "2026-01-01"
}
```

- **`totalsByCurrency`** — sum of `overpaidAmount` across every non-dismissed `price_overcharge` alert created this year, keyed by currency code. **A per-currency map on purpose, not one number**: this feature never converts between currencies anywhere, so a single blended total would require an FX conversion it deliberately doesn't do — adding a PLN total to an EUR total would misrepresent both.
- **`alertCount`** — the number of `price_overcharge` alerts counted (one per receipt; a receipt with several flagged lines still counts as one alert, since its `findings` array holds every line).
- **`since`** — the window start: always `YYYY-01-01` for the current UTC calendar year, never a rolling 365-day window.

Because `price_overcharge` alerts are only ever written when `RECEIPT_CHECK_ALERTS_ENABLED=true` (see [ARCHITECTURE.md](./ARCHITECTURE.md#receipt-price-check)), this endpoint returns `{ "totalsByCurrency": {}, "alertCount": 0, "since": "..." }` wherever that flag is off, even if receipts with findings were scanned — the findings still surface inline on the scan-confirmation screen and in the bot summary line regardless of the flag.

### Mark All Alerts Read

Marks all unread alerts in the account as read. **Viewer role blocked** (403).

```http
PATCH /alerts/read-all
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{ "success": true, "updated": 3 }
```

### Mark One Alert Read

Marks a single alert as read. **Viewer role blocked** (403).

```http
PATCH /alerts/:id/read
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
{ "success": true, "updated": 1 }
```

`updated` is `0` when the alert is unknown or already read; there is no `404`.

### Dismiss Alert

Soft-hides an alert (sets `dismissedAt`). Dismissed alerts are excluded from `GET /alerts`. **Viewer role blocked** (403).

```http
DELETE /alerts/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `{ "success": true, "updated": 1 }` (`updated` is `0` for an unknown alert)

### "Normal for Me"

Dismisses an alert and stops further alerts of the same type for the same subject: the category for `category_spike`, the merchant for every other type.

| Method | Path | Description |
|---|---|---|
| `POST` | `/alerts/:id/normal` | Mute and dismiss. `201` `{ "success": true }`; `404` for an unknown alert, `400` when it names no merchant or category |
| `GET` | `/alerts/suppressions` | Muted subjects, newest first: `[{ "id", "accountId", "type", "subjectKey", "label", "createdByUserId", "createdAt" }]` |
| `DELETE` | `/alerts/suppressions/:id` | Unmute — `{ "success": true }`; `404` when not found |

`POST` and `DELETE` are viewer-blocked.

### Notification Preferences

The `anomalyAlerts` field is part of the standard notification preferences object:

```http
GET /users/me/notification-preferences
Authorization: Bearer <token>
```

**Response** `200 OK`
```json
{
  "nudgesPausedUntil": null,
  "budgetAlerts": true,
  "sharedAccountActivity": true,
  "debtReminders": true,
  "recurringExpenses": true,
  "subscriptionRenewals": true,
  "anomalyAlerts": true,
  "trackingGap": true,
  "purchaseRequests": true,
  "tripSettleUp": true,
  "shoppingReminders": true,
  "shoppingDeals": true,
  "inflationShield": true,
  "monthlyWrapped": true,
  "monthEndCloseout": true,
  "groupActivity": true,
  "groupReminders": true,
  "leafletPromos": true,
  "quietHoursEnabled": false,
  "quietHoursStart": 1320,
  "quietHoursEnd": 480
}
```

`quietHoursStart` and `quietHoursEnd` are minutes of the day (0–1439).

```http
PATCH /users/me/notification-preferences
Authorization: Bearer <token>
Content-Type: application/json

{
  "anomalyAlerts": false
}
```

**Response** `200 OK` — updated preferences object.

**DTOs** (`packages/shared-types/src/dto/receipt-check.ts`): `ReceiptCheckFinding`, `PriceCheckSummary`.

---

## Price History

Personal Inflation Index — tracks how prices of individual grocery/receipt line items change over time, computed as a Laspeyres index. See `docs/wiki/features/personal-inflation-index.md`. All endpoints require `Authorization: Bearer <token>` + `X-Account-Id` header. No tier guard — available on the free plan.

### Get Inflation Index

Returns a Laspeyres price index for the account's tracked products over the requested period. Cached in Redis under `ph:{accountId}:{period}` with a 300-second TTL.

```http
GET /price-history?period=6m
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Query Parameters**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | `3m` \| `6m` \| `12m` \| `all` | `6m` | The whole window; its earlier part is compared with its later part. An unknown value means `6m` |

**Response** `200 OK` (example shortened)
```json
{
  "inflationIndex": 8.7,
  "period": "6m",
  "productCount": 24,
  "currency": "PLN",
  "products": [
    {
      "rawName": "MLEKO 1L ŁACIATE",
      "canonicalName": "Milk 1L",
      "priceChangePct": 8.7,
      "currentAvgPrice": 3.49,
      "baseAvgPrice": 3.21,
      "currency": "PLN",
      "purchaseCount": 9,
      "stores": [
        { "merchantName": "Biedronka", "latestPrice": 3.39, "latestDate": "2026-06-20", "perUnit": { "price": 3.39, "unit": "l" } }
      ],
      "pricePoints": [
        { "itemId": "item-uuid", "date": "2026-06-20", "price": 3.39, "paidPrice": 2.99, "merchant": "Biedronka", "perUnit": { "price": 3.39, "unit": "l" } }
      ]
    }
  ]
}
```

- `inflationIndex` is a percentage, or `null` with fewer than 3 products bought in both parts of the window. Products bought in only one part are left out
- Only purchases in the account's most frequent currency are used; nothing is converted
- Prices are per unit, before the line discount. `paidPrice` appears when the line had a discount, `perUnit` when the pack size is known, `sizeVariants` when several sizes of the product were bought

### List Products

Returns the list of distinct canonical products tracked for the account, most often bought first.

```http
GET /price-history/products
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`
```json
[
  {
    "rawName": "MLEKO 1L ŁACIATE",
    "rawNames": ["MLEKO 1L ŁACIATE", "Mleko Łaciate 1L"],
    "canonicalName": "Milk 1L",
    "purchaseCount": 9,
    "lastSeen": "2026-06-28"
  }
]
```

`rawNames` are all the names merged into the product; ignored products are not listed.

### Upsert Product Alias

Maps a raw product name to a canonical name (creates or updates the `product_aliases` row). **Viewer role blocked** (403).

```http
PATCH /price-history/products/alias
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rawName": "MLEKO 1L ŁACIATE",
  "canonicalName": "Milk 1L"
}
```

**Response** `200 OK`, empty body.

### Delete Product Alias

Removes a raw-name → canonical-name mapping from `product_aliases`. **Viewer role blocked** (403).

```http
DELETE /price-history/products/alias/:rawName
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK`, empty body, also when there was no such alias.

### Merge Product Variants

Points several raw names at one canonical name by writing an alias for each; the receipt lines themselves are not changed. **Viewer role blocked** (403).

```http
POST /price-history/products/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rawNames": ["MLEKO 1L ŁACIATE", "Mleko Łaciate 1L"],
  "canonicalName": "Milk 1L"
}
```

`rawNames` takes 1–50 names.

**Response** `201 Created`, empty body.

**DTOs** (`packages/shared-types/src/dto/price-history.ts`): `PriceHistoryResponse`, `PriceHistoryProduct`, `StoreLatestPrice`, `ProductListItem`, `UpsertAliasDto`, `MergeProductsDto`.

### Get Product Detail

```http
GET /price-history/products/:canonicalName/detail
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Full purchase history of one product, not limited by the inflation-index base/current window.

**Response** `200 OK` — one `PriceHistoryProduct`, as in the `products` array of the inflation index.

### Ignore a Product

```http
POST /price-history/products/ignore/:rawName
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. Stops tracking a raw OCR name (e.g. a bag or a deposit line). **Response** `201 Created`, empty body. [Delete the alias](#delete-product-alias) to track it again.

### Delete a Price Point

```http
DELETE /price-history/price-points/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. Excludes one line item's price from tracking by clearing its canonical name. **Response** `200 OK`, empty body.

### Re-analyse Product Names with AI

```http
POST /price-history/products/backfill-ai
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. Regenerates canonical names for single-word or missing entries; never overwrites a user alias. At most 500 distinct descriptions per call. **Response** `201 Created` — `{ "updatedCount": 14 }`. See `docs/wiki/features/personal-inflation-index.md`.

### Community Prices

```http
GET /price-history/community?product=Milk%201L&region=PL-14&period=1w
GET /price-history/community/products?q=mil
GET /price-history/community/map?product=Milk%201L&region=PL-14&period=4w
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Free on every tier. Reads need both `COMMUNITY_PRICE_READ_ENABLED` and `COMMUNITY_CORRELATION_ENABLED` set to `true` (each is off by default); otherwise the answers are empty. Throttled to 60 requests per minute per user, shared by the three routes. `period` is `1w` (default) or `4w`; `product` is an exact product name from the search; `region` is optional; `q` needs at least 2 characters. Crowdsourced, k-anonymised prices from the receipt scans of every contributing account; the observation table holds no account, user or shopper coordinates.

**Response** `200 OK`: `CommunityPriceResponse` (`product`, `region`, `currency`, `period`, `weekLabel`, `stores[]`), `CommunityProductSearchItem[]` (`canonicalName`, `regionsAvailable`) and `CommunityPriceMapPoint[]` (`merchantName`, `lat`, `lng`, `medianPrice`, `currencyCode`, `receiptCount`, `isCheapest`). See `docs/wiki/features/community-prices.md`.

---

## Shopping List

Shared, offline-first shopping lists, plus restock/deal suggestions and a Pro-gated "where's cheapest" basket comparison built on the receipt price-history corpus. See `docs/wiki/features/shopping-list.md`. All endpoints require JWT + `X-Account-Id` header (`JwtAuthGuard + AccountContextGuard`).

Lists and items are addressed by the **server PK or the mobile's local `clientId`** (resolved via `OR: [{ id }, { clientId }]`), so offline-first clients can act on rows they created before a sync round-trip. Item writes are collaborative — they are **not** `ViewerBlockGuard`-gated (viewers may check/add items); only `DELETE /shopping-list/:id`, deleting a template and the guest link require an editor or owner role. An unknown list, item or template answers `404`, except in Clear Checked Items.

### List Lists

```http
GET /shopping-list
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Returns all non-deleted lists for the account, each with its non-deleted `items`. A default list is lazily materialized when the account has no lists at all, archived ones included; **archived lists are included** (so a cross-device archive stays distinguishable from a delete).

**Response** `200 OK`
```json
[
  {
    "id": "uuid",
    "accountId": "account-uuid",
    "clientId": "default-account-uuid",
    "name": "My List",
    "isDefault": true,
    "isArchived": false,
    "sortOrder": 0,
    "createdByUserId": "user-uuid",
    "budgetCap": 200.00,
    "items": [
      {
        "id": "item-uuid",
        "shoppingListId": "uuid",
        "clientId": "client-item-uuid",
        "canonicalName": "Milk 1L",
        "rawLabel": "Milk",
        "quantity": 1,
        "unitPrice": 3.49,
        "note": null,
        "isChecked": false,
        "addedByUserId": "user-uuid",
        "sortOrder": 0
      }
    ]
  }
]
```

`unitPrice` and `budgetCap` (the spending cap of the trip) are in the account's currency; `null` when not set.

### Create List

```http
POST /shopping-list
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "clientId": "client-generated-uuid", "name": "Groceries" }
```

Idempotent on `clientId` — a repeated create returns the existing list (offline-retry safe).

**Response** `201 Created` — the created (or existing) list.

### Update List

```http
PATCH /shopping-list/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "name": "Weekly Groceries", "isArchived": false, "sortOrder": 1, "budgetCap": 200 }
```

`:id` may be the server PK or the local `clientId`. All body fields are optional; `budgetCap: null` clears the cap. **Response** `200 OK` — the updated list.

### Delete List

```http
DELETE /shopping-list/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes the list and its items. **Viewer role blocked** (403, `ViewerBlockGuard`). **Response** `200 OK`, empty body.

### Add Item

```http
POST /shopping-list/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "clientId": "client-item-uuid",
  "rawLabel": "Milk",
  "canonicalName": "Milk 1L",
  "quantity": 1,
  "unitPrice": 3.49,
  "note": "2% only",
  "linkUrl": "https://shop.example/milk"
}
```

`"linkUrl"` (http/https, at most 2048 characters) is the product page. `:id` = list PK or `clientId`. `clientId` and `rawLabel` are required; `quantity` defaults to `1`. Idempotent on the item `clientId` (revives a soft-deleted row). Collaborative — **not** viewer-blocked.

**Response** `201 Created` — the created item.

### Update Item

```http
PATCH /shopping-list/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "isChecked": true, "quantity": 2, "unitPrice": 3.49, "rawLabel": "Milk", "note": null, "linkUrl": null, "sortOrder": 3 }
```

`:itemId` = item PK or `clientId`. All body fields optional; `unitPrice: null` clears the price. **Response** `200 OK` — the updated item. Collaborative — **not** viewer-blocked.

### Delete Item

```http
DELETE /shopping-list/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes the item. **Response** `200 OK`, empty body. Collaborative — **not** viewer-blocked.

### Item Photo

```http
POST /shopping-list/items/:itemId/photo
GET /shopping-list/items/:itemId/photo
DELETE /shopping-list/items/:itemId/photo
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "photoKey": "client-uuid", "imageBase64": "<JPEG, PNG or WebP, at most 1.5 MB>" }
```

One photo per item; the item carries only its `photoKey`, which changes with the picture, so a client caches by it. `POST` sets or replaces it and answers `{ "photoKey" }`; `GET` answers `{ "photoKey", "mimeType", "imageBase64" }` or `404`; `DELETE` removes it. `400 photo_format` / `photo_size` for a file that is not such an image or is too large; `409 photo_encrypted` in an account with encryption. Deleting the item deletes the photo. Collaborative — **not** viewer-blocked.

### Clear Checked Items

```http
POST /shopping-list/:id/clear-checked
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes all checked items on the list; an unknown list gives `cleared: 0`.

**Response** `201 Created`
```json
{ "cleared": 3 }
```

### Restock Suggestions

```http
GET /shopping-list/suggestions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Free.** Predicts which products are due for a re-buy from receipt purchase history — `predictRestock` computes the median gap between purchases of each canonical product (needs ≥3 purchases) and returns items whose next buy is due/overdue, excluding products already on a list.

**Response** `200 OK`
```json
[
  {
    "canonicalName": "Milk 1L",
    "lastPurchase": "2026-06-20",
    "medianGapDays": 7,
    "dueInDays": -2,
    "purchaseCount": 9
  }
]
```

### Deals

```http
GET /shopping-list/deals
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Free.** Surfaces recent price drops — `detectDeals` flags a store whose latest unit price for a product within the last 14 days is ≥15% below the product's 90-day average (at least 3 purchases), excluding products already on a list.

**Response** `200 OK`
```json
[
  {
    "canonicalName": "Coffee 500g",
    "merchant": "Biedronka",
    "price": 18.99,
    "avgPrice": 23.50,
    "dropPct": 19,
    "currency": "PLN"
  }
]
```

### Price Hint

```http
GET /shopping-list/price-hint?name=Milk%201L
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Free.** The last price per unit paid for a product on a receipt, to prefill the item's price. `name` (required, up to 200 characters) is the canonical product name; aliases are resolved. Only receipts in the account's currency count, and end-to-end encrypted lines are skipped.

**Response** `200 OK`, or an empty body when there is no such purchase
```json
{ "unitPrice": 3.49, "merchant": "Biedronka", "date": "2026-06-28" }
```

### Basket Comparison (Pro)

```http
POST /price-history/basket
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "items": [
    { "canonicalName": "Milk 1L", "quantity": 2 },
    { "canonicalName": "Coffee 500g", "quantity": 1 }
  ],
  "lat": 52.2297,
  "lng": 21.0122
}
```

**Pro-gated** (`SubscriptionTierGuard` + `@RequireTier('pro')`; Business also passes). Prices the basket at every store the account has receipts from — `computeBasket` takes each store's latest unit price per product, gates the "cheapest" badge on coverage (full coverage, else the best store with ≥80% coverage), and flags stale prices (older than 90 days). Only the most frequent currency of these products is used. `lat`/`lng` are optional; when supplied (and not `0,0`), each store gets a `distanceKm` and a `nearby` flag via haversine (`nearby` = within 5 km), where the store coordinates come from the most-recent geo-tagged expense per merchant.

**Body Parameters**
| Field | Type | Description |
|-------|------|-------------|
| `items` | array | Required. 1–100 `{ canonicalName, quantity }` entries |
| `lat` | number | Optional. Origin latitude (−90…90) for per-store distance |
| `lng` | number | Optional. Origin longitude (−180…180) for per-store distance |

**Response** `201 Created`
```json
{
  "currency": "PLN",
  "stores": [
    {
      "merchantName": "Biedronka",
      "estimatedTotal": 25.77,
      "coveredItems": 2,
      "totalItems": 2,
      "missingItems": [],
      "hasStale": false,
      "isCheapest": true,
      "distanceKm": 1.3,
      "nearby": true,
      "lat": 52.231,
      "lng": 21.010
    }
  ],
  "perItemCheapest": [
    { "canonicalName": "Milk 1L", "cheapestStore": "Biedronka", "price": 3.39 },
    { "canonicalName": "Coffee 500g", "cheapestStore": "Biedronka", "price": 18.99 }
  ],
  "missingEverywhere": []
}
```

**DTOs** (`packages/shared-types/src/dto/shopping-list.ts`, `.../price-history.ts`): `ShoppingList`, `ShoppingListItem`, `CreateShoppingListDto`, `UpdateShoppingListDto`, `CreateShoppingListItemDto`, `UpdateShoppingListItemDto`, `RestockSuggestion`, `DealSuggestion`, `ShoppingItemPriceHint`, `BasketCompareRequestDto`, `BasketCompareResponse`.

### Templates ("my weekly staples")

Reusable item lists that can be poured into any list. JWT + account context; only `DELETE` is viewer-blocked (mirroring lists). Declared before the dynamic `:id` routes. Types: `packages/shared-types/src/dto/shopping-list.ts`.

```http
GET /shopping-list/templates
```
**Response** — `ShoppingListTemplate[]`: `{ "id", "accountId", "name", "sortOrder", "createdByUserId", "items": [ { "id", "templateId", "canonicalName", "rawLabel", "sortOrder" } ] }`.

```http
POST /shopping-list/templates
Content-Type: application/json

{ "name": "Weekly staples", "items": [ { "rawLabel": "Milk", "canonicalName": "milk" }, { "rawLabel": "Bread" } ] }
```
`name` up to 60 characters, 1–200 items, each `rawLabel` up to 120 characters. At most 20 templates per account (`400`). **Response** `201 Created` — the template.

```http
POST /shopping-list/templates/:templateId/apply
Content-Type: application/json

{ "listId": "uuid" }
```
**Response** `201 Created` — `{ "listId", "listName", "addedLabels": [], "skippedLabels": [] }` (items already on the list are skipped).

```http
PATCH /shopping-list/templates/:templateId
Content-Type: application/json

{ "name": "Saturday shop" }
```
**Response** `200 OK` — the template; only the name can be changed.

```http
DELETE /shopping-list/templates/:templateId
```
**Response** `200 OK`, empty body.

### Guest Share Link

```http
POST /shopping-list/:id/guest-link
DELETE /shopping-list/:id/guest-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Viewer-blocked. `POST` returns `201 Created` — `{ "token", "url" }` (idempotent — an existing link is returned); `DELETE` revokes it (`200 OK`, empty body).

### Shopping-List Guest Page — unauthenticated

```http
GET /sl/:token
GET /sl/:token/items/:itemId/photo
POST /sl/:token/items/:itemId/toggle
```

Excluded from `/api/v1` (the `sl/(.*)` wildcard). The page is server-rendered HTML (`Cache-Control: no-store`) showing the list name, its live items, and their prices with a total when set, in the account's currency — no budget cap, no member names; throttled 20/min per IP. An item shows its shop link and, through `GET /sl/:token/items/:itemId/photo` (200/min), its photo. `toggle` (30/min) flips one item's checked state — the item id is re-scoped to the token's list — and redirects `303` back to the page (Post/Redirect/Get). An unknown, revoked, archived or deleted list, or one in an archived account, renders the same not-found page.

---

## Receipt Splitting

Lets the payer of a shared bill split it among people who don't have the app. Each participant gets a public, unauthenticated link (`https://ai-budget.pl/s/<token>` once the guest-link nginx block exists on the VPS — see `docs/ops/receipt-split-rollout.md`; `https://api.ai-budget.pl/s/<token>` until then) showing only their own share and a payment deep-link. The payer sees each participant's status (`sent` → `opened` → `claimed` → `settled`) and confirms once the money actually arrives, which settles the underlying debt through the same path a manual repayment takes.

The endpoints below are payer-facing and require JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`, class-level) plus `ViewerBlockGuard` + `TripArchivedGuard` on every route, **including the read** — a viewer cannot see the split any more than create one. The guest endpoints that follow are **unauthenticated** — no `Authorization` header, no `X-Account-Id`. Every payer route answers `400 EXPENSE_PRIVATE` for a private expense.

### Create Split

```http
POST /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "mode": "items",
  "participants": [
    { "name": "Anna", "itemIds": ["item-uuid-1"] },
    { "name": "Marek", "itemIds": ["item-uuid-2", "item-uuid-3"] }
  ]
}
```

`:id` = expense server PK or the mobile's local `clientId`. `mode: "items"` assigns line items to participants (any item left unassigned stays with the payer; a line claimed by several participants is divided between them; an optional per-participant `itemShareBp` map — `{ "<itemId>": 6000 }` = 60%, in basis points — sets an explicit share of a line, the remainder staying with the payer); `mode: "equal"` divides the whole bill evenly among the payer plus every participant (`itemIds` is ignored in this mode). 1–20 participants, each name 1–60 characters, trimmed. Explicit shares of one line may not exceed 100%, and every participant must end up with a positive amount (`400`). **Idempotent**: a second call for an expense that already has a live split returns that existing split instead of minting a second set of tokens/rows. Rejected with `400` for a fully end-to-end encrypted (tier-2) account — the server cannot read encrypted line items to render a guest page.

Writes one `receipt_split_participants` row plus one `isDebt: true, isSplitReceivable: true` Expense per participant (the receivable) alongside the original receipt Expense (the outflow), all in a single transaction.

**Response** `201 Created` (also when an existing split is returned)
```json
{
  "expenseId": "expense-uuid",
  "ownShare": 42.50,
  "currencyCode": "PLN",
  "participants": [
    {
      "id": "participant-uuid",
      "name": "Anna",
      "amount": 28.90,
      "currencyCode": "PLN",
      "status": "sent",
      "url": "https://api.ai-budget.pl/s/3f9a2b7c1e4d5a6b7c8d9e0f1a2b3c4d?lang=en",
      "flags": [],
      "itemIds": ["item-uuid-1"],
      "itemShareBp": {}
    }
  ],
  "groupUrl": "https://api.ai-budget.pl/s/g/9c1e...?lang=en"
}
```

`flags` are the participant's open disputes (see **Guest Flags an Item** below); `itemIds`/`itemShareBp` are payer-view only and never rendered on a guest page. `groupUrl` is the one QR-code link every participant can scan to pick their own name (`null` for splits created before it existed).

### Get Split

```http
GET /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Returns the live split's current state — same response shape as Create Split. Every `amount`/`ownShare` value is exactly what was computed at creation time; the client never re-derives it.

**404s when the expense has no split** — this is the normal state of every unsplit receipt, not an error condition.

### Confirm Participant Paid

```http
PATCH /expenses/:id/receipt-split/:participantId/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

The payer's own verification step, meaningful once a guest has marked their share `claimed`. Runs the exact same path a manual debt repayment takes (`DebtsService.recordRepayment`), guarded by an atomic `settledAt IS NULL` claim so a double-tap or client retry can never record two repayments. `400` if the split was cancelled, this participant is already settled, or the participant has no linked debt row.

**Response** `200 OK`
```json
{
  "id": "participant-uuid",
  "name": "Anna",
  "amount": 28.90,
  "currencyCode": "PLN",
  "status": "settled",
  "url": "https://api.ai-budget.pl/s/3f9a2b7c1e4d5a6b7c8d9e0f1a2b3c4d?lang=en",
  "flags": [],
  "itemIds": ["item-uuid-1"],
  "itemShareBp": {}
}
```

### Cancel Split

```http
DELETE /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Soft-deletes every participant's linked receivable Expense and expires all of that split's guest links immediately. Unlike a split that merely aged past its 30-day `expiresAt` with debts still outstanding, a cancelled split is fully inert: a later `POST .../receipt-split` on the same expense starts a brand-new split rather than returning the dead one.

**Response** `200 OK`
```json
{ "success": true }
```

### Recent Participants

```http
GET /expenses/receipt-split/recent-participants?limit=8
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Distinct names this account has split with, most recent first (the suggestion chips). `limit` defaults to 8, max 20. **Response** — `{ "names": ["Anna", "Marek"] }`.

### Resolve a Dispute Flag

```http
PATCH /expenses/:id/receipt-split/flags/:flagId/resolve
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Marks one of a guest's open flags (see **Guest Flags an Item**) as dealt with. Returns `{ "success": true }`; `404` when the flag does not exist or is already resolved.

### Reassign a Line

```http
PATCH /expenses/:id/receipt-split/items/:itemId/reassign
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "participantIds": ["participant-uuid-1", "participant-uuid-2"] }
```

Reassigns ONE line's claimants among the split's **existing** participants (never adds or removes a person, never touches another line; up to 20 ids, an empty list leaves the line with the payer) and auto-resolves every open flag on that line. `400` once any participant has claimed or settled — cancel and recreate instead. Also `400` for a split in `equal` mode and when a participant would be left with nothing. Returns the updated split state.

### Guest Page — unauthenticated

```http
GET /s/:token
```

No `Authorization` header, no `X-Account-Id` — this route is excluded from the `/api/v1` prefix entirely (see `global-prefix-exclusions.ts`). Renders a server-side HTML page (`Content-Type: text/html; charset=utf-8`, `Cache-Control: no-store`) showing only that one participant's name, amount, assigned items (if any), the payer's name, and **one payment block per method** the payer has on file — resolved fresh on every request (never cached from link-creation time, so setting or changing this after a link was already sent still updates it): the payer's `paymentMethods` list (see **Replace Payment Methods** above) first, and only when that list is empty, the legacy single `paymentMethod`/`paymentHandle` pair, and only when that pair is also unset, their trip-wallet `AccountMember`-level payment info for the account the bill belongs to. Each resolved method renders as a tappable pay button (`revolut`, `paypal`) or as an instructions box with the payer's handle (`blik`, `cash`, `other`); no method at all renders a plain "no payment info" line. An unknown token, an expired token, and a cancelled token all render an **identical** "link not found or expired" page — same status code, same body, same length — so neither a guest nor an attacker probing tokens can tell "never existed" apart from "used to exist." The first view stamps the participant `opened`. Page language resolves from `?lang=` (set server-side to the payer's own `user.language` when the link is built), then `Accept-Language`, then English — from the page's own table of translations, independent of the app's i18n.

**Throttled** 20 requests / 60s (per IP, `ThrottlerGuard` default tracker).

**Response** `200 OK` — HTML (guest page, or the not-found page if the token doesn't resolve).

### Guest Marks Paid — unauthenticated

```http
POST /s/:token/paid
```

Also excluded from `/api/v1`. The guest's one write action: flips their participant to `claimed` (idempotent — a repeat call is a no-op, never fires the notification twice) and pushes `split_payment_claimed` to the payer, then re-renders the same guest page reflecting the new status.

**Throttled** 10 requests / 60s (per IP).

**Response** `201 Created` — HTML (same guest page).

### Guest Views the Receipt Scan — unauthenticated

```http
GET /s/:token/receipt
```

The payer's receipt image or PDF, so a guest can check their lines against the paper. Throttled 20/min. `Content-Type` is sniffed from the bytes (never the stored MIME type; unrecognised bytes are refused) and sent with `X-Content-Type-Options: nosniff`. Unknown, expired and cancelled tokens — and a valid token whose expense has no scan — all `404`.

### Guest Flags an Item — unauthenticated

```http
POST /s/:token/flag
Content-Type: application/x-www-form-urlencoded

itemId=<item-uuid>&note=I+did+not+have+this
```

Throttled 10/min. Reports one line (or, without `itemId`, the whole share) as wrong; `note` up to 500 characters. `itemId` is clamped to the guest's own lines — anything else degrades to a whole-share report. At most one open flag per participant and line (a repeat updates the note and does not re-notify). Independent of paying. Re-renders the guest page (`201`).

### Group QR Link — unauthenticated

```http
GET /s/g/:groupToken
GET /s/g/:groupToken/:seq
```

Throttled 20/min, HTML, `no-store`. The shared QR code of a split opens a names-only picker; choosing a name opens a "Is this you?" confirm step (`:seq` is a position index, meaningful only under the secret `groupToken`) that leads to that participant's own guest page. Same indistinguishable not-found page for unknown, expired and cancelled tokens.

**DTOs** (`packages/shared-types/src/dto/receipt-split.ts`): `SplitParticipantInput`, `CreateSplitDto`, `SplitParticipantStatus`, `SplitParticipantFlag`, `SplitParticipantState`, `SplitStateResponse`, `ReassignSplitItemInput`, `RecentSplitParticipantsResponse`. Feature pages: `docs/wiki/features/receipt-split.md`, `docs/wiki/features/receipt-split-item-shares.md`.

---

## Debts

JWT + account context. Individual debts are ordinary expenses/incomes with `isDebt: true` (lent = expense, borrowed = income); repayments are linked incomes/expenses.

### Get Debt Summary

```http
GET /debts/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Response** `200 OK` — `DebtSummaryResponse` (`packages/shared-types/src/dto/debt.ts`): `{ "lent": DebtSummary[], "borrowed": DebtSummary[], "totals": { "totalLent", "totalBorrowed", "totalLentRemaining", "totalBorrowedRemaining", "currencyCode" } }`. The totals are in the caller's display currency, named by `currencyCode`. A debt with no known rate is left out and `totals.fxApproximate` is `true`; the lists keep each debt's own currency.

### Debt Follow-Ups

```http
GET /debts/follow-ups
PUT /debts/:debtId/follow-up
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "snoozedUntil": "2027-01-15", "muted": false }
```

Per-debt reminder settings. `GET` returns `DebtFollowUp[]` — `{ debtId, clientId, snoozedUntil: "YYYY-MM-DD" | null, muted }`, only for debts that have stored settings. `PUT` is viewer-blocked; both fields are optional, `snoozedUntil` must be after today and within 365 days (`400`), `null` clears it. `:debtId` = server PK or `clientId` of a debt expense or income; `404` when it is not a debt. See `docs/wiki/features/debt-reminders.md`.

---

## Loans

Bank loans of an account: terms, rate changes and overpayments. The device computes the schedule; the server stores the terms and finds the recorded payments. See `docs/wiki/features/bank-loans.md`.

JWT + account context; writes are viewer-blocked.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/loans` | The account's loans, newest first. Each carries `payments`: recorded expenses (at most 700) from `startDate` on, in the loan's currency, whose merchant or description contains `matchText`; planned expenses, debts and linked overpayments are left out |
| `POST` | `/loans` | Create (body below). `201` |
| `PATCH` | `/loans/:id` | Same fields, all optional. A list replaces the stored one; `null` clears `matchText` or the balance |
| `DELETE` | `/loans/:id` | Delete for good. `204` |
| `GET` | `/loans/:id/overpayment-candidates?date=2027-01-10&amount=5000` | Up to 5 recorded expenses that may be the overpayment, `{ id, date, amount, title }`: same amount and currency, within 7 days, not linked yet. Another member's private expense is left out |

```http
POST /loans
Content-Type: application/json

{
  "name": "Mortgage",
  "principal": 400000,
  "currencyCode": "PLN",
  "annualRate": 7.2,
  "termMonths": 300,
  "startDate": "2024-05-01",
  "paymentDay": 10,
  "rateType": "variable",
  "rateChanges": [{ "date": "2025-05-10", "annualRate": 6.4, "keep": "term" }],
  "overpayments": [{ "date": "2026-02-10", "amount": 5000, "keep": "term" }],
  "matchText": "Bank mortgage"
}
```

Required: `name` (up to 200 characters), `principal` (0.01 to 999,999,999,999), `currencyCode`, `annualRate` (0–100), `termMonths` (1–600), `startDate`, `paymentDay` (1–31). Optional: `rateType` `fixed` (default) or `variable`; `rateChanges` (up to 100, one per date); `overpayments` (up to 100, each may name an `expenseId`); `matchText` (up to 100 characters); `balanceOverride` and `balanceAsOf`, only together. `keep` is what stays the same after the change: `term` or `instalment`. A rate change or overpayment before `startDate` is `400`.

---

## Purchase Requests

Group purchase approval for shared accounts. JWT + account context. Voting is open to viewers, so `vote` is deliberately **not** viewer-blocked. Details: `docs/wiki/features/purchase-requests.md`.

```http
GET /purchase-requests?status=PENDING
GET /purchase-requests/pending-count
GET /purchase-requests/:id
```

`status`: `PENDING`, `APPROVED`, `REJECTED`, `PURCHASED`, `EXPIRED` (set on the next read or vote after `expiresAt`). `pending-count` answers a bare number.

```http
POST /purchase-requests
Content-Type: application/json

{ "title": "New stroller", "amount": 1200, "currency": "PLN", "description": "...", "categoryId": "uuid", "merchant": "...", "imageUrl": "https://...", "expiresAt": "2026-10-10T00:00:00Z" }
```
Viewer-blocked. The account's approval rule is copied onto the request at creation. Up to 200 characters in `title` and `merchant`, 1000 in `description`.

```http
POST /purchase-requests/:id/vote
Content-Type: application/json

{ "vote": "APPROVE", "comment": "Go for it" }
```
`vote`: `APPROVE`, `REJECT`, `ABSTAIN`; `comment` up to 500 characters. Only a `PENDING` request takes votes (`400`).

```http
PATCH /purchase-requests/:id
POST /purchase-requests/:id/convert
POST /purchase-requests/:id/mark-purchased
DELETE /purchase-requests/:id
PATCH /purchase-requests/settings/approval-rule
```

`PATCH /:id` (title, amount, currency, description, merchant, imageUrl), `convert` and `mark-purchased` are viewer-blocked. `PATCH /:id` works on a `PENDING` request, for its creator or the account owner. `convert` needs an `APPROVED` request not converted yet; it creates a planned expense (never counted as spend) and returns `{ expenseId }`. `mark-purchased` needs a converted request and turns the planned expense into a real one. `DELETE` turns a `PENDING` request into `REJECTED` and deletes one in any other status; only the creator or an account owner may (`403` otherwise). `approval-rule` is for the account owner only (`403` otherwise) and takes `{ "rule": "MAJORITY" | "UNANIMOUS" | "OWNER_ONLY" }`.

---

## Family Feed

Activity feed and reactions for shared accounts. JWT + account context. See `docs/wiki/features/family-feed.md`.

```http
GET /family-feed?limit=100
```
`limit` clamped to 1–100. **Response** — `FeedGroup[]` (`packages/shared-types/src/entities/family-feed.ts`): grouped expense/income activity per member per day plus purchase-request events, with reactions. `include=ownership` adds account-ownership events. Personal accounts record nothing. Events older than `familyFeedRetentionDays` (default 5) are removed by a nightly cron (03:00).

```http
POST /family-feed/:eventId/react
Content-Type: application/json

{ "emoji": "👍" }
```
`emoji` must be one of 👍 ❤️ 😮 😂 🔥 😬 (`ALLOWED_EMOJIS`). `DELETE /family-feed/:eventId/react` removes the caller's reaction (`204`).

---

## Encryption

End-to-end encryption key management. All routes are JWT-guarded and do not use `X-Account-Id`: the service checks that the caller is a member of the account in the path, and `enable` and `rotate-key` require its `owner`; `grant-key` needs a member who holds the key, and a non-owner can grant only to an owner (`403` otherwise). Full protocol and request bodies: [ENCRYPTION.md](ENCRYPTION.md).

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/encryption/setup` | Create the caller's encryption profile; `409` when it is already set up |
| `GET` | `/encryption/profile` | Fetch the profile (new-device login) |
| `DELETE` | `/encryption/profile` | Reset the profile and drop the caller's account keys |
| `POST` | `/encryption/account/:accountId/enable` | Enable E2EE for an account (owner); `409` when it already has a live key |
| `GET` | `/encryption/account/:accountId/key` | Caller's wrapped account key |
| `GET` | `/encryption/account/:accountId/status` | Tier, key version, rotation needed |
| `POST` | `/encryption/account/:accountId/grant-key` | Grant the key to a member who has none (key holders) |
| `GET` | `/encryption/account/:accountId/pending-grants` | Members awaiting a key grant; a non-owner sees only owners |
| `POST` | `/encryption/account/:accountId/rotate-key` | Rotate the account key (owner) |
| `GET` | `/encryption/members/:accountId/public-keys` | Members' public X25519 keys |
| `POST` | `/encryption/recovery/setup` | Store the recovery-key hash and wrapped master key |
| `POST` | `/encryption/recovery/recover` | Recover with the recovery key (rate-limited in Redis, 5 per 15 min per user) |
| `POST` | `/encryption/recovery/complete` | Store the new passphrase's profile, recovery key and re-wrapped account keys together |

---

## Telemetry

First-party product-usage events and crash reports from the web and native apps. See `docs/wiki/features/web-telemetry.md`.

```http
POST /telemetry/events
Authorization: Bearer <token>
Content-Type: application/json

{
  "platform": "web",
  "sessionId": "random-session-id",
  "events": [
    { "name": "screen_view", "screen": "/(tabs)/expenses", "ts": 1790000000000 },
    { "name": "action", "screen": "/expense/new", "props": { "flow": "expense_manual", "status": "completed" } }
  ]
}
```

JWT, throttled 30/min. `platform`: `web`, `android`, `ios` (anything else is stored as `unknown`). `name`: `session_start`, `screen_view`, `action`; `screen` is the route **pattern**, never a resolved path. Known `props` are `flow`, `status` (`started`, `completed`, `failed`, `abandoned`), `formFactor`, `display`, `reason` and `ms`; the rest are dropped. `ts` is not used: the server stamps the time. Events are kept for 90 days. At most 200 events per request pass the pipe and 40 per batch are kept. **Response** `204 No Content` regardless of how many events survived validation — the client never retries.

```http
POST /telemetry/client-errors
Authorization: Bearer <token>
Content-Type: application/json

{ "platform": "android", "appVersion": "1.25.0", "message": "Cannot read property 'id' of undefined", "fatal": true, "stack": "...", "route": "/expense/new", "locale": "pl" }
```

A crash or an unhandled error in the app. JWT, throttled 10/min. Required: `platform`, `appVersion` (up to 64 characters), `message` (up to 2000), `fatal`; optional: `stack` and `componentStack` (up to 16000 each), `route`, `locale`. Tokens and e-mail addresses are masked before storing; the ops channel gets one alert per distinct error in 24 hours; rows are kept for 90 days. **Response** `204 No Content`. See `docs/wiki/features/client-error-reporting.md`.

---

## App Versions

### Check for Updates

```http
GET /app-versions/check?platform=android&version=1.25.0
```

Public (called before login). **Response** — `{ "latestVersion", "minSupportedVersion", "isUpdateAvailable", "isUpdateRequired", "releaseNotes": { "en": "..." } | null, "storeUrl" }`. The latest row per platform is the most recently published one.

Admin CRUD lives under `/admin/app-versions` (see [Admin](#admin)).

---

## Health

```http
GET /health
GET /health/ai
GET /health/telegram-bot
```

Public. `/health` runs `SELECT 1` and returns `{ "status": "ok", "db": "ok", "uptimeSeconds", "timestamp" }`, or `503` with `status: "degraded"`; it is what the Docker `HEALTHCHECK`, the deploy verify step and `uptime-check.yml` poll. It never touches an application table, so a missing migration does not show up here. `/health/ai` checks the OpenAI key — `{ "status": "ok", "openai": "ok", "timestamp" }`, `503` when unconfigured or when the provider call fails. `/health/telegram-bot` reports the assistant bot's connection — `{ "status": "ok" | "down" | "unconfigured", "downSeconds", "timestamp" }`, `503` unless `ok`.

---

## Support (contact the developer)

One thread per user, translated both ways. See `docs/wiki/features/contact-developer.md`.

User routes: JWT only (no `X-Account-Id` needed).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/support/thread` | The caller's thread: `{ id, autoTranslate, userUnreadCount, messages, hasMore }`; query `before`, `limit` (1-100, default 50) page backwards |
| `POST` | `/support/messages` | Send a message: `{ "body": "...", "context": { "appVersion", "platform", "locale", ... } }`. `body` up to 4000 chars; `context` allows only `appVersion`, `buildSha`, `platform` (`android`/`ios`/`web`), `osVersion`, `locale`, `tier`, `accountType`, `fromRoute` (unknown keys are a 400). `appVersion`, `platform` and `locale` are required. Limit 10 messages per 24 h (`429`) |
| `POST` | `/support/thread/read` | Mark the developer's replies read. `204` |
| `PATCH` | `/support/thread` | `{ "autoTranslate": true \| false }` |

Admin routes (JWT + `AdminGuard`):

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/admin/support/unread-count` | Threads with unread user messages |
| `GET` | `/admin/support/threads` | List; query `filter` = `open` (default), `closed` or `muted` |
| `GET` | `/admin/support/threads/:id` | A thread with its messages |
| `POST` | `/admin/support/threads/:id/reply` | `{ "body": "..." }` - translates, stores and pushes to the user. `409 user_inactive` for a deactivated user |
| `PATCH` | `/admin/support/threads/:id` | `{ "status": "open" \| "closed", "muted": boolean }` |
| `POST` | `/admin/support/messages/:id/translate` | Translate one message on demand |

Webhook (outside `/api/v1`): `POST /support-telegram/webhook` - Telegram updates for the separate
support bot, authenticated by the `X-Telegram-Bot-Api-Secret-Token` header
(`SUPPORT_TELEGRAM_WEBHOOK_SECRET`). A reply is routed only by `reply_to_message`. Runbook: `docs/ops/support-bot.md`.

**E-mail fallback.** A developer reply the user has not read is e-mailed once per unread batch: immediately for a user with no push token, otherwise by an hourly cron after 12 hours unread. Each e-mail carries a support-only unsubscribe link:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` / `POST` | `/mail/unsubscribe/support` | Public. HMAC token over `unsubscribe:support:<userId>`; sets only `SupportThread.emailEnabled = false`. Same answer for a valid and an invalid token |

---

## Public API and OAuth

A versioned REST API (`/public/v1`) that third-party apps call on a user's behalf, with our own OAuth 2.0 authorization server in front of it. See `docs/wiki/features/public-api.md`; enable/rollback runbook `docs/ops/public-api.md`.

Everything is dark behind `PUBLIC_API_ENABLED` (anything but `true` is off): with it off, every route in this section except `/admin/oauth-clients` answers `404`. `/public/*`, `/oauth/token` and `/oauth/revoke` are served **without** the `/api/v1` prefix and with `Access-Control-Allow-Origin: *` (no credentials). The interactive reference (Swagger UI, English/Polish/Russian) is generated from `PublicApiModule` and `OAuthPublicModule` only:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/public/docs` | `302` to `/public/docs/{en,pl,ru}` by `Accept-Language` (else `en`) |
| `GET` | `/public/docs/{en,pl,ru}` | Swagger UI; the document is at `/public/docs/<lang>/openapi.json` (and `openapi.yaml`). Registered at boot only while the flag is on |
| `GET` | `/public/docs/oauth2-redirect.html` | Swagger UI's "Authorize" popup landing page — one redirect URI for all three languages |

### Authorization flow

PKCE S256 is required for every client, confidential or public. Scopes: `expenses:read`, `expenses:write`, `receipts:read`, `categories:read`, `incomes:read`, `incomes:write`, `budgets:read`, `budgets:write`, `analytics:read`, `debts:read`, `shopping:read`, `shopping:write`, `goals:read`.

1. The app sends the user to the consent page `https://app.ai-budget.pl/authorize?response_type=code&client_id&redirect_uri&scope&state&code_challenge&code_challenge_method=S256` (optional `resource`, see [MCP Connector](#mcp-connector)).
2. The page calls the consent backend (below) with the user's JWT; Allow returns the redirect URL with a one-time `code` (Redis, 10 min); Deny returns `redirect_uri?error=access_denied&state=…`.
3. The app exchanges the code at `POST /oauth/token`.

Consent backend — `/api/v1`, JWT (the user's own), no `X-Account-Id`:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/oauth/authorize/preview` | Query = the OAuth request (`client_id`, `redirect_uri`, `scope`, `code_challenge`, `code_challenge_method`, `response_type`, `state`, `resource`). Returns the app (name, logo, homepage, verified badge, developer name), plain-language scopes and the user's accounts with a per-account disabled reason (viewer, encryption tier ≥ 2), a `readOnly` flag (encryption tier 1) and a `connected` flag. For an assistant that registered itself (`registeredByAssistant`) it also returns `redirectHost`, `writeOptional` (it asked for write scopes, so the page offers the choice) and `writeConnected` (the current connection already has them). An unknown client or unregistered `redirect_uri` is an error, never a redirect |
| `POST` | `/oauth/authorize/approve` | Same OAuth fields plus `decision` (`allow`/`deny`) and `account_ids` (≤ 50; a single `account_id` is also accepted). `allow_write` (boolean) matters for a client that registered itself: without `true` it gets no write scopes. Upserts one active grant per client × user (re-consent replaces the account set) and returns `{ redirectTo }`. Throttled 20/min |

### Token endpoint

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&code=aba_ac_...&redirect_uri=https://app.example.com/cb&code_verifier=...&client_id=aba_ci_...
```

Public by design (no JWT). Client authentication: HTTP Basic or `client_id`/`client_secret` in the body; a public client sends `client_id` only (PKCE alone). Form-encoded and JSON bodies are both accepted. `grant_type` is `authorization_code` or `refresh_token` (optional `resource`; an optional `scope` must be a subset of the granted scopes, but the new token keeps all of them).

**Response** `200 OK` (`Cache-Control: no-store`)
```json
{
  "access_token": "aba_at_...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "aba_rt_...",
  "scope": "expenses:read categories:read",
  "account_ids": ["uuid"],
  "account_id": "uuid"
}
```

Access token 1 h, refresh token 90 days; `account_id` is present only when the connection has exactly one account. Refresh **rotates** both tokens; reusing a rotated refresh token revokes the whole grant. Errors are RFC 6749 `{ "error", "error_description" }` (`invalid_grant`, `invalid_client`, `unsupported_grant_type`, `invalid_scope`, `invalid_target`, `slow_down` as `429` with `Retry-After: 60`, `temporarily_unavailable` as `503`, …). Limit 30/min per client, counted for a public client only on a request that presents its own valid code or refresh token.

`POST /oauth/revoke` — RFC 7009, same client authentication, body `token` (`token_type_hint` accepted and ignored). Revokes the whole grant; `200`.

### Resource API

Bearer token (`Authorization: Bearer aba_at_...`), never a JWT. A connection can hold several accounts, so each request names one in `X-Account-Id`: optional when exactly one account is granted, otherwise a missing header is `400 account_required` and an account outside the grant is `403 account_not_granted`. Responses carry `X-RateLimit-Limit` / `X-RateLimit-Remaining`; defaults 120/min per grant and 1,200/min per client (per-app overrides), `429 rate_limited` with `Retry-After`.

| Method | Path | Scope | Purpose |
|--------|------|-------|---------|
| `GET` | `/public/v1/accounts` | token only | Every granted account: `{ data: [{ id, name, type, base_currency, access, active, reason }] }` (`access` = `read`/`read_write`; `reason` = `role`/`encrypted`/`archived`/null). The one connection-level route — no `X-Account-Id` |
| `GET` | `/public/v1/account` | token only | The addressed account: `{ id, name, type, base_currency, role, encryption (none/text/full), read_only, user: { id, name, base_currency } }`. No e-mail |
| `GET` | `/public/v1/categories` | `categories:read` | Account categories; `type` = `expense` (default) or `income` |
| `GET` | `/public/v1/expenses` | `expenses:read` | List: `date_from`, `date_to`, `category_id`, `merchant`, `project_id`, `search`, `limit` (1–200, default 50), `cursor` → `{ data, next_cursor, has_more }` |
| `GET` | `/public/v1/expenses/changes` | `expenses:read` | Incremental feed since `cursor` (`limit` 1–200, default 200): `{ changes: [{ type: "upsert", expense } \| { type: "delete", id, deleted_at }], next_cursor, has_more }` |
| `GET` | `/public/v1/expenses/:id` | `expenses:read` | One expense with line items |
| `GET` | `/public/v1/expenses/:id/receipt` | `receipts:read` | Original receipt bytes (content type sniffed, `Cache-Control: private, no-store`); `403 account_encrypted` on any encrypted account |
| `POST` | `/public/v1/expenses` | `expenses:write` | Create. `Idempotency-Key` header required; `201`, or `200` with the row this app already created under that key |
| `PATCH` | `/public/v1/expenses/:id` | `expenses:write` | Partial update (nullable fields may be cleared with `null`) |
| `DELETE` | `/public/v1/expenses/:id` | `expenses:write` | Soft delete, `204` |
| `GET` | `/public/v1/incomes` | `incomes:read` | List: `date_from`, `date_to`, `category_id`, `project_id`, `search`, `limit`, `cursor` |
| `GET` | `/public/v1/incomes/changes` | `incomes:read` | Incremental feed, same shape as the expense feed (`income` instead of `expense`) |
| `GET` | `/public/v1/incomes/:id` | `incomes:read` | One income |
| `POST` | `/public/v1/incomes` | `incomes:write` | Create. `Idempotency-Key` as for expenses |
| `PATCH` | `/public/v1/incomes/:id` | `incomes:write` | Partial update. A transfer-linked income (`is_transfer`) is read-only (`422`) |
| `DELETE` | `/public/v1/incomes/:id` | `incomes:write` | Soft delete, `204`; `422` for a transfer-linked income |
| `GET` | `/public/v1/budgets` | `budgets:read` | Budgets with allocations and current-period `progress` (`period_start`, `period_end`, `limit`, `spent`, `remaining`, `percent_used`, `projected_total`) |
| `GET` | `/public/v1/budgets/:id` | `budgets:read` | One budget |
| `POST` | `/public/v1/budgets` | `budgets:write` | Create. `Idempotency-Key` as for expenses. `period` ∈ `daily`/`weekly`/`monthly`/`yearly`/`custom`; `allocations` ≤ 100; a repeated category is `422` |
| `PATCH` | `/public/v1/budgets/:id` | `budgets:write` | Partial update; `allocations` replace the old set |
| `DELETE` | `/public/v1/budgets/:id` | `budgets:write` | Delete, `204` |
| `GET` | `/public/v1/analytics/summary` | `analytics:read` | `from`, `to` (≤ 366 days), `currency` → `total_income`, `total_expenses`, `net`, `transaction_count` |
| `GET` | `/public/v1/analytics/by-category` | `analytics:read` | Same range, `type` = `expense` (default) / `income` → `data: [{ category_id, category_name, amount, share }]` |
| `GET` | `/public/v1/analytics/monthly` | `analytics:read` | At most 24 calendar months → `data: [{ month, income, expenses, net }]`, every month present |
| `GET` | `/public/v1/receipt-items` | `expenses:read` | Receipt lines by product: `search` (required, 2–100 characters, up to 8 alternatives separated by `\|`), `date_from`, `date_to`, `limit` (1–200, default 50), `cursor` → `{ data, next_cursor, has_more, totals, totals_truncated }`. Totals cover at most 5,000 lines |
| `GET` | `/public/v1/products` | `expenses:read` | Products bought, `search` optional → `{ data: [{ product, purchase_count, last_bought }], total }`, at most 200 |
| `GET` | `/public/v1/products/price-history` | `expenses:read` | `product` (required, from the list above) → `{ product, currency, purchase_count, stores, price_points, price_points_truncated }`, the latest 200 points; `404` for an unknown product |
| `GET` | `/public/v1/tags` | `expenses:read` | The account's tags, at most 200 |
| `GET` | `/public/v1/projects` | `expenses:read` | The account's projects, at most 200; `include_archived` |
| `GET` | `/public/v1/debts` | `debts:read` | Debts with what is left to repay: `include_paid` → `{ data, totals, encrypted_fields, total }` |
| `GET` | `/public/v1/savings-goals` | `goals:read` | Savings goals; `include_closed` |
| `GET` | `/public/v1/shopping-lists` | `shopping:read` | Shopping lists; `include_archived` |
| `GET` | `/public/v1/shopping-lists/default` | `shopping:read` | The list items go to when none is named |
| `GET` | `/public/v1/shopping-lists/:id` | `shopping:read` | One list with its items: at most 200, `items_total`, `items_truncated` |
| `POST` | `/public/v1/shopping-lists` | `shopping:write` | Create an empty list: `{ "name" }` (1–60 characters); `Idempotency-Key` optional → `200` with the list |
| `POST` | `/public/v1/shopping-lists/items` | `shopping:write` | Add 1–50 items: `{ "list_id"?, "items": [{ "label", "quantity"?, "unit_price"?, "note"?, "link"?, "photo_url"? }] }`; `Idempotency-Key` optional. Without `list_id` the first active list is used, created if there is none → `200` with the list |
| `PATCH` | `/public/v1/shopping-list-items/:id` | `shopping:write` | Change `checked`, `label`, `quantity`, `unit_price`, `note`, `link`, `photo_url`; an empty body is `400` |
| `DELETE` | `/public/v1/shopping-list-items/:id` | `shopping:write` | Remove an item, `204` |

A shopping item answers `link` and `has_photo`. `photo_url` is a direct public `https` address of a JPEG, PNG or WebP of at most 1.5 MB; the server downloads it once and keeps a copy (port 443 and public addresses only). When adding, at most 10 photos per call are taken and an item whose photo cannot be used is added without it; the MCP tool names those in `photos_failed`. When changing, such an address is `400 validation_failed` and nothing changes; `null` removes the photo.

Expense create body (amounts are decimal **strings**):

```json
{
  "amount": "42.50",
  "currency": "PLN",
  "date": "2026-11-20",
  "time": "18:30",
  "category_id": "uuid",
  "description": "Groceries",
  "merchant": "Biedronka",
  "notes": "",
  "location": { "lat": 52.23, "lng": 21.01, "name": "Warsaw" },
  "tag_ids": ["uuid"],
  "project_id": "uuid",
  "items": [{ "description": "Milk", "quantity": "2", "unit_price": "3.49", "total_price": "6.98" }]
}
```

Only `amount` and `date` are required. Limits: description 500, merchant 120, notes 2,000, location name 200, tags 50, items 500. Analytics amounts are converted into `currency` (default: the grantor's display currency); `fx_converted` says that something was converted; a row with no known rate is left out and the envelope says `fx_approximate: true`.

Rules worth knowing:
- **Encryption.** Tier ≥ 2 accounts are `403 account_encrypted`. Tier 1 is read-only (writes and the `merchant`/`search` filters are `403 account_encrypted`), and every tier-1 text field comes back `null` and is listed in the row's `encrypted_fields`. `receipt-items` and `products` are `403 account_encrypted` on any encrypted account.
- **Writes** (`@PublicWrite()`) are also refused for a viewer (`403 viewer_read_only`) and an archived trip (`403 trip_archived`), and go through the app's own services. Rows created by an app carry `created_by_app` and `source: "api"`.
- **`Idempotency-Key`** is scoped to the app and the account; a key that matches another origin's row, another row's id or a deleted row is `409 idempotency_key_conflict`.
- **Planned expenses are invisible**; debts and split receivables are shown with `is_debt` / `is_split_receivable`. Group-mirror rows refuse `amount`, `currency` and `date` (`422`).
- **The changes feed** pages on `(updated_at, id)` with a 10-second lag on the DB clock; a deleted row, or one that turned planned, arrives as `type: "delete"`.
- **Errors** are `{ "error": { "code", "message", "details"? } }` with a stable `code` (`invalid_token`, `grant_inactive`, `insufficient_scope`, `account_required`, `account_not_granted`, `account_encrypted`, `validation_failed`, `invalid_cursor`, `idempotency_key_conflict`, `rate_limited`, `not_found`, `viewer_read_only`, `trip_archived`, `conflict`, `forbidden`, `unavailable`, …). A malformed request is `400 validation_failed`; `422` means it parsed but cannot be honoured.

### Developer apps and connected apps

`/api/v1`, JWT, no `X-Account-Id` (apps belong to a user; connections span accounts).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/developer/apps` | The caller's own apps: `{ apps }` (manually registered only) |
| `POST` | `/developer/apps` | Register: `name` (1–60, no control characters, may not be or start with "AI Budget"/"AIBudget"/"AI Budżet"/"MiCode" → `app_name_reserved`), `description` (≤ 500), `homepageUrl` (https, required), `logoUrl`, `privacyPolicyUrl`, `redirectUris` (1–10; https, or `http://localhost`/`127.0.0.1`/`[::1]`), `isConfidential` (default `true`). Returns `{ app, clientSecret? }` — the secret (`aba_cs_…`) is shown once. At most 10 apps per user (`app_limit_reached`). Throttled 20/min |
| `PATCH` | `/developer/apps/:id` | Update the same fields (except `isConfidential`). Throttled 20/min |
| `POST` | `/developer/apps/:id/rotate-secret` | New client secret `{ clientSecret }`; `400` for a public client. Throttled 20/min |
| `DELETE` | `/developer/apps/:id` | Soft delete, `204`: revokes every grant of the app (`client_deleted`) and deletes its tokens. Throttled 20/min |
| `GET` | `/connected-apps` | One row per connection (grant) with the accounts it holds; a co-owner sees only the granted accounts they own or edit |
| `DELETE` | `/connected-apps/:grantId` | Disconnect, `204`. The grantor revokes the whole grant; a co-owner removes only their own accounts |
| `DELETE` | `/connected-apps/:grantId/accounts/:accountId` | Remove one account from a connection, `204`; an emptied grant is revoked |

Admin ("API apps", JWT + `AdminGuard`; not behind the flag):

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/admin/oauth-clients` | Paged list, newest first: `source` (`manual`/`mcp_dcr`), `page`, `limit` (default 50, max 200) → `{ items, total, page, limit, totalPages }`; each item carries owner, active grants, requests in the last minute, status, verified flag, rate-limit overrides |
| `PATCH` | `/admin/oauth-clients/:id` | `status` (`active`/`blocked`, `blockedReason` ≤ 300 required to block), `isVerified`, `rateLimitPerGrant` / `rateLimitPerClient` (1–100,000 or `null`). Audited as `oauth_client.update`. Blocking stops every token on the next request without revoking grants |

---

## MCP Connector

A [Model Context Protocol](https://modelcontextprotocol.io) endpoint, for reading and, if the user allowed changes on the consent page, for adding and changing records. The user adds `https://api.ai-budget.pl/mcp` as a custom connector in Claude, ChatGPT and other assistants. It sits behind the same OAuth server as the [public API](#public-api-and-oauth). See `docs/wiki/features/mcp-connector.md`; runbook `docs/ops/mcp.md`.

All routes below answer `404` unless **both** `PUBLIC_API_ENABLED` and `MCP_ENABLED` are exactly `true`; they are served without the `/api/v1` prefix, with public CORS, and are not in the published OpenAPI document.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/.well-known/oauth-authorization-server` | RFC 8414 metadata: `issuer` (`OAUTH_ISSUER`), `authorization_endpoint` (`OAUTH_AUTHORIZE_URL`, the consent page), token/revocation/registration endpoints, the scopes a self-registered client may hold (below), `code` + S256, auth methods `none`/`client_secret_basic`/`client_secret_post` |
| `GET` | `/.well-known/oauth-protected-resource` | RFC 9728 metadata: `resource` (`MCP_RESOURCE_URL`), `authorization_servers`, `scopes_supported`, `bearer_methods_supported: ["header"]` |
| `GET` | `/.well-known/oauth-protected-resource/mcp` | Same document, path-suffixed form |
| `POST` | `/oauth/register` | RFC 7591 dynamic client registration (public, no JWT) |
| `POST` | `/mcp` | The MCP endpoint (Streamable HTTP, stateless, JSON responses) |
| `GET` / `DELETE` | `/mcp` | `405`, `Allow: POST` — no SSE stream, no session |

### Dynamic registration

```http
POST /oauth/register
Content-Type: application/json

{
  "client_name": "Claude",
  "redirect_uris": ["https://assistant.example.com/oauth/callback"],
  "grant_types": ["authorization_code", "refresh_token"]
}
```

**Response** `201 Created` — `{ client_id, client_id_issued_at, client_name, redirect_uris, grant_types, response_types: ["code"], token_endpoint_auth_method, scope }`. The client has no owner (`source = mcp_dcr`). `token_endpoint_auth_method` is `none` (default, a public client), `client_secret_basic` or `client_secret_post`; the last two make it confidential and add `client_secret` and `client_secret_expires_at: 0` to the answer. `client_uri` and `logo_uri` (https) are optional; `grant_types` defaults to both and must include `authorization_code`; `scope` is optional (unknown and disallowed scopes are dropped, nothing left → the full allowed set). `client_name` is required, ≤ 80 characters, and may not contain the product name (confusables folded; a trailing `(…)` label is not checked when something precedes it). Redirect URIs: 1–5, `https://` or loopback `http://localhost|127.0.0.1|[::1]`, no custom schemes or whitespace. Errors are `400 { error: "invalid_client_metadata" | "invalid_redirect_uri", error_description }`. Limits: 10/hour per client IP (IPv6 per /64) plus 300/hour globally, `429` with `Retry-After` (a Redis outage is also a 429); body ≤ 16 KB.

### Calling `/mcp`

Without a valid token `/mcp` answers `401` with `WWW-Authenticate: Bearer resource_metadata="<issuer>/.well-known/oauth-protected-resource/mcp"` (plus `error="invalid_token"` when a token was sent). A token works only if it was issued for `resource=MCP_RESOURCE_URL` (pass `resource` at authorize and token); a token with no resource is `/public/v1`-only, and vice versa. A self-registered client must send `resource` and may hold only `expenses:read`, `categories:read`, `incomes:read`, `budgets:read`, `analytics:read`, `debts:read`, `shopping:read`, `goals:read`, `expenses:write`, `incomes:write`, `shopping:write` (the default when `scope` is omitted); `receipts:read` and `budgets:write` are `invalid_scope`. The write scopes are granted only when the user allows changes on the consent page.

Read tools: `list_accounts`, `list_expenses`, `get_expense`, `list_incomes`, `get_income`, `list_categories`, `list_budgets`, `get_budget`, `get_spending_summary` (`from`, `to`, `group_by` = `total`/`category`/`month`), `search_receipt_items`, `list_products`, `get_product_price_history`, `list_tags`, `list_projects`, `get_debt_summary`, `list_shopping_lists`, `get_shopping_list`, `list_savings_goals`.

Write tools: `create_expense`, `update_expense`, `delete_expense`, `create_income`, `update_income`, `delete_income`, `create_shopping_list`, `add_shopping_items`, `update_shopping_item`, `remove_shopping_item`. The create and add tools take an optional `idempotency_key`. Writes are refused on an encrypted account, an archived account (`forbidden`) and an archived trip (`trip_archived`), and are limited to 60 changes and 20 deletions per connection in 10 minutes.

Every tool except `list_accounts` takes `account_id` when the connection holds several accounts. A list tool returns at most 200 rows; expenses, incomes and receipt items page with `limit` (default 50) and `cursor`.

Limits: body ≤ 128 KB; a JSON-RPC batch (array body) is `400` / `-32600`. Each tool call costs one unit of the same per-grant / per-client rate limit as REST; `initialize` and `tools/list` are not metered.

---

## Shared Groups

Ongoing expense groups (a flat, a trip, shared groceries) that an app user creates and friends **without an account** use from a browser link: who paid, balances, "who pays whom", settling. Free on every tier. See `docs/wiki/features/shared-groups.md`.

Groups are **not account-scoped**: every route is `JwtAuthGuard` only, `X-Account-Id` is ignored, and `AccountContextGuard` / `ViewerBlockGuard` do not run. Routes under `/groups/:groupId` add `GroupMemberGuard` (the caller's live member row; a non-member gets `404`, never `403`), and where noted `GroupOwnerGuard` (owner only; an orphaned group passes nobody) and `GroupActiveGuard` (an archived group is read-only: `403 GROUP_ARCHIVED`). Every member, expense, settlement and item id in a body or path is re-scoped to the group in the service. Most write responses return the refreshed `GroupDetail` (`packages/shared-types/src/dto/group.ts`).

Caps: 20 active groups owned per user (`GROUP_LIMIT`), 50 members per group (`GROUP_MEMBER_LIMIT`), 5000 expenses per group (`EXPENSE_LIMIT`), 20 shares per expense.

### Groups and membership

| Method | Path | Guards | Purpose |
|--------|------|--------|---------|
| `GET` | `/groups` | — | The caller's groups: `GroupSummary[]` (`id`, `name`, `emoji`, `currencyCode`, `status`, `memberCount`, `myBalance`) |
| `POST` | `/groups` | — | Create: `{ name (1-60), emoji?, currencyCode, myDisplayName? (1-40), memberNames?: string[] (≤49) }` → `GroupDetail` |
| `GET` | `/groups/preview?guestToken=` | throttle 20/min | What the app shows before joining by link: `GroupJoinPreview` (name, status, `alreadyMember`, unclaimed names) |
| `POST` | `/groups/join` | throttle 10/min | `{ guestToken, memberId?, displayName? }` — take over an unclaimed name or join as a new member. `409 MEMBER_TAKEN` on a lost race |
| `POST` | `/groups/link-guest` | throttle 10/min | `{ code, merge? }` — redeem the single-use code minted by `POST /g/:token/link`, binding the caller to that guest member. `410 LINK_CODE_INVALID`; `409 ALREADY_MEMBER` (retry with `merge: true` to merge the guest row into the caller's) |
| `GET` | `/groups/:groupId` | member | `GroupDetail`: members, balances, `suggestedTransfers`, `ledgerVersion`, `guestUrl`, `myShareThisMonth`, `hasOpenItemClaims` |
| `GET` | `/groups/:groupId/activity?before=&limit=` | member | `GroupActivityPage` (expenses, settlements, member events), newest first; `limit` 1-100, cursor `nextBefore` |
| `GET` | `/groups/:groupId/fx-preview?currency=` | member, throttle 30/min | `GroupFxPreview`: provider rate of 1 `currency` in the group currency, `null` when unknown |
| `PATCH` | `/groups/:groupId` | owner, active | `{ name?, emoji?, guestAccess?, currencyCode? }` (`CURRENCY_LOCKED` once the group has expenses) |
| `POST` | `/groups/:groupId/rotate-link` | owner | New guest token; **clears every guest claim**. → `{ guestUrl }` |
| `POST` | `/groups/:groupId/owner` | owner, active, throttle 10/min | `{ memberId }` — transfer ownership to a live app-user member |
| `POST` | `/groups/:groupId/adopt` | member, active, throttle 10/min | Adopt an orphaned group (only members who were live before it was orphaned) |
| `POST` | `/groups/:groupId/archive` | owner | `{ force? }` — `409 OPEN_BALANCES` unless settled or `force: true` |
| `DELETE` | `/groups/:groupId` | owner | Delete the group. `204` |
| `POST` | `/groups/:groupId/members` | member, active | `{ displayName }` — add a placeholder (guest) member → `GroupMember` |
| `PATCH` | `/groups/:groupId/members/:memberId` | member, active | `{ displayName?, paymentMethod?, paymentHandle? }` — rename (self or owner); payment info only by the member themself |
| `DELETE` | `/groups/:groupId/members/:memberId` | member, active | Remove (self, or the owner for anyone). `OWNER_CANNOT_LEAVE`, `NONZERO_BALANCE`, `MEMBER_HAS_OPEN_CLAIMS`. `204` |
| `POST` | `/groups/:groupId/members/:memberId/reset-claim` | owner, active, throttle 10/min | Free a claimed guest name (and its payout details) without rotating the link; app-user rows are refused (`404`); `409 NOT_CLAIMED` when nobody claimed it |
| `POST` | `/groups/:groupId/members/:memberId/merge` | member, active, throttle 10/min | `{ intoMemberId }` — merge two member rows. An app-user row always survives; of two guests `intoMemberId` survives; two app users are `409 BOTH_APP_USERS` |

### Expenses, claims, settlements

| Method | Path | Guards | Purpose |
|--------|------|--------|---------|
| `POST` | `/groups/:groupId/expenses` | member, active | Create (see body below) → `GroupDetail` |
| `PATCH` | `/groups/:groupId/expenses/:expenseId` | member, active | Edit; creator, payer or owner only |
| `DELETE` | `/groups/:groupId/expenses/:expenseId` | member, active | Delete; creator, payer or owner only → `GroupDetail` |
| `GET` | `/groups/:groupId/expenses/:expenseId/items` | member | Line items and claims of an itemised expense: `GroupExpenseItemsView` |
| `PUT` | `/groups/:groupId/expenses/:expenseId/claims/me` | member, active, throttle 30/min | `{ itemIds }` — the caller's own lines (any live member while the 7-day window is open, later only the payer, creator or owner: `409 CLAIMS_CLOSED`). More than 10 changes per member and receipt in an hour are `429 CLAIMS_BUSY` |
| `PUT` | `/groups/:groupId/expenses/:expenseId/claims` | member, active, throttle 30/min | `{ claims: [{ memberId, itemIds, shareBp? }] }` (1-50) — anyone's claims; payer, creator or owner |
| `POST` | `/groups/:groupId/expenses/:expenseId/claims/close` | member, active, throttle 10/min | `{ reopen? }` — close or reopen claims; payer, creator or owner |
| `POST` | `/groups/:groupId/settlements` | member, active | Record a payment (see below) |
| `DELETE` | `/groups/:groupId/settlements/:settlementId` | member, active | Void a payment (recorder, receiver or owner); it stays in the history |

```http
POST /groups/:groupId/expenses
Authorization: Bearer <token>
Content-Type: application/json

{
  "clientRequestId": "b1f0c2d9-7a1e",
  "description": "Groceries",
  "amount": 120.00,
  "date": "2026-11-20",
  "paidByMemberId": "member-uuid",
  "splitType": "equal",
  "shares": [{ "memberId": "member-uuid" }, { "memberId": "member-uuid-2" }],
  "currencyCode": "EUR",
  "fxRate": 4.27
}
```

`clientRequestId` (8-64 chars, must not start with `bot:`) makes the create idempotent. `splitType`: `equal`, `exact`, `percentage`, `shares` (`value` per share where the type needs it). An **itemised** expense sends `items: [{ name, totalPrice, lineDiscount? }]` (1-100) and an optional `discountAmount` instead of `splitType`/`shares`; members then claim lines for 7 days, and whatever nobody claims stays with the payer. `currencyCode` other than the group's is converted **once, at write time**, into the group currency (`amount` is always stored in the group currency); `fxRate` is an optional manual rate, bounded to 3× the provider's (`FX_RATE_IMPLAUSIBLE`). An unknown rate with no `fxRate` given is `400 FX_RATE_UNAVAILABLE` and nothing is written.

```http
POST /groups/:groupId/settlements
Content-Type: application/json

{ "clientRequestId": "c4a7e1f2-90bd", "fromMemberId": "member-uuid", "toMemberId": "member-uuid-2", "amount": 40.00, "method": "blik", "ledgerVersion": 17 }
```

The caller must be `from` or `to`. `from` must owe and `to` must be owed; the amount is checked against the **current** balances and stored clamped to `min(owed, owed-to)`, so a payment never flips a sign (`400 SETTLEMENT_EXCEEDS_BALANCE` with a `reason`). `ledgerVersion` is the version the form was computed against: a changed ledger is `409 LEDGER_CHANGED`. `method`: `blik`, `revolut`, `paypal`, `cash`, `other`.

### Count my share in my budget (opt-in mirror)

Writes the caller's share of each group expense into one of their own accounts as personal expenses, and links their real group cash movements so they are not counted twice. `JwtAuthGuard` + `GroupMemberGuard` + per-route throttles; **no** `GroupActiveGuard` (an archived group can still be turned off, linked or unlinked). The target account is re-checked on every write: the caller must be owner or editor, the account active and not end-to-end encrypted.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/groups/:groupId/budget-mirror` | `GroupBudgetMirrorView` (`status`: `off` / `active` / `paused`, with a pause reason) |
| `PUT` | `/groups/:groupId/budget-mirror` | `{ accountId, categoryId? }` — turn on or retarget. Counts from the 1st of the current month. A shared account needs its owner (`403 MIRROR_ACCOUNT_SHARED_NEEDS_OWNER`) |
| `DELETE` | `/groups/:groupId/budget-mirror` | Turn off: removes the share rows and every link flag in one transaction. `204` |
| `GET` | `/groups/:groupId/budget-links` | `GroupBudgetLinksView`: linked legs, suggestions, personal rows |
| `POST` | `/groups/:groupId/budget-links` | `{ kind: "payer_expense" \| "settlement_out" \| "settlement_in", groupExpenseId?, settlementId?, expenseId?, incomeId? }` — link a group leg to a personal row |
| `POST` | `/groups/:groupId/budget-links/suggestions/:suggestionId/accept` | Accept a suggested link |
| `POST` | `/groups/:groupId/budget-links/suggestions/:suggestionId/reject` | Reject it (never suggested again) |
| `DELETE` | `/groups/:groupId/budget-links/:linkId` | Unlink |

### Guest page (`/g/:token`)

Public, **unauthenticated**, server-rendered HTML with no script, outside `/api/v1` (`'g/(.*)'` in `global-prefix-exclusions.ts`); a sibling of `/s/` (receipt splitting) and `/sl/` (shopping list). Every POST is a plain form that answers `303` back to `/g/:token`. The guest's identity is the `abg_m` cookie only (a random device secret; the database stores its sha256), path-scoped to `/g/<token>`, never a form field. Cookie-authenticated forms carry a CSRF field; join and restore are checked by `Sec-Fetch-Site` / `Origin` instead. Writes are charged against hourly per-member and per-group ceilings in Redis that fail closed. An unknown token, a group with `guestAccess = false` and a deleted group render byte-identical not-found pages.

| Method | Path | Throttle | Purpose |
|--------|------|----------|---------|
| `GET` | `/g/:token` | 30/min | The group page (read-only when archived) |
| `GET` | `/g/:token/activity?before=` | 30/min | Older history |
| `POST` | `/g/:token/join` | 5/min | Pick a name or join as a new guest; sets the cookie and shows the restore code once |
| `POST` | `/g/:token/restore` | 5/min | Restore the identity on another device; the restore code travels in the body, never the URL |
| `POST` | `/g/:token/expenses` | 10/min | Add an expense (equal or exact split) |
| `POST` | `/g/:token/expenses/:expenseId/delete` | 10/min | Delete an expense the guest added |
| `POST` | `/g/:token/expenses/:expenseId/claims` | 10/min | Claim the caller's lines of an open itemised expense |
| `POST` | `/g/:token/settle` | 10/min | Record a payment |
| `POST` | `/g/:token/settlements/:settlementId/void` | 10/min | Void a payment (recorder or receiver) |
| `POST` | `/g/:token/payment-info` | 10/min | Set the guest's own payout details |
| `POST` | `/g/:token/link` | 5/min | Mint a single-use code (10 min) and hand off to the app / web app, which redeems it with `POST /groups/link-guest` |
| `POST` | `/g/:token/forget` | 10/min | "Not me": clear the cookie and this member's claim |

The links the API hands out are built on `GROUP_SHARE_BASE_URL` (in production `https://ai-budget.pl`, an nginx 302 to the API page), else `APP_PUBLIC_URL`, else `https://api.ai-budget.pl`. Runbook: `docs/ops/group-short-link.md`.

---

## Recently Deleted

A 30-day window in which a soft-deleted expense or income can be listed and restored. See `docs/wiki/features/recently-deleted.md`.

JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`). Viewers may read the list; restore is viewer-blocked.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/recently-deleted?limit=100` | Soft-deleted expenses and incomes of the account deleted in the last 30 days, newest first. `limit` 1-200 (default 100). → `{ data: [{ entityType, id, clientId, amount, currencyCode, description, date, categoryId, ..., encryptedPayload, deletedAt }], retentionDays: 30 }` |
| `POST` | `/recently-deleted/restore` | `{ "items": [{ "entityType": "expense" \| "income", "id": "<id or clientId>" }] }` (1-200 items) → `{ restored: [...], skipped: [{ entityType, id, reason }] }` |

There is no `deletedAt` column: `updatedAt` is the deletion time. `id` may be the server PK or the device `clientId`. `reason` for a skipped item: `not_found`, `expired` (older than 30 days), `debt_deleted` (a repayment whose debt is still deleted), `transfer_deleted` (an income whose account transfer is still deleted). A restore bumps `syncVersion` so other devices pull the row back. Nothing is ever purged: rows past the window just stop being listed.

---

## Transaction Edit History

On a shared account (2+ members), each edit of an expense or income that changes a tracked field (`amount`, `currencyCode`, `categoryId`, `description`, `merchant`, `date`) is recorded with the editor and a diff. See `docs/wiki/features/transaction-edit-history.md`.

JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/expenses/:id/revisions` | Edit history of an expense |
| `GET` | `/incomes/:id/revisions` | Edit history of an income |

`:id` is the server PK or the device `clientId`. **Response** `200 OK` — newest first, at most 20 (only the newest 20 per transaction are kept):

```json
[
  {
    "id": "revision-uuid",
    "userId": "user-uuid",
    "userName": "Anna",
    "createdAt": "2026-11-20T10:15:00.000Z",
    "changes": {
      "amount": { "from": 12, "to": 15 },
      "categoryId": { "from": "Groceries", "to": "Restaurants" }
    }
  }
]
```

`categoryId` values are resolved to category names. Single-member accounts and end-to-end encrypted rows record nothing; on an account at encryption tier 1 or above, `description` and `merchant` are left out of the diff. For another member's private expense the list is empty.

---

## Net Worth

Cash + investments + money owed to the user − the user's debts, across every account the user belongs to, now and at the last 12 month-ends, in the caller's display currency. See `docs/wiki/features/net-worth.md`.

```http
GET /net-worth?exclude=<account-id>,<account-id>
Authorization: Bearer <token>
```

User-scoped: `JwtAuthGuard` only, no `X-Account-Id`. `exclude` is a comma-separated list of account ids the user switched off (at most 100 are read); it narrows the caller's memberships and is never an allow-list. Accounts at encryption tier 2 are listed but never summed. Cached for 10 minutes per user, currency and exclusion set (a write does not invalidate it).

**Response** `200 OK` — `NetWorthResponse` (`packages/shared-types/src/dto/insights.ts`):

```json
{
  "currencyCode": "PLN",
  "current": { "cash": 12500, "investments": 8300, "owedToMe": 400, "debts": 1200, "net": 20000 },
  "history": [
    { "month": "2025-12", "cash": 11000, "investments": 7600, "owedToMe": 0, "debts": 1500, "net": 17100, "approximate": false }
  ],
  "accounts": [
    { "id": "account-uuid", "name": "Personal", "type": "personal", "included": true, "encrypted": false, "archived": false, "net": 18000 }
  ],
  "fxApproximate": false,
  "computedAt": "2026-11-28T09:00:00.000Z"
}
```

`history` has 12 entries, oldest first; the last one is the current month as of now. A month is `approximate` when a holding had no price for that month-end and was valued at average cost. Past months convert at that month's closing rates; an amount with no rate is left out and sets `fxApproximate`. An account's `net` is `null` when it is excluded or encrypted.

---

## Vehicles

Vehicles per account, fill-ups (`FuelLog`) and other car costs (`VehicleCost`) attached to existing expenses, consumption and cost-of-ownership figures. See `docs/wiki/features/vehicle-fuel-log.md`.

JWT + account context on every route; every write is viewer-blocked (`ViewerBlockGuard`). An `:expenseId` is accepted as the server PK or the device `clientId`; the resolved PK is what gets written. Money figures come back in the caller's `user.currencyCode`; an amount with no known rate is left out of the totals and sets `fxApproximate: true`.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/vehicles` | The account's vehicles, oldest first, archived ones included (`archivedAt`), each with its linked `insurancePolicies` |
| `POST` | `/vehicles` | Create: `{ "name": "Golf", "fuelType": "diesel" }`. `name` up to 60 chars; `fuelType` one of `petrol` (default), `diesel`, `lpg`, `electric`, `hybrid`, `other` |
| `PATCH` | `/vehicles/:id` | Update `name`, `fuelType`, the renewal dates `nextInsuranceDate`, `nextInspectionDate`, `nextServiceDate` (`YYYY-MM-DD`), `nextServiceOdometer`, `serviceIntervalKm` (≥ 1), `lastServiceKm`. `null` clears a field. Send only the changed fields: re-sending `nextServiceOdometer`, `serviceIntervalKm` or `lastServiceKm` re-arms an odometer nudge already sent |
| `DELETE` | `/vehicles/:id` | Soft delete. `{ "success": true }` |
| `POST` | `/vehicles/:id/archive` | Archive (sold): `{ "soldAt"?, "salePrice"?, "saleCurrencyCode"? }`, the currency defaults to the user's. The history stays, the category rules stop |
| `POST` | `/vehicles/:id/restore` | Bring it back; the rules apply again. Returns the vehicle with `rulesApplied` |
| `POST` | `/vehicles/:id/move` | `{ "targetAccountId": "uuid" }` — to another account where the caller is owner or editor. `409 VEHICLE_IN_USE` while the vehicle has a fill-up or a cost on a live expense; category rules do not travel |
| `GET` | `/vehicles/:id/stats` | l/100 km (full-tank method), cost per km and per 100 km, last price per litre, a per-interval series, `ownership` (last 12 calendar months by kind, monthly average, km, cost per km; premiums of linked insurance policies count as `insurance`), `latestOdometerKm`, `serviceForecast` |
| `GET` | `/vehicles/:id/history?months=12` | The vehicle screen for one period: `months` is `3`, `6`, `12` (default), `24` or `0` (all time), anything else `400`. Every month of the window by kind, total, `perMonth`, km, consumption segments ending in the window, every fill-up and cost newest first, plus `latestOdometerKm`, `serviceForecast` and `lifetime` (`{ total, salePrice, netCost }`) |
| `GET` | `/vehicles/:id/fuel-logs` | Fill-ups on live expenses, newest expense date first, then highest odometer |
| `PUT` | `/vehicles/:id/fuel-logs/:expenseId` | Record or replace the fill-up on an expense: `{ "liters": 42.5, "odometerKm": 123456, "isFullTank": true }`. `isFullTank` defaults to `true`. Removes any `VehicleCost` on that expense |
| `GET` | `/vehicles/fuel-logs/:expenseId` | The expense's `{ "fuelLog": ..., "cost": { vehicleId, kind, source } }`, each `null` when absent — never a 404 |
| `DELETE` | `/vehicles/fuel-logs/:expenseId` | Remove the fill-up from an expense |
| `GET` | `/vehicles/:id/costs` | The vehicle's non-fuel costs |
| `PUT` | `/vehicles/:id/costs/:expenseId` | Mark an expense as a car cost: `{ "kind": "service" }`. `kind`: `fuel` (an amount without litres), `service`, `insurance`, `parking`, `tax`, `other`. Removes any fill-up on that expense; `service` resets the km service counter |
| `POST` | `/vehicles/:id/costs/bulk` | `{ "expenseIds": [...], "kind": "parking" }` (up to 500 ids). Expenses with a fill-up are skipped. Returns `{ assigned, skipped, notFound }` |
| `DELETE` | `/vehicles/costs/:expenseId` | Take the car cost off an expense. The row stays as a `kind: "none"` tombstone so a category rule does not put it back |
| `GET` | `/vehicles/:id/category-rules` | `{ "rules": [{ categoryId, kind, ids }] }`; `ids` lists the PK and the `clientId` so the phone can match its local category ids |
| `PUT` | `/vehicles/:id/category-rules` | Replace the rules: `{ "rules": [{ "categoryId": "...", "kind": "insurance" }] }` (up to 30). Each category must be a live expense category of the account or a global one; stored as the PK and applied at once. Returns the rules plus `{ attributed, released }`. `400 ARCHIVED` for an archived vehicle |

`/vehicles/fuel-logs/:expenseId` and `/vehicles/costs/:expenseId` are declared before the `:id` routes on purpose.

---

## Pets

Pets per account and pet costs (`PetCost`) — one expense, one pet, one kind. See `docs/wiki/features/pet-costs.md`.

JWT + account context; every write is viewer-blocked. Expense ids are PK or `clientId`, the resolved PK is written. Costs are in the caller's display currency with `fxApproximate` as for vehicles.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/pets` | The account's pets, oldest first, archived ones included (`archivedAt`) |
| `POST` | `/pets` | Create: `{ "name": "Yoka", "species": "dog", "birthday": "2022-04-01", "nextVaccinationDate": "...", "nextParasiteTreatmentDate": "...", "categoryRules": [...] }`. `name` up to 60 chars; `species` `dog` (default), `cat` or `other` |
| `PATCH` | `/pets/:id` | Update the same fields; `null` clears a date. `categoryRules` (`[{ categoryId, kind }]`, up to 30) replaces the rules and applies them at once; `400 ARCHIVED` for an archived pet |
| `DELETE` | `/pets/:id` | Soft delete; its rule rows are released. `{ "success": true }` |
| `POST` | `/pets/:id/archive` | Archive: the history stays, the rules and reminders stop |
| `POST` | `/pets/:id/restore` | Bring it back; the rules apply again. Returns the pet with `rulesApplied` |
| `GET` | `/pets/:id/history?months=12` | Cost by calendar month and kind, total, monthly average, `yearTotal` (this year, independent of the period). `months`: `3`, `6`, `12` (default), `24`, `0` = all time; anything else `400` |
| `GET` | `/pets/:id/costs` | The pet's costs |
| `PUT` | `/pets/:id/costs/:expenseId` | `{ "kind": "vet" }` — `food`, `vet`, `grooming`, `supplies`, `insurance`, `other` |
| `POST` | `/pets/:id/costs/bulk` | `{ "expenseIds": [...], "kind": "food" }` (up to 500). Returns `{ assigned, notFound }` |
| `GET` | `/pets/costs/:expenseId` | `{ "cost": { petId, kind, source } \| null }` — never a tombstone, never a 404 |
| `DELETE` | `/pets/costs/:expenseId` | Take the pet cost off an expense. When a live pet's rule claims the expense's category, a `kind: "none"` tombstone stays so the rule does not put it back; otherwise the row is deleted. Removing a tombstone again is a `404` |
| `GET` | `/pets/:id/category-rules` | `{ "rules": [{ categoryId, kind, ids }] }` (`ids` = PK + `clientId`). Rules are written through `POST`/`PATCH /pets/:id` |

`POST`/`PATCH` responses carry `rulesApplied: { attributed, released }` when `categoryRules` were sent. A daily cron (08:15 UTC) pushes 14 and 2 days before the vaccination and parasite-treatment dates, under the `subscription_renewal` notification switch.

---

## Children

Child costs: attribute whole expenses (with shares) or single receipt lines to a child. Totals are computed on the device; the server holds the links and builds the Pro statement PDF. No model call anywhere. See `docs/wiki/features/child-costs.md`.

JWT + account context. Viewers read (and may ask for suggestions); every other write is viewer-blocked. Children are also synced through `/sync` (`child`, `expense_child`).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/children?includeArchived=true` | The account's children; archived ones only with `includeArchived=true` |
| `POST` | `/children` | `{ "name": "Ola", "color": "#FF8800", "clientId": "..." }`. `name` up to 40 chars, `color` `#RRGGBB`. Idempotent on `clientId`. The name is stored as sent, so on an encrypted account create the child through `/sync`, which stores the ciphertext and `enc:<clientId>` as the name |
| `PATCH` | `/children/:id` | `name`, `color`, `archived: true \| false`. `409` on a duplicate name |
| `DELETE` | `/children/:id` | Soft delete, only when nothing is attributed and no child-benefit income is linked; otherwise `409 CHILD_IN_USE` (archive instead) |
| `POST` | `/children/:id/move` | `{ "targetAccountId", "name" }` or, for an encrypted target, `{ "targetAccountId", "encryptedPayload", "encryptionKeyVersion" }` (else `400 ENCRYPTION_REQUIRED`). Only a child with nothing attributed (`409 CHILD_IN_USE`), only to an account the caller can edit; `409 NAME_TAKEN` on a name clash. Product rules are dropped |
| `GET` | `/children/:id/categories` | `{ categoryIds, matchIds }` — the categories the child claims; `matchIds` adds their `clientId`s |
| `PUT` | `/children/:id/categories` | `{ "categoryIds": [...] }` (up to 50, live expense categories of the account or global). Replaces them and attributes matching expenses at once; returns `{ categoryIds, matchIds, attributed, released }` |
| `POST` | `/children/suggestions` | `{ "names": ["Pampers 4", ...] }` (up to 500) → learned product → child suggestions keyed by normalized name. `200`; a read, so viewers may call it. Never applied silently |
| `POST` | `/children/:id/statement` | The PDF statement ("zestawienie"): `{ "from": "2026-01-01", "to": "2026-06-30", "locale": "pl" }`. **Pro** (`SubscriptionTierGuard`), editors and owners only, at most 24 months, and only when the account's `encryptionTier` is 0 (else `403 ENCRYPTED_ACCOUNT`). Currency is the user's `currencyCode`. Answers `application/pdf` as an attachment |
| `PUT` | `/expenses/:id/children` | Whole-expense attribution: `{ "childIds": [...], "shares": [0.5, 0.5] }` (up to 20). Shares default to equal, each in (0, 1] and summing to 1. Clears any line attribution on the expense. Returns `[{ expenseId, childId, share }]` |
| `PATCH` | `/expenses/:expenseId/items/:itemId/child` | Line attribution: `{ "childId": "..." \| null }`. Setting a child soft-deletes the expense's whole-expense links and teaches a product → child rule. `204` |

Receipt appendix caps: `CHILD_STATEMENT_MAX_RECEIPTS` (150), `CHILD_STATEMENT_MAX_RECEIPT_BYTES` (40 MB), `CHILD_STATEMENT_MAX_RECEIPT_IMAGE_BYTES` (3 MB).

---

## Utilities

Consumption readings on utility bills (electricity, gas, water, heating), so a higher bill can be split into "used more" and "price rose". See `docs/wiki/features/utility-bill-readings.md`.

JWT + account context; writes are viewer-blocked. Expense ids are PK or `clientId`, the resolved PK is written.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/utilities/summary?property=Flat` | Per kind: months with consumption, cost (in the caller's `currencyCode`) and unit price; `yearOverYear` once a kind spans 12+ months; `priceNudge` when the latest month's unit price is more than 10% above the mean of up to three months before it (needs two priced months). Plus `properties` (every label) and `fxApproximate`. `property` filters by label. Planned and deleted expenses are left out |
| `GET` | `/utilities/costs?property=Flat` | Cost of each household service over the last 12 months by month of payment, in the caller's `currencyCode`; needs no consumption. → `{ currencyCode, fxApproximate, total, services: [{ service, total, months: [{ month, amount, bills }] }], ignored }` |
| `PUT` | `/utilities/bill-service` | `{ "expenseId": "…", "service": "rent" }`. Says which service a bill is for; also applies to the supplier's other bills, except when the expense is private or encrypted. `service`: a plan service, `none` (not a bill) or `null` (decide by the name again). Each month in `/utilities/costs` has its `bills`; expenses marked `none` are in `ignored` |
| `GET` | `/utilities/readings/:expenseId` | The expense's reading, or `null` |
| `POST` | `/utilities/read-document` | `{ "expenseId": "…", "documentId": "…" }` for an attached document, `{ "expenseId": "…", "receipt": true }` for the scanned receipt saved with the expense (every photo of it), or `{ "name", "mimeType", "dataBase64" }` (PDF, JPEG, PNG, WebP, up to 5 MB). Reads a bill or a payment schedule with AI and stores nothing: `type` (`bill`, `payment_plan`, `other`), `kind`, period, `consumption`, `unit`, meter readings, gross `fixedCost`, `bill` (seller, tariff, contract end, every charge) and `payments`. Uses one AI request. `400`/`502` `document_unreadable`, `409` `documents_encrypted` for an encrypted account |
| `PUT` | `/utilities/readings/:expenseId` | `{ "kind": "electricity", "consumption": 212.4, "unit": "kwh", "propertyLabel": "Flat" }`. `kind`: `electricity`, `gas`, `water`, `heating`; `unit`: `kwh`, `m3`, `gj`; `propertyLabel` up to 60 chars. Stores `unitPrice` = amount / consumption in the expense's own currency. Optional bill details: `periodStart`, `periodEnd`, `meterFrom`, `meterTo`, `fixedCost` (gross charges that do not depend on consumption) and `bill`; an absent bill detail keeps the stored value, `null` clears it, while an absent `propertyLabel` clears the label. The period needs both dates (`400 invalid_period`), and `fixedCost` must be below the amount (`400 fixed_cost_too_large`). A reading belongs to the month in the middle of its period, without a period to the month of the expense. With `fixedCost`, `unitPrice` = (amount − fixedCost) / consumption |
| `DELETE` | `/utilities/readings/:expenseId` | Remove the reading. `{ "success": true }` |

### Payment plans

Purchases in instalments and advance payments for household services. See `docs/wiki/features/installment-plans.md`.

JWT + account context; writes are viewer-blocked. A plan is `active`, `completed` or `cancelled`. `service` is `electricity`, `gas`, `water`, `heating`, `internet`, `phone`, `waste`, `rent`, `insurance` or `other`.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/installments` | Plans with their payments (`?status=active`) |
| `POST` | `/installments` | An even split (`totalAmount`, `paymentCount` 2–120, `intervalUnit` `week`/`month`, `intervalCount` 1–12, `firstDueDate`) or a table of up to 120 rows: `{ "name": "Gas", "currencyCode": "PLN", "service": "gas", "payments": [{ "dueDate": "2027-01-01", "amount": 691 }] }`. A row with `"paid": true` books no expense |
| `POST` | `/installments/:id/payments/:paymentId/pay` | `{ "date": "2027-01-01" }` books an expense; `{ "expenseId": "…" }` links a recorded one |
| `POST` | `/installments/:id/payments/:paymentId/undo` | `{ "removeExpense": false }` makes the latest paid payment unpaid again; an early payoff is undone as a whole, and a linked expense is never deleted |
| `GET` | `/installments/:id/matches` | Recorded expenses that look like payments of the plan: same currency, amount within 1 unit or 1%, from 15 days before to 31 days after the due date. `repeats` = a repeating expense. `likely` = the name or category fits too |
| `POST` | `/installments/:id/link` | `{ "links": [{ "paymentId": "…", "expenseId": "…" }] }` ties them; a pending payment becomes paid, no expense is created |
| `GET` | `/installments/:id` | One plan |
| `GET` | `/installments/by-expense/:expenseId` | The plan an expense pays: `{ payment: { planId, paymentId, planName, seq, paymentCount, payoffCount } \| null }` |
| `GET` | `/installments/committed?from=2027-01-01&to=2027-01-31` | Unpaid amounts per currency in the range; `&scope=purchases` leaves out household services |
| `GET` | `/installments/:id/payoff-candidates?amount=500&date=2027-01-10` | Up to 5 recorded expenses that may be the early payoff: same amount and currency, within 7 days |
| `POST` | `/installments/:id/payoff` | `{ "amount": 500, "date": "2027-01-10" }`, or `expenseId` to link a recorded expense. Pays off the rest of the plan as one expense |
| `PATCH` | `/installments/:id` | Edit `name`, `categoryId`, `service` (only when the plan has one) and unpaid payments: `{ "payments": [{ "id", "amount", "dueDate" }] }`, dates in order |
| `DELETE` | `/installments/:id` | Cancel the plan: unpaid payments become `skipped`. `204` |

---

## Card Cycles

Credit card statement cycle: mark an account as a credit card with a statement day, a payment due day and an optional credit limit. See `docs/wiki/features/card-statement-cycle.md`.

All routes require `Authorization: Bearer <token>` + `X-Account-Id`. Writes are blocked for viewers (`ViewerBlockGuard`). One setting per account; no tier guard.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/card-cycles` | The account's card summary as a list: `[]` when no setting exists, otherwise one `CardCycleSummary` |
| `PUT` | `/card-cycles` | Create or replace the setting: `{ "statementDay": 1-31, "dueDay": 1-31, "creditLimit"?: number \| null, "currencyCode": "PLN" }`. `creditLimit` 0.01-1,000,000,000, 2 decimals. Returns the summary. Resets the reminder state |
| `DELETE` | `/card-cycles` | Remove the setting. `{ "success": true }` |

**`CardCycleSummary`**
```json
{
  "accountId": "uuid",
  "currencyCode": "PLN",
  "statementDay": 25,
  "dueDay": 15,
  "creditLimit": 5000,
  "cycleStart": "2026-10-26",
  "cycleEnd": "2026-11-25",
  "spent": 1240.5,
  "utilisation": 0.2481,
  "dueDate": "2026-12-15",
  "daysToDue": 17,
  "statementAmount": 980.0
}
```

- `cycleEnd` is the statement day; a statement day 29-31 clamps to the month's last day. The cut-off is the transaction date (`Expense.date`).
- `spent` counts only expenses in the card's currency; soft-deleted, planned and split-receivable rows are excluded. No FX conversion.
- `utilisation` is `spent / creditLimit` (can exceed 1), `null` without a limit.
- `statementAmount` is what the closed statement came to while its due date is still ahead (or today), else `null`.

A daily cron (09:00) pushes the account owner 3 days before the due date with the closed statement's amount — at most once per due date, nothing for an empty statement. It uses the `debt_reminder` notification type.

---

## Merchant Caps

A monthly spending cap for one merchant, with a push at 80% and 100%. Independent of budgets. See `docs/wiki/features/merchant-spending-caps.md`.

All routes require `Authorization: Bearer <token>` + `X-Account-Id`. Writes are blocked for viewers (`ViewerBlockGuard`).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/merchant-caps` | The account's caps with this calendar month's progress, ordered by merchant |
| `PUT` | `/merchant-caps` | Create or update the cap for a merchant: `{ "merchant": "Biedronka", "amount": 600, "currencyCode": "PLN" }`. `merchant` 1-120 chars, `amount` 0.01-1,000,000,000 (2 decimals). Upserts on `trim().toLowerCase()` of the merchant; resets the alert state. At most 30 caps per account (`400`) |
| `DELETE` | `/merchant-caps/:id` | Delete a cap. `{ "success": true }`; `404` when it is not in the account |

**Cap response**
```json
{
  "id": "uuid",
  "merchantNormalized": "biedronka",
  "merchantLabel": "Biedronka",
  "amount": 600,
  "currencyCode": "PLN",
  "spent": 412.3,
  "percentUsed": 68.71666666666667
}
```

`spent` is the full `Expense.amount` at that merchant (case-insensitive exact match) in the cap's currency for the calendar month, net of linked same-currency refunds and floored at zero; deleted, planned and split-receivable rows are excluded. Alerts are checked on every expense write and pushed as `budget_alert`, once per threshold per month.

---

## Promo Leaflets

Gazetka match: the user hands in screenshots or a PDF of a store promo leaflet, the server reads it with the vision model and returns only the promos on products this user already buys, next to the usual price. Admins can upload, review and publish leaflets that feed the community promo push. See `docs/wiki/features/gazetka-match.md`; ops `docs/ops/leaflets.md`.

### User routes

`Authorization: Bearer <token>` + `X-Account-Id`. No `ViewerBlockGuard`: viewers may read leaflets. Bodies are validated with Zod; a bad body is `400`.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/leaflets` | Start a leaflet: `{ "source": "share" \| "picker" \| "upload" \| "pdf", "platform"?: "android" \| "web" \| "ios" \| null }` → `201` `{ id }`. Personal leaflets expire after 7 days (or the day after the leaflet's `validTo`) |
| `GET` | `/leaflets/budget` | The monthly page budget: `{ used, limit, resetAt }` |
| `GET` | `/leaflets` | The account's active personal leaflets (`LeafletResult[]`) |
| `GET` | `/leaflets/:id` | One leaflet with its matches (`LeafletResult`) |
| `POST` | `/leaflets/:id/pages` | Read one page: `{ "imageBase64": "...", "mimeType"?: "image/jpeg" }` → `200` `LeafletPageResult` |
| `POST` | `/leaflets/:id/pdf` | Read a PDF in the background: `{ "pdfBase64": "..." }` → `202` `{ id }`; poll `GET /leaflets/:id` |
| `POST` | `/leaflets/items/:itemId/added` | Mark a matched item as added to the shopping list. `204` |
| `POST` | `/leaflets/push-opened` | `{ "pushKey": "<uuid>" }` — the community push was opened; scoped to the caller's own push log. `204` either way |

**`LeafletResult`**
```json
{
  "id": "uuid",
  "chain": "Lidl",
  "validFrom": "2026-11-27",
  "validTo": "2026-11-30",
  "status": "done",
  "pagesRead": 4,
  "pagesUnreadable": 0,
  "pagesDropped": 0,
  "matches": [
    {
      "itemId": "uuid",
      "name": "Masło extra 200 g",
      "promoPrice": 5.99,
      "regularPrice": 7.49,
      "currencyCode": "PLN",
      "condition": "przy zakupie 2 szt.",
      "basketName": "maslo extra 200g",
      "usualPrice": 7.2
    }
  ],
  "unmatchedCount": 37
}
```

`status` is `reading`, `done` or `failed`; a `reading` leaflet with no progress for 30 minutes is reported as `failed`. A page that could not be read is not charged. `LeafletPageResult` is `{ page, readable, matches, unmatchedCount }`.

**Limits and errors**

| Code | Status | When |
|------|--------|------|
| `PAGE_CAP` | `409` | More than 10 pages in one leaflet (checked before the budget, so the page is not charged) |
| `LEAFLET_LIMIT` | `403` | The monthly page budget is used up: Free 20 / Pro 200 / Business 500 (`LEAFLET_PAGES_FREE`/`PRO`/`BUSINESS`), separate from the AI limit. The PDF route refuses up front. `ADMIN_EMAILS` users are exempt |
| `PDF_TOO_LARGE` | `413` | PDF over 10 MB raw |
| `ENCRYPTED_ACCOUNT` | `403` | Account at `encryptionTier >= 2` — usual prices cannot be computed |
| `EMPTY_BASKET` | `422` | The account has no usual basket yet (scan receipts first) |

### Admin routes

JWT + `AdminGuard`. Admin leaflets have no account (`accountId: null`).

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/admin/leaflets` | Multipart upload, field `files`: PNG/JPEG/WebP images or exactly one PDF, up to `LEAFLET_ADMIN_MAX_PAGES` (60) pages and `LEAFLET_ADMIN_MAX_MB` (50) MB (`413 LEAFLET_TOO_LARGE`) → `202` `{ id }`; read in the background |
| `GET` | `/admin/leaflets` | List (`AdminLeafletSummary[]`) |
| `GET` | `/admin/leaflets/stats` | Personal-leaflet usage and community pushes, `ADMIN_EMAILS` excluded; query `days` (1–365, default 30) |
| `GET` | `/admin/leaflets/:id` | A leaflet with its items (`AdminLeafletDetail`) |
| `GET` | `/admin/leaflets/:id/recipients` | How many users the push would reach: `{ users }` |
| `PATCH` | `/admin/leaflets/:id` | `{ chain?, validFrom?, validTo? }` (`YYYY-MM-DD`, nullable). `400 INVALID_CHAIN` |
| `PATCH` | `/admin/leaflets/:id/items/:itemId` | `{ name?, canonicalName?, promoPrice?, regularPrice?, condition? }` |
| `DELETE` | `/admin/leaflets/:id/items/:itemId` | Remove a row. `204` |
| `POST` | `/admin/leaflets/:id/publish` | Publish: writes the community promo rows, confirmed at once → `AdminLeafletDetail` + `promosWritten` |
| `POST` | `/admin/leaflets/:id/unpublish` | Withdraw the leaflet's promos. `409 NOT_PUBLISHED` |

A published leaflet is read-only (`409 LEAFLET_PUBLISHED`): unpublish, edit, publish again. Publishing a leaflet still being read is `409 LEAFLET_READING`. Publishing needs a chain, both dates (not in the past) and at least one item, otherwise `400` (`CHAIN_REQUIRED`, `VALIDITY_REQUIRED`, `VALIDITY_INVALID`, `VALIDITY_ENDED`, `NO_ITEMS`).

**Community promos.** Behind `COMMUNITY_PROMOS_ENABLED` (default **off**): with it off nothing contributes, confirms or pushes. A promo is confirmed by `COMMUNITY_PROMO_K` (default 3) distinct contributors, at least `COMMUNITY_PROMO_MIN_TRUSTED` (default 2) of them trusted; admin rows confirm alone. A daily cron (09:00) pushes promos valid today to users with `notifyLeafletPromos` on who bought at that chain in the last 90 days — at most one push a day per user.

### Community price re-scan (admin)

Part of the community price map (`docs/wiki/features/community-prices.md`), served by `modules/ai/receipt-rescan.admin.controller.ts`. JWT + `AdminGuard`.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/admin/community-prices/rescan` | Start a background re-read of stored receipt images from the last 14 days of consenting users so they contribute: `{ "emails"?: string[] (max 50), "dryRun"?: boolean }` → `{ started, alreadyRunning?, candidates }`. Refuses to run twice at once |
| `GET` | `/admin/community-prices/rescan` | The last run's report: `{ startedAt, finishedAt, dryRun, candidates, outcomes, perUser }`, or `null` |

---

## E-mail Receipts

E-receipts by e-mail forwarding: each user gets a private address (`<token>@in.ai-budget.pl`), every forwarded message becomes a **pending** item, and nothing is saved until the user confirms it in the app. See `docs/wiki/features/inbound-e-receipts.md`; ops `docs/ops/inbound-mail.md`.

**Feature-flagged off.** Unless `INBOUND_MAIL_ENABLED` is exactly `true`, every route below answers `404` (`InboundMailEnabledGuard`), and the app hides the feature.

### User routes

`Authorization: Bearer <token>` + `X-Account-Id`. Writes are blocked for viewers (`ViewerBlockGuard`). The address belongs to the user; receipts are filtered by user AND account, and a miss is `404`.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/inbound-mail/address` | The caller's address or `null`: `{ address, targetAccountId, enabled, pendingVerification?: { code, receivedAt } }` |
| `POST` | `/inbound-mail/address` | Create the address, targeting the current account (owner/editor only) |
| `PATCH` | `/inbound-mail/address` | Retarget: `{ "targetAccountId": "uuid" }` (owner/editor of the target) |
| `POST` | `/inbound-mail/address/rotate` | Issue a new token; the old one stops working at once |
| `DELETE` | `/inbound-mail/address` | Disable the address. `204` |
| `GET` | `/inbound-receipts` | Inbox; query `status` = `pending` (default) or `handled` (`duplicate`, `not_a_receipt`, `quota_exceeded`, `unsupported`, `failed`). Up to 200 items |
| `GET` | `/inbound-receipts/count` | `{ pending }` |
| `GET` | `/inbound-receipts/:id` | Detail: the list fields plus `extraction`, `possibleDuplicate` (recomputed at read time), `hasDocument`, `documentMimeType`, `expenseId`, `senderVerified` |
| `GET` | `/inbound-receipts/:id/document` | The stored document bytes (inline, `no-store`, sandboxing CSP). `410` when it is no longer stored |
| `POST` | `/inbound-receipts/:id/confirm` | `{ "expenseId": "<id or clientId>" }` — link the expense the app created from this item. `204`. `409` if the item is not pending or the expense is already linked |
| `POST` | `/inbound-receipts/:id/dismiss` | Dismiss; the document is deleted. `204` |
| `POST` | `/inbound-receipts/:id/retry` | Re-run a `quota_exceeded` or `failed` item; charged as one receipt scan (`AiUsageGuard`) → detail. `409` in any other status, `410` when the document is no longer stored |

Tier 2 encryption is unsupported: creating or retargeting an address onto such an account is `400 E2EE_UNSUPPORTED`.

### Internal routes (SMTP container only)

`/api/v1/internal/inbound-mail/*` — no JWT. `InternalSecretGuard` requires the `X-Inbound-Secret` header (`INBOUND_MAIL_SHARED_SECRET`, at least 32 characters), a TCP peer inside `INBOUND_MAIL_INTERNAL_CIDR`, and no `X-Forwarded-For`/`X-Real-IP`. The public nginx vhost answers `404` for this prefix.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/internal/inbound-mail/rcpt` | `{ token, remoteIp }` → `{ result: "accept" \| "unknown" \| "limited" }` |
| `POST` | `/internal/inbound-mail/messages` | Hand off one parsed message (`InboundMailHandoffPayload`) → `202` `{ id }`. `409` already stored, `422` recorded as unsupported, `429` per-address cap (20/hour, 60/day), `503` Redis unavailable, `404` unknown token or flag off |

---

## Mail

Public, unauthenticated unsubscribe from the onboarding e-mails; throttled to 20 requests a minute. The support-reply variant is under [Support](#support-contact-the-developer).

| Method | Path | Purpose |
|--------|------|---------|
| `GET` / `POST` | `/mail/unsubscribe?u=<userId>&t=<token>` | HMAC token; sets `User.onboardingEmailsEnabled = false`. `GET` returns an HTML page (the link in the e-mail), `POST` is RFC 8058 one-click → `{ "ok": true }`. Same answer for a valid and an invalid token |

---

## Admin

Every route below requires JWT + `AdminGuard` (the caller's e-mail must be listed in `ADMIN_EMAILS`); used by the Next.js admin dashboard. See `docs/wiki/admin-dashboard.md` and `docs/wiki/features/admin-revenue-metrics.md`.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/admin/dashboard` | KPI cards, charts, live-activity seed; `startDate`, `endDate` |
| `GET` | `/admin/metrics/investor` | Investor metrics (MRR, churn, cohorts; Redis-cached): `months` (1–24, default 6), `weeks` (1–26, default 12), `activationDays` (1–30, default 3) |
| `GET` | `/admin/metrics/activation` | Activation by weekly signup cohort: `weeks` (4–104, default 26), `includeInternal`; cached for 10 minutes |
| `GET` | `/admin/groups/metrics` | Shared-groups usage: `days` (1–365, default 30) |
| `GET` | `/admin/chat-feedback` | Ratings of AI chat answers: `days` (1–365, default 30) → `{ days, totals, byTool, byReason, recent }`, `recent` = up to 50 latest negative ones |
| `GET` | `/admin/users` | Paginated users (`page`, `limit` (default 20, max 100), `search`, `tier`, `billing`, `isActive`, `sortBy` = `name`/`email`/`createdAt`/`lastSyncAt`, `order`) |
| `GET` | `/admin/users/:id` | User detail |
| `PATCH` | `/admin/users/:id` | Update a user: `{ isActive?, language? }` |
| `PATCH` | `/admin/users/:id/subscription` | Change tier: `{ tier }` (a comp — no Stripe id) |
| `PATCH` | `/admin/users/:id/ai-limit` | Set a custom monthly AI limit: `{ customAiLimit }`, `null` = the plan's |
| `DELETE` | `/admin/users/:id` | Deactivate; `?permanent=true` deletes for good. Not on one's own account (`400`) |
| `POST` | `/admin/notifications/push` | Push to the listed users: `{ userIds, title, body }` |
| `POST` | `/admin/notifications/email` | E-mail the listed users: `{ userIds, subject, html }` |
| `POST` | `/admin/notifications/broadcast` | Push/e-mail to a filtered audience: `{ type, title?, subject?, body, html?, filters: { tier, isActive, language, activeWithinDays } }` |
| `GET` | `/admin/notifications/history` | Delivery history: `page`, `limit`, `userId` |
| `POST` | `/admin/notifications/schedule` | Schedule a notification |
| `GET` | `/admin/notifications/scheduled` | List scheduled notifications |
| `DELETE` | `/admin/notifications/scheduled/:id` | Cancel a scheduled notification |
| `GET` | `/admin/analytics/overview` | Analytics overview |
| `GET` | `/admin/analytics/ai-usage` | AI usage and cost trends: `startDate`, `endDate` |
| `GET` | `/admin/analytics/subscriptions` | Subscription stats |
| `GET` | `/admin/analytics/acquisition` | Acquisition breakdown by source: `days` (1–365, default 30) |
| `GET` | `/admin/telemetry/funnel?days=30` | Telemetry funnel (`flows`, `screens`, `lastScreens`): `days` (1–90, default 30), `includeInternal`, `formFactor`, `platform` |
| `GET` | `/admin/audit-log` | Admin audit log: `page`, `limit`, `action`, `adminId`, `targetType` |
| `GET` / `PATCH` | `/admin/config` | Runtime config; `PATCH` takes `{ key, value }` |
| `GET` | `/admin/system/health` | System health |
| `GET` | `/admin/referrals/stats` | Referral stats |
| `GET` | `/admin/referrals` | Referral list: `status`, `page`, `limit` |
| `GET` / `POST` | `/admin/app-versions` | List / publish app versions (`platform`, `latestVersion`, `minSupportedVersion`, `releaseNotes`, `storeUrl`, `publishedAt`) |
| `PATCH` / `DELETE` | `/admin/app-versions/:id` | Edit / delete a release |

Real-time events are pushed over Socket.io namespace `/admin`: `admin:stats` (every 30 seconds), `admin:new-user`, `admin:ai-request`, `admin:subscription-change`, `admin:error`, `admin:support-message`, `admin:support-unread`. The client sends the JWT in `handshake.auth.token`; anyone not in `ADMIN_EMAILS` is disconnected.

## Error Responses

### Error Format

```json
{
  "statusCode": 400,
  "message": ["amount must be a positive number"],
  "error": "Bad Request"
}
```

`message` is an array of strings when the body failed validation and a string otherwise. An unknown body field is also a validation error. Many refusals add a stable `code` to act on, for example `{ "code": "GROUP_ARCHIVED", "message": "..." }`; the codes are listed with their routes. The public API and OAuth have their own formats (see [Public API and OAuth](#public-api-and-oauth)).

### Common Status Codes

| Code | Description |
|------|-------------|
| `400` | Bad Request - Invalid input |
| `401` | Unauthorized - Invalid or expired token |
| `403` | Forbidden - Insufficient permissions or wrong account role |
| `404` | Not Found - Resource doesn't exist |
| `409` | Conflict - The request clashes with the current state (a duplicate, in use, already changed) |
| `410` | Gone - The code or document is no longer available |
| `413` | Payload Too Large - The file is over the limit |
| `422` | Unprocessable Entity - The request is valid but cannot be carried out |
| `429` | Too Many Requests - Rate limit exceeded |
| `500` | Internal Server Error |
| `503` | Service Unavailable - The database, Redis or an outside provider is unavailable |

### Rate Limits

There is no single limit for the whole API. A route that has its own limit states it in its section; the rest is bounded by the proxy.

- Sign-in: 10 attempts per e-mail and 50 per IP address in 15 minutes, counted in Redis. See `docs/wiki/auth.md`.
- AI routes: the monthly allowance of the plan (`AiUsageGuard`), not a per-minute limit.
- Everything on `api.ai-budget.pl`: nginx allows 30 requests per second per IP address with a burst of 60. See `docs/ops/api-rate-limit.md`.
