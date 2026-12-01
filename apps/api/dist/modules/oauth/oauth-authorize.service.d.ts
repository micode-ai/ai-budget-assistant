import { ConfigService } from '@nestjs/config';
import type { AccountRole, AccountType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { MailService } from '../mail/mail.service';
import { OAuthClientsService } from './oauth-clients.service';
import { OAuthGrantsService } from './oauth-grants.service';
import { type PublicScope } from './oauth-scopes';
import type { AuthorizeApproveDto, AuthorizePreviewQueryDto } from './dto/authorize.dto';
export declare const CONNECTED_APPS_URL = "https://app.ai-budget.pl/settings/connected-apps";
export type AuthorizeErrorCode = 'invalid_request' | 'invalid_client' | 'invalid_redirect_uri' | 'invalid_scope' | 'invalid_target' | 'unsupported_response_type';
export interface AuthorizePreviewAccount {
    id: string;
    name: string;
    type: AccountType;
    role: AccountRole;
    selectable: boolean;
    reason: 'viewer' | 'encrypted' | null;
    readOnly: boolean;
    connected: boolean;
}
export interface AuthorizePreview {
    app: {
        name: string;
        logoUrl: string | null;
        homepageUrl: string | null;
        privacyPolicyUrl: string | null;
        isVerified: boolean;
        developerName: string | null;
        registeredByAssistant: boolean;
        redirectHost: string | null;
    };
    scopes: PublicScope[];
    accounts: AuthorizePreviewAccount[];
}
export declare function redirectHostOf(uri: string): string | null;
export declare class OAuthAuthorizeService {
    private readonly prisma;
    private readonly clients;
    private readonly grants;
    private readonly cache;
    private readonly mail;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, clients: OAuthClientsService, grants: OAuthGrantsService, cache: CacheService, mail: MailService, config: ConfigService);
    preview(userId: string, q: AuthorizePreviewQueryDto): Promise<AuthorizePreview>;
    approve(userId: string, dto: AuthorizeApproveDto): Promise<{
        redirectTo: string;
    }>;
    private validate;
    private validateClientAndRedirect;
    private notifyConnected;
}
