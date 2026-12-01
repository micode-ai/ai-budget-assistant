import { CanActivate } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export declare class PublicApiEnabledGuard implements CanActivate {
    private readonly config;
    constructor(config: ConfigService);
    canActivate(): boolean;
}
