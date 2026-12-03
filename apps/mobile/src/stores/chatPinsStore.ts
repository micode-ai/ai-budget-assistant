import { create } from 'zustand';
import { api } from '@/services/api';

/** Mirrors the server cap (`MAX_PINNED_QUESTIONS`, docs/contracts/chat-pinned-questions.md). */
export const MAX_PINNED_QUESTIONS = 8;

export interface PinnedQuestion {
  id: string;
  text: string;
  createdAt: string;
}

interface ChatPinsState {
  pins: PinnedQuestion[];
  loaded: boolean;
  load: () => Promise<void>;
  /** Resolves `'limit'` when 8 are already pinned; re-throws other failures. */
  pin: (text: string) => Promise<'ok' | 'limit'>;
  unpin: (id: string) => Promise<void>;
  reset: () => void;
}

export const useChatPinsStore = create<ChatPinsState>((set, get) => ({
  pins: [],
  loaded: false,

  load: async () => {
    try {
      const pins = await api.getPinnedQuestions();
      set({ pins, loaded: true });
    } catch (error) {
      // Expected while offline — never console.error (LogBox overlay).
      console.warn('[chatPinsStore] load failed', error);
    }
  },

  pin: async (rawText) => {
    const text = rawText.trim();
    if (!text) return 'ok';
    const { pins } = get();
    if (pins.some((p) => p.text === text)) return 'ok';
    if (pins.length >= MAX_PINNED_QUESTIONS) return 'limit';
    try {
      const created = await api.pinQuestion(text);
      set((s) => (s.pins.some((p) => p.id === created.id) ? s : { pins: [...s.pins, created] }));
      return 'ok';
    } catch (error) {
      if ((error as { code?: string })?.code === 'PIN_LIMIT_REACHED') return 'limit';
      console.warn('[chatPinsStore] pin failed', error);
      throw error;
    }
  },

  unpin: async (id) => {
    const prev = get().pins;
    set({ pins: prev.filter((p) => p.id !== id) });
    try {
      await api.unpinQuestion(id);
    } catch (error) {
      console.warn('[chatPinsStore] unpin failed', error);
      set({ pins: prev });
      throw error;
    }
  },

  reset: () => set({ pins: [], loaded: false }),
}));
