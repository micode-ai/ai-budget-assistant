# Shared UI primitives — Button, IconButton, EmptyState, Skeleton

*Hub: [mobile-app](../mobile-app.md)*

## What this is

Four components every screen needs and used to rebuild locally: the action button, the icon-only
button, the "nothing here yet" block and the loading placeholder. They render on phone and web alike and take all their colours
from the theme, so a contrast or brand change is made once.

## Entry points

- `apps/mobile/src/components/shared/Button.tsx` and its pure colour map `buttonColors.ts`
- `apps/mobile/src/components/shared/IconButton.tsx` and its size rule `iconButtonSize.ts`
- `apps/mobile/src/components/shared/EmptyState.tsx`
- `apps/mobile/src/components/shared/Skeleton.tsx`
- `apps/mobile/src/components/shared/LoadGate.tsx`
- `apps/mobile/src/components/shared/__tests__/buttonColors.test.ts`
- `apps/mobile/eslint/raw-controls.js`, `raw-controls-baseline.json` — the lint rule and the files older
  than it

## Key concepts

**Button.** Variants `primary` (accent fill, `textInverse` ink), `danger` (`danger` fill, `onSemantic`
ink), `secondary` (accent outline, `textLink` ink) and `ghost` (`textLink` ink only). Sizes `md` 48px,
`sm` 36px with a hitSlop to 44. `loading` swaps the label for a spinner and blocks presses; `disabled`
greys the fill rather than fading the whole button. `style` is for layout only (flex, margins).

**IconButton.** An icon in an optional circle. `accessibilityLabel` is a required prop; on web it is the
tooltip too. The visible circle is 36px by default, the box that takes the touch is 48px. `edge` pulls
the first or last button of a row so the circle, not the invisible box, lines up with the margin.

**EmptyState.** Icon, title, optional body and at most one action — an empty state points at the single
next step. The component is layout only: the caller passes translated copy and its own card container.

**Skeleton.** A block shaped like the content it stands for, so the layout does not jump when data
arrives. It pulses gently and holds still when the OS asks for reduced motion.

**LoadGate.** Stands in for a list or figures that are not known yet: skeleton rows, or "couldn't load" with a
retry. When to show it: [web-data-loading](web-data-loading.md).

## Invariants

**A button that shows only an icon has an `accessibilityLabel`** ([ABA-1111](https://github.com/micode-ai/ai-budget-assistant/issues/1154)): shared names are in the
`a11y` strings, plus `common.edit/delete/save/clear`. The main screens are covered, others are not yet.

**Every enabled Button variant passes WCAG AA** on its own fill (or on `surface`/`background` for the
unfilled ones), in both themes and for every preset accent. `buttonColors` is pure so the test can check
all combinations without rendering; a variant added there must keep that test green.

**The 48px of an `IconButton` is a real box, not a `hitSlop`** ([ABA-1128](https://github.com/micode-ai/ai-budget-assistant/issues/1171)): a `hitSlop` is cut off by the
parent's bounds on Android and does nothing on web. A row that adopts it takes the extra height out of
its own margins.

**A header button takes its colour from `headerRight({ tintColor })`.** The header is the accent colour on
a phone and light on desktop; the goals and debts screens overrode it by hand and had white icons on a
white bar on phones.

**New code does not import `TouchableOpacity`, `TouchableHighlight`, `Button` or `ActivityIndicator` from
`react-native`** — ESLint stops it, in CI too. `Pressable` is for rows, cards and chips. The baseline lists
the older files and only shrinks: `rawControlsBaseline.test.ts` fails when an entry is no longer needed,
so cleaning a file means deleting its line. The rule uses `no-restricted-syntax` selectors because ESLint 8
`no-restricted-imports` keeps one entry per module.

**No mass migration.** The app had 101 local button styles, 190 `empty*` styles and 212 bare spinners
when these landed. Adopt the primitives in new screens and in screens a task already touches; a sweep
across all of them would be a large unreviewed visual change.

**A neutral "Cancel" is not `ghost`.** `ghost` ink is the link colour; the dialogs' grey cancel buttons
stay as they are until a neutral variant is genuinely needed.

## Known gaps

- Not seen on a device yet.
- The green save button of the income form is still local: `Button` has no success variant.

## History

[ABA-899](https://github.com/micode-ai/ai-budget-assistant/issues/939) — introduced from the ABA-893
design review and its Claude Design canvas; first adopted in three save buttons and the dashboard
wallet empty state. ABA-1128 — `IconButton`, the lint rule and the [screen captures](screen-captures.md).
