import { PrismaService } from '../../database/prisma.service';
import type { AdminGroupMetricsResponse } from '@budget/shared-types';
export declare class AdminGroupMetricsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getGroupMetrics(days: number): Promise<AdminGroupMetricsResponse>;
}
