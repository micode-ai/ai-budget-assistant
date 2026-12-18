# Contract: Haptic feedback

**`stores/hapticsStore.ts`** — `useHapticsStore()` → `{ enabled, setEnabled }`, MMKV key `hapticsEnabled`, default `true`, never sent to the API.

**`utils/haptics.ts`** — `haptics.success()` / `warning()` / `selection()`: fire-and-forget, never throw, no-op on web and when `enabled` is false. `snapshotOverBudget()` → ids of budgets at ≥100% (call before a save); `hapticsAfterSave(before)` → `warning` if a budget newly crossed 100%, else `success`.

**Call sites** — expense create (`hapticsAfterSave`), income create (`success`), expense delete (`warning`), tab press (`selection`).

**UI** — `AppearanceSettings` Switch + hint (native only).

**Invariants** — `expo-haptics` is imported only by `utils/haptics.ts`; callers never import it; a bulk path (import, sync) must not call the wrapper per row; every new locale gets `settings.hapticFeedback` and `settings.hapticFeedbackHint`.
