# Report periods and export

*Hub: [analytics-insights](../analytics-insights.md)*

## What this is

The reports screen's range selection, the PDF/Excel/CSV generation behind it, and the file export
that saves or shares the result.

With two or more accounts, the H12 context hint beside `ReportScopePicker` offers switching the scope to all accounts — see [context-hints](context-hints.md).

## Entry points

- `apps/mobile/src/features/reports/reportDateRange.ts` — the whole pure module:
  `resolveReportDateRange`, `reportSelectionFromAnalytics`, `buildRecentMonthAnchors`,
  `formatMonthLabel`, `formatDigestPeriod`
- `apps/mobile/src/services/fileExport.{ts,native.ts,web.ts}` + `fileExport.utils.ts`
- `apps/api/src/modules/reports/report-currency.util.ts`
- `apps/api/src/modules/reports/report-scheduler.service.ts` — the 08:00 weekly e-mail (business) and 09:00 monthly digest (pro+) crons; users stream through `paginateById`, both paths share `buildAccountStats`, an FX outage warns and falls back to raw amounts, one failing user/account never aborts the rest (spec alongside)
- `apps/api/src/modules/reports/digest.service.ts` — the in-app monthly-digest card (`GET /reports/monthly-digest`)
- `apps/api/src/modules/reports/generators/pdf-row-layout.util.ts` — `planTransactionRows`

## Key concepts

**The route `app/reports.tsx` is a thin shell (ABA-972)**: state, seeding and handlers live in
`src/hooks/useReports.ts`; the view is `src/components/reports/ReportsView.tsx` (generator section,
`MonthlyDigestCard`, `RecentReportsList`), layout-agnostic so a desktop twin reuses it with the same
hook. **The screen holds only chips and pickers**; every boundary is resolved by the pure module. Five
modes: the presets, `specificMonth` (a 24-month picker) and `custom` (an arbitrary pair).

**Month presets follow the financial month (ABA-783).** The pure functions take the account's
`anchorDay` (the screen passes `useFinancialMonth().anchorDay`): "this month" starts on the
current financial month's first day, `specificMonth` is the financial month that STARTS in the
picked month, the picker lists financial months starting with the current one, and Analytics'
current financial month maps to the `month` preset. Week, quarter and year stay calendar by design.
The server's monthly digest e-mail follows the financial month too ([ABA-791](https://github.com/micode-ai/ai-budget-assistant/issues/829)): its cron runs daily at
09:00 UTC and `digestPeriodsEndingYesterday` sends an account's digest only on the day its month turns
over (the 1st, or the anchor day), for the period that ended yesterday against the one before.

**Report generation in all three formats is FREE**, as is backup export/restore. The only paid part
is scheduled e-mail delivery: the weekly summary is `business`, the monthly digest e-mail `pro`+.
The in-app digest card is free. The old `tierBadge` styles were dead leftovers of an abandoned gate
and were removed in ABA-972 — do not reintroduce a gate.

**The report is computed in the CALLER's display currency**, taken from `req.user.currencyCode`,
never inferred from a row.

## Invariants

**Format every boundary with `toDateInputValue`, never `toISOString()`.** The screen used to build a
local-midnight `Date` and ISO-format it, so on any positive UTC offset the start date fell a day
early — "this month" began on the last day of the previous month and "this year" on 31 December —
while on a negative offset the end date resolves to *yesterday*, silently dropping today's rows.

**`quarter` is the closed PREVIOUS calendar quarter.** It used to be `new Date(y, m-3, 1)`, i.e.
about 3.5 months, under a label that says "last quarter" in all nine locales. Being closed also
means its figures stop moving day to day.

**Return `null` for a half-picked or backwards custom range**, and disable Generate rather than
sending it.

**Print the resolved `startDate — endDate` under the chips**, so a preset label can never silently
disagree with the file's own header.

**The monthly-digest card is always the current month**, regardless of the selection, and says so —
it sits directly under the Generate button.

