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
var CategorizationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategorizationService = void 0;
exports.buildParseFormat = buildParseFormat;
exports.buildCategorizeFormat = buildCategorizeFormat;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const embedding_service_1 = require("./embedding.service");
const log_cache_usage_1 = require("../utils/log-cache-usage");
function categoryProperty(names) {
    const unique = Array.from(new Set(names.filter((n) => n.length > 0)));
    return unique.length > 0 ? { type: 'string', enum: unique } : { type: 'string' };
}
function strictFormat(name, properties) {
    return {
        type: 'json_schema',
        json_schema: {
            name,
            strict: true,
            schema: {
                type: 'object',
                additionalProperties: false,
                required: Object.keys(properties),
                properties,
            },
        },
    };
}
function buildParseFormat(kind, categoryNames) {
    const properties = {
        amount: { type: 'number' },
        currency: { type: ['string', 'null'] },
        description: { type: 'string' },
        category: categoryProperty(categoryNames),
        confidence: { type: 'number' },
    };
    if (kind === 'expense')
        properties.merchant = { type: ['string', 'null'] };
    return strictFormat(`${kind}_parse`, properties);
}
function buildCategorizeFormat(categoryNames) {
    return strictFormat('categorize', {
        category: categoryProperty(categoryNames),
        confidence: { type: 'number' },
    });
}
let CategorizationService = CategorizationService_1 = class CategorizationService {
    constructor(configService, prisma, embeddingService) {
        this.configService = configService;
        this.prisma = prisma;
        this.embeddingService = embeddingService;
        this.logger = new common_1.Logger(CategorizationService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async suggestFromHistory(accountId, description) {
        if (!description || description.trim().length < 2)
            return null;
        const searchTerm = description.trim().toLowerCase();
        const recentExpenses = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                categoryId: { not: null },
                description: { not: null },
            },
            select: { categoryId: true, description: true, category: { select: { name: true } } },
            orderBy: { createdAt: 'desc' },
            take: 200,
        });
        const categoryFrequency = new Map();
        let totalMatches = 0;
        for (const expense of recentExpenses) {
            if (!expense.categoryId || !expense.description)
                continue;
            const expenseDesc = expense.description.toLowerCase();
            if (expenseDesc.includes(searchTerm) || searchTerm.includes(expenseDesc)) {
                const current = categoryFrequency.get(expense.categoryId) || { count: 0, name: expense.category?.name || '' };
                current.count += 1;
                categoryFrequency.set(expense.categoryId, current);
                totalMatches++;
            }
        }
        if (totalMatches < 3)
            return null;
        let bestCategoryId = '';
        let bestCount = 0;
        let bestName = '';
        for (const [categoryId, data] of categoryFrequency) {
            if (data.count > bestCount) {
                bestCount = data.count;
                bestCategoryId = categoryId;
                bestName = data.name;
            }
        }
        const frequency = bestCount / totalMatches;
        if (frequency < 0.7)
            return null;
        return {
            categoryId: bestCategoryId,
            categoryName: bestName,
            confidence: Math.min(0.95, 0.7 + (frequency - 0.7) * 0.8),
        };
    }
    async parseExpenseFromText(text, userId, accountId) {
        const userPref = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { aiModel: true, currencyCode: true },
        });
        const { model: aiModel } = (0, model_resolver_1.resolveAiModel)(userPref?.aiModel);
        const historySuggestion = await this.suggestFromHistory(accountId, text);
        const embeddingHint = historySuggestion
            ? null
            : await this.embeddingService.matchCategory(accountId, text).catch(() => null);
        const categories = await this.prisma.category.findMany({
            where: {
                OR: [{ isSystem: true }, { accountId }],
                type: 'expense',
                isDeleted: false,
            },
        });
        const safeText = (0, sanitize_1.sanitizeForPrompt)(text, 500);
        const categoryNameList = categories.map((c) => (0, sanitize_1.sanitizeForPrompt)(c.name, 50));
        const categoryNames = categoryNameList.join(', ');
        const prompt = `Parse the following expense description and extract structured data.

--- INPUT DATA ---
Description: "${safeText}"
Available categories: ${categoryNames}
--- END INPUT DATA ---

Return a JSON object with:
- amount: number (the expense amount)
- currency: string (currency code like USD, EUR, PLN)
- description: string (a brief description of the expense)
- category: string (the most appropriate category from the list)
- confidence: number (0-1, how confident you are in the categorization)
- merchant: string | null (merchant name if mentioned)

If no amount is stated, return 0 — never estimate one.
If no currency is stated or shown by a symbol, return null for currency.`;
        const response = await this.openai.chat.completions.create({
            model: aiModel,
            messages: [{ role: 'user', content: prompt }],
            response_format: buildParseFormat('expense', categoryNameList),
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'parse-expense', response.usage);
        const content = response.choices[0]?.message?.content;
        if (!content) {
            throw new Error('No response from AI');
        }
        const result = JSON.parse(content);
        const matchedCategory = categories.find((c) => c.name.toLowerCase() === result.category?.toLowerCase());
        return {
            amount: result.amount || 0,
            currencyCode: result.currency || userPref?.currencyCode || 'USD',
            description: result.description || text,
            categoryId: historySuggestion?.categoryId || embeddingHint?.categoryId || matchedCategory?.id,
            categorySuggestion: historySuggestion?.categoryName || embeddingHint?.categoryName || result.category,
            confidence: historySuggestion?.confidence || embeddingHint?.similarity || result.confidence || 0.5,
            merchant: result.merchant,
        };
    }
    async parseIncomeFromText(text, userId, accountId) {
        const userPref = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { aiModel: true, currencyCode: true },
        });
        const { model: aiModel } = (0, model_resolver_1.resolveAiModel)(userPref?.aiModel);
        const historySuggestion = await this.suggestFromHistory(accountId, text);
        const embeddingHint = historySuggestion
            ? null
            : await this.embeddingService.matchCategory(accountId, text).catch(() => null);
        const categories = await this.prisma.category.findMany({
            where: {
                OR: [{ isSystem: true }, { accountId }],
                type: 'income',
                isDeleted: false,
            },
        });
        const safeText = (0, sanitize_1.sanitizeForPrompt)(text, 500);
        const categoryNameList = categories.map((c) => (0, sanitize_1.sanitizeForPrompt)(c.name, 50));
        const categoryNames = categoryNameList.join(', ');
        const prompt = `Parse the following income description and extract structured data.

--- INPUT DATA ---
Description: "${safeText}"
Available income categories: ${categoryNames}
--- END INPUT DATA ---

Return a JSON object with:
- amount: number (the income amount)
- currency: string (currency code like USD, EUR, PLN)
- description: string (a brief description of the income)
- category: string (the most appropriate income category from the list)
- confidence: number (0-1, how confident you are in the categorization)

If no amount is stated, return 0 — never estimate one.
If no currency is stated or shown by a symbol, return null for currency.`;
        const response = await this.openai.chat.completions.create({
            model: aiModel,
            messages: [{ role: 'user', content: prompt }],
            response_format: buildParseFormat('income', categoryNameList),
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'parse-income', response.usage);
        const content = response.choices[0]?.message?.content;
        if (!content) {
            throw new Error('No response from AI');
        }
        const result = JSON.parse(content);
        const matchedCategory = categories.find((c) => c.name.toLowerCase() === result.category?.toLowerCase());
        return {
            amount: result.amount || 0,
            currencyCode: result.currency || userPref?.currencyCode || 'USD',
            description: result.description || text,
            categoryId: historySuggestion?.categoryId || embeddingHint?.categoryId || matchedCategory?.id,
            categorySuggestion: historySuggestion?.categoryName || embeddingHint?.categoryName || result.category,
            confidence: historySuggestion?.confidence || embeddingHint?.similarity || result.confidence || 0.5,
        };
    }
    async categorize(description, userId, accountId) {
        void userId;
        const aiModel = (0, model_resolver_1.resolveCheapModel)();
        const historySuggestion = await this.suggestFromHistory(accountId, description);
        if (historySuggestion) {
            return {
                categoryId: historySuggestion.categoryId,
                categoryName: historySuggestion.categoryName,
                confidence: historySuggestion.confidence,
            };
        }
        try {
            const embeddingMatch = await this.embeddingService.matchCategory(accountId, description);
            if (embeddingMatch) {
                return {
                    categoryId: embeddingMatch.categoryId,
                    categoryName: embeddingMatch.categoryName,
                    confidence: embeddingMatch.similarity,
                };
            }
        }
        catch {
        }
        const categories = await this.prisma.category.findMany({
            where: {
                OR: [{ isSystem: true }, { accountId }],
                type: 'expense',
                isDeleted: false,
            },
        });
        const safeDescription = (0, sanitize_1.sanitizeForPrompt)(description, 500);
        const categoryNameList = categories.map((c) => (0, sanitize_1.sanitizeForPrompt)(c.name, 50));
        const prompt = `Given the expense description: "${safeDescription}"
And these available categories: ${categoryNameList.join(', ')}

Return a JSON object with:
- category: the most appropriate category name
- confidence: a number 0-1 indicating confidence`;
        const response = await this.openai.chat.completions.create({
            model: aiModel,
            messages: [{ role: 'user', content: prompt }],
            response_format: buildCategorizeFormat(categoryNameList),
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'categorize', response.usage);
        const categorizeContent = response.choices[0]?.message?.content;
        if (!categorizeContent) {
            throw new Error('No response from AI');
        }
        const result = JSON.parse(categorizeContent);
        const matchedCategory = categories.find((c) => c.name.toLowerCase() === result.category?.toLowerCase());
        return {
            categoryId: matchedCategory?.id,
            categoryName: result.category,
            confidence: result.confidence || 0.5,
        };
    }
};
exports.CategorizationService = CategorizationService;
exports.CategorizationService = CategorizationService = CategorizationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService])
], CategorizationService);
//# sourceMappingURL=categorization.service.js.map