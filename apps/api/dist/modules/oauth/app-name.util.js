"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasForbiddenChars = hasForbiddenChars;
exports.normaliseAppName = normaliseAppName;
exports.isReservedAppName = isReservedAppName;
const FORBIDDEN_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const RESERVED = ['AI Budget', 'AI Budżet', 'AIBudget', 'MiCode'].map(normaliseAppName);
function hasForbiddenChars(value) {
    return FORBIDDEN_CHARS.test(value);
}
function normaliseAppName(value) {
    return value
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, '');
}
function isReservedAppName(value) {
    const n = normaliseAppName(value);
    return RESERVED.some((r) => n.startsWith(r));
}
//# sourceMappingURL=app-name.util.js.map