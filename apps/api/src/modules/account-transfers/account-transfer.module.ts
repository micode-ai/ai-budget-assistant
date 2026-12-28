import { Module } from '@nestjs/common';
import { AccountTransferController } from './account-transfer.controller';
import { AccountTransferService } from './account-transfer.service';
import { AccountTransferConversionService } from './account-transfer-conversion.service';
import { AnomalyModule } from '../anomaly/anomaly.module';

@Module({
  imports: [AnomalyModule],
  controllers: [AccountTransferController],
  providers: [AccountTransferService, AccountTransferConversionService],
  exports: [AccountTransferService],
})
export class AccountTransferModule {}
