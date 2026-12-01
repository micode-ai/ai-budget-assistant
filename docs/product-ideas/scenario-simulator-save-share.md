---
id: scenario-simulator-save-share
title: 'Save and share scenario simulator projections'
status: shipped
priority: P3
created_at: 2026-05-21
jira_ticket:
orchestration_run: 43d86e78-5e54-4dfb-8c93-9ac17dd731d3
---

# Save and share scenario simulator projections

## User story
As a user who built a meaningful "what if I cut dining by 30%" scenario, I want to save it and come back to it later — or share a screenshot of the projection — so my financial planning persists beyond closing the screen.

## Value hypothesis
The scenario simulator (`apps/mobile/app/scenario-simulator.tsx`) is a pure ephemeral component: all slider positions reset on unmount. There is no persistence layer — not SQLite, not the API. Users who craft a useful projection lose it the moment they navigate away. Saving scenarios would convert a one-off toy into a living planning tool that users return to, increasing retention and demonstrating app depth.

## Sketch
- Add a "Save scenario" button that writes the current slider state (expenseAdj, incomeAdj, extraIncomes, horizon) to AsyncStorage or the user's account via a new lightweight API endpoint (`POST /scenarios`, `GET /scenarios`).
- On the scenarios list screen (or a bottom sheet), users see saved scenarios with a name and creation date; tap to restore all sliders.
- Add a "Share" button that renders the projection chart and summary card as an image via `react-native-view-shot` and triggers the native share sheet — no server upload needed.
- Limit saved scenarios to 5 on the free tier, unlimited on Pro (mirrors the existing subscription tier pattern).

## Open questions
- Is a full API endpoint worth it, or is AsyncStorage per-device sufficient for v1?
- Should shared images include the user's currency / account name, or be anonymised?
- How should scenarios degrade when the underlying expense data changes significantly (categories renamed/deleted)?

## Cost estimate
2–3 days: AsyncStorage persistence + named save/load UI + share-as-image integration.
