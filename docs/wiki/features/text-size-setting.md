# Text size setting

*Hub: [mobile-app](../mobile-app.md) · see also [typography](typography.md)*

## What this is

Settings → Appearance → Text size (Default / Large / Extra large) scales all text in the app on this device. Phone and desktop web share the one `AppearanceSettings` body.

## Entry points

- `apps/mobile/src/theme/textScale.ts` — levels, multipliers, cap, `scaleTextStyle`
- `apps/mobile/src/theme/installTextScale.ts` — wraps `Text.render`
- `apps/mobile/src/stores/textSizeStore.ts` — MMKV `textSize`
- `apps/mobile/src/components/settings/appearance/AppearanceSettings.tsx` — chips and preview
- `apps/mobile/src/theme/__tests__/textScale.test.ts`

## Invariants

- The multiplier is applied once, where `Text` renders — never per component or per style; `FONT_SIZE_STEPS` literals stay unscaled in source.
- OS font scale × in-app multiplier ≤ 1.4 (`maxFontSizeMultiplier = 1.4 / multiplier` on native); web has no OS scale.
- Device-local: not synced to the server profile.
- An explicit `lineHeight` scales with the size, or lines would overlap.

## Known gaps

- No layout sweep yet at 1.3×/1.4× (fixed-height rows, tab bar, sheets, desktop rail); the `Text.render` wrapper is unverified on a device.
- Chart labels using RN `Text` scale with everything else.
