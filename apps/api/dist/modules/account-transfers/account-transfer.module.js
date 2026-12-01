"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountTransferModule = void 0;
const common_1 = require("@nestjs/common");
const account_transfer_controller_1 = require("./account-transfer.controller");
const account_transfer_service_1 = require("./account-transfer.service");
let AccountTransferModule = class AccountTransferModule {
};
exports.AccountTransferModule = AccountTransferModule;
exports.AccountTransferModule = AccountTransferModule = __decorate([
    (0, common_1.Module)({
        controllers: [account_transfer_controller_1.AccountTransferController],
        providers: [account_transfer_service_1.AccountTransferService],
        exports: [account_transfer_service_1.AccountTransferService],
    })
], AccountTransferModule);
//# sourceMappingURL=account-transfer.module.js.map