type Lang = string;
interface SharedExpenseParams {
    accountName: string;
    creatorName: string;
    currencyCode: string;
    amount: string;
    description: string;
}
interface BudgetThresholdParams {
    budgetName: string;
    threshold: number;
    currencyCode: string;
    spent: string;
    total: string;
}
interface BudgetCategoryThresholdParams {
    budgetName: string;
    categoryName: string;
    threshold: number;
}
interface SpendingAnomalyParams {
    categoryName: string;
    percent: number;
}
interface SubscriptionActivatedParams {
    tier: string;
}
interface PaymentSuccessParams {
    amount: string;
    currency: string;
    tier: string;
}
interface TrialReminderParams {
    tier: string;
}
interface ReferralNameParams {
    name: string;
}
interface ReferralQualifiedParams {
    name: string;
    bonus: number;
}
interface CardPaymentDueParams {
    accountName: string;
    amount: string;
    currencyCode: string;
    dueDate: string;
}
interface MerchantCapParams {
    merchant: string;
    threshold: number;
    spent: string;
    cap: string;
    currencyCode: string;
}
interface DebtUpcomingParams {
    contactName: string;
    days: number;
    amount: string;
    currencyCode: string;
    type: 'lent' | 'borrowed';
}
interface DebtOverdueParams {
    contactName: string;
    amount: string;
    currencyCode: string;
    type: 'lent' | 'borrowed';
}
export type RecurringPeriod = 'weekly' | 'monthly' | 'yearly';
interface RecurringExpenseParams {
    description: string;
    amount: string;
    currencyCode: string;
    period: RecurringPeriod;
}
interface ChatMentionParams {
    senderName: string;
    preview: string;
}
interface PriceIncreaseParams {
    merchant: string;
    oldAmount: string;
    newAmount: string;
    currencyCode: string;
    percent: number;
}
interface DuplicateChargeParams {
    merchant: string;
    amount: string;
    currencyCode: string;
}
interface RecurringSuggestionParams {
    merchant: string;
    amount: string;
    currencyCode: string;
}
interface SubscriptionRenewalParams {
    name: string;
    amount: string;
    currencyCode: string;
}
interface PossibleMergeParams {
    merchant: string;
    amountA: string;
    currencyA: string;
    amountB: string;
    currencyB: string;
}
interface TripSettleUpParams {
    tripName: string;
}
interface AccountInvitationParams {
    inviterName: string;
}
interface AccountInvitationBodyParams {
    accountName: string;
}
interface SplitPaymentClaimedTitleParams {
    name: string;
}
interface SplitPaymentClaimedBodyParams {
    amount: string;
    currencyCode: string;
}
interface RateWatchHitParams {
    fromCurrency: string;
    toCurrency: string;
    rate: string;
}
interface SplitItemFlaggedTitleParams {
    name: string;
}
export interface LeafletPromoItemParams {
    name: string;
    chain: string;
    promoPrice: string;
    currencyCode: string;
    usualPrice: string | null;
    condition: string | null;
    validTo: string;
}
export interface GroupReminderParams {
    groupName: string;
    amount: string;
    currencyCode: string;
    direction: 'owe' | 'owed';
}
export declare function sharedExpenseTitle(lang: Lang, params: SharedExpenseParams): string;
export declare function sharedExpenseBody(lang: Lang, params: SharedExpenseParams): string;
export declare function budgetThresholdTitle(lang: Lang, params: BudgetThresholdParams): string;
export declare function budgetThresholdBody(lang: Lang, params: BudgetThresholdParams): string;
export declare function budgetExceededTitle(lang: Lang, params: BudgetThresholdParams): string;
export declare function budgetExceededBody(lang: Lang, params: BudgetThresholdParams): string;
export declare function anomalyTitle(lang: Lang, params: SpendingAnomalyParams): string;
export declare function anomalyBody(lang: Lang, params: SpendingAnomalyParams): string;
export declare function subscriptionActivatedTitle(lang: Lang): string;
export declare function subscriptionActivatedBody(lang: Lang, params: SubscriptionActivatedParams): string;
export declare function paymentSuccessTitle(lang: Lang): string;
export declare function paymentSuccessBody(lang: Lang, params: PaymentSuccessParams): string;
export declare function paymentFailedTitle(lang: Lang): string;
export declare function paymentFailedBody(lang: Lang): string;
export declare function trialReminderTitle(lang: Lang): string;
export declare function trialReminderBody(lang: Lang, params: TrialReminderParams): string;
export declare function trialReminderEmailSubject(lang: Lang): string;
export declare function trialReminderEmailHtml(lang: Lang, name: string, params: TrialReminderParams): string;
export declare function trialReminderIn3Title(lang: Lang): string;
export declare function trialReminderIn3Body(lang: Lang, params: TrialReminderParams): string;
export declare function trialReminderIn3EmailSubject(lang: Lang): string;
export declare function trialReminderIn3EmailHtml(lang: Lang, name: string, params: TrialReminderParams): string;
export declare function newReferralTitle(lang: Lang): string;
export declare function newReferralBody(lang: Lang, params: ReferralNameParams): string;
export declare function referralQualifiedTitle(lang: Lang): string;
export declare function referralQualifiedBody(lang: Lang, params: ReferralQualifiedParams): string;
export declare function referralMilestone5Title(lang: Lang): string;
export declare function referralMilestone5Body(lang: Lang): string;
export declare function debtUpcomingTitle(lang: Lang, params: DebtUpcomingParams): string;
export declare function debtUpcomingBody(lang: Lang, params: DebtUpcomingParams): string;
export declare function debtOverdueTitle(lang: Lang, params: DebtOverdueParams): string;
export declare function debtOverdueBody(lang: Lang, params: DebtOverdueParams): string;
export declare function recurringExpenseTitle(lang: Lang, params: RecurringExpenseParams): string;
export declare function recurringExpenseBody(lang: Lang, params: RecurringExpenseParams): string;
export declare function chatMentionTitle(lang: Lang, params: ChatMentionParams): string;
export declare function chatMentionBody(lang: Lang, params: ChatMentionParams): string;
export declare function priceIncreaseTitle(lang: Lang, params: PriceIncreaseParams): string;
export declare function priceIncreaseBody(lang: Lang, params: PriceIncreaseParams): string;
export declare function duplicateChargeTitle(lang: Lang, params: DuplicateChargeParams): string;
export declare function duplicateChargeBody(lang: Lang, params: DuplicateChargeParams): string;
export declare function recurringSuggestionTitle(lang: Lang, params: RecurringSuggestionParams): string;
export declare function recurringSuggestionBody(lang: Lang, params: RecurringSuggestionParams): string;
export declare function subscriptionReminderTitle(lang: Lang, params: Pick<SubscriptionRenewalParams, 'name'>): string;
export declare function subscriptionReminderBody(lang: Lang, params: SubscriptionRenewalParams): string;
export declare function subscriptionChargedTitle(lang: Lang, params: Pick<SubscriptionRenewalParams, 'name'>): string;
export declare function subscriptionChargedBody(lang: Lang, params: SubscriptionRenewalParams): string;
export declare function trackingGapTitle(lang: Lang): string;
export declare function trackingGapBody(lang: Lang): string;
export declare function activationNudgeTitle(lang: Lang): string;
export declare function activationNudgeBody(lang: Lang): string;
export declare function shoppingReminderTitle(lang: Lang): string;
export declare function shoppingReminderBody(lang: Lang, product: string, extraCount: number): string;
export declare function shoppingDealTitle(lang: Lang): string;
export declare function shoppingDealBody(lang: Lang, product: string, merchant: string, dropPct: number): string;
export declare function inflationShieldTitle(lang: Lang): string;
export declare function inflationShieldBody(lang: Lang, product: string, monthlyChangePct: number): string;
export declare function monthlyWrappedTitle(lang: Lang): string;
export declare function monthlyWrappedBody(lang: Lang): string;
export declare function groupActivityTitle(lang: Lang, groupName: string): string;
export declare function groupActivityBody(lang: Lang): string;
export declare function groupOwnerTitle(lang: Lang, groupName: string): string;
export declare function groupOwnerBody(lang: Lang): string;
export declare function groupReminderTitle(lang: Lang, params: GroupReminderParams): string;
export declare function groupReminderBody(lang: Lang, params: GroupReminderParams): string;
export declare function possibleMergeTitle(lang: Lang, params: PossibleMergeParams): string;
export declare function possibleMergeBody(lang: Lang, params: PossibleMergeParams): string;
export declare function tripSettleUpTitle(lang: Lang, params: TripSettleUpParams): string;
export declare function tripSettleUpBody(lang: Lang, params: TripSettleUpParams): string;
export declare function accountInvitationTitle(lang: Lang, params: AccountInvitationParams): string;
export declare function accountInvitationBody(lang: Lang, params: AccountInvitationBodyParams): string;
export declare function splitPaymentClaimedTitle(lang: Lang, params: SplitPaymentClaimedTitleParams): string;
export declare function splitPaymentClaimedBody(lang: Lang, params: SplitPaymentClaimedBodyParams): string;
export declare function budgetCategoryThresholdTitle(lang: Lang, params: BudgetCategoryThresholdParams): string;
export declare function budgetCategoryThresholdBody(lang: Lang, params: BudgetCategoryThresholdParams): string;
export declare function budgetCategoryExceededTitle(lang: Lang, params: BudgetCategoryThresholdParams): string;
export declare function budgetCategoryExceededBody(lang: Lang, params: BudgetCategoryThresholdParams): string;
export declare function rateWatchHitTitle(lang: Lang, params: Pick<RateWatchHitParams, 'fromCurrency' | 'toCurrency'>): string;
export declare function rateWatchHitBody(lang: Lang, params: RateWatchHitParams): string;
export declare function splitItemFlaggedTitle(lang: Lang, params: SplitItemFlaggedTitleParams): string;
export declare function splitItemFlaggedBody(lang: Lang): string;
export declare function leafletPromoTitle(lang: Lang): string;
export declare function leafletPromoBody(lang: Lang, items: LeafletPromoItemParams[]): string;
export declare function merchantCapTitle(lang: Lang, params: MerchantCapParams): string;
export declare function merchantCapBody(lang: Lang, params: MerchantCapParams): string;
export declare function cardPaymentDueTitle(lang: Lang): string;
export declare function cardPaymentDueBody(lang: Lang, params: CardPaymentDueParams): string;
export {};
