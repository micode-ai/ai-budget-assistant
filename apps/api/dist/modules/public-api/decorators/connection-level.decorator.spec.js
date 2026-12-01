"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const public_accounts_controller_1 = require("../controllers/public-accounts.controller");
const public_write_guard_1 = require("../guards/public-write.guard");
const public_api_module_1 = require("../public-api.module");
const connection_level_decorator_1 = require("./connection-level.decorator");
describe('@ConnectionLevel placement', () => {
    const controllers = (Reflect.getMetadata(constants_1.MODULE_METADATA.CONTROLLERS, public_api_module_1.PublicApiModule) ?? []);
    it('appears only on GET /public/v1/accounts, on no class, and never with @PublicWrite()', () => {
        const found = [];
        for (const ctrl of controllers) {
            expect({ ctrl: ctrl.name, onClass: Reflect.getMetadata(connection_level_decorator_1.CONNECTION_LEVEL_KEY, ctrl) }).toEqual({ ctrl: ctrl.name, onClass: undefined });
            const proto = ctrl.prototype;
            for (const name of Object.getOwnPropertyNames(proto)) {
                const handler = proto[name];
                if (name === 'constructor' || typeof handler !== 'function')
                    continue;
                if (Reflect.getMetadata(connection_level_decorator_1.CONNECTION_LEVEL_KEY, handler) === undefined)
                    continue;
                found.push(`${ctrl.name}.${name}`);
                const guards = (Reflect.getMetadata('__guards__', handler) ?? []);
                expect(guards).not.toContain(public_write_guard_1.PublicWriteGuard);
                expect(Reflect.getMetadata('method', handler)).toBe(0);
            }
        }
        expect(found).toEqual(['PublicAccountsController.list']);
        expect(controllers).toContain(public_accounts_controller_1.PublicAccountsController);
        expect(Reflect.getMetadata('path', public_accounts_controller_1.PublicAccountsController)).toBe('public/v1/accounts');
    });
});
//# sourceMappingURL=connection-level.decorator.spec.js.map