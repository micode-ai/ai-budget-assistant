import { Global, Module } from '@nestjs/common';
import { ChartsModule } from '../charts/charts.module';
import { ChartDigestService } from './chart-digest.service';
import { ChartDigestController } from './chart-digest.controller';
import { ChartDigestCron } from './chart-digest.cron';

@Global()
@Module({
  imports: [ChartsModule],
  controllers: [ChartDigestController],
  providers: [ChartDigestService, ChartDigestCron],
  exports: [ChartDigestService],
})
export class ChartDigestModule {}
