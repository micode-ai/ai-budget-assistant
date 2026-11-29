import { toIntlLocale } from '../../common/utils/app-locale';

export type ChartLabelKey =
  | 'avgPerDay'
  | 'avgPerWeek'
  | 'vsPrevious'
  | 'approxNote'
  | 'appName'
  | 'previousToDay'
  | 'budgetsTitle'
  | 'safeTitle'
  | 'wallet'
  | 'obligations'
  | 'expectedIncome'
  | 'spendable'
  | 'today'
  | 'forecast'
  | 'unnamed'
  | 'budgetsOnTrack'
  | 'vs'
  | 'other'
  | 'incomeWord'
  | 'expenseWord'
  | 'incomeVsExpenseTitle'
  | 'noMerchant'
  | 'unnamedMerchant'
  | 'calendarSub'
  | 'trendsTitle'
  | 'trendsSub'
  | 'upcomingTitle'
  | 'upcomingSub'
  | 'moreRows'
  | 'memberTitle'
  | 'unnamedMember'
  | 'goalsDebtsTitle'
  | 'goalsBlock'
  | 'debtsBlock'
  | 'lentLabel'
  | 'borrowedLabel'
  | 'unnamedDebt';

type Labels = Record<ChartLabelKey, string>;

const LABELS: Record<string, Labels> = {
  en: {
    avgPerDay: 'avg {{amount}}/day',
    avgPerWeek: 'avg {{amount}}/week',
    vsPrevious: 'vs previous period',
    approxNote: '≈ approximate: some amounts have no exchange rate and are left out',
    appName: 'AI Budget',
    previousToDay: '{{label}} to day {{day}}: {{amount}}',
    budgetsTitle: 'Budgets',
    safeTitle: 'Safe to spend',
    wallet: 'Wallet',
    obligations: 'Obligations',
    expectedIncome: 'Expected income',
    spendable: 'Spendable',
    today: 'today',
    forecast: 'forecast',
    unnamed: 'Uncategorized',
    budgetsOnTrack: 'budgets on track',
    vs: 'vs',
    other: 'Other',
    incomeWord: 'Income',
    expenseWord: 'Expenses',
    incomeVsExpenseTitle: 'Income vs expenses',
    noMerchant: 'no merchant: {{amount}}',
    unnamedMerchant: 'Unnamed',
    calendarSub: 'priciest weekday · top day {{amount}}',
    trendsTitle: 'Category trends',
    trendsSub: '{{month}} so far · vs earlier average',
    upcomingTitle: 'Upcoming charges',
    upcomingSub: 'next 30 days',
    moreRows: '+{{n}} more',
    memberTitle: 'Spending by member',
    unnamedMember: 'Former member',
    goalsDebtsTitle: 'Goals & debts',
    goalsBlock: 'Goals',
    debtsBlock: 'Debts',
    lentLabel: 'Lent',
    borrowedLabel: 'Borrowed',
    unnamedDebt: 'Unnamed',
  },
  de: {
    avgPerDay: 'Ø {{amount}}/Tag',
    avgPerWeek: 'Ø {{amount}}/Woche',
    vsPrevious: 'ggü. Vorperiode',
    approxNote: '≈ ungefähr: Beträge ohne Wechselkurs sind nicht enthalten',
    appName: 'AI Budget',
    previousToDay: '{{label}} bis Tag {{day}}: {{amount}}',
    budgetsTitle: 'Budgets',
    safeTitle: 'Sicher ausgebbar',
    wallet: 'Konto',
    obligations: 'Verpflichtungen',
    expectedIncome: 'Erwartetes Einkommen',
    spendable: 'Verfügbar',
    today: 'heute',
    forecast: 'Prognose',
    unnamed: 'Ohne Kategorie',
    budgetsOnTrack: 'Budgets im Plan',
    vs: 'vs',
    other: 'Sonstige',
    incomeWord: 'Einnahmen',
    expenseWord: 'Ausgaben',
    incomeVsExpenseTitle: 'Einnahmen vs. Ausgaben',
    noMerchant: 'ohne Händler: {{amount}}',
    unnamedMerchant: 'Ohne Namen',
    calendarSub: 'teuerster Wochentag · Spitzentag {{amount}}',
    trendsTitle: 'Kategorie-Trends',
    trendsSub: '{{month}} bisher · ggü. früherem Schnitt',
    upcomingTitle: 'Anstehende Abbuchungen',
    upcomingSub: 'nächste 30 Tage',
    moreRows: '+{{n}} weitere',
    memberTitle: 'Ausgaben pro Mitglied',
    unnamedMember: 'Ehemaliges Mitglied',
    goalsDebtsTitle: 'Ziele & Schulden',
    goalsBlock: 'Ziele',
    debtsBlock: 'Schulden',
    lentLabel: 'Verliehen',
    borrowedLabel: 'Geliehen',
    unnamedDebt: 'Ohne Namen',
  },
  es: {
    avgPerDay: 'prom. {{amount}}/día',
    avgPerWeek: 'prom. {{amount}}/semana',
    vsPrevious: 'vs período anterior',
    approxNote: '≈ aproximado: los importes sin tipo de cambio no se incluyen',
    appName: 'AI Budget',
    previousToDay: '{{label}} hasta el día {{day}}: {{amount}}',
    budgetsTitle: 'Presupuestos',
    safeTitle: 'Seguro para gastar',
    wallet: 'Cartera',
    obligations: 'Obligaciones',
    expectedIncome: 'Ingresos previstos',
    spendable: 'Disponible',
    today: 'hoy',
    forecast: 'previsión',
    unnamed: 'Sin categoría',
    budgetsOnTrack: 'presupuestos en orden',
    vs: 'vs',
    other: 'Otros',
    incomeWord: 'Ingresos',
    expenseWord: 'Gastos',
    incomeVsExpenseTitle: 'Ingresos vs gastos',
    noMerchant: 'sin comercio: {{amount}}',
    unnamedMerchant: 'Sin nombre',
    calendarSub: 'día de la semana más caro · día máximo {{amount}}',
    trendsTitle: 'Tendencias por categoría',
    trendsSub: '{{month}} hasta hoy · vs promedio anterior',
    upcomingTitle: 'Próximos cargos',
    upcomingSub: 'próximos 30 días',
    moreRows: '+{{n}} más',
    memberTitle: 'Gasto por miembro',
    unnamedMember: 'Antiguo miembro',
    goalsDebtsTitle: 'Metas y deudas',
    goalsBlock: 'Metas',
    debtsBlock: 'Deudas',
    lentLabel: 'Prestado',
    borrowedLabel: 'Pedido prestado',
    unnamedDebt: 'Sin nombre',
  },
  fr: {
    avgPerDay: 'moy. {{amount}}/jour',
    avgPerWeek: 'moy. {{amount}}/semaine',
    vsPrevious: 'vs période précédente',
    approxNote: '≈ approximatif : les montants sans taux de change sont exclus',
    appName: 'AI Budget',
    previousToDay: "{{label}} jusqu'au jour {{day}} : {{amount}}",
    budgetsTitle: 'Budgets',
    safeTitle: 'À dépenser sans risque',
    wallet: 'Portefeuille',
    obligations: 'Obligations',
    expectedIncome: 'Revenus attendus',
    spendable: 'Disponible',
    today: "aujourd'hui",
    forecast: 'prévision',
    unnamed: 'Sans catégorie',
    budgetsOnTrack: 'budgets dans les clous',
    vs: 'vs',
    other: 'Autres',
    incomeWord: 'Revenus',
    expenseWord: 'Dépenses',
    incomeVsExpenseTitle: 'Revenus vs dépenses',
    noMerchant: 'sans commerçant : {{amount}}',
    unnamedMerchant: 'Sans nom',
    calendarSub: 'jour de semaine le plus coûteux · jour record {{amount}}',
    trendsTitle: 'Tendances par catégorie',
    trendsSub: '{{month}} à ce jour · vs moyenne précédente',
    upcomingTitle: 'Prélèvements à venir',
    upcomingSub: '30 prochains jours',
    moreRows: '+{{n}} de plus',
    memberTitle: 'Dépenses par membre',
    unnamedMember: 'Ancien membre',
    goalsDebtsTitle: 'Objectifs et dettes',
    goalsBlock: 'Objectifs',
    debtsBlock: 'Dettes',
    lentLabel: 'Prêté',
    borrowedLabel: 'Emprunté',
    unnamedDebt: 'Sans nom',
  },
  pl: {
    avgPerDay: 'śr. {{amount}}/dzień',
    avgPerWeek: 'śr. {{amount}}/tydzień',
    vsPrevious: 'vs poprzedni okres',
    approxNote: '≈ przybliżone: kwoty bez kursu waluty zostały pominięte',
    appName: 'AI Budżet',
    previousToDay: '{{label}} do {{day}} dnia: {{amount}}',
    budgetsTitle: 'Budżety',
    safeTitle: 'Bezpiecznie do wydania',
    wallet: 'Portfel',
    obligations: 'Zobowiązania',
    expectedIncome: 'Oczekiwane wpływy',
    spendable: 'Do wydania',
    today: 'dziś',
    forecast: 'prognoza',
    unnamed: 'Bez kategorii',
    budgetsOnTrack: 'budżety w normie',
    vs: 'vs',
    other: 'Inne',
    incomeWord: 'Przychody',
    expenseWord: 'Wydatki',
    incomeVsExpenseTitle: 'Przychody vs wydatki',
    noMerchant: 'bez sprzedawcy: {{amount}}',
    unnamedMerchant: 'Bez nazwy',
    calendarSub: 'najdroższy dzień tygodnia · rekord dnia {{amount}}',
    trendsTitle: 'Trendy kategorii',
    trendsSub: '{{month}} do dziś · vs wcześniejsza średnia',
    upcomingTitle: 'Nadchodzące płatności',
    upcomingSub: 'najbliższe 30 dni',
    moreRows: '+{{n}} więcej',
    memberTitle: 'Wydatki według osób',
    unnamedMember: 'Były członek',
    goalsDebtsTitle: 'Cele i długi',
    goalsBlock: 'Cele',
    debtsBlock: 'Długi',
    lentLabel: 'Pożyczone innym',
    borrowedLabel: 'Pożyczone od innych',
    unnamedDebt: 'Bez nazwy',
  },
  ru: {
    avgPerDay: 'ср. {{amount}}/день',
    avgPerWeek: 'ср. {{amount}}/неделя',
    vsPrevious: 'к прошлому периоду',
    approxNote: '≈ приблизительно: суммы без курса валюты не учтены',
    appName: 'AI Бюджет',
    previousToDay: '{{label}} к {{day}} числу: {{amount}}',
    budgetsTitle: 'Бюджеты',
    safeTitle: 'Можно тратить',
    wallet: 'Кошелёк',
    obligations: 'Обязательства',
    expectedIncome: 'Ожидаемый доход',
    spendable: 'Доступно',
    today: 'сегодня',
    forecast: 'прогноз',
    unnamed: 'Без категории',
    budgetsOnTrack: 'бюджетов в норме',
    vs: 'vs',
    other: 'Прочее',
    incomeWord: 'Доходы',
    expenseWord: 'Расходы',
    incomeVsExpenseTitle: 'Доходы и расходы',
    noMerchant: 'без продавца: {{amount}}',
    unnamedMerchant: 'Без названия',
    calendarSub: 'самый дорогой день недели · рекорд дня {{amount}}',
    trendsTitle: 'Динамика категорий',
    trendsSub: '{{month}} на сегодня · к средней за прошлые месяцы',
    upcomingTitle: 'Предстоящие списания',
    upcomingSub: 'ближайшие 30 дней',
    moreRows: 'ещё {{n}}',
    memberTitle: 'Расходы по участникам',
    unnamedMember: 'Бывший участник',
    goalsDebtsTitle: 'Цели и долги',
    goalsBlock: 'Цели',
    debtsBlock: 'Долги',
    lentLabel: 'Одолжено',
    borrowedLabel: 'Взято в долг',
    unnamedDebt: 'Без имени',
  },
  ua: {
    avgPerDay: 'сер. {{amount}}/день',
    avgPerWeek: 'сер. {{amount}}/тиждень',
    vsPrevious: 'до минулого періоду',
    approxNote: '≈ приблизно: суми без курсу валюти не враховано',
    appName: 'AI Бюджет',
    previousToDay: '{{label}} до {{day}} числа: {{amount}}',
    budgetsTitle: 'Бюджети',
    safeTitle: 'Можна витрачати',
    wallet: 'Гаманець',
    obligations: "Зобов'язання",
    expectedIncome: 'Очікуваний дохід',
    spendable: 'Доступно',
    today: 'сьогодні',
    forecast: 'прогноз',
    unnamed: 'Без категорії',
    budgetsOnTrack: 'бюджетів у нормі',
    vs: 'vs',
    other: 'Інше',
    incomeWord: 'Доходи',
    expenseWord: 'Витрати',
    incomeVsExpenseTitle: 'Доходи та витрати',
    noMerchant: 'без продавця: {{amount}}',
    unnamedMerchant: 'Без назви',
    calendarSub: 'найдорожчий день тижня · рекорд дня {{amount}}',
    trendsTitle: 'Динаміка категорій',
    trendsSub: '{{month}} на сьогодні · до середнього за попередні місяці',
    upcomingTitle: 'Майбутні списання',
    upcomingSub: 'найближчі 30 днів',
    moreRows: 'ще {{n}}',
    memberTitle: 'Витрати за учасниками',
    unnamedMember: 'Колишній учасник',
    goalsDebtsTitle: 'Цілі та борги',
    goalsBlock: 'Цілі',
    debtsBlock: 'Борги',
    lentLabel: 'Позичено',
    borrowedLabel: 'Взято в борг',
    unnamedDebt: 'Без імені',
  },
  be: {
    avgPerDay: 'сяр. {{amount}}/дзень',
    avgPerWeek: 'сяр. {{amount}}/тыдзень',
    vsPrevious: 'да мінулага перыяду',
    approxNote: '≈ прыблізна: сумы без курсу валюты не ўлічаны',
    appName: 'AI Бюджэт',
    previousToDay: '{{label}} да {{day}} ліку: {{amount}}',
    budgetsTitle: 'Бюджэты',
    safeTitle: 'Можна траціць',
    wallet: 'Кашалёк',
    obligations: 'Абавязацельствы',
    expectedIncome: 'Чаканы даход',
    spendable: 'Даступна',
    today: 'сёння',
    forecast: 'прагноз',
    unnamed: 'Без катэгорыі',
    budgetsOnTrack: 'бюджэтаў у норме',
    vs: 'vs',
    other: 'Іншае',
    incomeWord: 'Даходы',
    expenseWord: 'Выдаткі',
    incomeVsExpenseTitle: 'Даходы і выдаткі',
    noMerchant: 'без прадаўца: {{amount}}',
    unnamedMerchant: 'Без назвы',
    calendarSub: 'самы дарагі дзень тыдня · рэкорд дня {{amount}}',
    trendsTitle: 'Дынаміка катэгорый',
    trendsSub: '{{month}} на сённяшні дзень · да сярэдняга за папярэднія месяцы',
    upcomingTitle: 'Будучыя спісанні',
    upcomingSub: 'бліжэйшыя 30 дзён',
    moreRows: 'яшчэ {{n}}',
    memberTitle: 'Выдаткі па ўдзельніках',
    unnamedMember: 'Былы ўдзельнік',
    goalsDebtsTitle: 'Мэты і даўгі',
    goalsBlock: 'Мэты',
    debtsBlock: 'Даўгі',
    lentLabel: 'Пазычана',
    borrowedLabel: 'Узята ў доўг',
    unnamedDebt: 'Без імя',
  },
  nl: {
    avgPerDay: 'gem. {{amount}}/dag',
    avgPerWeek: 'gem. {{amount}}/week',
    vsPrevious: 'vs vorige periode',
    approxNote: '≈ bij benadering: bedragen zonder wisselkoers zijn weggelaten',
    appName: 'AI Budget',
    previousToDay: '{{label}} t/m dag {{day}}: {{amount}}',
    budgetsTitle: 'Budgetten',
    safeTitle: 'Veilig te besteden',
    wallet: 'Portemonnee',
    obligations: 'Verplichtingen',
    expectedIncome: 'Verwacht inkomen',
    spendable: 'Beschikbaar',
    today: 'vandaag',
    forecast: 'prognose',
    unnamed: 'Zonder categorie',
    budgetsOnTrack: 'budgetten op koers',
    vs: 'vs',
    other: 'Overig',
    incomeWord: 'Inkomsten',
    expenseWord: 'Uitgaven',
    incomeVsExpenseTitle: 'Inkomsten vs uitgaven',
    noMerchant: 'zonder winkel: {{amount}}',
    unnamedMerchant: 'Zonder naam',
    calendarSub: 'duurste weekdag · duurste dag {{amount}}',
    trendsTitle: 'Categorietrends',
    trendsSub: '{{month}} tot nu toe · t.o.v. eerder gemiddelde',
    upcomingTitle: 'Aankomende afschrijvingen',
    upcomingSub: 'komende 30 dagen',
    moreRows: '+{{n}} meer',
    memberTitle: 'Uitgaven per lid',
    unnamedMember: 'Oud-lid',
    goalsDebtsTitle: 'Doelen & schulden',
    goalsBlock: 'Doelen',
    debtsBlock: 'Schulden',
    lentLabel: 'Uitgeleend',
    borrowedLabel: 'Geleend',
    unnamedDebt: 'Zonder naam',
  },
  pt: {
    avgPerDay: 'méd. {{amount}}/dia',
    avgPerWeek: 'méd. {{amount}}/semana',
    vsPrevious: 'vs período anterior',
    approxNote: '≈ aproximado: os valores sem taxa de câmbio foram excluídos',
    appName: 'AI Budget',
    previousToDay: '{{label}} até ao dia {{day}}: {{amount}}',
    budgetsTitle: 'Orçamentos',
    safeTitle: 'Seguro para gastar',
    wallet: 'Carteira',
    obligations: 'Obrigações',
    expectedIncome: 'Rendimento esperado',
    spendable: 'Disponível',
    today: 'hoje',
    forecast: 'previsão',
    unnamed: 'Sem categoria',
    budgetsOnTrack: 'orçamentos dentro do previsto',
    vs: 'vs',
    other: 'Outros',
    incomeWord: 'Receitas',
    expenseWord: 'Despesas',
    incomeVsExpenseTitle: 'Receitas vs despesas',
    noMerchant: 'sem comerciante: {{amount}}',
    unnamedMerchant: 'Sem nome',
    calendarSub: 'dia da semana mais caro · dia de pico {{amount}}',
    trendsTitle: 'Tendências por categoria',
    trendsSub: '{{month}} até agora · vs média anterior',
    upcomingTitle: 'Próximas cobranças',
    upcomingSub: 'próximos 30 dias',
    moreRows: '+{{n}} mais',
    memberTitle: 'Gastos por membro',
    unnamedMember: 'Ex-membro',
    goalsDebtsTitle: 'Metas e dívidas',
    goalsBlock: 'Metas',
    debtsBlock: 'Dívidas',
    lentLabel: 'Emprestado',
    borrowedLabel: 'Pedido emprestado',
    unnamedDebt: 'Sem nome',
  },
  br: {
    avgPerDay: 'méd. {{amount}}/dia',
    avgPerWeek: 'méd. {{amount}}/semana',
    vsPrevious: 'vs período anterior',
    approxNote: '≈ aproximado: valores sem taxa de câmbio ficaram de fora',
    appName: 'AI Budget',
    previousToDay: '{{label}} até o dia {{day}}: {{amount}}',
    budgetsTitle: 'Orçamentos',
    safeTitle: 'Seguro para gastar',
    wallet: 'Carteira',
    obligations: 'Obrigações',
    expectedIncome: 'Renda esperada',
    spendable: 'Disponível',
    today: 'hoje',
    forecast: 'previsão',
    unnamed: 'Sem categoria',
    budgetsOnTrack: 'orçamentos dentro do previsto',
    vs: 'vs',
    other: 'Outros',
    incomeWord: 'Receitas',
    expenseWord: 'Despesas',
    incomeVsExpenseTitle: 'Receitas vs despesas',
    noMerchant: 'sem estabelecimento: {{amount}}',
    unnamedMerchant: 'Sem nome',
    calendarSub: 'dia da semana mais caro · dia de pico {{amount}}',
    trendsTitle: 'Tendências por categoria',
    trendsSub: '{{month}} até agora · vs média anterior',
    upcomingTitle: 'Próximas cobranças',
    upcomingSub: 'próximos 30 dias',
    moreRows: '+{{n}} mais',
    memberTitle: 'Gastos por membro',
    unnamedMember: 'Ex-membro',
    goalsDebtsTitle: 'Metas e dívidas',
    goalsBlock: 'Metas',
    debtsBlock: 'Dívidas',
    lentLabel: 'Emprestado',
    borrowedLabel: 'Pedido emprestado',
    unnamedDebt: 'Sem nome',
  },
};

