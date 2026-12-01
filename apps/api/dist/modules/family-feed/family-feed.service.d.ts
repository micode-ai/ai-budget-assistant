import { PrismaService } from '../../database/prisma.service';
import type { FeedGroup } from '@budget/shared-types';
type RawFeedEvent = {
    id: string;
    userId: string;
    type: string;
    entityId: string;
    metadata: Record<string, unknown>;
    createdAt: Date;
    user: {
        name: string;
    };
    reactions: {
        emoji: string;
        userId: string;
    }[];
};
export declare class FamilyFeedService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    groupEvents(events: RawFeedEvent[], callerUserId: string, prStatusMap?: Map<string, string>): FeedGroup[];
    recordEvent(accountId: string, userId: string, type: string, entityId: string, metadata: {
        amount: number;
        currency: string;
        title?: string;
    }): Promise<void>;
    getFeed(accountId: string, userId: string, limit?: number): Promise<FeedGroup[]>;
    react(accountId: string, userId: string, eventId: string, emoji: string): Promise<void>;
    removeReaction(accountId: string, userId: string, eventId: string): Promise<void>;
    pruneOldEvents(): Promise<void>;
    private buildReactions;
}
export {};
