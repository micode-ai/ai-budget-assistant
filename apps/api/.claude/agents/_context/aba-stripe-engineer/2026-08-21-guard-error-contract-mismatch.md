---
agent: aba-stripe-engineer
title: 'Correct the guard 403 error-shape docs to match actual ForbiddenException/TIER_REQUIRED code'
status: proposed
conflict: false
created_at: 2026-08-21
---

## What's wrong

The agent file describes a single unified 403 error contract for tier/limit denials — `{ error: 'ai_limit_reached'|'account_limit_reached', limit, used, requiredTier, currentTier }` — that mobile's `Paywall.tsx` is said to parse. This does not match the actual code:

- `guards/ai-usage.guard.ts`'s `canActivate()` never throws. The real limit check + throw is inside `SubscriptionsService.trackAiUsage()` (`subscriptions.service.ts:345-348`), and it throws a **bare-message** `ForbiddenException('AI request limit reached (${limit} per month)...')` — no `error`/`limit`/`used` JSON keys at all. NestJS's default `ForbiddenException(string)` serializes to `{statusCode:403, message: "...", error: "Forbidden"}`.
- `guards/account-limit.guard.ts` throws the same message-only `ForbiddenException` pattern — no `{error: 'account_limit_reached'}` shape.
- A repo-wide grep for `ai_limit_reached`, `account_limit_reached`, and `tier_required` (lowercase, as literally written in the agent file) returns **zero matches** in `apps/api` or `apps/mobile`.
- On mobile, every checked call site (`chatStore.sendMessage`, `app/story.tsx`) does a bare `status === 403` check and calls `useUpgradeStore.getState().show(message, 'pro')` with `'pro'` **hardcoded**, not read from any response field. `Paywall.tsx` gets `requiredTier` as a prop from the caller, never by parsing the API body.
- The only guard that DOES emit a structured body is `subscription-tier.guard.ts`, which throws `{ message, requiredTier, currentTier, code: 'TIER_REQUIRED' }` (matches CLAUDE.md) — but even this is inconsistently consumed on mobile (most call sites still hardcode `'pro'` instead of reading `requiredTier` from it).

## Proposed change

- In "AI usage recording", replace the claimed `403 { error: 'ai_limit_reached', limit, used }` shape with the real one: a bare `ForbiddenException` (message-only) thrown from `SubscriptionsService.trackAiUsage()`, not from the guard itself.
- In "Adding a new tier-gated capability" step 4, stop claiming `Paywall.tsx` parses `{ error, requiredTier, currentTier }` generically. State explicitly: (a) `SubscriptionTierGuard` is the only guard with a structured body (`code: 'TIER_REQUIRED'`), (b) `AiUsageGuard`/`AccountLimitGuard` denials are plain-message 403s, and (c) today's mobile convention for both is "catch any 403, show the paywall with a **hardcoded** tier string at the call site" — NOT response-body parsing (except the one-off import-bank `ImportRequestError` path, which this agent doesn't own).
- Add a one-line guard-rail: if a new feature genuinely needs the mobile paywall to show the *correct* required tier (e.g. a business-only gate), the call site must pass the real tier explicitly — do not assume `requiredTier` will be read from the response, since no current caller does that.
- Consider flagging this as a real product gap worth a ticket: business-only tier gates currently show a "Pro" paywall on the mobile side (hardcoded `'pro'` at every 403-catch site), which is likely wrong UX for business-tier-only features. Not this agent's job to fix silently, but worth surfacing.

## Rationale

Today, anyone using this agent to add a new AI-limit or account-limit gated feature would follow the "Mandatory patterns" section and either (a) try to read `err.limit`/`err.used`/`err.error` fields that are never sent, producing dead/broken error-handling code, or (b) assume the mobile paywall already reads `requiredTier` for these paths and skip passing it explicitly, silently reproducing the existing "always shows Pro" bug for a business-tier feature. Making the doc match the real three-shapes-not-one reality removes a guaranteed implementation bug and gives the agent (and any human reviewing its output) the correct mental model of how paywall triggering actually works in this codebase.
