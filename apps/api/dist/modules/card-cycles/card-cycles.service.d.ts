import { PrismaService } from '../../database/prisma.service';
import { UpsertCardCycleDto } from './dto';
export interface CardCycleSummary {
    accountId: string;
    currencyCode: string;
    statementDay: number;
    dueDay: number;
    creditLimit: number | null;
    cycleStart: string;
    cycleEnd: string;
    spent: number;
    utilisation: number | null;
    dueDate: string;
    daysToDue: number;
    statementAmount: number | null;
}
export declare function ymd(d: Date): string;
export declare function resolveDue(today: Date, statementDay: number, dueDay: number): {
    due: Date;
    closed: import("../../common/utils/card-cycle").CardCycle;
    closedIsPayable: boolean;
};
export declare class CardCyclesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    spentBetween(accountId: string, currencyCode: string, start: Date, end: Date): Promise<number>;
    buildSummary(setting: {
        accountId: string;
        currencyCode: string;
        statementDay: number;
        dueDay: number;
        creditLimit: unknown;
    }, today?: Date): Promise<CardCycleSummary>;
    list(accountId: string): Promise<CardCycleSummary[]>;
    upsert(accountId: string, _userId: string, dto: UpsertCardCycleDto): Promise<CardCycleSummary>;
    remove(accountId: string): Promise<{
        success: true;
    }>;
}
