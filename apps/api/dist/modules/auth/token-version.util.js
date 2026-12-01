"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenVersionMatches = tokenVersionMatches;
function tokenVersionMatches(payload, user) {
    return (payload.tv ?? 0) === (user.tokenVersion ?? 0);
}
//# sourceMappingURL=token-version.util.js.map