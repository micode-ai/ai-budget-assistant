import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { hintKey, type HintId } from '../features/contextHints/hintTypes';
import { claimPostSave, type PostSaveHint } from '../features/contextHints/postSaveQueue';

const mmkv = new MMKV({ id: 'context-hints' });
const KEY = 'dismissed';

/**
 * Other per-device hint memory kept in the same `context-hints` instance (H14's
 * `lastFilter:{userId}:{accountId}`), so the sign-out `reset()` clears it with the dismissals.
 */
export function readHintMemory(key: string): string | undefined {
  return mmkv.getString(key);
}

export function writeHintMemory(key: string, value: string): void {
  mmkv.set(key, value);
}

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
  /**
   * The session post-save queue (`postSaveQueue.ts`) — one item, NOT persisted. Decided at save time,
   * drawn by the focused landing screen of the same account.
   */
  postSave: PostSaveHint | null;
  /** Replaces any queued item. */
  queuePostSave: (h: PostSaveHint) => void;
  /** The queued item when `claimPostSave` allows it, removing it from the queue; otherwise `null` (it stays). */
  takePostSave: (currentAccountId: string | null, focused: boolean) => PostSaveHint | null;
  clearPostSave: () => void;
  /**
   * Called on sign-out: clears the queue and the WHOLE `context-hints` MMKV instance (dismissals
   * and any other hint memory kept there). Nothing here leaves the device.
   */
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
  postSave: null,
  queuePostSave: (h) => set({ postSave: h }),
  takePostSave: (currentAccountId, focused) => {
    const claimed = claimPostSave(get().postSave, currentAccountId, focused);
    if (claimed) set({ postSave: null });
    return claimed;
  },
  clearPostSave: () => {
    if (get().postSave !== null) set({ postSave: null });
  },
  reset: () => {
    mmkv.clearAll();
    set({ dismissed: new Set(), postSave: null });
  },
}));
