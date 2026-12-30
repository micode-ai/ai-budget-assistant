/** A second question is fair after a while; a third is nagging. */
export const MAX_OFFERS = 2;
export const OFFER_PAUSE_MS = 14 * 24 * 60 * 60 * 1000;

export function shouldOfferNotifications(input: {
  granted: boolean;
  /** `false` = the system would not show its dialog any more, so a "yes" would do nothing. */
  canAskAgain: boolean;
  timesOffered: number;
  lastOfferedAt: number | null;
  now: number;
}): boolean {
  if (input.granted || !input.canAskAgain || input.timesOffered >= MAX_OFFERS) return false;
  return input.lastOfferedAt === null || input.now - input.lastOfferedAt >= OFFER_PAUSE_MS;
}
