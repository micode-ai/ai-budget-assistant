# Editing an expense or income after the fact

*Hub: [mobile-app](../mobile-app.md) · related: [expenses-service](expenses-service.md),
[bank-notification-capture](bank-notification-capture.md),
[mobile-screen-decompositions](mobile-screen-decompositions.md)*

## What this is

Three edits on an existing transaction that do not go through the ordinary field update: linking it
to a project, changing its currency, and pulling line items out of a receipt attached after the
expense was created. Also the full-screen receipt viewer with zoom, shared by the expense detail and
the scan confirm card.

## Entry points

- `apps/mobile/src/components/expenses/detail/ExpenseDetailsCard.tsx` — edit form (amount +
  currency chip, project picker), shared by `app/expense/[id].tsx` and desktop `ExpenseDialog`
- `apps/mobile/src/components/income/detail/IncomeDetailsCard.tsx` — the income equivalent
- `apps/mobile/src/components/expenses/detail/ReceiptSection.tsx` — "Extract items"
- `apps/mobile/src/components/expenses/detail/ExpenseItemsSection.tsx`
- `apps/mobile/src/components/receipt/ReceiptImageViewer.tsx` (phone) /
  `ReceiptImageViewer.web.tsx` (web) — the zoomable viewer, opened from `ReceiptSection` and from
  the preview on `apps/mobile/src/components/receipt/ReceiptConfirmCard.tsx`
- `apps/mobile/src/features/receipt/receiptZoom.ts` — the zoom/pan math, tested in
  `apps/mobile/src/features/receipt/__tests__/receiptZoom.test.ts`
- `expenseStore.setExpenseProject`, `apps/mobile/src/db/projectRepository.ts`
  (`addExpenseToProject` / `removeExpenseFromProject`)
- API: `ExpensesService.create` / `update` (the `projectId` branches),
  `ExpenseCrossAccountService.mergeExpenses`

## Key concepts

**The project link is a join row, not a column.** An expense's `projectId` lives in the
`project_expenses` table (server: `ProjectExpense`). `expenseStore.setExpenseProject(expenseId,
projectId | null)` updates memory, the local join table, and the server through
`api.updateExpense(id, { projectId })`. Server-side, `update()` soft-deletes the existing link and
upserts the new one; an explicit `null` clears. `UpdateExpenseDto.projectId` is `string | null`.
Both the create and the edit form offer projects inside the Concerns block. "Create project" there opens
`apps/mobile/src/components/projects/CreateProjectDialog.tsx` over the form and selects the new project;
the bulk picker and the projects settings use the same dialog.

**Changing the currency relabels, it never converts.** The edit-mode amount row is
`[amount input][currency chip]`; the chip opens the `SUPPORTED_CURRENCIES` picker and the value goes
out as `currencyCode` in the ordinary update. Everything downstream already handled the field —
`updateExpenseInDb` writes `currency_code`, the DTO accepts it, the service persists it — and
`currencyCode` is in neither `ENCRYPTION_FIELDS` tier, so no re-encrypt is needed. Splits, items and
trip shares carry no currency of their own and inherit the relabel. The income detail card has the
same chip and the same rule.

**Extracting items from a receipt attached later.** `ReceiptSection`'s "Extract items" re-runs
`POST /ai/scan-receipt` (photo or PDF) over the attached receipt and applies the lines to the
existing expense. `ExpenseItemsSection` renders for any expense whose receipt has loaded
(`hasReceipt`, reported through `onReceiptLoaded`), not only `source: 'ocr'` — mirrored in the
desktop `ExpenseDialog`. One OCR request per regeneration, tracked like any scan. For a receipt
stored in several photos ([long-receipt](long-receipt.md)) it reads ALL parts, sent as `images`; a
failed read of the parts is an error, never "no parts" — extracting from part 1 alone would replace
the lines with a partial list.

**When the receipt arrives as a second expense instead.** An auto-captured or imported expense that
is later scanned as a separate OCR expense is offered as a merge, and `mergeExpenses` re-points the
receipt's line items onto the survivor when the survivor has none. The pairing rules (which changed
in ABA-625) are on [bank-notification-capture](bank-notification-capture.md); the alert routing is
the shared `isMergeableDuplicate` / `alertAction` / `mergeTargets` in
`apps/mobile/src/features/dashboard/attentionActions.ts`. Expense rows show an origin badge for
`import` and `notification` sources (`ExpenseListItem`, desktop `TransactionTable`).

**The receipt viewer zooms.** Tapping the receipt thumbnail (or "View image") on the expense
detail, or the small preview on the scan confirm card, opens `ReceiptImageViewer` (`{ visible, uri,
onClose }`). On the phone: pinch from 1× (fit) up to 5×, double-tap toggles fit and 2.5× around
the tap point, one-finger pan when zoomed, built on `react-native-gesture-handler` +
`react-native-reanimated` with no new dependency. On web (component-level `.web.tsx` split): the
mouse wheel zooms around the cursor, drag pans, double-click toggles, a touch double-tap and a
two-finger pinch work on touch screens, and corner buttons zoom in, out and back to fit. PDFs keep
their old behaviour (share/open) in both places. All the arithmetic — fit size, scale clamp, edge
clamp, zoom around a point, the double-tap toggle, the wheel step — lives in the pure
`receiptZoom.ts`, whose functions are `'worklet'`s so the phone runs them on the UI thread inside
gesture callbacks; there is no component renderer in this repo, so that module carries the tests.

