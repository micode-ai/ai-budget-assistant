import { useEffect, useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { searchChatConversations, CHAT_SEARCH_MIN_LENGTH, type ChatSearchRow } from './chatSearch';

/**
 * The chat-history search state, ONE implementation for the phone's `ChatHistorySheet` and
 * the desktop `ConversationRail` (ABA-964 — the search shipped on the phone only). Debounced
 * 300 ms; a query shorter than CHAT_SEARCH_MIN_LENGTH is not a search and clears the results.
 */
export function useChatSearch() {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<ChatSearchRow[]>([]);
  const [searching, setSearching] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId) ?? undefined;
  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length >= CHAT_SEARCH_MIN_LENGTH;

  useEffect(() => {
    if (!isSearching || !userId) {
      setRows([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      void searchChatConversations(userId, accountId, trimmedQuery)
        .then((found) => !cancelled && setRows(found))
        .catch(() => !cancelled && setRows([]))
        .finally(() => !cancelled && setSearching(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery, isSearching, userId, accountId]);

  return { query, setQuery, trimmedQuery, isSearching, rows, searching };
}
