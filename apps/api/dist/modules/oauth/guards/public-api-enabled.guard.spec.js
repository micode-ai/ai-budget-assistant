"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const public_api_enabled_guard_1 = require("./public-api-enabled.guard");
const guard = (v) => new public_api_enabled_guard_1.PublicApiEnabledGuard({ get: () => v });
describe('PublicApiEnabledGuard', () => {
    it('404s when unset or false', () => {
        expect(() => guard(undefined).canActivate()).toThrow(common_1.NotFoundException);
        expect(() => guard('false').canActivate()).toThrow(common_1.NotFoundException);
    });
    it('passes on "TRUE "', () => {
        expect(guard('TRUE ').canActivate()).toBe(true);
    });
});
//# sourceMappingURL=public-api-enabled.guard.spec.js.map