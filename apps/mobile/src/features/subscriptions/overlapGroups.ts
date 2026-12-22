import type { UserSubscription } from '@budget/shared-types';
import { matches, normalizeName } from './cancelGuides';

export type OverlapCategory = 'music' | 'video' | 'storage' | 'news' | 'fitness';

export interface OverlapGroup {
  key: string;
  category: OverlapCategory;
  members: UserSubscription[];
  monthlyTotal: number | null;
  currencyCode: string | null;
}

/**
 * Coarse name dictionary. Patterns follow the `cancelGuides` matching rules (short ones must stand
 * alone as words). Bundles are the known false-positive source, so the card is always dismissible.
 */
export const OVERLAP_DICTIONARY: Record<OverlapCategory, string[]> = {
  music: ['spotify', 'apple music', 'youtube music', 'tidal', 'deezer', 'amazon music', 'yandex music', 'soundcloud', 'napster'],
  video: [
    'netflix', 'disney', 'hbo', 'max', 'amazon prime', 'prime video', 'canal+', 'canal plus', 'player',
    'skyshowtime', 'apple tv', 'viaplay', 'cda premium', 'youtube premium', 'hulu', 'paramount', 'dazn', 'megogo',
  ],
  storage: ['google one', 'icloud', 'dropbox', 'onedrive', 'mega', 'pcloud', 'box'],
  news: ['new york times', 'nyt', 'wyborcza', 'polityka', 'onet premium', 'medium', 'spiegel', 'economist', 'financial times', 'substack'],
  fitness: ['gym', 'siłownia', 'fitness', 'multisport', 'benefit systems', 'strava', 'zdrofit', 'cityfit', 'myfitnesspal', 'peloton'],
};

const ORDER = Object.keys(OVERLAP_DICTIONARY) as OverlapCategory[];

export function guessOverlapCategory(name: string): OverlapCategory | null {
  const n = normalizeName(name);
  if (!n) return null;
  for (const cat of ORDER) {
    if (OVERLAP_DICTIONARY[cat].some((p) => matches(n, p))) return cat;
  }
  return null;
}

export function findOverlapGroups(
  subs: UserSubscription[],
  dismissed: ReadonlySet<string>,
): OverlapGroup[] {
  const byCat = new Map<OverlapCategory, UserSubscription[]>();
  for (const s of subs) {
    if (!s.isActive || s.policyType) continue;
    const cat = guessOverlapCategory(s.name);
    if (!cat) continue;
    byCat.set(cat, [...(byCat.get(cat) ?? []), s]);
  }
  const groups: OverlapGroup[] = [];
  for (const cat of ORDER) {
    const members = byCat.get(cat);
    if (!members || members.length < 2) continue;
    const key = `${cat}:${members.map((m) => m.id).sort().join(',')}`;
    if (dismissed.has(key)) continue;
    const currencies = new Set(members.map((m) => m.currencyCode));
    const single = currencies.size === 1;
    groups.push({
      key,
      category: cat,
      members,
      monthlyTotal: single ? members.reduce((a, m) => a + m.monthlyEquivalent, 0) : null,
      currencyCode: single ? members[0].currencyCode : null,
    });
  }
  return groups;
}
