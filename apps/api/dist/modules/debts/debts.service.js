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
exports.DebtsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
let DebtsService = class DebtsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getDebtSummary(accountId) {
        const lentDebts = await this.prisma.expense.findMany({
            where: { accountId, isDebt: true, isDeleted: false },
            orderBy: { date: 'desc' },
        });
        const lentSummaries = await Promise.all(lentDebts.map(async (debt) => {
            const repayments = await this.prisma.income.findMany({
                where: { accountId, isDebtRepayment: true, relatedDebtExpenseId: debt.id, isDeleted: false },
                orderBy: { date: 'asc' },
            });
            const totalRepaid = repayments.reduce((sum, r) => sum + Number(r.amount), 0);
            const remaining = Number(debt.amount) - totalRepaid;
            const now = new Date();
            let status = 'active';
            if (remaining <= 0)
                status = 'paid';
            else if (debt.debtDueDate && debt.debtDueDate < now)
                status = 'overdue';
            return {
                id: debt.id,
                type: 'lent',
                contactName: debt.debtContactName || 'Unknown',
                originalAmount: Number(debt.amount),
                currencyCode: debt.currencyCode,
                totalRepaid,
                remainingAmount: Math.max(0, remaining),
                status,
                dueDate: debt.debtDueDate,
                date: debt.date,
                description: debt.description,
                repayments: repayments.map((r) => ({
                    id: r.id,
                    amount: Number(r.amount),
                    date: r.date,
                    description: r.description,
                })),
            };
        }));
        const borrowedDebts = await this.prisma.income.findMany({
            where: { accountId, isDebt: true, isDeleted: false },
            orderBy: { date: 'desc' },
        });
        const borrowedSummaries = await Promise.all(borrowedDebts.map(async (debt) => {
            const repayments = await this.prisma.expense.findMany({
                where: { accountId, isDebtRepayment: true, relatedDebtIncomeId: debt.id, isDeleted: false },
                orderBy: { date: 'asc' },
            });
            const totalRepaid = repayments.reduce((sum, r) => sum + Number(r.amount), 0);
            const remaining = Number(debt.amount) - totalRepaid;
            const now = new Date();
            let status = 'active';
            if (remaining <= 0)
                status = 'paid';
            else if (debt.debtDueDate && debt.debtDueDate < now)
                status = 'overdue';
            return {
                id: debt.id,
                type: 'borrowed',
                contactName: debt.debtContactName || 'Unknown',
                originalAmount: Number(debt.amount),
                currencyCode: debt.currencyCode,
                totalRepaid,
                remainingAmount: Math.max(0, remaining),
                status,
                dueDate: debt.debtDueDate,
                date: debt.date,
                description: debt.description,
                repayments: repayments.map((r) => ({
                    id: r.id,
                    amount: Number(r.amount),
                    date: r.date,
                    description: r.description,
                })),
            };
        }));
        const defaultCurrency = lentSummaries[0]?.currencyCode || borrowedSummaries[0]?.currencyCode || 'USD';
        return {
            lent: lentSummaries,
            borrowed: borrowedSummaries,
            totals: {
                totalLent: lentSummaries.reduce((s, d) => s + d.originalAmount, 0),
                totalBorrowed: borrowedSummaries.reduce((s, d) => s + d.originalAmount, 0),
                totalLentRemaining: lentSummaries.reduce((s, d) => s + d.remainingAmount, 0),
                totalBorrowedRemaining: borrowedSummaries.reduce((s, d) => s + d.remainingAmount, 0),
                currencyCode: defaultCurrency,
            },
        };
    }
    async recordRepayment(accountId, userId, debtId, amount, date) {
        const repayDate = date ? new Date(date) : new Date();
        const lentDebt = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDebt: true,
                isDeleted: false,
                OR: [{ id: debtId }, { clientId: debtId }],
            },
        });
        if (lentDebt) {
            const income = await this.prisma.income.create({
                data: {
                    userId,
                    accountId,
                    clientId: `repay-${lentDebt.id}-${Date.now()}`,
                    amount,
                    currencyCode: lentDebt.currencyCode,
                    description: `Repayment from ${lentDebt.debtContactName || 'contact'}`,
                    date: repayDate,
                    isDebtRepayment: true,
                    relatedDebtExpenseId: lentDebt.id,
                    debtContactName: lentDebt.debtContactName,
                },
            });
            return { type: 'lent', record: income };
        }
        const borrowedDebt = await this.prisma.income.findFirst({
            where: {
                accountId,
                isDebt: true,
                isDeleted: false,
                OR: [{ id: debtId }, { clientId: debtId }],
            },
        });
        if (borrowedDebt) {
            const expense = await this.prisma.expense.create({
                data: {
                    userId,
                    accountId,
                    clientId: `repay-${borrowedDebt.id}-${Date.now()}`,
                    amount,
                    currencyCode: borrowedDebt.currencyCode,
                    description: `Repayment to ${borrowedDebt.debtContactName || 'contact'}`,
                    date: repayDate,
                    isDebtRepayment: true,
                    relatedDebtIncomeId: borrowedDebt.id,
                    debtContactName: borrowedDebt.debtContactName,
                },
            });
            return { type: 'borrowed', record: expense };
        }
        throw new Error(`Debt with id "${debtId}" not found`);
    }
    async createDebt(accountId, userId, dto) {
        const date = new Date();
        const debtDueDate = dto.dueDate ? new Date(dto.dueDate) : undefined;
        const sanitizedContact = dto.contactName.slice(0, 100);
        if (dto.direction === 'lent') {
            const expense = await this.prisma.expense.create({
                data: {
                    userId,
                    accountId,
                    clientId: `debt-lent-${Date.now()}`,
                    amount: dto.amount,
                    currencyCode: dto.currencyCode,
                    description: `Lent to ${sanitizedContact}`,
                    date,
                    isDebt: true,
                    debtContactName: sanitizedContact,
                    debtDueDate,
                },
            });
            return { type: 'lent', record: expense };
        }
        else {
            const income = await this.prisma.income.create({
                data: {
                    userId,
                    accountId,
                    clientId: `debt-borrowed-${Date.now()}`,
                    amount: dto.amount,
                    currencyCode: dto.currencyCode,
                    description: `Borrowed from ${sanitizedContact}`,
                    date,
                    isDebt: true,
                    debtContactName: sanitizedContact,
                    debtDueDate,
                },
            });
            return { type: 'borrowed', record: income };
        }
    }
};
exports.DebtsService = DebtsService;
exports.DebtsService = DebtsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DebtsService);
//# sourceMappingURL=debts.service.js.map