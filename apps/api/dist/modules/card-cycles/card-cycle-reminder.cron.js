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
var CardCycleReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CardCycleReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const card_cycle_1 = require("../../common/utils/card-cycle");
const card_cycles_service_1 = require("./card-cycles.service");
const BATCH_SIZE = 500;
let CardCycleReminderCron = CardCycleReminderCron_1 = class CardCycleReminderCron {
    constructor(prisma, notifications, cycles) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.cycles = cycles;
        this.logger = new common_1.Logger(CardCycleReminderCron_1.name);
    }
    async handleReminders() {
        const today = new Date();
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.cardCycleSetting.findMany({
            include: { account: { select: { name: true, ownerId: true, isActive: true } } },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const settings of pages) {
            for (const s of settings) {
                try {
                    await this.remindOne(s, today);
                }
                catch (err) {
                    this.logger.warn(`card reminder failed for ${s.id}: ${err.message}`);
                }
            }
        }
    }
    async remindOne(s, today) {
        if (!s.account.isActive)
            return false;
        const { due, closed, closedIsPayable } = (0, card_cycles_service_1.resolveDue)(today, s.statementDay, s.dueDay);
        if (!closedIsPayable || (0, card_cycle_1.daysUntil)(today, due) !== 3)
            return false;
        if (s.lastRemindedDueDate && (0, card_cycles_service_1.ymd)(s.lastRemindedDueDate) === (0, card_cycles_service_1.ymd)(due))
            return false;
        const amount = await this.cycles.spentBetween(s.accountId, s.currencyCode, closed.start, closed.end);
        await this.prisma.cardCycleSetting.update({ where: { id: s.id }, data: { lastRemindedDueDate: due } });
        if (amount <= 0)
            return false;
        const params = {
            accountName: s.account.name,
            amount: amount.toFixed(2),
            currencyCode: s.currencyCode,
            dueDate: `${String(due.getDate()).padStart(2, '0')}.${String(due.getMonth() + 1).padStart(2, '0')}`,
        };
        this.notifications
            .sendToUser(s.account.ownerId, (lang) => ni18n.cardPaymentDueTitle(lang), (lang) => ni18n.cardPaymentDueBody(lang, params), { accountId: s.accountId }, 'debt_reminder')
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'CardCycleReminderCron.sendToUser'));
        return true;
    }
};
exports.CardCycleReminderCron = CardCycleReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CardCycleReminderCron.prototype, "handleReminders", null);
exports.CardCycleReminderCron = CardCycleReminderCron = CardCycleReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        card_cycles_service_1.CardCyclesService])
], CardCycleReminderCron);
//# sourceMappingURL=card-cycle-reminder.cron.js.map