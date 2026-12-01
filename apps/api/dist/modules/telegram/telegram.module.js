"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramModule = void 0;
const common_1 = require("@nestjs/common");
const telegram_service_1 = require("./telegram.service");
const telegram_bot_service_1 = require("./telegram-bot.service");
const telegram_bot_controller_1 = require("./telegram-bot.controller");
const telegram_link_service_1 = require("./telegram-link.service");
const command_handler_1 = require("./handlers/command.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const category_handler_1 = require("./handlers/category.handler");
const purchase_request_handler_1 = require("./handlers/purchase-request.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const stats_handler_1 = require("./handlers/stats.handler");
const telegram_chart_sender_1 = require("./charts/telegram-chart.sender");
const charts_module_1 = require("../charts/charts.module");
const telegram_digest_sender_1 = require("./digest/telegram-digest.sender");
const ai_module_1 = require("../ai/ai.module");
const expenses_module_1 = require("../expenses/expenses.module");
const incomes_module_1 = require("../incomes/incomes.module");
const categories_module_1 = require("../categories/categories.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const purchase_requests_module_1 = require("../purchase-requests/purchase-requests.module");
const shopping_list_module_1 = require("../shopping-list/shopping-list.module");
const groups_module_1 = require("../groups/groups.module");
const vehicles_module_1 = require("../vehicles/vehicles.module");
const bot_receipt_fuel_1 = require("../../common/bot-receipt-fuel");
let TelegramModule = class TelegramModule {
};
exports.TelegramModule = TelegramModule;
exports.TelegramModule = TelegramModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            ai_module_1.AiModule,
            expenses_module_1.ExpensesModule,
            incomes_module_1.IncomesModule,
            categories_module_1.CategoriesModule,
            subscriptions_module_1.SubscriptionsModule,
            purchase_requests_module_1.PurchaseRequestsModule,
            shopping_list_module_1.ShoppingListModule,
            groups_module_1.GroupsModule,
            vehicles_module_1.VehiclesModule,
            charts_module_1.ChartsModule,
        ],
        controllers: [telegram_bot_controller_1.TelegramBotController],
        providers: [
            telegram_service_1.TelegramService,
            telegram_bot_service_1.TelegramBotService,
            telegram_link_service_1.TelegramLinkService,
            command_handler_1.CommandHandler,
            expense_handler_1.ExpenseHandler,
            income_handler_1.IncomeHandler,
            chat_handler_1.ChatHandler,
            voice_handler_1.VoiceHandler,
            photo_handler_1.PhotoHandler,
            category_handler_1.CategoryHandler,
            purchase_request_handler_1.PurchaseRequestHandler,
            categorize_handler_1.CategorizeHandler,
            group_handler_1.GroupHandler,
            stats_handler_1.StatsHandler,
            telegram_digest_sender_1.TelegramDigestSender,
            telegram_chart_sender_1.TelegramChartSender,
            bot_receipt_fuel_1.BotReceiptFuelService,
        ],
        exports: [telegram_service_1.TelegramService, telegram_link_service_1.TelegramLinkService, telegram_bot_service_1.TelegramBotService],
    })
], TelegramModule);
//# sourceMappingURL=telegram.module.js.map