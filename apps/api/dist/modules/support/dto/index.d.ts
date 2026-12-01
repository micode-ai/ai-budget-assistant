export declare class SupportContextDto {
    appVersion: string;
    buildSha?: string;
    platform: 'android' | 'ios' | 'web';
    osVersion?: string;
    locale: string;
    tier?: string;
    accountType?: string;
    fromRoute?: string;
}
export declare class SendSupportMessageDto {
    body: string;
    context: SupportContextDto;
}
export declare class UpdateSupportThreadDto {
    autoTranslate: boolean;
}
export declare class SupportThreadQueryDto {
    before?: string;
    limit?: number;
}
export declare class AdminSupportReplyBodyDto {
    body: string;
}
export declare class AdminUpdateSupportThreadBodyDto {
    status?: 'open' | 'closed';
    muted?: boolean;
}
export declare class AdminSupportThreadsQueryDto {
    filter?: 'open' | 'closed' | 'muted';
}
