/** The i18n key for a failed password change, from the API's `code` / status. */
export function changePasswordErrorKey(error: unknown): string {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };
  if (status === 429) return 'twoFactor.tooMany';
  switch (code) {
    case 'CHANGE_PASSWORD_WRONG':
      return 'changePassword.wrongCurrent';
    case 'CHANGE_PASSWORD_SAME':
      return 'changePassword.same';
    case 'CHANGE_PASSWORD_CODE_REQUIRED':
      return 'changePassword.codePrompt';
    case 'TWO_FACTOR_INVALID_CODE':
      return 'twoFactor.invalidCode';
    default:
      return 'twoFactor.failed';
  }
}

/** The registration rules, checked before the request. Returns an i18n key, or null when valid. */
export function newPasswordProblem(newPassword: string, confirmation: string): string | null {
  if (newPassword.length < 8) return 'validation.passwordMin8';
  if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return 'validation.passwordLatin';
  }
  if (newPassword !== confirmation) return 'validation.passwordsNoMatch';
  return null;
}
