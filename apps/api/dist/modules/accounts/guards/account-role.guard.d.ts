import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountsService } from '../accounts.service';
import type { AccountRole } from '../../../common/types';
export declare class ViewerBlockGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
export declare const REQUIRED_ROLE_KEY = "requiredAccountRole";
export declare const RequireRole: (role: AccountRole) => import("@nestjs/common").CustomDecorator<string>;
export declare class AccountRoleGuard implements CanActivate {
    private readonly reflector;
    private readonly accountsService;
    constructor(reflector: Reflector, accountsService: AccountsService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
