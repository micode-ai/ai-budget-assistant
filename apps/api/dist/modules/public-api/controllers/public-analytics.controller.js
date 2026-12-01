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
exports.PublicAnalyticsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const public_api_docs_decorators_1 = require("../docs/public-api-docs.decorators");
const public_analytics_dto_1 = require("../dto/public-analytics.dto");
const public_api_exception_filter_1 = require("../filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("../guards/public-api-auth.guard");
const public_analytics_service_1 = require("../public-analytics.service");
let PublicAnalyticsController = class PublicAnalyticsController {
    constructor(analytics) {
        this.analytics = analytics;
    }
    summary(req, q) {
        return this.analytics.summary(req.accountId, req.user.id, q, req.oauth.encryptionTier);
    }
    byCategory(req, q) {
        return this.analytics.byCategory(req.accountId, req.user.id, { from: q.from, to: q.to, currency: q.currency, type: q.type ?? 'expense' }, req.oauth.encryptionTier);
    }
    monthly(req, q) {
        return this.analytics.monthly(req.accountId, req.user.id, q, req.oauth.encryptionTier);
    }
};
exports.PublicAnalyticsController = PublicAnalyticsController;
__decorate([
    (0, common_1.Get)('summary'),
    (0, require_scopes_decorator_1.RequireScopes)('analytics:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getAnalyticsSummary' }),
    (0, swagger_1.ApiOAuth2)(['analytics:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_analytics_dto_1.PublicAnalyticsSummary, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_analytics_dto_1.PublicAnalyticsQueryDto]),
    __metadata("design:returntype", Promise)
], PublicAnalyticsController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('by-category'),
    (0, require_scopes_decorator_1.RequireScopes)('analytics:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getAnalyticsByCategory' }),
    (0, swagger_1.ApiOAuth2)(['analytics:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_analytics_dto_1.PublicAnalyticsByCategory, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_analytics_dto_1.PublicAnalyticsByCategoryQueryDto]),
    __metadata("design:returntype", Promise)
], PublicAnalyticsController.prototype, "byCategory", null);
__decorate([
    (0, common_1.Get)('monthly'),
    (0, require_scopes_decorator_1.RequireScopes)('analytics:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getAnalyticsMonthly' }),
    (0, swagger_1.ApiOAuth2)(['analytics:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_analytics_dto_1.PublicAnalyticsMonthly, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_analytics_dto_1.PublicAnalyticsQueryDto]),
    __metadata("design:returntype", Promise)
], PublicAnalyticsController.prototype, "monthly", null);
exports.PublicAnalyticsController = PublicAnalyticsController = __decorate([
    (0, public_api_docs_decorators_1.ApiAccountHeader)(),
    (0, swagger_1.ApiTags)('Analytics'),
    (0, common_1.Controller)('public/v1/analytics'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, public_api_auth_guard_1.PublicApiAuthGuard),
    (0, common_1.UseFilters)(public_api_exception_filter_1.PublicApiExceptionFilter),
    __metadata("design:paramtypes", [public_analytics_service_1.PublicAnalyticsService])
], PublicAnalyticsController);
//# sourceMappingURL=public-analytics.controller.js.map