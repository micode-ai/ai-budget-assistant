import { CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CacheService } from '../../../common/cache/cache.service';
import { PrismaService } from '../../../database/prisma.service';
import { PublicApiRateLimitService } from '../public-api-rate-limit.service';
export declare class PublicApiAuthGuard implements CanActivate {
    private readonly config;
    private readonly reflector;
    private readonly authorizer;
    constructor(config: ConfigService, prisma: PrismaService, cache: CacheService, rateLimit: PublicApiRateLimitService, reflector: Reflector);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
export declare function readBearer(header: string | string[] | undefined): string | null;
