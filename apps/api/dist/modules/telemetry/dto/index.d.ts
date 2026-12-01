export declare class IngestTelemetryDto {
    platform: string;
    sessionId: string;
    events: unknown[];
}
export declare class ReportClientErrorDto {
    platform: string;
    appVersion: string;
    message: string;
    stack?: string;
    componentStack?: string;
    route?: string;
    fatal: boolean;
    locale?: string;
}
