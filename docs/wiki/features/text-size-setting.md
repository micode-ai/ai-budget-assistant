# Text size setting

*Hub: [mobile-app](../mobile-app.md) · see also [typography](typography.md)*

## What this is

Settings → Appearance → Text size (Default / Large / Extra large) scales all text in the app on this device. Phone and desktop web share the one `AppearanceSettings` body.

## Entry points

- `apps/mobile/src/theme/textScale.ts` — levels, multipliers, cap, `scaleTextStyle`
- `apps/mobile/src/theme/installTextScale.ts` — web: wraps `Text.render`; native: replaces the `Text` export of `react-native`
- `apps/mobile/src/stores/textSizeStore.ts` — MMKV `textSize`
- `apps/mobile/src/components/settings/appearance/AppearanceSettings.tsx` — chips and preview
- `apps/mobile/src/theme/__tests__/textScale.test.ts`

## Invariants

- **`Text` has no `render` on native** (a plain function since React Native 0.80; still `forwardRef` in react-native-web). Until
  ABA-1097 the wrapper silently did nothing on phones. `installTextScale.test.tsx` renders a real `Text`, so an upgrade that
  breaks the hook fails a test.
- A `Text` with `allowFontScaling={false}` is not scaled: that is how icon glyphs keep their size.
- An OS scale above 1.4 is kept, never reduced by the setting.
- The multiplier is applied once, where `Text` renders — never per component or per style; `FONT_SIZE_STEPS` literals stay unscaled in source.
- OS font scale × in-app multiplier ≤ 1.4 (`maxFontSizeMultiplier = 1.4 / multiplier` on native); web has no OS scale.
- Device-local: not synced to the server profile.
- An explicit `lineHeight` scales with the size, or lines would overlap.

## Known gaps

- No layout sweep yet at 1.3×/1.4× (fixed-height rows, tab bar, sheets, desktop rail).
- `TextInput` and `Animated.Text` are not scaled, nor is a `Text` with no `fontSize` of its own.
- Chart labels using RN `Text` scale with everything else.
