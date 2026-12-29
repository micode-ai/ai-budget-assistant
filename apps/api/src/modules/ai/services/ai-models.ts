/**
 * Every OpenAI model id the API calls, by purpose (`ai-models.spec.ts` rejects a literal anywhere else).
 * When OpenAI retires a model, this is the only file to change; check the call parameters too.
 */
export const AI_MODELS = {
  /** The main chat reasoning turn, by the user's `aiModel` preference. */
  chat: {
    fast: 'gpt-6-luna',
    balanced: 'gpt-6-luna',
    quality: 'gpt-6-sol',
  },

  /** Short, structured, largely classification tasks. */
  cheap: 'gpt-6-luna',

  // One model for receipt OCR regardless of the user's general aiModel pref: reading quality must not
  // depend on it. ABA-1011 measured 24 reads of the synthetic long receipts (clean and photo-like):
  // gpt-6-luna reconciled 24, gpt-6-sol 22, the retired gpt-4.1 13.
  receiptOcr: 'gpt-6-luna',

  // Same vision model as receipt OCR — a price tag is small, but its digits are
  // just as easy to misread (a comma lost turns 4,99 into 499).
  priceTag: 'gpt-6-luna',

  // Same vision model as receipt OCR and price tags: leaflet digits are just as easy to misread.
  leafletRead: 'gpt-6-luna',

  // Bills and payment schedules: the same misread digits as a receipt.
  utilityDocument: 'gpt-6-luna',

  // A text-only pairing of two short lists — the cheap model is enough.
  leafletMatch: 'gpt-6-luna',

  /** Replaces whisper-1, which OpenAI switches off on 2027-02-26 (ABA-1013). */
  transcribe: 'gpt-transcribe',

  // A chat model asked to read aloud: OpenAI has no dedicated TTS model after 2027-01-06 (ABA-1012).
  // Not a reasoning model, so it takes no NO_REASONING.
  speech: 'gpt-audio-1.5',

  /** Stored vectors are compared with new ones: changing it needs the stored embeddings rebuilt. */
  embedding: 'text-embedding-3-small',
};
