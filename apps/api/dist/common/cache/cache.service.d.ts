import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export declare class CacheService implements OnModuleDestroy {
    private readonly configService;
    private readonly redis;
    private readonly logger;
    constructor(configService: ConfigService);
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, value: T, ttlSec: number): Promise<void>;
    setIfAbsent(key: string, ttlSec: number): Promise<boolean>;
    setIfAbsentStrict(key: string, ttlSec: number): Promise<boolean>;
    del(...keys: string[]): Promise<void>;
    getAndDelete<T>(key: string): Promise<T | null>;
    setStrict<T>(key: string, value: T, ttlSec: number): Promise<void>;
    takeOnce<T>(key: string): Promise<T | null>;
    delByPrefix(prefix: string): Promise<void>;
    ping(): Promise<string>;
    incrementWindow(key: string, windowMs: number): Promise<number>;
    incrementWindowWithTtl(key: string, windowMs: number): Promise<{
        hits: number;
        ttlMs: number;
    }>;
    peekWindow(key: string): Promise<number>;
    onModuleDestroy(): Promise<void>;
}
