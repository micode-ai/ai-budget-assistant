---
id: receipt-split-in-place-reassignment
title: 'Let a payer fix a disputed split line in place, instead of cancel-and-recreate'
status: building
priority: P2
created_at: 2026-09-14
jira_ticket: ABA-546
orchestration_run: ae57fda0-67cb-4171-a90e-1672aaf89e54
---

# Let a payer fix a disputed split line in place, instead of cancel-and-recreate

## User story
As the payer of a shared bill, when a guest flags a line as wrong (ABA-540's dispute flags), I want to just reassign that one line to the right people, so that I don't have to cancel the whole split and rebuild every participant's assignments from scratch over one misclick.

## Value hypothesis
CLAUDE.md documents this as a deliberate, named limitation: resolving a guest's dispute flag is "never auto-resolved" and `ParticipantStatusList.tsx` pairs every open flag with a hint to "cancel and recreate to reassign," because "there is no in-place split-reassignment UI to key an auto-resolve off." For a split with several participants and several lines (exactly the case ABA-535's multi-person line assignment made possible and where misclicks are most likely), cancel-and-recreate means re-doing the entire assignment matrix to fix one line — for a receipt someone has already sent five links out for. That's a lot of friction for what is usually a one-line fix, and it directly undermines the value ABA-540 just shipped (a guest can now report a problem, but the payer's only remedy is disproportionate to the problem).
- **Why this matters commercially**: receipt splitting with guest links is one of the app's named USP/acquisition features (see the `split-bill` blog cluster); a payer who has a bad time fixing one bad split is a payer who stops recommending the feature to friends.

## Sketch
- Add an edit affordance on the payer's own `AssignmentEditor`/`ParticipantStatusList` screen (`app/expense/split.tsx`) that reopens the existing item-assignment UI pre-seeded with the CURRENT live split (not a blank form), lets the payer touch only the disputed line's assignees, and saves via an update to the existing split rather than delete+recreate.
- API-side, this likely needs a real `PATCH` on the split's item assignments (today `ReceiptSplitService` supports create/confirm/cancel, not a partial update) — scope v1 to reassigning existing participants' claims on existing lines, not adding/removing participants or lines (that's a bigger change to `resolveItemSplit`'s guarantees).
- On save, auto-resolve any open flag on that specific line (the flag has an `itemId`, already clamped to the participant's real lines) — closing the exact gap the "never auto-resolved, no reassignment UI to key off" note describes.
- Guests whose links were already sent keep working — token/URL doesn't change, only which lines they're allocated.

## Open questions
- What happens to a guest's already-recorded "paid" confirmation if their line's allocation changes after they paid? Probably: block reassignment for a participant who has already confirmed payment, and surface why.
- Does reassigning a line need to re-notify affected guests (a changed share amount), or is a passive re-check on next page load enough?
- Is a full "edit assignments" flow scoped down to "reassign this one flagged line" for v1, to keep the change small and avoid re-opening the whole creation flow's validation logic?

## Cost estimate
Days — the item-assignment UI and its pure calculator (`allocateItemShares`) already exist; this is mostly a new update endpoint plus wiring the existing editor into an edit mode.
