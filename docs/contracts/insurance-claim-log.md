# Contract: claims and documents on an insurance policy

A policy is a `UserSubscription` with `policyType` set. All routes: `JwtAuthGuard` + `AccountContextGuard`;
writes add `ViewerBlockGuard`. The subscription is always resolved by `(id, accountId)`; a child row by
`(childId, subscriptionId)`. Prefix `/user-subscriptions/:id`.

| Route | Body | Returns |
|---|---|---|
| `GET /record` | | `PolicyRecord` |
| `POST /documents` | `{name, mimeType, dataBase64}` | `ExpenseDocumentMeta` |
| `GET /documents/:docId` | | meta + `dataBase64` |
| `DELETE /documents/:docId` | | `{success}` |
| `POST /claims` | `{date, amount, status?, note?, incomeId?}` | `InsuranceClaim` |
| `PATCH /claims/:claimId` | any of the above; `note`/`incomeId` accept null | `InsuranceClaim` |
| `DELETE /claims/:claimId` | | `{success}` |

Types: `packages/shared-types/src/entities/user-subscription.ts`.

## Rules
- Adding a file or claim needs a policy (`400 not_a_policy`). Reading and deleting do not.
- Files: PDF/JPEG/PNG/WebP, 5 MB, 5 per policy. Codes `document_*`, `documents_limit`, `documents_encrypted`.
- `incomeId` (server id or client id) is kept only while `status = paid`; it must be a live, non-debt income of
  the account (`400 unknown_income`); used by another claim: `409 claim_income_used`.
- Claim currency is the policy's currency at creation.
- Account `encryptionTier >= 1`: `409 documents_encrypted` / `409 claim_note_encrypted`; `encrypted: true`.
- Totals are in the caller's currency. `premiumsPaid` = live, non-planned expenses with
  `userSubscriptionId = id`; null at tier >= 2. `claimsReceived` = paid claims (linked income's amount when
  there is one); `claimsPending` = sent claims. Unknown rate: excluded, `fxApproximate`.
- Deleting the subscription cascades to files and claims; deleting the income unlinks it.
