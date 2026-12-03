import { Module } from '@nestjs/common';
import { InsightsModule } from '../insights/insights.module';
import { WishlistController } from './wishlist.controller';
import { WishlistService } from './wishlist.service';
import { WishlistCron } from './wishlist.cron';

// NotificationsModule and DatabaseModule are @Global() — no explicit import needed.
@Module({
  imports: [InsightsModule],
  controllers: [WishlistController],
  providers: [WishlistService, WishlistCron],
  exports: [WishlistService],
})
export class WishlistModule {}
