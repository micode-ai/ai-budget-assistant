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
var SubscriptionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionsService = void 0;
exports.stripePriceEnvKeys = stripePriceEnvKeys;
exports.formatPlanAmount = formatPlanAmount;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const pricingData = require("./pricing-data.json");
const PRICING = pricingData.currencies;
function stripePriceEnvKeys(code) {
    return [
        `STRIPE_PRO_MONTHLY_PRICE_ID_${code}`,
        `STRIPE_PRO_YEARLY_PRICE_ID_${code}`,
        `STRIPE_BUSINESS_MONTHLY_PRICE_ID_${code}`,
        `STRIPE_BUSINESS_YEARLY_PRICE_ID_${code}`,
    ];
}
const DISPLAY_FORMAT = {
    BRL: { decimal: ',', thousands: '.' },
};
function formatPlanAmount(code, symbol, amountMinor) {
    const fixed = (amountMinor / 100).toFixed(2);
    const fmt = DISPLAY_FORMAT[code];
    if (!fmt)
        return `${symbol}${fixed}`;
    const [int, frac] = fixed.split('.');
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, fmt.thousands);
    return `${symbol}${grouped}${fmt.decimal}${frac}`;
}
let SubscriptionsService = SubscriptionsService_1 = class SubscriptionsService {
    constructor(prisma, configService) {
        this.prisma = prisma;
        this.configService = configService;
        this.logger = new common_1.Logger(SubscriptionsService_1.name);
        this.warnedUnprovisioned = new Set();
    }
    async getOrCreateSubscription(userId) {
        try {
            return await this.prisma.subscription.upsert({
                where: { userId },
                create: {
                    userId,
                    tier: 'free',
                    status: 'active',
                },
                update: {},
            });
        }
        catch (e) {
            if (e?.code === 'P2002') {
                const existing = await this.prisma.subscription.findUnique({ where: { userId } });
                if (existing)
                    return existing;
            }
            throw e;
        }
    }
    async getCurrent(userId) {
        const sub = await this.getOrCreateSubscription(userId);
        return {
            id: sub.id,
            tier: sub.tier,
            status: sub.status,
            currentPeriodStart: sub.currentPeriodStart?.toISOString(),
            currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
            trialStart: sub.trialStart?.toISOString(),
            trialEnd: sub.trialEnd?.toISOString(),
        };
    }
    resolvePlanCurrency(currencyCode) {
        const requested = (currencyCode || 'USD').toUpperCase();
        if (!PRICING[requested])
            return 'USD';
        if (requested === 'USD' || !this.configService.get('STRIPE_SECRET_KEY'))
            return requested;
        const provisioned = stripePriceEnvKeys(requested).every((key) => !!this.configService.get(key));
        if (!provisioned) {
            if (!this.warnedUnprovisioned.has(requested)) {
                this.warnedUnprovisioned.add(requested);
                this.logger.warn(`Stripe prices for ${requested} are not configured; offering USD plans instead`);
            }
            return 'USD';
        }
        return requested;
    }
    getPlans(currencyCode) {
        const code = this.resolvePlanCurrency(currencyCode);
        const p = PRICING[code];
        const fmtDisplay = (amount) => formatPlanAmount(code, p.symbol, amount);
        return {
            currency: code,
            symbol: p.symbol,
            plans: [
                {
                    tier: 'pro',
                    name: 'Pro',
                    monthly: { amount: p.pro_monthly, display: fmtDisplay(p.pro_monthly), priceEnvKey: `STRIPE_PRO_MONTHLY_PRICE_ID_${code}` },
                    yearly: { amount: p.pro_yearly, display: fmtDisplay(p.pro_yearly), priceEnvKey: `STRIPE_PRO_YEARLY_PRICE_ID_${code}` },
                    monthlyEquivalent: fmtDisplay(Math.round(p.pro_yearly / 12)),
                    features: [
                        '300 AI requests/month',
                        'Up to 5 accounts',
                        'Up to 5 members',
                        'Predictive analytics',
                        'Anomaly detection',
                        'Unlimited currencies',
                    ],
                },
                {
                    tier: 'business',
                    name: 'Business',
                    monthly: { amount: p.biz_monthly, display: fmtDisplay(p.biz_monthly), priceEnvKey: `STRIPE_BUSINESS_MONTHLY_PRICE_ID_${code}` },
                    yearly: { amount: p.biz_yearly, display: fmtDisplay(p.biz_yearly), priceEnvKey: `STRIPE_BUSINESS_YEARLY_PRICE_ID_${code}` },
                    monthlyEquivalent: fmtDisplay(Math.round(p.biz_yearly / 12)),
                    features: [
                        'Unlimited AI requests',
                        'Unlimited accounts',
                        'Unlimited members',
                        'Advanced reporting',
                    ],
                },
            ],
        };
    }
    offeredPriceEnvKeys(currencyCode) {
        const code = this.resolvePlanCurrency(currencyCode);
        return new Set([...stripePriceEnvKeys(code), ...stripePriceEnvKeys('USD')]);
    }
    resolvePriceId(priceEnvKey) {
        const priceId = this.configService.get(priceEnvKey);
        if (priceId)
            return priceId;
        throw new common_1.BadRequestException(`No Stripe price configured for ${priceEnvKey}`);
    }
};
exports.SubscriptionsService = SubscriptionsService;
exports.SubscriptionsService = SubscriptionsService = SubscriptionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], SubscriptionsService);
//# sourceMappingURL=subscriptions.service.js.map