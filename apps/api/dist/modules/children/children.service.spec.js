"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const children_service_1 = require("./children.service");
const child_product_rules_service_1 = require("./child-product-rules.service");
function makeService() {
    const prisma = {
        child: {
            findMany: jest.fn().mockResolvedValue([]),
            findFirst: jest.fn().mockResolvedValue(null),
            upsert: jest.fn(),
            update: jest.fn(),
        },
        expense: {
            findFirst: jest.fn().mockResolvedValue(null),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        expenseItem: {
            findFirst: jest.fn().mockResolvedValue(null),
            update: jest.fn().mockResolvedValue({}),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        expenseChild: {
            findMany: jest.fn().mockResolvedValue([]),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            upsert: jest.fn().mockImplementation(({ create }) => Promise.resolve({ ...create })),
        },
        productChildRule: {
            upsert: jest.fn().mockResolvedValue({}),
            findMany: jest.fn().mockResolvedValue([]),
        },
    };
    prisma.$transaction = jest.fn(async (cb) => cb(prisma));
    const rules = new child_product_rules_service_1.ChildProductRulesService(prisma);
    const service = new children_service_1.ChildrenService(prisma, rules);
    return { service, prisma, rules };
}
const childRow = (over = {}) => ({
    id: 'child-1',
    clientId: null,
    accountId: 'acc-1',
    name: 'Ala',
    color: null,
    archivedAt: null,
    isDeleted: false,
    syncVersion: 0,
    encryptedPayload: null,
    encryptionKeyVersion: null,
    ...over,
});
describe('ChildrenService.create', () => {
    it('create is idempotent on name and adopts clientId once', async () => {
        const { service, prisma } = makeService();
        prisma.child.upsert.mockResolvedValueOnce(childRow({ clientId: 'local-a' }));
        const first = await service.create('acc-1', 'user-1', { name: 'Ala', clientId: 'local-a' });
        expect(first.id).toBe('child-1');
        const args = prisma.child.upsert.mock.calls[0][0];
        expect(args.where).toEqual({ accountId_name: { accountId: 'acc-1', name: 'Ala' } });
        expect(args.create).toMatchObject({ accountId: 'acc-1', name: 'Ala', clientId: 'local-a' });
        expect(args.update).not.toHaveProperty('clientId');
        expect(prisma.child.update).not.toHaveBeenCalled();
        prisma.child.upsert.mockResolvedValueOnce(childRow({ clientId: 'local-a' }));
        const second = await service.create('acc-1', 'user-1', { name: 'Ala', clientId: 'local-b' });
        expect(second.id).toBe('child-1');
        expect(second.clientId).toBe('local-a');
        expect(prisma.child.update).not.toHaveBeenCalled();
        prisma.child.upsert.mockResolvedValueOnce(childRow({ id: 'child-2', name: 'Olek', clientId: null }));
        prisma.child.update.mockResolvedValueOnce(childRow({ id: 'child-2', name: 'Olek', clientId: 'local-c' }));
        const third = await service.create('acc-1', 'user-1', { name: 'Olek', clientId: 'local-c' });
        expect(prisma.child.update).toHaveBeenCalledWith({ where: { id: 'child-2' }, data: { clientId: 'local-c' } });
        expect(third.clientId).toBe('local-c');
    });
    it('a retried create never returns a soft-deleted child by clientId', async () => {
        const { service, prisma } = makeService();
        prisma.child.upsert.mockResolvedValueOnce(childRow({ clientId: 'local-a' }));
        await service.create('acc-1', 'user-1', { name: 'Ala', clientId: 'local-a' });
        expect(prisma.child.findFirst.mock.calls[0][0].where).toEqual({ accountId: 'acc-1', clientId: 'local-a', isDeleted: false });
    });
    it('a retried create with a known clientId returns that child even after a rename', async () => {
        const { service, prisma } = makeService();
        prisma.child.findFirst.mockResolvedValueOnce(childRow({ name: 'Alicja', clientId: 'local-a' }));
        const res = await service.create('acc-1', 'user-1', { name: 'Ala', clientId: 'local-a' });
        expect(res.id).toBe('child-1');
        expect(prisma.child.upsert).not.toHaveBeenCalled();
    });
});
describe('ChildrenService.findAll', () => {
    it('GET excludes archived unless includeArchived', async () => {
        const { service, prisma } = makeService();
        prisma.child.findMany.mockResolvedValue([childRow()]);
        await service.findAll('acc-1', false);
        expect(prisma.child.findMany.mock.calls[0][0].where).toEqual({ accountId: 'acc-1', isDeleted: false, archivedAt: null });
        await service.findAll('acc-1', true);
        expect(prisma.child.findMany.mock.calls[1][0].where).toEqual({ accountId: 'acc-1', isDeleted: false });
    });
    it('returns archivedAt as an ISO string', async () => {
        const { service, prisma } = makeService();
        prisma.child.findMany.mockResolvedValue([childRow({ archivedAt: new Date('2026-05-01T00:00:00.000Z') })]);
        const [c] = await service.findAll('acc-1', true);
        expect(c.archivedAt).toBe('2026-05-01T00:00:00.000Z');
    });
});
describe('ChildrenService.update', () => {
    it('resolves :id by id OR clientId and writes the resolved PK; archived toggles archivedAt', async () => {
        const { service, prisma } = makeService();
        prisma.child.findFirst.mockResolvedValue(childRow({ clientId: 'local-a' }));
        prisma.child.update.mockResolvedValue(childRow({ archivedAt: new Date() }));
        await service.update('acc-1', 'user-1', 'local-a', { archived: true });
        expect(prisma.child.findFirst.mock.calls[0][0].where).toEqual({
            accountId: 'acc-1', isDeleted: false, OR: [{ id: 'local-a' }, { clientId: 'local-a' }],
        });
        const upd = prisma.child.update.mock.calls[0][0];
        expect(upd.where).toEqual({ id: 'child-1' });
        expect(upd.data.archivedAt).toBeInstanceOf(Date);
        await service.update('acc-1', 'user-1', 'child-1', { archived: false });
        expect(prisma.child.update.mock.calls[1][0].data.archivedAt).toBeNull();
        await service.update('acc-1', 'user-1', 'child-1', { color: '#112233' });
        expect(prisma.child.update.mock.calls[2][0].data).not.toHaveProperty('archivedAt');
    });
    it('404s for a child of another account', async () => {
        const { service } = makeService();
        await expect(service.update('acc-1', 'user-1', 'x', { name: 'B' })).rejects.toThrow(common_1.NotFoundException);
    });
});
describe('ChildrenService.setExpenseChildren', () => {
    it('PUT expense children replaces links, default equal shares, and clears item childIds', async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        prisma.child.findFirst.mockImplementation(({ where }) => {
            const key = where.OR[0].id;
            const map = { 'local-a': 'child-a', 'child-b': 'child-b', 'local-c': 'child-c' };
            return Promise.resolve(map[key] ? childRow({ id: map[key] }) : null);
        });
        const links = await service.setExpenseChildren('acc-1', 'user-1', 'exp-client', {
            childIds: ['local-a', 'child-b', 'local-c'],
        });
        expect(prisma.expense.findFirst.mock.calls[0][0].where).toEqual({
            accountId: 'acc-1', isDeleted: false, OR: [{ id: 'exp-client' }, { clientId: 'exp-client' }],
        });
        expect(prisma.expenseChild.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-pk', isDeleted: false, childId: { notIn: ['child-a', 'child-b', 'child-c'] } },
            data: { isDeleted: true, source: null, syncVersion: { increment: 1 } },
        });
        const upserts = prisma.expenseChild.upsert.mock.calls.map((c) => c[0]);
        expect(upserts.map((u) => u.where)).toEqual([
            { expenseId_childId: { expenseId: 'exp-pk', childId: 'child-a' } },
            { expenseId_childId: { expenseId: 'exp-pk', childId: 'child-b' } },
            { expenseId_childId: { expenseId: 'exp-pk', childId: 'child-c' } },
        ]);
        const shares = upserts.map((u) => u.create.share);
        expect(shares.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 10);
        shares.forEach((s) => expect(s).toBeCloseTo(1 / 3, 3));
        expect(prisma.expenseItem.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-pk', childId: { not: null } },
            data: { childId: null, syncVersion: { increment: 1 } },
        });
        expect(links).toEqual([
            { expenseId: 'exp-pk', childId: 'child-a', share: shares[0] },
            { expenseId: 'exp-pk', childId: 'child-b', share: shares[1] },
            { expenseId: 'exp-pk', childId: 'child-c', share: shares[2] },
        ]);
        expect(prisma.expense.updateMany).toHaveBeenCalledWith({
            where: { id: 'exp-pk', accountId: 'acc-1' }, data: { updatedAt: expect.any(Date) },
        });
    });
    it('uses explicit shares when given and rejects ones that do not sum to 1', async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        prisma.child.findFirst.mockImplementation(({ where }) => Promise.resolve(childRow({ id: where.OR[0].id })));
        await service.setExpenseChildren('acc-1', 'user-1', 'exp-pk', { childIds: ['a', 'b'], shares: [0.7, 0.3] });
        expect(prisma.expenseChild.upsert.mock.calls.map((c) => c[0].create.share)).toEqual([0.7, 0.3]);
        await expect(service.setExpenseChildren('acc-1', 'user-1', 'exp-pk', { childIds: ['a', 'b'], shares: [0.7, 0.7] })).rejects.toThrow('shares');
    });
    it("404s for another account's expense or an unknown child", async () => {
        const { service, prisma } = makeService();
        await expect(service.setExpenseChildren('acc-1', 'user-1', 'exp-x', { childIds: ['a'] })).rejects.toThrow(common_1.NotFoundException);
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        await expect(service.setExpenseChildren('acc-1', 'user-1', 'exp-pk', { childIds: ['ghost'] })).rejects.toThrow(common_1.NotFoundException);
        expect(prisma.expenseChild.upsert).not.toHaveBeenCalled();
    });
});
describe('ChildrenService.setItemChild', () => {
    it("PATCH item child soft-deletes the expense's links and learns a product rule", async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        prisma.expenseItem.findFirst.mockResolvedValue({
            id: 'item-1', expenseId: 'exp-pk', description: 'PIELUCHY PAMPERS 4', canonicalName: 'Pieluchy Pampers 4', encryptedPayload: null,
        });
        prisma.child.findFirst.mockResolvedValue(childRow({ id: 'child-a', clientId: 'local-a' }));
        await service.setItemChild('acc-1', 'user-1', 'exp-client', 'item-1', 'local-a');
        await new Promise((r) => setImmediate(r));
        expect(prisma.expenseItem.findFirst.mock.calls[0][0].where).toEqual({ id: 'item-1', expenseId: 'exp-pk', isDeleted: false });
        expect(prisma.expenseItem.update).toHaveBeenCalledWith({
            where: { id: 'item-1' },
            data: { childId: 'child-a', syncVersion: { increment: 1 } },
        });
        expect(prisma.expenseChild.updateMany).toHaveBeenCalledWith({
            where: { expenseId: 'exp-pk', isDeleted: false },
            data: { isDeleted: true, source: null, syncVersion: { increment: 1 } },
        });
        expect(prisma.productChildRule.upsert).toHaveBeenCalledWith({
            where: { accountId_productKey: { accountId: 'acc-1', productKey: 'pieluchypampers4' } },
            create: { accountId: 'acc-1', productKey: 'pieluchypampers4', childId: 'child-a' },
            update: { childId: 'child-a' },
        });
    });
    it('clearing a line child leaves links alone and learns nothing', async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        prisma.expenseItem.findFirst.mockResolvedValue({ id: 'item-1', expenseId: 'exp-pk', description: 'X', canonicalName: null });
        await service.setItemChild('acc-1', 'user-1', 'exp-pk', 'item-1', null);
        expect(prisma.expenseItem.update).toHaveBeenCalledWith({ where: { id: 'item-1' }, data: { childId: null, syncVersion: { increment: 1 } } });
        expect(prisma.expenseChild.updateMany).not.toHaveBeenCalled();
        expect(prisma.productChildRule.upsert).not.toHaveBeenCalled();
    });
    it('a failing rule write never fails the attribution (fire-and-forget)', async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue({ id: 'exp-pk' });
        prisma.expenseItem.findFirst.mockResolvedValue({ id: 'item-1', expenseId: 'exp-pk', description: 'Mleko', canonicalName: null });
        prisma.child.findFirst.mockResolvedValue(childRow());
        prisma.productChildRule.upsert.mockRejectedValue(new Error('db down'));
        await expect(service.setItemChild('acc-1', 'user-1', 'exp-pk', 'item-1', 'child-1')).resolves.toBeUndefined();
        await new Promise((r) => setImmediate(r));
    });
    it("PATCH item child with another account's expense → 404", async () => {
        const { service, prisma } = makeService();
        prisma.expense.findFirst.mockResolvedValue(null);
        await expect(service.setItemChild('acc-1', 'user-1', 'other-exp', 'item-1', 'child-1')).rejects.toThrow(common_1.NotFoundException);
        expect(prisma.expenseItem.update).not.toHaveBeenCalled();
        expect(prisma.expenseChild.updateMany).not.toHaveBeenCalled();
    });
});
describe('ChildrenService.suggestions', () => {
    it('suggestions return only non-archived children, keyed by normalized name', async () => {
        const { service, prisma } = makeService();
        prisma.productChildRule.findMany.mockResolvedValue([{ productKey: 'pieluchypampers4', childId: 'child-a' }]);
        const res = await service.suggestions('acc-1', ['Pieluchy  Pampers 4', 'Mleko 2%', '']);
        const args = prisma.productChildRule.findMany.mock.calls[0][0];
        expect(args.where).toEqual({
            accountId: 'acc-1',
            productKey: { in: ['pieluchypampers4', 'mleko2'] },
            child: { isDeleted: false, archivedAt: null },
        });
        expect(res).toEqual({ pieluchypampers4: 'child-a' });
    });
});
describe('ChildrenService.remove (ABA-800)', () => {
    function withCounts(links, items, incomes) {
        const { service, prisma } = makeService();
        prisma.child.findFirst.mockResolvedValue(childRow());
        prisma.child.update.mockResolvedValue(childRow({ isDeleted: true }));
        prisma.expenseChild.count = jest.fn().mockResolvedValue(links);
        prisma.expenseItem.count = jest.fn().mockResolvedValue(items);
        prisma.income = { count: jest.fn().mockResolvedValue(incomes) };
        return { service, prisma };
    }
    it('soft-deletes a child nothing is attributed to', async () => {
        const { service, prisma } = withCounts(0, 0, 0);
        await expect(service.remove('acc-1', 'child-1')).resolves.toEqual({ success: true });
        expect(prisma.child.update).toHaveBeenCalledWith({
            where: { id: 'child-1' },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
    });
    it.each([
        [1, 0, 0],
        [0, 2, 0],
        [0, 0, 1],
    ])('refuses with CHILD_IN_USE when anything is attributed (links %i, lines %i, benefit incomes %i)', async (a, b, c) => {
        const { service, prisma } = withCounts(a, b, c);
        await expect(service.remove('acc-1', 'child-1')).rejects.toMatchObject({
            response: { code: 'CHILD_IN_USE' },
        });
        expect(prisma.child.update).not.toHaveBeenCalled();
    });
    it('only looks inside the caller account', async () => {
        const { service, prisma } = withCounts(0, 0, 0);
        prisma.child.findFirst.mockResolvedValue(null);
        await expect(service.remove('acc-2', 'child-1')).rejects.toBeInstanceOf(common_1.NotFoundException);
        expect(prisma.child.findFirst.mock.calls[0][0].where.accountId).toBe('acc-2');
    });
});
describe('ChildrenService.move (ABA-801)', () => {
    function setup(o = {}) {
        const { service, prisma } = makeService();
        prisma.child.findFirst.mockResolvedValue(childRow({ clientId: 'local-1' }));
        prisma.accountMember = {
            findUnique: jest.fn().mockResolvedValue(o.role === null ? null : { role: o.role ?? 'editor', account: { encryptionTier: o.tier ?? 0 } }),
        };
        prisma.expenseChild.count = jest.fn().mockResolvedValue(o.attributed ?? 0);
        prisma.expenseItem.count = jest.fn().mockResolvedValue(0);
        prisma.income = { count: jest.fn().mockResolvedValue(0) };
        prisma.productChildRule.deleteMany = jest.fn().mockResolvedValue({ count: 0 });
        prisma.child.update = o.uniqueClash
            ? jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }))
            : jest.fn().mockImplementation(({ data }) => Promise.resolve(childRow({ ...data })));
        return { service, prisma };
    }
    it('moves an unattributed child into an open account with its plaintext name', async () => {
        const { service, prisma } = setup();
        const res = await service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' });
        expect(res.accountId).toBe('acc-2');
        const data = prisma.child.update.mock.calls[0][0].data;
        expect(data).toMatchObject({ accountId: 'acc-2', name: 'Ala', encryptedPayload: null });
        expect(prisma.productChildRule.deleteMany).toHaveBeenCalledWith({ where: { childId: 'child-1' } });
    });
    it('stores only the ciphertext and a placeholder in an encrypted target', async () => {
        const { service, prisma } = setup({ tier: 1 });
        await service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', encryptedPayload: 'cipher', encryptionKeyVersion: 2 });
        expect(prisma.child.update.mock.calls[0][0].data).toMatchObject({
            name: 'enc:local-1',
            encryptedPayload: 'cipher',
            encryptionKeyVersion: 2,
        });
    });
    it('refuses an encrypted target without ciphertext', async () => {
        const { service } = setup({ tier: 1 });
        await expect(service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' })).rejects.toMatchObject({
            response: { code: 'ENCRYPTION_REQUIRED' },
        });
    });
    it('refuses a target the caller cannot edit, an attributed child, and a taken name', async () => {
        await expect(setup({ role: 'viewer' }).service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' }))
            .rejects.toThrow('You cannot edit the target account');
        await expect(setup({ role: null }).service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' }))
            .rejects.toThrow('You cannot edit the target account');
        await expect(setup({ attributed: 2 }).service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' }))
            .rejects.toMatchObject({ response: { code: 'CHILD_IN_USE' } });
        await expect(setup({ uniqueClash: true }).service.move('acc-1', 'u-1', 'child-1', { targetAccountId: 'acc-2', name: 'Ala' }))
            .rejects.toMatchObject({ response: { code: 'NAME_TAKEN' } });
    });
});
describe('ChildrenService.setCategories (ABA-802)', () => {
    it('resolves device or server category ids to live expense categories of the account and applies the rule', async () => {
        const { service, prisma } = makeService();
        prisma.child.findFirst.mockResolvedValue(childRow());
        prisma.category = {
            findFirst: jest.fn(async ({ where }) => (where.OR[0].id === 'bad' ? null : { id: `pk-${where.OR[0].id}` })),
            findMany: jest.fn(async () => [{ id: 'pk-c1', clientId: 'c1' }, { id: 'pk-c2', clientId: null }]),
        };
        prisma.child.update.mockResolvedValue(childRow());
        prisma.child.findMany.mockResolvedValue([]);
        prisma.expenseChild.findMany.mockResolvedValue([]);
        const res = await service.setCategories('acc-1', 'child-1', { categoryIds: ['c1', 'c1', 'c2'] });
        expect(res).toMatchObject({ categoryIds: ['pk-c1', 'pk-c2'], matchIds: ['pk-c1', 'c1', 'pk-c2'], attributed: 0, released: 0 });
        const where = prisma.category.findFirst.mock.calls[0][0].where;
        expect(where).toMatchObject({ isDeleted: false, type: 'expense', AND: [{ OR: [{ accountId: 'acc-1' }, { accountId: null }] }] });
        expect(prisma.child.update.mock.calls[0][0].data.categoryIds).toEqual(['pk-c1', 'pk-c2']);
        await expect(service.setCategories('acc-1', 'child-1', { categoryIds: ['bad'] })).rejects.toThrow('Unknown expense category');
    });
});
//# sourceMappingURL=children.service.spec.js.map