"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var OcrService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OcrService = exports.OCR_REREAD_FEATURE_TYPE = exports.RECEIPT_PARTS_MAX = exports.RECEIPT_PARTS_MIN = exports.RECEIPT_RESPONSE_FORMAT = void 0;
exports.buildCanonicalNameFallback = buildCanonicalNameFallback;
exports.stripUrlsFromText = stripUrlsFromText;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("./model-resolver");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const sanitize_1 = require("../utils/sanitize");
const receipt_discount_1 = require("../utils/receipt-discount");
const receipt_reconcile_1 = require("../utils/receipt-reconcile");
const receipt_duplicate_service_1 = require("../../expenses/receipt-duplicate.service");
const receipt_finalizer_service_1 = require("./receipt-finalizer.service");
const receipt_pdf_service_1 = require("./receipt-pdf.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const canonical_name_rules_1 = require("../prompts/canonical-name-rules");
const receipt_parts_prompt_1 = require("../prompts/receipt-parts.prompt");
const receipt_fuel_1 = require("../utils/receipt-fuel");
function buildCanonicalNameFallback(description) {
    const tokens = description.split(/\s+/);
    const result = [];
    let textCount = 0;
    for (const token of tokens) {
        const multiplierSize = token.match(/^\d+[xX×](\d+([.,]\d+)?[GgKkLlMmDd]{1,3})$/i);
        if (multiplierSize) {
            result.push(multiplierSize[1]);
            continue;
        }
        const isSizeToken = /^\d+([.,]\d+)?(G|KG|DAG|MG|ML|CL|DL|L)$/i.test(token) ||
            /^\d+([.,]\d+)?%$/.test(token);
        if (isSizeToken) {
            result.push(token);
            continue;
        }
        const isNoise = /^\d+([.,]\d+)?$/.test(token) ||
            /^\d+[xX×]$/i.test(token) ||
            /^\d+(SZT|SZTUK|SZTUKI|PCS|PACK|OPAK|PKT|PAK)$/i.test(token);
        if (!isNoise && token.length >= 3 && textCount < 3) {
            result.push(token);
            textCount++;
        }
    }
    return result.length > 0 ? result.join(' ') : null;
}
const DATE_FORMAT_BY_LANG = {
    pl: 'YYYY-MM-DD',
    cs: 'YYYY-MM-DD',
    sk: 'YYYY-MM-DD',
    sl: 'YYYY-MM-DD',
    fi: 'YYYY-MM-DD',
    sv: 'YYYY-MM-DD',
    hu: 'YYYY-MM-DD',
    de: 'DD.MM.YYYY',
    no: 'DD.MM.YYYY',
    ru: 'DD.MM.YYYY',
    ua: 'DD.MM.YYYY',
    be: 'DD.MM.YYYY',
    fr: 'DD/MM/YYYY',
    it: 'DD/MM/YYYY',
    es: 'DD/MM/YYYY',
    br: 'DD/MM/YYYY',
    pt: 'DD-MM-YYYY',
    nl: 'DD-MM-YYYY',
    da: 'DD-MM-YYYY',
    en: 'MM/DD/YYYY',
};
function getDateFormatForLang(lang) {
    return DATE_FORMAT_BY_LANG[lang.toLowerCase()] || 'YYYY-MM-DD';
}
function isDayFirstLanguage(lang) {
    return lang.toLowerCase() !== 'en';
}
function dateExampleForFormat(fmt) {
    switch (fmt) {
        case 'YYYY-MM-DD': return '2026-04-03';
        case 'DD.MM.YYYY': return '03.04.2026';
        case 'DD/MM/YYYY': return '03/04/2026';
        case 'DD-MM-YYYY': return '03-04-2026';
        case 'MM/DD/YYYY': return '04/03/2026';
    }
}
function todayInTimezone(timezone) {
    const tz = timezone || 'UTC';
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(new Date());
    }
    catch {
        return new Date().toISOString().slice(0, 10);
    }
}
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
      "totalPrice": 10.00
    }
  ],
  "subtotal": number or null (sum BEFORE any discount and BEFORE tax, when shown),
  "discount": total discount amount as a POSITIVE number, or null,
  "deposit": total returnable-packaging deposit as a POSITIVE number, or null (see deposit rules below),
  "tax": number or null,
  "total": total amount the customer actually pays (after discount, including tax) — REQUIRED,
  "currency": "USD/EUR/PLN/etc",
  "paymentMethod": "cash/card/etc or null",
  "suggestedCategory": "a category from the available list, or null if none of them genuinely fits this purchase — never pick the closest wrong one; a category that only shares a generic word with the purchase (e.g. 'Zakupy …' / 'Shopping …') is NOT a fit — groceries never go into a building-supplies category",
  "confidence": 0-1 confidence score
}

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

