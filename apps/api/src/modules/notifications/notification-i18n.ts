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
  /** Human date, e.g. 27.11 */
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

interface RecurringFinishedParams {
  description: string;
  /** Pre-formatted: "amount CUR (count)", or the count alone when the amounts are encrypted. */
  recorded: string;
}

/** An advance payment for a service; `days` until the due date, negative once it has passed. */
export interface ServicePaymentParams {
  name: string;
  amount: string;
  currencyCode: string;
  days: number;
}

interface RecurringExpenseParams {
  description: string;
  amount: string;
  currencyCode: string;
  period: RecurringPeriod;
}

// Lowercase, sentence-internal labels for the recurring-expense push body.
const RECURRING_PERIOD_LABELS: Record<string, Record<RecurringPeriod, string>> = {
  en: { weekly: 'weekly', monthly: 'monthly', yearly: 'yearly' },
  ru: { weekly: 'еженедельно', monthly: 'ежемесячно', yearly: 'ежегодно' },
  ua: { weekly: 'щотижня', monthly: 'щомісяця', yearly: 'щороку' },
  pl: { weekly: 'co tydzień', monthly: 'co miesiąc', yearly: 'co rok' },
  es: { weekly: 'semanal', monthly: 'mensual', yearly: 'anual' },
  fr: { weekly: 'hebdomadaire', monthly: 'mensuel', yearly: 'annuel' },
  de: { weekly: 'wöchentlich', monthly: 'monatlich', yearly: 'jährlich' },
  be: { weekly: 'штотыдзень', monthly: 'штомесяц', yearly: 'штогод' },
  nl: { weekly: 'wekelijks', monthly: 'maandelijks', yearly: 'jaarlijks' },
  pt: { weekly: 'semanal', monthly: 'mensal', yearly: 'anual' },
  br: { weekly: 'semanal', monthly: 'mensal', yearly: 'anual' },
};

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

/** A guest flagged a line (or their whole share) of a receipt split as wrong
 * — see docs/contracts/guest-split-item-dispute.md. Body carries no params:
 * it is a generic "go check what they said" instruction, since the flag's
 * own free-text note (if any) is only ever shown inside the app, never in
 * a push body. */
interface SplitItemFlaggedTitleParams {
  name: string;
}

/**
 * One promo line of the Gazetka match community push. Prices are already formatted; `usualPrice`
 * is set only when the user's usual price exists in the promo's own currency (never converted).
 */
export interface LeafletPromoItemParams {
  name: string;
  chain: string;
  promoPrice: string;
  currencyCode: string;
  usualPrice: string | null;
  condition: string | null;
  /** Last day of the promo, `YYYY-MM-DD`; every line says until when it runs. */
  validTo: string;
}

/** `YYYY-MM-DD` → `DD.MM`, the short date every supported language reads the same way. */
const promoDay = (ymd: string): string => `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}`;

/** Group balance reminder (ABA-653). `amount` is the absolute balance, already formatted. */
export interface GroupReminderParams {
  groupName: string;
  amount: string;
  currencyCode: string;
  direction: 'owe' | 'owed';
}

