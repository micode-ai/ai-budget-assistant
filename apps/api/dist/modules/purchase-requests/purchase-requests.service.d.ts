import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import type { CreatePurchaseRequestDto, UpdatePurchaseRequestDto, VotePurchaseRequestDto, PurchaseRequest, ApprovalRule } from '@budget/shared-types';
type VoteRow = {
    vote: string;
    userId: string;
};
type MemberRow = {
    userId: string;
    role: string;
};
export declare class PurchaseRequestsService {
    private readonly prisma;
    private readonly notifications;
    private readonly familyFeed?;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService, familyFeed?: FamilyFeedService | undefined);
    computeDecision(rule: string, votes: VoteRow[], totalMembers: number): 'APPROVED' | 'REJECTED' | null;
    computeDecisionOwnerOnly(votes: VoteRow[], members: MemberRow[]): 'APPROVED' | 'REJECTED' | null;
    update(id: string, accountId: string, userId: string, userRole: string, dto: UpdatePurchaseRequestDto): Promise<PurchaseRequest>;
    create(accountId: string, userId: string, dto: CreatePurchaseRequestDto): Promise<PurchaseRequest>;
    findAll(accountId: string, status?: string): Promise<PurchaseRequest[]>;
    findOne(id: string, accountId: string): Promise<PurchaseRequest>;
    vote(id: string, accountId: string, userId: string, dto: VotePurchaseRequestDto): Promise<PurchaseRequest>;
    convert(id: string, accountId: string, userId: string): Promise<{
        expenseId: string;
    }>;
    markPurchased(id: string, accountId: string, userId: string): Promise<void>;
    cancel(id: string, accountId: string, userId: string, userRole: string): Promise<void>;
    updateApprovalRule(accountId: string, rule: ApprovalRule): Promise<void>;
    getPendingCount(accountId: string): Promise<number>;
    private notifyMembers;
    private t;
    private toResponse;
}
export {};
