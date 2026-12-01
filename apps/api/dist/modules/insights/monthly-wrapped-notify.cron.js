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
var MonthlyWrappedNotifyCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonthlyWrappedNotifyCron = void 0;
exports.previousMonth = previousMonth;
exports.periodEndedYesterday = periodEndedYesterday;
exports.monthlyWrappedDedupKey = monthlyWrappedDedupKey;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const wrapped_service_1 = require("./wrapped.service");
const insight_notification_ledger_service_1 = require("./insight-notification-ledger.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const financial_month_1 = require("../../common/utils/financial-month");
const BATCH_SIZE = 500;
function previousMonth(now) {
    const m = now.getMonth();
    return m === 0 ? { year: now.getFullYear() - 1, month: 12 } : { year: now.getFullYear(), month: m };
}
function periodEndedYesterday(now, anchorDay) {
    const { start } = (0, financial_month_1.financialMonth)(now, anchorDay);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (start.getTime() !== today.getTime())
        return null;
    const prevStart = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(start, -1, anchorDay), anchorDay).start;
    return { year: prevStart.getFullYear(), month: prevStart.getMonth() + 1 };
}
function monthlyWrappedDedupKey(userId, year, month) {
    return `wrapped:${userId}:${year}-${String(month).padStart(2, '0')}`;
}
let MonthlyWrappedNotifyCron = MonthlyWrappedNotifyCron_1 = class MonthlyWrappedNotifyCron {
    constructor(prisma, notificationsService, wrappedService, ledger) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.wrappedService = wrappedService;
        this.ledger = ledger;
        this.logger = new common_1.Logger(MonthlyWrappedNotifyCron_1.name);
    }
    async handleMonthlyWrapped(now = new Date()) {
        let sent = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.user.findMany({
            where: {
                notifyMonthlyWrapped: true,
                pushToken: { not: null },
                isActive: true,
                defaultAccountId: { not: null },
            },
            select: { id: true, defaultAccountId: true, currencyCode: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const users of pages) {
            const accountIds = [...new Set(users.map((u) => u.defaultAccountId).filter((id) => !!id))];
            const anchors = new Map((await this.prisma.account.findMany({
                where: { id: { in: accountIds } },
                select: { id: true, monthAnchorDay: true },
            })).map((a) => [a.id, a.monthAnchorDay ?? null]));
            for (const u of users) {
                const accountId = u.defaultAccountId;
                if (!accountId)
                    continue;
                const anchorDay = anchors.get(accountId) ?? null;
                const ended = periodEndedYesterday(now, anchorDay);
                if (!ended)
                    continue;
                const { year, month } = ended;
                try {
                    const deck = await this.wrappedService.getMonthlyWrapped(accountId, u.id, u.currencyCode || 'USD', year, month, anchorDay);
                    if (!deck.hasEnoughData)
                        continue;
                    if (!(await this.ledger.tryRecord(accountId, 'monthly_wrapped', monthlyWrappedDedupKey(u.id, year, month))))
                        continue;
                    this.notificationsService
                        .sendToUser(u.id, (lang) => ni18n.monthlyWrappedTitle(lang), (lang) => ni18n.monthlyWrappedBody(lang), { type: 'monthly_wrapped', year, month }, 'monthly_wrapped')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'MonthlyWrappedNotifyCron.sendToUser'));
                    sent++;
                }
                catch (e) {
                    this.logger.warn(`monthly wrapped notify failed for user ${u.id}`, e);
                }
            }
        }
        this.logger.log(`monthly wrapped: ${sent} pushes queued`);
    }
};
exports.MonthlyWrappedNotifyCron = MonthlyWrappedNotifyCron;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], MonthlyWrappedNotifyCron.prototype, "handleMonthlyWrapped", null);
exports.MonthlyWrappedNotifyCron = MonthlyWrappedNotifyCron = MonthlyWrappedNotifyCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        wrapped_service_1.WrappedService,
        insight_notification_ledger_service_1.InsightNotificationLedger])
], MonthlyWrappedNotifyCron);
//# sourceMappingURL=monthly-wrapped-notify.cron.js.map