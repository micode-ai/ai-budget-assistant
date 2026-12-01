"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PICKER_PERIODS = exports.PICKER_TYPE_GROUP = exports.PICKER_GROUPS = exports.PICKER_TYPES = exports.ChartSenderRegistry = void 0;
exports.isGroupButtonId = isGroupButtonId;
exports.pickerButtons = pickerButtons;
const common_1 = require("@nestjs/common");
const shared_messages_1 = require("../../common/bot-i18n/shared-messages");
function isGroupButtonId(id) {
    return id.startsWith('g');
}
let ChartSenderRegistry = class ChartSenderRegistry {
    constructor() {
        this.senders = new Map();
    }
    register(sender) {
        this.senders.set(sender.channel, sender);
    }
    get(channel) {
        return this.senders.get(channel);
    }
};
exports.ChartSenderRegistry = ChartSenderRegistry;
exports.ChartSenderRegistry = ChartSenderRegistry = __decorate([
    (0, common_1.Injectable)()
], ChartSenderRegistry);
exports.PICKER_TYPES = [
    { type: 'spending_period', key: 'chartTypeSpending', pro: false },
    { type: 'month_vs_month', key: 'chartTypeMonth', pro: true },
    { type: 'by_category', key: 'chartTypeCategory', pro: false },
    { type: 'budgets', key: 'chartTypeBudgets', pro: true },
    { type: 'safe_to_spend', key: 'chartTypeSafe', pro: true },
    { type: 'income_vs_expense', key: 'chartTypeIncomeExpense', pro: true },
    { type: 'top_merchants', key: 'chartTypeMerchants', pro: true },
    { type: 'spending_calendar', key: 'chartTypeCalendar', pro: true },
    { type: 'category_trends', key: 'chartTypeTrends', pro: true },
    { type: 'upcoming_charges', key: 'chartTypeUpcoming', pro: true },
    { type: 'member_split', key: 'chartTypeMembers', pro: true },
    { type: 'goals_debts', key: 'chartTypeGoalsDebts', pro: true },
];
exports.PICKER_GROUPS = [
    {
        key: 'chartGroupSpending',
        types: ['spending_period', 'by_category', 'top_merchants', 'spending_calendar', 'category_trends'],
    },
    {
        key: 'chartGroupBudget',
        types: ['month_vs_month', 'income_vs_expense', 'budgets', 'safe_to_spend', 'upcoming_charges'],
    },
    { key: 'chartGroupFamily', types: ['member_split', 'goals_debts'] },
];
exports.PICKER_TYPE_GROUP = exports.PICKER_TYPES.map((x) => exports.PICKER_GROUPS.findIndex((g) => g.types.includes(x.type)));
exports.PICKER_PERIODS = [
    { period: 'this_week', key: 'chartPeriodWeek' },
    { period: 'this_month', key: 'chartPeriodMonth' },
    { period: 'last_month', key: 'chartPeriodLastMonth' },
    { period: 'last_3_months', key: 'chartPeriod3Months' },
];
const t = (0, shared_messages_1.createBotT)(shared_messages_1.sharedMessages, { markup: 'html' });
function pickerButtons(lang, current, tier, groupIdx) {
    const periodIdx = Math.max(0, exports.PICKER_PERIODS.findIndex((p) => p.period === current.period));
    const typeIdx = Math.max(0, exports.PICKER_TYPES.findIndex((x) => x.type === current.type));
    const shown = groupIdx !== undefined && exports.PICKER_GROUPS[groupIdx] ? groupIdx : exports.PICKER_TYPE_GROUP[typeIdx];
    const typeButtons = exports.PICKER_GROUPS[shown].types.map((type) => {
        const i = exports.PICKER_TYPES.findIndex((x) => x.type === type);
        const locked = exports.PICKER_TYPES[i].pro && tier === 'free';
        const label = `${i === typeIdx ? '✓ ' : ''}${locked ? '🔒 ' : ''}${t(exports.PICKER_TYPES[i].key, lang)}`;
        return { id: `${i}:${periodIdx}`, label, kind: 'type' };
    });
    const groupButtons = exports.PICKER_GROUPS.map((g, gi) => ({
        id: `g${gi}:${typeIdx}:${periodIdx}`,
        label: `${gi === shown ? '✓ ' : ''}${t(g.key, lang)}`,
        kind: 'group',
        selected: gi === shown,
    }));
    const periodButtons = exports.PICKER_PERIODS.map((p, i) => ({
        id: `${typeIdx}:${i}`,
        label: `${p.period === current.period ? '✓ ' : ''}${t(p.key, lang)}`,
        kind: 'period',
    }));
    return [typeButtons, groupButtons, periodButtons];
}
//# sourceMappingURL=chart-sender.registry.js.map