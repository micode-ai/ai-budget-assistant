import { Module } from '@nestjs/common';
import { IncomesController } from './incomes.controller';
import { IncomesService } from './incomes.service';
import { IncomeBulkService } from './income-bulk.service';
import { IncomeRefundService } from './income-refund.service';
import { IncomeDocumentsService } from './income-documents.service';
import { IncomeVaultService } from './income-vault.service';
import { GamificationModule } from '../gamification/gamification.module';
import { FamilyFeedModule } from '../family-feed/family-feed.module';
import { WalletCurrencyModule } from '../wallet/wallet-currency.module';
import { GroupBudgetMirrorModule } from '../groups/group-budget-mirror.module';

import { TransactionRevisionsModule } from '../transaction-revisions/transaction-revisions.module';

@Module({
  imports: [TransactionRevisionsModule, WalletCurrencyModule, GamificationModule, FamilyFeedModule, GroupBudgetMirrorModule],
  controllers: [IncomesController],
  providers: [IncomesService, IncomeBulkService, IncomeRefundService, IncomeDocumentsService, IncomeVaultService],
  exports: [IncomesService, IncomeBulkService],
})
export class IncomesModule {}
