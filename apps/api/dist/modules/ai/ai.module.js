"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiModule = void 0;
const common_1 = require("@nestjs/common");
const ai_controller_1 = require("./ai.controller");
const whisper_service_1 = require("./services/whisper.service");
const chat_service_1 = require("./services/chat.service");
const categorization_service_1 = require("./services/categorization.service");
const ocr_service_1 = require("./services/ocr.service");
const price_tag_service_1 = require("./services/price-tag.service");
const receipt_finalizer_service_1 = require("./services/receipt-finalizer.service");
const receipt_pdf_service_1 = require("./services/receipt-pdf.service");
const geocoding_module_1 = require("./geocoding.module");
const community_price_module_1 = require("../community-prices/community-price.module");
const tag_suggestion_service_1 = require("./services/tag-suggestion.service");
const project_suggestion_service_1 = require("./services/project-suggestion.service");
const receipt_category_split_service_1 = require("./services/receipt-category-split.service");
const categorize_suggestions_service_1 = require("./services/categorize-suggestions.service");
const categorize_income_suggestions_service_1 = require("./services/categorize-income-suggestions.service");
const categorize_bot_service_1 = require("./services/categorize-bot.service");
const goal_planner_service_1 = require("./services/goal-planner.service");
const user_context_builder_service_1 = require("./services/user-context-builder.service");
const chat_conversation_service_1 = require("./services/chat-conversation.service");
const chat_action_lifecycle_service_1 = require("./services/chat-action-lifecycle.service");
const chat_action_recorder_service_1 = require("./services/chat-action-recorder.service");
const ai_tools_service_1 = require("./services/ai-tools.service");
const ai_expense_tools_service_1 = require("./services/ai-expense-tools.service");
const ai_budget_tools_service_1 = require("./services/ai-budget-tools.service");
const ai_debt_goal_tools_service_1 = require("./services/ai-debt-goal-tools.service");
const ai_shopping_tools_service_1 = require("./services/ai-shopping-tools.service");
const ai_help_tools_service_1 = require("./services/ai-help-tools.service");
const ai_chart_tools_service_1 = require("./services/ai-chart-tools.service");
const ai_undo_tools_service_1 = require("./services/ai-undo-tools.service");
const prompt_builder_service_1 = require("./services/prompt-builder.service");
const embedding_module_1 = require("./embedding.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const expenses_module_1 = require("../expenses/expenses.module");
const incomes_module_1 = require("../incomes/incomes.module");
const budgets_module_1 = require("../budgets/budgets.module");
const categories_module_1 = require("../categories/categories.module");
const analytics_module_1 = require("../analytics/analytics.module");
const debts_module_1 = require("../debts/debts.module");
const accounts_module_1 = require("../accounts/accounts.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const insights_module_1 = require("../insights/insights.module");
const shopping_list_module_1 = require("../shopping-list/shopping-list.module");
const price_history_module_1 = require("../price-history/price-history.module");
const merchant_rules_module_1 = require("../merchant-rules/merchant-rules.module");
const admin_guard_1 = require("../admin/admin.guard");
const receipt_rescan_service_1 = require("./services/receipt-rescan.service");
const receipt_rescan_admin_controller_1 = require("./receipt-rescan.admin.controller");
let AiModule = class AiModule {
};
exports.AiModule = AiModule;
exports.AiModule = AiModule = __decorate([
    (0, common_1.Module)({
        imports: [embedding_module_1.EmbeddingModule, subscriptions_module_1.SubscriptionsModule, expenses_module_1.ExpensesModule, incomes_module_1.IncomesModule, budgets_module_1.BudgetsModule, categories_module_1.CategoriesModule, analytics_module_1.AnalyticsModule, debts_module_1.DebtsModule, accounts_module_1.AccountsModule, currency_exchange_module_1.CurrencyExchangeModule, insights_module_1.InsightsModule, shopping_list_module_1.ShoppingListModule, price_history_module_1.PriceHistoryModule, merchant_rules_module_1.MerchantRulesModule, geocoding_module_1.GeocodingModule, community_price_module_1.CommunityPriceModule],
        controllers: [ai_controller_1.AiController, receipt_rescan_admin_controller_1.ReceiptRescanAdminController],
        providers: [
            whisper_service_1.WhisperService,
            chat_service_1.ChatService,
            categorization_service_1.CategorizationService,
            ocr_service_1.OcrService,
            price_tag_service_1.PriceTagService,
            receipt_finalizer_service_1.ReceiptFinalizerService,
            receipt_pdf_service_1.ReceiptPdfService,
            tag_suggestion_service_1.TagSuggestionService,
            project_suggestion_service_1.ProjectSuggestionService,
            receipt_category_split_service_1.ReceiptCategorySplitService,
            categorize_suggestions_service_1.CategorizeSuggestionsService,
            categorize_income_suggestions_service_1.CategorizeIncomeSuggestionsService,
            categorize_bot_service_1.CategorizeBotService,
            goal_planner_service_1.GoalPlannerService,
            user_context_builder_service_1.UserContextBuilder,
            chat_conversation_service_1.ChatConversationService,
            chat_action_lifecycle_service_1.ChatActionLifecycleService,
            chat_action_recorder_service_1.ChatActionRecorderService,
            ai_tools_service_1.AiToolsService,
            ai_expense_tools_service_1.AiExpenseToolsService,
            ai_budget_tools_service_1.AiBudgetToolsService,
            ai_debt_goal_tools_service_1.AiDebtGoalToolsService,
            ai_shopping_tools_service_1.AiShoppingToolsService,
            ai_help_tools_service_1.AiHelpToolsService,
            ai_chart_tools_service_1.AiChartToolsService,
            ai_undo_tools_service_1.AiUndoToolsService,
            prompt_builder_service_1.PromptBuilder,
            receipt_rescan_service_1.ReceiptRescanService,
            admin_guard_1.AdminGuard,
        ],
        exports: [
            whisper_service_1.WhisperService,
            chat_service_1.ChatService,
            categorization_service_1.CategorizationService,
            ocr_service_1.OcrService,
            tag_suggestion_service_1.TagSuggestionService,
            project_suggestion_service_1.ProjectSuggestionService,
            receipt_category_split_service_1.ReceiptCategorySplitService,
            goal_planner_service_1.GoalPlannerService,
            categorize_bot_service_1.CategorizeBotService,
            chat_action_recorder_service_1.ChatActionRecorderService,
        ],
    })
], AiModule);
//# sourceMappingURL=ai.module.js.map