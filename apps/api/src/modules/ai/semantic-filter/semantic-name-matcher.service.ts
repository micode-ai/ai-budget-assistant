import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { createOpenAi } from '../../../common/utils/openai-client';
import { NO_REASONING, resolveCheapModel } from '../services/model-resolver';
import { parseMatchedIndices } from '../utils/semantic-filter';
import { logCacheUsage } from '../utils/log-cache-usage';
import { sanitizeForPrompt } from '../utils/sanitize';

/**
 * Maps a free-text topic ("ремонт", "renovation") to the spending-category NAMES it
 * covers, across languages. Same technique as SemanticExpenseFilterService: a numbered
 * list, the model answers with line numbers, never with ids or names. Any failure is
 * "no match" — never "everything".
 */
@Injectable()
export class SemanticNameMatcherService {
  private readonly openai: OpenAI;
  private readonly logger = new Logger(SemanticNameMatcherService.name);

  constructor(private readonly configService: ConfigService) {
    this.openai = createOpenAi(this.configService.get<string>('OPENAI_API_KEY'), 'quick');
  }

  /**
   * Returns the 0-based indices into `names` the subject refers to; `[]` is a genuine
   * "no match". `null` means the model call or its JSON failed — the caller must not
   * cache that as "no match".
   */
  async match(names: string[], subject: string): Promise<number[] | null> {
    const topic = sanitizeForPrompt(subject.trim());
    if (names.length === 0 || !topic) return [];

    const lines = names.map((n, i) => `${i + 1}. ${sanitizeForPrompt(n)}`).join('\n');
    const prompt = `The user asked about their spending on: "${topic}".

Below is a numbered list of the user's spending categories. Which of these categories does the user mean by "${topic}"?
The subject may be written in ANY language and the category names in ANOTHER (e.g. a Russian subject, Polish
category names); compare meanings, not spellings. Include a category only if the subject clearly covers it —
do not include loosely related or generic categories. If none fit, return {"indices": []}.
Return ONLY valid JSON with the LINE NUMBERS, e.g. {"indices": [1, 3]}.

Categories:
${lines}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: resolveCheapModel(),
        ...NO_REASONING,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
        max_completion_tokens: 512,
        response_format: { type: 'json_object' },
      });
      logCacheUsage(this.logger, 'chart-subject-semantic', response.usage);
      const raw = response.choices[0]?.message?.content || '{}';
      JSON.parse(raw); // unparseable output is a failure, not "no match"
      const matched = [...parseMatchedIndices(raw, names.length)].map((i) => i - 1);
      return matched.sort((a, b) => a - b);
    } catch (err) {
      this.logger.warn(`[ai/chart-subject-semantic] model call failed: ${err}`);
      return null;
    }
  }
}
