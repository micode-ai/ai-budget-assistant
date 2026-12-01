"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_REDIRECT_URIS = void 0;
exports.hasUnsafeUriChars = hasUnsafeUriChars;
exports.isAllowedRedirectUriShape = isAllowedRedirectUriShape;
exports.isAllowedRedirectUri = isAllowedRedirectUri;
exports.firstRejectedNewRedirectUri = firstRejectedNewRedirectUri;
exports.MAX_REDIRECT_URIS = 5;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
function hasUnsafeUriChars(uri) {
    return /[\s\p{Cc}\p{Cf}]/u.test(uri);
}
function isAllowedRedirectUriShape(uri) {
    if (typeof uri !== 'string' || uri.length === 0 || uri.length > 2048)
        return false;
    if (uri.includes('#'))
        return false;
    let url;
    try {
        url = new URL(uri);
    }
    catch {
        return false;
    }
    if (url.username || url.password)
        return false;
    if (url.protocol === 'https:')
        return true;
    if (url.protocol === 'http:') {
        return LOOPBACK_HOSTS.has(url.hostname);
    }
    return false;
}
function isAllowedRedirectUri(uri) {
    return typeof uri === 'string' && !hasUnsafeUriChars(uri) && isAllowedRedirectUriShape(uri);
}
function firstRejectedNewRedirectUri(next, stored) {
    const known = new Set(stored);
    for (const uri of next) {
        if (!known.has(uri) && !isAllowedRedirectUri(uri))
            return uri;
    }
    return null;
}
//# sourceMappingURL=redirect-uri.util.js.map