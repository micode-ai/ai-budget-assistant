import type { Currency, SettleMethod } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';

export const CURRENCIES: Currency[] = SUPPORTED_CURRENCIES.map((c) => c.code);

export const PAYMENT_METHOD_LABEL_KEYS: Record<SettleMethod, string> = {
  revolut: 'trip.paymentMethodRevolut',
  paypal: 'trip.paymentMethodPaypal',
  blik: 'trip.paymentMethodBlik',
  cash: 'trip.paymentMethodCash',
  other: 'trip.paymentMethodOther',
};

export const PAYMENT_HANDLE_PLACEHOLDER_KEYS: Record<SettleMethod, string> = {
  revolut: 'trip.paymentHandlePlaceholderRevolut',
  paypal: 'trip.paymentHandlePlaceholderPaypal',
  blik: 'trip.paymentHandlePlaceholderBlik',
  cash: 'trip.paymentHandlePlaceholderGeneric',
  other: 'trip.paymentHandlePlaceholderGeneric',
};
export const TIMEZONES: string[] = [
  'Africa/Abidjan', 'Africa/Accra', 'Africa/Algiers', 'Africa/Cairo', 'Africa/Casablanca',
  'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Tunis',
  'America/Anchorage', 'America/Argentina/Buenos_Aires', 'America/Bogota', 'America/Chicago',
  'America/Denver', 'America/Edmonton', 'America/Halifax', 'America/Havana',
  'America/Lima', 'America/Los_Angeles', 'America/Manaus', 'America/Mexico_City',
  'America/New_York', 'America/Phoenix', 'America/Santiago', 'America/Sao_Paulo',
  'America/St_Johns', 'America/Toronto', 'America/Vancouver', 'America/Winnipeg',
  'Asia/Almaty', 'Asia/Baghdad', 'Asia/Baku', 'Asia/Bangkok', 'Asia/Beirut',
  'Asia/Colombo', 'Asia/Dhaka', 'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Irkutsk',
  'Asia/Istanbul', 'Asia/Jakarta', 'Asia/Jerusalem', 'Asia/Kabul', 'Asia/Kamchatka',
  'Asia/Karachi', 'Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Krasnoyarsk', 'Asia/Kuala_Lumpur',
  'Asia/Kuwait', 'Asia/Magadan', 'Asia/Manila', 'Asia/Novosibirsk', 'Asia/Omsk',
  'Asia/Riyadh', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Taipei',
  'Asia/Tashkent', 'Asia/Tbilisi', 'Asia/Tehran', 'Asia/Tokyo', 'Asia/Vladivostok',
  'Asia/Yakutsk', 'Asia/Yekaterinburg', 'Asia/Yerevan',
  'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Atlantic/Reykjavik',
  'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Darwin', 'Australia/Hobart',
  'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney',
  'Europe/Amsterdam', 'Europe/Athens', 'Europe/Belgrade', 'Europe/Berlin', 'Europe/Brussels',
  'Europe/Bucharest', 'Europe/Budapest', 'Europe/Copenhagen', 'Europe/Dublin', 'Europe/Helsinki',
  'Europe/Kyiv', 'Europe/Lisbon', 'Europe/London', 'Europe/Madrid', 'Europe/Milan',
  'Europe/Minsk', 'Europe/Moscow', 'Europe/Oslo', 'Europe/Paris', 'Europe/Prague',
  'Europe/Riga', 'Europe/Rome', 'Europe/Samara', 'Europe/Sofia', 'Europe/Stockholm',
  'Europe/Tallinn', 'Europe/Vienna', 'Europe/Vilnius', 'Europe/Warsaw', 'Europe/Zurich',
  'Indian/Maldives', 'Indian/Mauritius',
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Guadalcanal',
  'Pacific/Guam', 'Pacific/Honolulu', 'Pacific/Tongatapu',
  'UTC',
];

/**
 * Stable accessible-name id for the timezone sheet's title, wired to the
 * desktop dialog's `aria-labelledby`. A fixed id is safe for the same reason
 * `ExpenseDialog.tsx`'s is: only one instance of this sheet is ever mounted.
 */
export const TIMEZONE_SHEET_TITLE_ID = 'timezone-sheet-title';
