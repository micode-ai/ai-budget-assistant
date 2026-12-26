import { create } from 'zustand';
import type { UserNotification } from '@budget/shared-types';
import { api } from '@/services/api';

/** The user's notification history. Per user, not per account: kept across account switches. */
interface NotificationHistoryState {
  items: UserNotification[];
  unreadCount: number;
  isLoading: boolean;
  /** The last load failed: an empty list must then not read as "no notifications". */
  loadFailed: boolean;
  load: () => Promise<void>;
  markRead: (id: string) => void;
  markAllRead: () => void;
  reset: () => void;
}

/** Bumped by `reset`, so a response for the previous user is dropped. */
let generation = 0;

export const useNotificationHistoryStore = create<NotificationHistoryState>((set, get) => ({
  items: [],
  unreadCount: 0,
  isLoading: false,
  loadFailed: false,

  async load() {
    const mine = generation;
    set({ isLoading: true });
    try {
      const { items, unreadCount } = await api.listNotifications();
      if (mine !== generation) return;
      set({ items, unreadCount, isLoading: false, loadFailed: false });
    } catch (e) {
      if (mine !== generation) return;
      console.warn('Failed to load notifications:', e);
      set({ isLoading: false, loadFailed: true });
    }
  },

  markRead(id) {
    const { items, unreadCount } = get();
    const target = items.find((n) => n.id === id);
    if (!target || target.readAt) return;
    set({
      items: items.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      unreadCount: Math.max(0, unreadCount - 1),
    });
    api.markNotificationRead(id).catch((e) => console.warn('Failed to mark notification read:', e));
  },

  markAllRead() {
    const now = new Date().toISOString();
    set((s) => ({
      items: s.items.map((n) => (n.readAt ? n : { ...n, readAt: now })),
      unreadCount: 0,
    }));
    api.markAllNotificationsRead().catch((e) => console.warn('Failed to mark notifications read:', e));
  },

  reset() {
    generation += 1;
    set({ items: [], unreadCount: 0, isLoading: false, loadFailed: false });
  },
}));
