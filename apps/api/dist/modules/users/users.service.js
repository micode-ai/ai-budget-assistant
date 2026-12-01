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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const group_ownership_service_1 = require("../groups/group-ownership.service");
const quiet_hours_util_1 = require("../notifications/quiet-hours.util");
let UsersService = class UsersService {
    constructor(prisma, groupOwnership) {
        this.prisma = prisma;
        this.groupOwnership = groupOwnership;
    }
    async create(data) {
        return this.prisma.user.create({
            data: {
                email: data.email,
                passwordHash: data.passwordHash ?? null,
                name: data.name,
                currencyCode: data.currencyCode || 'USD',
                timezone: data.timezone || 'UTC',
                language: data.language || 'en',
                googleId: data.googleId,
                isVerified: data.isVerified ?? false,
                emailVerificationCode: data.emailVerificationCode,
                emailVerificationExpiresAt: data.emailVerificationExpiresAt,
                acquisitionSource: data.acquisitionSource,
                acquisitionLocation: data.acquisitionLocation,
                acquisitionLanguage: data.acquisitionLanguage,
                acquisitionPlan: data.acquisitionPlan,
                acquisitionReferrerRaw: data.acquisitionReferrerRaw,
            },
        });
    }
    async search(callerId, query) {
        const q = query?.trim() ?? '';
        if (q.length < 2)
            return [];
        const users = await this.prisma.user.findMany({
            where: {
                id: { not: callerId },
                isActive: true,
                OR: [
                    { name: { contains: q, mode: 'insensitive' } },
                    { email: { contains: q, mode: 'insensitive' } },
                ],
            },
            select: { id: true, name: true, email: true },
            take: 20,
        });
        return users;
    }
    async findById(id) {
        return this.prisma.user.findUnique({
            where: { id },
        });
    }
    async findByEmail(email) {
        return this.prisma.user.findUnique({
            where: { email },
        });
    }
    async findByGoogleId(googleId) {
        return this.prisma.user.findUnique({
            where: { googleId },
        });
    }
    async update(id, data) {
        return this.prisma.user.update({
            where: { id },
            data,
        });
    }
    async updatePasswordReset(id, data) {
        return this.prisma.user.update({
            where: { id },
            data: data.passwordHash ? { ...data, tokenVersion: { increment: 1 } } : data,
        });
    }
    async claimUnverifiedForGoogle(id, googleId) {
        return this.prisma.user.update({
            where: { id },
            data: {
                googleId,
                isVerified: true,
                passwordHash: null,
                emailVerificationCode: null,
                emailVerificationExpiresAt: null,
                passwordResetCode: null,
                passwordResetExpiresAt: null,
                emailChangePending: null,
                emailChangeCode: null,
                emailChangeExpiresAt: null,
            },
        });
    }
    async updateEmailVerification(id, data) {
        return this.prisma.user.update({
            where: { id },
            data,
        });
    }
    async updateLastSync(id) {
        return this.prisma.user.update({
            where: { id },
            data: { lastSyncAt: new Date() },
        });
    }
    async updatePushToken(id, pushToken) {
        return this.prisma.user.update({
            where: { id },
            data: { pushToken },
        });
    }
    async updateAcquisition(userId, dto) {
        await this.prisma.user.updateMany({
            where: { id: userId, acquisitionSource: null },
            data: {
                acquisitionSource: dto.src,
                acquisitionLocation: dto.loc,
                acquisitionLanguage: dto.lang,
                acquisitionPlan: dto.plan,
                acquisitionReferrerRaw: dto.referrerRaw,
            },
        });
    }
    async getNotificationPreferences(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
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
                quietHoursEnabled: true,
                quietHoursStart: true,
                quietHoursEnd: true,
            },
        });
        return {
            budgetAlerts: user?.notifyBudgetAlerts ?? true,
            sharedAccountActivity: user?.notifySharedActivity ?? true,
            debtReminders: user?.notifyDebtReminders ?? true,
            recurringExpenses: user?.notifyRecurringExpenses ?? true,
            subscriptionRenewals: user?.notifySubscriptionRenewals ?? true,
            anomalyAlerts: user?.notifyAnomalyAlerts ?? true,
            trackingGap: user?.notifyTrackingGap ?? true,
            purchaseRequests: user?.notifyPurchaseRequests ?? true,
            tripSettleUp: user?.notifyTripSettleUp ?? true,
            shoppingReminders: user?.notifyShoppingReminders ?? true,
            shoppingDeals: user?.notifyShoppingDeals ?? true,
            inflationShield: user?.notifyInflationShield ?? true,
            monthlyWrapped: user?.notifyMonthlyWrapped ?? true,
            groupActivity: user?.notifyGroupActivity ?? true,
            groupReminders: user?.notifyGroupReminders ?? true,
            leafletPromos: user?.notifyLeafletPromos ?? true,
            quietHoursEnabled: user?.quietHoursEnabled ?? false,
            quietHoursStart: user?.quietHoursStart ?? 1320,
            quietHoursEnd: user?.quietHoursEnd ?? 480,
        };
    }
    async updateNotificationPreferences(userId, prefs) {
        const data = {};
        for (const k of ['quietHoursStart', 'quietHoursEnd']) {
            if (prefs[k] !== undefined && !(0, quiet_hours_util_1.isValidMinuteOfDay)(prefs[k])) {
                throw new common_1.BadRequestException(`${k} must be an integer between 0 and 1439`);
            }
        }
        if (prefs.quietHoursEnabled !== undefined)
            data.quietHoursEnabled = !!prefs.quietHoursEnabled;
        if (prefs.quietHoursStart !== undefined)
            data.quietHoursStart = prefs.quietHoursStart;
        if (prefs.quietHoursEnd !== undefined)
            data.quietHoursEnd = prefs.quietHoursEnd;
        if (prefs.budgetAlerts !== undefined)
            data.notifyBudgetAlerts = prefs.budgetAlerts;
        if (prefs.sharedAccountActivity !== undefined)
            data.notifySharedActivity = prefs.sharedAccountActivity;
        if (prefs.debtReminders !== undefined)
            data.notifyDebtReminders = prefs.debtReminders;
        if (prefs.recurringExpenses !== undefined)
            data.notifyRecurringExpenses = prefs.recurringExpenses;
        if (prefs.subscriptionRenewals !== undefined)
            data.notifySubscriptionRenewals = prefs.subscriptionRenewals;
        if (prefs.anomalyAlerts !== undefined)
            data.notifyAnomalyAlerts = prefs.anomalyAlerts;
        if (prefs.trackingGap !== undefined)
            data.notifyTrackingGap = prefs.trackingGap;
        if (prefs.purchaseRequests !== undefined)
            data.notifyPurchaseRequests = prefs.purchaseRequests;
        if (prefs.tripSettleUp !== undefined)
            data.notifyTripSettleUp = prefs.tripSettleUp;
        if (prefs.shoppingReminders !== undefined)
            data.notifyShoppingReminders = prefs.shoppingReminders;
        if (prefs.shoppingDeals !== undefined)
            data.notifyShoppingDeals = prefs.shoppingDeals;
        if (prefs.inflationShield !== undefined)
            data.notifyInflationShield = prefs.inflationShield;
        if (prefs.monthlyWrapped !== undefined)
            data.notifyMonthlyWrapped = prefs.monthlyWrapped;
        if (prefs.groupActivity !== undefined)
            data.notifyGroupActivity = prefs.groupActivity;
        if (prefs.groupReminders !== undefined)
            data.notifyGroupReminders = prefs.groupReminders;
        if (prefs.leafletPromos !== undefined)
            data.notifyLeafletPromos = prefs.leafletPromos;
        await this.prisma.user.update({ where: { id: userId }, data });
        return this.getNotificationPreferences(userId);
    }
    async updateAiResponseMode(userId, mode) {
        return this.prisma.user.update({
            where: { id: userId },
            data: { aiResponseMode: mode },
        });
    }
    async updateAiModel(userId, model) {
        const validModels = ['fast', 'balanced', 'quality'];
        if (!validModels.includes(model)) {
            throw new common_1.BadRequestException(`Invalid AI model: ${model}. Must be one of: ${validModels.join(', ')}`);
        }
        return this.prisma.user.update({
            where: { id: userId },
            data: { aiModel: model },
        });
    }
    async updateEmailChange(id, data) {
        return this.prisma.user.update({
            where: { id },
            data: data.email ? { ...data, tokenVersion: { increment: 1 } } : data,
        });
    }
    async deactivate(id) {
        return this.groupOwnership.leavePlatform(id, { anonymize: true }, async (tx) => {
            await tx.supportThread.deleteMany({ where: { userId: id } });
            return tx.user.update({ where: { id }, data: { isActive: false } });
        });
    }
    async listAccountIds(userId) {
        const rows = await this.prisma.accountMember.findMany({ where: { userId }, select: { accountId: true } });
        return rows.map((r) => r.accountId);
    }
    async getPaymentMethods(userId) {
        return this.prisma.userPaymentMethod.findMany({
            where: { userId },
            orderBy: { sortOrder: 'asc' },
            select: { method: true, handle: true },
        });
    }
    async replacePaymentMethods(userId, methods) {
        await this.prisma.$transaction([
            this.prisma.userPaymentMethod.deleteMany({ where: { userId } }),
            this.prisma.userPaymentMethod.createMany({
                data: methods.map((m, index) => ({
                    userId,
                    method: m.method,
                    handle: m.handle,
                    sortOrder: index,
                })),
            }),
            this.prisma.user.update({
                where: { id: userId },
                data: { paymentMethod: null, paymentHandle: null },
            }),
        ]);
        return this.getPaymentMethods(userId);
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        group_ownership_service_1.GroupOwnershipService])
], UsersService);
//# sourceMappingURL=users.service.js.map