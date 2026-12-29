import { PrivateRevealCron } from './private-reveal.cron';
import { ReceiptDuplicateService } from './receipt-duplicate.service';
import { Module } from '@nestjs/common';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { ExpenseItemsService } from './expense-items.service';
import { ExpenseReceiptsService } from './expense-receipts.service';
import { ExpenseBulkService } from './expense-bulk.service';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { ExpenseCreatedHooksService } from './expense-created-hooks.service';
import { ReceiptVaultExportService } from './receipt-vault-export.service';
import { ExpenseWorthItService } from './expense-worth-it.service';
import { IncomeVaultService } from '../incomes/income-vault.service';
import { ExpenseDocumentsService } from './expense-documents.service';
import { ExpenseRecurringCron } from './expense-recurring.cron';
import { CategoryRulesCron } from './category-rules.cron';
import { BudgetsModule } from '../budgets/budgets.module';
import { GamificationModule } from '../gamification/gamification.module';
import { AnomalyModule } from '../anomaly/anomaly.module';
import { MerchantRulesModule } from '../merchant-rules/merchant-rules.module';
import { FamilyFeedModule } from '../family-feed/family-feed.module';
import { CommunityPriceModule } from '../community-prices/community-price.module';
import { InflationShieldTrackingModule } from '../insights/inflation-shield-tracking.module';
import { ReceiptSplitModule } from '../receipt-split/receipt-split.module';
import { WalletCurrencyModule } from '../wallet/wallet-currency.module';
import { GroupBudgetMirrorModule } from '../groups/group-budget-mirror.module';

// Module-cycle check (Fix 3, ABA receipt-split review): ReceiptSplitModule only
// imports DebtsModule, and DebtsModule imports nothing at all (a true leaf on
// the global PrismaService) — so ExpensesModule -> ReceiptSplitModule ->
// DebtsModule is a one-way edge with no path back to ExpensesModule. Real DI is
// safe here; do not revert to importing a standalone function.
import { TransactionRevisionsModule } from '../transaction-revisions/transaction-revisions.module';

@Module({
  imports: [TransactionRevisionsModule, WalletCurrencyModule, BudgetsModule, GamificationModule, AnomalyModule, MerchantRulesModule, FamilyFeedModule, CommunityPriceModule, InflationShieldTrackingModule, ReceiptSplitModule, GroupBudgetMirrorModule],
  controllers: [ExpensesController],
  providers: [ReceiptDuplicateService, ExpensesService, ExpenseBulkService, ExpenseCrossAccountService, ExpenseCreatedHooksService, ExpenseWorthItService, ExpenseRecurringCron, CategoryRulesCron, PrivateRevealCron, ReceiptVaultExportService, IncomeVaultService, ExpenseDocumentsService, ExpenseItemsService, ExpenseReceiptsService],
  exports: [ExpensesService, ExpenseBulkService, ExpenseCrossAccountService, ReceiptDuplicateService, ExpenseCreatedHooksService, ExpenseDocumentsService],
})
export class ExpensesModule {}
