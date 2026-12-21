import type { OAuthClient } from '@prisma/client';
import { DCR_ALLOWED_SCOPES, MCP_DEFAULT_SCOPES } from './mcp.config';
import { InvalidScopeError, type PublicScope } from './oauth-scopes';

type ClientWithSource = Pick<OAuthClient, 'source'>;

/**
 * A dynamically registered assistant (`mcp_dcr`) may hold only `DCR_ALLOWED_SCOPES`: `receipts:read`
 * and `budgets:write` are refused. Its write scopes are granted only on the user's explicit opt-in
 * (`grantedScopesForApproval`). Manual clients are not restricted here.
 */
export function assertScopesAllowedForClient(
  client: ClientWithSource,
  scopes: readonly string[]
): void {
  if (client.source !== 'mcp_dcr') return;
  const outside = scopes.filter((s) => !(DCR_ALLOWED_SCOPES as readonly string[]).includes(s));
  if (outside.length > 0) {
    throw new InvalidScopeError(`scope not allowed for this client: ${outside.join(' ')}`);
  }
}

/** Scopes used when an authorize request names none: the MCP read set for `mcp_dcr`, else null (scope stays required). */
export function defaultScopesForClient(client: ClientWithSource): PublicScope[] | null {
  return client.source === 'mcp_dcr' ? [...MCP_DEFAULT_SCOPES] : null;
}

/** True for a scope that lets the holder change data. */
export function isWriteScope(scope: string): boolean {
  return scope.endsWith(':write');
}

/**
 * The scopes an approve actually grants (ABA-990). A `mcp_dcr` client gets its requested write scopes only
 * when the user turned on "Allow changes" (`allowWrite === true`); otherwise they are dropped and the grant is
 * read-only. A manual (developer) client gets what it requested — the switch is not shown for it.
 */
export function grantedScopesForApproval(client: ClientWithSource, requested: readonly PublicScope[], allowWrite: boolean | undefined): PublicScope[] {
  if (client.source !== 'mcp_dcr' || allowWrite === true) return [...requested];
  return requested.filter((s) => !isWriteScope(s));
}
