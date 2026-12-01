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
Object.defineProperty(exports, "__esModule", { value: true });
exports.BulkVehicleCostDto = exports.SetVehicleCategoryRulesDto = exports.VehicleCategoryRuleDto = exports.SetVehicleCostDto = exports.MoveVehicleDto = exports.UpsertFuelLogDto = exports.UpdateVehicleDto = exports.CreateVehicleDto = exports.FUEL_TYPES = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const vehicle_cost_rules_util_1 = require("../vehicle-cost-rules.util");
exports.FUEL_TYPES = ['petrol', 'diesel', 'lpg', 'electric', 'hybrid', 'other'];
class CreateVehicleDto {
}
exports.CreateVehicleDto = CreateVehicleDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreateVehicleDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.FUEL_TYPES),
    __metadata("design:type", String)
], CreateVehicleDto.prototype, "fuelType", void 0);
class UpdateVehicleDto {
}
exports.UpdateVehicleDto = UpdateVehicleDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], UpdateVehicleDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.FUEL_TYPES),
    __metadata("design:type", String)
], UpdateVehicleDto.prototype, "fuelType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "nextInsuranceDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "nextInspectionDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "nextServiceDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "nextServiceOdometer", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "serviceIntervalKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Object)
], UpdateVehicleDto.prototype, "lastServiceKm", void 0);
class UpsertFuelLogDto {
}
exports.UpsertFuelLogDto = UpsertFuelLogDto;
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 3 }),
    (0, class_validator_1.Min)(0.001),
    __metadata("design:type", Number)
], UpsertFuelLogDto.prototype, "liters", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], UpsertFuelLogDto.prototype, "odometerKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpsertFuelLogDto.prototype, "isFullTank", void 0);
class MoveVehicleDto {
}
exports.MoveVehicleDto = MoveVehicleDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], MoveVehicleDto.prototype, "targetAccountId", void 0);
class SetVehicleCostDto {
}
exports.SetVehicleCostDto = SetVehicleCostDto;
__decorate([
    (0, class_validator_1.IsIn)(vehicle_cost_rules_util_1.VEHICLE_COST_KINDS),
    __metadata("design:type", String)
], SetVehicleCostDto.prototype, "kind", void 0);
class VehicleCategoryRuleDto {
}
exports.VehicleCategoryRuleDto = VehicleCategoryRuleDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], VehicleCategoryRuleDto.prototype, "categoryId", void 0);
__decorate([
    (0, class_validator_1.IsIn)(vehicle_cost_rules_util_1.VEHICLE_COST_KINDS),
    __metadata("design:type", String)
], VehicleCategoryRuleDto.prototype, "kind", void 0);
class SetVehicleCategoryRulesDto {
}
exports.SetVehicleCategoryRulesDto = SetVehicleCategoryRulesDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(30),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => VehicleCategoryRuleDto),
    __metadata("design:type", Array)
], SetVehicleCategoryRulesDto.prototype, "rules", void 0);
class BulkVehicleCostDto {
}
exports.BulkVehicleCostDto = BulkVehicleCostDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(500),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], BulkVehicleCostDto.prototype, "expenseIds", void 0);
__decorate([
    (0, class_validator_1.IsIn)(vehicle_cost_rules_util_1.VEHICLE_COST_KINDS),
    __metadata("design:type", String)
], BulkVehicleCostDto.prototype, "kind", void 0);
//# sourceMappingURL=index.js.map