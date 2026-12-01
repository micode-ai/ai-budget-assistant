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
var ImportWiseService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportWiseService = exports.MERCHANT_CATEGORY_HINTS = void 0;
const common_1 = require("@nestjs/common");
const group_budget_mirror_service_1 = require("../groups/group-budget-mirror.service");
const crypto_1 = require("crypto");
const Papa = require("papaparse");
const prisma_service_1 = require("../../database/prisma.service");
const import_batches_service_1 = require("../import-batches/import-batches.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const merchant_rules_service_1 = require("../merchant-rules/merchant-rules.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
exports.MERCHANT_CATEGORY_HINTS = {
    UBER: 'Transport',
    BOLT: 'Transport',
    LYFT: 'Transport',
    WIZZAIR: 'Travel',
    RYANAIR: 'Travel',
    AIRBNB: 'Travel',
    'BOOKING.COM': 'Travel',
    LIDL: 'Groceries',
    ALDI: 'Groceries',
    AMAZON: 'Shopping',
    NETFLIX: 'Subscriptions',
    SPOTIFY: 'Subscriptions',
    STARBUCKS: 'Cafe & Restaurants',
    MCDONALD: 'Cafe & Restaurants',
};
const BOM_PATTERN = new RegExp('^\uFEFF');
function parseIsoDate(raw) {
    if (!raw)
        return '';
    const trimmed = raw.trim();
    const dateOnly = trimmed.split(/[\sT]/)[0];
    let m = dateOnly.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
        const [, y, mo, d] = m;
        return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    m = dateOnly.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) {
        const [, d, mo, y] = m;
        return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().slice(0, 10);
    }
    return trimmed;
}
function suggestCategory(merchant) {
    if (!merchant)
        return undefined;
    const upper = merchant.toUpperCase();
    for (const key of Object.keys(exports.MERCHANT_CATEGORY_HINTS)) {
        if (upper.includes(key))
            return exports.MERCHANT_CATEGORY_HINTS[key];
    }
    return undefined;
}
let ImportWiseService = ImportWiseService_1 = class ImportWiseService {
    constructor(prisma, importBatches, anomaly, merchantRules, groupMirror) {
        this.prisma = prisma;
        this.importBatches = importBatches;
        this.anomaly = anomaly;
        this.merchantRules = merchantRules;
        this.groupMirror = groupMirror;
        this.logger = new common_1.Logger(ImportWiseService_1.name);
    }
    async parsePreview(accountId, _userId, fileBuffer) {
        const text = fileBuffer.toString('utf8').replace(BOM_PATTERN, '');
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
        });
        if (result.errors.length > 0 && result.data.length === 0) {
            throw new common_1.BadRequestException('Failed to parse Wise CSV: ' + result.errors[0].message);
        }
        const rawRows = result.data;
        if (rawRows.length > 0 && !('TransferWise ID' in rawRows[0])) {
            throw new common_1.BadRequestException('Unsupported CSV format: expected Wise statement columns (TransferWise ID, Date, Amount, ...)');
        }
        const fxCandidates = rawRows.filter((r) => r['Exchange From'] && r['Exchange To'] && r['Exchange From'] !== r['Exchange To']);
        const pairedIds = new Set();
        const fxRows = [];
        let idx = 0;
        for (let i = 0; i < fxCandidates.length; i++) {
            const rowA = fxCandidates[i];
            if (pairedIds.has(rowA['TransferWise ID']))
                continue;
            const amtA = parseFloat(rowA.Amount);
            const ref = rowA['Payment Reference'];
            const date = rowA.Date;
            for (let j = i + 1; j < fxCandidates.length; j++) {
                const rowB = fxCandidates[j];
                if (pairedIds.has(rowB['TransferWise ID']))
                    continue;
                const amtB = parseFloat(rowB.Amount);
                if (rowB['Payment Reference'] === ref &&
                    rowB.Date === date &&
                    Math.sign(amtA) !== Math.sign(amtB)) {
                    const outRow = amtA < 0 ? rowA : rowB;
                    const inRow = amtA < 0 ? rowB : rowA;
                    const fxFromAmount = Math.abs(parseFloat(outRow.Amount));
                    const fxToAmount = Math.abs(parseFloat(inRow.Amount));
                    const fxRate = parseFloat(outRow['Exchange Rate']) || (fxToAmount / fxFromAmount);
                    fxRows.push({
                        idx: idx++,
                        kind: 'fx',
                        date: parseIsoDate(outRow.Date),
                        amount: fxFromAmount,
                        currencyCode: outRow.Currency,
                        description: outRow.Description || outRow['Payment Reference'] || 'Currency exchange',
                        externalRef: `wise:${outRow['TransferWise ID']}+${inRow['TransferWise ID']}`,
                        alreadyImported: false,
                        fxFromCurrency: outRow['Exchange From'],
                        fxFromAmount,
                        fxToCurrency: inRow['Exchange From'],
                        fxToAmount,
                        fxRate,
                    });
                    pairedIds.add(rowA['TransferWise ID']);
                    pairedIds.add(rowB['TransferWise ID']);
                    break;
                }
            }
        }
        const regularRows = rawRows
            .filter((r) => !pairedIds.has(r['TransferWise ID']))
            .map((r) => {
            const raw = parseFloat(r.Amount);
            const fees = Math.abs(parseFloat(r['Total fees'] || '0') || 0);
            const amount = Math.abs(raw) + fees;
            const kind = raw < 0 ? 'expense' : 'income';
            const merchant = r.Merchant || undefined;
            const description = r.Description || merchant || r['Payment Reference'] || '';
            return {
                idx: idx++,
                kind,
                date: parseIsoDate(r.Date),
                amount,
                currencyCode: r.Currency,
                description,
                merchant,
                externalRef: `wise:${r['TransferWise ID']}`,
                suggestedCategoryName: suggestCategory(merchant),
                alreadyImported: false,
            };
        });
        const allRows = [...fxRows, ...regularRows].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        const allRefs = allRows.map((r) => r.externalRef);
        const [existingExpenses, existingIncomes, existingExchanges] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, externalRef: { in: allRefs } },
                select: { externalRef: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, externalRef: { in: allRefs } },
                select: { externalRef: true },
            }),
            this.prisma.currencyExchange.findMany({
                where: { accountId, externalRef: { in: allRefs } },
                select: { externalRef: true },
            }),
        ]);
        const seenRefs = new Set([
            ...existingExpenses.map((e) => e.externalRef),
            ...existingIncomes.map((e) => e.externalRef),
            ...existingExchanges.map((e) => e.externalRef),
        ]);
        for (const row of allRows) {
            if (seenRefs.has(row.externalRef)) {
                row.alreadyImported = true;
            }
        }
        const skipped = allRows.filter((r) => r.alreadyImported).length;
        const importable = allRows.length - skipped;
        return {
            totalRows: allRows.length,
            importable,
            skipped,
            rows: allRows,
        };
    }
    async commit(accountId, userId, dto) {
        const rowsToImport = dto.rows.filter((r) => !r.alreadyImported);
        let createdExpenses = 0;
        let createdIncomes = 0;
        let createdExchanges = 0;
        let batchId;
        const createdExpenseIds = [];
        const categoryCache = new Map();
        const merchantRulesMap = await this.merchantRules.getRulesMap(accountId);
        await this.prisma.$transaction(async (tx) => {
            batchId = await this.importBatches.createBatch(tx, { accountId, userId, source: 'wise' });
            for (const row of rowsToImport) {
                try {
                    if (row.kind === 'expense') {
                        const normalizedMerchant = row.merchant?.trim().toLowerCase();
                        const userRuleCategoryId = normalizedMerchant ? merchantRulesMap.get(normalizedMerchant) ?? null : null;
                        let categoryId = userRuleCategoryId;
                        if (!categoryId && row.suggestedCategoryName) {
                            if (categoryCache.has(row.suggestedCategoryName)) {
                                categoryId = categoryCache.get(row.suggestedCategoryName);
                            }
                            else {
                                const cat = await tx.category.findFirst({
                                    where: { accountId, name: row.suggestedCategoryName },
                                    select: { id: true },
                                });
                                categoryId = cat?.id ?? null;
                                categoryCache.set(row.suggestedCategoryName, categoryId);
                            }
                        }
                        const created = await tx.expense.create({
                            data: {
                                accountId,
                                userId,
                                clientId: (0, crypto_1.randomUUID)(),
                                amount: row.amount,
                                currencyCode: row.currencyCode,
                                description: row.description,
                                merchant: row.merchant ?? null,
                                date: new Date(row.date),
                                source: 'import',
                                externalRef: row.externalRef,
                                importBatchId: batchId,
                                ...(categoryId ? { categoryId } : {}),
                            },
                            select: { id: true },
                        });
                        createdExpenseIds.push(created.id);
                        createdExpenses++;
                    }
                    else if (row.kind === 'income') {
                        let categoryId = null;
                        if (row.suggestedCategoryName) {
                            if (categoryCache.has(row.suggestedCategoryName)) {
                                categoryId = categoryCache.get(row.suggestedCategoryName);
                            }
                            else {
                                const cat = await tx.category.findFirst({
                                    where: { accountId, name: row.suggestedCategoryName },
                                    select: { id: true },
                                });
                                categoryId = cat?.id ?? null;
                                categoryCache.set(row.suggestedCategoryName, categoryId);
                            }
                        }
                        await tx.income.create({
                            data: {
                                accountId,
                                userId,
                                clientId: (0, crypto_1.randomUUID)(),
                                amount: row.amount,
                                currencyCode: row.currencyCode,
                                description: row.description,
                                date: new Date(row.date),
                                externalRef: row.externalRef,
                                importBatchId: batchId,
                                ...(categoryId ? { categoryId } : {}),
                            },
                        });
                        createdIncomes++;
                    }
                    else if (row.kind === 'fx') {
                        await tx.currencyExchange.create({
                            data: {
                                accountId,
                                userId,
                                clientId: (0, crypto_1.randomUUID)(),
                                fromCurrency: row.fxFromCurrency,
                                toCurrency: row.fxToCurrency,
                                fromAmount: row.fxFromAmount,
                                toAmount: row.fxToAmount,
                                exchangeRate: row.fxRate,
                                date: new Date(row.date),
                                externalRef: row.externalRef,
                                importBatchId: batchId,
                            },
                        });
                        createdExchanges++;
                    }
                }
                catch (err) {
                    if (err?.code === 'P2002') {
                        continue;
                    }
                    throw err;
                }
            }
            await this.importBatches.finalizeBatch(tx, batchId, createdExpenses + createdIncomes + createdExchanges);
        });
        this.anomaly
            .checkExpenseBatch(accountId, userId, createdExpenseIds)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ImportWiseService.checkExpenseBatch'));
        if (createdExpenses + createdIncomes > 0)
            this.groupMirror?.afterPersonalWrite(accountId, userId);
        return { createdExpenses, createdIncomes, createdExchanges, batchId };
    }
};
exports.ImportWiseService = ImportWiseService;
exports.ImportWiseService = ImportWiseService = ImportWiseService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        import_batches_service_1.ImportBatchesService,
        anomaly_service_1.AnomalyService,
        merchant_rules_service_1.MerchantRulesService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], ImportWiseService);
//# sourceMappingURL=import-wise.service.js.map