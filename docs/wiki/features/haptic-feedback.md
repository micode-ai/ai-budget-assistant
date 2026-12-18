# Haptic feedback

*Hub: [mobile-app](../mobile-app.md) · see also [text-size-setting](text-size-setting.md)*

## What this is

A light tap when an expense or income saves, a warning tap when a save pushes a budget past 100% or an expense is deleted, and a selection tick on tab press. Settings → Appearance → Haptic feedback turns it off (default on, native only).

## Entry points

- `apps/mobile/src/utils/haptics.ts` — the wrapper, `snapshotOverBudget`, `hapticsAfterSave`
- `apps/mobile/src/stores/hapticsStore.ts` — MMKV `hapticsEnabled`
- Call sites: `ExpenseCreateForm.tsx`, `IncomeCreateForm.tsx`, `app/expense/[id].tsx`, `app/(tabs)/_layout.tsx`
- `apps/mobile/src/utils/__tests__/haptics.test.ts`; contract `docs/contracts/haptic-feedback.md`

## Invariants

- `expo-haptics` is imported only by `utils/haptics.ts`, so the toggle applies everywhere.
- Calls are fire-and-forget and never throw; web is a no-op and the switch is hidden there.
- Device-local setting, not synced.
- Never call the wrapper per row in a bulk path (import, sync).
- The over-budget snapshot is taken BEFORE the write and compared after, so an already-exceeded budget gives plain success.

## Known gaps

- Goal contribution, category pick and swipe actions have no haptic yet.
- Not verified on a device; harshness on cheap Android and following the OS touch-feedback setting are open.

## History

- ABA-984 — introduced.
