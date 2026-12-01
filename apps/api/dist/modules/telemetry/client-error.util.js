"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLIENT_ERROR_LIMITS = void 0;
exports.redactClientText = redactClientText;
exports.truncate = truncate;
exports.firstStackFrame = firstStackFrame;
exports.clientErrorFingerprint = clientErrorFingerprint;
exports.escapeTelegramHtml = escapeTelegramHtml;
const crypto_1 = require("crypto");
exports.CLIENT_ERROR_LIMITS = {
    platform: 16,
    appVersion: 32,
    message: 1000,
    stack: 8000,
    componentStack: 8000,
    route: 200,
    locale: 10,
};
const BEARER_RE = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
function redactClientText(text) {
    return text
        .replace(BEARER_RE, 'Bearer [redacted]')
        .replace(JWT_RE, '[jwt]')
        .replace(EMAIL_RE, '[email]');
}
function truncate(text, max) {
    return text.length > max ? text.slice(0, max) : text;
}
function firstStackFrame(stack) {
    const lines = stack
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
    const frame = lines.find((l) => l.startsWith('at ') || /^[^\s(]*@\S+:\d+/.test(l));
    return frame ?? lines[0] ?? '';
}
function clientErrorFingerprint(message, stack) {
    return (0, crypto_1.createHash)('sha1')
        .update(`${message}\n${firstStackFrame(stack)}`)
        .digest('hex');
}
function escapeTelegramHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
//# sourceMappingURL=client-error.util.js.map