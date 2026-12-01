import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerStorage } from '@nestjs/throttler';
export declare class RedisThrottlerStorage implements ThrottlerStorage, OnModuleDestroy {
    private readonly redis;
    constructor(configService: ConfigService);
    increment(key: string, ttl: number): Promise<{
        totalHits: number;
        timeToExpire: number;
    }>;
    onModuleDestroy(): Promise<void>;
}
