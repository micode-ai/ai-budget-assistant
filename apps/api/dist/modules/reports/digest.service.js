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
var DigestService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DigestService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const expense_filters_1 = require("../../common/utils/expense-filters");
let DigestService = DigestService_1 = class DigestService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(DigestService_1.name);
    }
    async getDigest(accountId, month) {
        const [yearStr, monthStr] = month.split('-');
        const year = parseInt(yearStr, 10);
        const mon = parseInt(monthStr, 10);
        const periodStart = new Date(year, mon - 1, 1);
        const periodEnd = new Date(year, mon, 0);
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true, currencyCode: true },
        });
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (account.encryptionTier >= 2) {
            throw new common_1.ForbiddenException('Digests unavailable for fully encrypted accounts');
        }
        const cached = await this.prisma.monthlyDigestCache.findUnique({
            where: { accountId_periodStart_periodEnd: { accountId, periodStart, periodEnd } },
        });
        if (cached && cached.expiresAt > new Date()) {
            return { digest: cached.data, generatedAt: cached.createdAt.toISOString() };
        }
        const currencyCode = account.currencyCode;
        const [expenses, incomes] = await Promise.all([
            this.prisma.expense.aggregate({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: periodStart, lte: periodEnd }, currencyCode },
                _sum: { amount: true },
            }),
            this.prisma.income.aggregate({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: periodStart, lte: periodEnd }, currencyCode },
                _sum: { amount: true },
            }),
        ]);
        const totalExpenses = Number(expenses._sum.amount || 0);
        const totalIncome = Number(incomes._sum.amount || 0);
        const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
        const categoryBreakdown = await this.prisma.expense.groupBy({
            by: ['categoryId'],
            where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: periodStart, lte: periodEnd }, currencyCode },
            _sum: { amount: true },
            orderBy: { _sum: { amount: 'desc' } },
            take: 5,
        });
        const categoryIds = categoryBreakdown.map(c => c.categoryId).filter(Boolean);
        const categoryNames = await this.prisma.category.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true, name: true },
        });
        const nameMap = new Map(categoryNames.map(c => [c.id, c.name]));
        const topCategories = categoryBreakdown.map(c => ({
            categoryId: c.categoryId || null,
            name: nameMap.get(c.categoryId || '') || 'Uncategorized',
            amount: Number(c._sum.amount || 0),
            percentage: totalExpenses > 0 ? (Number(c._sum.amount || 0) / totalExpenses) * 100 : 0,
        }));
        const prevStart = new Date(year, mon - 2, 1);
        const prevEnd = new Date(year, mon - 1, 0);
        const [prevExpenses, prevIncomes] = await Promise.all([
            this.prisma.expense.aggregate({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: prevStart, lte: prevEnd }, currencyCode },
                _sum: { amount: true },
            }),
            this.prisma.income.aggregate({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: prevStart, lte: prevEnd }, currencyCode },
                _sum: { amount: true },
            }),
        ]);
        const prevTotalExpenses = Number(prevExpenses._sum.amount || 0);
        const prevTotalIncome = Number(prevIncomes._sum.amount || 0);
        const incomeChange = prevTotalIncome > 0 ? ((totalIncome - prevTotalIncome) / prevTotalIncome) * 100 : 0;
        const expenseChange = prevTotalExpenses > 0 ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100 : 0;
        const digestData = {
            periodLabel: month,
            currencyCode,
            totalIncome,
            totalExpenses,
            savingsRate: Math.round(savingsRate * 10) / 10,
            topCategories,
            incomeChange: Math.round(incomeChange * 10) / 10,
            expenseChange: Math.round(expenseChange * 10) / 10,
        };
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await this.prisma.monthlyDigestCache.upsert({
            where: { accountId_periodStart_periodEnd: { accountId, periodStart, periodEnd } },
            update: { data: digestData, expiresAt, createdAt: new Date() },
            create: { accountId, periodStart, periodEnd, data: digestData, expiresAt },
        });
        return { digest: digestData, generatedAt: new Date().toISOString() };
    }
};
exports.DigestService = DigestService;
exports.DigestService = DigestService = DigestService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DigestService);
//# sourceMappingURL=digest.service.js.map