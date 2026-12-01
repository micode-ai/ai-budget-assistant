import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { AdminOAuthClientPage, UpdateAdminOAuthClientDto } from '@budget/shared-types';
export declare const ADMIN_OAUTH_CLIENTS_DEFAULT_LIMIT = 50;
export declare const ADMIN_OAUTH_CLIENTS_MAX_LIMIT = 200;
export declare class AdminOAuthClientsService {
    private readonly prisma;
    private readonly cache;
    constructor(prisma: PrismaService, cache: CacheService);
    list(source?: string, page?: string | number, limit?: string | number): Promise<AdminOAuthClientPage>;
    update(id: string, dto: UpdateAdminOAuthClientDto): Promise<Record<string, unknown>>;
}
