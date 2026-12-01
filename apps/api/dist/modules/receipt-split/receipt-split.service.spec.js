"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const receipt_split_service_1 = require("./receipt-split.service");
const recent_participants_util_1 = require("./recent-participants.util");
function makeExpense(overrides = {}) {
    return {
        id: 'exp-1',
        accountId: 'acc-1',
        amount: 100,
        currencyCode: 'USD',
        merchant: 'Test Diner',
        userId: 'user-1',
        paidByUserId: null,
        items: [],
        ...overrides,
    };
}
function buildDeps(opts = {}) {
    const expense = opts.expense ?? makeExpense();
    let expenseCreateCount = 0;
    const txExpenseCreate = jest.fn().mockImplementation(({ data }) => {
        expenseCreateCount += 1;
        return Promise.resolve({ id: `debt-${expenseCreateCount}`, ...data });
    });
    const txExpenseUpdateMany = jest.fn().mockResolvedValue({ count: 0 });
    const txExpenseUpdate = jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...data }));
    const createdParticipantRows = [];
    const txParticipantCreate = jest.fn().mockImplementation(({ data }) => {
        const row = {
            id: `p-${createdParticipantRows.length}`,
            openedAt: null,
            claimedAt: null,
            settledAt: null,
            ...data,
        };
        createdParticipantRows.push(row);
        return Promise.resolve(row);
    });
    const txParticipantUpdateMany = jest.fn().mockResolvedValue({ count: 0 });
    const txParticipantUpdate = jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...data }));
    const txFlagUpdateMany = jest.fn().mockResolvedValue({ count: 0 });
    const tx = {
        expense: { create: txExpenseCreate, updateMany: txExpenseUpdateMany, update: txExpenseUpdate },
        receiptSplitParticipant: {
            create: txParticipantCreate,
            updateMany: txParticipantUpdateMany,
            update: txParticipantUpdate,
        },
        receiptSplitFlag: { updateMany: txFlagUpdateMany },
    };
    const transactionMock = jest.fn(async (cb) => cb(tx));
    const prisma = {
        expense: { findFirst: jest.fn().mockResolvedValue(expense) },
        account: {
            findUnique: jest.fn().mockResolvedValue({ encryptionTier: opts.encryptionTier ?? 0 }),
        },
        user: {
            findUnique: jest.fn().mockResolvedValue({ language: 'en' }),
        },
        receiptSplitParticipant: {
            findMany: jest.fn().mockResolvedValue(opts.existingParticipants ?? []),
            findFirst: jest.fn(),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        receiptSplitFlag: {
            findMany: jest.fn().mockResolvedValue([]),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        $transaction: transactionMock,
    };
    const debtsService = {
        recordRepayment: jest.fn().mockResolvedValue({ type: 'lent', record: { id: 'income-1' } }),
    };
    const service = new receipt_split_service_1.ReceiptSplitService(prisma, debtsService);
    return { service, prisma, debtsService, expense, tx, transactionMock, createdParticipantRows };
}
describe('ReceiptSplitService.createSplit', () => {
    it('writes one participant row and one isDebt+isSplitReceivable expense per person, in a single transaction, with debtContactName set to the participant name', async () => {
        const { service, tx, transactionMock } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        const result = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }, { name: 'Bob' }],
        });
        expect(transactionMock).toHaveBeenCalledTimes(1);
        expect(tx.expense.create).toHaveBeenCalledTimes(2);
        expect(tx.receiptSplitParticipant.create).toHaveBeenCalledTimes(2);
        const debtCalls = tx.expense.create.mock.calls.map((c) => c[0].data);
        expect(debtCalls.every((d) => d.isDebt === true)).toBe(true);
        expect(debtCalls.every((d) => d.isSplitReceivable === true)).toBe(true);
        expect(debtCalls.map((d) => d.debtContactName)).toEqual(['Alice', 'Bob']);
        expect(debtCalls.every((d) => !String(d.clientId).startsWith('split-'))).toBe(true);
        const participantCalls = tx.receiptSplitParticipant.create.mock.calls.map((c) => c[0].data);
        expect(participantCalls.map((p) => p.seq)).toEqual([0, 1]);
        expect(result.participants).toHaveLength(2);
        expect(result.participants.map((p) => p.name)).toEqual(['Alice', 'Bob']);
        expect(result.participants.every((p) => p.amount === 33.33)).toBe(true);
        expect(result.ownShare).toBe(33.34);
    });
    it('is idempotent: called twice for the same expense it returns the existing split rather than minting a second set of tokens', async () => {
        const deps = buildDeps({ expense: makeExpense({ amount: 100 }) });
        const { service, prisma, transactionMock, createdParticipantRows } = deps;
        const dto = { mode: 'equal', participants: [{ name: 'Alice' }, { name: 'Bob' }] };
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        const first = await service.createSplit('acc-1', 'user-1', 'exp-1', dto);
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce(createdParticipantRows);
        const second = await service.createSplit('acc-1', 'user-1', 'exp-1', dto);
        expect(transactionMock).toHaveBeenCalledTimes(1);
        expect(second.participants.map((p) => p.id)).toEqual(first.participants.map((p) => p.id));
        expect(second).toEqual(first);
    });
    it('after a cancel, the idempotency pre-check excludes the dead split so a new one can be created', async () => {
        const deps = buildDeps({ expense: makeExpense({ amount: 100 }) });
        const { service, prisma, transactionMock } = deps;
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        const result = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        });
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ cancelledAt: null }) }));
        expect(transactionMock).toHaveBeenCalledTimes(1);
        expect(result.participants).toHaveLength(1);
    });
    describe('validation — rejected before any write', () => {
        it('rejects zero participants', async () => {
            const { service, transactionMock } = buildDeps();
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', { mode: 'equal', participants: [] })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects more than 20 participants', async () => {
            const { service, transactionMock } = buildDeps();
            const participants = Array.from({ length: 21 }, (_, i) => ({ name: `P${i}` }));
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', { mode: 'equal', participants })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects a blank participant name (blank after trim)', async () => {
            const { service, transactionMock } = buildDeps();
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'equal',
                participants: [{ name: '   ' }],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects a participant whose computed share is not positive (assigned no items)', async () => {
            const expense = makeExpense({ amount: 30, items: [{ id: 'item-1', totalPrice: 30 }] });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [
                    { name: 'Alice', itemIds: ['item-1'] },
                    { name: 'Bob', itemIds: [] },
                ],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects a share set for a line the participant does not claim', async () => {
            const expense = makeExpense({
                amount: 30,
                items: [
                    { id: 'item-1', totalPrice: 20 },
                    { id: 'item-2', totalPrice: 10 },
                ],
            });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [{ name: 'Alice', itemIds: ['item-1'], itemShareBp: { 'item-2': 5000 } }],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects a share outside 0..10000 or one that is not a whole number', async () => {
            const expense = makeExpense({ amount: 30, items: [{ id: 'item-1', totalPrice: 30 }] });
            for (const bad of [10001, -1, 50.5]) {
                const { service, transactionMock } = buildDeps({ expense });
                await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                    mode: 'items',
                    participants: [{ name: 'Alice', itemIds: ['item-1'], itemShareBp: { 'item-1': bad } }],
                })).rejects.toThrow(common_1.BadRequestException);
                expect(transactionMock).not.toHaveBeenCalled();
            }
        });
        it('rejects a line whose shares add up to more than 100% across participants', async () => {
            const expense = makeExpense({ amount: 30, items: [{ id: 'item-1', totalPrice: 30 }] });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [
                    { name: 'Alice', itemIds: ['item-1'], itemShareBp: { 'item-1': 6000 } },
                    { name: 'Bob', itemIds: ['item-1'], itemShareBp: { 'item-1': 5000 } },
                ],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('accepts shares that fall short of 100% — the remainder is the payer share', async () => {
            const expense = makeExpense({ amount: 15.99, items: [{ id: 'item-1', totalPrice: 15.99 }] });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [{ name: 'Edik', itemIds: ['item-1'], itemShareBp: { 'item-1': 6000 } }],
            })).resolves.toBeDefined();
            expect(transactionMock).toHaveBeenCalled();
        });
        it('rejects an itemIds entry that does not belong to this expense', async () => {
            const expense = makeExpense({ amount: 30, items: [{ id: 'item-1', totalPrice: 30 }] });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [{ name: 'Alice', itemIds: ['item-from-a-different-expense'] }],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
        it('rejects when participant shares exceed the bill total (0.01 tolerance)', async () => {
            const expense = makeExpense({ amount: 10, items: [{ id: 'item-1', totalPrice: 15 }] });
            const { service, transactionMock } = buildDeps({ expense });
            await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
                mode: 'items',
                participants: [{ name: 'Alice', itemIds: ['item-1'] }],
            })).rejects.toThrow(common_1.BadRequestException);
            expect(transactionMock).not.toHaveBeenCalled();
        });
    });
    it('rejects an E2EE (tier-2) account with BadRequestException', async () => {
        const { service, transactionMock } = buildDeps({ encryptionTier: 2 });
        await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        })).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('generates 32-hex-char tokens and never gives two participants the same one', async () => {
        const { service, tx } = buildDeps({ expense: makeExpense({ amount: 300 }) });
        const participants = Array.from({ length: 5 }, (_, i) => ({ name: `P${i}` }));
        await service.createSplit('acc-1', 'user-1', 'exp-1', { mode: 'equal', participants });
        const tokens = tx.receiptSplitParticipant.create.mock.calls.map((c) => c[0].data.token);
        expect(tokens).toHaveLength(5);
        for (const token of tokens) {
            expect(token).toMatch(/^[0-9a-f]{32}$/);
        }
        expect(new Set(tokens).size).toBe(tokens.length);
    });
    it('ABA — QR-code bill split: mints a groupToken ONLY on the seq:0 row, and returns a groupUrl built from it', async () => {
        const { service, tx } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        const result = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }, { name: 'Bob' }, { name: 'Carol' }],
        });
        const participantCalls = tx.receiptSplitParticipant.create.mock.calls.map((c) => c[0].data);
        expect(participantCalls[0].groupToken).toMatch(/^[0-9a-f]{32}$/);
        expect(participantCalls[1].groupToken).toBeUndefined();
        expect(participantCalls[2].groupToken).toBeUndefined();
        expect(result.groupUrl).not.toBeNull();
        expect(result.groupUrl).toContain('/s/g/');
        expect(result.groupUrl).toContain(participantCalls[0].groupToken);
    });
    it('ABA — QR-code bill split: getSplit/idempotent-return paths surface groupUrl:null for a split created before groupToken existed', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            {
                id: 'p-1',
                seq: 0,
                name: 'Alice',
                amount: 100,
                currencyCode: 'USD',
                token: 'a'.repeat(32),
                groupToken: null,
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: null,
            },
        ]);
        const result = await service.getSplit('acc-1', 'exp-1');
        expect(result.groupUrl).toBeNull();
    });
    it('re-fetches and returns the winning split on a concurrent-create P2002 race, without a second write', async () => {
        const expense = makeExpense({ amount: 100 });
        const { service, prisma, transactionMock } = buildDeps({ expense });
        const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        transactionMock.mockRejectedValueOnce(p2002);
        const winnerRows = [
            {
                id: 'p-winner-1',
                name: 'Alice',
                amount: 50,
                currencyCode: 'USD',
                token: 'a'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
            },
            {
                id: 'p-winner-2',
                name: 'Bob',
                amount: 50,
                currencyCode: 'USD',
                token: 'b'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
            },
        ];
        prisma.receiptSplitParticipant.findMany
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce(winnerRows);
        const result = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }, { name: 'Bob' }],
        });
        expect(result.participants.map((p) => p.id)).toEqual(['p-winner-1', 'p-winner-2']);
        expect(transactionMock).toHaveBeenCalledTimes(1);
    });
    it('a P2002 collision does not resurrect an old cancelled split\'s dead rows alongside the real race winner', async () => {
        const expense = makeExpense({ amount: 100 });
        const { service, prisma, transactionMock } = buildDeps({ expense });
        const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        transactionMock.mockRejectedValueOnce(p2002);
        const cancelledRows = [
            {
                id: 'p-dead-1',
                name: 'Ghost',
                amount: 999,
                currencyCode: 'USD',
                token: 'c'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: new Date('2026-01-01'),
            },
        ];
        const liveWinnerRows = [
            {
                id: 'p-winner-1',
                name: 'Alice',
                amount: 50,
                currencyCode: 'USD',
                token: 'a'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: null,
            },
        ];
        const allRows = [...cancelledRows, ...liveWinnerRows];
        prisma.receiptSplitParticipant.findMany
            .mockResolvedValueOnce([])
            .mockImplementationOnce(({ where }) => Promise.resolve(where.cancelledAt === null ? allRows.filter((r) => r.cancelledAt === null) : allRows));
        const result = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        });
        expect(result.participants.map((p) => p.id)).toEqual(['p-winner-1']);
        expect(result.participants.some((p) => p.name === 'Ghost')).toBe(false);
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ where: expect.objectContaining({ cancelledAt: null }) }));
    });
    it('a P2002 collision against an expense whose ONLY existing rows are cancelled does not hand those rows back as a fake 200 success — it rethrows', async () => {
        const expense = makeExpense({ amount: 100 });
        const { service, prisma, transactionMock } = buildDeps({ expense });
        const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        transactionMock.mockRejectedValueOnce(p2002);
        prisma.receiptSplitParticipant.findMany
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([]);
        await expect(service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        })).rejects.toMatchObject({ code: 'P2002' });
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ where: expect.objectContaining({ cancelledAt: null }) }));
    });
});
describe('ReceiptSplitService — cancel then re-split (seq / partial-index fix)', () => {
    it('cancel then re-split succeeds a second time and mints fresh ids, not the old cancelled ones', async () => {
        const expense = makeExpense({ amount: 100 });
        const { service, prisma, transactionMock, tx } = buildDeps({ expense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        const first = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            { id: first.participants[0].id, debtExpenseId: 'debt-1' },
        ]);
        await service.cancelSplit('acc-1', 'exp-1');
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        const second = await service.createSplit('acc-1', 'user-1', 'exp-1', {
            mode: 'equal',
            participants: [{ name: 'Alice' }],
        });
        expect(transactionMock).toHaveBeenCalledTimes(3);
        expect(second.participants[0].id).not.toBe(first.participants[0].id);
        const debtClientIds = tx.expense.create.mock.calls.map((c) => c[0].data.clientId);
        expect(new Set(debtClientIds).size).toBe(debtClientIds.length);
        expect(debtClientIds.every((id) => !id.startsWith('split-'))).toBe(true);
        const participantSeqs = tx.receiptSplitParticipant.create.mock.calls.map((c) => c[0].data.seq);
        expect(participantSeqs).toEqual([0, 0]);
    });
});
describe('ReceiptSplitService.getSplit', () => {
    it('reports a live split', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            {
                id: 'p-1',
                name: 'Alice',
                amount: 50,
                currencyCode: 'USD',
                token: 'a'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: null,
            },
        ]);
        const result = await service.getSplit('acc-1', 'exp-1');
        expect(result.participants).toHaveLength(1);
        expect(result.participants[0].name).toBe('Alice');
    });
    it('after a cancel, reports the split as gone (404) rather than as still live', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        await expect(service.getSplit('acc-1', 'exp-1')).rejects.toThrow(common_1.NotFoundException);
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ cancelledAt: null }) }));
    });
    it('surfaces each participant\'s own OPEN flags, scoped by participantId, never another participant\'s', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ amount: 100 }) });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            {
                id: 'p-1',
                name: 'Alice',
                amount: 50,
                currencyCode: 'USD',
                token: 'a'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: null,
            },
            {
                id: 'p-2',
                name: 'Bob',
                amount: 50,
                currencyCode: 'USD',
                token: 'b'.repeat(32),
                openedAt: null,
                claimedAt: null,
                settledAt: null,
                cancelledAt: null,
            },
        ]);
        prisma.receiptSplitFlag.findMany.mockResolvedValueOnce([
            { id: 'flag-1', participantId: 'p-1', itemId: 'item-1', note: 'not mine', createdAt: new Date('2026-01-01') },
        ]);
        const result = await service.getSplit('acc-1', 'exp-1');
        const alice = result.participants.find((p) => p.id === 'p-1');
        const bob = result.participants.find((p) => p.id === 'p-2');
        expect(alice.flags).toEqual([
            { id: 'flag-1', itemId: 'item-1', note: 'not mine', createdAt: '2026-01-01T00:00:00.000Z' },
        ]);
        expect(bob.flags).toEqual([]);
        expect(prisma.receiptSplitFlag.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { expenseId: 'exp-1', resolvedAt: null } }));
    });
});
describe('ReceiptSplitService.resolveFlag (ABA guest-split-item-dispute)', () => {
    it('resolves a flag scoped to the account\'s own expense', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ id: 'exp-1', accountId: 'acc-1' }) });
        const result = await service.resolveFlag('acc-1', 'exp-1', 'flag-1');
        expect(result).toEqual({ success: true });
        expect(prisma.receiptSplitFlag.updateMany).toHaveBeenCalledWith({
            where: { id: 'flag-1', expenseId: 'exp-1', resolvedAt: null },
            data: { resolvedAt: expect.any(Date) },
        });
    });
    it('404s when the flag id does not exist, belongs to another expense, or is already resolved', async () => {
        const { service, prisma } = buildDeps({ expense: makeExpense({ id: 'exp-1', accountId: 'acc-1' }) });
        prisma.receiptSplitFlag.updateMany.mockResolvedValueOnce({ count: 0 });
        await expect(service.resolveFlag('acc-1', 'exp-1', 'flag-1')).rejects.toThrow(common_1.NotFoundException);
    });
    it('404s when the expense does not belong to this account, before ever touching the flag', async () => {
        const { service, prisma } = buildDeps();
        prisma.expense.findFirst = jest.fn().mockResolvedValue(null);
        await expect(service.resolveFlag('acc-1', 'exp-1', 'flag-1')).rejects.toThrow(common_1.NotFoundException);
        expect(prisma.receiptSplitFlag.updateMany).not.toHaveBeenCalled();
    });
});
describe('ReceiptSplitService.confirmParticipant', () => {
    const baseParticipant = {
        id: 'p-1',
        accountId: 'acc-1',
        expenseId: 'exp-1',
        name: 'Alice',
        amount: 50,
        currencyCode: 'USD',
        token: 'x'.repeat(32),
        debtExpenseId: 'debt-1',
        settledAt: null,
        cancelledAt: null,
        openedAt: null,
        claimedAt: null,
    };
    it('delegates to DebtsService.recordRepayment and stamps settledAt via an atomic claim', async () => {
        const { service, prisma, debtsService } = buildDeps();
        prisma.receiptSplitParticipant.findFirst.mockResolvedValue({ ...baseParticipant });
        const result = await service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1');
        expect(debtsService.recordRepayment).toHaveBeenCalledWith('acc-1', 'user-1', 'debt-1', 50);
        expect(prisma.receiptSplitParticipant.updateMany).toHaveBeenCalledWith({
            where: { id: 'p-1', settledAt: null },
            data: { settledAt: expect.any(Date) },
        });
        expect(result.status).toBe('settled');
    });
    it('rejects a second confirm so no duplicate repayment income is created', async () => {
        const { service, prisma, debtsService } = buildDeps();
        prisma.receiptSplitParticipant.findFirst.mockResolvedValue({
            ...baseParticipant,
            settledAt: new Date('2026-01-01'),
        });
        await expect(service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1')).rejects.toThrow(common_1.BadRequestException);
        expect(debtsService.recordRepayment).not.toHaveBeenCalled();
        expect(prisma.receiptSplitParticipant.updateMany).not.toHaveBeenCalled();
    });
    it('rejects a cancelled participant with a clean 4xx, before recordRepayment is ever reached', async () => {
        const { service, prisma, debtsService } = buildDeps();
        prisma.receiptSplitParticipant.findFirst.mockResolvedValue({
            ...baseParticipant,
            cancelledAt: new Date('2026-01-01'),
        });
        await expect(service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1')).rejects.toThrow(common_1.BadRequestException);
        expect(debtsService.recordRepayment).not.toHaveBeenCalled();
        expect(prisma.receiptSplitParticipant.updateMany).not.toHaveBeenCalled();
    });
    it('closes the confirm race: a second near-simultaneous confirm cannot mint a duplicate repayment', async () => {
        const { service, prisma, debtsService } = buildDeps();
        prisma.receiptSplitParticipant.findFirst.mockResolvedValue({ ...baseParticipant });
        prisma.receiptSplitParticipant.updateMany
            .mockResolvedValueOnce({ count: 1 })
            .mockResolvedValueOnce({ count: 0 });
        const first = await service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1');
        await expect(service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1')).rejects.toThrow(common_1.BadRequestException);
        expect(first.status).toBe('settled');
        expect(debtsService.recordRepayment).toHaveBeenCalledTimes(1);
    });
    it('releases the claim if recordRepayment fails, so the payer can retry', async () => {
        const { service, prisma, debtsService } = buildDeps();
        prisma.receiptSplitParticipant.findFirst.mockResolvedValue({ ...baseParticipant });
        debtsService.recordRepayment.mockRejectedValueOnce(new Error('debt lookup failed'));
        await expect(service.confirmParticipant('acc-1', 'user-1', 'exp-1', 'p-1')).rejects.toThrow('debt lookup failed');
        expect(prisma.receiptSplitParticipant.updateMany).toHaveBeenCalledTimes(2);
        expect(prisma.receiptSplitParticipant.updateMany).toHaveBeenNthCalledWith(2, {
            where: { id: 'p-1', settledAt: expect.any(Date) },
            data: { settledAt: null },
        });
    });
});
describe('ReceiptSplitService.getRecentParticipantNames', () => {
    it('is scoped to the given accountId — a name from another account is never returned', async () => {
        const { service, prisma } = buildDeps();
        const allRows = [
            { name: 'Alice', createdAt: new Date('2026-01-05'), accountId: 'acc-1' },
            { name: 'Mallory', createdAt: new Date('2026-01-06'), accountId: 'acc-2' },
        ];
        prisma.receiptSplitParticipant.findMany.mockImplementation(({ where }) => Promise.resolve(allRows.filter((r) => r.accountId === where.accountId)));
        const result = await service.getRecentParticipantNames('acc-1');
        expect(result.names).toEqual(['Alice']);
        expect(result.names).not.toContain('Mallory');
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { accountId: 'acc-1' } }));
    });
    it('caps the returned names at the requested limit and overfetches raw rows so dedupe has enough to work with', async () => {
        const { service, prisma } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValue(Array.from({ length: 5 }, (_, i) => ({ name: `P${i}`, createdAt: new Date(2026, 0, 10 - i) })));
        const result = await service.getRecentParticipantNames('acc-1', '2');
        expect(result.names).toEqual(['P0', 'P1']);
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 2 * recent_participants_util_1.RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER }));
    });
    it('orders by createdAt DESC and dedupes a name reused across multiple splits down to its single most-recent entry', async () => {
        const { service, prisma } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValue([
            { name: 'Bob', createdAt: new Date('2026-02-01') },
            { name: 'Alice', createdAt: new Date('2026-01-15') },
            { name: 'Bob', createdAt: new Date('2026-01-01') },
        ]);
        const result = await service.getRecentParticipantNames('acc-1');
        expect(result.names).toEqual(['Bob', 'Alice']);
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: { createdAt: 'desc' } }));
    });
    it('falls back to the default limit for a missing/invalid `limit` param', async () => {
        const { service, prisma } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValue([]);
        await service.getRecentParticipantNames('acc-1', 'not-a-number');
        expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 8 * recent_participants_util_1.RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER }));
    });
});
describe('ReceiptSplitService.cancelSplit', () => {
    it('soft-deletes the debt rows, expires the participants, AND stamps cancelledAt', async () => {
        const { service, prisma, tx } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            { id: 'p-1', debtExpenseId: 'debt-1' },
            { id: 'p-2', debtExpenseId: 'debt-2' },
        ]);
        const result = await service.cancelSplit('acc-1', 'exp-1');
        expect(tx.expense.updateMany).toHaveBeenCalledWith({
            where: { id: { in: ['debt-1', 'debt-2'] } },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        expect(tx.receiptSplitParticipant.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-1' },
            data: { expiresAt: expect.any(Date), cancelledAt: expect.any(Date) },
        });
        expect(result).toEqual({ success: true });
    });
    it('no-ops when the expense was never split', async () => {
        const { service, prisma, tx } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        const result = await service.cancelSplit('acc-1', 'exp-1');
        expect(tx.expense.updateMany).not.toHaveBeenCalled();
        expect(tx.receiptSplitParticipant.updateMany).not.toHaveBeenCalled();
        expect(result).toEqual({ success: true });
    });
});
describe('ReceiptSplitService.reassignItem (ABA-546, in-place line reassignment)', () => {
    const preEdit = [
        {
            id: 'p-1',
            name: 'Alice',
            amount: 40,
            currencyCode: 'USD',
            token: 'a'.repeat(32),
            debtExpenseId: 'debt-1',
            openedAt: null,
            claimedAt: null,
            settledAt: null,
            cancelledAt: null,
            itemIds: ['bread', 'wine'],
        },
        {
            id: 'p-2',
            name: 'Bob',
            amount: 30,
            currencyCode: 'USD',
            token: 'b'.repeat(32),
            debtExpenseId: 'debt-2',
            openedAt: null,
            claimedAt: null,
            settledAt: null,
            cancelledAt: null,
            itemIds: ['wine'],
        },
    ];
    const postEdit = [
        { ...preEdit[0], amount: 10, itemIds: ['bread'] },
        { ...preEdit[1], amount: 60, itemIds: ['wine'] },
    ];
    const itemModeExpense = makeExpense({
        amount: 70,
        items: [
            { id: 'bread', totalPrice: 10 },
            { id: 'wine', totalPrice: 60 },
        ],
    });
    it('recomputes shares, updates each changed participant and their linked debt Expense, and auto-resolves every open flag on that item', async () => {
        const { service, prisma, tx, transactionMock } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany
            .mockResolvedValueOnce(preEdit)
            .mockResolvedValueOnce(postEdit);
        const result = await service.reassignItem('acc-1', 'exp-1', 'wine', ['p-2']);
        expect(transactionMock).toHaveBeenCalledTimes(1);
        expect(tx.receiptSplitParticipant.update).toHaveBeenCalledWith({
            where: { id: 'p-1' },
            data: { itemIds: ['bread'], amount: 10 },
        });
        expect(tx.receiptSplitParticipant.update).toHaveBeenCalledWith({
            where: { id: 'p-2' },
            data: { itemIds: ['wine'], amount: 60 },
        });
        expect(tx.expense.update).toHaveBeenCalledWith({
            where: { id: 'debt-1' },
            data: { amount: 10, syncVersion: { increment: 1 } },
        });
        expect(tx.expense.update).toHaveBeenCalledWith({
            where: { id: 'debt-2' },
            data: { amount: 60, syncVersion: { increment: 1 } },
        });
        expect(tx.receiptSplitFlag.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-1', itemId: 'wine', resolvedAt: null },
            data: { resolvedAt: expect.any(Date) },
        });
        const alice = result.participants.find((p) => p.id === 'p-1');
        const bob = result.participants.find((p) => p.id === 'p-2');
        expect(alice.amount).toBe(10);
        expect(alice.itemIds).toEqual(['bread']);
        expect(bob.amount).toBe(60);
        expect(bob.itemIds).toEqual(['wine']);
    });
    it('skips the update for a participant whose amount and itemIds are both unchanged by the edit', async () => {
        const { service, prisma, tx } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany
            .mockResolvedValueOnce(preEdit)
            .mockResolvedValueOnce(preEdit);
        await service.reassignItem('acc-1', 'exp-1', 'wine', ['p-1', 'p-2']);
        expect(tx.receiptSplitParticipant.update).not.toHaveBeenCalled();
        expect(tx.expense.update).not.toHaveBeenCalled();
        expect(tx.receiptSplitFlag.updateMany).toHaveBeenCalled();
    });
    it('rejects when the split has no line items to reassign (created in equal mode)', async () => {
        const equalModeParticipants = preEdit.map((p) => ({ ...p, itemIds: undefined }));
        const { service, prisma, transactionMock } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce(equalModeParticipants);
        await expect(service.reassignItem('acc-1', 'exp-1', 'wine', ['p-2'])).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('rejects an itemId that does not belong to this expense', async () => {
        const { service, prisma, transactionMock } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce(preEdit);
        await expect(service.reassignItem('acc-1', 'exp-1', 'nonexistent-item', ['p-2'])).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('rejects a participantId that is not a live participant of this split', async () => {
        const { service, prisma, transactionMock } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce(preEdit);
        await expect(service.reassignItem('acc-1', 'exp-1', 'wine', ['someone-else'])).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('rejects outright once any participant has claimed or settled — the coarse whole-split lock', async () => {
        const { service, prisma, transactionMock } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            preEdit[0],
            { ...preEdit[1], claimedAt: new Date('2026-01-01') },
        ]);
        await expect(service.reassignItem('acc-1', 'exp-1', 'wine', ['p-1'])).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('rejects an edit that would leave a participant with a zero (or negative) share', async () => {
        const soloParticipant = [{ ...preEdit[0], amount: 10, itemIds: ['wine'] }];
        const soleItemExpense = makeExpense({
            amount: 60,
            items: [{ id: 'wine', totalPrice: 60 }],
        });
        const { service, prisma, transactionMock } = buildDeps({ expense: soleItemExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce(soloParticipant);
        await expect(service.reassignItem('acc-1', 'exp-1', 'wine', [])).rejects.toThrow(common_1.BadRequestException);
        expect(transactionMock).not.toHaveBeenCalled();
    });
    it('404s when no split exists for the expense', async () => {
        const { service, prisma } = buildDeps({ expense: itemModeExpense });
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([]);
        await expect(service.reassignItem('acc-1', 'exp-1', 'wine', ['p-1'])).rejects.toThrow(common_1.NotFoundException);
    });
});
describe('ReceiptSplitService.expireForExpense', () => {
    it('soft-deletes debt rows and expires participants, WITHOUT stamping cancelledAt (deleting the parent expense already makes every read path 404)', async () => {
        const { service, prisma, tx } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockResolvedValueOnce([
            { id: 'p-1', debtExpenseId: 'debt-1' },
        ]);
        await service.expireForExpense('exp-1');
        expect(tx.expense.updateMany).toHaveBeenCalledWith({
            where: { id: { in: ['debt-1'] } },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        expect(tx.receiptSplitParticipant.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-1' },
            data: { expiresAt: expect.any(Date) },
        });
    });
    it('never throws — logs a warning and swallows the error (fire-and-forget, mirrors AnomalyService.dismissForExpense)', async () => {
        const { service, prisma } = buildDeps();
        prisma.receiptSplitParticipant.findMany.mockRejectedValueOnce(new Error('db unavailable'));
        await expect(service.expireForExpense('exp-1')).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=receipt-split.service.spec.js.map