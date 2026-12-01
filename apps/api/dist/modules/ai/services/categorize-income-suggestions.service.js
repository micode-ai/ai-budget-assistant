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
var CategorizeIncomeSuggestionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategorizeIncomeSuggestionsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const categorize_suggestions_service_1 = require("./categorize-suggestions.service");
const categorize_suggestions_util_1 = require("../utils/categorize-suggestions.util");
const MAX_CANDIDATES = 100;
const DAY_SECONDS = 24 * 60 * 60;
const RESULT_TTL_SECONDS = 30 * 60;
let CategorizeIncomeSuggestionsService = CategorizeIncomeSuggestionsService_1 = class CategorizeIncomeSuggestionsService {
    constructor(configService, prisma, cache) {
        this.configService = configService;
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(CategorizeIncomeSuggestionsService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async suggest(accountId) {
        const baseWhere = {
            accountId,
            categoryId: null,
            isDeleted: false,
            isDebt: false,
            isDebtRepayment: false,
            linkedTransfer: { is: null },
        };
        const [rows, skippedEncrypted] = await Promise.all([
            this.prisma.income.findMany({
                where: { ...baseWhere, encryptedPayload: null },
                select: {
                    id: true, clientId: true, description: true,
                    amount: true, currencyCode: true, date: true, source: true,
                },
                orderBy: { date: 'desc' },
                take: MAX_CANDIDATES,
            }),
            this.prisma.income.count({ where: { ...baseWhere, encryptedPayload: { not: null } } }),
        ]);
        const incomes = rows.map((r) => ({
            id: r.id,
            clientId: r.clientId ?? null,
            description: r.description ?? null,
            amount: Number(r.amount.toString()),
            currencyCode: r.currencyCode,
            date: r.date.toISOString().slice(0, 10),
            source: r.source,
        }));
        const limit = (0, categorize_suggestions_util_1.resolveDailyLimit)(process.env.AI_CATEGORIZE_MAX_PER_DAY);
        const used = (await this.cache.get((0, categorize_suggestions_util_1.categorizeQuotaKey)(accountId))) ?? 0;
        const empty = {
            incomes, groups: [], unassigned: [], skippedEncrypted,
            remainingToday: Math.max(0, limit - used), limitReached: false,
        };
        if (rows.length === 0) {
            this.logger.log(`[CategorizeIncome] no_candidates account=${accountId}`);
            return empty;
        }
        const categories = await this.prisma.category.findMany({
            where: { accountId, type: 'income', isDeleted: false },
            select: { id: true, name: true },
        });
        const validIds = new Set(categories.map((c) => c.id));
        const finish = (outcome, extra, log) => {
            const groups = new Map();
            const claimed = new Set();
            (0, categorize_suggestions_util_1.mergeOutcomeIntoGroups)(groups, claimed, outcome, validIds);
            this.logger.log(`[CategorizeIncome] ${log}`);
            return {
                ...empty,
                ...extra,
                groups: (0, categorize_suggestions_util_1.sortedGroups)(groups),
                unassigned: rows.filter((r) => !claimed.has(r.id)).map((r) => r.id),
            };
        };
        const resultKey = (0, categorize_suggestions_util_1.categorizeResultKey)('aicatinc', accountId, rows.map((r) => r.id), categories);
        const cached = await this.cache.get(resultKey);
        if (cached) {
            return finish(cached, {}, `cached candidates=${rows.length}`);
        }
        if (used >= limit) {
            return finish(null, { remainingToday: 0, limitReached: true }, `limit_reached candidates=${rows.length}`);
        }
        let raw;
        try {
            raw = await this.askModel(accountId, rows, categories);
        }
        catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            this.logger.warn(`[CategorizeIncome] ai_error: ${reason}`);
            return finish(null, {}, `ai_error candidates=${rows.length}`);
        }
        await this.cache.set((0, categorize_suggestions_util_1.categorizeQuotaKey)(accountId), used + 1, DAY_SECONDS);
        const validated = (0, categorize_suggestions_util_1.validateCategorization)(raw, rows.length, categories);
        const outcome = (0, categorize_suggestions_util_1.toModelOutcome)(validated, rows);
        await this.cache.set(resultKey, outcome, RESULT_TTL_SECONDS);
        return finish(outcome, { remainingToday: Math.max(0, limit - used - 1) }, `candidates=${rows.length} ai=${validated.assignments.size + outcome.proposals.reduce((s, p) => s + p.ids.length, 0)} proposed=${outcome.proposals.length}`);
    }
    async askModel(accountId, rows, categories) {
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
        const lines = rows
            .map((r, i) => `${i}. description="${(0, sanitize_1.sanitizeForPrompt)(r.description ?? '', 80)}" amount=${r.amount.toString()} ${r.currencyCode} source=${r.source}`)
            .join('\n');
        const prompt = `You organise a personal-finance account's incomes into categories.

--- INPUT DATA ---
Account name: "${(0, sanitize_1.sanitizeForPrompt)(account?.name ?? '', 60)}"
Existing categories: ${names}
Incomes:
${lines}
--- END INPUT DATA ---

Rules:
- Prefer an EXISTING category whenever it genuinely fits. Put those in "assignments".
- Only when no existing category fits, group incomes into a NEW shared category in "newCategories". A new category must hold at least ${categorize_suggestions_util_1.MIN_EXPENSES_PER_NEW_CATEGORY} incomes; never create one for a single income. At most ${categorize_suggestions_util_1.MAX_NEW_CATEGORIES} new categories. Prefer broad, conventional names (a standard income category, e.g. Salary, Freelance, Gifts) over narrow ones.
- Name new categories in ${language}, as a short noun phrase of at most 30 characters, never restating an existing name.
- If you are not confident about an income, leave it out entirely.
- Refer to incomes ONLY by their number.`;
        const response = await this.openai.chat.completions.create({
            model: (0, model_resolver_1.resolveCheapModel)(),
            messages: [{ role: 'user', content: prompt }],
            response_format: (0, categorize_suggestions_service_1.buildCategorizeSuggestionsFormat)(existingNames),
            temperature: 0,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'categorize-income-suggestions', response.usage);
        const content = response.choices[0]?.message?.content;
        if (!content)
            throw new Error('empty model response');
        return JSON.parse(content);
    }
};
exports.CategorizeIncomeSuggestionsService = CategorizeIncomeSuggestionsService;
exports.CategorizeIncomeSuggestionsService = CategorizeIncomeSuggestionsService = CategorizeIncomeSuggestionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], CategorizeIncomeSuggestionsService);
//# sourceMappingURL=categorize-income-suggestions.service.js.map