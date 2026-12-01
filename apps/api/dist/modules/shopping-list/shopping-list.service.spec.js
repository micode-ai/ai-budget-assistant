"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const shopping_list_service_1 = require("./shopping-list.service");
const prisma_service_1 = require("../../database/prisma.service");
describe('ShoppingListService', () => {
    let service;
    let prisma;
    beforeEach(async () => {
        prisma = {
            shoppingList: { findMany: jest.fn(), create: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn(), upsert: jest.fn() },
            shoppingListItem: { findUnique: jest.fn(), create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn(), findMany: jest.fn() },
            expenseItem: { findMany: jest.fn(), findFirst: jest.fn() },
            productAlias: { findMany: jest.fn() },
            account: { findUnique: jest.fn() },
            $transaction: jest.fn(),
        };
        const mod = await testing_1.Test.createTestingModule({
            providers: [shopping_list_service_1.ShoppingListService, { provide: prisma_service_1.PrismaService, useValue: prisma }],
        }).compile();
        service = mod.get(shopping_list_service_1.ShoppingListService);
    });
    it('auto-creates a default list when the account has none', async () => {
        prisma.shoppingList.findMany.mockResolvedValue([]);
        prisma.shoppingList.upsert.mockResolvedValue({
            id: 'l1', accountId: 'a1', clientId: 'default-a1', name: 'My List',
            isDefault: true, isArchived: false, sortOrder: 0, createdByUserId: 'u1', items: [],
        });
        const lists = await service.getLists('a1', 'u1');
        expect(prisma.shoppingList.upsert).toHaveBeenCalled();
        expect(lists[0].isDefault).toBe(true);
    });
    it('getLists returns archived lists WITHOUT resurrecting a default when all lists are archived (archive-to-empty-state)', async () => {
        prisma.shoppingList.findMany.mockResolvedValue([
            {
                id: 'l1', accountId: 'a1', clientId: 'c1', name: 'Old',
                isDefault: false, isArchived: true, sortOrder: 0, createdByUserId: 'u1', items: [],
            },
        ]);
        const res = await service.getLists('a1', 'u1');
        expect(res.some((l) => l.isArchived)).toBe(true);
        expect(prisma.shoppingList.upsert).not.toHaveBeenCalled();
    });
    it('getLists upserts the default list with an un-archive update (resurrects an archived/colliding default instead of crashing)', async () => {
        prisma.shoppingList.findMany.mockResolvedValue([]);
        prisma.shoppingList.upsert.mockResolvedValue({
            id: 'l1', accountId: 'a1', clientId: 'default-a1', name: 'My List',
            isDefault: true, isArchived: false, sortOrder: 0, createdByUserId: 'u1', items: [],
        });
        const lists = await service.getLists('a1', 'u1');
        expect(prisma.shoppingList.upsert).toHaveBeenCalledWith(expect.objectContaining({
            where: { accountId_clientId: { accountId: 'a1', clientId: 'default-a1' } },
            update: expect.objectContaining({ isArchived: false, isDeleted: false }),
        }));
        expect(lists[0].isDefault).toBe(true);
    });
    it('getLists does NOT un-archive the archived default when it is the only (archived) list', async () => {
        prisma.shoppingList.findMany.mockResolvedValue([
            {
                id: 'l1', accountId: 'a1', clientId: 'default-a1', name: 'My List',
                isDefault: true, isArchived: true, sortOrder: 0, createdByUserId: 'u1', items: [],
            },
        ]);
        const res = await service.getLists('a1', 'u1');
        expect(prisma.shoppingList.upsert).not.toHaveBeenCalled();
        expect(res.find((l) => l.id === 'l1')?.isArchived).toBe(true);
    });
    it('addItemsByName adds items to the existing active list', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1', name: 'Groceries' });
        prisma.shoppingListItem.create.mockResolvedValue({});
        const res = await service.addItemsByName('a1', 'u1', ['Milk', '  Bread  ', '']);
        expect(prisma.shoppingList.upsert).not.toHaveBeenCalled();
        expect(prisma.shoppingListItem.create).toHaveBeenCalledTimes(2);
        expect(res.listName).toBe('Groceries');
        expect(res.addedLabels).toEqual(['Milk', 'Bread']);
        const firstArgs = prisma.shoppingListItem.create.mock.calls[0][0];
        expect(firstArgs.data).toEqual(expect.objectContaining({ accountId: 'a1', shoppingListId: 'l1', rawLabel: 'Milk', quantity: 1, addedByUserId: 'u1' }));
        expect(typeof firstArgs.data.clientId).toBe('string');
    });
    it('addItemsByName revives/creates the default list when none is active (e.g. after archiving all)', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue(null);
        prisma.shoppingList.upsert.mockResolvedValue({ id: 'def', accountId: 'a1', name: 'My List' });
        prisma.shoppingListItem.create.mockResolvedValue({});
        const res = await service.addItemsByName('a1', 'u1', ['Eggs']);
        expect(prisma.shoppingList.upsert).toHaveBeenCalledWith(expect.objectContaining({
            where: { accountId_clientId: { accountId: 'a1', clientId: 'default-a1' } },
            update: expect.objectContaining({ isArchived: false, isDeleted: false }),
        }));
        expect(res.listId).toBe('def');
        expect(res.addedLabels).toEqual(['Eggs']);
    });
    it('addItemsByName rejects an all-blank item list without touching the DB', async () => {
        await expect(service.addItemsByName('a1', 'u1', ['   ', ''])).rejects.toThrow();
        expect(prisma.shoppingList.findFirst).not.toHaveBeenCalled();
        expect(prisma.shoppingListItem.create).not.toHaveBeenCalled();
    });
    it('createList idempotent replay returns the existing list WITH its items, not an empty array', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue({
            id: 'l1', accountId: 'a1', clientId: 'c1', name: 'Weekly',
            isDefault: false, isArchived: false, sortOrder: 0, createdByUserId: 'u1',
            items: [{ id: 'i1', shoppingListId: 'l1', clientId: 'ci1', canonicalName: null, rawLabel: 'Milk', quantity: 1, note: null, isChecked: false, addedByUserId: 'u1', sortOrder: 0 }],
        });
        const list = await service.createList('a1', 'u1', { clientId: 'c1', name: 'Weekly' });
        expect(prisma.shoppingList.create).not.toHaveBeenCalled();
        expect(list.items).toHaveLength(1);
        expect(list.items[0].rawLabel).toBe('Milk');
    });
    it('addItem is idempotent on clientId', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1' });
        prisma.shoppingListItem.findUnique.mockResolvedValue({
            id: 'i1', shoppingListId: 'l1', clientId: 'c1', canonicalName: null, rawLabel: 'Milk',
            quantity: 1, note: null, isChecked: false, addedByUserId: 'u1', sortOrder: 0,
        });
        const item = await service.addItem('a1', 'u1', 'l1', { clientId: 'c1', rawLabel: 'Milk' });
        expect(prisma.shoppingListItem.create).not.toHaveBeenCalled();
        expect(item.id).toBe('i1');
    });
    it('clearChecked soft-deletes checked items scoped to account+list', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1' });
        prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 3 });
        const res = await service.clearChecked('a1', 'l1');
        expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ accountId: 'a1', shoppingListId: 'l1', isChecked: true, isDeleted: false }) }));
        expect(res.cleared).toBe(3);
    });
    it('clearChecked returns zero without touching items when the list cannot be resolved', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue(null);
        const res = await service.clearChecked('a1', 'missing');
        expect(prisma.shoppingListItem.updateMany).not.toHaveBeenCalled();
        expect(res.cleared).toBe(0);
    });
    it('updateItem resolves an item by its clientId', async () => {
        prisma.shoppingListItem.findFirst.mockResolvedValue({ id: 'srv-item', accountId: 'a1' });
        prisma.shoppingListItem.update.mockResolvedValue({
            id: 'srv-item', shoppingListId: 'l1', clientId: 'client-item', canonicalName: null,
            rawLabel: 'Milk', quantity: 2, note: null, isChecked: true, addedByUserId: 'u1', sortOrder: 0,
        });
        const item = await service.updateItem('a1', 'client-item', { isChecked: true, quantity: 2 });
        expect(prisma.shoppingListItem.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ OR: [{ id: 'client-item' }, { clientId: 'client-item' }] }) }));
        expect(prisma.shoppingListItem.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'srv-item' } }));
        expect(item.id).toBe('srv-item');
    });
    it('addItem resolves the parent list by its clientId', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue({ id: 'srv-list', accountId: 'a1' });
        prisma.shoppingListItem.findUnique.mockResolvedValue(null);
        prisma.shoppingListItem.create.mockImplementation(({ data }) => Promise.resolve({
            id: 'i1', shoppingListId: data.shoppingListId, clientId: data.clientId, canonicalName: null,
            rawLabel: data.rawLabel, quantity: data.quantity, note: null, isChecked: false, addedByUserId: 'u1', sortOrder: 0,
        }));
        const item = await service.addItem('a1', 'u1', 'client-list', { clientId: 'c1', rawLabel: 'Milk' });
        expect(prisma.shoppingList.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ OR: [{ id: 'client-list' }, { clientId: 'client-list' }] }) }));
        expect(item.shoppingListId).toBe('srv-list');
    });
    it('deleteList scopes the child item soft-delete to the resolved list id when passed a clientId', async () => {
        prisma.shoppingList.findFirst.mockResolvedValue({ id: 'srv-list', accountId: 'a1' });
        prisma.$transaction.mockResolvedValue([]);
        await service.deleteList('a1', 'client-list');
        expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ shoppingListId: 'srv-list' }) }));
    });
    it('getRestockSuggestions returns due products excluding those already on a list', async () => {
        prisma.productAlias.findMany.mockResolvedValue([]);
        prisma.expenseItem.findMany.mockResolvedValue([
            { canonicalName: 'Milk', expense: { date: new Date('2026-06-07') } },
            { canonicalName: 'Milk', expense: { date: new Date('2026-06-14') } },
            { canonicalName: 'Milk', expense: { date: new Date('2026-06-21') } },
            { canonicalName: 'Bread', expense: { date: new Date('2026-06-01') } },
            { canonicalName: 'Bread', expense: { date: new Date('2026-06-08') } },
            { canonicalName: 'Bread', expense: { date: new Date('2026-06-15') } },
        ]);
        prisma.shoppingListItem.findMany.mockResolvedValue([{ canonicalName: 'Bread' }]);
        const res = await service.getRestockSuggestions('a1');
        expect(res.every((s) => s.canonicalName !== 'Bread')).toBe(true);
    });
    it('getDeals flags a recent price drop', async () => {
        prisma.productAlias.findMany.mockResolvedValue([]);
        prisma.expenseItem.findMany.mockResolvedValue([
            { canonicalName: 'Milk', unitPrice: 5, quantity: 1, totalPrice: 5, expense: { date: new Date(Date.now() - 60 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
            { canonicalName: 'Milk', unitPrice: 5, quantity: 1, totalPrice: 5, expense: { date: new Date(Date.now() - 30 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
            { canonicalName: 'Milk', unitPrice: 3.5, quantity: 1, totalPrice: 3.5, expense: { date: new Date(Date.now() - 3 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
        ]);
        prisma.shoppingListItem.findMany.mockResolvedValue([]);
        const deals = await service.getDeals('a1');
        expect(deals.some((x) => x.canonicalName === 'Milk')).toBe(true);
    });
    it('removeItemsByName soft-deletes a case-insensitive match among unchecked items', async () => {
        prisma.shoppingListItem.findMany.mockResolvedValue([
            { id: 'i1', rawLabel: 'Milk', canonicalName: null },
            { id: 'i2', rawLabel: 'Bread', canonicalName: null },
        ]);
        prisma.shoppingListItem.update.mockResolvedValue({});
        const res = await service.removeItemsByName('a1', ['MILK']);
        expect(prisma.shoppingListItem.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'i1' }, data: expect.objectContaining({ isDeleted: true }) }));
        expect(res.removedLabels).toEqual(['MILK']);
        expect(res.notFoundLabels).toEqual([]);
    });
    it('removeItemsByName falls back to canonicalName when rawLabel differs', async () => {
        prisma.shoppingListItem.findMany.mockResolvedValue([
            { id: 'i1', rawLabel: 'Mleko 3.2% Łaciate', canonicalName: 'Milk' },
        ]);
        prisma.shoppingListItem.update.mockResolvedValue({});
        const res = await service.removeItemsByName('a1', ['milk']);
        expect(prisma.shoppingListItem.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'i1' } }));
        expect(res.removedLabels).toEqual(['milk']);
    });
    it('removeItemsByName reports unmatched names without failing the rest', async () => {
        prisma.shoppingListItem.findMany.mockResolvedValue([
            { id: 'i1', rawLabel: 'Milk', canonicalName: null },
        ]);
        prisma.shoppingListItem.update.mockResolvedValue({});
        const res = await service.removeItemsByName('a1', ['Milk', 'Nonexistent']);
        expect(res.removedLabels).toEqual(['Milk']);
        expect(res.notFoundLabels).toEqual(['Nonexistent']);
    });
    it('removeItemsByName never matches checked or deleted items (query scopes them out)', async () => {
        prisma.shoppingListItem.findMany.mockResolvedValue([]);
        const res = await service.removeItemsByName('a1', ['Milk']);
        expect(prisma.shoppingListItem.update).not.toHaveBeenCalled();
        expect(res.notFoundLabels).toEqual(['Milk']);
        expect(prisma.shoppingListItem.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ isDeleted: false, isChecked: false }) }));
    });
    it('removeItemsByName returns all names as not-found when the account has zero lists', async () => {
        prisma.shoppingListItem.findMany.mockResolvedValue([]);
        const res = await service.removeItemsByName('a1', ['Milk', 'Bread']);
        expect(res).toEqual({ removedLabels: [], notFoundLabels: ['Milk', 'Bread'] });
    });
    describe('reconcileWithReceipt (bot receipt -> shopping-list auto-check)', () => {
        it('checks off an exact match after normalization and returns its rawLabel', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Milk', canonicalName: null },
                { id: 'i2', rawLabel: 'Bread', canonicalName: null },
            ]);
            prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 });
            const res = await service.reconcileWithReceipt('a1', [{ description: 'MILK  ' }]);
            expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
                where: { id: { in: ['i1'] } },
                data: { isChecked: true, syncVersion: { increment: 1 } },
            });
            expect(res.checkedLabels).toEqual(['Milk']);
        });
        it('prefers canonicalName over rawLabel on both sides of the match, like the mobile client', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Mleko 3.2% Łaciate', canonicalName: 'Milk' },
            ]);
            prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 });
            const res = await service.reconcileWithReceipt('a1', [
                { description: 'MLEKO 3,2% LACIATE 1L', canonicalName: 'Milk' },
            ]);
            expect(res.checkedLabels).toEqual(['Mleko 3.2% Łaciate']);
        });
        it('never matches fuzzily/substring — a near-miss is not checked off', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Milk 2%', canonicalName: null },
            ]);
            const res = await service.reconcileWithReceipt('a1', [{ description: 'Milk' }]);
            expect(prisma.shoppingListItem.updateMany).not.toHaveBeenCalled();
            expect(res.checkedLabels).toEqual([]);
        });
        it('short-circuits with zero DB reads (including no alias lookup) when the receipt has no usable line labels', async () => {
            const res = await service.reconcileWithReceipt('a1', [{ description: '   ' }, {}]);
            expect(prisma.productAlias.findMany).not.toHaveBeenCalled();
            expect(prisma.shoppingListItem.findMany).not.toHaveBeenCalled();
            expect(res).toEqual({ checkedLabels: [] });
        });
        it('returns an empty result and writes nothing when nothing matches', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Bread', canonicalName: null },
            ]);
            const res = await service.reconcileWithReceipt('a1', [{ description: 'Milk' }]);
            expect(prisma.shoppingListItem.updateMany).not.toHaveBeenCalled();
            expect(res).toEqual({ checkedLabels: [] });
        });
        it('only reads unchecked items on non-archived, non-deleted lists (same scoping as removeItemsByName)', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([]);
            await service.reconcileWithReceipt('a1', [{ description: 'Milk' }]);
            expect(prisma.shoppingListItem.findMany).toHaveBeenCalledWith({
                where: {
                    accountId: 'a1',
                    isDeleted: false,
                    isChecked: false,
                    shoppingList: { isArchived: false, isDeleted: false },
                },
                select: { id: true, rawLabel: true, canonicalName: true },
            });
        });
        it('checks off multiple matches from one receipt in a single updateMany', async () => {
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Milk', canonicalName: null },
                { id: 'i2', rawLabel: 'Bread', canonicalName: null },
                { id: 'i3', rawLabel: 'Eggs', canonicalName: null },
            ]);
            prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 2 });
            const res = await service.reconcileWithReceipt('a1', [
                { description: 'Milk' },
                { description: 'Bread' },
            ]);
            expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledTimes(1);
            expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
                where: { id: { in: ['i1', 'i2'] } },
                data: { isChecked: true, syncVersion: { increment: 1 } },
            });
            expect(res.checkedLabels.sort()).toEqual(['Bread', 'Milk']);
        });
        it('resolves a renamed/merged product through ProductAlias before matching', async () => {
            prisma.productAlias.findMany.mockResolvedValue([
                { rawName: 'MLEKO LACIATE 3,2% 1L', canonicalName: 'Mleko Laciate' },
            ]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Milk', canonicalName: 'Mleko Laciate' },
            ]);
            prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 });
            const res = await service.reconcileWithReceipt('a1', [
                { description: 'MLEKO LACIATE 3,2% 1L', canonicalName: 'MLEKO LACIATE 3,2% 1L' },
            ]);
            expect(prisma.productAlias.findMany).toHaveBeenCalledWith({
                where: { accountId: 'a1' },
                select: { rawName: true, canonicalName: true },
            });
            expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
                where: { id: { in: ['i1'] } },
                data: { isChecked: true, syncVersion: { increment: 1 } },
            });
            expect(res.checkedLabels).toEqual(['Milk']);
        });
        it('does not match anything when the receipt line resolves to the "ignored" sentinel', async () => {
            prisma.productAlias.findMany.mockResolvedValue([
                { rawName: 'MLEKO LACIATE 3,2% 1L', canonicalName: '__ignored__' },
            ]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Milk', canonicalName: '__ignored__' },
            ]);
            const res = await service.reconcileWithReceipt('a1', [
                { description: 'MLEKO LACIATE 3,2% 1L', canonicalName: 'MLEKO LACIATE 3,2% 1L' },
            ]);
            expect(prisma.shoppingListItem.updateMany).not.toHaveBeenCalled();
            expect(res).toEqual({ checkedLabels: [] });
        });
        it('an alias with no matching entry falls back to the raw canonicalName unchanged', async () => {
            prisma.productAlias.findMany.mockResolvedValue([
                { rawName: 'SOME OTHER PRODUCT', canonicalName: 'Something Else' },
            ]);
            prisma.shoppingListItem.findMany.mockResolvedValue([
                { id: 'i1', rawLabel: 'Bread', canonicalName: null },
            ]);
            prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 });
            const res = await service.reconcileWithReceipt('a1', [{ description: 'Bread' }]);
            expect(res.checkedLabels).toEqual(['Bread']);
        });
    });
    it('getDeals excludes deals for products already on a list', async () => {
        prisma.productAlias.findMany.mockResolvedValue([]);
        prisma.expenseItem.findMany.mockResolvedValue([
            { canonicalName: 'Milk', unitPrice: 5, quantity: 1, totalPrice: 5, expense: { date: new Date(Date.now() - 60 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
            { canonicalName: 'Milk', unitPrice: 5, quantity: 1, totalPrice: 5, expense: { date: new Date(Date.now() - 30 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
            { canonicalName: 'Milk', unitPrice: 3.5, quantity: 1, totalPrice: 3.5, expense: { date: new Date(Date.now() - 3 * 86400000), merchant: 'Lidl', currencyCode: 'PLN' } },
        ]);
        prisma.shoppingListItem.findMany.mockResolvedValue([{ canonicalName: 'Milk' }]);
        const res = await service.getDeals('a1');
        expect(res.every((d) => d.canonicalName !== 'Milk')).toBe(true);
    });
    describe('item price (shopping-list-item-price)', () => {
        const itemRow = {
            id: 'srv-i1', shoppingListId: 'l1', clientId: 'ci1', canonicalName: null, rawLabel: 'Milk',
            quantity: 2, unitPrice: '3.49', note: null, isChecked: false, addedByUserId: 'u1', sortOrder: 0,
        };
        it('maps a Decimal unitPrice to a number, and a missing one to null', async () => {
            prisma.shoppingListItem.findFirst.mockResolvedValue(itemRow);
            prisma.shoppingListItem.update.mockResolvedValue(itemRow);
            const priced = await service.updateItem('a1', 'ci1', { unitPrice: 3.49 });
            expect(priced.unitPrice).toBe(3.49);
            prisma.shoppingListItem.update.mockResolvedValue({ ...itemRow, unitPrice: null });
            const cleared = await service.updateItem('a1', 'ci1', { unitPrice: null });
            expect(cleared.unitPrice).toBeNull();
            expect(prisma.shoppingListItem.update).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ unitPrice: null }) }));
        });
        it('leaves the price untouched when an update does not mention it', async () => {
            prisma.shoppingListItem.findFirst.mockResolvedValue(itemRow);
            prisma.shoppingListItem.update.mockResolvedValue(itemRow);
            await service.updateItem('a1', 'ci1', { isChecked: true });
            expect(prisma.shoppingListItem.update.mock.calls[0][0].data.unitPrice).toBeUndefined();
        });
        it('getPriceHint returns the latest receipt price per unit in the account currency, alias-aware', async () => {
            prisma.account.findUnique.mockResolvedValue({ currencyCode: 'PLN' });
            prisma.productAlias.findMany.mockResolvedValue([{ rawName: 'MLEKO 2%' }]);
            prisma.expenseItem.findFirst.mockResolvedValue({
                unitPrice: '0', quantity: '2', totalPrice: '7.98',
                expense: { date: new Date('2026-09-20T10:00:00Z'), merchant: 'Biedronka' },
            });
            const hint = await service.getPriceHint('a1', 'Mleko');
            expect(hint).toEqual({ unitPrice: 3.99, merchant: 'Biedronka', date: '2026-09-20' });
            const where = prisma.expenseItem.findFirst.mock.calls[0][0].where;
            expect(where.canonicalName).toEqual({ in: ['Mleko', 'MLEKO 2%'] });
            expect(where.expense).toEqual(expect.objectContaining({ accountId: 'a1', currencyCode: 'PLN' }));
            expect(where.encryptedPayload).toBeNull();
        });
        it('getPriceHint returns null when the product was never on a receipt', async () => {
            prisma.account.findUnique.mockResolvedValue({ currencyCode: 'PLN' });
            prisma.productAlias.findMany.mockResolvedValue([]);
            prisma.expenseItem.findFirst.mockResolvedValue(null);
            expect(await service.getPriceHint('a1', 'Unknown')).toBeNull();
        });
    });
    describe('guest share link (shopping-list-guest-share-link)', () => {
        it('createGuestLink generates and persists a fresh token when the list has none', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1', guestToken: null });
            prisma.shoppingList.update.mockResolvedValue({});
            const res = await service.createGuestLink('a1', 'l1');
            expect(res.token).toMatch(/^[0-9a-f]{32}$/);
            expect(res.url).toContain(res.token);
            expect(prisma.shoppingList.update).toHaveBeenCalledWith({
                where: { id: 'l1' },
                data: { guestToken: res.token },
            });
        });
        it('createGuestLink is idempotent — returns the existing token without writing', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1', guestToken: 'abc123' });
            const res = await service.createGuestLink('a1', 'l1');
            expect(res.token).toBe('abc123');
            expect(res.url).toContain('abc123');
            expect(prisma.shoppingList.update).not.toHaveBeenCalled();
        });
        it('createGuestLink 404s on a list the account does not own', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue(null);
            await expect(service.createGuestLink('a1', 'missing')).rejects.toThrow('List not found');
        });
        it('revokeGuestLink clears an active token', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1', guestToken: 'abc123' });
            prisma.shoppingList.update.mockResolvedValue({});
            await service.revokeGuestLink('a1', 'l1');
            expect(prisma.shoppingList.update).toHaveBeenCalledWith({ where: { id: 'l1' }, data: { guestToken: null } });
        });
        it('revokeGuestLink no-ops when there is no active token (safe to call blindly)', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue({ id: 'l1', accountId: 'a1', guestToken: null });
            await service.revokeGuestLink('a1', 'l1');
            expect(prisma.shoppingList.update).not.toHaveBeenCalled();
        });
        it('revokeGuestLink 404s on a list the account does not own', async () => {
            prisma.shoppingList.findFirst.mockResolvedValue(null);
            await expect(service.revokeGuestLink('a1', 'missing')).rejects.toThrow('List not found');
        });
    });
});
//# sourceMappingURL=shopping-list.service.spec.js.map