"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCP_SERVER_INFO = void 0;
exports.createMcpServer = createMcpServer;
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const mcp_tools_1 = require("./mcp-tools");
exports.MCP_SERVER_INFO = { name: 'ai-budget-assistant', version: '1.0.0' };
const INSTRUCTIONS = 'Read-only access to the user\'s AI Budget Assistant data: expenses, incomes, categories, budgets and spending totals. ' +
    'If the connection covers several accounts, call list_accounts first and pass account_id to the other tools. ' +
    'List tools return at most 200 rows per call; page with cursor = next_cursor while has_more is true.';
function createMcpServer(ctx) {
    const server = new mcp_js_1.McpServer(exports.MCP_SERVER_INFO, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
    const register = server.registerTool.bind(server);
    for (const t of mcp_tools_1.MCP_TOOLS) {
        register(t.name, {
            title: t.title,
            description: t.description,
            inputSchema: t.input,
            annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        }, (args) => (0, mcp_tools_1.runMcpTool)(t, ctx, args ?? {}));
    }
    return server;
}
//# sourceMappingURL=mcp-server.factory.js.map