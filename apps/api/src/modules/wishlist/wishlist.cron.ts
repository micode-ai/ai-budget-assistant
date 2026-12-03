import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { WishlistService } from './wishlist.service';

@Injectable()
export class WishlistCron {
  private readonly logger = new Logger(WishlistCron.name);

  constructor(private readonly wishlist: WishlistService) {}

  @Cron('5 * * * *')
  async handleDue() {
    try {
      const n = await this.wishlist.processDue();
      if (n > 0) this.logger.log(`wishlist: ${n} cooling-off period(s) ended`);
    } catch (e) {
      this.logger.warn(`wishlist sweep failed: ${(e as Error).message}`);
    }
  }
}
