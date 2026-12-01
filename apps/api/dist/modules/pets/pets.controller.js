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
exports.PetsController = void 0;
const common_1 = require("@nestjs/common");
const pets_service_1 = require("./pets.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const pet_history_util_1 = require("./pet-history.util");
let PetsController = class PetsController {
    constructor(pets) {
        this.pets = pets;
    }
    findAll(req) {
        return this.pets.findAll(req.accountId);
    }
    create(req, dto) {
        return this.pets.create(req.accountId, req.user.id, dto);
    }
    costForExpense(req, expenseId) {
        return this.pets.findCostForExpense(req.accountId, expenseId);
    }
    removeCost(req, expenseId) {
        return this.pets.removeCost(req.accountId, expenseId);
    }
    update(req, id, dto) {
        return this.pets.update(req.accountId, id, dto);
    }
    remove(req, id) {
        return this.pets.remove(req.accountId, id);
    }
    history(req, id, monthsRaw) {
        const months = monthsRaw === undefined || monthsRaw === '' ? 12 : Number(monthsRaw);
        if (!pet_history_util_1.PET_HISTORY_PERIODS.includes(months)) {
            throw new common_1.BadRequestException(`months must be one of ${pet_history_util_1.PET_HISTORY_PERIODS.join(', ')}`);
        }
        return this.pets.getHistory(req.accountId, id, months, req.user.currencyCode || 'USD');
    }
    categoryRules(req, id) {
        return this.pets.getCategoryRules(req.accountId, id);
    }
    costs(req, id) {
        return this.pets.listCosts(req.accountId, id);
    }
    setCostsBulk(req, id, dto) {
        return this.pets.setCostsBulk(req.accountId, id, dto);
    }
    setCost(req, id, expenseId, dto) {
        return this.pets.setCost(req.accountId, id, expenseId, dto);
    }
};
exports.PetsController = PetsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreatePetDto]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('costs/:expenseId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "costForExpense", null);
__decorate([
    (0, common_1.Delete)('costs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "removeCost", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdatePetDto]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "remove", null);
__decorate([
    (0, common_1.Get)(':id/history'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('months')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "history", null);
__decorate([
    (0, common_1.Get)(':id/category-rules'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "categoryRules", null);
__decorate([
    (0, common_1.Get)(':id/costs'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "costs", null);
__decorate([
    (0, common_1.Post)(':id/costs/bulk'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.BulkPetCostDto]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "setCostsBulk", null);
__decorate([
    (0, common_1.Put)(':id/costs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('expenseId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.SetPetCostDto]),
    __metadata("design:returntype", void 0)
], PetsController.prototype, "setCost", null);
exports.PetsController = PetsController = __decorate([
    (0, common_1.Controller)('pets'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [pets_service_1.PetsService])
], PetsController);
//# sourceMappingURL=pets.controller.js.map