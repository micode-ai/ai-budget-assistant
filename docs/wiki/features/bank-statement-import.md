# Bank statement import

*Hub: [api](../api.md) · related: [ai-statement-import](ai-statement-import.md),
[competitor-app-migration](competitor-app-migration.md)*

## What this is

Importing transactions from bank exports — CSV and PDF statements from Polish banks, German banks
Revolut, Ukrainian PrivatBank and monobank, and Brazilian banks (`import-bank`), Wise CSVs (`import-wise`) — with preview, dedup, saved column mappings,
rollback, and a request-a-bank path for banks not yet supported.

## Entry points

- `apps/api/src/modules/import-bank/` — `import-bank.service.ts` (orchestrator),
  `import-bank-dedup.service.ts`, `ai-preview.service.ts`, `ai-pdf.service.ts`,
  `import-bank-category.util.ts`, `parsers/registry.ts` + `parsers/*.parser.ts`, `utils/`,
  `merchants/merchants-pl.ts`, `merchants/merchants-de.ts`, `parsers/german-common.ts`
- `apps/api/src/modules/import-wise/`
- `apps/api/src/modules/import-batches/` — history and rollback
- Mobile: `apps/mobile/app/settings/import/` (hub, preview, mapper, request-bank),
  `app/settings/wise-import.tsx`, `useImportStore`

## Key concepts

**A strategy registry of parsers.** Each implements `BankParser { id, displayName, detect(),
parse(), format? }`; `universal.detect()` always returns `false`, so it is only ever chosen. The
preview flow is `decodeCsvBuffer` (UTF-8 / Windows-1251 / Windows-1250 auto-detect) → dispatch (mappingId → bankId
→ saved fingerprint → auto-detect) → normalized rows → `pairFxRows` (same date, opposite sign,
different currency) → `buildExternalRef` → dedup. A `%PDF` header switches to text extraction and a
PDF parser (Erste, Alior), skipping CSV header/mapping/fingerprint logic. When nothing recognises
the file, see [ai-statement-import](ai-statement-import.md).

**Visible vs registered banks.** Wise, mBank, PKO, Revolut, Erste, Alior and Other are shown;
ING, Millennium and Pekao are registered but hidden in `BANKS` until validated against real
exports. mBank and PKO were rewritten against real exports (mBank has a metadata preamble before
`#Data operacji…#Kwota`; PKO is comma-delimited with one signed `Kwota`). Revolut imports only
`State=COMPLETED` rows, with per-row currency.

