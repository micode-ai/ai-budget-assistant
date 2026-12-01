"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const oauth_scope_policy_1 = require("./oauth-scope-policy");
const oauth_scopes_1 = require("./oauth-scopes");
const mcp_config_1 = require("./mcp.config");
const dcr = { source: 'mcp_dcr' };
const manual = { source: 'manual' };
describe('oauth scope policy', () => {
    it('mcp_dcr may hold the five read scopes', () => {
        expect(() => (0, oauth_scope_policy_1.assertScopesAllowedForClient)(dcr, [...mcp_config_1.MCP_DEFAULT_SCOPES])).not.toThrow();
    });
    it('mcp_dcr + expenses:write throws InvalidScopeError', () => {
        expect(() => (0, oauth_scope_policy_1.assertScopesAllowedForClient)(dcr, ['expenses:read', 'expenses:write'])).toThrow(oauth_scopes_1.InvalidScopeError);
    });
    it('mcp_dcr + receipts:read throws InvalidScopeError', () => {
        expect(() => (0, oauth_scope_policy_1.assertScopesAllowedForClient)(dcr, ['receipts:read'])).toThrow(oauth_scopes_1.InvalidScopeError);
    });
    it('every write scope is refused for mcp_dcr', () => {
        for (const s of oauth_scopes_1.PUBLIC_SCOPES.filter((x) => x.endsWith(':write'))) {
            expect(() => (0, oauth_scope_policy_1.assertScopesAllowedForClient)(dcr, [s])).toThrow(oauth_scopes_1.InvalidScopeError);
        }
    });
    it('a manual client is unrestricted', () => {
        expect(() => (0, oauth_scope_policy_1.assertScopesAllowedForClient)(manual, [...oauth_scopes_1.PUBLIC_SCOPES])).not.toThrow();
    });
    it('defaults: the five read scopes for mcp_dcr (a fresh copy), null for manual', () => {
        const d = (0, oauth_scope_policy_1.defaultScopesForClient)(dcr);
        expect(d).toEqual([...mcp_config_1.MCP_DEFAULT_SCOPES]);
        d.push('expenses:write');
        expect((0, oauth_scope_policy_1.defaultScopesForClient)(dcr)).toHaveLength(5);
        expect((0, oauth_scope_policy_1.defaultScopesForClient)(manual)).toBeNull();
    });
});
//# sourceMappingURL=oauth-scope-policy.spec.js.map