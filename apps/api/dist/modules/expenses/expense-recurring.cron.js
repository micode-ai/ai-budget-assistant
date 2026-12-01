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
var ExpenseRecurringCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseRecurringCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const BATCH_SIZE = 500;
function addPeriod(date, period) {
    const next = new Date(date);
    if (period === 'weekly')
        next.setDate(next.getDate() + 7);
    else if (period === 'monthly')
        next.setMonth(next.getMonth() + 1);
    else
        next.setFullYear(next.getFullYear() + 1);
    return next;
}
function fetchRecurringPage(prisma, cursor) {
    return prisma.expense.findMany({
        where: {
            isRecurring: true,
            isDeleted: false,
            recurringId: { not: null },
            recurringPeriod: { not: null },
        },
        select: {
            id: true,
            recurringId: true,
            recurringPeriod: true,
            date: true,
            userId: true,
            accountId: true,
            clientId: true,
            amount: true,
            currencyCode: true,
            description: true,
            notes: true,
            categoryId: true,
            source: true,
        },
        take: BATCH_SIZE,
        orderBy: { id: 'asc' },
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
}
let ExpenseRecurringCron = ExpenseRecurringCron_1 = class ExpenseRecurringCron {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(ExpenseRecurringCron_1.name);
    }
    async handleRecurringExpenses() {
        this.logger.log('Running recurring expense cron...');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const pages = (0, paginate_1.paginateById)((cursor) => fetchRecurringPage(this.prisma, cursor), BATCH_SIZE);
        const latestByRecurringId = new Map();
        for await (const batch of pages) {
            for (const exp of batch) {
                if (!exp.recurringId)
                    continue;
                const existing = latestByRecurringId.get(exp.recurringId);
                if (!existing || exp.date > existing.date) {
                    latestByRecurringId.set(exp.recurringId, exp);
                }
            }
        }
        let cloned = 0;
        for (const [, template] of latestByRecurringId) {
            const period = template.recurringPeriod;
            const lastDate = new Date(template.date);
            lastDate.setHours(0, 0, 0, 0);
            const nextDue = addPeriod(lastDate, period);
            if (nextDue > today)
                continue;
            const newClientId = (0, crypto_1.randomUUID)();
            try {
                await this.prisma.expense.create({
                    data: {
                        clientId: newClientId,
                        accountId: template.accountId,
                        userId: template.userId,
                        amount: template.amount,
                        currencyCode: template.currencyCode,
                        description: template.description,
                        notes: template.notes,
                        categoryId: template.categoryId,
                        date: today,
                        source: 'manual',
                        isRecurring: true,
                        recurringId: template.recurringId,
                        recurringPeriod: template.recurringPeriod,
                    },
                });
                cloned++;
                const amountStr = Number(template.amount).toFixed(2);
                await this.notificationsService.sendToUser(template.userId, (lang) => ni18n.recurringExpenseTitle(lang, {
                    description: template.description || '',
                    amount: amountStr,
                    currencyCode: template.currencyCode,
                    period,
                }), (lang) => ni18n.recurringExpenseBody(lang, {
                    description: template.description || '',
                    amount: amountStr,
                    currencyCode: template.currencyCode,
                    period,
                }), { expenseRecurringId: template.recurringId }, 'recurring_expense');
            }
            catch (err) {
                this.logger.error(`Failed to clone recurring expense ${template.id}: ${err}`);
            }
        }
        this.logger.log(`Recurring expense cron complete — cloned ${cloned} expense(s)`);
    }
};
exports.ExpenseRecurringCron = ExpenseRecurringCron;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ExpenseRecurringCron.prototype, "handleRecurringExpenses", null);
exports.ExpenseRecurringCron = ExpenseRecurringCron = ExpenseRecurringCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], ExpenseRecurringCron);
//# sourceMappingURL=expense-recurring.cron.js.map