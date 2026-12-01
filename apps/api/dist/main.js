"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("./instrument");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const express_1 = require("express");
const Sentry = require("@sentry/node");
const app_module_1 = require("./app.module");
const global_prefix_exclusions_1 = require("./global-prefix-exclusions");
const cors_options_1 = require("./cors-options");
const oauth_config_1 = require("./modules/oauth/oauth.config");
const mcp_config_1 = require("./modules/oauth/mcp.config");
const openapi_1 = require("./modules/public-api/docs/openapi");
const register_body_limit_1 = require("./modules/oauth/register-body-limit");
const mcp_body_limit_1 = require("./modules/mcp/mcp-body-limit");
const small_body_limit_1 = require("./common/http/small-body-limit");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { bodyParser: false });
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    const mcpConfig = app.get(config_1.ConfigService);
    const mcpOn = () => (0, mcp_config_1.isMcpEnabled)(mcpConfig);
    app.use(register_body_limit_1.DCR_REGISTER_PATH, (0, register_body_limit_1.registerBodyLimit)(mcpOn));
    app.use(mcp_body_limit_1.MCP_PATH, (0, mcp_body_limit_1.mcpBodyLimit)(mcpOn));
    for (const path of small_body_limit_1.SMALL_BODY_PATHS)
        app.use(path, (0, small_body_limit_1.smallBodyLimit)());
    app.use((0, express_1.json)({
        limit: '50mb',
        verify: (req, _res, buf) => {
            req.rawBody = buf;
        },
    }));
    app.use((0, express_1.urlencoded)({
        extended: true,
        verify: (req, _res, buf) => {
            req.rawBody = buf;
        },
    }));
    app.setGlobalPrefix('api/v1', { exclude: global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES });
    const corsOrigins = process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
        : ['http://localhost:8081', 'http://localhost:3001'];
    app.enableCors((0, cors_options_1.buildCorsDelegate)({
        origin: corsOrigins,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true,
    }));
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
            enableImplicitConversion: true,
        },
    }));
    if ((0, oauth_config_1.isPublicApiEnabled)(app.get(config_1.ConfigService))) {
        const docsLogger = new common_1.Logger('PublicDocs');
        try {
            (0, openapi_1.setupPublicDocs)(app, (message) => docsLogger.warn(message));
        }
        catch (e) {
            docsLogger.error(`public docs setup failed: ${e.message}`);
        }
    }
    if (process.env.SENTRY_DSN) {
        Sentry.setupExpressErrorHandler(app.getHttpAdapter().getInstance());
    }
    const port = process.env.PORT || 3000;
    await app.listen(port, '0.0.0.0');
    new common_1.Logger('Bootstrap').log(`Application is running on: http://localhost:${port}`);
}
bootstrap();
//# sourceMappingURL=main.js.map