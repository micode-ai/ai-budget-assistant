"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAUTH_CODE_TTL_SEC = void 0;
exports.oauthCodeKey = oauthCodeKey;
exports.OAUTH_CODE_TTL_SEC = 600;
function oauthCodeKey(codeHash) {
    return `oauth:code:${codeHash}`;
}
//# sourceMappingURL=oauth-code.js.map