**PrivatBank ([ABA-932](https://github.com/micode-ai/ai-budget-assistant/issues/972)).** `privatbank.parser.ts`, written against real Privat24
exports published by open-source importers (uabean, balabot, kopiyka) — no user file has been seen yet.
The current export is XLSX (reaches the parser through `xlsxToCsv`): a title row, then a Ukrainian
header with the card-currency amount, card currency, description, transaction amount/currency and
balance; Russian header aliases and a Windows-1251 CSV re-save (separate time column, currencies as
words) are also read. Detection needs the card-amount, card-currency and description cells, so a
monobank file (amount column carrying the currency in its name, no currency column) is not claimed.
Rows book in the **card** currency with the sign of the card amount; a different transaction
currency is appended to the description (`… (19.18 USD)`), deterministically. Category hints come
only from Privat24's own category column — the Polish merchant map is deliberately not used. The app
lists it for the `ua` and `ru` UI languages (`importEntriesFor`). A legacy binary `.xls` (BIFF) is
not readable and falls through to the AI path.

**monobank ([ABA-1033](https://github.com/micode-ai/ai-budget-assistant/issues/1076)).** `monobank.parser.ts`,
contract [monobank-statement-import](../../contracts/monobank-statement-import.md). CSV with Ukrainian or
English headers; the card currency is part of the amount column's name, and the `i` in `Дата i час
операції` is often Latin. MCC gives the category hint and the payment method (4829 transfer, ATM and
counter cash blank). Jar movements arrive unticked (`savings_movement`); they are not turned into
transfers, since a jar is not an account here. Commission is already inside the card amount and
cashback accrues separately, so neither is read. Listed for `ua` and `ru`. **No real export has been
tested** — the layout comes from public open-source projects; the English names and the jar wording
are the least certain. A monobank XLS or PDF statement has no parser.

**German banks ([ABA-843](https://github.com/micode-ai/ai-budget-assistant/issues/881)).** Sparkasse (CSV-CAMT V2/V8 and CSV-MT940, also BW-Bank), Volksbank /
Raiffeisenbank (Atruvia; also Sparda West and GLS), DKB (the 2023 format and the legacy one), ING
Deutschland (`ing-de`), comdirect, Commerzbank and N26 (three header generations). Each was written
against real exports published by open-source importers (RechnungsFee, beancount-dkb,
beancount-n26, Firefly III configs); the fixtures keep each bank's encoding, BOM, quoting and
metadata lines. They share `german-common.ts` (`parseTable` finds the header below any metadata,
`parseGermanDate` reads two-digit years, `germanRow` builds the row) and suggest categories from
`merchants-de.ts`, which matches whole words only so `DM`, `DB` or `JET` cannot fire inside a
longer word, and leaves out brands that are common surnames (Müller, Otto). Commerzbank's current
file packs name and purpose into one field with no separator, so it imports with no merchant.
The app lists these banks only when its language is German (`importEntriesFor`); auto-detect
recognises them in any language.

**Brazil ([ABA-1030](https://github.com/micode-ai/ai-budget-assistant/issues/1073)).** `nubank.parser.ts` reads the account CSV
(`Data,Valor,Identificador,Descrição`, signed) and the card CSV (`date,title,amount`, purchases
POSITIVE); `ofx.parser.ts` reads OFX 1.x/2.x for any bank, which is why Itaú and Inter have no parser
of their own. Both were written from layouts described by public open-source importers — **no real
export has been tested**. Shared Portuguese wording is in `brazil-common.ts`. The app lists both first for the `br` UI only.

**Wise has its own parser module** but shares the preview screen and the commit with the banks since
ABA-1040 (`bankId: 'wise'`, batch source `wise`). `POST /import/wise/commit` stays for older apps. A Wise
category hint may pick an existing category but never creates one. Rows classify as expense (Amount < 0), income (> 0) or `fx` — paired
conversion rows sharing reference, date and opposite sign, emitted as a `CurrencyExchange`, not an
`AccountTransfer`, since Wise FX is in-wallet. `Total fees` folds into the amount.

**Merchant names are normalized.** `normalizeMerchantPL` maps brand substrings to one canonical name
(`BIEDRONKA 1234 WARSZAWA` → `Biedronka`), longest key first, in preview and again at commit.
`NETTO` is deliberately **not** in the canonical map — it collides with the accounting term "kwota
netto" — and stays only in the category-hint map. Learned per-account rules override the static
hints (see `merchant-rules`, which is applied before the transaction opens).

**Saved mappings** (`csv_import_mappings`, unique on `[accountId, headerFingerprint]`) re-apply a
column mapping to the next file with the same header.

**Request a bank** forwards the file and name to the **ops** Telegram chat, never the user.

### The report after an import (ABA-643)

A commit that created at least `MIN_REPORT_EXPENSES` (10) expenses no longer ends on the
"imported N rows" alert: `preview.tsx` replaces itself with `settings/import/report?batchId=`,
which renders `ImportReportView` over `GET /import/batches/:id/report`. The endpoint is
`ImportReportService` (IO, kept out of `ImportBatchesService` so the import modules that inject
that service do not inherit an FX dependency) over the pure `buildImportReport`
(`import-batches/import-report.util.ts`). It reads only the batch's own rows, in the caller's
display currency, and returns: period and monthly average, categories (`rankCategories`, shared with
Wrapped), top merchants, **subscriptions** (same normalized payee + amount + currency at a monthly
or weekly cadence, not already tracked), **possible duplicates** (same payee + amount + currency
within a day, inside the batch), and **budget suggestions** (top categories without an active
budget allocation, monthly average rounded up by `niceBudget`).

One tap ("Set up selected") creates the checked budgets through `budgetStore.addBudget` and tracks
the checked subscriptions through `userSubscriptionStore.createSubscription`; nothing is created
before it. `exitImportFlow` (`features/import/importExit.ts`) decides where the flow ends: back to
settings, or — when `importStore.origin === 'onboarding'` — the end of onboarding.

## Invariants

**A preview with no file part is a 400, never a 500 (ABA-951).** Both `ImportBankController.preview`
and `ImportWiseController.preview` check `file?.buffer` first. The client attaches the file through
`appendFormDataFile`, because a browser `FormData` cannot carry React Native's `{ uri, name, type }`
descriptor — see [web-data-loading](web-data-loading.md).

**An unknown card currency skips the row, never defaults (ABA-932).** In the PrivatBank parser an
empty card-currency cell means UAH, but a non-empty value that is neither an ISO code nor a known
symbol/word form drops the row (counted by the preview's not-imported total): a USD card read as UAH
would be off by ~40×, silently.

**The jar rule lists only forms that can mean a jar (ABA-1033).** `З банку` is "from the bank"; only
`з банки`, `на банку` and the like untick a row.

**Windows-1251 is chosen only on clear Cyrillic evidence (ABA-932).** After BOM and valid-UTF-8
checks fail, `decodeCsvBuffer` decodes as 1251 only when the result has at least 3 runs of 5+
Cyrillic letters, else 1250 as before. A 1250 file's diacritics map to Cyrillic letters under 1251,
but no Polish, Czech or German word has five diacritics in a row (`żółć` is four), so Central
European files cannot cross the threshold. Do not lower it without re-checking that argument.

**OFX is chosen by content (ABA-1030),** before mappings, the picked `bankId` and AI: the file has no
header row, so none of them applies. It is left out of the bank picker for the same reason.

**`skipReason` unticks, it never drops (ABA-1030).** A card bill payment or savings movement stays in
the preview, because someone importing only the account statement has no other record of that spend.
The server ignores the field at commit; the selection is the decision. Installed apps older than the
feature tick such rows. Only a card statement's "payment received" line is dropped — it is never income.

**The bill-payment rule must name a card (ABA-1030).** "Fatura" is also a phone or power bill.

**A `date,title,amount` file is claimed as Nubank only when every negative sample line is a bill
payment or refund (ABA-1030)** — claiming a signed generic file inverts every row. The sign is part of
the dedup key, so a wrong sign also imports twice after the fix.

**OFX rows are never FX-paired, and BRL rows skip the Polish merchant map (ABA-1030).** One OFX file
can hold separate accounts in two currencies; the map matches substrings ("Bernardino" holds "Dino").

**Pending rows are never imported from a German bank (ABA-843).** Sparkasse `Umsatz vorgemerkt`,
DKB `Vorgemerkt` and comdirect `offen` rows are skipped. The booked row that replaces a pending one
often carries a different purpose text, so it hashes to a different `externalRef` and both would
import. ING exports only booked rows anyway.

**A German amount never has a decimal point.** DKB writes whole euros as `-1.450`, which
`parsePolishAmount` alone reads as -1.45; `parseGermanAmount` strips the thousands dots first. N26
is the exception (decimal point, ISO dates) and parses with `'standard'`, not with
`parseGermanAmount`.

**Detection sees the first line and three more, blank lines included.** `peekSampleRows` uses Papa's
`preview`, which counts blank lines, so a bank whose table starts below metadata must be recognised
from the metadata: DKB from `Girokonto`/`Kontonummer:` plus an IBAN in the second cell, ING from
`Umsatzanzeige`, comdirect from `Umsätze …`/`Zeitraum:`/`Neuer Kontostand`.

**`ing` is ING Bank Śląski, `ing-de` is ING Deutschland.** Neither id can be renamed (dedup keys).

**Dedup keys are permanent.** `bank:<bankId>:<isoDate>:<signedAmountCents>:<sha256(desc)[0..8]>`
and `wise:<TransferWise ID>`, stored as `externalRef` under `@@unique([accountId, externalRef])` on
Expense, Income and CurrencyExchange (NULLs are distinct in Postgres). A parser id, once shipped, is
part of every key it produced.

**Identical rows in one file are distinct transactions (ABA-637).** The key carries no time of day,
so buying the same thing twice in a day produces two equal keys, and `dropDuplicateRows` used to
keep only the first. `disambiguateRepeatedRefs` (in `build-external-ref.ts`, run by
`buildPreviewResponse` for every parser and the AI paths) suffixes the Nth repeat `#N`, numbered by
source `idx` — never by array position, since `pairFxRows` reorders — so re-importing the same file
reproduces the same keys. The first occurrence keeps the bare key, so files imported before the
change still dedup against what they created.

**Two dedup layers in preview.** Exact `externalRef` match (re-importing the same file), then
`flagContentDuplicates` — `(date, signedAmountCents, currency)` against all of the account's
expenses and incomes regardless of source, greedy one-to-one, FX excluded. Matches are marked
`alreadyImported` and unchecked. `Expense.date`/`Income.date` are `@db.Date`, so the date match is
exact.

**A statement line confirms at most one entry (ABA-999).** `flagContentDuplicates` keeps a queue per
(date, amount, currency): an already-checked expense absorbs a line first, so one bank line never ticks
a second entry, and a cash or planned one last. Only an expense that is not deleted, planned, cash or
already checked gets `matchedExpenseId`; commit filters the ids again by account and those flags
(`paymentMethod` null must stay eligible, so it is not a bare `not: 'cash'`). Nothing is ticked without
`markCleared: true`, so an older client imports unchecked. A currency correction on the preview drops
the matches. A commit that inserts nothing creates no `ImportBatch`, and `batchId` is absent. Rollback
does not untick entries that existed before the import. A Wise preview confirms no existing entries.

**Drop duplicates BEFORE opening the transaction (ABA-313).** Postgres aborts the whole
transaction on the first unique violation (later statements fail with `25P02`), so the old
catch-P2002-and-continue crashed the entire import. `dropDuplicateRows` removes refs already in the
DB and intra-batch repeats first; any failure inside the transaction aborts the whole import — a
poisoned transaction cannot continue. This covers what `alreadyImported` misses: repeats within one file and
rows imported between preview and commit.

**The commit inserts with chunked `createMany` under an explicit timeout (ABA-637).** One `create`
per row inside an interactive `$transaction` overran Prisma's 5 s default on a ~12k-row history and
rolled the whole import back. Rows are built first, then written 1000 per statement inside a
transaction with `timeout: 120_000`. Expense ids are generated in the service because `createMany`
returns no rows and `checkExpenseBatch` needs them. Do not reintroduce per-row writes there.

**Every commit that inserts rows writes an `ImportBatch` in the same transaction** and stamps its rows with
`importBatchId`. Rollback (`DELETE /import/batches/:id`, within 30 days of a committed batch) sets
`isDeleted` **and nulls `externalRef`**, so the same file can be imported again.

**Keep `ImportBankService` an orchestrator.** It was split from 1 188 lines into the dedup, AI
preview, AI PDF and category-util pieces; a new concern extends one of those, not the orchestrator.
The controller's `POST /import/bank/ai-consent` injects `ImportBankAiPreviewService` directly.

**A suggested subscription's renewal date is rolled forward to today or later before it is created**
(`rollForwardRenewal`). A statement is history, so its "next charge" is often already past, and the
subscription manager books a renewal as an expense once that date is due — a past date would re-book
a charge the import has just brought in.

**Duplicates are only flagged, never removed, and the copy says "worth checking".** Two identical
charges a day apart are usually two real purchases; the report cannot tell.

**The subscription detector is deliberately more lenient than the anomaly one** (two monthly-spaced
charges, not three): a three-month statement holds only two or three charges of a monthly
subscription, and the user confirms each one before anything is tracked.

## Own-account transfer pairing (ABA-902)

Money moved between two of the user's own accounts imports as an expense in one and an income in
the other. The preview now suggests pairing them.

- `import-bank/own-transfer-matcher.util.ts` (pure) and `own-transfer-pairing.service.ts`.
- A previewed row is compared with already-saved **imported** rows in the user's *other* non-viewer
  accounts: opposite sign, same currency, same amount to the cent, within 3 days, not a debt or a
  split receivable. A pair is never inside one file, because a statement imports into one account;
  that is also how a later import pairs with an earlier one. Pairing is one-to-one, closest date
  first. Keywords such as "przelew własny" only raise `confidence`.
- `parsePreview` attaches `transferSuggestions` once for every path (CSV, PDF, AI). A matcher failure is
  logged and never fails the preview.
- Commit takes `transferPairs` (`rowIdx` + `counterpartId`). Nothing pairs without it.

**The client (preview screen).** `app/settings/import/preview.tsx` is a thin route over `components/import/ImportPreviewView.tsx`; state and the commit live in `hooks/useImportPreview.ts` (selection rules: `features/import/previewSelection.ts`, unit-tested; row, footer, bank picker and currency sheet are their own components). It renders the suggestions above the
row list through `src/components/import/TransferSuggestionsSection` — a component-level split: the
native file renders the phone `TransferSuggestionsView` (stacked cards), the `.web.tsx` renders
`desktop/TransferSuggestionsDesktop` at >=1024 (both sides of a pair left to right, two cards per row,
capped at 1200px). The import flow has no other desktop layout before the report. Every card has
Accept / Ignore (shared `Button`) and a confidence pill.

- The rules are pure, in `src/features/import/transferPairs.ts` (tested): `seedAcceptedTransfers`
  pre-accepts `high` confidence only, `medium` waits for the user; re-seeded only when a new preview
  arrives, like the row selection.
- **A pair is sent only if its row is still selected** (`effectiveAcceptedRowIdxs` /
  `buildTransferPairs`): the server refuses a pair whose row is not in the commit payload. Accepting a
  pair on an unticked row ticks it again. No accepted pair → `transferPairs` is omitted, so the
  payload is byte-identical to before.
- An accepted row is marked "Will be saved as a transfer" in the list and the summary line
  (`summarizeImportSelection`) counts it as a transfer, never as an expense or income.
- After commit the alert appends `createdTransfers` and `skippedTransferPairs`; when a transfer was
  created the wallet store reloads (`loadWallet`, `loadAccountSummaries`). The report path (enough
  expenses for ABA-643's report) does not mention them.
- i18n: `bankImport.transfers.*` in all 11 locales; user docs: the "Transfers between your own
  accounts" subsection of `user_docs/<lang>/27-bank-import.md`.

## Invariants (transfer pairing)

**Every accepted pair is re-validated at commit** with the same `isCounterpart` the preview used;
an invalid pair is skipped (`skippedTransferPairs`) and its row imports normally.

**A pair becomes one `AccountTransfer`, never an Expense plus an Income.** The saved counterpart is
soft-deleted and the incoming row is not inserted; leaving either would count the money twice.

**The superseded counterpart keeps its `externalRef`.** The unique `(accountId, externalRef)` covers
soft-deleted rows and the dedup layer must keep seeing it, or re-importing that statement resurrects it.

**Rollback undoes the pairing.** `AccountTransfer.importBatchId` + `supersededRows` let
`ImportBatchesService.rollback` soft-delete the transfer and restore the rows, but only those whose
own batch is still `committed`.

**Same currency only.** A cross-currency pair needs a rate source and tolerance.

## Desktop (the post-import report)

At ≥1024 px web, **ABA-646** gives the report (`/settings/import/report`) its own page. Nothing here is
rendered in CI; it is unverified until someone looks at the deployed build.

- **Decider.** `ImportReportScreen` (`apps/mobile/src/components/import/`): the native file renders
  `ImportReportView`; the `.web.tsx` renders `desktop/ImportReportDesktop` at ≥1024.
- **One hook for both.** `apps/mobile/src/hooks/useImportReport.ts` holds the load, the pick sets,
  `apply` and the `started` / `completed` telemetry; the phone view and the desktop page both read it.
  Its `status` is `loading | failed | insufficient | ready` (pure `resolveImportReportStatus`). **A
  failed load and "not enough data" are different states.** The import succeeded in both, but only a
  failure can be retried. The desktop page shows `importReport.loadFailed` with Retry and Done for the
  first and the existing `noReport` text for the second; the phone maps both to the screen it has
  always shown.
- **Layout.** A centred page capped at 1200px (a departure from fill-the-area, since a two-column
  report across 1900px is a void): three `SummaryTile`s and the `fxApproximate` footnote, then a main
  column ("where it went", top merchants) and a 380px side column (subscriptions, budgets,
  duplicates). Below 1440 the side column drops under the main one.
- **Sticky action bar.** `position: sticky; bottom: 0` inside the one page scroll: "Set up selected (N)"
  and Skip, or Done once applied. A plain in-flow footer is the fallback if it misbehaves.
- **Shared rows, not copies.** `ImportReportCategoryRows` and `PickRow` are exported from
  `ImportReportView.tsx` with a `desktop` flag (default false); the desktop page uses the same
  `createImportReportStyles`. No keyboard shortcuts are registered: it is a short one-time form.

## Rows split between accounts (ABA-1039)

One statement often holds purchases that belong to different accounts. The preview suggests an
account and a category per row; contract
[import-account-suggestion](../../contracts/import-account-suggestion.md).

- Server: `import-account-suggestion.service.ts` (`attach`, run by the controller after every preview
  path) over the pure `import-account-suggestion.util.ts`. The account comes from the user's OWN last
  five records of the payee (one account needs 60%). The category is the clear majority (60%, at least
  five records) of that account's last fifty, then its merchant rule, then the most frequent one. The rule is
  not first because every single correction rewrites it: one bottle of wine renamed a year of groceries.
  A parser's guess stays the fallback.
- `payeeKey` drops mBank's city and date tail and folds accents. A name also matches by its opening words
  ("castorama gdansk" and "castorama"): one shared word is enough only when it is the whole recorded name, so
  "Centrum Medyczne" does not follow "Centrum Budowlane". Similar names count together unless the exact one
  has three records, or one "Castorama Gdansk III" outvotes ten "Castorama".
- Client: `src/features/import/accountSplit.ts` (rules) and `commitImport.ts` (one commit per account),
  `ImportAccountsCard`, `ImportRowTargetSheet`; shared by phone and desktop.

**Each account is an ordinary commit with its own `X-Account-Id`.** Guards, dedup and merchant rules
apply per account with no second code path. The commits are not atomic together: a finished one unticks
its rows, so a retry sends only the rest. Statement-wide fields (`saveMapping`, `transferPairs`,
`confirmedExpenseIds`, the fingerprint) go with the current account's commit only.

**A line already imported into another account points at that account and starts unticked**, or
importing the same file again would record it twice. It is never `alreadyImported`: `externalRef` carries no
card number, so two cards of one bank can hold the same charge, and the user must be able to move the line.
Moving a whole payee, or "Keep everything in", skips such lines. Another member's identical line, or a
deleted row, only blocks that one account (`duplicateAccountIds`).

**`categoryId` is checked against the account at commit** (`loadChosenCategories`); a foreign one is
ignored, not an error. It wins over the merchant rule, because the user saw it.

**Every new `ImportRow` field needs a line in `ImportRowDto`**, although the commit ignores it: the pipe
rejects unknown fields and installed apps send preview rows back whole.

**Undo takes the whole statement** through `ImportBatch.groupId`, but only for the person who imported
it and only in accounts they can still write to.

Not offered: trip and investment accounts, other accounts with encryption on (a statement line is saved in
plain text), and any account for a file from another budgeting app.

## Statement balance check (ABA-939)

A parser that can read a running balance returns `ParserResult.balances` (per currency, opening and closing); `ImportBankDedupService.buildPreviewResponse` turns that into `balanceCheck` on the preview via `utils/statement-balance-check.ts`. Only Revolut extracts balances so far; the AI-PDF path keeps its own `extractionWarning`.

Invariants: the sum uses the RAW parsed rows (before FX pairing and dedup), so duplicates and own-account transfers still count towards the statement's arithmetic; a file without balances, or a currency with no rows, produces no check (silent); the check is optional and a failure never fails the preview. Known gaps: no mobile card yet, no Polish CSV parsers, no adjustment action.

## Known gaps

- ING, Millennium and Pekao are unvalidated against real exports.
- Nubank CSV and OFX are unvalidated against real exports; no Brazilian category hints. An inverted
  card OFX with fewer than three rows and no payment line is read backwards.
- The desktop report's sticky action bar, and `Space` toggling a `role="checkbox"` row on
  react-native-web, are unverified in a browser.
- `AnomalyService.checkExpenseBatch` runs its detectors over every imported expense one by one; on
  a multi-year history that is a very long fire-and-forget pass and may raise alerts about old data.

- Transfer suggestions: cross-currency pairs are not offered; the desktop section and the phone cards
  are unverified in a browser / on a device; the other account's soft-deleted counterpart leaves that
  account's local SQLite only on its next pull.

## History

[ABA-1030](https://github.com/micode-ai/ai-budget-assistant/issues/1073) (Nubank CSV, OFX) · Wise import · ABA-126 (Polish banks) · ABA-116 (Revolut) · ABA-130 (batch history) · ABA-254
(merchant normalization) · ABA-313 (commit dedup crash) · the service split · ABA-637 (chunked
commit, repeated rows in one file) · ABA-643 (the post-import report) · [ABA-843](https://github.com/micode-ai/ai-budget-assistant/issues/881) (German banks) · [ABA-902](https://github.com/micode-ai/ai-budget-assistant/issues/942) (own-account transfer pairing) · [ABA-932](https://github.com/micode-ai/ai-budget-assistant/issues/972) (PrivatBank, Windows-1251 detection) · [ABA-951](https://github.com/micode-ai/ai-budget-assistant/issues/991) (file uploads from the web build, Sentry AI-BUDGET-V).

[ABA-1039](https://github.com/micode-ai/ai-budget-assistant/issues/1082) (rows split between accounts) · [ABA-1040](https://github.com/micode-ai/ai-budget-assistant/issues/1083), [ABA-1041](https://github.com/micode-ai/ai-budget-assistant/issues/1084) (Wise on the shared preview, payee matching)
