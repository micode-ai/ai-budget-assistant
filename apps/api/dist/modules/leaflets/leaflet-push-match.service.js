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
var LeafletPushMatchService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletPushMatchService = void 0;
exports.buildPushMatchPrompt = buildPushMatchPrompt;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const sanitize_1 = require("../ai/utils/sanitize");
const MATCH_MODEL = 'gpt-4.1-mini';
const MATCH_FORMAT = {
    type: 'json_schema',
    json_schema: {
        name: 'promo_basket_pairs',
        strict: true,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: ['pairs'],
            properties: {
                pairs: {
                    type: 'array',
                    items: {
                        type: 'object',
                        additionalProperties: false,
                        required: ['promoIndex', 'basketIndex'],
                        properties: {
                            promoIndex: { type: 'integer' },
                            basketIndex: { type: 'integer' },
                        },
                    },
                },
            },
        },
    },
};
function buildPushMatchPrompt(basket, promos) {
    const basketList = basket.map((b, i) => `${i}: ${(0, sanitize_1.sanitizeForPrompt)(b.name, 120)}`).join('\n');
    const promoList = promos
        .map((p, i) => `${i}: ${(0, sanitize_1.sanitizeForPrompt)(p.canonicalName, 120)} (${(0, sanitize_1.sanitizeForPrompt)(p.chain, 64)})`)
        .join('\n');
    return `Pair supermarket promotions with the user's usual products.

Promotions (number: product (store)):
${promoList}

The user's products (number: product):
${basketList}

Return "pairs": one { "promoIndex", "basketIndex" } for each promotion that is the SAME product as one of the user's products:
- same product type;
- same brand when the user's product names a brand;
- pack size must match when both sides state one (200g butter is not 400g butter);
- when unsure, leave the promotion out. A missed pair is acceptable, a wrong one is not.
Use each number of each list at most once. Only use numbers from the lists. Return an empty "pairs" array when nothing matches.`;
}
let LeafletPushMatchService = LeafletPushMatchService_1 = class LeafletPushMatchService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(LeafletPushMatchService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async match(basket, promos) {
        if (basket.length === 0 || promos.length === 0)
            return [];
        let parsed;
        try {
            const response = await this.openai.chat.completions.create({
                model: MATCH_MODEL,
                messages: [{ role: 'user', content: buildPushMatchPrompt(basket, promos) }],
                max_tokens: 1000,
                temperature: 0,
                response_format: MATCH_FORMAT,
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'leaflet-push-match', response.usage);
            parsed = JSON.parse(response.choices[0]?.message?.content ?? '');
        }
        catch (e) {
            this.logger.warn(`[LeafletPush] match failed: ${e instanceof Error ? e.message : String(e)}`);
            return [];
        }
        const pairs = parsed?.pairs;
        if (!Array.isArray(pairs))
            return [];
        const usedPromos = new Set();
        const usedBasket = new Set();
        const out = [];
        for (const pair of pairs) {
            if (!pair || typeof pair !== 'object')
                continue;
            const { promoIndex, basketIndex } = pair;
            if (!isFreeIndex(promoIndex, promos.length, usedPromos) || !isFreeIndex(basketIndex, basket.length, usedBasket)) {
                continue;
            }
            usedPromos.add(promoIndex);
            usedBasket.add(basketIndex);
            out.push({ promoIndex, basketName: basket[basketIndex].name });
        }
        return out;
    }
};
exports.LeafletPushMatchService = LeafletPushMatchService;
exports.LeafletPushMatchService = LeafletPushMatchService = LeafletPushMatchService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], LeafletPushMatchService);
function isFreeIndex(index, length, used) {
    return typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < length && !used.has(index);
}
//# sourceMappingURL=leaflet-push-match.service.js.map