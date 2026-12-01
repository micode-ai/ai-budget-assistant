---
id: app-whats-new-spotlight
title: 'A "What''s new" spotlight so users actually discover the features already shipping under their feet'
status: building
priority: P2
created_at: 2026-08-28
jira_ticket:
orchestration_run: 80cb1ac0-c48b-4c16-ad3a-c673ccbe36a8
---

# A "What's new" spotlight so users actually discover the features already shipping under their feet

## User story
As a returning user who opens the app a few times a week, I want a small, occasional nudge telling me about a capability I didn't know existed (Inflation Shield, receipt price-check, the Financial Health score, Community Price Map), so that I actually benefit from the features I'm already paying for or that already run silently in the background.

## Value hypothesis
This project ships an unusually large number of genuinely useful, non-obvious features — Safe-to-Spend, Inflation Shield, Personal Inflation Index, receipt price-check, Financial Wrapped, Community Price Map, Fat Finder, the AI chat's growing list of function-calling tools — almost all of which surface only if a user happens to stumble into the right screen or reads the settings hub closely. Several of these already ship their own one-off discovery patches after the fact (a proactive push for Inflation Shield, a seasonal teaser idea already filed for Wrapped), which is a sign the underlying problem — "users don't know what this app can already do" — is recurring rather than isolated to one feature. A single, lightweight, reusable spotlight mechanism would let every future feature (and several already-shipped ones) get a one-time, dismissible, non-annoying introduction instead of the team hand-rolling a bespoke push or teaser widget for each one individually.

## Sketch
- A small `WhatsNewEntry` list (title, one-line pitch, optional deep-link route, target app-version-or-later) shipped as static, versioned app content — similar in spirit to the existing `UpdatePrompt` mechanism, but for feature discovery rather than forced updates.
- On cold start, if the user's last-seen entry id is older than the newest entry (persisted locally, MMKV, mirrors `skippedUpdateVersion`), show a single, low-friction bottom-sheet or banner — never a blocking modal — highlighting at most one new item, with a "Tell me more" deep-link and a "Got it" dismissal.
- Entries are entirely client-side/local content initially (no new backend endpoint needed) — just a maintained list bundled with each mobile release, reviewed every time a headline feature ships.
- Add a permanent "What's new" row in Settings (or the existing Help hub) so a curious user can browse the whole list on demand, not just wait for the one-time nudge.
- Deliberately not a marketing/growth mechanism — no images, no upsell copy — just a plain, factual "here's a thing this app can now do for you."

## Open questions
- Local static content list vs. a light server-driven endpoint (so an entry could be added without an app release)? Static is far cheaper to ship first; a server-driven version could follow if the local version proves useful.
- How is "new" defined for a long-time user upgrading multiple versions at once — show only the single most recent entry, or a short digest of everything missed?
- Should Pro-only features get a distinct visual treatment in the list, to avoid nudging free-tier users toward something gated (which the app already handles carefully elsewhere via `useUpgradeStore`)?

## Cost estimate
About 1 week for a first version: one static content list, a persisted "last seen" flag, one dismissible bottom-sheet component, one Settings/Help entry point, i18n across 9 locales for the UI chrome (entry copy itself can start English-only and expand).
