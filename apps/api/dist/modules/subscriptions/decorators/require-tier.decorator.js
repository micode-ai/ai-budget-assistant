"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequireTier = exports.REQUIRED_TIER_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.REQUIRED_TIER_KEY = 'requiredSubscriptionTier';
const RequireTier = (tier) => (0, common_1.SetMetadata)(exports.REQUIRED_TIER_KEY, tier);
exports.RequireTier = RequireTier;
//# sourceMappingURL=require-tier.decorator.js.map