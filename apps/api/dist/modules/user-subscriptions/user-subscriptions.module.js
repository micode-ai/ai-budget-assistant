"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserSubscriptionsModule = void 0;
const common_1 = require("@nestjs/common");
const user_subscriptions_controller_1 = require("./user-subscriptions.controller");
const user_subscriptions_service_1 = require("./user-subscriptions.service");
const subscription_renewal_cron_1 = require("./subscription-renewal.cron");
let UserSubscriptionsModule = class UserSubscriptionsModule {
};
exports.UserSubscriptionsModule = UserSubscriptionsModule;
exports.UserSubscriptionsModule = UserSubscriptionsModule = __decorate([
    (0, common_1.Module)({
        controllers: [user_subscriptions_controller_1.UserSubscriptionsController],
        providers: [user_subscriptions_service_1.UserSubscriptionsService, subscription_renewal_cron_1.SubscriptionRenewalCron],
        exports: [user_subscriptions_service_1.UserSubscriptionsService],
    })
], UserSubscriptionsModule);
//# sourceMappingURL=user-subscriptions.module.js.map