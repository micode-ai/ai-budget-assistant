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
exports.PublicCategoriesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../../database/prisma.service");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const public_api_docs_decorators_1 = require("../docs/public-api-docs.decorators");
const public_expense_dto_1 = require("../dto/public-expense.dto");
const public_api_exception_filter_1 = require("../filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("../guards/public-api-auth.guard");
const public_read_views_1 = require("../public-read.views");
let PublicCategoriesController = class PublicCategoriesController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(req, q) {
        return (0, public_read_views_1.readPublicCategoryList)(this.prisma, req.accountId, req.oauth.encryptionTier, q.type);
    }
};
exports.PublicCategoriesController = PublicCategoriesController;
__decorate([
    (0, common_1.Get)(),
    (0, require_scopes_decorator_1.RequireScopes)('categories:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'listCategories' }),
    (0, swagger_1.ApiOAuth2)(['categories:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicCategoryList, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_expense_dto_1.ListPublicCategoriesQueryDto]),
    __metadata("design:returntype", Promise)
], PublicCategoriesController.prototype, "list", null);
exports.PublicCategoriesController = PublicCategoriesController = __decorate([
    (0, public_api_docs_decorators_1.ApiAccountHeader)(),
    (0, swagger_1.ApiTags)('Categories'),
    (0, common_1.Controller)('public/v1/categories'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, public_api_auth_guard_1.PublicApiAuthGuard),
    (0, common_1.UseFilters)(public_api_exception_filter_1.PublicApiExceptionFilter),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PublicCategoriesController);
//# sourceMappingURL=public-categories.controller.js.map