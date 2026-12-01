import { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { AdminGateway } from '../../modules/admin/admin.gateway';
export declare class SentryExceptionFilter extends BaseExceptionFilter {
    private readonly adminGateway?;
    constructor(adminGateway?: (AdminGateway | null) | undefined);
    catch(exception: unknown, host: ArgumentsHost): void;
}
export declare function asClientHttpException(exception: unknown): unknown;
export declare function isExpectedUnavailable(exception: unknown): boolean;
type ReportedRequest = {
    method?: string;
    url?: string;
    user?: {
        id?: string;
    };
} | undefined;
export declare function reportServerError(exception: unknown, status: number, req: ReportedRequest, adminGateway?: AdminGateway | null): void;
export {};
