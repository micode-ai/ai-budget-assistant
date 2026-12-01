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
exports.ConsolidatedReportService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const csv_generator_1 = require("../reports/generators/csv-generator");
const excel_generator_1 = require("../reports/generators/excel-generator");
const pdf_generator_1 = require("../reports/generators/pdf-generator");
const account_groups_service_1 = require("./account-groups.service");
const all_accounts_service_1 = require("./all-accounts.service");
const all_accounts_util_1 = require("./all-accounts.util");
const consolidated_labels_1 = require("../reports/generators/consolidated-labels");
const REPORT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
let ConsolidatedReportService = class ConsolidatedReportService {
    constructor(prisma, allAccounts, groups, subscriptions, csvGenerator, pdfGenerator, excelGenerator) {
        this.prisma = prisma;
        this.allAccounts = allAccounts;
        this.groups = groups;
        this.subscriptions = subscriptions;
        this.csvGenerator = csvGenerator;
        this.pdfGenerator = pdfGenerator;
        this.excelGenerator = excelGenerator;
    }
    async generate(user, body) {
        const base = user.currencyCode || 'USD';
        let onlyAccountIds = null;
        if (body.groupId) {
            const sub = await this.subscriptions.getOrCreateSubscription(user.id);
            if (sub.tier !== 'pro' && sub.tier !== 'business') {
                throw new common_1.ForbiddenException({
                    message: 'This feature requires a pro subscription or higher',
                    requiredTier: 'pro',
                    currentTier: sub.tier,
                    code: 'TIER_REQUIRED',
                });
            }
            onlyAccountIds = await this.groups.resolveAccountIds(user.id, body.groupId);
        }
        const u = await this.prisma.user.findUnique({ where: { id: user.id }, select: { language: true } });
        const language = u?.language || 'en';
        const exclude = body.exclude ?? [];
        const { accounts, includedIds, rows: allRows, } = await this.allAccounts.loadLedger(user.id, base, language, body.startDate, body.endDate, {
            exclude,
            onlyAccountIds,
        });
        if (includedIds.length === 0)
            throw new common_1.BadRequestException('No accounts to include in the report');
        const rows = allRows.filter((r) => r.kind === 'income' ? body.includeIncomes !== false : body.includeExpenses !== false);
        const agg = (0, all_accounts_util_1.aggregateLedger)(rows, includedIds, body.startDate, body.endDate);
        const tiers = await this.prisma.account.findMany({
            where: { id: { in: includedIds } },
            select: { id: true, encryptionTier: true },
        });
        const tier1 = new Set(tiers.filter((a) => (a.encryptionTier ?? 0) >= 1).map((a) => a.id));
        const nameById = new Map(accounts.map((a) => [a.id, a.name]));
        const locale = body.locale ?? language;
        const labels = (0, consolidated_labels_1.consolidatedLabels)(locale);
        const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
        const line = (r) => ({
            date: r.date,
            type: r.kind,
            description: tier1.has(r.accountId) ? '' : r.description,
            category: r.category.name || labels.other,
            amount: r.amount,
            currency: r.currencyCode,
            account: nameById.get(r.accountId) ?? '',
            note: r.note ? labels.notes[r.note] : '',
        });
        const accountSubtotals = accounts
            .filter((a) => includedIds.includes(a.id))
            .map((a) => ({ name: a.name, ...(agg.perAccount[a.id] ?? { spent: 0, income: 0, net: 0 }) }));
        const excluded = new Set(exclude);
        const only = onlyAccountIds ? new Set(onlyAccountIds) : null;
        const excludedAccounts = accounts
            .filter((a) => a.encrypted && !excluded.has(a.id) && (only === null || only.has(a.id)))
            .map((a) => a.name);
        const { totals, fxApproximate } = agg;
        const categories = agg.expenseCategories.map((c) => ({
            name: c.name || labels.other,
            amount: c.total,
            percentage: totals.spent > 0 ? (c.total / totals.spent) * 100 : 0,
        }));
        const common = {
            accountName: labels.allAccounts,
            periodStart: body.startDate,
            periodEnd: body.endDate,
            totalIncome: totals.income,
            totalExpenses: totals.spent,
            currencyCode: base,
            categories,
            fxConverted: rows.some((r) => r.currencyCode !== base),
            fxApproximate,
            accountSubtotals,
            excludedAccounts,
        };
        let fileData;
        let extension;
        if (body.format === 'csv') {
            fileData = this.csvGenerator.generate(sorted.map((r) => ({ ...line(r), tags: '', project: '' })), { accountSubtotals, totals, excludedAccounts, locale });
            extension = 'csv';
        }
        else if (body.format === 'pdf') {
            fileData = await this.pdfGenerator.generate({
                ...common,
                locale,
                transactions: sorted.map(line),
            });
            extension = 'pdf';
        }
        else {
            const sheetRows = (kind) => sorted
                .filter((r) => r.kind === kind)
                .map((r) => {
                const l = line(r);
                return {
                    date: l.date,
                    description: l.description,
                    category: l.category,
                    tags: '',
                    project: '',
                    amount: l.amount,
                    currency: l.currency,
                    notes: '',
                    account: l.account,
                    note: l.note,
                };
            });
            fileData = await this.excelGenerator.generate({
                ...common,
                locale,
                expenses: sheetRows('expense'),
                incomes: sheetRows('income'),
            });
            extension = 'xlsx';
        }
        const fileName = `consolidated_${body.startDate}_${body.endDate}.${extension}`;
        const report = await this.prisma.generatedReport.create({
            data: {
                accountId: null,
                accountIds: includedIds,
                userId: user.id,
                format: body.format,
                status: 'completed',
                fileName,
                fileData,
                fileSize: fileData.length,
                filters: JSON.parse(JSON.stringify(body)),
                expiresAt: new Date(Date.now() + REPORT_TTL_MS),
                completedAt: new Date(),
            },
        });
        return {
            reportId: report.id,
            status: 'completed',
            downloadUrl: `/reports/${report.id}/download`,
            fileName,
            fileSize: fileData.length,
        };
    }
};
exports.ConsolidatedReportService = ConsolidatedReportService;
exports.ConsolidatedReportService = ConsolidatedReportService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        all_accounts_service_1.AllAccountsService,
        account_groups_service_1.AccountGroupsService,
        subscriptions_service_1.SubscriptionsService,
        csv_generator_1.CsvGenerator,
        pdf_generator_1.PdfGenerator,
        excel_generator_1.ExcelGenerator])
], ConsolidatedReportService);
//# sourceMappingURL=consolidated-report.service.js.map