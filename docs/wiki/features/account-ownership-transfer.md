# Hand an account over to another member

## What this is
The owner of a shared, business, investment or trip account makes another member its owner, so the history
survives when they stop managing it or leave. Before this the owner could only archive or delete it.

## Entry points
- `apps/api/src/modules/accounts/account-ownership.service.ts` — offer, withdraw, accept, list
- `apps/mobile/src/components/account/OwnershipOffers.tsx` — the offer card (account screen and account list)
- `apps/mobile/src/components/account/MembersSection.tsx` — the key button

## Key concepts
An offer is two columns on the account (`pendingOwnerId`, `pendingOwnerRequestedAt`), live for 14 days.
Nothing moves until the recipient accepts; then `ownerId` and the two roles change in one transaction and
the previous owner becomes an editor. Offers are read from `GET /accounts/ownership-transfers`, not from the
account list, so the device's account table needs no column.

Limits follow the owner: accepting needs room under the recipient's account limit and keeps the one-per-type
rule for business and investment accounts. Member limits are checked at invite time against the inviter, so
an account may keep more members than its new owner's plan allows.

## Invariants
- An account has exactly one `owner` membership and it matches `ownerId`. Any write that removes or demotes a
  member carries `role: { not: 'owner' }` in its condition: a check done before the write can be overtaken
  by an accept, leaving the account with nobody who can manage it.
- Owner-only rules can now be LOST by a member. A feature that checks "is owner" once, at set-up time, and
  keeps acting later must be handled in `accept` — group budget mirrors into the account are switched off
  there.
- An encrypted account moves only to a member who already holds its key.
- Removing or leaving the recipient clears the offer, so rejoining does not revive it. Archiving or deleting
  the account clears it too.
- The feed event reaches only clients that send `include=ownership`; older builds would label it as income.

## Known gaps
- No self-service profile deletion screen exists, so nothing prompts an owner to hand accounts over.
  `DELETE /users/me` leaves owned shared accounts without an active owner (groups are handed on, accounts
  are not).
- The limit checks run outside the accept transaction, like account creation.
- The group budget mirror does not re-check the owner rule on later passes; `accept` is the only place that
  turns it off.

## History
[ABA-1060](https://github.com/micode-ai/ai-budget-assistant/issues/1103).
