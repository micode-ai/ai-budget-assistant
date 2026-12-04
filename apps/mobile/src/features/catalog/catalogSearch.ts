import type { HelpSection } from '../../help/content';
import { searchHelpSections, type HelpSearchResult } from '../../help/helpSearch';
import { normalizeForSearch } from './catalogText';
import type { FeatureEntry } from './featureRegistry';

export interface SettingsSearchItem {
  key: string;
  label: string;
  description: string;
  keywords: string;
  route: string;
}

export interface CatalogSearchInput {
  query: string;
  /** Already filtered to what the user may see. */
  features: { entry: FeatureEntry; title: string; description: string; keywords: string }[];
  settings: SettingsSearchItem[];
  help: HelpSection[];
}

export interface CatalogSearchResult {
  features: FeatureEntry[];
  settings: SettingsSearchItem[];
  help: HelpSearchResult[];
}

export const SEARCH_CAPS = { features: 8, settings: 5, help: 5 } as const;

export const settingsKeywordsKey = (key: string) => `settingsKeywords.${key}`;

/**
 * Word separators for an engine without Unicode property escapes (see `createWordSplit`).
 */
// Character class, range by range:
//   \s          whitespace
//   !-/         ASCII ! " # $ % & ' ( ) * + , - . /
//   :-@         ASCII : ; < = > ? @
//   [-`         ASCII [ \ ] ^ _ `
//   {-~         ASCII { | } ~
//   U+00A0-00BF Latin-1 punctuation: no-break space, « », ¿, ¡, §, ° …
//   U+2000-206F General Punctuation: typographic spaces, dashes, curly quotes, …
export const WORD_SPLIT_FALLBACK = /[\s!-/:-@[-`{-~\u00a0-\u00bf\u2000-\u206f]+/;

/**
 * Splits text into words on anything that is not a letter or a digit, in any script. The
 * Unicode-property regex is built at runtime so an engine without `\p{…}` / the `u` flag (an old
 * Hermes) cannot fail at module load: it falls back to whitespace plus ASCII, Latin-1 and general
 * punctuation (quotes, dashes) — enough for every word our locales write.
 */
export function createWordSplit(
  build: () => RegExp = () => new RegExp('[^\\p{L}\\p{N}]+', 'u')
): RegExp {
  try {
    const re = build();
    // A runtime that accepts the flag but not the property escape would split nothing.
    return 'a-b'.split(re).length === 2 ? re : WORD_SPLIT_FALLBACK;
  } catch {
    return WORD_SPLIT_FALLBACK;
  }
}

const WORD_SPLIT = createWordSplit();

function words(text: string): string[] {
  return normalizeForSearch(text).split(WORD_SPLIT).filter(Boolean);
}

/** Every query token must be a prefix of some word of the field. */
function fieldMatches(fieldWords: string[], tokens: string[]): boolean {
  return tokens.every((t) => fieldWords.some((w) => w.startsWith(t)));
}

/** 3 = title, 2 = keywords, 1 = description, 0 = no match. */
function rank(tokens: string[], title: string, keywords: string, description: string): number {
  if (fieldMatches(words(title), tokens)) return 3;
  if (fieldMatches(words(keywords), tokens)) return 2;
  if (fieldMatches(words(description), tokens)) return 1;
  return 0;
}

function rankAndCap<T>(items: { item: T; score: number }[], cap: number): T[] {
  return items
    .filter((x) => x.score > 0)
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, cap)
    .map((x) => x.item);
}

export function searchCatalog(input: CatalogSearchInput): CatalogSearchResult {
  const tokens = words(input.query);
  if (tokens.length === 0) return { features: [], settings: [], help: [] };

  const features = rankAndCap(
    input.features.map((f) => ({
      item: f.entry,
      score: rank(tokens, f.title, f.keywords, f.description),
    })),
    SEARCH_CAPS.features
  );
  const settings = rankAndCap(
    input.settings.map((s) => ({
      item: s,
      score: rank(tokens, s.label, s.keywords, s.description),
    })),
    SEARCH_CAPS.settings
  );
  const help = searchHelpSections(input.help, input.query)
    .filter((r) => r.tier !== 'none')
    .slice(0, SEARCH_CAPS.help);

  return { features, settings, help };
}
