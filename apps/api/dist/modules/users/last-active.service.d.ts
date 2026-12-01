import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { ClientInfo } from './client-info.util';
export declare const lastActiveKey: (userId: string) => string;
export declare const LAST_ACTIVE_THROTTLE_SEC = 900;
export declare class LastActiveService {
    private readonly prisma;
    private readonly cache;
    constructor(prisma: PrismaService, cache: CacheService);
    touch(userId: string, client?: ClientInfo | null): Promise<void>;
}
