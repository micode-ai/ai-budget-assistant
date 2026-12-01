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
exports.AccountLimitGuard = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const subscriptions_service_1 = require("../subscriptions.service");
const ACCOUNT_LIMITS = {
    free: 3,
    pro: 5,
    business: Infinity,
};
let AccountLimitGuard = class AccountLimitGuard {
    constructor(prisma, subscriptionsService) {
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.id;
        if (!userId)
            throw new common_1.UnauthorizedException();
        const subscription = await this.subscriptionsService.getOrCreateSubscription(userId);
        const accountCount = await this.prisma.account.count({
            where: { ownerId: userId, isActive: true },
        });
        const limit = ACCOUNT_LIMITS[subscription.tier] ?? 1;
        if (accountCount >= limit) {
            throw new common_1.ForbiddenException(`Account limit reached (${limit}). Upgrade your subscription to create more accounts.`);
        }
        return true;
    }
};
exports.AccountLimitGuard = AccountLimitGuard;
exports.AccountLimitGuard = AccountLimitGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        subscriptions_service_1.SubscriptionsService])
], AccountLimitGuard);
//# sourceMappingURL=account-limit.guard.js.map