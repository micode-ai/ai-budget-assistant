import { executeSql, withTransaction } from './client';
import type { ChatConversation, ChatMessage } from '@budget/shared-types';

interface ConversationRow {
  id: string;
  user_id: string;
  account_id: string | null;
  is_shared: number | null;
  title: string | null;
  created_at: number;
  updated_at: number;
  // NULL for any row synced before ABA-514's migration — never coalesced to a
  // JS boolean at the SQL layer, only in `rowToConversation` below, so the
  // ORDER BY (which sees the raw column) can still tell "never touched" (NULL)
  // apart from "explicitly unpinned" (0). See client.native.ts's migration
  // comment for why that distinction matters to the sort.
  is_pinned: number | null;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  sender_user_id: string | null;
  sender_name: string | null;
  mentioned_user_ids: string | null;
  tokens_used: number | null;
  created_at: number;
}

function rowToConversation(row: ConversationRow): ChatConversation {
  return {
    id: row.id,
    userId: row.user_id,
    accountId: row.account_id ?? undefined,
    isShared: row.is_shared === 1,
    title: row.title ?? undefined,
    isPinned: row.is_pinned === 1,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function rowToMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role as 'user' | 'assistant' | 'system',
    content: row.content,
    senderUserId: row.sender_user_id ?? undefined,
    senderName: row.sender_name ?? undefined,
    mentionedUserIds: row.mentioned_user_ids ? JSON.parse(row.mentioned_user_ids) : [],
    tokensUsed: row.tokens_used ?? undefined,
    createdAt: new Date(row.created_at),
  };
}

// Same predicate as the server: `accountId = A AND (isShared OR userId = me)`.
// The account is always required. Legacy rows with a NULL account_id never match
// `account_id = ?`, so they are excluded; the next list refresh from the server
// re-fetches them and re-stamps account_id via upsertConversation.
export async function getConversations(userId: string, accountId?: string): Promise<ChatConversation[]> {
  if (!accountId) return [];
  // COALESCE is load-bearing (ABA-514, see client.native.ts's migration
  // comment): SQLite sorts NULL BELOW 0, so a legacy row with no opinion on
  // is_pinned would otherwise sort after every explicitly-unpinned (0) row,
  // splitting the unpinned block in two instead of joining it.
  const rows = await executeSql<ConversationRow>(
    'SELECT * FROM chat_conversations WHERE account_id = ? AND (is_shared = 1 OR user_id = ?) ORDER BY COALESCE(is_pinned, 0) DESC, updated_at DESC LIMIT 20',
    [accountId, userId],
  );
  return rows.map(rowToConversation);
}

export async function upsertConversation(conversation: ChatConversation): Promise<void> {
  await executeSql(
    `INSERT INTO chat_conversations (id, user_id, account_id, is_shared, title, created_at, updated_at, is_pinned)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       account_id = excluded.account_id,
       is_shared = excluded.is_shared,
       title = excluded.title,
       updated_at = excluded.updated_at,
       is_pinned = excluded.is_pinned`,
    [
      conversation.id,
      conversation.userId,
      conversation.accountId ?? null,
      conversation.isShared ? 1 : 0,
      conversation.title ?? null,
      conversation.createdAt.getTime(),
      conversation.updatedAt.getTime(),
      conversation.isPinned ? 1 : 0,
    ],
  );
}

// Hard delete, mirroring the API's cascade (ABA-514: no soft delete, no undo —
// see chat.service.ts's deleteConversation comment for why). Also removes the
// conversation's cached messages: unlike the server's `ChatMessage.conversation`
// relation, this SQLite schema declares no FK/cascade on chat_messages, so a
// bare `DELETE FROM chat_conversations` alone would leave its messages as
// permanent orphaned rows. Both statements run in one transaction so a crash
// between them can't leave one half deleted.
export async function deleteConversation(conversationId: string): Promise<void> {
  await withTransaction(async () => {
    await executeSql('DELETE FROM chat_messages WHERE conversation_id = ?', [conversationId]);
    await executeSql('DELETE FROM chat_conversations WHERE id = ?', [conversationId]);
  });
}

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const rows = await executeSql<MessageRow>(
    'SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC',
    [conversationId],
  );
  return rows.map(rowToMessage);
}

export async function upsertMessage(message: ChatMessage): Promise<void> {
  await executeSql(
    `INSERT INTO chat_messages (id, conversation_id, role, content, sender_user_id, sender_name, mentioned_user_ids, tokens_used, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       content = excluded.content,
       sender_name = excluded.sender_name,
       tokens_used = excluded.tokens_used`,
    [
      message.id,
      message.conversationId,
      message.role,
      message.content,
      message.senderUserId ?? null,
      message.senderName ?? null,
      JSON.stringify(message.mentionedUserIds ?? []),
      message.tokensUsed ?? null,
      message.createdAt.getTime(),
    ],
  );
}

export const CHAT_SEARCH_MIN_LENGTH = 2;
const CHAT_SEARCH_MAX_CONVERSATIONS = 20;
const CHAT_SEARCH_MAX_HITS = 3;

export interface ChatSearchHit {
  messageId: string;
  role: string;
  createdAt: number;
  content: string;
}

export interface ChatSearchResult {
  conversationId: string;
  title: string | null;
  isShared: boolean;
  updatedAt: number;
  hits: ChatSearchHit[];
}

/**
 * Local keyword search over the cached messages (docs/contracts/chat-conversation-search.md).
 * Same predicate as `getConversations` (account AND (shared OR mine)); only user/assistant
 * rows are searched, never `pending_action`/`action_*`/`system`. `%`, `_` and `\` in the
 * query are escaped so they match literally. The mirror holds only conversations the
 * device has opened, so callers should merge with the server result when online.
 */
export async function searchMessages(
  userId: string,
  accountId: string | undefined,
  query: string,
): Promise<ChatSearchResult[]> {
  const q = query.trim();
  if (!accountId || q.length < CHAT_SEARCH_MIN_LENGTH) return [];
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await executeSql<MessageRow & { c_title: string | null; c_shared: number | null; c_updated: number }>(
    `SELECT m.*, c.title AS c_title, c.is_shared AS c_shared, c.updated_at AS c_updated
       FROM chat_messages m JOIN chat_conversations c ON c.id = m.conversation_id
      WHERE c.account_id = ? AND (c.is_shared = 1 OR c.user_id = ?)
        AND m.role IN ('user', 'assistant') AND m.content LIKE ? ESCAPE '\\'
      ORDER BY c.updated_at DESC, m.created_at DESC
      LIMIT 200`,
    [accountId, userId, like],
  );
  const byConv = new Map<string, ChatSearchResult>();
  for (const r of rows) {
    let entry = byConv.get(r.conversation_id);
    if (!entry) {
      if (byConv.size >= CHAT_SEARCH_MAX_CONVERSATIONS) continue;
      entry = {
        conversationId: r.conversation_id,
        title: r.c_title,
        isShared: r.c_shared === 1,
        updatedAt: r.c_updated,
        hits: [],
      };
      byConv.set(r.conversation_id, entry);
    }
    if (entry.hits.length < CHAT_SEARCH_MAX_HITS) {
      entry.hits.push({ messageId: r.id, role: r.role, createdAt: r.created_at, content: r.content });
    }
  }
  return [...byConv.values()];
}
