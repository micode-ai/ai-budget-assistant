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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatActionRecorderService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../../database/prisma.service");
let ChatActionRecorderService = class ChatActionRecorderService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async resolveConversationId(userId, accountId, conversationId, title) {
        if (conversationId) {
            const existing = await this.prisma.chatConversation.findFirst({
                where: { id: conversationId, userId, accountId },
                select: { id: true },
            });
            if (existing)
                return existing.id;
        }
        const created = await this.prisma.chatConversation.create({
            data: { userId, accountId: accountId ?? null, isShared: false, title },
        });
        return created.id;
    }
    buildDisplaySummary(actionType, resultData) {
        const kind = actionType === 'create_expense' ? 'expense' : 'income';
        const amountPart = `${resultData.amount} ${resultData.currencyCode}`;
        const descPart = resultData.description ? ` — ${resultData.description}` : '';
        const catPart = resultData.category ? ` [${resultData.category}]` : '';
        return `${kind} ${amountPart}${descPart}${catPart}`;
    }
    async recordExternalWrite(params) {
        const { userId, accountId, conversationId, actionType, resultData } = params;
        const title = (resultData.description?.trim() || (actionType === 'create_expense' ? 'Expense' : 'Income')).slice(0, 100);
        const targetConversationId = await this.resolveConversationId(userId, accountId, conversationId, title);
        const displaySummary = this.buildDisplaySummary(actionType, resultData);
        const asRecord = resultData;
        const result = { actionType, success: true, data: asRecord };
        const content = {
            id: (0, crypto_1.randomUUID)(),
            actionType,
            data: resultData,
            displaySummary,
            status: 'executed',
            result,
        };
        await this.prisma.chatMessage.create({
            data: {
                conversationId: targetConversationId,
                role: 'action_executed',
                content: JSON.stringify(content),
                mentionedUserIds: [],
            },
        });
        return targetConversationId;
    }
};
exports.ChatActionRecorderService = ChatActionRecorderService;
exports.ChatActionRecorderService = ChatActionRecorderService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ChatActionRecorderService);
//# sourceMappingURL=chat-action-recorder.service.js.map