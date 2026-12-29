# End-to-End Encryption (E2EE)

## Overview

End-to-end encryption is an optional setting. When it is on and unlocked, the app encrypts selected fields (descriptions, notes, names and some others) on the user's device before sending a record to the server. The server stores the ciphertext and cannot read those fields. A copy of the server database does not reveal them either, as long as the passphrase is strong.

It does not cover everything. Amounts, dates and currencies stay readable, and receipt line items and receipt images are not encrypted. Read [What Stays Readable](#what-stays-readable) and [Current Limitations](#current-limitations) before relying on it.

## User Guide

### Setting Up Encryption

1. Open **Settings** > **Security & Encryption**
2. Tap **Set Up Encryption**
3. Enter an **encryption passphrase** (minimum 8 characters)
   - This is separate from your login password
   - The server never sees this passphrase
4. Confirm the passphrase and tap **Enable Encryption**
5. The app shows a **Recovery Key** once. Save it: it is the only way back in if you forget the passphrase

**Keep both in a password manager.** If both are lost, the encrypted data cannot be read again.

Setup turns on Tier 1 for the account that is open at that moment. Other accounts stay unencrypted.

Records created before that are not re-encrypted. An old record becomes encrypted when one of its encrypted fields is edited.

### Unlocking Encryption

The keys live only in memory, so encryption is locked after every app restart. To unlock:

1. Open **Settings** > **Security & Encryption**
2. Tap **Unlock Encryption**
3. Enter your encryption passphrase

Unlock before adding or editing records. While encryption is locked, encrypted text is not shown on a device that has no readable local copy, and new records are sent to the server unencrypted.

### What Gets Encrypted

| Tier | Encrypted Fields | How to turn it on |
|------|-----------------|-----------------|
| **Tier 1** | Descriptions, notes, merchant, place name, debt contact name; names of categories, tags, projects, budgets and children | Setup in the app |
| **Tier 2** | Everything in Tier 1, plus amounts, discounts, place coordinates, wallet balances, exchange amounts and rates | Supported by the code and the API; the app has no switch for it |

The exact list is in [Encrypted Fields by Entity](#encrypted-fields-by-entity).

### What Stays Readable

The server can always read:

- dates, currencies, and the links between records (which category, tag, project or account a record belongs to)
- payment method and card, deposit and tip amounts, recurrence, debt due dates
- receipt line items (names, quantities, prices), receipt images, and category split amounts and notes
- on Tier 1: all amounts, and the coordinates of a saved place
- shopping lists, goals, subscriptions and insurance, loans, pets, vehicles, comments, chat messages, and everything else not listed in [Encrypted Fields by Entity](#encrypted-fields-by-entity)

Some input is processed on the server, and by OpenAI, before it can be encrypted: receipt photos, voice recordings, chat messages, imported statements and forwarded e-receipts. Records created by the bots and by import are saved in plain text.

### Recovery

With the recovery key, while encryption is locked:

1. Open **Settings** > **Security & Encryption** and tap **Forgot your passphrase?**
2. Enter the recovery key and a new passphrase
3. Save the new recovery key; the old one stops working

A recovery key issued by an app version before 1.64 cannot restore access: only half of it was ever shown. While encryption is unlocked, tap **Create a new recovery key**.

### Resetting Encryption

If you lost both the passphrase and the recovery key:

1. Open **Settings** > **Security & Encryption** while encryption is locked
2. Tap **Reset Encryption**
3. Confirm the action
4. **Warning**: data that is already encrypted on the server becomes permanently unreadable
5. Set up encryption again with a new passphrase

### Shared Accounts

Each member sets up encryption in their own app. The next time the owner unlocks encryption, the app passes the account key to every member who has a profile and no key. Until then such a member sees empty text instead of encrypted fields, and what they write is saved unencrypted.

### Current Limitations

- **A member without a key writes plain text.** A device that holds a key never does: it asks for the passphrase, and the change waits.
- **A change put off with "Not now"** waits for the next unlock while the app runs. After a restart the phone still sends expenses, incomes, new budgets, tags and projects, but an expense goes without its category or member split; anything else has to be saved again. On web nothing is kept after the page is closed. A new or edited category does not wait at all.
- **An owner who resets encryption in a shared account** gets the key back when a member who holds it next unlocks.
- **Key rotation is not available in the app**, and existing data would not be re-encrypted.
- **Tier 2 has no switch in the app.**
- **Existing records are not encrypted in the background.**
- **A weak passphrase can be guessed.** The server keeps the salt and the wrapped keys, so anyone with a copy of the database can try passphrases offline. Use a long one.

---

## Technical Documentation

How write routes treat the ciphertext, and the rules that must not break: [E2EE write contract](../wiki/features/e2ee-write-contract.md).

### Cryptographic Primitives

| Purpose | Algorithm | Library | Platform |
|---------|-----------|---------|----------|
| Symmetric encryption | XSalsa20-Poly1305 (NaCl secretbox) | tweetnacl | All |
| Key derivation | PBKDF2-HMAC-SHA256, 100,000 iterations | Pure JS (custom) / `crypto.subtle` with the JS version as a fallback | Native / Web |
| Key exchange (ECDH) | X25519 (`nacl.box.before`) | tweetnacl | All |
| Key pair for signatures | Ed25519 (generated and stored, not used to sign anything) | tweetnacl | All |
| Random bytes | `ExpoCrypto.getRandomBytes` / `crypto.getRandomValues` | expo-crypto / Web Crypto | Native / Web |

**Why pure JS SHA-256 on native?** React Native on Hermes has no `crypto.subtle`, and calling `expo-crypto` for each of the many SHA-256 rounds of PBKDF2 would cross the native bridge every time and hang the app. The pure JS implementation runs synchronously in the JS thread.

**Why NaCl secretbox instead of AES-GCM?** For the same reason: it gives authenticated encryption in pure JS with no native dependency. Some functions in the code still have `AesGcm` in their names; they use secretbox.

### Key Hierarchy

```
User encryption passphrase (NOT the login password)
     | PBKDF2 (random 32-byte salt, 100,000 iterations)
     v
Master Key (MK) -- 256-bit, kept only in memory
     |
     |---> Wraps Account Key 1 (AK1) -- per-account symmetric key
     |       |---> Encrypts the listed fields of Account 1
     |
     |---> Wraps Account Key 2 (AK2)
     |       |---> Encrypts the listed fields of Account 2
     |
     |---> Wraps Identity Key Pairs (X25519 + Ed25519)
             |---> Private keys: stored on the server only in wrapped form
             |---> Public keys: published to the server
```

### Key Storage

| What | Where | Form |
|------|-------|------|
| Passphrase | Nowhere | Entered at each unlock |
| Master Key, unwrapped account keys, private keys | Memory of the running app | Plain, gone after a lock or restart |
| Wrapped account keys | Server; on iOS and Android also SQLite (`encryption_keys`) | Encrypted with the Master Key |
| Salt, public keys, wrapped private keys | Server | Salt and public keys are plain |
| `e2ee_setup` flag | `expo-secure-store` on native, `localStorage` on web | Not a secret |

On web there is no local database: the wrapped key of the open account is loaded from the server at unlock.

### Encrypted Data Format

An encrypted record carries an `encryptedPayload` column (TEXT) containing a JSON blob:

```json
{
  "v": 1,
  "kv": 1,
  "fields": {
    "description": { "iv": "base64...", "ct": "base64...", "tag": "base64..." },
    "notes": { "iv": "base64...", "ct": "base64...", "tag": "base64..." }
  }
}
```

- `v` -- encryption format version
- `kv` -- account key version
- Each field has its own random 24-byte nonce (`iv`), ciphertext (`ct`), and 16-byte Poly1305 tag (`tag`)
- The plain columns get `NULL` (text) or `0` (numbers). A required name gets the placeholder `enc:<id>`, which is what server-written text such as reports and bot replies shows
- Global system categories are never encrypted, because all accounts share them

### Encrypted Fields by Entity

| Entity | Tier 1 (text fields) | Tier 2 (additionally) |
|--------|---------------------|----------------------|
| Expense | description, notes, merchant, locationName, receiptUrl, debtContactName | amount, discountAmount, locationLat, locationLng |
| Income | description, notes, debtContactName | amount |
| Budget | name | amount |
| Category | name | -- |
| Tag | name | -- |
| Child | name | -- |
| Project | name, description | budget |
| CurrencyExchange | notes | fromAmount, toAmount, exchangeRate |
| WalletBalance | -- | initialAmount |

Configuration: `packages/shared-utils/src/constants/index.ts` -> `ENCRYPTION_FIELDS`

The configuration also lists fields that the app does **not** encrypt in practice, because the save path sends them as they are: `receiptImageBase64` of an expense, the description, prices and discount of an expense item, and the notes and amount of a category split.

### Architecture

#### Files

**Mobile (client-side encryption/decryption, `apps/mobile/`)**

| File | Purpose |
|------|---------|
| `src/services/crypto.native.ts` | Crypto primitives for iOS/Android (Hermes) |
| `src/services/crypto.web.ts` | Crypto primitives for web (`crypto.subtle` with a JS fallback) |
| `src/services/crypto.ts` | Re-export for TypeScript; Metro picks the `.native.ts` or `.web.ts` file |
| `src/services/encryptionMiddleware.ts` | `encryptForSync()` / `decryptFromSync()` -- field-level encrypt/decrypt |
| `src/services/encryptionHelper.ts` | `maybeEncrypt()` / `maybeDecrypt()` -- tier-aware wrappers for stores |
| `src/services/encryptedWrite.ts` | Name placeholder and `sendUpdate()` for edits |
| `src/services/encryption.api.ts` | Client of the `/encryption` endpoints |
| `src/services/secureStorage.native.ts`, `secureStorage.web.ts` | Storage of the `e2ee_setup` flag |
| `src/stores/encryptionStore.ts` | Zustand store: setup, unlock, lock, enable, grant, recover, reset |
| `src/components/settings/security/SecuritySettings.tsx` | The settings screen |
| `src/db/encryptionRepository.ts` | SQLite access to the cached account keys |

**Server (key management, `apps/api/src/`)**

| File | Purpose |
|------|---------|
| `modules/encryption/encryption.controller.ts` | REST endpoints |
| `modules/encryption/encryption.service.ts` | Setup, profile, enable, grant, rotate, recover, reset |
| `modules/encryption/dto/index.ts` | Validation DTOs |
| `common/dto/encrypted-fields.dto.ts` | The two ciphertext fields a write DTO accepts |
| `common/utils/encrypted-payload.ts` | Keeps stored ciphertext in step on updates |

**Shared**

| File | Purpose |
|------|---------|
| `packages/shared-types/src/dto/encryption.ts` | TypeScript interfaces for encryption DTOs |
| `packages/shared-utils/src/constants/index.ts` | `ENCRYPTION_CONFIG`, `ENCRYPTION_FIELDS` |

#### Database Schema

**PostgreSQL (server)**

```prisma
model UserEncryptionProfile {
  id                         String   @id @default(uuid())
  userId                     String   @unique
  pbkdf2Salt                 String   // Base64-encoded 32-byte salt
  publicKeyX25519            String   // Base64-encoded public key
  publicKeyEd25519           String   // Base64-encoded public key
  wrappedPrivateKeyX25519    String   // Private key encrypted with MK
  wrappedPrivateKeyEd25519   String   // Private key encrypted with MK
  recoveryKeyHash            String?  // bcrypt hash of the recovery key verifier
  wrappedMasterKeyByRecovery String?  // 'v2:' + MK encrypted with a key derived from the recovery key
  keyVersion                 Int      @default(1)
  createdAt                  DateTime @default(now())
  updatedAt                  DateTime @updatedAt
}

model AccountEncryptionKey {
  id                String   @id @default(uuid())
  accountId         String
  userId            String
  wrappedAccountKey String   // AK encrypted with MK or an ECDH shared secret
  wrappedBy         String   // userId, or for 'ecdh' the granter's public X25519 key
  wrappingMethod    String   // 'master_key' | 'ecdh' | 'public_key'
  keyVersion        Int      @default(1)
  @@unique([accountId, userId])
}

// In the Account model:
// encryptionEnabled  Boolean @default(false)
// encryptionTier     Int     @default(0)   // 0=off, 1=text, 2=full
// keyRotationNeeded  Boolean @default(false)

// In the models that can be encrypted (Expense, Income, Budget, Category, Tag, Child, Project, etc.):
// encryptedPayload      String?
// encryptionKeyVersion  Int?
```

**SQLite (iOS and Android, local cache)**

```sql
CREATE TABLE IF NOT EXISTS encryption_keys (
  account_id  TEXT PRIMARY KEY,
  account_key TEXT NOT NULL,    -- AK wrapped with MK (Base64)
  key_version INTEGER NOT NULL DEFAULT 1,
  updated_at  INTEGER NOT NULL
);
```

### API Endpoints

All endpoints require `Authorization: Bearer <jwt>` header.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/encryption/setup` | POST | Create the encryption profile (salt, public keys, wrapped private keys); `409` when it is already set up |
| `/encryption/profile` | GET | Fetch encryption profile |
| `/encryption/profile` | DELETE | Delete the profile and the user's account keys. An account left without any key goes back to tier `0` |
| `/encryption/account/:accountId/enable` | POST | Enable E2EE for the account (tier `1` or `2` + wrapped AK). Requires `owner` role; `409` if the account already has a key that can be opened |
| `/encryption/account/:accountId/key` | GET | Fetch wrapped AK for current user |
| `/encryption/account/:accountId/status` | GET | Account encryption status |
| `/encryption/account/:accountId/grant-key` | POST | Store the AK wrapped for a member; `409` if the member already has one. The caller must hold the key; a non-owner can grant only to an owner |
| `/encryption/account/:accountId/pending-grants` | GET | List members without a key; a non-owner sees only owners |
| `/encryption/account/:accountId/rotate-key` | POST | Replace the wrapped keys of the listed members. Requires `owner` role |
| `/encryption/members/:accountId/public-keys` | GET | Members' public X25519 keys |
| `/encryption/recovery/setup` | POST | Store the bcrypt hash of the recovery key verifier and the wrapped MK |
| `/encryption/recovery/recover` | POST | Check the recovery key verifier and return the wrapped MK, private keys and account keys. `400` with `INVALID_RECOVERY_KEY` or `RECOVERY_KEY_OUTDATED`; 5 attempts per 15 minutes per user, then `429` |
| `/encryption/recovery/complete` | POST | Store the profile, the new recovery key and the re-wrapped account keys in one transaction |

Enabling encryption also changes data on the server: notes of budget period limits are cleared on Tier 1; on Tier 2 the limits are deleted, addresses for e-receipts that lead to the account are disabled, and their unfinished receipts are deleted.

### Data Flows

#### Setup Flow

```
Client                                    Server
  |                                         |
  |  1. Generate salt, derive MK            |
  |  2. Generate X25519 + Ed25519 keys      |
  |  3. Wrap private keys with MK           |
  |  4. Generate recovery key               |
  |  5. Wrap MK with recovery key           |
  |                                         |
  |  POST /encryption/setup  ------------->  |  Store profile (upsert)
  |  POST /encryption/recovery/setup ---->  |  Hash the verifier (bcrypt),
  |                                         |  store the hash + wrapped MK
  |                                         |
  |  6. Generate Account Key (AK)           |
  |  7. Wrap AK with MK                     |
  |                                         |
  |  POST /encryption/account/:id/enable -> |  Store wrappedAK, set tier
  |                                         |
  |  8. Cache wrapped AK in SQLite (native) |
  |  9. Keep AK in memory                   |
  |                                         |
```

#### Encrypt-on-Save Flow

```
addExpense() --> maybeEncrypt('expense', data, accountId)
  |
  |--> tier could not be read?            --> throw, nothing is sent
  |--> tier 0, or this user has no key?   --> return plain data
  |--> locked?                            --> ask for the passphrase (a background retry throws)
  |--> still locked?                      --> throw, the change stays on the device
  |
  |--> encryptForSync('expense', data, accountKey, tier, keyVersion)
  |      |--> For each field in ENCRYPTION_FIELDS.expense (tier1, and tier2 on Tier 2):
  |      |      |--> encryptField(value, accountKey) --> {iv, ct, tag}
  |      |      |--> Set plainPayload[field] = null (or 0 for a number)
  |      |--> Return { plainPayload, encryptedPayload: JSON string }
  |
  |--> Send { ...plainPayload, encryptedPayload } + items, splits and receipt image as they are
```

#### Key Distribution for Shared Accounts

`finishUnlock()` runs this after each unlock.

```
Owner                           Server                      New Member
  |                               |                            |
  |  1. Get member's public key   |                            |
  |  GET /pending-grants -------> |                            |
  |  <--- publicKeyX25519 ------  |                            |
  |                               |                            |
  |  2. ECDH shared secret        |                            |
  |  owner_x25519_private +       |                            |
  |  member_x25519_public         |                            |
  |  --> sharedSecret             |                            |
  |                               |                            |
  |  3. Wrap AK with shared       |                            |
  |  secret                       |                            |
  |  POST /grant-key -----------> |  Store wrapped AK          |
  |                               |                            |
  |                               |  4. Member fetches key     |
  |                               |  <---- GET /key ---------- |
  |                               |  ---- wrappedAK ---------> |
  |                               |                            |
  |                               |  5. Reverse ECDH           |
  |                               |  member_x25519_private +   |
  |                               |  owner_x25519_public       |
  |                               |  --> same sharedSecret     |
  |                               |  --> unwrap AK             |
```

### Impact on Server-Side Features

| Feature | Tier 1 (text) | Tier 2 (full) |
|---------|---------------|---------------|
| Analytics | Full; encrypted names come as placeholders | Unavailable (`encryptionRestricted: true`) |
| Budget alerts | Full | Do not fire: the server sees amounts as `0` |
| AI Chat | Works with amounts; texts and names are not available to it | Refuses to answer; nothing is sent to the model |
| AI Insights | Work with amounts; the prompt says texts are hidden | Unavailable |
| AI Story | Descriptions replaced with "Expense" | Unavailable |
| AI suggestions of categories and tags | Work on the text the device sends for that request | Same |
| Project suggestion | None for records without a readable description | None |
| Receipt scan and voice input | Work; processed in plain text before saving | Work; processed in plain text before saving |
| Receipt price check | Works | Skipped |
| AI import of statements, forwarded e-receipts | Work; the created records are plain text | Refused |
| Reports and digests by e-mail | Work; names come as placeholders | Unavailable |
| Public API and MCP connector | Read only; encrypted texts are `null` and listed in `encrypted_fields` | `403 account_encrypted` |
| Transaction comments, private expenses | Unavailable | Unavailable |
| Sync | Full (ciphertext is passed through) | Full (ciphertext is passed through) |

### Key Rotation

When a member is removed from an encrypted account, the server deletes that member's key and sets `keyRotationNeeded`. The rest is a server endpoint that the app does not call:

1. Owner generates new AK
2. Wraps new AK for each remaining member via ECDH
3. Uploads all wrapped keys to server
4. Server increments `keyVersion`, clears `keyRotationNeeded`

Existing data is not re-encrypted, so rotation would protect only new records.

### Recovery Mechanism

1. The client generates 128 random bits and shows all of them as `XXXX-XXXX-...`
2. The Master Key is wrapped with `SHA-256(key)`. The server gets the result with the prefix `v2:`, which marks a key that can restore access
3. The server never sees the key itself. It gets a verifier, `SHA-256("verify:" + key)`, and keeps its bcrypt hash
4. On recovery the client sends the verifier, unwraps the Master Key and the account keys, wraps them again with a key from the new passphrase, and stores everything in one request

### Security Properties

**What the server never receives:**
- Encryption passphrase and recovery key
- Master Key (MK) in plaintext
- Account Keys (AK) and private keys in plaintext
- The original values of the fields listed in [Encrypted Fields by Entity](#encrypted-fields-by-entity), for a record saved while encryption was unlocked. Text that went through a scan, voice input or chat first was seen by the server at that moment

**What the server stores:**
- PBKDF2 salt
- Public keys (X25519, Ed25519)
- Wrapped (encrypted) private keys and account keys
- Encrypted payload blobs
- bcrypt hash of the recovery key verifier + MK wrapped with the recovery key
- Everything listed in [What Stays Readable](#what-stays-readable)

Database backups contain exactly what the server stores.

### Configuration

`packages/shared-utils/src/constants/index.ts`:

```typescript
export const ENCRYPTION_CONFIG = {
  pbkdf2Iterations: 100000,      // OWASP recommends 600K+; 100K is a mobile compromise
  aesKeyLengthBits: 256,         // NaCl secretbox key length
  ivLengthBytes: 12,             // Not used (NaCl uses 24-byte nonce internally)
  saltLengthBytes: 32,           // PBKDF2 salt
  encryptionFormatVersion: 1,    // For future format migrations
  migrationBatchSize: 50,        // Not used
} as const;
```

### Dependencies

- `tweetnacl` -- NaCl crypto: secretbox, box (X25519), sign (Ed25519)
- `tweetnacl-util` -- Base64/UTF-8 encoding helpers
- `expo-crypto` -- Random bytes on native (Hermes lacks `crypto.getRandomValues`)
- `expo-secure-store` -- Storage of the `e2ee_setup` flag on native
- `bcrypt` (server only) -- Hashing recovery keys

### Testing

In `apps/mobile/src/`:

- `services/__tests__/crypto.test.ts` -- SHA-256 against known vectors, PBKDF2 against `crypto.subtle.deriveBits`, secretbox and key wrapping round-trips. It covers the web implementation
- `services/__tests__/encryptionMiddleware.test.ts` -- field-level encrypt/decrypt
- `stores/__tests__/encryptedPushNoPlaintext.test.ts` -- real stores with real encryption: nothing readable leaves the device in the encrypted fields
- `stores/__tests__/encryptionRecovery.test.ts` -- recovery and sharing a key, with real cryptography
