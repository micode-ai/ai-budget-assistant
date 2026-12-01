import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { type McpToolDeps } from './mcp-tools';
export type McpServerContext = McpToolDeps;
export declare const MCP_SERVER_INFO: {
    readonly name: "ai-budget-assistant";
    readonly version: "1.0.0";
};
export declare function createMcpServer(ctx: McpServerContext): McpServer;