export function chartLabel(
  lang: string,
  key: ChartLabelKey,
  params: Record<string, string> = {}
): string {
  const text = (LABELS[lang] ?? LABELS.en)[key] ?? LABELS.en[key];
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => params[k] ?? '');
}

/** Exposed for the locale-parity test. */
export function chartLabelTable(): Record<string, Labels> {
  return LABELS;
}

type PluralCategory = 'one' | 'few' | 'many' | 'other';

/**
 * "per day · N days left" with the plural form the language needs (CLDR categories), so a
 * single day never reads "1 days left". `other` is mandatory in every language and is the fallback.
 */
const DAYS_LEFT: Record<string, Partial<Record<PluralCategory, string>> & { other: string }> = {
  en: { one: 'per day · {{days}} day left', other: 'per day · {{days}} days left' },
  de: { one: 'pro Tag · noch {{days}} Tag', other: 'pro Tag · noch {{days}} Tage' },
  es: { one: 'por día · queda {{days}} día', other: 'por día · quedan {{days}} días' },
  fr: { one: 'par jour · {{days}} jour restant', other: 'par jour · {{days}} jours restants' },
  pl: {
    one: 'dziennie · został {{days}} dzień',
    few: 'dziennie · zostały {{days}} dni',
    many: 'dziennie · zostało {{days}} dni',
    other: 'dziennie · zostało {{days}} dnia',
  },
  ru: {
    one: 'в день · остался {{days}} день',
    few: 'в день · осталось {{days}} дня',
    many: 'в день · осталось {{days}} дней',
    other: 'в день · осталось {{days}} дня',
  },
  ua: {
    one: 'на день · залишився {{days}} день',
    few: 'на день · залишилось {{days}} дні',
    many: 'на день · залишилось {{days}} днів',
    other: 'на день · залишилось {{days}} дня',
  },
  be: {
    one: 'у дзень · застаўся {{days}} дзень',
    few: 'у дзень · засталося {{days}} дні',
    many: 'у дзень · засталося {{days}} дзён',
    other: 'у дзень · засталося {{days}} дня',
  },
  nl: { one: 'per dag · nog {{days}} dag', other: 'per dag · nog {{days}} dagen' },
  pt: { one: 'por dia · falta {{days}} dia', other: 'por dia · faltam {{days}} dias' },
  br: { one: 'por dia · falta {{days}} dia', other: 'por dia · faltam {{days}} dias' },
};

