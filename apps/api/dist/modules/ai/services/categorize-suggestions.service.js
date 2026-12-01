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
var CategorizeSuggestionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategorizeSuggestionsService = void 0;
exports.buildCategorizeSuggestionsFormat = buildCategorizeSuggestionsFormat;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const merchant_rules_service_1 = require("../../merchant-rules/merchant-rules.service");
const deposit_category_1 = require("../../../common/utils/deposit-category");
const default_categories_1 = require("../../accounts/default-categories");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const categorize_suggestions_util_1 = require("../utils/categorize-suggestions.util");
function buildCategorizeSuggestionsFormat(existingNames) {
    const unique = Array.from(new Set(existingNames.filter((n) => n.length > 0)));
    return {
        type: 'json_schema',
        json_schema: {
            name: 'categorize_suggestions',
            strict: true,
            schema: {
                type: 'object',
                additionalProperties: false,
                required: ['assignments', 'newCategories'],
                properties: {
                    assignments: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            required: ['index', 'categoryName'],
                            properties: {
                                index: { type: 'integer' },
                                categoryName: unique.length > 0 ? { type: 'string', enum: unique } : { type: 'string' },
                            },
                        },
                    },
                    newCategories: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            required: ['name', 'indexes'],
                            properties: {
                                name: { type: 'string' },
                                indexes: { type: 'array', items: { type: 'integer' } },
                            },
                        },
                    },
                },
            },
        },
    };
}
const MAX_CANDIDATES = 100;
const DAY_SECONDS = 24 * 60 * 60;
const RESULT_TTL_SECONDS = 30 * 60;
const normalizeMerchant = (m) => (m ?? '').trim().toLowerCase();
let CategorizeSuggestionsService = CategorizeSuggestionsService_1 = class CategorizeSuggestionsService {
    constructor(configService, prisma, cache, merchantRules) {
        this.configService = configService;
        this.prisma = prisma;
        this.cache = cache;
        this.merchantRules = merchantRules;
        this.logger = new common_1.Logger(CategorizeSuggestionsService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async suggest(accountId) {
        const baseWhere = {
            accountId,
            categoryId: null,
            isDeleted: false,
            isPlanned: false,
            isSplitReceivable: false,
            isDebt: false,
        };
        const [rows, skippedEncrypted] = await Promise.all([
            this.prisma.expense.findMany({
                where: { ...baseWhere, encryptedPayload: null },
                select: {
                    id: true, clientId: true, merchant: true, description: true,
                    amount: true, currencyCode: true, date: true,
                    items: { select: { description: true }, take: 5 },
                },
                orderBy: { date: 'desc' },
                take: MAX_CANDIDATES,
            }),
            this.prisma.expense.count({ where: { ...baseWhere, encryptedPayload: { not: null } } }),
        ]);
        const expenses = rows.map((r) => ({
            id: r.id,
            clientId: r.clientId ?? null,
            merchant: r.merchant ?? null,
            description: r.description ?? null,
            amount: Number(r.amount.toString()),
            currencyCode: r.currencyCode,
            date: r.date.toISOString().slice(0, 10),
        }));
        const limit = (0, categorize_suggestions_util_1.resolveDailyLimit)(process.env.AI_CATEGORIZE_MAX_PER_DAY);
        const used = (await this.cache.get((0, categorize_suggestions_util_1.categorizeQuotaKey)(accountId))) ?? 0;
        const empty = { expenses, groups: [], unassigned: [], skippedEncrypted, remainingToday: Math.max(0, limit - used), limitReached: false };
        if (rows.length === 0) {
            this.logger.log(`[Categorize] no_candidates account=${accountId}`);
            return empty;
        }
        const allCategories = await this.prisma.category.findMany({
            where: { accountId, type: 'expense', isDeleted: false },
            select: { id: true, name: true },
        });
        const categories = allCategories.filter((c) => !(0, deposit_category_1.isDepositCategoryName)(c.name));
        const validIds = new Set(categories.map((c) => c.id));
        const rules = await this.merchantRules.getRulesMap(accountId);
        const byCategory = new Map();
        const remaining = [];
        for (const r of rows) {
            const ruled = rules.get(normalizeMerchant(r.merchant));
            if (ruled && validIds.has(ruled)) {
                byCategory.set(ruled, [...(byCategory.get(ruled) ?? []), r.id]);
            }
            else {
                remaining.push(r);
            }
        }
        const ruleCount = rows.length - remaining.length;
        const finish = (outcome, extra, log) => {
            const groups = new Map();
            for (const [categoryId, ids] of byCategory)
                groups.set(`c:${categoryId}`, { categoryId, proposedName: null, expenseIds: [...ids] });
            const claimed = new Set(rows.filter((r) => !remaining.includes(r)).map((r) => r.id));
            (0, categorize_suggestions_util_1.mergeOutcomeIntoGroups)(groups, claimed, outcome, validIds);
            const merchantOf = new Map(rows.map((r) => [r.id, r.merchant]));
            const leftover = remaining.filter((r) => !claimed.has(r.id));
            const topUp = (0, categorize_suggestions_util_1.matchByMerchant)(leftover.map((r) => ({ id: r.id, merchant: r.merchant })), [...groups.entries()].map(([key, g]) => ({ key, merchants: g.expenseIds.map((id) => merchantOf.get(id) ?? null) })));
            for (const [expenseId, key] of topUp)
                groups.get(key).expenseIds.push(expenseId);
            this.logger.log(`[Categorize] ${log} merchant_topup=${topUp.size}`);
            return {
                ...empty,
                ...extra,
                groups: (0, categorize_suggestions_util_1.sortedGroups)(groups),
                unassigned: leftover.filter((r) => !topUp.has(r.id)).map((r) => r.id),
            };
        };
        if (remaining.length === 0) {
            return finish(null, {}, `all_rules candidates=${rows.length} rules=${ruleCount}`);
        }
        const resultKey = (0, categorize_suggestions_util_1.categorizeResultKey)('aicatres', accountId, remaining.map((r) => r.id), categories);
        const cached = await this.cache.get(resultKey);
        if (cached) {
            return finish(cached, {}, `cached candidates=${rows.length} rules=${ruleCount}`);
        }
        if (used >= limit) {
            return finish(null, { remainingToday: 0, limitReached: true }, `limit_reached candidates=${rows.length} rules=${ruleCount}`);
        }
        let raw;
        try {
            raw = await this.askModel(accountId, remaining, categories);
        }
        catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            this.logger.warn(`[Categorize] ai_error: ${reason}`);
            return finish(null, {}, `ai_error candidates=${rows.length} rules=${ruleCount}`);
        }
        await this.cache.set((0, categorize_suggestions_util_1.categorizeQuotaKey)(accountId), used + 1, DAY_SECONDS);
        const validated = (0, categorize_suggestions_util_1.validateCategorization)(raw, remaining.length, categories);
        const outcome = (0, categorize_suggestions_util_1.toModelOutcome)(validated, remaining);
        await this.cache.set(resultKey, outcome, RESULT_TTL_SECONDS);
        return finish(outcome, { remainingToday: Math.max(0, limit - used - 1) }, `candidates=${rows.length} rules=${ruleCount} ai=${validated.assignments.size + outcome.proposals.reduce((s, p) => s + p.ids.length, 0)} proposed=${outcome.proposals.length}`);
    }
    async askModel(accountId, remaining, categories) {
        const [account, owner] = await Promise.all([
            this.prisma.account.findUnique({ where: { id: accountId }, select: { name: true } }),
            this.prisma.accountMember.findFirst({
                where: { accountId, role: 'owner' },
                select: { user: { select: { language: true } } },
            }),
        ]);
        const languageCode = owner?.user.language ?? 'en';
        const language = categorize_suggestions_util_1.LANGUAGE_NAMES[languageCode] ?? 'English';
        const existingNames = categories.map((c) => (0, sanitize_1.sanitizeForPrompt)(c.name, 50));
        const names = existingNames.join(', ') || '(none)';
        const existingLower = new Set(categories.map((c) => c.name.trim().toLowerCase()));
        const standardNames = (0, default_categories_1.getDefaultCategories)(languageCode)
            .filter((c) => c.type !== 'income')
            .map((c) => c.name)
            .filter((name) => !existingLower.has(name.trim().toLowerCase()))
            .filter((name) => !(0, deposit_category_1.isDepositCategoryName)(name))
            .map((name) => (0, sanitize_1.sanitizeForPrompt)(name, 50))
            .join(', ') || '(none)';
        const lines = remaining
            .map((r, i) => {
            const items = r.items.map((it) => it.description).filter(Boolean).slice(0, 5).join('; ');
            return `${i}. merchant="${(0, sanitize_1.sanitizeForPrompt)(r.merchant ?? '', 60)}" description="${(0, sanitize_1.sanitizeForPrompt)(r.description ?? '', 80)}" amount=${r.amount.toString()} ${r.currencyCode}${items ? ` items="${(0, sanitize_1.sanitizeForPrompt)(items, 150)}"` : ''}`;
        })
            .join('\n');
        const prompt = `You organise a personal-finance account's expenses into categories.

--- INPUT DATA ---
Account name: "${(0, sanitize_1.sanitizeForPrompt)(account?.name ?? '', 60)}"
Existing categories: ${names}
Standard category names (use one of these as a NEW category name when it genuinely fits, instead of inventing one): ${standardNames}
Expenses:
${lines}
--- END INPUT DATA ---

Rules:
- Prefer an EXISTING category whenever it genuinely fits. Put those in "assignments".
- Only when no existing category fits, group expenses into a NEW shared category in "newCategories". Prefer one of the standard category names above when it genuinely fits; only invent a new name when none of those fit either. A new category must hold at least ${categorize_suggestions_util_1.MIN_EXPENSES_PER_NEW_CATEGORY} expenses; never create one for a single expense. At most ${categorize_suggestions_util_1.MAX_NEW_CATEGORIES} new categories. Prefer broad, conventional names (a standard budgeting category) over narrow ones, and use the account's purpose (its name and existing categories) to choose them.
- Name new categories in ${language}, as a short noun phrase of at most 30 characters, never restating an existing name.
- If you are not confident about an expense, leave it out entirely.
- Refer to expenses ONLY by their number.`;
        const response = await this.openai.chat.completions.create({
            model: (0, model_resolver_1.resolveCheapModel)(),
            messages: [{ role: 'user', content: prompt }],
            response_format: buildCategorizeSuggestionsFormat(existingNames),
            temperature: 0,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'categorize-suggestions', response.usage);
        const content = response.choices[0]?.message?.content;
        if (!content)
            throw new Error('empty model response');
        return JSON.parse(content);
    }
};
exports.CategorizeSuggestionsService = CategorizeSuggestionsService;
exports.CategorizeSuggestionsService = CategorizeSuggestionsService = CategorizeSuggestionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        merchant_rules_service_1.MerchantRulesService])
], CategorizeSuggestionsService);
//# sourceMappingURL=categorize-suggestions.service.js.map