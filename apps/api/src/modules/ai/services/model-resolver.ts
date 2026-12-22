/**
 * Spread into EVERY chat.completions.create call (ABA-1011). The GPT-6 models reason by default, and with
 * reasoning on they answer 400 to `temperature` and to function calling in Chat Completions; reasoning
 * tokens would also eat the output budget. They reject `max_tokens` too: use `max_completion_tokens`.
 * `openai-call-params.spec.ts` checks every call site.
 * The cast: 'none' is newer than the installed SDK's type.
 */
export const NO_REASONING = { reasoning_effort: 'none' as unknown as 'low' };

export const AI_MODEL_MAP: Record<string, string> = {
  fast: 'gpt-6-luna',
  balanced: 'gpt-6-luna',
  quality: 'gpt-6-sol',
};

export const AI_MAX_TOKENS_MAP: Record<string, number> = {
  fast: 1500,
  balanced: 2000,
  quality: 3000,
};

export const AI_COST_MULTIPLIER: Record<string, number> = {
  fast: 0.75,
  balanced: 1.0,
  quality: 1.5,
};

export function resolveAiModel(pref?: string): { model: string; maxTokens: number } {
  const key = pref && pref in AI_MODEL_MAP ? pref : 'balanced';
  return {
    model: AI_MODEL_MAP[key],
    maxTokens: AI_MAX_TOKENS_MAP[key],
  };
}

export function getAiCostMultiplier(pref?: string): number {
  return AI_COST_MULTIPLIER[pref || 'balanced'] ?? 1.0;
}

/**
 * Model used for low-reasoning tasks where output is short, structured, and
 * largely classification: confirmation rendering, single-field categorization,
 * tag/project picking, split assignment. Independent of user's aiModel
 * preference — that preference is reserved for the main chat reasoning turn.
 */
export const CHEAP_MODEL = 'gpt-6-luna';

export function resolveCheapModel(): string {
  return CHEAP_MODEL;
}
