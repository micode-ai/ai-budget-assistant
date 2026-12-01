"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = require("ioredis");
const whatsapp_link_service_1 = require("./whatsapp-link.service");
const whatsapp_client_service_1 = require("./whatsapp-client.service");
const whatsapp_bot_service_1 = require("./whatsapp-bot.service");
const whatsapp_bot_controller_1 = require("./whatsapp-bot.controller");
const command_handler_1 = require("./handlers/command.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const category_handler_1 = require("./handlers/category.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const purchase_request_handler_1 = require("./handlers/purchase-request.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const stats_handler_1 = require("./handlers/stats.handler");
const whatsapp_chart_sender_1 = require("./charts/whatsapp-chart.sender");
const charts_module_1 = require("../charts/charts.module");
const whatsapp_digest_sender_1 = require("./digest/whatsapp-digest.sender");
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
const types_1 = require("./types");
let WhatsAppModule = class WhatsAppModule {
};
exports.WhatsAppModule = WhatsAppModule;
exports.WhatsAppModule = WhatsAppModule = __decorate([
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
            charts_module_1.ChartsModule,
            vehicles_module_1.VehiclesModule,
        ],
        controllers: [whatsapp_bot_controller_1.WhatsAppBotController],
        providers: [
            whatsapp_link_service_1.WhatsAppLinkService,
            whatsapp_client_service_1.WhatsAppClientService,
            whatsapp_bot_service_1.WhatsAppBotService,
            command_handler_1.CommandHandler,
            chat_handler_1.ChatHandler,
            expense_handler_1.ExpenseHandler,
            income_handler_1.IncomeHandler,
            category_handler_1.CategoryHandler,
            voice_handler_1.VoiceHandler,
            photo_handler_1.PhotoHandler,
            purchase_request_handler_1.PurchaseRequestHandler,
            categorize_handler_1.CategorizeHandler,
            group_handler_1.GroupHandler,
            stats_handler_1.StatsHandler,
            whatsapp_chart_sender_1.WhatsAppChartSender,
            whatsapp_digest_sender_1.WhatsAppDigestSender,
            bot_receipt_fuel_1.BotReceiptFuelService,
            {
                provide: types_1.WA_REDIS,
                useFactory: (config) => new ioredis_1.default(config.get('REDIS_URL') || 'redis://localhost:6379'),
                inject: [config_1.ConfigService],
            },
        ],
        exports: [whatsapp_link_service_1.WhatsAppLinkService, whatsapp_client_service_1.WhatsAppClientService, whatsapp_bot_service_1.WhatsAppBotService, types_1.WA_REDIS],
    })
], WhatsAppModule);
//# sourceMappingURL=whatsapp.module.js.map