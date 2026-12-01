import { ImportWiseService } from './import-wise.service';
import { WiseImportCommitDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class ImportWiseController {
    private readonly service;
    constructor(service: ImportWiseService);
    preview(req: AuthenticatedRequest, file: Express.Multer.File): Promise<import("@budget/shared-types").WiseImportPreviewResponse>;
    commit(req: AuthenticatedRequest, dto: WiseImportCommitDto): Promise<import("@budget/shared-types").WiseImportCommitResponse>;
}
