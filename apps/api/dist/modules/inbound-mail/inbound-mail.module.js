"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InboundMailModule = void 0;
const common_1 = require("@nestjs/common");
const ai_module_1 = require("../ai/ai.module");
const expenses_module_1 = require("../expenses/expenses.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const inbound_mail_controller_1 = require("./inbound-mail.controller");
const inbound_mail_internal_controller_1 = require("./inbound-mail-internal.controller");
const inbound_mail_address_service_1 = require("./inbound-mail-address.service");
const inbound_receipt_service_1 = require("./inbound-receipt.service");
const inbound_receipt_processor_service_1 = require("./inbound-receipt-processor.service");
const inbound_mail_cron_1 = require("./inbound-mail.cron");
const inbound_mail_enabled_guard_1 = require("./guards/inbound-mail-enabled.guard");
const internal_secret_guard_1 = require("./guards/internal-secret.guard");
let InboundMailModule = class InboundMailModule {
};
exports.InboundMailModule = InboundMailModule;
exports.InboundMailModule = InboundMailModule = __decorate([
    (0, common_1.Module)({
        imports: [ai_module_1.AiModule, expenses_module_1.ExpensesModule, subscriptions_module_1.SubscriptionsModule],
        controllers: [inbound_mail_controller_1.InboundMailController, inbound_mail_internal_controller_1.InboundMailInternalController],
        providers: [
            inbound_mail_address_service_1.InboundMailAddressService,
            inbound_receipt_service_1.InboundReceiptService,
            inbound_receipt_processor_service_1.InboundReceiptProcessorService,
            inbound_mail_cron_1.InboundMailCron,
            inbound_mail_enabled_guard_1.InboundMailEnabledGuard,
            internal_secret_guard_1.InternalSecretGuard,
        ],
    })
], InboundMailModule);
//# sourceMappingURL=inbound-mail.module.js.map