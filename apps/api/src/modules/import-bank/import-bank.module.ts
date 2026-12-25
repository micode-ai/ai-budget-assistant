import { Module } from '@nestjs/common';
import { ImportBatchesModule } from '../import-batches/import-batches.module';
import { AnomalyModule } from '../anomaly/anomaly.module';
import { MerchantRulesModule } from '../merchant-rules/merchant-rules.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { GroupBudgetMirrorModule } from '../groups/group-budget-mirror.module';
import { ImportBankController } from './import-bank.controller';
import { ImportBankService } from './import-bank.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { ImportBankAiPdfService } from './ai-pdf.service';
import { ImportAccountSuggestionService } from './import-account-suggestion.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import { OwnTransferPairingService } from './own-transfer-pairing.service';
import { MappingService } from './mapping/mapping.service';
import { SignatureService } from './ai/signature.service';
import { StatementAiService } from './ai/statement-ai.service';

@Module({
  imports: [ImportBatchesModule, AnomalyModule, MerchantRulesModule, SubscriptionsModule, GroupBudgetMirrorModule],
  controllers: [ImportBankController],
  providers: [
    ImportBankService,
    ImportBankAiPreviewService,
    ImportBankAiPdfService,
    ImportBankDedupService,
    ImportAccountSuggestionService,
    OwnTransferPairingService,
    MappingService,
    SignatureService,
    StatementAiService,
  ],
  exports: [ImportAccountSuggestionService],
})
export class ImportBankModule {}
