"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const anomaly_helpers_util_1 = require("./anomaly-helpers.util");
describe('pure helpers', () => {
    it('normalizeMerchant trims and lowercases', () => {
        expect((0, anomaly_helpers_util_1.normalizeMerchant)('  Netflix ')).toBe('netflix');
    });
    it('expensePayee prefers merchant over description', () => {
        expect((0, anomaly_helpers_util_1.expensePayee)({ merchant: ' Netflix ', description: 'Other' })).toBe('netflix');
    });
    it('expensePayee falls back to description when merchant is absent', () => {
        expect((0, anomaly_helpers_util_1.expensePayee)({ merchant: null, description: '  Coffee  ' })).toBe('coffee');
    });
    it('expensePayee falls back to description when merchant is empty string', () => {
        expect((0, anomaly_helpers_util_1.expensePayee)({ merchant: '', description: 'Tea' })).toBe('tea');
    });
    it('expensePayee returns empty string when both merchant and description are absent', () => {
        expect((0, anomaly_helpers_util_1.expensePayee)({ merchant: null, description: null })).toBe('');
    });
    it('DUP_DAY_MS equals 24 * 60 * 60 * 1000', () => {
        expect(anomaly_helpers_util_1.DUP_DAY_MS).toBe(86_400_000);
    });
    it('monthKey formats UTC year-month', () => {
        expect((0, anomaly_helpers_util_1.monthKey)(new Date(Date.UTC(2026, 5, 10)))).toBe('2026-06');
    });
    it('detectCycle: 3 charges ~30 days apart → monthly', () => {
        expect((0, anomaly_helpers_util_1.detectCycle)([new Date('2026-04-01'), new Date('2026-05-01'), new Date('2026-05-31')])).toBe('monthly');
    });
    it('detectCycle: 3 charges 7 days apart → weekly', () => {
        expect((0, anomaly_helpers_util_1.detectCycle)([new Date('2026-05-17'), new Date('2026-05-24'), new Date('2026-05-31')])).toBe('weekly');
    });
    it('detectCycle: gap of 24 days → null (below monthly window)', () => {
        expect((0, anomaly_helpers_util_1.detectCycle)([new Date('2026-04-07'), new Date('2026-05-01'), new Date('2026-05-31')])).toBe(null);
    });
    it('detectCycle: gap of 36 days → null (above monthly window)', () => {
        expect((0, anomaly_helpers_util_1.detectCycle)([new Date('2026-03-26'), new Date('2026-05-01'), new Date('2026-05-31')])).toBe(null);
    });
    it('detectCycle: fewer than 3 dates → null', () => {
        expect((0, anomaly_helpers_util_1.detectCycle)([new Date('2026-05-01'), new Date('2026-05-31')])).toBe(null);
    });
});
describe('push ↔ receipt loose matching (ABA-625)', () => {
    it('matches a bank push merchant against the receipt store name', () => {
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('ZABKA Z5712 K.1 WARSZAWA', 'Żabka')).toBe(true);
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('LIDL SP. Z O.O. SP. K.', 'LIDL WARSZAWA UL. MARYWILSKA')).toBe(true);
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('JMP S.A. BIEDRONKA 1234', 'Biedronka')).toBe(true);
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('Łódź Kawiarnia Ślimak', 'SLIMAK')).toBe(true);
    });
    it('does not match on legal-form or city words alone', () => {
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('ZABKA WARSZAWA', 'Rossmann Warszawa')).toBe(false);
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('Kaufland Polska sp. z o.o.', 'Lidl Polska sp. z o.o.')).toBe(false);
    });
    it('never matches an empty label', () => {
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('', 'Zabka')).toBe(false);
        expect((0, anomaly_helpers_util_1.payeesLooselyMatch)('Zabka', '  ')).toBe(false);
    });
    it('isPushReceiptPair is symmetric and exclusive to notification/ocr', () => {
        expect((0, anomaly_helpers_util_1.isPushReceiptPair)('notification', 'ocr')).toBe(true);
        expect((0, anomaly_helpers_util_1.isPushReceiptPair)('ocr', 'notification')).toBe(true);
        expect((0, anomaly_helpers_util_1.isPushReceiptPair)('import', 'ocr')).toBe(false);
        expect((0, anomaly_helpers_util_1.isPushReceiptPair)('notification', 'notification')).toBe(false);
        expect((0, anomaly_helpers_util_1.isPushReceiptPair)('ocr', null)).toBe(false);
    });
    const receipt = { merchant: 'Żabka', description: null, source: 'ocr' };
    it('prefers the loosely-matching counterpart among several', () => {
        const picked = (0, anomaly_helpers_util_1.pickPushReceiptCounterpart)(receipt, [
            { id: 'a', merchant: 'ROSSMANN 123', description: null, source: 'notification' },
            { id: 'b', merchant: 'ZABKA Z5712', description: null, source: 'notification' },
        ]);
        expect(picked?.id).toBe('b');
    });
    it('accepts a single counterpart with an unrelated payee (brand vs legal name)', () => {
        const picked = (0, anomaly_helpers_util_1.pickPushReceiptCounterpart)({ merchant: 'Jeronimo Martins Polska', description: null, source: 'ocr' }, [
            { id: 'a', merchant: 'BIEDRONKA', description: null, source: 'notification' },
        ]);
        expect(picked?.id).toBe('a');
    });
    it('returns null when several counterparts are ambiguous', () => {
        const picked = (0, anomaly_helpers_util_1.pickPushReceiptCounterpart)({ merchant: 'Jeronimo Martins Polska', description: null, source: 'ocr' }, [
            { id: 'a', merchant: 'BIEDRONKA', description: null, source: 'notification' },
            { id: 'b', merchant: 'ROSSMANN', description: null, source: 'notification' },
        ]);
        expect(picked).toBeNull();
    });
    it('ignores candidates that are not the other capture channel', () => {
        expect((0, anomaly_helpers_util_1.pickPushReceiptCounterpart)(receipt, [{ id: 'a', merchant: 'ZABKA', description: null, source: 'manual' }])).toBeNull();
        expect((0, anomaly_helpers_util_1.pickPushReceiptCounterpart)({ merchant: 'Zabka', description: null, source: 'manual' }, [
            { id: 'a', merchant: 'ZABKA Z1', description: null, source: 'notification' },
        ])).toBeNull();
    });
});
const anomaly_helpers_util_2 = require("./anomaly-helpers.util");
describe('suppressionSubject', () => {
    it('keys a spike on the category', () => {
        expect((0, anomaly_helpers_util_2.suppressionSubject)('category_spike', {}, 'c1')).toBe('cat:c1');
        expect((0, anomaly_helpers_util_2.suppressionSubject)('category_spike', {}, null)).toBeNull();
    });
    it('keys other types on the normalized merchant', () => {
        expect((0, anomaly_helpers_util_2.suppressionSubject)('price_increase', { merchant: '  Rent Co ' })).toBe('m:rent co');
        expect((0, anomaly_helpers_util_2.suppressionSubject)('duplicate_charge', { merchant: '' })).toBeNull();
    });
});
describe('manual ↔ receipt loose matching (ABA-743)', () => {
    const receipt = { merchant: 'Netto nr 541', description: 'Netto nr 541 (2 items)', source: 'ocr' };
    it('pairs a hand-typed shop name with the branch the receipt prints', () => {
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)(receipt, [{ id: 'm', merchant: null, description: 'Netto', source: 'manual' }])).toMatchObject({ id: 'm' });
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)({ merchant: null, description: 'netto', source: 'manual' }, [
            { id: 'r', ...receipt },
        ])).toMatchObject({ id: 'r' });
    });
    it('never pairs on amount alone, nor a label-less manual row', () => {
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)(receipt, [{ id: 'm', merchant: null, description: 'Lunch', source: 'manual' }])).toBeNull();
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)({ merchant: null, description: null, source: 'manual' }, [{ id: 'r', ...receipt }])).toBeNull();
    });
    it('ignores every other channel pair', () => {
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)(receipt, [{ id: 'n', merchant: 'NETTO', description: null, source: 'notification' }])).toBeNull();
        expect((0, anomaly_helpers_util_1.pickManualReceiptCounterpart)({ merchant: 'Netto', description: null, source: 'manual' }, [
            { id: 'm2', merchant: 'Netto nr 541', description: null, source: 'manual' },
        ])).toBeNull();
    });
});
//# sourceMappingURL=anomaly-helpers.util.spec.js.map