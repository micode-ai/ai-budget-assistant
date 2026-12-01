"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramChartSender = void 0;
const common_1 = require("@nestjs/common");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const telegram_bot_service_1 = require("../telegram-bot.service");
const telegram_keyboard_1 = require("./telegram-keyboard");
let TelegramChartSender = class TelegramChartSender {
    constructor(registry, botService) {
        this.registry = registry;
        this.botService = botService;
        this.channel = 'telegram';
    }
    onModuleInit() {
        this.registry.register(this);
    }
    async sendChart(target, png, caption, buttons) {
        await this.botService.sendChartPhoto(target, png, caption, (0, telegram_keyboard_1.toTelegramKeyboard)(buttons));
    }
    async sendText(target, text) {
        await this.botService.sendChartText(target, text);
    }
};
exports.TelegramChartSender = TelegramChartSender;
exports.TelegramChartSender = TelegramChartSender = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_sender_registry_1.ChartSenderRegistry,
        telegram_bot_service_1.TelegramBotService])
], TelegramChartSender);
//# sourceMappingURL=telegram-chart.sender.js.map