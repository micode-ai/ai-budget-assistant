"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = require("crypto");
const receipt_duplicate_service_1 = require("./receipt-duplicate.service");
const row = (over = {}) => ({
    id: 'srv-1',
    clientId: 'cli-1',
    merchant: 'Biedronka',
    description: 'Groceries',
    amount: '40.85',
    currencyCode: 'PLN',
    date: new Date('2026-09-25T12:00:00.000Z'),
    ...over,
});
describe('receiptFingerprint', () => {
    it('hashes the base64 TEXT with whitespace removed — the device computes the same', () => {
        const expected = (0, crypto_1.createHash)('sha256').update('QUJDRA==').digest('hex');
        expect((0, receipt_duplicate_service_1.receiptFingerprint)('QUJD\nRA==')).toBe(expected);
        expect((0, receipt_duplicate_service_1.receiptFingerprint)('QUJDRA==')).toMatch(/^[0-9a-f]{64}$/);
    });
});
describe('pickLikelyDuplicate', () => {
    it('matches on the payee label, case- and space-insensitively', () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: '  biedronka ' }, [row()]);
        expect(m).toMatchObject({ kind: 'likely', expenseId: 'srv-1', amount: 40.85 });
    });
    it('does not match an unidentifiable receipt against an unidentifiable row', () => {
        expect((0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: '', description: '' }, [row({ merchant: null, description: null })])).toBeNull();
    });
    it('does not match a different payee', () => {
        expect((0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Lidl' }, [row()])).toBeNull();
    });
    it("reports the saved row's source", () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Biedronka' }, [row({ source: 'import' })]);
        expect(m).toMatchObject({ source: 'import' });
        expect(m?.amountOnly).toBeUndefined();
    });
    it('matches a bank push loosely, the way the bank spells the shop', () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Żabka' }, [row({ merchant: 'ZABKA Z5712 WARSZAWA', source: 'notification' })]);
        expect(m).toMatchObject({ expenseId: 'srv-1', source: 'notification' });
        expect(m?.amountOnly).toBeUndefined();
    });
    it('accepts a single bank row on amount alone, flagged amountOnly', () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Jeronimo Martins Polska' }, [row({ merchant: 'BIEDRONKA 123', source: 'import' })]);
        expect(m).toMatchObject({ expenseId: 'srv-1', amountOnly: true });
    });
    it('matches a bot text row loosely too', () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Netto nr 541' }, [row({ merchant: null, description: 'netto', source: 'telegram' })]);
        expect(m).toMatchObject({ source: 'telegram' });
    });
    it('matches a hand-entered row loosely, never flagged amountOnly (ABA-743)', () => {
        const m = (0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Netto nr 541' }, [row({ merchant: null, description: 'Netto', source: 'manual' })]);
        expect(m).toMatchObject({ expenseId: 'srv-1', source: 'manual' });
        expect(m?.amountOnly).toBeUndefined();
    });
    it('never pairs on amount alone with a manual row, or with two bank rows', () => {
        expect((0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Lidl' }, [row({ source: 'manual' })])).toBeNull();
        expect((0, receipt_duplicate_service_1.pickLikelyDuplicate)({ merchant: 'Lidl' }, [
            row({ id: 'a', merchant: 'ORLEN', source: 'import' }),
            row({ id: 'b', merchant: 'SHELL', source: 'notification' }),
        ])).toBeNull();
    });
});
describe('ReceiptDuplicateService', () => {
    const makePrisma = () => ({
        expense: { findFirst: jest.fn(), findMany: jest.fn() },
    });
    it('finds an exact re-upload by fingerprint, scoped to the account and live rows', async () => {
        const prisma = makePrisma();
        prisma.expense.findFirst.mockResolvedValue(row());
        const service = new receipt_duplicate_service_1.ReceiptDuplicateService(prisma);
        const fp = 'a'.repeat(64);
        const m = await service.findByFingerprint('acc-1', fp);
        expect(m).toMatchObject({ kind: 'exact', expenseId: 'srv-1', clientId: 'cli-1', date: '2026-09-25T12:00:00.000Z' });
        expect(prisma.expense.findFirst.mock.calls[0][0].where).toEqual({
            accountId: 'acc-1',
            isDeleted: false,
            receiptFingerprint: fp,
        });
    });
    it('never queries with a malformed fingerprint', async () => {
        const prisma = makePrisma();
        const service = new receipt_duplicate_service_1.ReceiptDuplicateService(prisma);
        expect(await service.findByFingerprint('acc-1', 'not-a-hash')).toBeNull();
        expect(await service.findByFingerprint('acc-1', '')).toBeNull();
        expect(prisma.expense.findFirst).not.toHaveBeenCalled();
    });
    it('degrades to "no duplicate" when the lookup fails', async () => {
        const prisma = makePrisma();
        prisma.expense.findFirst.mockRejectedValue(new Error('db down'));
        prisma.expense.findMany.mockRejectedValue(new Error('db down'));
        const service = new receipt_duplicate_service_1.ReceiptDuplicateService(prisma);
        expect(await service.findByFingerprint('acc-1', 'b'.repeat(64))).toBeNull();
        expect(await service.findLikely('acc-1', { merchant: 'X', amount: 1, currencyCode: 'PLN', date: '2026-09-25' })).toBeNull();
    });
    it('looks for a likely duplicate by amount, currency and ±1 day', async () => {
        const prisma = makePrisma();
        prisma.expense.findMany.mockResolvedValue([row()]);
        const service = new receipt_duplicate_service_1.ReceiptDuplicateService(prisma);
        const m = await service.findLikely('acc-1', {
            merchant: 'Biedronka',
            amount: 40.85,
            currencyCode: 'PLN',
            date: '2026-09-25',
        });
        expect(m).toMatchObject({ kind: 'likely', expenseId: 'srv-1' });
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where).toMatchObject({ accountId: 'acc-1', isDeleted: false, amount: 40.85, currencyCode: 'PLN' });
        expect(where.date.lte.getTime() - where.date.gte.getTime()).toBe(2 * 24 * 60 * 60 * 1000);
    });
    it('skips the likely check without a date or a positive amount', async () => {
        const prisma = makePrisma();
        const service = new receipt_duplicate_service_1.ReceiptDuplicateService(prisma);
        expect(await service.findLikely('acc-1', { merchant: 'X', amount: 10, currencyCode: 'PLN', date: null })).toBeNull();
        expect(await service.findLikely('acc-1', { merchant: 'X', amount: 0, currencyCode: 'PLN', date: '2026-09-25' })).toBeNull();
        expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
});
describe('receiptMergeCandidate (ABA-744)', () => {
    const m = { kind: 'likely', expenseId: 'e1', clientId: 'c1', merchant: null, description: 'Netto', amount: 8.58, currencyCode: 'PLN', date: '2026-11-10T12:00:00.000Z' };
    it('offers a bank or user-entered row, named for the bot', () => {
        for (const source of ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack']) {
            expect((0, receipt_duplicate_service_1.receiptMergeCandidate)({ ...m, source })).toEqual({ id: 'e1', what: 'Netto, 8.58 PLN, 2026-11-10' });
        }
    });
    it('never offers an exact re-upload, another receipt or an API row', () => {
        expect((0, receipt_duplicate_service_1.receiptMergeCandidate)({ ...m, kind: 'exact', source: 'manual' })).toBeUndefined();
        expect((0, receipt_duplicate_service_1.receiptMergeCandidate)({ ...m, source: 'ocr' })).toBeUndefined();
        expect((0, receipt_duplicate_service_1.receiptMergeCandidate)({ ...m, source: 'api' })).toBeUndefined();
        expect((0, receipt_duplicate_service_1.receiptMergeCandidate)(null)).toBeUndefined();
    });
});
//# sourceMappingURL=receipt-duplicate.service.spec.js.map