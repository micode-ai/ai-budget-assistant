"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AI_COST_UNITS_KEY = exports.AI_FEATURE_TYPE_KEY = void 0;
exports.TrackAiUsage = TrackAiUsage;
require("reflect-metadata");
exports.AI_FEATURE_TYPE_KEY = 'aiFeatureType';
exports.AI_COST_UNITS_KEY = 'aiCostUnits';
function TrackAiUsage(featureType, costUnits) {
    return (target, propertyKey, descriptor) => {
        Reflect.defineMetadata(exports.AI_FEATURE_TYPE_KEY, featureType, descriptor.value);
        Reflect.defineMetadata(exports.AI_COST_UNITS_KEY, costUnits, descriptor.value);
        return descriptor;
    };
}
//# sourceMappingURL=track-ai-usage.decorator.js.map