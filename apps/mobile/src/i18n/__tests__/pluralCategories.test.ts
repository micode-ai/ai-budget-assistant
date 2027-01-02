import { pluralRule } from '../pluralRules';

const TAGS = { en: 'en', de: 'de', es: 'es', fr: 'fr', pl: 'pl', ru: 'ru', ua: 'uk', be: 'be', nl: 'nl', pt: 'pt-PT', br: 'pt-BR' };

describe('pluralRule', () => {
  it.each(Object.entries(TAGS))('%s agrees with Intl.PluralRules(%s)', (language, tag) => {
    const intl = new Intl.PluralRules(tag);
    const rule = pluralRule(language);
    for (const n of [...Array(1200).keys(), 0.5, 1.5, 2.5, 5.7, 21.5]) {
      expect([n, rule.select(n)]).toEqual([n, intl.select(n)]);
    }
  });
});

// A missing form is not replaced by another one: i18next goes to English, so a Polish screen said
// "3 weeks ago".
describe.each(['pl', 'ru', 'ua', 'be'])('%s plural strings', (language) => {
  it('have the few and many forms, or an uncounted fallback', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const strings = Object.values(require(`../locales/${language}`))[0] as Record<string, unknown>;
    const missing: string[] = [];
    const walk = (node: Record<string, unknown>, path: string) => {
      for (const [key, value] of Object.entries(node)) {
        if (value && typeof value === 'object') walk(value as Record<string, unknown>, `${path}${key}.`);
        const base = key.match(/^(.+)_one$/)?.[1];
        if (!base || base in node) continue;
        for (const form of ['few', 'many']) if (!(`${base}_${form}` in node)) missing.push(`${path}${base}_${form}`);
      }
    };
    walk(strings, '');
    expect(missing).toEqual([]);
  });
});