${canonical_name_rules_1.CANONICAL_NAME_RULES}

Discount extraction (read carefully — Polish/Lidl/Biedronka receipts often have many small discount lines that must be summed):
- Recognize ANY line that subtracts from the running total as a discount. Strong signals:
  (a) line label contains: DISCOUNT, RABAT, RABATT, REMISE, DESCUENTO, SCONTO, ZNIŻKA, ZNIZKA, UPUST, OPUST, OPUSTY, OPUSTY ŁĄCZNIE, PROMOCJA, AKCJA, OFERTA, СКИДКА, ЗНИЖКА, SAVINGS, GUTSCHEIN, BON, KUPON, COUPON, VOUCHER, "<store name> Plus voucher" / "<store name> Plus kupon" (e.g. "Lidl Plus voucher", "Lidl Plus kupon", "Biedronka rabat")
  (b) the line's amount is NEGATIVE (printed with a minus sign or in parentheses) — this alone is enough; treat the absolute value as a discount
- IMPORTANT for Polish (Biedronka/Lidl) receipts:
  - "Opust" lines under each item are PER-ITEM discounts (e.g. "Opust -4,56")
  - "OPUSTY ŁĄCZNIE" / "RABAT ŁĄCZNIE" prints the SUM of all per-item discounts
  - If both per-item Opust lines AND a "OPUSTY ŁĄCZNIE: -X,XX" total are present, use the ŁĄCZNIE total — do NOT add it to the per-item lines (would double-count)
