import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { type RegistrationResponse } from './dto/register.dto';
export declare const DCR_REGISTRATIONS_PER_HOUR = 10;
export declare const DCR_RATE_WINDOW_MS: number;
export declare const DCR_REGISTRATIONS_GLOBAL_PER_HOUR = 300;
export declare const DCR_GLOBAL_KEY = "oauth:dcr:all";
export declare class OAuthRegisterService {
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService);
    register(body: unknown, ip: string): Promise<RegistrationResponse>;
    private countWindow;
}
