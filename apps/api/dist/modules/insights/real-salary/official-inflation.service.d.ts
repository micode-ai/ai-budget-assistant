import { OnApplicationBootstrap } from '@nestjs/common';
import type { CoicopDivision } from '@budget/shared-types';
import { PrismaService } from '../../../database/prisma.service';
import { EurostatClient } from './eurostat.client';
export declare class OfficialInflationService implements OnApplicationBootstrap {
    private readonly prisma;
    private readonly eurostat;
    private readonly logger;
    constructor(prisma: PrismaService, eurostat: EurostatClient);
    onApplicationBootstrap(): void;
    scheduledRefresh(): Promise<void>;
    refresh(): Promise<number>;
    latestFor(country: string): Promise<{
        month: string;
        rates: Partial<Record<CoicopDivision, number>>;
    } | null>;
}