- Output discount as a single POSITIVE number (drop the minus sign)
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
const NULLABLE_STRING = { type: ['string', 'null'] };
const NULLABLE_NUMBER = { type: ['number', 'null'] };
exports.RECEIPT_RESPONSE_FORMAT = {
    type: 'json_schema',
    json_schema: {
        name: 'receipt_extraction',
        strict: true,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: [
                'merchantName', 'merchantAddress', 'merchantStreet', 'merchantCity', 'merchantPostalCode',
                'merchantCountry', 'date', 'time', 'items', 'subtotal', 'discount', 'deposit', 'tax', 'total',
                'currency', 'paymentMethod', 'suggestedCategory', 'confidence', 'fuel',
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
                        required: ['description', 'canonicalName', 'quantity', 'unitPrice', 'totalPrice'],
                        properties: {
                            description: { type: 'string' },
                            canonicalName: NULLABLE_STRING,
                            quantity: NULLABLE_NUMBER,
                            unitPrice: NULLABLE_NUMBER,
                            totalPrice: { type: 'number' },
                        },
                    },
                },
                subtotal: NULLABLE_NUMBER,
                discount: NULLABLE_NUMBER,
                deposit: NULLABLE_NUMBER,
                tax: NULLABLE_NUMBER,
                total: NULLABLE_NUMBER,
                currency: NULLABLE_STRING,
                paymentMethod: NULLABLE_STRING,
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
function withUserCorrection(request, note) {
    const req = request;
    const messages = req?.messages;
    if (!messages?.length)
        return request;
    const last = messages[messages.length - 1];
    let content;
    if (typeof last.content === 'string') {
        content = `${last.content}

${note}`;
    }
    else if (Array.isArray(last.content)) {
        const index = last.content.findIndex((p) => p?.type === 'text' && typeof p.text === 'string');
        if (index === -1)
            return request;
        content = last.content.map((p, i) => (i === index ? { ...p, text: `${p.text}

${note}` } : p));
    }
    else {
        return request;
    }
    return { ...req, messages: [...messages.slice(0, -1), { ...last, content }] };
}
const OCR_RECEIPT_MODEL = 'gpt-4.1';
const OCR_MAX_TOKENS = 4096;
const OCR_MAX_TOKENS_LONG = 6144;
function normalizeImageMime(mime) {
    const m = (mime || 'image/jpeg').toLowerCase();
    return m === 'image/jpg' ? 'image/jpeg' : m;
}
exports.RECEIPT_PARTS_MIN = 2;
exports.RECEIPT_PARTS_MAX = 4;
exports.OCR_REREAD_FEATURE_TYPE = 'ocr_reread';
const OCR_REREAD_COST_UNITS = 2.0;
function stripUrlsFromText(text) {
    return (text ?? '').replace(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, '[link]');
}
let OcrService = OcrService_1 = class OcrService {
    constructor(configService, prisma, receiptFinalizer, receiptPdf, subscriptions, receiptDuplicates) {
        this.configService = configService;
        this.prisma = prisma;
        this.receiptFinalizer = receiptFinalizer;
        this.receiptPdf = receiptPdf;
        this.subscriptions = subscriptions;
        this.receiptDuplicates = receiptDuplicates;
        this.logger = new common_1.Logger(OcrService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    buildReceiptSystemPrompt() {
        return RECEIPT_SYSTEM_PROMPT;
    }
    buildReceiptUserText(categoryNames, source, context, userPrompt, receiptText) {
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
            const safeNote = (0, sanitize_1.sanitizeForPrompt)(userPrompt, 200);
            if (safeNote) {
                prompt += `

User note about this receipt: "${safeNote}"`;
            }
        }
        return prompt;
    }
    async readReceipt(label, request, context, userId, accountId) {
        const readOnce = async (req = request) => {
            const response = await this.openai.chat.completions.create(req);
            (0, log_cache_usage_1.logCacheUsage)(this.logger, `ocr/${label}`, response.usage);
            const choice = response.choices?.[0];
            const content = choice?.message?.content;
            this.logger.log(`[${label}] GPT response: ${typeof content === 'string' ? content.length : 0} chars, finish_reason: ${choice?.finish_reason}`);
            if (!content)
                throw new Error('No response from AI');
            if (choice?.finish_reason === 'length') {
                this.logger.warn(`[${label}] Response was truncated (finish_reason=length), attempting to parse anyway`);
            }
            return this.validateAndNormalizeReceipt(JSON.parse(content), context);
        };
        const first = await readOnce();
        if (!(0, receipt_reconcile_1.needsReread)(first, receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT))
            return first;
        const firstGap = (0, receipt_reconcile_1.reconciliationGapPct)(first);
        this.logger.warn(`[${label}] lines miss the total by ${firstGap?.toFixed(1)}% — re-reading once`);
        const correction = (0, receipt_reconcile_1.buildCorrectionNote)(first, firstGap ?? 0);
        void this.subscriptions.recordAdditionalUsage(userId, exports.OCR_REREAD_FEATURE_TYPE, OCR_REREAD_COST_UNITS, accountId);
        let second;
        try {
            second = await readOnce(withUserCorrection(request, correction));
        }
        catch (error) {
            this.logger.warn(`[${label}] re-read failed, keeping the first reading: ${error instanceof SyntaxError ? 'invalid JSON' : error}`);
            return first;
        }
        const chosen = (0, receipt_reconcile_1.betterRead)(first, second);
        this.logger.log(`[${label}] corrective re-read gap ${(0, receipt_reconcile_1.reconciliationGapPct)(second)?.toFixed(1)}% vs ${firstGap?.toFixed(1)}% — keeping the ${chosen === second ? 'second' : 'first'} reading`);
        return chosen;
    }
    async getExpenseCategories(accountId) {
        return this.prisma.category.findMany({
            where: {
                OR: [{ isSystem: true }, { accountId }],
                type: 'expense',
                isDeleted: false,
            },
        });
    }
    async getUserOcrPrefs(userId) {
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
    validateAndNormalizeReceipt(parsed, context) {
        parsed.date = this.normalizeDate(parsed.date, context);
        const subtotal = typeof parsed.subtotal === 'number' && Number.isFinite(parsed.subtotal) ? parsed.subtotal : null;
        const total = typeof parsed.total === 'number' && Number.isFinite(parsed.total) ? parsed.total : null;
        const tax = typeof parsed.tax === 'number' && Number.isFinite(parsed.tax) ? parsed.tax : 0;
        const rawDiscount = typeof parsed.discount === 'number' && Number.isFinite(parsed.discount) ? Math.abs(parsed.discount) : null;
        let discount = rawDiscount;
        const rawDeposit = typeof parsed.deposit === 'number' && Number.isFinite(parsed.deposit) ? Math.abs(parsed.deposit) : null;
        let deposit = rawDeposit !== null && rawDeposit > 0 ? rawDeposit : null;
        if (deposit !== null && total !== null && deposit >= total) {
            this.logger.warn(`[OCR] Deposit ${deposit} >= total ${total} — discarding implausible deposit`);
            deposit = null;
        }
        parsed.deposit = deposit;
        const depositPaid = deposit ?? 0;
        if (discount !== null && total !== null && discount >= total) {
            const gap = (0, receipt_reconcile_1.reconciliationGapPct)({ items: parsed.items, discount, deposit: depositPaid, total });
            if (gap !== null && gap <= receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT) {
                this.logger.log(`[OCR] Discount ${discount} >= total ${total} kept: the lines confirm it`);
            }
            else {
                this.logger.warn(`[OCR] Discount ${discount} >= total ${total} — discarding implausible discount`);
                discount = null;
            }
        }
        if (subtotal !== null && total !== null) {
            const tolerance = Math.max(0.5, Math.abs(total) * 0.03);
            const exclExpected = subtotal - (discount ?? 0) + tax + depositPaid;
            const inclExpected = subtotal - (discount ?? 0) + depositPaid;
            const exclOk = Math.abs(exclExpected - total) <= tolerance;
            const inclOk = Math.abs(inclExpected - total) <= tolerance;
            if (!exclOk && !inclOk) {
                let derived = null;
                if (subtotal + depositPaid > total + 0.01) {
                    derived = Math.round((subtotal + depositPaid - total) * 100) / 100;
                }
                else if (subtotal + tax + depositPaid > total + 0.01) {
                    derived = Math.round((subtotal + tax + depositPaid - total) * 100) / 100;
                }
                if (derived !== null && derived > 0.01 && derived < subtotal) {
                    this.logger.log(`[OCR] Discount reconciled: model=${rawDiscount} -> derived=${derived} (subtotal=${subtotal}, tax=${tax}, deposit=${depositPaid}, total=${total})`);
                    discount = derived;
                }
                else {
                    if (discount !== null) {
                        this.logger.warn(`[OCR] Cannot reconcile discount=${rawDiscount} against subtotal=${subtotal} tax=${tax} total=${total}; clearing discount`);
                    }
                    discount = null;
                }
            }
        }
        parsed.discount = discount;
        if (parsed.items && parsed.items.length > 0) {
            const { items: products, discount: reconciledDiscount, removedCount } = (0, receipt_discount_1.extractReceiptDiscounts)(parsed.items, parsed.discount);
            if (removedCount > 0) {
                this.logger.log(`[OCR] Folded ${removedCount} discount line item(s) into receipt discount (discount=${reconciledDiscount})`);
                parsed.items = products;
                parsed.discount = reconciledDiscount;
            }
            for (const item of parsed.items) {
                item.canonicalName = item.canonicalName?.trim() || buildCanonicalNameFallback(item.description) || undefined;
            }
        }
        if ((0, receipt_reconcile_1.isDiscountAlreadyInLines)(parsed, receipt_reconcile_1.RECEIPT_RECONCILE_TOLERANCE_PCT)) {
            this.logger.warn(`[OCR] Discount ${parsed.discount} is already reflected in the line values (they reconcile with the total without it) - clearing it`);
            parsed.discount = null;
        }
        parsed.fuel = (0, receipt_fuel_1.extractReceiptFuel)(parsed.fuel, parsed.items ?? []);
        return parsed;
    }
    normalizeDate(raw, context) {
        if (!raw || typeof raw !== 'string')
            return null;
        const trimmed = raw.trim();
        if (!trimmed)
            return null;
        let normalized = null;
        const isoMatch = trimmed.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
        if (isoMatch) {
            const yyyy = isoMatch[1];
            const mm = parseInt(isoMatch[2], 10);
            const dd = parseInt(isoMatch[3], 10);
            if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
                normalized = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
            }
        }
        else {
            const dmy = trimmed.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})/);
            if (dmy) {
                const a = parseInt(dmy[1], 10);
                const b = parseInt(dmy[2], 10);
                let yyyy = dmy[3];
                if (yyyy.length === 2)
                    yyyy = `20${yyyy}`;
                let day;
                let month;
                if (a > 12 && b <= 12) {
                    day = a;
                    month = b;
                }
                else if (b > 12 && a <= 12) {
                    month = a;
                    day = b;
                }
                else if (isDayFirstLanguage(context.language)) {
                    day = a;
                    month = b;
                }
                else {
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
    async parseReceipt(imageBase64, userId, accountId, userPrompt, imageDataUrl, scanOptions = {}) {
        this.logger.log(`[Vision] Image base64 size: ${(imageBase64.length / 1024).toFixed(1)}KB`);
        return this.scanReceiptImages([imageDataUrl || `data:image/jpeg;base64,${imageBase64}`], (0, receipt_duplicate_service_1.receiptFingerprint)(imageBase64), userId, accountId, userPrompt, scanOptions);
    }
    async parseReceiptParts(parts, userId, accountId, userPrompt, scanOptions = {}) {
        if (!Array.isArray(parts) || parts.length < exports.RECEIPT_PARTS_MIN || parts.length > exports.RECEIPT_PARTS_MAX) {
            throw new common_1.BadRequestException('parts_count');
        }
        for (const p of parts) {
            if (!p?.imageBase64 || typeof p.imageBase64 !== 'string') {
                throw new common_1.BadRequestException('parts_empty');
            }
            if ((p.mimeType ?? '').toLowerCase() === 'application/pdf') {
                throw new common_1.BadRequestException('parts_with_pdf');
            }
            const mime = (p.mimeType ?? '').toLowerCase();
            if (mime && !sanitize_1.RECEIPT_PART_MIME_TYPES.includes(mime))
                throw new common_1.BadRequestException('parts_mime');
        }
        this.logger.log(`[Vision] ${parts.length} receipt parts, base64 sizes: ${parts.map((p) => `${(p.imageBase64.length / 1024).toFixed(1)}KB`).join(', ')}`);
        return this.scanReceiptImages(parts.map((p) => `data:${normalizeImageMime(p.mimeType)};base64,${p.imageBase64}`), (0, receipt_duplicate_service_1.receiptFingerprintParts)(parts.map((p) => p.imageBase64)), userId, accountId, userPrompt, scanOptions, receipt_parts_prompt_1.RECEIPT_PARTS_INSTRUCTIONS);
    }
    async scanReceiptImages(imageUrls, fingerprint, userId, accountId, userPrompt, scanOptions, extraInstructions) {
        const { context } = await this.getUserOcrPrefs(userId);
        const aiModel = OCR_RECEIPT_MODEL;
        const categories = await this.getExpenseCategories(accountId);
        const categoryNames = categories.map((c) => c.name).join(', ');
        let prompt = this.buildReceiptUserText(categoryNames, 'image', context, userPrompt);
        if (extraInstructions)
            prompt += '\n\n' + extraInstructions;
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
            max_tokens: ocrMaxTokens,
            response_format: exports.RECEIPT_RESPONSE_FORMAT,
        }, context, userId, accountId);
        return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), fingerprint, accountId);
    }
    async withDuplicateInfo(receipt, fingerprint, accountId) {
        let possibleDuplicate = null;
        if (this.receiptDuplicates) {
            possibleDuplicate =
                (await this.receiptDuplicates.findByFingerprint(accountId, fingerprint)) ??
                    (await this.receiptDuplicates.findLikely(accountId, receipt));
        }
        return { ...receipt, fingerprint, possibleDuplicate };
    }
    async parseReceiptPdf(pdfBase64, userId, accountId, userPrompt, scanOptions = {}) {
        const { context } = await this.getUserOcrPrefs(userId);
        const aiModel = OCR_RECEIPT_MODEL;
        const ocrMaxTokens = 4096;
        const buffer = Buffer.from(pdfBase64, 'base64');
        const { text: trimmedText, meaningfulTextLength, hasMeaningfulText } = await this.receiptPdf.extractText(buffer);
        if (hasMeaningfulText) {
            return this.parseReceiptText(trimmedText, userId, accountId, userPrompt, { fingerprintSource: pdfBase64, logTag: 'PDF', scanOptions: { ...scanOptions, attest: false } });
        }
        this.logger.log(`[PDF] Insufficient meaningful text (${meaningfulTextLength} chars), sending full PDF as file with model: ${aiModel}`);
        return this.parseReceiptFile(pdfBase64, userId, accountId, context, userPrompt, aiModel, ocrMaxTokens, scanOptions);
    }
    async parseReceiptText(text, userId, accountId, userPrompt, options = {}) {
        const { context } = await this.getUserOcrPrefs(userId);
        const aiModel = OCR_RECEIPT_MODEL;
        const ocrMaxTokens = 4096;
        const safeText = stripUrlsFromText(text);
        const categories = await this.getExpenseCategories(accountId);
        const categoryNames = categories.map((c) => c.name).join(', ');
        const prompt = this.buildReceiptUserText(categoryNames, 'text', context, userPrompt, safeText);
        this.logger.log(`[${options.logTag ?? 'Text'}] Using text-based parsing with model: ${aiModel}, maxTokens: ${ocrMaxTokens}`);
        const normalized = await this.readReceipt(options.logTag ?? 'Text', {
            model: aiModel,
            messages: [
                { role: 'system', content: this.buildReceiptSystemPrompt() },
                { role: 'user', content: prompt },
            ],
            max_tokens: ocrMaxTokens,
            response_format: exports.RECEIPT_RESPONSE_FORMAT,
        }, context, userId, accountId);
        const fingerprintSource = options.fingerprintSource ?? Buffer.from(text, 'utf8').toString('base64');
        return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, {
            ...(options.scanOptions ?? {}),
            attest: false,
        }), (0, receipt_duplicate_service_1.receiptFingerprint)(fingerprintSource), accountId);
    }
    async parseReceiptFile(pdfBase64, userId, accountId, context, userPrompt, aiModel, maxTokens, scanOptions = {}) {
        const resolvedModel = aiModel || OCR_RECEIPT_MODEL;
        const resolvedMaxTokens = maxTokens || 4096;
        this.logger.log(`[PDF-File] Using model: ${resolvedModel}, maxTokens: ${resolvedMaxTokens}`);
        const categories = await this.getExpenseCategories(accountId);
        const categoryNames = categories.map((c) => c.name).join(', ');
        const prompt = this.buildReceiptUserText(categoryNames, 'image', context, userPrompt);
        const pdfBuffer = Buffer.from(pdfBase64, 'base64');
        let imageContents;
        try {
            const pngs = await this.receiptPdf.renderToPngs(pdfBuffer);
            this.logger.log(`[PDF-File] Rendered ${pngs.length} page(s) to PNG; total size: ${(pngs.reduce((s, b) => s + b.length, 0) / 1024).toFixed(1)}KB`);
            imageContents = pngs.map((png) => ({
                type: 'image_url',
                image_url: {
                    url: `data:image/png;base64,${png.toString('base64')}`,
                    detail: 'high',
                },
            }));
        }
        catch (err) {
            this.logger.error(`[PDF-File] pdftoppm rendering failed, falling back to raw PDF file upload: ${err instanceof Error ? err.message : err}`);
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
                max_tokens: resolvedMaxTokens,
                response_format: exports.RECEIPT_RESPONSE_FORMAT,
            }, context, userId, accountId);
            return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), (0, receipt_duplicate_service_1.receiptFingerprint)(pdfBase64), accountId);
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
            max_tokens: resolvedMaxTokens,
            response_format: exports.RECEIPT_RESPONSE_FORMAT,
        }, context, userId, accountId);
        return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), (0, receipt_duplicate_service_1.receiptFingerprint)(pdfBase64), accountId);
    }
    async extractTextFromImage(imageBase64, userId) {
        let aiModel = 'gpt-4o';
        if (userId) {
            const userPref = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
            aiModel = (0, model_resolver_1.resolveAiModel)(userPref?.aiModel).model;
        }
        const response = await this.openai.chat.completions.create({
            model: aiModel,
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
            max_tokens: 1500,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'ocr/extract-text', response.usage);
        return response.choices[0]?.message?.content || '';
    }
};
exports.OcrService = OcrService;
exports.OcrService = OcrService = OcrService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        receipt_finalizer_service_1.ReceiptFinalizerService,
        receipt_pdf_service_1.ReceiptPdfService,
        usage_tracking_service_1.UsageTrackingService,
        receipt_duplicate_service_1.ReceiptDuplicateService])
], OcrService);
//# sourceMappingURL=ocr.service.js.map