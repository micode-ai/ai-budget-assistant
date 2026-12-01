import { CanActivate, ExecutionContext } from '@nestjs/common';
import { UsageTrackingService } from '../usage-tracking.service';
import { PrismaService } from '../../../database/prisma.service';
import { AdminGateway } from '../../admin/admin.gateway';
export declare class AiUsageGuard implements CanActivate {
    private readonly usage;
    private readonly prisma;
    private readonly adminGateway;
    constructor(usage: UsageTrackingService, prisma: PrismaService, adminGateway: AdminGateway | null);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
