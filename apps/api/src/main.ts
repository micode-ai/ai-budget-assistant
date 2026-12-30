import './instrument';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { json, urlencoded } from 'express';
import * as Sentry from '@sentry/node';
import { VALIDATION_PIPE_OPTIONS } from './common/validation-pipe-options';
import { AppModule } from './app.module';
import { GLOBAL_PREFIX_EXCLUDED_ROUTES } from './global-prefix-exclusions';
import { buildCorsDelegate } from './cors-options';
import { isPublicApiEnabled } from './modules/oauth/oauth.config';
import { isMcpEnabled } from './modules/oauth/mcp.config';
import { setupPublicDocs } from './modules/public-api/docs/openapi';
import { DCR_REGISTER_PATH, registerBodyLimit } from './modules/oauth/register-body-limit';
import { MCP_PATH, mcpBodyLimit } from './modules/mcp/mcp-body-limit';
import { SMALL_BODY_PATHS, smallBodyLimit } from './common/http/small-body-limit';
import { createShutdown } from './common/http/graceful-shutdown';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // The API runs behind nginx, which sets X-Forwarded-For. Without trusting the
  // proxy, Express's req.ip (and req.ips, which ThrottlerGuard's default tracker
  // reads) resolves to nginx's own address for every request, so ALL callers
  // worldwide share one throttler bucket on every public/unauthenticated route
  // (e.g. the receipt-split guest page GET /s/:token, GET /users/search) — a
  // trivial denial of service. `1` trusts exactly one hop (the nginx reverse
  // proxy in front of this container).
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // Dynamic client registration (POST /oauth/register) is an anonymous table write: its body is
  // capped at 16 KB by its own parsers, mounted BEFORE the app-wide 50 MB ones (which then skip
  // the already-parsed request). See register-body-limit.ts.
  // Both route-scoped parsers step aside while MCP is off, so the routes stay fully dark (404).
  const mcpConfig = app.get(ConfigService);
  const mcpOn = () => isMcpEnabled(mcpConfig);
  app.use(DCR_REGISTER_PATH, registerBodyLimit(mcpOn));

  // The MCP endpoint (POST /mcp) is reachable before authentication: its JSON body is capped at
  // 128 KB by its own parser, mounted for the same reason and in the same way (see mcp-body-limit.ts).
  app.use(MCP_PATH, mcpBodyLimit(mcpOn));

  // Pre-authentication routes (sign-in, inbound webhooks) get a 1 MB limit, mounted before the
  // app-wide 50 MB parser so an anonymous request cannot make the API buffer 50 MB (ABA-809).
  for (const path of SMALL_BODY_PATHS) app.use(path, smallBodyLimit());

  // Increase body size limit for base64 audio/image uploads. No `verify`/rawBody here: the only routes
  // that verify an HMAC over the raw bytes (Stripe, Slack events + interactivity, WhatsApp) are all in
  // SMALL_BODY_PATHS, whose own parsers above keep `rawBody` (1 MB cap). Keeping a second copy of every
  // body up to 50 MB for all other routes only cost heap.
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true }));

  // Global prefix. The exclusion list (inbound webhooks + the receipt-split
  // guest pages) lives in its own module so it can be unit-tested against the
  // controllers it is supposed to cover — see global-prefix-exclusions.spec.ts.
  app.setGlobalPrefix('api/v1', { exclude: GLOBAL_PREFIX_EXCLUDED_ROUTES });

  // CORS — allow only explicitly configured origins; fall back to localhost for local dev.
  // The third-party-facing routes (/oauth/token, /oauth/revoke, /public/*) instead answer `*`
  // without credentials, preflight included — chosen per request in cors-options.ts.
  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : ['http://localhost:8081', 'http://localhost:3001'];
  app.enableCors(
    buildCorsDelegate({
      origin: corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
      exposedHeaders: ['X-Backup-Filename', 'X-Backup-Id'],
    }),
  );

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe(VALIDATION_PIPE_OPTIONS),
  );

  // Public API reference (Swagger UI + OpenAPI JSON at /public/docs/{en,pl,ru}). Swagger's routes
  // are plain Express handlers outside Nest's guards, so they are registered only while the flag is
  // on — off, they do not exist (404) like every other public-API route. A docs failure must never
  // stop the API from booting.
  if (isPublicApiEnabled(app.get(ConfigService))) {
    const docsLogger = new Logger('PublicDocs');
    try {
      setupPublicDocs(app, (message) => docsLogger.warn(message));
    } catch (e) {
      docsLogger.error(`public docs setup failed: ${(e as Error).message}`);
    }
  }

  if (process.env.SENTRY_DSN) {
    Sentry.setupExpressErrorHandler(app.getHttpAdapter().getInstance());
  }

  // Without a handler Node, as the container's first process, ignores SIGTERM: Docker waited ten
  // seconds on every deploy and then killed it in the middle of its requests.
  const shutdown = createShutdown(app.getHttpServer(), () => app.close());
  process.once('SIGTERM', () => void shutdown().finally(() => process.exit(0)));

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');

  new Logger('Bootstrap').log(`Application is running on: http://localhost:${port}`);
}

bootstrap();
