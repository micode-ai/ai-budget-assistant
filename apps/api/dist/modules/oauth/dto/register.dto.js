"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RegistrationError = exports.DCR_GRANT_TYPES = exports.DCR_CLIENT_NAME_MAX = void 0;
exports.isLookalikeClientName = isLookalikeClientName;
exports.parseRegistrationRequest = parseRegistrationRequest;
const common_1 = require("@nestjs/common");
const mcp_config_1 = require("../mcp.config");
const app_name_util_1 = require("../app-name.util");
const redirect_uri_util_1 = require("../redirect-uri.util");
exports.DCR_CLIENT_NAME_MAX = 80;
exports.DCR_GRANT_TYPES = ['authorization_code', 'refresh_token'];
const LOOKALIKES = ['ai budzet', 'ai budget', 'budzet', 'micode', 'бюджет'].map(app_name_util_1.normaliseAppName);
const CONFUSABLES = {
    а: 'a', А: 'a', е: 'e', Е: 'e', о: 'o', О: 'o', у: 'y', У: 'y', р: 'p', Р: 'p', с: 'c', С: 'c',
    В: 'b', і: 'i', І: 'i', М: 'm', Т: 't', К: 'k', Н: 'h', Х: 'x', х: 'x',
    α: 'a', Α: 'a', ε: 'e', Ε: 'e', ο: 'o', Ο: 'o', ι: 'i', Ι: 'i', Β: 'b', Μ: 'm', Τ: 't', Κ: 'k',
};
const CONFUSABLE_RE = new RegExp(`[${Object.keys(CONFUSABLES).join('')}]`, 'gu');
const URI_FORBIDDEN = /[\s\p{Cc}\p{Cf}]/u;
class RegistrationError extends common_1.HttpException {
    constructor(code, description) {
        super({ error: code, error_description: description }, common_1.HttpStatus.BAD_REQUEST);
        this.code = code;
    }
}
exports.RegistrationError = RegistrationError;
const meta = (d) => new RegistrationError('invalid_client_metadata', d);
const redirect = (d) => new RegistrationError('invalid_redirect_uri', d);
const TRAILING_LABEL_RE = /\s*\([^()]*\)\s*$/u;
function isLookalikeClientName(name) {
    const head = name.replace(TRAILING_LABEL_RE, '');
    const checked = head.trim().length > 0 ? head : name;
    const forms = [(0, app_name_util_1.normaliseAppName)(checked), (0, app_name_util_1.normaliseAppName)(checked.replace(CONFUSABLE_RE, (c) => CONFUSABLES[c]))];
    return forms.some((n) => LOOKALIKES.some((l) => n.includes(l)));
}
function httpsUri(value, field) {
    if (value === undefined || value === null)
        return null;
    if (typeof value !== 'string' ||
        value.length === 0 ||
        value.length > 2048 ||
        value.includes('#') ||
        URI_FORBIDDEN.test(value)) {
        throw meta(`${field} must be an https URL`);
    }
    let url;
    try {
        url = new URL(value);
    }
    catch {
        throw meta(`${field} must be an https URL`);
    }
    if (url.protocol !== 'https:' || url.username || url.password)
        throw meta(`${field} must be an https URL`);
    return value;
}
function parseName(value) {
    if (typeof value !== 'string')
        throw meta('client_name is required');
    const name = value.trim();
    if (name.length === 0)
        throw meta('client_name is required');
    if (name.length > exports.DCR_CLIENT_NAME_MAX)
        throw meta(`client_name must be at most ${exports.DCR_CLIENT_NAME_MAX} characters`);
    if ((0, app_name_util_1.hasForbiddenChars)(name))
        throw meta('client_name must not contain line breaks or control characters');
    if (isLookalikeClientName(name))
        throw meta('client_name must not contain the name of this service');
    return name;
}
function parseRedirectUris(value) {
    if (!Array.isArray(value) || value.length === 0)
        throw redirect('redirect_uris must be a non-empty array');
    if (!value.every((v) => typeof v === 'string'))
        throw redirect('redirect_uris must be strings');
    const uris = [...new Set(value)];
    if (uris.length > redirect_uri_util_1.MAX_REDIRECT_URIS)
        throw redirect(`at most ${redirect_uri_util_1.MAX_REDIRECT_URIS} redirect_uris are allowed`);
    if (!uris.every(redirect_uri_util_1.isAllowedRedirectUri)) {
        throw redirect('each redirect URI must be https:// or loopback http (localhost, 127.0.0.1, [::1]) without a fragment');
    }
    return uris;
}
function parseGrantTypes(value) {
    if (value === undefined || value === null)
        return [...exports.DCR_GRANT_TYPES];
    if (!Array.isArray(value) || !value.every((v) => typeof v === 'string'))
        throw meta('grant_types must be an array of strings');
    const types = [...new Set(value)];
    if (!types.every((t) => exports.DCR_GRANT_TYPES.includes(t))) {
        throw meta('grant_types may contain only authorization_code and refresh_token');
    }
    if (!types.includes('authorization_code'))
        throw meta('grant_types must include authorization_code');
    return types;
}
function parseResponseTypes(value) {
    if (value === undefined || value === null)
        return;
    if (!Array.isArray(value) || value.length === 0 || !value.every((v) => v === 'code')) {
        throw meta('response_types may contain only code');
    }
}
function parseAuthMethod(value) {
    if (value === undefined || value === null)
        return;
    if (value !== 'none')
        throw meta('token_endpoint_auth_method must be none (public client)');
}
function parseScopes(value) {
    if (value === undefined || value === null || value === '')
        return [...mcp_config_1.MCP_DEFAULT_SCOPES];
    if (typeof value !== 'string')
        throw meta('scope must be a space-separated string');
    const allowed = mcp_config_1.DCR_ALLOWED_SCOPES;
    const kept = [...new Set(value.split(/\s+/).filter((s) => allowed.includes(s)))];
    return kept.length > 0 ? kept : [...mcp_config_1.MCP_DEFAULT_SCOPES];
}
function parseRegistrationRequest(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        throw meta('the request body must be a JSON object');
    const b = body;
    parseAuthMethod(b.token_endpoint_auth_method);
    parseResponseTypes(b.response_types);
    return {
        clientName: parseName(b.client_name),
        redirectUris: parseRedirectUris(b.redirect_uris),
        clientUri: httpsUri(b.client_uri, 'client_uri'),
        logoUri: httpsUri(b.logo_uri, 'logo_uri'),
        grantTypes: parseGrantTypes(b.grant_types),
        scopes: parseScopes(b.scope),
    };
}
//# sourceMappingURL=register.dto.js.map