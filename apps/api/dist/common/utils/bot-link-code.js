"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LINK_INVALID_CODE = exports.LINK_TOO_MANY_ATTEMPTS = exports.LINK_ATTEMPT_WINDOW_MS = exports.LINK_ATTEMPTS_PER_PLATFORM = exports.LINK_ATTEMPTS_PER_IDENTITY = exports.LINK_CODE_LENGTH = exports.LINK_CODE_ALPHABET = void 0;
exports.generateLinkCode = generateLinkCode;
exports.normalizeLinkCode = normalizeLinkCode;
exports.linkAttemptAllowed = linkAttemptAllowed;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
exports.LINK_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
exports.LINK_CODE_LENGTH = 8;
exports.LINK_ATTEMPTS_PER_IDENTITY = 5;
exports.LINK_ATTEMPTS_PER_PLATFORM = 300;
exports.LINK_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
exports.LINK_TOO_MANY_ATTEMPTS = 'Too many attempts. Please wait 15 minutes and try again.';
exports.LINK_INVALID_CODE = 'Invalid or expired code. Please generate a new one in the app.';
const logger = new common_1.Logger('BotLinkCode');
function generateLinkCode() {
    let code = '';
    for (let i = 0; i < exports.LINK_CODE_LENGTH; i++)
        code += exports.LINK_CODE_ALPHABET[(0, crypto_1.randomInt)(exports.LINK_CODE_ALPHABET.length)];
    return code;
}
function normalizeLinkCode(raw) {
    return raw.toUpperCase().replace(/[\s-]/g, '');
}
async function linkAttemptAllowed(cache, platform, identity) {
    try {
        const mine = await cache.incrementWindow(`botlink:${platform}:id:${identity}`, exports.LINK_ATTEMPT_WINDOW_MS);
        if (mine > exports.LINK_ATTEMPTS_PER_IDENTITY)
            return false;
        const all = await cache.incrementWindow(`botlink:${platform}:all`, exports.LINK_ATTEMPT_WINDOW_MS);
        if (all > exports.LINK_ATTEMPTS_PER_PLATFORM) {
            logger.warn(`${platform} link attempts over the platform ceiling — possible brute force`);
            return false;
        }
        return true;
    }
    catch (err) {
        logger.warn(`${platform} link attempt refused, rate limit unavailable: ${err.message}`);
        return false;
    }
}
//# sourceMappingURL=bot-link-code.js.map