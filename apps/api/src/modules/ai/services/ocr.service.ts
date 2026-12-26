import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { PrismaService } from '../../../database/prisma.service';
import { NO_REASONING, resolveAiModel } from './model-resolver';
import { AI_MODELS } from './ai-models';
import { logCacheUsage } from '../utils/log-cache-usage';
import { sanitizeForPrompt, RECEIPT_PART_MIME_TYPES } from '../utils/sanitize';
import { extractReceiptDiscounts, normalizeLineDiscounts, reconcileLineDiscounts } from '../utils/receipt-discount';
import {
  RECEIPT_RECONCILE_TOLERANCE_PCT,
  betterRead,
  buildCorrectionNote,
  isDiscountAlreadyInLines,
  needsReread,
  reconciliationGapPct,
} from '../utils/receipt-reconcile';
import type { ReceiptCheckFinding, ReceiptDuplicateMatch, ReceiptImagePart } from '@budget/shared-types';
import { ReceiptDuplicateService, receiptFingerprint, receiptFingerprintParts } from '../../expenses/receipt-duplicate.service';
import { ReceiptFinalizerService, type ReceiptFinalizeOptions } from './receipt-finalizer.service';
import { ReceiptPdfService } from './receipt-pdf.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { CANONICAL_NAME_RULES } from '../prompts/canonical-name-rules';
import { RECEIPT_PARTS_INSTRUCTIONS } from '../prompts/receipt-parts.prompt';
import { extractReceiptFuel, type ReceiptFuel } from '../utils/receipt-fuel';

export interface ReceiptItem {
  description: string;
  canonicalName?: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice: number;
  /**
   * The category this line was classified into, when it was. Present even when
   * the receipt produced no money split: knowing which line is beer and which
   * is bread is worth having on its own — it is what gives the line-by-line
   * view its categories, what teaches the product rules on save, and what fills
   * `expense_items.category_id`. Discarding it because the amounts did not
   * reconcile would throw away the answer along with the arithmetic.
   *
   * `null` with a name set means a category the model proposed that does not
   * exist yet — the same convention the split payload uses.
   */
  categoryId?: string | null;
  categoryName?: string | null;
  /**
   * Money off THIS line, printed as a discount row beneath it (Rabat / Opust).
   * `totalPrice` stays the line's own printed (shelf) value; the paid value is
   * `totalPrice − lineDiscount`. Always also inside the receipt `discount`
   * (Σ lineDiscount ≤ discount). See `utils/receipt-discount.ts`.
   */
  lineDiscount?: number;
}

/** One line's classification, applied onto `ReceiptItem` by `finalizeReceipt`. */
export interface ReceiptItemCategory {
  index: number;
  categoryId: string | null;
  categoryName: string;
}

export function buildCanonicalNameFallback(description: string): string | null {
  const tokens = description.split(/\s+/);
  const result: string[] = [];
  let textCount = 0;

  for (const token of tokens) {
    // Extract size from multiplier+size compound token (e.g. "4X130G" → "130G", "6x0,5L" → "0,5L")
    const multiplierSize = token.match(/^\d+[xX×](\d+([.,]\d+)?[GgKkLlMmDd]{1,3})$/i);
    if (multiplierSize) {
      result.push(multiplierSize[1]);
      continue;
    }
    // Keep size discriminators: weight (G/KG/ML/L/etc.) and fat%/alcohol%
    const isSizeToken =
      /^\d+([.,]\d+)?(G|KG|DAG|MG|ML|CL|DL|L)$/i.test(token) ||
      /^\d+([.,]\d+)?%$/.test(token);
    if (isSizeToken) {
      result.push(token);
      continue;
    }
    // Filter noise: purely numeric, bare multipliers (4X, 4×), quantity units (6SZT/PCS)
    const isNoise =
      /^\d+([.,]\d+)?$/.test(token) ||
      /^\d+[xX×]$/i.test(token) ||
      /^\d+(SZT|SZTUK|SZTUKI|PCS|PACK|OPAK|PKT|PAK)$/i.test(token);
    if (!isNoise && token.length >= 3 && textCount < 3) {
      result.push(token);
      textCount++;
    }
  }

  return result.length > 0 ? result.join(' ') : null;
}

export interface ParsedReceipt {
  merchantName: string | null;
  merchantAddress: string | null;
  // Structured store address (the point of sale) — used for reliable geocoding.
  // Deliberately excludes the seller company's registered seat / legal name.
  merchantStreet?: string | null;
  merchantCity?: string | null;
  merchantPostalCode?: string | null;
  merchantCountry?: string | null;
  date: string | null;
  time: string | null;
  items: ReceiptItem[];
  subtotal: number | null;
  discount: number | null;
  /** Returnable-packaging deposits (Polish `kaucja`), positive. */
  deposit: number | null;
  tax: number | null;
  total: number;
  currency: string;
  /** 'cash' | 'card' | 'transfer' | 'other' as the receipt prints it; null when it does not say. */
  paymentMethod: string | null;
  /** Masked card the receipt prints ("Visa ****1234"), only with a card payment; null otherwise. */
  paymentCard?: string | null;
  confidence: number;
  /** Litres / price per litre read off a fuel-station line and validated against its value; null otherwise. */
  fuel?: ReceiptFuel | null;
}

/**
 * What leaves the server. Distinct from the arithmetic type
 * `ReceiptCategorySplit`: here `categoryId` may be `null`, meaning "a category
 * the model proposed that does not exist yet — create it if the user saves".
 */
export interface ReceiptCategorySplitPayload {
  categoryId: string | null;
  categoryName: string;
  amount: number;
  percentage: number;
  itemIndexes: number[];
}

export interface ReceiptExpense {
  amount: number;
  discountAmount: number | null;
  /**
   * See `ParsedReceipt.deposit`. Persisted on the expense (`Expense.depositAmount`)
   * and, when the split reconciles, emitted as its own category group.
   */
  depositAmount: number | null;
  /** How the receipt says it was paid (normalized), prefilled on the expense; null when it does not say. */
  paymentMethod: 'cash' | 'card' | 'transfer' | 'other' | null;
  /** Card label from the printed masked number ("Visa •1234"); only with paymentMethod 'card'. */
  paymentCard: string | null;
  currencyCode: string;
  description: string;
  categoryId: string | null;
  categorySuggestion: string | null;
  merchant: string | null;
  date: string | null;
  confidence: number;
  receiptItems: ReceiptItem[];
  /** Fuel-station receipts only (see `extractReceiptFuel`). Null when absent or not trustworthy. */
  fuel?: ReceiptFuel | null;
  location: { lat: number; lng: number; name: string } | null;
  /** Lines that cost more than usual for this user in this store. Always present; empty when nothing to report. */
  priceFindings: ReceiptCheckFinding[];
  /** Category groups derived from the receipt's own lines. Always present; empty when there is nothing to split. */
  categorySplits: ReceiptCategorySplitPayload[];
  /** SHA-256 of the scanned file's base64 text; the client hands it back on
   *  create so a later re-upload of the same file is caught before OCR (ABA-603). */
  fingerprint?: string;
  /** Server-signed scan token (ABA-642): present only when the server's own OCR passed
   *  every attestation gate. The client hands it back on the FIRST expense create so the
   *  receipt's lines may contribute to the community price map. Never stored. */
  scanAttestation?: string;
  /** A saved expense this receipt probably duplicates — same file, or same
   *  merchant/amount/currency/date ±1 day. A warning only; null when none. */
  possibleDuplicate?: ReceiptDuplicateMatch | null;
}

