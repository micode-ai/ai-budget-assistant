"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShoppingListModule = void 0;
const common_1 = require("@nestjs/common");
const shopping_list_controller_1 = require("./shopping-list.controller");
const shopping_list_guest_controller_1 = require("./shopping-list-guest.controller");
const shopping_list_service_1 = require("./shopping-list.service");
const shopping_list_template_service_1 = require("./shopping-list-template.service");
const shopping_reminder_cron_1 = require("./shopping-reminder.cron");
const shopping_notification_ledger_service_1 = require("./shopping-notification-ledger.service");
let ShoppingListModule = class ShoppingListModule {
};
exports.ShoppingListModule = ShoppingListModule;
exports.ShoppingListModule = ShoppingListModule = __decorate([
    (0, common_1.Module)({
        controllers: [shopping_list_controller_1.ShoppingListController, shopping_list_guest_controller_1.ShoppingListGuestController],
        providers: [
            shopping_list_service_1.ShoppingListService,
            shopping_list_template_service_1.ShoppingListTemplateService,
            shopping_reminder_cron_1.ShoppingReminderCron,
            shopping_notification_ledger_service_1.ShoppingNotificationLedger,
        ],
        exports: [shopping_list_service_1.ShoppingListService, shopping_list_template_service_1.ShoppingListTemplateService],
    })
], ShoppingListModule);
//# sourceMappingURL=shopping-list.module.js.map