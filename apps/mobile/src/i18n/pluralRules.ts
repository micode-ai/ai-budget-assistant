/**
 * Plural categories for the app's languages (ABA-1131).
 *
 * i18next asks `Intl.PluralRules`, which fails us three ways: Hermes on Android does not have it, and
 * i18next then knows only one/other, so Polish said "5 inne waluty"; `ua` is not a language tag, so a
 * browser answers with its own language's rule; and raw `br` is Breton. Cardinal numbers only.
 */
type Category = 'one' | 'few' | 'many' | 'other';
type Rule = { categories: Category[]; select: (n: number) => Category };

const fewEnding = (n: number) => n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);

const onlyOne: Rule = { categories: ['one', 'other'], select: (n) => (n === 1 ? 'one' : 'other') };
/** French and Brazilian Portuguese: zero is singular too. */
const zeroAndOne: Rule = { categories: ['one', 'other'], select: (n) => (n < 2 ? 'one' : 'other') };
const polish: Rule = {
  categories: ['one', 'few', 'many', 'other'],
  select: (n) => (!Number.isInteger(n) ? 'other' : n === 1 ? 'one' : fewEnding(n) ? 'few' : 'many'),
};
const eastSlavic: Rule = {
  categories: ['one', 'few', 'many', 'other'],
  select: (n) => {
    if (!Number.isInteger(n)) return 'other';
    if (n % 10 === 1 && n % 100 !== 11) return 'one';
    return fewEnding(n) ? 'few' : 'many';
  },
};

const RULES: Record<string, Rule> = {
  pl: polish,
  ru: eastSlavic,
  ua: eastSlavic,
  be: eastSlavic,
  fr: zeroAndOne,
  br: zeroAndOne,
};

/** The part of `Intl.PluralRules` that i18next uses. */
export function pluralRule(language: string) {
  const rule = RULES[language] ?? onlyOne;
  return {
    select: (n: number) => rule.select(Math.abs(n)),
    resolvedOptions: () => ({ pluralCategories: rule.categories }),
  };
}
