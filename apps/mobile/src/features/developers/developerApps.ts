/**
 * Pure rules for Settings → Developers and Settings → Connected apps (Public API phase 1).
 * Kept free of React Native so every decision here can be pinned by jest.
 */

export type DocsLanguage = 'en' | 'pl' | 'ru';

/** The public API docs exist in English, Polish and Russian only. */
export function docsLanguage(uiLanguage: string | null | undefined): DocsLanguage {
  const base = (uiLanguage ?? '').toLowerCase().split(/[-_]/)[0];
  if (base === 'pl') return 'pl';
  // Ukrainian and Belarusian readers are better served by the Russian guide than the English one.
  if (base === 'ru' || base === 'ua' || base === 'uk' || base === 'be') return 'ru';
  return 'en';
}

const PRODUCTION_API_ORIGIN = 'https://api.ai-budget.pl';

/**
 * `https://api.ai-budget.pl/public/docs/<en|pl|ru>`. The docs are outside the `/api/v1` prefix, so
 * the origin is taken from the API base URL (which keeps a dev build pointing at its own server).
 */
export function publicApiDocsUrl(uiLanguage: string | null | undefined, apiBaseUrl: string): string {
  let origin = PRODUCTION_API_ORIGIN;
  const m = /^(https?:\/\/[^/?#\s]+)/i.exec(apiBaseUrl.trim());
  if (m) origin = m[1];
  return `${origin}/public/docs/${docsLanguage(uiLanguage)}`;
}

/** With `PUBLIC_API_ENABLED` off every developer/connected-apps route answers 404. */
export function isPublicApiUnavailable(error: unknown): boolean {
  return (error as { status?: number } | null)?.status === 404;
}

/** i18n key explaining a failed developer-app call. */
export function developerAppErrorKey(error: unknown): string {
  const e = error as { status?: number; message?: string } | null;
  const message = typeof e?.message === 'string' ? e.message : '';
  if (message.includes('app_limit_reached')) return 'developerApps.errors.limit';
  if (message.includes('public_client_has_no_secret')) return 'developerApps.errors.publicClient';
  if (e?.status === 404) return 'developerApps.errors.notFound';
  if (e?.status === 400) return 'developerApps.errors.invalid';
  return 'developerApps.errors.generic';
}

/** One redirect URI per line; blanks and exact duplicates dropped, order kept. */
export function parseRedirectUris(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const uri = line.trim();
    if (uri && !out.includes(uri)) out.push(uri);
  }
  return out;
}

/** Redirect URIs a registration accepts: `https://`, or `http://localhost` / `http://127.0.0.1` with an optional port. */
export function isAllowedRedirectUri(uri: string): boolean {
  if (uri.length > 2048 || uri.includes('#')) return false;
  // No userinfo (`https://user@host`), which the server refuses too.
  if (/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*@/i.test(uri)) return false;
  if (/^https:\/\/[^/?#\s]+/i.test(uri)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?(\/[^\s]*)?$/i.test(uri);
}

/** `https://…` with a host — the server's rule for homepage, logo and privacy-policy URLs. */
export function isHttpsUrl(url: string): boolean {
  return /^https:\/\/[^/?#\s.]+\.[^/?#\s]+/i.test(url.trim());
}

/** The server refuses an 11th app (`app_limit_reached`). */
export const MAX_APPS_PER_DEVELOPER = 10;
export const MAX_REDIRECT_URIS = 10;
export const MAX_APP_NAME = 60;
export const MAX_APP_DESCRIPTION = 500;
