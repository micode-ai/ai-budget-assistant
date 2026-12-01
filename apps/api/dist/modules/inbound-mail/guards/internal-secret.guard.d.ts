import { CanActivate, ExecutionContext, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BlockList } from 'net';
export declare const INBOUND_SECRET_HEADER = "x-inbound-secret";
export declare const DEFAULT_INTERNAL_CIDRS: string[];
export declare function buildInternalBlockList(raw: string | undefined): {
    list: BlockList;
    invalid: string[];
};
export declare class InternalSecretGuard implements CanActivate, OnModuleInit {
    private readonly config;
    private readonly logger;
    private readonly allowed;
    private readonly invalidCidrs;
    constructor(config: ConfigService);
    onModuleInit(): void;
    canActivate(context: ExecutionContext): boolean;
    private secret;
    private peerAllowed;
}
