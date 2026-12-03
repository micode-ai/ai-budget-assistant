import i18n from 'i18next';
import { Platform } from 'react-native';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { secureStorage } from '@/services/secureStorage';
import { api } from '@/services/api';
import { resolveAppLocale } from '@budget/shared-utils';

import { staticLocales, loadLocale } from './localeLoaders';
import { applyDocumentLang } from './documentLang';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', flag: 'EN' },
  { code: 'ru', label: 'Русский', flag: 'RU' },
  { code: 'ua', label: 'Українська', flag: 'UA' },
  { code: 'pl', label: 'Polski', flag: 'PL' },
  { code: 'es', label: 'Español', flag: 'ES' },
  { code: 'fr', label: 'Français', flag: 'FR' },
  { code: 'de', label: 'Deutsch', flag: 'DE' },
  { code: 'be', label: 'Беларуская', flag: 'BY' },
  { code: 'nl', label: 'Nederlands', flag: 'NL' },
  { code: 'pt', label: 'Português (Portugal)', flag: 'PT' },
  { code: 'br', label: 'Português (Brasil)', flag: 'BR' },
] as const;

const intlLocaleMap: Record<string, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  ua: 'uk-UA',
  pl: 'pl-PL',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  be: 'be-BY',
  nl: 'nl-NL',
  pt: 'pt-PT',
  br: 'pt-BR',
};

export function getIntlLocale(): string {
  return intlLocaleMap[i18n.language] || 'en-US';
}

// Every supported code, whether or not its strings are loaded yet (web loads them on demand).
const LANGUAGE_CODES: string[] = SUPPORTED_LANGUAGES.map((l) => l.code);

const resources = Object.fromEntries(
  Object.entries(staticLocales).map(([code, translation]) => [code, { translation }]),
);

/** Registers `lang`'s strings if they are not yet loaded (web only; a no-op on native). */
async function ensureLanguage(lang: string): Promise<void> {
  if (i18n.hasResourceBundle(lang, 'translation')) return;
  try {
    const translation = await loadLocale(lang);
    if (translation) i18n.addResourceBundle(lang, 'translation', translation, true, true);
  } catch (e) {
    // Offline or a failed chunk: the UI stays on the `en` fallback rather than failing.
    console.warn('[i18n] could not load locale', lang, e);
  }
}

function getDeviceLanguage(): string {
  const first = getLocales()[0];
  // An external tag: `uk` -> `ua`, `pt-BR`/bare `pt` -> `br`, other `pt-*` -> `pt`.
  const tag = first?.languageTag || [first?.languageCode, first?.regionCode].filter(Boolean).join('-');
  return resolveAppLocale(tag, LANGUAGE_CODES) ?? 'en';
}

i18n.use(initReactI18next).init({
  resources,
  lng: getDeviceLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

// Web: keep `<html lang>` equal to the UI language, or the browser offers to translate the page
// and its translator breaks React's DOM (see `documentLang.ts`). Native has no document.
if (Platform.OS === 'web') {
  applyDocumentLang(i18n.language);
  i18n.on('languageChanged', applyDocumentLang);
}

// i18next picks plural forms with `new Intl.PluralRules(lng)`. Raw `br` is Breton to Intl
// (one/two/few/many/other — "2 weeks" would fall through to English) and bare `pt` is ICU's
// Brazilian rule (0 singular). Resolve plurals through the real Intl tags instead.
//
// Only the OUTERMOST call is remapped. When `new Intl.PluralRules('pt-PT')` throws — always on
// Android, where Hermes has no Intl.PluralRules — i18next retries with the language part via
// `this.getRule('pt')`, which lands back here. Remapping that inner call to `pt-PT` again recursed
// until the stack overflowed, and every pt/br user on Android got the error screen on the home tab.
const pluralLocaleMap: Record<string, string> = { br: 'pt-BR', pt: 'pt-PT' };
const pluralResolver = i18n.services.pluralResolver as {
  getRule: (code: string, options?: object) => Intl.PluralRules | undefined;
};
const getPluralRule = pluralResolver.getRule.bind(pluralResolver);
let resolvingPluralRule = false;
pluralResolver.getRule = (code, options) => {
  if (resolvingPluralRule) return getPluralRule(code, options);
  resolvingPluralRule = true;
  try {
    return getPluralRule(pluralLocaleMap[code] ?? code, options);
  } finally {
    resolvingPluralRule = false;
  }
};

export async function loadSavedLanguage() {
  const saved = await secureStorage.getItem('appLanguage');
  const target = saved && LANGUAGE_CODES.includes(saved) ? saved : i18n.language;
  // Awaited before the cold-start gate opens: on web the device or saved language's
  // strings arrive here, and changeLanguage re-renders with them.
  await ensureLanguage(target);
  // Also re-apply a language whose strings were only just loaded (web), so the UI
  // re-renders with them instead of the `en` fallback it initialised with.
  if (target !== i18n.language || !staticLocales[target]) {
    await i18n.changeLanguage(target);
  }
}

export async function changeLanguage(lang: string) {
  await ensureLanguage(lang);
  await i18n.changeLanguage(lang);
  await secureStorage.setItem('appLanguage', lang);
  api.updateProfile({ language: lang }).catch(() => {/* non-critical, ignore */});
}

export default i18n;
