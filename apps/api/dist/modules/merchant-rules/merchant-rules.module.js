"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MerchantRulesModule = void 0;
const common_1 = require("@nestjs/common");
const merchant_rules_controller_1 = require("./merchant-rules.controller");
const merchant_rules_service_1 = require("./merchant-rules.service");
const product_rules_service_1 = require("./product-rules.service");
let MerchantRulesModule = class MerchantRulesModule {
};
exports.MerchantRulesModule = MerchantRulesModule;
exports.MerchantRulesModule = MerchantRulesModule = __decorate([
    (0, common_1.Module)({
        controllers: [merchant_rules_controller_1.MerchantRulesController],
        providers: [merchant_rules_service_1.MerchantRulesService, product_rules_service_1.ProductRulesService],
        exports: [merchant_rules_service_1.MerchantRulesService, product_rules_service_1.ProductRulesService],
    })
], MerchantRulesModule);
//# sourceMappingURL=merchant-rules.module.js.map