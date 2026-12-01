---
id: voice-digest-mobile-settings-ui
title: 'In-app settings screen for the weekly voice digest, instead of bot commands only'
status: dropped
priority: P2
created_at: 2026-09-28
jira_ticket:
---

# In-app settings screen for the weekly voice digest, instead of bot commands only

## User story
As a user who wants a weekly voice-note summary of my account, I want to turn it on, pick a day/hour, and choose which linked bot receives it from inside the app's Settings, so that I don't have to already know (or go find) the `/digest on|off|now` bot command syntax just to use a feature the app itself offers.

## Value hypothesis
The voice digest (ABA-610) is fully built end-to-end — facts assembly, narration, TTS, delivery across Telegram/WhatsApp/Slack, opt-in gating, timezone-aware scheduling — but it is opt-in only and today the *only* ways to turn it on are a bot's own `/digest on` command or calling `PATCH /users/me/voice-digest` directly. A user who hasn't linked a bot, or has linked one but never read its command list, will never discover this feature exists. `app/settings/bots.tsx` already exists as the natural home (it's where bot linking already lives) but has no digest toggle or schedule picker — the wiki page for this feature calls this out explicitly as the one piece still missing before the feature is really finished. Surfacing it in Settings turns a bot-power-user feature into a mainstream one and is likely to materially increase opt-in, since right now discovery is close to zero.

## Sketch
- Add a "Weekly voice digest" section to `app/settings/bots.tsx`, visible once at least one bot is linked (Telegram/WhatsApp/Slack).
- Toggle (on/off) + a day-of-week picker + an hour picker (device timezone, matching how the API already interprets `User.timezone`), and a channel picker when more than one bot is linked.
- Wire straight to the existing `GET`/`PATCH /users/me/voice-digest` endpoints — no new API surface needed.
- A "Send a preview now" button calling the same throttled preview path the bot's `/digest now` already uses.
- Respect `whatsappAvailable: false` (WhatsApp digest is unavailable until the Meta template is approved) by disabling that channel option with an explanatory note, rather than letting the user pick it and silently get nothing.

## Open questions
- Should this live under `settings/bots.tsx` or get its own row in the main Settings list — bots.tsx is already about channel linking, so digest scheduling is somewhat adjacent, not central.
- Does turning the digest on from here need any onboarding copy explaining what it contains, or is a one-line description under the toggle enough?
- Should the schedule picker warn if the chosen day/hour falls within a few hours of a channel-unavailable window (e.g. WhatsApp's 24h customer-service window logic), or is that overengineering for v1?

## Cost estimate
3-4 days: one new settings section (toggle + two pickers + preview button), wired to existing endpoints, plus 9-locale i18n for the new copy. No backend or schema work.
