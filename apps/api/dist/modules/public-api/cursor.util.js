"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.encodeCursor = encodeCursor;
exports.decodeCursor = decodeCursor;
exports.invalidCursor = invalidCursor;
const public_api_error_1 = require("./public-api-error");
function encodeCursor(parts) {
    return Buffer.from(JSON.stringify(parts), 'utf8').toString('base64url');
}
function decodeCursor(c, arity) {
    if (typeof c !== 'string' || !/^[A-Za-z0-9_-]+$/.test(c) || c.length > 1024)
        throw invalidCursor();
    let parsed;
    try {
        parsed = JSON.parse(Buffer.from(c, 'base64url').toString('utf8'));
    }
    catch {
        throw invalidCursor();
    }
    if (!Array.isArray(parsed) || parsed.length !== arity || !parsed.every((p) => typeof p === 'string')) {
        throw invalidCursor();
    }
    return parsed;
}
function invalidCursor() {
    return new public_api_error_1.PublicApiError(400, 'invalid_cursor', 'The cursor is invalid. Use next_cursor from a previous response unchanged.');
}
//# sourceMappingURL=cursor.util.js.map