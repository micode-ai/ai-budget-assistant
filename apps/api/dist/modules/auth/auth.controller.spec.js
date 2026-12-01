"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_controller_1 = require("./auth.controller");
describe('AuthController — google', () => {
    it('delegates POST /auth/google to AuthService.googleLogin', async () => {
        const authService = {
            googleLogin: jest.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: {}, accounts: [] }),
        };
        const controller = new auth_controller_1.AuthController(authService);
        const dto = { idToken: 'tok', language: 'en' };
        const result = await controller.googleLogin(dto);
        expect(authService.googleLogin).toHaveBeenCalledWith(dto);
        expect(result.accessToken).toBe('a');
    });
});
//# sourceMappingURL=auth.controller.spec.js.map