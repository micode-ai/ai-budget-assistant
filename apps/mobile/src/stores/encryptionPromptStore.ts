import { create } from 'zustand';

/**
 * The "unlock encryption" question. A write on an encrypted account asks it instead of sending
 * readable text, and goes on or fails with the answer.
 */
interface EncryptionPromptState {
  visible: boolean;
  /**
   * Resolves true once unlocked, here or in Settings. Put off, a `patient` write goes on waiting
   * for the next unlock; any other gets false. Also false when nothing can show the question.
   */
  requestUnlock: (options?: { patient?: boolean }) => Promise<boolean>;
  /** For work nobody is waiting on: shows the question once per session. */
  suggestUnlock: () => void;
  /** "Not now". */
  putOff: () => void;
  /** Hides the question without answering it: the user goes to Settings to recover access. */
  hide: () => void;
  /** Lets every waiting write go on. Returns whether there was one. */
  unlocked: () => boolean;
  /** Sign-out: everything waiting fails. */
  reset: () => void;
  setHostMounted: (mounted: boolean) => void;
}

let hostMounted = false;
let suggested = false;
let waiters: { resolve: (unlocked: boolean) => void; patient: boolean }[] = [];

function settle(unlocked: boolean, which: (w: (typeof waiters)[number]) => boolean = () => true): boolean {
  const settled = waiters.filter(which);
  waiters = waiters.filter((w) => !which(w));
  for (const w of settled) w.resolve(unlocked);
  return settled.length > 0;
}

export const useEncryptionPromptStore = create<EncryptionPromptState>()((set) => ({
  visible: false,
  requestUnlock: ({ patient = false } = {}) => {
    if (!hostMounted) return Promise.resolve(false);
    set({ visible: true });
    return new Promise((resolve) => waiters.push({ resolve, patient }));
  },
  suggestUnlock: () => {
    if (!hostMounted || suggested) return;
    suggested = true;
    set({ visible: true });
  },
  putOff: () => {
    set({ visible: false });
    settle(false, (w) => !w.patient);
  },
  hide: () => set({ visible: false }),
  unlocked: () => {
    set({ visible: false });
    return settle(true);
  },
  reset: () => {
    suggested = false;
    set({ visible: false });
    settle(false);
  },
  setHostMounted: (mounted) => {
    hostMounted = mounted;
  },
}));
