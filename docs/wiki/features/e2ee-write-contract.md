# E2EE write contract (REST)

## What this is
How a write route treats the ciphertext an end-to-end encrypted client attaches. The server stores
`encryptedPayload` / `encryptionKeyVersion` and never reads the values inside.

## Entry points
- `apps/api/src/common/dto/encrypted-fields.dto.ts` — the two fields; a DTO accepts them by extending it.
- `apps/api/src/common/utils/encrypted-payload.ts` — keeps stored ciphertext in step on updates.
- `apps/api/src/common/encrypted-dto-fields.spec.ts` — runs each DTO through the production pipe options
  (`common/validation-pipe-options.ts`).
- `apps/mobile/src/services/encryptionMiddleware.ts` — builds the payload; field lists are
  `ENCRYPTION_FIELDS` in `packages/shared-utils`.

## Key concepts
The payload is one JSON object with a `fields` map, one entry per encrypted field. A pulling client
decrypts each entry and lays it over the plain column. So a ciphertext that survives a write wins over
the value just written.

On an update: a payload sent by the client replaces the stored one; without one, only the entries for
fields whose value changed are removed. A re-sent unchanged value (edit forms do that, and a client
without the key re-sends the `0` of an encrypted number) removes nothing. `POST /wallet` is the
exception: it writes the only encrypted field every time, so no payload means the ciphertext is cleared.

## Invariants
- A route a client encrypts for must declare both fields on its DTO: the global pipe runs
  `forbidNonWhitelisted`, so an undeclared one rejects the whole write with 400.
- A write that changes an encrypted column must replace or drop its ciphertext entry, or the old value
  comes back on decrypt.
- Do not drop the whole payload for one changed field: at tier 2 the plain numeric column holds `0` and
  the ciphertext is the only copy.
- A payload sent on an update must cover every encrypted field of the row: it replaces the stored one.
- A global system category (`accountId` null) never takes a ciphertext: every account reads the row.

## Known gaps
- The server cannot tell an explicit `0` or empty string from a re-sent placeholder: where the plain
  column already holds `0` or null, writing that value without a payload keeps the old ciphertext
  (`POST /wallet` is not affected).
- The mobile update paths for these entities send no payload, so an edit relies on the pruning above.
- `/sync/push` handlers pass the pair through without this pruning.

## History
ABA-1063: these routes rejected the two fields with 400, so creating a budget, category, tag, project
or wallet balance failed on an encrypted account.
