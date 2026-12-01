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
exports.ExpenseChildrenController = exports.ChildrenController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const children_service_1 = require("./children.service");
const child_statement_service_1 = require("./child-statement.service");
const dto_1 = require("./dto");
let ChildrenController = class ChildrenController {
    constructor(childrenService, statementService) {
        this.childrenService = childrenService;
        this.statementService = statementService;
    }
    findAll(req, includeArchived) {
        return this.childrenService.findAll(req.accountId, includeArchived === 'true');
    }
    create(req, dto) {
        return this.childrenService.create(req.accountId, req.user.id, dto);
    }
    suggestions(req, dto) {
        return this.childrenService.suggestions(req.accountId, dto.names);
    }
    async statement(req, id, dto, res) {
        const pdf = await this.statementService.generate(req.accountId, id, dto.from, dto.to, req.user.currencyCode || dto.currencyCode || 'USD', dto.locale || 'en');
        const fileName = `child-statement_${dto.from}_${dto.to}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('Content-Length', String(pdf.length));
        res.send(pdf);
    }
    getCategories(req, id) {
        return this.childrenService.getCategories(req.accountId, id);
    }
    setCategories(req, id, dto) {
        return this.childrenService.setCategories(req.accountId, id, dto);
    }
    move(req, id, dto) {
        return this.childrenService.move(req.accountId, req.user.id, id, dto);
    }
    remove(req, id) {
        return this.childrenService.remove(req.accountId, id);
    }
    update(req, id, dto) {
        return this.childrenService.update(req.accountId, req.user.id, id, dto);
    }
};
exports.ChildrenController = ChildrenController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('includeArchived')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateChildDto]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('suggestions'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.ChildSuggestionsDto]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "suggestions", null);
__decorate([
    (0, common_1.Post)(':id/statement'),
    (0, require_tier_decorator_1.RequireTier)('pro'),
    (0, common_1.UseGuards)(subscription_tier_guard_1.SubscriptionTierGuard, new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.ChildStatementDto, Object]),
    __metadata("design:returntype", Promise)
], ChildrenController.prototype, "statement", null);
__decorate([
    (0, common_1.Get)(':id/categories'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "getCategories", null);
__decorate([
    (0, common_1.Put)(':id/categories'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetChildCategoriesDto]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "setCategories", null);
__decorate([
    (0, common_1.Post)(':id/move'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.MoveChildDto]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "move", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "remove", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateChildDto]),
    __metadata("design:returntype", void 0)
], ChildrenController.prototype, "update", null);
exports.ChildrenController = ChildrenController = __decorate([
    (0, common_1.Controller)('children'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [children_service_1.ChildrenService,
        child_statement_service_1.ChildStatementService])
], ChildrenController);
let ExpenseChildrenController = class ExpenseChildrenController {
    constructor(childrenService) {
        this.childrenService = childrenService;
    }
    setExpenseChildren(req, id, dto) {
        return this.childrenService.setExpenseChildren(req.accountId, req.user.id, id, dto);
    }
    async setItemChild(req, expenseId, itemId, dto) {
        await this.childrenService.setItemChild(req.accountId, req.user.id, expenseId, itemId, dto.childId);
    }
};
exports.ExpenseChildrenController = ExpenseChildrenController;
__decorate([
    (0, common_1.Put)(':id/children'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetExpenseChildrenDto]),
    __metadata("design:returntype", void 0)
], ExpenseChildrenController.prototype, "setExpenseChildren", null);
__decorate([
    (0, common_1.Patch)(':expenseId/items/:itemId/child'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Param)('itemId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.SetItemChildDto]),
    __metadata("design:returntype", Promise)
], ExpenseChildrenController.prototype, "setItemChild", null);
exports.ExpenseChildrenController = ExpenseChildrenController = __decorate([
    (0, common_1.Controller)('expenses'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [children_service_1.ChildrenService])
], ExpenseChildrenController);
//# sourceMappingURL=children.controller.js.map