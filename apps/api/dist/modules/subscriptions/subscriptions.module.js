"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionsModule = void 0;
const common_1 = require("@nestjs/common");
const subscriptions_controller_1 = require("./subscriptions.controller");
const stripe_webhook_controller_1 = require("./stripe-webhook.controller");
const subscriptions_service_1 = require("./subscriptions.service");
const stripe_billing_service_1 = require("./stripe-billing.service");
const usage_tracking_service_1 = require("./usage-tracking.service");
const trial_reminder_cron_1 = require("./trial-reminder.cron");
const subscription_tier_guard_1 = require("./guards/subscription-tier.guard");
const ai_usage_guard_1 = require("./guards/ai-usage.guard");
const account_limit_guard_1 = require("./guards/account-limit.guard");
const admin_module_1 = require("../admin/admin.module");
let SubscriptionsModule = class SubscriptionsModule {
};
exports.SubscriptionsModule = SubscriptionsModule;
exports.SubscriptionsModule = SubscriptionsModule = __decorate([
    (0, common_1.Module)({
        imports: [(0, common_1.forwardRef)(() => admin_module_1.AdminModule)],
        controllers: [subscriptions_controller_1.SubscriptionsController, stripe_webhook_controller_1.StripeWebhookController],
        providers: [
            subscriptions_service_1.SubscriptionsService,
            stripe_billing_service_1.StripeBillingService,
            usage_tracking_service_1.UsageTrackingService,
            trial_reminder_cron_1.TrialReminderCron,
            subscription_tier_guard_1.SubscriptionTierGuard,
            ai_usage_guard_1.AiUsageGuard,
            account_limit_guard_1.AccountLimitGuard,
        ],
        exports: [
            subscriptions_service_1.SubscriptionsService,
            usage_tracking_service_1.UsageTrackingService,
            subscription_tier_guard_1.SubscriptionTierGuard,
            ai_usage_guard_1.AiUsageGuard,
            account_limit_guard_1.AccountLimitGuard,
        ],
    })
], SubscriptionsModule);
//# sourceMappingURL=subscriptions.module.js.map