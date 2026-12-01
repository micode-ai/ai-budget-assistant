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
var NotificationsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const quiet_hours_util_1 = require("./quiet-hours.util");
const QUIET_HOURS_EXEMPT = new Set(['voice_digest_disabled']);
const NOTIFY_FLAGS = {
    budget_alert: 'notifyBudgetAlerts',
    spending_anomaly: 'notifyAnomalyAlerts',
    shared_expense: 'notifySharedActivity',
    chat_mention: 'notifySharedActivity',
    debt_reminder: 'notifyDebtReminders',
    recurring_expense: 'notifyRecurringExpenses',
    subscription_renewal: 'notifySubscriptionRenewals',
    tracking_gap_reminder: 'notifyTrackingGap',
    activation_nudge: 'notifyTrackingGap',
    purchase_request_created: 'notifyPurchaseRequests',
    purchase_request_voted: 'notifyPurchaseRequests',
    purchase_request_approved: 'notifyPurchaseRequests',
    purchase_request_rejected: 'notifyPurchaseRequests',
    trip_settle_up: 'notifyTripSettleUp',
    shopping_reminder: 'notifyShoppingReminders',
    shopping_deal: 'notifyShoppingDeals',
    inflation_shield: 'notifyInflationShield',
    monthly_wrapped: 'notifyMonthlyWrapped',
    group_activity: 'notifyGroupActivity',
    group_reminder: 'notifyGroupReminders',
    leaflet_promo: 'notifyLeafletPromos',
};
let NotificationsService = NotificationsService_1 = class NotificationsService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(NotificationsService_1.name);
        this.EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
        this.BATCH_SIZE = 100;
    }
    async sendToUser(userId, title, body, data, notificationType) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                pushToken: true,
                language: true,
                notifyBudgetAlerts: true,
                notifySharedActivity: true,
                notifyDebtReminders: true,
                notifyRecurringExpenses: true,
                notifySubscriptionRenewals: true,
                notifyAnomalyAlerts: true,
                notifyTrackingGap: true,
                notifyPurchaseRequests: true,
                notifyTripSettleUp: true,
                notifyShoppingReminders: true,
                notifyShoppingDeals: true,
                notifyInflationShield: true,
                notifyMonthlyWrapped: true,
                notifyGroupActivity: true,
                notifyGroupReminders: true,
                notifyLeafletPromos: true,
                timezone: true,
                quietHoursEnabled: true,
                quietHoursStart: true,
                quietHoursEnd: true,
            },
        });
        if (!user?.pushToken)
            return false;
        if (notificationType === 'budget_alert' && !user.notifyBudgetAlerts)
            return false;
        if (notificationType === 'spending_anomaly' && !user.notifyAnomalyAlerts)
            return false;
        if (notificationType === 'shared_expense' && !user.notifySharedActivity)
            return false;
        if (notificationType === 'debt_reminder' && !user.notifyDebtReminders)
            return false;
        if (notificationType === 'recurring_expense' && !user.notifyRecurringExpenses)
            return false;
        if (notificationType === 'chat_mention' && !user.notifySharedActivity)
            return false;
        if (notificationType === 'subscription_renewal' && !user.notifySubscriptionRenewals)
            return false;
        if (notificationType === 'tracking_gap_reminder' && !user.notifyTrackingGap)
            return false;
        if (notificationType === 'activation_nudge' && !user.notifyTrackingGap)
            return false;
        if (notificationType === 'purchase_request_created' && !user.notifyPurchaseRequests)
            return false;
        if (notificationType === 'purchase_request_voted' && !user.notifyPurchaseRequests)
            return false;
        if (notificationType === 'purchase_request_approved' && !user.notifyPurchaseRequests)
            return false;
        if (notificationType === 'purchase_request_rejected' && !user.notifyPurchaseRequests)
            return false;
        if (notificationType === 'trip_settle_up' && !user.notifyTripSettleUp)
            return false;
        if (notificationType === 'shopping_reminder' && !user.notifyShoppingReminders)
            return false;
        if (notificationType === 'shopping_deal' && !user.notifyShoppingDeals)
            return false;
        if (notificationType === 'inflation_shield' && !user.notifyInflationShield)
            return false;
        if (notificationType === 'monthly_wrapped' && !user.notifyMonthlyWrapped)
            return false;
        if (notificationType === 'group_activity' && !user.notifyGroupActivity)
            return false;
        if (notificationType === 'group_reminder' && !user.notifyGroupReminders)
            return false;
        if (notificationType === 'leaflet_promo' && !user.notifyLeafletPromos)
            return false;
        if (!this.isValidExpoPushToken(user.pushToken)) {
            this.logger.warn(`Invalid push token for user ${userId}, clearing`);
            await this.clearPushToken(userId);
            return false;
        }
        const lang = user.language || 'en';
        const resolvedTitle = typeof title === 'function' ? title(lang) : title;
        const resolvedBody = typeof body === 'function' ? body(lang) : body;
        if (await this.holdIfQuiet(user, userId, resolvedTitle, resolvedBody, data, notificationType))
            return true;
        const tickets = await this.sendPushNotifications([{
                to: user.pushToken,
                title: resolvedTitle,
                body: resolvedBody,
                data: { ...data, type: notificationType },
                sound: 'default',
            }]);
        await this.handleTicketErrors(tickets, [{ userId, token: user.pushToken }]);
        return tickets.length > 0 && tickets[0].status === 'ok';
    }
    async sendToUsers(userIds, title, body, data, notificationType) {
        if (userIds.length === 0)
            return;
        const users = await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: {
                id: true,
                pushToken: true,
                language: true,
                notifyBudgetAlerts: true,
                notifySharedActivity: true,
                notifyDebtReminders: true,
                notifyRecurringExpenses: true,
                notifyAnomalyAlerts: true,
                notifyPurchaseRequests: true,
                notifyInflationShield: true,
                notifyMonthlyWrapped: true,
                notifyGroupActivity: true,
                notifyGroupReminders: true,
                notifyLeafletPromos: true,
                timezone: true,
                quietHoursEnabled: true,
                quietHoursStart: true,
                quietHoursEnd: true,
            },
        });
        let eligible = users.filter((u) => {
            if (!u.pushToken || !this.isValidExpoPushToken(u.pushToken))
                return false;
            if (notificationType === 'budget_alert' && !u.notifyBudgetAlerts)
                return false;
            if (notificationType === 'spending_anomaly' && !u.notifyAnomalyAlerts)
                return false;
            if (notificationType === 'shared_expense' && !u.notifySharedActivity)
                return false;
            if (notificationType === 'debt_reminder' && !u.notifyDebtReminders)
                return false;
            if (notificationType === 'recurring_expense' && !u.notifyRecurringExpenses)
                return false;
            if (notificationType === 'chat_mention' && !u.notifySharedActivity)
                return false;
            if (notificationType === 'purchase_request_created' && !u.notifyPurchaseRequests)
                return false;
            if (notificationType === 'purchase_request_voted' && !u.notifyPurchaseRequests)
                return false;
            if (notificationType === 'purchase_request_approved' && !u.notifyPurchaseRequests)
                return false;
            if (notificationType === 'purchase_request_rejected' && !u.notifyPurchaseRequests)
                return false;
            if (notificationType === 'inflation_shield' && !u.notifyInflationShield)
                return false;
            if (notificationType === 'monthly_wrapped' && !u.notifyMonthlyWrapped)
                return false;
            if (notificationType === 'group_activity' && !u.notifyGroupActivity)
                return false;
            if (notificationType === 'group_reminder' && !u.notifyGroupReminders)
                return false;
            if (notificationType === 'leaflet_promo' && !u.notifyLeafletPromos)
                return false;
            return true;
        });
        if (eligible.length === 0)
            return;
        const now = new Date();
        const toSend = [];
        for (const u of eligible) {
            const lang = u.language || 'en';
            const held = await this.holdIfQuiet(u, u.id, typeof title === 'function' ? title(lang) : title, typeof body === 'function' ? body(lang) : body, data, notificationType, now);
            if (!held)
                toSend.push(u);
        }
        eligible = toSend;
        if (eligible.length === 0)
            return;
        const messages = eligible.map((u) => {
            const lang = u.language || 'en';
            return {
                to: u.pushToken,
                title: typeof title === 'function' ? title(lang) : title,
                body: typeof body === 'function' ? body(lang) : body,
                data: { ...data, type: notificationType },
                sound: 'default',
            };
        });
        for (let i = 0; i < messages.length; i += this.BATCH_SIZE) {
            const batch = messages.slice(i, i + this.BATCH_SIZE);
            const tokenMap = eligible.slice(i, i + this.BATCH_SIZE)
                .map((u) => ({ userId: u.id, token: u.pushToken }));
            const tickets = await this.sendPushNotifications(batch);
            await this.handleTicketErrors(tickets, tokenMap);
        }
    }
    async holdIfQuiet(user, userId, title, body, data, notificationType, now = new Date()) {
        if (!user.quietHoursEnabled || !notificationType || QUIET_HOURS_EXEMPT.has(notificationType))
            return false;
        const start = user.quietHoursStart ?? 1320;
        const end = user.quietHoursEnd ?? 480;
        if (!(0, quiet_hours_util_1.isInQuietHours)(now, user.timezone, start, end))
            return false;
        try {
            await this.prisma.heldPush.create({
                data: {
                    userId,
                    title,
                    body,
                    data: { ...(data ?? {}), type: notificationType },
                    type: notificationType,
                    releaseAt: (0, quiet_hours_util_1.quietHoursReleaseAt)(now, user.timezone, end),
                },
            });
            return true;
        }
        catch (err) {
            this.logger.warn(`Could not hold push for user ${userId}: ${err.message}`);
            return false;
        }
    }
    isTypeDisabled(u, type) {
        const flag = type ? NOTIFY_FLAGS[type] : undefined;
        return !!flag && !!u && !u[flag];
    }
    async releaseHeldPushes(now = new Date()) {
        const due = await this.prisma.heldPush.findMany({
            where: { releaseAt: { lte: now } },
            orderBy: { releaseAt: 'asc' },
            take: 500,
            include: {
                user: {
                    select: {
                        pushToken: true,
                        notifyBudgetAlerts: true,
                        notifySharedActivity: true,
                        notifyDebtReminders: true,
                        notifyRecurringExpenses: true,
                        notifyAnomalyAlerts: true,
                        notifyPurchaseRequests: true,
                        notifyInflationShield: true,
                        notifyMonthlyWrapped: true,
                        notifyGroupActivity: true,
                        notifyGroupReminders: true,
                        notifyLeafletPromos: true,
                        notifySubscriptionRenewals: true,
                        notifyTrackingGap: true,
                        notifyTripSettleUp: true,
                        notifyShoppingReminders: true,
                        notifyShoppingDeals: true,
                    },
                },
            },
        });
        let sent = 0;
        for (const row of due) {
            try {
                const claimed = await this.prisma.heldPush.deleteMany({ where: { id: row.id } });
                if (claimed.count === 0)
                    continue;
                const token = row.user?.pushToken;
                if (!token || !this.isValidExpoPushToken(token) || this.isTypeDisabled(row.user, row.type))
                    continue;
                const tickets = await this.sendPushNotifications([
                    { to: token, title: row.title, body: row.body, data: row.data ?? undefined, sound: 'default' },
                ]);
                if (tickets.length === 0) {
                    await this.prisma.heldPush.create({
                        data: {
                            userId: row.userId,
                            title: row.title,
                            body: row.body,
                            data: (row.data ?? {}),
                            type: row.type,
                            releaseAt: row.releaseAt,
                        },
                    });
                    continue;
                }
                if (tickets[0].status === 'ok')
                    sent++;
                try {
                    await this.handleTicketErrors(tickets, [{ userId: row.userId, token }]);
                }
                catch (err) {
                    this.logger.warn(`handleTicketErrors failed for held push ${row.id}: ${err.message}`);
                }
            }
            catch (err) {
                this.logger.warn(`Could not release held push ${row.id}: ${err.message}`);
            }
        }
        return sent;
    }
    async sendPushNotifications(messages) {
        try {
            const response = await fetch(this.EXPO_PUSH_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Accept-Encoding': 'gzip, deflate',
                },
                body: JSON.stringify(messages),
            });
            if (!response.ok) {
                const text = await response.text();
                this.logger.error(`Expo Push API error (${response.status}): ${text}`);
                return [];
            }
            const result = await response.json();
            return result.data || [];
        }
        catch (error) {
            this.logger.error(`Failed to send push notifications: ${error}`);
            return [];
        }
    }
    async handleTicketErrors(tickets, tokenMap) {
        for (let i = 0; i < tickets.length; i++) {
            const ticket = tickets[i];
            if (ticket.status === 'error') {
                const errorType = ticket.details?.error;
                this.logger.warn(`Push ticket error: ${errorType} - ${ticket.message}`);
                if (errorType === 'DeviceNotRegistered' || errorType === 'InvalidCredentials') {
                    await this.clearPushToken(tokenMap[i].userId);
                }
            }
        }
    }
    isValidExpoPushToken(token) {
        return token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[');
    }
    async clearPushToken(userId) {
        await this.prisma.user.update({
            where: { id: userId },
            data: { pushToken: null },
        });
        this.logger.log(`Cleared push token for user ${userId}`);
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = NotificationsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map