export function chartDaysLeft(lang: string, days: number): string {
  const forms = DAYS_LEFT[lang] ?? DAYS_LEFT.en;
  let category: PluralCategory = 'other';
  try {
    category = new Intl.PluralRules(toIntlLocale(DAYS_LEFT[lang] ? lang : 'en')).select(
      days
    ) as PluralCategory;
  } catch {
    /* unknown locale: `other` */
  }
  return (forms[category] ?? forms.other).replace(/\{\{days\}\}/g, String(days));
}

/** Exposed for the locale-parity test. */
export function daysLeftTable(): typeof DAYS_LEFT {
  return DAYS_LEFT;
}

const SAVED_OVER: Record<string, Partial<Record<PluralCategory, string>> & { other: string }> = {
  en: { one: 'saved over {{n}} month', other: 'saved over {{n}} months' },
  de: { one: 'gespart in {{n}} Monat', other: 'gespart in {{n}} Monaten' },
  es: { one: 'ahorrado en {{n}} mes', other: 'ahorrado en {{n}} meses' },
  fr: { one: 'épargné en {{n}} mois', other: 'épargné en {{n}} mois' },
  pl: {
    one: 'zaoszczędzono przez {{n}} miesiąc',
    few: 'zaoszczędzono przez {{n}} miesiące',
    many: 'zaoszczędzono przez {{n}} miesięcy',
    other: 'zaoszczędzono przez {{n}} miesiąca',
  },
  ru: {
    one: 'сэкономлено за {{n}} месяц',
    few: 'сэкономлено за {{n}} месяца',
    many: 'сэкономлено за {{n}} месяцев',
    other: 'сэкономлено за {{n}} месяца',
  },
  ua: {
    one: 'заощаджено за {{n}} місяць',
    few: 'заощаджено за {{n}} місяці',
    many: 'заощаджено за {{n}} місяців',
    other: 'заощаджено за {{n}} місяця',
  },
  be: {
    one: 'зэканомлена за {{n}} месяц',
    few: 'зэканомлена за {{n}} месяцы',
    many: 'зэканомлена за {{n}} месяцаў',
    other: 'зэканомлена за {{n}} месяца',
  },
  nl: { one: 'bespaard in {{n}} maand', other: 'bespaard in {{n}} maanden' },
  pt: { one: 'poupado em {{n}} mês', other: 'poupado em {{n}} meses' },
  br: { one: 'economizado em {{n}} mês', other: 'economizado em {{n}} meses' },
};

