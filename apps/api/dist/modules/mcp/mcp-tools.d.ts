import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { type ZodRawShape } from 'zod';
import type { PrismaService } from '../../database/prisma.service';
import type { BudgetsService } from '../budgets/budgets.service';
import type { PublicScope } from '../oauth/oauth-scopes';
import type { PublicAnalyticsService } from '../public-api/public-analytics.service';
import type { AuthorizedContext, PublicApiAuthorizer } from '../public-api/public-api-authorizer.service';
import { PublicApiError } from '../public-api/public-api-error';
export declare const MCP_MAX_ROWS = 200;
export interface McpToolDeps {
    bearer: string;
    resource: string;
    authorizer: Pick<PublicApiAuthorizer, 'authorize'>;
    prisma: PrismaService;
    budgets: BudgetsService;
    analytics: PublicAnalyticsService;
}
interface ToolOutput {
    json: Record<string, unknown>;
    summary: string;
}
export interface McpToolSpec {
    name: string;
    title: string;
    description: string;
    scopes: PublicScope[];
    connectionLevel: boolean;
    input: ZodRawShape;
    run(deps: McpToolDeps, auth: AuthorizedContext, args: Record<string, unknown>): Promise<ToolOutput>;
}
export declare const MCP_TOOLS: readonly McpToolSpec[];
export declare const MCP_TOOL_NAMES: readonly string[];
export declare function errorNameForLog(err: unknown): string;
export declare function runMcpTool(t: McpToolSpec, deps: McpToolDeps, args: Record<string, unknown>): Promise<CallToolResult>;
export declare function toolErrorText(err: PublicApiError, args: Record<string, unknown>): string;
export {};
