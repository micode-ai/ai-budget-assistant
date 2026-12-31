# Bank-notification auto-capture

*Hub: [mobile-app](../mobile-app.md)*

## What this is

On Android, a push from an allow-listed bank app becomes an expense without the user typing
anything. The notification text is parsed **on the device** and never leaves it; only the resulting
expense is synced. iOS and web have no equivalent and ship no-op stubs.

Three layers: a native listener that forwards pushes, a JS parser that decides whether a push is a
spend and what it says, and reconciliation that stops the same charge from being booked twice when
it later arrives from a receipt scan or a bank import.

## Entry points

- `apps/mobile/android/app/src/main/java/com/budget/assistant/notifications/`
  - `BankNotificationListenerService.kt` — the `NotificationListenerService`; holds `BANK_PACKAGES`
  - `NotificationCaptureModule.kt`, `NotificationCapturePackage.kt` — the bridge, registered by hand
    in `MainApplication.kt`'s `getPackages()`
- `apps/mobile/src/services/notificationCapture/`
  - `index.android.ts` (`BANK_PACKAGES_DISPLAY`, permission/enable), `index.ios.ts`, `index.web.ts`,
    `index.ts` — the platform split; iOS/web report `isPermissionGranted() = false`
  - `captureService.ts` — `subscribeToCapture`, the parse → dedup → `addExpense` pipeline
  - `contentMatch.ts` — client-side content dedup; `dedup.ts` — the `externalRef` hash
- `apps/mobile/src/services/notificationParser/`
  - `index.ts` — the gate, then per-bank template, then generic fallback
  - `templates.pl.ts` — per-bank Polish templates; `merchants-pl.ts` — the PL brand map
  - `generic.ts` — the country-agnostic parser and the spend gate
  - `confirmCapture.ts` — tells the user about a recorded payment; drawn by `components/CaptureToast.tsx`
- `apps/mobile/src/features/notificationCapture/captureOffer.ts` — the one-time offer after a saved
  expense and `askAfterExpense`; the rule is `shouldOfferCapture.ts`
- `apps/mobile/src/hooks/useBankNotificationCapture.ts` — subscribes on mount, called from `app/_layout.tsx`
- `apps/mobile/app/settings/auto-capture.tsx` — the opt-in screen (Android only, linked from the import hub)
- Server: `apps/api/src/modules/expenses/expense-created-hooks.service.ts`
  (`reconcileNotificationStub`), `anomaly/anomaly-detectors.service.ts` (`detectPossibleMerge`),
  `import-bank/import-bank-dedup.service.ts` (`flagPossibleMerges`), `anomaly/anomaly-helpers.util.ts`
  (`expensePayee`, `DUP_DAY_MS`)
- Merge UI: `apps/mobile/app/expense/merge.tsx`; endpoint `POST /expenses/merge`

## Key concepts

**The allow-list is per app, not per notification.** 43 bank packages across PL/DE/AT/ES/FR/NL/UA/RU/BY,
kept in sync by hand between the Kotlin `BANK_PACKAGES` set and the JS `BANK_PACKAGES_DISPLAY`
(which adds a `country` field so the opt-in screen can group banks). Being on the list says only
that a push *may* be a spend — hence the gate below.

