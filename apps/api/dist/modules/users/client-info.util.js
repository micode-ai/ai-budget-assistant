"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseClientInfo = parseClientInfo;
const PLATFORMS = new Set(['android', 'ios', 'web']);
const VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}( \(\d{1,10}\)|\+[0-9a-f]{7,40})?$/;
function parseClientInfo(headers) {
    if (!headers)
        return null;
    const one = (v) => (Array.isArray(v) ? v[0] : v)?.trim();
    const version = one(headers['x-app-version']);
    const platform = one(headers['x-app-platform'])?.toLowerCase();
    if (!version || !platform || !VERSION_RE.test(version) || !PLATFORMS.has(platform))
        return null;
    return { appVersion: version, appPlatform: platform };
}
//# sourceMappingURL=client-info.util.js.map