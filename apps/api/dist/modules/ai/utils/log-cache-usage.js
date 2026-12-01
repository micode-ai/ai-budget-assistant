"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logCacheUsage = logCacheUsage;
function logCacheUsage(logger, label, usage) {
    if (!usage)
        return;
    const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
    const total = usage.prompt_tokens ?? 0;
    const ratio = total > 0 ? (cached / total).toFixed(2) : '0.00';
    logger.log(`[ai/${label}] prompt_tokens=${total} cached_tokens=${cached} hit_ratio=${ratio}`);
}
//# sourceMappingURL=log-cache-usage.js.map