/**
 * Sample data for `capture-screens.mjs` (ABA-1128): one made-up person, one account, invented shops.
 * `answer()` stands in for the API. A route that is not here gets a 404 and is listed after the run.
 */

/** The moment every capture happens at: 18 November 2026, 10:00 in Warsaw. */
export const NOW = new Date('2026-11-18T09:00:00.000Z');
export const USER_ID = 'user-1';
const ACCOUNT_ID = 'acc-1';

/** [name, route]. Ids in routes exist in the data below. */
export const SCREENS = [
  ['home', '/'],
  ['transactions', '/expenses'],
  ['plan', '/plan'],
  ['analytics', '/analytics'],
  ['chat', '/chat'],
  ['expense-new', '/expense/new'],
  ['expense', '/expense/exp-receipt'],
  ['budget', '/budget/bud-1'],
  ['goals', '/goals'],
  ['subscriptions', '/subscriptions'],
  ['shopping-list', '/shopping-list'],
  ['settings', '/settings'],
];

const TEXT = {
  pl: {
    account: 'Dom', budget: 'Budżet domowy', food: 'Jedzenie', salary: 'Wynagrodzenie', rent: 'Czynsz',
    goals: ['Wakacje nad morzem', 'Poduszka finansowa'], list: 'Zakupy na weekend',
    items: ['Mleko 3,2%', 'Chleb żytni', 'Jabłka', 'Kawa ziarnista', 'Papier toaletowy'],
    question: 'Ile wydałam na jedzenie w tym miesiącu?',
  },
  de: {
    account: 'Zuhause', budget: 'Haushaltsbudget', food: 'Lebensmittel', salary: 'Gehalt', rent: 'Miete',
    goals: ['Urlaub am Meer', 'Notgroschen'], list: 'Wochenendeinkauf',
    items: ['Milch 3,5 %', 'Roggenbrot', 'Äpfel', 'Kaffeebohnen', 'Toilettenpapier'],
    question: 'Wie viel habe ich diesen Monat für Lebensmittel ausgegeben?',
  },
};

const CATEGORIES = [
  ['groceries', 'cart-outline', '#4CAF50'],
  ['transport', 'bus-outline', '#2196F3'],
  ['foodAndDining', 'restaurant-outline', '#FF9800'],
  ['entertainment', 'film-outline', '#9C27B0'],
  ['billsAndUtilities', 'receipt-outline', '#607D8B'],
  ['health', 'medkit-outline', '#F44336'],
  ['salary', 'cash-outline', '#009688', 'income'],
];

/** [category, shops, lowest, highest, every N days] */
const PATTERNS = [
  ['groceries', ['Zielony Koszyk', 'Market Osiedlowy', 'Piekarnia Kłos'], 24, 160, 3],
  ['transport', ['Bilety Miejskie', 'Stacja Paliw Wiraż'], 8, 190, 5],
  ['foodAndDining', ['Bistro Pod Lipą', 'Kawiarnia Ziarno'], 18, 95, 6],
  ['entertainment', ['Kino Aurora'], 30, 90, 13],
  ['health', ['Apteka Rumianek'], 20, 110, 17],
];

const day = (back) => new Date(NOW.getTime() - back * 86_400_000).toISOString();
const round2 = (n) => Math.round(n * 100) / 100;
/** A fixed spread instead of a random one, so every run gives the same amounts. */
const spread = (i) => ((i * 7919) % 97) / 97;

