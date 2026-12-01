import { PublicAnalyticsByCategory, PublicAnalyticsByCategoryQueryDto, PublicAnalyticsMonthly, PublicAnalyticsQueryDto, PublicAnalyticsSummary } from '../dto/public-analytics.dto';
import { PublicAnalyticsService } from '../public-analytics.service';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicAnalyticsController {
    private readonly analytics;
    constructor(analytics: PublicAnalyticsService);
    summary(req: PublicApiRequest, q: PublicAnalyticsQueryDto): Promise<PublicAnalyticsSummary>;
    byCategory(req: PublicApiRequest, q: PublicAnalyticsByCategoryQueryDto): Promise<PublicAnalyticsByCategory>;
    monthly(req: PublicApiRequest, q: PublicAnalyticsQueryDto): Promise<PublicAnalyticsMonthly>;
}
