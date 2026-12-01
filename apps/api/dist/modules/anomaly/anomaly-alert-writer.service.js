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
var AnomalyAlertWriterService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnomalyAlertWriterService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const anomaly_helpers_util_1 = require("./anomaly-helpers.util");
const PUSH_DAILY_CAP = 3;
let AnomalyAlertWriterService = AnomalyAlertWriterService_1 = class AnomalyAlertWriterService {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.logger = new common_1.Logger(AnomalyAlertWriterService_1.name);
    }
    async createAlert(input) {
        if (await this.isSuppressed(input))
            return;
        let alert;
        try {
            alert = await this.prisma.anomalyAlert.create({
                data: {
                    accountId: input.accountId,
                    userId: input.userId,
                    type: input.type,
                    dedupKey: input.dedupKey,
                    params: input.params,
                    expenseId: input.expenseId ?? null,
                    categoryId: input.categoryId ?? null,
                },
                select: { id: true },
            });
        }
        catch (err) {
            if (err?.code === 'P2002')
                return;
            throw err;
        }
        if (input.skipPush || !input.pushTitle || !input.pushBody)
            return;
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);
        const sentToday = await this.prisma.anomalyAlert.count({
            where: { accountId: input.accountId, pushSent: true, createdAt: { gte: todayStart } },
        });
        if (sentToday >= PUSH_DAILY_CAP)
            return;
        const sentOk = await this.notifications.sendToUser(input.userId, input.pushTitle, input.pushBody, { alertId: alert.id, anomalyType: input.type, expenseId: input.expenseId }, 'spending_anomaly');
        if (sentOk) {
            await this.prisma.anomalyAlert.update({ where: { id: alert.id }, data: { pushSent: true } });
        }
    }
    async isSuppressed(input) {
        const subjectKey = (0, anomaly_helpers_util_1.suppressionSubject)(input.type, input.params, input.categoryId);
        if (!subjectKey)
            return false;
        try {
            const hit = await this.prisma.anomalySuppression.findUnique({
                where: { accountId_type_subjectKey: { accountId: input.accountId, type: input.type, subjectKey } },
                select: { id: true },
            });
            return !!hit;
        }
        catch (err) {
            this.logger.warn(`suppression lookup failed: ${err}`);
            return false;
        }
    }
};
exports.AnomalyAlertWriterService = AnomalyAlertWriterService;
exports.AnomalyAlertWriterService = AnomalyAlertWriterService = AnomalyAlertWriterService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], AnomalyAlertWriterService);
//# sourceMappingURL=anomaly-alert-writer.service.js.map