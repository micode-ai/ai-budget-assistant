import { Platform } from 'react-native';
import { aiApi } from '@/services/ai.api';
import { searchMessages, CHAT_SEARCH_MIN_LENGTH } from '@/db/chatRepository';

export { CHAT_SEARCH_MIN_LENGTH };

export interface ChatSearchRow {
  conversationId: string;
  title: string | null;
  isShared: boolean;
  updatedAt: number;
  /** First hit, shown under the title. */
  snippet: string;
  messageId: string;
  hitCount: number;
}

const RADIUS = 50;

/** Window of `content` around the first case-insensitive match. Mirrors the API's `buildSnippet`. */
export function buildSnippet(content: string, query: string): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  const idx = flat.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return flat.slice(0, RADIUS * 2);
  const start = Math.max(0, idx - RADIUS);
  const end = Math.min(flat.length, idx + query.length + RADIUS);
  return (start > 0 ? '…' : '') + flat.slice(start, end) + (end < flat.length ? '…' : '');
}

/** Split a snippet into [before, match, after] for highlighting. */
export function splitHighlight(snippet: string, query: string): [string, string, string] {
  const idx = snippet.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0 || !query) return [snippet, '', ''];
  return [snippet.slice(0, idx), snippet.slice(idx, idx + query.length), snippet.slice(idx + query.length)];
}

/**
 * Native: the local SQLite mirror merged with the server (server wins on a clash, since
 * the mirror only holds opened conversations); a failed network call degrades to local.
 * Web: server only (no SQLite). An E2EE account is answered locally only — the server
 * returns `encryptionRestricted`.
 */
export async function searchChatConversations(
  userId: string,
  accountId: string | undefined,
  query: string,
): Promise<ChatSearchRow[]> {
  const q = query.trim();
  if (q.length < CHAT_SEARCH_MIN_LENGTH) return [];
  const rows = new Map<string, ChatSearchRow>();

  if (Platform.OS !== 'web') {
    const local = await searchMessages(userId, accountId, q).catch(() => []);
    for (const r of local) {
      rows.set(r.conversationId, {
        conversationId: r.conversationId,
        title: r.title,
        isShared: r.isShared,
        updatedAt: r.updatedAt,
        snippet: buildSnippet(r.hits[0].content, q),
        messageId: r.hits[0].messageId,
        hitCount: r.hits.length,
      });
    }
  }

  try {
    const remote = await aiApi.searchChatConversations(q);
    for (const r of remote.results) {
      rows.set(r.conversationId, {
        conversationId: r.conversationId,
        title: r.title,
        isShared: r.isShared,
        updatedAt: new Date(r.updatedAt).getTime(),
        snippet: r.hits[0].snippet,
        messageId: r.hits[0].messageId,
        hitCount: r.hits.length,
      });
    }
  } catch (e) {
    // Expected offline — never console.error (RN LogBox overlay).
    console.warn('chat search: server unavailable, using local results', e);
  }
  return [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}
