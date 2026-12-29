import type { PrismaService } from '../../database/prisma.service';

const TELEMETRY_LIMIT = 20_000;

/**
 * The caller's messages in one conversation. In their own conversation the replies to their
 * messages come too; a reply to someone else's prompt quotes that person, so it stays out, and in
 * another user's conversation only what the caller typed is kept.
 */
export function ownExchanges<T extends { role: string; senderUserId: string | null }>(
  messages: T[],
  creatorId: string,
  userId: string,
): Array<Omit<T, 'senderUserId'>> {
  const ownConversation = creatorId === userId;
  let askedByMe = ownConversation;
  return messages
    .filter((m) => {
      const mine = m.senderUserId === userId || (ownConversation && !m.senderUserId);
      if (m.role !== 'user') return ownConversation && askedByMe;
      askedByMe = mine;
      return mine;
    })
    .map(({ senderUserId: _sender, ...m }) => m);
}

/**
 * Profile and settings. An allow-list on purpose: a new `User` column (a code, a token) must not
 * reach a downloadable file just because nobody remembered to exclude it.
 */
export async function loadProfile(prisma: PrismaService, userId: string) {
  const [user, subscription, paymentMethods, telegram, whatsapp, slack] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true, name: true, currencyCode: true, timezone: true, language: true, inflationCountry: true,
        createdAt: true, referralCode: true, themeMode: true, accentColor: true,
        notifyBudgetAlerts: true, notifySharedActivity: true, notifyDebtReminders: true, notifyRecurringExpenses: true,
        notifySubscriptionRenewals: true, notifyAnomalyAlerts: true, notifyTrackingGap: true, notifyPurchaseRequests: true,
        notifyTripSettleUp: true, notifyShoppingReminders: true, notifyShoppingDeals: true, notifyInflationShield: true,
        notifyMonthlyWrapped: true, notifyMonthEndCloseout: true, notifyLeafletPromos: true, notifyGroupActivity: true,
        notifyGroupReminders: true, quietHoursEnabled: true, quietHoursStart: true, quietHoursEnd: true,
        nudgesPausedUntil: true, voiceDigestEnabled: true, voiceDigestDay: true, voiceDigestHour: true,
        voiceDigestChannel: true, weeklyEmailEnabled: true, weeklyEmailDay: true, monthlyDigestEnabled: true,
        onboardingEmailsEnabled: true, contributeCommunityPrices: true, aiResponseMode: true, aiModel: true,
        paymentMethod: true, paymentHandle: true, appVersion: true, appPlatform: true,
        acquisitionSource: true, acquisitionLocation: true, acquisitionLanguage: true, acquisitionPlan: true,
        acquisitionReferrerRaw: true,
      },
    }),
    prisma.subscription.findUnique({
      where: { userId },
      select: {
        tier: true, status: true, currentPeriodStart: true, currentPeriodEnd: true,
        cancelAtPeriodEnd: true, trialStart: true, trialEnd: true,
      },
    }),
    prisma.userPaymentMethod.findMany({ where: { userId }, select: { method: true, handle: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.telegramLink.findUnique({ where: { userId }, select: { telegramUsername: true, createdAt: true } }),
    prisma.whatsAppLink.findUnique({ where: { userId }, select: { waPhoneNumber: true, waProfileName: true, createdAt: true } }),
    prisma.slackLink.findUnique({ where: { userId }, select: { slackProfileName: true, createdAt: true } }),
  ]);
  return { user, subscription, paymentMethods, linkedChats: { telegram, whatsapp, slack } };
}

/**
 * The records the per-account backup does not carry. `owned` accounts contribute every row, any
 * other account only what this user authored; models with no author column are owned-only.
 */
