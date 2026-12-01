import { ImportBatchesService } from './import-batches.service';
import { ImportReportService } from './import-report.service';
import type { AuthenticatedRequest } from '../../common/types';
export declare class ImportBatchesController {
    private readonly service;
    private readonly reportService;
    constructor(service: ImportBatchesService, reportService: ImportReportService);
    list(req: AuthenticatedRequest): Promise<import("@budget/shared-types").ImportBatchListResponse>;
    report(req: AuthenticatedRequest, id: string): Promise<import("@budget/shared-types").ImportReportResponse>;
    rollback(req: AuthenticatedRequest, id: string): Promise<import("@budget/shared-types").RollbackImportBatchResponse>;
}
