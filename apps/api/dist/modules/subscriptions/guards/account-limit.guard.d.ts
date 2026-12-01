import { CanActivate, ExecutionContext } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { SubscriptionsService } from '../subscriptions.service';
export declare class AccountLimitGuard implements CanActivate {
    private readonly prisma;
    private readonly subscriptionsService;
    constructor(prisma: PrismaService, subscriptionsService: SubscriptionsService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
