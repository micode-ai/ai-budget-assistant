---
id: root-layout-route-registry-boilerplate
title: 'app/_layout.tsx regrew to 1,201 lines, mostly hand-written Stack.Screen entries'
status: closed
priority: P3
module: 'apps/mobile'
created_at: 2026-12-24
orchestration_run: ebfae4d2-0750-4601-b127-9b7a3b52bdd7
---

# app/_layout.tsx regrew to 1,201 lines, mostly hand-written Stack.Screen entries

## What's wrong
`apps/mobile/app/_layout.tsx` was closed as a god file at 981 lines (`root-layout-god-file.md`). The side effects have since moved to hooks, but the file is now 1,201 lines: `RootNavigator` declares about 140 `<Stack.Screen>` elements one by one, most repeating `headerShown: true` and a translated `title`, some with `presentation: 'modal'` or `headerShown: settingsHeaderShown(...)`.

## Why it matters
It is the most frequently changed source file (34 commits in three months), because every new screen edits it. A screen that is not registered gets no header, which has been a recurring mistake. A list in JSX cannot be checked against the files under `app/`.

## Proposed fix
- Move the route options into a data table (for example `src/navigation/routes.ts`: name, title key, modal, shell-hosted settings flag).
- Render `<Stack.Screen>` from the table, keeping the few special cases (`headerRight`) as explicit entries.
- Add a jest test that walks `app/` and fails when a route file has no entry (or is not on an explicit no-header list).

## Files involved
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/src/navigation/`

## Resolution
ABA-1026 (run ebfae4d2). Screen options live in `apps/mobile/src/navigation/routes.ts`, `_layout.tsx` is about 160 lines, and `navigation/__tests__/routes.test.ts` checks the table against `app/`. The missing header on `wallet/[id]` was fixed on the way.