function buildData(lang) {
  const text = TEXT[lang];
  const row = (id, date) => ({
    id, localId: id, clientId: null, userId: USER_ID, accountId: ACCOUNT_ID,
    createdAt: date, updatedAt: date, isDeleted: false, syncStatus: 'synced', syncVersion: 1,
  });
  const categories = CATEGORIES.map(([key, icon, color, type = 'expense']) => ({
    ...row(`cat-${key}`, day(200)), name: key, icon, color, type, isSystem: true, systemKey: key, nameCustomized: false,
  }));
  const categoryOf = (key) => categories.find((c) => c.systemKey === key);
  const expense = (id, back, amount, key, merchant, extra = {}) => ({
    ...row(id, day(back)), amount, currencyCode: 'PLN', description: merchant, merchant,
    categoryId: `cat-${key}`, category: categoryOf(key), date: day(back),
    isRecurring: false, source: 'manual', isDebt: false, isDebtRepayment: false, ...extra,
  });

  const receiptLines = [[12.99, 2], [6.49, 1], [8.75, 1], [44.9, 1], [21.99, 1]];
  const items = receiptLines.map(([unitPrice, quantity], i) => ({
    ...row(`item-${i}`, day(0)), expenseId: 'exp-receipt', description: text.items[i],
    quantity, unitPrice, totalPrice: round2(unitPrice * quantity), sortOrder: i,
  }));
  const expenses = [
    expense('exp-receipt', 0, round2(items.reduce((s, i) => s + i.totalPrice, 0)), 'groceries', 'Zielony Koszyk', { source: 'ocr', items }),
  ];
  for (const [key, shops, low, high, every] of PATTERNS) {
    for (let back = (every % 4) + 1; back < 180; back += every) {
      const n = back + every * 31;
      expenses.push(expense(`exp-${key}-${back}`, back, round2(low + spread(n) * (high - low)), key, shops[back % shops.length]));
    }
  }
  const incomes = [];
  for (let month = 0; month < 6; month++) {
    expenses.push(expense(`exp-rent-${month}`, 17 + month * 30, 1950, 'billsAndUtilities', text.rent));
    const back = 8 + month * 30;
    incomes.push({
      ...row(`inc-${month}`, day(back)), amount: 7200, currencyCode: 'PLN', description: text.salary,
      categoryId: 'cat-salary', category: categoryOf('salary'), date: day(back), source: 'manual', isDebt: false, isDebtRepayment: false,
    });
  }
  expenses.sort((a, b) => b.date.localeCompare(a.date));

  const budget = (id, name, amount, allocated) => ({
    ...row(id, day(100)), name, amount, currencyCode: 'PLN', period: 'monthly', startDate: '2026-08-01T00:00:00.000Z',
    alertThreshold: 80, isActive: true, periodOverrides: [],
    categoryAllocations: allocated.map(([key, sum]) => ({
      ...row(`${id}-${key}`, day(100)), budgetId: id, categoryId: `cat-${key}`, amount: sum,
    })),
  });
  const subscription = (id, name, amount, daysUntilRenewal) => ({
    id, accountId: ACCOUNT_ID, name, amount, currencyCode: 'PLN', billingCycle: 'monthly',
    nextRenewalDate: day(-daysUntilRenewal).slice(0, 10), categoryId: 'cat-entertainment', notes: null, detectedFrom: null,
    isActive: true, monthlyEquivalent: amount, daysUntilRenewal, createdAt: day(120), updatedAt: day(120),
  });
  const goal = (id, name, targetAmount, currentAmount, deadline) => ({
    id, accountId: ACCOUNT_ID, userId: USER_ID, name, targetAmount, currentAmount, currencyCode: 'PLN', deadline,
    status: 'active', createdAt: day(90), updatedAt: day(3),
  });
  const totals = (rows) => round2(rows.reduce((s, r) => s + r.amount, 0));
  const wallet = {
    currencyCode: 'PLN', initialAmount: 3000, totalIncomes: totals(incomes), totalExpenses: totals(expenses),
    totalExchangedIn: 0, totalExchangedOut: 0, totalTransferredIn: 0, totalTransferredOut: 0, totalAdjustments: 0,
  };
  wallet.currentBalance = round2(wallet.initialAmount + wallet.totalIncomes - wallet.totalExpenses);

  return {
    categories, expenses, incomes, wallet,
    budgets: [
      budget('bud-1', text.budget, 5200, [['groceries', 1400], ['billsAndUtilities', 2000], ['transport', 600]]),
      budget('bud-2', text.food, 500, [['foodAndDining', 500]]),
    ],
    account: {
      id: ACCOUNT_ID, name: text.account, type: 'personal', currencyCode: 'PLN', ownerId: USER_ID, isActive: true,
      archivedAt: null, myRole: 'owner', createdAt: day(200), updatedAt: day(200),
      members: [{ id: 'mem-1', accountId: ACCOUNT_ID, userId: USER_ID, role: 'owner', joinedAt: day(200) }],
    },
    subscriptions: [
      subscription('sub-1', 'Kanał Filmowy', 43, 3),
      subscription('sub-2', 'Muzyka Plus', 23.99, 11),
      subscription('sub-3', 'Siłownia Forma', 129, 19),
    ],
    goals: [
      goal('goal-1', text.goals[0], 6000, 3900, '2027-06-01T00:00:00.000Z'),
      goal('goal-2', text.goals[1], 15000, 4200, '2027-12-01T00:00:00.000Z'),
    ],
    shoppingLists: [{
      id: 'list-1', accountId: ACCOUNT_ID, clientId: 'list-1', name: text.list, isDefault: true, isArchived: false,
      sortOrder: 0, createdByUserId: USER_ID, budgetCap: 200,
      items: text.items.map((rawLabel, i) => ({
        id: `li-${i}`, shoppingListId: 'list-1', clientId: `li-${i}`, canonicalName: null, rawLabel,
        quantity: receiptLines[i][1], unitPrice: receiptLines[i][0], note: null, linkUrl: null, photoKey: null,
        isChecked: i === 1, addedByUserId: USER_ID, sortOrder: i,
      })),
    }],
    conversations: [{
      id: 'conv-1', userId: USER_ID, accountId: ACCOUNT_ID, isShared: false, isPinned: false, title: text.question,
      createdAt: day(1), updatedAt: day(1),
    }],
  };
}

