import en from './locales/en';

/**
 * Web: only `en` (the fallback) is in the main bundle; the other ten locales were
 * ~3.7 MB of it, parsed on every cold start (perf audit 2026-12-03). `loadLocale`'s
 * `import()` calls become per-language chunks. `loadSavedLanguage` awaits the active
 * one before the cold-start gate opens, so nothing renders in the wrong language.
 */
export const staticLocales: Record<string, object> = { en };

export async function loadLocale(code: string): Promise<object | undefined> {
  switch (code) {
    case 'ru':
      return (await import('./locales/ru')).default;
    case 'ua':
      return (await import('./locales/ua')).default;
    case 'pl':
      return (await import('./locales/pl')).default;
    case 'es':
      return (await import('./locales/es')).default;
    case 'fr':
      return (await import('./locales/fr')).default;
    case 'de':
      return (await import('./locales/de')).default;
    case 'be':
      return (await import('./locales/be')).default;
    case 'nl':
      return (await import('./locales/nl')).default;
    case 'pt':
      return (await import('./locales/pt')).default;
    case 'br':
      return (await import('./locales/br')).default;
    default:
      return undefined;
  }
}
