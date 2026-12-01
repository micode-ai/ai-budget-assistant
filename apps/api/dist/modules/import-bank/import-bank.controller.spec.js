"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const import_bank_controller_1 = require("./import-bank.controller");
describe('ImportBankController', () => {
    const service = {
        parsePreview: jest.fn().mockResolvedValue({ status: 'parsed' }),
    };
    const mapping = {};
    const aiPreview = {
        grantAiConsent: jest.fn().mockResolvedValue({ ok: true }),
    };
    const controller = new import_bank_controller_1.ImportBankController(service, mapping, aiPreview);
    const req = { accountId: 'acc', accountRole: 'owner', user: { id: 'user' } };
    const file = { buffer: Buffer.from('x') };
    beforeEach(() => jest.clearAllMocks());
    it('never forwards a useAi flag to the service', async () => {
        await controller.preview(req, file, {});
        const opts = service.parsePreview.mock.calls[0][3];
        expect(opts).not.toHaveProperty('useAi');
    });
    it('records consent on the dedicated endpoint', async () => {
        await expect(controller.aiConsent(req)).resolves.toEqual({ ok: true });
        expect(aiPreview.grantAiConsent).toHaveBeenCalledWith('acc');
    });
});
//# sourceMappingURL=import-bank.controller.spec.js.map