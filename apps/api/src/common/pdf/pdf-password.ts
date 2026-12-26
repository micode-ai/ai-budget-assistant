import { BadRequestException } from '@nestjs/common';

/** Longest password the PDF specification allows (ISO 32000-2: 127 bytes), rounded up. */
export const PDF_PASSWORD_MAX_LENGTH = 128;

/**
 * The 400 for a locked PDF, or `null` when `error` is something else. pdf-parse raises
 * `PasswordException` for both "none given" and "wrong one", so which it was follows from
 * whether we sent one. The password itself is never put into the error.
 */
export function toPdfPasswordError(error: unknown, password?: string): BadRequestException | null {
  if ((error as { name?: unknown } | null)?.name !== 'PasswordException') return null;
  return new BadRequestException(
    password
      ? { code: 'PDF_PASSWORD_INCORRECT', message: 'Wrong PDF password' }
      : { code: 'PDF_PASSWORD_REQUIRED', message: 'This PDF is password-protected' },
  );
}

export function isPdfPasswordError(error: unknown): boolean {
  if (!(error instanceof BadRequestException)) return false;
  const body = error.getResponse();
  return typeof body === 'object' && /^PDF_PASSWORD_/.test(String((body as { code?: unknown }).code));
}
