# Contract: Text size setting

**`theme/textScale.ts`** — `TextSizeLevel = 'default'|'large'|'xlarge'`, `TEXT_SIZE_MULTIPLIER` (1 / 1.15 / 1.3), `MAX_COMBINED_TEXT_SCALE = 1.4`, `maxOsFontScaleFor(level)`, `scaleTextStyle(style, level)` (scales `fontSize` and an explicit `lineHeight`; identity at `default`).

**`stores/textSizeStore.ts`** — `useTextSizeStore()` → `{ level, setLevel }`, persisted in MMKV key `textSize`, never sent to the API.

**`theme/installTextScale.ts`** — `installTextScale()` wraps `Text.render` once (called from `ThemeContext`); reads the level via the store hook so Text re-renders on change; on native sets `maxFontSizeMultiplier` unless the Text sets its own.

**UI** — `AppearanceSettings` "Text size" chips + preview row; hosted by both the phone screen and the desktop settings pane.

**Invariants** — the multiplier is applied only in the token layer (`textScale.ts`, `installTextScale.ts`; pinned by `textScale.test.ts`); OS scale × in-app multiplier ≤ 1.4; the setting is device-local; every new locale gets the 7 `settings.textSize*` keys.
