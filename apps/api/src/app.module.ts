import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { PrivacyContextInterceptor } from './common/privacy/privacy-context.interceptor';
import { ThrottlerModule } from '@nestjs/throttler';
import { RedisThrottlerStorage } from './common/cache/redis-throttler-storage';
import { SentryExceptionFilter } from './common/filters/sentry-exception.filter';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { IncomesModule } from './modules/incomes/incomes.module';
import { BudgetsModule } from './modules/budgets/budgets.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { SyncModule } from './modules/sync/sync.module';
import { AiModule } from './modules/ai/ai.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AppVersionsModule } from './modules/app-versions/app-versions.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { CurrencyExchangeModule } from './modules/currency-exchange/currency-exchange.module';
import { ExchangeRateAlertsModule } from './modules/exchange-rate-alerts/exchange-rate-alerts.module';
import { DatabaseModule } from './database/database.module';
import { MailModule } from './modules/mail/mail.module';
import { TelegramModule } from './modules/telegram/telegram.module';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module';
import { SlackModule } from './modules/slack/slack.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { InsightsModule } from './modules/insights/insights.module';
import { AllAccountsModule } from './modules/all-accounts/all-accounts.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { AdminModule } from './modules/admin/admin.module';
import { SupportModule } from './modules/support/support.module';
import { TagsModule } from './modules/tags/tags.module';
import { ChildrenModule } from './modules/children/children.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { UtilitiesModule } from './modules/utilities/utilities.module';
import { PetsModule } from './modules/pets/pets.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { GamificationModule } from './modules/gamification/gamification.module';
import { AccountTransferModule } from './modules/account-transfers/account-transfer.module';
import { InvestmentsModule } from './modules/investments/investments.module';
import { EncryptionModule } from './modules/encryption/encryption.module';
import { ScheduleModule } from '@nestjs/schedule';
import { isStandby } from './common/standby';
import { ReportsModule } from './modules/reports/reports.module';
import { ChartsModule } from './modules/charts/charts.module';
import { BackupsModule } from './modules/backups/backups.module';
import { DebtsModule } from './modules/debts/debts.module';
import { CardCyclesModule } from './modules/card-cycles/card-cycles.module';
import { InstallmentsModule } from './modules/installments/installments.module';
import { TransactionCommentsModule } from './modules/transaction-comments/transaction-comments.module';
import { MerchantCapsModule } from './modules/merchant-caps/merchant-caps.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { HealthModule } from './modules/health/health.module';
import { ImportWiseModule } from './modules/import-wise/import-wise.module';
import { ImportBankModule } from './modules/import-bank/import-bank.module';
import { ImportBatchesModule } from './modules/import-batches/import-batches.module';
import { UserSubscriptionsModule } from './modules/user-subscriptions/user-subscriptions.module';
import { LoansModule } from './modules/loans/loans.module';
import { AnomalyModule } from './modules/anomaly/anomaly.module';
import { CloseOutModule } from './modules/close-out/close-out.module';
import { MerchantRulesModule } from './modules/merchant-rules/merchant-rules.module';
import { CacheModule } from './common/cache/cache.module';
import { PurchaseRequestsModule } from './modules/purchase-requests/purchase-requests.module';
import { WishlistModule } from './modules/wishlist/wishlist.module';
import { FamilyFeedModule } from './modules/family-feed/family-feed.module';
import { TripSettleUpModule } from './modules/trip-settle-up/trip-settle-up.module';
import { PriceHistoryModule } from './modules/price-history/price-history.module';
import { LeafletsModule } from './modules/leaflets/leaflets.module';
import { ShoppingListModule } from './modules/shopping-list/shopping-list.module';
import { CommunityPriceModule } from './modules/community-prices/community-price.module';
import { GroupsModule } from './modules/groups/groups.module';
import { ReceiptSplitModule } from './modules/receipt-split/receipt-split.module';
import { RestoreCredentialsModule } from './modules/restore-credentials/restore-credentials.module';
import { RecentlyDeletedModule } from './modules/recently-deleted/recently-deleted.module';
import { TelemetryModule } from './modules/telemetry/telemetry.module';
import { ChartDigestModule } from './modules/chart-digest/chart-digest.module';
import { VoiceDigestModule } from './modules/voice-digest/voice-digest.module';
import { InboundMailModule } from './modules/inbound-mail/inbound-mail.module';
import { OAuthModule } from './modules/oauth/oauth.module';
import { OAuthPublicModule } from './modules/oauth/oauth-public.module';
import { PublicApiModule } from './modules/public-api/public-api.module';
import { PublicDocsModule } from './modules/public-api/docs/public-docs.module';
import { McpModule } from './modules/mcp/mcp.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting — storage backed by Redis so limits survive restarts and work across replicas
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{ ttl: 60000, limit: 100 }],
        storage: new RedisThrottlerStorage(config),
      }),
    }),

    // Scheduling
    ...(isStandby() ? [] : [ScheduleModule.forRoot()]),

    // Database
    DatabaseModule,

    // Caching (global)
    CacheModule,

    // Global digest-channel registry — the telegram/whatsapp/slack digest
    // senders register themselves into it, so it must be in the graph
    // before (or alongside) those bot modules.
    VoiceDigestModule,
    ChartDigestModule,
    InboundMailModule,

    // Infrastructure
    MailModule,
    TelegramModule,
    WhatsAppModule,
    SlackModule,
    NotificationsModule,

    // Feature modules
    AuthModule,
    UsersModule,
    AccountsModule,
    ExpensesModule,
    IncomesModule,
    BudgetsModule,
    CategoriesModule,
    SyncModule,
    AiModule,
    AnalyticsModule,
    AppVersionsModule,
    WalletModule,
    CurrencyExchangeModule,
    ExchangeRateAlertsModule,
    InsightsModule,
    AllAccountsModule,
    SubscriptionsModule,
    AdminModule,
    SupportModule,
    AnomalyModule,
    CloseOutModule,
    MerchantRulesModule,
    TagsModule,
    ChildrenModule,
    VehiclesModule,
    UtilitiesModule,
    PetsModule,
    ProjectsModule,
    GamificationModule,
    AccountTransferModule,
    InvestmentsModule,
    EncryptionModule,
    ReportsModule,
    ChartsModule,
    BackupsModule,
    DebtsModule,
    CardCyclesModule,
    InstallmentsModule,
    TransactionCommentsModule,
    MerchantCapsModule,
    ReferralsModule,
    HealthModule,
    ImportWiseModule,
    ImportBankModule,
    ImportBatchesModule,
    UserSubscriptionsModule,
    LoansModule,
    PurchaseRequestsModule,
    WishlistModule,
    FamilyFeedModule,
    TripSettleUpModule,
    PriceHistoryModule,
    LeafletsModule,
    ShoppingListModule,
    CommunityPriceModule,
    // ReceiptSplitModule's controller adds /expenses/:id/receipt-split* routes.
    // Declared after ExpensesModule so its routes register after the existing
    // bulk/merge/:id declarations, per the ABA-166 discipline (no actual shadowing
    // risk here — see receipt-split.controller.ts's doc comment).
    ReceiptSplitModule,
    RestoreCredentialsModule,
    RecentlyDeletedModule,
    TelemetryModule,
    GroupsModule,
    OAuthModule,
    OAuthPublicModule,
    PublicApiModule,
    PublicDocsModule,
    // MCP connector (/mcp): 404 unless PUBLIC_API_ENABLED and MCP_ENABLED.
    McpModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: SentryExceptionFilter,
    },
    {
      // Who is looking, for private-expense redaction in PrismaService.
      provide: APP_INTERCEPTOR,
      useClass: PrivacyContextInterceptor,
    },
  ],
})
export class AppModule {}
