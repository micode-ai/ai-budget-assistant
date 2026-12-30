# Shared UI primitives — Button, EmptyState, Skeleton

*Hub: [mobile-app](../mobile-app.md)*

## What this is

Three components every screen needs and used to rebuild locally: the action button, the "nothing here
yet" block and the loading placeholder. They render on phone and web alike and take all their colours
from the theme, so a contrast or brand change is made once.

## Entry points

- `apps/mobile/src/components/shared/Button.tsx` and its pure colour map `buttonColors.ts`
- `apps/mobile/src/components/shared/EmptyState.tsx`
- `apps/mobile/src/components/shared/Skeleton.tsx`
- `apps/mobile/src/components/shared/__tests__/buttonColors.test.ts`

## Key concepts

**Button.** Variants `primary` (accent fill, `textInverse` ink), `danger` (`danger` fill, `onSemantic`
ink), `secondary` (accent outline, `textLink` ink) and `ghost` (`textLink` ink only). Sizes `md` 48px,
`sm` 36px with a hitSlop to 44. `loading` swaps the label for a spinner and blocks presses; `disabled`
greys the fill rather than fading the whole button. `style` is for layout only (flex, margins).

**EmptyState.** Icon, title, optional body and at most one action — an empty state points at the single
next step. The component is layout only: the caller passes translated copy and its own card container.

**Skeleton.** A block shaped like the content it stands for, so the layout does not jump when data
arrives. It pulses gently and holds still when the OS asks for reduced motion.

## Invariants

**A button that shows only an icon has an `accessibilityLabel`** ([ABA-1111](https://github.com/micode-ai/ai-budget-assistant/issues/1154)): shared names are in the
`a11y` strings, plus `common.edit/delete/save/clear`. The main screens are covered, others are not yet.

**Every enabled Button variant passes WCAG AA** on its own fill (or on `surface`/`background` for the
unfilled ones), in both themes and for every preset accent. `buttonColors` is pure so the test can check
all combinations without rendering; a variant added there must keep that test green.

**No mass migration.** The app had 101 local button styles, 190 `empty*` styles and 212 bare spinners
when these landed. Adopt the primitives in new screens and in screens a task already touches; a sweep
across all of them would be a large unreviewed visual change.

**A neutral "Cancel" is not `ghost`.** `ghost` ink is the link colour; the dialogs' grey cancel buttons
stay as they are until a neutral variant is genuinely needed.

## Known gaps

- `Skeleton` has no consumer yet. First candidates: the desktop dashboard rail cards that spin while
  loading — the place where "never draw unloaded data as fact" applies most.
- Not seen on a device yet.

## History

[ABA-899](https://github.com/micode-ai/ai-budget-assistant/issues/939) — introduced from the ABA-893
design review and its Claude Design canvas; first adopted in three save buttons and the dashboard
wallet empty state.
