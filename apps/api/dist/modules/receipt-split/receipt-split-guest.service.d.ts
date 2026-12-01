import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FlagSplitItemDto } from './dto';
export interface GuestExpenseView {
    merchant: string | null;
    date: Date;
    userId: string;
    paidByUserId: string | null;
    accountId: string;
    items: {
        id: string;
        description: string | null;
        totalPrice: unknown;
    }[];
}
export interface GuestParticipantRow {
    id: string;
    expenseId: string;
    name: string;
    amount: unknown;
    currencyCode: string;
    itemIds: unknown;
    itemShareBp?: unknown;
    openedAt: Date | null;
    claimedAt: Date | null;
    settledAt: Date | null;
    cancelledAt: Date | null;
    expiresAt: Date;
    expense: GuestExpenseView | null;
}
export interface ResolvedPaymentMethod {
    method: string;
    handle: string;
}
export interface ResolvedPayer {
    name: string;
    methods: ResolvedPaymentMethod[];
}
export interface GuestPageData {
    payer: ResolvedPayer;
    claimantsByItem: Map<string, number>;
    hasReceipt: boolean;
    flaggedKeys: Set<string | null>;
}
export declare class ReceiptSplitGuestService {
    private readonly prisma;
    private readonly notificationsService;
    constructor(prisma: PrismaService, notificationsService: NotificationsService);
    findUsableParticipant(token: string): Promise<GuestParticipantRow | null>;
    hasReceiptImage(expenseId: string): Promise<boolean>;
    countClaimantsByItem(expenseId: string): Promise<Map<string, number>>;
    getActiveFlagsForParticipant(participantId: string): Promise<Set<string | null>>;
    findUsableGroupAnchor(groupToken: string): Promise<{
        id: string;
        expenseId: string;
    } | null>;
    resolvePayer(expense: {
        accountId: string;
        userId: string;
        paidByUserId: string | null;
    }): Promise<ResolvedPayer>;
    loadPageData(participant: GuestParticipantRow): Promise<GuestPageData>;
    markOpened(participant: {
        id: string;
        openedAt: Date | null;
    }): Promise<void>;
    getGroupPicker(anchor: {
        expenseId: string;
    }): Promise<{
        merchant: string | null;
        siblings: {
            seq: number;
            name: string;
        }[];
    }>;
    findGroupSibling(anchor: {
        expenseId: string;
    }, seq: number): Promise<{
        name: string;
        token: string;
    } | null>;
    findReceiptFile(token: string): Promise<{
        buffer: Buffer;
        contentType: string;
    } | null>;
    claimPaid(participant: GuestParticipantRow): Promise<Date | null>;
    flagItem(participant: GuestParticipantRow, dto: FlagSplitItemDto): Promise<void>;
}
