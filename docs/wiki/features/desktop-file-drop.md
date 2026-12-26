# Desktop file drop

*Hub: [mobile-app](../mobile-app.md) · related: [desktop-transactions-screen](desktop-transactions-screen.md), [expense-documents](expense-documents.md), [bank-statement-import](bank-statement-import.md)*

## What this is
On desktop web a file can be dragged from a folder into the app: a statement or receipt onto the
transactions screen, a proof onto an open transaction dialog.

## Entry points
- `apps/mobile/src/hooks/useFileDrop.ts` — the one drop-target hook; also used by
  `components/leaflets/desktop/LeafletDesktop.tsx` and `components/receipt/ReceiptPartsDropZone.web.tsx`
- `apps/mobile/src/hooks/useStrayFileDropGuard.ts` — composed in `app/_layout.tsx`
- `apps/mobile/src/features/fileDrop/useTransactionsFileDrop.ts`, `fileDropRouting.ts`
- `apps/mobile/src/components/expenses/desktop/ExpenseDialog.tsx` → `DocumentsCard` `addFiles` handle
- `apps/mobile/src/features/import/previewStatement.ts` — shared with the import hub

## Key concepts
React Native Web's `View` forwards no drag events, so the hook listens on the DOM node. A `Modal`
is portalled to `document.body`, so a drop on a dialog never reaches the screen under it: each
dialog that accepts files is its own target.

A PDF can be a receipt or a statement, so the user is asked: guessing wrong would spend an AI
request. The receipt path is `ReceiptExpenseView`'s `initialFile`, which runs the same scan as
share-to-capture.

## Invariants
- A target that will not take the file still has to call `preventDefault` (`blocked`, not
  `enabled: false`), or the browser opens the file in place of the app. The window guard covers
  everything that is not a target and must leave `defaultPrevented` events alone.
- An object URL of a dropped receipt or statement is revoked only when the next drop takes its slot:
  the import mapper and the manual form read it after the drop.
- A statement preview that returns after an account switch opens nothing.
- A statement is recognised by extension first; Windows reports CSV with an Excel MIME type.

## Known gaps
- One file per drop on the transactions screen; no queue.
- HEIC is refused: a browser cannot decode it.

## History
[ABA-1050](https://github.com/micode-ai/ai-budget-assistant/issues/1093) built it (idea `desktop-drag-and-drop-files`).
