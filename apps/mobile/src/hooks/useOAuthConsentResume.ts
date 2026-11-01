import { useEffect } from 'react';
import { router } from 'expo-router';
import { takePendingConsent } from '@/features/oauth-consent/pendingConsent';

/**
 * Brings a person back to the OAuth consent page after they had to sign in first (Public API
 * phase 1). `app/authorize.tsx` stashes the full request (`pendingOAuthConsent`) and sends a
 * signed-out visitor to the login screen; this hook reopens `/authorize?…` once the app is fully
 * ready — gated by the same `coldStartGateReady` as the notification, trip-invite and group-link
 * flushes, so it never navigates before the navigation tree exists, and it is indifferent to HOW
 * the person signed in (password, Google, passkey, a new registration).
 *
 * `push`, not `replace`: the consent screen sits on top of the home screen the sign-in landed on,
 * so its back arrow has somewhere to go. The stash expires after half an hour
 * (`PENDING_CONSENT_TTL_MS`).
 */
export function useOAuthConsentResume(coldStartGateReady: boolean): void {
  useEffect(() => {
    if (!coldStartGateReady) return;
    let cancelled = false;
    void takePendingConsent()
      .then((path) => {
        if (path && !cancelled) router.push(path as never);
      })
      .catch((e) => console.warn('[useOAuthConsentResume] flush failed:', e));
    return () => {
      cancelled = true;
    };
  }, [coldStartGateReady]);
}
