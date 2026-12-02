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

## Key concepts

**A weight is a family, not a `fontWeight`.** Each Montserrat weight is registered as its own family
(`Montserrat_600SemiBold` …). A style picks the weight through `fontFamily`, and sets no `fontWeight`:
on web a `fontWeight` on top of a single-weight face is synthesized into a faux bold, and on Android it
can make the platform fall back to the system face. The codemod maps 100–400/normal to regular, 500 to
medium, 600 to semiBold, 700–900/bold to bold, and removes the weight.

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
- Off-scale literal sizes are still in use; snapping them to `fontSizes` changes layout and is its own
  task.
- A style that spreads `textStyles` and also sets `fontWeight` still gets a synthesized weight on web;
  the guard does not look at it.

## History

[ABA-894](https://github.com/micode-ai/ai-budget-assistant/issues/934) — the codemod and the guard,
after the ABA-893 design review found the mixed fonts.
