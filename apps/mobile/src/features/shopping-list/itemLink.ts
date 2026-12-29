/** Matches the API's own check, so a link accepted here is never refused on sync. */
const HTTP_URL =
  /^https?:\/\/((?:[a-z0-9\u00a1-\uffff](?:[a-z0-9\u00a1-\uffff-]*[a-z0-9\u00a1-\uffff])?\.)+(?:[a-z\u00a1-\uffff]{2,}|xn--[a-z0-9-]{2,}))(?::(\d{1,5}))?(?:[/?#][^\s<>]*)?$/i;
export const ITEM_LINK_MAX = 2048;

function isHttpUrl(url: string): boolean {
  const m = HTTP_URL.exec(url);
  if (!m || url.length > ITEM_LINK_MAX) return false;
  const port = m[2] === undefined ? 443 : Number(m[2]);
  return port > 0 && port <= 65535 && m[1].split('.').every((label) => label.length <= 63);
}

/**
 * What the user typed into the link field: null = empty (no link), undefined = not a link.
 * "allegro.pl/x" gets its https://.
 */
export function parseLinkInput(text: string): string | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isHttpUrl(url) ? url : undefined;
}

/** "allegro.pl" for a stored link; null when it is not one, so nothing else is ever opened. */
export function linkHost(url: string | null | undefined): string | null {
  const host = url ? HTTP_URL.exec(url)?.[1] : undefined;
  return host ? host.replace(/^www\./i, '') : null;
}

/**
 * Takes an address pasted into an item's name out of it: a shop's "share" gives
 * "Lamp E27 https://shop.pl/123". A bare address is named after its site.
 */
export function splitPastedLink(text: string): { label: string; linkUrl: string | null } {
  const label = text.trim();
  const found = /https?:\/\/[^\s<>]+/i.exec(label)?.[0].replace(/[.,;:!?)\]}'"»”]+$/, '');
  const linkUrl = found ? parseLinkInput(found) : null;
  if (!found || !linkUrl) return { label, linkUrl: null };
  const rest = label.replace(found, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:|,;]+|[\s\-–—:|,;.]+$/g, '');
  return { label: rest || linkHost(linkUrl)!, linkUrl };
}
