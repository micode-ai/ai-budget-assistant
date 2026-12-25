# Community Price Map

*Hub: [analytics-insights](../analytics-insights.md)*

## What this is

A crowdsourced, **k-anonymized** "where's cheapest" grocery database built from all accounts' OCR'd
receipt line items — a data moat with a network effect. Opt-in, **free to read on every tier** (ABA-642), and
**live in production since 2026-10-10**: reads need both `COMMUNITY_PRICE_READ_ENABLED` and
`COMMUNITY_CORRELATION_ENABLED` (each defaults OFF in code; prod sets both). It was turned on before
the planned three-week fill, so most searches return nothing until several shoppers confirm a store.
The `community-prices-live` What's New entry is deliberately still not shipped. Rollback: set either
flag to `false` and force-recreate `api`.

## Entry points

- `apps/api/src/modules/community-prices/` — the module
- `community-price-calculator.ts` — `aggregateCommunityPrices`, `aggregateCommunityMap`
- `community-price-correlation.ts` — `distinctClusterCount`
- `community-price.util.ts` — `regionBucket`, `mondayOfWeek`
- `apps/mobile/app/price-history/community.tsx`

Migrations: `20260711000000_add_community_price_observations`,
`20260711000001_add_community_contribution_pref`, `20260711000002` (store geo).

## Key concepts

**Consent is opt-in and off by default.** It is set from Settings > Data, from the banner on the
community screen, or from the offer after a receipt scan; all three go through `setPriceSharing`
(`apps/mobile/src/features/communityPrices/setPriceSharing.ts`).

**The offer after a scan (ABA-1042).** `offerPriceSharing` runs when the user taps Done on a saved
receipt, never on "Scan another". It is due only when the server signed the scan, the account is not
end-to-end encrypted, sharing is off and `leafletConsentNoticeAt` is empty (the server stamps it on
opt-in, so a stamp with sharing off means the user turned it off on purpose). The root-mounted
`PriceSharingOffer` draws the shared `ConsentSheet`. The answer is kept per user on the device
(`priceSharingOfferStore`). Telemetry flow `price_sharing`: `started` shown, `completed` opted in.

**The observation table holds no identity.** No accountId, no userId, no expenseId, no user
coordinates — only a POS-derived `region` and a one-way `contributorKey = sha256(salt:accountId)`.
Contribution is **skipped entirely** when the salt env var is unset.

**The unique across `(canonicalName, merchantNormalized, region, weekStart, currencyCode,
contributorKey)` IS the one-vote-per-account-per-week dedup** and the anti-poisoning measure.

**k-anonymity.** A store is exposed only when at least K distinct contributors back it, with an
outlier drop outside `[median/2, median×2]`, a majority currency, and cheapest-first ordering.

**The store map is a separate table.** The observation table deliberately holds no coordinates, so a
`community_store_geo` lookup — holding only the STORE's public coordinate — is populated
fire-and-forget from the same write path. A pin shows only for a cell that already cleared K, so a
single-user or home-mislabelled coordinate cannot surface.

## Anti-Sybil layer (ABA-642)

Spec: `docs/superpowers/specs/2026-10-09-community-prices-anti-sybil-design.md`. Migration
`20261011000000_community_prices_antisybil`.

- **Only server-attested scans contribute.** `ReceiptFinalizerService` issues `scanAttestation`
  (HMAC token, 24 h, bound to user+account, `scan-attestation.util.ts`) only when OCR confidence
  >= 80, the line sum reconciles with the total (`receiptTotalsReconcile`), >= 2 named lines, and a
  server-geocoded store exists. The client hands it back on the FIRST `POST /expenses` only.
  `recordContribution` takes merchant/location/date/currency from the token and writes only lines
  whose hash is in it; `expense.source` is no longer read. Price = attested total / quantity, never
  the client `unitPrice`. The sync item handler no longer contributes.
- **One contributor per person**: `contributorKey = sha256(salt:u:userId)`; eligibility counts the
  user's expenses across all accounts. `trusted` (tenure >= 60 d or Stripe-paid, never a comp) is
  stored as a boolean.
- **One receipt once**: `community_receipt_seen(content_key)`, pruned weekly. **Limits**: 6/day and
  20/week per contributor via `incrementWindow`, failing closed.
- **Exposure**: >= 5 clusters inside the display window after the MAD filter, >= 2 trusted, and 2
  distinct weeks; one value per cluster; `minPrice` removed; `contributorCount` bucketed 5/10/20/50;
  no cheapest badge after a >= 30% drop.
- **Legacy rows are kept, never read** (`attested = false`); store pins are create-only and
  attested-only.

## Re-scan backfill (ABA-662)

