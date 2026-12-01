import type { ConfigService } from '@nestjs/config';
import type { OAuthClient } from '@prisma/client';
export declare class InvalidTargetError extends Error {
    constructor(message: string);
}
export declare function publicApiResourceIds(config: ConfigService): string[];
export declare function isPublicApiResource(raw: string, config: ConfigService): boolean;
export declare function parseResourceParam(raw: string | undefined, config: ConfigService): string | null;
export declare function assertResourceMatches(raw: string | undefined, bound: string | null, config: ConfigService): void;
export declare function assertClientResource(client: Pick<OAuthClient, 'source'>, resource: string | null): void;
