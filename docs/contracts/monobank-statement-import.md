# Contract: monobank statement import

## Module
`apps/api/src/modules/import-bank/parsers/monobank.parser.ts`

`MonobankParser implements BankParser`: `id: 'monobank'`, `displayName: 'monobank'`, CSV.
No new endpoint, no schema change: preview and commit go through `ImportBankService` unchanged.

## Input
Comma-delimited CSV (UTF-8 or Windows-1251), one header row:

| Field | Ukrainian | English |
|---|---|---|
| date and time `DD.MM.YYYY HH:MM:SS` | `Дата i час операції` (Latin or Cyrillic i) | `Date and time` |
| description | `Деталі операції` | `Description` |
| MCC | `MCC` | `MCC` |
| card amount, signed, currency in the name | `Сума в валюті картки (UAH)` | `Card currency amount, (UAH)` |
| operation amount | `Сума в валюті операції` | `Operation amount` |
| operation currency | `Валюта` | `Currency` / `Operation currency` |

Exchange rate, commission, cashback and balance columns are ignored. Empty cell: `—`.
The English names are the least certain: no public sample of them was found.

## Detection
Needs the date, description and `MCC` cells **and** a card-amount cell that ends in `(XXX)`.
PrivatBank files have no MCC column; PrivatBank's parser needs `Валюта картки`, which monobank lacks.

## Row mapping
| `ImportRow` | Source |
|---|---|
| `kind` | sign of the card amount (`< 0` expense) |
| `amount`, `currencyCode` | absolute card amount, the ISO code in its header |
| `date` | date part |
| `description` | description, plus ` (19.18 USD)` when the operation currency differs |
| `merchant` | description |
| `suggestedCategoryName` | expense only, from MCC, a name in the category catalog |
| `paymentMethod` | expense only: MCC 4829 `transfer`; 6010/6011 and unknown MCC blank; else `card` |
| `skipReason` | `savings_movement` for a jar top-up or withdrawal (both directions) |

Zero-amount rows count as `ignoredRows`. Rows with no readable date or amount count as not imported.
Cashback and commission never produce a transaction of their own.

## Permanent
Dedup keys are `bank:monobank:<date>:<signed cents>:<hash(description)>`.

## Mobile
`IMPORT_ENTRIES`: `{ id: 'monobank', label: 'monobank', languages: ['ua', 'ru'] }`.
