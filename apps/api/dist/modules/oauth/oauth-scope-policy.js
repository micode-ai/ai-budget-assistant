"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertScopesAllowedForClient = assertScopesAllowedForClient;
exports.defaultScopesForClient = defaultScopesForClient;
const mcp_config_1 = require("./mcp.config");
const oauth_scopes_1 = require("./oauth-scopes");
function assertScopesAllowedForClient(client, scopes) {
    if (client.source !== 'mcp_dcr')
        return;
    const outside = scopes.filter((s) => !mcp_config_1.DCR_ALLOWED_SCOPES.includes(s));
    if (outside.length > 0) {
        throw new oauth_scopes_1.InvalidScopeError(`scope not allowed for this client: ${outside.join(' ')}`);
    }
}
function defaultScopesForClient(client) {
    return client.source === 'mcp_dcr' ? [...mcp_config_1.MCP_DEFAULT_SCOPES] : null;
}
//# sourceMappingURL=oauth-scope-policy.js.map