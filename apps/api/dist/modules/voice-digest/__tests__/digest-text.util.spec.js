"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const digest_text_util_1 = require("../digest-text.util");
const fullFacts = {
    currency: 'PLN',
    weekTotal: 820,
    usualWeek: 936,
    changePct: -12,
    topRise: { category: 'Groceries', changePct: 40 },
    safeToSpendToday: 64,
    daysToIncome: 5,
    shieldItem: { name: 'Mleko 3,2% 1L', monthlyChangePct: 4 },
    restock: ['milk', 'bread', 'eggs'],
    realChangePct: -3,
};
const weekOnlyFacts = {
    currency: 'PLN',
    weekTotal: 820,
    usualWeek: null,
    changePct: null,
    topRise: null,
    safeToSpendToday: null,
    daysToIncome: null,
    shieldItem: null,
    restock: [],
    realChangePct: null,
};
const largeAmountFacts = {
    currency: 'PLN',
    weekTotal: 1234,
    usualWeek: null,
    changePct: null,
    topRise: null,
    safeToSpendToday: null,
    daysToIncome: null,
    shieldItem: null,
    restock: [],
    realChangePct: null,
};
const digitBearingNamesFacts = {
    currency: 'PLN',
    weekTotal: 100,
    usualWeek: null,
    changePct: null,
    topRise: { category: 'Kategoria 24', changePct: 40 },
    safeToSpendToday: null,
    daysToIncome: null,
    shieldItem: null,
    restock: ['Cola 0,5L'],
    realChangePct: null,
};
describe('fallbackText', () => {
    it('en: names it everyday spending, and compares this week to usual (direction attaches to this week)', () => {
        const text = (0, digest_text_util_1.fallbackText)(fullFacts, 'en');
        expect(text).toContain('820 PLN');
        expect(text).toContain('everyday spending');
        expect(text).toContain('12% less than usual');
        expect(text).toContain('usually about 936 PLN');
    });
    it('en: real-salary line states what it is and signs a positive change with +', () => {
        const text = (0, digest_text_util_1.fallbackText)(fullFacts, 'en');
        expect(text).toContain('Salary after your inflation: -3% over the year.');
        const positiveText = (0, digest_text_util_1.fallbackText)({ ...fullFacts, realChangePct: 3 }, 'en');
        expect(positiveText).toContain('Salary after your inflation: +3% over the year.');
    });
    it('pl differs from en but still contains the week total', () => {
        const en = (0, digest_text_util_1.fallbackText)(fullFacts, 'en');
        const pl = (0, digest_text_util_1.fallbackText)(fullFacts, 'pl');
        expect(pl).not.toEqual(en);
        expect(pl).toContain('820 PLN');
    });
    it('every DIGEST_LANG produces non-empty text', () => {
        for (const lang of digest_text_util_1.DIGEST_LANGS) {
            expect((0, digest_text_util_1.fallbackText)(fullFacts, lang).length).toBeGreaterThan(0);
        }
    });
    it('a facts object with only weekTotal produces one sentence', () => {
        const text = (0, digest_text_util_1.fallbackText)(weekOnlyFacts, 'en');
        expect((text.match(/\./g) ?? []).length).toBe(1);
        expect(text).toContain('820 PLN');
    });
    it('a larger weekTotal (1234) renders as-is and stays faithful, including with a space-grouped rendering', () => {
        const text = (0, digest_text_util_1.fallbackText)(largeAmountFacts, 'pl');
        expect(text).toContain('1234');
        expect((0, digest_text_util_1.isFaithful)(text, largeAmountFacts)).toBe(true);
        expect((0, digest_text_util_1.isFaithful)('Wydałeś 1 234 PLN', largeAmountFacts)).toBe(true);
    });
});
describe('extractNumbers', () => {
    it('parses a mixed-separator Polish phrase (space-grouped thousands, comma decimal)', () => {
        expect((0, digest_text_util_1.extractNumbers)('Wydałeś 1 234,50 zł, czyli 12% mniej')).toEqual([1234.5, 12]);
    });
    it('reads a dot-grouped, comma-decimal amount', () => {
        expect((0, digest_text_util_1.extractNumbers)('Spent 1.234,5 PLN')).toEqual([1234.5]);
    });
    it('ignores % and currency signs, which simply are not consumed by the digit match', () => {
        expect((0, digest_text_util_1.extractNumbers)('12% off, 5 EUR')).toEqual([12, 5]);
    });
});
describe('allowedNumbers', () => {
    it('includes numbers embedded in the shield item name, top-rise category and restock names', () => {
        const nums = (0, digest_text_util_1.allowedNumbers)(fullFacts);
        expect(nums).toEqual(expect.arrayContaining([3.2, 1]));
    });
});
describe('isFaithful', () => {
    it('accepts a narration using only facts numbers', () => {
        expect((0, digest_text_util_1.isFaithful)('You spent 820 PLN, 12% below usual. 64 PLN a day for 5 days.', fullFacts)).toBe(true);
    });
    it('rejects a narration with an invented number', () => {
        expect((0, digest_text_util_1.isFaithful)('You spent 820 PLN, 15% below usual.', fullFacts)).toBe(false);
    });
    it('round-trips a thousands-and-decimal amount', () => {
        expect((0, digest_text_util_1.isFaithful)('Spent 1.234,5 PLN', { ...fullFacts, weekTotal: 1234.5 })).toBe(true);
    });
    it('is faithful to a narration mentioning "Mleko 3,2% 1L"', () => {
        expect((0, digest_text_util_1.isFaithful)('Watch out, Mleko 3,2% 1L may cost more next month.', fullFacts)).toBe(true);
    });
    it('every DIGEST_LANG fallback is faithful to the full facts fixture', () => {
        for (const lang of digest_text_util_1.DIGEST_LANGS) {
            expect((0, digest_text_util_1.isFaithful)((0, digest_text_util_1.fallbackText)(fullFacts, lang), fullFacts)).toBe(true);
        }
    });
    it('every DIGEST_LANG fallback is faithful to a weekTotal-only fixture', () => {
        for (const lang of digest_text_util_1.DIGEST_LANGS) {
            expect((0, digest_text_util_1.isFaithful)((0, digest_text_util_1.fallbackText)(weekOnlyFacts, lang), weekOnlyFacts)).toBe(true);
        }
    });
    it('allows digits embedded in topRise.category and a restock name', () => {
        expect((0, digest_text_util_1.isFaithful)('Kategoria 24 wzrosła o 40%. Kończy się Cola 0,5L.', digitBearingNamesFacts)).toBe(true);
    });
});
describe('templateLanguage', () => {
    it('maps ua to uk and be to ru', () => {
        expect((0, digest_text_util_1.templateLanguage)('ua')).toBe('uk');
        expect((0, digest_text_util_1.templateLanguage)('be')).toBe('ru');
    });
    it("maps pt and br to Meta's pt_PT and pt_BR", () => {
        expect((0, digest_text_util_1.templateLanguage)('pt')).toBe('pt_PT');
        expect((0, digest_text_util_1.templateLanguage)('br')).toBe('pt_BR');
    });
    it('leaves other known languages unchanged', () => {
        expect((0, digest_text_util_1.templateLanguage)('en')).toBe('en');
        expect((0, digest_text_util_1.templateLanguage)('pl')).toBe('pl');
    });
    it('maps an unknown language to en', () => {
        expect((0, digest_text_util_1.templateLanguage)('xx')).toBe('en');
    });
});
//# sourceMappingURL=digest-text.util.spec.js.map