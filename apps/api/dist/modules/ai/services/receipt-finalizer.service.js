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
var ReceiptFinalizerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptFinalizerService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const geocoding_service_1 = require("./geocoding.service");
const merchant_rules_service_1 = require("../../merchant-rules/merchant-rules.service");
const receipt_check_util_1 = require("../../price-history/receipt-check.util");
const price_history_service_1 = require("../../price-history/price-history.service");
const receipt_category_split_service_1 = require("./receipt-category-split.service");
const receipt_category_split_1 = require("../../../common/utils/receipt-category-split");
const community_price_service_1 = require("../../community-prices/community-price.service");
const community_price_util_1 = require("../../community-prices/community-price.util");
const scan_attestation_util_1 = require("../../community-prices/scan-attestation.util");
const deposit_category_1 = require("../../../common/utils/deposit-category");
const receipt_overall_category_util_1 = require("../utils/receipt-overall-category.util");
const DEFAULT_MIN_OCR_CONFIDENCE_PCT = 80;
const MIN_ATTESTED_LINES = 2;
const MIN_PROPOSAL_SHARE_PCT = 10;
let ReceiptFinalizerService = ReceiptFinalizerService_1 = class ReceiptFinalizerService {
    constructor(prisma, geocoding, priceHistory, categorySplitter, merchantRules, communityPrices) {
        this.prisma = prisma;
        this.geocoding = geocoding;
        this.priceHistory = priceHistory;
        this.categorySplitter = categorySplitter;
        this.merchantRules = merchantRules;
        this.communityPrices = communityPrices;
        this.logger = new common_1.Logger(ReceiptFinalizerService_1.name);
    }
    async buildReceiptExpense(parsed, categories, merchantRulesMap) {
        const merchantKey = parsed.merchantName?.trim().toLowerCase();
        const ruleCategoryId = merchantKey ? merchantRulesMap.get(merchantKey) : undefined;
        const matchedCategory = categories.find((c) => c.name.toLowerCase() === parsed.suggestedCategory?.toLowerCase());
        let description = '';
        if (parsed.items && parsed.items.length > 0) {
            if (parsed.items.length === 1) {
                description = parsed.items[0].description;
            }
            else {
                description = `${parsed.merchantName || 'Purchase'} (${parsed.items.length} items)`;
            }
        }
        else if (parsed.merchantName) {
            description = `Purchase at ${parsed.merchantName}`;
        }
        else {
            description = 'Receipt expense';
        }
        let location = null;
        const hasStructured = !!(parsed.merchantStreet || parsed.merchantCity || parsed.merchantPostalCode);
        let geo = null;
        if (hasStructured) {
            geo = await this.geocoding.geocodeStructured({
                street: parsed.merchantStreet,
                city: parsed.merchantCity,
                postalCode: parsed.merchantPostalCode,
                country: parsed.merchantCountry,
            });
        }
        if (!geo && parsed.merchantAddress) {
            geo = await this.geocoding.geocode(parsed.merchantAddress);
        }
        if (geo) {
            location = { lat: geo.lat, lng: geo.lng, name: this.composeAddressName(parsed) };
        }
        return {
            amount: parsed.total || 0,
            discountAmount: parsed.discount || null,
            depositAmount: parsed.deposit || null,
            currencyCode: parsed.currency || 'USD',
            description,
            categoryId: ruleCategoryId ?? matchedCategory?.id ?? null,
            categorySuggestion: parsed.suggestedCategory || null,
            merchant: parsed.merchantName,
            date: parsed.date,
            confidence: parsed.confidence || 0.7,
            receiptItems: parsed.items || [],
            fuel: parsed.fuel ?? null,
            location,
            priceFindings: [],
            categorySplits: [],
        };
    }
    async runPriceCheck(accountId, userId, receipt, options = {}) {
        try {
            const merchant = receipt.merchant?.trim();
            if (!merchant)
                return [];
            const lines = (receipt.receiptItems ?? [])
                .filter((item) => !!item.canonicalName?.trim())
                .map((item) => ({
                canonicalName: item.canonicalName,
                quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
                unitPrice: (0, receipt_check_util_1.perUnitPrice)(item),
            }));
            if (lines.length === 0)
                return [];
            const config = (0, receipt_check_util_1.resolveReceiptCheckConfig)(process.env);
            const now = receipt.date ? new Date(receipt.date) : new Date();
            const since = new Date(now.getTime() - config.lookbackWeeks * 7 * 24 * 60 * 60 * 1000);
            const history = await this.priceHistory.getProductTrendsFor(accountId, lines.map((l) => l.canonicalName), merchant.toLowerCase(), since, receipt.currencyCode);
            let community = [];
            if (options.communityBaseline === true && this.communityPrices?.readEnabled() && receipt.location) {
                const merchantKey = (0, community_price_util_1.normalizeCommunityMerchant)(merchant);
                if (merchantKey) {
                    community = await this.communityPrices.getStoreBaselines(userId, lines.map((l) => l.canonicalName), merchantKey, receipt.location.lat, receipt.location.lng, receipt.currencyCode);
                }
            }
            const result = (0, receipt_check_util_1.checkReceiptPrices)({
                lines,
                history,
                merchant,
                currencyCode: receipt.currencyCode,
                now,
                community,
                config,
            });
            if (result.stats.droppedByCap > 0) {
                this.logger.log(`[PriceCheck] evaluated ${result.stats.evaluated}, dropped ${result.stats.droppedByCap} by rise cap`);
            }
            return result.findings;
        }
        catch (error) {
            this.logger.warn(`[PriceCheck] skipped: ${error}`);
            return [];
        }
    }
    async resolveOwnerLanguage(accountId) {
        const owner = await this.prisma.accountMember.findFirst({
            where: { accountId, role: 'owner' },
            select: { user: { select: { language: true } } },
        });
        return owner?.user.language ?? undefined;
    }
    async runCategorySplit(accountId, receipt, userId) {
        const nothing = { splits: [], itemCategories: [], depositCategoryIds: new Set() };
        try {
            const account = await this.prisma.account.findUnique({
                where: { id: accountId },
                select: { encryptionTier: true },
            });
            if ((account?.encryptionTier ?? 0) >= 2)
                return nothing;
            const allLines = (receipt.receiptItems ?? [])
                .map((item, index) => ({
                index,
                label: (item.canonicalName?.trim() || item.description?.trim() || ''),
                ruleKey: (item.description?.trim() || item.canonicalName?.trim() || ''),
                amount: Number(item.totalPrice),
            }))
                .filter((line) => Number.isFinite(line.amount) && line.amount > 0);
            const labeledLines = allLines.filter((line) => line.label.length > 0);
            const depositAmount = Number(receipt.depositAmount ?? 0);
            const hasDeposit = Number.isFinite(depositAmount) && depositAmount > 0;
            if (labeledLines.length < 2 && !hasDeposit) {
                this.logger.log(`[CategorySplit] ${accountId}: skipped few_lines`);
                return nothing;
            }
            const categories = await this.prisma.category.findMany({
                where: { OR: [{ isSystem: true }, { accountId }], type: 'expense', isDeleted: false },
                select: { id: true, name: true, parentId: true, systemKey: true, nameCustomized: true },
            });
            if (categories.length === 0) {
                this.logger.log(`[CategorySplit] ${accountId}: skipped no_categories`);
                return nothing;
            }
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { language: true },
            });
            const { assignments, proposals } = await this.categorySplitter.classify({
                accountId,
                items: labeledLines,
                categories,
                language: user?.language ?? undefined,
            });
            if (assignments.size === 0 && proposals.length === 0) {
                this.logger.log(`[CategorySplit] ${accountId}: skipped no_assignments`);
                return nothing;
            }
            const amountByIndex = new Map(allLines.map((line) => [line.index, line.amount]));
            const materialProposals = proposals.filter((proposal) => {
                const share = proposal.itemIndexes.reduce((sum, i) => sum + (amountByIndex.get(i) ?? 0), 0);
                return receipt.amount > 0 && (share / receipt.amount) * 100 >= MIN_PROPOSAL_SHARE_PCT;
            });
            if (materialProposals.length < proposals.length) {
                this.logger.log(`[CategorySplit] ${accountId}: dropped ${proposals.length - materialProposals.length} immaterial proposal(s)`);
            }
            const keyByIndex = new Map();
            const nameByKey = new Map();
            const byId = new Map(categories.map((c) => [c.id, c.name]));
            for (const [index, categoryId] of assignments) {
                keyByIndex.set(index, categoryId);
                nameByKey.set(categoryId, byId.get(categoryId) ?? '');
            }
            for (const proposal of materialProposals) {
                const key = (0, receipt_category_split_service_1.proposedKey)(proposal.name);
                nameByKey.set(key, proposal.name);
                for (const index of proposal.itemIndexes)
                    keyByIndex.set(index, key);
            }
            const itemCategories = Array.from(keyByIndex.entries()).map(([index, key]) => ({
                index,
                categoryId: (0, receipt_category_split_service_1.isProposedKey)(key) ? null : key,
                categoryName: (0, receipt_category_split_service_1.isProposedKey)(key) ? (0, receipt_category_split_service_1.proposedNameFromKey)(key) : nameByKey.get(key) ?? '',
            }));
            const tally = new Map();
            for (const line of itemCategories)
                tally.set(line.categoryName, (tally.get(line.categoryName) ?? 0) + 1);
            const decided = Array.from(tally.entries())
                .map(([name, n]) => `${name}x${n}`)
                .join(', ');
            const depositCategoryIds = new Set(categories.filter((c) => c.systemKey === 'deposit' || (0, deposit_category_1.isDepositCategoryName)(c.name)).map((c) => c.id));
            let depositGroup = null;
            if (hasDeposit) {
                const depositName = (0, receipt_category_split_service_1.depositCategoryName)(await this.resolveOwnerLanguage(accountId));
                const keyed = categories.find((c) => c.systemKey === 'deposit');
                const deposits = categories.filter((c) => (0, deposit_category_1.isDepositCategoryName)(c.name));
                const existingDeposit = keyed ?? deposits.find((c) => c.name.trim().toLowerCase() === depositName.toLowerCase()) ?? deposits[0];
                depositGroup = existingDeposit
                    ? { categoryId: existingDeposit.id, categoryName: existingDeposit.name }
                    : { categoryId: (0, receipt_category_split_service_1.proposedKey)(depositName), categoryName: depositName };
            }
            const splits = (0, receipt_category_split_1.buildCategorySplits)({
                total: receipt.amount,
                discount: receipt.discountAmount,
                deposit: receipt.depositAmount,
                depositGroup,
                items: allLines.map((line) => {
                    const key = keyByIndex.get(line.index) ?? null;
                    return {
                        index: line.index,
                        amount: line.amount,
                        categoryId: key,
                        categoryName: key ? nameByKey.get(key) ?? null : null,
                    };
                }),
            });
            if (splits.length === 0) {
                this.logger.log(`[CategorySplit] ${accountId}: refused ${new Set(keyByIndex.values()).size + (depositGroup ? 1 : 0) < 2
                    ? 'one_category'
                    : 'refused_by_arithmetic'}, kept ${itemCategories.length} line categories: ${decided}`);
                return { splits: [], itemCategories, depositCategoryIds };
            }
            this.logger.log(`[CategorySplit] ${accountId}: ok groups=${splits.length} proposed=${materialProposals.length}: ${decided}`);
            return {
                itemCategories,
                depositCategoryIds,
                splits: splits.map((split) => ({
                    ...split,
                    categoryId: (0, receipt_category_split_service_1.isProposedKey)(split.categoryId) ? null : split.categoryId,
                    categoryName: (0, receipt_category_split_service_1.isProposedKey)(split.categoryId)
                        ? (0, receipt_category_split_service_1.proposedNameFromKey)(split.categoryId)
                        : split.categoryName,
                })),
            };
        }
        catch (error) {
            this.logger.warn(`[CategorySplit] skipped: ${error}`);
            return nothing;
        }
    }
    async finalizeReceipt(parsed, categories, accountId, userId, options = {}) {
        const merchantRulesMap = await this.merchantRules.getRulesMap(accountId);
        const receipt = await this.buildReceiptExpense(parsed, categories, merchantRulesMap);
        receipt.priceFindings = await this.runPriceCheck(accountId, userId, receipt, options);
        const { splits, itemCategories, depositCategoryIds = new Set() } = await this.runCategorySplit(accountId, receipt, userId);
        receipt.categorySplits = splits;
        for (const line of itemCategories) {
            const item = receipt.receiptItems[line.index];
            if (!item)
                continue;
            item.categoryId = line.categoryId;
            item.categoryName = line.categoryName;
        }
        const groups = (splits.length > 0
            ? splits.map((s) => ({ categoryId: s.categoryId, categoryName: s.categoryName, amount: s.amount }))
            : Array.from(itemCategories
                .reduce((acc, line) => {
                const key = line.categoryId ?? `proposed:${line.categoryName}`;
                const prev = acc.get(key) ?? { categoryId: line.categoryId, categoryName: line.categoryName, amount: 0 };
                prev.amount += Number(receipt.receiptItems[line.index]?.totalPrice) || 0;
                acc.set(key, prev);
                return acc;
            }, new Map())
                .values())).filter((g) => !(0, deposit_category_1.isDepositCategoryName)(g.categoryName) && !(g.categoryId && depositCategoryIds.has(g.categoryId)));
        const merchantKey = receipt.merchant?.trim().toLowerCase();
        const overall = (0, receipt_overall_category_util_1.reconcileReceiptCategory)({
            ruleCategoryId: merchantKey ? merchantRulesMap.get(merchantKey) : undefined,
            model: {
                categoryId: receipt.categoryId && depositCategoryIds.has(receipt.categoryId) ? undefined : receipt.categoryId,
                name: receipt.categorySuggestion,
            },
            groups,
        });
        receipt.categoryId = overall.categoryId;
        receipt.categorySuggestion = overall.categorySuggestion;
        if (options.attest !== false) {
            const token = this.issueScanAttestation(receipt, parsed, accountId, userId);
            if (token)
                receipt.scanAttestation = token;
        }
        return receipt;
    }
    issueScanAttestation(receipt, parsed, accountId, userId) {
        try {
            const salt = (0, scan_attestation_util_1.usableCommunitySalt)(process.env.COMMUNITY_PRICE_SALT);
            if (!salt)
                return null;
            const minPctRaw = parseInt(process.env.COMMUNITY_MIN_OCR_CONFIDENCE_PCT ?? '', 10);
            const minPct = Number.isFinite(minPctRaw) && minPctRaw >= 0 ? minPctRaw : DEFAULT_MIN_OCR_CONFIDENCE_PCT;
            if (!(receipt.confidence >= minPct / 100))
                return null;
            const merchant = (0, community_price_util_1.normalizeCommunityMerchant)(receipt.merchant);
            if (!merchant || merchant.length > scan_attestation_util_1.ATTESTED_NAME_MAX_LEN)
                return null;
            if (!receipt.date || !/^\d{4}-\d{2}-\d{2}$/.test(receipt.date))
                return null;
            if (!parsed.currency || !/^[A-Z]{3}$/.test(receipt.currencyCode))
                return null;
            if (!receipt.location)
                return null;
            const lat = Math.round(receipt.location.lat * 1e4) / 1e4;
            const lng = Math.round(receipt.location.lng * 1e4) / 1e4;
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0))
                return null;
            const items = receipt.receiptItems ?? [];
            if (!(0, receipt_category_split_1.receiptTotalsReconcile)({
                items: items.map((i) => ({ amount: Number(i.totalPrice), lineDiscount: i.lineDiscount })),
                total: receipt.amount,
                discount: receipt.discountAmount,
                deposit: receipt.depositAmount,
            })) {
                return null;
            }
            const hashes = [];
            for (const item of items) {
                const name = item.canonicalName;
                const total = Number(item.totalPrice);
                if (!name || !name.trim() || name.length > scan_attestation_util_1.ATTESTED_NAME_MAX_LEN)
                    continue;
                if (!(Number.isFinite(total) && total > 0))
                    continue;
                hashes.push((0, scan_attestation_util_1.attestedLineHash)(name, Number(item.quantity) > 0 ? Number(item.quantity) : 1, total));
            }
            if (hashes.length < MIN_ATTESTED_LINES || hashes.length > scan_attestation_util_1.SCAN_ATTESTATION_MAX_LINES)
                return null;
            return (0, scan_attestation_util_1.signScanAttestation)(salt, {
                v: scan_attestation_util_1.SCAN_ATTESTATION_VERSION,
                u: userId,
                a: accountId,
                iat: Date.now(),
                m: merchant,
                c: receipt.currencyCode,
                d: receipt.date,
                t: parsed.time ?? null,
                tot: Math.round(receipt.amount * 100),
                loc: [lat, lng],
                h: hashes,
            });
        }
        catch (error) {
            this.logger.warn(`[ScanAttestation] skipped: ${error}`);
            return null;
        }
    }
    composeAddressName(parsed) {
        const cityLine = [parsed.merchantPostalCode, parsed.merchantCity]
            .map((s) => s?.trim())
            .filter(Boolean)
            .join(' ');
        const composed = [parsed.merchantStreet?.trim(), cityLine].filter(Boolean).join(', ');
        return composed || parsed.merchantAddress?.trim() || '';
    }
};
exports.ReceiptFinalizerService = ReceiptFinalizerService;
exports.ReceiptFinalizerService = ReceiptFinalizerService = ReceiptFinalizerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        geocoding_service_1.GeocodingService,
        price_history_service_1.PriceHistoryService,
        receipt_category_split_service_1.ReceiptCategorySplitService,
        merchant_rules_service_1.MerchantRulesService,
        community_price_service_1.CommunityPriceService])
], ReceiptFinalizerService);
//# sourceMappingURL=receipt-finalizer.service.js.map