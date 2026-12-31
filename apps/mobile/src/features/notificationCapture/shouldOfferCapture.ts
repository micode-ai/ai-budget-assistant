/** Currencies of the countries whose banks are on the capture list; elsewhere the offer would promise nothing. */
const COVERED_CURRENCIES: ReadonlySet<string> = new Set(['PLN', 'EUR', 'UAH', 'RUB', 'BYN']);

export function shouldOfferCapture(input: {
  isAndroid: boolean;
  canEdit: boolean;
  currencyCode: string | null | undefined;
  alreadyOffered: boolean;
  /** Turned on now, or it has recorded something before. */
  inUse: boolean;
}): boolean {
  return (
    input.isAndroid &&
    input.canEdit &&
    !input.alreadyOffered &&
    !input.inUse &&
    COVERED_CURRENCIES.has(input.currencyCode ?? '')
  );
}
