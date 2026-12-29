import { Global, Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { TelegramBotService } from './telegram-bot.service';
import { TelegramBotController } from './telegram-bot.controller';
import { TelegramLinkService } from './telegram-link.service';
import { CommandHandler } from './handlers/command.handler';
import { ExpenseHandler } from './handlers/expense.handler';
import { IncomeHandler } from './handlers/income.handler';
import { ChatHandler } from './handlers/chat.handler';
import { VoiceHandler } from './handlers/voice.handler';
import { PhotoHandler } from './handlers/photo.handler';
import { CategoryHandler } from './handlers/category.handler';
import { PurchaseRequestHandler } from './handlers/purchase-request.handler';
import { CategorizeHandler } from './handlers/categorize.handler';
import { GroupHandler } from './handlers/group.handler';
import { StatsHandler } from './handlers/stats.handler';
import { ChartDigestHandler } from './handlers/chart-digest.handler';
import { TelegramChartSender } from './charts/telegram-chart.sender';
import { ChartsModule } from '../charts/charts.module';
import { TelegramDigestSender } from './digest/telegram-digest.sender';
import { AiModule } from '../ai/ai.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { IncomesModule } from '../incomes/incomes.module';
import { CategoriesModule } from '../categories/categories.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { PurchaseRequestsModule } from '../purchase-requests/purchase-requests.module';
import { ShoppingListModule } from '../shopping-list/shopping-list.module';
import { GroupsModule } from '../groups/groups.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { BotReceiptFuelService } from '../../common/bot-receipt-fuel';
import { BotReceiptUtilityService } from '../../common/bot-receipt-utility';
import { InstallmentsModule } from '../installments/installments.module';
import { UtilitiesModule } from '../utilities/utilities.module';
import { BotAccountMoveService } from '../../common/bot-account-move';
import { AccountMoveHandler } from './handlers/account-move.handler';

@Global()
@Module({
  imports: [
    AiModule,
    ExpensesModule,
    IncomesModule,
    CategoriesModule,
    SubscriptionsModule,
    PurchaseRequestsModule,
    ShoppingListModule,
    GroupsModule, // GroupBotService: the /group command (ABA-658)
    VehiclesModule, // "Add to fuel log" after a fuel receipt (ABA-830)
    UtilitiesModule, // a bill's consumption, read and saved with the expense
    InstallmentsModule, // a supplier's schedule becomes a payment plan
    ChartsModule, // /stats chart picker + the ChartSender registry
  ],
  controllers: [TelegramBotController],
  providers: [
    TelegramService,
    TelegramBotService,
    TelegramLinkService,
    CommandHandler,
    ExpenseHandler,
    IncomeHandler,
    ChatHandler,
    VoiceHandler,
    PhotoHandler,
    CategoryHandler,
    PurchaseRequestHandler,
    CategorizeHandler,
    GroupHandler,
    StatsHandler,
    ChartDigestHandler,
    TelegramDigestSender,
    TelegramChartSender,
    BotReceiptFuelService,
    BotReceiptUtilityService,
    BotAccountMoveService,
    AccountMoveHandler,
  ],
  exports: [TelegramService, TelegramLinkService, TelegramBotService],
})
export class TelegramModule {}
