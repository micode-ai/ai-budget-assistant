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
var LeafletReaderService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletReaderService = void 0;
exports.buildLeafletPrompt = buildLeafletPrompt;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const canonical_name_rules_1 = require("../ai/prompts/canonical-name-rules");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const sanitize_1 = require("../ai/utils/sanitize");
const leaflet_page_util_1 = require("./leaflet-page.util");
const LEAFLET_MODEL = 'gpt-4.1';
function buildLeafletPrompt(basket, accountCurrency) {
    const list = basket.map((b, i) => `${i}: ${(0, sanitize_1.sanitizeForPrompt)(b.name, 120)}`).join('\n');
    return `You are reading one page of a supermarket promotional leaflet (gazetka).
Return:
- "chain": the store chain name as printed (e.g. "Biedronka", "Lidl"). null if not visible.
- "validFrom" / "validTo": the leaflet validity dates as printed (e.g. "10.11", "16.11.2026"). null if not visible.
- "items": every product offer on the page, each with:
  - "name": product name as printed, brand included.
  - "canonicalName": the product named by the rules below.
  - "promoPrice": the promotional price a shopper pays for one item, as a number (dot for decimals).
  - "regularPrice": the crossed-out regular price as a number when printed, else null.
  - "currencyCode": ISO 4217 code of the price (zł -> "PLN", € -> "EUR"); when no currency sign is printed, "${accountCurrency}".
  - "condition": a short condition when the price needs one (loyalty card or app, multi-buy like "2+1" or "przy zakupie 2 szt.", coupon), else null.
  - "validFrom" / "validTo": only when this item's validity differs from the leaflet's, else null.
  - "basketIndex": the number of the matching product in the user's list below, or null.

${canonical_name_rules_1.CANONICAL_NAME_RULES}

The user's list (number: product):
${list}

Matching rule for "basketIndex" — a match means the offer is the SAME product as that list entry:
- same product type;
- same brand when the list entry names a brand;
- pack size must match when both sides state one (200g butter is not 400g butter);
- when unsure, use null. A missed match is acceptable, a wrong one is not.
Use each number at most once. Only return a number from the list, never a new product.
Never invent a value: if something is not visible, use null. If the page is not a leaflet, return an empty "items" array.`;
}
let LeafletReaderService = LeafletReaderService_1 = class LeafletReaderService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(LeafletReaderService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async readPage(imageBase64, mimeType, basket, accountCurrency) {
        const type = /^image\/(png|jpeg|jpg|webp)$/.test(mimeType) ? mimeType : 'image/jpeg';
        const response = await this.openai.chat.completions.create({
            model: LEAFLET_MODEL,
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: buildLeafletPrompt(basket, accountCurrency) },
                        { type: 'image_url', image_url: { url: `data:${type};base64,${imageBase64}`, detail: 'high' } },
                    ],
                },
            ],
            max_tokens: 4000,
            temperature: 0,
            response_format: leaflet_page_util_1.LEAFLET_PAGE_FORMAT,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'leaflet', response.usage);
        const content = response.choices[0]?.message?.content ?? '';
        try {
            return (0, leaflet_page_util_1.normalizeLeafletPage)(JSON.parse(content), basket.length, new Date());
        }
        catch {
            this.logger.warn('[Leaflet] Model returned non-JSON content');
            return (0, leaflet_page_util_1.normalizeLeafletPage)(null, basket.length, new Date());
        }
    }
};
exports.LeafletReaderService = LeafletReaderService;
exports.LeafletReaderService = LeafletReaderService = LeafletReaderService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], LeafletReaderService);
//# sourceMappingURL=leaflet-reader.service.js.map