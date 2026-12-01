import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class AdminGuard implements CanActivate {
    private readonly adminEmails;
    constructor();
    canActivate(context: ExecutionContext): boolean;
}
