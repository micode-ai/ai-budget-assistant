import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { SlackLinkService } from './slack-link.service';
import { SlackClientService } from './slack-client.service';
import { SlackBotService } from './slack-bot.service';
import { SlackBotController } from './slack-bot.controller';
import { SlackInstallationService } from './slack-installation.service';
import { SlackOAuthService } from './slack-oauth.service';
import { SlackOAuthController } from './slack-oauth.controller';
import { CommandHandler } from './handlers/command.handler';
import { ChatHandler } from './handlers/chat.handler';
import { ExpenseHandler } from './handlers/expense.handler';
import { IncomeHandler } from './handlers/income.handler';
import { CategoryHandler } from './handlers/category.handler';
import { VoiceHandler } from './handlers/voice.handler';
import { PhotoHandler } from './handlers/photo.handler';
import { CategorizeHandler } from './handlers/categorize.handler';
import { GroupHandler } from './handlers/group.handler';
import { StatsHandler } from './handlers/stats.handler';
import { SlackChartSender } from './charts/slack-chart.sender';
import { SlackDigestSender } from './digest/slack-digest.sender';
import { AiModule } from '../ai/ai.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { IncomesModule } from '../incomes/incomes.module';
import { CategoriesModule } from '../categories/categories.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ShoppingListModule } from '../shopping-list/shopping-list.module';
import { GroupsModule } from '../groups/groups.module';
import { ChartsModule } from '../charts/charts.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { BotReceiptFuelService } from '../../common/bot-receipt-fuel';
import { BotAccountMoveService } from '../../common/bot-account-move';
import { AccountMoveHandler } from './handlers/account-move.handler';
import { SLACK_REDIS } from './types';

@Global()
@Module({
  imports: [
    AiModule,
    ExpensesModule,
    IncomesModule,
    CategoriesModule,
    SubscriptionsModule,
    ShoppingListModule,
    GroupsModule, // GroupBotService: the `group` command (ABA-658)
    ChartsModule, // `stats` charts
    VehiclesModule, // "Add to fuel log" after a fuel receipt (ABA-830)
  ],
  controllers: [SlackBotController, SlackOAuthController],
  providers: [
    SlackLinkService,
    SlackInstallationService,
    SlackOAuthService,
    SlackClientService,
    SlackBotService,
    CommandHandler,
    ChatHandler,
    ExpenseHandler,
    IncomeHandler,
    CategoryHandler,
    VoiceHandler,
    PhotoHandler,
    CategorizeHandler,
    GroupHandler,
    StatsHandler,
    SlackChartSender,
    SlackDigestSender,
    BotReceiptFuelService,
    BotAccountMoveService,
    AccountMoveHandler,
    {
      provide: SLACK_REDIS,
      useFactory: (config: ConfigService) =>
        new Redis(config.get<string>('REDIS_URL') || 'redis://localhost:6379'),
      inject: [ConfigService],
    },
  ],
  exports: [SlackLinkService, SlackInstallationService, SlackClientService, SlackBotService, SLACK_REDIS],
})
export class SlackModule {}
