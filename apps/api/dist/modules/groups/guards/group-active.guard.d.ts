import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class GroupActiveGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
