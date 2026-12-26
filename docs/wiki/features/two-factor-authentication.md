# Two-factor sign-in (TOTP)

*Related: [auth](../auth.md), [restore-credentials](restore-credentials.md), [api-cross-cutting-utilities](api-cross-cutting-utilities.md)*

## What this is
An opt-in second factor for e-mail + password sign-in: a 6-digit code from an authenticator app, or one of ten single-use recovery codes.

## Entry points
- `apps/api/src/modules/auth/two-factor.service.ts` — enrolment, code checks, limits
- `apps/api/src/modules/auth/totp.util.ts` — RFC 6238, base32, recovery codes
- `apps/api/src/modules/auth/auth.service.ts` — challenge, completion, enable/disable (the only place tokens are issued)
- `apps/mobile/src/features/auth/TwoFactorStep.tsx` — the code step on sign-in
- `apps/mobile/src/components/settings/security/TwoFactorCard.tsx` — Settings → Security, phone and desktop
- `apps/admin/src/app/login/page.tsx` — the admin code step

## Key concepts
For an enrolled user `POST /auth/login` returns `twoFactorRequired` and a 5-minute challenge instead of tokens; `POST /auth/login/2fa` exchanges challenge and code for the session. Google sign-in, token refresh and [restore credentials](restore-credentials.md) do not prompt: Google has its own second step, the other two continue a verified session. Bots and OAuth/MCP tokens are not behind the login. Admins are not forced to enrol.

## Invariants
- **The secret lives in `user_two_factor`, never on `User`.** Some responses spread a whole user row.
- **A new way to sign in from a password must check `isEnabled`.** The check sits in `login()`, not in `buildAuthResponse`, which the exempt paths share.
- **The challenge is signed with a secret derived from `JWT_SECRET`, not with it**, or it would pass as an access token. It carries `tv`, so a password reset kills it.
- **Enrolment asks for the password.** A stolen session alone must not be able to lock the owner out.
- **Enable, disable and recovery-code sign-in bump `tokenVersion`.** Without it on enable, a session opened with a stolen password refreshes forever and never meets the prompt. It must go through `bumpTokenVersion`, which also drops the restore credentials (ABA-1009): one registered before enrolment would sign in without a code.
- **Changing the password while signed in asks for a code too** (`AuthService.changePassword`, see [auth](../auth.md)).
- **Code limits fail closed and are cleared by success and by password reset.** The reset clearing stops someone with the old password keeping the owner out for a day.
- **Authenticated 2FA routes answer 400 for a wrong code, not 401** — the clients treat 401 as an expired session.
- **The secret is read before an attempt is counted**, so a lost key cannot use up the attempts a recovery code needs.
- **Passwordless (Google-only) accounts cannot enrol** — there is no password step to protect.

## Operations
- `TOTP_ENC_KEY` (32 bytes) must be set for anyone to enrol. Changing or losing it breaks authenticator codes; recovery codes still work.
- A user with neither phone nor recovery codes: verify who they are through support, then delete their `user_two_factor` row.

## Known gaps
- A published app version older than this cannot ask for the code; an enrolled user must update it to sign in with a password.
- No e-mail notice when 2FA is turned on or off, or on repeated wrong codes.
- Recovery codes cannot be regenerated; turn 2FA off and on again.

## History
[ABA-1004](https://github.com/micode-ai/ai-budget-assistant/issues/1047)
