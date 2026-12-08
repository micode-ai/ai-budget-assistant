/**
 * Context hints (wave 1): one quiet, dismissible suggestion per screen, decided only from data
 * loaded for the CURRENT account. Spec: docs/superpowers/specs/2026-12-05-context-hints-design.md.
 */

export type HintId =
  | 'allAccountsSwitcher'
  | 'homeTotalOneAccount'
  | 'similarCategories'
  | 'merchantVariants'
  | 'moveTheRest'
  // Wave 2 (docs/superpowers/specs/2026-12-05-context-hints-design.md). Permanent once shipped.
  | 'secondAccountFirst'
  | 'mergeAtSave'
  | 'mirrorTransfer'
  | 'trackSubscription'
  | 'rateAlert'
  | 'unusedCategory'
  | 'reportScope'
  | 'splitReceipt'
  | 'saveFilterView'
  // H15 (ABA-948): an expense of a merchant the user books on another account.
  | 'likelyOtherAccount';

export type HintSlot =
  | 'switcherMenu'
  | 'homeTotal'
  | 'categoriesList'
  | 'categoryBreakdown'
  | 'merchantFilter'
  | 'expenseDetail'
  // Wave 2.
  | 'homeTop'
  | 'transactionsTop'
  | 'walletTop'
  | 'walletCurrencies'
  | 'incomeDetail'
  | 'planSubscriptions'
  | 'categoryRow'
  | 'reportScope'
  | 'savedViews';

export interface HintCandidate {
  id: HintId;
  slot: HintSlot;
  /**
   * What the hint is about (a category pair, a merchant, …). A ✕ dismisses `${id}:${subject}`
   * forever, so a new subject of the same hint can still be shown.
   */
  subject: string;
  /** Acting on it changes data — hidden for viewers / archived trips (`canEdit()` false). */
  write: boolean;
  /** Exempt from the first-week / anomaly / What's New silence (H1). Has no ✕. */
  permanent?: boolean;
}

export interface HintSilence {
  /** `useAccountStore.getState().canEdit()`. */
  canEdit: boolean;
  /** The current account is the local sample-data account (`isDemoAccountId`). */
  demo: boolean;
  /** The first-week card is drawn on this screen. */
  firstWeekVisible: boolean;
  /** An anomaly alert is drawn on this screen. */
  anomalyVisible: boolean;
  /** A What's New spotlight was shown this session (`whatsNewStore.shownThisSession`). */
  whatsNewSession: boolean;
}

/** The dismissal key: one hint about one subject. */
export function hintKey(id: HintId, subject: string): string {
  return `${id}:${subject}`;
}
