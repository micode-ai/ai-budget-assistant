"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const restore_credential_registration_controller_1 = require("./restore-credential-registration.controller");
describe('RestoreCredentialRegistrationController delegation', () => {
    let service;
    let controller;
    const req = {
        user: { id: 'user-id-123', email: 'user@example.com' },
    };
    beforeEach(() => {
        service = {
            getRegistrationOptions: jest.fn().mockResolvedValue({ challenge: 'reg-options' }),
            verifyRegistration: jest.fn().mockResolvedValue({ ok: true }),
            deleteForUser: jest.fn().mockResolvedValue(undefined),
        };
        controller = new restore_credential_registration_controller_1.RestoreCredentialRegistrationController(service);
    });
    it('getOptions delegates to getRegistrationOptions with userId FIRST, email SECOND', async () => {
        const result = await controller.getOptions(req);
        expect(service.getRegistrationOptions).toHaveBeenCalledWith('user-id-123', 'user@example.com');
        expect(result).toEqual({ challenge: 'reg-options' });
    });
    it('register delegates to verifyRegistration with the userId and the dto response', async () => {
        const dto = { response: { id: 'cred-1' } };
        const result = await controller.register(req, dto);
        expect(service.verifyRegistration).toHaveBeenCalledWith('user-id-123', dto.response);
        expect(result).toEqual({ ok: true });
    });
    it('remove delegates to deleteForUser with the userId', async () => {
        await controller.remove(req);
        expect(service.deleteForUser).toHaveBeenCalledWith('user-id-123');
    });
});
//# sourceMappingURL=restore-credential-registration.controller.spec.js.map