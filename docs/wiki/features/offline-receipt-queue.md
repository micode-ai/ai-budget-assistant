# Offline receipt queue

## What this is
A receipt photographed without a connection is kept on the device and read later, when the user taps
it in the "Receipts waiting" row above the transactions (phone and desktop web).

## Entry points
- `apps/mobile/src/features/receiptQueue/receiptQueue.ts` — what counts as unreachable, whose items, when to announce
- `apps/mobile/src/features/receiptQueue/queueFiles.ts` / `queueFiles.web.ts` — photo storage
- `apps/mobile/src/stores/receiptQueueStore.ts`
- `apps/mobile/src/components/receipt/ReceiptExpenseView.tsx` — the offer, and reading with `queuedId`
- `apps/mobile/src/components/receiptQueue/WaitingReceiptsRow.tsx`
- `apps/mobile/src/hooks/useWaitingReceiptsNotice.ts`

## Key concepts
- Only the photo is stored, never a reading: the scan runs on tap, so no AI quota is spent silently
  and no scan attestation goes stale.
- "Unreachable" is a rejected `fetch` or 502/503/504. A limit, validation or unreadable-photo answer
  is not offered for later.
- Separate from expense drafts on purpose: drafts are cleared on account switch, and these photos may
  be the only copy of a paper receipt.

## Invariants
- **Never remove an item because something failed.** It goes only when the expense was created, when
  "Edit" copied its photos into the manual form (on web, which has no copy: when that form was saved), on delete, or on a sign-out the user asked for.
- **A forced sign-out keeps the photos** (`logout({ sessionExpired: true })`): after a long time
  offline the session is the likeliest thing to have expired.
- **On web the item is removed only once the server has the expense** — the expense is otherwise in
  memory only.
- **Read only in the account it was photographed in**; the id in the route is checked against it.
- **The notice stays quiet while a queued receipt is open**, or it could open the same one twice and
  save two expenses.
- Native files live under the document directory, stored by name: the cache can be purged and the
  iOS container path changes on update.

## Known gaps
- PDFs are not queued.
- No system push notification; the notice needs the app open.
- The free-text hint typed before the scan is not kept with the photo.
- Android auto backup may include the queued photos, like other app documents.

## History
- [ABA-1065](https://github.com/micode-ai/ai-budget-assistant/issues/1108) — introduced.
