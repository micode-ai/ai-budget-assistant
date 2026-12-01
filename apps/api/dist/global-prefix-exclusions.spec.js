"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const pathToRegexp = require("path-to-regexp");
const global_prefix_exclusions_1 = require("./global-prefix-exclusions");
const guest_controller_1 = require("./modules/receipt-split/guest.controller");
const group_guest_controller_1 = require("./modules/groups/group-guest.controller");
const oauth_authorize_controller_1 = require("./modules/oauth/oauth-authorize.controller");
const oauth_token_controller_1 = require("./modules/oauth/oauth-token.controller");
const oauth_metadata_controller_1 = require("./modules/oauth/oauth-metadata.controller");
const oauth_register_controller_1 = require("./modules/oauth/oauth-register.controller");
describe('GLOBAL_PREFIX_EXCLUDED_ROUTES', () => {
    const compiled = global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES.map((route) => pathToRegexp(route.startsWith('/') ? route : `/${route}`));
    const isExcluded = (routePath) => compiled.some((re) => re.exec(routePath.startsWith('/') ? routePath : `/${routePath}`));
    const routesOf = (controller) => {
        const prefix = Reflect.getMetadata(constants_1.PATH_METADATA, controller);
        const proto = controller.prototype;
        return Object.getOwnPropertyNames(proto)
            .filter((name) => name !== 'constructor')
            .filter((name) => Reflect.getMetadata(constants_1.METHOD_METADATA, proto[name]) !== undefined)
            .map((name) => {
            const methodPath = Reflect.getMetadata(constants_1.PATH_METADATA, proto[name]);
            return `/${[prefix, methodPath].filter((p) => p && p !== '/').join('/')}`;
        });
    };
    it('excludes EVERY guest receipt-split route from the api/v1 prefix', () => {
        const guestRoutes = routesOf(guest_controller_1.GuestController);
        expect(guestRoutes.length).toBeGreaterThanOrEqual(4);
        const notExcluded = guestRoutes.filter((route) => !isExcluded(route));
        expect(notExcluded).toEqual([]);
    });
    it('excludes EVERY group guest route from the api/v1 prefix', () => {
        const routes = routesOf(group_guest_controller_1.GroupGuestController);
        expect(routes.length).toBeGreaterThanOrEqual(10);
        expect(routes.filter((route) => !isExcluded(route))).toEqual([]);
    });
    it('excludes the QR-code group routes specifically', () => {
        expect(isExcluded('/s/g/:groupToken')).toBeTruthy();
        expect(isExcluded('/s/g/:groupToken/:seq')).toBeTruthy();
    });
    it('excludes the public API and OAuth routes', () => {
        expect(isExcluded('/public/v1/expenses/:id')).toBeTruthy();
        expect(isExcluded('/oauth/token')).toBeTruthy();
        expect(isExcluded('/oauth/revoke')).toBeTruthy();
    });
    it('excludes EVERY OAuthTokenController route (the third-party token/revoke endpoints)', () => {
        const routes = routesOf(oauth_token_controller_1.OAuthTokenController);
        expect(routes.sort()).toEqual(['/oauth/revoke', '/oauth/token']);
        for (const route of routes)
            expect(isExcluded(route)).toBeTruthy();
    });
    it('keeps the consent page backend (OAuthAuthorizeController) under api/v1', () => {
        const routes = routesOf(oauth_authorize_controller_1.OAuthAuthorizeController);
        expect(routes.sort()).toEqual(['/oauth/authorize/approve', '/oauth/authorize/preview']);
        for (const route of routes)
            expect(isExcluded(route)).toBeFalsy();
    });
    it('excludes the five MCP connector paths, each named one by one', () => {
        for (const route of [
            'mcp',
            'oauth/register',
            '.well-known/oauth-authorization-server',
            '.well-known/oauth-protected-resource',
            '.well-known/oauth-protected-resource/mcp',
        ]) {
            expect(global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES).toContain(route);
            expect(isExcluded(`/${route}`)).toBeTruthy();
        }
        expect(global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES).not.toContain('oauth/(.*)');
        expect(global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES).not.toContain('.well-known/(.*)');
    });
    it('path-to-regexp treats the dot of .well-known literally (no look-alike path is excluded)', () => {
        expect(isExcluded('/xwell-known/oauth-authorization-server')).toBeFalsy();
        expect(isExcluded('/.well-known/oauth-protected-resource/other')).toBeFalsy();
        expect(isExcluded('/mcp/extra')).toBeFalsy();
        expect(isExcluded('/oauth/registerx')).toBeFalsy();
    });
    it('excludes EVERY OAuthMetadataController and OAuthRegisterController route', () => {
        const metadata = routesOf(oauth_metadata_controller_1.OAuthMetadataController).sort();
        expect(metadata).toEqual([
            '/.well-known/oauth-authorization-server',
            '/.well-known/oauth-protected-resource',
            '/.well-known/oauth-protected-resource/mcp',
        ]);
        const register = routesOf(oauth_register_controller_1.OAuthRegisterController);
        expect(register).toEqual(['/oauth/register']);
        for (const route of [...metadata, ...register])
            expect(isExcluded(route)).toBeTruthy();
    });
    it('does not exclude ordinary API routes', () => {
        for (const route of ['/expenses/:id', '/subscriptions', '/sync/push', '/shopping-list', '/users/me']) {
            expect(isExcluded(route)).toBeFalsy();
        }
    });
});
//# sourceMappingURL=global-prefix-exclusions.spec.js.map