"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const public_account_controller_1 = require("../controllers/public-account.controller");
const public_api_module_1 = require("../public-api.module");
const token_only_decorator_1 = require("./token-only.decorator");
describe('@TokenOnly placement', () => {
    const controllers = (Reflect.getMetadata(constants_1.MODULE_METADATA.CONTROLLERS, public_api_module_1.PublicApiModule) ?? []);
    it('scans the registered /public/v1 controllers', () => {
        expect(controllers.length).toBeGreaterThanOrEqual(3);
        expect(controllers).toContain(public_account_controller_1.PublicAccountController);
    });
    it('appears only on PublicAccountController.get and PublicAccountsController.list', () => {
        const found = [];
        for (const ctrl of controllers) {
            if (Reflect.getMetadata(token_only_decorator_1.TOKEN_ONLY_KEY, ctrl) !== undefined)
                found.push(`${ctrl.name} (class)`);
            const proto = ctrl.prototype;
            for (const name of Object.getOwnPropertyNames(proto)) {
                if (name === 'constructor' || typeof proto[name] !== 'function')
                    continue;
                if (Reflect.getMetadata(token_only_decorator_1.TOKEN_ONLY_KEY, proto[name]) !== undefined)
                    found.push(`${ctrl.name}.${name}`);
            }
        }
        expect(found).toEqual(['PublicAccountController.get', 'PublicAccountsController.list']);
    });
});
//# sourceMappingURL=token-only.decorator.spec.js.map