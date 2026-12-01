export interface NotificationLogDelegate {
    create(args: {
        data: {
            accountId: string;
            type: string;
            dedupKey: string;
        };
    }): Promise<unknown>;
    findFirst(args: {
        where: {
            accountId: string;
            type: string;
        };
        orderBy: {
            sentAt: 'desc';
        };
        select: {
            sentAt: true;
        };
    }): Promise<{
        sentAt: Date;
    } | null>;
    deleteMany(args: {
        where: {
            sentAt: {
                lt: Date;
            };
        };
    }): Promise<{
        count: number;
    }>;
}
export declare class NotificationDedupLedger {
    private readonly delegate;
    constructor(delegate: NotificationLogDelegate);
    tryRecord(accountId: string, type: string, dedupKey: string): Promise<boolean>;
    withinFloor(accountId: string, type: string, minGapDays: number, now?: Date): Promise<boolean>;
    deleteOlderThan(days: number, now?: Date): Promise<number>;
}
