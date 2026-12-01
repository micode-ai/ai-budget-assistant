"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logFireAndForget = logFireAndForget;
function logFireAndForget(logger, context) {
    return (err) => {
        const message = err instanceof Error ? err.message : String(err);
        logger.warn(`${context} failed: ${message}`);
    };
}
//# sourceMappingURL=fire-and-forget.js.map