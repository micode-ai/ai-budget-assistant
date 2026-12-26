# Share to capture

## What this is
"Share → AI Budget" from any Android app (gallery, Gmail, a bank or store app) turns each shared
image or PDF into an expense: the app opens straight on the existing receipt confirm card,
pre-filled by OCR, and the user taps Save. Several files are a queue — one card after another,
"Receipt 2 of 5". Android only. A bank statement shared the same way opens the import preview instead (see below). Spec: `docs/superpowers/specs/2026-09-26-share-to-capture-design.md`.

## Entry points
- Native: `apps/mobile/android/app/src/main/java/com/budget/assistant/share/ShareIntakeModule.kt`
  (+ `ShareIntakePackage.kt`, registered by hand in `MainApplication.kt`); `MainActivity` hands
  `onCreate`/`onNewIntent` intents to `ShareIntakeModule.handleIntent`; two `intent-filter`s
  (`SEND`, `SEND_MULTIPLE` × `image/*`, `application/pdf` and the statement types) in `AndroidManifest.xml`.
- JS bridge: `apps/mobile/src/services/shareIntake/` — real on Android, no-op on iOS/web.
- Queue: pure `src/features/share-intake/shareIntakeQueue.ts`; in-memory
  `src/stores/shareIntakeStore.ts`; navigation rule `shareIntakeGate.ts`; `sharedFileKind.ts`.
- Root hook: `src/hooks/useShareIntake.ts` (composed in `app/_layout.tsx`).
- Screen: `app/expense/receipt.tsx?source=share` → `ReceiptExpenseView` `shareMode`;
  `useReceiptScanner.processSharedFile`; `useReceiptSave`'s `queue` param.
- Copy: `shareIntake.*` in all 11 locales; user docs `user_docs/*/04-voice-and-receipt.md`.

## Key concepts
**Files are copied natively, at once.** The read grant on a foreign `content://` URI is
temporary, so `ShareIntakeModule` copies every stream into `cacheDir/shared-intake/` before
anything else and JS only ever sees `file://` URIs. Limits are enforced there too (10 files,
PDF ≤ 10 MB, image ≤ 25 MB); what does not fit is counted as `droppedCount` and reported once.

**Cold vs warm delivery.** A share that arrives before JS listens is held and read by
`getInitialShare()` (also re-read on every `AppState → active`); a warm share is emitted as
`ShareIntakeReceived` via `emitDeviceEvent`.

**One queue run.** `ShareQueue` keeps finished files before `index` so the title can say
"n of N"; advancing past the last file collapses it to `EMPTY_QUEUE`. A new share while the
screen is open appends to the running queue.

**The scan is the ordinary receipt scan.** `processSharedFile` routes to the scanner's existing
image or PDF path, so downscaling, the ABA-603 duplicate pre-check and `POST /ai/scan-receipt`
all apply unchanged. The server has no share-specific code.

## Shared text (ABA-719)
A plain text shared from SMS / e-mail / a messenger (`text/plain`, stream-less `EXTRA_TEXT`, capped at
4000 chars natively) arrives as `texts` in the same payload and is held in `shareIntakeStore.texts`.
`useShareIntake` drains it through the same `decideShareNavigation` gate (viewer blocked), then
`openSharedText`: `classifySharedText` (`features/share-intake/sharedTextCapture.ts`) runs the
notification parser's spend gate — a non-spend text gets an alert, never a form; a parsed text prefills
`/expense/new`; a long (> 1000 chars, e-mail body) or unparsed spend-like text goes to `api.parseExpense`;
an AI failure still opens the form with the text as description. The form saves with source
`notification` and a `notif:` `externalRef`, so the client content-dedup and the server's
`reconcileNotificationStub` cover it unchanged. Nothing is auto-saved. Only the first queued text opens.

## A failed scan keeps the file (ABA-1046)

`useReceiptScanner().failedFile` holds what could not be read: one image, a PDF, or every part of a long
receipt. It covers the share queue, in-app camera / gallery / PDF and the desktop dialog. "Enter manually"
opens the create form with it: `manualAttachment.ts` (one in-memory slot, the route carries only
`attachmentId`), `keepAttachment.ts`, `encodeAttachment.ts`, `components/expenses/create/AttachedReceiptPreview.tsx`.
The save goes through the ordinary `addExpense`, so the row shows up in the [receipt vault](receipt-vault.md).
## Bank statements

