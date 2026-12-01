---
id: widget-drag-reorder
title: 'Home screen widget drag-to-reorder'
status: building
priority: P2
created_at: 2026-05-31
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/189
orchestration_run: 6b85a1dc-c460-421c-80f3-95361a2da5fb
---

# Home screen widget drag-to-reorder

## User story
As a user who has customized my home screen widgets, I want to drag them into my preferred order, so that the most important information is always at the top without having to scroll.

## Value hypothesis
Currently widgets are toggle on/off via Settings → Widgets, but the display order is hard-coded in `WIDGET_KEYS` in `widgetVisibilityStore.ts`. Power users who enable many widgets have no way to prioritize what appears first — a user who cares about goals more than gamification is forced to scroll past it. Drag-to-reorder is a standard mobile UX pattern that immediately makes the home screen feel personalized and reduces friction.

## Sketch
- Long-press any widget on the home screen activates reorder mode (drag handles appear, slight scale animation).
- User drags a widget up/down; other widgets shift out of the way.
- On release, new order is saved to MMKV (`widget-order` key) alongside the existing visibility state.
- `widgetVisibilityStore` exposes a `reorder(from, to)` action and an `orderedWidgets` derived list.
- Settings → Widgets screen mirrors the reorder (shows widgets in current order with the same drag UI).
- Uses `react-native-reanimated` + `react-native-gesture-handler` (already in the Expo SDK, no new dependency).

## Open questions
- Should reorder mode be triggered by long-press on the widget itself, or via an "Edit" button in the header?
- Do we need a "Reset to default order" button in Settings → Widgets?
- How does this interact with widgets that are toggled off — should invisible widgets appear grayed-out in the order list, or only show visible ones?

## Cost estimate
Roughly 3–5 days: reorder store logic (0.5d), home screen drag UI (2d), Settings → Widgets mirror (1d), testing edge cases (0.5–1d).
