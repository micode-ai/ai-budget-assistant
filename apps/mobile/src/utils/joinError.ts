/** What to tell someone whose invitation could not be accepted. */
export function joinErrorMessage(error: unknown, t: (key: string) => string): string {
  if ((error as { code?: string } | null)?.code === 'MEMBER_LIMIT') return t('accounts.memberLimitJoin');
  return error instanceof Error ? error.message : t('errors.unknown');
}
