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
var PriceTagService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceTagService = exports.PRICE_TAG_FORMAT = void 0;
exports.normalizePriceTag = normalizePriceTag;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const PRICE_TAG_MODEL = 'gpt-4.1';
const EMPTY = {
    productName: null,
    price: null,
    currencyCode: null,
    size: null,
    unitPriceText: null,
    regularPrice: null,
    promoUntil: null,
    requiresLoyaltyCard: false,
};
const NULLABLE_STRING = { type: ['string', 'null'] };
const NULLABLE_NUMBER = { type: ['number', 'null'] };
exports.PRICE_TAG_FORMAT = {
    type: 'json_schema',
    json_schema: {
        name: 'price_tag',
        strict: true,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: [
                'productName', 'price', 'currencyCode', 'size', 'unitPriceText', 'regularPrice', 'promoUntil',
                'requiresLoyaltyCard',
            ],
            properties: {
                productName: NULLABLE_STRING,
                price: NULLABLE_NUMBER,
                currencyCode: NULLABLE_STRING,
                size: NULLABLE_STRING,
                unitPriceText: NULLABLE_STRING,
                regularPrice: NULLABLE_NUMBER,
                promoUntil: NULLABLE_STRING,
                requiresLoyaltyCard: { type: 'boolean' },
            },
        },
    },
};
function buildPrompt(accountCurrency) {
    return `You are reading a photo of a shop shelf price tag (or a product with a price label).
Fill these fields:
- "productName": product name as printed, brand included, without the pack size. null if unreadable.
- "price": the price a shopper pays right now for one item, as a number (use a dot for decimals). When a promo price is shown next to a crossed-out regular price, this is the PROMO price. null if unreadable.
- "currencyCode": ISO 4217 code of that price (zł/PLN -> "PLN", € -> "EUR", $ -> "USD", £ -> "GBP", ₴ -> "UAH", ₽ -> "RUB", Br -> "BYN", Kč -> "CZK", Ft -> "HUF", lei -> "RON", CHF/Fr. -> "CHF", R$ -> "BRL"; for "kr" use SEK/NOK/DKK only if the country is clear). If the tag shows no currency sign, return "${accountCurrency}".
- "size": pack size exactly as printed, e.g. "500 g", "1 l", "6 x 0,5 l". null if absent.
- "unitPriceText": price per kg / l / piece exactly as printed, e.g. "9,98 zł/kg". null if absent.
- "regularPrice": the crossed-out regular price as a number, only when a promo is shown. null otherwise.
- "promoUntil": the promo end date exactly as printed, e.g. "05.10". null if absent.
- "requiresLoyaltyCard": true only if the tag says the price needs a loyalty card or app (e.g. "z kartą", "with app"); otherwise false.
Never invent a value: if something is not visible, use null.`;
}
function str(v, max = 120) {
    if (typeof v !== 'string')
        return null;
    const t = v.replace(/\s+/g, ' ').trim();
    return t ? t.slice(0, max) : null;
}
function money(v) {
    const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
    if (!Number.isFinite(n) || n <= 0 || n > 1_000_000)
        return null;
    return Math.round(n * 100) / 100;
}
function normalizePriceTag(raw) {
    if (!raw || typeof raw !== 'object')
        return { ...EMPTY };
    const r = raw;
    const currency = str(r.currencyCode, 3)?.toUpperCase() ?? null;
    const price = money(r.price);
    const regular = money(r.regularPrice);
    return {
        productName: str(r.productName),
        price,
        currencyCode: currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
        size: str(r.size, 40),
        unitPriceText: str(r.unitPriceText, 40),
        regularPrice: regular != null && price != null && regular > price ? regular : null,
        promoUntil: str(r.promoUntil, 30),
        requiresLoyaltyCard: r.requiresLoyaltyCard === true,
    };
}
let PriceTagService = PriceTagService_1 = class PriceTagService {
    constructor(configService, prisma) {
        this.configService = configService;
        this.prisma = prisma;
        this.logger = new common_1.Logger(PriceTagService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async scan(imageBase64, accountId, mimeType) {
        const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { currencyCode: true } });
        const accountCurrency = account?.currencyCode ?? 'USD';
        const type = mimeType && /^image\/(png|jpeg|jpg|webp)$/.test(mimeType) ? mimeType : 'image/jpeg';
        const response = await this.openai.chat.completions.create({
            model: PRICE_TAG_MODEL,
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: buildPrompt(accountCurrency) },
                        { type: 'image_url', image_url: { url: `data:${type};base64,${imageBase64}`, detail: 'high' } },
                    ],
                },
            ],
            max_tokens: 400,
            temperature: 0,
            response_format: exports.PRICE_TAG_FORMAT,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'price-tag', response.usage);
        const content = response.choices[0]?.message?.content ?? '';
        try {
            return normalizePriceTag(JSON.parse(content));
        }
        catch {
            this.logger.warn('[PriceTag] Model returned non-JSON content');
            return { ...EMPTY };
        }
    }
};
exports.PriceTagService = PriceTagService;
exports.PriceTagService = PriceTagService = PriceTagService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService])
], PriceTagService);
//# sourceMappingURL=price-tag.service.js.map