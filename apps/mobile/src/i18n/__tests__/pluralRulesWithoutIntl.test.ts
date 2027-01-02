import { getLocales } from 'expo-localization';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));
jest.mock('@/services/secureStorage', () => ({ secureStorage: { getItem: jest.fn(), setItem: jest.fn() } }));
jest.mock('@/services/api', () => ({ api: { updateProfile: jest.fn() } }));

// Hermes on Android has no Intl.PluralRules, so `new Intl.PluralRules(...)` throws for every
// tag. i18next then retries a hyphenated tag with its language part through `this.getRule`, and
// the pt/br remap in i18n/index.ts once sent that retry straight back to `pt-PT` — infinite
// recursion, "Maximum call stack size exceeded" on the home tab for every pt/br Android user.
let i18n: any;
const RealPluralRules = Intl.PluralRules;

beforeAll(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  (getLocales as jest.Mock).mockReturnValue([{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }]);
  (Intl as any).PluralRules = function PluralRulesUnavailable() {
    throw new TypeError('Intl.PluralRules is not a constructor');
  };
  jest.isolateModules(() => {
    i18n = require('../index').default;
  });
});

afterAll(() => {
  (Intl as any).PluralRules = RealPluralRules;
});

describe.each(['pt', 'br'])('%s plurals without Intl.PluralRules (Hermes on Android)', (lng) => {
  beforeAll(async () => {
    await i18n.changeLanguage(lng);
  });

  it('a counted string renders instead of overflowing the stack', () => {
    expect(() => i18n.t('dates.weeksAgo', { count: 2 })).not.toThrow();
    expect(i18n.t('dates.weeksAgo', { count: 2 })).toBe('Há 2 semanas');
    expect(i18n.t('dates.weeksAgo', { count: 1 })).toBe('Há 1 semana');
  });
});

describe.each([
  ['pl', ['1 aktywna', '3 aktywne', '5 aktywnych', '22 aktywne']],
  ['ua', ['1 активна', '3 активні', '5 активних', '22 активні']],
  ['ru', ['1 активная', '3 активные', '5 активных', '22 активные']],
  ['be', ['1 актыўная', '3 актыўныя', '5 актыўных', '22 актыўныя']],
])('%s without Intl.PluralRules', (lng, expected) => {
  it('uses every plural form, not only one/other', async () => {
    await i18n.changeLanguage(lng);
    expect([1, 3, 5, 22].map((count) => i18n.t('subscriptionManager.activeCount', { count }))).toEqual(expected);
  });
});
