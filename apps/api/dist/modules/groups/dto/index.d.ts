import type { CreateGroupDto as ICreateGroupDto, JoinGroupDto as IJoinGroupDto, UpdateGroupDto as IUpdateGroupDto, UpdateGroupMemberDto as IUpdateGroupMemberDto, CreateGroupExpenseDto as ICreateGroupExpenseDto, UpdateGroupExpenseDto as IUpdateGroupExpenseDto, CreateGroupSettlementDto as ICreateGroupSettlementDto } from '@budget/shared-types';
export declare const SHARE_TYPES: readonly ["equal", "exact", "percentage", "shares"];
export declare const SETTLE_METHODS: readonly ["blik", "revolut", "paypal", "cash", "other"];
export declare class CreateGroupDto implements ICreateGroupDto {
    name: string;
    emoji?: string;
    currencyCode: string;
    myDisplayName?: string;
    memberNames?: string[];
}
export declare class JoinGroupDto implements IJoinGroupDto {
    guestToken: string;
    memberId?: string;
    displayName?: string;
}
export declare class UpdateGroupDto implements IUpdateGroupDto {
    name?: string;
    emoji?: string | null;
    guestAccess?: boolean;
    currencyCode?: string;
}
export declare class ArchiveGroupDto {
    force?: boolean;
}
export declare class AddGroupMemberDto {
    displayName: string;
}
export declare class UpdateGroupMemberDto implements IUpdateGroupMemberDto {
    displayName?: string;
    paymentMethod?: (typeof SETTLE_METHODS)[number] | null;
    paymentHandle?: string | null;
}
export declare class GroupExpenseShareInputDto {
    memberId: string;
    value?: number;
}
export declare class GroupExpenseItemInputDto {
    id?: string;
    name: string;
    totalPrice: number;
    lineDiscount?: number;
}
export declare class CreateGroupExpenseDto implements ICreateGroupExpenseDto {
    clientRequestId: string;
    description: string;
    amount: number;
    date: string;
    paidByMemberId: string;
    splitType?: (typeof SHARE_TYPES)[number];
    shares?: GroupExpenseShareInputDto[];
    items?: GroupExpenseItemInputDto[];
    discountAmount?: number;
    currencyCode?: string;
    fxRate?: number;
}
export declare class UpdateGroupExpenseDto implements IUpdateGroupExpenseDto {
    description?: string;
    amount?: number;
    date?: string;
    paidByMemberId?: string;
    splitType?: (typeof SHARE_TYPES)[number];
    shares?: GroupExpenseShareInputDto[];
    currencyCode?: string;
    fxRate?: number;
    items?: GroupExpenseItemInputDto[];
    discountAmount?: number | null;
}
export declare class SetMyGroupClaimsDto {
    itemIds: string[];
}
export declare class GroupClaimEntryDto {
    memberId: string;
    itemIds: string[];
    shareBp?: Record<string, number>;
}
export declare class SetGroupClaimsDto {
    claims: GroupClaimEntryDto[];
}
export declare class CloseGroupClaimsDto {
    reopen?: boolean;
}
export declare class CreateGroupSettlementDto implements ICreateGroupSettlementDto {
    clientRequestId: string;
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    method?: (typeof SETTLE_METHODS)[number];
    ledgerVersion: number;
}
export declare class GroupActivityQueryDto {
    before?: string;
    limit?: number;
}
export declare class GroupFxPreviewQueryDto {
    currency: string;
}
export declare class LinkGuestDto {
    code: string;
    merge?: boolean;
}
export declare class MergeGroupMemberDto {
    intoMemberId: string;
}
export declare class TransferGroupOwnerDto {
    memberId: string;
}
export declare class SetGroupBudgetMirrorDto {
    accountId: string;
    categoryId?: string | null;
}
export declare class CreateGroupCashLinkDto {
    kind: 'payer_expense' | 'settlement_out' | 'settlement_in';
    groupExpenseId?: string;
    settlementId?: string;
    expenseId?: string;
    incomeId?: string;
}
