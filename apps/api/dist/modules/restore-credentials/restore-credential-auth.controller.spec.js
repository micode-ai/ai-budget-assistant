"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const restore_credential_auth_controller_1 = require("./restore-credential-auth.controller");
const restore_credential_registration_controller_1 = require("./restore-credential-registration.controller");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
describe('restore-credential controller guards', () => {
    it('leaves the authentication controller public', () => {
        const guards = Reflect.getMetadata('__guards__', restore_credential_auth_controller_1.RestoreCredentialAuthController) || [];
        expect(guards).not.toContain(jwt_auth_guard_1.JwtAuthGuard);
    });
    it('guards the registration controller with JWT', () => {
        const guards = Reflect.getMetadata('__guards__', restore_credential_registration_controller_1.RestoreCredentialRegistrationController) || [];
        expect(guards).toContain(jwt_auth_guard_1.JwtAuthGuard);
    });
});
describe('RestoreCredentialAuthController delegation', () => {
    let service;
    let controller;
    beforeEach(() => {
        service = {
            getAuthenticationOptions: jest.fn().mockResolvedValue({ challenge: 'auth-options' }),
            verifyAuthentication: jest.fn().mockResolvedValue({ accessToken: 'tok' }),
        };
        controller = new restore_credential_auth_controller_1.RestoreCredentialAuthController(service);
    });
    it('getOptions delegates to getAuthenticationOptions with no arguments', async () => {
        const result = await controller.getOptions();
        expect(service.getAuthenticationOptions).toHaveBeenCalledWith();
        expect(result).toEqual({ challenge: 'auth-options' });
    });
    it('verify delegates to verifyAuthentication with the dto response', async () => {
        const dto = { response: { id: 'cred-1' } };
        const result = await controller.verify(dto);
        expect(service.verifyAuthentication).toHaveBeenCalledWith(dto.response);
        expect(result).toEqual({ accessToken: 'tok' });
    });
});
//# sourceMappingURL=restore-credential-auth.controller.spec.js.map