"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_messages_1 = require("./shared-messages");
const LANGS = ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br'];
const KEYS = [
    'chartsTitle', 'chartTypeSpending', 'chartTypeMonth', 'chartTypeCategory', 'chartTypeBudgets', 'chartTypeSafe',
    'chartTypeIncomeExpense', 'chartTypeMerchants',
    'chartTypeCalendar', 'chartTypeTrends', 'chartTypeUpcoming', 'chartTypeMembers', 'chartTypeGoalsDebts',
    'chartGroupSpending', 'chartGroupBudget', 'chartGroupFamily',
    'chartPeriodWeek', 'chartPeriodMonth', 'chartPeriodLastMonth', 'chartPeriod3Months',
    'chartRefusalNoData', 'chartRefusalTier', 'chartRefusalEncryptedFull', 'chartRefusalEncryptedNames',
    'chartRefusalBalanceUnset', 'chartRefusalRateLimited', 'chartRefusalInvalidPeriod', 'chartRefusalNotShared', 'chartRenderFailed', 'chartPickType', 'chartPickPeriod',
];
describe('chart bot copy', () => {
    it.each(KEYS)('%s exists in all 11 locales', (key) => {
        for (const lang of LANGS)
            expect(shared_messages_1.sharedMessages[key]?.[lang]?.trim()).toBeTruthy();
    });
    it('the WhatsApp picker labels fit the 20-character list button limit', () => {
        for (const key of ['chartPickType', 'chartPickPeriod']) {
            for (const lang of LANGS)
                expect(Array.from(shared_messages_1.sharedMessages[key][lang]).length).toBeLessThanOrEqual(20);
        }
    });
    it('the tier refusal carries the upgrade link', () => {
        for (const lang of LANGS)
            expect(shared_messages_1.sharedMessages.chartRefusalTier[lang]).toContain('https://ai-budget.pl');
    });
    it('refusalMessage covers every refusal in every locale', () => {
        const all = ['no_data', 'tier_required', 'encrypted_full', 'encrypted_names', 'balance_unset', 'rate_limited', 'invalid_period', 'not_shared'];
        for (const r of all) {
            for (const lang of LANGS) {
                const m = (0, shared_messages_1.refusalMessage)(r, lang);
                expect(m).toBeTruthy();
                expect(m).not.toMatch(/^chartRefusal/);
            }
        }
    });
});
//# sourceMappingURL=shared-messages.charts.spec.js.map