export interface CategoryWithName {
  id: string;
  name: string;
}

interface OcrContext {
  language: string;
  todayIso: string;
}

// Date format actually printed on receipts in each locale (verified against
// real Polish/Czech/Hungarian/etc. receipts — many ISO-first countries do NOT
// use DD.MM.YYYY on cash receipts, even though their conversational format
// looks European).
type ReceiptDateFormat = 'YYYY-MM-DD' | 'DD.MM.YYYY' | 'DD/MM/YYYY' | 'DD-MM-YYYY' | 'MM/DD/YYYY';

const DATE_FORMAT_BY_LANG: Record<string, ReceiptDateFormat> = {
  // ISO-first on receipts (Poland, Czechia, Slovakia, Slovenia, Finland, Sweden, Hungary)
  pl: 'YYYY-MM-DD',
  cs: 'YYYY-MM-DD',
  sk: 'YYYY-MM-DD',
  sl: 'YYYY-MM-DD',
  fi: 'YYYY-MM-DD',
  sv: 'YYYY-MM-DD',
  hu: 'YYYY-MM-DD',
  // DD.MM.YYYY (Germany / Austria / Switzerland / Norway / Russia / Ukraine / Belarus)
  de: 'DD.MM.YYYY',
  no: 'DD.MM.YYYY',
  ru: 'DD.MM.YYYY',
  ua: 'DD.MM.YYYY',
  be: 'DD.MM.YYYY',
  // DD/MM/YYYY (France / Italy / Spain / UK / Belgium / Brazil)
  fr: 'DD/MM/YYYY',
  it: 'DD/MM/YYYY',
  es: 'DD/MM/YYYY',
  br: 'DD/MM/YYYY',
  // DD-MM-YYYY (Portugal / Netherlands / Denmark)
  pt: 'DD-MM-YYYY',
  nl: 'DD-MM-YYYY',
  da: 'DD-MM-YYYY',
  // English defaults to US convention; UK trade receipts vary
  en: 'MM/DD/YYYY',
};

function getDateFormatForLang(lang: string): ReceiptDateFormat {
  return DATE_FORMAT_BY_LANG[lang.toLowerCase()] || 'YYYY-MM-DD';
}

// "Ambiguous" 03/04/2026 with no part >12: which side is the day?
// Everyone except US English defaults to day-first when reading slash-dates.
function isDayFirstLanguage(lang: string): boolean {
  return lang.toLowerCase() !== 'en';
}

function dateExampleForFormat(fmt: ReceiptDateFormat): string {
  // 3 April 2026 in the locale's typical receipt format
  switch (fmt) {
    case 'YYYY-MM-DD': return '2026-04-03';
    case 'DD.MM.YYYY': return '03.04.2026';
    case 'DD/MM/YYYY': return '03/04/2026';
    case 'DD-MM-YYYY': return '03-04-2026';
    case 'MM/DD/YYYY': return '04/03/2026';
  }
}

