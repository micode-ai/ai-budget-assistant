"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiChartToolsService = exports.CHART_PERIODS = exports.CHART_TYPES = void 0;
const common_1 = require("@nestjs/common");
exports.CHART_TYPES = [
    'spending_period',
    'month_vs_month',
    'by_category',
    'budgets',
    'safe_to_spend',
    'income_vs_expense',
    'top_merchants',
    'spending_calendar',
    'category_trends',
    'upcoming_charges',
    'member_split',
    'goals_debts',
];
exports.CHART_PERIODS = [
    'this_week',
    'this_month',
    'last_month',
    'last_3_months',
    'custom',
];
let AiChartToolsService = class AiChartToolsService {
    async executeShowChart(data) {
        const type = exports.CHART_TYPES.includes(data.type)
            ? data.type
            : null;
        const period = exports.CHART_PERIODS.includes(data.period)
            ? data.period
            : null;
        if (!type || !period) {
            return {
                actionType: 'show_chart',
                success: false,
                errorMessage: 'Invalid chart type or period.',
            };
        }
        const request = { type, period };
        if (period === 'custom') {
            if (typeof data.startDate === 'string')
                request.startDate = data.startDate;
            if (typeof data.endDate === 'string')
                request.endDate = data.endDate;
        }
        return {
            actionType: 'show_chart',
            success: true,
            data: {
                summary: 'The requested chart is being sent as an image right after this message. State no figures and name no chart or period identifiers; just say the chart follows.',
                attachment: { kind: 'chart', request },
            },
        };
    }
};
exports.AiChartToolsService = AiChartToolsService;
exports.AiChartToolsService = AiChartToolsService = __decorate([
    (0, common_1.Injectable)()
], AiChartToolsService);
//# sourceMappingURL=ai-chart-tools.service.js.map