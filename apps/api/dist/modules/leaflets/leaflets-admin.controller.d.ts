import type { AdminLeafletDetail, AdminLeafletItem, AdminLeafletPublishResult, AdminLeafletStats, AdminLeafletSummary } from '@budget/shared-types';
import { AuthenticatedRequest } from '../../common/types';
import { LeafletsAdminService } from './leaflets-admin.service';
export declare class LeafletsAdminController {
    private readonly service;
    constructor(service: LeafletsAdminService);
    upload(req: AuthenticatedRequest, files: Express.Multer.File[]): Promise<{
        id: string;
    }>;
    list(): Promise<AdminLeafletSummary[]>;
    stats(days?: string): Promise<AdminLeafletStats>;
    findOne(id: string): Promise<AdminLeafletDetail>;
    recipients(id: string): Promise<{
        users: number;
    }>;
    updateLeaflet(id: string, body: unknown): Promise<AdminLeafletDetail>;
    updateItem(id: string, itemId: string, body: unknown): Promise<AdminLeafletItem>;
    deleteItem(id: string, itemId: string): Promise<void>;
    publish(req: AuthenticatedRequest, id: string): Promise<AdminLeafletPublishResult>;
    unpublish(id: string): Promise<AdminLeafletDetail>;
}
