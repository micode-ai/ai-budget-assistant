import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { WhisperService } from './services/whisper.service';
import { ChatService } from './services/chat.service';
import { CategorizationService } from './services/categorization.service';
import { OcrService } from './services/ocr.service';
import { PriceTagService } from './services/price-tag.service';
import { ReceiptFinalizerService } from './services/receipt-finalizer.service';
import { ReceiptPdfService } from './services/receipt-pdf.service';
import { GeocodingModule } from './geocoding.module';
import { CommunityPriceModule } from '../community-prices/community-price.module';
import { TagSuggestionService } from './services/tag-suggestion.service';
import { ProjectSuggestionService } from './services/project-suggestion.service';
import { ReceiptCategorySplitService } from './services/receipt-category-split.service';
import { CategorizeSuggestionsService } from './services/categorize-suggestions.service';
import { CategorizeIncomeSuggestionsService } from './services/categorize-income-suggestions.service';
import { CategorizeBotService } from './services/categorize-bot.service';
import { GoalPlannerService } from './services/goal-planner.service';
import { UserContextBuilder } from './services/user-context-builder.service';
import { ChatPinnedQuestionsService } from './services/chat-pinned-questions.service';
import { ChatFeedbackService } from './services/chat-feedback.service';
import { ChatConversationService } from './services/chat-conversation.service';
import { ChatActionLifecycleService } from './services/chat-action-lifecycle.service';
import { ChatActionRecorderService } from './services/chat-action-recorder.service';
import { AiToolsService } from './services/ai-tools.service';
import { AiExpenseToolsService } from './services/ai-expense-tools.service';
import { AiBudgetToolsService } from './services/ai-budget-tools.service';
import { AiDebtGoalToolsService } from './services/ai-debt-goal-tools.service';
import { AiShoppingToolsService } from './services/ai-shopping-tools.service';
import { AiHelpToolsService } from './services/ai-help-tools.service';
import { AiChartToolsService } from './services/ai-chart-tools.service';
import { AiReceiptToolsService } from './services/ai-receipt-tools.service';
import { ReceiptAttachmentService } from './services/receipt-attachment.service';
import { AiUtilityToolsService } from './services/ai-utility-tools.service';
import { UtilitiesModule } from '../utilities/utilities.module';
import { AiUndoToolsService } from './services/ai-undo-tools.service';
import { PromptBuilder } from './services/prompt-builder.service';
import { SemanticFilterModule } from './semantic-filter/semantic-filter.module';
import { EmbeddingModule } from './embedding.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { IncomesModule } from '../incomes/incomes.module';
import { BudgetsModule } from '../budgets/budgets.module';
import { CategoriesModule } from '../categories/categories.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { DebtsModule } from '../debts/debts.module';
import { AccountsModule } from '../accounts/accounts.module';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';
import { InsightsModule } from '../insights/insights.module';
import { ShoppingListModule } from '../shopping-list/shopping-list.module';
import { PriceHistoryModule } from '../price-history/price-history.module';
import { MerchantRulesModule } from '../merchant-rules/merchant-rules.module';
import { ChartsModule } from '../charts/charts.module';
import { AdminGuard } from '../admin/admin.guard';
import { ReceiptRescanService } from './services/receipt-rescan.service';
import { ReceiptRescanAdminController } from './receipt-rescan.admin.controller';

@Module({
  imports: [SemanticFilterModule, EmbeddingModule, SubscriptionsModule, ExpensesModule, IncomesModule, BudgetsModule, CategoriesModule, AnalyticsModule, DebtsModule, AccountsModule, CurrencyExchangeModule, InsightsModule, ShoppingListModule, PriceHistoryModule, MerchantRulesModule, GeocodingModule, CommunityPriceModule, ChartsModule, UtilitiesModule],
  controllers: [AiController, ReceiptRescanAdminController],
  providers: [
    WhisperService,
    ChatService,
    CategorizationService,
    OcrService,
    PriceTagService,
    ReceiptFinalizerService,
    ReceiptPdfService,
    TagSuggestionService,
    ProjectSuggestionService,
    ReceiptCategorySplitService,
    CategorizeSuggestionsService,
    CategorizeIncomeSuggestionsService,
    CategorizeBotService,
    GoalPlannerService,
    UserContextBuilder,
    ChatConversationService,
    ChatPinnedQuestionsService,
    ChatFeedbackService,
    ChatActionLifecycleService,
    ChatActionRecorderService,
    AiToolsService,
    AiExpenseToolsService,
    AiBudgetToolsService,
    AiDebtGoalToolsService,
    AiShoppingToolsService,
    AiHelpToolsService,
    AiChartToolsService,
    AiReceiptToolsService,
    ReceiptAttachmentService,
    AiUndoToolsService,
    AiUtilityToolsService,
    PromptBuilder,
    ReceiptRescanService,
    AdminGuard,
  ],
  exports: [
    WhisperService,
    ChatService,
    CategorizationService,
    OcrService,
    TagSuggestionService,
    ProjectSuggestionService,
    ReceiptCategorySplitService,
    GoalPlannerService,
    CategorizeBotService,
    ChatActionRecorderService,
    ReceiptAttachmentService,
  ],
})
export class AiModule {}
