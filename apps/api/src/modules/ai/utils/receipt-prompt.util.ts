import { sanitizeForPrompt } from './sanitize';
import { CANONICAL_NAME_RULES } from '../prompts/canonical-name-rules';

/** What the receipt prompt and the date parsing know about the user. */
export interface OcrContext {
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
export function isDayFirstLanguage(lang: string): boolean {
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

export function todayInTimezone(timezone: string | null | undefined): string {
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

Document kind ("documentKind"):
- "utility_bill" for an invoice or settlement for electricity, gas, water or heating of a home, with the consumption billed.
- "payment_plan" for a schedule of several FUTURE advance or fixed payments with their due dates (e.g. "Plan zaliczkowy", "harmonogram wpłat", "Abschlagsplan"). For it "total" is the sum of the schedule.
- null for everything else: shop, restaurant and fuel receipts, and any other invoice.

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
        'currency', 'paymentMethod', 'paymentCard', 'suggestedCategory', 'confidence', 'fuel', 'documentKind',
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
        documentKind: { type: ['string', 'null'], enum: ['utility_bill', 'payment_plan', null] },
      },
    },
  },
};

/**
 * The STATIC half of the receipt prompt: extraction rules + JSON shape. It
 * is byte-identical for every request (no date, language, categories or
 * note), so it is sent as the `system` message and forms a prompt prefix
 * OpenAI can cache across requests. Anything per-request belongs in
 * `buildReceiptUserText`.
 */
export function buildReceiptSystemPrompt(): string {
  return RECEIPT_SYSTEM_PROMPT;
}

/** The per-request half: date, app language, categories, receipt text, user note. */
export function buildReceiptUserText(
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
 * The request with the correction note appended to the text of the LAST
 * message (the per-request user message). The static system prompt in front
 * of it is left untouched so it stays a cacheable prefix. Returns a new
 * object; handles string content and content arrays.
 */
export function withUserCorrection<T>(request: T, note: string): T {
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

/** Replaces every URL in untrusted text with a neutral placeholder (nothing in a mail may be fetched or echoed). */
export function stripUrlsFromText(text: string): string {
  return (text ?? '').replace(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, '[link]');
}
