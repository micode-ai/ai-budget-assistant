import { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { AdminGateway } from '../../admin/admin.gateway';
import { type PublicApiErrorBody } from '../public-api-error';
export declare class PublicApiExceptionFilter implements ExceptionFilter {
    private readonly adminGateway?;
    constructor(adminGateway?: (AdminGateway | null) | undefined);
    catch(exception: unknown, host: ArgumentsHost): void;
}
export declare function toPublicError(exception: unknown): {
    status: number;
    body: PublicApiErrorBody;
};