const cache = {};
const page = (data) => ({
  data,
  pagination: { page: 1, limit: 10_000, total: data.length, totalPages: 1, hasNext: false, hasPrev: false },
});

/** Features this person does not use: the API answers with an empty list. */
const EMPTY_LISTS = new Set([
  '/accounts/invitations/mine', '/ai/chat/pinned-questions', '/budgets/bud-1/history', '/children', '/currency-exchanges',
  '/developer/apps', '/expenses/exp-receipt/documents', '/family-feed', '/groups', '/installments', '/installments/committed',
  '/pets', '/projects', '/shopping-list/deals', '/shopping-list/suggestions', '/shopping-list/templates', '/tags', '/vehicles',
  '/account-transfers', '/wallet/adjustments', '/rate-watches', '/debts/follow-ups', '/merchant-rules', '/exchange-rate-alerts',
]);
/** Switched off or not there: the real API answers 404 as well. */
const NOT_THERE = new Set([
  '/inbound-mail/address', '/inbound-receipts/count', '/support/thread', '/expenses/exp-receipt/receipt-image',
  '/pets/costs/exp-receipt', '/utilities/readings/exp-receipt', '/vehicles/fuel-logs/exp-receipt',
]);

const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];

const SAFE_TO_SPEND = {
  baseCurrency: 'PLN', safeToSpendToday: 96.4, projectedAvailable: 1253.2, daysRemaining: 13, horizonDate: '2026-11-30',
  incomeInferred: false, fxApproximate: false, walletBalanceUnset: false, computedAt: NOW.toISOString(),
  breakdown: {
    walletBalance: 2104.15, expectedIncome: 0, upcomingSubscriptions: 66.99, upcomingRecurring: 0, upcomingInstallments: 0,
    goalContributions: 500, buffer: 283.96,
  },
};

