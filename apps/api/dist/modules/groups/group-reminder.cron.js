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
var GroupReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const groups_service_1 = require("./groups.service");
const group_reminder_1 = require("./group-reminder");
const BATCH_SIZE = 500;
let GroupReminderCron = GroupReminderCron_1 = class GroupReminderCron {
    constructor(prisma, groups, notificationsService) {
        this.prisma = prisma;
        this.groups = groups;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(GroupReminderCron_1.name);
    }
    async handleGroupReminders() {
        return this.run(new Date());
    }
    async run(now) {
        const best = new Map();
        const remindedToday = new Set();
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.expenseGroup.findMany({
            where: {
                status: 'active',
                members: { some: { userId: { not: null }, removedAt: null } },
            },
            select: { id: true, name: true, currencyCode: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const groups of pages) {
            for (const g of groups) {
                try {
                    await this.scanGroup(g, now, best, remindedToday);
                }
                catch (e) {
                    this.logger.warn(`group reminder scan failed for group ${g.id}`, e);
                }
            }
        }
        for (const userId of remindedToday)
            best.delete(userId);
        const sent = await this.sendReminders([...best.values()], now);
        this.logger.log(`group reminders: ${sent} pushes queued`);
        return sent;
    }
    async scanGroup(g, now, best, remindedToday) {
        const { members, ledger } = await this.groups.loadState(g.id);
        const net = new Map(ledger.balances.map((b) => [b.memberId, b.netAmount]));
        for (const m of members) {
            if (!m.userId)
                continue;
            const prev = {
                balanceOpenSince: m.balanceOpenSince ?? null,
                balanceOpenSign: m.balanceOpenSign ?? null,
                lastReminderAt: m.lastReminderAt ?? null,
                reminderCount: m.reminderCount ?? 0,
            };
            if ((0, group_reminder_1.sameUtcDay)(prev.lastReminderAt, now))
                remindedToday.add(m.userId);
            const balance = net.get(m.id) ?? 0;
            const { next, due } = (0, group_reminder_1.nextReminderState)(prev, balance, now);
            if ((0, group_reminder_1.reminderStateChanged)(prev, next)) {
                await this.prisma.expenseGroupMember.updateMany({ where: { id: m.id, groupId: g.id }, data: next });
            }
            if (!due)
                continue;
            const pair = balance < 0
                ? ledger.suggestedTransfers
                    .filter((t) => t.fromMemberId === m.id)
                    .sort((a, b) => b.amount - a.amount)[0]
                : undefined;
            (0, group_reminder_1.pickPerUser)(best, {
                userId: m.userId,
                memberId: m.id,
                groupId: g.id,
                groupName: g.name,
                currencyCode: g.currencyCode,
                net: balance,
                prev: next,
                ...(pair ? { fromMemberId: pair.fromMemberId, toMemberId: pair.toMemberId } : {}),
            });
        }
    }
    async sendReminders(candidates, now) {
        let sent = 0;
        for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
            const chunk = candidates.slice(i, i + BATCH_SIZE);
            const eligible = await this.prisma.user.findMany({
                where: {
                    id: { in: chunk.map((c) => c.userId) },
                    isActive: true,
                    notifyGroupReminders: true,
                    pushToken: { not: null },
                },
                select: { id: true },
            });
            const ok = new Set(eligible.map((u) => u.id));
            for (const c of chunk) {
                if (!ok.has(c.userId))
                    continue;
                const claimed = await this.prisma.expenseGroupMember.updateMany({
                    where: {
                        id: c.memberId,
                        groupId: c.groupId,
                        removedAt: null,
                        reminderCount: c.prev.reminderCount,
                        lastReminderAt: c.prev.lastReminderAt,
                        balanceOpenSign: c.prev.balanceOpenSign,
                    },
                    data: { lastReminderAt: now, reminderCount: { increment: 1 } },
                });
                if (claimed.count !== 1)
                    continue;
                const direction = c.net < 0 ? 'owe' : 'owed';
                const params = {
                    groupName: c.groupName,
                    amount: Math.abs(c.net).toFixed(2),
                    currencyCode: c.currencyCode,
                    direction,
                };
                this.notificationsService
                    .sendToUser(c.userId, (lang) => ni18n.groupReminderTitle(lang, params), (lang) => ni18n.groupReminderBody(lang, params), {
                    groupId: c.groupId,
                    reminder: direction,
                    ...(c.fromMemberId && c.toMemberId ? { fromMemberId: c.fromMemberId, toMemberId: c.toMemberId } : {}),
                }, 'group_reminder')
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupReminderCron.sendToUser'));
                sent++;
            }
        }
        return sent;
    }
};
exports.GroupReminderCron = GroupReminderCron;
__decorate([
    (0, schedule_1.Cron)('0 17 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GroupReminderCron.prototype, "handleGroupReminders", null);
exports.GroupReminderCron = GroupReminderCron = GroupReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        groups_service_1.GroupsService,
        notifications_service_1.NotificationsService])
], GroupReminderCron);
//# sourceMappingURL=group-reminder.cron.js.map