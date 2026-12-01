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
exports.PublicAccountController = void 0;
exports.encryptionLabel = encryptionLabel;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../../database/prisma.service");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const token_only_decorator_1 = require("../decorators/token-only.decorator");
const public_api_docs_decorators_1 = require("../docs/public-api-docs.decorators");
const public_expense_dto_1 = require("../dto/public-expense.dto");
const public_api_exception_filter_1 = require("../filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("../guards/public-api-auth.guard");
const public_api_error_1 = require("../public-api-error");
function encryptionLabel(tier) {
    if (tier >= 2)
        return 'full';
    return tier === 1 ? 'text' : 'none';
}
let PublicAccountController = class PublicAccountController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async get(req) {
        const account = await this.prisma.account.findUnique({
            where: { id: req.accountId },
            select: { id: true, name: true, type: true, currencyCode: true },
        });
        if (!account)
            throw new public_api_error_1.PublicApiError(404, 'not_found', 'Account not found.');
        const tier = req.oauth.encryptionTier;
        return {
            id: account.id,
            name: account.name,
            type: account.type,
            base_currency: account.currencyCode,
            role: req.accountRole,
            encryption: encryptionLabel(tier),
            read_only: tier >= 1,
            user: { id: req.user.id, name: req.user.name, base_currency: req.user.currencyCode },
        };
    }
};
exports.PublicAccountController = PublicAccountController;
__decorate([
    (0, common_1.Get)(),
    (0, token_only_decorator_1.TokenOnly)(),
    (0, swagger_1.ApiOperation)({ operationId: 'getAccount' }),
    (0, swagger_1.ApiOAuth2)([], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicAccount, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PublicAccountController.prototype, "get", null);
exports.PublicAccountController = PublicAccountController = __decorate([
    (0, public_api_docs_decorators_1.ApiAccountHeader)(),
    (0, swagger_1.ApiTags)('Account'),
    (0, common_1.Controller)('public/v1/account'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, public_api_auth_guard_1.PublicApiAuthGuard),
    (0, common_1.UseFilters)(public_api_exception_filter_1.PublicApiExceptionFilter),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PublicAccountController);
//# sourceMappingURL=public-account.controller.js.map