import type { OAuthClient } from '@prisma/client';
import { type PublicScope } from './oauth-scopes';
type ClientWithSource = Pick<OAuthClient, 'source'>;
export declare function assertScopesAllowedForClient(client: ClientWithSource, scopes: readonly string[]): void;
export declare function defaultScopesForClient(client: ClientWithSource): PublicScope[] | null;
export {};
