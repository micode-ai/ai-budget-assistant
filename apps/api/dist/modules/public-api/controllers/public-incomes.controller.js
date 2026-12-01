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
exports.PublicIncomesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../../database/prisma.service");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const public_write_decorator_1 = require("../decorators/public-write.decorator");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const public_api_docs_decorators_1 = require("../docs/public-api-docs.decorators");
const public_income_dto_1 = require("../dto/public-income.dto");
const public_api_exception_filter_1 = require("../filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("../guards/public-api-auth.guard");
const public_income_mapper_1 = require("../mappers/public-income.mapper");
const public_income_write_adapter_1 = require("../public-income-write.adapter");
const public_write_shared_1 = require("../public-write.shared");
const public_incomes_query_1 = require("../public-incomes.query");
const public_read_views_1 = require("../public-read.views");
function ApiIncomeId() {
    return (0, swagger_1.ApiParam)({ name: 'id', type: String, format: 'uuid', example: public_income_dto_1.EX_INCOME_ID });
}
let PublicIncomesController = class PublicIncomesController {
    constructor(prisma, writer) {
        this.prisma = prisma;
        this.writer = writer;
    }
    async list(req, q) {
        return (0, public_read_views_1.readPublicIncomeList)(this.prisma, req.accountId, req.oauth.encryptionTier, q);
    }
    async changes(req, q) {
        const tier = req.oauth.encryptionTier;
        const page = await (0, public_incomes_query_1.listPublicIncomeChanges)(this.prisma, req.accountId, q);
        return {
            changes: page.changes.map((c) => c.type === 'upsert'
                ? { type: 'upsert', income: (0, public_income_mapper_1.toPublicIncome)(c.row, { encryptionTier: tier }) }
                : { type: 'delete', id: c.id, deleted_at: c.deletedAt.toISOString() }),
            next_cursor: page.nextCursor,
            has_more: page.hasMore,
        };
    }
    async get(req, id) {
        return this.detail(req, id);
    }
    async create(req, idempotencyKey, body, res) {
        const { id, isNew } = await this.writer.create((0, public_write_shared_1.writeContext)(req), idempotencyKey, body);
        res.status(isNew ? 201 : 200).json(await this.detail(req, id));
    }
    async update(req, id, body) {
        const { id: serverId } = await this.writer.update((0, public_write_shared_1.writeContext)(req), id, body);
        return this.detail(req, serverId);
    }
    async remove(req, id) {
        await this.writer.remove((0, public_write_shared_1.writeContext)(req), id);
    }
    async detail(req, id) {
        return (0, public_read_views_1.readPublicIncome)(this.prisma, req.accountId, req.oauth.encryptionTier, id);
    }
};
exports.PublicIncomesController = PublicIncomesController;
__decorate([
    (0, common_1.Get)(),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'listIncomes' }),
    (0, swagger_1.ApiOAuth2)(['incomes:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_income_dto_1.PublicIncomeList, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_income_dto_1.ListPublicIncomesQueryDto]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('changes'),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'listIncomeChanges' }),
    (0, swagger_1.ApiOAuth2)(['incomes:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_income_dto_1.PublicIncomeChanges, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_income_dto_1.ListPublicIncomeChangesQueryDto]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "changes", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getIncome' }),
    (0, swagger_1.ApiOAuth2)(['incomes:read'], 'oauth2'),
    ApiIncomeId(),
    (0, swagger_1.ApiOkResponse)({ type: public_income_dto_1.PublicIncome, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'createIncome' }),
    (0, swagger_1.ApiOAuth2)(['incomes:write'], 'oauth2'),
    (0, swagger_1.ApiHeader)({
        name: 'Idempotency-Key',
        required: true,
        schema: { type: 'string', format: 'uuid', example: 'b7e3c1a9-4f2d-4e8b-9a6c-0d5f7e1b3a24' },
    }),
    (0, swagger_1.ApiCreatedResponse)({ type: public_income_dto_1.PublicIncome, description: '' }),
    (0, swagger_1.ApiOkResponse)({ type: public_income_dto_1.PublicIncome, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(409, 422),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('idempotency-key')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, public_income_dto_1.PublicIncomeCreateDto, Object]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'updateIncome' }),
    (0, swagger_1.ApiOAuth2)(['incomes:write'], 'oauth2'),
    ApiIncomeId(),
    (0, swagger_1.ApiOkResponse)({ type: public_income_dto_1.PublicIncome, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(422),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, public_income_dto_1.PublicIncomeUpdateDto]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    (0, require_scopes_decorator_1.RequireScopes)('incomes:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'deleteIncome' }),
    (0, swagger_1.ApiOAuth2)(['incomes:write'], 'oauth2'),
    ApiIncomeId(),
    (0, swagger_1.ApiNoContentResponse)({ description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(422),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PublicIncomesController.prototype, "remove", null);
exports.PublicIncomesController = PublicIncomesController = __decorate([
    (0, public_api_docs_decorators_1.ApiAccountHeader)(),
    (0, swagger_1.ApiTags)('Incomes'),
    (0, common_1.Controller)('public/v1/incomes'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, public_api_auth_guard_1.PublicApiAuthGuard),
    (0, common_1.UseFilters)(public_api_exception_filter_1.PublicApiExceptionFilter),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        public_income_write_adapter_1.PublicIncomeWriteAdapter])
], PublicIncomesController);
//# sourceMappingURL=public-incomes.controller.js.map