import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { createOpenAi } from '../../../common/utils/openai-client';
import { NO_REASONING, resolveCheapModel } from '../services/model-resolver';
import {
  buildCandidateLines,
  parseMatchedIndices,
  deterministicMatchIndices,
  type FilterExpense,
} from '../utils/semantic-filter';
import { logCacheUsage } from '../utils/log-cache-usage';

@Injectable()
export class SemanticExpenseFilterService {
  private readonly openai: OpenAI;
  private readonly logger = new Logger(SemanticExpenseFilterService.name);

  constructor(private readonly configService: ConfigService) {
    this.openai = createOpenAi(this.configService.get<string>('OPENAI_API_KEY'), 'quick');
  }

  /**
   * Semantic expense filter: given a list of expenses and a user's natural-language
   * keyword (in any language), return the set of expense IDs that are semantically
   * related to the keyword.
   *
   * The cheap model is asked to return matching INDICES (small integers) rather than
   * UUIDs — small models cannot reliably echo 36-char UUIDs and truncate long output,
   * which silently dropped nearly every match. A deterministic substring pass is
   * unioned in so exact / same-language matches never depend on the model, and is the
   * safe fallback if the model call fails (we NEVER fall back to "return everything").
   *
   * This handles multilingual product names, brand variants, typos, and new products
   * without any stored mappings.
   */
  async filter(expenses: FilterExpense[], keyword: string): Promise<Set<string>> {
    if (expenses.length === 0) return new Set();

    // Deterministic substring matches — always correct, zero model dependency.
    const deterministic = deterministicMatchIndices(expenses, keyword);

    const lines = buildCandidateLines(expenses);
    const prompt = `You are a semantic expense classifier. The user is looking for expenses related to: "${keyword}".

The search term may be written in ANY language and may contain typos, slang, abbreviations, or
grammatical variants (declensions, plural/singular, cases). Interpret it forgivingly — figure out the
intended product/category first, then match.

Below is a numbered list of expense entries, one per line, in the format "N. description [merchant] (category)".
The descriptions can be in a DIFFERENT language than the search term (e.g. Polish receipts).
Return a JSON object with a single key "indices" containing an array of the LINE NUMBERS (integers) of entries semantically related to the intended term.
Consider: synonyms, brand names and sub-brands, product variants, related items, misspellings, and
translations/equivalents in ANY language. Examples: "пиво"/"пивка"/"beeer"/"cerveza"/"biere" all mean beer,
which matches "Piwo Żywiec", "Heineken", "Tyskie", "Lech".
Be inclusive — if in doubt, include the entry. If none match, return {"indices": []}.
Return ONLY valid JSON, e.g. {"indices": [1, 4, 7]}.

Expenses:
${lines}`;

    let llmIndices = new Set<number>();
    try {
      const response = await this.openai.chat.completions.create({
        model: resolveCheapModel(),
        ...NO_REASONING,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
        max_completion_tokens: 4096,
        response_format: { type: 'json_object' },
      });
      logCacheUsage(this.logger, 'chat-semantic-filter', response.usage);
      const raw = response.choices[0]?.message?.content || '{}';
      llmIndices = parseMatchedIndices(raw, expenses.length);
    } catch (err) {
      // Degrade to deterministic-only matches (worst case: "none found"), never "all".
      this.logger.warn(`[ai/semantic-filter] LLM failed, using substring matches only: ${err}`);
    }

    // Union the two passes and map 1-based indices back to expense IDs.
    const matchedIds = new Set<string>();
    for (const idx of new Set([...deterministic, ...llmIndices])) {
      const e = expenses[idx - 1];
      if (e) matchedIds.add(e.id);
    }

    this.logger.log(
      `[ai/semantic-filter] keyword="${keyword}" total=${expenses.length} llm=${llmIndices.size} substring=${deterministic.size} matched=${matchedIds.size}`,
    );
    return matchedIds;
  }
}