const OVERSPENT_OVER: Record<string, Partial<Record<PluralCategory, string>> & { other: string }> = {
  en: { one: 'overspent over {{n}} month', other: 'overspent over {{n}} months' },
  de: { one: 'zu viel ausgegeben in {{n}} Monat', other: 'zu viel ausgegeben in {{n}} Monaten' },
  es: { one: 'gastado de más en {{n}} mes', other: 'gastado de más en {{n}} meses' },
  fr: { one: 'dépassement sur {{n}} mois', other: 'dépassement sur {{n}} mois' },
  pl: {
    one: 'wydano więcej przez {{n}} miesiąc',
    few: 'wydano więcej przez {{n}} miesiące',
    many: 'wydano więcej przez {{n}} miesięcy',
    other: 'wydano więcej przez {{n}} miesiąca',
  },
  ru: {
    one: 'перерасход за {{n}} месяц',
    few: 'перерасход за {{n}} месяца',
    many: 'перерасход за {{n}} месяцев',
    other: 'перерасход за {{n}} месяца',
  },
  ua: {
    one: 'перевитрата за {{n}} місяць',
    few: 'перевитрата за {{n}} місяці',
    many: 'перевитрата за {{n}} місяців',
    other: 'перевитрата за {{n}} місяця',
  },
  be: {
    one: 'перавыдатак за {{n}} месяц',
    few: 'перавыдатак за {{n}} месяцы',
    many: 'перавыдатак за {{n}} месяцаў',
    other: 'перавыдатак за {{n}} месяца',
  },
  nl: { one: 'te veel uitgegeven in {{n}} maand', other: 'te veel uitgegeven in {{n}} maanden' },
  pt: { one: 'gasto a mais em {{n}} mês', other: 'gasto a mais em {{n}} meses' },
  br: { one: 'gasto a mais em {{n}} mês', other: 'gasto a mais em {{n}} meses' },
};

/** "saved over N months" / "overspent over N months", plural-aware per locale. */
export function chartNetPeriod(lang: string, saved: boolean, months: number): string {
  const table = saved ? SAVED_OVER : OVERSPENT_OVER;
  const forms = table[lang] ?? table.en;
  let category: PluralCategory = 'other';
  try {
    category = new Intl.PluralRules(toIntlLocale(table[lang] ? lang : 'en')).select(
      months
    ) as PluralCategory;
  } catch {
    /* unknown locale: `other` */
  }
  return (forms[category] ?? forms.other).replace(/\{\{n\}\}/g, String(months));
}

/** Exposed for the locale-parity test. */
export function netPeriodTables() {
  return { saved: SAVED_OVER, overspent: OVERSPENT_OVER };
}
