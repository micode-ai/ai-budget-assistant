import { BadRequestException, ValidationPipe, type Type } from '@nestjs/common';
import { groupByField } from './filters/public-api-exception.filter';
import { PublicApiError } from './public-api-error';

/**
 * The same options as the app-wide pipe in `main.ts`, so a body validated here is accepted or refused
 * exactly as the `/public/v1` route with that DTO would (ABA-990: the MCP write tools reuse the REST DTOs
 * instead of restating their rules).
 */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});

/**
 * Validates and transforms `value` into `dto` as a request body; a failure is the same
 * `validation_failed` with `details.fields` that `PublicApiExceptionFilter` answers on REST.
 */
export async function validatePublicBody<T extends object>(dto: Type<T>, value: Record<string, unknown>): Promise<T> {
  try {
    return (await pipe.transform(value, { type: 'body', metatype: dto })) as T;
  } catch (err) {
    if (err instanceof BadRequestException) {
      const raw = (err.getResponse() as { message?: unknown }).message;
      const messages = Array.isArray(raw) ? raw.map(String) : [String(raw ?? 'The request is invalid.')];
      throw new PublicApiError(400, 'validation_failed', 'The request is invalid.', { fields: groupByField(messages) });
    }
    throw err;
  }
}
