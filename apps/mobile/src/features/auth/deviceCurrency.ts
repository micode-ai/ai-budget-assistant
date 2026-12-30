import { getLocales } from 'expo-localization';
import type { Currency } from '@budget/shared-types';

/**
 * The currency a new user most likely spends in, for sign-up only.
 *
 * The time zone comes first: it says where the device IS, while the locale says how it is
 * formatted — a phone in Warsaw set to English (US) reports USD as its locale currency. The region
 * is used only when the zone is unavailable. Anything unknown stays USD, as before.
 */

const EURO_ZONES = [
  'Europe/Amsterdam', 'Europe/Andorra', 'Europe/Athens', 'Europe/Berlin', 'Europe/Bratislava',
  'Europe/Brussels', 'Europe/Busingen', 'Europe/Dublin', 'Europe/Helsinki', 'Europe/Lisbon',
  'Europe/Ljubljana', 'Europe/Luxembourg', 'Europe/Madrid', 'Europe/Malta', 'Europe/Mariehamn',
  'Europe/Monaco', 'Europe/Paris', 'Europe/Podgorica', 'Europe/Riga', 'Europe/Rome',
  'Europe/San_Marino', 'Europe/Sofia', 'Europe/Tallinn', 'Europe/Vatican', 'Europe/Vienna',
  'Europe/Vilnius', 'Europe/Zagreb', 'Asia/Nicosia', 'Asia/Famagusta', 'Africa/Ceuta',
  'Atlantic/Azores', 'Atlantic/Canary', 'Atlantic/Madeira',
];

const RUSSIAN_ZONES = [
  'Europe/Astrakhan', 'Europe/Kaliningrad', 'Europe/Kirov', 'Europe/Moscow', 'Europe/Samara',
  'Europe/Saratov', 'Europe/Ulyanovsk', 'Europe/Volgograd', 'Asia/Anadyr', 'Asia/Barnaul',
  'Asia/Chita', 'Asia/Irkutsk', 'Asia/Kamchatka', 'Asia/Khandyga', 'Asia/Krasnoyarsk',
  'Asia/Magadan', 'Asia/Novokuznetsk', 'Asia/Novosibirsk', 'Asia/Omsk', 'Asia/Sakhalin',
  'Asia/Srednekolymsk', 'Asia/Tomsk', 'Asia/Ust-Nera', 'Asia/Vladivostok', 'Asia/Yakutsk',
  'Asia/Yekaterinburg',
];

const BRAZILIAN_ZONES = [
  'America/Araguaina', 'America/Bahia', 'America/Belem', 'America/Boa_Vista',
  'America/Campo_Grande', 'America/Cuiaba', 'America/Eirunepe', 'America/Fortaleza',
  'America/Maceio', 'America/Manaus', 'America/Noronha', 'America/Porto_Velho', 'America/Recife',
  'America/Rio_Branco', 'America/Santarem', 'America/Sao_Paulo',
];

const zones = (names: string[], currency: Currency): [string, Currency][] =>
  names.map((name) => [name, currency]);

const CURRENCY_BY_ZONE = new Map<string, Currency>([
  ...zones(EURO_ZONES, 'EUR'),
  ...zones(RUSSIAN_ZONES, 'RUB'),
  ...zones(BRAZILIAN_ZONES, 'BRL'),
  // Both spellings: engines differ on which name of the zone they report.
  ...zones(['Europe/Kyiv', 'Europe/Kiev', 'Europe/Uzhgorod', 'Europe/Zaporozhye'], 'UAH'),
  ...zones(['Europe/London', 'Europe/Belfast', 'Europe/Jersey', 'Europe/Guernsey', 'Europe/Isle_of_Man'], 'GBP'),
  ...zones(['Europe/Zurich', 'Europe/Vaduz'], 'CHF'),
  ...zones(['Europe/Warsaw', 'Poland'], 'PLN'),
  ['Europe/Minsk', 'BYN'],
  ['Europe/Prague', 'CZK'],
  ['Europe/Stockholm', 'SEK'],
  ['Europe/Oslo', 'NOK'],
  ['Europe/Copenhagen', 'DKK'],
  ['Europe/Budapest', 'HUF'],
  ['Europe/Bucharest', 'RON'],
]);

const EURO_REGIONS =
  'AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA'.split(' ');

const CURRENCY_BY_REGION = new Map<string, Currency>([
  ...zones(EURO_REGIONS, 'EUR'),
  ['PL', 'PLN'], ['GB', 'GBP'], ['UA', 'UAH'], ['RU', 'RUB'], ['BY', 'BYN'], ['CZ', 'CZK'],
  ['SE', 'SEK'], ['NO', 'NOK'], ['DK', 'DKK'], ['HU', 'HUF'], ['RO', 'RON'], ['CH', 'CHF'],
  ['LI', 'CHF'], ['BR', 'BRL'],
]);

export function currencyFor(timeZone?: string | null, region?: string | null): Currency {
  // A bare `UTC` is what an engine without zone data reports, so it says nothing about the place.
  if (timeZone && timeZone.includes('/') && !timeZone.startsWith('Etc/')) {
    return CURRENCY_BY_ZONE.get(timeZone) ?? 'USD';
  }
  return (
    CURRENCY_BY_ZONE.get(timeZone ?? '') ?? CURRENCY_BY_REGION.get((region ?? '').toUpperCase()) ?? 'USD'
  );
}

export function detectDeviceCurrency(): Currency {
  let timeZone: string | undefined;
  let region: string | null | undefined;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* no zone: the region decides */
  }
  try {
    region = getLocales()[0]?.regionCode;
  } catch {
    /* no locale either: USD */
  }
  return currencyFor(timeZone, region);
}

export interface SignupChoice {
  currencyCode?: Currency;
  referralCode?: string;
}

let choice: SignupChoice = {};

/**
 * What the user picked on the registration form before tapping "Continue with Google". Kept in
 * memory because the native flow returns through a deep link (`app/oauth.tsx`), not to the form.
 */
export function setSignupChoice(next: SignupChoice): void {
  choice = next;
}

/** The fields a Google sign-up sends. The server uses them only when it creates a new user. */
export function googleSignupFields(arrivedWithReferral?: string): Required<Pick<SignupChoice, 'currencyCode'>> & SignupChoice {
  const code = (choice.referralCode || arrivedWithReferral || '').trim().toUpperCase();
  return {
    currencyCode: choice.currencyCode ?? detectDeviceCurrency(),
    // The API answers 400 to a malformed code, which would block the sign-in itself.
    referralCode: /^[A-Z0-9]{4,10}$/.test(code) ? code : undefined,
  };
}
