"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = require("ioredis");
const slack_link_service_1 = require("./slack-link.service");
const slack_client_service_1 = require("./slack-client.service");
const slack_bot_service_1 = require("./slack-bot.service");
const slack_bot_controller_1 = require("./slack-bot.controller");
const slack_installation_service_1 = require("./slack-installation.service");
const slack_oauth_service_1 = require("./slack-oauth.service");
const slack_oauth_controller_1 = require("./slack-oauth.controller");
const command_handler_1 = require("./handlers/command.handler");
const chat_handler_1 = require("./handlers/chat.handler");
const expense_handler_1 = require("./handlers/expense.handler");
const income_handler_1 = require("./handlers/income.handler");
const category_handler_1 = require("./handlers/category.handler");
const voice_handler_1 = require("./handlers/voice.handler");
const photo_handler_1 = require("./handlers/photo.handler");
const categorize_handler_1 = require("./handlers/categorize.handler");
const group_handler_1 = require("./handlers/group.handler");
const stats_handler_1 = require("./handlers/stats.handler");
const slack_chart_sender_1 = require("./charts/slack-chart.sender");
const slack_digest_sender_1 = require("./digest/slack-digest.sender");
const ai_module_1 = require("../ai/ai.module");
const expenses_module_1 = require("../expenses/expenses.module");
const incomes_module_1 = require("../incomes/incomes.module");
const categories_module_1 = require("../categories/categories.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const shopping_list_module_1 = require("../shopping-list/shopping-list.module");
const groups_module_1 = require("../groups/groups.module");
const charts_module_1 = require("../charts/charts.module");
const vehicles_module_1 = require("../vehicles/vehicles.module");
const bot_receipt_fuel_1 = require("../../common/bot-receipt-fuel");
const types_1 = require("./types");
let SlackModule = class SlackModule {
};
exports.SlackModule = SlackModule;
exports.SlackModule = SlackModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            ai_module_1.AiModule,
            expenses_module_1.ExpensesModule,
            incomes_module_1.IncomesModule,
            categories_module_1.CategoriesModule,
            subscriptions_module_1.SubscriptionsModule,
            shopping_list_module_1.ShoppingListModule,
            groups_module_1.GroupsModule,
            charts_module_1.ChartsModule,
            vehicles_module_1.VehiclesModule,
        ],
        controllers: [slack_bot_controller_1.SlackBotController, slack_oauth_controller_1.SlackOAuthController],
        providers: [
            slack_link_service_1.SlackLinkService,
            slack_installation_service_1.SlackInstallationService,
            slack_oauth_service_1.SlackOAuthService,
            slack_client_service_1.SlackClientService,
            slack_bot_service_1.SlackBotService,
            command_handler_1.CommandHandler,
            chat_handler_1.ChatHandler,
            expense_handler_1.ExpenseHandler,
            income_handler_1.IncomeHandler,
            category_handler_1.CategoryHandler,
            voice_handler_1.VoiceHandler,
            photo_handler_1.PhotoHandler,
            categorize_handler_1.CategorizeHandler,
            group_handler_1.GroupHandler,
            stats_handler_1.StatsHandler,
            slack_chart_sender_1.SlackChartSender,
            slack_digest_sender_1.SlackDigestSender,
            bot_receipt_fuel_1.BotReceiptFuelService,
            {
                provide: types_1.SLACK_REDIS,
                useFactory: (config) => new ioredis_1.default(config.get('REDIS_URL') || 'redis://localhost:6379'),
                inject: [config_1.ConfigService],
            },
        ],
        exports: [slack_link_service_1.SlackLinkService, slack_installation_service_1.SlackInstallationService, slack_client_service_1.SlackClientService, slack_bot_service_1.SlackBotService, types_1.SLACK_REDIS],
    })
], SlackModule);
//# sourceMappingURL=slack.module.js.map