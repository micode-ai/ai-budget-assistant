/**
 * Remembers that a signed-out visitor was on the plans screen, so `useOAuthConsentResume` can bring
 * them back after signing in. In memory only: a lost flag costs one extra tap.
 */
let wanted = false;

export function rememberPlansForSignIn(): void {
  wanted = true;
}

/** Reads and clears the flag. Returns the path to reopen, or null. */
export function takePlansAfterSignIn(): '/subscription' | null {
  if (!wanted) return null;
  wanted = false;
  return '/subscription';
}
