import { Module } from '@nestjs/common';
import { ImportBatchesModule } from '../import-batches/import-batches.module';
import { AnomalyModule } from '../anomaly/anomaly.module';
import { MerchantRulesModule } from '../merchant-rules/merchant-rules.module';
import { GroupBudgetMirrorModule } from '../groups/group-budget-mirror.module';
import { ImportBankModule } from '../import-bank/import-bank.module';
import { ImportWiseController } from './import-wise.controller';
import { ImportWiseService } from './import-wise.service';

@Module({
  imports: [ImportBatchesModule, AnomalyModule, MerchantRulesModule, GroupBudgetMirrorModule, ImportBankModule],
  controllers: [ImportWiseController],
  providers: [ImportWiseService],
})
export class ImportWiseModule {}
