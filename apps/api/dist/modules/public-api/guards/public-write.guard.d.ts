import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class PublicWriteGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
