import { Logger } from '@nestjs/common';
import type { SubscriptionsService } from '../subscriptions/subscriptions.service';
export declare function resolvePickerTier(subscriptions: Pick<SubscriptionsService, 'getOrCreateSubscription'>, userId: string, logger: Logger): Promise<'free' | 'pro' | 'business'>;
