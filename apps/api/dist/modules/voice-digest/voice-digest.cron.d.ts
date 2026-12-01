import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { VoiceDigestService } from './voice-digest.service';
export declare class VoiceDigestCron {
    private readonly prisma;
    private readonly cache;
    private readonly service;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, service: VoiceDigestService);
    run(now?: Date): Promise<number>;
}
