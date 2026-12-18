import { create } from 'zustand';
import type { ChatConversation, ChatPendingAction, ChatActionResult, ConfirmActionOverrides } from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import { api } from '@/services/api';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { useChatPinsStore } from '@/stores/chatPinsStore';
import i18n from '@/i18n';
import * as chatRepository from '@/db/chatRepository';
import { sortConversationsForDisplay, type ConversationListStatus } from '@/features/chat/chatLayout';

// Module-level polling timer handle
let pollTimer: ReturnType<typeof setInterval> | null = null;

// Re-export ChatMessage type for use in components
export interface ChatMessage {
  id: string;
  conversationId?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  senderUserId?: string;
  senderName?: string;
  mentionedUserIds?: string[];
  tokensUsed?: number;
  createdAt: Date;
  pendingAction?: ChatPendingAction;
  actionResult?: ChatActionResult;
}

interface ChatState {
  conversations: ChatConversation[];
  currentConversationId: string | null;
  messages: ChatMessage[];
  isLoading: boolean;
  isConfirming: boolean;
  error: string | null;
  currentIsShared: boolean;
  // Whether the current conversation was created by this user (only the creator
  // may toggle its shared flag). True for a brand-new (unsaved) conversation.
  currentIsOwner: boolean;
  ownedConversationIds: string[];
  lastSyncedAt: string | null;
  isPolling: boolean;
  // The desktop conversation rail's own loading state (ABA-513) — read ONLY
  // by `ChatDesktop`/`ConversationRail`. `ChatHistorySheet` (mobile) keeps
  // reading `isLoading`, its own pre-existing, separately-wrong wiring to the
  // message-in-flight flag — a real defect, recorded as a follow-up, not
  // fixed here. `resolveRailState` (`chatLayout.ts`) turns this + a cached
  // conversation count into what the rail actually renders.
  conversationsStatus: ConversationListStatus;

  // Actions
  sendMessage: (content: string, mentions?: { userId: string }[]) => Promise<void>;
  confirmAction: (actionId: string, overrides?: ConfirmActionOverrides) => Promise<void>;
  rejectAction: (actionId: string, reason?: string) => Promise<void>;
  addMessage: (message: ChatMessage) => void;
  setConversationId: (id: string) => void;
  startNewConversation: () => void;
  loadConversations: () => Promise<void>;
  loadConversation: (conversationId: string) => Promise<void>;
  clearMessages: () => void;
  setConversationShared: (isShared: boolean) => Promise<void>;
  // ABA-514: rename, delete and per-viewer pin for a row in `conversations`.
  // All three are optimistic-with-rollback (memory AND the SQLite cache) and
  // re-throw on failure so the caller (the desktop popover / the phone's
  // sheet menu — neither built by this task) can show its own `showAlert`;
  // see invitationStore.respond for the identical shape this mirrors.
  renameConversation: (conversationId: string, title: string) => Promise<void>;
  deleteConversation: (conversationId: string) => Promise<void>;
  setConversationPinned: (conversationId: string, pinned: boolean) => Promise<void>;
  pollNewMessages: () => Promise<void>;
  startPolling: () => void;
  stopPolling: () => void;
  reset: () => void;
}

