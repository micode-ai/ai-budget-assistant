import type { SupportMessageView, SupportThreadView } from '@budget/shared-types';
import type { AuthenticatedRequest } from '../../common/types';
import { SupportService } from './support.service';
import { SendSupportMessageDto, SupportThreadQueryDto, UpdateSupportThreadDto } from './dto';
export declare class SupportController {
    private readonly service;
    constructor(service: SupportService);
    getThread(req: AuthenticatedRequest, query: SupportThreadQueryDto): Promise<SupportThreadView>;
    send(req: AuthenticatedRequest, dto: SendSupportMessageDto): Promise<SupportMessageView>;
    markRead(req: AuthenticatedRequest): Promise<void>;
    update(req: AuthenticatedRequest, dto: UpdateSupportThreadDto): Promise<void>;
}
