import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AccountsService } from './accounts.service';
import { CreateInvitationDto } from './dto';
import { Account, AccountMember, AccountInvitation } from '@prisma/client';
export declare class AccountInvitationsService {
    private readonly prisma;
    private readonly accountsService;
    private readonly mailService;
    private readonly notificationsService;
    private readonly logger;
    constructor(prisma: PrismaService, accountsService: AccountsService, mailService: MailService, notificationsService: NotificationsService);
    createInvitation(accountId: string, userId: string, dto: CreateInvitationDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        status: import(".prisma/client").$Enums.InvitationStatus;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        inviteCode: string;
        expiresAt: Date;
        invitedUserId: string | null;
        invitedBy: string;
        invitedEmail: string | null;
        acceptedBy: string | null;
    }>;
    getInvitations(accountId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        status: import(".prisma/client").$Enums.InvitationStatus;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        inviteCode: string;
        expiresAt: Date;
        invitedUserId: string | null;
        invitedBy: string;
        invitedEmail: string | null;
        acceptedBy: string | null;
    }[]>;
    getMyInvitations(userId: string): Promise<{
        id: string;
        accountId: string;
        accountName: string;
        accountType: import(".prisma/client").$Enums.AccountType;
        inviterName: string;
        role: import(".prisma/client").$Enums.AccountRole;
        createdAt: Date;
    }[]>;
    cancelInvitation(accountId: string, invitationId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        status: import(".prisma/client").$Enums.InvitationStatus;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        inviteCode: string;
        expiresAt: Date;
        invitedUserId: string | null;
        invitedBy: string;
        invitedEmail: string | null;
        acceptedBy: string | null;
    }>;
    acceptInvitation(userId: string, inviteCode: string): Promise<{
        member: {
            id: string;
            paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
            paymentHandle: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            accountId: string;
            role: import(".prisma/client").$Enums.AccountRole;
            joinedAt: Date;
        };
        account: {
            type: import(".prisma/client").$Enums.AccountType;
            id: string;
            name: string;
            currencyCode: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            ownerId: string;
            icon: string | null;
            encryptionEnabled: boolean;
            encryptionTier: number;
            keyRotationNeeded: boolean;
            purchaseApprovalRule: import(".prisma/client").$Enums.ApprovalRule;
            monthAnchorDay: number | null;
            fixedCategoryIds: string[];
            aiImportConsentAt: Date | null;
            tripStartDate: Date | null;
            tripEndDate: Date | null;
            tripStatus: import(".prisma/client").$Enums.TripStatus | null;
        };
    }>;
    respondToInvitation(invitationId: string, userId: string, action: 'accept' | 'decline'): Promise<{
        member: AccountMember;
        account: Account | null;
    } | AccountInvitation>;
    declineInvitation(userId: string, inviteCode: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        status: import(".prisma/client").$Enums.InvitationStatus;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        inviteCode: string;
        expiresAt: Date;
        invitedUserId: string | null;
        invitedBy: string;
        invitedEmail: string | null;
        acceptedBy: string | null;
    }>;
}
