import { Module } from '@nestjs/common';
import { BackupsController } from './backups.controller';
import { BackupsService } from './backups.service';
import { DatabaseModule } from '../../database/database.module';
import { DataExportController } from './data-export.controller';
import { DataExportService } from './data-export.service';

@Module({
  imports: [DatabaseModule],
  controllers: [BackupsController, DataExportController],
  providers: [BackupsService, DataExportService],
  exports: [BackupsService],
})
export class BackupsModule {}
