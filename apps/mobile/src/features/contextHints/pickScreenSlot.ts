import type { HintSlot } from './hintTypes';

/**
 * One hint per screen across all its slots: each slot reports whether it would draw its hint, and
 * only the first of them in the screen's order is drawn — the others are passed `suppressed`.
 *
 * Screen orders (wave 2): home `['homeTop', 'homeTotal']`; transactions
 * `['transactionsTop', 'savedViews', 'merchantFilter']`; wallet `['walletTop', 'walletCurrencies']`.
 */
export function pickScreenSlot(
  order: readonly HintSlot[],
  shown: Partial<Record<HintSlot, boolean>>,
): HintSlot | null {
  for (const slot of order) {
    if (shown[slot]) return slot;
  }
  return null;
}

export const HOME_SLOT_ORDER: readonly HintSlot[] = ['homeTop', 'homeTotal'];
export const TRANSACTIONS_SLOT_ORDER: readonly HintSlot[] = ['transactionsTop', 'savedViews', 'merchantFilter'];
export const WALLET_SLOT_ORDER: readonly HintSlot[] = ['walletTop', 'walletCurrencies'];
