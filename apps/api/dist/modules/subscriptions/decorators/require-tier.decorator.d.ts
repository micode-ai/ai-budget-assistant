type SubscriptionTier = 'free' | 'pro' | 'business';
export declare const REQUIRED_TIER_KEY = "requiredSubscriptionTier";
export declare const RequireTier: (tier: SubscriptionTier) => import("@nestjs/common").CustomDecorator<string>;
export {};
