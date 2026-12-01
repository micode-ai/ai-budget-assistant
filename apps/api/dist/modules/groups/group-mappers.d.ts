import type { Prisma } from '@prisma/client';
import type { GroupExpense, GroupMember, GroupSettlement } from '@budget/shared-types';
type MemberRow = Prisma.ExpenseGroupMemberGetPayload<object>;
type ExpenseRow = Prisma.GroupExpenseGetPayload<object> & {
    shares?: Pick<Prisma.GroupExpenseShareGetPayload<object>, 'memberId' | 'shareValue' | 'shareAmount'>[];
};
export declare const toMember: (m: MemberRow) => GroupMember;
export declare const toExpense: (e: ExpenseRow) => GroupExpense;
export declare const toSettlement: (s: Prisma.GroupSettlementGetPayload<object>) => GroupSettlement;
export {};
