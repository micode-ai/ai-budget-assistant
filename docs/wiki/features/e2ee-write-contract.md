# E2EE write contract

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
- `apps/mobile/src/services/encryptedWrite.ts` — the name placeholder and `sendUpdate` for edits.
- `apps/mobile/src/stores/__tests__/encryptedPushNoPlaintext.test.ts` — real stores and real
  encryption; asserts nothing readable leaves the device.

## Key concepts
The payload is one JSON object with a `fields` map, one entry per encrypted field. A pulling client
decrypts each entry and lays it over the plain column. So a ciphertext that survives a write wins over
the value just written.

On an update: a payload sent by the client replaces the stored one; without one, only the entries for
fields whose value changed are removed. A re-sent unchanged value (edit forms do that, and a client
without the key re-sends the `0` of an encrypted number) removes nothing. `POST /wallet` is the
exception: it writes the only encrypted field every time, so no payload means the ciphertext is cleared.

## What the client sends
A create or retry uses the value `maybeEncrypt` returned, which is the original when nothing was
encrypted. A required name becomes `encryptedName(localId)`. An edit sends a payload built from the
whole merged row. A category the user named is addressed by id only, so one created offline does not
resolve from an expense until the category itself is on the server.

## Invariants
- Never fall back from a `maybeEncrypt` result to the original (`encrypted.x ?? row.x`): `null` is the
  masking, so the fallback sends the readable value.
- A global system category is never encrypted by the client either: its row is shared.
- A pull passes the local row to `maybeDecrypt`, so a device that cannot decrypt keeps its readable
  values instead of nulls and placeholders.
- A category or project embedded in another row is not decrypted: do not write an encrypted one to
  the local database from there.
- A route a client encrypts for must declare both fields on its DTO: the global pipe runs
  `forbidNonWhitelisted`, so an undeclared one rejects the whole write with 400.
- A write that changes an encrypted column must replace or drop its ciphertext entry, or the old value
  comes back on decrypt.
- Do not drop the whole payload for one changed field: at tier 2 the plain numeric column holds `0` and
  the ciphertext is the only copy.
- A payload sent on an update must cover every encrypted field of the row: it replaces the stored one.
- Never seal an expense or income row the device may have pulled while locked: it holds `0` and blanks, and the
  payload would erase the only copy. `withSealedValues` fills blanks from the server's ciphertext unless the row
  is known to be readable (`noteReadable`), and throws when the server cannot be asked. An unlock re-pulls the
  account (`reloadDecrypted`).
- The server ignores a `0` amount that comes with a ciphertext when it decides to rebuild category splits.
- A global system category (`accountId` null) never takes a ciphertext: every account reads the row.

## Known gaps
- On a row not yet known to be readable, clearing a field is undone: a blank there cannot be told from a mask.
- The server cannot tell an explicit `0` or empty string from a re-sent placeholder: where the plain
  column already holds `0` or null, writing that value without a payload keeps the old ciphertext
  (`POST /wallet` is not affected).
- A locked device still writes plaintext: the master key lives only in memory.
- Item descriptions, split notes and receipt images are not encrypted.
- Server-written text (reports, bot replies) shows the name placeholder.

## History
ABA-1063: these routes rejected the two fields with 400, so creating a budget, category, tag, project
or wallet balance failed on an encrypted account.
ABA-1064: clients restored the masked value with `??` and edits sent no payload, so readable text
reached the server beside its ciphertext.
