/** The i18n key for a failed two-factor call, from the API's `code` / status. */
export function twoFactorErrorKey(error: unknown): string {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };
  if (status === 429) return 'twoFactor.tooMany';
  switch (code) {
    case 'TWO_FACTOR_INVALID_CODE':
      return 'twoFactor.invalidCode';
    case 'TWO_FACTOR_CHALLENGE_EXPIRED':
      return 'twoFactor.expired';
    case 'TWO_FACTOR_WRONG_PASSWORD':
      return 'twoFactor.wrongPassword';
    default:
      return 'twoFactor.failed';
  }
}
