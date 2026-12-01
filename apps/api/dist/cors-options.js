"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCP_CORS_OPTIONS = exports.PUBLIC_CORS_OPTIONS = void 0;
exports.isPublicCorsPath = isPublicCorsPath;
exports.isMcpCorsPath = isMcpCorsPath;
exports.buildCorsDelegate = buildCorsDelegate;
const PUBLIC_EXACT = new Set(['/oauth/token', '/oauth/revoke']);
const PUBLIC_PREFIX = '/public/';
const MCP_EXACT = new Set([
    '/mcp',
    '/oauth/register',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/mcp',
]);
function pathOf(url) {
    return (url ?? '').split('?')[0].replace(/\/+$/, '');
}
function isPublicCorsPath(url) {
    const path = pathOf(url);
    return PUBLIC_EXACT.has(path) || `${path}/`.startsWith(PUBLIC_PREFIX);
}
function isMcpCorsPath(url) {
    return MCP_EXACT.has(pathOf(url));
}
exports.PUBLIC_CORS_OPTIONS = {
    origin: '*',
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After'],
    maxAge: 600,
};
exports.MCP_CORS_OPTIONS = {
    origin: '*',
    credentials: false,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'mcp-protocol-version', 'mcp-session-id'],
    exposedHeaders: ['WWW-Authenticate', 'mcp-session-id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After'],
    maxAge: 600,
};
function buildCorsDelegate(appOptions) {
    return (req, cb) => {
        const url = req.originalUrl ?? req.url;
        const options = isMcpCorsPath(url) ? exports.MCP_CORS_OPTIONS : isPublicCorsPath(url) ? exports.PUBLIC_CORS_OPTIONS : appOptions;
        cb(null, options);
    };
}
//# sourceMappingURL=cors-options.js.map