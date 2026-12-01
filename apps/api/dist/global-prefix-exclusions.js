"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GLOBAL_PREFIX_EXCLUDED_ROUTES = void 0;
exports.GLOBAL_PREFIX_EXCLUDED_ROUTES = [
    'webhooks/stripe',
    'telegram/webhook',
    'support-telegram/webhook',
    'whatsapp/webhook',
    'slack/events',
    'slack/interactivity',
    'slack/install',
    'slack/oauth/callback',
    's/(.*)',
    'sl/(.*)',
    'g/(.*)',
    'public/(.*)',
    'oauth/token',
    'oauth/revoke',
    'mcp',
    'oauth/register',
    '.well-known/oauth-authorization-server',
    '.well-known/oauth-protected-resource',
    '.well-known/oauth-protected-resource/mcp',
];
//# sourceMappingURL=global-prefix-exclusions.js.map