A receipt saved before its owner consented carried no attestation, so it never contributed.
`POST /admin/community-prices/rescan` (`JwtAuthGuard` + `AdminGuard`, body `{emails?, dryRun?}`;
`GET` returns the last report) starts a background run in `ReceiptRescanService`
(`apps/api/src/modules/ai/services/receipt-rescan.service.ts`): every stored receipt IMAGE from the
last 14 days of a consenting user on a non-E2EE account is read again by `OcrService.parseReceipt`,
which issues a fresh attestation exactly as a live scan does, and handed to
`contributeRescannedReceipt`. Every gate of the live path still applies; the one difference is
that the lines come from the fresh OCR (still intersected with the token's hashes) rather than the
saved rows, whose names a second read rarely reproduces byte for byte. A run stops OCR for a user
after 6 contributions or the first `rate_limited` (the daily limit), marks finished receipts in
Redis for 15 days so a re-run only pays for the rest, and refuses to run twice at once. Since
`iat` is the run time, a whole backfill lands in ONE ingest week — it cannot satisfy the two-week
persistence gate by itself.

Prod since 2026-10-10: `COMMUNITY_PRICE_K=2`, `COMMUNITY_MIN_PERSISTENCE_WEEKS=1` and
`COMMUNITY_TRUSTED_TENURE_DAYS=25` (test-period overrides of the defaults 5, 2 and 60, at the
owner's request with three consenting family accounts; the already-written rows of one of them
were set `trusted = true` by hand, matched on the recomputed `contributorKey`) — remove all three
once real users fill the map. The first backfill run contributed
7 of 12 candidate receipts (5 failed the attestation gates); receipts on encrypted accounts are
never candidates.

## Invariants

**Only the offer's button opts in.** The scrim, back, Esc and "Not now" leave sharing off, and any
answer ends the offer for that user on that device; only an opt-in that failed to save reopens it.

**Never filter reads without `attested: true`.** Pre-ABA-642 rows are still in the tables.

**The write path is fire-and-forget and fail-silent** — it never throws into its caller, and logs a
warning only.

**`GeocodingModule` is imported, never re-provided.** A previous version provided a second
`GeocodingService`, silently splitting the instance-level Nominatim throttle.

**`contributorKey` never leaves the server.**

**The read routes are free (no tier guard), throttled 60/min per user, and behind `COMMUNITY_PRICE_READ_ENABLED`, which
defaults **OFF** — the surface stays dark pending anti-Sybil validation.

**Only attested scans contribute.** A client-supplied merchant, canonicalName or `source` must not
reach the corpus.

**Contributor eligibility is enforced**: an account at least seven days old with at least fifteen
real expenses, both env-tunable.

**Multi-week persistence gates exposure.** A store is shown only if backed across several distinct
weeks over an eight-week lookback — the price still comes from the requested period. This is what
blocks a single-week burst.

**Correlation clustering counts distinct CLUSTERS, not accounts.** Near-identical broad-footprint
contributors are union-find clustered so a scripted ring collapses to one. Conservative thresholds,
and the flag defaults **OFF** until validated.

**Signup-fingerprint velocity is deliberately NOT done.** IP, device and timing data would be new
collection, and `contributorKey` is one-way by design.

**The read cache key is case-exact**, and the read `weekStart` is upper-bounded.

**Label lengths are capped** at both the util and the DTO.

## Audit hardening (ABA-642)

Carried: only an image scan or a scanned PDF may attest (never plain text, a text-layer PDF or anything from inbound e-mail); reads need BOTH `COMMUNITY_PRICE_READ_ENABLED` and `COMMUNITY_CORRELATION_ENABLED`; persistence counts `ingest_week`, not the receipt week; a store pin needs k distinct agreeing contributors (`community_store_pin_candidates`); `receiptCount` is bucketed; the scan-time baseline read is budgeted per user and fails closed; `COMMUNITY_PRICE_SALT` must be >= 32 chars. Detail: `docs/superpowers/specs/2026-10-09-community-prices-anti-sybil-design.md`, "Security audit follow-up".

## Known gaps

- The receipt that triggers the offer does not contribute: contribution happens once, at creation,
  before the user has consented. Receipts confirmed in the bots do not trigger the offer.
- **These measures raise the Sybil cost; they do not solve it.** The remaining go-live checklist —
  validate and enable correlation, decide on signup-velocity collection, optionally add DP noise —
  is in `docs/superpowers/community-price-antisybil.md`, and it is what keeps reads off for real
  users.
- The receipt-price-check fallback is wired (`getStoreBaselines`) but only runs with the read flag on.
- No per-litre/kg normalization: `canonicalName` keeps pack size, so matching is exact-only.
- Merchant normalization is PL-biased, which fragments non-PL stores.

## Promo leaflets

The same `contributeCommunityPrices` consent also covers promo prices read from leaflets, which feed a
separate, flag-gated promo layer (`COMMUNITY_PROMOS_ENABLED`) — see [gazetka-match](gazetka-match.md).
It shares `computeContributorKey` and the trusted rule with this page but not its tables.

## History

ABA-335 (M1–M4, and the security audit whose findings became the invariants above) · ABA-642 (server-attested scans, one key per person, consensus store pins, ingest-week persistence, free reads; existing rows kept and excluded by `attested`). · [ABA-1042](https://github.com/micode-ai/ai-budget-assistant/issues/1085) (the offer after a scan).
