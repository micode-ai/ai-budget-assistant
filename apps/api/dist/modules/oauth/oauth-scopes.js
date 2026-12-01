"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidScopeError = exports.PUBLIC_SCOPES = void 0;
exports.parseScopeParam = parseScopeParam;
exports.PUBLIC_SCOPES = [
    'expenses:read',
    'expenses:write',
    'receipts:read',
    'categories:read',
    'incomes:read',
    'incomes:write',
    'budgets:read',
    'budgets:write',
    'analytics:read',
];
class InvalidScopeError extends Error {
    constructor(message) {
        super(message);
        this.name = 'InvalidScopeError';
    }
}
exports.InvalidScopeError = InvalidScopeError;
function parseScopeParam(raw) {
    const parts = (raw ?? '').split(/\s+/).filter(Boolean);
    if (parts.length === 0)
        throw new InvalidScopeError('scope is required');
    const out = [];
    for (const p of parts) {
        if (!exports.PUBLIC_SCOPES.includes(p))
            throw new InvalidScopeError(`unknown scope: ${p}`);
        if (!out.includes(p))
            out.push(p);
    }
    return out;
}
//# sourceMappingURL=oauth-scopes.js.map