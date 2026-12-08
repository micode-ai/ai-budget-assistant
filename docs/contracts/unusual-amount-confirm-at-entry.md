# Contract: unusual amount confirm at entry

**`detectUnusualAmount({ amount, categoryId, currencyCode, isDebt?, isSplit?, history })`** (`apps/mobile/src/features/expenses/unusualAmount.ts`) returns `{ suggestion, median }` or `null`. Pure; `history` is the expenses already on the device.

Fires only when: a category is set, not a debt or split, `amount >= 50`, at least 5 live non-debt non-planned rows of the same category AND currency, and `amount >= 10 x median`. Suggestion is `amount/100` or `amount/10` (2 decimals), whichever is nearer the median.

**Invariants** — never blocks (Keep always saves as typed); one prompt per save (`skipUnusualCheck` on the re-entry); no API call; off via `useUnusualAmountSettingsStore.enabled`; thresholds are exported constants.
