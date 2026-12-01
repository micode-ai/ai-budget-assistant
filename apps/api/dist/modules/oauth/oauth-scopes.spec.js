"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const oauth_scopes_1 = require("./oauth-scopes");
describe('parseScopeParam', () => {
    it('splits, dedups and keeps order', () => {
        expect((0, oauth_scopes_1.parseScopeParam)('expenses:read  receipts:read expenses:read')).toEqual(['expenses:read', 'receipts:read']);
    });
    it('throws on unknown scope', () => {
        expect(() => (0, oauth_scopes_1.parseScopeParam)('expenses:admin')).toThrow(oauth_scopes_1.InvalidScopeError);
    });
    it('throws on empty', () => {
        expect(() => (0, oauth_scopes_1.parseScopeParam)('')).toThrow(oauth_scopes_1.InvalidScopeError);
        expect(() => (0, oauth_scopes_1.parseScopeParam)('   ')).toThrow(oauth_scopes_1.InvalidScopeError);
    });
    it('lists all the scopes', () => {
        expect(oauth_scopes_1.PUBLIC_SCOPES).toEqual([
            'expenses:read',
            'expenses:write',
            'receipts:read',
            'categories:read',
            'incomes:read',
            'incomes:write',
            'budgets:read',
            'budgets:write',
            'analytics:read',
        ]);
    });
    it('accepts the phase 2 scopes in order', () => {
        expect((0, oauth_scopes_1.parseScopeParam)('incomes:read incomes:write budgets:read budgets:write analytics:read')).toEqual(['incomes:read', 'incomes:write', 'budgets:read', 'budgets:write', 'analytics:read']);
    });
    it('rejects analytics:write', () => {
        expect(() => (0, oauth_scopes_1.parseScopeParam)('analytics:write')).toThrow(oauth_scopes_1.InvalidScopeError);
    });
});
//# sourceMappingURL=oauth-scopes.spec.js.map