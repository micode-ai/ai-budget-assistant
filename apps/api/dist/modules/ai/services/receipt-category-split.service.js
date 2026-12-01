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
var ReceiptCategorySplitService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptCategorySplitService = exports.depositCategoryName = exports.proposedNameFromKey = exports.isProposedKey = exports.proposedKey = exports.PROPOSED_KEY_PREFIX = exports.MAX_PROPOSED_CATEGORIES = void 0;
exports.buildSplitFormat = buildSplitFormat;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const cache_service_1 = require("../../../common/cache/cache.service");
const product_rules_service_1 = require("../../merchant-rules/product-rules.service");
const model_resolver_1 = require("./model-resolver");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const sanitize_1 = require("../utils/sanitize");
const deposit_category_1 = require("../../../common/utils/deposit-category");
Object.defineProperty(exports, "depositCategoryName", { enumerable: true, get: function () { return deposit_category_1.depositCategoryName; } });
const category_catalog_1 = require("../../../common/utils/category-catalog");
const category_tree_1 = require("../../../common/utils/category-tree");
const category_equivalence_1 = require("../../../common/utils/category-equivalence");
exports.MAX_PROPOSED_CATEGORIES = 3;
const MIN_PROPOSED_NAME_LEN = 2;
const MAX_PROPOSED_NAME_LEN = 30;
exports.PROPOSED_KEY_PREFIX = 'proposed:';
const proposedKey = (name) => `${exports.PROPOSED_KEY_PREFIX}${name}`;
exports.proposedKey = proposedKey;
const isProposedKey = (key) => key.startsWith(exports.PROPOSED_KEY_PREFIX);
exports.isProposedKey = isProposedKey;
const proposedNameFromKey = (key) => key.slice(exports.PROPOSED_KEY_PREFIX.length);
exports.proposedNameFromKey = proposedNameFromKey;
const LANGUAGE_NAMES = {
    en: 'English',
    pl: 'Polish',
    de: 'German',
    es: 'Spanish',
    fr: 'French',
    ru: 'Russian',
    ua: 'Ukrainian',
    be: 'Belarusian',
    nl: 'Dutch',
    pt: 'European Portuguese',
    br: 'Brazilian Portuguese',
};
const languageName = (language) => LANGUAGE_NAMES[language ?? ''] ?? 'English';
function resolveDailyLimit(raw) {
    const parsed = Number.parseInt(raw ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
}
function buildSplitFormat(categoryNames) {
    const unique = Array.from(new Set(categoryNames.filter((n) => n.length > 0)));
    return {
        type: 'json_schema',
        json_schema: {
            name: 'receipt_line_categories',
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
                            required: ['line', 'category'],
                            properties: {
                                line: { type: 'integer' },
                                category: unique.length > 0 ? { type: 'string', enum: unique } : { type: 'string' },
                            },
                        },
                    },
                    newCategories: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            required: ['name', 'lines'],
                            properties: {
                                name: { type: 'string' },
                                lines: { type: 'array', items: { type: 'integer' } },
                            },
                        },
                    },
                },
            },
        },
    };
}
let ReceiptCategorySplitService = ReceiptCategorySplitService_1 = class ReceiptCategorySplitService {
    constructor(configService, productRules, cache) {
        this.configService = configService;
        this.productRules = productRules;
        this.cache = cache;
        this.logger = new common_1.Logger(ReceiptCategorySplitService_1.name);
        this.openai = new openai_1.default({ apiKey: this.configService.get('OPENAI_API_KEY') });
    }
    async classify(params) {
        const { accountId, items, categories, language } = params;
        const assigned = new Map();
        const empty = { assignments: assigned, proposals: [] };
        if (items.length === 0 || categories.length === 0)
            return empty;
        const rules = await this.productRules.getRulesMap(accountId);
        const depositCategoryIds = new Set(categories.filter((c) => c.systemKey === 'deposit' || (0, deposit_category_1.isDepositCategoryName)(c.name)).map((c) => c.id));
        const assignable = categories.filter((c) => !depositCategoryIds.has(c.id));
        const validCategoryIds = new Set(assignable.map((c) => c.id));
        const unresolved = [];
        for (const line of items) {
            const ruleCategoryId = rules.get((0, product_rules_service_1.normalizeProductName)(line.ruleKey));
            if (ruleCategoryId && validCategoryIds.has(ruleCategoryId)) {
                assigned.set(line.index, ruleCategoryId);
            }
            else {
                unresolved.push(line);
            }
        }
        if (unresolved.length === 0)
            return empty;
        if (assignable.length === 0)
            return empty;
        if (!(await this.hasQuotaRemaining(accountId))) {
            this.logger.log(`[CategorySplit] daily inference quota spent for ${accountId}; rules only`);
            return empty;
        }
        try {
            const learned = await this.classifyWithModel(unresolved, assignable, language);
            await this.recordInferenceUse(accountId);
            for (const [index, categoryId] of learned.assignments)
                assigned.set(index, categoryId);
            return { assignments: assigned, proposals: learned.proposals };
        }
        catch (error) {
            this.logger.warn(`[CategorySplit] model classification skipped: ${error}`);
        }
        return empty;
    }
    async classifyWithModel(lines, categories, language) {
        const numbered = lines.map((line, i) => `${i + 1}. ${(0, sanitize_1.sanitizeForPrompt)(line.label)}`).join('\n');
        const nameById = new Map(categories.map((c) => [c.id, c.name]));
        const categoryNames = (0, category_tree_1.sortCategoriesAsTree)(categories)
            .map(({ category, depth }) => depth === 1 && category.parentId && nameById.has(category.parentId)
            ? `${nameById.get(category.parentId)} > ${category.name}`
            : category.name)
            .join('\n');
        const heldKeys = new Set();
        for (const c of categories) {
            const key = c.systemKey ?? (0, category_catalog_1.catalogKeyForName)(c.name, 'expense');
            if (key)
                heldKeys.add(key);
        }
        const standardNames = category_catalog_1.CATEGORY_CATALOG.filter((e) => e.seeded && e.type === 'expense' && e.key !== 'deposit' && !heldKeys.has(e.key))
            .map((e) => (0, category_catalog_1.catalogName)(e.key, 'expense', language ?? 'en'))
            .filter((name) => !(0, deposit_category_1.isDepositCategoryName)(name))
            .join(', ') || '(none)';
        const prompt = `Assign each receipt line to exactly one category.

Lines:
${numbered}

Categories (a child is shown as "Parent > Child"; answer with the category's own name, e.g. just "Child"):
${categoryNames}
Standard category names (for a new category): ${standardNames}

Put each confidently classified line in "assignments" (its line number and one of the categories above), and each group of lines that needs a new category in "newCategories" (the new name and its line numbers).
Use only the category names listed, spelled exactly as given.
Omit a line entirely if you are not confident.
Assign each line to the most specific listed category that covers it: a subcategory over its parent when one fits, otherwise the parent (milk goes to a groceries category when there is no dairy subcategory). A category that merely shares a generic word with the product is NOT a fit — food or everyday shopping never belongs in, say, a building-supplies category just because both are "purchases" ("Zakupy …").
Propose a new category in "newCategories" only for a kind of spending that no listed category covers — never a part, synonym or translation of a listed category, and never a subcategory. When a group of ordinary lines fits no listed category, use one of the standard category names above (or, if none fits, a short name in ${languageName(language)}).
Alcohol, tobacco, household chemicals, cosmetics, pet supplies and baby goods are each a separate kind of spending. NEVER put such a line in a general groceries or food category. Assign it to a listed category (or its subcategory) that names its kind, and when no listed category names it, group those lines into a new one in "newCategories" — up to ${exports.MAX_PROPOSED_CATEGORIES}, each named in ${languageName(language)} as a short noun phrase. Beer, wine and spirits are alcohol, not groceries. Lines that fit a listed category go in "assignments"; leave "newCategories" empty when every line fits a listed category.
Do not return any amounts, prices, totals or percentages.`;
        const response = await this.openai.chat.completions.create({
            model: (0, model_resolver_1.resolveCheapModel)(),
            messages: [{ role: 'user', content: prompt }],
            response_format: buildSplitFormat(categories.map((c) => c.name)),
            max_tokens: 800,
        });
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'receipt-category-split', response.usage);
        const parsed = JSON.parse(response.choices[0]?.message?.content || '{}');
        const assignments = this.validateAssignments(parsed?.assignments, lines, categories);
        const proposals = this.validateProposals(parsed?.newCategories, lines, categories, new Set(assignments.keys()), assignments);
        return { assignments, proposals };
    }
    validateAssignments(raw, lines, categories) {
        const result = new Map();
        if (!Array.isArray(raw))
            return result;
        const byName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c.id]));
        const allowed = new Set(byName.keys());
        for (const entry of raw) {
            const lineNumber = Number(entry?.line);
            if (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > lines.length)
                continue;
            const name = String(entry?.category ?? '').trim().toLowerCase();
            if (!allowed.has(name))
                continue;
            result.set(lines[lineNumber - 1].index, byName.get(name));
        }
        return result;
    }
    validateProposals(raw, lines, categories, claimed, assignments) {
        if (!Array.isArray(raw))
            return [];
        const taken = new Set();
        const result = [];
        for (const entry of raw) {
            if (result.length >= exports.MAX_PROPOSED_CATEGORIES)
                break;
            const name = String(entry?.name ?? '')
                .replace(/[\u0000-\u001F\u007F]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            if (name.length < MIN_PROPOSED_NAME_LEN || name.length > MAX_PROPOSED_NAME_LEN)
                continue;
            if (!/\p{L}/u.test(name))
                continue;
            if (taken.has(name.toLowerCase()))
                continue;
            const equivalent = (0, category_equivalence_1.findEquivalentCategory)(name, categories);
            if (equivalent) {
                for (const rawLine of Array.isArray(entry?.lines) ? entry.lines : []) {
                    const lineNumber = Number(rawLine);
                    if (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > lines.length)
                        continue;
                    const index = lines[lineNumber - 1].index;
                    if (claimed.has(index))
                        continue;
                    claimed.add(index);
                    assignments.set(index, equivalent.id);
                }
                continue;
            }
            if ((0, deposit_category_1.isDepositCategoryName)(name))
                continue;
            const itemIndexes = [];
            for (const rawLine of Array.isArray(entry?.lines) ? entry.lines : []) {
                const lineNumber = Number(rawLine);
                if (!Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > lines.length)
                    continue;
                const index = lines[lineNumber - 1].index;
                if (claimed.has(index))
                    continue;
                claimed.add(index);
                itemIndexes.push(index);
            }
            if (itemIndexes.length === 0)
                continue;
            taken.add(name.toLowerCase());
            result.push({ name, itemIndexes });
        }
        return result;
    }
    async hasQuotaRemaining(accountId) {
        const limit = resolveDailyLimit(process.env.AI_SPLIT_MAX_INFERENCES_PER_DAY);
        const used = (await this.cache.get(this.quotaKey(accountId))) ?? 0;
        return used < limit;
    }
    async recordInferenceUse(accountId) {
        const used = (await this.cache.get(this.quotaKey(accountId))) ?? 0;
        await this.cache.set(this.quotaKey(accountId), used + 1, 24 * 60 * 60);
    }
    quotaKey(accountId) {
        const day = new Date().toISOString().slice(0, 10);
        return `aisplit:${accountId}:${day}`;
    }
};
exports.ReceiptCategorySplitService = ReceiptCategorySplitService;
exports.ReceiptCategorySplitService = ReceiptCategorySplitService = ReceiptCategorySplitService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        product_rules_service_1.ProductRulesService,
        cache_service_1.CacheService])
], ReceiptCategorySplitService);
//# sourceMappingURL=receipt-category-split.service.js.map