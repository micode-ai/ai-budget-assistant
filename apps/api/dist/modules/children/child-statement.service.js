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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChildStatementService = exports.STATEMENT_MAX_MONTHS = void 0;
exports.receiptLimits = receiptLimits;
exports.selectReceipts = selectReceipts;
exports.statementRange = statementRange;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
const category_attribution_1 = require("../../common/utils/category-attribution");
const child_attribution_1 = require("../../common/utils/child-attribution");
const fx_1 = require("../../common/utils/fx");
const children_service_1 = require("./children.service");
const child_statement_pdf_1 = require("./child-statement.pdf");
const envInt = (name, fallback) => {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback;
};
function receiptLimits() {
    return {
        maxReceipts: envInt('CHILD_STATEMENT_MAX_RECEIPTS', 150),
        maxTotalBytes: envInt('CHILD_STATEMENT_MAX_RECEIPT_BYTES', 40 * 1024 * 1024),
        maxImageBytes: envInt('CHILD_STATEMENT_MAX_RECEIPT_IMAGE_BYTES', 3 * 1024 * 1024),
    };
}
function selectReceipts(candidates, limits = receiptLimits()) {
    const ids = [];
    let total = 0;
    let omitted = 0;
    for (const c of candidates) {
        if (c.size <= 0)
            continue;
        const largest = c.largest ?? c.size;
        if (largest > limits.maxImageBytes || ids.length >= limits.maxReceipts || total + c.size > limits.maxTotalBytes) {
            omitted += 1;
            continue;
        }
        ids.push(c.id);
        total += c.size;
    }
    return { ids, omitted };
}
exports.STATEMENT_MAX_MONTHS = 24;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function parseDay(value) {
    if (typeof value !== 'string' || !DATE_RE.test(value))
        return null;
    const d = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : d;
}
function statementRange(from, to) {
    const fromDate = parseDay(from);
    const toDate = parseDay(to);
    if (!fromDate || !toDate)
        throw new common_1.BadRequestException('from and to must be valid YYYY-MM-DD dates');
    if (fromDate > toDate)
        throw new common_1.BadRequestException('from must not be after to');
    const limit = new Date(fromDate);
    limit.setUTCMonth(limit.getUTCMonth() + exports.STATEMENT_MAX_MONTHS);
    if (toDate >= limit) {
        throw new common_1.BadRequestException(`A statement covers at most ${exports.STATEMENT_MAX_MONTHS} months`);
    }
    return { fromDate, toDate };
}
const cents = (n) => Math.round(n * 100);
const round2 = (n) => Math.round(n * 100) / 100;
const day = (d) => d.toISOString().slice(0, 10);
let ChildStatementService = class ChildStatementService {
    constructor(prisma, children, exchangeRates) {
        this.prisma = prisma;
        this.children = children;
        this.exchangeRates = exchangeRates;
    }
    async generate(accountId, childId, from, to, currencyCode, locale) {
        const data = await this.build(accountId, childId, from, to, currencyCode, locale);
        return (0, child_statement_pdf_1.renderChildStatementPdf)(data, (0, child_statement_pdf_1.childStatementTranslator)(locale), (ids) => this.loadReceiptImages(accountId, ids));
    }
    async build(accountId, childIdOrClientId, from, to, currencyCode, locale) {
        const { fromDate, toDate } = statementRange(from, to);
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { name: true, encryptionTier: true },
        });
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (account.encryptionTier !== 0) {
            throw new common_1.ForbiddenException({
                code: 'ENCRYPTED_ACCOUNT',
                message: 'A statement cannot be generated for an end-to-end encrypted account',
            });
        }
        const child = await this.children.findOne(accountId, childIdOrClientId);
        const generatedAt = new Date();
        const rows = await this.prisma.expense.findMany({
            where: {
                accountId,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                isPlanned: false,
                isDeleted: false,
                date: { gte: fromDate, lte: toDate },
                OR: [
                    { expenseChildren: { some: { childId: child.id, isDeleted: false } } },
                    { items: { some: { childId: child.id, isDeleted: false } } },
                ],
            },
            select: {
                id: true,
                amount: true,
                discountAmount: true,
                currencyCode: true,
                date: true,
                description: true,
                merchant: true,
                categoryId: true,
                isSplitReceivable: true,
                isPlanned: true,
                isDeleted: true,
                category: { select: { name: true } },
                categorySplits: {
                    where: { isDeleted: false },
                    select: { categoryId: true, amount: true, category: { select: { name: true } } },
                },
                expenseChildren: { where: { isDeleted: false }, select: { childId: true, share: true } },
                items: {
                    where: { isDeleted: false },
                    select: {
                        totalPrice: true,
                        lineDiscount: true,
                        childId: true,
                        categoryId: true,
                        description: true,
                        category: { select: { name: true } },
                    },
                    orderBy: { sortOrder: 'asc' },
                },
            },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        });
        const needsRates = rows.some((r) => r.currencyCode !== currencyCode);
        const rates = needsRates ? await (0, fx_1.getRatesSafe)(this.exchangeRates, currencyCode) : null;
        const convert = (amount, currency) => (0, fx_1.convertAmount)(amount, currency, currencyCode, rates);
        const lines = [];
        for (const row of rows) {
            if (row.isSplitReceivable || row.isPlanned || row.isDeleted)
                continue;
            lines.push(...this.linesFor(row, child.id, convert));
        }
        const byCategory = new Map();
        const byMonth = new Map();
        let totalCents = 0;
        let fxApproximate = false;
        for (const l of lines) {
            if (l.converted === null) {
                fxApproximate = true;
                continue;
            }
            const c = cents(l.converted);
            totalCents += c;
            const month = l.date.slice(0, 7);
            byMonth.set(month, (byMonth.get(month) ?? 0) + c);
            const key = l.categoryId ?? '';
            const cat = byCategory.get(key) ?? { categoryId: l.categoryId, name: l.categoryName, cents: 0 };
            cat.cents += c;
            byCategory.set(key, cat);
        }
        const countedIds = Array.from(new Set(lines.map((l) => l.expenseId)));
        const { receipts, omitted: receiptsOmitted } = await this.planReceipts(accountId, countedIds, lines);
        return {
            childName: child.name,
            accountName: account.name,
            from,
            to,
            locale,
            currencyCode,
            generatedAt,
            total: totalCents / 100,
            byCategory: Array.from(byCategory.values())
                .map((c) => ({ categoryId: c.categoryId, name: c.name, amount: c.cents / 100 }))
                .sort((a, b) => b.amount - a.amount || (a.name ?? '').localeCompare(b.name ?? '')),
            byMonth: Array.from(byMonth.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([month, c]) => ({ month, amount: c / 100 })),
            lines: lines.map(({ categoryId: _categoryId, ...l }) => l),
            fxApproximate,
            receipts,
            receiptsOmitted,
        };
    }
    linesFor(row, childId, convert) {
        const date = day(row.date);
        const categoryNames = new Map();
        if (row.categoryId && row.category?.name)
            categoryNames.set(row.categoryId, row.category.name);
        for (const s of row.categorySplits)
            if (s.categoryId && s.category?.name)
                categoryNames.set(s.categoryId, s.category.name);
        for (const i of row.items)
            if (i.categoryId && i.category?.name)
                categoryNames.set(i.categoryId, i.category.name);
        const base = {
            id: row.id,
            amount: Number(row.amount) || 0,
            currencyCode: row.currencyCode,
            date,
            categoryId: row.categoryId,
            discountAmount: row.discountAmount === null ? null : Number(row.discountAmount),
            isSplitReceivable: row.isSplitReceivable,
            isPlanned: row.isPlanned,
        };
        const links = row.expenseChildren.map((l) => ({
            expenseId: row.id,
            childId: l.childId,
            share: Number(l.share),
        }));
        const items = row.items.map((i) => ({
            expenseId: row.id,
            totalPrice: Number(i.totalPrice) || 0,
            lineDiscount: i.lineDiscount === null ? null : Number(i.lineDiscount),
            childId: i.childId,
            categoryId: i.categoryId,
        }));
        const isLines = items.some((i) => i.childId);
        const parts = [];
        if (isLines) {
            for (const p of (0, child_attribution_1.childAmounts)(base, links, items))
                if (p.childId === childId)
                    parts.push(p);
        }
        else if (row.categorySplits.length > 0) {
            (0, category_attribution_1.attributeToCategories)({ amount: row.amount, categoryId: row.categoryId, categorySplits: row.categorySplits }).forEach((split, k) => {
                const id = `${row.id}#split${k}`;
                const sub = { ...base, id, amount: split.amount, categoryId: split.categoryId ?? null };
                const subLinks = links.map((l) => ({ ...l, expenseId: id }));
                for (const p of (0, child_attribution_1.childAmounts)(sub, subLinks, []))
                    if (p.childId === childId)
                        parts.push(p);
            });
        }
        else {
            for (const p of (0, child_attribution_1.childAmounts)(base, links, []))
                if (p.childId === childId)
                    parts.push(p);
        }
        return parts.map((p) => {
            const products = isLines
                ? row.items
                    .filter((i) => i.childId === childId && (i.categoryId ?? row.categoryId) === p.categoryId)
                    .map((i) => i.description)
                    .filter(Boolean)
                    .join(', ')
                : '';
            const converted = convert(p.amount, row.currencyCode);
            return {
                expenseId: row.id,
                date,
                merchant: row.merchant,
                description: isLines ? products || row.description : row.description,
                categoryName: p.categoryId ? (categoryNames.get(p.categoryId) ?? null) : null,
                categoryId: p.categoryId,
                amount: round2(p.amount),
                currencyCode: row.currencyCode,
                converted: converted === null || !Number.isFinite(converted) ? null : round2(converted),
                kind: isLines ? 'line' : 'whole',
            };
        });
    }
    async planReceipts(accountId, ids, lines) {
        if (ids.length === 0)
            return { receipts: [], omitted: 0 };
        const sized = await this.prisma.$queryRaw(client_1.Prisma.sql `
      SELECT e.id,
        octet_length(e.receipt_image) + COALESCE(SUM(octet_length(p.image)), 0) AS size,
        GREATEST(octet_length(e.receipt_image), COALESCE(MAX(octet_length(p.image)), 0)) AS largest
      FROM expenses e
      LEFT JOIN expense_receipt_parts p ON p.expense_id = e.id
      WHERE e.account_id = ${accountId} AND e.id = ANY(${ids}) AND e.receipt_image IS NOT NULL
      GROUP BY e.id
    `);
        const byId = new Map(sized.map((r) => [r.id, { size: Number(r.size), largest: r.largest == null ? undefined : Number(r.largest) }]));
        const candidates = ids
            .filter((id) => byId.has(id))
            .map((id) => ({ id, size: byId.get(id)?.size ?? 0, largest: byId.get(id)?.largest }));
        const { ids: chosen, omitted } = selectReceipts(candidates);
        const receipts = chosen.map((id) => {
            const first = lines.find((l) => l.expenseId === id);
            return { expenseId: id, date: first.date, merchant: first.merchant };
        });
        return { receipts, omitted };
    }
    async loadReceiptImages(accountId, ids) {
        if (ids.length === 0)
            return new Map();
        const rows = await this.prisma.expense.findMany({
            where: { accountId, id: { in: ids } },
            select: {
                id: true,
                receiptImage: true,
                receiptParts: { select: { image: true }, orderBy: { index: 'asc' } },
            },
        });
        const out = new Map();
        for (const r of rows) {
            if (!r.receiptImage || r.receiptImage.length === 0)
                continue;
            const parts = (r.receiptParts ?? []).map((p) => p.image).filter((b) => b && b.length > 0);
            out.set(r.id, [r.receiptImage, ...parts]);
        }
        return out;
    }
};
exports.ChildStatementService = ChildStatementService;
exports.ChildStatementService = ChildStatementService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        children_service_1.ChildrenService,
        exchange_rate_service_1.ExchangeRateService])
], ChildStatementService);
//# sourceMappingURL=child-statement.service.js.map