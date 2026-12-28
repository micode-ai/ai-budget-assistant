# E2EE: no readable tier field beside its ciphertext

Finding: `docs/tech-debt/e2ee-plaintext-restored-by-nullish-fallback.md`.

## Problem
`maybeEncrypt` nulls (strings) or zeroes (numbers) every encrypted field; callers wrote
`enc.x ?? original`, which restores the string. Edits sent no payload at all.

## Decisions
- **Creates and retries** use the masked value directly. It already equals the original when
  nothing was encrypted, so no helper and no fallback is needed.
- **Required names** (budget, category, tag, project) are replaced by `enc:<26 hex of the local id>`:
  unique per row (tags and categories are unique on name) and within the tag limit of 30.
- **Server-side name matching**: an encrypted account addresses a private category by id only
  (expense/income ref, splits, items, budget allocations). A keyed, not renamed category keeps its
  public catalog name as the fallback.
- **Edits** send a fresh payload covering every encrypted field of the merged row and mask those
  fields. A global system category is never encrypted (the row is shared by all accounts).
- **Locked pull**: `maybeDecrypt` keeps the local value of each field it cannot decrypt.
- **`/sync/push` tag and project updates** prune stale ciphertext like the REST routes.

## Not covered (separate findings)
- A locked device still writes plaintext (the master key lives only in memory). Blocking writes
  would stop sync, and on web lose them, so it is a product decision.
- Item descriptions, split notes and receipt images were never passed to encryption.

## Accepted consequences
An offline-created private category does not resolve from an expense until the category itself
exists on the server. Server features (bots, exports, reports) show the placeholder for an
encrypted account's names.
