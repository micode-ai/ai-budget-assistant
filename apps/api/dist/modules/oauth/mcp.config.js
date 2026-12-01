"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DCR_ALLOWED_SCOPES = exports.MCP_DEFAULT_SCOPES = exports.DEFAULT_OAUTH_AUTHORIZE_URL = exports.DEFAULT_OAUTH_ISSUER = exports.DEFAULT_MCP_RESOURCE_URL = void 0;
exports.isMcpEnabled = isMcpEnabled;
exports.normalizeResourceUrl = normalizeResourceUrl;
exports.mcpResourceUrl = mcpResourceUrl;
exports.oauthIssuer = oauthIssuer;
exports.oauthAuthorizeUrl = oauthAuthorizeUrl;
const common_1 = require("@nestjs/common");
const oauth_config_1 = require("./oauth.config");
exports.DEFAULT_MCP_RESOURCE_URL = 'https://api.ai-budget.pl/mcp';
exports.DEFAULT_OAUTH_ISSUER = 'https://api.ai-budget.pl';
exports.DEFAULT_OAUTH_AUTHORIZE_URL = 'https://app.ai-budget.pl/authorize';
exports.MCP_DEFAULT_SCOPES = [
    'expenses:read',
    'categories:read',
    'incomes:read',
    'budgets:read',
    'analytics:read',
];
exports.DCR_ALLOWED_SCOPES = exports.MCP_DEFAULT_SCOPES;
function flag(config, name) {
    return `${config.get(name) ?? ''}`.trim().toLowerCase() === 'true';
}
function isMcpEnabled(config) {
    return (0, oauth_config_1.isPublicApiEnabled)(config) && flag(config, 'MCP_ENABLED');
}
function normalizeResourceUrl(raw) {
    const s = raw.trim();
    if (!s)
        return null;
    let url;
    try {
        url = new URL(s);
    }
    catch {
        return null;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
        return null;
    if (url.hash || s.includes('#') || url.username || url.password)
        return null;
    const path = url.pathname.replace(/\/+$/, '');
    return `${url.protocol}//${url.host}${path}${url.search}`;
}
const logger = new common_1.Logger('McpConfig');
const warnedInvalid = new Set();
function urlFromEnv(config, name, fallback) {
    const raw = `${config.get(name) ?? ''}`.trim();
    if (!raw)
        return fallback;
    const normalized = normalizeResourceUrl(raw);
    if (normalized)
        return normalized;
    const key = `${name}=${raw}`;
    if (!warnedInvalid.has(key)) {
        warnedInvalid.add(key);
        logger.warn(`${name} is not an absolute http(s) URL without fragment or credentials; using the default ${fallback}`);
    }
    return fallback;
}
function mcpResourceUrl(config) {
    return urlFromEnv(config, 'MCP_RESOURCE_URL', exports.DEFAULT_MCP_RESOURCE_URL);
}
function oauthIssuer(config) {
    return urlFromEnv(config, 'OAUTH_ISSUER', exports.DEFAULT_OAUTH_ISSUER);
}
function oauthAuthorizeUrl(config) {
    return urlFromEnv(config, 'OAUTH_AUTHORIZE_URL', exports.DEFAULT_OAUTH_AUTHORIZE_URL);
}
//# sourceMappingURL=mcp.config.js.map