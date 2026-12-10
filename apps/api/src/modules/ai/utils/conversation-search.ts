/** Pure helpers for chat conversation search (docs/contracts/chat-conversation-search.md). */

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_CONVERSATIONS = 20;
export const SEARCH_MAX_HITS_PER_CONVERSATION = 3;
export const SNIPPET_RADIUS = 60;

/** Roles that carry real conversation text. Lifecycle rows are never searched. */
export const SEARCHABLE_ROLES = ['user', 'assistant'] as const;

export function normalizeSearchQuery(q: unknown): string | null {
  if (typeof q !== 'string') return null;
  const trimmed = q.trim().slice(0, 100);
  return trimmed.length >= SEARCH_MIN_LENGTH ? trimmed : null;
}

/** A window of `content` centred on the first case-insensitive match of `query`. */
export function buildSnippet(content: string, query: string, radius = SNIPPET_RADIUS): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  const idx = flat.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return flat.slice(0, radius * 2) + (flat.length > radius * 2 ? '…' : '');
  const start = Math.max(0, idx - radius);
  const end = Math.min(flat.length, idx + query.length + radius);
  return (start > 0 ? '…' : '') + flat.slice(start, end) + (end < flat.length ? '…' : '');
}

export interface SearchMessageRow {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: Date;
}

export interface SearchConversationRow {
  id: string;
  title: string | null;
  isShared: boolean;
  updatedAt: Date;
}

/** Group message rows (any order) by conversation, newest conversation first, applying the caps. */
export function groupSearchHits(
  conversations: readonly SearchConversationRow[],
  messages: readonly SearchMessageRow[],
  query: string,
) {
  const byConv = new Map<string, SearchMessageRow[]>();
  for (const m of messages) {
    if (!(SEARCHABLE_ROLES as readonly string[]).includes(m.role)) continue;
    const list = byConv.get(m.conversationId) ?? [];
    list.push(m);
    byConv.set(m.conversationId, list);
  }
  return [...conversations]
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .filter((c) => byConv.has(c.id))
    .slice(0, SEARCH_MAX_CONVERSATIONS)
    .map((c) => ({
      conversationId: c.id,
      title: c.title,
      isShared: c.isShared,
      updatedAt: c.updatedAt,
      hits: byConv
        .get(c.id)!
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, SEARCH_MAX_HITS_PER_CONVERSATION)
        .map((m) => ({
          messageId: m.id,
          role: m.role,
          createdAt: m.createdAt,
          snippet: buildSnippet(m.content, query),
        })),
    }));
}
