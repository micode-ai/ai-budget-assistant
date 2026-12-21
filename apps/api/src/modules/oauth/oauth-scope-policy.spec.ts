import { assertScopesAllowedForClient, defaultScopesForClient, grantedScopesForApproval } from './oauth-scope-policy';
import { InvalidScopeError, PUBLIC_SCOPES } from './oauth-scopes';
import { MCP_DEFAULT_SCOPES } from './mcp.config';

const dcr = { source: 'mcp_dcr' as const };
const manual = { source: 'manual' as const };

describe('oauth scope policy', () => {
  it('mcp_dcr may hold the read scopes', () => {
    expect(() => assertScopesAllowedForClient(dcr, [...MCP_DEFAULT_SCOPES])).not.toThrow();
  });

  it('mcp_dcr may hold expenses:write, incomes:write and shopping:write (granted only on opt-in, ABA-990)', () => {
    expect(() => assertScopesAllowedForClient(dcr, ['expenses:read', 'expenses:write', 'incomes:write', 'shopping:write'])).not.toThrow();
  });

  it('mcp_dcr + receipts:read throws InvalidScopeError', () => {
    expect(() => assertScopesAllowedForClient(dcr, ['receipts:read'])).toThrow(InvalidScopeError);
  });

  it('budgets:write is refused for mcp_dcr', () => {
    expect(() => assertScopesAllowedForClient(dcr, ['budgets:write'])).toThrow(InvalidScopeError);
  });

  it('grantedScopesForApproval: mcp_dcr keeps writes only with allow_write === true; manual always keeps them', () => {
    const asked = ['expenses:read', 'expenses:write', 'shopping:write'] as const;
    expect(grantedScopesForApproval(dcr, [...asked], undefined)).toEqual(['expenses:read']);
    expect(grantedScopesForApproval(dcr, [...asked], false)).toEqual(['expenses:read']);
    expect(grantedScopesForApproval(dcr, [...asked], true)).toEqual([...asked]);
    expect(grantedScopesForApproval(manual, [...asked], false)).toEqual([...asked]);
  });

  it('a manual client is unrestricted', () => {
    expect(() => assertScopesAllowedForClient(manual, [...PUBLIC_SCOPES])).not.toThrow();
  });

  it('defaults: the read scopes for mcp_dcr (a fresh copy), null for manual', () => {
    const d = defaultScopesForClient(dcr)!;
    expect(d).toEqual([...MCP_DEFAULT_SCOPES]);
    d.push('expenses:write');
    expect(defaultScopesForClient(dcr)).toHaveLength(MCP_DEFAULT_SCOPES.length);
    expect(defaultScopesForClient(manual)).toBeNull();
  });
});