## The edit form ([ABA-1081](https://github.com/micode-ai/ai-budget-assistant/issues/1124))

`ExpenseDetailsCard` owns the drafts and the save; `ExpenseEditForm.tsx` next to it is only the view,
so the phone screen and the desktop dialog get the same form. Children, pet, car and project are one
block of chips (`ConcernsBlock.tsx`). Whatever the expense lacks is a chip in the "Add" row. The car,
pet and utility fields live in `CostFields.tsx` and their state in `useVehicleCostDraft`,
`usePetCostDraft` and `useUtilityReadingDraft` (all in `apps/mobile/src/hooks/`), shared with the
view-mode sections, which stay on the screen outside edit mode.

**The create form is built from the same parts ([ABA-1082](https://github.com/micode-ai/ai-budget-assistant/issues/1125)):**
`apps/mobile/src/components/expenses/form/FormParts.tsx` (amount, main rows, location row, "Add" row)
plus `ConcernsBlock`. It keeps the frequent-category chips instead of the row, because a category is
chosen on nearly every new expense. The place picker is a sheet, `form/LocationPickerSheet.tsx`, not a
route: a desktop dialog is an RN `Modal` and covers any route pushed under it.

## Invariants

**Nothing inside the form pushes a route.** The desktop detail is an RN `Modal`: a page opened from it
lands underneath. "Create project" did exactly that (ABA-1118); there is no `projects/new` route any more.

**Tags go inside the ordinary update** (`updateExpense(id, { tagIds })`, the whole set) and only when
touched. How a removal survives being offline: [tags](tags.md).

**Nothing in the edit form writes before Save.** Car, pet, reading and location used to write at once
beside a visible Cancel. Documents are the one exception: a file uploads when picked.

**On a new expense the online links wait for the server create.** `attachNewExpenseLinks` runs after
the form has closed: car, pet and reading 404 until `POST /expenses` lands, so it waits
(`waitForServerCreate`) and then writes to the server id. They are not queued offline, so whatever was
not saved is named in one alert; the children are written first, since on a phone they do work offline.

**The expense update settles before the online links are saved.** The server computes a reading's
`unitPrice` from the stored amount, so a reading sent first is priced from the old one.

**An untouched link draft never writes.** A manual pet write is stored as a person's decision, so
re-saving a category rule's cost would detach it from the rule.

**A link that failed to load is not "none".** Its chips are disabled and a retry line is shown;
only a 404 (an expense the server has not received) counts as no link.

**A failed link save keeps the form open.** The draft stays for a retry, and one alert names every part
that was not saved, because the web dialog shows only the latest alert.

**The viewer never lets the receipt leave the screen and always opens at fit.** Scale is clamped
to 1×–5×, and translation is clamped per axis so the scaled image never shows empty space beside
it (an axis narrower than the screen stays centred). The zoomable surface is mounted only while
the viewer is visible and keyed on the uri, so reopening — or a new image — starts from fit with
fresh state; do not hoist the zoom state above that mount.

**Zoom is a transform over the same bitmap.** The viewer renders the file URI the screen already
holds (the materialized receipt, or the downscaled scan copy), laid out at screen size with
`contain`, and scales it with a transform — it never decodes a larger bitmap or builds a `data:`
URL ([receipt-image-memory](receipt-image-memory.md)). The price is that 5× magnifies a stored
800px-wide copy, not the original photo.

**The phone viewer has its own `GestureHandlerRootView` inside the `Modal`.** On Android the
app-level root does not reach the modal window, and without it no gesture fires. The close button
and the web corner buttons are offset by the safe-area insets; the modal is
`statusBarTranslucent`/`navigationBarTranslucent`, so without the insets they would sit under the
system bars.

**On web, a touch double-tap toggles the zoom exactly once.** The web viewer detects a touch
double-tap from pointer events, but Chrome Android and iOS Safari may also fire `dblclick`, which
would zoom straight back out. `shouldHandleDoubleClick` in `receiptZoom.ts` drops a `dblclick` that
is touch-generated or comes within 500 ms of a touch toggle; a drag or either finger of a pinch is
never counted as a tap. The wheel is captured on the whole overlay, so the page behind never
scrolls while the viewer is open.


**Never set the project through the generic `updateExpense(id, updates)`.** The field is not a
column, and `undefined` is dropped from the JSON body, so clearing is impossible that way.

**Regeneration replaces the line items, never appends,** and asks first when the expense already
has items. Running OCR twice would otherwise duplicate every line.

**Saving or attaching a receipt image fires no anomaly check.** Attach and anomaly detection are
deliberately separate; only an expense create runs the detectors.

**A project id resolves as `id` OR `clientId`, within the account, on update as on create.** The
phone's local project id is the server's `clientId`; `update()` once matched on `id` only and
silently dropped the link for a project created on the device (ABA-626). An unknown project id
leaves the existing link alone rather than failing the edit — the project may simply not have
synced yet; an explicit `null` clears it.

## Repeat today (ABA-878)

A button on the detail screen (editors only, hidden for planned, debt and split-receivable rows)
creates a new expense dated today through `expenseStore.addExpense` and opens it in edit mode.
Logic is the pure `features/expenses/repeatExpense.ts`; contract `docs/contracts/repeat-expense.md`.

- Copies amount, currency, description, merchant, category, project and tags. Never copies receipt,
  items, splits, debt links, recurring series, location, discount/deposit or the worth-it rating.
- It is an ordinary local create with a fresh id, so the offline queue and `maybeEncrypt` on push apply unchanged.
- Not built yet: desktop shortcut, swipe action, "Frequent" strip.

## Category splits on a saved expense (ABA-885)

The detail card (`src/components/expenses/detail/ExpenseDetailsCard.tsx`, shared by the phone screen
and the desktop expense dialog) shows an existing split with a **pencil** (reopens `SplitEditor`
seeded with the current splits) and a **bin** (deletes them). Before ABA-885 only the bin existed:
the "Split Expense" button is shown only while there are no splits, so a receipt's auto-split could
not be corrected, only thrown away.

- Saving goes through `persistSplits`, which deletes and rewrites the local rows and calls
  `api.setExpenseSplits` — replace semantics, so edit and create share one path.
- Editing a split here changes only `ExpenseCategorySplit` rows. It does **not** touch the receipt's
  per-line `ExpenseItem.categoryId` and does **not** unlearn the product rules learned at save time,
  so the next scan repeats the assignment — see [receipt-category-split](receipt-category-split.md).
- **Fewer than two rows collapses the split** (`SplitEditor`'s `allowCollapse`, set only here, never on
  the create form): one row removes the split and moves the whole expense into that category through
  `updateExpense`; zero rows just removes it. Before this the editor demanded two categories, so a
  wrong two-way auto-split could not be reduced to the one correct category.
- The icons are not gated on `canEdit`; `POST`/`DELETE /expenses/:id/splits` are behind
  `ViewerBlockGuard`.

## Hand-edited receipt lines move the total (ABA-886)

Adding, editing or deleting a line in `ExpenseItemsSection` moves the expense total by that line's
delta (`receiptAfterLineEdit` in `features/expenses/itemDiscount.ts`; a line discount moves it only
by the part above the receipt discount — see [receipt-line-discounts](receipt-line-discounts.md)), and the item request carries the new total as
`expenseAmount`. The server writes the line, the amount and the split rebuild in one transaction.

- **Delta, never Σ lines.** A receipt total is net of a basket discount and includes a deposit that is
  not a line; re-summing the lines would silently drop or add exactly those amounts.
- **One transaction, not two requests.** An amount request and an item request land in either order,
  and the in-between state (lines ≠ amount) can fail `rebuildCategorySplits`' 5% tolerance gate and
  delete a receipt's category split permanently. `expenseAmount` is absolute, so a retry cannot
  double-count, and absent means the old behaviour, for older app versions.
- **Opt-in per call site** (`{ adjustAmount: true }` on the store's item actions). **Extract items**
  (`ReceiptSection`) re-reads the same receipt and must not move the total; it does not pass it.
- A budget-mirror row (`source = 'group'`) never moves, on either side, as in `update()`.
- **`totalPrice` is required by `CreateExpenseItemDto`.** Until ABA-886 the app never sent it, so every
  hand-added and every re-extracted line was rejected with a 400 and lived only in the phone's SQLite.
  Any new caller of `POST /expenses/:id/items` must send it.
- Known gaps: item writes are not queued offline (only the total is: a failed line push marks the
  expense pending); the card keeps showing local split rows after the server rebuilt them; tier-2
  amounts travel unencrypted here, as they do through `updateExpense`.

## History

ABA-379 (expense currency editable; income followed under tech-debt `income-currency-not-editable`)
· ABA-568 (receipt item regeneration, the merge suggestion, origin badges) · ABA-625 (the
suggestion's pairing rules rewritten) · receipt zoom viewer ([ABA-700](https://github.com/micode-ai/ai-budget-assistant/issues/733)). · [ABA-885](https://github.com/micode-ai/ai-budget-assistant/issues/925) (edit a saved category split, not only delete it). · [ABA-886](https://github.com/micode-ai/ai-budget-assistant/issues/926) (a hand-edited line moves the total, in one transaction with the line; `totalPrice` finally sent).
· [ABA-1081](https://github.com/micode-ai/ai-budget-assistant/issues/1124) (one Concerns block; the whole form is a draft until Save).
· [ABA-1082](https://github.com/micode-ai/ai-budget-assistant/issues/1125) (the create form on the same parts; the place picker is a sheet).
· [ABA-1118](https://github.com/micode-ai/ai-budget-assistant/issues/1160) (tags on a saved expense; "Create project" is a dialog).
