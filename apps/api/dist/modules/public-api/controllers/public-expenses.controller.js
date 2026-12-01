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
exports.PublicExpensesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const prisma_service_1 = require("../../../database/prisma.service");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const public_write_decorator_1 = require("../decorators/public-write.decorator");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const public_expense_dto_1 = require("../dto/public-expense.dto");
const public_api_docs_decorators_1 = require("../docs/public-api-docs.decorators");
const public_api_exception_filter_1 = require("../filters/public-api-exception.filter");
const public_api_auth_guard_1 = require("../guards/public-api-auth.guard");
const public_expense_mapper_1 = require("../mappers/public-expense.mapper");
const public_api_error_1 = require("../public-api-error");
const public_expense_write_adapter_1 = require("../public-expense-write.adapter");
const public_write_shared_1 = require("../public-write.shared");
const public_expenses_query_1 = require("../public-expenses.query");
const public_read_views_1 = require("../public-read.views");
const RECEIPT_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
function ApiExpenseId() {
    return (0, swagger_1.ApiParam)({ name: 'id', type: String, format: 'uuid', example: public_expense_dto_1.EX.expenseId });
}
let PublicExpensesController = class PublicExpensesController {
    constructor(prisma, writer) {
        this.prisma = prisma;
        this.writer = writer;
    }
    async list(req, q) {
        return (0, public_read_views_1.readPublicExpenseList)(this.prisma, req.accountId, req.oauth.encryptionTier, q);
    }
    async changes(req, q) {
        const tier = req.oauth.encryptionTier;
        const page = await (0, public_expenses_query_1.listPublicExpenseChanges)(this.prisma, req.accountId, q);
        return {
            changes: page.changes.map((c) => c.type === 'upsert'
                ? { type: 'upsert', expense: (0, public_expense_mapper_1.toPublicExpense)(c.row, { encryptionTier: tier, includeItems: true }) }
                : { type: 'delete', id: c.id, deleted_at: c.deletedAt.toISOString() }),
            next_cursor: page.nextCursor,
            has_more: page.hasMore,
        };
    }
    async receipt(req, id, res) {
        if (req.oauth.encryptionTier >= 1) {
            throw new public_api_error_1.PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted: receipt files are not available through the API.');
        }
        const file = await (0, public_expenses_query_1.getPublicReceipt)(this.prisma, req.accountId, id);
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return new common_1.StreamableFile(file.bytes, {
            type: file.contentType,
            disposition: `inline; filename="receipt-${file.id}.${file.extension}"`,
            length: file.bytes.length,
        });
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
        return (0, public_read_views_1.readPublicExpense)(this.prisma, req.accountId, req.oauth.encryptionTier, id);
    }
};
exports.PublicExpensesController = PublicExpensesController;
__decorate([
    (0, common_1.Get)(),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'listExpenses' }),
    (0, swagger_1.ApiOAuth2)(['expenses:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicExpenseList, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_expense_dto_1.ListPublicExpensesQueryDto]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('changes'),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'listExpenseChanges' }),
    (0, swagger_1.ApiOAuth2)(['expenses:read'], 'oauth2'),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicExpenseChanges, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, public_expense_dto_1.ListPublicExpenseChangesQueryDto]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "changes", null);
__decorate([
    (0, common_1.Get)(':id/receipt'),
    (0, require_scopes_decorator_1.RequireScopes)('receipts:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getExpenseReceipt' }),
    (0, swagger_1.ApiOAuth2)(['receipts:read'], 'oauth2'),
    ApiExpenseId(),
    (0, swagger_1.ApiOkResponse)({
        description: '',
        content: Object.fromEntries(RECEIPT_CONTENT_TYPES.map((t) => [t, { schema: { type: 'string', format: 'binary' } }])),
    }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "receipt", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:read'),
    (0, swagger_1.ApiOperation)({ operationId: 'getExpense' }),
    (0, swagger_1.ApiOAuth2)(['expenses:read'], 'oauth2'),
    ApiExpenseId(),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicExpense, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'createExpense' }),
    (0, swagger_1.ApiOAuth2)(['expenses:write'], 'oauth2'),
    (0, swagger_1.ApiHeader)({
        name: 'Idempotency-Key',
        required: true,
        schema: { type: 'string', format: 'uuid', example: 'b7e3c1a9-4f2d-4e8b-9a6c-0d5f7e1b3a24' },
    }),
    (0, swagger_1.ApiCreatedResponse)({ type: public_expense_dto_1.PublicExpense, description: '' }),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicExpense, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(409, 422),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('idempotency-key')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, public_expense_dto_1.PublicExpenseCreateDto, Object]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'updateExpense' }),
    (0, swagger_1.ApiOAuth2)(['expenses:write'], 'oauth2'),
    ApiExpenseId(),
    (0, swagger_1.ApiOkResponse)({ type: public_expense_dto_1.PublicExpense, description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(422),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, public_expense_dto_1.PublicExpenseUpdateDto]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    (0, require_scopes_decorator_1.RequireScopes)('expenses:write'),
    (0, public_write_decorator_1.PublicWrite)(),
    (0, swagger_1.ApiOperation)({ operationId: 'deleteExpense' }),
    (0, swagger_1.ApiOAuth2)(['expenses:write'], 'oauth2'),
    ApiExpenseId(),
    (0, swagger_1.ApiNoContentResponse)({ description: '' }),
    (0, public_api_docs_decorators_1.ApiPublicErrors)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PublicExpensesController.prototype, "remove", null);
exports.PublicExpensesController = PublicExpensesController = __decorate([
    (0, public_api_docs_decorators_1.ApiAccountHeader)(),
    (0, swagger_1.ApiTags)('Expenses'),
    (0, common_1.Controller)('public/v1/expenses'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard, public_api_auth_guard_1.PublicApiAuthGuard),
    (0, common_1.UseFilters)(public_api_exception_filter_1.PublicApiExceptionFilter),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        public_expense_write_adapter_1.PublicExpenseWriteAdapter])
], PublicExpensesController);
//# sourceMappingURL=public-expenses.controller.js.map