"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupsModule = void 0;
const common_1 = require("@nestjs/common");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const groups_controller_1 = require("./groups.controller");
const groups_service_1 = require("./groups.service");
const group_guest_controller_1 = require("./group-guest.controller");
const group_guest_service_1 = require("./group-guest.service");
const group_member_guard_1 = require("./guards/group-member.guard");
const group_owner_guard_1 = require("./guards/group-owner.guard");
const group_active_guard_1 = require("./guards/group-active.guard");
const group_ownership_service_1 = require("./group-ownership.service");
const group_reminder_cron_1 = require("./group-reminder.cron");
const group_items_service_1 = require("./group-items.service");
const group_merge_service_1 = require("./group-merge.service");
const group_bot_service_1 = require("./group-bot.service");
const group_budget_mirror_module_1 = require("./group-budget-mirror.module");
const group_budget_mirror_controller_1 = require("./group-budget-mirror.controller");
let GroupsModule = class GroupsModule {
};
exports.GroupsModule = GroupsModule;
exports.GroupsModule = GroupsModule = __decorate([
    (0, common_1.Module)({
        imports: [currency_exchange_module_1.CurrencyExchangeModule, group_budget_mirror_module_1.GroupBudgetMirrorModule],
        controllers: [groups_controller_1.GroupsController, group_guest_controller_1.GroupGuestController, group_budget_mirror_controller_1.GroupBudgetMirrorController],
        providers: [groups_service_1.GroupsService, group_items_service_1.GroupItemsService, group_merge_service_1.GroupMergeService, group_bot_service_1.GroupBotService, group_guest_service_1.GroupGuestService, group_ownership_service_1.GroupOwnershipService, group_reminder_cron_1.GroupReminderCron, group_member_guard_1.GroupMemberGuard, group_owner_guard_1.GroupOwnerGuard, group_active_guard_1.GroupActiveGuard],
        exports: [groups_service_1.GroupsService, group_ownership_service_1.GroupOwnershipService, group_bot_service_1.GroupBotService],
    })
], GroupsModule);
//# sourceMappingURL=groups.module.js.map