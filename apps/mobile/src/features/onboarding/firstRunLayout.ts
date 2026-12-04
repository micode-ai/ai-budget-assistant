/**
 * How the first-run entry cards lay out at a given content width.
 *
 * Pure, so the thresholds are testable without a renderer — the same reason
 * `resolveWebFirstRun`, `resolveFirstWeekCard` and `webFirstRunView` are pure.
 * Nothing in this repo renders a component in CI, so an off-by-one here would
 * otherwise be invisible until someone resized a browser.
 */

/**
 * At or above this measured content width the three secondary entry cards sit
 * in ONE row, and the first-week checklist is laid out as a horizontal band.
 *
 * Both read the same number on purpose: they are stacked full-width siblings,
 * so the width that stops three cards fitting side by side is the same width
 * that stops three checklist steps fitting side by side — and the band holds
 * three steps per row (`CHECKLIST_BAND_CELL_BASIS`).
 */
export const FIRST_RUN_ROW_THREE_UP_WIDTH = 900;

/** Below this the three cards go one per row. */
export const FIRST_RUN_ROW_STACK_WIDTH = 620;

export type EntryRowRegime = 'three' | 'twoPlusOne' | 'stacked';

/**
 * `width` is measured with `onLayout` on the row itself — never
 * `useContentWidth()`, which reports the (capped) window. The first-run
 * composition spans the content area left of the sidebar, so the window is
 * always the wrong number by at least `SIDEBAR_WIDTH` plus padding.
 *
 * `null` means "not measured yet" and resolves to `'three'`: that is the
 * regime at every width from 1200 up, which is what this state is designed
 * around, so defaulting to it means no reflow flash on the common case. The
 * narrower bands get one frame of three-up before `onLayout` reports, which
 * cannot clip anything — the row wraps.
 */
export function resolveEntryRowRegime(width: number | null): EntryRowRegime {
  if (width === null) return 'three';
  if (width >= FIRST_RUN_ROW_THREE_UP_WIDTH) return 'three';
  if (width >= FIRST_RUN_ROW_STACK_WIDTH) return 'twoPlusOne';
  return 'stacked';
}

/**
 * `flexBasis` for one card in a wrapping row, paired with `flexGrow: 1`.
 *
 * Percentages rather than arithmetic against the gap: three 30% bases fit one
 * row and a fourth cannot, two 45% bases fit and a third cannot, and `flexGrow`
 * then absorbs the slack exactly. Nothing here has to know the gap's size,
 * which is what keeps it correct when the theme's spacing changes.
 */
export function entryCardBasis(regime: EntryRowRegime): `${number}%` {
  if (regime === 'three') return '30%';
  if (regime === 'twoPlusOne') return '45%';
  return '100%';
}

/**
 * Is the checklist drawn as a horizontal band (steps across) rather than as a
 * stack of rows?
 *
 * Only in the widest regime. A band whose steps are squeezed under ~270px
 * each stops reading as a progress strip and starts reading as truncated
 * labels.
 */
export function isChecklistBand(regime: EntryRowRegime): boolean {
  return regime === 'three';
}

/**
 * `flexBasis` of one first-week step in the band, paired with `flexGrow: 1`
 * and the `CHECKLIST_CELL_MAX_WIDTH` cap: three steps per row, so the six
 * steps sit in two rows of three directly under the row of three entry cards.
 *
 * The old setup checklist had three steps and drew them in ONE row of
 * `flex: 1` cells. Six in one row at the band's narrowest width (900px of
 * content, five gaps) leaves roughly 130px a step — the truncated-labels
 * failure `isChecklistBand` exists to avoid. Wrapping three-up keeps every
 * cell at the width three entry cards get at the same content width. The
 * max-width cap still bites on wide screens, so the leftover lands at the
 * band's right edge rather than inside every cell.
 */
export const CHECKLIST_BAND_CELL_BASIS = entryCardBasis('three');
