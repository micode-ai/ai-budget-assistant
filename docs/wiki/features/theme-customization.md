# Theme customization — mode and accent colour

*Hub: [mobile-app](../mobile-app.md)*

## What this is

Light and dark stay the built-in bases; on top, the user picks an **accent colour** that recolours
only the brand tokens. Both choices are stored per user on the server, so they follow the user
across devices.

## Entry points

- Schema: `User.themeMode` (`light` / `dark` / `system`, default `system`), `User.accentColor`
  (`#RRGGBB` or null = the brand orange `#E37F2B`, painted deepened in light mode — see
  *Contrast*); validated in `PATCH /users/me`, returned by `getProfile`
  and every auth response
- `apps/mobile/src/theme/ThemeContext.tsx` — resolves mode and accent, merges derived colours
- `apps/mobile/src/theme/deriveAccent.ts` — one accent → the brand tokens
- `apps/mobile/src/theme/presetAccents.ts`, `src/theme/colors.ts` (`onSemantic`)
- `apps/mobile/src/theme/__tests__/contrast.test.ts` — the WCAG AA floor for every text-carrying
  token pair, default theme and every preset, both modes
- `apps/mobile/src/stores/themeStore.ts` — MMKV mirror, `seedLegacyThemeFromLocal`
- `apps/mobile/src/utils/theme.ts` — `applyThemePatch`
- UI: `src/components/settings/appearance/AppearanceSettings.tsx` (behind the thin
  `app/settings/appearance.tsx` route), `src/components/ColorPicker.tsx`

## Key concepts

**Writes mirror the currency pattern**: `setMode` / `setAccent` write MMKV, then `applyThemePatch`
updates `authStore` optimistically and persists with a fire-and-forget `api.updateProfile`
(`console.warn` on failure). `setCustomAccent` — the last custom colour — is MMKV-only.

**Derived tokens.** `deriveAccentColors` maps the accent to `primary`, `primaryDark`,
`primaryLight`, `secondary`, `accent`, `textLink`, `tabBarActive`, `messageBubbleUser`, plus the
on-accent foregrounds `textInverse` and `messageBubbleUserText`. `primaryDark` darkens in light mode
and lightens in dark. Navigation themes inherit the accent for free.

**Contrast (ABA-893).** The accent is not painted as picked. `accentFill(accent, isDark)` returns the
fill and its ink so the pair passes WCAG AA (4.5:1): in light mode it deepens the fill (same hue, up
to 18 lightness points) to keep white ink, and past that keeps the bright fill with dark ink; in dark
mode it always uses dark ink, lightening a mid-tone fill until it passes. Moving the fill, not only
the ink, is forced by the palette: most presets are mid-tones where neither white nor dark ink
reaches 4.5:1 as picked (blue `#3B82F6`: 3.68 / 4.58). `textLink` and `tabBarActive` are separately
pushed to 4.5:1 against the hardest ground of each theme (`surfaceSecondary` light,
`surfaceElevated` dark) by `ensureContrast`. `readableOn` returns whichever ink has the higher
contrast; it used to switch at luminance 0.4, while the real crossover is ~0.2. The colour picker
previews `accentFill`'s pair, not the raw pick.

The default theme follows the same rule by hand in `colors.ts`: light `primary` is `#A8550F` (white
on it 5.29:1), while dark keeps `#E37F2B` with dark `textInverse`, because a dark-theme primary must
also read as text on `#1A1A1A` and no orange carries both white ink and that. Light semantic colours
(`success #2E7D32`, `danger #C62828`, `warning #B45309`, `info #0E7490`) and `textTertiary #656C7A`
were darkened the same way: they double as text.

**The colour picker is in-house** — hue slider, saturation/lightness square via `PanResponder`, hex
input, live preview — with no native dependency beyond `expo-linear-gradient`. Accent is a personal
preference, so it is not `canEdit`-gated.

## Invariants

**Precedence differs between mode and accent, on purpose.**
`mode = user?.themeMode ?? localMode ?? 'system'` — falls through to the local mirror so a choice
made before the feature existed survives the upgrade.
`accent = user ? (user.accentColor ?? null) : (localAccent ?? null)` — when signed in, the server is
the **only** source; falling through to local would undo an explicit reset to default.

**`textInverse` means two things, and only one follows the accent.** It is the foreground on
`primary` surfaces (accent-derived) and was also the foreground on fixed `success`/`danger` buttons,
which must not follow the accent. Those buttons use `onSemantic`: white in the light theme, dark ink in
the dark theme (ABA-896), where the semantic colours stay bright to read as text on the dark surfaces and
white on them is only 2.0–2.8:1.

**Seed a pre-feature local mode to the server once** (`seedLegacyThemeFromLocal`, flag
`themeSeededV1`, from `useAuthenticatedBootstrap`). Biometric login overwrites `user.themeMode` from
`getProfile`, so without the seed an old local choice would be reset to `system`.

**Every token pair that carries text stays at or above 4.5:1** — `contrast.test.ts` fails otherwise,
for the default theme and every preset in both modes. Before ABA-893 the most common pairs measured
2.0–2.9:1 (white on the orange, `textTertiary`, amounts in `success`/`danger`). Change a colour in
`colors.ts` or the derivation and let the test say whether it still passes; never relax the floor.

**Never hardcode white ink (ABA-895).** On `primary` the ink is `textInverse` (dark in the dark theme),
on fixed semantic fills `onSemantic`, on a user-chosen colour `readableOn(color)`; translucent ink on
`primary` is `textInverse` plus a hex alpha suffix. `hardcodedWhiteTextGuard.test.ts` keeps a per-file
allowlist of the grounds that are genuinely unthemed (Wrapped story cards, receipt photo overlay, bot
brand buttons) and fails on any new white literal, including one inside an expression
(`color={on ? '#FFFFFF' : x}`) — the live build had dozens of them stay white next to
dark-ink neighbours after ABA-893.

No semantic colour on a `primary` fill either: the wallet total card once painted a negative balance
red on the orange (~1.1:1). On a `primary` card the ink is `textInverse`; a sign or an icon carries the
meaning that colour cannot.

**Quick-action icons default to `theme.colors.primary`** — the orange baked into their inlined SVG
is a placeholder replaced at render time.

## Known gaps

- Dark `textInverse` is dark ink. It is defined as the on-`primary` foreground, but any of its uses
  that sits on another dark ground would now be dark-on-dark (light custom accents already did
  this before ABA-893). A visual pass in dark mode is still due.
- Code that paints `primary` (not `textLink`) as text can fall below 4.5:1 on a bright custom accent
  that kept dark ink.
- 668 style blocks still set a literal `fontSize` with no `fontFamily`, so the system font shows
  beside Montserrat — the next design task, done in batches.

## History

ABA-372. [ABA-893](https://github.com/micode-ai/ai-budget-assistant/issues/933) — WCAG AA contrast
for the default tokens and every accent, chosen from a Fable design review and a Claude Design canvas
("variant A": deepen the fill, keep white text, in light mode).
[ABA-895](https://github.com/micode-ai/ai-budget-assistant/issues/935) — hardcoded white ink replaced and
guarded.
[ABA-896](https://github.com/micode-ai/ai-budget-assistant/issues/936) — dark ink on semantic fills in the dark theme.
