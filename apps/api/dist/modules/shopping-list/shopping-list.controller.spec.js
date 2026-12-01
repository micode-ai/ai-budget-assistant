"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const shopping_list_controller_1 = require("./shopping-list.controller");
const shopping_list_service_1 = require("./shopping-list.service");
const shopping_list_template_service_1 = require("./shopping-list-template.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
describe('ShoppingListController routing', () => {
    let controller;
    const svc = {
        getLists: jest.fn(), createList: jest.fn(), updateList: jest.fn(), deleteList: jest.fn(),
        addItem: jest.fn(), updateItem: jest.fn(), deleteItem: jest.fn(), clearChecked: jest.fn(),
    };
    const templateSvc = {
        list: jest.fn(), create: jest.fn(), rename: jest.fn(), remove: jest.fn(), apply: jest.fn(),
    };
    const passThroughGuard = { canActivate: () => true };
    beforeEach(async () => {
        const mod = await testing_1.Test.createTestingModule({
            controllers: [shopping_list_controller_1.ShoppingListController],
            providers: [
                { provide: shopping_list_service_1.ShoppingListService, useValue: svc },
                { provide: shopping_list_template_service_1.ShoppingListTemplateService, useValue: templateSvc },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .compile();
        controller = mod.get(shopping_list_controller_1.ShoppingListController);
    });
    it('addItem passes accountId+userId from req, not the body', async () => {
        const req = { accountId: 'a1', user: { id: 'u1' } };
        await controller.addItem(req, 'list-1', { clientId: 'c1', rawLabel: 'Milk' });
        expect(svc.addItem).toHaveBeenCalledWith('a1', 'u1', 'list-1', { clientId: 'c1', rawLabel: 'Milk' });
    });
    it('clearChecked resolves to the list id, not an item route', async () => {
        const req = { accountId: 'a1', user: { id: 'u1' } };
        await controller.clearChecked(req, 'list-1');
        expect(svc.clearChecked).toHaveBeenCalledWith('a1', 'list-1');
    });
    describe('templates routes (ABA-166 route-order: declared before :id)', () => {
        const req = { accountId: 'a1', user: { id: 'u1' } };
        it('getTemplates resolves to the list method, not the generic :id getter', async () => {
            await controller.getTemplates(req);
            expect(templateSvc.list).toHaveBeenCalledWith('a1');
        });
        it('createTemplate passes accountId+userId from req, not the body', async () => {
            const dto = { name: 'Weekly staples', items: [{ rawLabel: 'Milk' }] };
            await controller.createTemplate(req, dto);
            expect(templateSvc.create).toHaveBeenCalledWith('a1', 'u1', dto);
        });
        it('renameTemplate resolves templateId as its own param, not the list :id route', async () => {
            await controller.renameTemplate(req, 'tpl-1', { name: 'New name' });
            expect(templateSvc.rename).toHaveBeenCalledWith('a1', 'tpl-1', { name: 'New name' });
            expect(svc.updateList).not.toHaveBeenCalled();
        });
        it('deleteTemplate resolves templateId as its own param, not the list :id route', async () => {
            await controller.deleteTemplate(req, 'tpl-1');
            expect(templateSvc.remove).toHaveBeenCalledWith('a1', 'tpl-1');
            expect(svc.deleteList).not.toHaveBeenCalled();
        });
        it('applyTemplate passes templateId + listId from the body separately', async () => {
            await controller.applyTemplate(req, 'tpl-1', { listId: 'list-1' });
            expect(templateSvc.apply).toHaveBeenCalledWith('a1', 'u1', 'tpl-1', 'list-1');
        });
    });
});
//# sourceMappingURL=shopping-list.controller.spec.js.map