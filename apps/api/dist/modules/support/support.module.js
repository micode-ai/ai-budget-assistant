"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportModule = void 0;
const common_1 = require("@nestjs/common");
const admin_module_1 = require("../admin/admin.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const support_controller_1 = require("./support.controller");
const support_admin_controller_1 = require("./support-admin.controller");
const support_admin_service_1 = require("./support-admin.service");
const admin_guard_1 = require("../admin/admin.guard");
const support_service_1 = require("./support.service");
const support_translation_service_1 = require("./support-translation.service");
const support_email_service_1 = require("./support-email.service");
const support_email_cron_1 = require("./support-email.cron");
const support_telegram_service_1 = require("./support-telegram.service");
const support_telegram_controller_1 = require("./support-telegram.controller");
const support_forwarder_1 = require("./support-forwarder");
let SupportModule = class SupportModule {
};
exports.SupportModule = SupportModule;
exports.SupportModule = SupportModule = __decorate([
    (0, common_1.Module)({
        imports: [(0, common_1.forwardRef)(() => admin_module_1.AdminModule), subscriptions_module_1.SubscriptionsModule],
        controllers: [support_controller_1.SupportController, support_admin_controller_1.SupportAdminController, support_telegram_controller_1.SupportTelegramController],
        providers: [support_service_1.SupportService, support_admin_service_1.SupportAdminService, support_translation_service_1.SupportTranslationService, support_email_service_1.SupportEmailService, support_email_cron_1.SupportEmailCron,
            admin_guard_1.AdminGuard,
            support_telegram_service_1.SupportTelegramService,
            { provide: support_forwarder_1.SUPPORT_FORWARDER, useExisting: support_telegram_service_1.SupportTelegramService },
        ],
        exports: [support_service_1.SupportService, support_admin_service_1.SupportAdminService, support_translation_service_1.SupportTranslationService],
    })
], SupportModule);
//# sourceMappingURL=support.module.js.map