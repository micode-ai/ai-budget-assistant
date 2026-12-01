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
var ReportsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const csv_generator_1 = require("./generators/csv-generator");
const pdf_generator_1 = require("./generators/pdf-generator");
const excel_generator_1 = require("./generators/excel-generator");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const report_currency_util_1 = require("./report-currency.util");
let ReportsService = ReportsService_1 = class ReportsService {
    constructor(prisma, csvGenerator, pdfGenerator, excelGenerator, exchangeRateService) {
        this.prisma = prisma;
        this.csvGenerator = csvGenerator;
        this.pdfGenerator = pdfGenerator;
        this.excelGenerator = excelGenerator;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(ReportsService_1.name);
    }
    async generateReport(accountId, userId, dto, baseCurrency = 'USD') {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true, name: true, currencyCode: true },
        });
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (account.encryptionTier >= 2) {
            throw new common_1.ForbiddenException('Reports are unavailable for accounts with full encryption (amounts are encrypted server-side)');
        }
        const startDate = new Date(dto.startDate);
        const endDate = new Date(dto.endDate);
        const expenseWhere = {
            accountId,
            isDeleted: false,
            date: { gte: startDate, lte: endDate },
        };
        if (dto.categoryIds?.length)
            expenseWhere.categoryId = { in: dto.categoryIds };
        if (dto.currencyCode)
            expenseWhere.currencyCode = dto.currencyCode;
        const expenses = dto.includeExpenses !== false ? await this.prisma.expense.findMany({
            where: expenseWhere,
            include: {
                category: { select: { name: true } },
                expenseTags: { where: { isDeleted: false }, include: { tag: { select: { name: true } } } },
                projectExpenses: { where: { isDeleted: false }, include: { project: { select: { name: true } } } },
            },
            orderBy: { date: 'desc' },
        }) : [];
        let filteredExpenses = expenses;
        if (dto.tagIds?.length) {
            filteredExpenses = expenses.filter(e => e.expenseTags.some(et => dto.tagIds.includes(et.tagId)));
        }
        if (dto.projectIds?.length) {
            filteredExpenses = filteredExpenses.filter(e => e.projectExpenses.some(pe => dto.projectIds.includes(pe.projectId)));
        }
        const incomeWhere = {
            accountId,
            isDeleted: false,
            date: { gte: startDate, lte: endDate },
        };
        if (dto.categoryIds?.length)
            incomeWhere.categoryId = { in: dto.categoryIds };
        if (dto.currencyCode)
            incomeWhere.currencyCode = dto.currencyCode;
        const incomes = dto.includeIncomes !== false ? await this.prisma.income.findMany({
            where: incomeWhere,
            include: {
                category: { select: { name: true } },
                incomeTags: { where: { isDeleted: false }, include: { tag: { select: { name: true } } } },
                projectIncomes: { where: { isDeleted: false }, include: { project: { select: { name: true } } } },
            },
            orderBy: { date: 'desc' },
        }) : [];
        let filteredIncomes = incomes;
        if (dto.tagIds?.length) {
            filteredIncomes = incomes.filter(i => i.incomeTags.some(it => dto.tagIds.includes(it.tagId)));
        }
        if (dto.projectIds?.length) {
            filteredIncomes = filteredIncomes.filter(i => i.projectIncomes.some(pi => dto.projectIds.includes(pi.projectId)));
        }
        const mixesCurrencies = (0, report_currency_util_1.needsConversion)(filteredExpenses, baseCurrency) ||
            (0, report_currency_util_1.needsConversion)(filteredIncomes, baseCurrency);
        const rates = mixesCurrencies
            ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency)
            : null;
        const convertedExpenses = (0, report_currency_util_1.convertRowsToBase)(filteredExpenses.filter((e) => !e.isSplitReceivable), baseCurrency, rates);
        const convertedIncomes = (0, report_currency_util_1.convertRowsToBase)(filteredIncomes.filter((i) => !i.isSplitReceivable), baseCurrency, rates);
        const totalExpenses = convertedExpenses.total;
        const totalIncome = convertedIncomes.total;
        const fxConverted = convertedExpenses.fxConverted || convertedIncomes.fxConverted;
        const fxApproximate = convertedExpenses.fxApproximate || convertedIncomes.fxApproximate;
        if (fxApproximate) {
            this.logger.warn(`[Reports] account=${accountId} base=${baseCurrency}: some amounts had no rate and were excluded from the totals`);
        }
        const categories = (0, report_currency_util_1.buildCategoryTotals)(convertedExpenses.rows, (e) => e.category?.name || '', totalExpenses);
        const formatDate = (d) => d.toISOString().split('T')[0];
        const getDesc = (desc) => desc || '';
        const getNotes = (notes) => notes || '';
        let fileData;
        let extension;
        if (dto.format === 'csv') {
            const rows = [
                ...filteredExpenses.map(e => ({
                    date: formatDate(e.date),
                    type: 'expense',
                    description: getDesc(e.description),
                    category: (e.category?.name || ''),
                    tags: e.expenseTags.map(et => et.tag.name).join('; '),
                    project: e.projectExpenses[0] ? (e.projectExpenses[0].project.name) : '',
                    amount: Number(e.amount),
                    currency: e.currencyCode,
                })),
                ...filteredIncomes.map(i => ({
                    date: formatDate(i.date),
                    type: 'income',
                    description: getDesc(i.description),
                    category: (i.category?.name || ''),
                    tags: i.incomeTags.map(it => it.tag.name).join('; '),
                    project: i.projectIncomes[0] ? (i.projectIncomes[0].project.name) : '',
                    amount: Number(i.amount),
                    currency: i.currencyCode,
                })),
            ].sort((a, b) => b.date.localeCompare(a.date));
            fileData = this.csvGenerator.generate(rows);
            extension = 'csv';
        }
        else if (dto.format === 'pdf') {
            const transactions = [
                ...filteredExpenses.map(e => ({
                    date: formatDate(e.date),
                    type: 'expense',
                    description: getDesc(e.description),
                    category: (e.category?.name || ''),
                    amount: Number(e.amount),
                    currency: e.currencyCode,
                })),
                ...filteredIncomes.map(i => ({
                    date: formatDate(i.date),
                    type: 'income',
                    description: getDesc(i.description),
                    category: (i.category?.name || ''),
                    amount: Number(i.amount),
                    currency: i.currencyCode,
                })),
            ].sort((a, b) => b.date.localeCompare(a.date));
            fileData = await this.pdfGenerator.generate({
                accountName: account.name,
                periodStart: formatDate(startDate),
                periodEnd: formatDate(endDate),
                totalIncome,
                totalExpenses,
                currencyCode: baseCurrency,
                locale: dto.locale,
                categories,
                transactions,
                fxConverted,
                fxApproximate,
            });
            extension = 'pdf';
        }
        else {
            const expenseRows = filteredExpenses.map(e => ({
                date: formatDate(e.date),
                description: getDesc(e.description),
                category: (e.category?.name || ''),
                tags: e.expenseTags.map(et => et.tag.name).join('; '),
                project: e.projectExpenses[0] ? (e.projectExpenses[0].project.name) : '',
                amount: Number(e.amount),
                currency: e.currencyCode,
                notes: getNotes(e.notes),
            }));
            const incomeRows = filteredIncomes.map(i => ({
                date: formatDate(i.date),
                description: getDesc(i.description),
                category: (i.category?.name || ''),
                tags: i.incomeTags.map(it => it.tag.name).join('; '),
                project: i.projectIncomes[0] ? (i.projectIncomes[0].project.name) : '',
                amount: Number(i.amount),
                currency: i.currencyCode,
                notes: getNotes(i.notes),
            }));
            fileData = await this.excelGenerator.generate({
                accountName: account.name,
                periodStart: formatDate(startDate),
                periodEnd: formatDate(endDate),
                totalIncome,
                totalExpenses,
                currencyCode: baseCurrency,
                categories,
                expenses: expenseRows,
                incomes: incomeRows,
                fxConverted,
                fxApproximate,
            });
            extension = 'xlsx';
        }
        const fileName = `report_${formatDate(startDate)}_${formatDate(endDate)}.${extension}`;
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const report = await this.prisma.generatedReport.create({
            data: {
                accountId,
                userId,
                format: dto.format,
                status: 'completed',
                fileName,
                fileData,
                fileSize: fileData.length,
                filters: {
                    startDate: dto.startDate,
                    endDate: dto.endDate,
                    categoryIds: dto.categoryIds,
                    tagIds: dto.tagIds,
                    projectIds: dto.projectIds,
                    currencyCode: dto.currencyCode,
                    includeIncomes: dto.includeIncomes ?? true,
                    includeExpenses: dto.includeExpenses ?? true,
                },
                expiresAt,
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
    async listReports(accountId, userId) {
        const reports = await this.prisma.generatedReport.findMany({
            where: { userId, OR: [{ accountId }, { accountId: null }] },
            select: {
                id: true,
                format: true,
                status: true,
                fileName: true,
                fileSize: true,
                createdAt: true,
                expiresAt: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 20,
        });
        return { reports: reports.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), expiresAt: r.expiresAt.toISOString() })) };
    }
    async downloadReport(accountId, userId, reportId, res) {
        const report = await this.prisma.generatedReport.findFirst({
            where: { id: reportId, userId, OR: [{ accountId }, { accountId: null }] },
        });
        if (!report)
            throw new common_1.NotFoundException('Report not found');
        if (report.expiresAt < new Date())
            throw new common_1.NotFoundException('Report has expired');
        if (!report.fileData)
            throw new common_1.NotFoundException('Report file not available');
        const contentTypes = {
            csv: 'text/csv',
            pdf: 'application/pdf',
            excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        };
        res.setHeader('Content-Type', contentTypes[report.format] || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${report.fileName}"`);
        res.setHeader('Content-Length', report.fileData.length);
        res.send(report.fileData);
    }
    async deleteReport(accountId, userId, reportId) {
        const report = await this.prisma.generatedReport.findFirst({
            where: { id: reportId, userId, OR: [{ accountId }, { accountId: null }] },
        });
        if (!report)
            throw new common_1.NotFoundException('Report not found');
        await this.prisma.generatedReport.delete({ where: { id: reportId } });
        return { success: true };
    }
    async getPreferences(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { weeklyEmailEnabled: true, weeklyEmailDay: true, monthlyDigestEnabled: true },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return user;
    }
    async updatePreferences(userId, dto) {
        const data = {};
        if (dto.weeklyEmailEnabled !== undefined)
            data.weeklyEmailEnabled = dto.weeklyEmailEnabled;
        if (dto.weeklyEmailDay !== undefined)
            data.weeklyEmailDay = dto.weeklyEmailDay;
        if (dto.monthlyDigestEnabled !== undefined)
            data.monthlyDigestEnabled = dto.monthlyDigestEnabled;
        const user = await this.prisma.user.update({
            where: { id: userId },
            data,
            select: { weeklyEmailEnabled: true, weeklyEmailDay: true, monthlyDigestEnabled: true },
        });
        return user;
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = ReportsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        csv_generator_1.CsvGenerator,
        pdf_generator_1.PdfGenerator,
        excel_generator_1.ExcelGenerator,
        exchange_rate_service_1.ExchangeRateService])
], ReportsService);
//# sourceMappingURL=reports.service.js.map