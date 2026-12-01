"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const categorize_bot_service_1 = require("./categorize-bot.service");
describe('CategorizeBotService', () => {
    function setup(suggestResponse, categories) {
        const categorizeSuggestions = { suggest: jest.fn().mockResolvedValue(suggestResponse) };
        const categoriesService = {
            findAll: jest.fn().mockResolvedValue(categories),
            create: jest.fn(),
        };
        const expenseBulk = { bulkUpdate: jest.fn() };
        const service = new categorize_bot_service_1.CategorizeBotService(categorizeSuggestions, categoriesService, expenseBulk);
        return { service, categorizeSuggestions, categoriesService, expenseBulk };
    }
    describe('buildPlan', () => {
        it('builds steps with resolved category names and totals', async () => {
            const { service } = setup({
                expenses: [],
                groups: [
                    { categoryId: 'cat-1', proposedName: null, expenseIds: ['e1', 'e2'] },
                    { categoryId: null, proposedName: 'Hardware', expenseIds: ['e3'] },
                ],
                unassigned: ['e4'],
                skippedEncrypted: 0,
                remainingToday: 4,
                limitReached: false,
            }, [{ id: 'cat-1', name: 'Groceries' }]);
            const plan = await service.buildPlan('acc-1');
            expect(plan.steps).toEqual([
                { categoryId: 'cat-1', name: 'Groceries', isNew: false, expenseIds: ['e1', 'e2'] },
                { categoryId: null, name: 'Hardware', isNew: true, expenseIds: ['e3'] },
            ]);
            expect(plan.totalCandidates).toBe(3);
            expect(plan.unassignedCount).toBe(1);
            expect(plan.limitReached).toBe(false);
        });
    });
    describe('applyStep', () => {
        it('bulk-updates directly for an existing-category step', async () => {
            const { service, categoriesService, expenseBulk } = setup({}, []);
            expenseBulk.bulkUpdate.mockResolvedValue({ updated: 2 });
            const result = await service.applyStep('acc-1', 'user-1', {
                categoryId: 'cat-1',
                name: 'Groceries',
                isNew: false,
                expenseIds: ['e1', 'e2'],
            });
            expect(categoriesService.create).not.toHaveBeenCalled();
            expect(expenseBulk.bulkUpdate).toHaveBeenCalledWith('acc-1', {
                ids: ['e1', 'e2'],
                categoryId: 'cat-1',
            });
            expect(result).toEqual({ categoryName: 'Groceries', count: 2 });
        });
        it('creates the category first for a new step, using the created row\'s own id/name', async () => {
            const { service, categoriesService, expenseBulk } = setup({}, []);
            categoriesService.create.mockResolvedValue({ id: 'cat-new', name: 'hardware' });
            expenseBulk.bulkUpdate.mockResolvedValue({ updated: 1 });
            const result = await service.applyStep('acc-1', 'user-1', {
                categoryId: null,
                name: 'Hardware',
                isNew: true,
                expenseIds: ['e3'],
            });
            expect(categoriesService.create).toHaveBeenCalledWith('acc-1', 'user-1', {
                name: 'Hardware',
                type: 'expense',
            });
            expect(expenseBulk.bulkUpdate).toHaveBeenCalledWith('acc-1', {
                ids: ['e3'],
                categoryId: 'cat-new',
            });
            expect(result).toEqual({ categoryName: 'hardware', count: 1 });
        });
        it('reuses a keyed row for a translated name', async () => {
            const { service, categoriesService, expenseBulk } = setup({}, [
                { id: 'cat-k', name: 'Zakupy spożywcze', type: 'expense', systemKey: 'groceries' },
            ]);
            expenseBulk.bulkUpdate.mockResolvedValue({ updated: 1 });
            const result = await service.applyStep('acc-1', 'user-1', { categoryId: null, name: 'Groceries', isNew: true, expenseIds: ['e1'] });
            expect(categoriesService.create).not.toHaveBeenCalled();
            expect(result.categoryName).toBe('Zakupy spożywcze');
        });
        it('creates through CategoriesService (which assigns the key) for a new catalog name', async () => {
            const { service, categoriesService, expenseBulk } = setup({}, []);
            categoriesService.create.mockResolvedValue({ id: 'n', name: 'Groceries' });
            expenseBulk.bulkUpdate.mockResolvedValue({ updated: 1 });
            await service.applyStep('acc-1', 'user-1', { categoryId: null, name: 'Groceries', isNew: true, expenseIds: ['e1'] });
            expect(categoriesService.create).toHaveBeenCalledWith('acc-1', 'user-1', { name: 'Groceries', type: 'expense' });
        });
        it('uses an equivalent existing category instead of creating a translated duplicate', async () => {
            const { service, categoriesService, expenseBulk } = setup({}, [
                { id: 'cat-groceries', name: 'Groceries', type: 'expense' },
                { id: 'cat-salary-ish', name: 'Zakupy spożywcze', type: 'income' },
            ]);
            expenseBulk.bulkUpdate.mockResolvedValue({ updated: 1 });
            const result = await service.applyStep('acc-1', 'user-1', {
                categoryId: null,
                name: 'Zakupy spożywcze',
                isNew: true,
                expenseIds: ['e3'],
            });
            expect(categoriesService.create).not.toHaveBeenCalled();
            expect(expenseBulk.bulkUpdate).toHaveBeenCalledWith('acc-1', {
                ids: ['e3'],
                categoryId: 'cat-groceries',
            });
            expect(result).toEqual({ categoryName: 'Groceries', count: 1 });
        });
    });
});
//# sourceMappingURL=categorize-bot.service.spec.js.map