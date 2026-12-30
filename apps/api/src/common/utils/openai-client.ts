import OpenAI from 'openai';

/**
 * The SDK waits 10 minutes and repeats twice by default, so one stalled call held a request, and its
 * memory, for half an hour. Every client is made here with a limit that fits its work.
 */
const LIMITS = {
  /** One short classification; every caller has a fallback. */
  quick: { timeout: 20_000, maxRetries: 1 },
  /** Chat, stories, parsing a sentence. */
  chat: { timeout: 50_000, maxRetries: 1 },
  /** Reading images, PDFs and audio. */
  recognition: { timeout: 90_000, maxRetries: 1 },
} as const;

export type OpenAiWork = keyof typeof LIMITS;

export function createOpenAi(apiKey: string | undefined, work: OpenAiWork): OpenAI {
  return new OpenAI({ apiKey, ...LIMITS[work] });
}
