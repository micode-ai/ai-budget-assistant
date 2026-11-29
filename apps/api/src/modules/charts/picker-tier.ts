import { Logger } from '@nestjs/common';
import type { SubscriptionsService } from '../subscriptions/subscriptions.service';

/**
 * Tier only decides which picker buttons show a lock (`ChartsService` owns
 * enforcement), so a failed lookup must not lose a rendered chart: warn and
 * draw the locks as for a free user.
 */
export async function resolvePickerTier(
  subscriptions: Pick<SubscriptionsService, 'getOrCreateSubscription'>,
  userId: string,
  logger: Logger
): Promise<'free' | 'pro' | 'business'> {
  try {
    const sub = await subscriptions.getOrCreateSubscription(userId);
    return sub.tier === 'pro' || sub.tier === 'business' ? sub.tier : 'free';
  } catch (err) {
    logger.warn(
      `tier lookup failed, drawing locks as free: ${err instanceof Error ? err.message : err}`
    );
    return 'free';
  }
}