const translations: Record<string, {
  sharedExpenseTitle: (p: SharedExpenseParams) => string;
  sharedExpenseBody: (p: SharedExpenseParams) => string;
  budgetThresholdTitle: (p: BudgetThresholdParams) => string;
  budgetThresholdBody: (p: BudgetThresholdParams) => string;
  budgetExceededTitle: (p: BudgetThresholdParams) => string;
  budgetExceededBody: (p: BudgetThresholdParams) => string;
  budgetCategoryThresholdTitle: (p: BudgetCategoryThresholdParams) => string;
  budgetCategoryThresholdBody: (p: BudgetCategoryThresholdParams) => string;
  budgetCategoryExceededTitle: (p: BudgetCategoryThresholdParams) => string;
  budgetCategoryExceededBody: (p: BudgetCategoryThresholdParams) => string;
  anomalyTitle: (p: SpendingAnomalyParams) => string;
  anomalyBody: (p: SpendingAnomalyParams) => string;
  subscriptionActivatedTitle: () => string;
  subscriptionActivatedBody: (p: SubscriptionActivatedParams) => string;
  paymentSuccessTitle: () => string;
  paymentSuccessBody: (p: PaymentSuccessParams) => string;
  paymentFailedTitle: () => string;
  paymentFailedBody: () => string;
  trialReminderTitle: () => string;
  trialReminderBody: (p: TrialReminderParams) => string;
  trialReminderEmailSubject: () => string;
  trialReminderEmailHtml: (name: string, p: TrialReminderParams) => string;
  trialReminderIn3Title: () => string;
  trialReminderIn3Body: (p: TrialReminderParams) => string;
  trialReminderIn3EmailSubject: () => string;
  trialReminderIn3EmailHtml: (name: string, p: TrialReminderParams) => string;
  newReferralTitle: () => string;
  newReferralBody: (p: ReferralNameParams) => string;
  referralQualifiedTitle: () => string;
  referralQualifiedBody: (p: ReferralQualifiedParams) => string;
  referralMilestone5Title: () => string;
  referralMilestone5Body: () => string;
  debtUpcomingTitle: (p: DebtUpcomingParams) => string;
  debtUpcomingBody: (p: DebtUpcomingParams) => string;
  debtOverdueTitle: (p: DebtOverdueParams) => string;
  debtOverdueBody: (p: DebtOverdueParams) => string;
  debtStillOpenBody: (p: DebtOverdueParams) => string;
  servicePaymentTitle: (p: ServicePaymentParams) => string;
  servicePaymentBody: (p: ServicePaymentParams) => string;
  recurringExpenseTitle: (p: RecurringExpenseParams) => string;
  recurringExpenseBody: (p: RecurringExpenseParams) => string;
  recurringFinishedTitle: (p: RecurringFinishedParams) => string;
  recurringFinishedBody: (p: RecurringFinishedParams) => string;
  chatMentionTitle: (p: ChatMentionParams) => string;
  chatMentionBody: (p: ChatMentionParams) => string;
  priceIncreaseTitle: (p: PriceIncreaseParams) => string;
  priceIncreaseBody: (p: PriceIncreaseParams) => string;
  duplicateChargeTitle: (p: DuplicateChargeParams) => string;
  duplicateChargeBody: (p: DuplicateChargeParams) => string;
  recurringSuggestionTitle: (p: RecurringSuggestionParams) => string;
  recurringSuggestionBody: (p: RecurringSuggestionParams) => string;
  subscriptionReminderTitle: (p: Pick<SubscriptionRenewalParams, 'name'>) => string;
  subscriptionReminderBody: (p: SubscriptionRenewalParams) => string;
  subscriptionChargedTitle: (p: Pick<SubscriptionRenewalParams, 'name'>) => string;
  subscriptionChargedBody: (p: SubscriptionRenewalParams) => string;
  trackingGapTitle: () => string;
  trackingGapBody: () => string;
  cardPaymentDueTitle: () => string;
  cardPaymentDueBody: (p: CardPaymentDueParams) => string;
  merchantCapTitle: (p: MerchantCapParams) => string;
  merchantCapBody: (p: MerchantCapParams) => string;
  activationNudgeTitle: () => string;
  activationNudgeBody: () => string;
  shoppingReminderTitle: () => string;
  shoppingReminderBody: (product: string, extraCount: number) => string;
  shoppingDealTitle: () => string;
  shoppingDealBody: (product: string, merchant: string, dropPct: number) => string;
  inflationShieldTitle: () => string;
  inflationShieldBody: (product: string, monthlyChangePct: number) => string;
  monthlyWrappedTitle: () => string;
  monthlyWrappedBody: () => string;
  monthEndCloseoutTitle: () => string;
  monthEndCloseoutBody: () => string;
  groupActivityTitle: (groupName: string) => string;
  groupActivityBody: () => string;
  groupOwnerTitle: (groupName: string) => string;
  groupOwnerBody: () => string;
  groupReminderOweTitle: (groupName: string) => string;
  groupReminderOweBody: (p: GroupReminderParams) => string;
  groupReminderOwedTitle: (groupName: string) => string;
  groupReminderOwedBody: (p: GroupReminderParams) => string;
  possibleMergeTitle: (p: PossibleMergeParams) => string;
  possibleMergeBody: (p: PossibleMergeParams) => string;
  tripSettleUpTitle: (p: TripSettleUpParams) => string;
  tripSettleUpBody: (p: TripSettleUpParams) => string;
  accountInvitationTitle: (p: AccountInvitationParams) => string;
  accountInvitationBody: (p: AccountInvitationBodyParams) => string;
  splitPaymentClaimedTitle: (p: SplitPaymentClaimedTitleParams) => string;
  splitPaymentClaimedBody: (p: SplitPaymentClaimedBodyParams) => string;
  rateWatchHitTitle: (p: Pick<RateWatchHitParams, 'fromCurrency' | 'toCurrency'>) => string;
  rateWatchHitBody: (p: RateWatchHitParams) => string;
  splitItemFlaggedTitle: (p: SplitItemFlaggedTitleParams) => string;
  splitItemFlaggedBody: () => string;
  leafletPromoTitle: () => string;
  leafletPromoItem: (p: LeafletPromoItemParams) => string;
  leafletPromoBody: (items: string) => string;
}> = {
  en: {
    sharedExpenseTitle: ({ accountName }) => `New expense in "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} added ${currencyCode} ${amount} for ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Budget "${budgetName}" at ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `${currencyCode} ${spent} of ${currencyCode} ${total} used.`,
    budgetExceededTitle: ({ budgetName }) => `Budget "${budgetName}" exceeded!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `You've spent ${currencyCode} ${spent} of your ${currencyCode} ${total} budget.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% used`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Budget «${budgetName}» — ${categoryName} reached ${threshold}% of its limit`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} over limit`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Budget «${budgetName}» — ${categoryName} exceeded its allocation`,
    anomalyTitle: ({ categoryName }) => `Unusual spending on ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `You've spent ${percent}% more than usual on ${categoryName} this month.`,
    subscriptionActivatedTitle: () => 'Subscription Activated!',
    subscriptionActivatedBody: ({ tier }) => `Your trial has ended. ${tier} subscription is now active.`,
    paymentSuccessTitle: () => 'Payment Successful',
    paymentSuccessBody: ({ amount, currency, tier }) => `Payment of ${amount} ${currency} for ${tier} subscription was successful.`,
    paymentFailedTitle: () => 'Payment Failed',
    paymentFailedBody: () => 'Subscription payment failed. Please update your payment method to keep your access.',
    trialReminderTitle: () => 'Trial Ends Tomorrow',
    trialReminderBody: ({ tier }) => `Your ${tier} trial ends tomorrow. Payment will be charged after that.`,
    trialReminderEmailSubject: () => 'Your trial ends tomorrow',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Hi ${name}!</h2><p>Your <strong>${tier}</strong> trial ends tomorrow.</p><p>After the trial period, your card will be automatically charged for the subscription.</p><p>If you don't want to continue, cancel your subscription in the app's Subscription section.</p>`,
    trialReminderIn3Title: () => 'Trial Ends in 3 Days',
    trialReminderIn3Body: ({ tier }) => `Your ${tier} trial ends in 3 days. Payment will be charged after that.`,
    trialReminderIn3EmailSubject: () => 'Your trial ends in 3 days',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Hi ${name}!</h2><p>Your <strong>${tier}</strong> trial ends in 3 days.</p><p>After the trial period, your card will be automatically charged for the subscription.</p><p>If you don't want to continue, cancel your subscription in the app's Subscription section.</p>`,
    newReferralTitle: () => 'New Referral!',
    newReferralBody: ({ name }) => `Your friend ${name} joined using your referral code!`,
    referralQualifiedTitle: () => 'Referral Qualified!',
    referralQualifiedBody: ({ name, bonus }) => `Your referral ${name} is now active! You earned +${bonus} AI requests.`,
    referralMilestone5Title: () => '5 Referrals!',
    referralMilestone5Body: () => 'You earned a free month of Pro! Check your email.',
    debtUpcomingTitle: ({ contactName, days }) => `Debt due in ${days} day${days === 1 ? '' : 's'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `You lent ${currencyCode} ${amount} — repayment due soon`
        : `You borrowed ${currencyCode} ${amount} — repayment due soon`,
    debtOverdueTitle: ({ contactName }) => `Debt overdue: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${currencyCode} ${amount} you lent is now overdue`
        : `${currencyCode} ${amount} you borrowed is now overdue`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${currencyCode} ${amount} you lent is still unpaid`
        : `You still have not repaid ${currencyCode} ${amount}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Payment in ${days} days: ${name}` : days === 0 ? `Payment due today: ${name}` : `Payment overdue: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${currencyCode} ${amount}. Once it is paid, mark it in the app.`,
    recurringExpenseTitle: ({ description }) => `Time to pay: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Usually ${currencyCode} ${amount} (${RECURRING_PERIOD_LABELS.en[period]}). Tap to record the payment.`,
    recurringFinishedTitle: ({ description }) => `Payments finished: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Recorded in this series: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} mentioned you`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} got more expensive`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} charged ${currencyCode} ${newAmount}, up from ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Possible duplicate charge',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} charged ${currencyCode} ${amount} twice within two days. Worth checking.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} looks like a subscription`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} charges ${currencyCode} ${amount} regularly. Track it as a subscription?`,
    subscriptionReminderTitle: ({ name }) => `${name} renews in 3 days`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} will be charged for ${name}`,
    subscriptionChargedTitle: ({ name }) => `${name} charged`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} added to your expenses for ${name}`,
    trackingGapTitle: () => 'Time to log your expenses!',
    trackingGapBody: () => "You haven't recorded anything in 3+ days. Add a transaction to keep your budget on track.",
    cardPaymentDueTitle: () => 'Card payment due in 3 days',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Expected statement for ${accountName}: ${currencyCode} ${amount}. Due on the ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Merchant cap reached` : `Merchant cap: ${threshold}% used`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `You have spent ${currencyCode} ${spent} of ${cap} at ${merchant} this month.`,
    activationNudgeTitle: () => "Your first expense takes a few seconds",
    activationNudgeBody: () => "Snap any receipt and we'll fill in the shop, amount and items for you. Or type it in by hand.",
    shoppingReminderTitle: () => 'Time to restock?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `You usually rebuy ${product} and ${extraCount} more around now.`
        : `You usually rebuy ${product} around now.`,
    shoppingDealTitle: () => 'Price drop!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `${product} is ${dropPct}% cheaper at ${merchant} right now.`,
    inflationShieldTitle: () => 'Time to stock up?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `${product} prices are rising ~${monthlyChangePct}%/month — now's a good time to stock up.`,
    monthlyWrappedTitle: () => 'Your month in review is ready',
    monthlyWrappedBody: () => 'Top category, biggest purchase and how it compares with last month — swipe through it.',
    monthEndCloseoutTitle: () => 'Two days left in the month',
    monthEndCloseoutBody: () => "A few things to fix before it's locked into your history — it takes a minute.",
    groupActivityTitle: (groupName) => `New activity in "${groupName}"`,
    groupActivityBody: () => 'Someone added an expense or a payment. Open the group to see the balances.',
    groupOwnerTitle: (groupName) => `You are now the owner of "${groupName}"`,
    groupOwnerBody: () => 'You can manage its link, archive it or delete it.',
    groupReminderOweTitle: (g) => `Settle up in "${g}"`,
    groupReminderOweBody: (p) => `You owe ${p.amount} ${p.currencyCode} in "${p.groupName}". Tap to record a payment, even part of it.`,
    groupReminderOwedTitle: (g) => `"${g}": you are owed money`,
    groupReminderOwedBody: (p) => `You are owed ${p.amount} ${p.currencyCode} in "${p.groupName}". Share the group link to remind the others, or record a payment you received.`,
    possibleMergeTitle: ({ merchant }) => `Same purchase, two currencies? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} and ${amountB} ${currencyB} at ${merchant} look like one transaction. Merge them?`,
    tripSettleUpTitle: ({ tripName }) => `${tripName} has ended`,
    tripSettleUpBody: () => 'Time to settle up with your trip group',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} invited you`,
    accountInvitationBody: ({ accountName }) => `Join "${accountName}" — tap to accept or decline.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} says they paid`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Confirm the ${amount} ${currencyCode} payment in the app.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `${fromCurrency}/${toCurrency} target reached`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} is now ${rate} ${toCurrency}. Tap to exchange.`,
    splitItemFlaggedTitle: ({ name }) => `${name} flagged part of the split`,
    splitItemFlaggedBody: () => "They said something's wrong with their share. Open the app to check.",
    leafletPromoTitle: () => 'From a leaflet: your usual products',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} at ${p.chain} until ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, you usually pay ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `According to a leaflet: ${items}. Check in store.`,
  },
  ru: {
    sharedExpenseTitle: ({ accountName }) => `Новый расход в "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} добавил ${amount} ${currencyCode} за ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Бюджет "${budgetName}" использован на ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Потрачено ${spent} ${currencyCode} из ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `Бюджет "${budgetName}" превышен!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Потрачено ${spent} ${currencyCode} из запланированных ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: использовано ${threshold}%`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Бюджет «${budgetName}» — ${categoryName} достиг ${threshold}% лимита`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} превышена`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Бюджет «${budgetName}» — ${categoryName} превысила лимит категории`,
    anomalyTitle: ({ categoryName }) => `Необычные траты: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `В этом месяце вы потратили на ${percent}% больше обычного на ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Подписка активирована!',
    subscriptionActivatedBody: ({ tier }) => `Ваш пробный период завершён. Подписка ${tier} теперь активна.`,
    paymentSuccessTitle: () => 'Оплата прошла успешно',
    paymentSuccessBody: ({ amount, currency, tier }) => `Оплата ${amount} ${currency} за подписку ${tier} прошла успешно.`,
    paymentFailedTitle: () => 'Ошибка оплаты',
    paymentFailedBody: () => 'Не удалось списать оплату за подписку. Обновите платёжные данные, чтобы сохранить доступ.',
    trialReminderTitle: () => 'Пробный период заканчивается завтра',
    trialReminderBody: ({ tier }) => `Ваш пробный период ${tier} заканчивается завтра. После этого будет списана оплата.`,
    trialReminderEmailSubject: () => 'Ваш пробный период заканчивается завтра',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Привет, ${name}!</h2><p>Ваш пробный период <strong>${tier}</strong> заканчивается завтра.</p><p>После окончания пробного периода с вашей карты будет автоматически списана оплата за подписку.</p><p>Если вы не хотите продолжать, отмените подписку через раздел «Подписка» в приложении.</p>`,
    trialReminderIn3Title: () => 'Пробный период заканчивается через 3 дня',
    trialReminderIn3Body: ({ tier }) => `Ваш пробный период ${tier} заканчивается через 3 дня. После этого будет списана оплата.`,
    trialReminderIn3EmailSubject: () => 'Ваш пробный период заканчивается через 3 дня',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Привет, ${name}!</h2><p>Ваш пробный период <strong>${tier}</strong> заканчивается через 3 дня.</p><p>После окончания пробного периода с вашей карты будет автоматически списана оплата за подписку.</p><p>Если вы не хотите продолжать, отмените подписку через раздел «Подписка» в приложении.</p>`,
    newReferralTitle: () => 'Новый реферал!',
    newReferralBody: ({ name }) => `Ваш друг ${name} присоединился по вашему коду!`,
    referralQualifiedTitle: () => 'Реферал подтверждён!',
    referralQualifiedBody: ({ name, bonus }) => `Ваш реферал ${name} активен! Вы получили +${bonus} AI запросов.`,
    referralMilestone5Title: () => '5 рефералов!',
    referralMilestone5Body: () => 'Вы заработали бесплатный месяц Pro! Проверьте email.',
    debtUpcomingTitle: ({ contactName, days }) => `Долг через ${days} ${days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Вы одолжили ${amount} ${currencyCode} — срок погашения скоро`
        : `Вы заняли ${amount} ${currencyCode} — срок погашения скоро`,
    debtOverdueTitle: ({ contactName }) => `Долг просрочен: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, которые вы одолжили, просрочены`
        : `${amount} ${currencyCode}, которые вы заняли, просрочены`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, которые вы одолжили, всё ещё не возвращены`
        : `Вы всё ещё не вернули ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Платёж через ${days} дня: ${name}` : days === 0 ? `Сегодня срок платежа: ${name}` : `Платёж просрочен: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Когда оплатите, отметьте это в приложении.`,
    recurringExpenseTitle: ({ description }) => `Пора оплатить: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Обычно ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.ru[period]}). Нажмите, чтобы записать платёж.`,
    recurringFinishedTitle: ({ description }) => `Платежи завершены: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Записано в этой серии: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} упомянул вас`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} подорожал`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} списал ${currencyCode} ${newAmount} вместо ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Возможен повторный платёж',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} списал ${currencyCode} ${amount} дважды за два дня. Стоит проверить.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} похож на подписку`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} регулярно списывает ${currencyCode} ${amount}. Отслеживать как подписку?`,
    subscriptionReminderTitle: ({ name }) => `${name} продлится через 3 дня`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} будет списано за ${name}`,
    subscriptionChargedTitle: ({ name }) => `Списано за ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} добавлено в расходы за ${name}`,
    trackingGapTitle: () => 'Пора записать расходы!',
    trackingGapBody: () => 'Вы не записывали транзакции уже 3+ дня. Добавьте запись, чтобы бюджет был под контролем.',
    cardPaymentDueTitle: () => 'Платёж по карте через 3 дня',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Ожидаемая выписка по ${accountName}: ${amount} ${currencyCode}. Срок оплаты — ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Лимит на магазин исчерпан` : `Лимит на магазин: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `В этом месяце в «${merchant}» потрачено ${spent} из ${cap} ${currencyCode}.`,
    activationNudgeTitle: () => "Первый расход — за пару секунд",
    activationNudgeBody: () => "Сфотографируйте любой чек — магазин, сумму и позиции мы заполним сами. Или введите расход вручную.",
    shoppingReminderTitle: () => 'Пора пополнить запасы?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Обычно вы примерно сейчас покупаете ${product} и ещё ${extraCount}.`
        : `Обычно вы примерно сейчас покупаете ${product}.`,
    shoppingDealTitle: () => 'Снижение цены!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Цена на "${product}" упала на ${dropPct}% в ${merchant}.`,
    inflationShieldTitle: () => 'Пора запастись?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Цены на ${product} растут примерно на ${monthlyChangePct}% в месяц — сейчас хорошее время запастись.`,
    monthlyWrappedTitle: () => 'Итоги месяца готовы',
    monthlyWrappedBody: () => 'Главная категория, самая крупная покупка и сравнение с прошлым месяцем — листайте карточки.',
    monthEndCloseoutTitle: () => 'Осталось два дня месяца',
    monthEndCloseoutBody: () => 'Несколько мелочей стоит поправить, пока месяц не ушёл в историю — это займёт минуту.',
    groupActivityTitle: (groupName) => `Новая активность в «${groupName}»`,
    groupActivityBody: () => 'Кто-то добавил расход или платёж. Откройте группу, чтобы увидеть балансы.',
    groupOwnerTitle: (groupName) => `Теперь вы владелец группы «${groupName}»`,
    groupOwnerBody: () => 'Вы можете управлять ссылкой, архивировать или удалить группу.',
    groupReminderOweTitle: (g) => `Рассчитайтесь в «${g}»`,
    groupReminderOweBody: (p) => `Вы должны ${p.amount} ${p.currencyCode} в группе «${p.groupName}». Нажмите, чтобы отметить платёж — можно и часть суммы.`,
    groupReminderOwedTitle: (g) => `«${g}»: вам должны`,
    groupReminderOwedBody: (p) => `Вам должны ${p.amount} ${p.currencyCode} в группе «${p.groupName}». Поделитесь ссылкой на группу, чтобы напомнить, или отметьте полученный платёж.`,
    possibleMergeTitle: ({ merchant }) => `Одна покупка, две валюты? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} и ${amountB} ${currencyB} у ${merchant} похоже на одну транзакцию. Объединить?`,
    tripSettleUpTitle: ({ tripName }) => `Поездка "${tripName}" завершена`,
    tripSettleUpBody: () => 'Пора рассчитаться с группой поездки',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} пригласил вас`,
    accountInvitationBody: ({ accountName }) => `Присоединяйтесь к «${accountName}» — нажмите, чтобы принять или отклонить.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} говорит, что оплатил(а)`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Подтвердите платёж ${amount} ${currencyCode} в приложении.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Цель по курсу ${fromCurrency}/${toCurrency} достигнута`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} теперь ${rate} ${toCurrency}. Нажмите, чтобы обменять.`,
    splitItemFlaggedTitle: ({ name }) => `${name} отметил(а) проблему в счёте`,
    splitItemFlaggedBody: () => 'Говорит, что с его/её частью что-то не так. Откройте приложение, чтобы посмотреть.',
    leafletPromoTitle: () => 'В газетке: ваши обычные товары',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} в ${p.chain} до ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, обычно вы платите ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `По данным газетки: ${items}. Проверьте в магазине.`,
  },
  ua: {
    sharedExpenseTitle: ({ accountName }) => `Новий витрат у "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} додав ${amount} ${currencyCode} за ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Бюджет "${budgetName}" використано на ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Витрачено ${spent} ${currencyCode} з ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `Бюджет "${budgetName}" перевищено!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Витрачено ${spent} ${currencyCode} із запланованих ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: використано ${threshold}%`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Бюджет «${budgetName}» — ${categoryName} досяг ${threshold}% ліміту`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} перевищена`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Бюджет «${budgetName}» — ${categoryName} перевищила ліміт категорії`,
    anomalyTitle: ({ categoryName }) => `Незвичайні витрати: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Цього місяця ви витратили на ${percent}% більше за звичайне на ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Підписку активовано!',
    subscriptionActivatedBody: ({ tier }) => `Ваш пробний період завершено. Підписка ${tier} тепер активна.`,
    paymentSuccessTitle: () => 'Оплата пройшла успішно',
    paymentSuccessBody: ({ amount, currency, tier }) => `Оплата ${amount} ${currency} за підписку ${tier} пройшла успішно.`,
    paymentFailedTitle: () => 'Помилка оплати',
    paymentFailedBody: () => 'Не вдалося списати оплату за підписку. Оновіть платіжні дані, щоб зберегти доступ.',
    trialReminderTitle: () => 'Пробний період закінчується завтра',
    trialReminderBody: ({ tier }) => `Ваш пробний період ${tier} закінчується завтра. Після цього буде списано оплату.`,
    trialReminderEmailSubject: () => 'Ваш пробний період закінчується завтра',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Привіт, ${name}!</h2><p>Ваш пробний період <strong>${tier}</strong> закінчується завтра.</p><p>Після закінчення пробного періоду з вашої картки буде автоматично списано оплату за підписку.</p><p>Якщо ви не хочете продовжувати, скасуйте підписку в розділі «Підписка» в додатку.</p>`,
    trialReminderIn3Title: () => 'Пробний період закінчується через 3 дні',
    trialReminderIn3Body: ({ tier }) => `Ваш пробний період ${tier} закінчується через 3 дні. Після цього буде списано оплату.`,
    trialReminderIn3EmailSubject: () => 'Ваш пробний період закінчується через 3 дні',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Привіт, ${name}!</h2><p>Ваш пробний період <strong>${tier}</strong> закінчується через 3 дні.</p><p>Після закінчення пробного періоду з вашої картки буде автоматично списано оплату за підписку.</p><p>Якщо ви не хочете продовжувати, скасуйте підписку в розділі «Підписка» в додатку.</p>`,
    newReferralTitle: () => 'Новий реферал!',
    newReferralBody: ({ name }) => `Ваш друг ${name} приєднався за вашим кодом!`,
    referralQualifiedTitle: () => 'Реферал підтверджено!',
    referralQualifiedBody: ({ name, bonus }) => `Ваш реферал ${name} активний! Ви отримали +${bonus} AI запитів.`,
    referralMilestone5Title: () => '5 рефералів!',
    referralMilestone5Body: () => 'Ви заробили безкоштовний місяць Pro! Перевірте email.',
    debtUpcomingTitle: ({ contactName, days }) => `Борг через ${days} ${days === 1 ? 'день' : days < 5 ? 'дні' : 'днів'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Ви позичили ${amount} ${currencyCode} — термін погашення скоро`
        : `Ви взяли ${amount} ${currencyCode} — термін погашення скоро`,
    debtOverdueTitle: ({ contactName }) => `Борг прострочений: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, які ви позичили, прострочені`
        : `${amount} ${currencyCode}, які ви взяли, прострочені`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, які ви позичили, досі не повернуті`
        : `Ви досі не повернули ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Платіж через ${days} дні: ${name}` : days === 0 ? `Сьогодні термін платежу: ${name}` : `Платіж прострочено: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Коли сплатите, позначте це в застосунку.`,
    recurringExpenseTitle: ({ description }) => `Час сплатити: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Зазвичай ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.ua[period]}). Натисніть, щоб записати платіж.`,
    recurringFinishedTitle: ({ description }) => `Платежі завершено: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Записано в цій серії: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} згадав вас`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} подорожчав`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} списав ${currencyCode} ${newAmount} замість ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Можливий повторний платіж',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} списав ${currencyCode} ${amount} двічі за два дні. Варто перевірити.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} схожий на підписку`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} регулярно списує ${currencyCode} ${amount}. Відстежувати як підписку?`,
    subscriptionReminderTitle: ({ name }) => `${name} поновлюється через 3 дні`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} буде знято за ${name}`,
    subscriptionChargedTitle: ({ name }) => `Списано за ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} додано до витрат за ${name}`,
    trackingGapTitle: () => 'Час записати витрати!',
    trackingGapBody: () => 'Ви не записували транзакції вже 3+ дні. Додайте запис, щоб бюджет був під контролем.',
    cardPaymentDueTitle: () => 'Платіж за карткою за 3 дні',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Очікувана виписка за ${accountName}: ${amount} ${currencyCode}. Термін оплати — ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Ліміт на магазин вичерпано` : `Ліміт на магазин: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Цього місяця в «${merchant}» витрачено ${spent} із ${cap} ${currencyCode}.`,
    activationNudgeTitle: () => "Перша витрата — за пару секунд",
    activationNudgeBody: () => "Сфотографуйте будь-який чек — магазин, суму й позиції ми заповнимо самі. Або введіть витрату вручну.",
    shoppingReminderTitle: () => 'Час поповнити запаси?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Зазвичай приблизно зараз ви купуєте ${product} і ще ${extraCount}.`
        : `Зазвичай приблизно зараз ви купуєте ${product}.`,
    shoppingDealTitle: () => 'Зниження ціни!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Ціна на "${product}" впала на ${dropPct}% у ${merchant}.`,
    inflationShieldTitle: () => 'Час запастися?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Ціни на ${product} зростають приблизно на ${monthlyChangePct}% на місяць — зараз гарний час запастися.`,
    monthlyWrappedTitle: () => 'Підсумки місяця готові',
    monthlyWrappedBody: () => 'Головна категорія, найбільша покупка й порівняння з минулим місяцем — гортайте картки.',
    monthEndCloseoutTitle: () => 'Залишилось два дні місяця',
    monthEndCloseoutBody: () => 'Кілька дрібниць варто виправити, поки місяць не пішов в історію — це займе хвилину.',
    groupActivityTitle: (groupName) => `Нова активність у «${groupName}»`,
    groupActivityBody: () => 'Хтось додав витрату або платіж. Відкрийте групу, щоб побачити баланси.',
    groupOwnerTitle: (groupName) => `Тепер ви власник групи «${groupName}»`,
    groupOwnerBody: () => 'Ви можете керувати посиланням, архівувати або видалити групу.',
    groupReminderOweTitle: (g) => `Розрахуйтеся в «${g}»`,
    groupReminderOweBody: (p) => `Ви винні ${p.amount} ${p.currencyCode} у групі «${p.groupName}». Натисніть, щоб позначити платіж — можна й частину суми.`,
    groupReminderOwedTitle: (g) => `«${g}»: вам винні`,
    groupReminderOwedBody: (p) => `Вам винні ${p.amount} ${p.currencyCode} у групі «${p.groupName}». Поділіться посиланням на групу, щоб нагадати, або позначте отриманий платіж.`,
    possibleMergeTitle: ({ merchant }) => `Одна покупка, дві валюти? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} і ${amountB} ${currencyB} у ${merchant} схожі на одну транзакцію. Об'єднати?`,
    tripSettleUpTitle: ({ tripName }) => `Поїздка "${tripName}" завершена`,
    tripSettleUpBody: () => 'Час розрахуватися з групою поїздки',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} запросив вас`,
    accountInvitationBody: ({ accountName }) => `Приєднайтесь до «${accountName}» — торкніться, щоб прийняти або відхилити.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} каже, що оплатив(ла)`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Підтвердьте платіж ${amount} ${currencyCode} у застосунку.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Ціль за курсом ${fromCurrency}/${toCurrency} досягнута`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} тепер ${rate} ${toCurrency}. Натисніть, щоб обміняти.`,
    splitItemFlaggedTitle: ({ name }) => `${name} повідомив(ла) про проблему в рахунку`,
    splitItemFlaggedBody: () => 'Каже, що з його/її часткою щось не так. Відкрийте застосунок, щоб перевірити.',
    leafletPromoTitle: () => 'У газетці: ваші звичні товари',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} в ${p.chain} до ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, зазвичай ви платите ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `За даними газетки: ${items}. Перевірте в магазині.`,
  },
  pl: {
    sharedExpenseTitle: ({ accountName }) => `Nowy wydatek w "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} dodał ${amount} ${currencyCode} za ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Budżet "${budgetName}" wykorzystany w ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Wydano ${spent} ${currencyCode} z ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `Budżet "${budgetName}" przekroczony!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Wydano ${spent} ${currencyCode} z planowanych ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% wykorzystane`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Budżet «${budgetName}» — ${categoryName} osiągnął ${threshold}% limitu`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} przekroczona`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Budżet «${budgetName}» — ${categoryName} przekroczyła limit kategorii`,
    anomalyTitle: ({ categoryName }) => `Nietypowe wydatki: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `W tym miesiącu wydałeś ${percent}% więcej niż zwykle na ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Subskrypcja aktywowana!',
    subscriptionActivatedBody: ({ tier }) => `Twój okres próbny się zakończył. Subskrypcja ${tier} jest teraz aktywna.`,
    paymentSuccessTitle: () => 'Płatność zakończona sukcesem',
    paymentSuccessBody: ({ amount, currency, tier }) => `Płatność ${amount} ${currency} za subskrypcję ${tier} zakończona sukcesem.`,
    paymentFailedTitle: () => 'Błąd płatności',
    paymentFailedBody: () => 'Nie udało się pobrać opłaty za subskrypcję. Zaktualizuj dane płatnicze, aby zachować dostęp.',
    trialReminderTitle: () => 'Okres próbny kończy się jutro',
    trialReminderBody: ({ tier }) => `Twój okres próbny ${tier} kończy się jutro. Po tym zostanie pobrana opłata.`,
    trialReminderEmailSubject: () => 'Twój okres próbny kończy się jutro',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Cześć ${name}!</h2><p>Twój okres próbny <strong>${tier}</strong> kończy się jutro.</p><p>Po zakończeniu okresu próbnego z Twojej karty zostanie automatycznie pobrana opłata za subskrypcję.</p><p>Jeśli nie chcesz kontynuować, anuluj subskrypcję w sekcji „Subskrypcja" w aplikacji.</p>`,
    trialReminderIn3Title: () => 'Okres próbny kończy się za 3 dni',
    trialReminderIn3Body: ({ tier }) => `Twój okres próbny ${tier} kończy się za 3 dni. Po tym zostanie pobrana opłata.`,
    trialReminderIn3EmailSubject: () => 'Twój okres próbny kończy się za 3 dni',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Cześć ${name}!</h2><p>Twój okres próbny <strong>${tier}</strong> kończy się za 3 dni.</p><p>Po zakończeniu okresu próbnego z Twojej karty zostanie automatycznie pobrana opłata za subskrypcję.</p><p>Jeśli nie chcesz kontynuować, anuluj subskrypcję w sekcji „Subskrypcja" w aplikacji.</p>`,
    newReferralTitle: () => 'Nowe polecenie!',
    newReferralBody: ({ name }) => `Twój znajomy ${name} dołączył z twoim kodem!`,
    referralQualifiedTitle: () => 'Polecenie potwierdzone!',
    referralQualifiedBody: ({ name, bonus }) => `Twoje polecenie ${name} jest aktywne! Otrzymałeś +${bonus} zapytań AI.`,
    referralMilestone5Title: () => '5 poleceń!',
    referralMilestone5Body: () => 'Zdobyłeś darmowy miesiąc Pro! Sprawdź email.',
    debtUpcomingTitle: ({ contactName, days }) => `Dług za ${days} ${days === 1 ? 'dzień' : 'dni'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Pożyczyłeś ${amount} ${currencyCode} — termin spłaty wkrótce`
        : `Masz do oddania ${amount} ${currencyCode} — termin spłaty wkrótce`,
    debtOverdueTitle: ({ contactName }) => `Dług przeterminowany: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, które pożyczyłeś, jest przeterminowane`
        : `Minął termin oddania ${amount} ${currencyCode}`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Pożyczone przez Ciebie ${amount} ${currencyCode} nadal nie wróciło`
        : `Nadal masz do oddania ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Płatność za ${days} dni: ${name}` : days === 0 ? `Dziś termin płatności: ${name}` : `Płatność po terminie: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Po zapłaceniu oznacz ją w aplikacji.`,
    recurringExpenseTitle: ({ description }) => `Czas zapłacić: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Zwykle ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.pl[period]}). Dotknij, aby zapisać płatność.`,
    recurringFinishedTitle: ({ description }) => `Koniec płatności: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Zapisano w tej serii: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} wspomniał o tobie`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} podrożał`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} pobrał ${currencyCode} ${newAmount} zamiast ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Możliwa podwójna płatność',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} pobrał ${currencyCode} ${amount} dwa razy w ciągu dwóch dni. Warto sprawdzić.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} wygląda na subskrypcję`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} regularnie pobiera ${currencyCode} ${amount}. Śledzić jako subskrypcję?`,
    subscriptionReminderTitle: ({ name }) => `${name} odnawia się za 3 dni`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} zostanie pobrane za ${name}`,
    subscriptionChargedTitle: ({ name }) => `Pobrano za ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} dodano do wydatków za ${name}`,
    trackingGapTitle: () => 'Czas zapisać wydatki!',
    trackingGapBody: () => 'Nie rejestrowałeś transakcji od ponad 3 dni. Dodaj wpis, żeby budżet był pod kontrolą.',
    cardPaymentDueTitle: () => 'Płatność za kartę za 3 dni',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Spodziewany wyciąg dla ${accountName}: ${amount} ${currencyCode}. Termin płatności: ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Limit w sklepie wyczerpany` : `Limit w sklepie: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `W tym miesiącu w „${merchant}” wydano ${spent} z ${cap} ${currencyCode}.`,
    activationNudgeTitle: () => "Pierwszy wydatek w kilka sekund",
    activationNudgeBody: () => "Zrób zdjęcie dowolnego paragonu — sklep, kwotę i pozycje uzupełnimy sami. Albo wpisz wydatek ręcznie.",
    shoppingReminderTitle: () => 'Czas na uzupełnienie zapasów?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Zwykle kupujesz teraz ${product} i jeszcze ${extraCount} innych produktów.`
        : `Zwykle kupujesz teraz ${product}.`,
    shoppingDealTitle: () => 'Obniżka ceny!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Cena "${product}" spadła o ${dropPct}% w ${merchant}.`,
    inflationShieldTitle: () => 'Czas na zapasy?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Ceny "${product}" rosną o ok. ${monthlyChangePct}%/miesiąc — to dobry moment, żeby zrobić zapas.`,
    monthlyWrappedTitle: () => 'Podsumowanie miesiąca gotowe',
    monthlyWrappedBody: () => 'Główna kategoria, największy zakup i porównanie z poprzednim miesiącem — przesuń karty.',
    monthEndCloseoutTitle: () => 'Zostały dwa dni miesiąca',
    monthEndCloseoutBody: () => 'Kilka rzeczy warto poprawić, zanim miesiąc trafi do historii — to zajmie minutę.',
    groupActivityTitle: (groupName) => `Nowa aktywność w „${groupName}”`,
    groupActivityBody: () => 'Ktoś dodał wydatek lub płatność. Otwórz grupę, aby zobaczyć salda.',
    groupOwnerTitle: (groupName) => `Jesteś teraz właścicielem grupy „${groupName}”`,
    groupOwnerBody: () => 'Możesz zarządzać linkiem, zarchiwizować lub usunąć grupę.',
    groupReminderOweTitle: (g) => `Rozlicz się w „${g}”`,
    groupReminderOweBody: (p) => `Masz do oddania ${p.amount} ${p.currencyCode} w grupie „${p.groupName}”. Dotknij, aby zapisać płatność — nawet część kwoty.`,
    groupReminderOwedTitle: (g) => `„${g}”: należą Ci się pieniądze`,
    groupReminderOwedBody: (p) => `Należy Ci się ${p.amount} ${p.currencyCode} w grupie „${p.groupName}”. Udostępnij link do grupy, aby przypomnieć innym, albo zapisz otrzymaną płatność.`,
    possibleMergeTitle: ({ merchant }) => `Ten sam zakup, dwie waluty? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} i ${amountB} ${currencyB} u ${merchant} wyglądają jak jedna transakcja. Połączyć?`,
    tripSettleUpTitle: ({ tripName }) => `Wyjazd "${tripName}" się zakończył`,
    tripSettleUpBody: () => 'Czas rozliczyć się z grupą wyjazdową',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} zaprosił(a) Cię`,
    accountInvitationBody: ({ accountName }) => `Dołącz do "${accountName}" — dotknij, aby zaakceptować lub odrzucić.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} mówi, że zapłacił(a)`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Potwierdź płatność ${amount} ${currencyCode} w aplikacji.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Cel kursu ${fromCurrency}/${toCurrency} osiągnięty`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} to teraz ${rate} ${toCurrency}. Dotknij, aby wymienić.`,
    splitItemFlaggedTitle: ({ name }) => `${name} zgłosił(a) problem z podziałem`,
    splitItemFlaggedBody: () => 'Mówi, że coś jest nie tak z jego/jej częścią. Otwórz aplikację, aby sprawdzić.',
    leafletPromoTitle: () => 'W gazetce: Twoje zwykłe produkty',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} w ${p.chain} do ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, zwykle płacisz ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Według gazetki: ${items}. Sprawdź w sklepie.`,
  },
  es: {
    sharedExpenseTitle: ({ accountName }) => `Nuevo gasto en "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} agregó ${amount} ${currencyCode} por ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Presupuesto "${budgetName}" al ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Gastado ${spent} ${currencyCode} de ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `¡Presupuesto "${budgetName}" superado!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Has gastado ${spent} ${currencyCode} de tu presupuesto de ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% usado`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Presupuesto «${budgetName}» — ${categoryName} alcanzó el ${threshold}% de su límite`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} superada`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Presupuesto «${budgetName}» — ${categoryName} superó el límite de su categoría`,
    anomalyTitle: ({ categoryName }) => `Gasto inusual en ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Has gastado ${percent}% más de lo habitual en ${categoryName} este mes.`,
    subscriptionActivatedTitle: () => '¡Suscripción activada!',
    subscriptionActivatedBody: ({ tier }) => `Tu periodo de prueba ha terminado. La suscripción ${tier} está activa.`,
    paymentSuccessTitle: () => 'Pago exitoso',
    paymentSuccessBody: ({ amount, currency, tier }) => `El pago de ${amount} ${currency} por la suscripción ${tier} fue exitoso.`,
    paymentFailedTitle: () => 'Error de pago',
    paymentFailedBody: () => 'No se pudo cobrar la suscripción. Actualiza tu método de pago para mantener el acceso.',
    trialReminderTitle: () => 'La prueba termina mañana',
    trialReminderBody: ({ tier }) => `Tu periodo de prueba ${tier} termina mañana. Después se cobrará el pago.`,
    trialReminderEmailSubject: () => 'Tu periodo de prueba termina mañana',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>¡Hola ${name}!</h2><p>Tu periodo de prueba <strong>${tier}</strong> termina mañana.</p><p>Después del periodo de prueba, se cobrará automáticamente a tu tarjeta la suscripción.</p><p>Si no deseas continuar, cancela tu suscripción en la sección "Suscripción" de la app.</p>`,
    trialReminderIn3Title: () => 'La prueba termina en 3 días',
    trialReminderIn3Body: ({ tier }) => `Tu periodo de prueba ${tier} termina en 3 días. Después se cobrará el pago.`,
    trialReminderIn3EmailSubject: () => 'Tu periodo de prueba termina en 3 días',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>¡Hola ${name}!</h2><p>Tu periodo de prueba <strong>${tier}</strong> termina en 3 días.</p><p>Después del periodo de prueba, se cobrará automáticamente a tu tarjeta la suscripción.</p><p>Si no deseas continuar, cancela tu suscripción en la sección "Suscripción" de la app.</p>`,
    newReferralTitle: () => '¡Nuevo referido!',
    newReferralBody: ({ name }) => `¡Tu amigo ${name} se unió con tu código!`,
    referralQualifiedTitle: () => '¡Referido confirmado!',
    referralQualifiedBody: ({ name, bonus }) => `¡Tu referido ${name} está activo! Ganaste +${bonus} solicitudes AI.`,
    referralMilestone5Title: () => '¡5 referidos!',
    referralMilestone5Body: () => '¡Ganaste un mes gratis de Pro! Revisa tu email.',
    debtUpcomingTitle: ({ contactName, days }) => `Deuda en ${days} día${days === 1 ? '' : 's'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Prestaste ${currencyCode} ${amount} — vencimiento pronto`
        : `Tomaste prestado ${currencyCode} ${amount} — vencimiento pronto`,
    debtOverdueTitle: ({ contactName }) => `Deuda vencida: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${currencyCode} ${amount} que prestaste está vencido`
        : `${currencyCode} ${amount} que tomaste prestado está vencido`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Aún no te han devuelto ${amount} ${currencyCode}`
        : `Aún no has devuelto ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Pago en ${days} días: ${name}` : days === 0 ? `El pago vence hoy: ${name}` : `Pago vencido: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${currencyCode} ${amount}. Cuando lo pagues, márcalo en la app.`,
    recurringExpenseTitle: ({ description }) => `Toca pagar: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Normalmente ${currencyCode} ${amount} (${RECURRING_PERIOD_LABELS.es[period]}). Toca para registrar el pago.`,
    recurringFinishedTitle: ({ description }) => `Pagos terminados: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Registrado en esta serie: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} te mencionó`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} ha subido de precio`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} cobró ${currencyCode} ${newAmount}, antes ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Posible cargo duplicado',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobró ${currencyCode} ${amount} dos veces en dos días. Conviene revisarlo.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} parece una suscripción`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobra ${currencyCode} ${amount} con regularidad. ¿Quieres seguirla como suscripción?`,
    subscriptionReminderTitle: ({ name }) => `${name} se renueva en 3 días`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} se cobrarán por ${name}`,
    subscriptionChargedTitle: ({ name }) => `${name} cobrado`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} añadido a tus gastos por ${name}`,
    trackingGapTitle: () => '¡Es hora de registrar tus gastos!',
    trackingGapBody: () => 'No has registrado transacciones en más de 3 días. Añade un registro para mantener tu presupuesto al día.',
    cardPaymentDueTitle: () => 'Pago de la tarjeta en 3 días',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Extracto previsto de ${accountName}: ${amount} ${currencyCode}. Vence el ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Límite del comercio alcanzado` : `Límite del comercio: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Este mes has gastado ${spent} de ${cap} ${currencyCode} en ${merchant}.`,
    activationNudgeTitle: () => "Tu primer gasto en unos segundos",
    activationNudgeBody: () => "Haz una foto de cualquier recibo y rellenamos la tienda, el importe y los artículos por ti. O escríbelo a mano.",
    shoppingReminderTitle: () => '¿Hora de reabastecer?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Sueles volver a comprar ${product} y ${extraCount} más por estas fechas.`
        : `Sueles volver a comprar ${product} por estas fechas.`,
    shoppingDealTitle: () => '¡Bajada de precio!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `El precio de "${product}" bajó un ${dropPct}% en ${merchant}.`,
    inflationShieldTitle: () => '¿Hora de abastecerte?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Los precios de ${product} suben ~${monthlyChangePct}%/mes — es un buen momento para abastecerte.`,
    monthlyWrappedTitle: () => 'Tu resumen del mes está listo',
    monthlyWrappedBody: () => 'Categoría principal, la compra más grande y la comparación con el mes pasado: desliza las tarjetas.',
    monthEndCloseoutTitle: () => 'Quedan dos días del mes',
    monthEndCloseoutBody: () => 'Conviene corregir unas cosas antes de que el mes pase al historial: lleva un minuto.',
    groupActivityTitle: (groupName) => `Nueva actividad en «${groupName}»`,
    groupActivityBody: () => 'Alguien añadió un gasto o un pago. Abre el grupo para ver los saldos.',
    groupOwnerTitle: (groupName) => `Ahora eres el propietario de «${groupName}»`,
    groupOwnerBody: () => 'Puedes gestionar su enlace, archivarlo o eliminarlo.',
    groupReminderOweTitle: (g) => `Ajusta cuentas en «${g}»`,
    groupReminderOweBody: (p) => `Debes ${p.amount} ${p.currencyCode} en «${p.groupName}». Toca para registrar un pago, aunque sea parcial.`,
    groupReminderOwedTitle: (g) => `«${g}»: te deben dinero`,
    groupReminderOwedBody: (p) => `Te deben ${p.amount} ${p.currencyCode} en «${p.groupName}». Comparte el enlace del grupo para recordárselo o registra un pago que hayas recibido.`,
    possibleMergeTitle: ({ merchant }) => `¿La misma compra, dos monedas? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} y ${amountB} ${currencyB} en ${merchant} parecen una sola transacción. ¿Fusionarlos?`,
    tripSettleUpTitle: ({ tripName }) => `El viaje "${tripName}" ha terminado`,
    tripSettleUpBody: () => 'Es hora de saldar cuentas con tu grupo de viaje',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} te ha invitado`,
    accountInvitationBody: ({ accountName }) => `Únete a "${accountName}" — toca para aceptar o rechazar.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} dice que pagó`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Confirma el pago de ${amount} ${currencyCode} en la app.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Objetivo de ${fromCurrency}/${toCurrency} alcanzado`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} ahora es ${rate} ${toCurrency}. Toca para cambiar.`,
    splitItemFlaggedTitle: ({ name }) => `${name} reportó un problema con la cuenta`,
    splitItemFlaggedBody: () => 'Dice que algo no está bien con su parte. Abre la app para revisarlo.',
    leafletPromoTitle: () => 'En un folleto: tus productos habituales',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} en ${p.chain} hasta el ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, sueles pagar ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Según un folleto: ${items}. Compruébalo en la tienda.`,
  },
  fr: {
    sharedExpenseTitle: ({ accountName }) => `Nouvelle dépense dans "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} a ajouté ${amount} ${currencyCode} pour ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Budget "${budgetName}" à ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `${spent} ${currencyCode} dépensés sur ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `Budget "${budgetName}" dépassé !`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Vous avez dépensé ${spent} ${currencyCode} sur votre budget de ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName} : ${threshold}% utilisé`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Budget «${budgetName}» — ${categoryName} a atteint ${threshold}% de sa limite`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} dépassée`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Budget «${budgetName}» — ${categoryName} a dépassé la limite de sa catégorie`,
    anomalyTitle: ({ categoryName }) => `Dépense inhabituellement élevée : ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Vous avez dépensé ${percent}% de plus que d'habitude pour ${categoryName} ce mois-ci.`,
    subscriptionActivatedTitle: () => 'Abonnement activé !',
    subscriptionActivatedBody: ({ tier }) => `Votre essai est terminé. L'abonnement ${tier} est maintenant actif.`,
    paymentSuccessTitle: () => 'Paiement réussi',
    paymentSuccessBody: ({ amount, currency, tier }) => `Le paiement de ${amount} ${currency} pour l'abonnement ${tier} a réussi.`,
    paymentFailedTitle: () => 'Échec du paiement',
    paymentFailedBody: () => 'Le paiement de l\'abonnement a échoué. Veuillez mettre à jour votre moyen de paiement.',
    trialReminderTitle: () => 'L\'essai se termine demain',
    trialReminderBody: ({ tier }) => `Votre essai ${tier} se termine demain. Le paiement sera prélevé après.`,
    trialReminderEmailSubject: () => 'Votre essai se termine demain',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Bonjour ${name} !</h2><p>Votre essai <strong>${tier}</strong> se termine demain.</p><p>Après la période d'essai, votre carte sera automatiquement débitée pour l'abonnement.</p><p>Si vous ne souhaitez pas continuer, annulez votre abonnement dans la section « Abonnement » de l'application.</p>`,
    trialReminderIn3Title: () => 'L\'essai se termine dans 3 jours',
    trialReminderIn3Body: ({ tier }) => `Votre essai ${tier} se termine dans 3 jours. Le paiement sera prélevé après.`,
    trialReminderIn3EmailSubject: () => 'Votre essai se termine dans 3 jours',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Bonjour ${name} !</h2><p>Votre essai <strong>${tier}</strong> se termine dans 3 jours.</p><p>Après la période d'essai, votre carte sera automatiquement débitée pour l'abonnement.</p><p>Si vous ne souhaitez pas continuer, annulez votre abonnement dans la section « Abonnement » de l'application.</p>`,
    newReferralTitle: () => 'Nouveau parrainage !',
    newReferralBody: ({ name }) => `Votre ami ${name} a rejoint avec votre code !`,
    referralQualifiedTitle: () => 'Parrainage confirmé !',
    referralQualifiedBody: ({ name, bonus }) => `Votre filleul ${name} est actif ! Vous avez gagné +${bonus} requêtes AI.`,
    referralMilestone5Title: () => '5 parrainages !',
    referralMilestone5Body: () => 'Vous avez gagné un mois Pro gratuit ! Vérifiez votre email.',
    debtUpcomingTitle: ({ contactName, days }) => `Dette dans ${days} jour${days === 1 ? '' : 's'} : ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Vous avez prêté ${amount} ${currencyCode} — échéance prochaine`
        : `Vous avez emprunté ${amount} ${currencyCode} — échéance prochaine`,
    debtOverdueTitle: ({ contactName }) => `Dette en retard : ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode} que vous avez prêté est en retard`
        : `${amount} ${currencyCode} que vous avez emprunté est en retard`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Les ${amount} ${currencyCode} que vous avez prêtés ne sont toujours pas remboursés`
        : `Vous n’avez toujours pas remboursé ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Paiement dans ${days} jours : ${name}` : days === 0 ? `Paiement à régler aujourd'hui : ${name}` : `Paiement en retard : ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Une fois payé, indiquez-le dans l'application.`,
    recurringExpenseTitle: ({ description }) => `C'est le moment de payer : ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Habituellement ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.fr[period]}). Touchez pour enregistrer le paiement.`,
    recurringFinishedTitle: ({ description }) => `Paiements terminés : ${description}`,
    recurringFinishedBody: ({ recorded }) => `Enregistré dans cette série : ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} vous a mentionné`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} a augmenté`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} a prélevé ${currencyCode} ${newAmount} au lieu de ${currencyCode} ${oldAmount} (+${percent} %).`,
    duplicateChargeTitle: () => 'Possible double prélèvement',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} a prélevé ${currencyCode} ${amount} deux fois en deux jours. À vérifier.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} ressemble à un abonnement`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} prélève ${currencyCode} ${amount} régulièrement. Le suivre comme abonnement ?`,
    subscriptionReminderTitle: ({ name }) => `${name} se renouvelle dans 3 jours`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} seront prélevés pour ${name}`,
    subscriptionChargedTitle: ({ name }) => `${name} prélevé`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} ajouté à vos dépenses pour ${name}`,
    trackingGapTitle: () => "Il est temps d'enregistrer vos dépenses !",
    trackingGapBody: () => "Vous n'avez enregistré aucune transaction depuis plus de 3 jours. Ajoutez une entrée pour rester dans votre budget.",
    cardPaymentDueTitle: () => 'Paiement de la carte dans 3 jours',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Relevé prévu pour ${accountName} : ${amount} ${currencyCode}. Échéance le ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Plafond du commerçant atteint` : `Plafond du commerçant : ${threshold} %`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Ce mois-ci, vous avez dépensé ${spent} sur ${cap} ${currencyCode} chez ${merchant}.`,
    activationNudgeTitle: () => "Votre première dépense en quelques secondes",
    activationNudgeBody: () => "Prenez en photo n'importe quel ticket : on remplit le magasin, le montant et les articles pour vous. Ou saisissez-la à la main.",
    shoppingReminderTitle: () => 'Temps de faire le plein ?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Vous rachetez généralement ${product} et ${extraCount} autre(s) article(s) vers cette période.`
        : `Vous rachetez généralement ${product} vers cette période.`,
    shoppingDealTitle: () => 'Baisse de prix !',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Le prix de "${product}" a baissé de ${dropPct}% chez ${merchant}.`,
    inflationShieldTitle: () => 'Le moment de faire des stocks ?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Le prix de ${product} augmente d'environ ${monthlyChangePct}%/mois — c'est le bon moment pour faire des stocks.`,
    monthlyWrappedTitle: () => 'Le bilan de votre mois est prêt',
    monthlyWrappedBody: () => 'Catégorie principale, plus gros achat et comparaison avec le mois dernier : faites défiler les cartes.',
    monthEndCloseoutTitle: () => 'Il reste deux jours dans le mois',
    monthEndCloseoutBody: () => "Quelques points à corriger avant que le mois n'entre dans l'historique — une minute suffit.",
    groupActivityTitle: (groupName) => `Nouvelle activité dans « ${groupName} »`,
    groupActivityBody: () => "Quelqu'un a ajouté une dépense ou un paiement. Ouvrez le groupe pour voir les soldes.",
    groupOwnerTitle: (groupName) => `Vous êtes maintenant propriétaire de « ${groupName} »`,
    groupOwnerBody: () => 'Vous pouvez gérer son lien, l’archiver ou le supprimer.',
    groupReminderOweTitle: (g) => `Réglez vos comptes dans « ${g} »`,
    groupReminderOweBody: (p) => `Vous devez ${p.amount} ${p.currencyCode} dans « ${p.groupName} ». Touchez pour enregistrer un paiement, même partiel.`,
    groupReminderOwedTitle: (g) => `« ${g} » : on vous doit de l’argent`,
    groupReminderOwedBody: (p) => `On vous doit ${p.amount} ${p.currencyCode} dans « ${p.groupName} ». Partagez le lien du groupe pour le rappeler aux autres, ou enregistrez un paiement reçu.`,
    possibleMergeTitle: ({ merchant }) => `Même achat, deux devises ? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} et ${amountB} ${currencyB} chez ${merchant} semblent être une seule transaction. Les fusionner ?`,
    tripSettleUpTitle: ({ tripName }) => `Le voyage "${tripName}" est terminé`,
    tripSettleUpBody: () => 'Il est temps de faire les comptes avec votre groupe de voyage',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} vous a invité(e)`,
    accountInvitationBody: ({ accountName }) => `Rejoignez "${accountName}" — appuyez pour accepter ou refuser.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} dit avoir payé`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Confirmez le paiement de ${amount} ${currencyCode} dans l'application.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Objectif de taux ${fromCurrency}/${toCurrency} atteint`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} vaut maintenant ${rate} ${toCurrency}. Touchez pour échanger.`,
    splitItemFlaggedTitle: ({ name }) => `${name} a signalé un problème avec l'addition`,
    splitItemFlaggedBody: () => "Il/elle dit que quelque chose ne va pas avec sa part. Ouvre l'application pour vérifier.",
    leafletPromoTitle: () => 'Dans un prospectus : vos produits habituels',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} chez ${p.chain} jusqu'au ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, vous payez d'habitude ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `D'après un prospectus : ${items}. Vérifiez en magasin.`,
  },
  de: {
    sharedExpenseTitle: ({ accountName }) => `Neue Ausgabe in "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} hat ${amount} ${currencyCode} für ${description} hinzugefügt`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Budget "${budgetName}" zu ${threshold}% genutzt`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `${spent} ${currencyCode} von ${total} ${currencyCode} ausgegeben.`,
    budgetExceededTitle: ({ budgetName }) => `Budget "${budgetName}" überschritten!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Du hast ${spent} ${currencyCode} von deinem Budget von ${total} ${currencyCode} ausgegeben.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% genutzt`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Budget «${budgetName}» — ${categoryName} hat ${threshold}% des Limits erreicht`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} überschritten`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Budget «${budgetName}» — ${categoryName} hat das Kategorienlimit überschritten`,
    anomalyTitle: ({ categoryName }) => `Ungewöhnliche Ausgaben: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Du hast diesen Monat ${percent}% mehr als üblich für ${categoryName} ausgegeben.`,
    subscriptionActivatedTitle: () => 'Abonnement aktiviert!',
    subscriptionActivatedBody: ({ tier }) => `Deine Testphase ist beendet. Das ${tier}-Abonnement ist jetzt aktiv.`,
    paymentSuccessTitle: () => 'Zahlung erfolgreich',
    paymentSuccessBody: ({ amount, currency, tier }) => `Zahlung von ${amount} ${currency} für das ${tier}-Abonnement war erfolgreich.`,
    paymentFailedTitle: () => 'Zahlungsfehler',
    paymentFailedBody: () => 'Die Abbuchung für das Abonnement ist fehlgeschlagen. Bitte aktualisiere deine Zahlungsdaten.',
    trialReminderTitle: () => 'Testphase endet morgen',
    trialReminderBody: ({ tier }) => `Deine ${tier}-Testphase endet morgen. Danach wird die Zahlung abgebucht.`,
    trialReminderEmailSubject: () => 'Deine Testphase endet morgen',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Hallo ${name}!</h2><p>Deine <strong>${tier}</strong>-Testphase endet morgen.</p><p>Nach der Testphase wird deine Karte automatisch für das Abonnement belastet.</p><p>Wenn du nicht fortfahren möchtest, kündige dein Abonnement im Abschnitt „Abonnement" der App.</p>`,
    trialReminderIn3Title: () => 'Testphase endet in 3 Tagen',
    trialReminderIn3Body: ({ tier }) => `Deine ${tier}-Testphase endet in 3 Tagen. Danach wird die Zahlung abgebucht.`,
    trialReminderIn3EmailSubject: () => 'Deine Testphase endet in 3 Tagen',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Hallo ${name}!</h2><p>Deine <strong>${tier}</strong>-Testphase endet in 3 Tagen.</p><p>Nach der Testphase wird deine Karte automatisch für das Abonnement belastet.</p><p>Wenn du nicht fortfahren möchtest, kündige dein Abonnement im Abschnitt „Abonnement" der App.</p>`,
    newReferralTitle: () => 'Neue Empfehlung!',
    newReferralBody: ({ name }) => `Dein Freund ${name} ist mit deinem Code beigetreten!`,
    referralQualifiedTitle: () => 'Empfehlung bestätigt!',
    referralQualifiedBody: ({ name, bonus }) => `Deine Empfehlung ${name} ist aktiv! Du hast +${bonus} AI-Anfragen verdient.`,
    referralMilestone5Title: () => '5 Empfehlungen!',
    referralMilestone5Body: () => 'Du hast einen kostenlosen Monat Pro verdient! Prüfe deine E-Mail.',
    debtUpcomingTitle: ({ contactName, days }) => `Schulden in ${days} Tag${days === 1 ? '' : 'en'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Du hast ${amount} ${currencyCode} geliehen — Fälligkeit bald`
        : `Du hast ${amount} ${currencyCode} geliehen bekommen — Fälligkeit bald`,
    debtOverdueTitle: ({ contactName }) => `Schulden überfällig: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, die du geliehen hast, sind überfällig`
        : `${amount} ${currencyCode}, die du geliehen bekommen hast, sind überfällig`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Verliehene ${amount} ${currencyCode} sind noch nicht zurückgezahlt`
        : `Du hast ${amount} ${currencyCode} noch nicht zurückgezahlt`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Zahlung in ${days} Tagen: ${name}` : days === 0 ? `Zahlung heute fällig: ${name}` : `Zahlung überfällig: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Markiere sie nach dem Bezahlen in der App.`,
    recurringExpenseTitle: ({ description }) => `Zahlung fällig: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Meist ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.de[period]}). Tippen, um die Zahlung zu erfassen.`,
    recurringFinishedTitle: ({ description }) => `Zahlungen beendet: ${description}`,
    recurringFinishedBody: ({ recorded }) => `In dieser Serie erfasst: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} hat dich erwähnt`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} ist teurer geworden`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} hat ${currencyCode} ${newAmount} statt ${currencyCode} ${oldAmount} abgebucht (+${percent} %).`,
    duplicateChargeTitle: () => 'Mögliche doppelte Abbuchung',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} hat ${currencyCode} ${amount} zweimal innerhalb von zwei Tagen abgebucht. Bitte prüfen.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} sieht nach einem Abo aus`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} bucht regelmäßig ${currencyCode} ${amount} ab. Als Abo verfolgen?`,
    subscriptionReminderTitle: ({ name }) => `${name} verlängert sich in 3 Tagen`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} wird für ${name} abgebucht`,
    subscriptionChargedTitle: ({ name }) => `${name} abgebucht`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} zu deinen Ausgaben für ${name} hinzugefügt`,
    trackingGapTitle: () => 'Zeit, deine Ausgaben einzutragen!',
    trackingGapBody: () => 'Du hast seit über 3 Tagen keine Transaktionen erfasst. Trag eine ein, um dein Budget im Blick zu behalten.',
    cardPaymentDueTitle: () => 'Kartenzahlung in 3 Tagen fällig',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Erwartete Abrechnung für ${accountName}: ${amount} ${currencyCode}. Fällig am ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Händlerlimit erreicht` : `Händlerlimit: ${threshold} %`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Diesen Monat haben Sie bei ${merchant} ${spent} von ${cap} ${currencyCode} ausgegeben.`,
    activationNudgeTitle: () => "Deine erste Ausgabe in wenigen Sekunden",
    activationNudgeBody: () => "Fotografiere einen beliebigen Beleg – Geschäft, Betrag und Positionen tragen wir für dich ein. Oder gib sie von Hand ein.",
    shoppingReminderTitle: () => 'Zeit zum Nachkaufen?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Du kaufst ${product} und ${extraCount} weitere Artikel normalerweise so langsam wieder.`
        : `Du kaufst ${product} normalerweise so langsam wieder.`,
    shoppingDealTitle: () => 'Preissenkung!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Der Preis für "${product}" ist bei ${merchant} um ${dropPct}% gesunken.`,
    inflationShieldTitle: () => 'Zeit zum Bevorraten?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Die Preise für ${product} steigen um etwa ${monthlyChangePct}%/Monat — jetzt ist ein guter Zeitpunkt zum Bevorraten.`,
    monthlyWrappedTitle: () => 'Dein Monatsrückblick ist fertig',
    monthlyWrappedBody: () => 'Top-Kategorie, größter Einkauf und der Vergleich zum Vormonat — wisch durch die Karten.',
    monthEndCloseoutTitle: () => 'Noch zwei Tage im Monat',
    monthEndCloseoutBody: () => 'Ein paar Dinge solltest du klären, bevor der Monat in den Verlauf wandert — das dauert eine Minute.',
    groupActivityTitle: (groupName) => `Neue Aktivität in „${groupName}“`,
    groupActivityBody: () => 'Jemand hat eine Ausgabe oder eine Zahlung hinzugefügt. Öffne die Gruppe, um die Salden zu sehen.',
    groupOwnerTitle: (groupName) => `Du bist jetzt Inhaber von „${groupName}“`,
    groupOwnerBody: () => 'Du kannst den Link verwalten, die Gruppe archivieren oder löschen.',
    groupReminderOweTitle: (g) => `Ausgleichen in „${g}“`,
    groupReminderOweBody: (p) => `Du schuldest ${p.amount} ${p.currencyCode} in „${p.groupName}“. Tippe, um eine Zahlung zu erfassen – auch einen Teilbetrag.`,
    groupReminderOwedTitle: (g) => `„${g}“: Du bekommst noch Geld`,
    groupReminderOwedBody: (p) => `Du bekommst noch ${p.amount} ${p.currencyCode} in „${p.groupName}“. Teile den Gruppenlink, um die anderen zu erinnern, oder erfasse eine erhaltene Zahlung.`,
    possibleMergeTitle: ({ merchant }) => `Gleicher Kauf, zwei Währungen? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} und ${amountB} ${currencyB} bei ${merchant} sehen nach einer Transaktion aus. Zusammenführen?`,
    tripSettleUpTitle: ({ tripName }) => `Die Reise "${tripName}" ist zu Ende`,
    tripSettleUpBody: () => 'Zeit, mit deiner Reisegruppe abzurechnen',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} hat dich eingeladen`,
    accountInvitationBody: ({ accountName }) => `Tritt "${accountName}" bei — tippen zum Annehmen oder Ablehnen.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} gibt an, bezahlt zu haben`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Bestätige die Zahlung von ${amount} ${currencyCode} in der App.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Kursziel ${fromCurrency}/${toCurrency} erreicht`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} entspricht jetzt ${rate} ${toCurrency}. Zum Umtauschen tippen.`,
    splitItemFlaggedTitle: ({ name }) => `${name} hat ein Problem mit der Aufteilung gemeldet`,
    splitItemFlaggedBody: () => 'Es heißt, etwas stimmt nicht mit dem Anteil. Öffne die App, um es zu prüfen.',
    leafletPromoTitle: () => 'Im Prospekt: deine üblichen Produkte',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} bei ${p.chain} bis ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, sonst zahlst du ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Laut einem Prospekt: ${items}. Bitte im Laden prüfen.`,
  },
  be: {
    sharedExpenseTitle: ({ accountName }) => `Новы расход у "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} дадаў ${amount} ${currencyCode} за ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Бюджэт "${budgetName}" выкарыстаны на ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Патрачана ${spent} ${currencyCode} з ${total} ${currencyCode}.`,
    budgetExceededTitle: ({ budgetName }) => `Бюджэт "${budgetName}" перавышаны!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Патрачана ${spent} ${currencyCode} з запланаваных ${total} ${currencyCode}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: выкарыстана ${threshold}%`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Бюджэт «${budgetName}» — ${categoryName} дасягнуў ${threshold}% ліміту`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} перавышана`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Бюджэт «${budgetName}» — ${categoryName} перавысіла ліміт катэгорыі`,
    anomalyTitle: ({ categoryName }) => `Незвычайныя выдаткі: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `У гэтым месяцы вы патрацілі на ${percent}% больш за звычайнае на ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Падпіска актывавана!',
    subscriptionActivatedBody: ({ tier }) => `Ваш пробны перыяд скончыўся. Падпіска ${tier} цяпер актыўная.`,
    paymentSuccessTitle: () => 'Аплата прайшла паспяхова',
    paymentSuccessBody: ({ amount, currency, tier }) => `Аплата ${amount} ${currency} за падпіску ${tier} прайшла паспяхова.`,
    paymentFailedTitle: () => 'Памылка аплаты',
    paymentFailedBody: () => 'Не атрымалася спісаць аплату за падпіску. Абнавіце плацёжныя дадзеныя, каб захаваць доступ.',
    trialReminderTitle: () => 'Пробны перыяд заканчваецца заўтра',
    trialReminderBody: ({ tier }) => `Ваш пробны перыяд ${tier} заканчваецца заўтра. Пасля гэтага будзе спісана аплата.`,
    trialReminderEmailSubject: () => 'Ваш пробны перыяд заканчваецца заўтра',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Прывітанне, ${name}!</h2><p>Ваш пробны перыяд <strong>${tier}</strong> заканчваецца заўтра.</p><p>Пасля заканчэння пробнага перыяду з вашай карткі будзе аўтаматычна спісана аплата за падпіску.</p><p>Калі вы не жадаеце працягваць, скасуйце падпіску ў раздзеле «Падпіска» ў дадатку.</p>`,
    trialReminderIn3Title: () => 'Пробны перыяд заканчваецца праз 3 дні',
    trialReminderIn3Body: ({ tier }) => `Ваш пробны перыяд ${tier} заканчваецца праз 3 дні. Пасля гэтага будзе спісана аплата.`,
    trialReminderIn3EmailSubject: () => 'Ваш пробны перыяд заканчваецца праз 3 дні',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Прывітанне, ${name}!</h2><p>Ваш пробны перыяд <strong>${tier}</strong> заканчваецца праз 3 дні.</p><p>Пасля заканчэння пробнага перыяду з вашай карткі будзе аўтаматычна спісана аплата за падпіску.</p><p>Калі вы не жадаеце працягваць, скасуйце падпіску ў раздзеле «Падпіска» ў дадатку.</p>`,
    newReferralTitle: () => 'Новы рэферал!',
    newReferralBody: ({ name }) => `Ваш сябар ${name} далучыўся па вашаму коду!`,
    referralQualifiedTitle: () => 'Рэферал пацверджаны!',
    referralQualifiedBody: ({ name, bonus }) => `Ваш рэферал ${name} актыўны! Вы атрымалі +${bonus} AI запытаў.`,
    referralMilestone5Title: () => '5 рэфералаў!',
    referralMilestone5Body: () => 'Вы заработалі бясплатны месяц Pro! Праверце email.',
    debtUpcomingTitle: ({ contactName, days }) => `Доўг праз ${days} ${days === 1 ? 'дзень' : days < 5 ? 'дні' : 'дзён'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Вы пазычылі ${amount} ${currencyCode} — тэрмін пагашэння хутка`
        : `Вы ўзялі ${amount} ${currencyCode} — тэрмін пагашэння хутка`,
    debtOverdueTitle: ({ contactName }) => `Доўг прасрочаны: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, якія вы пазычылі, прасрочаны`
        : `${amount} ${currencyCode}, якія вы ўзялі, прасрочаны`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${amount} ${currencyCode}, якія вы пазычылі, усё яшчэ не вернуты`
        : `Вы ўсё яшчэ не вярнулі ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Плацёж праз ${days} дні: ${name}` : days === 0 ? `Сёння тэрмін плацяжу: ${name}` : `Плацёж пратэрмінаваны: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${amount} ${currencyCode}. Калі аплаціце, адзначце гэта ў праграме.`,
    recurringExpenseTitle: ({ description }) => `Час заплаціць: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Звычайна ${amount} ${currencyCode} (${RECURRING_PERIOD_LABELS.be[period]}). Націсніце, каб запісаць плацёж.`,
    recurringFinishedTitle: ({ description }) => `Плацяжы скончаны: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Запісана ў гэтай серыі: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} згадаў вас`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} падаражэў`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} спісаў ${currencyCode} ${newAmount} замест ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Магчымы паўторны плацёж',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} спісаў ${currencyCode} ${amount} двойчы за два дні. Варта праверыць.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} падобны на падпіску`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} рэгулярна спісвае ${currencyCode} ${amount}. Адсочваць як падпіску?`,
    subscriptionReminderTitle: ({ name }) => `${name} аднаўляецца праз 3 дні`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} будзе спісана за ${name}`,
    subscriptionChargedTitle: ({ name }) => `Спісана за ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} дададзена ў выдаткі за ${name}`,
    trackingGapTitle: () => 'Час запісаць выдаткі!',
    trackingGapBody: () => 'Вы не запісвалі транзакцыі ўжо 3+ дні. Дадайце запіс, каб бюджэт быў пад кантролем.',
    cardPaymentDueTitle: () => 'Плацёж па карце праз 3 дні',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Чаканая выпіска па ${accountName}: ${amount} ${currencyCode}. Тэрмін аплаты — ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Ліміт на краму вычарпаны` : `Ліміт на краму: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `У гэтым месяцы ў «${merchant}» патрачана ${spent} з ${cap} ${currencyCode}.`,
    activationNudgeTitle: () => "Першы выдатак — за пару секунд",
    activationNudgeBody: () => "Сфатаграфуйце любы чэк — краму, суму і пазіцыі мы запоўнім самі. Або ўвядзіце выдатак уручную.",
    shoppingReminderTitle: () => 'Час папоўніць запасы?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Звычайна прыблізна цяпер вы купляеце ${product} і яшчэ ${extraCount}.`
        : `Звычайна прыблізна цяпер вы купляеце ${product}.`,
    shoppingDealTitle: () => 'Зніжэнне цаны!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `Цана на "${product}" упала на ${dropPct}% у ${merchant}.`,
    inflationShieldTitle: () => 'Час запасціся?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Цэны на ${product} растуць прыблізна на ${monthlyChangePct}% у месяц — зараз добры час запасціся.`,
    monthlyWrappedTitle: () => 'Вынікі месяца гатовыя',
    monthlyWrappedBody: () => 'Галоўная катэгорыя, найбуйнейшая пакупка і параўнанне з мінулым месяцам — гартайце карткі.',
    monthEndCloseoutTitle: () => 'Засталося два дні месяца',
    monthEndCloseoutBody: () => 'Некалькі дробязей варта выправіць, пакуль месяц не пайшоў у гісторыю — гэта зойме хвіліну.',
    groupActivityTitle: (groupName) => `Новая актыўнасць у «${groupName}»`,
    groupActivityBody: () => 'Хтосьці дадаў расход або плацёж. Адкрыйце групу, каб убачыць балансы.',
    groupOwnerTitle: (groupName) => `Цяпер вы ўладальнік групы «${groupName}»`,
    groupOwnerBody: () => 'Вы можаце кіраваць спасылкай, архіваваць або выдаліць групу.',
    groupReminderOweTitle: (g) => `Разлічыцеся ў «${g}»`,
    groupReminderOweBody: (p) => `Вы павінны ${p.amount} ${p.currencyCode} у групе «${p.groupName}». Націсніце, каб адзначыць плацёж — можна і частку сумы.`,
    groupReminderOwedTitle: (g) => `«${g}»: вам павінны`,
    groupReminderOwedBody: (p) => `Вам павінны ${p.amount} ${p.currencyCode} у групе «${p.groupName}». Падзяліцеся спасылкай на групу, каб нагадаць, або адзначце атрыманы плацёж.`,
    possibleMergeTitle: ({ merchant }) => `Адна пакупка, дзве валюты? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} і ${amountB} ${currencyB} у ${merchant} падобна на адну транзакцыю. Аб'яднаць?`,
    tripSettleUpTitle: ({ tripName }) => `Паездка "${tripName}" завершана`,
    tripSettleUpBody: () => 'Час разлічыцца з групай паездкі',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} запрасіў(ла) вас`,
    accountInvitationBody: ({ accountName }) => `Далучайцеся да «${accountName}» — націсніце, каб прыняць ці адхіліць.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} кажа, што заплаціў(ла)`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Пацвердзіце плацёж ${amount} ${currencyCode} у дадатку.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Мэта курсу ${fromCurrency}/${toCurrency} дасягнута`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} цяпер ${rate} ${toCurrency}. Націсніце, каб абмяняць.`,
    splitItemFlaggedTitle: ({ name }) => `${name} паведаміў(ла) пра праблему ў рахунку`,
    splitItemFlaggedBody: () => 'Кажа, што нешта не так з яго/яе часткай. Адкрыйце дадатак, каб праверыць.',
    leafletPromoTitle: () => 'У газетцы: вашы звычайныя тавары',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} у ${p.chain} да ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, звычайна вы плаціце ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Паводле газеткі: ${items}. Праверце ў краме.`,
  },
  nl: {
    sharedExpenseTitle: ({ accountName }) => `Nieuwe uitgave in "${accountName}"`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} heeft ${currencyCode} ${amount} toegevoegd voor ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Budget "${budgetName}" op ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `${currencyCode} ${spent} van ${currencyCode} ${total} gebruikt.`,
    budgetExceededTitle: ({ budgetName }) => `Budget "${budgetName}" overschreden!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Je hebt ${currencyCode} ${spent} van je budget van ${currencyCode} ${total} uitgegeven.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% gebruikt`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Budget «${budgetName}» — ${categoryName} heeft ${threshold}% van zijn limiet bereikt`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} overschreden`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Budget «${budgetName}» — ${categoryName} heeft de categorielimiet overschreden`,
    anomalyTitle: ({ categoryName }) => `Ongewone uitgaven: ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Je hebt deze maand ${percent}% meer dan gebruikelijk uitgegeven aan ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Abonnement geactiveerd!',
    subscriptionActivatedBody: ({ tier }) => `Je proefperiode is beëindigd. Het ${tier}-abonnement is nu actief.`,
    paymentSuccessTitle: () => 'Betaling geslaagd',
    paymentSuccessBody: ({ amount, currency, tier }) => `Betaling van ${amount} ${currency} voor het ${tier}-abonnement is geslaagd.`,
    paymentFailedTitle: () => 'Betaling mislukt',
    paymentFailedBody: () => 'De abonnementsbetaling is mislukt. Werk je betaalmethode bij om toegang te behouden.',
    trialReminderTitle: () => 'Proefperiode eindigt morgen',
    trialReminderBody: ({ tier }) => `Je ${tier}-proefperiode eindigt morgen. Daarna wordt de betaling afgeschreven.`,
    trialReminderEmailSubject: () => 'Je proefperiode eindigt morgen',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Hoi ${name}!</h2><p>Je <strong>${tier}</strong>-proefperiode eindigt morgen.</p><p>Na de proefperiode wordt je kaart automatisch belast voor het abonnement.</p><p>Als je niet wilt doorgaan, annuleer dan je abonnement in het onderdeel "Abonnement" van de app.</p>`,
    trialReminderIn3Title: () => 'Proefperiode eindigt over 3 dagen',
    trialReminderIn3Body: ({ tier }) => `Je ${tier}-proefperiode eindigt over 3 dagen. Daarna wordt de betaling afgeschreven.`,
    trialReminderIn3EmailSubject: () => 'Je proefperiode eindigt over 3 dagen',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Hoi ${name}!</h2><p>Je <strong>${tier}</strong>-proefperiode eindigt over 3 dagen.</p><p>Na de proefperiode wordt je kaart automatisch belast voor het abonnement.</p><p>Als je niet wilt doorgaan, annuleer dan je abonnement in het onderdeel "Abonnement" van de app.</p>`,
    newReferralTitle: () => 'Nieuwe verwijzing!',
    newReferralBody: ({ name }) => `Je vriend ${name} is lid geworden via jouw verwijzingscode!`,
    referralQualifiedTitle: () => 'Verwijzing bevestigd!',
    referralQualifiedBody: ({ name, bonus }) => `Je verwijzing ${name} is actief! Je hebt +${bonus} AI-verzoeken verdiend.`,
    referralMilestone5Title: () => '5 verwijzingen!',
    referralMilestone5Body: () => 'Je hebt een gratis maand Pro verdiend! Controleer je e-mail.',
    debtUpcomingTitle: ({ contactName, days }) => `Schuld over ${days} dag${days === 1 ? '' : 'en'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Je hebt ${currencyCode} ${amount} uitgeleend — aflossing binnenkort`
        : `Je hebt ${currencyCode} ${amount} geleend — aflossing binnenkort`,
    debtOverdueTitle: ({ contactName }) => `Schuld achterstallig: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `${currencyCode} ${amount} die je hebt uitgeleend is achterstallig`
        : `${currencyCode} ${amount} die je hebt geleend is achterstallig`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `De ${amount} ${currencyCode} die je hebt uitgeleend, is nog niet terugbetaald`
        : `Je hebt ${amount} ${currencyCode} nog niet terugbetaald`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Betaling over ${days} dagen: ${name}` : days === 0 ? `Betaling vandaag: ${name}` : `Betaling te laat: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${currencyCode} ${amount}. Markeer hem in de app zodra je hebt betaald.`,
    recurringExpenseTitle: ({ description }) => `Tijd om te betalen: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Meestal ${currencyCode} ${amount} (${RECURRING_PERIOD_LABELS.nl[period]}). Tik om de betaling vast te leggen.`,
    recurringFinishedTitle: ({ description }) => `Betalingen afgerond: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Geregistreerd in deze reeks: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} heeft je genoemd`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} is duurder geworden`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} rekende ${currencyCode} ${newAmount} af in plaats van ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Mogelijk dubbele afschrijving',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} schreef ${currencyCode} ${amount} twee keer af binnen twee dagen. Controleer dit even.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} lijkt op een abonnement`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} schrijft regelmatig ${currencyCode} ${amount} af. Volgen als abonnement?`,
    subscriptionReminderTitle: ({ name }) => `${name} verlengt over 3 dagen`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} wordt afgeschreven voor ${name}`,
    subscriptionChargedTitle: ({ name }) => `${name} afgeschreven`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} toegevoegd aan je uitgaven voor ${name}`,
    trackingGapTitle: () => 'Tijd om je uitgaven bij te houden!',
    trackingGapBody: () => 'Je hebt al meer dan 3 dagen geen transacties geregistreerd. Voeg er een toe om je budget op koers te houden.',
    cardPaymentDueTitle: () => 'Kaartbetaling over 3 dagen',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Verwacht afschrift voor ${accountName}: ${amount} ${currencyCode}. Vervalt op ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Winkellimiet bereikt` : `Winkellimiet: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Deze maand heb je ${spent} van ${cap} ${currencyCode} uitgegeven bij ${merchant}.`,
    activationNudgeTitle: () => "Je eerste uitgave in een paar seconden",
    activationNudgeBody: () => "Maak een foto van een bon en wij vullen de winkel, het bedrag en de artikelen voor je in. Of voer hem met de hand in.",
    shoppingReminderTitle: () => 'Tijd om bij te vullen?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Je koopt ${product} en ${extraCount} andere artikelen meestal rond deze tijd opnieuw.`
        : `Je koopt ${product} meestal rond deze tijd opnieuw.`,
    shoppingDealTitle: () => 'Prijsverlaging!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `De prijs van "${product}" is nu ${dropPct}% lager bij ${merchant}.`,
    inflationShieldTitle: () => 'Tijd om voorraad in te slaan?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `De prijzen van ${product} stijgen ~${monthlyChangePct}%/maand — nu is een goed moment om voorraad in te slaan.`,
    monthlyWrappedTitle: () => 'Je maandoverzicht staat klaar',
    monthlyWrappedBody: () => 'Topcategorie, grootste aankoop en de vergelijking met vorige maand — swipe door de kaarten.',
    monthEndCloseoutTitle: () => 'Nog twee dagen in de maand',
    monthEndCloseoutBody: () => 'Een paar dingen om te fixen voordat de maand in je geschiedenis verdwijnt — het kost een minuut.',
    groupActivityTitle: (groupName) => `Nieuwe activiteit in "${groupName}"`,
    groupActivityBody: () => 'Iemand heeft een uitgave of betaling toegevoegd. Open de groep om de saldi te zien.',
    groupOwnerTitle: (groupName) => `Je bent nu de eigenaar van "${groupName}"`,
    groupOwnerBody: () => 'Je kunt de link beheren, de groep archiveren of verwijderen.',
    groupReminderOweTitle: (g) => `Afrekenen in "${g}"`,
    groupReminderOweBody: (p) => `Je bent ${p.amount} ${p.currencyCode} schuldig in "${p.groupName}". Tik om een betaling vast te leggen, ook een deel ervan.`,
    groupReminderOwedTitle: (g) => `"${g}": je krijgt nog geld`,
    groupReminderOwedBody: (p) => `Je krijgt nog ${p.amount} ${p.currencyCode} in "${p.groupName}". Deel de groepslink om de anderen eraan te herinneren, of leg een ontvangen betaling vast.`,
    possibleMergeTitle: ({ merchant }) => `Zelfde aankoop, twee valuta? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} en ${amountB} ${currencyB} bij ${merchant} lijken één transactie. Samenvoegen?`,
    tripSettleUpTitle: ({ tripName }) => `Reis "${tripName}" is afgelopen`,
    tripSettleUpBody: () => 'Tijd om af te rekenen met je reisgroep',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} heeft je uitgenodigd`,
    accountInvitationBody: ({ accountName }) => `Word lid van "${accountName}" — tik om te accepteren of te weigeren.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} geeft aan te hebben betaald`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Bevestig de betaling van ${amount} ${currencyCode} in de app.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Koersdoel ${fromCurrency}/${toCurrency} bereikt`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} is nu ${rate} ${toCurrency}. Tik om te wisselen.`,
    splitItemFlaggedTitle: ({ name }) => `${name} heeft een probleem gemeld met de rekening`,
    splitItemFlaggedBody: () => 'Er is volgens hen iets niet in orde met hun deel. Open de app om het te bekijken.',
    leafletPromoTitle: () => 'In een folder: je vaste producten',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} bij ${p.chain} t/m ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, normaal betaal je ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Volgens een folder: ${items}. Controleer in de winkel.`,
  },
  pt: {
    sharedExpenseTitle: ({ accountName }) => `Nova despesa em «${accountName}»`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} adicionou ${currencyCode} ${amount}: ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Orçamento «${budgetName}» a ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `Utilizou ${currencyCode} ${spent} de ${currencyCode} ${total}.`,
    budgetExceededTitle: ({ budgetName }) => `Orçamento «${budgetName}» ultrapassado!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Já gastou ${currencyCode} ${spent} do seu orçamento de ${currencyCode} ${total}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% utilizado`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Orçamento «${budgetName}» — ${categoryName} chegou a ${threshold}% do limite`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} acima do limite`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Orçamento «${budgetName}» — ${categoryName} ultrapassou o valor atribuído`,
    anomalyTitle: ({ categoryName }) => `Gastos invulgares em ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Este mês gastou mais ${percent}% do que o habitual em ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Subscrição ativada!',
    subscriptionActivatedBody: ({ tier }) => `O seu período experimental terminou. A subscrição ${tier} está agora ativa.`,
    paymentSuccessTitle: () => 'Pagamento efetuado',
    paymentSuccessBody: ({ amount, currency, tier }) => `O pagamento de ${amount} ${currency} pela subscrição ${tier} foi efetuado com sucesso.`,
    paymentFailedTitle: () => 'Falha no pagamento',
    paymentFailedBody: () => 'O pagamento da subscrição falhou. Atualize o método de pagamento para manter o acesso.',
    trialReminderTitle: () => 'O período experimental termina amanhã',
    trialReminderBody: ({ tier }) => `O seu período experimental ${tier} termina amanhã. Depois disso, o pagamento será cobrado.`,
    trialReminderEmailSubject: () => 'O seu período experimental termina amanhã',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Olá, ${name}!</h2><p>O seu período experimental <strong>${tier}</strong> termina amanhã.</p><p>Após o período experimental, a subscrição será cobrada automaticamente no seu cartão.</p><p>Se não quiser continuar, cancele a subscrição na secção Subscrição da aplicação.</p>`,
    trialReminderIn3Title: () => 'O período experimental termina daqui a 3 dias',
    trialReminderIn3Body: ({ tier }) => `O seu período experimental ${tier} termina daqui a 3 dias. Depois disso, o pagamento será cobrado.`,
    trialReminderIn3EmailSubject: () => 'O seu período experimental termina daqui a 3 dias',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Olá, ${name}!</h2><p>O seu período experimental <strong>${tier}</strong> termina daqui a 3 dias.</p><p>Após o período experimental, a subscrição será cobrada automaticamente no seu cartão.</p><p>Se não quiser continuar, cancele a subscrição na secção Subscrição da aplicação.</p>`,
    newReferralTitle: () => 'Nova recomendação!',
    newReferralBody: ({ name }) => `O seu amigo ${name} registou-se com o seu código de recomendação!`,
    referralQualifiedTitle: () => 'Recomendação confirmada!',
    referralQualifiedBody: ({ name, bonus }) => `A sua recomendação ${name} está agora ativa! Ganhou +${bonus} pedidos de IA.`,
    referralMilestone5Title: () => '5 recomendações!',
    referralMilestone5Body: () => 'Ganhou um mês grátis de Pro! Consulte o seu e-mail.',
    debtUpcomingTitle: ({ contactName, days }) => `Dívida vence ${days === 1 ? 'daqui a 1 dia' : `daqui a ${days} dias`}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Emprestou ${currencyCode} ${amount} — o reembolso vence em breve`
        : `Pediu emprestado ${currencyCode} ${amount} — o reembolso vence em breve`,
    debtOverdueTitle: ({ contactName }) => `Dívida em atraso: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Os ${currencyCode} ${amount} que emprestou estão agora em atraso`
        : `Os ${currencyCode} ${amount} que pediu emprestado estão agora em atraso`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Os ${amount} ${currencyCode} que emprestou ainda não foram devolvidos`
        : `Ainda não devolveu ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Pagamento dentro de ${days} dias: ${name}` : days === 0 ? `Pagamento vence hoje: ${name}` : `Pagamento em atraso: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${currencyCode} ${amount}. Depois de pagar, assinale-o na aplicação.`,
    recurringExpenseTitle: ({ description }) => `Está na hora de pagar: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Normalmente ${currencyCode} ${amount} (${RECURRING_PERIOD_LABELS.pt[period]}). Toque para registar o pagamento.`,
    recurringFinishedTitle: ({ description }) => `Pagamentos terminados: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Registado nesta série: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} fez-lhe uma menção`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} ficou mais caro`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} cobrou ${currencyCode} ${newAmount}, antes ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Possível cobrança duplicada',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobrou ${currencyCode} ${amount} duas vezes em dois dias. Vale a pena verificar.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} parece uma subscrição`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobra ${currencyCode} ${amount} regularmente. Acompanhar como subscrição?`,
    subscriptionReminderTitle: ({ name }) => `${name} renova-se daqui a 3 dias`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `Serão cobrados ${amount} ${currencyCode} por ${name}`,
    subscriptionChargedTitle: ({ name }) => `Cobrança de ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} de ${name} adicionados às suas despesas`,
    trackingGapTitle: () => 'Está na hora de registar as suas despesas!',
    trackingGapBody: () => 'Não registou nada há mais de 3 dias. Adicione uma transação para manter o orçamento em dia.',
    cardPaymentDueTitle: () => 'Pagamento do cartão em 3 dias',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Extrato previsto de ${accountName}: ${amount} ${currencyCode}. Vence a ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Limite do comerciante atingido` : `Limite do comerciante: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Este mês gastou ${spent} de ${cap} ${currencyCode} em ${merchant}.`,
    activationNudgeTitle: () => 'A primeira despesa demora poucos segundos',
    activationNudgeBody: () => 'Fotografe qualquer talão e preenchemos a loja, o valor e os artigos por si. Ou introduza-a à mão.',
    shoppingReminderTitle: () => 'Hora de repor?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Costuma voltar a comprar ${product} e mais ${extraCount} por esta altura.`
        : `Costuma voltar a comprar ${product} por esta altura.`,
    shoppingDealTitle: () => 'Descida de preço!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `${product} está ${dropPct}% mais barato em ${merchant} neste momento.`,
    inflationShieldTitle: () => 'Hora de fazer stock?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Os preços de ${product} estão a subir ~${monthlyChangePct}%/mês — agora é uma boa altura para fazer stock.`,
    monthlyWrappedTitle: () => 'O resumo do seu mês está pronto',
    monthlyWrappedBody: () => 'A categoria principal, a maior compra e a comparação com o mês passado — deslize para ver.',
    monthEndCloseoutTitle: () => 'Faltam dois dias para o fim do mês',
    monthEndCloseoutBody: () => 'Algumas coisas merecem ajuste antes de o mês ir para o histórico — leva um minuto.',
    groupActivityTitle: (groupName) => `Nova atividade em «${groupName}»`,
    groupActivityBody: () => 'Alguém adicionou uma despesa ou um pagamento. Abra o grupo para ver os saldos.',
    groupOwnerTitle: (groupName) => `Passou a ser o proprietário de «${groupName}»`,
    groupOwnerBody: () => 'Pode gerir o link do grupo, arquivá-lo ou eliminá-lo.',
    groupReminderOweTitle: (g) => `Acerte contas em «${g}»`,
    groupReminderOweBody: (p) => `Deve ${p.amount} ${p.currencyCode} em «${p.groupName}». Toque para registar um pagamento, mesmo que seja só uma parte.`,
    groupReminderOwedTitle: (g) => `«${g}»: devem-lhe dinheiro`,
    groupReminderOwedBody: (p) => `Devem-lhe ${p.amount} ${p.currencyCode} em «${p.groupName}». Partilhe o link do grupo para lembrar os outros ou registe um pagamento que recebeu.`,
    possibleMergeTitle: ({ merchant }) => `A mesma compra em duas moedas? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} e ${amountB} ${currencyB} em ${merchant} parecem ser uma só transação. Juntá-las?`,
    tripSettleUpTitle: ({ tripName }) => `${tripName} terminou`,
    tripSettleUpBody: () => 'Está na hora de acertar contas com o grupo da viagem',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} enviou-lhe um convite`,
    accountInvitationBody: ({ accountName }) => `Junte-se a «${accountName}» — toque para aceitar ou recusar.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} diz que já pagou`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Confirme o pagamento de ${amount} ${currencyCode} na aplicação.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Objetivo ${fromCurrency}/${toCurrency} atingido`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} vale agora ${rate} ${toCurrency}. Toque para trocar.`,
    splitItemFlaggedTitle: ({ name }) => `${name} assinalou um problema na divisão`,
    splitItemFlaggedBody: () => 'Essa pessoa indicou que algo não está certo na parte dela. Abra a aplicação para verificar.',
    leafletPromoTitle: () => 'Num folheto: os seus produtos habituais',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} no ${p.chain} até ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, costuma pagar ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Segundo um folheto: ${items}. Verifique na loja.`,
  },
  br: {
    sharedExpenseTitle: ({ accountName }) => `Nova despesa em “${accountName}”`,
    sharedExpenseBody: ({ creatorName, currencyCode, amount, description }) =>
      `${creatorName} adicionou ${currencyCode} ${amount}: ${description}`,
    budgetThresholdTitle: ({ budgetName, threshold }) => `Orçamento “${budgetName}” em ${threshold}%`,
    budgetThresholdBody: ({ currencyCode, spent, total }) =>
      `${currencyCode} ${spent} de ${currencyCode} ${total} usados.`,
    budgetExceededTitle: ({ budgetName }) => `Orçamento “${budgetName}” estourado!`,
    budgetExceededBody: ({ currencyCode, spent, total }) =>
      `Você já gastou ${currencyCode} ${spent} do seu orçamento de ${currencyCode} ${total}.`,
    budgetCategoryThresholdTitle: ({ categoryName, threshold }) => `${categoryName}: ${threshold}% usado`,
    budgetCategoryThresholdBody: ({ budgetName, categoryName, threshold }) =>
      `Orçamento “${budgetName}” — ${categoryName} chegou a ${threshold}% do limite`,
    budgetCategoryExceededTitle: ({ categoryName }) => `${categoryName} acima do limite`,
    budgetCategoryExceededBody: ({ budgetName, categoryName }) =>
      `Orçamento “${budgetName}” — ${categoryName} passou do valor reservado`,
    anomalyTitle: ({ categoryName }) => `Gastos fora do comum em ${categoryName}`,
    anomalyBody: ({ categoryName, percent }) =>
      `Neste mês você gastou ${percent}% a mais que o normal em ${categoryName}.`,
    subscriptionActivatedTitle: () => 'Assinatura ativada!',
    subscriptionActivatedBody: ({ tier }) => `Seu período de teste terminou. A assinatura ${tier} agora está ativa.`,
    paymentSuccessTitle: () => 'Pagamento aprovado',
    paymentSuccessBody: ({ amount, currency, tier }) => `O pagamento de ${amount} ${currency} pela assinatura ${tier} foi aprovado.`,
    paymentFailedTitle: () => 'Falha no pagamento',
    paymentFailedBody: () => 'O pagamento da assinatura falhou. Atualize sua forma de pagamento para manter o acesso.',
    trialReminderTitle: () => 'O período de teste termina amanhã',
    trialReminderBody: ({ tier }) => `Seu período de teste ${tier} termina amanhã. Depois disso, o pagamento será cobrado.`,
    trialReminderEmailSubject: () => 'Seu período de teste termina amanhã',
    trialReminderEmailHtml: (name, { tier }) =>
      `<h2>Olá, ${name}!</h2><p>Seu período de teste <strong>${tier}</strong> termina amanhã.</p><p>Depois do período de teste, a assinatura será cobrada automaticamente no seu cartão.</p><p>Se não quiser continuar, cancele a assinatura na seção Assinatura do app.</p>`,
    trialReminderIn3Title: () => 'O período de teste termina em 3 dias',
    trialReminderIn3Body: ({ tier }) => `Seu período de teste ${tier} termina em 3 dias. Depois disso, o pagamento será cobrado.`,
    trialReminderIn3EmailSubject: () => 'Seu período de teste termina em 3 dias',
    trialReminderIn3EmailHtml: (name, { tier }) =>
      `<h2>Olá, ${name}!</h2><p>Seu período de teste <strong>${tier}</strong> termina em 3 dias.</p><p>Depois do período de teste, a assinatura será cobrada automaticamente no seu cartão.</p><p>Se não quiser continuar, cancele a assinatura na seção Assinatura do app.</p>`,
    newReferralTitle: () => 'Nova indicação!',
    newReferralBody: ({ name }) => `Seu amigo ${name} se cadastrou com o seu código de indicação!`,
    referralQualifiedTitle: () => 'Indicação confirmada!',
    referralQualifiedBody: ({ name, bonus }) => `Sua indicação ${name} agora está ativa! Você ganhou +${bonus} solicitações de IA.`,
    referralMilestone5Title: () => '5 indicações!',
    referralMilestone5Body: () => 'Você ganhou um mês grátis de Pro! Confira seu e-mail.',
    debtUpcomingTitle: ({ contactName, days }) => `Dívida vence em ${days} dia${days === 1 ? '' : 's'}: ${contactName}`,
    debtUpcomingBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Você emprestou ${currencyCode} ${amount} — o pagamento vence em breve`
        : `Você pegou emprestado ${currencyCode} ${amount} — o pagamento vence em breve`,
    debtOverdueTitle: ({ contactName }) => `Dívida atrasada: ${contactName}`,
    debtOverdueBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Os ${currencyCode} ${amount} que você emprestou estão atrasados`
        : `Os ${currencyCode} ${amount} que você pegou emprestado estão atrasados`,
    debtStillOpenBody: ({ amount, currencyCode, type }) =>
      type === 'lent'
        ? `Os ${amount} ${currencyCode} que você emprestou ainda não foram devolvidos`
        : `Você ainda não devolveu ${amount} ${currencyCode}`,
    servicePaymentTitle: ({ name, days }) =>
      days > 0 ? `Pagamento em ${days} dias: ${name}` : days === 0 ? `Pagamento vence hoje: ${name}` : `Pagamento atrasado: ${name}`,
    servicePaymentBody: ({ amount, currencyCode }) => `${currencyCode} ${amount}. Depois de pagar, marque no app.`,
    recurringExpenseTitle: ({ description }) => `Hora de pagar: ${description}`,
    recurringExpenseBody: ({ amount, currencyCode, period }) =>
      `Normalmente ${currencyCode} ${amount} (${RECURRING_PERIOD_LABELS.br[period]}). Toque para registrar o pagamento.`,
    recurringFinishedTitle: ({ description }) => `Pagamentos encerrados: ${description}`,
    recurringFinishedBody: ({ recorded }) => `Registrado nesta série: ${recorded}.`,
    chatMentionTitle: ({ senderName }) => `${senderName} mencionou você`,
    chatMentionBody: ({ preview }) => preview,
    priceIncreaseTitle: ({ merchant }) => `${merchant} ficou mais caro`,
    priceIncreaseBody: ({ merchant, oldAmount, newAmount, currencyCode, percent }) =>
      `${merchant} cobrou ${currencyCode} ${newAmount}, antes era ${currencyCode} ${oldAmount} (+${percent}%).`,
    duplicateChargeTitle: () => 'Possível cobrança duplicada',
    duplicateChargeBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobrou ${currencyCode} ${amount} duas vezes em dois dias. Vale a pena conferir.`,
    recurringSuggestionTitle: ({ merchant }) => `${merchant} parece uma assinatura`,
    recurringSuggestionBody: ({ merchant, amount, currencyCode }) =>
      `${merchant} cobra ${currencyCode} ${amount} com frequência. Acompanhar como assinatura?`,
    subscriptionReminderTitle: ({ name }) => `${name} renova em 3 dias`,
    subscriptionReminderBody: ({ name, amount, currencyCode }) => `Serão cobrados ${amount} ${currencyCode} por ${name}`,
    subscriptionChargedTitle: ({ name }) => `Cobrança de ${name}`,
    subscriptionChargedBody: ({ name, amount, currencyCode }) => `${amount} ${currencyCode} de ${name} adicionados às suas despesas`,
    trackingGapTitle: () => 'Hora de registrar suas despesas!',
    trackingGapBody: () => 'Você não registra nada há mais de 3 dias. Adicione uma transação para manter seu orçamento em dia.',
    cardPaymentDueTitle: () => 'Pagamento do cartão em 3 dias',
    cardPaymentDueBody: ({ accountName, amount, currencyCode, dueDate }) => `Fatura prevista de ${accountName}: ${amount} ${currencyCode}. Vence em ${dueDate}.`,
    merchantCapTitle: ({ threshold }) => threshold >= 100 ? `Limite do estabelecimento atingido` : `Limite do estabelecimento: ${threshold}%`,
    merchantCapBody: ({ merchant, spent, cap, currencyCode }) => `Neste mês você gastou ${spent} de ${cap} ${currencyCode} em ${merchant}.`,
    activationNudgeTitle: () => 'Sua primeira despesa leva poucos segundos',
    activationNudgeBody: () => 'Fotografe qualquer recibo e nós preenchemos a loja, o valor e os itens para você. Ou digite à mão.',
    shoppingReminderTitle: () => 'Hora de repor?',
    shoppingReminderBody: (product: string, extraCount: number) =>
      extraCount > 0
        ? `Você costuma comprar ${product} e mais ${extraCount} por volta desta época.`
        : `Você costuma comprar ${product} por volta desta época.`,
    shoppingDealTitle: () => 'O preço caiu!',
    shoppingDealBody: (product: string, merchant: string, dropPct: number) =>
      `${product} está ${dropPct}% mais barato em ${merchant} agora.`,
    inflationShieldTitle: () => 'Hora de estocar?',
    inflationShieldBody: (product: string, monthlyChangePct: number) =>
      `Os preços de ${product} estão subindo ~${monthlyChangePct}%/mês — agora é uma boa hora para estocar.`,
    monthlyWrappedTitle: () => 'O resumo do seu mês está pronto',
    monthlyWrappedBody: () => 'A categoria principal, a maior compra e a comparação com o mês passado — deslize para ver.',
    monthEndCloseoutTitle: () => 'Faltam dois dias para o fim do mês',
    monthEndCloseoutBody: () => 'Algumas coisas merecem ajuste antes de o mês ir para o histórico — leva um minuto.',
    groupActivityTitle: (groupName) => `Nova atividade em “${groupName}”`,
    groupActivityBody: () => 'Alguém adicionou uma despesa ou um pagamento. Abra o grupo para ver os saldos.',
    groupOwnerTitle: (groupName) => `Agora você é o proprietário de “${groupName}”`,
    groupOwnerBody: () => 'Você pode gerenciar o link do grupo, arquivá-lo ou excluí-lo.',
    groupReminderOweTitle: (g) => `Acerte as contas em “${g}”`,
    groupReminderOweBody: (p) => `Você deve ${p.amount} ${p.currencyCode} em “${p.groupName}”. Toque para registrar um pagamento, mesmo que seja só uma parte.`,
    groupReminderOwedTitle: (g) => `“${g}”: devem dinheiro a você`,
    groupReminderOwedBody: (p) => `Devem a você ${p.amount} ${p.currencyCode} em “${p.groupName}”. Compartilhe o link do grupo para lembrar os outros ou registre um pagamento que você recebeu.`,
    possibleMergeTitle: ({ merchant }) => `A mesma compra em duas moedas? — ${merchant}`,
    possibleMergeBody: ({ amountA, currencyA, amountB, currencyB, merchant }) =>
      `${amountA} ${currencyA} e ${amountB} ${currencyB} em ${merchant} parecem ser uma única transação. Juntar?`,
    tripSettleUpTitle: ({ tripName }) => `${tripName} terminou`,
    tripSettleUpBody: () => 'Hora de acertar as contas com o grupo da viagem',
    accountInvitationTitle: ({ inviterName }) => `${inviterName} convidou você`,
    accountInvitationBody: ({ accountName }) => `Entre em “${accountName}” — toque para aceitar ou recusar.`,
    splitPaymentClaimedTitle: ({ name }) => `${name} diz que já pagou`,
    splitPaymentClaimedBody: ({ amount, currencyCode }) => `Confirme o pagamento de ${amount} ${currencyCode} no app.`,
    rateWatchHitTitle: ({ fromCurrency, toCurrency }) => `Meta de cotação ${fromCurrency}/${toCurrency} atingida`,
    rateWatchHitBody: ({ fromCurrency, toCurrency, rate }) => `1 ${fromCurrency} agora vale ${rate} ${toCurrency}. Toque para trocar.`,
    splitItemFlaggedTitle: ({ name }) => `${name} apontou um problema na divisão`,
    splitItemFlaggedBody: () => 'Essa pessoa disse que há algo errado na parte dela. Abra o app para conferir.',
    leafletPromoTitle: () => 'Em um folheto: seus produtos de sempre',
    leafletPromoItem: (p) =>
      `${p.name} — ${p.promoPrice} ${p.currencyCode} no ${p.chain} até ${promoDay(p.validTo)}${p.condition ? ` (${p.condition})` : ''}${p.usualPrice ? `, você costuma pagar ${p.usualPrice} ${p.currencyCode}` : ''}`,
    leafletPromoBody: (items) => `Segundo um folheto: ${items}. Confira na loja.`,
  },
};

function t(lang: Lang) {
  return translations[lang] || translations['en'];
}

export function sharedExpenseTitle(lang: Lang, params: SharedExpenseParams): string {
  return t(lang).sharedExpenseTitle(params);
}

export function sharedExpenseBody(lang: Lang, params: SharedExpenseParams): string {
  return t(lang).sharedExpenseBody(params);
}

export function budgetThresholdTitle(lang: Lang, params: BudgetThresholdParams): string {
  return t(lang).budgetThresholdTitle(params);
}

export function budgetThresholdBody(lang: Lang, params: BudgetThresholdParams): string {
  return t(lang).budgetThresholdBody(params);
}

export function budgetExceededTitle(lang: Lang, params: BudgetThresholdParams): string {
  return t(lang).budgetExceededTitle(params);
}

export function budgetExceededBody(lang: Lang, params: BudgetThresholdParams): string {
  return t(lang).budgetExceededBody(params);
}

export function anomalyTitle(lang: Lang, params: SpendingAnomalyParams): string {
  return t(lang).anomalyTitle(params);
}

export function anomalyBody(lang: Lang, params: SpendingAnomalyParams): string {
  return t(lang).anomalyBody(params);
}

export function subscriptionActivatedTitle(lang: Lang): string {
  return t(lang).subscriptionActivatedTitle();
}
export function subscriptionActivatedBody(lang: Lang, params: SubscriptionActivatedParams): string {
  return t(lang).subscriptionActivatedBody(params);
}
export function paymentSuccessTitle(lang: Lang): string {
  return t(lang).paymentSuccessTitle();
}
export function paymentSuccessBody(lang: Lang, params: PaymentSuccessParams): string {
  return t(lang).paymentSuccessBody(params);
}
export function paymentFailedTitle(lang: Lang): string {
  return t(lang).paymentFailedTitle();
}
export function paymentFailedBody(lang: Lang): string {
  return t(lang).paymentFailedBody();
}
export function trialReminderTitle(lang: Lang): string {
  return t(lang).trialReminderTitle();
}
export function trialReminderBody(lang: Lang, params: TrialReminderParams): string {
  return t(lang).trialReminderBody(params);
}
export function trialReminderEmailSubject(lang: Lang): string {
  return t(lang).trialReminderEmailSubject();
}
export function trialReminderEmailHtml(lang: Lang, name: string, params: TrialReminderParams): string {
  return t(lang).trialReminderEmailHtml(name, params);
}
export function trialReminderIn3Title(lang: Lang): string {
  return t(lang).trialReminderIn3Title();
}
export function trialReminderIn3Body(lang: Lang, params: TrialReminderParams): string {
  return t(lang).trialReminderIn3Body(params);
}
export function trialReminderIn3EmailSubject(lang: Lang): string {
  return t(lang).trialReminderIn3EmailSubject();
}
export function trialReminderIn3EmailHtml(lang: Lang, name: string, params: TrialReminderParams): string {
  return t(lang).trialReminderIn3EmailHtml(name, params);
}

export function newReferralTitle(lang: Lang): string {
  return t(lang).newReferralTitle();
}
export function newReferralBody(lang: Lang, params: ReferralNameParams): string {
  return t(lang).newReferralBody(params);
}
export function referralQualifiedTitle(lang: Lang): string {
  return t(lang).referralQualifiedTitle();
}
export function referralQualifiedBody(lang: Lang, params: ReferralQualifiedParams): string {
  return t(lang).referralQualifiedBody(params);
}
export function referralMilestone5Title(lang: Lang): string {
  return t(lang).referralMilestone5Title();
}
export function referralMilestone5Body(lang: Lang): string {
  return t(lang).referralMilestone5Body();
}
export function debtUpcomingTitle(lang: Lang, params: DebtUpcomingParams): string {
  return t(lang).debtUpcomingTitle(params);
}
export function debtUpcomingBody(lang: Lang, params: DebtUpcomingParams): string {
  return t(lang).debtUpcomingBody(params);
}
export function debtOverdueTitle(lang: Lang, params: DebtOverdueParams): string {
  return t(lang).debtOverdueTitle(params);
}
export function debtOverdueBody(lang: Lang, params: DebtOverdueParams): string {
  return t(lang).debtOverdueBody(params);
}
export function debtStillOpenBody(lang: Lang, params: DebtOverdueParams): string {
  return t(lang).debtStillOpenBody(params);
}
export function servicePaymentTitle(lang: Lang, params: ServicePaymentParams): string {
  return t(lang).servicePaymentTitle(params);
}
export function servicePaymentBody(lang: Lang, params: ServicePaymentParams): string {
  return t(lang).servicePaymentBody(params);
}

export function recurringExpenseTitle(lang: Lang, params: RecurringExpenseParams): string {
  return t(lang).recurringExpenseTitle(params);
}
export function recurringExpenseBody(lang: Lang, params: RecurringExpenseParams): string {
  return t(lang).recurringExpenseBody(params);
}

export function recurringFinishedBody(lang: Lang, params: RecurringFinishedParams): string {
  return t(lang).recurringFinishedBody(params);
}

export function recurringFinishedTitle(lang: Lang, params: RecurringFinishedParams): string {
  return t(lang).recurringFinishedTitle(params);
}
export function chatMentionTitle(lang: Lang, params: ChatMentionParams): string {
  return t(lang).chatMentionTitle(params);
}
export function chatMentionBody(lang: Lang, params: ChatMentionParams): string {
  return t(lang).chatMentionBody(params);
}

export function priceIncreaseTitle(lang: Lang, params: PriceIncreaseParams): string {
  return t(lang).priceIncreaseTitle(params);
}

export function priceIncreaseBody(lang: Lang, params: PriceIncreaseParams): string {
  return t(lang).priceIncreaseBody(params);
}

export function duplicateChargeTitle(lang: Lang, params: DuplicateChargeParams): string {
  return t(lang).duplicateChargeTitle(params);
}

export function duplicateChargeBody(lang: Lang, params: DuplicateChargeParams): string {
  return t(lang).duplicateChargeBody(params);
}

export function recurringSuggestionTitle(lang: Lang, params: RecurringSuggestionParams): string {
  return t(lang).recurringSuggestionTitle(params);
}

export function recurringSuggestionBody(lang: Lang, params: RecurringSuggestionParams): string {
  return t(lang).recurringSuggestionBody(params);
}

export function subscriptionReminderTitle(lang: Lang, params: Pick<SubscriptionRenewalParams, 'name'>): string {
  return t(lang).subscriptionReminderTitle(params);
}

export function subscriptionReminderBody(lang: Lang, params: SubscriptionRenewalParams): string {
  return t(lang).subscriptionReminderBody(params);
}

export function subscriptionChargedTitle(lang: Lang, params: Pick<SubscriptionRenewalParams, 'name'>): string {
  return t(lang).subscriptionChargedTitle(params);
}

export function subscriptionChargedBody(lang: Lang, params: SubscriptionRenewalParams): string {
  return t(lang).subscriptionChargedBody(params);
}

export function trackingGapTitle(lang: Lang): string {
  return t(lang).trackingGapTitle();
}

export function trackingGapBody(lang: Lang): string {
  return t(lang).trackingGapBody();
}

/** ABA-737: the one push to a user who signed up 24-48 h ago and has logged nothing. */
export function activationNudgeTitle(lang: Lang): string {
  return t(lang).activationNudgeTitle();
}

export function activationNudgeBody(lang: Lang): string {
  return t(lang).activationNudgeBody();
}

export function shoppingReminderTitle(lang: Lang): string {
  return t(lang).shoppingReminderTitle();
}

export function shoppingReminderBody(lang: Lang, product: string, extraCount: number): string {
  return t(lang).shoppingReminderBody(product, extraCount);
}

export function shoppingDealTitle(lang: Lang): string {
  return t(lang).shoppingDealTitle();
}

export function shoppingDealBody(lang: Lang, product: string, merchant: string, dropPct: number): string {
  return t(lang).shoppingDealBody(product, merchant, dropPct);
}

export function inflationShieldTitle(lang: Lang): string {
  return t(lang).inflationShieldTitle();
}

export function inflationShieldBody(lang: Lang, product: string, monthlyChangePct: number): string {
  return t(lang).inflationShieldBody(product, monthlyChangePct);
}

export function monthlyWrappedTitle(lang: Lang): string {
  return t(lang).monthlyWrappedTitle();
}

export function monthlyWrappedBody(lang: Lang): string {
  return t(lang).monthlyWrappedBody();
}

export function monthEndCloseoutTitle(lang: Lang): string {
  return t(lang).monthEndCloseoutTitle();
}

export function monthEndCloseoutBody(lang: Lang): string {
  return t(lang).monthEndCloseoutBody();
}

export function groupActivityTitle(lang: Lang, groupName: string): string {
  return t(lang).groupActivityTitle(groupName);
}

export function groupActivityBody(lang: Lang): string {
  return t(lang).groupActivityBody();
}

export function groupOwnerTitle(lang: Lang, groupName: string): string {
  return t(lang).groupOwnerTitle(groupName);
}

export function groupOwnerBody(lang: Lang): string {
  return t(lang).groupOwnerBody();
}

export function groupReminderTitle(lang: Lang, params: GroupReminderParams): string {
  return params.direction === 'owe'
    ? t(lang).groupReminderOweTitle(params.groupName)
    : t(lang).groupReminderOwedTitle(params.groupName);
}

export function groupReminderBody(lang: Lang, params: GroupReminderParams): string {
  return params.direction === 'owe' ? t(lang).groupReminderOweBody(params) : t(lang).groupReminderOwedBody(params);
}

export function possibleMergeTitle(lang: Lang, params: PossibleMergeParams): string {
  return t(lang).possibleMergeTitle(params);
}

export function possibleMergeBody(lang: Lang, params: PossibleMergeParams): string {
  return t(lang).possibleMergeBody(params);
}

export function tripSettleUpTitle(lang: Lang, params: TripSettleUpParams): string {
  return t(lang).tripSettleUpTitle(params);
}

export function tripSettleUpBody(lang: Lang, params: TripSettleUpParams): string {
  return t(lang).tripSettleUpBody(params);
}

export function accountInvitationTitle(lang: Lang, params: AccountInvitationParams): string {
  return t(lang).accountInvitationTitle(params);
}

export function accountInvitationBody(lang: Lang, params: AccountInvitationBodyParams): string {
  return t(lang).accountInvitationBody(params);
}

export function splitPaymentClaimedTitle(lang: Lang, params: SplitPaymentClaimedTitleParams): string {
  return t(lang).splitPaymentClaimedTitle(params);
}

export function splitPaymentClaimedBody(lang: Lang, params: SplitPaymentClaimedBodyParams): string {
  return t(lang).splitPaymentClaimedBody(params);
}

export function budgetCategoryThresholdTitle(lang: Lang, params: BudgetCategoryThresholdParams): string {
  return t(lang).budgetCategoryThresholdTitle(params);
}

export function budgetCategoryThresholdBody(lang: Lang, params: BudgetCategoryThresholdParams): string {
  return t(lang).budgetCategoryThresholdBody(params);
}

export function budgetCategoryExceededTitle(lang: Lang, params: BudgetCategoryThresholdParams): string {
  return t(lang).budgetCategoryExceededTitle(params);
}

export function budgetCategoryExceededBody(lang: Lang, params: BudgetCategoryThresholdParams): string {
  return t(lang).budgetCategoryExceededBody(params);
}

export function rateWatchHitTitle(lang: Lang, params: Pick<RateWatchHitParams, 'fromCurrency' | 'toCurrency'>): string {
  return t(lang).rateWatchHitTitle(params);
}

export function rateWatchHitBody(lang: Lang, params: RateWatchHitParams): string {
  return t(lang).rateWatchHitBody(params);
}

export function splitItemFlaggedTitle(lang: Lang, params: SplitItemFlaggedTitleParams): string {
  return t(lang).splitItemFlaggedTitle(params);
}

export function splitItemFlaggedBody(lang: Lang): string {
  return t(lang).splitItemFlaggedBody();
}

export function leafletPromoTitle(lang: Lang): string {
  return t(lang).leafletPromoTitle();
}

/** The promo lines joined into one body, framed as "according to a leaflet — check in store". */
export function leafletPromoBody(lang: Lang, items: LeafletPromoItemParams[]): string {
  const tr = t(lang);
  return tr.leafletPromoBody(items.map((p) => tr.leafletPromoItem(p)).join('; '));
}

export function merchantCapTitle(lang: Lang, params: MerchantCapParams): string {
  return t(lang).merchantCapTitle(params);
}
export function merchantCapBody(lang: Lang, params: MerchantCapParams): string {
  return t(lang).merchantCapBody(params);
}
export function cardPaymentDueTitle(lang: Lang): string {
  return t(lang).cardPaymentDueTitle();
}
export function cardPaymentDueBody(lang: Lang, params: CardPaymentDueParams): string {
  return t(lang).cardPaymentDueBody(params);
}
