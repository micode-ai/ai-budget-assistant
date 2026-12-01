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
var SharedActivityService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SharedActivityService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("./notifications.service");
const cache_service_1 = require("../../common/cache/cache.service");
const ni18n = require("./notification-i18n");
let SharedActivityService = SharedActivityService_1 = class SharedActivityService {
    constructor(prisma, notifications, cache) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.cache = cache;
        this.logger = new common_1.Logger(SharedActivityService_1.name);
        this.DEDUP_TTL_SEC = 10 * 60;
    }
    async notifyExpenseCreated(accountId, creatorUserId, expenseId, amount, currencyCode, description) {
        let stamped = false;
        try {
            const dedupKey = `shared-expense-push:${expenseId}`;
            try {
                const first = await this.cache.setIfAbsentStrict(dedupKey, this.DEDUP_TTL_SEC);
                if (!first) {
                    this.logger.debug(`Skipping duplicate shared notification for expense ${expenseId}`);
                    return;
                }
                stamped = true;
            }
            catch (err) {
                this.logger.warn(`shared push dedup unavailable: ${err.message}`);
            }
            const account = await this.prisma.account.findUnique({
                where: { id: accountId },
                select: { name: true, type: true },
            });
            if (!account || account.type === 'personal')
                return;
            const members = await this.prisma.accountMember.findMany({
                where: {
                    accountId,
                    userId: { not: creatorUserId },
                },
                select: { userId: true },
            });
            if (members.length === 0)
                return;
            const creator = await this.prisma.user.findUnique({
                where: { id: creatorUserId },
                select: { name: true },
            });
            const expenseDesc = description || 'an expense';
            const creatorName = creator?.name || 'Someone';
            const amountStr = amount.toFixed(2);
            const params = { accountName: account.name, creatorName, currencyCode, amount: amountStr, description: expenseDesc };
            await this.notifications.sendToUsers(members.map((m) => m.userId), (lang) => ni18n.sharedExpenseTitle(lang, params), (lang) => ni18n.sharedExpenseBody(lang, params), { type: 'shared_expense', accountId, creatorUserId }, 'shared_expense');
        }
        catch (error) {
            if (stamped)
                await this.cache.del(`shared-expense-push:${expenseId}`);
            this.logger.error(`Shared activity notification failed: ${error}`);
        }
    }
};
exports.SharedActivityService = SharedActivityService;
exports.SharedActivityService = SharedActivityService = SharedActivityService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        cache_service_1.CacheService])
], SharedActivityService);
//# sourceMappingURL=shared-activity.service.js.map