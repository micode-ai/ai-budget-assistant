"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_sender_registry_1 = require("./chart-sender.registry");
const sender = (channel) => ({
    channel,
    sendChart: jest.fn(),
    sendText: jest.fn(),
});
describe('ChartSenderRegistry', () => {
    it('returns the registered sender per channel and undefined otherwise', () => {
        const reg = new chart_sender_registry_1.ChartSenderRegistry();
        const tg = sender('telegram');
        reg.register(tg);
        expect(reg.get('telegram')).toBe(tg);
        expect(reg.get('slack')).toBeUndefined();
    });
});
describe('pickerButtons (grouped)', () => {
    const current = { type: 'spending_period', period: 'this_month' };
    const LANGS = ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br'];
    it('keeps the first seven picker indexes and appends the five new types', () => {
        expect(chart_sender_registry_1.PICKER_TYPES.map((x) => x.type)).toEqual([
            'spending_period', 'month_vs_month', 'by_category', 'budgets', 'safe_to_spend',
            'income_vs_expense', 'top_merchants',
            'spending_calendar', 'category_trends', 'upcoming_charges', 'member_split', 'goals_debts',
        ]);
    });
    it('maps every type index to its group', () => {
        expect(chart_sender_registry_1.PICKER_GROUPS.map((g) => g.types)).toEqual([
            ['spending_period', 'by_category', 'top_merchants', 'spending_calendar', 'category_trends'],
            ['month_vs_month', 'income_vs_expense', 'budgets', 'safe_to_spend', 'upcoming_charges'],
            ['member_split', 'goals_debts'],
        ]);
        expect(chart_sender_registry_1.PICKER_TYPE_GROUP).toEqual([0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 2, 2]);
    });
    it('shows the current group types, the three group buttons and the period row', () => {
        const rows = (0, chart_sender_registry_1.pickerButtons)('en', current, 'pro');
        expect(rows).toHaveLength(3);
        expect(rows[0].map((b) => b.id)).toEqual(['0:1', '2:1', '6:1', '7:1', '8:1']);
        expect(rows[1].map((b) => b.id)).toEqual(['g0:0:1', 'g1:0:1', 'g2:0:1']);
        expect(rows[2].map((b) => b.id)).toEqual(['0:0', '0:1', '0:2', '0:3']);
        for (const r of rows)
            expect(r.length).toBeLessThanOrEqual(5);
        for (const b of rows[0])
            expect(Buffer.byteLength(`st:${b.id}`)).toBeLessThanOrEqual(64);
        for (const b of rows[1])
            expect(Buffer.byteLength(`sg:${b.id.slice(1)}`)).toBeLessThanOrEqual(64);
    });
    it('derives the shown group from the current chart, and an explicit group overrides it', () => {
        const family = (0, chart_sender_registry_1.pickerButtons)('en', { type: 'goals_debts', period: 'this_month' }, 'pro');
        expect(family[0].map((b) => b.id)).toEqual(['10:1', '11:1']);
        const other = (0, chart_sender_registry_1.pickerButtons)('en', current, 'pro', 2);
        expect(other[0].map((b) => b.id)).toEqual(['10:1', '11:1']);
        expect(other[0].some((b) => b.label.startsWith('✓'))).toBe(false);
        expect(other[1][2].label.startsWith('✓')).toBe(true);
    });
    it('tags buttons with a kind and marks the selected group', () => {
        const rows = (0, chart_sender_registry_1.pickerButtons)('en', current, 'pro');
        expect(rows[0].every((b) => b.kind === 'type')).toBe(true);
        expect(rows[1].map((b) => [b.kind, b.selected])).toEqual([
            ['group', true], ['group', false], ['group', false],
        ]);
        expect(rows[2].every((b) => b.kind === 'period')).toBe(true);
    });
    it('marks every Pro chart type with a lock for free users only', () => {
        for (let g = 0; g < 3; g++) {
            const types = (0, chart_sender_registry_1.pickerButtons)('en', current, 'free', g)[0];
            for (const b of types) {
                const ti = Number(b.id.split(':')[0]);
                expect(b.label.includes('🔒')).toBe(chart_sender_registry_1.PICKER_TYPES[ti].pro);
            }
            expect((0, chart_sender_registry_1.pickerButtons)('en', current, 'pro', g)[0].some((b) => b.label.includes('🔒'))).toBe(false);
        }
        expect(chart_sender_registry_1.PICKER_TYPES.filter((x) => x.pro && chart_sender_registry_1.PICKER_TYPES.indexOf(x) >= 7)).toHaveLength(5);
    });
    it('highlights the current type and period', () => {
        const rows = (0, chart_sender_registry_1.pickerButtons)('en', { type: 'by_category', period: 'last_month' }, 'pro');
        expect(rows[0][1].label.startsWith('✓')).toBe(true);
        expect(rows[0][0].label.startsWith('✓')).toBe(false);
        expect(rows[2][2].label.startsWith('✓')).toBe(true);
    });
    it('every type and group label fits the WhatsApp 24-char row title with prefixes, in every locale', () => {
        for (const lang of LANGS) {
            for (let g = 0; g < 3; g++) {
                const rows = (0, chart_sender_registry_1.pickerButtons)(lang, current, 'free', g);
                for (const b of rows[0]) {
                    expect(Array.from(`✓ 🔒 ${b.label.replace(/^(✓ )?(🔒 )?/, '')}`).length).toBeLessThanOrEqual(24);
                }
                for (const b of rows[1]) {
                    expect(Array.from(`→ ${b.label.replace(/^✓ /, '')}`).length).toBeLessThanOrEqual(24);
                    expect(Array.from(b.label.replace(/^✓ /, '')).length).toBeLessThanOrEqual(18);
                }
            }
        }
    });
});
//# sourceMappingURL=chart-sender.registry.spec.js.map