"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MerchantCapsModule = void 0;
const common_1 = require("@nestjs/common");
const merchant_caps_controller_1 = require("./merchant-caps.controller");
const merchant_caps_service_1 = require("./merchant-caps.service");
let MerchantCapsModule = class MerchantCapsModule {
};
exports.MerchantCapsModule = MerchantCapsModule;
exports.MerchantCapsModule = MerchantCapsModule = __decorate([
    (0, common_1.Module)({
        controllers: [merchant_caps_controller_1.MerchantCapsController],
        providers: [merchant_caps_service_1.MerchantCapsService],
        exports: [merchant_caps_service_1.MerchantCapsService],
    })
], MerchantCapsModule);
//# sourceMappingURL=merchant-caps.module.js.map