function todayInTimezone(timezone: string | null | undefined): string {
  const tz = timezone || 'UTC';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Static receipt extraction rules (sent as the `system` message). Must stay
 * free of any per-request interpolation so the prefix is cacheable.
 */
const RECEIPT_SYSTEM_PROMPT = `You extract structured data from receipts. Per-request context (today's date, the user's app language, available categories, an optional user note) arrives in the user message.

Return a JSON object with the following structure:
{
  "merchantName": "store/restaurant name or null if not found",
  "merchantAddress": "the STORE's own address on ONE line (street + building no, postal code, city) or null — see store-address rules below",
  "merchantStreet": "the STORE's street name + building number only, or null",
  "merchantCity": "the STORE's city/town, or null",
  "merchantPostalCode": "the STORE's postal code, or null",
  "merchantCountry": "country of the STORE as an English name or ISO code (infer from address/language/currency), or null",
  "date": "STRICT YYYY-MM-DD format only, or null. Use USER CONTEXT to pick the right format. Never invent the year — if year is unreadable, return null.",
  "time": "HH:MM format or null",
  "items": [
    {
      "description": "clean, normalized product name (see normalization rules below)",
      "canonicalName": "product name with size discriminators in title case (see canonicalName rules below)",
      "quantity": 1,
      "unitPrice": 10.00,
      "totalPrice": 10.00,
      "lineDiscount": null
    }
  ],
  "subtotal": number or null (sum BEFORE any discount and BEFORE tax, when shown),
  "discount": total discount amount as a POSITIVE number, or null,
  "deposit": total returnable-packaging deposit as a POSITIVE number, or null (see deposit rules below),
  "tax": number or null,
  "total": total amount the customer actually pays (after discount, including tax) — REQUIRED,
  "currency": "USD/EUR/PLN/etc",
  "paymentMethod": "cash" | "card" | "transfer" | "other" | null (see payment rules below),
  "paymentCard": the masked card number exactly as printed (e.g. "VISA ************1234", "**** 5678"), or null (see payment rules below),
  "suggestedCategory": "a category from the available list, or null if none of them genuinely fits this purchase — never pick the closest wrong one; a category that only shares a generic word with the purchase (e.g. 'Zakupy …' / 'Shopping …') is NOT a fit — groceries never go into a building-supplies category",
  "confidence": 0-1 confidence score
}

Payment rules (paymentMethod / paymentCard):
- Read the payment line the receipt prints, usually near the total: Polish "Forma płatności", "Płatność", "Gotówka", "Karta", "Karta płatnicza", "BLIK"; elsewhere "Cash", "Card", "Barzahlung", "EC-Karte", "Kartenzahlung", "Efectivo", "Tarjeta", "Espèces", "Carte", "Наличные", "Карта", "Готівка".
- "card" for any card or phone/watch card payment (Visa, Mastercard, Maestro, contactless, Apple Pay, Google Pay); "cash" for cash; "transfer" for BLIK, bank transfer or a payment from the bank account; "other" only for a voucher, gift card, meal card or loyalty points that paid the whole receipt.
- "Reszta" / change given back means cash. A receipt split across two methods: the one that paid the larger part.
- Return null when the receipt does not state how it was paid. Never guess from the store or the amount.
- paymentCard: only when paymentMethod is "card" AND a masked card number is printed (often on the terminal slip at the bottom). Copy it as printed; never invent digits. Otherwise null.

Store-address rules (merchantAddress / merchantStreet / merchantCity / merchantPostalCode / merchantCountry):
- These describe the PHYSICAL STORE where the purchase happened (the point of sale) — NOT the seller company's registered office, head office, or legal seat.
- Receipts (especially in Poland) frequently print BOTH the company's registered seat AND the store address. Example: a Biedronka receipt shows the store "89-632 Brusy, ul. Wojska Polskiego" alongside the company seat "Jeronimo Martins Polska S.A., 62-025 Kostrzyn, ul. Żniwna 5". ALWAYS pick the STORE address (Brusy) and IGNORE the registered seat (Kostrzyn) and the legal entity name.
- Never mix two different addresses into one field. merchantStreet/merchantCity/merchantPostalCode must all refer to the SAME (store) location.
- merchantAddress is the same store address as a single human-readable line; do NOT include the company legal name or the registered seat.
- If only the company seat is printed and there is no distinct store address, return null for all five fields rather than guessing.

Item name normalization rules for the "description" field:
- IMPORTANT: Preserve the actual product name from the receipt — do NOT replace it with a different brand or product
- Separate concatenated words with spaces (e.g. "PiwoZywiec0.5" -> "Piwo Zywiec 0.5L")
- Use proper capitalization for the words as printed on receipt (e.g. "coca cola" -> "Coca-Cola")
- Remove store-specific product codes, PLU numbers, and internal IDs
- Include size/weight/volume when present (e.g. "0.5L", "500g", "1kg")
- Keep the product name in the original receipt language
- Only fix obvious single-character OCR errors within the same word, do NOT guess or substitute brand names

${CANONICAL_NAME_RULES}

Discount extraction (read carefully — Polish/Lidl/Biedronka receipts often have many small discount lines that must be summed):
- Recognize ANY line that subtracts from the running total as a discount. Strong signals:
  (a) line label contains: DISCOUNT, RABAT, RABATT, REMISE, DESCUENTO, SCONTO, ZNIŻKA, ZNIZKA, UPUST, OPUST, OPUSTY, OPUSTY ŁĄCZNIE, PROMOCJA, AKCJA, OFERTA, СКИДКА, ЗНИЖКА, SAVINGS, GUTSCHEIN, BON, KUPON, COUPON, VOUCHER, "<store name> Plus voucher" / "<store name> Plus kupon" (e.g. "Lidl Plus voucher", "Lidl Plus kupon", "Biedronka rabat")
  (b) the line's amount is NEGATIVE (printed with a minus sign or in parentheses) — this alone is enough; treat the absolute value as a discount
- IMPORTANT for Polish (Biedronka/Lidl) receipts:
  - "Opust" lines under each item are PER-ITEM discounts (e.g. "Opust -4,56")
  - "OPUSTY ŁĄCZNIE" / "RABAT ŁĄCZNIE" prints the SUM of all per-item discounts
  - If both per-item Opust lines AND a "OPUSTY ŁĄCZNIE: -X,XX" total are present, use the ŁĄCZNIE total — do NOT add it to the per-item lines (would double-count)
- Output discount as a single POSITIVE number (drop the minus sign). It is the sum of ALL discounts on the receipt, the per-line ones below included
- Per-line discount ("lineDiscount" on an item): when one or more discount rows (Rabat, Opust, Upust, Promocja, Obniżka, Rabatt, Скидка, Знижка…) are printed DIRECTLY BENEATH a product line and belong to it, put the POSITIVE sum of those rows into that product's "lineDiscount" — and do NOT emit those rows as items of their own. The product's "totalPrice" stays its own printed value, BEFORE that discount
  - Coupons and vouchers ("Lidl Plus kupon", "Kupon", "Voucher", "Gutschein") and summary lines ("OPUSTY ŁĄCZNIE", "RABAT ŁĄCZNIE", "zaoszczędzono") are NOT per-line: they only count in the receipt "discount"
  - "lineDiscount" is null for every product with no discount row printed under it. Never derive it from "regular price vs sale price" markings, never spread a basket discount across lines
- Do NOT compute a discount from "regular price vs sale price" markings unless there is also an explicit discount line
- Receipt math layout:
  - Polish/EU style (VAT included in prices): items_sum − discount = post-discount total ("Suma PLN"), then optional packaging deposit ("kaucja") → final "DO ZAPŁATY"
  - US style (tax added on top): items_sum − discount + tax = total
  - Set "subtotal" to items_sum BEFORE discount (NOT the printed "Suma PLN" which is post-discount)
- "total" is the FINAL amount paid as printed on the receipt (DO ZAPŁATY / TOTAL / SUMMA / Итого)

Returnable-packaging deposit ("deposit"):
- Bottle and can deposits are printed in their OWN block BELOW the goods total, never as ordinary line items. Polish layout: "OPAKOWANIA ZWROTNE WYDANIA", then lines like "But Plastik kaucja 4 x 0,50 -> 2,00" and "Puszka Kaucja 5 x 0,50 -> 2,50", then "OPAKOWANIA ZWROTNE SUMA 4,50".
- Output the total of that block as a single POSITIVE number. If the receipt prints its own deposit sum, use that rather than re-adding the lines.
- Do NOT put deposit lines into "items" — they are not products. "total" (DO ZAPŁATY) already includes them.
- Other labels: kaucja, kaucja zwrotna, Pfand (DE), statiegeld (NL), consigne (FR), depósito (ES), заставна, депозит.
- Return null when the receipt has no such block.

Line values must be READ, never computed (the most damaging error you can make here):
- "totalPrice" is the number printed in that line's own value column ("Wartość" / "Wert" / "Value" / "Suma"). Copy it. Do NOT multiply quantity by unitPrice to produce it.
- "quantity" and "unitPrice" come from the Ilość and Cena columns. If what you read makes quantity × unitPrice disagree with the printed value, THE PRINTED VALUE WINS: keep it as totalPrice and correct the other two — or set quantity to 1 and unitPrice equal to that value.
- Columns on a narrow receipt sit close together and digits migrate between them. A real failure from production: a line printed "chust Dada 3x72szt  A  1 x  10,49  10,49" came back as quantity 10, unitPrice 4.09, totalPrice 40.90 — an internally consistent triple in which every number was wrong, overstating that receipt by 30 zł and destroying its category split.
- Never let pack notation inside the product NAME ("3x72szt", "4×130G") become the quantity. Quantity comes only from the Ilość column.

Check your own arithmetic before answering:
- Σ(items[].totalPrice) − discount + deposit should equal "total", within about 1%.
- If it does not, RE-READ the line items — especially the quantity and value columns. Do not adjust "total", "discount" or "deposit" to make the sum come out: those three are printed plainly at the foot of the receipt and are almost always right, while the line columns are where misreads happen.

Fuel ("fuel"):
- Only for a fuel-station receipt (Orlen, BP, Shell, Circle K, Lotos, Moya, Amic) that has a fuel line. Otherwise return null.
- Copy litres from the quantity printed on the fuel line (Ilość), price per litre from its Cena column, and fuelType from the product name (PB95, PB98, E10, benzyna = petrol; ON, diesel, Verva = diesel; LPG = lpg; anything else = other).
- READ these, never compute them. If the fuel line does not print both litres and price per litre, return null.

Date extraction:
- Output STRICTLY in YYYY-MM-DD form. If the receipt shows DD.MM.YYYY, convert it. Do not include time in this field.
- If the date is partially unreadable or the year is missing, return null. Do NOT guess year from "today's date".

Important:
- Extract EVERY line item if possible
- If currency symbol is not clear, guess based on merchant location/language
- Total is required - estimate from items if not clearly visible
- Be thorough but fast`;

const NULLABLE_STRING = { type: ['string', 'null'] } as const;
const NULLABLE_NUMBER = { type: ['number', 'null'] } as const;

/**
 * Strict structured-output schema for the receipt JSON (mirrors the shape in
 * RECEIPT_SYSTEM_PROMPT). `validateAndNormalizeReceipt` stays as defence.
 */
export const RECEIPT_RESPONSE_FORMAT = {
  type: 'json_schema' as const,
  json_schema: {
    name: 'receipt_extraction',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: [
        'merchantName', 'merchantAddress', 'merchantStreet', 'merchantCity', 'merchantPostalCode',
        'merchantCountry', 'date', 'time', 'items', 'subtotal', 'discount', 'deposit', 'tax', 'total',
        'currency', 'paymentMethod', 'paymentCard', 'suggestedCategory', 'confidence', 'fuel',
      ],
      properties: {
        merchantName: NULLABLE_STRING,
        merchantAddress: NULLABLE_STRING,
        merchantStreet: NULLABLE_STRING,
        merchantCity: NULLABLE_STRING,
        merchantPostalCode: NULLABLE_STRING,
        merchantCountry: NULLABLE_STRING,
        date: NULLABLE_STRING,
        time: NULLABLE_STRING,
        items: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['description', 'canonicalName', 'quantity', 'unitPrice', 'totalPrice', 'lineDiscount'],
            properties: {
              description: { type: 'string' },
              canonicalName: NULLABLE_STRING,
              quantity: NULLABLE_NUMBER,
              unitPrice: NULLABLE_NUMBER,
              totalPrice: { type: 'number' },
              lineDiscount: NULLABLE_NUMBER,
            },
          },
        },
        subtotal: NULLABLE_NUMBER,
        discount: NULLABLE_NUMBER,
        deposit: NULLABLE_NUMBER,
        tax: NULLABLE_NUMBER,
        total: NULLABLE_NUMBER,
        currency: NULLABLE_STRING,
        paymentMethod: { type: ['string', 'null'], enum: ['cash', 'card', 'transfer', 'other', null] },
        paymentCard: NULLABLE_STRING,
        suggestedCategory: NULLABLE_STRING,
        confidence: NULLABLE_NUMBER,
        fuel: {
          anyOf: [
            { type: 'null' },
            {
              type: 'object',
              additionalProperties: false,
              required: ['litres', 'pricePerLitre', 'fuelType'],
              properties: {
                litres: NULLABLE_NUMBER,
                pricePerLitre: NULLABLE_NUMBER,
                fuelType: { type: 'string', enum: ['petrol', 'diesel', 'lpg', 'other'] },
              },
            },
          ],
        },
      },
    },
  },
};

