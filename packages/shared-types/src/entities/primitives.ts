export type Currency = 'USD' | 'EUR' | 'PLN' | 'GBP' | 'UAH' | 'RUB' | 'BYN' | 'CZK' | 'SEK' | 'NOK' | 'DKK' | 'HUF' | 'RON' | 'CHF' | 'BRL';

export type SyncStatus = 'pending' | 'synced' | 'conflict' | 'error';

/** `api`: created through the public OAuth API (Public API phase 1). `group`: a share row the shared-groups budget mirror writes (ABA-660); amount, date and currency follow the group. */
export type ExpenseSource = 'manual' | 'voice' | 'ocr' | 'import' | 'telegram' | 'whatsapp' | 'slack' | 'notification' | 'group' | 'api';

/** `api`: created through the public OAuth API (Public API phase 2). */
export type IncomeSource = 'manual' | 'voice' | 'ocr' | 'import' | 'telegram' | 'whatsapp' | 'slack' | 'api';

export type BudgetPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export type CategoryType = 'income' | 'expense';

export type AccountType = 'personal' | 'business' | 'shared' | 'investment' | 'trip';

export type TripStatus = 'active' | 'settling' | 'archived';

export type ShareType = 'equal' | 'exact' | 'percentage' | 'shares';

export type SettleMethod = 'blik' | 'revolut' | 'paypal' | 'cash' | 'other';

/** How an expense was paid (ABA-959). */
export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'other';

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['cash', 'card', 'transfer', 'other'];

export type SettleStatus = 'pending' | 'confirmed';

export type AccountRole = 'owner' | 'editor' | 'viewer';

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export type NotificationType = 'budget_alert' | 'shared_expense' | 'spending_anomaly' | 'debt_reminder' | 'recurring_expense' | 'chat_mention' | 'subscription_renewal' | 'tracking_gap_reminder' | 'purchase_request_created' | 'purchase_request_voted' | 'purchase_request_approved' | 'purchase_request_rejected' | 'trip_settle_up' | 'account_invitation' | 'shopping_reminder' | 'shopping_deal' | 'inflation_shield' | 'split_payment_claimed' | 'rate_watch_hit' | 'split_item_flagged' | 'voice_digest_disabled' | 'monthly_wrapped' | 'month_end_closeout' | 'group_activity' | 'group_reminder' | 'inbound_receipt' | 'activation_nudge' | 'leaflet_promo' | 'support_reply' | 'account_deleted' | 'account_restored' | 'account_archived' | 'account_unarchived' | 'account_ownership_offer' | 'account_ownership_transferred' | 'account_ownership_declined';

export type RateWatchDirection = 'above' | 'below';

export type BillingCycle = 'monthly' | 'yearly' | 'quarterly' | 'weekly';

export type RecurringPeriod = 'weekly' | 'monthly' | 'yearly';

export type SubscriptionTier = 'free' | 'pro' | 'business';

export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'incomplete' | 'trialing' | 'paused';

export type InsightType = 'spending_anomaly' | 'budget_prediction' | 'saving_tip' | 'achievement';

export type AiResponseMode = 'simple' | 'balanced' | 'expert';

export type AiModel = 'fast' | 'balanced' | 'quality';

export type ThemeMode = 'light' | 'dark' | 'system';

export type GoalStatus = 'active' | 'paused' | 'completed' | 'failed';

export type AssetType = 'stock' | 'crypto' | 'etf' | 'bond' | 'commodity';

export type InvestmentTransactionType = 'buy' | 'sell';

export type DebtStatus = 'active' | 'paid' | 'overdue';

export type EncryptionTier = 0 | 1 | 2;

export type KeyWrappingMethod = 'ecdh' | 'master_key';

export type ReportFormat = 'csv' | 'pdf' | 'excel';

export type ReportStatus = 'pending' | 'generating' | 'completed' | 'failed';

export type DigestFrequency = 'weekly' | 'monthly';

export type AppPlatform = 'ios' | 'android';

export type ImportBatchStatus = 'committed' | 'rolled_back';
