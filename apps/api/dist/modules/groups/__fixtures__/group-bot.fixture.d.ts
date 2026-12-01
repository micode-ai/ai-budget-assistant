import { GroupBotService } from '../group-bot.service';
export interface FakeGroup {
    id: string;
    name: string;
    emoji: string | null;
    currencyCode: string;
    status: 'active' | 'archived';
    updatedAt: Date;
}
export interface FakeMember {
    id: string;
    groupId: string;
    userId: string | null;
    removedAt: Date | null;
    createdAt: Date;
}
export interface FakeExpense {
    groupId: string;
    memberId: string;
    dto: any;
    amount: number;
}
export declare function makeGroupBotWorld(): {
    service: GroupBotService;
    counters: Map<string, number>;
    draftKeys: () => string[];
    groups: FakeGroup[];
    members: FakeMember[];
    expenses: FakeExpense[];
    cacheStore: Map<string, unknown>;
    rates: Record<string, number>;
    addGroup: (g: Partial<FakeGroup> & {
        name: string;
    }, memberUserIds: (string | null)[]) => FakeGroup;
    groupsService: {
        fxPreview: (groupId: string, currency: string) => Promise<{
            groupCurrency: string;
            currencyCode: string;
            rate: number;
        }>;
        createExpense: (groupId: string, memberId: string, dto: any) => Promise<{}>;
    };
};
export declare function draftIdOf(callbackId: string): string;