/** @returns the body, null for a plain 404, or undefined when the sample data misses the route. */
export function answer(method, route, _query, token) {
  const [lang = 'pl', theme = 'light'] = token.split('.');
  const d = (cache[lang] ??= buildData(TEXT[lang] ? lang : 'pl'));
  if (method !== 'GET') return {};
  const byId = route.match(/^\/(expenses|incomes)\/([^/]+)(\/\w[\w-]*)?$/);
  switch (route) {
    case '/users/me':
      return {
        id: USER_ID, email: 'sample@example.com', name: 'Anna', currencyCode: 'PLN', timezone: 'Europe/Warsaw', language: lang,
        defaultAccountId: ACCOUNT_ID, isVerified: true, themeMode: theme, accentColor: null, paymentMethods: [],
        createdAt: day(200), updatedAt: day(200),
      };
    case '/accounts': return [d.account];
    case '/categories': return d.categories;
    case '/expenses': return page(d.expenses);
    case '/incomes': return page(d.incomes);
    case '/budgets': return d.budgets;
    case '/wallet': return [{ id: 'wal-1', localId: 'wal-1', accountId: ACCOUNT_ID, userId: USER_ID, currencyCode: 'PLN', initialAmount: 3000, createdAt: day(200), updatedAt: day(200), isDeleted: false, syncStatus: 'synced', syncVersion: 1 }];
    case '/wallet/summary': return { balances: [d.wallet] };
    case '/wallet/summaries': return { accounts: [{ accountId: ACCOUNT_ID, balances: [d.wallet] }] };
    case '/currency-exchanges/rates': return { base: 'PLN', rates: { PLN: 1, EUR: 0.235, USD: 0.27, GBP: 0.2, UAH: 11.3 }, updatedAt: NOW.toISOString() };
    case '/user-subscriptions': return d.subscriptions;
    case '/ai/goals': return d.goals;
    case '/shopping-list': return d.shoppingLists;
    case '/ai/chat/conversations': return d.conversations;
    case '/subscriptions/current': return { id: 'plan-1', tier: 'free', status: 'active', cancelAtPeriodEnd: false };
    case '/subscriptions/usage': return { tier: 'free', aiRequestsUsed: 6, aiRequestsLimit: 30, resetAt: '2026-12-01T00:00:00.000Z', percentUsed: 20 };
    case '/debts/summary': return { lent: [], borrowed: [], totals: { totalLent: 0, totalBorrowed: 0, totalLentRemaining: 0, totalBorrowedRemaining: 0, currencyCode: 'PLN' } };
    case '/gamification/profile': return { totalXp: 640, level: 4, levelProgress: 0.45, currentStreak: 9, longestStreak: 21, lastActivityDate: day(0), achievements: [], recentBadges: [] };
    case '/insights/safe-to-spend': return SAFE_TO_SPEND;
    case `/accounts/${ACCOUNT_ID}/members`: return d.account.members;
    case `/encryption/account/${ACCOUNT_ID}/status`: return { encryptionEnabled: false, encryptionTier: 0, keyVersion: 0, keyRotationNeeded: false };
    case '/alerts': return { alerts: [], unreadCount: 2 };
    case '/alerts/price-check-summary': return { totalsByCurrency: {}, alertCount: 0, since: day(30) };
    case '/notifications': return { items: [], unreadCount: 0 };
    case '/backups/status': return { lastBackupAt: day(5), transactionCount: d.expenses.length, encryptionTier: 0 };
    case '/wishlist': return { items: [], savedByWaiting: {}, droppedCount: 0 };
    case '/insights': return [];
    case '/insights/ai-charts': return { insights: [], generatedAt: NOW.toISOString(), periodStart: day(30), periodEnd: NOW.toISOString() };
    case '/insights/hints':
      return {
        accountId: ACCOUNT_ID, similarCategories: [], otherAccountsActive: false, recurringCandidates: [], unusedCategories: [],
        mirrorPairs: [], currentAccountHasTransactions: true, otherAccountsHaveTransactions: false,
      };
    case '/insights/inflation-shield':
      return {
        baseCurrency: 'PLN', basketMonthlyForecastPct: 1.4, totalProjectedSaving: 7.1, savedSoFar: 0, hasEnoughData: true,
        fxApproximate: false, computedAt: NOW.toISOString(),
        items: [{
          canonicalName: TEXT[lang].items[3], monthlyChangePct: 2.6, currentPrice: 44.9, projectedPrice: 48.45, quantity: 2,
          projectedSaving: 7.1, store: null, currencyOriginal: 'PLN', affordableToday: true,
        }],
      };
    case '/insights/needs-wants':
      return {
        baseCurrency: 'PLN', fxApproximate: false, categories: [],
        months: MONTHS.map((month, i) => ({ month, essential: 2900 + i * 40, flexible: 420 + i * 15, unsorted: 0 })),
        current: { essential: 3120, flexible: 346.27, unsorted: 0, essentialPct: 90 },
      };
    case '/insights/bills-checklist':
      return {
        baseCurrency: 'PLN', periodStart: '2026-11-01', periodEnd: '2026-11-30', fxApproximate: false,
        totalRemaining: 66.99, paidCount: 0, dueCount: 2,
        items: d.subscriptions.slice(0, 2).map((s) => ({ key: s.id, source: 'subscription', label: s.name, dueDate: s.nextRenewalDate, amount: s.amount, status: 'due' })),
      };
    case '/insights/cash-flow-forecast':
      return {
        baseCurrency: 'PLN', startBalance: 2104.15, typicalDailySpend: 62, spendingHistoryShort: false, events: [], fxApproximate: false,
        days: Array.from({ length: 31 }, (_, i) => ({ date: day(-i).slice(0, 10), balance: 2104.15 - 62 * i + (i > 21 ? 7200 : 0), scheduled: i === 22 ? 7200 : 0 })),
        lowest: { date: day(-21).slice(0, 10), balance: 802.15 }, endBalance: 7444.15,
      };
    case '/incomes/document-marks': return { incomeIds: [] };
    case '/utilities/costs': return { currencyCode: 'PLN', fxApproximate: false, total: 0, services: [], ignored: [] };
    case '/price-history': return { inflationIndex: null, period: '6m', productCount: 0, currency: 'PLN', products: [] };
    default:
  }
  if (EMPTY_LISTS.has(route)) return [];
  if (NOT_THERE.has(route)) return null;
  if (byId && !byId[3]) return d[byId[1]].find((r) => r.id === byId[2]);
  if (byId?.[3] === '/items') return d.expenses.find((e) => e.id === byId[2])?.items ?? [];
  return undefined;
}
