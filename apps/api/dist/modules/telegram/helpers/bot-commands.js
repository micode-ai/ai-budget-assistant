"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.commandMenu = commandMenu;
exports.registerCommandMenu = registerCommandMenu;
const COMMANDS = ['account', 'expense', 'income', 'categories', 'newchat', 'usage', 'stats', 'help'];
const DESCRIPTIONS = {
    default: {
        account: 'Which account records go to — change it',
        expense: 'Add an expense: /expense 50 lunch',
        income: 'Add income: /income 3000 salary',
        categories: 'List categories',
        newchat: 'Start a new conversation',
        usage: 'AI usage this month',
        stats: 'Spending charts',
        help: 'All commands',
    },
    ru: {
        account: 'Счёт, в который идут записи — сменить',
        expense: 'Добавить расход: /expense 50 обед',
        income: 'Добавить доход: /income 3000 зарплата',
        categories: 'Список категорий',
        newchat: 'Начать новый разговор',
        usage: 'Использование ИИ в этом месяце',
        stats: 'Графики расходов',
        help: 'Все команды',
    },
    uk: {
        account: 'Рахунок, куди йдуть записи — змінити',
        expense: 'Додати витрату: /expense 50 обід',
        income: 'Додати дохід: /income 3000 зарплата',
        categories: 'Список категорій',
        newchat: 'Почати нову розмову',
        usage: 'Використання ШІ цього місяця',
        stats: 'Графіки витрат',
        help: 'Усі команди',
    },
    be: {
        account: 'Рахунак, куды ідуць запісы — змяніць',
        expense: 'Дадаць выдатак: /expense 50 абед',
        income: 'Дадаць даход: /income 3000 зарплата',
        categories: 'Спіс катэгорый',
        newchat: 'Пачаць новую размову',
        usage: 'Выкарыстанне ШІ ў гэтым месяцы',
        stats: 'Графікі выдаткаў',
        help: 'Усе каманды',
    },
    pl: {
        account: 'Konto, na które trafiają wpisy — zmień',
        expense: 'Dodaj wydatek: /expense 50 obiad',
        income: 'Dodaj przychód: /income 3000 pensja',
        categories: 'Lista kategorii',
        newchat: 'Nowa rozmowa',
        usage: 'Użycie AI w tym miesiącu',
        stats: 'Wykresy wydatków',
        help: 'Wszystkie polecenia',
    },
    de: {
        account: 'Konto für neue Einträge — wechseln',
        expense: 'Ausgabe: /expense 50 Mittagessen',
        income: 'Einnahme: /income 3000 Gehalt',
        categories: 'Kategorien anzeigen',
        newchat: 'Neues Gespräch',
        usage: 'KI-Nutzung diesen Monat',
        stats: 'Ausgabendiagramme',
        help: 'Alle Befehle',
    },
    es: {
        account: 'Cuenta de los nuevos registros — cambiar',
        expense: 'Añadir gasto: /expense 50 comida',
        income: 'Añadir ingreso: /income 3000 salario',
        categories: 'Ver categorías',
        newchat: 'Nueva conversación',
        usage: 'Uso de IA este mes',
        stats: 'Gráficos de gastos',
        help: 'Todos los comandos',
    },
    fr: {
        account: 'Compte des nouvelles opérations — changer',
        expense: 'Ajouter une dépense : /expense 50 déjeuner',
        income: 'Ajouter un revenu : /income 3000 salaire',
        categories: 'Voir les catégories',
        newchat: 'Nouvelle conversation',
        usage: 'Utilisation de l’IA ce mois-ci',
        stats: 'Graphiques de dépenses',
        help: 'Toutes les commandes',
    },
    nl: {
        account: 'Account voor nieuwe boekingen — wisselen',
        expense: 'Uitgave: /expense 50 lunch',
        income: 'Inkomen: /income 3000 salaris',
        categories: 'Categorieën tonen',
        newchat: 'Nieuw gesprek',
        usage: 'AI-gebruik deze maand',
        stats: 'Uitgavengrafieken',
        help: 'Alle commando’s',
    },
    pt: {
        account: 'Conta dos novos registos — mudar',
        expense: 'Adicionar despesa: /expense 50 almoço',
        income: 'Adicionar receita: /income 3000 salário',
        categories: 'Ver categorias',
        newchat: 'Nova conversa',
        usage: 'Uso de IA este mês',
        stats: 'Gráficos de despesas',
        help: 'Todos os comandos',
    },
};
function commandMenu(lang) {
    const d = DESCRIPTIONS[lang] ?? DESCRIPTIONS.default;
    return COMMANDS.map((command) => ({ command, description: d[command] }));
}
async function registerCommandMenu(telegram) {
    for (const lang of Object.keys(DESCRIPTIONS)) {
        await telegram.setMyCommands(commandMenu(lang), lang === 'default' ? undefined : { language_code: lang });
    }
}
//# sourceMappingURL=bot-commands.js.map