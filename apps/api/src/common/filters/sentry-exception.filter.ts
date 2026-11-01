import { ArgumentsHost, Catch, HttpException, HttpStatus, Optional } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import * as Sentry from '@sentry/node';
import { AdminGateway } from '../../modules/admin/admin.gateway';

@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  constructor(@Optional() private readonly adminGateway?: AdminGateway | null) {
    super();
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      reportServerError(exception, status, host.switchToHttp().getRequest(), this.adminGateway);
    }

    super.catch(exception, host);
  }
}

type ReportedRequest = { method?: string; url?: string; user?: { id?: string } } | undefined;

/**
 * 5xx reporting shared by every exception filter: Sentry capture (user id + method/url context)
 * and the live admin error feed. A controller-scoped filter (e.g. the public API's) replaces the
 * global one for its routes, so it must call this to keep 5xx visibility.
 */
export function reportServerError(
  exception: unknown,
  status: number,
  req: ReportedRequest,
  adminGateway?: AdminGateway | null,
): void {
  Sentry.withScope((scope) => {
    if (req?.user?.id) {
      scope.setUser({ id: req.user.id });
    }
    if (req?.method && req?.url) {
      scope.setContext('request', { method: req.method, url: req.url });
    }
    Sentry.captureException(exception);
  });
  emitToAdmin(exception, status, req, adminGateway);
}

/** Live admin feed. No PII: route without query string, status, truncated message, no stack. */
function emitToAdmin(exception: unknown, status: number, req: ReportedRequest, adminGateway?: AdminGateway | null) {
  try {
    const raw = exception instanceof Error ? exception.message : String(exception);
    const route = `${req?.method ?? ''} ${(req?.url ?? '').split('?')[0]}`.trim();
    adminGateway?.emitError({
      message: `${status} ${route}: ${raw}`.slice(0, 200),
      timestamp: new Date().toISOString(),
    });
  } catch {
    // never let the admin feed affect error handling
  }
}
