import { TelemetryService } from './telemetry.service';
export declare class TelemetryAdminController {
    private readonly service;
    constructor(service: TelemetryService);
    funnel(days?: string, includeInternal?: string, formFactor?: string, platform?: string): Promise<import("@budget/shared-types").TelemetryFunnelResponse>;
}
