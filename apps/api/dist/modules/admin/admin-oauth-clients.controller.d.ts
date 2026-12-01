import { Request } from 'express';
import { AdminService } from './admin.service';
import { AdminOAuthClientsService } from './admin-oauth-clients.service';
import type { UpdateAdminOAuthClientDto } from '@budget/shared-types';
interface AdminRequest extends Request {
    user: {
        id: string;
        email: string;
        name: string;
    };
}
export declare class AdminOAuthClientsController {
    private readonly service;
    private readonly adminService;
    constructor(service: AdminOAuthClientsService, adminService: AdminService);
    list(source?: string, page?: string, limit?: string): Promise<import("@budget/shared-types").AdminOAuthClientPage>;
    update(id: string, body: UpdateAdminOAuthClientDto, req: AdminRequest): Promise<{
        ok: boolean;
    }>;
}
export {};
