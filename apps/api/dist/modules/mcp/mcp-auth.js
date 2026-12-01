"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mcpResourceMetadataUrl = mcpResourceMetadataUrl;
exports.mcpChallenge = mcpChallenge;
exports.authenticateMcp = authenticateMcp;
const mcp_config_1 = require("../oauth/mcp.config");
const public_api_auth_guard_1 = require("../public-api/guards/public-api-auth.guard");
const public_api_error_1 = require("../public-api/public-api-error");
function mcpResourceMetadataUrl(config) {
    return `${(0, mcp_config_1.oauthIssuer)(config)}/.well-known/oauth-protected-resource/mcp`;
}
function mcpChallenge(config, tokenSent) {
    const base = `Bearer resource_metadata="${mcpResourceMetadataUrl(config)}"`;
    return tokenSent ? `${base}, error="invalid_token"` : base;
}
async function authenticateMcp(authorizer, config, authorization) {
    const bearer = (0, public_api_auth_guard_1.readBearer)(authorization);
    const sent = authorization !== undefined && authorization !== '';
    if (!bearer)
        return refuse(config, sent);
    try {
        await authorizer.authorize(bearer, {
            requiredScopes: [],
            tokenOnly: true,
            connectionLevel: true,
            accountId: null,
            resource: (0, mcp_config_1.mcpResourceUrl)(config),
            consumeRateLimit: false,
        });
    }
    catch (err) {
        if (err instanceof public_api_error_1.PublicApiError && err.code === 'invalid_token')
            return refuse(config, true);
        if (!(err instanceof public_api_error_1.PublicApiError))
            throw err;
    }
    return { ok: true, bearer };
}
function refuse(config, tokenSent) {
    return {
        ok: false,
        status: 401,
        wwwAuthenticate: mcpChallenge(config, tokenSent),
        body: { error: { code: 'invalid_token', message: 'The access token is missing, invalid, expired or revoked.' } },
    };
}
//# sourceMappingURL=mcp-auth.js.map