/**
 * The request with the correction note appended to the text of the LAST
 * message (the per-request user message). The static system prompt in front
 * of it is left untouched so it stays a cacheable prefix. Returns a new
 * object; handles string content and content arrays.
 */
function withUserCorrection<T>(request: T, note: string): T {
  const req = request as any;
  const messages: any[] | undefined = req?.messages;
  if (!messages?.length) return request;
  const last = messages[messages.length - 1];
  let content: any;
  if (typeof last.content === 'string') {
    content = `${last.content}

${note}`;
  } else if (Array.isArray(last.content)) {
    const index = last.content.findIndex((p: any) => p?.type === 'text' && typeof p.text === 'string');
    if (index === -1) return request;
    content = last.content.map((p: any, i: number) => (i === index ? { ...p, text: `${p.text}

${note}` } : p));
  } else {
    return request;
  }
  return { ...req, messages: [...messages.slice(0, -1), { ...last, content }] } as T;
}

/** Output budget for a receipt image scan; a 3–4 part long receipt gets more. */
const OCR_MAX_TOKENS = 4096;
const OCR_MAX_TOKENS_LONG = 6144;
/** A multi-part receipt is 2–4 photos. */
/** `image/jpg` is not a registered type; the vision API wants `image/jpeg`. */
function normalizeImageMime(mime?: string): string {
  const m = (mime || 'image/jpeg').toLowerCase();
  return m === 'image/jpg' ? 'image/jpeg' : m;
}

export const RECEIPT_PARTS_MIN = 2;
export const RECEIPT_PARTS_MAX = 4;

// `readReceipt`'s corrective re-read (see its doc comment) is a real, full
// second vision call — the same shape and cost as the first — issued only
// when reconciliation fails. `AiUsageGuard`'s `@TrackAiUsage('ocr', 2.0)`
// fires as a canActivate guard BEFORE this service ever runs, so it can only
// ever record the fixed first-call cost; this constant is what makes the
// re-read visible to admin AI-COGS as its own line, via
// `UsageTrackingService.recordAdditionalUsage` (see docs/tech-debt/
// ocr-reread-cost-not-tracked.md). Deliberately not folded into the 'ocr'
// quota cost — see that method's doc comment.
export const OCR_REREAD_FEATURE_TYPE = 'ocr_reread';
const OCR_REREAD_COST_UNITS = 2.0;

/** Replaces every URL in untrusted text with a neutral placeholder (nothing in a mail may be fetched or echoed). */
export function stripUrlsFromText(text: string): string {
  return (text ?? '').replace(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, '[link]');
}


