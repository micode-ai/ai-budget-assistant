import guides from './cancelGuides.json';

export interface CancelGuide {
  id: string;
  name: string;
  patterns: string[];
  url: string;
  markets: string[];
  verifiedAt: string;
}

export type CancelTarget =
  | { kind: 'guide'; url: string; guideId: string }
  | { kind: 'search'; url: string };

const CATALOG = guides as CancelGuide[];

export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matches(normalized: string, pattern: string): boolean {
  const p = normalizeName(pattern);
  if (!p) return false;
  if (p.length > 3) return normalized.includes(p);
  // Short patterns must stand alone as words ("ps plus" is long enough; "max" style would not be).
  return normalized.split(' ').includes(p);
}

export function findCancelGuide(name: string): CancelGuide | null {
  const n = normalizeName(name);
  if (!n) return null;
  return CATALOG.find((g) => g.patterns.some((p) => matches(n, p))) ?? null;
}

export function buildCancelTarget(name: string): CancelTarget {
  const guide = findCancelGuide(name);
  if (guide) return { kind: 'guide', url: guide.url, guideId: guide.id };
  const q = encodeURIComponent(`how to cancel ${name.trim()} subscription`);
  return { kind: 'search', url: `https://www.google.com/search?q=${q}` };
}

export const CANCEL_GUIDE_CATALOG = CATALOG;