**Parse order.** `notificationParser/index.ts` applies the spend gate, then tries the per-bank PL
template, then falls back to `generic.ts`: amount in EU comma-decimal or Anglo dot-decimal,
currency by symbol or ISO code, merchant via language-aware connectors (`bei`, `chez`, `à`, `en`,
`bij`, `at`, `в`, `у`, `w`). `normalizeMerchantWithPLOverride` layers the PL brand map over the
generic normaliser, so a Polish brand in a German bank's push still canonicalises. **Category
resolution checks the learned rule table first**: `captureService.ts`'s `handleBankNotification()`
calls `merchantRulesStore.getRuleForMerchant(merchant)` and uses a hit unconditionally; only when
there is no rule does it fall back to the PL-only static `suggestedCategory` heuristic, and only
then does a merchant land genuinely uncategorised for
[merchant rules](merchant-category-rules.md) to learn from later. This all happens client-side,
before the expense is even written to SQLite — there is no separate server-side rule lookup for
notification capture, unlike receipt scanning (see that page's "Five automatic readers").

**`source: 'notification'`** marks a captured expense (a plain string column, no migration). It is
written offline-first through `expenseStore.addExpense` with an `externalRef` of
`notif:<sha256(package|amount|merchant|date).slice(0,16)>`, deduplicated server-side by
`@@unique([accountId, externalRef])` — which is what stops two devices on one account booking the
same push twice. That index is per account, so the client check is what stops a cross-account
duplicate: before creating a stub `captureService.ts` looks the ref up in the in-memory store AND in
SQLite across every account (`hasExpenseWithExternalRef`). Android re-delivers a push (an updated
notification, the pre-bridge replay); with only the store — which holds the current account — a
re-delivery after an account switch was booked again in the other account (ABA-935).

**The description is the merchant alone** (`description.ts`, `capturedExpenseDescription`); with no parsed merchant it is the localized source label `expenseDetail.sourceNotification` („Autozapis” / „Auto-captured”). It used to be `${merchant} (auto-captured)` in English in every language, which the one-line list row truncated to „Sklep Osiedlowy (aut…” and which only repeated the row's own source badge (ABA-695). Old rows keep the old text: it is user-editable, so there is no backfill.

**Two tiers of reconciliation** against the same charge arriving by another route. Both use one
payee predicate — `expensePayee()` (merchant, else description, lowercased and trimmed) plus
`DUP_DAY_MS` — shared with the `duplicate_charge` anomaly detector.

- **Tier 1, same currency (`P`) — automatic.** On the server, when a non-notification expense is
  created, `reconcileNotificationStub` soft-deletes a matching notification stub (same amount,
  currency, payee, date ±1 day). On the client, `contentMatch.ts` checks a parsed push against local
  expenses and skips the create entirely — skipping on the client avoids a row the server would
  then have to delete. `@@index([accountId, source])` keeps the stub lookup cheap.
  The server covers the other order too (ABA-1119): a push created AFTER the purchase was recorded
  (receipt, import, manual, voice, bot text) is folded into that record by `absorbLatePush`, on the
  exact payee only. It runs before `checkExpense`, so no alert is raised.
- **Tier 2, different currency (`Q`) — suggest only.** A card charge booked in the merchant's
  currency by the push and in the settlement currency by the import cannot be auto-matched on
  amount. `detectPossibleMerge` inserts a `possible_merge` alert; the bank-import preview marks
  such rows `possibleMerge` without changing import or skip counts. Only `POST /expenses/merge`
  mutates — gap-filling fields, unioning tags, carrying the project link, soft-deleting the loser
  and bumping `syncVersion` on both rows.

## Invariants

**A push must look like a spend, not merely contain a number and a currency.** Without the gate, a
Revolut crypto price alert ("…up 5.32% in the past 2 hours. It's now $59,123.45") was booked as
**5.32 USD** with merchant "The Past 2 Hours. It's Now" — the percentage read as the amount, `$` as
the currency, the Dutch/German `in <x>` connector as the payee. Eight such rows reached production
in one account. `looksLikeSpendNotification` requires spend wording in one of the nine languages
**or** an explicit debit sign on the amount; `isDeclined` rejects declined/rejected/insufficient-
funds outright. The keyword list deliberately includes every keyword a per-bank template anchors
on, so the gate never rejects a push a template was written for.

**The gate applies to BOTH parse paths, and percentages are masked before any amount match.** Six of
the templates (Pekao, Santander, Alior, BNP, Credit Agricole, Nest) use the bare
`AMOUNT_PATTERN_PL`, which matches any decimal — a loan ad's "RRSO 8,99%" was just as capturable.
`maskPercentages` applies to the **amount** lookup only; currency and merchant still read the
original text.

**An unsupported currency yields no expense, never a wrong-currency one.** CHF and CZK are detected
and dropped with a `console.warn`. CHF is not in the `Currency` union, so Swiss captures are skipped
until it is. `DETECTABLE_UNSUPPORTED` stays that short on purpose: ASCII codes are word-bounded now
(so `Br` no longer matches the "br" in "brutto" → BYN), but the list was kept narrow rather than
re-audited for NOK/SEK/RON.

**`SYMBOL_TO_ISO` needs the ISO codes as keys, not only the symbols.** It once had `€` but not
`EUR`, so every "12,34 EUR" push from a non-Polish bank was dropped as "no currency detected".

**Emit with `reactContext.emitDeviceEvent`.** Under RN 0.81 New Architecture,
`getJSModule(RCTDeviceEventEmitter).emit()` is silently swallowed — it was wrapped in an empty
`catch`, so events never reached JS and nothing logged. When the React context is not ready, the
service parks the event in a one-slot `pendingEvent` and `NotificationCaptureModule.init` flushes it.

**Subscribe on mount, not after auth.** `useBankNotificationCapture` runs with empty deps. Gating it
on `isAuthenticated`/`fontsLoaded`/`!isInitializing` meant a push arriving during boot was emitted
before JS had a listener and was dropped. Safe because Kotlin checks the SharedPreferences enable
flag before forwarding anything, and the handler returns early when auth is not ready.

**The native module is a legacy Old-Arch `ReactContextBaseJavaModule`, not a TurboModule.** Codegen
paths overflow Windows' 260-char MAX_PATH on the local toolchain — the same reason the keyboard
module was removed.

**PKO BP card debits say "Obciążenie kartą", not "Płatność"** — the template's `amountRegex` must
keep `Obci[ąa][żz]enie(?:\s+karty?)?`.

**Reconciliation order on the server is load-bearing.** `reconcileNotificationStub` must run before
the fire-and-forget `checkExpense`, so the stub it deletes is never a `duplicate_charge` candidate.
Only notification stubs are ever deletion candidates; two genuine non-notification expenses are
never deleted by Tier 1.

**One record absorbs one push (ABA-1119).** `absorbLatePush` counts the other pushes of the same purchase,
removed or live, against the matching records; with none left over the push stays and only the alert is
raised. Without the count a second real purchase of the same amount in the same shop would vanish.
Private, planned, split-receivable and encrypted records never absorb.

**The phone checks for a match twice (ABA-1119).** The rules load and the GPS fix (up to 4 s) sit between
the first check and the insert, long enough for the receipt of that purchase to be saved. The second
check reads SQLite too (the store may be empty after a cold start) and the store last, with no `await`
before `addExpense`.

**A receipt scanned AFTER the push is never reconciled silently — it is offered as a merge (ABA-625).**
`onExpenseCreated` skips Tier 1 for `source: 'ocr'`, and `detectDuplicateCharge` pairs a
`notification` row with an `ocr` row through `pickPushReceiptCounterpart`
(`anomaly-helpers.util.ts`): a loose payee match (`payeesLooselyMatch` — diacritics folded, a
significant token of one label inside the other, legal-form/city words ignored) wins, else a SINGLE
counterpart on amount + currency + ±1 day alone. Before this, the ABA-568 `suggestMerge` branch was
unreachable for pushes: with an exact payee Tier 1 had already deleted the stub on the same
predicate, and without one (the usual case — a push says `ZABKA Z5712 WARSZAWA`, OCR says `Żabka`)
nothing matched and both rows stayed with no alert. The loose rule applies to this pair and, without
the amount-only fallback, to manual ↔ receipt (below); every other pair keeps exact-payee `P`, so two
manual rows are never flagged on amount alone.

**A user-entered row and its receipt are paired loosely too, but never on amount alone (ABA-743).**
"User-entered" is `USER_ENTERED_SOURCES`: `manual`, `voice` and bot text (`telegram`/`whatsapp`/`slack`) —
a bot's receipt photo is `ocr`, its text message is the bot's own source.

A user types `Netto`, the receipt prints `Netto nr 541`; with the exact rule the pair stayed as two
expenses with no alert. `pickManualReceiptCounterpart` pairs a user-entered row ↔ `ocr` on `payeesLooselyMatch`
only — no single-counterpart fallback, because two hand-entered purchases of one amount on one day are
common and a typed row's label is the only thing identifying it. The alert carries `suggestMerge`, so
it opens the merge screen with the receipt as the default survivor. Two manual rows keep exact `P`.

**`P` and `Q` are mutually exclusive** — same currency versus different currency — so a pair is
auto-deduplicated or suggested, never both. The `possible_merge` dedup key sorts the two ids, so it
fires once per pair regardless of which side arrived first.

**Failures are `console.warn`, never `console.error`** — the offline-first convention.

**Every capture is confirmed ([ABA-1127](https://github.com/micode-ai/ai-budget-assistant/issues/1170)).** With the app open: a message above the tab bar, a tap opens the expense. In
the background: a silent system notification (channel `capture`, data type `notification_capture`). Without the
notification permission the message waits and appears when the app is opened, with a count when there are several.
"Hide amounts" removes the amount from both.

**In the background no location is read.** The permission is foreground-only and React Native stops timers there, so
the 4 s limit in `captureCurrentLocation` would never end and the expense would wait for the app to be opened.

**A capture never opens a system dialog.** With location accuracy off, Google's "turn on" dialog used to appear over
the app on a bank push, and the expense waited for the answer. `captureCurrentLocation` allows it only with
`askPermission` or `force` (screens the user is on).

**The settings screen listens to the app state, not to focus.** Returning from the system permission screen does not
change navigation focus; without the `AppState` listener the granted permission went unnoticed and capture stayed off.

**The offer and the notification-permission question never appear together.** Both go through `askAfterExpense`: capture
first, the permission on a later expense. The offer is made once per user, on Android, to someone who can edit, does not use
capture yet and whose currency belongs to a covered country (PLN, EUR, UAH, RUB, BYN). Telemetry flow
`notification_capture`: `started` = offered, `completed` = turned on by someone who was offered it.

## Known gaps

- `BIND_NOTIFICATION_LISTENER_SERVICE` is a sensitive Play permission requiring justification, and
  can delay review.
- The two allow-lists are synchronised by hand; nothing checks they match.
- CHF is unsupported until added to the `Currency` union and `SUPPORTED_CURRENCIES`.
- The push ↔ receipt single-counterpart fallback can pair two genuinely different purchases of the
  same amount within a day. Accepted because it only ever produces a suggestion the user confirms.
- The scan-time duplicate banner (`withDuplicateInfo`, see `receipt-duplicate-warning.md`) matches a
  push or imported row loosely since ABA-630 and offers the merge before saving; the post-save alert
  remains the fallback when the box is left unticked or the create was retried offline.
- `contentMatch.ts` (client skip of a push that arrives after a receipt) is still exact-payee; a
  push it lets through is caught by the server's loose pairing instead, as a suggestion.

- **Only the latest push survives a dead process.** While the app is not running, the native listener keeps one
  pending event (`pendingEvent`); an earlier one of the same period is lost. The kept one is recorded and shown at the next start.

## History

ABA-294 (the listener and the PL templates — merchant-rule category resolution shipped here too,
client-side) · ABA-295 (multi-country allow-list, generic parser) ·
ABA-296 (two-tier dedup, `POST /expenses/merge`) · ABA-297 (New-Arch emission, subscribe-on-mount,
PKO template) · ABA-387 (the spend gate, percentage masking, the `EUR` and `brutto` fixes) · ABA-597
(documentation-only: this page previously understated the category resolution above, found while
investigating why merchant rules weren't yet applied at receipt-scan time) · ABA-625 (receipt scans
are paired loosely with pushes and offered as a merge; Tier 1 no longer runs for `ocr`). · [ABA-743](https://github.com/micode-ai/ai-budget-assistant/issues/781) (a hand-entered row ↔ its receipt: loose payee, never amount alone, merge offered). · ABA-695 (the description drops the English `(auto-captured)` suffix: merchant alone, else the localized source label) · ABA-1119 (a push after the receipt is folded in by the server; the phone re-checks before the insert) · [ABA-1127](https://github.com/micode-ai/ai-budget-assistant/issues/1170) (the offer after a saved expense, the confirmation, the return from the system settings)
