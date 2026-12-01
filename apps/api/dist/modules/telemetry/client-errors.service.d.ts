import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { TelegramService } from '../telegram/telegram.service';
import { ReportClientErrorDto } from './dto';
export declare const CLIENT_ERROR_ALERT_TTL_SEC: number;
export declare class ClientErrorsService {
    private readonly prisma;
    private readonly cache;
    private readonly telegram;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, telegram: TelegramService);
    report(userId: string, dto: ReportClientErrorDto): Promise<void>;
    alertIfNew(row: {
        userId: string;
        platform: string;
        appVersion: string;
        message: string;
        stack: string;
        fatal: boolean;
        fingerprint: string;
    }): Promise<void>;
}
