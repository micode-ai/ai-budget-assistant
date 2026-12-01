"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminModule = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const admin_controller_1 = require("./admin.controller");
const admin_service_1 = require("./admin.service");
const admin_analytics_service_1 = require("./admin-analytics.service");
const admin_notification_service_1 = require("./admin-notification.service");
const admin_guard_1 = require("./admin.guard");
const admin_gateway_1 = require("./admin.gateway");
const referrals_module_1 = require("../referrals/referrals.module");
const admin_investor_metrics_service_1 = require("./admin-investor-metrics.service");
const admin_activation_service_1 = require("./admin-activation.service");
const admin_group_metrics_service_1 = require("./admin-group-metrics.service");
const admin_oauth_clients_controller_1 = require("./admin-oauth-clients.controller");
const admin_oauth_clients_service_1 = require("./admin-oauth-clients.service");
const groups_module_1 = require("../groups/groups.module");
let AdminModule = class AdminModule {
};
exports.AdminModule = AdminModule;
exports.AdminModule = AdminModule = __decorate([
    (0, common_1.Module)({
        imports: [
            jwt_1.JwtModule.register({}),
            (0, common_1.forwardRef)(() => referrals_module_1.ReferralsModule),
            groups_module_1.GroupsModule,
        ],
        controllers: [admin_controller_1.AdminController, admin_oauth_clients_controller_1.AdminOAuthClientsController],
        providers: [admin_service_1.AdminService, admin_analytics_service_1.AdminAnalyticsService, admin_notification_service_1.AdminNotificationService, admin_investor_metrics_service_1.AdminInvestorMetricsService, admin_activation_service_1.AdminActivationService, admin_group_metrics_service_1.AdminGroupMetricsService, admin_oauth_clients_service_1.AdminOAuthClientsService, admin_guard_1.AdminGuard, admin_gateway_1.AdminGateway],
        exports: [admin_service_1.AdminService, admin_analytics_service_1.AdminAnalyticsService, admin_notification_service_1.AdminNotificationService, admin_gateway_1.AdminGateway],
    })
], AdminModule);
//# sourceMappingURL=admin.module.js.map