**Convert every amount before aggregating.** `reduce((s,e) => s + Number(e.amount), 0)` added a
EUR 12.00 charge to a PLN report as 12 złoty, and the category table, the percentages and the Excel
summary all inherited the blend. Rates are fetched only when the rows actually mix currencies; an
unknown rate **excludes** the amount and sets `fxApproximate`. Transaction rows keep their own
native currency, because the list is a ledger — which is why the output carries an explicit note.

**The monthly-digest card never serves the open month from a stale cache (ABA-930).** It used to
cache every month for 7 days, so a digest built on the 1st showed 0 income / 0 expenses all week. A
month counts as open until a full day after it ends in UTC; an open month (and any result with a
missing rate) is cached for at most 10 minutes, and a cached open-month row older than that is a
miss whatever its stored expiry says. Only a closed, exact result keeps the 7-day cache.

**The digest is in the caller's `user.currencyCode`, converted through `common/utils/fx.ts` via
`convertRowsToBase` (ABA-930).** It used to sum only rows in the account's currency and silently drop
the rest. Totals, top categories and the previous-month comparison are all converted; an unknown
rate excludes the amount and sets `fxApproximate`. `MonthlyDigestCache` is keyed by account+period
only, so the stored `data` carries `currencyCode` and a `cacheVersion` — a currency mismatch or an
older version is a cache miss (no schema change).

**Digest date bounds are UTC midnights with an exclusive first-of-next-month end (`lt`).** `date` is a
Postgres `DATE` and Prisma sends a JS `Date` as its UTC calendar day, so a server-local
`new Date(y, m, 0)` is the previous day on any positive offset. The digest applies the wallet/home
exclusions: `isDeleted`, `EXCLUDE_SPLIT_RECEIVABLE` and `isPlanned: false` on expenses — never
`isDebt` (a standalone cash loan is real outflow).

**Plan PDF row heights; do not advance by a constant.** The table advanced by a fixed 14 while the
description cell wraps, so a long merchant name printed its second line on top of the next row.
`planTransactionRows` measures, breaks pages height-aware, does not loop forever on a row taller
than a page, and degrades to one line on a `NaN` measurement.

**Never call `expo-file-system` from a store.** Its `File`/`Directory`/`Paths` API has **no web
implementation** — `new File(Paths.cache, name)` throws `TypeError: this.validatePath is not a
function` — which broke report sharing, report download AND backup creation from three call sites.
Everything goes through the `fileExport` three-file split.

**Generate must export, not open a share sheet.** `handleGenerate` calls `downloadReport`, not
`shareReport`; sharing stays on the report's own row.

**A cancelled picker is not a failure.** `isPickerCancelled` matches Expo's `ERR_PICKER_CANCELLED`
or a `/cancel/i` message and returns `{status:'cancelled'}` so the UI stays silent, while a real
write failure still falls through to the share sheet.

**When entering from Analytics, a still-running period maps to the preset that ends today**, and a
finished one to its exact full span — a report generated on the 17th must not print "1–31 August".
`week` maps to a **custom** range from `getStartOfWeek`, not the `week` preset: Analytics means the
Monday-based calendar week, the preset means trailing 7 days, and on a Monday those differ by a week.

## Known gaps

- Column headers are not repeated after a PDF page break.
- The PDF label table has **no `nl`** — Dutch falls back to English.
- Excel sheet names and column headers are hardcoded English.
- The screen does not expose the DTO's `categoryIds` / `tagIds` / `projectIds` / `currencyCode`
  filters.
- Analytics' `selectedCurrency` and drill-down state are not carried over.

## History

ABA-409 (periods) · ABA-410 (tiering corrected — reports are free, only the e-mail schedule is paid;
user docs had claimed PDF/Excel were Pro in all nine locales) · ABA-411 (the Analytics hand-off) ·
ABA-412 (the file-export platform split) · ABA-413 (report currency and PDF row layout) · ABA-930
(digest card: open month not served from a week-old cache, every currency converted).

ABA-955 (scheduler crons paginated, deduplicated, tested).

The consolidated (all accounts / group) report is on [all-accounts-analytics](all-accounts-analytics.md).

ABA-972 (route split into `useReports` + `components/reports/*`).
