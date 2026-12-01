---
id: merchant-rules-at-capture-and-scan-time
title: 'Apply learned merchant category rules at bank-notification capture and receipt scan time'
status: building
priority: P2
created_at: 2026-09-25
jira_ticket:
orchestration_run: e45e0367-9ce2-4cd3-aaa1-5b64b5491258
---

# Apply learned merchant category rules at bank-notification capture and receipt scan time

## User story
As a user who has already taught the app that "Żabka" means Groceries or "Shell" means Transport, I want every new expense from that merchant — however it enters the app — to come in pre-categorized, so that I don't see the same merchant land uncategorized over and over just because it arrived by a different capture path.

## Value hypothesis
Merchant-to-category rules already exist and are already applied in two places: bank/Wise import commit, and the start of the categorize-uncategorized review pass (`docs/wiki/features/merchant-category-rules.md`, `docs/wiki/features/categorize-uncategorized.md`). But the two capture paths that produce the *most* real-time, high-frequency expenses — Android bank-notification auto-capture (`docs/wiki/features/bank-notification-capture.md`) and in-app/bot receipt scanning — never consult the rule table at write time. A user who scans a Żabka receipt or gets a Żabka bank-notification expense right after teaching the rule from an import still sees it land uncategorized, and has to either fix it again by hand or wait for the next categorize-uncategorized pass to sweep it up. This is explicitly called out as "out of scope for this pass" in the categorize-uncategorized wiki page's Known gaps, so it's a genuine, currently-unaddressed follow-up rather than something already shipped.

## Sketch
- In the expense-creation path used by notification-capture reconciliation (`reconcileNotificationStub` / the server-side expense create it feeds) and by OCR receipt finalization (`receipt-finalizer.service.ts`), look up the merchant against `MerchantRulesService.getRulesMap` (already used by import and the categorize pass) before falling back to `categoryId: null`.
- Apply only when the extracted/parsed merchant string normalizes to an exact match — same `merchant.trim().toLowerCase()` key the rules already use — no fuzzy matching.
- The OCR scan-time model prompt already may answer `null` for "no category genuinely fits" (the ABA-589 change); a rule-table hit should short-circuit before that model call ever runs, since it's free and higher-confidence than an LLM guess.
- No change to the rules themselves or to where they're taught from (manual edit, bulk recategorization) — this only adds two more read sites.

## Open questions — resolved during implementation

- **Bank-notification capture already applies merchant rules.** Reading
  `apps/mobile/src/services/notificationCapture/captureService.ts` (`handleBankNotification` →
  "Category resolution") showed it already calls `merchantRulesStore.getRuleForMerchant(merchant)`
  and prefers a rule hit over the PL-only static suggestion, client-side, before the expense is ever
  written — this shipped with the original auto-capture feature. The wiki page
  (`docs/wiki/features/bank-notification-capture.md`) understated this; corrected as part of this
  change. **No code change was needed for this half of the idea.**
- Should a rule-matched category be shown as "editable/auto-applied", or applied silently? →
  **Applied silently**, matching the existing invariant for import and the categorize pass. The
  receipt confirm screen already lets the user edit any suggested category regardless of its source,
  so no UI change was needed.
- Server-side vs. client-side for notification capture? → Moot — already client-side, already
  shipped (see above).
- Daily AI-categorize-pass economics? → Out of scope for this change (the categorize pass already
  only looks at `categoryId: null` expenses regardless of source; this change simply reduces how many
  receipt-scanned expenses reach that state). Not worth its own cost-notes update.
- "Short-circuit before the model call" (from the Sketch) turned out not to be literally possible —
  `suggestedCategory` is one field inside the single OCR vision/text call that also extracts every
  other field, so there is no separate category-only call to skip. Implemented instead as: the rule
  is checked and wins over the model's guess when the response is built — same practical effect
  (a rule hit is never second-guessed by the model), just not a separate network call avoided.

Full design: `docs/contracts/merchant-rules-at-capture-and-scan-time.md`. Plan:
`docs/plans/merchant-rules-at-capture-and-scan-time-plan.md`.

## Cost estimate

Revised down after investigation: **one** call site, not two — `ReceiptFinalizerService`
(`apps/api/src/modules/ai/services/receipt-finalizer.service.ts`), which is the single funnel for
every receipt-scan entry point (mobile app + all three bots). No schema or DTO change.
