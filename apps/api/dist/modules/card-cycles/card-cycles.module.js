"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CardCyclesModule = void 0;
const common_1 = require("@nestjs/common");
const card_cycles_controller_1 = require("./card-cycles.controller");
const card_cycles_service_1 = require("./card-cycles.service");
const card_cycle_reminder_cron_1 = require("./card-cycle-reminder.cron");
let CardCyclesModule = class CardCyclesModule {
};
exports.CardCyclesModule = CardCyclesModule;
exports.CardCyclesModule = CardCyclesModule = __decorate([
    (0, common_1.Module)({
        controllers: [card_cycles_controller_1.CardCyclesController],
        providers: [card_cycles_service_1.CardCyclesService, card_cycle_reminder_cron_1.CardCycleReminderCron],
        exports: [card_cycles_service_1.CardCyclesService],
    })
], CardCyclesModule);
//# sourceMappingURL=card-cycles.module.js.map