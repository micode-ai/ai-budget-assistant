# Utility bill readings

*Hub: [api](../api.md) · related: [installment-plans](installment-plans.md), [vehicle-fuel-log](vehicle-fuel-log.md), [display-currency-conversion](display-currency-conversion.md)*

## What this is

A typed side-record on an expense, like the fuel log: the consumption on a utility bill (kWh, m³, GJ) for
electricity, gas, water or heating. It answers "is the bill higher because I used more, or because the price rose".

Since ABA-1083 the numbers can be read from the bill itself (PDF or photo), every charge is kept with the
reading, and the AI chat answers questions from it.

## Entry points

- `apps/api/src/modules/utilities/` — `utilities.service.ts`, `utilities.controller.ts`, pure `utility-stats.util.ts`
- Schema: `UtilityReading` (migration `20261126110000_utility_readings`)
- Shared types: `packages/shared-types/src/entities/utility.ts`
- Tests: `utility-stats.util.spec.ts`, `utilities.service.spec.ts`
- Mobile: `app/utilities/index.tsx` (header registered in `app/_layout.tsx`), `src/services/utilities.api.ts`, `src/components/utilities/UtilityReadingSection.tsx` (the reading form on the expense detail screen `app/expense/[id].tsx` and the desktop `ExpenseDialog`; hidden for viewers when there is no reading); reached from the Settings reference list. User docs: `user_docs/<lang>/11-settings.md`, section *Utilities*

- Cost by service: `service-cost.service.ts` (`GET /utilities/costs`), pure `common/utils/service-payments.ts` (`serviceCosts`) and `common/utils/detect-service.ts` (`detectService`), both tested; mobile `ServiceCostsCard.tsx`, `BillServicePicker.tsx` + `useServiceCosts.ts`, on the Utilities screen and in Analytics (phone and desktop)
- Document reading: `utility-document.service.ts` (the call), `utility-document.util.ts` (prompt, schema, `normalizeUtilityDocument`, `normalizeBillDetails`)
- Chat: `get_utility_bills` → `ai/services/ai-utility-tools.service.ts` → `UtilitiesService.getBills`, `utility-bills.util.ts` (`compareUtilityBills`)
- Mobile: `BillReader.tsx`, `BillPeriodFields.tsx`, `BillBreakdown.tsx` in `src/components/utilities/`; the first two sit inside `UtilityReadingFields`, so create, edit and the reading sheet all have them

## Key concepts

**Reading a bill.** `POST /utilities/read-document` takes an attached document's id, `receipt: true` (the
scan saved with the expense, every part of it) or a file, stores nothing and
costs one AI request (`utility_doc`). A text PDF goes to the model as text, a scan or photo as pictures. The
schema also returns the rows of a payment schedule (`payment_plan`): the [payment plan](installment-plans.md) form
fills itself from them, and the reading form points there.

**From the Telegram bot.** The receipt scan returns `documentKind` (`utility_bill`, `payment_plan` or null) in the
same model call, so a shop receipt costs nothing more. Only those two kinds are read a second time
(`common/bot-receipt-utility.ts`, one `utility_doc` request, refunded when the read fails). A bill's consumption is
shown on the card and written after "Add expense"; a schedule is offered as a [payment plan](installment-plans.md).

**A bill the user already recorded (ABA-1087).** The receipt duplicate rule looks one day around the printed date,
but a bill is dated when issued and the expense when paid. `findTwin` looks from 3 days before the issue date to 45
days past the due date for the same amount and currency, whatever the source (repeats and scans included), and the
bot offers to put the consumption and the file on that expense instead of creating a second one.

**A bill that is not paid yet (ABA-1088)** is not spend. When its due date is today or later the bot offers
**Schedule the payment** first: `scheduleBill` creates a [payment plan](installment-plans.md) of one payment, or
uses a pending payment of the same amount within 10 days of the due date. The consumption and the file wait in
`InstallmentPaymentBill` and move to the expense when the payment is marked paid (`PaymentBillService`).
`isPlanned` was not used: it belongs to purchase requests, has no reminder and no way to mark it paid on desktop.

**Cost by service (ABA-1089).** The unit-price statistics need a consumption, so an advance payment was missing
from them. `getCosts` covers the last 12 months by the month of payment: expenses with a reading, expenses tied to a
service plan, plan payments marked paid with no expense, and other bills in `billsAndUtilities` as `other`.

**Which service (ABA-1091).** An expense goes under the first that is known: the user's choice for it
(`BillServiceRule`, key `e:<expense id>`), its reading's kind, the plan it pays, the user's choice for the supplier
(key `p:<normalized supplier>`), its name (`detectService`), and `other` when it is in `billsAndUtilities`. So a phone
or rent expense filed in the family's own category is counted. `none` means "not a bill": the expense is listed in
`ignored`, from where it can be put back. `PUT /utilities/bill-service` writes both keys; the newest answer wins for
the supplier, and an older answer for a single expense stays.

