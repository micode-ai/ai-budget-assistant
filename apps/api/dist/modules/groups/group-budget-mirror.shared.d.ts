import type { GroupBudgetMirrorPauseReason } from '@budget/shared-types';
import type { CashLeg } from './group-budget-mirror';
export declare const DAY_MS = 86400000;
export declare const isP2002: (e: unknown) => boolean;
export declare const iso: (d: Date) => string;
export declare const MAX_CANDIDATES = 1000;
export declare const CANDIDATE_ORDER: ({
    date: "desc";
    id?: undefined;
} | {
    id: "asc";
    date?: undefined;
})[];
export declare const SUGGESTION_PUSH_COALESCE_SECONDS = 600;
export declare const LINKABLE_EXPENSE: {
    readonly isDeleted: false;
    readonly isDebt: false;
    readonly isDebtRepayment: false;
    readonly isSplitReceivable: false;
    readonly isPlanned: false;
    readonly source: {
        readonly not: "group";
    };
    readonly groupCashLink: {
        readonly is: null;
    };
    readonly splitParticipants: {
        readonly none: {
            readonly cancelledAt: null;
        };
    };
};
export declare const LINKABLE_INCOME: {
    readonly isDeleted: false;
    readonly isDebt: false;
    readonly isDebtRepayment: false;
    readonly isSplitReceivable: false;
    readonly groupCashLink: {
        readonly is: null;
    };
};
export declare const NOT_A_LIVE_RECEIPT_SPLIT: {
    readonly splitParticipants: {
        readonly none: {
            readonly cancelledAt: null;
        };
    };
};
export type Eligibility = {
    ok: true;
    account: {
        id: string;
        currencyCode: string;
        type: string;
        role: string;
    };
} | {
    ok: false;
    reason: GroupBudgetMirrorPauseReason;
};
export interface MirrorMember {
    id: string;
    groupId: string;
    userId: string;
    budgetMirrorFrom: Date;
    budgetAccountId: string;
    budgetCategoryId: string | null;
    group: {
        id: string;
        name: string;
        currencyCode: string;
    };
}
export interface LegData {
    legs: CashLeg[];
    labels: Map<string, string>;
    expenses: Array<{
        id: string;
        description: string;
        date: Date;
        share: number;
        addedByMe: boolean;
        addedByName: string | null;
    }>;
}
