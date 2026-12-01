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
var AdminNotificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminNotificationService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../database/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const notifications_service_1 = require("../notifications/notifications.service");
let AdminNotificationService = AdminNotificationService_1 = class AdminNotificationService {
    constructor(prisma, mailService, notificationsService) {
        this.prisma = prisma;
        this.mailService = mailService;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(AdminNotificationService_1.name);
    }
    async sendPush(adminId, userIds, title, body) {
        let successCount = 0;
        let failCount = 0;
        for (const uid of userIds) {
            const ok = await this.notificationsService.sendToUser(uid, title, body);
            if (ok)
                successCount++;
            else
                failCount++;
        }
        await this.prisma.notificationLog.create({
            data: {
                adminId,
                type: 'push',
                recipientCount: userIds.length,
                successCount,
                failCount,
                body,
                recipientIds: userIds,
            },
        });
        return { recipientCount: userIds.length, successCount, failCount };
    }
    async sendEmail(adminId, userIds, subject, html) {
        const users = await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, email: true },
        });
        let successCount = 0;
        let failCount = 0;
        for (const u of users) {
            const ok = await this.mailService.sendMail(u.email, subject, html);
            if (ok)
                successCount++;
            else
                failCount++;
        }
        await this.prisma.notificationLog.create({
            data: {
                adminId,
                type: 'email',
                recipientCount: users.length,
                successCount,
                failCount,
                subject,
                body: html,
                recipientIds: userIds,
            },
        });
        return { recipientCount: users.length, successCount, failCount };
    }
    async sendBroadcast(adminId, type, params) {
        const where = {};
        if (params.filters?.isActive !== undefined)
            where.isActive = params.filters.isActive;
        if (params.filters?.language)
            where.language = params.filters.language;
        if (params.filters?.tier)
            where.subscription = { tier: params.filters.tier };
        const days = Number(params.filters?.activeWithinDays);
        if (Number.isFinite(days) && days >= 1) {
            where.lastSyncAt = { gte: new Date(Date.now() - Math.min(365, Math.floor(days)) * 86_400_000) };
        }
        const users = await this.prisma.user.findMany({
            where,
            select: { id: true, email: true },
        });
        const userIds = users.map((u) => u.id);
        let result;
        if (type === 'push') {
            result = await this.sendPush(adminId, userIds, params.title ?? '', params.body);
        }
        else {
            result = await this.sendEmail(adminId, userIds, params.subject ?? '', params.html ?? params.body);
        }
        const latestLog = await this.prisma.notificationLog.findFirst({
            where: { adminId },
            orderBy: { createdAt: 'desc' },
        });
        if (latestLog) {
            await this.prisma.notificationLog.update({
                where: { id: latestLog.id },
                data: { type: 'broadcast', filters: (params.filters ?? client_1.Prisma.JsonNull) },
            });
        }
        return result;
    }
    async getNotificationHistory(page, limit, userId) {
        const skip = (page - 1) * limit;
        const where = userId
            ? { recipientIds: { array_contains: [userId] } }
            : {};
        const [data, total] = await Promise.all([
            this.prisma.notificationLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
                include: { admin: { select: { name: true, email: true } } },
            }),
            this.prisma.notificationLog.count({ where }),
        ]);
        const allRecipientIds = [
            ...new Set(data.flatMap((d) => d.recipientIds ?? [])),
        ];
        const recipientMap = new Map();
        if (allRecipientIds.length > 0) {
            const users = await this.prisma.user.findMany({
                where: { id: { in: allRecipientIds } },
                select: { id: true, name: true, email: true },
            });
            for (const u of users)
                recipientMap.set(u.id, { name: u.name, email: u.email });
        }
        return {
            data: data.map((d) => {
                const ids = d.recipientIds ?? [];
                return {
                    ...d,
                    adminName: d.admin?.name ?? 'Deleted admin',
                    adminEmail: d.admin?.email ?? '',
                    admin: undefined,
                    recipients: ids.map((id) => {
                        const u = recipientMap.get(id);
                        return u ? { id, name: u.name, email: u.email } : { id, name: 'Deleted user', email: '' };
                    }),
                };
            }),
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }
    async scheduleNotification(adminId, params) {
        return this.prisma.scheduledNotification.create({
            data: {
                adminId,
                type: params.type,
                title: params.title,
                subject: params.subject,
                body: params.body,
                scheduledAt: new Date(params.scheduledAt),
                userIds: params.userIds ? params.userIds : client_1.Prisma.JsonNull,
                filters: params.filters ? params.filters : client_1.Prisma.JsonNull,
            },
        });
    }
    async getScheduledNotifications() {
        return this.prisma.scheduledNotification.findMany({
            where: { status: 'pending' },
            orderBy: { scheduledAt: 'asc' },
            include: { admin: { select: { name: true } } },
        });
    }
    async cancelScheduledNotification(id) {
        return this.prisma.scheduledNotification.update({
            where: { id },
            data: { status: 'cancelled' },
        });
    }
    async executeScheduledNotifications() {
        const now = new Date();
        const pending = await this.prisma.scheduledNotification.findMany({
            where: { status: 'pending', scheduledAt: { lte: now } },
        });
        if (pending.length === 0)
            return;
        this.logger.log(`Executing ${pending.length} scheduled notification(s)`);
        for (const sn of pending) {
            try {
                await this.prisma.scheduledNotification.update({
                    where: { id: sn.id },
                    data: { status: 'sent', executedAt: now },
                });
                const userIds = Array.isArray(sn.userIds) ? sn.userIds : undefined;
                const filters = sn.filters;
                const adminId = sn.adminId ?? 'system';
                if (sn.type === 'push') {
                    if (userIds && userIds.length > 0) {
                        await this.sendPush(adminId, userIds, sn.title ?? '', sn.body);
                    }
                    else if (filters) {
                        await this.sendBroadcast(adminId, 'push', { title: sn.title ?? '', body: sn.body, filters });
                    }
                }
                else if (sn.type === 'email') {
                    if (userIds && userIds.length > 0) {
                        await this.sendEmail(adminId, userIds, sn.subject ?? '', sn.body);
                    }
                    else if (filters) {
                        await this.sendBroadcast(adminId, 'email', { subject: sn.subject ?? '', body: sn.body, filters });
                    }
                }
                this.logger.log(`Scheduled notification ${sn.id} executed successfully`);
            }
            catch (err) {
                this.logger.error(`Failed to execute scheduled notification ${sn.id}`, err);
                await this.prisma.scheduledNotification.update({
                    where: { id: sn.id },
                    data: { status: 'failed' },
                });
            }
        }
    }
};
exports.AdminNotificationService = AdminNotificationService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminNotificationService.prototype, "executeScheduledNotifications", null);
exports.AdminNotificationService = AdminNotificationService = AdminNotificationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService,
        notifications_service_1.NotificationsService])
], AdminNotificationService);
//# sourceMappingURL=admin-notification.service.js.map