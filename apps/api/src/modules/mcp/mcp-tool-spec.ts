import type { z, ZodRawShape } from 'zod';
import type { CacheService } from '../../common/cache/cache.service';
import type { PrismaService } from '../../database/prisma.service';
import type { BudgetsService } from '../budgets/budgets.service';
import type { DebtsService } from '../debts/debts.service';
import type { PriceHistoryService } from '../price-history/price-history.service';
import type { PublicScope } from '../oauth/oauth-scopes';
import { PUBLIC_EXPENSES_MAX_LIMIT } from '../public-api/dto/public-expense.dto';
import type { PublicAnalyticsService } from '../public-api/public-analytics.service';
import type { AuthorizedContext, PublicApiAuthorizer } from '../public-api/public-api-authorizer.service';
import type { PublicExpenseWriteAdapter } from '../public-api/public-expense-write.adapter';
import type { PublicIncomeWriteAdapter } from '../public-api/public-income-write.adapter';
import type { ShoppingListPhotoService } from '../shopping-list/shopping-list-photo.service';
import type { ShoppingListService } from '../shopping-list/shopping-list.service';

/** No tool result ever carries more rows than this (the public list maximum). */
export const MCP_MAX_ROWS = PUBLIC_EXPENSES_MAX_LIMIT;

/** What every tool reads (and writes) through; built per `/mcp` request by the controller. */
export interface McpToolDeps {
  /** The caller's access token — passed to the authorizer, never logged. */
  bearer: string;
  /** `MCP_RESOURCE_URL`: the surface every token used here must be bound to. */
  resource: string;
  authorizer: Pick<PublicApiAuthorizer, 'authorize'>;
  prisma: PrismaService;
  budgets: BudgetsService;
  analytics: PublicAnalyticsService;
  priceHistory: Pick<PriceHistoryService, 'listProducts' | 'getProductDetail'>;
  debts: Pick<DebtsService, 'getDebtSummary'>;
  /** ABA-990 write tools: the same adapters the `/public/v1` write routes use. */
  expenseWriter: Pick<PublicExpenseWriteAdapter, 'create' | 'update' | 'remove'>;
  incomeWriter: Pick<PublicIncomeWriteAdapter, 'create' | 'update' | 'remove'>;
  shopping: Pick<ShoppingListService, 'createList' | 'addItem' | 'updateItem' | 'deleteItem' | 'resolveOrCreateDefaultForAdd'>;
  shoppingPhotos: Pick<ShoppingListPhotoService, 'set' | 'remove'>;
  /** The per-grant change budget of the write tools (`consumeWriteBudget`). */
  cache: Pick<CacheService, 'incrementWindowWithTtl'>;
}

export interface ToolOutput {
  /** The JSON answer (rows capped at MCP_MAX_ROWS). */
  json: Record<string, unknown>;
  /** One line for clients that render only text. */
  summary: string;
}

/**
 * `read` changes nothing; `create` adds a record; `update` overwrites fields; `delete` removes. MCP
 * annotations: only `read` is `readOnlyHint`; `update` and `delete` are `destructiveHint` (an update
 * overwrites with no revision trail), `create` is not.
 */
export type McpToolEffect = 'read' | 'create' | 'update' | 'delete';

export interface McpToolSpec {
  name: string;
  title: string;
  description: string;
  /** Required scopes; `[]` together with `connectionLevel` (token-only). */
  scopes: PublicScope[];
  /** Addresses the connection, not one account (`list_accounts` only). */
  connectionLevel: boolean;
  effect: McpToolEffect;
  /** Same arguments twice leave the same state (MCP `idempotentHint`). */
  idempotent: boolean;
  input: ZodRawShape;
  run(deps: McpToolDeps, auth: AuthorizedContext, args: Record<string, unknown>): Promise<ToolOutput>;
}

export function tool<S extends ZodRawShape>(spec: {
  name: string;
  title: string;
  description: string;
  scopes: PublicScope[];
  connectionLevel?: boolean;
  effect?: McpToolEffect;
  idempotent?: boolean;
  input: S;
  run(deps: McpToolDeps, auth: AuthorizedContext, args: z.infer<z.ZodObject<S>>): Promise<ToolOutput>;
}): McpToolSpec {
  const effect = spec.effect ?? 'read';
  return {
    ...spec,
    connectionLevel: spec.connectionLevel ?? false,
    effect,
    idempotent: spec.idempotent ?? (effect === 'read' || effect === 'update'),
    run: (deps, auth, args) => spec.run(deps, auth, args as z.infer<z.ZodObject<S>>),
  };
}
