import * as fs from 'fs';
import * as path from 'path';

import { PLAN_SECTION_ACTIONS, type PlanSectionId } from '../planSections';
import { ALL_BUDGETS_ROUTE, SHOPPING_ADD_ROUTE, WISHLIST_ADD_ROUTE } from '../planRoutes';
import en from '../../../i18n/locales/en';
import de from '../../../i18n/locales/de';
import es from '../../../i18n/locales/es';
import fr from '../../../i18n/locales/fr';
import nl from '../../../i18n/locales/nl';
import pl from '../../../i18n/locales/pl';
import ru from '../../../i18n/locales/ru';
import ua from '../../../i18n/locales/ua';
import be from '../../../i18n/locales/be';
import pt from '../../../i18n/locales/pt';
import br from '../../../i18n/locales/br';

const appRoot = path.resolve(__dirname, '../../../../app');
const SECTIONS: PlanSectionId[] = [
  'budgets', 'goals', 'debts', 'groups', 'subscriptions', 'wishlist', 'shopping', 'purchase-requests', 'close-out',
];

/** The file under `app/` an href lands on: query stripped, `x.tsx` or `x/index.tsx`. */
function routeFile(href: string): string | null {
  const pathname = href.split('?')[0].replace(/\/$/, '');
  for (const candidate of [`${pathname}.tsx`, `${pathname}/index.tsx`]) {
    const full = path.join(appRoot, candidate);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

function flatten(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object') flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

const LOCALES = { en, de, es, fr, nl, pl, ru, ua, be, pt, br } as const;

describe('PLAN_SECTION_ACTIONS', () => {
  // Catches: a section with no way to its full screen.
  it('gives every section a "See all" route', () => {
    for (const id of SECTIONS) {
      expect(PLAN_SECTION_ACTIONS[id].seeAll).toMatch(/^\//);
    }
  });

  // Catches: a "+" on close-out, which has nothing to create.
  it('has no "+" on close-out and one on every other section', () => {
    expect(PLAN_SECTION_ACTIONS['close-out'].add).toBeUndefined();
    for (const id of SECTIONS.filter((s) => s !== 'close-out')) {
      expect(PLAN_SECTION_ACTIONS[id].add).toMatch(/^\//);
    }
  });

  // Catches: "See all" on budgets opening the Plan tab itself, and the wishlist "+" losing its form.
  it('uses the shared Plan routes', () => {
    expect(PLAN_SECTION_ACTIONS.budgets.seeAll).toBe(ALL_BUDGETS_ROUTE);
    expect(PLAN_SECTION_ACTIONS.wishlist.add).toBe(WISHLIST_ADD_ROUTE);
  });

  // Catches: the sections that left Settings opening the wrong create or list screen.
  it('gives shopping, purchase requests and groups their routes', () => {
    expect(PLAN_SECTION_ACTIONS.groups).toEqual({ add: '/groups/new', seeAll: '/groups' });
    expect(PLAN_SECTION_ACTIONS.shopping).toEqual({ add: SHOPPING_ADD_ROUTE, seeAll: '/shopping-list' });
    expect(SHOPPING_ADD_ROUTE).toBe('/shopping-list?add=1');
    expect(PLAN_SECTION_ACTIONS['purchase-requests']).toEqual({ add: '/purchase-requests/new', seeAll: '/purchase-requests' });
  });

  // Catches: a typo'd or renamed route that would push to "Unmatched route".
  it('points every route at an existing screen file', () => {
    const missing: string[] = [];
    for (const id of SECTIONS) {
      const { add, seeAll } = PLAN_SECTION_ACTIONS[id];
      for (const href of [add, seeAll]) {
        if (href && !routeFile(href)) missing.push(`${id}: ${href}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('plan.* copy', () => {
  const enPlan = flatten(en.plan, 'plan');

  // Catches: the English source drifting from the approved copy.
  it('has the approved English copy', () => {
    expect(enPlan).toMatchObject({
      'plan.sections.budgets': 'Budgets',
      'plan.sections.goals': 'Goals',
      'plan.sections.debts': 'Debts & instalments',
      'plan.sections.subscriptions': 'Subscriptions',
      'plan.sections.wishlist': 'Wishlist',
      'plan.sections.closeOut': 'Close the month',
      'plan.sections.tools': 'Tools',
      'plan.seeAll': 'See all',
      'plan.allBudgets': 'All budgets',
      'plan.retry': "Couldn't load. Tap to retry",
      'plan.empty.budgets': 'Set your first budget',
      'plan.empty.goals': 'Set your first goal',
      'plan.empty.debts': 'Track a debt or an instalment plan',
      'plan.empty.subscriptions': 'Add a subscription to see its renewals',
      'plan.empty.wishlist': 'Save something you want to buy later',
      'plan.debts.owedToYou': 'Owed to you',
      'plan.debts.youOwe': 'You owe',
      'plan.debts.next': 'Next payment',
      'plan.closeOut.body': 'Review the month and get ready for the next one',
      'plan.closeOut.now': 'The month is ending — close it now',
    });
  });

  // Catches: a key missing in one language (i18next would render the key string there).
  it.each(Object.entries(LOCALES))('%s has exactly the plan.* keys of en', (_name, locale) => {
    const keys = Object.keys(flatten((locale as { plan: unknown }).plan, 'plan')).sort();
    expect(keys).toEqual(Object.keys(enPlan).sort());
  });

  // Catches: a counter sneaking into Plan copy (spec anti-goal: no numbers about behaviour).
  it.each(Object.entries(LOCALES))('%s plan.* values contain no digit and are not blank', (_name, locale) => {
    const values = flatten((locale as { plan: unknown }).plan, 'plan');
    const bad = Object.entries(values).filter(([, v]) => /\d/.test(v) || v.trim() === '');
    expect(bad).toEqual([]);
  });
});
