import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { InboundMailAddressResponse, InboundRcptResult } from '@budget/shared-types';
interface ActiveAddress {
    id: string;
    userId: string;
    token: string;
    targetAccountId: string;
    accountTier: number;
}
export declare const tokenCapKeys: (token: string) => {
    hourly: string;
    daily: string;
};
export declare class InboundMailAddressService {
    private readonly prisma;
    private readonly cache;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, config: ConfigService);
    get(userId: string): Promise<InboundMailAddressResponse | null>;
    create(accountId: string, userId: string): Promise<InboundMailAddressResponse>;
    setTarget(userId: string, targetAccountId: string): Promise<InboundMailAddressResponse>;
    rotate(userId: string): Promise<InboundMailAddressResponse>;
    disable(userId: string): Promise<void>;
    checkRcpt(token: string, remoteIp: string): Promise<InboundRcptResult>;
    resolveActive(token: string): Promise<ActiveAddress | null>;
    private recordBadRcpt;
    private requireActive;
    private assertTargetAllowed;
    private freshToken;
    private createWithFreshToken;
    private toResponse;
}
export {};