**What is kept.** Period, meter readings and `fixedCost` are columns; the seller, tariff, contract end and every
charge (`group`, `basis`, net unit price, gross) are the `bill` JSON. The model copies lines, the server adds
them up: `chargesComplete` says whether they reach the printed total.

**Unit price.** `(amount − fixedCost) / consumption` when the fixed part is known, else the whole bill per unit.
A small bill divided whole makes electricity look dearer exactly when less was used.

**Month.** A bill counts in the month its period is centred on, else in the expense's month: a November bill is
often paid in January.

**Why a bill changed.** `compareUtilityBills` splits the difference of the two latest bills into use, price and
fixed charges that add up. The model words it and never computes.

`PUT /utilities/readings/:expenseId` stores consumption and a derived `unitPrice` (in the
expense's own currency). `GET /utilities/summary` buckets by calendar month per kind, converts cost to the
caller's `currencyCode`, and returns the unit price per month, a year-over-year comparison once a kind spans
12+ months, and a `priceNudge` when the latest month's unit price is more than 10% above the mean of the
three months before it (needs two priced months). A property label is a free-text string; the summary lists them
and can filter by one.

## Invariants

- **Outside the bills category `detectService` accepts only a supplier, an unambiguous phrase or the whole name.** Common words ("woda", "telefon", "gas") count inside the category only, or groceries and fuel become bills.
- **A choice is not remembered for the supplier when the expense is private, encrypted, or a bank notification without a merchant**: the key would show the text to other members, or be the same for every notification.
- **The cost statistics count a payment once.** A plan payment without an expense is dropped when a recorded expense matches it (the plan's match window), and that expense goes under the plan's service. A reading's own kind wins over the plan's.
- **With a property chosen, plain bills are left out**: they name no property.
- **Nothing read from a document is saved without the user**, and the file leaves for the model only on a tap.
- **A failed second read never costs the user the receipt**: at the AI limit, in an encrypted account or on an error the bot says the consumption was not read and still offers the expense.
- **The customer's name, address and account numbers are never stored or logged**: the schema has no field for them, and `normalizeBillDetails` drops unknown fields from what the client sends back.
- **A fixed part is summed only when every fixed line has a price**, and is dropped when the document is in another currency than the expense.
- **Prices with and without fixed charges are never compared** (nudge, year over year, chat): the difference would read as a price rise.
- **An older app sends no bill details, and absent keeps what is stored**; `null` clears.
- **`bill` is hidden from other members on a private expense**, and chat results leave private expenses out (they are cached per account).
- **Documents are refused from `encryptionTier` 1**, where the seller is ciphertext.
- **Saving or removing a reading bumps the chat cache version.**

- Every query filters by `accountId`; the expense id is accepted as PK or `clientId` and the RESOLVED PK is written.
- Display currency comes from the controller, never a row; an unknown-rate cost is excluded and flags `fxApproximate`.
- **Consumption is summed per kind AND unit**: a gas supplier that moves from m³ to kWh gets a second card, never a mixed total.
- Planned expenses are not spend and are excluded from the summary.
- Writes sit behind `ViewerBlockGuard`.

## Known gaps

The app's own receipt scanner still uses the one-day rule for bills. An expense entered with another amount is not recognised as the same bill.
A reading typed on the create form is saved once the expense reaches the server and is not queued offline (ABA-1082). A bill longer than a month counts whole in its middle month. On the create form the read file is not attached to the expense. No desktop-web layout of the summary screen,
no chart library (the screen draws bars from plain views). WhatsApp and Slack still treat a bill as a plain receipt.
In Telegram only the first photo of a bill sent in several photos is read for consumption.

## History

[ABA-1089](https://github.com/micode-ai/ai-budget-assistant/issues/1132) — cost by service, with a card in Analytics.
[ABA-1091](https://github.com/micode-ai/ai-budget-assistant/issues/1134) — the service is read from the name, the bills are listed, and a user can correct them.

[ABA-1088](https://github.com/micode-ai/ai-budget-assistant/issues/1131) — an unpaid bill sent to the bot becomes a scheduled payment.

[ABA-1087](https://github.com/micode-ai/ai-budget-assistant/issues/1130) — the bot recognises a bill that is already an expense.

[ABA-1086](https://github.com/micode-ai/ai-budget-assistant/issues/1129) — the Telegram bot reads bills and schedules; the app can read the saved receipt.

[ABA-1085](https://github.com/micode-ai/ai-budget-assistant/issues/1128) — payment plans on the Utilities screen; units kept apart.

[ABA-1083](https://github.com/micode-ai/ai-budget-assistant/issues/1126) — bills read from a document, charges kept, chat answers.

[ABA-849](https://github.com/micode-ai/ai-budget-assistant/issues/887) — first pass.
