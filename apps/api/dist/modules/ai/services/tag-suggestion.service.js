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
var TagSuggestionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TagSuggestionService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const embedding_service_1 = require("./embedding.service");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const TAG_SUGGESTION_FORMAT = {
    type: 'json_schema',
    json_schema: {
        name: 'tag_suggestions',
        strict: true,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: ['tags'],
            properties: {
                tags: {
                    type: 'array',
                    items: {
                        type: 'object',
                        additionalProperties: false,
                        required: ['name', 'confidence', 'isExisting'],
                        properties: {
                            name: { type: 'string' },
                            confidence: { type: 'number' },
                            isExisting: { type: 'boolean' },
                        },
                    },
                },
            },
        },
    },
};
let TagSuggestionService = TagSuggestionService_1 = class TagSuggestionService {
    constructor(configService, prisma, embeddingService) {
        this.configService = configService;
        this.prisma = prisma;
        this.embeddingService = embeddingService;
        this.logger = new common_1.Logger(TagSuggestionService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async suggestTags(accountId, description, merchant, userId) {
        const historySuggestions = await this.suggestFromHistory(accountId, description, merchant);
        if (historySuggestions.length >= 3) {
            return { tags: historySuggestions };
        }
        const embeddingSuggestions = await this.suggestFromEmbedding(accountId, description);
        const aiSuggestions = await this.suggestWithAI(accountId, description, merchant, userId);
        const seenIds = new Set([...historySuggestions, ...embeddingSuggestions]
            .map(s => s.existingTagId)
            .filter((id) => Boolean(id)));
        const seenNames = new Set([...historySuggestions, ...embeddingSuggestions].map(s => s.name.toLowerCase()));
        const merged = [
            ...historySuggestions,
            ...embeddingSuggestions.filter(s => !seenIds.has(s.existingTagId || '')),
            ...aiSuggestions.filter(s => !seenNames.has(s.name.toLowerCase()) && !seenIds.has(s.existingTagId || '')),
        ].slice(0, 5);
        return { tags: merged };
    }
    async suggestFromEmbedding(accountId, description) {
        try {
            const match = await this.embeddingService.matchTag(accountId, description);
            if (!match)
                return [];
            return [{
                    name: match.tagName,
                    confidence: match.similarity,
                    source: 'embedding',
                    existingTagId: match.tagId,
                }];
        }
        catch {
            return [];
        }
    }
    async suggestFromHistory(accountId, description, _merchant) {
        const searchTerms = description.toLowerCase().split(/\s+/).filter(t => t.length > 2);
        if (searchTerms.length === 0)
            return [];
        const recentExpenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                expenseTags: { some: { isDeleted: false } },
            },
            include: {
                expenseTags: {
                    where: { isDeleted: false },
                    include: { tag: true },
                },
            },
            orderBy: { createdAt: 'desc' },
            take: 200,
        });
        const tagFrequency = new Map();
        let matchCount = 0;
        for (const expense of recentExpenses) {
            const expDesc = (expense.description || '').toLowerCase();
            const isMatch = searchTerms.some(term => expDesc.includes(term));
            if (!isMatch)
                continue;
            matchCount++;
            for (const et of expense.expenseTags) {
                if (!et.tag)
                    continue;
                const key = et.tag.id;
                const current = tagFrequency.get(key) || { tag: { id: et.tag.id, name: et.tag.name }, count: 0 };
                current.count++;
                tagFrequency.set(key, current);
            }
        }
        if (matchCount < 2)
            return [];
        return Array.from(tagFrequency.values())
            .map(({ tag, count }) => ({
            name: tag.name,
            confidence: Math.min(0.95, 0.5 + (count / matchCount) * 0.45),
            source: 'history',
            existingTagId: tag.id,
        }))
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, 5);
    }
    async suggestWithAI(accountId, description, merchant, userId) {
        const existingTags = await this.prisma.tag.findMany({
            where: { accountId, isDeleted: false },
            orderBy: { usageCount: 'desc' },
            take: 50,
        });
        const safeDescription = (0, sanitize_1.sanitizeForPrompt)(description, 200);
        const safeMerchant = merchant ? (0, sanitize_1.sanitizeForPrompt)(merchant, 100) : undefined;
        const tagList = existingTags.map((t) => (0, sanitize_1.sanitizeForPrompt)(t.name, 30)).join(', ');
        const prompt = `Given the expense description: "${safeDescription}"${safeMerchant ? ` from merchant: "${safeMerchant}"` : ''}

Existing tags in this account: ${tagList || 'none yet'}

Suggest 3-5 relevant tags for this expense. Prefer existing tags when they fit.
Each tag has a name, a confidence (0.0-1.0) and isExisting (true when it is one of the existing tags).
Tags should be short (1-3 words), lowercase, descriptive labels like: subscriptions, entertainment, monthly, groceries, dining-out, work-expense, etc.`;
        void userId;
        const aiModel = (0, model_resolver_1.resolveCheapModel)();
        try {
            const response = await this.openai.chat.completions.create({
                model: aiModel,
                messages: [{ role: 'user', content: prompt }],
                response_format: TAG_SUGGESTION_FORMAT,
                max_tokens: 200,
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'tag-suggestion', response.usage);
            const result = JSON.parse(response.choices[0]?.message?.content || '{"tags":[]}');
            const suggestedTags = [];
            for (const tag of result.tags || []) {
                const existingTag = existingTags.find((t) => t.name.toLowerCase() === (tag.name || '').toLowerCase());
                suggestedTags.push({
                    name: tag.name,
                    confidence: tag.confidence || 0.7,
                    source: 'ai',
                    existingTagId: existingTag?.id,
                });
            }
            return suggestedTags;
        }
        catch {
            return [];
        }
    }
};
exports.TagSuggestionService = TagSuggestionService;
exports.TagSuggestionService = TagSuggestionService = TagSuggestionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService])
], TagSuggestionService);
//# sourceMappingURL=tag-suggestion.service.js.map