export const useChatStore = create<ChatState>()((set, get) => ({
  conversations: [],
  currentConversationId: null,
  messages: [],
  isLoading: false,
  isConfirming: false,
  error: null,
  currentIsShared: false,
  currentIsOwner: true,
  ownedConversationIds: [],
  lastSyncedAt: null,
  isPolling: false,
  conversationsStatus: 'idle',

  sendMessage: async (content: string, mentions?: { userId: string }[]) => {
    const { currentConversationId, currentIsShared } = get();

    const tempId = generateUUID();
    const userMessage: ChatMessage = {
      id: tempId,
      conversationId: currentConversationId || undefined,
      role: 'user',
      content,
      mentionedUserIds: mentions?.map((m) => m.userId) ?? [],
      createdAt: new Date(),
    };

    set((state) => ({ messages: [...state.messages, userMessage], isLoading: true, error: null }));

    try {
      const response = await api.chat(
        content,
        currentConversationId || undefined,
        mentions,
        currentConversationId ? undefined : currentIsShared || undefined,
      );

      if (!currentConversationId && response.conversationId) {
        set({ currentConversationId: response.conversationId });
      }

      set((state) => {
        const mapped = state.messages.map((m) =>
          m.id === tempId
            ? { ...m, id: response.userMessageId, conversationId: response.conversationId, createdAt: new Date(response.userMessageCreatedAt) }
            : m,
        );
        // A concurrent poll may have already inserted the server copy of this
        // message while our optimistic copy still had tempId. After remapping
        // tempId -> userMessageId both would share an id — drop the duplicate so
        // the sender doesn't see their own message twice.
        const seen = new Set<string>();
        const messages = mapped.filter((m) => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });
        return { messages, lastSyncedAt: response.userMessageCreatedAt };
      });

      if (response.aiResponded) {
        const assistantMessage: ChatMessage = {
          id: response.assistantMessageId ?? generateUUID(),
          conversationId: response.conversationId,
          role: 'assistant',
          content: response.message,
          createdAt: response.assistantCreatedAt ? new Date(response.assistantCreatedAt) : new Date(),
          pendingAction: response.pendingAction as ChatPendingAction | undefined,
          actionResult: response.actionResult as ChatActionResult | undefined,
        };
        set((state) => ({
          messages: [...state.messages, assistantMessage],
          isLoading: false,
          lastSyncedAt: response.assistantCreatedAt ?? state.lastSyncedAt,
        }));
      } else {
        set({ isLoading: false });
      }

      useSubscriptionStore.getState().loadUsage();
    } catch (error) {
      const isLimitReached = (error as { status?: number }).status === 403;
      const errorMessage: ChatMessage = {
        id: generateUUID(),
        role: 'assistant',
        content: isLimitReached ? i18n.t('subscription.limitReachedBody') : i18n.t('errors.chatError'),
        createdAt: new Date(),
      };
      set((state) => ({
        messages: [...state.messages, errorMessage],
        error: error instanceof Error ? error.message : i18n.t('errors.sendMessageFailed'),
        isLoading: false,
      }));
      if (isLimitReached) {
        useUpgradeStore.getState().show(i18n.t('subscription.limitReachedBody'), 'pro');
      }
    }
  },

  confirmAction: async (actionId: string, overrides?: ConfirmActionOverrides) => {
    const { currentConversationId } = get();
    if (!currentConversationId) return;

    set({ isConfirming: true });

    try {
      const response = await api.confirmChatAction(currentConversationId, actionId, overrides);

      // Mark the pending action message as confirmed
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg.pendingAction?.id === actionId
            ? { ...msg, pendingAction: undefined }
            : msg,
        ),
      }));

      // Add the result message. Use the server-assigned id so the shared-chat
      // poller can dedup it (a client-random id would be re-added on next poll).
      const resultMessage: ChatMessage = {
        id: response.assistantMessageId ?? generateUUID(),
        conversationId: currentConversationId,
        role: 'assistant',
        content: response.message,
        createdAt: response.assistantCreatedAt ? new Date(response.assistantCreatedAt) : new Date(),
        actionResult: response.actionResult as ChatActionResult | undefined,
      };

      set((state) => ({
        messages: [...state.messages, resultMessage],
        isConfirming: false,
      }));
    } catch (error) {
      set({
        isConfirming: false,
        error: error instanceof Error ? error.message : i18n.t('errors.chatError'),
      });
    }
  },

  rejectAction: async (actionId: string, reason?: string) => {
    const { currentConversationId } = get();
    if (!currentConversationId) return;

    set({ isConfirming: true });

    try {
      const response = await api.rejectChatAction(currentConversationId, actionId, reason);

      // Remove the pending action from the message
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg.pendingAction?.id === actionId
            ? { ...msg, pendingAction: undefined }
            : msg,
        ),
      }));

      // Add the rejection message. Use the server-assigned id so the
      // shared-chat poller can dedup it instead of re-adding a copy.
      const rejectMessage: ChatMessage = {
        id: response.assistantMessageId ?? generateUUID(),
        conversationId: currentConversationId,
        role: 'assistant',
        content: response.message,
        createdAt: response.assistantCreatedAt ? new Date(response.assistantCreatedAt) : new Date(),
      };

      set((state) => ({
        messages: [...state.messages, rejectMessage],
        isConfirming: false,
      }));
    } catch (error) {
      set({ isConfirming: false });
    }
  },

  addMessage: (message: ChatMessage) => {
    set((state) => ({
      messages: [...state.messages, message],
    }));
  },

  setConversationId: (id: string) => {
    set({ currentConversationId: id });
  },

  startNewConversation: () => {
    set({
      currentConversationId: null,
      messages: [],
      error: null,
      currentIsShared: false,
      currentIsOwner: true,
      lastSyncedAt: null,
    });
  },

  loadConversations: async () => {
    // Read by the desktop conversation rail (ABA-513, `resolveRailState`)
    // ONLY — mobile's `ChatHistorySheet` still keys its own loading UI off
    // the unrelated `isLoading` flag. Set BEFORE the try so a caller that
    // reads it synchronously right after invoking this (the rail's own
    // bounded-wait timer) always observes 'loading' first.
    set({ conversationsStatus: 'loading' });
    try {
      // Show cached conversations immediately
      const authStore = await import('@/stores/authStore');
      const userId = authStore.useAuthStore.getState().user?.id;
      if (!userId) {
        // Screen requires auth, so this shouldn't happen in practice; leave
        // the flag at 'idle' rather than stuck 'loading' forever.
        set({ conversationsStatus: 'idle' });
        return;
      }

      const { useAccountStore } = await import('@/stores/accountStore');
      const accountId = useAccountStore.getState().currentAccountId ?? undefined;
      const cached = await chatRepository.getConversations(userId, accountId);
      if (cached.length > 0) {
        set({ conversations: cached });
      }

      // Refresh from API
      const remote = await api.getChatConversations();
      const conversations: import('@budget/shared-types').ChatConversation[] = remote.map((c) => ({
        id: c.id,
        userId,
        // The list endpoint is scoped by X-Account-Id, so every row belongs to
        // the account captured above; stamp it so the local cache can be scoped.
        accountId,
        isShared: c.isShared,
        title: c.title ?? undefined,
        isPinned: c.isPinned,
        createdAt: new Date(c.createdAt),
        updatedAt: new Date(c.updatedAt),
      }));

      set({
        conversations,
        ownedConversationIds: remote.filter((c) => c.isOwner).map((c) => c.id),
        conversationsStatus: 'ready',
      });

      // Upsert into SQLite
      for (const conv of conversations) {
        await chatRepository.upsertConversation(conv);
      }
    } catch {
      // Non-fatal for mobile (which never reads this flag): leave whatever
      // conversations are already in state, but flag the failure so the
      // desktop rail can offer a retry rather than silently looking like a
      // genuinely conversation-less account.
      set({ conversationsStatus: 'error' });
    }
  },

  loadConversation: async (conversationId: string) => {
    set({ isLoading: true, error: null, currentConversationId: conversationId });

    try {
      // Paint from SQLite cache immediately
      const cached = await chatRepository.getMessages(conversationId);
      if (cached.length > 0) {
        set({
          messages: cached.map((m) => ({
            id: m.id,
            conversationId: m.conversationId,
            role: m.role as 'user' | 'assistant' | 'system',
            content: m.content,
            senderUserId: m.senderUserId,
            senderName: m.senderName,
            mentionedUserIds: m.mentionedUserIds,
            tokensUsed: m.tokensUsed,
            createdAt: m.createdAt,
          })),
        });
      }

      // Resolve the conversation's shared flag from the list. On a deep link
      // (push tap) the list may not be loaded yet, so fetch it once as a fallback
      // — without it, currentIsShared stays false and polling never starts.
      let conv = get().conversations.find((c) => c.id === conversationId);
      if (!conv) {
        await get().loadConversations();
        conv = get().conversations.find((c) => c.id === conversationId);
      }
      const isShared = conv?.isShared ?? false;
      const isOwner = get().ownedConversationIds.includes(conversationId);

      // Fetch from API (up to 50 messages, pending_action filtered server-side)
      const remote = await api.getChatConversationMessages(conversationId);
      const messages: ChatMessage[] = remote.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
        senderUserId: m.senderUserId ?? undefined,
        senderName: m.senderName ?? undefined,
        mentionedUserIds: m.mentionedUserIds,
        tokensUsed: m.tokensUsed ?? undefined,
        createdAt: new Date(m.createdAt),
      }));

      const lastSyncedAt = messages.length > 0 ? messages[messages.length - 1].createdAt.toISOString() : null;
      set({ messages, isLoading: false, currentIsShared: isShared, currentIsOwner: isOwner, lastSyncedAt });

      // Persist to SQLite (all API messages always have conversationId)
      for (const msg of messages) {
        if (msg.conversationId) {
          await chatRepository.upsertMessage(msg as import('@budget/shared-types').ChatMessage);
        }
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : i18n.t('errors.loadConversationFailed'),
        isLoading: false,
      });
    }
  },

  clearMessages: () => {
    set({
      messages: [],
      currentConversationId: null,
      currentIsShared: false,
      currentIsOwner: true,
      lastSyncedAt: null,
    });
  },

  setConversationShared: async (isShared: boolean) => {
    const { currentConversationId } = get();
    if (!currentConversationId) {
      set({ currentIsShared: isShared });
      return;
    }
    try {
      const res = await api.setChatConversationShared(currentConversationId, isShared);
      set((state) => ({
        currentIsShared: res.isShared,
        conversations: state.conversations.map((c) => (c.id === currentConversationId ? { ...c, isShared: res.isShared } : c)),
      }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : i18n.t('errors.chatError') });
    }
  },

  renameConversation: async (conversationId: string, title: string) => {
    const prevConversations = get().conversations;
    const prev = prevConversations.find((c) => c.id === conversationId);
    if (!prev) return;

    const trimmed = title.trim();
    const optimistic = { ...prev, title: trimmed };

    set({ conversations: prevConversations.map((c) => (c.id === conversationId ? optimistic : c)) });
    await chatRepository.upsertConversation(optimistic);

    try {
      const res = await api.renameChatConversation(conversationId, trimmed);
      // Reconcile with the server's own value (defensive — should already
      // match what was just sent). `updatedAt` is deliberately left alone:
      // the server writes it back unchanged (see chat.service.ts), so
      // re-sorting here would be wrong.
      const reconciled = { ...optimistic, title: res.title ?? undefined };
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? reconciled : c)),
      }));
      await chatRepository.upsertConversation(reconciled);
    } catch (error) {
      console.warn('[chatStore] renameConversation failed', error);
      set({ conversations: prevConversations });
      await chatRepository.upsertConversation(prev);
      throw error;
    }
  },

  deleteConversation: async (conversationId: string) => {
    const prevConversations = get().conversations;
    const removed = prevConversations.find((c) => c.id === conversationId);
    if (!removed) return;

    const wasOpen = get().currentConversationId === conversationId;

    set({ conversations: prevConversations.filter((c) => c.id !== conversationId) });
    // A hard delete has no undo (chat() self-heals an unresolvable id into a
    // fresh conversation), so the open transcript must not keep pointing at
    // a row that is gone — even before the server confirms.
    if (wasOpen) {
      get().startNewConversation();
    }
    // Mirror the removal into the cache optimistically too, so a kill mid-request
    // can't resurrect the deleted row on the next cold start's cache-first paint.
    await chatRepository.deleteConversation(conversationId);

    try {
      await api.deleteChatConversation(conversationId);
    } catch (error) {
      // The row is restored on failure, per design; the transcript reset (if
      // it was the open conversation) is deliberately NOT undone — there is
      // nothing dangerous left open, and the design names only the row as
      // needing restoration.
      console.warn('[chatStore] deleteConversation failed', error);
      set({ conversations: prevConversations });
      await chatRepository.upsertConversation(removed);
      throw error;
    }
  },

  setConversationPinned: async (conversationId: string, pinned: boolean) => {
    const prevConversations = get().conversations;
    const prev = prevConversations.find((c) => c.id === conversationId);
    if (!prev) return;

    // Optimistic flip AND re-sort using the exact rule the server applies
    // (pins first, then updatedAt desc) — the one tested pure function used
    // by both this optimistic reorder and the render, so the two can't drift.
    const optimisticList = sortConversationsForDisplay(
      prevConversations.map((c) => (c.id === conversationId ? { ...c, isPinned: pinned } : c)),
    );
    set({ conversations: optimisticList });
    const optimisticRow = optimisticList.find((c) => c.id === conversationId) ?? { ...prev, isPinned: pinned };
    await chatRepository.upsertConversation(optimisticRow);

    try {
      await api.setChatConversationPinned(conversationId, pinned);
    } catch (error) {
      console.warn('[chatStore] setConversationPinned failed', error);
      set({ conversations: prevConversations });
      await chatRepository.upsertConversation(prev);
      throw error;
    }
  },

  pollNewMessages: async () => {
    const { currentConversationId, lastSyncedAt } = get();
    if (!currentConversationId) return;
    try {
      const remote = await api.pollChatMessages(currentConversationId, lastSyncedAt ?? undefined);
      if (remote.length === 0) return;
      const mapped = remote.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
        senderUserId: m.senderUserId ?? undefined,
        senderName: m.senderName ?? undefined,
        mentionedUserIds: m.mentionedUserIds,
        tokensUsed: m.tokensUsed ?? undefined,
        createdAt: new Date(m.createdAt),
      }));
      // Dedup against the state AS IT IS NOW (after the network await), not the
      // snapshot taken before it. During the request, sendMessage may have
      // reconciled the sender's optimistic tempId to its server id — filtering
      // against the stale snapshot would re-add that message as a duplicate.
      const existingIds = new Set(get().messages.map((m) => m.id));
      const fresh = mapped.filter((m) => !existingIds.has(m.id));
      if (fresh.length === 0) return;
      const newest = remote[remote.length - 1].createdAt;
      set((state) => ({ messages: [...state.messages, ...fresh], lastSyncedAt: newest }));
      for (const msg of fresh) {
        if (msg.conversationId) await chatRepository.upsertMessage(msg as import('@budget/shared-types').ChatMessage);
      }
    } catch {
      // non-fatal
    }
  },

  startPolling: () => {
    const { isPolling } = get();
    if (isPolling || pollTimer) return;
    set({ isPolling: true });
    pollTimer = setInterval(() => { get().pollNewMessages(); }, 4000);
  },

  stopPolling: () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    set({ isPolling: false });
  },

  // A `ChatConversation` belongs to one account (its `accountId`) and one
  // user's session, so this is the one place that clears everything this
  // store holds — called from BOTH boundaries a conversation must not cross:
  // `accountStore`'s `clearAccountScopedCaches()` on an account switch, and
  // `logoutAction`'s teardown block on sign-out. Before this existed, neither
  // boundary cleared anything here, so a conversation list (and its messages)
  // was still on screen after switching accounts — a composer that would post
  // into the wrong account's conversation — and survived sign-out outright,
  // readable by the next person to sign in on that browser — the same class
  // of finding ABA-507's `7f39d511` ("Fix inflation-shield cache surviving
  // sign-out and leaking across accounts") made for `inflationShieldStore`.
  // That commit's subject carries no ABA prefix, but the issue body names it
  // explicitly as part of that work — checked via the issue text, not just
  // the commit subject, after an earlier pass of mine wrongly called the
  // citation invented.
  //
  // Also stops the module-level poll timer: without this, an interval left
  // running from a shared conversation would keep firing after the state it
  // reads has been cleared. `pollNewMessages` early-returns once
  // `currentConversationId` is null, so a live timer alone is harmless, but an
  // account-scoped teardown should not leave one running regardless.
  reset: () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    useChatPinsStore.getState().reset();
    set({
      conversations: [],
      currentConversationId: null,
      messages: [],
      isLoading: false,
      isConfirming: false,
      error: null,
      currentIsShared: false,
      currentIsOwner: true,
      ownedConversationIds: [],
      lastSyncedAt: null,
      isPolling: false,
      conversationsStatus: 'idle',
    });
  },
}));
