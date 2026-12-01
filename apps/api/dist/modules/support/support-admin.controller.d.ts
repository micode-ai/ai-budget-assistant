import type { AdminSupportMessageView, AdminSupportThreadSummary } from '@budget/shared-types';
import { SupportAdminService } from './support-admin.service';
import { AdminSupportReplyBodyDto, AdminSupportThreadsQueryDto, AdminUpdateSupportThreadBodyDto } from './dto';
export declare class SupportAdminController {
    private readonly service;
    constructor(service: SupportAdminService);
    unreadCount(): Promise<{
        total: number;
    }>;
    listThreads(query: AdminSupportThreadsQueryDto): Promise<AdminSupportThreadSummary[]>;
    getThread(id: string): Promise<{
        summary: AdminSupportThreadSummary;
        messages: AdminSupportMessageView[];
    }>;
    reply(id: string, dto: AdminSupportReplyBodyDto): Promise<AdminSupportMessageView>;
    updateThread(id: string, dto: AdminUpdateSupportThreadBodyDto): Promise<AdminSupportThreadSummary>;
    retranslate(id: string): Promise<AdminSupportMessageView>;
}
