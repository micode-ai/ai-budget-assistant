import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { MAX_QUEUED_RECEIPTS, type QueuedReceipt } from '@/features/receiptQueue/receiptQueue';
import { deleteQueueFiles, saveQueueFiles } from '@/features/receiptQueue/queueFiles';

const mmkv = new MMKV({ id: 'receipt-queue-storage' });
const KEY = 'items';

function readItems(): QueuedReceipt[] {
  try {
    const parsed = JSON.parse(mmkv.getString(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export type QueueAddResult = 'saved' | 'full' | 'failed';

interface ReceiptQueueState {
  /** Every waiting receipt on the device; read through `queuedFor`. */
  items: QueuedReceipt[];
  /** A waiting receipt is open on screen. */
  reading: boolean;
  setReading: (reading: boolean) => void;
  add: (input: { userId: string; accountId: string; uris: string[] }) => Promise<QueueAddResult>;
  remove: (id: string) => void;
  /** A sign-out the user asked for: that user's waiting photos go, nobody else's. */
  clearUser: (userId: string) => void;
}

let seq = 0;

export const useReceiptQueueStore = create<ReceiptQueueState>()((set, get) => {
  const persist = (items: QueuedReceipt[]) => {
    mmkv.set(KEY, JSON.stringify(items));
    set({ items });
  };

  return {
    items: readItems(),
    reading: false,
    setReading: (reading) => set({ reading }),

    add: async ({ userId, accountId, uris }) => {
      if (get().items.filter((i) => i.userId === userId).length >= MAX_QUEUED_RECEIPTS) return 'full';
      seq += 1;
      const capturedAt = Date.now();
      const id = `${capturedAt}-${seq}`;
      try {
        const files = await saveQueueFiles(id, uris);
        persist([...get().items, { id, userId, accountId, capturedAt, files }]);
        return 'saved';
      } catch (e) {
        console.warn('[receiptQueue] photo not kept:', e instanceof Error ? e.message : String(e));
        return 'failed';
      }
    },

    remove: (id) => {
      const item = get().items.find((i) => i.id === id);
      if (!item) return;
      persist(get().items.filter((i) => i.id !== id));
      void deleteQueueFiles(item.files);
    },

    clearUser: (userId) => {
      const gone = get().items.filter((i) => i.userId === userId);
      if (gone.length === 0) return;
      persist(get().items.filter((i) => i.userId !== userId));
      void deleteQueueFiles(gone.flatMap((i) => i.files));
    },
  };
});
