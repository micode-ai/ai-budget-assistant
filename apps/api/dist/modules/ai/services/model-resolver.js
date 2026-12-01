"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHEAP_MODEL = exports.AI_COST_MULTIPLIER = exports.AI_MAX_TOKENS_MAP = exports.AI_MODEL_MAP = void 0;
exports.resolveAiModel = resolveAiModel;
exports.getAiCostMultiplier = getAiCostMultiplier;
exports.resolveCheapModel = resolveCheapModel;
exports.AI_MODEL_MAP = {
    fast: 'gpt-4o-mini',
    balanced: 'gpt-4o',
    quality: 'gpt-4.1',
};
exports.AI_MAX_TOKENS_MAP = {
    fast: 1500,
    balanced: 2000,
    quality: 3000,
};
exports.AI_COST_MULTIPLIER = {
    fast: 0.75,
    balanced: 1.0,
    quality: 1.5,
};
function resolveAiModel(pref) {
    const key = pref && pref in exports.AI_MODEL_MAP ? pref : 'balanced';
    return {
        model: exports.AI_MODEL_MAP[key],
        maxTokens: exports.AI_MAX_TOKENS_MAP[key],
    };
}
function getAiCostMultiplier(pref) {
    return exports.AI_COST_MULTIPLIER[pref || 'balanced'] ?? 1.0;
}
exports.CHEAP_MODEL = 'gpt-4o-mini';
function resolveCheapModel() {
    return exports.CHEAP_MODEL;
}
//# sourceMappingURL=model-resolver.js.map