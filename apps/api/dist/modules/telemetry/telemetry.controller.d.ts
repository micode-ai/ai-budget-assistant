import { AuthenticatedRequest } from '../../common/types';
import { TelemetryService } from './telemetry.service';
import { ClientErrorsService } from './client-errors.service';
import { IngestTelemetryDto, ReportClientErrorDto } from './dto';
export declare class TelemetryController {
    private readonly service;
    private readonly clientErrors;
    constructor(service: TelemetryService, clientErrors: ClientErrorsService);
    ingest(req: AuthenticatedRequest, dto: IngestTelemetryDto): Promise<void>;
    reportClientError(req: AuthenticatedRequest, dto: ReportClientErrorDto): Promise<void>;
}
