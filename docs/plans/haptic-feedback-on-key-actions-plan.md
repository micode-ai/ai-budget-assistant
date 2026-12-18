# Plan: haptic feedback on key actions (id haptic-feedback-on-key-actions)

Decisions (no live user): own in-app toggle, default ON, device-local (MMKV); native only (hidden on web). Open questions (cheap-Android harshness, following the OS setting) left for follow-up — `expo-haptics` already respects the OS-level setting on iOS.

- [x] `stores/hapticsStore.ts` — `{ enabled, setEnabled }`, MMKV `hapticsEnabled`
- [x] `utils/haptics.ts` — `haptics.success/warning/selection`, `snapshotOverBudget`, `hapticsAfterSave`
- [x] Tab layout uses the wrapper instead of a direct `Haptics` import
- [x] Expense save: success, or warning if the save pushed a budget past 100%
- [x] Income save: success; expense delete: warning
- [x] Settings → Appearance "Haptic feedback" switch + hint, 11 locales
- [x] Unit test `utils/__tests__/haptics.test.ts`
- [ ] Follow-up: goal contribution success, category-pick/swipe `selection`
