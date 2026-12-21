# Contract: home-currency equivalent

**`homeEquivalent(amount, from, home, rates): number | null`** (`apps/mobile/src/utils/homeEquivalent.ts`) — `rates` is `exchangeRateStore.rates` (`1 home = rates[X] X`). Returns `amount / rates[from] * rates[home]`; `null` when currencies are equal, either is empty, a rate is missing/zero, or the amount is not finite.

**`formatHomeEquivalent(...)`: `string | null`** — `"≈ " + formatCurrency(value, home)`; `null` means draw nothing.

**`useHomeEquivalent()`** (`src/hooks/useHomeEquivalent.ts`) — returns `(amount, currency) => string | null` bound to the store's rates and `baseCurrency`.

**Invariants** — unknown rate hides the line, never shows the raw amount; the figure is a latest-rate estimate (labelled "At today's rate" on the detail card); masking comes from `formatCurrency`, so privacy mode needs no extra code; the API is untouched.
