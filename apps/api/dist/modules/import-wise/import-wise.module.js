"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportWiseModule = void 0;
const common_1 = require("@nestjs/common");
const import_batches_module_1 = require("../import-batches/import-batches.module");
const anomaly_module_1 = require("../anomaly/anomaly.module");
const merchant_rules_module_1 = require("../merchant-rules/merchant-rules.module");
const group_budget_mirror_module_1 = require("../groups/group-budget-mirror.module");
const import_wise_controller_1 = require("./import-wise.controller");
const import_wise_service_1 = require("./import-wise.service");
let ImportWiseModule = class ImportWiseModule {
};
exports.ImportWiseModule = ImportWiseModule;
exports.ImportWiseModule = ImportWiseModule = __decorate([
    (0, common_1.Module)({
        imports: [import_batches_module_1.ImportBatchesModule, anomaly_module_1.AnomalyModule, merchant_rules_module_1.MerchantRulesModule, group_budget_mirror_module_1.GroupBudgetMirrorModule],
        controllers: [import_wise_controller_1.ImportWiseController],
        providers: [import_wise_service_1.ImportWiseService],
    })
], ImportWiseModule);
//# sourceMappingURL=import-wise.module.js.map