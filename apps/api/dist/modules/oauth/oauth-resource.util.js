"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidTargetError = void 0;
exports.publicApiResourceIds = publicApiResourceIds;
exports.isPublicApiResource = isPublicApiResource;
exports.parseResourceParam = parseResourceParam;
exports.assertResourceMatches = assertResourceMatches;
exports.assertClientResource = assertClientResource;
const mcp_config_1 = require("./mcp.config");
class InvalidTargetError extends Error {
    constructor(message) {
        super(message);
        this.name = 'InvalidTargetError';
    }
}
exports.InvalidTargetError = InvalidTargetError;
function publicApiResourceIds(config) {
    const issuer = (0, mcp_config_1.oauthIssuer)(config);
    return [issuer, (0, mcp_config_1.normalizeResourceUrl)(`${issuer}/public/v1`) ?? `${issuer}/public/v1`];
}
function isPublicApiResource(raw, config) {
    const n = (0, mcp_config_1.normalizeResourceUrl)(raw);
    return n !== null && publicApiResourceIds(config).includes(n);
}
function parseResourceParam(raw, config) {
    if (raw === undefined || raw.trim() === '')
        return null;
    if (isPublicApiResource(raw, config))
        return null;
    const mcp = (0, mcp_config_1.mcpResourceUrl)(config);
    if ((0, mcp_config_1.normalizeResourceUrl)(raw) !== mcp)
        throw new InvalidTargetError('resource is not a known resource of this server');
    if (!(0, mcp_config_1.isMcpEnabled)(config))
        throw new InvalidTargetError('resource is not available');
    return mcp;
}
function assertResourceMatches(raw, bound, config) {
    if (raw === undefined || raw.trim() === '')
        return;
    if (isPublicApiResource(raw, config)) {
        if (bound === null)
            return;
        throw new InvalidTargetError('resource does not match the authorization');
    }
    const requested = (0, mcp_config_1.normalizeResourceUrl)(raw);
    if (requested === null || bound === null || requested !== (0, mcp_config_1.normalizeResourceUrl)(bound)) {
        throw new InvalidTargetError('resource does not match the authorization');
    }
}
function assertClientResource(client, resource) {
    if (client.source === 'mcp_dcr' && resource === null) {
        throw new InvalidTargetError('resource is required for this client');
    }
}
//# sourceMappingURL=oauth-resource.util.js.map