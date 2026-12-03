import { useEffect, useState } from 'react';
import {
  getLoadedHelpContent,
  loadHelpContent,
  toHelpLanguage,
  type HelpLanguage,
  type HelpSection,
} from './content';

/**
 * The help sections of the UI language, loaded on demand: each language is its own
 * module, so Help costs nothing at app start (perf audit 2026-12-03). `null` while
 * loading — first open of Help in a session only; later reads are synchronous.
 */
export function useHelpContent(language: string | undefined): {
  lang: HelpLanguage;
  sections: HelpSection[] | null;
} {
  const lang = toHelpLanguage(language);
  const [loaded, setLoaded] = useState<{ lang: HelpLanguage; sections: HelpSection[] } | null>(() => {
    const cached = getLoadedHelpContent(lang);
    return cached ? { lang, sections: cached } : null;
  });

  useEffect(() => {
    let cancelled = false;
    const cached = getLoadedHelpContent(lang);
    if (cached) {
      setLoaded({ lang, sections: cached });
      return;
    }
    loadHelpContent(lang)
      .then((sections) => {
        if (!cancelled) setLoaded({ lang, sections });
      })
      .catch((e) => {
        console.warn('[help] could not load help content:', e);
        if (cancelled || lang === 'en') return;
        loadHelpContent('en')
          .then((sections) => {
            if (!cancelled) setLoaded({ lang, sections });
          })
          .catch(() => {});
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  return { lang, sections: loaded && loaded.lang === lang ? loaded.sections : null };
}
