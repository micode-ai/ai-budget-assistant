---
id: bot-categorize-command
title: 'A /categorize command for Telegram, WhatsApp and Slack bot users'
status: building
priority: P3
created_at: 2026-09-25
jira_ticket:
orchestration_run: 9833dd14-a9ca-4898-957a-b77011d2e39e
---

# A /categorize command for Telegram, WhatsApp and Slack bot users

## User story
As a user who logs most of my expenses through the Telegram, WhatsApp, or Slack bot and rarely opens the app, I want to ask the bot to clean up my uncategorized expenses, so that I don't have to switch to the mobile app just to run the categorize-uncategorized review.

## Value hypothesis
The categorize-uncategorized pass (ABA-589/590) meaningfully reduces the "pile of uncategorized expenses" problem, but it's a rich, multi-step review UI (a batched proposal, editable group targets, an Apply step) that today only exists in the mobile app and desktop web — a bot command is explicitly listed as out of scope for that feature. Bot-first users (the whole point of the Telegram/WhatsApp/Slack integrations, per `docs/wiki/slack-bot.md` and the bot i18n work) already do receipt scans, voice capture, and expense logging entirely without opening the app; they're the users most likely to accumulate uncategorized expenses from OCR/voice capture and least likely to ever see the in-app "Categorize" banner that nudges them to run the pass.

## Sketch
- A new bot command (`/categorize` on Telegram, a text command on WhatsApp/Slack, following the existing `CommandHandler` pattern) that calls the same `CategorizeSuggestionsService.suggest()` the app uses.
- Given the review UI's complexity (per-row target picking, new-category naming, collapsible groups) isn't realistic to rebuild in a chat interface, the bot version is necessarily a **simplified, lower-fidelity variant**: present each proposed group as a short list ("12 expenses look like Groceries — apply? Yes/No") using the existing button/list affordances (`sendButtons`/`sendList`) rather than the full review screen, and auto-apply on confirmation with no per-row edit.
- Reuses the same daily `AI_CATEGORIZE_MAX_PER_DAY` counter and the same validated-plan cache — a bot-triggered pass should count against (and benefit from) the same per-account budget the app uses, not a separate one.
- "Couldn't determine" and multi-way-ambiguous groups are simply left uncategorized with a note to review them in the app, rather than trying to build category-creation UX in chat.

## Open questions
- Is a simplified group-by-group Yes/No flow in chat actually usable, or does it need to collapse further (e.g. one combined summary message with an inline "Open in app to review" link, and the bot's only job is the nudge)?
- Should this be proactive (the bot occasionally mentions "you have N uncategorized expenses, want me to sort them?") or purely reactive to a typed command — a proactive nudge risks being the kind of unsolicited push this codebase has been careful about elsewhere (see the deliberate placement rules for the invite nudge and store-rating prompt).
- New-category creation from chat has no natural UI — does v1 simply skip proposals that would need a new category and only offer assignments to existing ones?

## Cost estimate
3–4 days per bot (so ~1.5–2 weeks for all three) given the UI has to be rebuilt for each platform's interactive-message primitives; could ship Telegram first and treat WhatsApp/Slack as follow-ups.
