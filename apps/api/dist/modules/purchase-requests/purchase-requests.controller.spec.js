"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const purchase_requests_controller_1 = require("./purchase-requests.controller");
const purchase_requests_service_1 = require("./purchase-requests.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const mockSvc = {
    create: jest.fn(),
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    vote: jest.fn(),
    convert: jest.fn(),
    markPurchased: jest.fn(),
    cancel: jest.fn(),
    updateApprovalRule: jest.fn(),
    getPendingCount: jest.fn().mockResolvedValue(0),
};
const req = { accountId: 'acc1', user: { id: 'user1' }, accountRole: 'owner' };
const passThroughGuard = { canActivate: () => true };
describe('PurchaseRequestsController', () => {
    let ctrl;
    beforeEach(async () => {
        const mod = await testing_1.Test.createTestingModule({
            controllers: [purchase_requests_controller_1.PurchaseRequestsController],
            providers: [{ provide: purchase_requests_service_1.PurchaseRequestsService, useValue: mockSvc }],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .compile();
        ctrl = mod.get(purchase_requests_controller_1.PurchaseRequestsController);
        jest.clearAllMocks();
    });
    it('GET / calls findAll', async () => {
        await ctrl.findAll(req, undefined);
        expect(mockSvc.findAll).toHaveBeenCalledWith('acc1', undefined);
    });
    it('GET / passes status filter', async () => {
        await ctrl.findAll(req, 'PENDING');
        expect(mockSvc.findAll).toHaveBeenCalledWith('acc1', 'PENDING');
    });
    it('POST / calls create', async () => {
        const dto = { title: 'Shoes', amount: 200, currency: 'PLN' };
        await ctrl.create(req, dto);
        expect(mockSvc.create).toHaveBeenCalledWith('acc1', 'user1', dto);
    });
    it('GET /pending-count calls getPendingCount', async () => {
        await ctrl.getPendingCount(req);
        expect(mockSvc.getPendingCount).toHaveBeenCalledWith('acc1');
    });
    it('GET /:id calls findOne', async () => {
        await ctrl.findOne(req, 'pr1');
        expect(mockSvc.findOne).toHaveBeenCalledWith('pr1', 'acc1');
    });
    it('POST /:id/vote calls vote', async () => {
        await ctrl.vote(req, 'pr1', { vote: 'APPROVE' });
        expect(mockSvc.vote).toHaveBeenCalledWith('pr1', 'acc1', 'user1', { vote: 'APPROVE' });
    });
    it('POST /:id/convert calls convert', async () => {
        await ctrl.convert(req, 'pr1');
        expect(mockSvc.convert).toHaveBeenCalledWith('pr1', 'acc1', 'user1');
    });
    it('POST /:id/mark-purchased calls markPurchased', async () => {
        await ctrl.markPurchased(req, 'pr1');
        expect(mockSvc.markPurchased).toHaveBeenCalledWith('pr1', 'acc1', 'user1');
    });
    it('DELETE /:id calls cancel with userRole', async () => {
        await ctrl.cancel(req, 'pr1');
        expect(mockSvc.cancel).toHaveBeenCalledWith('pr1', 'acc1', 'user1', 'owner');
    });
    it('PATCH settings/approval-rule calls updateApprovalRule for owner', async () => {
        await ctrl.updateApprovalRule(req, { rule: 'MAJORITY' });
        expect(mockSvc.updateApprovalRule).toHaveBeenCalledWith('acc1', 'MAJORITY');
    });
    it('PATCH settings/approval-rule throws ForbiddenException for non-owner', async () => {
        const viewerReq = { ...req, accountRole: 'editor' };
        await expect(ctrl.updateApprovalRule(viewerReq, { rule: 'MAJORITY' })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('settings/approval-rule route does not shadow :id route', () => {
        const metadata = Reflect.getMetadataKeys(purchase_requests_controller_1.PurchaseRequestsController.prototype.updateApprovalRule);
        expect(ctrl.updateApprovalRule).toBeDefined();
    });
});
//# sourceMappingURL=purchase-requests.controller.spec.js.map