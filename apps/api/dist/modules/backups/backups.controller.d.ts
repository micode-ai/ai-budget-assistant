import type { Response } from 'express';
import { BackupsService } from './backups.service';
import { AuthenticatedRequest } from '../../common/types';
import { RestoreBackupDto } from './dto';
export declare class BackupsController {
    private readonly backupsService;
    constructor(backupsService: BackupsService);
    exportBackup(req: AuthenticatedRequest, res: Response): Promise<void>;
    restoreBackup(req: AuthenticatedRequest, dto: RestoreBackupDto): Promise<{
        restoredCounts: Record<string, number>;
        skippedCounts: Record<string, number>;
        errors: string[];
    }>;
    getHistory(req: AuthenticatedRequest): Promise<{
        createdAt: string;
        id: string;
        encrypted: boolean;
        version: number;
        fileSize: number;
        entityCounts: import("@prisma/client/runtime/library").JsonValue;
    }[]>;
}
