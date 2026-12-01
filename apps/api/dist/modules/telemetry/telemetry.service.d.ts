import { PrismaService } from '../../database/prisma.service';
import { IngestTelemetryDto } from './dto';
import { FormFactor, TelemetryPlatform } from './telemetry.validator';
import type { TelemetryFunnelResponse } from '@budget/shared-types';
declare const MAX_FUNNEL_ROWS = 200000;
export interface FunnelOptions {
    includeInternal?: boolean;
    maxRows?: number;
    formFactor?: FormFactor;
    platform?: TelemetryPlatform;
}
export declare function parseFormFactor(value: unknown): FormFactor | undefined;
export declare function parsePlatform(value: unknown): TelemetryPlatform | undefined;
export { MAX_FUNNEL_ROWS };
export declare class TelemetryService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    ingest(userId: string, dto: IngestTelemetryDto): Promise<{
        accepted: number;
    }>;
    getFunnel(days: number, { includeInternal, maxRows, formFactor, platform }?: FunnelOptions): Promise<TelemetryFunnelResponse>;
    private internalUserIds;
}
