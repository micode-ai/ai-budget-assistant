# Privacy mode

One tap on the home-header eye (phone) or the top-bar eye (desktop web) masks every amount drawn through the shared `formatCurrency` as `••••`. Module contracts are kept in the (gitignored) local `docs/contracts/`.

## Invariants
- The mask lives only in `packages/shared-utils/src/formatting/amount-mask.ts`; never add a per-screen ternary (Wrapped's local `hideAmounts` is the old pattern, pending migration).
- Exports and share images must use `withAmountsRevealed`, or they ship `••••`.
- Amounts format at render time, so a flip must remount what is on screen. The repaint is **per tab**: each `(tabs)` route wraps its view in `PrivacyBoundary` (`key = masked ? 'masked' : 'revealed'`). Pushed screens are created after the flip and read the current mask. (This page once said "remounts the root `<Stack>` via `epoch`"; no such code exists.)
- Both toggles call the one `usePrivacyStore.toggle`; never a second writer.

## Desktop web toggle (ABA-862)
- `WebTopBar` has a 34px eye / eye-off pill between the alerts bell and the settings gear, same icons and `privacy.hide` / `privacy.show` labels as the phone. Masked state is a stronger white wash (0.34) plus a 1px `textInverse` ring, so it reads on light and dark accents; it carries `aria-pressed`, a `title` tooltip and is focusable like its neighbours.
- Shortcut: `h` (registered by `WebTopBar` through `useDesktopShortcut`, description `shortcuts.togglePrivacy`, so it appears in the `?` cheat sheet while the bar is mounted, i.e. on every authenticated desktop screen). The combo normalizer lower-cases `event.key` and ignores Shift, so `Shift+H` and `h` are the same combo. Editable targets block it; no `Esc`.
- The bar sits outside the tab content, so a flip does not remount it (the alerts panel and its state survive).
- Pure view/combo logic: `src/features/privacy/privacyToggle.ts`, tested in `__tests__/privacyToggle.test.ts`. `WebShell.tsx` is untouched (native no-op).

## Not done yet
Security setting for `startMasked`, hold-to-reveal, audit of non-shared formatting (`toFixed`, chart tooltips, widget data). A screen already open outside the four tabs (a settings pane) does not repaint on a flip until re-entered.

## History
- [ABA-847](https://github.com/micode-ai/ai-budget-assistant/issues/885) — first cut: shared-formatter mask and phone toggle.
- ABA-862 — desktop top-bar toggle and `h` shortcut.
