import { AuthenticatedRequest } from '../../common/types';
import { AllAccountsService } from './all-accounts.service';
import { ConsolidatedReportService } from './consolidated-report.service';
import { ConsolidatedReportBody } from './dto/consolidated-report.dto';
export declare function parsePeriod(start?: string, end?: string): {
    start: string;
    end: string;
};
export declare function parseIdList(v?: string): string[];
export declare class AllAccountsController {
    private readonly service;
    private readonly reportService;
    constructor(service: AllAccountsService, reportService: ConsolidatedReportService);
    report(req: AuthenticatedRequest, body: ConsolidatedReportBody): Promise<{
        reportId: string;
        status: "completed";
        downloadUrl: string;
        fileName: string;
        fileSize: number;
    }>;
    analytics(req: AuthenticatedRequest, start?: string, end?: string, exclude?: string): Promise<import("@budget/shared-types").AllAccountsAnalyticsResponse>;
}
