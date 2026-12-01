import type { PublicScope } from '../../oauth/oauth-scopes';
export declare const REQUIRE_SCOPES_KEY = "publicApiRequiredScopes";
export declare const RequireScopes: (...scopes: PublicScope[]) => import("@nestjs/common").CustomDecorator<string>;
