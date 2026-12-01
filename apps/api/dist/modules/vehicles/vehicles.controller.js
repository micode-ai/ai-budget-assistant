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
exports.VehiclesController = void 0;
const common_1 = require("@nestjs/common");
const vehicles_service_1 = require("./vehicles.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const vehicle_history_util_1 = require("./vehicle-history.util");
let VehiclesController = class VehiclesController {
    constructor(vehicles) {
        this.vehicles = vehicles;
    }
    findAll(req) {
        return this.vehicles.findAll(req.accountId);
    }
    create(req, dto) {
        return this.vehicles.create(req.accountId, req.user.id, dto);
    }
    fuelLogForExpense(req, expenseId) {
        return this.vehicles.findFuelLogForExpense(req.accountId, expenseId);
    }
    removeCost(req, expenseId) {
        return this.vehicles.removeCost(req.accountId, expenseId);
    }
    removeFuelLog(req, expenseId) {
        return this.vehicles.removeFuelLog(req.accountId, expenseId);
    }
    update(req, id, dto) {
        return this.vehicles.update(req.accountId, id, dto);
    }
    move(req, id, dto) {
        return this.vehicles.move(req.accountId, req.user.id, id, dto);
    }
    remove(req, id) {
        return this.vehicles.remove(req.accountId, id);
    }
    stats(req, id) {
        return this.vehicles.getStats(req.accountId, id, req.user.currencyCode || 'USD');
    }
    history(req, id, monthsRaw) {
        const months = monthsRaw === undefined || monthsRaw === '' ? 12 : Number(monthsRaw);
        if (!vehicle_history_util_1.HISTORY_PERIODS.includes(months)) {
            throw new common_1.BadRequestException(`months must be one of ${vehicle_history_util_1.HISTORY_PERIODS.join(', ')}`);
        }
        return this.vehicles.getHistory(req.accountId, id, months, req.user.currencyCode || 'USD');
    }
    costs(req, id) {
        return this.vehicles.listCosts(req.accountId, id);
    }
    setCostsBulk(req, id, dto) {
        return this.vehicles.setCostsBulk(req.accountId, id, dto);
    }
    setCost(req, id, expenseId, dto) {
        return this.vehicles.setCost(req.accountId, id, expenseId, dto);
    }
    categoryRules(req, id) {
        return this.vehicles.getCategoryRules(req.accountId, id);
    }
    setCategoryRules(req, id, dto) {
        return this.vehicles.setCategoryRules(req.accountId, id, dto);
    }
    fuelLogs(req, id) {
        return this.vehicles.listFuelLogs(req.accountId, id);
    }
    upsertFuelLog(req, id, expenseId, dto) {
        return this.vehicles.upsertFuelLog(req.accountId, id, expenseId, dto);
    }
};
exports.VehiclesController = VehiclesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateVehicleDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('fuel-logs/:expenseId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "fuelLogForExpense", null);
__decorate([
    (0, common_1.Delete)('costs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "removeCost", null);
__decorate([
    (0, common_1.Delete)('fuel-logs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('expenseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "removeFuelLog", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateVehicleDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/move'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.MoveVehicleDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "move", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "remove", null);
__decorate([
    (0, common_1.Get)(':id/stats'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)(':id/history'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('months')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "history", null);
__decorate([
    (0, common_1.Get)(':id/costs'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "costs", null);
__decorate([
    (0, common_1.Post)(':id/costs/bulk'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.BulkVehicleCostDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "setCostsBulk", null);
__decorate([
    (0, common_1.Put)(':id/costs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('expenseId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.SetVehicleCostDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "setCost", null);
__decorate([
    (0, common_1.Get)(':id/category-rules'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "categoryRules", null);
__decorate([
    (0, common_1.Put)(':id/category-rules'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.SetVehicleCategoryRulesDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "setCategoryRules", null);
__decorate([
    (0, common_1.Get)(':id/fuel-logs'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "fuelLogs", null);
__decorate([
    (0, common_1.Put)(':id/fuel-logs/:expenseId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('expenseId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dto_1.UpsertFuelLogDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "upsertFuelLog", null);
exports.VehiclesController = VehiclesController = __decorate([
    (0, common_1.Controller)('vehicles'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [vehicles_service_1.VehiclesService])
], VehiclesController);
//# sourceMappingURL=vehicles.controller.js.map