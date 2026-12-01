import { ConfigService } from '@nestjs/config';
import type { CategorizeIncomeSuggestionsResponse } from '@budget/shared-types';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
export declare class CategorizeIncomeSuggestionsService {
    private readonly configService;
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, cache: CacheService);
    suggest(accountId: string): Promise<CategorizeIncomeSuggestionsResponse>;
    private askModel;
}
