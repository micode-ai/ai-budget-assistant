"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunityPriceModule = void 0;
const common_1 = require("@nestjs/common");
const community_price_service_1 = require("./community-price.service");
const community_price_controller_1 = require("./community-price.controller");
const community_receipt_seen_prune_cron_1 = require("./community-receipt-seen-prune.cron");
const geocoding_module_1 = require("../ai/geocoding.module");
let CommunityPriceModule = class CommunityPriceModule {
};
exports.CommunityPriceModule = CommunityPriceModule;
exports.CommunityPriceModule = CommunityPriceModule = __decorate([
    (0, common_1.Module)({
        imports: [geocoding_module_1.GeocodingModule],
        controllers: [community_price_controller_1.CommunityPriceController],
        providers: [community_price_service_1.CommunityPriceService, community_receipt_seen_prune_cron_1.CommunityReceiptSeenPruneCron],
        exports: [community_price_service_1.CommunityPriceService],
    })
], CommunityPriceModule);
//# sourceMappingURL=community-price.module.js.map