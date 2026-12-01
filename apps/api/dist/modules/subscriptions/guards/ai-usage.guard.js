"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiUsageGuard = void 0;
const common_1 = require("@nestjs/common");
const usage_tracking_service_1 = require("../usage-tracking.service");
const track_ai_usage_decorator_1 = require("../decorators/track-ai-usage.decorator");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("../../ai/services/model-resolver");
const admin_gateway_1 = require("../../admin/admin.gateway");
let AiUsageGuard = class AiUsageGuard {
    constructor(usage, prisma, adminGateway) {
        this.usage = usage;
        this.prisma = prisma;
        this.adminGateway = adminGateway;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.id;
        if (!userId)
            throw new common_1.UnauthorizedException();
        const handler = context.getHandler();
        const featureType = Reflect.getMetadata(track_ai_usage_decorator_1.AI_FEATURE_TYPE_KEY, handler) || 'unknown';
        const baseCost = Reflect.getMetadata(track_ai_usage_decorator_1.AI_COST_UNITS_KEY, handler) || 1.0;
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { aiModel: true },
        });
        const adjustedCost = baseCost * (0, model_resolver_1.getAiCostMultiplier)(user?.aiModel);
        const accountId = request.accountId;
        await this.usage.trackAiUsage(userId, featureType, adjustedCost, accountId);
        this.adminGateway?.emitAiRequest({
            userId,
            featureType,
            costUnits: adjustedCost,
            timestamp: new Date().toISOString(),
        });
        return true;
    }
};
exports.AiUsageGuard = AiUsageGuard;
exports.AiUsageGuard = AiUsageGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Optional)()),
    __param(2, (0, common_1.Inject)((0, common_1.forwardRef)(() => admin_gateway_1.AdminGateway))),
    __metadata("design:paramtypes", [usage_tracking_service_1.UsageTrackingService,
        prisma_service_1.PrismaService, Object])
], AiUsageGuard);
//# sourceMappingURL=ai-usage.guard.js.map