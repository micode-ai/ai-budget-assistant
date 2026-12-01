import { PrismaService } from '../../database/prisma.service';
import { GroupBudgetMirrorService } from './group-budget-mirror.service';
export interface MirrorSweepResult {
    scanned: number;
    active: number;
    paused: number;
    failed: number;
}
export declare class GroupBudgetMirrorCron {
    private readonly prisma;
    private readonly mirror;
    private readonly logger;
    constructor(prisma: PrismaService, mirror: GroupBudgetMirrorService);
    handleSweep(): Promise<MirrorSweepResult>;
    run(): Promise<MirrorSweepResult>;
}
