# Typography — one font family everywhere

*Hub: [mobile-app](../mobile-app.md)*

## What this is

The app is set in Montserrat. A React Native `Text` with no `fontFamily` does not inherit it: Android
draws it in Roboto and the web build in the operating system's font. This page is the rule that keeps
every text style on Montserrat, and the guard that enforces it.

## Entry points

- `apps/mobile/src/theme/typography.ts` — `fontFamilies` (one family per weight), `fontSizes`,
  `textStyles`; exposed on the theme as `theme.fonts` and `theme.textStyles`
- `apps/mobile/src/hooks/useAppBootstrap.ts` — loads the four Montserrat weights with expo-font
- `apps/mobile/scripts/font-family-codemod.js` — the rule, as a TypeScript-AST pass (`--write` fixes)
- `apps/mobile/src/__tests__/fontFamilyGuard.test.ts` — runs the same pass and fails on a violation
- `apps/mobile/src/__tests__/fontSizeScaleGuard.test.ts` — literal sizes must be in `FONT_SIZE_STEPS`

## Key concepts

**A weight is a family, not a `fontWeight`.** Each Montserrat weight is registered as its own family
(`Montserrat_600SemiBold` …). A style picks the weight through `fontFamily`, and sets no `fontWeight`:
on web a `fontWeight` on top of a single-weight face is synthesized into a faux bold, and on Android it
can make the platform fall back to the system face. The codemod maps 100–400/normal to regular, 500 to
medium, 600 to semiBold, 700–900/bold to bold, and removes the weight.

**A `fontWeight` after a `textStyles` spread is a family too** (codemod rule 2, ABA-895): the spread
brings one weight's face and the extra weight was synthesized on top, so it is swapped for the matching
family. It must come after the spread, or the spread's family would win.

**Web: `<body>` carries Montserrat.** React Native's `<Text>` sets its own family, but raw DOM text does
not — above all the SVG `<text>` chart libraries draw, which inherited the browser's default serif.
`ThemeContext` sets the body font once on web; SVG text inherits it through CSS.

**Sizes come from `FONT_SIZE_STEPS` (ABA-897).** The named `fontSizes` scale plus the in-between steps
the app uses at volume (9, 10, 12, 14, 22). A literal `fontSize` outside the set fails
`fontSizeScaleGuard.test.ts`; one-off sizes were snapped rather than added. Add a step only when a size is
genuinely needed in many places, never for one screen.

**Prefer `textStyles`.** A new style spreads a `theme.textStyles.*` entry (family and size from the
scale) and overrides only what differs. A literal `fontSize` is allowed, but then a family must sit
beside it.

## Invariants

**Every object literal that sets `fontSize` also sets `fontFamily`, or spreads `textStyles`.** The
guard test fails otherwise. Before ABA-894, 642 styles set a size alone, so screens mixed Montserrat
with Roboto in the same card.

**Exceptions the guard allows, and why:**
- a size-only style used as an override after another style (`[styles.title, compact &&
  styles.titleSmall]`) inherits the base's family — giving it Regular would thin a bold base;
- string sizes (`'14px'`) are DOM styles, not React Native ones;
- `src/widgets/` — Android home-screen widgets render through `react-native-android-widget`, which
  resolves a family from native assets only, and Montserrat is loaded by expo-font, not bundled there.

The override test is a text heuristic (how `styles.<key>` is used in the same file). A style chosen
by a ternary (`value ? styles.a : styles.b`) reads as an override to it; give such a style a family by
hand.

## Known gaps

- Montserrat is wider than Roboto. The switch kept every size, but long labels in fixed-width
  controls (German, Polish) may now wrap or truncate; no visual pass has been made yet.
- `InteractiveLineChart` draws its native point labels itself (ABA-898) — any OTHER gifted-charts
  chart that turns on `dataPointText` will render it in Roboto on Android. Draw the label inside
  `customDataPoint` the same way; do not use `dataPointLabelComponent`, whose y formula ignores
  `overflowTop` and the negative-region step. The native labels have not yet been seen on a device.

## History

[ABA-897](https://github.com/micode-ai/ai-budget-assistant/issues/937) — the size steps and their guard.
[ABA-898](https://github.com/micode-ai/ai-budget-assistant/issues/938) — native line-chart labels as themed Text.
[ABA-895](https://github.com/micode-ai/ai-budget-assistant/issues/935) — weight after a spread, and the
web body font for chart labels, both found on the live build.
[ABA-894](https://github.com/micode-ai/ai-budget-assistant/issues/934) — the codemod and the guard,
after the ABA-893 design review found the mixed fonts.