CSV, XLSX, OFX and QFX are accepted natively (5 MB, `MAX_STATEMENT_BYTES`), including when sent as
`application/octet-stream`; the extension decides, and the native module appends one from the MIME
type when the name has none. Such a file never enters the receipt queue: it goes to
`shareIntakeStore.statement`, `useShareIntake` opens `/settings/import?source=share`, and the hub takes
the file once and calls `previewStatement`, the same path as the picker and the
[desktop drop](desktop-file-drop.md). Parsing, suggestions and dedup are the ordinary
[import](bank-statement-import.md). A single shared PDF gets a **Bank statement** button in the chooser;
the device does not try to detect one.

- One statement per share. Extra statements, and a statement shared together with images or PDFs, are
  deleted and counted as skipped, so two screens never compete to open.
- A viewer is blocked. Nothing is saved before the preview is confirmed.
- The route carries only `source=share`, never the file URI.
- The cache copy is not deleted after the hand-off: a mapper, consent or password step sends the file
  again. The 24 h purge removes it.

## Receipts, attach or promo leaflet

A share of images or a PDF no longer goes straight to the receipt screen: `useShareIntake` first asks
**Receipts / Attach to a transaction / Promo leaflet** (plus **Bank statement** for a single PDF). A viewer cannot create or change anything, so a
viewer reaches the chooser with only **Promo leaflet** (reading a leaflet is allowed for viewers). Choosing
Receipts continues exactly as above. Choosing Promo leaflet hands the files to `/leaflets` through
`shareIntakeStore.takeFiles`, which empties the store; the leaflet flow then owns the cache copies and
deletes them once read or on cancel/failure (the images are never kept — see
[gazetka-match](gazetka-match.md)). Cancelling the chooser also deletes the copies. The text-share path
is unchanged.

## Attach to a transaction

For a file that belongs to a payment already recorded. `shareIntakeStore.handOffToAttach` →
`app/attach/index.tsx` → `components/attach/AttachSharedFileScreen`, state in `hooks/useAttachSharedFile.ts`,
pure list and search in `features/share-intake/attachTargets.ts`. It lists the account's expenses and the
viewer's own incomes, and uploads through the [expense](expense-documents.md) /
[income](income-documents.md) document endpoints, so their type, size and count caps apply. No model
reads the file, so the user finds the row by search. All files of one share go to one transaction.

## Invariants

- **The chooser is `showInAppDialog`, not an alert** — an Android alert keeps three buttons and silently
  drops the fourth. It closes only by a button, since a stray tap would discard the files.
- **The attach screen deletes a cache copy only after its upload succeeded, or on leaving.** Documents
  have no offline queue, so a failed upload must leave the files there for a retry. A viewer account on
  that screen keeps the account switcher for the same reason.
- **A file over the document cap (5 MB; share intake takes PDFs up to 10) is skipped, not a stop** — it
  would otherwise block the files behind it for every transaction.
- **It loads through `hydrateTransactions`**, never both stores in parallel (one SQLite connection).

- **The route never carries a file URI** — a deep link could otherwise name a file to upload.
- **A file from the share cache is copied before the queue advances** (`keepAttachment`): the cache is
  purged after 24 h, an expense draft lives 7 days. A failed copy keeps the original undeleted.
- **The form never saves without its file silently** — an unreadable or lost file asks first. A draft
  that could not keep the file (web) records `uris: []` so the resumed form says so.
- **A PDF attached at create time is resent by the offline retry** with its mime type
  (`unackedReceiptFields`), like an image.
- The leaflet hand-off goes through `takeFiles` only, never by leaving files in the queue — a leftover
  head would re-scan as a receipt on the next share. Every exit of the leaflet flow deletes its cache copies.
- No `/*` inside a Kotlin comment in `ShareIntakeModule.kt` (or any `.kt`): Kotlin comments NEST, so a KDoc saying `text/*` opened a comment that ran to the end of the file and broke the 1.38.0 release build. Nothing before the release workflow compiles Kotlin — typecheck, lint and jest never see it — so a native change needs `./gradlew :app:compileReleaseKotlin` locally before it ships.
- **Navigate only through `decideShareNavigation`** — it waits for the same `coldStartGateReady`
  as the notification and trip-invite flushes (earlier navigation wedges expo-router on a black
  screen) and for `firstRunStore.seen` (never cover first-run onboarding); it blocks a viewer.
