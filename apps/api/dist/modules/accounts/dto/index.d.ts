import type { SettleMethod } from '@budget/shared-types';
export declare class CreateAccountDto {
    name: string;
    type: 'personal' | 'business' | 'shared' | 'investment' | 'trip';
    currencyCode?: string;
    icon?: string;
    tripStartDate?: string;
    tripEndDate?: string;
}
export declare class UpdateAccountDto {
    name?: string;
    currencyCode?: string;
    icon?: string;
    monthAnchorDay?: number | null;
}
export declare class CreateInvitationDto {
    email?: string;
    invitedUserId?: string;
    role?: 'editor' | 'viewer';
    expiresInDays?: number;
}
export declare class AcceptInvitationDto {
    inviteCode: string;
}
export declare class RespondToInvitationDto {
    action: 'accept' | 'decline';
}
export declare class UpdateMemberRoleDto {
    role: 'editor' | 'viewer';
}
export declare class AccountMemberPaymentInfoDto {
    paymentMethod: SettleMethod;
    paymentHandle: string;
}
export declare class SetCategoryFixedDto {
    categoryId: string;
    fixed: boolean;
}
