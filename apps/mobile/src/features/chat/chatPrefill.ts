/**
 * The chat route's `prefill` param (`/(tabs)/chat?prefill=…`): a question handed over from the
 * feature catalog's "Ask the assistant" footer. It opens a NEW conversation with the text in the
 * input — never sent, the user reads and sends it themselves.
 */
export const CHAT_PREFILL_MAX = 500;

export function readChatPrefill(param: string | string[] | undefined): string | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text === '') return null;
  return text.slice(0, CHAT_PREFILL_MAX);
}

/** The href that opens the chat tab with `query` prefilled. */
export function chatPrefillHref(query: string): string {
  return `/(tabs)/chat?prefill=${encodeURIComponent(query.trim())}`;
}

/**
 * `search` (a `location.search`, with or without the leading `?`) without the `key` param, every
 * other param kept in order. Returns `''` when nothing is left. Used on web to drop `?prefill=`
 * from the address bar once applied, so a reload does not prefill the draft again.
 */
export function searchWithoutParam(search: string, key: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (!params.has(key)) return search === '?' ? '' : search;
  params.delete(key);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
