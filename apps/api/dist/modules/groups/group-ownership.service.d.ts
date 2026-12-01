import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare const MAX_GROUPS_OWNED = 20;
export declare const FORMER_MEMBER_NAME = "Former member";
type Db = Pick<PrismaService, 'expenseGroup' | 'expenseGroupMember' | 'groupMemberEvent' | '$transaction'>;
export type AdoptResult = 'adopted' | 'has_owner' | 'limit' | 'not_eligible';
export declare function isAdoptionEligible(m: {
    userId: string | null;
    removedAt: Date | null;
    createdAt: Date;
    claimedAt?: Date | null;
    linkedAt?: Date | null;
}, orphanedAt: Date | null | undefined): boolean;
export declare function adoptIfOrphaned(db: Db, args: {
    groupId: string;
    userId: string;
    memberId: string;
}): Promise<AdoptResult>;
export declare class GroupOwnershipService {
    private readonly prisma;
    private readonly notifications;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    private notifyNewOwner;
    transfer(groupId: string, actor: {
        memberId: string;
        userId: string;
    }, targetMemberId: string): Promise<void>;
    adopt(groupId: string, memberId: string, userId: string): Promise<void>;
    leavePlatform<T>(userId: string, opts: {
        anonymize: boolean;
    }, then: (tx: any) => Promise<T>): Promise<T>;
    handleOwnerDeparture(userId: string): Promise<{
        transferred: number;
        orphaned: number;
    }>;
    private departure;
    private anonymize;
}
export {};
