import type { CorsOptions, CorsOptionsDelegate } from '@nestjs/common/interfaces/external/cors-options.interface';
export declare function isPublicCorsPath(url: string | undefined): boolean;
export declare function isMcpCorsPath(url: string | undefined): boolean;
export declare const PUBLIC_CORS_OPTIONS: CorsOptions;
export declare const MCP_CORS_OPTIONS: CorsOptions;
export declare function buildCorsDelegate(appOptions: CorsOptions): CorsOptionsDelegate<{
    originalUrl?: string;
    url?: string;
}>;