@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly receiptFinalizer: ReceiptFinalizerService,
    private readonly receiptPdf: ReceiptPdfService,
    private readonly subscriptions: UsageTrackingService,
    @Optional() private readonly receiptDuplicates?: ReceiptDuplicateService,
  ) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('OPENAI_API_KEY'),
    });
  }

  /**
   * The STATIC half of the receipt prompt: extraction rules + JSON shape. It
   * is byte-identical for every request (no date, language, categories or
   * note), so it is sent as the `system` message and forms a prompt prefix
   * OpenAI can cache across requests. Anything per-request belongs in
   * `buildReceiptUserText`.
   */
  private buildReceiptSystemPrompt(): string {
    return RECEIPT_SYSTEM_PROMPT;
  }

  /** The per-request half: date, app language, categories, receipt text, user note. */
  private buildReceiptUserText(
    categoryNames: string,
    source: 'image' | 'text',
    context: OcrContext,
    userPrompt?: string,
    receiptText?: string,
  ): string {
    const sourceLabel = source === 'image' ? 'receipt image' : 'receipt text';
    const localFmt = getDateFormatForLang(context.language);
    const localExample = dateExampleForFormat(localFmt);
    const dayFirstNote = isDayFirstLanguage(context.language)
      ? `If the date appears as "DD/MM/YYYY", "DD.MM.YYYY", or "DD-MM-YYYY", the FIRST number is the DAY (not the month). Example: "12/04/2026" = 12 April 2026, NOT 4 December.`
      : `The user's locale is US English: ambiguous slash-dates are MM/DD/YYYY by default. Trust the merchant's country if it's outside the US.`;

    let prompt = `Analyze this ${sourceLabel} and extract all information, following the extraction rules.

USER CONTEXT (use as a tiebreaker for ambiguous formats):
- Today's date: ${context.todayIso} — any extracted date MUST NOT be more than 7 days after this.
- User app language: "${context.language}". On receipts in this locale, dates are typically printed as ${localFmt} (example: 3 April 2026 → "${localExample}").
- ${dayFirstNote}
- If the receipt itself indicates a different country (merchant address, language, currency), trust the RECEIPT's locale over the user's app language.
- ALWAYS output the date strictly as YYYY-MM-DD regardless of how it appears on the receipt.

Available expense categories for classification: ${categoryNames}
`;

    if (source === 'text' && receiptText) {
      prompt += `
Receipt text (extracted via pdf-parse — spacing may be lost, columns may be misaligned, but the content is correct):
---
${receiptText}
---
`;
    }

    if (userPrompt) {
      const safeNote = sanitizeForPrompt(userPrompt, 200);
      if (safeNote) {
        prompt += `

User note about this receipt: "${safeNote}"`;
      }
    }

    return prompt;
  }

  /**
   * One model reading of a receipt — and a second one when the first does not
   * add up.
   *
   * The model is not reproducible: the same PDF, the same prompt, three scans,
   * three different line totals and two different readings of the same printed
   * discount (see `receipt-reconcile.ts`). Tightening the prompt removed one
   * class of error and left the variance. So rather than requiring the model to
   * be right every time, this asks again exactly when the receipt's own
   * arithmetic says it was wrong, and keeps whichever reading reconciles.
   *
   * The extra call is only ever spent on a scan that was already going to
   * produce no category split, and `betterRead` can only improve on the first
   * reading, never replace it with a worse one.
   *
   * The retry re-issues the IDENTICAL request on purpose: what is wanted is a
   * second independent sample, not a differently-worded question.
   *
   * `userId`/`accountId` are only used to attribute the re-read's real OpenAI
   * cost to the right account for admin AI-COGS (see
   * `OCR_REREAD_FEATURE_TYPE`) — they play no role in the reconciliation
   * logic itself.
   */
  private async readReceipt(
    label: string,
    // Typed loosely because the four call sites build genuinely different
    // request shapes (image content, plain text, file attachment).
    request: any,
    context: OcrContext,
    userId: string,
    accountId: string,
  ): Promise<ParsedReceipt & { suggestedCategory?: string }> {
    const readOnce = async (
      req: any = request,
    ): Promise<ParsedReceipt & { suggestedCategory?: string }> => {
      const response = await this.openai.chat.completions.create({ ...NO_REASONING, ...req });
      logCacheUsage(this.logger, `ocr/${label}`, (response as any).usage);
      const choice = (response as any).choices?.[0];
      const content = choice?.message?.content;
      // Length and finish_reason only: the model's reading IS the receipt (merchant, lines, totals).
      this.logger.log(
        `[${label}] GPT response: ${typeof content === 'string' ? content.length : 0} chars, finish_reason: ${choice?.finish_reason}`,
      );
      if (!content) throw new Error('No response from AI');
      if (choice?.finish_reason === 'length') {
        this.logger.warn(`[${label}] Response was truncated (finish_reason=length), attempting to parse anyway`);
      }
      return this.validateAndNormalizeReceipt(JSON.parse(content), context);
    };

    const first = await readOnce();
    if (!needsReread(first, RECEIPT_RECONCILE_TOLERANCE_PCT)) return first;

    const firstGap = reconciliationGapPct(first);
    this.logger.warn(`[${label}] lines miss the total by ${firstGap?.toFixed(1)}% — re-reading once`);

    // The re-read is CORRECTIVE, not a blind resample.
    //
    // Six readings of one Biedronka receipt produced line sums of 345.16,
    // 294.28, 311.97, 306.05, 385.14 and 416.63 against a true 299.82 — only
    // two reconciled. Resampling the identical question converges far too
    // slowly to be worth a second vision call.
    //
    // What makes correction possible is that the failing readings are not
    // uniformly bad: in the 416.63 reading the model reported `subtotal`
    // 299.82, `discount` 70.34, `deposit` 4.50 and `total` 233.98 — every
    // footer figure exactly right — while its own line items contradicted
    // them. It is the Ilość column that gets misread (a "chust Dada 3x72szt"
    // priced 1 x 10.49 came back as 10 x 10.49), usually because the pack
    // notation printed inside the product NAME is taken for the quantity.
    //
    // So the second pass is handed the arithmetic it failed, and pointed at
    // the column that is actually wrong. `betterRead` still decides which
    // reading survives, so a corrective pass that comes back worse is
    // discarded exactly as a blind one would be.
    const correction = buildCorrectionNote(first, firstGap ?? 0);

    // The second vision call is about to be dispatched and billed by OpenAI
    // regardless of how the response turns out below (parse failure, a worse
    // reading, or a genuine improvement) — record it now, once, so a failed
    // or discarded re-read still shows up as real spend in admin AI-COGS.
    void this.subscriptions.recordAdditionalUsage(
      userId,
      OCR_REREAD_FEATURE_TYPE,
      OCR_REREAD_COST_UNITS,
      accountId,
    );

    let second: ParsedReceipt & { suggestedCategory?: string };
    try {
      second = await readOnce(withUserCorrection(request, correction));
    } catch (error) {
      // A failed re-read must never cost the user the reading already in hand.
      this.logger.warn(`[${label}] re-read failed, keeping the first reading: ${error instanceof SyntaxError ? 'invalid JSON' : error}`);
      return first;
    }

    const chosen = betterRead(first, second);
    this.logger.log(
      `[${label}] corrective re-read gap ${reconciliationGapPct(second)?.toFixed(1)}% vs ${firstGap?.toFixed(1)}% — keeping the ${chosen === second ? 'second' : 'first'} reading`,
    );
    return chosen;
  }

  private async getExpenseCategories(accountId: string): Promise<CategoryWithName[]> {
    return this.prisma.category.findMany({
      where: {
        OR: [{ isSystem: true }, { accountId }],
        type: 'expense',
        isDeleted: false,
        isArchived: false,
      },
    });
  }

  private async getUserOcrPrefs(userId: string): Promise<{ aiModel: string | null; context: OcrContext }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { aiModel: true, language: true, timezone: true },
    });
    return {
      aiModel: user?.aiModel ?? null,
      context: {
        language: user?.language || 'en',
        todayIso: todayInTimezone(user?.timezone),
      },
    };
  }

  private validateAndNormalizeReceipt(
    parsed: ParsedReceipt & { suggestedCategory?: string },
    context: OcrContext,
  ): ParsedReceipt & { suggestedCategory?: string } {
    parsed.date = this.normalizeDate(parsed.date, context);

    const subtotal = typeof parsed.subtotal === 'number' && Number.isFinite(parsed.subtotal) ? parsed.subtotal : null;
    const total = typeof parsed.total === 'number' && Number.isFinite(parsed.total) ? parsed.total : null;
    const tax = typeof parsed.tax === 'number' && Number.isFinite(parsed.tax) ? parsed.tax : 0;
    const rawDiscount = typeof parsed.discount === 'number' && Number.isFinite(parsed.discount) ? Math.abs(parsed.discount) : null;

    let discount = rawDiscount;

    // Deposits are a handful of 0.50 charges, never the basket. A model that
    // returns something the size of the receipt has read the wrong number, and
    // feeding that to the split gate would widen the tolerance rather than
    // explain a gap — the opposite of why it is passed at all.
    //
    // Normalized BEFORE the discount check below, which needs it: a Polish
    // receipt's "DO ZAPŁATY" total includes the deposit printed under
    // "Suma PLN", so without it a correct discount fails the check and is
    // replaced by `subtotal − total` — understated by exactly the deposit.
    const rawDeposit =
      typeof parsed.deposit === 'number' && Number.isFinite(parsed.deposit) ? Math.abs(parsed.deposit) : null;
    let deposit = rawDeposit !== null && rawDeposit > 0 ? rawDeposit : null;
    if (deposit !== null && total !== null && deposit >= total) {
      this.logger.warn(`[OCR] Deposit ${deposit} >= total ${total} — discarding implausible deposit`);
      deposit = null;
    }
    parsed.deposit = deposit;
    const depositPaid = deposit ?? 0;

    if (discount !== null && total !== null && discount >= total) {
      // Coupons can take most of a basket (1746 of goods paid with 86), so a
      // discount larger than the amount due is not misread by itself. Kept only
      // when the lines confirm it — lines − discount + deposit reconciles with
      // the total — so a total misread as the discount is still dropped.
      const gap = reconciliationGapPct({ items: parsed.items, discount, deposit: depositPaid, total });
      if (gap !== null && gap <= RECEIPT_RECONCILE_TOLERANCE_PCT) {
        this.logger.log(`[OCR] Discount ${discount} >= total ${total} kept: the lines confirm it`);
      } else {
        this.logger.warn(`[OCR] Discount ${discount} >= total ${total} — discarding implausible discount`);
        discount = null;
      }
    }

    if (subtotal !== null && total !== null) {
      // Math invariant has two valid forms:
      //   (a) tax-exclusive (US-style): subtotal − discount + tax = total
      //   (b) tax-inclusive (EU-style, e.g. Polish VAT embedded in prices):
      //       subtotal − discount = total (tax is informational)
      // and in both the total additionally carries the packaging deposit.
      // Leaving it out is not a rounding matter: an 8-can deposit is 4.00,
      // over the tolerance on a small basket, and the derivation below then
      // overwrote a correctly read discount with one short by the deposit.
      const tolerance = Math.max(0.5, Math.abs(total) * 0.03);
      const exclExpected = subtotal - (discount ?? 0) + tax + depositPaid;
      const inclExpected = subtotal - (discount ?? 0) + depositPaid;
      const exclOk = Math.abs(exclExpected - total) <= tolerance;
      const inclOk = Math.abs(inclExpected - total) <= tolerance;

      if (!exclOk && !inclOk) {
        let derived: number | null = null;
        if (subtotal + depositPaid > total + 0.01) {
          derived = Math.round((subtotal + depositPaid - total) * 100) / 100;
        } else if (subtotal + tax + depositPaid > total + 0.01) {
          derived = Math.round((subtotal + tax + depositPaid - total) * 100) / 100;
        }
        if (derived !== null && derived > 0.01 && derived < subtotal) {
          this.logger.log(`[OCR] Discount reconciled: model=${rawDiscount} -> derived=${derived} (subtotal=${subtotal}, tax=${tax}, deposit=${depositPaid}, total=${total})`);
          discount = derived;
        } else {
          if (discount !== null) {
            this.logger.warn(`[OCR] Cannot reconcile discount=${rawDiscount} against subtotal=${subtotal} tax=${tax} total=${total}; clearing discount`);
          }
          discount = null;
        }
      }
    }

    parsed.discount = discount;

    if (parsed.items && parsed.items.length > 0) {
      // The model's own per-line discounts: null → absent, clamped to the line.
      parsed.items = normalizeLineDiscounts(parsed.items);
      // Some receipts print discounts as their own line ("OPUST PIWO ... -8,00") and the
      // model sometimes emits those as negative line items. Pull them out of the product
      // list and fold their value into the receipt discount. This only cleans the item
      // list + the informational discount — it never touches the paid total (`amount`).
      const { items: products, discount: reconciledDiscount, removedCount } = extractReceiptDiscounts(
        parsed.items,
        parsed.discount,
      );
      if (removedCount > 0) {
        this.logger.log(`[OCR] Folded ${removedCount} discount line item(s) into receipt discount (discount=${reconciledDiscount})`);
        parsed.items = products;
        parsed.discount = reconciledDiscount;
      }
      for (const item of parsed.items) {
        item.canonicalName = item.canonicalName?.trim() || buildCanonicalNameFallback(item.description) || undefined;
      }
    }

    // Last, on the final items/discount/deposit — so the discount-line fold
    // above is already accounted for.
    //
    // A discount whose value the line items have ALREADY had taken off must not
    // be subtracted again. The checks earlier in this method cannot catch that
    // case and in fact bless it: the tax-exclusive form
    // `subtotal - discount + tax = total` is satisfied identically whenever the
    // model mistakes the VAT line for a discount, because the two cancel. That
    // is exactly what happened on 2026-08-27 — a Sinsay receipt whose
    // `Podatek PTU 3,01` came back as `discount: 3.01` reconciled perfectly and
    // then produced no category split, because Sum(lines) - 3.01 misses the
    // total by 19%.
    if (isDiscountAlreadyInLines(parsed, RECEIPT_RECONCILE_TOLERANCE_PCT)) {
      this.logger.warn(
        `[OCR] Discount ${parsed.discount} is already reflected in the line values (they reconcile with the total without it) - clearing it`,
      );
      parsed.discount = null;
    }

    // Per-line discounts last of all, on the final discount: Σ lineDiscount must not
    // exceed it, and lines that only add up without their discounts lose them.
    if (parsed.items && parsed.items.length > 0) {
      const reconciled = reconcileLineDiscounts(parsed, RECEIPT_RECONCILE_TOLERANCE_PCT);
      parsed.items = reconciled.items;
      parsed.discount = reconciled.discount;
    }

    parsed.fuel = extractReceiptFuel((parsed as { fuel?: unknown }).fuel, parsed.items ?? []);

    return parsed;
  }

  private normalizeDate(raw: string | null, context: OcrContext): string | null {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    let normalized: string | null = null;

    // ISO-style YYYY-MM-DD (also accept ISO with "." or "/" separators —
    // some Polish/Czech receipts emit "2026.04.03" or "2026/04/03")
    const isoMatch = trimmed.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (isoMatch) {
      const yyyy = isoMatch[1];
      const mm = parseInt(isoMatch[2], 10);
      const dd = parseInt(isoMatch[3], 10);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        normalized = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      }
    } else {
      const dmy = trimmed.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})/);
      if (dmy) {
        const a = parseInt(dmy[1], 10);
        const b = parseInt(dmy[2], 10);
        let yyyy = dmy[3];
        if (yyyy.length === 2) yyyy = `20${yyyy}`;
        let day: number;
        let month: number;
        if (a > 12 && b <= 12) {
          day = a;
          month = b;
        } else if (b > 12 && a <= 12) {
          month = a;
          day = b;
        } else if (isDayFirstLanguage(context.language)) {
          day = a;
          month = b;
        } else {
          month = a;
          day = b;
        }
        if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
          normalized = `${yyyy}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
      }
    }

    if (!normalized) {
      this.logger.warn(`[OCR] Date "${raw}" did not match any known format; setting null`);
      return null;
    }

    const parsedDate = new Date(`${normalized}T12:00:00Z`);
    if (isNaN(parsedDate.getTime())) {
      this.logger.warn(`[OCR] Date "${raw}" -> "${normalized}" is not a valid Date; setting null`);
      return null;
    }

    const today = new Date(`${context.todayIso}T12:00:00Z`);
    const diffDays = (parsedDate.getTime() - today.getTime()) / 86400000;
    if (diffDays > 7) {
      this.logger.warn(`[OCR] Date "${normalized}" is ${diffDays.toFixed(0)} days in the future; setting null`);
      return null;
    }
    if (diffDays < -3650) {
      this.logger.warn(`[OCR] Date "${normalized}" is more than 10 years in the past; setting null`);
      return null;
    }

    if (raw !== normalized) {
      this.logger.log(`[OCR] Date normalized: "${raw}" -> "${normalized}"`);
    }
    return normalized;
  }

  async parseReceipt(
    imageBase64: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    imageDataUrl?: string,
    scanOptions: ReceiptFinalizeOptions = {},
  ): Promise<ReceiptExpense> {
    this.logger.log(`[Vision] Image base64 size: ${(imageBase64.length / 1024).toFixed(1)}KB`);
    return this.scanReceiptImages(
      [imageDataUrl || `data:image/jpeg;base64,${imageBase64}`],
      receiptFingerprint(imageBase64),
      userId,
      accountId,
      userPrompt,
      scanOptions,
    );
  }

  /**
   * One long receipt photographed as 2–4 overlapping parts, top to bottom.
   * ONE model call reads all parts (the overlap rule lives in
   * `RECEIPT_PARTS_INSTRUCTIONS`), then the result goes through exactly the
   * single-scan pipeline (`scanReceiptImages`): validation and normalization,
   * corrective re-read, the finalizer (reconciliation, category split, price
   * check, attestation gates) and the duplicate check — with a fingerprint over
   * all parts in order. PDFs cannot be combined with parts.
   */
  async parseReceiptParts(
    parts: ReceiptImagePart[],
    userId: string,
    accountId: string,
    userPrompt?: string,
    scanOptions: ReceiptFinalizeOptions = {},
  ): Promise<ReceiptExpense> {
    if (!Array.isArray(parts) || parts.length < RECEIPT_PARTS_MIN || parts.length > RECEIPT_PARTS_MAX) {
      throw new BadRequestException('parts_count');
    }
    for (const p of parts) {
      if (!p?.imageBase64 || typeof p.imageBase64 !== 'string') {
        throw new BadRequestException('parts_empty');
      }
      if ((p.mimeType ?? '').toLowerCase() === 'application/pdf') {
        throw new BadRequestException('parts_with_pdf');
      }
      const mime = (p.mimeType ?? '').toLowerCase();
      if (mime && !RECEIPT_PART_MIME_TYPES.includes(mime)) throw new BadRequestException('parts_mime');
    }
    // Sizes only — never the bytes.
    this.logger.log(
      `[Vision] ${parts.length} receipt parts, base64 sizes: ${parts.map((p) => `${(p.imageBase64.length / 1024).toFixed(1)}KB`).join(', ')}`,
    );
    return this.scanReceiptImages(
      parts.map((p) => `data:${normalizeImageMime(p.mimeType)};base64,${p.imageBase64}`),
      receiptFingerprintParts(parts.map((p) => p.imageBase64)),
      userId,
      accountId,
      userPrompt,
      scanOptions,
      RECEIPT_PARTS_INSTRUCTIONS,
    );
  }

  /**
   * The image-scan pipeline shared by a single photo and a multi-part receipt:
   * the prompt, one vision call over every image in order (plus the corrective
   * re-read in `readReceipt`), the finalizer, and the duplicate check.
   */
  private async scanReceiptImages(
    imageUrls: string[],
    fingerprint: string,
    userId: string,
    accountId: string,
    userPrompt: string | undefined,
    scanOptions: ReceiptFinalizeOptions,
    extraInstructions?: string,
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    let prompt = this.buildReceiptUserText(categoryNames, 'image', context, userPrompt);
    if (extraInstructions) prompt += '\n\n' + extraInstructions;

    // OCR needs more tokens than chat — receipts with many items produce large JSON;
    // a receipt long enough to need 3+ photos gets more room.
    const ocrMaxTokens = imageUrls.length >= 3 ? OCR_MAX_TOKENS_LONG : OCR_MAX_TOKENS;

    this.logger.log(`[Vision] Using model: ${aiModel} (forced for OCR), maxTokens: ${ocrMaxTokens}`);

    const normalized = await this.readReceipt('Vision', {
      model: aiModel,
      messages: [
        { role: 'system', content: this.buildReceiptSystemPrompt() },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            ...imageUrls.map((url) => ({
              type: 'image_url',
              image_url: {
                url,
                detail: 'high',
              },
            })),
          ],
        },
      ],
      max_completion_tokens: ocrMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    return await this.withDuplicateInfo(
      await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions),
      fingerprint,
      accountId,
    );
  }

  /**
   * Stage 2 of the duplicate warning (ABA-603): after OCR, before any save. The
   * same-file check runs again here too, so a client that skipped the free
   * pre-check (an older app build, the income or re-extract flows) still learns
   * of an exact re-upload. Never throws — a failed check reads as "none".
   */
  private async withDuplicateInfo(receipt: ReceiptExpense, fingerprint: string, accountId: string): Promise<ReceiptExpense> {
    let possibleDuplicate: ReceiptDuplicateMatch | null = null;
    if (this.receiptDuplicates) {
      possibleDuplicate =
        (await this.receiptDuplicates.findByFingerprint(accountId, fingerprint)) ??
        (await this.receiptDuplicates.findLikely(accountId, receipt));
    }
    return { ...receipt, fingerprint, possibleDuplicate };
  }

  async parseReceiptPdf(
    pdfBase64: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    scanOptions: ReceiptFinalizeOptions = {},
    password?: string,
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;

    const ocrMaxTokens = 4096;

    const buffer = Buffer.from(pdfBase64, 'base64');
    const { text: trimmedText, meaningfulTextLength, hasMeaningfulText } = await this.receiptPdf.extractText(buffer, password);

    if (hasMeaningfulText) {
      // Text-based PDF — use cheaper text-only GPT call. NEVER attested (ABA-642 audit
      // HIGH 2): a text layer is whatever its author typed, so it is treated like plain
      // text. Only an image scan or a scanned (rasterised) PDF below may attest.
      return this.parseReceiptText(trimmedText, userId, accountId, userPrompt, { fingerprintSource: pdfBase64, logTag: 'PDF', scanOptions: { ...scanOptions, attest: false } });
    }

    // Scanned PDF — send the full PDF as a file
    this.logger.log(`[PDF] Insufficient meaningful text (${meaningfulTextLength} chars), sending full PDF as file with model: ${aiModel}`);
    return this.parseReceiptFile(pdfBase64, userId, accountId, context, userPrompt, aiModel, ocrMaxTokens, scanOptions, password);
  }

  /**
   * Extracts a receipt from PLAIN TEXT only (a text-layer PDF, or an e-mail body
   * forwarded to the inbound-mail address, ABA-644). The model receives exactly
   * one text message: no `image_url`, no `file` part, so there is nothing the
   * provider could fetch. Any `http(s)://`/`www.` URL inside the text is replaced
   * by a placeholder before it reaches the prompt — an e-mail is attacker-written,
   * and a tracking link is neither needed for extraction nor safe to echo.
   * `fingerprintSource` is the base64 the duplicate fingerprint is taken over
   * (the PDF's own bytes for a PDF; defaults to the text for an e-mail body).
   */
  async parseReceiptText(
    text: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    options: { fingerprintSource?: string; logTag?: string; scanOptions?: ReceiptFinalizeOptions } = {},
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;
    const ocrMaxTokens = 4096;
    const safeText = stripUrlsFromText(text);

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    const prompt = this.buildReceiptUserText(categoryNames, 'text', context, userPrompt, safeText);

    this.logger.log(`[${options.logTag ?? 'Text'}] Using text-based parsing with model: ${aiModel}, maxTokens: ${ocrMaxTokens}`);

    const normalized = await this.readReceipt(options.logTag ?? 'Text', {
      model: aiModel,
      messages: [
        { role: 'system', content: this.buildReceiptSystemPrompt() },
        { role: 'user', content: prompt },
      ],
      max_completion_tokens: ocrMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    const fingerprintSource = options.fingerprintSource ?? Buffer.from(text, 'utf8').toString('base64');
    return await this.withDuplicateInfo(
      // ABA-642: plain text (an e-mail body, a text-layer PDF) is attacker-written, so
      // it NEVER earns a scan attestation, whatever the caller asks. The token proves
      // "our OCR read this document", not that it is a genuine receipt — which is only
      // a meaningful claim for pixels (an image / rasterised PDF), not typed text.
      await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, {
        ...(options.scanOptions ?? {}),
        attest: false,
      }),
      receiptFingerprint(fingerprintSource),
      accountId,
    );
  }

  private async parseReceiptFile(
    pdfBase64: string,
    userId: string,
    accountId: string,
    context: OcrContext,
    userPrompt?: string,
    aiModel?: string,
    maxTokens?: number,
    scanOptions: ReceiptFinalizeOptions = {},
    password?: string,
  ): Promise<ReceiptExpense> {
    const resolvedModel = aiModel || AI_MODELS.receiptOcr;
    const resolvedMaxTokens = maxTokens || 4096;
    this.logger.log(`[PDF-File] Using model: ${resolvedModel}, maxTokens: ${resolvedMaxTokens}`);

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    const prompt = this.buildReceiptUserText(categoryNames, 'image', context, userPrompt);

    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    let imageContents: Array<{ type: 'image_url'; image_url: { url: string; detail: 'high' } }>;
    try {
      const pngs = await this.receiptPdf.renderToPngs(pdfBuffer, undefined, undefined, password);
      this.logger.log(`[PDF-File] Rendered ${pngs.length} page(s) to PNG; total size: ${(pngs.reduce((s, b) => s + b.length, 0) / 1024).toFixed(1)}KB`);
      imageContents = pngs.map((png) => ({
        type: 'image_url' as const,
        image_url: {
          url: `data:image/png;base64,${png.toString('base64')}`,
          detail: 'high' as const,
        },
      }));
    } catch (err) {
      this.logger.error(`[PDF-File] pdftoppm rendering failed, falling back to raw PDF file upload: ${err instanceof Error ? err.message : err}`);
      // The provider cannot open a locked file, and it never gets the password. pdftoppm cuts
      // passwords at 32 bytes, so a long one can open the text layer and still fail here; the
      // PDF_PASSWORD_ prefix makes the controller refund the scan.
      if (password) {
        throw new BadRequestException({
          code: 'PDF_PASSWORD_UNSUPPORTED',
          message: 'This locked scan could not be read. Remove the password and upload it again.',
        });
      }
      const normalized = await this.readReceipt('PDF-File-fallback', {
        model: resolvedModel,
        messages: [
          { role: 'system', content: this.buildReceiptSystemPrompt() },
          {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'file', file: { filename: 'receipt.pdf', file_data: `data:application/pdf;base64,${pdfBase64}` } },
          ],
        },
        ],
        max_completion_tokens: resolvedMaxTokens,
        response_format: RECEIPT_RESPONSE_FORMAT,
      }, context, userId, accountId);
      return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), receiptFingerprint(pdfBase64), accountId);
    }

    const normalized = await this.readReceipt('PDF-File', {
      model: resolvedModel,
      messages: [
        { role: 'system', content: this.buildReceiptSystemPrompt() },
        {
          role: 'user',
          content: [{ type: 'text', text: prompt }, ...imageContents],
        },
      ],
      max_completion_tokens: resolvedMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), receiptFingerprint(pdfBase64), accountId);
  }

  async extractTextFromImage(imageBase64: string, userId?: string): Promise<string> {
    let aiModel = AI_MODELS.receiptOcr;
    if (userId) {
      const userPref = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
      aiModel = resolveAiModel(userPref?.aiModel).model;
    }

    const response = await this.openai.chat.completions.create({
      model: aiModel,
      ...NO_REASONING,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract and return ALL text visible in this image. Return plain text only, preserving the layout as much as possible.',
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
      max_completion_tokens: 1500,
    });
    logCacheUsage(this.logger, 'ocr/extract-text', response.usage);

    return response.choices[0]?.message?.content || '';
  }
}
