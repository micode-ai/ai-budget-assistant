import { AccountsService } from './accounts.service';
import { AccountInvitationsService } from './account-invitations.service';
import { AccountMembersService } from './account-members.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { CreateAccountDto, UpdateAccountDto, CreateInvitationDto, AcceptInvitationDto, RespondToInvitationDto, UpdateMemberRoleDto, AccountMemberPaymentInfoDto, SetCategoryFixedDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class AccountsController {
    private readonly accountsService;
    private readonly invitationsService;
    private readonly membersService;
    private readonly subscriptionsService;
    constructor(accountsService: AccountsService, invitationsService: AccountInvitationsService, membersService: AccountMembersService, subscriptionsService: UsageTrackingService);
    create(req: AuthenticatedRequest, dto: CreateAccountDto): Promise<{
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
    }>;
    findAll(req: AuthenticatedRequest): Promise<{
        myRole: import(".prisma/client").$Enums.AccountRole;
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
    }[]>;
    findOne(req: AuthenticatedRequest, id: string): Promise<{
        myRole: import(".prisma/client").$Enums.AccountRole;
        members: ({
            user: {
                id: string;
                name: string;
                email: string;
            };
        } & {
            id: string;
            paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
            paymentHandle: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            accountId: string;
            role: import(".prisma/client").$Enums.AccountRole;
            joinedAt: Date;
        })[];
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
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateAccountDto): Promise<{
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
    }>;
    setCategoryFixed(req: AuthenticatedRequest, id: string, dto: SetCategoryFixedDto): Promise<{
        fixedCategoryIds: string[];
    }>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    createInvitation(req: AuthenticatedRequest, id: string, dto: CreateInvitationDto): Promise<{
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
    getInvitations(req: AuthenticatedRequest, id: string): Promise<{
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
    getMyInvitations(req: AuthenticatedRequest): Promise<{
        id: string;
        accountId: string;
        accountName: string;
        accountType: import(".prisma/client").$Enums.AccountType;
        inviterName: string;
        role: import(".prisma/client").$Enums.AccountRole;
        createdAt: Date;
    }[]>;
    respondToInvitation(req: AuthenticatedRequest, id: string, dto: RespondToInvitationDto): Promise<{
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
    } | {
        member: import(".prisma/client").AccountMember;
        account: import(".prisma/client").Account | null;
    }>;
    cancelInvitation(req: AuthenticatedRequest, id: string, invitationId: string): Promise<{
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
    acceptInvitation(req: AuthenticatedRequest, dto: AcceptInvitationDto): Promise<{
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
    declineInvitation(req: AuthenticatedRequest, dto: AcceptInvitationDto): Promise<{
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
    getMembers(req: AuthenticatedRequest, id: string): Promise<({
        user: {
            id: string;
            name: string;
            email: string;
        };
    } & {
        id: string;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        joinedAt: Date;
    })[]>;
    updatePaymentInfo(req: AuthenticatedRequest, id: string, dto: AccountMemberPaymentInfoDto): Promise<{
        paymentMethod: import("@budget/shared-types").SettleMethod;
        paymentHandle: string;
    }>;
    updateMemberRole(req: AuthenticatedRequest, id: string, memberId: string, dto: UpdateMemberRoleDto): Promise<{
        user: {
            id: string;
            name: string;
            email: string;
        };
    } & {
        id: string;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        joinedAt: Date;
    }>;
    removeMember(req: AuthenticatedRequest, id: string, memberId: string): Promise<{
        success: boolean;
    }>;
    leaveAccount(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    archiveTrip(req: AuthenticatedRequest, id: string, body: {
        force?: boolean;
    }): Promise<{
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
    }>;
}
