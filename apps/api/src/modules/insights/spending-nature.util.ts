export type SpendingNatureValue = 'essential' | 'flexible';
export type SpendingNatureSource = 'user' | 'default' | 'inherited' | 'none';

/** Seeded defaults by catalog `systemKey` (expense type). Not in the catalog itself: its twin-parity test pins that file. */
export const DEFAULT_SPENDING_NATURE: Readonly<Record<string, SpendingNatureValue>> = {
  groceries: 'essential',
  household: 'essential',
  transport: 'essential',
  billsAndUtilities: 'essential',
  health: 'essential',
  education: 'essential',
  foodAndDining: 'flexible',
  coffeeAndDrinks: 'flexible',
  alcohol: 'flexible',
  shopping: 'flexible',
  entertainment: 'flexible',
  clothing: 'flexible',
  gifts: 'flexible',
  travel: 'flexible',
  subscriptions: 'flexible',
  personalCare: 'flexible',
};

export interface NatureCategory {
  id: string;
  parentId: string | null;
  systemKey: string | null;
  spendingNature: string | null;
}

export interface ResolvedNature {
  nature: SpendingNatureValue | null;
  source: SpendingNatureSource;
}

function asNature(v: string | null | undefined): SpendingNatureValue | null {
  return v === 'essential' || v === 'flexible' ? v : null;
}

/** Own value, else the seeded default, else the parent's resolution, else none. Cycle-safe. */
export function resolveSpendingNature(
  category: NatureCategory | undefined,
  byId: ReadonlyMap<string, NatureCategory>,
): ResolvedNature {
  const seen = new Set<string>();
  let cur = category;
  let depth = 0;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    const own = asNature(cur.spendingNature);
    if (own) return { nature: own, source: depth === 0 ? 'user' : 'inherited' };
    const def = cur.systemKey ? DEFAULT_SPENDING_NATURE[cur.systemKey] : undefined;
    if (def) return { nature: def, source: depth === 0 ? 'default' : 'inherited' };
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    depth++;
  }
  return { nature: null, source: 'none' };
}

export function essentialPct(essential: number, flexible: number): number | null {
  const total = essential + flexible;
  return total > 0 ? Math.round((essential / total) * 1000) / 10 : null;
}
