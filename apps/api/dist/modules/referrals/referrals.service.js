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
var ReferralsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReferralsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const mail_service_1 = require("../mail/mail.service");
const telegram_service_1 = require("../telegram/telegram.service");
const stripe_1 = require("stripe");
const crypto = require("crypto");
const ni18n = require("../notifications/notification-i18n");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const BONUS_AI_REQUESTS = 30;
let ReferralsService = ReferralsService_1 = class ReferralsService {
    constructor(prisma, configService, notificationsService, mailService, telegramService) {
        this.prisma = prisma;
        this.configService = configService;
        this.notificationsService = notificationsService;
        this.mailService = mailService;
        this.telegramService = telegramService;
        this.logger = new common_1.Logger(ReferralsService_1.name);
        const stripeKey = this.configService.get('STRIPE_SECRET_KEY');
        if (stripeKey) {
            this.stripe = new stripe_1.default(stripeKey, { apiVersion: '2026-01-28.clover' });
        }
    }
    generateRandomCode() {
        const bytes = crypto.randomBytes(CODE_LENGTH);
        return Array.from(bytes)
            .map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length])
            .join('');
    }
    async generateCode(userId) {
        const user = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { referralCode: true },
        });
        if (user.referralCode)
            return user.referralCode;
        for (let attempt = 0; attempt < 5; attempt++) {
            const code = this.generateRandomCode();
            try {
                await this.prisma.user.update({
                    where: { id: userId },
                    data: { referralCode: code },
                });
                return code;
            }
            catch (error) {
                if (error.code === 'P2002')
                    continue;
                throw error;
            }
        }
        throw new Error('Failed to generate unique referral code after 5 attempts');
    }
    async applyReferralCode(referredUserId, code) {
        try {
            const referrer = await this.prisma.user.findUnique({
                where: { referralCode: code },
                select: { id: true, name: true },
            });
            if (!referrer) {
                this.logger.warn(`Invalid referral code: ${code}`);
                return;
            }
            if (referrer.id === referredUserId) {
                this.logger.warn(`Self-referral attempt by user ${referredUserId}`);
                return;
            }
            await this.prisma.referral.create({
                data: {
                    referrerUserId: referrer.id,
                    referredUserId,
                    code,
                    status: 'pending',
                },
            });
            const subscription = await this.prisma.subscription.findUnique({
                where: { userId: referredUserId },
            });
            if (subscription?.trialEnd) {
                const extendedTrialEnd = new Date(subscription.trialEnd);
                extendedTrialEnd.setDate(extendedTrialEnd.getDate() + 7);
                await this.prisma.subscription.update({
                    where: { userId: referredUserId },
                    data: { trialEnd: extendedTrialEnd },
                });
            }
            const referred = await this.prisma.user.findUnique({
                where: { id: referredUserId },
                select: { name: true },
            });
            this.notificationsService.sendToUser(referrer.id, (lang) => ni18n.newReferralTitle(lang), (lang) => ni18n.newReferralBody(lang, { name: referred?.name || '' })).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReferralsService.sendToUser#newReferral'));
            this.telegramService.sendMessage(`🤝 New referral: ${referred?.name} joined via ${referrer.name}'s code (${code})`).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReferralsService.notifyOps#newReferral'));
        }
        catch (error) {
            if (error.code === 'P2002') {
                this.logger.warn(`User ${referredUserId} already has a referral`);
                return;
            }
            this.logger.error(`Failed to apply referral code: ${error.message}`);
        }
    }
    async qualifyPendingReferrals() {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const pendingReferrals = await this.prisma.referral.findMany({
            where: {
                status: 'pending',
                createdAt: { lte: sevenDaysAgo },
            },
            include: {
                referred: { select: { id: true, name: true, isActive: true, lastSyncAt: true } },
                referrer: { select: { id: true, name: true, defaultAccountId: true } },
            },
        });
        for (const referral of pendingReferrals) {
            const isActive = referral.referred.isActive &&
                referral.referred.lastSyncAt &&
                referral.referred.lastSyncAt >= sevenDaysAgo;
            if (isActive) {
                await this.prisma.$transaction(async (tx) => {
                    await tx.referral.update({
                        where: { id: referral.id },
                        data: { status: 'qualified', qualifiedAt: new Date() },
                    });
                    await this.grantReferralBonus(tx, referral.id, referral.referrer.id);
                });
                await this.checkMilestones(referral.referrer.id, referral.referrer.defaultAccountId);
                this.notificationsService.sendToUser(referral.referrer.id, (lang) => ni18n.referralQualifiedTitle(lang), (lang) => ni18n.referralQualifiedBody(lang, { name: referral.referred.name, bonus: BONUS_AI_REQUESTS })).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReferralsService.sendToUser#referralQualified'));
                this.telegramService.sendMessage(`✅ Referral qualified: ${referral.referred.name} (referrer: ${referral.referrer.name}, +${BONUS_AI_REQUESTS} AI requests)`).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReferralsService.notifyOps#referralQualified'));
            }
            else if (referral.createdAt <= thirtyDaysAgo) {
                await this.prisma.referral.update({
                    where: { id: referral.id },
                    data: { status: 'expired' },
                });
            }
        }
    }
    async grantReferralBonus(tx, referralId, referrerUserId) {
        const referral = await tx.referral.findUniqueOrThrow({
            where: { id: referralId },
        });
        if (referral.bonusGranted)
            return;
        await tx.subscription.updateMany({
            where: { userId: referrerUserId },
            data: { bonusAiRequests: { increment: BONUS_AI_REQUESTS } },
        });
        await tx.referral.update({
            where: { id: referralId },
            data: { bonusGranted: true },
        });
    }
    async checkMilestones(referrerUserId, _defaultAccountId) {
        const qualifiedCount = await this.prisma.referral.count({
            where: { referrerUserId, status: 'qualified' },
        });
        if (qualifiedCount === 5) {
            await this.grantStripeCoupon(referrerUserId);
        }
    }
    async grantStripeCoupon(userId) {
        const couponId = this.configService.get('STRIPE_REFERRAL_COUPON_ID');
        if (!couponId) {
            this.logger.warn('STRIPE_REFERRAL_COUPON_ID not set, skipping coupon creation');
            return;
        }
        try {
            const promoCode = await this.stripe.promotionCodes.create({
                promotion: { type: 'coupon', coupon: couponId },
                max_redemptions: 1,
            });
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, name: true },
            });
            if (user?.email) {
                await this.mailService.sendMail(user.email, '🎉 You earned a free month of Pro!', `<h2>Congratulations, ${user.name}!</h2>
          <p>You've referred 5 friends and earned a <strong>free month of Pro</strong>!</p>
          <p>Use this promotion code at checkout: <strong>${promoCode.code}</strong></p>
          <p>Keep sharing to earn the Ambassador badge at 10 referrals!</p>`);
            }
            this.notificationsService.sendToUser(userId, (lang) => ni18n.referralMilestone5Title(lang), (lang) => ni18n.referralMilestone5Body(lang)).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReferralsService.sendToUser#milestone5'));
        }
        catch (error) {
            this.logger.error(`Failed to create Stripe coupon for user ${userId}: ${error}`);
        }
    }
    async getStats(userId) {
        const code = await this.generateCode(userId);
        const [total, qualified, pending, subscription] = await Promise.all([
            this.prisma.referral.count({ where: { referrerUserId: userId } }),
            this.prisma.referral.count({ where: { referrerUserId: userId, status: 'qualified' } }),
            this.prisma.referral.count({ where: { referrerUserId: userId, status: 'pending' } }),
            this.prisma.subscription.findUnique({ where: { userId }, select: { bonusAiRequests: true } }),
        ]);
        let nextMilestone = null;
        if (qualified < 5) {
            nextMilestone = { count: 5, reward: 'free_pro_month' };
        }
        else if (qualified < 10) {
            nextMilestone = { count: 10, reward: 'ambassador_badge' };
        }
        return {
            referralCode: code,
            totalReferrals: total,
            qualifiedReferrals: qualified,
            pendingReferrals: pending,
            bonusAiRequests: subscription?.bonusAiRequests ?? 0,
            nextMilestone,
        };
    }
    async getList(userId) {
        const referrals = await this.prisma.referral.findMany({
            where: { referrerUserId: userId },
            include: { referred: { select: { name: true } } },
            orderBy: { createdAt: 'desc' },
        });
        return referrals.map((r) => ({
            id: r.id,
            referredName: r.referred.name,
            status: r.status,
            createdAt: r.createdAt.toISOString(),
            qualifiedAt: r.qualifiedAt?.toISOString() ?? null,
        }));
    }
    async getAdminStats() {
        const [total, qualified, expired, pending] = await Promise.all([
            this.prisma.referral.count(),
            this.prisma.referral.count({ where: { status: 'qualified' } }),
            this.prisma.referral.count({ where: { status: 'expired' } }),
            this.prisma.referral.count({ where: { status: 'pending' } }),
        ]);
        const bonusResult = await this.prisma.subscription.aggregate({
            _sum: { bonusAiRequests: true },
        });
        const activeReferrers = await this.prisma.referral.groupBy({
            by: ['referrerUserId'],
            _count: true,
        });
        return {
            totalReferrals: total,
            qualifiedReferrals: qualified,
            expiredReferrals: expired,
            pendingReferrals: pending,
            qualifiedRate: total > 0 ? Math.round((qualified / total) * 100) : 0,
            totalBonusAiRequests: bonusResult._sum.bonusAiRequests ?? 0,
            activeReferrers: activeReferrers.length,
        };
    }
    async getAdminList(options) {
        const { status, page = 1, limit = 20 } = options;
        const where = status && status !== 'all' ? { status: status } : {};
        const [referrals, total] = await Promise.all([
            this.prisma.referral.findMany({
                where,
                include: {
                    referrer: { select: { name: true, email: true } },
                    referred: { select: { name: true, email: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.referral.count({ where }),
        ]);
        return {
            data: referrals.map((r) => ({
                id: r.id,
                referrer: {
                    name: r.referrer.name,
                    email: r.referrer.email,
                },
                referred: {
                    name: r.referred.name,
                    email: r.referred.email,
                },
                code: r.code,
                status: r.status,
                bonusGranted: r.bonusGranted,
                createdAt: r.createdAt.toISOString(),
                qualifiedAt: r.qualifiedAt?.toISOString() ?? null,
            })),
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
};
exports.ReferralsService = ReferralsService;
exports.ReferralsService = ReferralsService = ReferralsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        notifications_service_1.NotificationsService,
        mail_service_1.MailService,
        telegram_service_1.TelegramService])
], ReferralsService);
//# sourceMappingURL=referrals.service.js.map