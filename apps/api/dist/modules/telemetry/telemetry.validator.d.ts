export type TelemetryEventName = 'session_start' | 'screen_view' | 'action';
export interface CleanEvent {
    name: TelemetryEventName;
    screen: string | null;
    props: Record<string, string | number> | null;
}
export declare const MAX_EVENTS_PER_BATCH = 40;
export declare const FUNNEL_STATUSES: readonly ["started", "completed", "failed", "abandoned"];
export type FunnelStatus = (typeof FUNNEL_STATUSES)[number];
export declare const FORM_FACTORS: readonly ["phone", "tablet", "desktop"];
export type FormFactor = (typeof FORM_FACTORS)[number];
export declare const TELEMETRY_PLATFORMS: readonly ["web", "android", "ios"];
export type TelemetryPlatform = (typeof TELEMETRY_PLATFORMS)[number];
export declare const DISPLAYS: readonly ["standalone", "browser", "app"];
export declare function isSafeScreen(value: unknown): value is string;
export declare function sanitizeEvents(raw: unknown): CleanEvent[];
