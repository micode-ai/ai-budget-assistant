import type { HelpSection } from './content';
import { normalizeForSearch } from '../features/catalog/catalogText';

export type HelpMatchTier = 'title' | 'description' | 'body' | 'none';

export interface HelpSearchResult {
  section: HelpSection;
  tier: HelpMatchTier;
  snippet: string | null;
}

const SNIPPET_CONTEXT_CHARS = 40;

/**
 * Markdown → plain text for a snippet: headings, quotes, list markers, table pipes and rules,
 * emphasis, inline code, images and links (`[text](url)` → `text`) and HTML tags go; the words
 * stay. Lines are kept so the caller's whitespace collapse still separates them. Pure.
 */
export function stripMarkdown(text: string): string {
  return (
    text
      // Fenced code markers (the code itself stays).
      .replace(/^\s*(```|~~~).*$/gm, '')
      // Table separator rows (`|---|:---:|`) and horizontal rules.
      .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, '')
      .replace(/^\s*([*_])(\s*\1){2,}\s*$/gm, '')
      // Images, then links: keep the visible text. A cut-off `[text](ur` at a window edge too.
      .replace(/!\[([^\]]*)\]\([^)]*\)?/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)?/g, '$1')
      .replace(/<(https?:[^>\s]+)>/g, '$1')
      // Line-leading markers: headings, block quotes (nested too), list bullets and numbers.
      .replace(/^\s*#{1,6}\s+/gm, '')
      .replace(/^(\s*>)+\s?/gm, '')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
      // HTML tags such as <br>.
      .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
      // Emphasis and inline code. Single `_` only at word edges, so snake_case survives.
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, '$1$2')
      .replace(/`([^`\n]*)`/g, '$1')
      // Leftover table pipes and lone emphasis markers.
      .replace(/\|/g, ' ')
      .replace(/\*\*|`/g, '')
  );
}

/**
 * Per-section search text, built once: every keystroke then costs an `indexOf` per section
 * instead of re-normalising ~0.6 MB of help bodies (a per-character loop, slow on Hermes).
 * Keyed by the section object, so a language switch (new section objects) rebuilds it and the old
 * entries are collected with their sections.
 */
interface SectionIndex {
  title: string;
  description: string;
  body: string;
  /** `stripMarkdown(body)` and its normalised form, for the snippet. Built on first body hit. */
  plain?: string;
  plainNorm?: string;
}

const sectionIndex = new WeakMap<HelpSection, SectionIndex>();

function getIndex(section: HelpSection): SectionIndex {
  let idx = sectionIndex.get(section);
  if (!idx) {
    idx = {
      title: normalizeForSearch(section.title),
      description: normalizeForSearch(section.description),
      body: normalizeForSearch(section.body),
    };
    sectionIndex.set(section, idx);
  }
  return idx;
}

function cutWindow(text: string, matchIndex: number, matchLength: number): string {
  const start = Math.max(0, matchIndex - SNIPPET_CONTEXT_CHARS);
  const end = Math.min(text.length, matchIndex + matchLength + SNIPPET_CONTEXT_CHARS);
  const raw = stripMarkdown(text.slice(start, end)).replace(/\s+/g, ' ').trim();
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${raw}${suffix}`;
}

function buildSnippet(section: HelpSection, idx: SectionIndex, lowerQuery: string): string | null {
  if (idx.plain === undefined) {
    idx.plain = stripMarkdown(section.body);
    idx.plainNorm = normalizeForSearch(idx.plain);
  }
  // normalizeForSearch keeps one char per char, so an index into the normalised text is an index
  // into the original; if that ever fails, no snippet beats a wrong one.
  const plainIndex = idx.plainNorm!.indexOf(lowerQuery);
  if (plainIndex !== -1 && idx.plainNorm!.length === idx.plain.length) {
    return cutWindow(idx.plain, plainIndex, lowerQuery.length);
  }
  // The match sits inside markdown syntax (a link URL, say): cut from the raw body instead.
  const bodyIndex = idx.body.indexOf(lowerQuery);
  if (bodyIndex === -1 || idx.body.length !== section.body.length) return null;
  return cutWindow(section.body, bodyIndex, lowerQuery.length);
}

export function searchHelpSections(
  sections: HelpSection[],
  query: string
): HelpSearchResult[] {
  const trimmed = query.trim();
  if (trimmed === '') {
    return sections.map((section) => ({ section, tier: 'none', snippet: null }));
  }

  const lowerQuery = normalizeForSearch(trimmed);
  const byTier: Record<Exclude<HelpMatchTier, 'none'>, HelpSearchResult[]> = {
    title: [],
    description: [],
    body: [],
  };

  for (const section of sections) {
    const idx = getIndex(section);
    if (idx.title.includes(lowerQuery)) {
      byTier.title.push({ section, tier: 'title', snippet: null });
    } else if (idx.description.includes(lowerQuery)) {
      byTier.description.push({ section, tier: 'description', snippet: null });
    } else if (idx.body.includes(lowerQuery)) {
      byTier.body.push({
        section,
        tier: 'body',
        snippet: buildSnippet(section, idx, lowerQuery),
      });
    }
  }

  return [...byTier.title, ...byTier.description, ...byTier.body];
}
