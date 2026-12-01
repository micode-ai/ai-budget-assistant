import { ConfigService } from '@nestjs/config';
export declare class OAuthMetadataController {
    private readonly config;
    constructor(config: ConfigService);
    authorizationServer(): {
        issuer: string;
        authorization_endpoint: string;
        token_endpoint: string;
        revocation_endpoint: string;
        registration_endpoint: string;
        scopes_supported: ("expenses:read" | "categories:read" | "incomes:read" | "budgets:read" | "analytics:read")[];
        response_types_supported: string[];
        grant_types_supported: string[];
        code_challenge_methods_supported: string[];
        token_endpoint_auth_methods_supported: string[];
        revocation_endpoint_auth_methods_supported: string[];
    };
    protectedResource(): {
        resource: string;
        authorization_servers: string[];
        scopes_supported: ("expenses:read" | "categories:read" | "incomes:read" | "budgets:read" | "analytics:read")[];
        bearer_methods_supported: string[];
    };
    protectedResourceMcp(): {
        resource: string;
        authorization_servers: string[];
        scopes_supported: ("expenses:read" | "categories:read" | "incomes:read" | "budgets:read" | "analytics:read")[];
        bearer_methods_supported: string[];
    };
    private resourceMetadata;
}
