import type { AccountMemberPaymentInfoDto } from '@budget/shared-types';
export type { AccountMemberPaymentInfoDto };
export declare class SettleUpPayDto {
    fromUserId: string;
    toUserId: string;
    amount: number;
}
