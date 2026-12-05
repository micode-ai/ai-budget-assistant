import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { hintKey, type HintId } from '../features/contextHints/hintTypes';

const mmkv = new MMKV({ id: 'context-hints' });
const KEY = 'dismissed';

/** Pure so the parse is testable without MMKV. Anything unreadable resolves to an empty set. */
export function resolveDismissedHints(read: (key: string) => string | undefined): Set<string> {
  const raw = read(KEY);
  if (!raw) return new Set();
  try {
    const p: unknown = JSON.parse(raw);
    if (!Array.isArray(p)) return new Set();
    return new Set(p.filter((v): v is string => typeof v === 'string' && v.length > 0));
  } catch {
    return new Set();
  }
}

interface ContextHintStoreState {
  /** `${hintId}:${subject}` keys the user dismissed (✕ or completed the action). Forever, on this device. */
  dismissed: Set<string>;
  dismiss: (id: HintId, subject: string) => void;
  /** Called on sign-out. Nothing here leaves the device. */
  reset: () => void;
}

/**
 * Context-hint dismissals (MMKV `context-hints`). A new Set on every change so selectors re-render.
 * H6 (merchant variants) keeps using `merchantSuggestionStore` dismissals, not this store.
 */
export const useContextHintStore = create<ContextHintStoreState>((set, get) => ({
  dismissed: resolveDismissedHints((k) => mmkv.getString(k)),
  dismiss: (id, subject) => {
    const key = hintKey(id, subject);
    if (get().dismissed.has(key)) return;
    const next = new Set(get().dismissed);
    next.add(key);
    mmkv.set(KEY, JSON.stringify([...next]));
    set({ dismissed: next });
  },
  reset: () => {
    mmkv.delete(KEY);
    set({ dismissed: new Set() });
  },
}));
