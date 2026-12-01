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
exports.InsightsController = void 0;
const common_1 = require("@nestjs/common");
const insights_service_1 = require("./insights.service");
const ai_insights_service_1 = require("./ai-insights.service");
const story_service_1 = require("./story.service");
const fat_finder_service_1 = require("./fat-finder.service");
const safe_to_spend_service_1 = require("./safe-to-spend.service");
const cash_flow_forecast_service_1 = require("./cash-flow-forecast.service");
const wrapped_service_1 = require("./wrapped.service");
const inflation_shield_service_1 = require("./inflation-shield.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const real_salary_service_1 = require("./real-salary/real-salary.service");
const real_salary_brief_pdf_1 = require("./real-salary/real-salary-brief.pdf");
const real_salary_validation_1 = require("./real-salary/real-salary.validation");
const financial_month_1 = require("../../common/utils/financial-month");
let InsightsController = class InsightsController {
    constructor(insightsService, aiInsightsService, storyService, fatFinderService, safeToSpendService, wrappedService, inflationShieldService, realSalaryService, realSalaryBriefPdf, cashFlowForecastService) {
        this.insightsService = insightsService;
        this.aiInsightsService = aiInsightsService;
        this.storyService = storyService;
        this.fatFinderService = fatFinderService;
        this.safeToSpendService = safeToSpendService;
        this.wrappedService = wrappedService;
        this.inflationShieldService = inflationShieldService;
        this.realSalaryService = realSalaryService;
        this.realSalaryBriefPdf = realSalaryBriefPdf;
        this.cashFlowForecastService = cashFlowForecastService;
    }
    async getInsights(req) {
        return this.insightsService.getInsights(req.accountId, req.user.currencyCode || 'USD');
    }
    async getSafeToSpend(req) {
        const baseCurrency = req.user.currencyCode || 'USD';
        return this.safeToSpendService.compute(req.accountId, req.user.id, baseCurrency);
    }
    async getCashFlowForecast(req) {
        return this.cashFlowForecastService.getForecast(req.accountId, req.user.currencyCode || 'USD');
    }
    async getWrapped(req, year, month) {
        const baseCurrency = req.user.currencyCode || 'USD';
        const today = new Date();
        const now = today.getFullYear();
        let target = parseInt(year ?? '', 10);
        if (!Number.isFinite(target) || target < 2000 || target > now)
            target = now;
        if (month !== undefined) {
            const anchorDay = req.monthAnchorDay ?? null;
            const currentStart = (0, financial_month_1.financialMonth)(today, anchorDay).start;
            const currentMonth = currentStart.getMonth() + 1;
            let m = parseInt(month, 10);
            if (!Number.isFinite(m) || m < 1 || m > 12)
                m = currentMonth;
            if (target === currentStart.getFullYear() && m > currentMonth)
                m = currentMonth;
            return this.wrappedService.getMonthlyWrapped(req.accountId, req.user.id, baseCurrency, target, m, anchorDay);
        }
        return this.wrappedService.getWrapped(req.accountId, req.user.id, baseCurrency, target);
    }
    async getInflationShield(req) {
        const baseCurrency = req.user.currencyCode || 'USD';
        return this.inflationShieldService.getShield(req.accountId, req.user.id, baseCurrency);
    }
    async getAICharts(req, language) {
        return this.aiInsightsService.getAIInsights(req.accountId, language, req.user.id);
    }
    async getSpendingStory(req, body) {
        return this.storyService.getSpendingStory(req.accountId, body.period || 'month', body.forceRegenerate, body.language, req.user.id, body.month, body.year, req.user.currencyCode || 'USD', req.monthAnchorDay ?? null);
    }
    async getFatFinderReport(req, body) {
        return this.fatFinderService.generateReport(req.accountId, body.language, body.forceRegenerate, req.user.id, body.month, body.year, req.user.currencyCode || 'USD', req.monthAnchorDay ?? null);
    }
    async getRealSalary(req) {
        return this.realSalaryService.compute(req.accountId, req.user.id, req.user.currencyCode || 'USD');
    }
    async getRealSalaryProfile(req) {
        return this.realSalaryService.getProfile(req.accountId, req.user.id);
    }
    async saveRealSalaryProfile(req, body) {
        return this.realSalaryService.saveProfile(req.accountId, req.user.id, (0, real_salary_validation_1.validateSalaryProfile)(body));
    }
    async getRealSalaryCategories(req) {
        return this.realSalaryService.listCategories(req.accountId, req.user.currencyCode || 'USD');
    }
    async getRealSalaryBrief(req, lang, res) {
        const data = await this.realSalaryService.compute(req.accountId, req.user.id, req.user.currencyCode || 'USD');
        if (data.status !== 'ready') {
            res.status(409).json({ message: 'Real salary is not ready', status: data.status });
            return;
        }
        const pdf = await this.realSalaryBriefPdf.render(data, lang || 'en');
        const fileName = `real-salary-${data.computedAt.slice(0, 10)}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('X-Report-Filename', fileName);
        res.setHeader('Content-Length', pdf.length);
        res.send(pdf);
    }
};
exports.InsightsController = InsightsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getInsights", null);
__decorate([
    (0, common_1.Get)('safe-to-spend'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getSafeToSpend", null);
__decorate([
    (0, common_1.Get)('cash-flow-forecast'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getCashFlowForecast", null);
__decorate([
    (0, common_1.Get)('wrapped'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('year')),
    __param(2, (0, common_1.Query)('month')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getWrapped", null);
__decorate([
    (0, common_1.Get)('inflation-shield'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getInflationShield", null);
__decorate([
    (0, common_1.Get)('ai-charts'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('language')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getAICharts", null);
__decorate([
    (0, common_1.Post)('story'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getSpendingStory", null);
__decorate([
    (0, common_1.Post)('fat-finder'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getFatFinderReport", null);
__decorate([
    (0, common_1.Get)('real-salary'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getRealSalary", null);
__decorate([
    (0, common_1.Get)('real-salary/profile'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getRealSalaryProfile", null);
__decorate([
    (0, common_1.Put)('real-salary/profile'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "saveRealSalaryProfile", null);
__decorate([
    (0, common_1.Get)('real-salary/categories'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getRealSalaryCategories", null);
__decorate([
    (0, common_1.Post)('real-salary/brief'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('lang')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], InsightsController.prototype, "getRealSalaryBrief", null);
exports.InsightsController = InsightsController = __decorate([
    (0, common_1.Controller)('insights'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [insights_service_1.InsightsService,
        ai_insights_service_1.AiInsightsService,
        story_service_1.StoryService,
        fat_finder_service_1.FatFinderService,
        safe_to_spend_service_1.SafeToSpendService,
        wrapped_service_1.WrappedService,
        inflation_shield_service_1.InflationShieldService,
        real_salary_service_1.RealSalaryService,
        real_salary_brief_pdf_1.RealSalaryBriefPdf,
        cash_flow_forecast_service_1.CashFlowForecastService])
], InsightsController);
//# sourceMappingURL=insights.controller.js.map