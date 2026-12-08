import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { WhatsAppLinkService } from './whatsapp-link.service';
import { WhatsAppClientService } from './whatsapp-client.service';
import { WhatsAppBotService } from './whatsapp-bot.service';
import { WhatsAppBotController } from './whatsapp-bot.controller';
import { CommandHandler } from './handlers/command.handler';
import { ChatHandler } from './handlers/chat.handler';
import { ExpenseHandler } from './handlers/expense.handler';
import { IncomeHandler } from './handlers/income.handler';
import { CategoryHandler } from './handlers/category.handler';
import { VoiceHandler } from './handlers/voice.handler';
import { PhotoHandler } from './handlers/photo.handler';
import { PurchaseRequestHandler } from './handlers/purchase-request.handler';
import { CategorizeHandler } from './handlers/categorize.handler';
import { GroupHandler } from './handlers/group.handler';
import { StatsHandler } from './handlers/stats.handler';
import { WhatsAppChartSender } from './charts/whatsapp-chart.sender';
import { ChartsModule } from '../charts/charts.module';
import { WhatsAppDigestSender } from './digest/whatsapp-digest.sender';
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
import { BotAccountMoveService } from '../../common/bot-account-move';
import { AccountMoveHandler } from './handlers/account-move.handler';
import { WA_REDIS } from './types';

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
    GroupsModule, // GroupBotService: the `group` command (ABA-658)
    ChartsModule, // `stats` charts
    VehiclesModule, // "Add to fuel log" after a fuel receipt (ABA-830)
  ],
  controllers: [WhatsAppBotController],
  providers: [
    WhatsAppLinkService,
    WhatsAppClientService,
    WhatsAppBotService,
    CommandHandler,
    ChatHandler,
    ExpenseHandler,
    IncomeHandler,
    CategoryHandler,
    VoiceHandler,
    PhotoHandler,
    PurchaseRequestHandler,
    CategorizeHandler,
    GroupHandler,
    StatsHandler,
    WhatsAppChartSender,
    WhatsAppDigestSender,
    BotReceiptFuelService,
    BotAccountMoveService,
    AccountMoveHandler,
    {
      provide: WA_REDIS,
      useFactory: (config: ConfigService) =>
        new Redis(config.get<string>('REDIS_URL') || 'redis://localhost:6379'),
      inject: [ConfigService],
    },
  ],
  exports: [WhatsAppLinkService, WhatsAppClientService, WhatsAppBotService, WA_REDIS],
})
export class WhatsAppModule {}
