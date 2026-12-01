"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const throttler_1 = require("@nestjs/throttler");
const redis_throttler_storage_1 = require("./common/cache/redis-throttler-storage");
const sentry_exception_filter_1 = require("./common/filters/sentry-exception.filter");
const auth_module_1 = require("./modules/auth/auth.module");
const users_module_1 = require("./modules/users/users.module");
const accounts_module_1 = require("./modules/accounts/accounts.module");
const expenses_module_1 = require("./modules/expenses/expenses.module");
const incomes_module_1 = require("./modules/incomes/incomes.module");
const budgets_module_1 = require("./modules/budgets/budgets.module");
const categories_module_1 = require("./modules/categories/categories.module");
const sync_module_1 = require("./modules/sync/sync.module");
const ai_module_1 = require("./modules/ai/ai.module");
const analytics_module_1 = require("./modules/analytics/analytics.module");
const app_versions_module_1 = require("./modules/app-versions/app-versions.module");
const wallet_module_1 = require("./modules/wallet/wallet.module");
const currency_exchange_module_1 = require("./modules/currency-exchange/currency-exchange.module");
const exchange_rate_alerts_module_1 = require("./modules/exchange-rate-alerts/exchange-rate-alerts.module");
const database_module_1 = require("./database/database.module");
const mail_module_1 = require("./modules/mail/mail.module");
const telegram_module_1 = require("./modules/telegram/telegram.module");
const whatsapp_module_1 = require("./modules/whatsapp/whatsapp.module");
const slack_module_1 = require("./modules/slack/slack.module");
const notifications_module_1 = require("./modules/notifications/notifications.module");
const insights_module_1 = require("./modules/insights/insights.module");
const all_accounts_module_1 = require("./modules/all-accounts/all-accounts.module");
const subscriptions_module_1 = require("./modules/subscriptions/subscriptions.module");
const admin_module_1 = require("./modules/admin/admin.module");
const support_module_1 = require("./modules/support/support.module");
const tags_module_1 = require("./modules/tags/tags.module");
const children_module_1 = require("./modules/children/children.module");
const vehicles_module_1 = require("./modules/vehicles/vehicles.module");
const utilities_module_1 = require("./modules/utilities/utilities.module");
const pets_module_1 = require("./modules/pets/pets.module");
const projects_module_1 = require("./modules/projects/projects.module");
const gamification_module_1 = require("./modules/gamification/gamification.module");
const account_transfer_module_1 = require("./modules/account-transfers/account-transfer.module");
const investments_module_1 = require("./modules/investments/investments.module");
const encryption_module_1 = require("./modules/encryption/encryption.module");
const schedule_1 = require("@nestjs/schedule");
const reports_module_1 = require("./modules/reports/reports.module");
const charts_module_1 = require("./modules/charts/charts.module");
const backups_module_1 = require("./modules/backups/backups.module");
const debts_module_1 = require("./modules/debts/debts.module");
const card_cycles_module_1 = require("./modules/card-cycles/card-cycles.module");
const merchant_caps_module_1 = require("./modules/merchant-caps/merchant-caps.module");
const referrals_module_1 = require("./modules/referrals/referrals.module");
const health_module_1 = require("./modules/health/health.module");
const import_wise_module_1 = require("./modules/import-wise/import-wise.module");
const import_bank_module_1 = require("./modules/import-bank/import-bank.module");
const import_batches_module_1 = require("./modules/import-batches/import-batches.module");
const user_subscriptions_module_1 = require("./modules/user-subscriptions/user-subscriptions.module");
const anomaly_module_1 = require("./modules/anomaly/anomaly.module");
const merchant_rules_module_1 = require("./modules/merchant-rules/merchant-rules.module");
const cache_module_1 = require("./common/cache/cache.module");
const purchase_requests_module_1 = require("./modules/purchase-requests/purchase-requests.module");
const family_feed_module_1 = require("./modules/family-feed/family-feed.module");
const trip_settle_up_module_1 = require("./modules/trip-settle-up/trip-settle-up.module");
const price_history_module_1 = require("./modules/price-history/price-history.module");
const leaflets_module_1 = require("./modules/leaflets/leaflets.module");
const shopping_list_module_1 = require("./modules/shopping-list/shopping-list.module");
const community_price_module_1 = require("./modules/community-prices/community-price.module");
const groups_module_1 = require("./modules/groups/groups.module");
const receipt_split_module_1 = require("./modules/receipt-split/receipt-split.module");
const restore_credentials_module_1 = require("./modules/restore-credentials/restore-credentials.module");
const recently_deleted_module_1 = require("./modules/recently-deleted/recently-deleted.module");
const telemetry_module_1 = require("./modules/telemetry/telemetry.module");
const voice_digest_module_1 = require("./modules/voice-digest/voice-digest.module");
const inbound_mail_module_1 = require("./modules/inbound-mail/inbound-mail.module");
const oauth_module_1 = require("./modules/oauth/oauth.module");
const oauth_public_module_1 = require("./modules/oauth/oauth-public.module");
const public_api_module_1 = require("./modules/public-api/public-api.module");
const public_docs_module_1 = require("./modules/public-api/docs/public-docs.module");
const mcp_module_1 = require("./modules/mcp/mcp.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: ['.env.local', '.env'],
            }),
            throttler_1.ThrottlerModule.forRootAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    throttlers: [{ ttl: 60000, limit: 100 }],
                    storage: new redis_throttler_storage_1.RedisThrottlerStorage(config),
                }),
            }),
            schedule_1.ScheduleModule.forRoot(),
            database_module_1.DatabaseModule,
            cache_module_1.CacheModule,
            voice_digest_module_1.VoiceDigestModule,
            inbound_mail_module_1.InboundMailModule,
            mail_module_1.MailModule,
            telegram_module_1.TelegramModule,
            whatsapp_module_1.WhatsAppModule,
            slack_module_1.SlackModule,
            notifications_module_1.NotificationsModule,
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            accounts_module_1.AccountsModule,
            expenses_module_1.ExpensesModule,
            incomes_module_1.IncomesModule,
            budgets_module_1.BudgetsModule,
            categories_module_1.CategoriesModule,
            sync_module_1.SyncModule,
            ai_module_1.AiModule,
            analytics_module_1.AnalyticsModule,
            app_versions_module_1.AppVersionsModule,
            wallet_module_1.WalletModule,
            currency_exchange_module_1.CurrencyExchangeModule,
            exchange_rate_alerts_module_1.ExchangeRateAlertsModule,
            insights_module_1.InsightsModule,
            all_accounts_module_1.AllAccountsModule,
            subscriptions_module_1.SubscriptionsModule,
            admin_module_1.AdminModule,
            support_module_1.SupportModule,
            anomaly_module_1.AnomalyModule,
            merchant_rules_module_1.MerchantRulesModule,
            tags_module_1.TagsModule,
            children_module_1.ChildrenModule,
            vehicles_module_1.VehiclesModule,
            utilities_module_1.UtilitiesModule,
            pets_module_1.PetsModule,
            projects_module_1.ProjectsModule,
            gamification_module_1.GamificationModule,
            account_transfer_module_1.AccountTransferModule,
            investments_module_1.InvestmentsModule,
            encryption_module_1.EncryptionModule,
            reports_module_1.ReportsModule,
            charts_module_1.ChartsModule,
            backups_module_1.BackupsModule,
            debts_module_1.DebtsModule,
            card_cycles_module_1.CardCyclesModule,
            merchant_caps_module_1.MerchantCapsModule,
            referrals_module_1.ReferralsModule,
            health_module_1.HealthModule,
            import_wise_module_1.ImportWiseModule,
            import_bank_module_1.ImportBankModule,
            import_batches_module_1.ImportBatchesModule,
            user_subscriptions_module_1.UserSubscriptionsModule,
            purchase_requests_module_1.PurchaseRequestsModule,
            family_feed_module_1.FamilyFeedModule,
            trip_settle_up_module_1.TripSettleUpModule,
            price_history_module_1.PriceHistoryModule,
            leaflets_module_1.LeafletsModule,
            shopping_list_module_1.ShoppingListModule,
            community_price_module_1.CommunityPriceModule,
            receipt_split_module_1.ReceiptSplitModule,
            restore_credentials_module_1.RestoreCredentialsModule,
            recently_deleted_module_1.RecentlyDeletedModule,
            telemetry_module_1.TelemetryModule,
            groups_module_1.GroupsModule,
            oauth_module_1.OAuthModule,
            oauth_public_module_1.OAuthPublicModule,
            public_api_module_1.PublicApiModule,
            public_docs_module_1.PublicDocsModule,
            mcp_module_1.McpModule,
        ],
        providers: [
            {
                provide: core_1.APP_FILTER,
                useClass: sentry_exception_filter_1.SentryExceptionFilter,
            },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map