import type { ConfigService } from '@nestjs/config';
import type { PublicApiAuthorizer } from '../public-api/public-api-authorizer.service';
import { type PublicApiErrorBody } from '../public-api/public-api-error';
export declare function mcpResourceMetadataUrl(config: ConfigService): string;
export declare function mcpChallenge(config: ConfigService, tokenSent: boolean): string;
export type McpAuthResult = {
    ok: true;
    bearer: string;
} | {
    ok: false;
    status: 401;
    wwwAuthenticate: string;
    body: PublicApiErrorBody;
};
export declare function authenticateMcp(authorizer: Pick<PublicApiAuthorizer, 'authorize'>, config: ConfigService, authorization: string | string[] | undefined): Promise<McpAuthResult>;