export async function loadUserRecords(prisma: PrismaService, userId: string, owned: string[]) {
  const inOwned = { accountId: { in: owned } };
  const mineOrOwned = { OR: [inOwned, { userId }] };
  const viaExpense = { OR: [inOwned, { expense: { userId } }], expense: { isDeleted: false } };

  // Comments written before an expense was made private still quote it.
  const hiddenExpenseIds = (
    (await prisma.expense.findMany({
      where: { isPrivate: true, userId: { not: userId } },
      select: { id: true },
    })) ?? []
  ).map((e) => e.id);

  const sections = {
    chatConversations: () =>
      prisma.chatConversation.findMany({
        where: { OR: [{ userId }, { messages: { some: { senderUserId: userId } } }] },
        select: {
          id: true, accountId: true, title: true, isShared: true, createdAt: true, userId: true,
          messages: { select: { role: true, content: true, createdAt: true, senderUserId: true }, orderBy: { createdAt: 'asc' } },
        },
      }).then((rows) =>
        rows.map(({ userId: creatorId, messages, title, ...c }) => ({
          ...c,
          // The title is the creator's first message, so it is theirs.
          title: creatorId === userId ? title : null,
          messages: ownExchanges(messages, creatorId, userId),
        })),
      ),
    pinnedQuestions: () => prisma.chatPinnedQuestion.findMany({ where: { userId } }),
    savingsGoals: () =>
      prisma.savingsGoal
        .findMany({ where: mineOrOwned })
        // The AI plan is built from the whole account's spending, not just the goal's creator's.
        .then((rows) => rows.map((g) => (owned.includes(g.accountId) ? g : { ...g, aiPlan: null }))),
    goalContributions: () => prisma.goalContribution.findMany({ where: mineOrOwned }),
    walletAdjustments: () => prisma.walletAdjustment.findMany({ where: { ...mineOrOwned, isDeleted: false } }),
    accountTransfers: () =>
      prisma.accountTransfer.findMany({
        where: { isDeleted: false, OR: [{ userId }, { fromAccountId: { in: owned } }, { toAccountId: { in: owned } }] },
      }),
    portfolioHoldings: () =>
      prisma.portfolioHolding.findMany({ where: { ...mineOrOwned, isDeleted: false }, include: { asset: true } }),
    investmentTransactions: () => prisma.investmentTransaction.findMany({ where: { ...mineOrOwned, isDeleted: false } }),
    recurringSubscriptions: () => prisma.userSubscription.findMany({ where: inOwned }),
    insuranceClaims: () => prisma.insuranceClaim.findMany({ where: { subscription: inOwned } }),
    loans: () => prisma.loan.findMany({ where: inOwned }),
    installmentPlans: () => prisma.installmentPlan.findMany({ where: mineOrOwned, include: { payments: true } }),
    wishlist: () => prisma.wishlistItem.findMany({ where: mineOrOwned }),
    spendingCaps: () => prisma.merchantSpendingCap.findMany({ where: mineOrOwned }),
    billServiceRules: () => prisma.billServiceRule.findMany({ where: inOwned }),
    merchantRules: () => prisma.merchantCategoryRule.findMany({ where: inOwned }),
    productRules: () => prisma.productCategoryRule.findMany({ where: inOwned }),
    cardCycles: () => prisma.cardCycleSetting.findMany({ where: inOwned }),
    utilityReadings: () => prisma.utilityReading.findMany({ where: viaExpense }),
    vehicles: () => prisma.vehicle.findMany({ where: { ...mineOrOwned, isDeleted: false } }),
    fuelLogs: () => prisma.fuelLog.findMany({ where: viaExpense }),
    vehicleCosts: () => prisma.vehicleCost.findMany({ where: viaExpense }),
    pets: () => prisma.pet.findMany({ where: { ...mineOrOwned, isDeleted: false } }),
    petCosts: () => prisma.petCost.findMany({ where: viaExpense }),
    salaryProfiles: () => prisma.salaryProfile.findMany({ where: { userId } }),
    shoppingLists: () =>
      prisma.shoppingList
        .findMany({ where: { isDeleted: false, OR: [inOwned, { createdByUserId: userId }] } })
        // The guest token is a live access credential.
        .then((rows) => rows.map(({ guestToken: _token, ...r }) => r)),
    shoppingListItems: () =>
      prisma.shoppingListItem.findMany({ where: { isDeleted: false, OR: [inOwned, { addedByUserId: userId }] } }),
    shoppingListTemplates: () =>
      prisma.shoppingListTemplate.findMany({
        where: { OR: [inOwned, { createdByUserId: userId }] },
        include: { items: true },
      }),
    budgetCategoryLimits: () =>
      prisma.budgetCategory.findMany({ where: { isDeleted: false, budget: { ...mineOrOwned, isDeleted: false } } }),
    budgetPeriodLimits: () =>
      prisma.budgetPeriodOverride.findMany({ where: { budget: { ...mineOrOwned, isDeleted: false } } }),
    tripExpenseShares: () =>
      prisma.tripExpenseShare.findMany({
        where: { expense: { isDeleted: false }, OR: [{ userId }, { expense: inOwned }] },
      }),
    receiptSplits: () =>
      prisma.receiptSplitParticipant
        .findMany({ where: { ...viaExpense, NOT: { expenseId: { in: hiddenExpenseIds } } }, include: { flags: true } })
        // Both tokens open the guest page without a sign-in.
        .then((rows) => rows.map(({ token: _token, groupToken: _groupToken, ...r }) => r)),
    purchaseRequests: () =>
      prisma.purchaseRequest.findMany({
        where: { OR: [inOwned, { createdByUserId: userId }] },
        include: { votes: { where: { userId } } },
      }),
    transactionComments: () =>
      prisma.transactionComment.findMany({
        where: { OR: [inOwned, { authorUserId: userId }], NOT: { entityId: { in: hiddenExpenseIds } } },
      }),
    tripSettleUps: () => prisma.settleUpTransaction.findMany({ where: { OR: [{ fromUserId: userId }, { toUserId: userId }] } }),
    groupMemberships: () =>
      prisma.expenseGroupMember.findMany({
        where: { userId },
        select: {
          displayName: true, createdAt: true, removedAt: true, paymentMethod: true, paymentHandle: true,
          group: { select: { name: true, currencyCode: true, status: true } },
          paidExpenses: { where: { deletedAt: null }, select: { description: true, amount: true, date: true } },
          shares: {
            where: { expense: { deletedAt: null } },
            select: { shareAmount: true, expense: { select: { description: true, date: true } } },
          },
          settlementsFrom: { select: { amount: true, method: true, createdAt: true, voidedAt: true } },
          settlementsTo: { select: { amount: true, method: true, createdAt: true, voidedAt: true } },
        },
      }),
    accountGroups: () => prisma.accountGroup.findMany({ where: { userId }, include: { accounts: true } }),
    achievements: () => prisma.userAchievement.findMany({ where: { userId } }),
    streaks: () => prisma.userStreak.findMany({ where: { userId } }),
    exchangeRateAlerts: () => prisma.exchangeRateWatch.findMany({ where: { userId } }),
    chartDigests: () => prisma.scheduledChartDigest.findMany({ where: { userId } }),
    supportMessages: () =>
      prisma.supportMessage.findMany({
        where: { thread: { userId } },
        select: { author: true, body: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    usageStatistics: () =>
      prisma.telemetryEvent.findMany({
        where: { userId },
        select: { name: true, screen: true, platform: true, props: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: TELEMETRY_LIMIT,
      }),
  };

  // One at a time: forty parallel queries would drain the connection pool for everyone else.
  const out: Record<string, unknown> = {};
  for (const [name, load] of Object.entries(sections)) out[name] = await load();
  return out;
}
