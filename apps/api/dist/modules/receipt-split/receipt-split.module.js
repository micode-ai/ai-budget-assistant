"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptSplitModule = void 0;
const common_1 = require("@nestjs/common");
const receipt_split_controller_1 = require("./receipt-split.controller");
const guest_controller_1 = require("./guest.controller");
const receipt_split_service_1 = require("./receipt-split.service");
const receipt_split_guest_service_1 = require("./receipt-split-guest.service");
const debts_module_1 = require("../debts/debts.module");
let ReceiptSplitModule = class ReceiptSplitModule {
};
exports.ReceiptSplitModule = ReceiptSplitModule;
exports.ReceiptSplitModule = ReceiptSplitModule = __decorate([
    (0, common_1.Module)({
        imports: [debts_module_1.DebtsModule],
        controllers: [receipt_split_controller_1.ReceiptSplitController, guest_controller_1.GuestController],
        providers: [receipt_split_service_1.ReceiptSplitService, receipt_split_guest_service_1.ReceiptSplitGuestService],
        exports: [receipt_split_service_1.ReceiptSplitService],
    })
], ReceiptSplitModule);
//# sourceMappingURL=receipt-split.module.js.map