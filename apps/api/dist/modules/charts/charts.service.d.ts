import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { ChartDataService } from './chart-data.service';
import { ChartRenderService } from './chart-render.service';
import type { ChartRefusal, ChartRequest, ChartType } from './chart-types';
export declare function cachePeriod(req: ChartRequest): string;
export declare const CHART_TIER: Record<ChartType, 'free' | 'pro'>;
export type ChartOutcome = {
    ok: true;
    png: Buffer;
    caption: string;
} | {
    ok: false;
    refusal: ChartRefusal;
};
export declare class ChartsService {
    private readonly prisma;
    private readonly subscriptions;
    private readonly cache;
    private readonly chartData;
    private readonly renderer;
    private readonly logger;
    constructor(prisma: PrismaService, subscriptions: SubscriptionsService, cache: CacheService, chartData: ChartDataService, renderer: ChartRenderService);
    getChart(userId: string, accountId: string, req: ChartRequest): Promise<ChartOutcome>;
}
