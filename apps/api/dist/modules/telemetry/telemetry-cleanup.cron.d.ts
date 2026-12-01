import { PrismaService } from '../../database/prisma.service';
export declare class TelemetryCleanupCron {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    handleCron(): Promise<void>;
    prune(): Promise<number>;
    pruneClientErrors(): Promise<number>;
}
