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
var DebtReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DebtReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const BATCH_SIZE = 500;
let DebtReminderCron = DebtReminderCron_1 = class DebtReminderCron {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(DebtReminderCron_1.name);
    }
    async handleDebtReminders() {
        this.logger.log('Running debt reminder cron...');
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const threeDaysStart = new Date(todayStart);
        threeDaysStart.setDate(todayStart.getDate() + 3);
        const threeDaysEnd = new Date(threeDaysStart);
        threeDaysEnd.setHours(23, 59, 59, 999);
        const yesterdayStart = new Date(todayStart);
        yesterdayStart.setDate(todayStart.getDate() - 1);
        const yesterdayEnd = new Date(yesterdayStart);
        yesterdayEnd.setHours(23, 59, 59, 999);
        await Promise.all([
            this.notifyLentDebts(threeDaysStart, threeDaysEnd, 'upcoming'),
            this.notifyLentDebts(yesterdayStart, yesterdayEnd, 'overdue'),
            this.notifyBorrowedDebts(threeDaysStart, threeDaysEnd, 'upcoming'),
            this.notifyBorrowedDebts(yesterdayStart, yesterdayEnd, 'overdue'),
        ]);
        this.logger.log('Debt reminder cron complete');
    }
    async notifyLentDebts(rangeStart, rangeEnd, kind) {
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.expense.findMany({
            where: {
                isDebt: true,
                isDeleted: false,
                debtDueDate: { gte: rangeStart, lte: rangeEnd },
            },
            select: {
                id: true,
                userId: true,
                amount: true,
                currencyCode: true,
                debtContactName: true,
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const debts of pages) {
            const debtIds = debts.map((d) => d.id);
            const repayments = await this.prisma.income.findMany({
                where: {
                    relatedDebtExpenseId: { in: debtIds },
                    isDebtRepayment: true,
                    isDeleted: false,
                },
                select: { relatedDebtExpenseId: true, amount: true },
            });
            const repaidByDebt = new Map();
            for (const r of repayments) {
                if (!r.relatedDebtExpenseId)
                    continue;
                repaidByDebt.set(r.relatedDebtExpenseId, (repaidByDebt.get(r.relatedDebtExpenseId) ?? 0) + Number(r.amount));
            }
            for (const debt of debts) {
                const remaining = Number(debt.amount) - (repaidByDebt.get(debt.id) ?? 0);
                if (remaining <= 0)
                    continue;
                const contactName = debt.debtContactName || 'Unknown';
                const amount = remaining.toFixed(2);
                const currencyCode = debt.currencyCode;
                if (kind === 'upcoming') {
                    this.notificationsService
                        .sendToUser(debt.userId, (lang) => ni18n.debtUpcomingTitle(lang, { contactName, days: 3, amount, currencyCode, type: 'lent' }), (lang) => ni18n.debtUpcomingBody(lang, { contactName, days: 3, amount, currencyCode, type: 'lent' }), { debtId: debt.id }, 'debt_reminder')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'DebtReminderCron.sendToUser#lentUpcoming'));
                }
                else {
                    this.notificationsService
                        .sendToUser(debt.userId, (lang) => ni18n.debtOverdueTitle(lang, { contactName, amount, currencyCode, type: 'lent' }), (lang) => ni18n.debtOverdueBody(lang, { contactName, amount, currencyCode, type: 'lent' }), { debtId: debt.id }, 'debt_reminder')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'DebtReminderCron.sendToUser#lentOverdue'));
                }
            }
        }
    }
    async notifyBorrowedDebts(rangeStart, rangeEnd, kind) {
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.income.findMany({
            where: {
                isDebt: true,
                isDeleted: false,
                debtDueDate: { gte: rangeStart, lte: rangeEnd },
            },
            select: {
                id: true,
                userId: true,
                amount: true,
                currencyCode: true,
                debtContactName: true,
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const debts of pages) {
            const debtIds = debts.map((d) => d.id);
            const repayments = await this.prisma.expense.findMany({
                where: {
                    relatedDebtIncomeId: { in: debtIds },
                    isDebtRepayment: true,
                    isDeleted: false,
                },
                select: { relatedDebtIncomeId: true, amount: true },
            });
            const repaidByDebt = new Map();
            for (const r of repayments) {
                if (!r.relatedDebtIncomeId)
                    continue;
                repaidByDebt.set(r.relatedDebtIncomeId, (repaidByDebt.get(r.relatedDebtIncomeId) ?? 0) + Number(r.amount));
            }
            for (const debt of debts) {
                const remaining = Number(debt.amount) - (repaidByDebt.get(debt.id) ?? 0);
                if (remaining <= 0)
                    continue;
                const contactName = debt.debtContactName || 'Unknown';
                const amount = remaining.toFixed(2);
                const currencyCode = debt.currencyCode;
                if (kind === 'upcoming') {
                    this.notificationsService
                        .sendToUser(debt.userId, (lang) => ni18n.debtUpcomingTitle(lang, { contactName, days: 3, amount, currencyCode, type: 'borrowed' }), (lang) => ni18n.debtUpcomingBody(lang, { contactName, days: 3, amount, currencyCode, type: 'borrowed' }), { debtId: debt.id }, 'debt_reminder')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'DebtReminderCron.sendToUser#borrowedUpcoming'));
                }
                else {
                    this.notificationsService
                        .sendToUser(debt.userId, (lang) => ni18n.debtOverdueTitle(lang, { contactName, amount, currencyCode, type: 'borrowed' }), (lang) => ni18n.debtOverdueBody(lang, { contactName, amount, currencyCode, type: 'borrowed' }), { debtId: debt.id }, 'debt_reminder')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'DebtReminderCron.sendToUser#borrowedOverdue'));
                }
            }
        }
    }
};
exports.DebtReminderCron = DebtReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DebtReminderCron.prototype, "handleDebtReminders", null);
exports.DebtReminderCron = DebtReminderCron = DebtReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], DebtReminderCron);
//# sourceMappingURL=debt-reminder.cron.js.map