- **`screenOpen` keeps the root hook idle while the receipt screen shows a queue** — both react
  to `pendingNavigation`, and effect order is not guaranteed; without it a warm share could push
  a second copy of the route. Do not replace it with `usePathname()` in RootNavigator.
- **Every exit from a queued file goes through the queue** — Save/Next, the last Done, Skip,
  Enter manually, a declined duplicate. Each advances and deletes the cache copy. Leaving the
  saved file as the head once made the next share re-scan an already saved receipt.
- **A 403 stops the whole run** (every remaining file would fail the same way) and opens the
  paywall; other errors offer Skip / Enter manually per file.
- **Warm events use `emitDeviceEvent`**, never `getJSModule(...).emit()` (swallowed under New
  Architecture). The module is legacy Old-Arch with no codegen (Windows MAX_PATH).
- **A SEND intent is handled only on a fresh launch** — `MainActivity` skips it when there is
  saved state or `FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY`: a share-started task keeps the SEND
  intent as its root, and after process death Android recreates the Activity from it, which
  re-queued receipts already saved.
- **Nothing is emitted before JS asks** — the module exists from bundle evaluation, long before
  the root hook subscribes; until the first `getInitialShare()` (`jsReady`) payloads are held,
  and several held shares are merged, never overwritten.
- **Only a foreign `content://` URI is copied** — a `file://` or our own provider could point
  at this app's private storage and get it uploaded for OCR. Typed parcelable getters are used
  only on SDK 34+ (Android 13 bug, same gate as `IntentCompat`).
- **Scans wait while the screen is not focused** (`paused`), so the next file's alerts never pop
  over the manual form; "Edit" takes the file off the queue; "Scan again" re-scans the head
  explicitly; "Open" from the duplicate prompt discards the run and `router.replace`s.
- **Back gesture / hardware back discard the rest** (`beforeRemove`) — only ✕ asks first.
- **A share where every file is dropped is reported by the root hook** (`shouldAnnounceDropped`),
  since no screen opens to report it.
- **The confirm screen shows the target account** with the `AccountSwitcher`.
- **The queue is in-memory by design** and reset on sign-out; process death loses it (saved
  expenses stay). `purgeStale(24h)` on launch removes leftover copies.

## Known gaps
- Statement sharing has no device verification: which MIME types the bank apps really send is unknown.
- The `application/octet-stream` filter lists the app in the share sheet for unrelated binary files,
  which are then reported as skipped. Removing that line loses the banks that send statements so.
- Attach: no Telegram path, no ranking by the invoice's amount or date, no offline queue, no device check yet.
- A draft resumed on web does not get the file back; it says the file is gone.
- Income receipt and group expense scans have no "Enter manually" hand-off.
- The failed-scan hand-off has no device verification yet.
- A kept copy whose expense is never saved stays in the app cache until the OS clears it.
- No iOS (not possible without a native share extension) and no web (Web Share Target needs a
  service worker, which the web build deliberately lacks).
- Background save and multi-photo long receipts are out of scope. Text sharing (ABA-719) has no device verification yet.
- The native part has no automated test; it is verified on a device (checklist in the plan,
  `docs/superpowers/plans/2026-09-26-share-to-capture.md`, Task 8).

## History
[ABA-1054](https://github.com/micode-ai/ai-budget-assistant/issues/1097) — share a statement file into import.
[ABA-1048](https://github.com/micode-ai/ai-budget-assistant/issues/1091) — attach a shared file to an existing expense or income (idea `attach-shared-file-to-existing-transaction`).
[ABA-1046](https://github.com/micode-ai/ai-budget-assistant/issues/1089) — a failed scan keeps its file into the manual form.
[ABA-719](https://github.com/micode-ai/ai-budget-assistant/issues/756) — shared text → prefilled create form.
[ABA-607](https://github.com/micode-ai/ai-budget-assistant/issues/631) — share-to-capture (2026-09-26); spec `docs/superpowers/specs/2026-09-26-share-to-capture-design.md`.
