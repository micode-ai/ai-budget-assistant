import { create } from 'zustand';

export interface PdfPasswordPrompt {
  fileName?: string;
  /** The last password sent did not open the file. */
  incorrect: boolean;
  resolve: (password: string | null) => void;
}

interface PdfPasswordState {
  prompt: PdfPasswordPrompt | null;
  /** Shows the dialog; resolves to the typed password, or null when the user cancels. */
  ask: (opts: { fileName?: string; incorrect: boolean }) => Promise<string | null>;
  answer: (password: string | null) => void;
}

/** Backs `PdfPasswordHost`. Never persisted: the password itself is not even kept here. */
export const usePdfPasswordStore = create<PdfPasswordState>((set, get) => ({
  prompt: null,
  ask: (opts) =>
    new Promise((resolve) => {
      // One dialog at a time: a newer file replaces the older question.
      get().prompt?.resolve(null);
      set({ prompt: { ...opts, resolve } });
    }),
  answer: (password) => {
    const { prompt } = get();
    set({ prompt: null });
    prompt?.resolve(password);
  },
}));
