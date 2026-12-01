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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("./admin.guard");
const admin_service_1 = require("./admin.service");
const admin_analytics_service_1 = require("./admin-analytics.service");
const admin_notification_service_1 = require("./admin-notification.service");
const referrals_service_1 = require("../referrals/referrals.service");
const admin_investor_metrics_service_1 = require("./admin-investor-metrics.service");
const admin_activation_service_1 = require("./admin-activation.service");
const admin_group_metrics_service_1 = require("./admin-group-metrics.service");
let AdminController = class AdminController {
    constructor(adminService, adminAnalyticsService, adminNotificationService, referralsService, investorMetricsService, groupMetricsService, activationService) {
        this.adminService = adminService;
        this.adminAnalyticsService = adminAnalyticsService;
        this.adminNotificationService = adminNotificationService;
        this.referralsService = referralsService;
        this.investorMetricsService = investorMetricsService;
        this.groupMetricsService = groupMetricsService;
        this.activationService = activationService;
    }
    getIp(req) {
        return req.headers['x-forwarded-for']?.split(',')[0]?.trim()
            || req.socket?.remoteAddress
            || null;
    }
    async getDashboard(startDate, endDate) {
        return this.adminAnalyticsService.getDashboard(startDate, endDate);
    }
    async getInvestorMetrics(months, weeks, activationDays) {
        const clamp = (v, def, lo, hi) => {
            const n = parseInt(v ?? '', 10);
            return Number.isNaN(n) ? def : Math.min(hi, Math.max(lo, n));
        };
        return this.investorMetricsService.getInvestorMetrics({
            months: clamp(months, 6, 1, 24),
            weeks: clamp(weeks, 12, 1, 26),
            activationDays: clamp(activationDays, 3, 1, 30),
        });
    }
    async getActivationReport(weeks, includeInternal) {
        const n = parseInt(weeks ?? '', 10);
        return this.activationService.getReport({
            weeks: Number.isNaN(n) ? 26 : Math.min(104, Math.max(4, n)),
            includeInternal: includeInternal === 'true',
        });
    }
    async getUsers(page = '1', limit = '20', search, tier, billing, isActive, sortBy, order) {
        return this.adminService.getUsers({
            page: parseInt(page, 10),
            limit: Math.min(parseInt(limit, 10), 100),
            search,
            tier,
            billing,
            isActive,
            sortBy,
            order,
        });
    }
    async getUserDetail(id) {
        return this.adminService.getUserDetail(id);
    }
    async updateUser(id, body, req) {
        const result = await this.adminService.updateUser(id, body);
        await this.adminService.logAction(req.user.id, 'user.update', 'user', id, body, this.getIp(req));
        return result;
    }
    async changeSubscriptionTier(id, body, req) {
        const result = await this.adminService.changeSubscriptionTier(id, body.tier);
        await this.adminService.logAction(req.user.id, 'subscription.change_tier', 'user', id, { tier: body.tier }, this.getIp(req));
        return result;
    }
    async setCustomAiLimit(id, body, req) {
        const result = await this.adminService.setCustomAiLimit(id, body.customAiLimit);
        await this.adminService.logAction(req.user.id, 'subscription.set_ai_limit', 'user', id, { customAiLimit: body.customAiLimit }, this.getIp(req));
        return result;
    }
    async deleteOrDeactivateUser(id, permanent, req) {
        if (permanent === 'true') {
            return this.adminService.deleteUser(id, req.user.id, this.getIp(req));
        }
        const result = await this.adminService.deactivateUser(id);
        await this.adminService.logAction(req.user.id, 'user.deactivate', 'user', id, null, this.getIp(req));
        return result;
    }
    async sendPush(body, req) {
        const result = await this.adminNotificationService.sendPush(req.user.id, body.userIds, body.title, body.body);
        await this.adminService.logAction(req.user.id, 'notification.send_push', 'notification', null, { userIds: body.userIds, title: body.title }, this.getIp(req));
        return result;
    }
    async sendEmail(body, req) {
        const result = await this.adminNotificationService.sendEmail(req.user.id, body.userIds, body.subject, body.html);
        await this.adminService.logAction(req.user.id, 'notification.send_email', 'notification', null, { userIds: body.userIds, subject: body.subject }, this.getIp(req));
        return result;
    }
    async sendBroadcast(body, req) {
        const result = await this.adminNotificationService.sendBroadcast(req.user.id, body.type, body);
        await this.adminService.logAction(req.user.id, 'notification.broadcast', 'notification', null, { type: body.type, filters: body.filters }, this.getIp(req));
        return result;
    }
    async getNotificationHistory(page = '1', limit = '20', userId) {
        return this.adminNotificationService.getNotificationHistory(parseInt(page, 10), Math.min(parseInt(limit, 10), 100), userId);
    }
    async scheduleNotification(body, req) {
        const result = await this.adminNotificationService.scheduleNotification(req.user.id, body);
        await this.adminService.logAction(req.user.id, 'notification.schedule', 'notification', result.id, { type: body.type, scheduledAt: body.scheduledAt }, this.getIp(req));
        return result;
    }
    async getScheduledNotifications() {
        return this.adminNotificationService.getScheduledNotifications();
    }
    async cancelScheduledNotification(id, req) {
        const result = await this.adminNotificationService.cancelScheduledNotification(id);
        await this.adminService.logAction(req.user.id, 'notification.cancel_scheduled', 'notification', id, null, this.getIp(req));
        return result;
    }
    async getAnalyticsOverview() {
        return this.adminAnalyticsService.getAnalyticsOverview();
    }
    async getAiUsageTrends(startDate, endDate) {
        return this.adminAnalyticsService.getAiUsageTrends(startDate, endDate);
    }
    async getSubscriptionStats() {
        return this.adminAnalyticsService.getSubscriptionStats();
    }
    async getAcquisitionBreakdown(days) {
        const n = parseInt(days ?? '', 10);
        const clamped = Number.isNaN(n) ? 30 : Math.min(365, Math.max(1, n));
        return this.adminAnalyticsService.getAcquisitionBreakdown(clamped);
    }
    async getGroupMetrics(days) {
        const n = parseInt(days ?? '', 10);
        const clamped = Number.isNaN(n) ? 30 : Math.min(365, Math.max(1, n));
        return this.groupMetricsService.getGroupMetrics(clamped);
    }
    async getAuditLog(page = '1', limit = '20', action, adminId, targetType) {
        return this.adminService.getAuditLog({
            page: parseInt(page, 10),
            limit: Math.min(parseInt(limit, 10), 100),
            action,
            adminId,
            targetType,
        });
    }
    async getConfig() {
        return this.adminService.getAllConfig();
    }
    async setConfig(body) {
        await this.adminService.setConfig(body.key, body.value);
        return { ok: true };
    }
    async getSystemHealth() {
        return this.adminService.getSystemHealth();
    }
    async getReferralStats() {
        return this.referralsService.getAdminStats();
    }
    async getReferralList(status, page, limit) {
        return this.referralsService.getAdminList({
            status,
            page: page ? parseInt(page) : 1,
            limit: limit ? parseInt(limit) : 20,
        });
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Get)('dashboard'),
    __param(0, (0, common_1.Query)('startDate')),
    __param(1, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getDashboard", null);
__decorate([
    (0, common_1.Get)('metrics/investor'),
    __param(0, (0, common_1.Query)('months')),
    __param(1, (0, common_1.Query)('weeks')),
    __param(2, (0, common_1.Query)('activationDays')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getInvestorMetrics", null);
__decorate([
    (0, common_1.Get)('metrics/activation'),
    __param(0, (0, common_1.Query)('weeks')),
    __param(1, (0, common_1.Query)('includeInternal')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getActivationReport", null);
__decorate([
    (0, common_1.Get)('users'),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('search')),
    __param(3, (0, common_1.Query)('tier')),
    __param(4, (0, common_1.Query)('billing')),
    __param(5, (0, common_1.Query)('isActive')),
    __param(6, (0, common_1.Query)('sortBy')),
    __param(7, (0, common_1.Query)('order')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getUsers", null);
__decorate([
    (0, common_1.Get)('users/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getUserDetail", null);
__decorate([
    (0, common_1.Patch)('users/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "updateUser", null);
__decorate([
    (0, common_1.Patch)('users/:id/subscription'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "changeSubscriptionTier", null);
__decorate([
    (0, common_1.Patch)('users/:id/ai-limit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "setCustomAiLimit", null);
__decorate([
    (0, common_1.Delete)('users/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('permanent')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "deleteOrDeactivateUser", null);
__decorate([
    (0, common_1.Post)('notifications/push'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "sendPush", null);
__decorate([
    (0, common_1.Post)('notifications/email'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "sendEmail", null);
__decorate([
    (0, common_1.Post)('notifications/broadcast'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "sendBroadcast", null);
__decorate([
    (0, common_1.Get)('notifications/history'),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getNotificationHistory", null);
__decorate([
    (0, common_1.Post)('notifications/schedule'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "scheduleNotification", null);
__decorate([
    (0, common_1.Get)('notifications/scheduled'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getScheduledNotifications", null);
__decorate([
    (0, common_1.Delete)('notifications/scheduled/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "cancelScheduledNotification", null);
__decorate([
    (0, common_1.Get)('analytics/overview'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getAnalyticsOverview", null);
__decorate([
    (0, common_1.Get)('analytics/ai-usage'),
    __param(0, (0, common_1.Query)('startDate')),
    __param(1, (0, common_1.Query)('endDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getAiUsageTrends", null);
__decorate([
    (0, common_1.Get)('analytics/subscriptions'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getSubscriptionStats", null);
__decorate([
    (0, common_1.Get)('analytics/acquisition'),
    __param(0, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getAcquisitionBreakdown", null);
__decorate([
    (0, common_1.Get)('groups/metrics'),
    __param(0, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getGroupMetrics", null);
__decorate([
    (0, common_1.Get)('audit-log'),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('action')),
    __param(3, (0, common_1.Query)('adminId')),
    __param(4, (0, common_1.Query)('targetType')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getAuditLog", null);
__decorate([
    (0, common_1.Get)('config'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getConfig", null);
__decorate([
    (0, common_1.Patch)('config'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "setConfig", null);
__decorate([
    (0, common_1.Get)('system/health'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getSystemHealth", null);
__decorate([
    (0, common_1.Get)('referrals/stats'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getReferralStats", null);
__decorate([
    (0, common_1.Get)('referrals'),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "getReferralList", null);
exports.AdminController = AdminController = __decorate([
    (0, common_1.Controller)('admin'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    __metadata("design:paramtypes", [admin_service_1.AdminService,
        admin_analytics_service_1.AdminAnalyticsService,
        admin_notification_service_1.AdminNotificationService,
        referrals_service_1.ReferralsService,
        admin_investor_metrics_service_1.AdminInvestorMetricsService,
        admin_group_metrics_service_1.AdminGroupMetricsService,
        admin_activation_service_1.AdminActivationService])
], AdminController);
//# sourceMappingURL=admin.controller.js.map