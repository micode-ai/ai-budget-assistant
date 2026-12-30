import { currencyFor, googleSignupFields, setSignupChoice } from '../deviceCurrency';

jest.mock('expo-localization', () => ({ getLocales: () => [{ regionCode: 'PL' }] }));

describe('currencyFor', () => {
  it.each([
    ['Europe/Warsaw', 'US', 'PLN'], // an English (US) phone in Poland
    ['Europe/Kiev', null, 'UAH'],
    ['Europe/Kyiv', null, 'UAH'],
    ['America/Sao_Paulo', 'BR', 'BRL'],
    ['Europe/Berlin', 'DE', 'EUR'],
    ['America/New_York', 'US', 'USD'],
    ['Asia/Kolkata', 'GB', 'USD'], // a known place without a supported currency
  ])('%s with region %s is %s', (zone, region, expected) => {
    expect(currencyFor(zone, region)).toBe(expected);
  });

  it('uses the region only when the zone says nothing', () => {
    expect(currencyFor(undefined, 'cz')).toBe('CZK');
    expect(currencyFor('UTC', 'PL')).toBe('PLN');
    expect(currencyFor('Etc/UTC', 'PL')).toBe('PLN');
    expect(currencyFor(undefined, null)).toBe('USD');
  });
});

describe('googleSignupFields', () => {
  afterEach(() => setSignupChoice({}));

  it('prefers what was picked on the form', () => {
    setSignupChoice({ currencyCode: 'GBP', referralCode: 'abcd12' });
    expect(googleSignupFields('LINK99')).toEqual({ currencyCode: 'GBP', referralCode: 'ABCD12' });
  });

  it('falls back to the link code and never sends a malformed one', () => {
    expect(googleSignupFields('LINK99').referralCode).toBe('LINK99');
    setSignupChoice({ referralCode: 'a!' });
    expect(googleSignupFields().referralCode).toBeUndefined();
  });
});
