---
id: ai-chat-app-help-answers
title: 'Ask the chat how the app works: answers grounded in the help center'
status: building
priority: P2
created_at: 2026-11-24
jira_ticket:
orchestration_run: 843600b2-0993-43aa-abd9-c247489a9e09
---

# Ask the chat how the app works: answers grounded in the help center

## User story
As a user stuck on a feature ("how do I split a receipt?", "where do I change my currency?"), I want to ask the assistant in plain words and get an answer with a link to the right screen, so that I do not have to browse the help center.

## Value hypothesis
The chat answers from the user's financial data only and knows nothing about the app itself (a documented gap in the AI wiki page). Users already type "how do I..." into it. Correct answers reduce support load and make less-used features, such as Inflation Shield or receipt splitting, discoverable.

## Sketch
- New read tool `search_help` returning the best-matching sections from `user_docs/<lang>/` (already 11 locales, already generated for the in-app help).
- Retrieval by keyword or embedding match over the generated help content; no new data store.
- The reply cites the section and offers an in-app deep link to the help screen.
- The tool never touches account data, so it is also safe for encrypted tiers and viewers.

## Open questions
- Bundle the help text into the API image, or fetch it from the generated site?
- Does one extra tool call raise cost enough to matter on the free tier?
- How are answers kept honest when the docs lag behind the code?

## Cost estimate
About 1 week: help index build step, one tool, prompt rule, tests in a few languages.
