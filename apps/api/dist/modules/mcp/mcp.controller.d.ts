import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { PublicAnalyticsService } from '../public-api/public-analytics.service';
import { PublicApiAuthorizer } from '../public-api/public-api-authorizer.service';
export declare class McpController {
    private readonly config;
    private readonly authorizer;
    private readonly prisma;
    private readonly budgets;
    private readonly analytics;
    private readonly logger;
    constructor(config: ConfigService, authorizer: PublicApiAuthorizer, prisma: PrismaService, budgets: BudgetsService, analytics: PublicAnalyticsService);
    handle(req: Request, res: Response): Promise<void>;
    get(res: Response): void;
    remove(res: Response): void;
}
